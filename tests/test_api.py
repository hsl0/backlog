from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest.mock import MagicMock

import pytest
from sqlalchemy.exc import DatabaseError, DBAPIError, IntegrityError, InterfaceError, OperationalError, TimeoutError

from service import plan, routine, task
from service.errors import NotFoundError

START = "2026-11-21T09:00:00Z"
END = "2026-11-28T09:00:00Z"
TASK = {"estimated": 0.5, "id": None, "name": None, "supertaskid": None, "deadline": None, "done": 0}
PLAN = {"taskid": 7, "startdate": START, "estimated": 0.5, "done": None}
ROUTINE = {"day": "MON", "starttime": 32400, "estimated": 0.5, "id": None, "name": None, "startdate": None, "enddate": None}
FULL_TASK = {**TASK, "id": 7, "supertaskname": None, "planned": 0}
FULL_PLAN = {**PLAN, "taskname": None}
# Valid service results per function; responses are now validated against the declared DTOs.
RESULTS = {
    "get_all_tasks": [FULL_TASK], "get_undone_tasks": [FULL_TASK], "get_task_by_id": FULL_TASK,
    "get_subtasks_by_id": [FULL_TASK], "insert_task": {**TASK, "id": 7}, "update_task": {**TASK, "id": 7},
    "get_plans_by_task_id": [FULL_PLAN], "get_all_plans": [FULL_PLAN], "get_plans_between": [FULL_PLAN],
    "insert_plan": PLAN, "update_plan": PLAN, "get_routines_between": [{**ROUTINE, "id": 7}],
    "get_routine_by_id": {**ROUTINE, "id": 7}, "insert_routine": {**ROUTINE, "id": 7}, "update_routine": True,
}


@pytest.mark.parametrize("method,url,module,function,body,args,status", [
    ("GET", "/tasks", task, "get_all_tasks", None, (), 200),
    ("GET", "/tasks?undone=true", task, "get_undone_tasks", None, (), 200),
    ("GET", "/tasks/7", task, "get_task_by_id", None, (7,), 200),
    ("GET", "/tasks/7/subtasks", task, "get_subtasks_by_id", None, (7,), 200),
    ("GET", "/tasks/7/plans", plan, "get_plans_by_task_id", None, (7,), 200),
    ("POST", "/tasks", task, "insert_task", TASK, (TASK,), 201),
    ("PUT", "/tasks/7", task, "update_task", TASK, ({**TASK, "id": 7},), 200),
    ("DELETE", "/tasks/7", task, "delete_task", None, (7,), 204),
    ("GET", "/plans", plan, "get_all_plans", None, (), 200),
    ("GET", f"/plans?start={START}&end={END}", plan, "get_plans_between", None, (START, END), 200),
    ("POST", "/plans", plan, "insert_plan", PLAN, (PLAN,), 201),
    ("PUT", f"/plans/7/{START}", plan, "update_plan", {**PLAN, "startdate": END}, (7, START, {**PLAN, "startdate": END}), 200),
    ("DELETE", f"/plans/7/{START}", plan, "delete_plan", None, (7, START), 204),
    ("GET", f"/routines?start={START}&end={END}", routine, "get_routines_between", None, (START, END), 200),
    ("GET", "/routines/7", routine, "get_routine_by_id", None, (7,), 200),
    ("POST", "/routines", routine, "insert_routine", ROUTINE, (ROUTINE,), 201),
    ("PUT", "/routines/7", routine, "update_routine", ROUTINE, ({**ROUTINE, "id": 7},), 200),
    ("DELETE", "/routines/7", routine, "delete_routine", None, (7,), 204),
])
def test_rpc_routes(authenticated_client, monkeypatch, method, url, module, function, body, args, status):
    http, pool = authenticated_client
    monkeypatch.setattr(task, "get_task_by_id", lambda *_: {"id": 7})
    result = RESULTS.get(function, True)
    handler = MagicMock(return_value=result)
    monkeypatch.setattr(module, function, handler)
    response = http.request(method, url, json=body) if body is not None else http.request(method, url)
    assert response.status_code == status, response.text
    assert response.content == b"" if status == 204 else response.json() == result
    connection = pool.connections[-1]
    handler.assert_called_once_with(connection, 1, *args)
    connection.commit.assert_called_once()
    connection.rollback.assert_not_called()
    connection.close.assert_called_once()


def test_health_executes_probe(authenticated_client):
    http, pool = authenticated_client
    assert http.get("/health").json() == {"status": "ok"}
    assert str(pool.connections[-1].execute.call_args.args[0]) == "SELECT 1"


