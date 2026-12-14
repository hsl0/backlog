import { useContext, useState, type FormEvent } from 'react';
import { Container, Button, Paper, PasswordInput, Stack, Text, Title } from '@mantine/core';
import { UserContext } from '../../auth.ts';
import { changePassword } from '../../services/auth.ts';
import { errorMessage } from '../../utils/error.ts';

export default function Account() {
	const user = useContext(UserContext)!;
	const [currentPassword, setCurrentPassword] = useState('');
	const [newPassword, setNewPassword] = useState('');
	const [error, setError] = useState('');
	const [pending, setPending] = useState(false);

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError('');
		setPending(true);
		try {
			await changePassword({ current_password: currentPassword, new_password: newPassword });
			window.location.replace('/login?passwordChanged=1');
		} catch (error) {
			setError(errorMessage(error));
			setPending(false);
		}
	}

	return (
		<Container size={480} py="xl">
			<Paper withBorder p="xl" radius="md">
				<form onSubmit={submit}>
					<Stack>
						<Title order={1}>계정</Title>
						<Text>{user.email}</Text>
						<Title order={2}>비밀번호 변경</Title>
						<PasswordInput
							label="현재 비밀번호"
							autoComplete="current-password"
							required
							minLength={10}
							maxLength={128}
							value={currentPassword}
							onChange={(event) =>
								setCurrentPassword(event.currentTarget.value)
							}
						/>
						<PasswordInput
							label="새 비밀번호"
							description="공백을 포함하여 10~128자"
							autoComplete="new-password"
							required
							minLength={10}
							maxLength={128}
							value={newPassword}
							onChange={(event) =>
								setNewPassword(event.currentTarget.value)
							}
						/>
						<Text size="sm" c="dimmed">
							변경 후 모든 기기에서 로그아웃됩니다.
						</Text>
						{error && (
							<Text c="red" role="alert">
								{error}
							</Text>
						)}
						<Button type="submit" loading={pending}>
							비밀번호 변경
						</Button>
					</Stack>
				</form>
			</Paper>
		</Container>
	);
}
