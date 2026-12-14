import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import { request } from '../src/utils/api.ts';
import { waitDBConnection } from '../src/services/db.ts';
import * as tasks from '../src/services/task.ts';
import * as plans from '../src/services/plan.ts';
import * as routines from '../src/services/routine.ts';

afterEach(() => mock.restoreAll());
// Pin the OS zone so UTC conversions are deterministic.
process.env.TZ = 'Asia/Seoul';

test('all existing service functions use the REST contract', async () => {
	const task = { id: 7, name: null, supertaskid: null, deadline: null, estimated: 0.5, done: 0 };
	const plan = { taskid: 7, startdate: '2026-11-21T00:00:00Z', estimated: 0.5, done: null };
	const moved = { ...plan, startdate: '2026-11-22T01:00:00Z' };
	const routine = { id: 7, name: null, day: 'MON' as const, starttime: 0, estimated: 0.5, startdate: null, enddate: null };
	// Seoul dates 11-21..11-28 → UTC instants of Seoul midnight
	const range = new URLSearchParams({ start: '2026-11-20T15:00:00Z', end: '2026-11-27T15:00:00Z' });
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
		[() => plans.getPlansBetween('2026-11-21', '2026-11-28'), 'GET', `/plans?${range}`],
		[() => plans.getPlansByTaskId(7), 'GET', '/tasks/7/plans'],
		[() => plans.insertPlan(plan), 'POST', '/plans', plan],
		[() => plans.updatePlan(plan, moved), 'PUT', planPath, moved],
		[() => plans.deletePlan(plan), 'DELETE', planPath],
		[() => routines.getRoutinesBetween('2026-11-21', '2026-11-28'), 'GET', `/routines?${range}`],
		[() => routines.getRoutineById(7), 'GET', '/routines/7'],
		[() => routines.insertRoutine(routine), 'POST', '/routines', routine],
		[() => routines.updateRoutine(routine), 'PUT', '/routines/7', routine],
		[() => routines.deleteRoutine(7), 'DELETE', '/routines/7'],
	];
	for (const [call, method, path, body] of cases) {
		const result = await call();
		assert.deepEqual(calls.at(-1), { url: `/api${path}`, method, body });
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

test('runtime BACKLOG_API_URI overrides default /api prefix', async () => {
	const urls: string[] = [];
	mock.method(globalThis, 'fetch', async (url: string) => {
		urls.push(url);
		return Response.json({ status: 'ok' });
	});
	const hadOwn = Object.prototype.hasOwnProperty.call(globalThis, 'BACKLOG_API_URI');
	const previous = globalThis.BACKLOG_API_URI;
	try {
		globalThis.BACKLOG_API_URI = 'https://api.example.com';
		await request('/health');
		delete globalThis.BACKLOG_API_URI;
		await request('/health');
	} finally {
		if (hadOwn) globalThis.BACKLOG_API_URI = previous;
		else delete globalThis.BACKLOG_API_URI;
	}
	assert.deepEqual(urls, ['https://api.example.com/health', '/api/health']);
});
