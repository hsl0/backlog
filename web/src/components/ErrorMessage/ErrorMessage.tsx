import { Center, Stack, Text, Button } from '@mantine/core';
import { IconAlertCircle, IconRefresh } from '@tabler/icons-react';
import type { FallbackProps } from 'react-error-boundary';
import { errorMessage } from '../../utils/error';

interface InlineErrorProps extends FallbackProps {
	minHeight?: number | string;
}

export default function ErrorMessage({
	error,
	resetErrorBoundary,
	minHeight = 200,
}: InlineErrorProps) {
	return (
		<Center mih={minHeight} py="md">
			<Stack align="center" gap="xs" maw={480} w="100%">
				<IconAlertCircle size={32} color="var(--mantine-color-red-6)" />
				<Text fw={600} c="red">
					오류가 발생했습니다
				</Text>
				<Text size="sm" c="dimmed" ta="center" style={{ wordBreak: 'break-word' }}>
					{errorMessage(error)}
				</Text>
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
