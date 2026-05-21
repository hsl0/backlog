import {
	Center,
	Stack,
	ThemeIcon,
	Title,
	Text,
	Code,
	Accordion,
	Button,
} from '@mantine/core';
import { IconDatabaseOff, IconRefresh } from '@tabler/icons-react';
import type { FallbackProps } from 'react-error-boundary';

interface EelError {
	errorText: string;
	errorTraceback: string;
}

function parseEelError(error: unknown): EelError | null {
	if (error && typeof error === 'object' && 'errorText' in error) {
		return error as EelError;
	}
	return null;
}

export default function DBErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
	const eelError = parseEelError(error);
	const fallbackMessage = error instanceof Error ? error.message : String(error);

	return (
		<Center mih="100vh" py="xl">
			<Stack align="center" gap="md" maw={560} p="xl" w="100%">
				<ThemeIcon size={64} radius="xl" color="red" variant="light">
					<IconDatabaseOff size={36} />
				</ThemeIcon>
				<Title order={2} ta="center">
					데이터베이스 연결 실패
				</Title>
				<Text c="dimmed" ta="center">
					{eelError?.errorText}
				</Text>

				{eelError ? (
					<Accordion w="100%" variant="separated">
						<Accordion.Item value="traceback">
							<Accordion.Control>상세</Accordion.Control>
							<Accordion.Panel>
								<Code
									block
									style={{
										whiteSpace: 'pre-wrap',
										fontSize: '0.75rem',
									}}
								>
									{eelError.errorTraceback}
								</Code>
							</Accordion.Panel>
						</Accordion.Item>
					</Accordion>
				) : (
					<Code block w="100%" style={{ wordBreak: 'break-all' }}>
						{fallbackMessage}
					</Code>
				)}
				<Button
					leftSection={<IconRefresh size={16} />}
					variant="light"
					color="red"
					onClick={resetErrorBoundary}
				>
					다시 시도
				</Button>
			</Stack>
		</Center>
	);
}
