import { ActionIcon, Affix, Menu } from '@mantine/core';
import {
	IconCalendarEventFilled,
	IconClock,
	IconListCheck,
	IconPlus,
} from '@tabler/icons-react';

import styles from './CreateButton.module.css';

interface Props {
	onTaskClick?: () => void;
	onPlanClick?: () => void;
	onRoutineClick?: () => void;
}

export default function CreateButton({
	onTaskClick,
	onPlanClick,
	onRoutineClick,
}: Props) {
	return (
		<Affix position={{ bottom: 20, right: 20 }}>
			<Menu>
				<Menu.Target>
					<ActionIcon size="xl">
						<IconPlus />
					</ActionIcon>
				</Menu.Target>

				<Menu.Dropdown>
					<Menu.Item
						leftSection={<IconListCheck className={styles.MenuItemIcon} />}
						onClick={onTaskClick}
					>
						할 일 추가
					</Menu.Item>
					<Menu.Item
						leftSection={<IconClock className={styles.MenuItemIcon} />}
						onClick={onRoutineClick}
					>
						루틴 추가
					</Menu.Item>
					<Menu.Item
						leftSection={
							<IconCalendarEventFilled className={styles.MenuItemIcon} />
						}
						onClick={onPlanClick}
					>
						일정 추가
					</Menu.Item>
				</Menu.Dropdown>
			</Menu>
		</Affix>
	);
}
