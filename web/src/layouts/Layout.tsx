import { Outlet } from 'react-router';
import { Container } from '@mantine/core';

import styles from './Layout.module.css';

export default function Layout() {
	return (
		<Container className={styles.container} fluid>
			<Outlet />
		</Container>
	);
}
