import { Badge, Card, Group, Text } from '@mantine/core';
import { IconClock } from '@tabler/icons-react';
import type { CalendarEvent } from '../../../dto/CalendarEvent';
import styles from '../Calendar.module.css';

function hasPassed(date: string, startTime: string): boolean {
	const [y, m, d] = date.split('-').map(Number);
	const [h, min] = startTime.split(':').map(Number);
	return new Date(y, m - 1, d, h, min) < new Date();
}

function planBadge(event: CalendarEvent) {
	if (event.type !== 'plan') return null;
	const passed = hasPassed(event.date, event.startTime);
	if (event.done != null && event.done > 0) {
		if (event.done >= event.estimated)
			return <Badge size="xs" color="green" variant="light">완료</Badge>;
		if (passed)
			return <Badge size="xs" color="yellow" variant="light">부분</Badge>;
	}
	if (event.done === 0 && passed) {
		return <Badge size="xs" color="red" variant="light">누락</Badge>;
	}
	return null;
}

export default function EventCard({
	event,
	onClick,
}: {
	event: CalendarEvent;
	onClick?: () => void;
}) {
	const color = event.type === 'plan' ? 'blue' : 'teal';
	return (
		<Card
			radius="sm"
			p="xs"
			className={styles.eventCard}
			onClick={onClick}
			style={{
				backgroundColor: `var(--mantine-color-${color}-1)`,
				borderLeft: `3px solid var(--mantine-color-${color}-6)`,
			}}
		>
			<Group justify="space-between" gap="xs" wrap="nowrap">
				<Text size="sm" fw={600} lineClamp={1}>
					{event.name}
				</Text>
				{planBadge(event)}
			</Group>
			<Group gap={4} mt={2}>
				<IconClock size={12} />
				<Text size="xs" c="dimmed">
					{event.startTime} · {event.estimated}h
				</Text>
			</Group>
		</Card>
	);
}
