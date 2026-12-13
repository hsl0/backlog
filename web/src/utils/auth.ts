export function loginDestination(search: string): string {
	const next = new URLSearchParams(search).get('next');
	// Only permit local paths; backslashes and control characters can change URL interpretation.
	return next?.startsWith('/') && !next.startsWith('//') && ![...next].some(character => character <= ' ' || character === '\\')
		&& !['/login', '/register'].includes(next.split(/[?#]/)[0]) ? next : '/calendar';
}
