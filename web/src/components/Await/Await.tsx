import { use, type PropsWithChildren } from 'react';

/** Suspends until `promise` resolves; rejections go to the nearest ErrorBoundary. */
export default function WaitFor({
	children,
	promise,
}: PropsWithChildren<{ promise: Promise<unknown> }>) {
	use(promise);

	return children;
}
