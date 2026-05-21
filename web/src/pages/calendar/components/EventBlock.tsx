import { Text, Tooltip } from '@mantine/core';
import type { CalendarEvent } from '../../../dto/CalendarEvent';
import styles from '../Calendar.module.css';

const HOUR_HEIGHT = 60;

interface Props {
	event: CalendarEvent;
	gridStartHour: number;
	onClick?: () => void;
}

export default function EventBlock({ event, gridStartHour, onClick }: Props) {
	const [sh, sm] = event.startTime.split(':').map(Number);
	const top = (sh * 60 + sm - gridStartHour * 60) * (HOUR_HEIGHT / 60);
	const height = Math.max(event.estimated * HOUR_HEIGHT, 18);
	const [y, mo, day] = event.date.split('-').map(Number);
	const passed = new Date(y, mo - 1, day, sh, sm) < new Date();
	const completed = event.type === 'plan' && event.done != null && event.done >= event.estimated;
	const partial = event.type === 'plan' && event.done != null && event.done > 0 && event.done < event.estimated;
	const color =
		event.type !== 'plan' ? 'teal'
		: completed ? 'green'
		: partial ? 'yellow'
		: event.done === 0 && passed ? 'red'
		: 'blue';

	const doneLabel =
		event.type !== 'plan' ? null
		: completed ? '완료'
		: partial ? `${event.done}h`
		: event.done === 0 && passed ? '누락'
		: null;

	return (
		<Tooltip
			label={`${event.startTime}  ${event.name} (${event.estimated}h)`}
			withArrow
			position="right"
		>
			<div
				className={styles.eventBlock}
				onClick={onClick}
				style={{
					top,
					height,
					backgroundColor: `var(--mantine-color-${color}-1)`,
					borderLeft: `3px solid var(--mantine-color-${color}-6)`,
				}}
			>
				<Text size="xs" fw={600} lineClamp={1}>
					{event.name}
				</Text>
				<Text size="xs" c="dimmed">
					{event.startTime}
					{doneLabel && (
						<Text span size="xs" c={`${color}.6`} fw={500} ml={4}>
							{doneLabel}
						</Text>
					)}
				</Text>
			</div>
		</Tooltip>
	);
}
