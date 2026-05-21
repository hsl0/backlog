export function errorMessage(e: unknown): string {
	if (typeof e === 'string') return e;
	if (e instanceof Error) return e.message;
	try {
		return JSON.stringify(e);
	} catch {
		return '알 수 없는 오류가 발생했습니다.';
	}
}
