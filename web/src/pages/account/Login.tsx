import { useContext, useState, type FormEvent } from 'react';
import { Anchor, Button, Container, Paper, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { Link, Navigate, useLocation } from 'react-router';
import { UserContext } from '../../auth.ts';
import { login, register } from '../../services/auth.ts';
import { loginDestination } from '../../utils/auth.ts';
import { errorMessage } from '../../utils/error.ts';

export default function Login({ signup = false }: { signup?: boolean }) {
	const user = useContext(UserContext);
	const location = useLocation();
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [error, setError] = useState('');
	const [pending, setPending] = useState(false);
	const destination = loginDestination(location.search);
	if (user) return <Navigate replace to={destination} />;

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError('');
		setPending(true);
		try {
			await (signup ? register : login)({ email, password });
			// A fresh document discards all data and pending requests from the previous account.
			window.location.replace(destination);
		} catch (error) {
			setError(errorMessage(error));
			setPending(false);
		}
	}

	return (
		<Container size={420} py="xl">
			<Paper withBorder p="xl" radius="md">
				<form onSubmit={submit}>
					<Stack>
						<Title order={1}>{signup ? '회원가입' : '로그인'}</Title>
						{!signup &&
							new URLSearchParams(location.search).has(
								'passwordChanged'
							) && (
								<Text role="status">
									비밀번호를 변경했습니다. 다시 로그인하세요.
								</Text>
							)}
						<TextInput
							label="이메일"
							type="email"
							autoComplete="username"
							required
							maxLength={254}
							value={email}
							onChange={(event) => setEmail(event.currentTarget.value)}
						/>
						<PasswordInput
							label="비밀번호"
							description="공백을 포함하여 10~128자"
							autoComplete={signup ? 'new-password' : 'current-password'}
							required
							minLength={10}
							maxLength={128}
							value={password}
							onChange={(event) => setPassword(event.currentTarget.value)}
						/>
						{error && (
							<Text c="red" role="alert">
								{error}
							</Text>
						)}
						<Button type="submit" loading={pending}>
							{signup ? '가입하기' : '로그인'}
						</Button>
						<Anchor
							component={Link}
							to={`${signup ? '/login' : '/register'}${location.search}`}
						>
							{signup ? '로그인으로 돌아가기' : '계정 만들기'}
						</Anchor>
					</Stack>
				</form>
			</Paper>
		</Container>
	);
}
