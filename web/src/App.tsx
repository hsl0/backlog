import { Suspense, useState } from 'react';
import { LoadingOverlay, MantineProvider } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import { ErrorBoundary } from 'react-error-boundary';
import Router from './Router.tsx';
import WaitFor from './components/Await/Await.tsx';
import DBErrorFallback from './components/DBErrorFallback/DBErrorFallback.tsx';
import { waitDBConnection } from './services/db.ts';

import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import 'dayjs/locale/ko';
import './index.css';

export default function App() {
	const [connection, setConnection] = useState(waitDBConnection);

	return (
		<MantineProvider>
			<DatesProvider settings={{ locale: 'ko', firstDayOfWeek: 0 }}>
				<ErrorBoundary
					FallbackComponent={DBErrorFallback}
					onReset={() => setConnection(waitDBConnection())}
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
						<WaitFor promise={connection}>
							<Router />
						</WaitFor>
					</Suspense>
				</ErrorBoundary>
			</DatesProvider>
		</MantineProvider>
	);
}
