import { Center, Stack, ThemeIcon, Title, Text, Button } from '@mantine/core';
import { IconDatabaseOff, IconRefresh } from '@tabler/icons-react';
import type { FallbackProps } from 'react-error-boundary';
import { errorMessage } from '../../utils/error';

export default function DBErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
	return (
		<Center mih="100vh" py="xl">
			<Stack align="center" gap="md" maw={560} p="xl" w="100%">
				<ThemeIcon size={64} radius="xl" color="red" variant="light">
					<IconDatabaseOff size={36} />
				</ThemeIcon>
				<Title order={2} ta="center">
					데이터베이스 연결 실패
				</Title>
				<Text c="dimmed" ta="center" style={{ wordBreak: 'break-word' }}>
					{errorMessage(error)}
				</Text>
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
