import type { components } from '../dto/schema.ts';
import { ApiError, request } from '../utils/api.ts';

export type User = components['schemas']['User'];
type Credentials = components['schemas']['Credentials'];
type PasswordChange = components['schemas']['PasswordChange'];

export async function getCurrentUser(): Promise<User | null> {
	try {
		return await request<User>('/auth/me');
	} catch (error) {
		if (error instanceof ApiError && error.status === 401) return null;
		throw error;
	}
}

export const login = (data: Credentials): Promise<User> => request('/auth/login', 'POST', data);
export const register = (data: Credentials): Promise<User> => request('/auth/register', 'POST', data);
export const logout = (): Promise<void> => request('/auth/logout', 'POST');
export const changePassword = (data: PasswordChange): Promise<void> => request('/auth/password', 'PUT', data);