@pytest.mark.parametrize("method,url,body", [
    ("POST", "/tasks", {}),
    ("POST", "/tasks", {"estimated": -1}),
    ("POST", "/tasks", {"estimated": "NaN"}),
    ("POST", "/tasks", {**TASK, "deadline": "not-a-date"}),
    ("POST", "/plans", {**PLAN, "startdate": "invalid"}),
    ("POST", "/routines", {**ROUTINE, "day": "XXX"}),
    ("POST", "/routines", {**ROUTINE, "starttime": "09:00:00"}),
    ("POST", "/routines", {**ROUTINE, "starttime": 36 * 3600}),
    ("POST", "/routines", {**ROUTINE, "starttime": -14 * 3600 - 1}),
    ("POST", "/plans", {**PLAN, "startdate": "2026-11-21T09:00:00"}),
    ("POST", "/plans", {**PLAN, "startdate": "2026-11-21T09:00:00+09:00"}),
    ("POST", "/tasks", {**TASK, "deadline": "2026-11-21"}),
    ("POST", "/routines", {**ROUTINE, "enddate": "2026-02-30"}),
    ("GET", f"/plans?start={START}", None),
    ("GET", f"/plans?end={END}", None),
    ("GET", f"/plans?start=invalid&end={END}", None),
    ("GET", f"/plans?start=2026-11-21T09:00:00&end={END}", None),
    ("GET", "/routines", None),
    ("GET", f"/routines?start={START}", None),
    ("GET", f"/routines?start={START}&end=2026-11-28T18:00:00+09:00", None),
    ("GET", "/tasks/not-an-id", None),
    ("DELETE", "/plans/7/not-a-date", None),
])
def test_invalid_requests(authenticated_client, method, url, body):
    http, pool = authenticated_client
    response = http.request(method, url, json=body) if body is not None else http.request(method, url)
    assert response.status_code == 422, response.text
    assert isinstance(response.json()["errorText"], str)
    assert all(not connection.commit.called for connection in pool.connections)


def test_plan_task_cannot_change(authenticated_client):
    http, _ = authenticated_client
    response = http.put(f"/plans/8/{START}", json=PLAN)
    assert response.status_code == 400


def test_missing_resource(authenticated_client, monkeypatch):
    http, pool = authenticated_client
    monkeypatch.setattr(task, "get_task_by_id", MagicMock(side_effect=NotFoundError("Task not found")))
    for url in ("/tasks/7", "/tasks/7/subtasks", "/tasks/7/plans"):
        assert http.get(url).status_code == 404
    assert all(connection.rollback.called and not connection.commit.called for connection in pool.connections)


@pytest.mark.parametrize("error,status", [
    (IntegrityError("private SQL", {}, Exception("private constraint")), 409),
    (OperationalError("private SQL", {}, Exception("private DSN")), 503),
    (InterfaceError("private SQL", {}, Exception("private DSN")), 503),
    (DBAPIError("private SQL", {}, Exception("private DSN"), connection_invalidated=True), 503),
    (TimeoutError("private pool"), 503),
    (DatabaseError("private SQL", {}, Exception("private error")), 500),
    (RuntimeError("private traceback"), 500),
])
def test_safe_error_responses(authenticated_client, monkeypatch, error, status):
    http, pool = authenticated_client
    monkeypatch.setattr(task, "get_all_tasks", MagicMock(side_effect=error))
    response = http.get("/tasks", headers={"Origin": "http://localhost:5173"})
    assert response.status_code == status
    assert list(response.json()) == ["errorText"]
    assert "private" not in response.text
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
    pool.connections[-1].rollback.assert_called_once()
    pool.connections[-1].commit.assert_not_called()


def test_acquire_failure(authenticated_client):
    http, pool = authenticated_client
    pool.error = DatabaseError("private SQL", {}, Exception("private DSN"))
    response = http.get("/health")
    assert response.status_code == 503
    assert "private" not in response.text


def test_commit_failure_is_not_success(authenticated_client):
    http, pool = authenticated_client
    pool.commit_error = OperationalError("COMMIT", {}, Exception("connection lost"))
    response = http.get("/tasks")
    assert response.status_code == 503
    pool.connections[-1].rollback.assert_called_once()
    pool.connections[-1].close.assert_called_once()


def test_concurrent_requests_have_independent_transactions(authenticated_client, monkeypatch):
    http, pool = authenticated_client
    barrier = Barrier(2)

    def success(connection, user_id):
        barrier.wait(timeout=5)
        return []

    def failure(connection, user_id):
        barrier.wait(timeout=5)
        raise NotFoundError("missing")

    monkeypatch.setattr(task, "get_all_tasks", success)
    monkeypatch.setattr(task, "get_undone_tasks", failure)
    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(executor.map(http.get, ("/tasks", "/tasks?undone=true")))
    assert [response.status_code for response in results] == [200, 404]
    assert len(pool.connections) == 2
    assert pool.connections[0] is not pool.connections[1]
    assert sum(connection.commit.call_count for connection in pool.connections) == 1
    assert sum(connection.rollback.call_count for connection in pool.connections) == 1
    assert all(connection.close.call_count == 1 for connection in pool.connections)


def test_cors(authenticated_client):
    http, _ = authenticated_client
    headers = {"Origin": "http://localhost:5173", "Access-Control-Request-Method": "PUT", "Access-Control-Request-Headers": "content-type"}
    allowed = http.options("/tasks/7", headers=headers)
    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == headers["Origin"]
    rejected = http.options("/tasks/7", headers={**headers, "Origin": "https://untrusted.example"})
    assert rejected.status_code == 400
    assert "access-control-allow-origin" not in rejected.headers


def test_openapi_and_unknown_route(authenticated_client):
    http, _ = authenticated_client
    assert http.get("/openapi.json").status_code == 200
    assert http.get("/missing").json() == {"errorText": "Not Found"}


def test_metrics_endpoint(authenticated_client):
    http, _ = authenticated_client
    response = http.get("/metrics")
    assert response.status_code == 200
    assert "http_requests_total" in response.text or "http_request_duration_seconds" in response.text
