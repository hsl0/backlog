const API_URL = (import.meta.env?.VITE_API_URL ?? 'http://localhost:8000').replace(/\/$/, '');

export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
	const response = await fetch(`${API_URL}${path}`, {
		method,
		headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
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
		throw new Error(message);
	}

	if (response.status === 204) return undefined as T;
	return response.json();
}
