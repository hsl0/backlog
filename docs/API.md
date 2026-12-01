# Backlog API

## 공통

- **Base URL**: API 서버 주소 (로컬 기본값 `http://localhost:8000`). 프론트엔드에서는 `VITE_API_URL`로 지정합니다.
- **형식**: 요청과 응답 모두 JSON (`Content-Type: application/json`)
- **인증**: 없음
- **CORS**: 서버 환경 변수 `CORS_ORIGINS`(쉼표로 구분)에 등록된 origin만 허용. 기본값 `http://localhost:5173`
- **대화형 문서**: `GET /docs` (FastAPI가 생성하는 Swagger UI), `GET /openapi.json`

### 실행

프로젝트 루트에서 `python -m pip install -r requirements.txt`를 실행하고,
`.env.example`을 `.env`로 복사해 PostgreSQL의 `DB_*` 접속 정보와 `CORS_ORIGINS`를
설정하고, `alembic upgrade head`로 스키마를 만든 뒤 `uvicorn backlog:app --host 127.0.0.1 --port 8000`으로 실행합니다.
웹은 별도 호스팅하며 `VITE_API_URL`은 웹 빌드 시 설정합니다.

요청마다 연결 풀에서 연결을 빌려 성공 응답 전에 커밋하고 실패하면 롤백합니다.
스키마는 Alembic 마이그레이션(`alembic/versions/`)으로 관리합니다.
인증이 없으므로 CORS 설정만으로 공개 접근을 보호할 수 없습니다.

### 날짜·시간 형식

서버는 **UTC 시각만** 주고받습니다. 시간대 변환과 표시는 클라이언트가 합니다.

| 필드 | 형식 | 예시 |
|---|---|---|
| `Plan.startdate`, `Task.deadline`, 경로 `{startdate}`, 쿼리 `start`·`end` | ISO 8601 UTC 시각. 응답은 항상 `Z` 형식 | `2026-11-21T00:00:00Z` |
| `Routine.startdate`, `Routine.enddate` | 달력 날짜 `YYYY-MM-DD` | `2026-11-01` |
| `Routine.starttime` | 정수 초. 기준 날짜 00:00 UTC로부터의 오프셋 (아래 참고) | `-28800` |

- UTC가 아닌 시각(시간대 없음, `+09:00` 같은 0이 아닌 오프셋)은 422입니다. `+00:00`도 UTC로 받습니다.
- 초 미만은 받을 때 버립니다(반올림하지 않음). 응답에는 초 미만이 없습니다.
- 루틴의 발생 순간 = 기준 날짜 00:00 UTC + `starttime`. 기준 날짜는 `day` 요일이면서
  `startdate`~`enddate` 안의 달력 날짜입니다. 예: 서울(+09:00) 월요일 01:00 루틴은
  `day=MON`, `starttime = 1h − 9h = −8h = -28800`이며, 2026-11-23(월)의 발생 순간은
  `2026-11-22T16:00:00Z`입니다. 범위는 −14시간 이상, 36시간 미만입니다.
  서머타임은 반영하지 않습니다.

### 오류

모든 오류 응답은 같은 형태입니다.

```json
{ "errorText": "Task 999 not found" }
```

- traceback과 DB 내부 오류는 서버 로그에만 기록합니다.

| 코드 | 상황 |
|---|---|
| 400 | 요청이 경로와 모순됨. 예: Plan 수정 시 경로와 본문의 `taskid`가 다름 |
| 404 | 리소스가 없음 |
| 409 | DB 무결성 제약 위반 (예: 중복 키, 하위 작업·계획이 있는 작업 삭제) |
| 422 | 본문·쿼리 값이 없거나 타입이 틀림, 또는 허용되지 않는 쿼리 조합 |
| 500 | 처리되지 않은 서버·DB 오류 |
| 503 | DB 연결 획득 실패 또는 연결·세션 사용 불가 |

---

## 스키마

### Task (조회)
```json
{
  "id": 12,
  "name": "보고서 초안",
  "supertaskid": 3,
  "supertaskname": "4분기 프로젝트",
  "deadline": "2026-11-29T15:00:00Z",
  "estimated": 8,
  "planned": 4,
  "done": 2
}
```
| 필드 | 타입 | 설명 |
|---|---|---|
| id | int | |
| name | string \| null | |
| supertaskid | int \| null | 상위 작업 |
| supertaskname | string \| null | 상위 작업 이름 (읽기 전용) |
| deadline | string \| null | |
| estimated | number | 예상 작업량 (소수 시간 허용) |
| planned | number | 계획된 작업량 합계 (읽기 전용, 없으면 0) |
| done | number | 완료된 작업량 합계 (읽기 전용, 없으면 0) |

### TaskInput (생성·수정)
| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| estimated | number | ✅ | 음이 아닌 유한수, 소수 허용 |
| name | string \| null | | |
| supertaskid | int \| null | | |
| deadline | string \| null | | UTC 시각 |
| id | int \| null | | 생성 시 보통 생략 (DB가 부여). 수정 시 무시됨 (경로의 id가 우선) |
| done | number | | 음이 아닌 유한수. 받기는 하지만 저장되지 않음 |

생성·수정 응답은 `id`가 채워진 TaskInput 형태로 반환됩니다 (`supertaskname`, `planned` 없음).

### Plan (조회)
```json
{ "taskid": 12, "startdate": "2026-11-21T00:00:00Z", "estimated": 2, "taskname": "보고서 초안", "done": null }
```
Plan에는 별도의 id가 없습니다. **`(taskid, startdate)`가 키입니다.**

### PlanInput (생성·수정)
| 필드 | 타입 | 필수 |
|---|---|---|
| taskid | int | ✅ |
| startdate | string (UTC 시각) | ✅ |
| estimated | number | ✅ |
| done | number \| null | |

