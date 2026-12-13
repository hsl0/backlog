import { Suspense, useState } from 'react';
import { LoadingOverlay, MantineProvider } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import { ErrorBoundary } from 'react-error-boundary';
import Router from './Router.tsx';
import DBErrorFallback from './components/DBErrorFallback/DBErrorFallback.tsx';
import { waitDBConnection } from './services/db.ts';
import { getCurrentUser } from './services/auth.ts';

import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import 'dayjs/locale/ko';
import './index.css';

function loadApplication() {
	return Promise.all([waitDBConnection(), getCurrentUser()]).then(([, user]) => user);
}

export default function App() {
	const [connection, setConnection] = useState(loadApplication);

	return (
		<MantineProvider>
			<DatesProvider settings={{ locale: 'ko', firstDayOfWeek: 0 }}>
				<ErrorBoundary
					FallbackComponent={DBErrorFallback}
					onReset={() => setConnection(loadApplication())}
				>
					<Suspense
						fallback={
							<LoadingOverlay
								visible={true}
								zIndex={1000}
								overlayProps={{ radius: 'sm', blur: 2 }}
							/>
						}
					>
						<Router userPromise={connection} />
					</Suspense>
				</ErrorBoundary>
			</DatesProvider>
		</MantineProvider>
	);
}
