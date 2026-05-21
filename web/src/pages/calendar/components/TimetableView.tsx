import { Menu, ScrollArea, Text } from '@mantine/core';
import { IconCalendarPlus, IconRepeat } from '@tabler/icons-react';
import type { DragEvent } from 'react';
import { useState } from 'react';
import type { CalendarEvent } from '../../../dto/CalendarEvent';
import EventBlock from './EventBlock';
import styles from '../Calendar.module.css';

const HOUR_HEIGHT = 60;
const DAY_START = 6;
const DAY_END = 24;
const DAY_NAMES_KO = ['일', '월', '화', '수', '목', '금', '토'];

function parseDayOfWeek(dateStr: string): number {
	const [y, m, d] = dateStr.split('-').map(Number);
	return new Date(y, m - 1, d).getDay();
}

interface Props {
	events: CalendarEvent[];
	weekDates: string[];
	onEventClick?: (event: CalendarEvent) => void;
	onAddPlan?: (date: string, time?: string, estimated?: number) => void;
	onAddRoutine?: (date: string, time?: string, endTime?: string) => void;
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

type TimeRangeSelection = {
	date: string;
	startHour: number;
	endHour: number;
};

type DropPreview = {
	date: string;
	startHour: number;
	estimated: number;
};

function formatHour(hour: number): string {
	return `${String(hour).padStart(2, '0')}:00`;
}

function normalizeSelection(selection: TimeRangeSelection): {
	startHour: number;
	endHour: number;
	estimated: number;
} {
	const startHour = Math.min(selection.startHour, selection.endHour);
	const endHour = Math.max(selection.startHour, selection.endHour) + 1;
	return {
		startHour,
		endHour,
		estimated: endHour - startHour,
	};
}

function getTodayStr(): string {
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getGapToNextEvent(startHour: number, dayEvents: CalendarEvent[]): number | null {
	let minNext: number | null = null;
	for (const e of dayEvents) {
		const [h, m] = e.startTime.split(':').map(Number);
		const t = h + m / 60;
		if (t > startHour && (minNext === null || t < minNext)) {
			minNext = t;
		}
	}
	return minNext === null ? null : minNext - startHour;
}

function capToGap(estimated: number, startHour: number, dayEvents: CalendarEvent[]): number {
	const gap = getGapToNextEvent(startHour, dayEvents);
	if (gap === null) return estimated;
	return Math.floor(Math.min(estimated, gap) * 2) / 2;
}

export default function TimetableView({
	events,
	weekDates,
	onEventClick,
	onAddPlan,
	onAddRoutine,
	onTaskDrop,
	draggedTask,
}: Props) {
	const todayStr = getTodayStr();
	const [dragSelection, setDragSelection] =
		useState<TimeRangeSelection | null>(null);
	const [openSelection, setOpenSelection] =
		useState<TimeRangeSelection | null>(null);
	const [dropPreview, setDropPreview] = useState<DropPreview | null>(null);

	const earlyEvents = events.filter(
		(e) => parseInt(e.startTime.split(':')[0]) < DAY_START,
	);
	const hasEarlyHours = earlyEvents.length > 0;

	const gridStartHour = hasEarlyHours
		? Math.min(...earlyEvents.map((e) => parseInt(e.startTime.split(':')[0])))
		: DAY_START;

	const totalHours = DAY_END - gridStartHour;
	const hours = Array.from({ length: totalHours }, (_, i) => gridStartHour + i);
	const gridHeight = totalHours * HOUR_HEIGHT;

	return (
		<ScrollArea>
			<div className={styles.timetable}>
				<div className={styles.timetableHeader}>
					<div className={styles.timeGutter} />
					{weekDates.map((date) => {
						const [, m, d] = date.split('-').map(Number);
						const dow = parseDayOfWeek(date);
						const isToday = date === todayStr;
						return (
							<div
								key={date}
								className={`${styles.timetableDayHeader} ${isToday ? styles.timetableDayHeaderToday : ''}`}
							>
								<Text size="xs" c={isToday ? 'blue' : 'dimmed'} fw={isToday ? 600 : undefined}>
									{DAY_NAMES_KO[dow]}
								</Text>
								<Text size="sm" fw={isToday ? 700 : 500} c={isToday ? 'blue' : undefined}>
									{m}/{d}
								</Text>
							</div>
						);
					})}
				</div>

				<div className={styles.timetableBody}>
					<div className={styles.timeGutter}>
						{hours.map((h) => (
							<div
								key={h}
								className={styles.timeSlotLabel}
								style={{ height: HOUR_HEIGHT }}
							>
								<Text size="xs" c="dimmed">
									{String(h).padStart(2, '0')}:00
								</Text>
							</div>
						))}
					</div>

					{weekDates.map((date) => {
						const dayEvents = events.filter((e) => e.date === date);
						const activeSelection =
							dragSelection?.date === date
								? dragSelection
								: openSelection?.date === date
									? openSelection
									: null;
						const normalizedSelection = activeSelection
							? normalizeSelection(activeSelection)
							: null;
						const activeDropPreview =
							dropPreview?.date === date ? dropPreview : null;

						const isToday = date === todayStr;
						return (
							<div
								key={date}
								className={`${styles.timetableColumn} ${isToday ? styles.timetableColumnToday : ''}`}
								style={{ height: gridHeight }}
								onMouseLeave={() => {
									setDragSelection(null);
									setDropPreview(null);
								}}
							>
								{(() => {
									const menuSel =
										openSelection?.date === date
											? normalizeSelection(openSelection)
											: null;
									return menuSel ? (
										<Menu
											shadow="sm"
											width={140}
											opened={true}
											onChange={(opened) => {
												if (!opened) setOpenSelection(null);
											}}
										>
											<Menu.Target>
												<div
													style={{
														position: 'absolute',
														top:
															(menuSel.startHour - gridStartHour) *
															HOUR_HEIGHT,
														left: 0,
														width: '100%',
														height: 1,
														pointerEvents: 'none',
													}}
												/>
											</Menu.Target>
											<Menu.Dropdown>
												<Menu.Item
													leftSection={<IconCalendarPlus size={14} />}
													onClick={() => {
														onAddPlan?.(
															date,
															formatHour(menuSel.startHour),
															menuSel.estimated,
														);
														setOpenSelection(null);
													}}
												>
													일정 추가
												</Menu.Item>
												<Menu.Item
													leftSection={<IconRepeat size={14} />}
													onClick={() => {
														onAddRoutine?.(
															date,
															formatHour(menuSel.startHour),
															formatHour(menuSel.endHour),
														);
														setOpenSelection(null);
													}}
												>
													루틴 추가
												</Menu.Item>
											</Menu.Dropdown>
										</Menu>
									) : null;
								})()}
								{hours.map((h) => (
									<button
										key={`slot-${h}`}
										type="button"
										className={styles.timeSlotButton}
										style={{
											top: (h - gridStartHour) * HOUR_HEIGHT,
											height: HOUR_HEIGHT,
										}}
										aria-label={`${date} ${formatHour(h)} 추가`}
										onMouseDown={(event) => {
											if (event.button !== 0) {
												return;
											}
											event.preventDefault();
											setOpenSelection(null);
											setDragSelection({
												date,
												startHour: h,
												endHour: h,
											});
										}}
										onMouseEnter={() => {
											setDragSelection((selection) =>
												selection?.date === date
													? { ...selection, endHour: h }
													: selection,
											);
										}}
										onMouseUp={(event) => {
											if (event.button !== 0) {
												return;
											}
											event.preventDefault();
											setDragSelection((selection) => {
												if (selection?.date === date) {
													setOpenSelection({ ...selection, endHour: h });
												}
												return null;
											});
										}}
										onDragOver={(event) => {
											event.preventDefault();
											const task =
												parseDroppedTask(event) ?? draggedTask;
											if (task) {
												setDropPreview({
													date,
													startHour: h,
													estimated: capToGap(task.estimated ?? 1, h, dayEvents),
												});
											}
										}}
										onDragLeave={(event) => {
											if (
												!event.currentTarget.parentElement?.contains(
													event.relatedTarget as Node | null,
												)
											) {
												setDropPreview(null);
											}
										}}
										onDrop={(event) => {
											const task =
												parseDroppedTask(event) ?? draggedTask;
											if (task) {
												setDropPreview(null);
												onTaskDrop?.(
													date,
													formatHour(h),
													task.taskId,
													capToGap(task.estimated ?? 1, h, dayEvents),
												);
											}
										}}
									/>
								))}
								{hours.map((h) => (
									<div
										key={h}
										className={styles.hourLine}
										style={{ top: (h - gridStartHour) * HOUR_HEIGHT }}
									/>
								))}
								{normalizedSelection && (
									<div
										className={styles.timeRangeSelection}
										style={{
											top:
												(normalizedSelection.startHour - gridStartHour) *
												HOUR_HEIGHT,
											height:
												(normalizedSelection.endHour -
													normalizedSelection.startHour) *
												HOUR_HEIGHT,
										}}
									>
										<Text size="xs" fw={600}>
											{formatHour(normalizedSelection.startHour)} -{' '}
											{formatHour(normalizedSelection.endHour)}
										</Text>
									</div>
								)}
								{activeDropPreview && (
									<div
										className={styles.dropPreview}
										style={{
											top:
												(activeDropPreview.startHour - gridStartHour) *
												HOUR_HEIGHT,
											height:
												Math.max(activeDropPreview.estimated, 0.5) *
												HOUR_HEIGHT,
										}}
									>
										<Text size="xs" fw={600}>
											{formatHour(activeDropPreview.startHour)}에 배치
										</Text>
									</div>
								)}
								{dayEvents.map((e, i) => (
									<EventBlock
										key={`${e.type}-${e.id}-${i}`}
										event={e}
										gridStartHour={gridStartHour}
										onClick={() => onEventClick?.(e)}
									/>
								))}
							</div>
						);
					})}
				</div>
			</div>
		</ScrollArea>
	);
}
