import { Center, Stack, Text, Code, Accordion, Button } from '@mantine/core';
import { IconAlertCircle, IconRefresh } from '@tabler/icons-react';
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

interface InlineErrorProps extends FallbackProps {
	minHeight?: number | string;
}

export default function ErrorMessage({
	error,
	resetErrorBoundary,
	minHeight = 200,
}: InlineErrorProps) {
	const eelError = parseEelError(error);
	const message =
		eelError?.errorText ?? (error instanceof Error ? error.message : String(error));
	const traceback = eelError?.errorTraceback;

	return (
		<Center mih={minHeight} py="md">
			<Stack align="center" gap="xs" maw={480} w="100%">
				<IconAlertCircle size={32} color="var(--mantine-color-red-6)" />
				<Text fw={600} c="red">
					오류가 발생했습니다
				</Text>
				<Text size="sm" c="dimmed" ta="center" style={{ wordBreak: 'break-word' }}>
					{message}
				</Text>
				{traceback && (
					<Accordion w="100%" variant="separated">
						<Accordion.Item value="traceback">
							<Accordion.Control fz="sm">상세</Accordion.Control>
							<Accordion.Panel>
								<Code
									block
									style={{ whiteSpace: 'pre-wrap', fontSize: '0.7rem' }}
								>
									{traceback}
								</Code>
							</Accordion.Panel>
						</Accordion.Item>
					</Accordion>
				)}
				<Button
					size="xs"
					leftSection={<IconRefresh size={14} />}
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
