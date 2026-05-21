import { use, useCallback, useState } from 'react';

function normalizeAsyncInput<T, U extends unknown[]>(
	input: T | Promise<T> | ((...args: U) => Promise<T>),
	...args: U
): Promise<T> {
	const unwrapped =
		typeof input === 'function'
			? (input as (...args: U) => Promise<T>)(...args)
			: input;
	return Promise.resolve(unwrapped);
}

export function useAsyncState<T>(initializer: () => Promise<T>) {
	const [asyncState, setAsyncState] = useState(() => normalizeAsyncInput(initializer));
	const resolvedState = use(asyncState);

	const setState = useCallback(
		(newState: T | Promise<T> | ((oldValue: T) => Promise<T>)) => {
			setAsyncState(normalizeAsyncInput(newState, resolvedState));
		},
		[resolvedState],
	);

	return [resolvedState, setState];
}