### Routine (조회 = 입력)
```json
{ "id": 5, "name": "아침 운동", "day": "MON", "starttime": -5400, "estimated": 1, "startdate": "2026-11-01", "enddate": "2026-12-31" }
```
| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| day | `MON`\|`TUE`\|`WED`\|`THU`\|`FRI`\|`SAT`\|`SUN` | ✅ | |
| starttime | int (초) | ✅ | 기준 날짜 00:00 UTC로부터의 오프셋, −50400 이상 129600 미만 |
| estimated | number | ✅ | 음이 아닌 유한수, 소수 허용 |
| id | int \| null | | 생성 시 생략, 수정 시 무시됨 |
| name | string \| null | | |
| startdate / enddate | string `YYYY-MM-DD` \| null | | 적용 기간. `null`이면 그쪽 경계가 없음 |

`PlanInput.estimated`, `PlanInput.done`도 음이 아닌 유한수로 검증합니다.

---

## 엔드포인트

### 헬스 체크

#### `GET /health`
서버와 DB 연결을 `SELECT 1`로 확인합니다. 프론트엔드는 시작할 때 이 엔드포인트로 DB 연결을 확인합니다.
- 200 `{"status": "ok"}`
- 503 DB 연결 실패 (오류 형태)

### Tasks

#### `GET /tasks`
| 쿼리 | 타입 | 설명 |
|---|---|---|
| undone | bool | `true`이면 `estimated > done`이거나 `done`이 없는 작업만 반환 |

200 `Task[]`. `undone`을 주지 않으면 `supertaskid` 내림차순으로 정렬됩니다.

#### `GET /tasks/{id}`
200 `Task` · 404

#### `GET /tasks/{id}/subtasks`
200 `Task[]`: 해당 작업의 직속 하위 작업

#### `GET /tasks/{id}/plans`
200 `Plan[]`: 해당 작업의 계획, `startdate` 오름차순

#### `POST /tasks`
본문 `TaskInput` → 201 `TaskInput` (`id` 포함)

#### `PUT /tasks/{id}`
본문 `TaskInput` → 200 `TaskInput` · 404

#### `DELETE /tasks/{id}`
204

### Plans

#### `GET /plans`
`start`와 `end`는 함께 주거나 둘 다 생략합니다. 하나만 주면 422.

| 쿼리 | 결과 |
|---|---|
| (없음) | 모든 계획 |
| `start` + `end` (UTC 시각) | `start <= startdate < end`인 계획 |

하루·한 주 조회는 클라이언트가 사용자 시간대의 자정을 UTC로 바꿔 `start`·`end`로 보냅니다.

200 `Plan[]`

#### `POST /plans`
본문 `PlanInput` → 201 `PlanInput`

#### `PUT /plans/{taskid}/{startdate}`
경로는 **원래** 키, 본문은 **새** 값입니다. `startdate`는 바꿀 수 있지만 `taskid`는 바꿀 수 없습니다.
- `{startdate}`에는 `GET`이 반환한 원래 `startdate` 문자열을 그대로 `encodeURIComponent`로 인코딩해 넣습니다
- 본문 `PlanInput` → 200 `PlanInput`
- 400: 본문 `taskid` ≠ 경로 `taskid`
- 404: 키에 해당하는 계획이 없음

#### `DELETE /plans/{taskid}/{startdate}`
204

### Routines

#### `GET /routines`
`start`, `end`(UTC 시각)는 필수입니다.

| 쿼리 | 결과 |
|---|---|
| `start` + `end` | 적용 기간의 발생 순간 범위가 `[start, end)`와 겹치는 루틴. 첫 발생 상한 `startdate + starttime < end`, 마지막 발생 상한 `enddate + starttime >= start`, `null` 경계는 제한 없음 |

요일은 거르지 않습니다. 클라이언트가 각 발생을 펼쳐 범위 안의 것만 표시합니다.

200 `Routine[]`

#### `GET /routines/{id}`
200 `Routine` · 404

#### `POST /routines`
본문 `Routine` → 201 `Routine` (`id` 포함)

#### `PUT /routines/{id}`
본문 `Routine` → 200 `true` · 404 (기존 서비스 반환값 유지)

#### `DELETE /routines/{id}`
204

---

## 부록: 기존 eel RPC → REST 대응표

| eel | REST |
|---|---|
| `wait_db_connection` | `GET /health` |
| `get_all_tasks` / `get_undone_tasks` | `GET /tasks[?undone=true]` |
| `get_task_by_id` | `GET /tasks/{id}` |
| `get_subtasks_by_id` | `GET /tasks/{id}/subtasks` |
| `get_plans_by_task_id` | `GET /tasks/{id}/plans` |
| `insert_task` / `update_task` / `delete_task` | `POST /tasks` / `PUT /tasks/{id}` / `DELETE /tasks/{id}` |
| `get_all_plans` / `get_plans_between` / `get_plans_by_date` | `GET /plans[?start&end]` (`get_plans_by_date`는 하루 범위의 `start&end`로 대체) |
| `insert_plan` / `update_plan(orig,new)` / `delete_plan` | `POST /plans` / `PUT /plans/{taskid}/{startdate}` / `DELETE /plans/{taskid}/{startdate}` |
| `get_routines_between` / `get_routines_by_day` | `GET /routines?start&end` (`get_routines_by_day`는 하루 범위로 대체) |
| `get_routine_by_id` | `GET /routines/{id}` |
| `insert_routine` / `update_routine` / `delete_routine` | `POST /routines` / `PUT /routines/{id}` / `DELETE /routines/{id}` |
