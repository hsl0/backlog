import { useState } from 'react';
import { Link, Outlet } from 'react-router';
import { Anchor, Button, Container, Group, Text } from '@mantine/core';
import { logout } from '../services/auth.ts';
import { errorMessage } from '../utils/error.ts';

import styles from './Layout.module.css';

export default function Layout() {
	const [error, setError] = useState('');
	const [pending, setPending] = useState(false);
	async function signOut() {
		setPending(true);
		setError('');
		try {
			await logout();
			window.location.replace('/login');
		} catch (error) {
			setError(errorMessage(error));
			setPending(false);
		}
	}
	return (
		<Container className={styles.container} fluid>
			<Group component="nav" aria-label="주 메뉴" justify="flex-end" p="xs">
				<Anchor component={Link} to="/calendar">일정</Anchor>
				<Anchor component={Link} to="/tasks">할 일</Anchor>
				<Anchor component={Link} to="/account">계정</Anchor>
				<Button variant="subtle" size="compact-sm" loading={pending} onClick={signOut}>로그아웃</Button>
			</Group>
			{error && <Text c="red" role="alert" px="md">{error}</Text>}
			<Outlet />
		</Container>
	);
}
