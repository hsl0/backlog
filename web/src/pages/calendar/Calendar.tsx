import {
	Button,
	Center,
	Container,
	Group,
	Loader,
	SegmentedControl,
	Tabs,
	Text,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconCalendarPlus, IconListCheck, IconRepeat } from '@tabler/icons-react';
import { Suspense, use, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import type { Plan } from '../../dto/Plan';
import type { RoutineOutput } from '../../dto/Routine';
import type { CalendarEvent } from '../../dto/CalendarEvent';
import { getPlansBetween, getPlansByDate } from '../../services/plan';
import { getRoutinesBetween, getRoutinesByDay } from '../../services/routine';
import { getTaskById } from '../../services/task';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import CalendarNav from './components/CalendarNav';
import ListView from './components/ListView';
import TimetableView from './components/TimetableView';
import PlanModal from './components/PlanModal';
import RoutineModal from './components/RoutineModal';
import TaskModal from '../tasks/TaskModal';
import AddTaskModal from '../tasks/AddTaskModal';
import { TasksPanel } from '../tasks/Tasks';
import AddPlanModal, {
	type AddPlanInitialValues,
} from './components/AddPlanModal';
import AddRoutineModal, {
	type AddRoutineInitialValues,
} from './components/AddRoutineModal';
import type { Task } from '../../dto/Task';
import type { ViewScope } from './components/CalendarNav';
import type { Day } from '../../dto/Day';
import styles from './Calendar.module.css';

type DisplayMode = 'list' | 'timetable';
type DraggedTask = {
	taskId: number;
	estimated: number;
};

const DAY_ORDER: Day[] = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function toDateStr(date: Date): string {
	return date.toLocaleDateString('sv');
}

function parseDateStr(value: string): Date | null {
	const [year, month, day] = value.split('-').map(Number);
	if (!year || !month || !day) {
		return null;
	}
	return new Date(year, month - 1, day);
}

function getWeekStart(date: Date): Date {
	const d = new Date(date);
	d.setDate(d.getDate() - d.getDay());
	d.setHours(0, 0, 0, 0);
	return d;
}

function planToEvent(plan: Plan): CalendarEvent {
	const dt = new Date(plan.startdate);
	return {
		type: 'plan',
		id: plan.taskid,
		name: plan.taskname ?? '(이름 없음)',
		date: toDateStr(dt),
		startTime: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`,
		estimated: plan.estimated,
		done: plan.done,
	};
}

function routineToEvent(routine: RoutineOutput, date: string): CalendarEvent {
	return {
		type: 'routine',
		id: routine.id!,
		name: routine.name ?? '(이름 없음)',
		date,
		startTime: routine.starttime.slice(0, 5),
		estimated: routine.estimated,
	};
}

type WeekData = {
	weekStart: Date;
	plans: Promise<Plan[]>;
	routines: Promise<RoutineOutput[]>;
};

type DayData = {
	date: Date;
	plans: Promise<Plan[]>;
	routines: Promise<RoutineOutput[]>;
};

function makeWeekData(weekStart: Date): WeekData {
	const weekEnd = new Date(weekStart);
	weekEnd.setDate(weekStart.getDate() + 7);
	return {
		weekStart,
		plans: getPlansBetween(weekStart, weekEnd),
		routines: getRoutinesBetween(weekStart, weekEnd),
	};
}

function makeDayData(date: Date): DayData {
	const day = DAY_ORDER[date.getDay()];
	return {
		date,
		plans: getPlansByDate(date),
		routines: getRoutinesByDay(day, date),
	};
}

function toMinutes(timeStr: string): number {
	const [h, m] = timeStr.split(':').map(Number);
	return h * 60 + m;
}

function resolveConflicts(events: CalendarEvent[]): CalendarEvent[] {
	const plans = events.filter((e) => e.type === 'plan');
	return events.filter((e) => {
		if (e.type !== 'routine') return true;
		const rStart = toMinutes(e.startTime);
		const rEnd = rStart + e.estimated * 60;
		return !plans.some((p) => {
			if (p.date !== e.date) return false;
			const pStart = toMinutes(p.startTime);
			const pEnd = pStart + p.estimated * 60;
			return rStart < pEnd && pStart < rEnd;
		});
	});
}

function sortEvents(events: CalendarEvent[]): CalendarEvent[] {
	return [...events].sort(
		(a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime),
	);
}

function WeekContent({
	data,
	displayMode,
	onEventClick,
	onAddPlan,
	onAddRoutine,
	onTaskDrop,
	draggedTask,
}: {
	data: WeekData;
	displayMode: DisplayMode;
	onEventClick: (event: CalendarEvent) => void;
	onAddPlan: (date: string, time?: string, estimated?: number) => void;
	onAddRoutine: (date: string, time?: string, endTime?: string) => void;
	onTaskDrop: (
		date: string,
		time: string | undefined,
		taskId: number,
		estimated?: number,
	) => void;
	draggedTask: DraggedTask | null;
}) {
	const plans = use(data.plans);
	const routines = use(data.routines);

	const weekDates = Array.from({ length: 7 }, (_, i) => {
		const d = new Date(data.weekStart);
		d.setDate(data.weekStart.getDate() + i);
		return d;
	});

	const events = sortEvents(
		resolveConflicts([
			...plans.map(planToEvent),
			...routines.map((r) => {
				const idx = DAY_ORDER.indexOf(r.day);
				return routineToEvent(r, toDateStr(weekDates[idx >= 0 ? idx : 0]));
			}),
		]),
	);

	const dateStrs = weekDates.map(toDateStr);
	return displayMode === 'list' ? (
		<ListView
			events={events}
			weekDates={dateStrs}
			onEventClick={onEventClick}
			onAddPlan={onAddPlan}
			onAddRoutine={onAddRoutine}
			onTaskDrop={onTaskDrop}
			draggedTask={draggedTask}
		/>
	) : (
		<TimetableView
			events={events}
			weekDates={dateStrs}
			onEventClick={onEventClick}
			onAddPlan={onAddPlan}
			onAddRoutine={onAddRoutine}
			onTaskDrop={onTaskDrop}
			draggedTask={draggedTask}
		/>
	);
}

function DayContent({
	data,
	displayMode,
	onEventClick,
	onAddPlan,
	onAddRoutine,
	onTaskDrop,
	draggedTask,
}: {
	data: DayData;
	displayMode: DisplayMode;
	onEventClick: (event: CalendarEvent) => void;
	onAddPlan: (date: string, time?: string, estimated?: number) => void;
	onAddRoutine: (date: string, time?: string, endTime?: string) => void;
	onTaskDrop: (
		date: string,
		time: string | undefined,
		taskId: number,
		estimated?: number,
	) => void;
	draggedTask: DraggedTask | null;
}) {
	const plans = use(data.plans);
	const routines = use(data.routines);

	const dateStr = toDateStr(data.date);
	const events = sortEvents(
		resolveConflicts([
			...plans.map(planToEvent),
			...routines.map((r) => routineToEvent(r, dateStr)),
		]),
	);

	return displayMode === 'list' ? (
		<ListView
			events={events}
			weekDates={[dateStr]}
			onEventClick={onEventClick}
			onAddPlan={onAddPlan}
			onAddRoutine={onAddRoutine}
			onTaskDrop={onTaskDrop}
			draggedTask={draggedTask}
		/>
	) : (
		<TimetableView
			events={events}
			weekDates={[dateStr]}
			onEventClick={onEventClick}
			onAddPlan={onAddPlan}
			onAddRoutine={onAddRoutine}
			onTaskDrop={onTaskDrop}
			draggedTask={draggedTask}
		/>
	);
}

export default function Calendar() {
	const isNarrow = useMediaQuery('(max-width: 760px)');
	const [viewScope, setViewScope] = useState<ViewScope>('week');
	const [displayMode, setDisplayMode] = useState<DisplayMode>('list');
	const [mobileTab, setMobileTab] = useState<string | null>('calendar');
	const [selectedDate, setSelectedDate] = useState(() => toDateStr(new Date()));
	const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
	const [selectedTask, setSelectedTask] = useState<Task | null>(null);
	const [addTaskOpened, setAddTaskOpened] = useState(false);
	const [addPlanOpened, setAddPlanOpened] = useState(false);
	const [addPlanInitialValues, setAddPlanInitialValues] =
		useState<AddPlanInitialValues>({});
	const [addRoutineOpened, setAddRoutineOpened] = useState(false);
	const [addRoutineInitialValues, setAddRoutineInitialValues] =
		useState<AddRoutineInitialValues>({});
	const [tasksRefreshKey, setTasksRefreshKey] = useState(0);
	const [taskPanelOpened, setTaskPanelOpened] = useState(true);
	const [draggedTask, setDraggedTask] = useState<DraggedTask | null>(null);
	const [weekData, setWeekData] = useState<WeekData>(() =>
		makeWeekData(getWeekStart(new Date())),
	);
	const [dayData, setDayData] = useState<DayData>(() => makeDayData(new Date()));

	const navigate = (delta: number) => {
		if (viewScope === 'week') {
			const next = new Date(weekData.weekStart);
			next.setDate(next.getDate() + delta * 7);
			const nextSelected = parseDateStr(selectedDate) ?? new Date(next);
			nextSelected.setDate(nextSelected.getDate() + delta * 7);
			setSelectedDate(toDateStr(nextSelected));
			setWeekData(makeWeekData(next));
			setDayData(makeDayData(nextSelected));
		} else {
			const next = new Date(dayData.date);
			next.setDate(next.getDate() + delta);
			setSelectedDate(toDateStr(next));
			setWeekData(makeWeekData(getWeekStart(next)));
			setDayData(makeDayData(next));
		}
	};

	const goToday = () => {
		const today = new Date();
		setSelectedDate(toDateStr(today));
		setWeekData(makeWeekData(getWeekStart(today)));
		setDayData(makeDayData(today));
	};

	const selectDate = (dateStr: string) => {
		const date = parseDateStr(dateStr);
		if (!date) {
			return;
		}
		setSelectedDate(dateStr);
		setWeekData(makeWeekData(getWeekStart(date)));
		setDayData(makeDayData(date));
	};

	const refetch = () => {
		if (viewScope === 'week') {
			setWeekData(makeWeekData(new Date(weekData.weekStart)));
		} else {
			setDayData(makeDayData(new Date(dayData.date)));
		}
	};

	const refreshTasks = () => {
		setTasksRefreshKey((key) => key + 1);
	};

	const openAddPlan = (
		date: string,
		time?: string,
		taskId?: number,
		estimated?: number,
	) => {
		setAddPlanInitialValues({ date, time, taskId, estimated });
		setAddPlanOpened(true);
	};

	const openAddRoutine = (date: string, time?: string, endTime?: string) => {
		setAddRoutineInitialValues({ date, time, endTime });
		setAddRoutineOpened(true);
	};

	const handleTaskDrop = (
		date: string,
		time: string | undefined,
		taskId: number,
		estimated?: number,
	) => {
		setDraggedTask(null);
		openAddPlan(date, time, taskId, estimated);
	};

	const tasksPanel = (
							<TasksPanel
								embedded
								draggableTasks={!isNarrow}
								refreshKey={tasksRefreshKey}
			onCalendarUpdate={refetch}
			onTaskDragStart={setDraggedTask}
			onTaskDragEnd={() => setDraggedTask(null)}
		/>
	);

	const calendarPanel = (
		<>
			<Group justify="space-between" mb="md">
				<Text size="xl" fw={700}>
					일정
				</Text>
				<Group gap="xs">
					<Button
						size="xs"
						variant="light"
						leftSection={<IconCalendarPlus size={14} />}
						onClick={() => openAddPlan(selectedDate)}
					>
						일정 추가
					</Button>
					<Button
						size="xs"
						variant="light"
						leftSection={<IconRepeat size={14} />}
						onClick={() => {
							setAddRoutineInitialValues({});
							setAddRoutineOpened(true);
						}}
					>
						루틴 추가
					</Button>
					<SegmentedControl
						size="xs"
						value={displayMode}
						onChange={(v) => setDisplayMode(v as DisplayMode)}
						data={[
							{ label: '목록', value: 'list' },
							{ label: '시간표', value: 'timetable' },
						]}
					/>
				</Group>
			</Group>
			<CalendarNav
				viewScope={viewScope}
				onViewScopeChange={setViewScope}
				weekStart={weekData.weekStart}
				currentDay={dayData.date}
				selectedDate={selectedDate}
				onNavigate={navigate}
				onToday={goToday}
				onDateSelect={selectDate}
			/>
			<ErrorBoundary FallbackComponent={ErrorMessage} onReset={refetch}>
				<Suspense
					fallback={
						<Center h={200}>
							<Loader />
						</Center>
					}
				>
					{viewScope === 'week' ? (
						<WeekContent
							data={weekData}
							displayMode={displayMode}
							onEventClick={setSelectedEvent}
							onAddPlan={(date, time, estimated) =>
								openAddPlan(date, time, undefined, estimated)
							}
							onAddRoutine={openAddRoutine}
							onTaskDrop={handleTaskDrop}
							draggedTask={draggedTask}
						/>
					) : (
						<DayContent
							data={dayData}
							displayMode={displayMode}
							onEventClick={setSelectedEvent}
							onAddPlan={(date, time, estimated) =>
								openAddPlan(date, time, undefined, estimated)
							}
							onAddRoutine={openAddRoutine}
							onTaskDrop={handleTaskDrop}
							draggedTask={draggedTask}
						/>
					)}
				</Suspense>
			</ErrorBoundary>
		</>
	);

	return (
		<>
			<Container className={styles.container} fluid>
				{isNarrow ? (
					<Tabs value={mobileTab} onChange={setMobileTab} className={styles.mobileTabs}>
						<Tabs.List grow>
							<Tabs.Tab value="tasks">할 일</Tabs.Tab>
							<Tabs.Tab value="calendar">일정</Tabs.Tab>
						</Tabs.List>
						<Tabs.Panel value="tasks" className={styles.mobileTabPanel}>
							{tasksPanel}
						</Tabs.Panel>
						<Tabs.Panel value="calendar" className={styles.mobileTabPanel}>
							{calendarPanel}
						</Tabs.Panel>
					</Tabs>
				) : (
					<div
						className={`${styles.calendarLayout} ${
							taskPanelOpened
								? styles.calendarLayoutWithTasks
								: styles.calendarLayoutCollapsed
						}`}
					>
						<div
							className={styles.taskPanelToggleHeader}
						>
							<Button
								size="xs"
								variant="default"
								leftSection={<IconListCheck size={14} />}
								onClick={() => setTaskPanelOpened((opened) => !opened)}
							>
								{taskPanelOpened ? '할 일 접기' : '할 일 펼치기'}
							</Button>
						</div>
						{taskPanelOpened && (
							<div className={styles.tasksPane}>
								{tasksPanel}
							</div>
						)}
						<div className={styles.calendarMain}>
							{calendarPanel}
						</div>
					</div>
				)}
			</Container>
			<AddTaskModal
				opened={addTaskOpened}
				onClose={() => setAddTaskOpened(false)}
				onCreated={refreshTasks}
			/>
			<AddPlanModal
				opened={addPlanOpened}
				onClose={() => setAddPlanOpened(false)}
				onCreated={refetch}
				initialValues={addPlanInitialValues}
				taskId={addPlanInitialValues.taskId}
			/>
			<AddRoutineModal
				opened={addRoutineOpened}
				onClose={() => setAddRoutineOpened(false)}
				onCreated={refetch}
				initialValues={addRoutineInitialValues}
			/>
			{selectedEvent?.type === 'plan' && (
				<PlanModal
					event={selectedEvent}
					opened={true}
					onClose={() => setSelectedEvent(null)}
					onUpdate={refetch}
					onTaskClick={(task) => {
						setSelectedEvent(null);
						setSelectedTask(task);
					}}
				/>
			)}
			{selectedTask && (
				<TaskModal
					task={selectedTask}
					opened={true}
					onClose={() => setSelectedTask(null)}
					onPlanClick={(plan) => {
						setSelectedTask(null);
						setSelectedEvent({
							type: 'plan',
							id: plan.taskid,
							name: plan.taskname ?? '(이름 없음)',
							date: plan.startdate.slice(0, 10),
							startTime: plan.startdate.slice(11, 16),
							estimated: plan.estimated,
							done: plan.done,
						});
					}}
					onParentTaskClick={async (taskId) => {
						setSelectedTask(await getTaskById(taskId));
					}}
				/>
			)}
			{selectedEvent?.type === 'routine' && (
				<RoutineModal
					event={selectedEvent}
					opened={true}
					onClose={() => setSelectedEvent(null)}
					onUpdate={refetch}
				/>
			)}
		</>
	);
}
