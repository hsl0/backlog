const API_URL = (import.meta.env?.VITE_API_URL ?? 'http://localhost:8000').replace(/\/$/, '');

export class ApiError extends Error {
	readonly status: number;
	constructor(message: string, status: number) {
		super(message);
		this.status = status;
	}
}

export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
	const response = await fetch(`${API_URL}${path}`, {
		method,
		credentials: 'include',
		headers: {
			...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
			...(method === 'GET' ? {} : { 'X-CSRF-Protection': '1' }),
		},
		body: body === undefined ? undefined : JSON.stringify(body),
	});

	if (!response.ok) {
		let message = response.statusText || `HTTP ${response.status}`;
		try {
			const error = await response.json();
			if (typeof error.errorText === 'string') message = error.errorText;
		} catch {
			// Proxies may return an HTML or empty error response.
		}
		if (response.status === 401 && path !== '/auth/login' && path !== '/auth/me' && typeof window !== 'undefined') {
			const next = window.location.pathname + window.location.search + window.location.hash;
			window.location.replace(`/login?${new URLSearchParams({ next })}`);
		}
		throw new ApiError(message, response.status);
	}

	if (response.status === 204) return undefined as T;
	return response.json();
}
