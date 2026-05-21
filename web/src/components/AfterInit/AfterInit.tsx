import { type PropsWithChildren } from 'react';
import { useAsyncState } from '../../useAsync';
import { waitDBConnection } from '../../services/db';

export default function AfterInit({ children }: PropsWithChildren) {
	const [isDone] = useAsyncState(waitDBConnection);

	return <>{isDone ? children : 'false'}</>;
}
