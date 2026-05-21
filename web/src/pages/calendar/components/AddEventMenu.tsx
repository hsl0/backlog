import { ActionIcon, Menu } from '@mantine/core';
import { IconCalendarPlus, IconPlus, IconRepeat } from '@tabler/icons-react';

interface Props {
	date: string;
	time?: string;
	onPlanClick?: (date: string, time?: string) => void;
	onRoutineClick?: (date: string, time?: string) => void;
}

export default function AddEventMenu({
	date,
	time,
	onPlanClick,
	onRoutineClick,
}: Props) {
	return (
		<Menu shadow="sm" width={140}>
			<Menu.Target>
				<ActionIcon
					size="sm"
					variant="subtle"
					aria-label="추가"
					onClick={(event) => event.stopPropagation()}
				>
					<IconPlus size={16} />
				</ActionIcon>
			</Menu.Target>
			<Menu.Dropdown>
				<Menu.Item
					leftSection={<IconCalendarPlus size={14} />}
					onClick={() => onPlanClick?.(date, time)}
				>
					일정 추가
				</Menu.Item>
				<Menu.Item
					leftSection={<IconRepeat size={14} />}
					onClick={() => onRoutineClick?.(date, time)}
				>
					루틴 추가
				</Menu.Item>
			</Menu.Dropdown>
		</Menu>
	);
}
