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
import { getPlansBetween } from '../../services/plan';
import { getRoutinesBetween } from '../../services/routine';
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
import { addDays, fromUtc, routineOccurrences, today, weekStart } from '../../utils/time.ts';
import styles from './Calendar.module.css';

type DisplayMode = 'list' | 'timetable';
type DraggedTask = {
	taskId: number;
	estimated: number;
};

// All dates here are 'YYYY-MM-DD' in the user's time zone (see utils/time.ts).

/** A Date carrying the same y/m/d fields, for components that format Date objects. */
function toCalendarDate(date: string): Date {
	const [year, month, day] = date.split('-').map(Number);
	return new Date(year, month - 1, day);
}

function planToEvent(plan: Plan): CalendarEvent {
	const { date, time } = fromUtc(plan.startdate);
	return {
		type: 'plan',
		id: plan.taskid,
		name: plan.taskname ?? '(이름 없음)',
		date,
		startTime: time,
		estimated: plan.estimated,
		done: plan.done,
	};
}

function routineEvents(routines: RoutineOutput[], from: string, to: string): CalendarEvent[] {
	return routines.flatMap((routine) =>
		routineOccurrences(routine, from, to).map(({ date, time }) => ({
			type: 'routine' as const,
			id: routine.id!,
			name: routine.name ?? '(이름 없음)',
			date,
			startTime: time,
			estimated: routine.estimated,
		})),
	);
}

type WeekData = {
	weekStart: string;
	plans: Promise<Plan[]>;
	routines: Promise<RoutineOutput[]>;
};

type DayData = {
	date: string;
	plans: Promise<Plan[]>;
	routines: Promise<RoutineOutput[]>;
};

function makeWeekData(weekStart: string): WeekData {
	const weekEnd = addDays(weekStart, 7);
	return {
		weekStart,
		plans: getPlansBetween(weekStart, weekEnd),
		routines: getRoutinesBetween(weekStart, weekEnd),
	};
}

function makeDayData(date: string): DayData {
	const next = addDays(date, 1);
	return {
		date,
		plans: getPlansBetween(date, next),
		routines: getRoutinesBetween(date, next),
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

	const dateStrs = Array.from({ length: 7 }, (_, i) => addDays(data.weekStart, i));
	const events = sortEvents(
		resolveConflicts([
			...plans.map(planToEvent),
			...routineEvents(routines, data.weekStart, addDays(data.weekStart, 7)),
		]),
	);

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

	const dateStr = data.date;
	const events = sortEvents(
		resolveConflicts([
			...plans.map(planToEvent),
			...routineEvents(routines, dateStr, addDays(dateStr, 1)),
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
	const [selectedDate, setSelectedDate] = useState(today);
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
	const [weekData, setWeekData] = useState<WeekData>(() => makeWeekData(weekStart(today())));
	const [dayData, setDayData] = useState<DayData>(() => makeDayData(today()));

	const navigate = (delta: number) => {
		if (viewScope === 'week') {
			const nextSelected = addDays(selectedDate, delta * 7);
			setSelectedDate(nextSelected);
			setWeekData(makeWeekData(addDays(weekData.weekStart, delta * 7)));
			setDayData(makeDayData(nextSelected));
		} else {
			const next = addDays(dayData.date, delta);
			setSelectedDate(next);
			setWeekData(makeWeekData(weekStart(next)));
			setDayData(makeDayData(next));
		}
	};

	const selectDate = (date: string) => {
		setSelectedDate(date);
		setWeekData(makeWeekData(weekStart(date)));
		setDayData(makeDayData(date));
	};

	const goToday = () => selectDate(today());

	const refetch = () => {
		if (viewScope === 'week') {
			setWeekData(makeWeekData(weekData.weekStart));
		} else {
			setDayData(makeDayData(dayData.date));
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
				weekStart={toCalendarDate(weekData.weekStart)}
				currentDay={toCalendarDate(dayData.date)}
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
						setSelectedEvent(planToEvent(plan));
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
