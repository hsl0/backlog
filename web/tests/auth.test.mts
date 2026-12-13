import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { changePassword, getCurrentUser, login, logout, register } from '../src/services/auth.ts';
import { ApiError, request } from '../src/utils/api.ts';
import { loginDestination } from '../src/utils/auth.ts';

afterEach(() => mock.restoreAll());

test('auth services send cookies and protect every mutation, including logout without a body', async () => {
	const credentials = { email: 'a@example.com', password: 'a long password' };
	const password = { current_password: 'a long password', new_password: 'another long password' };
	const calls: { path: string; options: RequestInit }[] = [];
	mock.method(globalThis, 'fetch', async (path: string, options: RequestInit) => {
		calls.push({ path, options });
		return path.endsWith('/logout') || path.endsWith('/password')
			? new Response(null, { status: 204 }) : Response.json({ id: 1, email: credentials.email });
	});
	await register(credentials);
	await login(credentials);
	await getCurrentUser();
	await logout();
	await changePassword(password);
	assert.deepEqual(calls.map(({ path, options }) => [path.replace('http://localhost:8000', ''), options.method, options.credentials, options.headers, options.body]), [
		['/auth/register', 'POST', 'include', { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' }, JSON.stringify(credentials)],
		['/auth/login', 'POST', 'include', { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' }, JSON.stringify(credentials)],
		['/auth/me', 'GET', 'include', {}, undefined],
		['/auth/logout', 'POST', 'include', { 'X-CSRF-Protection': '1' }, undefined],
		['/auth/password', 'PUT', 'include', { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' }, JSON.stringify(password)],
	]);
});

test('only 401 means logged out; connectivity and server failures propagate', async () => {
	mock.method(globalThis, 'fetch', async () => Response.json({ errorText: 'login required' }, { status: 401 }));
	assert.equal(await getCurrentUser(), null);
	mock.restoreAll();
	mock.method(globalThis, 'fetch', async () => Response.json({ errorText: 'database unavailable' }, { status: 503 }));
	await assert.rejects(getCurrentUser(), (error) => error instanceof ApiError && error.status === 503);
});

test('expired protected requests redirect with the internal path, while wrong login stays on the form', async () => {
	const destinations: string[] = [];
	const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
	Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: {
		pathname: '/tasks', search: '?view=all', hash: '#item', replace: (path: string) => destinations.push(path),
	} } });
	try {
		mock.method(globalThis, 'fetch', async () => Response.json({ errorText: 'login required' }, { status: 401 }));
		await assert.rejects(request('/tasks'));
		assert.deepEqual(destinations, ['/login?next=%2Ftasks%3Fview%3Dall%23item']);
		await assert.rejects(login({ email: 'a@example.com', password: 'wrong password' }));
		assert.equal(destinations.length, 1);
	} finally {
		if (original) Object.defineProperty(globalThis, 'window', original);
		else Reflect.deleteProperty(globalThis, 'window');
	}
});

test('login returns only to a local application path', () => {
	assert.equal(loginDestination('?next=%2Ftask%2F7%3Fview%3Dall%23item'), '/task/7?view=all#item');
	for (const next of ['https://evil.example', '//evil.example', '/\\evil.example', '/\nevil.example', '/login', '/register?next=/tasks']) {
		assert.equal(loginDestination(`?${new URLSearchParams({ next })}`), '/calendar');
	}
	assert.equal(loginDestination(''), '/calendar');
});
