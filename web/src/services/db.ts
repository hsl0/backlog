import { request } from '../utils/api.ts';

export const waitDBConnection = async () => {
	await request<{ status: string }>('/health');
	return true;
};
