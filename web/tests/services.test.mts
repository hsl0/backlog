import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import { request } from '../src/utils/api.ts';
import { waitDBConnection } from '../src/services/db.ts';
import * as tasks from '../src/services/task.ts';
import * as plans from '../src/services/plan.ts';
import * as routines from '../src/services/routine.ts';

afterEach(() => mock.restoreAll());

test('all existing service functions use the REST contract', async () => {
	const task = { id: 7, name: null, supertaskid: null, deadline: null, estimated: 0.5, done: 0 };
	const plan = { taskid: 7, startdate: '2026-11-21T09:00:00+09:00', estimated: 0.5, done: null };
	const moved = { ...plan, startdate: '2026-11-22T10:00:00' };
	const routine = { id: 7, name: null, day: 'MON' as const, starttime: '09:00:00', estimated: 0.5, startdate: null, enddate: null };
	const start = new Date('2026-11-21T00:00:00+09:00');
	const end = new Date('2026-11-28T00:00:00+09:00');
	const range = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
	const day = new URLSearchParams({ date: start.toISOString() });
	const planPath = `/plans/7/${encodeURIComponent(plan.startdate)}`;
	const calls: { url: string; method: string; body: unknown }[] = [];
	mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
		calls.push({ url, method: options.method!, body: options.body === undefined ? undefined : JSON.parse(options.body as string) });
		return options.method === 'DELETE'
			? new Response(null, { status: 204 })
			: Response.json({ status: 'ok' });
	});
	const cases: [() => Promise<unknown>, string, string, unknown?][] = [
		[waitDBConnection, 'GET', '/health'],
		[tasks.getAllTasks, 'GET', '/tasks'],
		[() => tasks.getTaskById(7), 'GET', '/tasks/7'],
		[() => tasks.getSubtasksById(7), 'GET', '/tasks/7/subtasks'],
		[tasks.getUndoneTasks, 'GET', '/tasks?undone=true'],
		[() => tasks.insertTask(task), 'POST', '/tasks', task],
		[() => tasks.updateTask(task), 'PUT', '/tasks/7', task],
		[() => tasks.deleteTask(7), 'DELETE', '/tasks/7'],
		[plans.getAllPlans, 'GET', '/plans'],
		[() => plans.getPlansBetween(start, end), 'GET', `/plans?${range}`],
		[() => plans.getPlansByDate(start), 'GET', `/plans?${day}`],
		[() => plans.getPlansByTaskId(7), 'GET', '/tasks/7/plans'],
		[() => plans.insertPlan(plan), 'POST', '/plans', plan],
		[() => plans.updatePlan(plan, moved), 'PUT', planPath, moved],
		[() => plans.deletePlan(plan), 'DELETE', planPath],
		[() => routines.getRoutinesBetween(start, end), 'GET', `/routines?${range}`],
		[() => routines.getRoutinesByDay('MON', start), 'GET', `/routines?${new URLSearchParams({ day: 'MON', date: start.toISOString() })}`],
		[() => routines.getRoutineById(7), 'GET', '/routines/7'],
		[() => routines.insertRoutine(routine), 'POST', '/routines', routine],
		[() => routines.updateRoutine(routine), 'PUT', '/routines/7', routine],
		[() => routines.deleteRoutine(7), 'DELETE', '/routines/7'],
	];
	for (const [call, method, path, body] of cases) {
		const result = await call();
		assert.deepEqual(calls.at(-1), { url: `http://localhost:8000${path}`, method, body });
		if (method === 'DELETE' || call === waitDBConnection) assert.equal(result, true);
	}
});

test('HTTP errorText becomes an Error understood by existing UI', async () => {
	mock.method(globalThis, 'fetch', async () => Response.json({ errorText: '연결된 계획이 있습니다.' }, { status: 409 }));
	await assert.rejects(tasks.deleteTask(7), { name: 'Error', message: '연결된 계획이 있습니다.' });
});

test('non-JSON errors have an HTTP fallback', async () => {
	mock.method(globalThis, 'fetch', async () => new Response('<html>Bad gateway</html>', { status: 502, statusText: 'Bad Gateway' }));
	await assert.rejects(request('/tasks'), { message: 'Bad Gateway' });
});

test('network errors propagate to existing error boundaries', async () => {
	mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch'); });
	await assert.rejects(waitDBConnection(), { message: 'Failed to fetch' });
});
