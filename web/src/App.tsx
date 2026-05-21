import { Suspense, useState } from 'react';
import { LoadingOverlay, MantineProvider } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import { ErrorBoundary } from 'react-error-boundary';
import Router from './Router.tsx';
import AfterInit from './components/AfterInit/AfterInit.tsx';
import DBErrorFallback from './components/DBErrorFallback/DBErrorFallback.tsx';

import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import 'dayjs/locale/ko';
import './index.css';

export default function App() {
	const [waitKey, setWaitKey] = useState(0);

	return (
		<MantineProvider>
			<DatesProvider settings={{ locale: 'ko', firstDayOfWeek: 0 }}>
				<ErrorBoundary
					FallbackComponent={DBErrorFallback}
					onReset={() => setWaitKey((waitKey) => waitKey + 1)}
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
						<AfterInit key={waitKey}>
							<Router />
						</AfterInit>
					</Suspense>
				</ErrorBoundary>
			</DatesProvider>
		</MantineProvider>
	);
}
