import { Center, Group, ScrollArea, Stack, Text, Title } from '@mantine/core';
import type { DragEvent } from 'react';
import { useState } from 'react';
import type { CalendarEvent } from '../../../dto/CalendarEvent';
import AddEventMenu from './AddEventMenu';
import EventCard from './EventCard';
import styles from '../Calendar.module.css';

const DAY_NAMES_KO = ['일', '월', '화', '수', '목', '금', '토'];

function formatDateLabel(dateStr: string): string {
	const [year, month, day] = dateStr.split('-').map(Number);
	const dow = new Date(year, month - 1, day).getDay();
	return `${month}월 ${day}일 (${DAY_NAMES_KO[dow]})`;
}

interface Props {
	events: CalendarEvent[];
	weekDates: string[];
	onEventClick?: (event: CalendarEvent) => void;
	onAddPlan?: (date: string, time?: string) => void;
	onAddRoutine?: (date: string, time?: string) => void;
	draggedTask?: { taskId: number; estimated: number } | null;
	onTaskDrop?: (
		date: string,
		time: string | undefined,
		taskId: number,
		estimated?: number,
	) => void;
}

function parseDroppedTask(event: DragEvent): {
	taskId: number;
	estimated?: number;
} | null {
	const raw = event.dataTransfer.getData('application/x-backlog-task');
	if (!raw) {
		return null;
	}

	try {
		const data = JSON.parse(raw) as { taskId?: number; estimated?: number };
		return data.taskId ? { taskId: data.taskId, estimated: data.estimated } : null;
	} catch {
		return null;
	}
}

function getTodayStr(): string {
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function ListView({
	events,
	weekDates,
	onEventClick,
	onAddPlan,
	onAddRoutine,
	onTaskDrop,
	draggedTask,
}: Props) {
	const isWeekView = weekDates.length > 1;
	const todayStr = getTodayStr();
	const [dragOverDate, setDragOverDate] = useState<string | null>(null);

	if (!isWeekView) {
		const date = weekDates[0];
		const isToday = date === todayStr;
		return events.length === 0 ? (
			<Stack gap="xs">
				<Group justify="space-between">
					<Title order={6} c={isToday ? 'blue' : undefined}>{formatDateLabel(date)}</Title>
					<AddEventMenu
						date={date}
						onPlanClick={onAddPlan}
						onRoutineClick={onAddRoutine}
					/>
				</Group>
				<Center
					h={200}
					className={`${styles.dropTarget} ${
						dragOverDate === date ? styles.dropTargetActive : ''
					}`}
					onDragOver={(event) => {
						event.preventDefault();
						if (draggedTask ?? parseDroppedTask(event)) {
							setDragOverDate(date);
						}
					}}
					onDragLeave={() => setDragOverDate(null)}
					onDrop={(event) => {
						const task = parseDroppedTask(event) ?? draggedTask;
						if (task) {
							setDragOverDate(null);
							onTaskDrop?.(date, undefined, task.taskId, task.estimated);
						}
					}}
				>
					{dragOverDate === date ? (
						<Text size="sm" fw={600}>
							여기에 일정 추가
						</Text>
					) : (
						<Text c="dimmed">일정이 없습니다.</Text>
					)}
				</Center>
			</Stack>
		) : (
			<Stack
				gap="sm"
				className={`${styles.dropTarget} ${isToday ? styles.weekListDayToday : ''} ${
					dragOverDate === date ? styles.dropTargetActive : ''
				}`}
					onDragOver={(event) => {
						event.preventDefault();
					if (draggedTask ?? parseDroppedTask(event)) {
						setDragOverDate(date);
					}
				}}
				onDragLeave={() => setDragOverDate(null)}
				onDrop={(event) => {
					const task = parseDroppedTask(event) ?? draggedTask;
					if (task) {
						setDragOverDate(null);
						onTaskDrop?.(date, undefined, task.taskId, task.estimated);
					}
				}}
			>
				<Group justify="space-between">
					<Title order={6} c={isToday ? 'blue' : undefined}>{formatDateLabel(date)}</Title>
					<AddEventMenu
						date={date}
						onPlanClick={onAddPlan}
						onRoutineClick={onAddRoutine}
					/>
				</Group>
				<Stack gap="sm">
					{dragOverDate === date && (
						<div className={styles.dropListPreview}>
							<Text size="xs" fw={600}>
								여기에 일정 추가
							</Text>
						</div>
					)}
					{events.map((e, i) => (
						<EventCard
							key={`${e.type}-${e.id}-${i}`}
							event={e}
							onClick={() => onEventClick?.(e)}
						/>
					))}
				</Stack>
			</Stack>
		);
	}

	return (
		<ScrollArea>
			<div className={styles.weekList}>
				{weekDates.map((date) => {
					const dayEvents = events.filter((e) => e.date === date);
					const isToday = date === todayStr;
					return (
						<div
							key={date}
							className={`${styles.weekListDay} ${styles.dropTarget} ${isToday ? styles.weekListDayToday : ''} ${
								dragOverDate === date ? styles.dropTargetActive : ''
							}`}
							onDragOver={(event) => {
								event.preventDefault();
								if (draggedTask ?? parseDroppedTask(event)) {
									setDragOverDate(date);
								}
							}}
							onDragLeave={() => setDragOverDate(null)}
							onDrop={(event) => {
								const task = parseDroppedTask(event) ?? draggedTask;
								if (task) {
									setDragOverDate(null);
									onTaskDrop?.(date, undefined, task.taskId, task.estimated);
								}
							}}
						>
							<Group justify="space-between" mb="xs" wrap="nowrap">
								<Title
									order={6}
									c={isToday ? 'blue' : dayEvents.length ? undefined : 'dimmed'}
								>
									{formatDateLabel(date)}
								</Title>
								<AddEventMenu
									date={date}
									onPlanClick={onAddPlan}
									onRoutineClick={onAddRoutine}
								/>
							</Group>
							{dayEvents.length === 0 ? (
								dragOverDate === date ? (
									<div className={styles.dropListPreview}>
										<Text size="xs" fw={600}>
											여기에 일정 추가
										</Text>
									</div>
								) : (
									<Text size="sm" c="dimmed">
										일정 없음
									</Text>
								)
							) : (
								<Stack gap="xs">
									{dayEvents.map((e, i) => (
										<EventCard
											key={`${e.type}-${e.id}-${i}`}
											event={e}
											onClick={() => onEventClick?.(e)}
										/>
									))}
									{dragOverDate === date && (
										<div className={styles.dropListPreview}>
											<Text size="xs" fw={600}>
												여기에 일정 추가
											</Text>
										</div>
									)}
								</Stack>
							)}
						</div>
					);
				})}
			</div>
		</ScrollArea>
	);
}
