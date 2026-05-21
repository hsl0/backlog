import {
	IconListCheck,
	IconCalendarMonthFilled,
	type TablerIcon,
} from '@tabler/icons-react';
import { Box, Center, Stack, Text } from '@mantine/core';
// import { MantineLogo } from '@mantinex/mantine-logo';
import classes from './NavbarMinimal.module.css';
import { NavLink, useLocation } from 'react-router';

interface NavbarLinkProps {
	icon: TablerIcon;
	label: string;
	active?: boolean;
	to: string;
}

function NavbarLink({ icon: Icon, label, active, to }: NavbarLinkProps) {
	return (
		<NavLink
			to={to}
			className={classes.link}
			data-active={active || undefined}
			aria-label={label}
		>
			<Center>
				<Stack gap={3} align="center">
					<Icon size={25} stroke={1.5} />
					<Box>
						<Text size="xs">{label}</Text>
					</Box>
				</Stack>
			</Center>
		</NavLink>
	);
}

const mockdata = [
	{ icon: IconListCheck, label: '할 일', to: '/tasks' },
	{ icon: IconCalendarMonthFilled, label: '일정', to: '/calendar' },
];

export function NavbarMinimal() {
	const location = useLocation();

	const links = mockdata.map((link) => (
		<NavbarLink
			{...link}
			key={link.label}
			active={
				link.to === location.pathname ||
				(link.to === '/tasks' && location.pathname.startsWith('/task/'))
			}
		/>
	));

	return (
		<nav className={classes.navbar}>
			<Center>{/* <MantineLogo type="mark" size={30} /> */}</Center>

			<div className={classes.navbarMain}>
				<Stack justify="center" gap="md">
					{links}
				</Stack>
			</div>

			<Stack justify="center" gap={0}>
				{/* <NavbarLink icon={IconSwitchHorizontal} label="Change account" />
				<NavbarLink icon={IconLogout} label="Logout" /> */}
			</Stack>
		</nav>
	);
}
