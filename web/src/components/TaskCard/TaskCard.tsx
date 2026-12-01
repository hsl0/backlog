import { Badge, Card, Group, Progress, Stack, Text, UnstyledButton } from '@mantine/core';
import { IconSubtask } from '@tabler/icons-react';
import { Link } from 'react-router';
import type { Task } from '../../dto/Task';
import { deadlineBarProps } from '../../utils/deadline';
import { fromUtc } from '../../utils/time.ts';
import styles from './TaskCard.module.css';

export type DraggedTask = {
	taskId: number;
	estimated: number;
};

function formatDeadline(iso: string): string {
	const [, m, d] = fromUtc(iso).date.split('-').map(Number);
	return `~${m}/${d}`;
}

interface Props {
	task: Task;
	onClick: () => void;
	draggable?: boolean;
	onTaskDragStart?: (task: DraggedTask) => void;
	onTaskDragEnd?: () => void;
	onParentTaskClick?: (taskId: number) => void;
}

export default function TaskCard({
	task,
	onClick,
	draggable = false,
	onTaskDragStart,
	onTaskDragEnd,
	onParentTaskClick,
}: Props) {
	const progress =
		task.estimated > 0 ? Math.round((task.done / task.estimated) * 100) : 0;
	const done = task.done >= task.estimated;
	const unplanned = Math.max(task.estimated - task.planned, 0) || 1;
	const dlBar = task.deadline ? deadlineBarProps(task.deadline) : null;

	return (
		<Card
			className={styles.taskCard}
			data-task-id={task.id ?? undefined}
			onClick={onClick}
			withBorder
			radius="md"
			p="md"
			draggable={draggable && task.id != null}
			onDragStart={(event) => {
				if (!draggable || task.id == null) return;
				event.dataTransfer.effectAllowed = 'copy';
				onTaskDragStart?.({ taskId: task.id, estimated: unplanned });
				event.dataTransfer.setData(
					'application/x-backlog-task',
					JSON.stringify({ taskId: task.id, estimated: unplanned }),
				);
			}}
			onDragEnd={onTaskDragEnd}
			style={{ cursor: draggable ? 'grab' : 'pointer' }}
		>
			<Group justify="space-between" align="flex-start" gap="xs">
				<Text fw={600} size="md" lineClamp={2} style={{ flex: 1, minWidth: 0 }}>
					{task.name ?? '(이름 없음)'}
				</Text>
				<Stack gap={4} align="flex-end" style={{ minWidth: 72 }}>
					<Progress
						value={progress}
						size="sm"
						color={done ? 'green' : 'blue'}
						style={{ width: 72 }}
					/>
					{done ? (
						<Badge color="green" variant="light" size="xs">
							완료
						</Badge>
					) : (
						<Text size="xs" c="dimmed">
							{task.done}h / {task.estimated}h
						</Text>
					)}
					{dlBar && (
						<>
							<Progress
								value={dlBar.value}
								size="sm"
								color={dlBar.color}
								style={{ width: 72 }}
							/>
							<Group gap={4} justify="space-between" style={{ width: 72 }}>
								<Text size="xs" c="dimmed">
									{formatDeadline(task.deadline!)}
								</Text>
								<Text size="xs" c={dlBar.color} fw={500}>
									{dlBar.label}
								</Text>
							</Group>
						</>
					)}
				</Stack>
			</Group>
			{task.supertaskid != null && (
				<Group gap="xs" mt={4}>
					<IconSubtask size={14} aria-label="상위 작업" title="상위 작업" />
					<UnstyledButton
						component={Link}
						to={`/task/${task.supertaskid}`}
						className={styles.parentTaskButton}
						onClick={(event) => {
							event.preventDefault();
							event.stopPropagation();
							onParentTaskClick?.(task.supertaskid!);
						}}
					>
						<Text size="sm" c="dimmed">
							{task.supertaskname ?? '이름 없음'}
						</Text>
					</UnstyledButton>
				</Group>
			)}
		</Card>
	);
}
