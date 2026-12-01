import { Suspense, use, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import {
	Badge,
	Button,
	Center,
	Container,
	Group,
	Loader,
	SegmentedControl,
	Stack,
	Text,
} from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import type { Task } from '../../dto/Task';
import type { Plan } from '../../dto/Plan';
import { getAllTasks, getTaskById, getUndoneTasks } from '../../services/task';
import TaskModal from './TaskModal';
import AddTaskModal from './AddTaskModal';
import PlanModal from '../calendar/components/PlanModal';
import { fromUtc } from '../../utils/time.ts';
import styles from './Tasks.module.css';
import { ErrorBoundary } from 'react-error-boundary';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import TaskCard, { type DraggedTask } from '../../components/TaskCard/TaskCard';

function TaskList({
	tasksPromise,
	onTaskClick,
	draggableTasks,
	onTaskDragStart,
	onTaskDragEnd,
	onParentTaskClick,
}: {
	tasksPromise: Promise<Task[]>;
	onTaskClick: (task: Task) => void;
	draggableTasks?: boolean;
	onTaskDragStart?: (task: DraggedTask) => void;
	onTaskDragEnd?: () => void;
	onParentTaskClick?: (taskId: number) => void;
}) {
	const tasks = use(tasksPromise);
	const containerRef = useRef<HTMLDivElement>(null);
	const { id } = useParams();

	useEffect(() => {
		if (!id) {
			return;
		}

		const taskElement = containerRef.current?.querySelector(`[data-task-id="${id}"]`);

		taskElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		taskElement?.classList.add(styles.highlightedTaskCard);
		window.setTimeout(() => {
			taskElement?.classList.remove(styles.highlightedTaskCard);
		}, 1200);
	}, [id, tasks]);

	return tasks.length === 0 ? (
		<Center h={200}>
			<Text c="dimmed">할 일이 없습니다.</Text>
		</Center>
	) : (
		<Stack gap="sm" ref={containerRef}>
			{tasks.map((task) => (
				<TaskCard
					key={task.id}
					task={task}
					onClick={() => onTaskClick(task)}
					draggable={draggableTasks}
					onTaskDragStart={onTaskDragStart}
					onTaskDragEnd={onTaskDragEnd}
					onParentTaskClick={onParentTaskClick}
				/>
			))}
		</Stack>
	);
}

interface TasksPanelProps {
	embedded?: boolean;
	draggableTasks?: boolean;
	refreshKey?: number;
	onCalendarUpdate?: () => void;
	onTaskDragStart?: (task: DraggedTask) => void;
	onTaskDragEnd?: () => void;
}

export function TasksPanel({
	embedded = false,
	draggableTasks = false,
	refreshKey = 0,
	onCalendarUpdate,
	onTaskDragStart,
	onTaskDragEnd,
}: TasksPanelProps) {
	const [filter, setFilter] = useState<'all' | 'undone'>('undone');
	const [tasksPromise, setTasksPromise] = useState(getUndoneTasks);
	const [selectedTask, setSelectedTask] = useState<Task | null>(null);
	const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
	const [addTaskOpened, setAddTaskOpened] = useState(false);

	const handleFilterChange = (value: string) => {
		const next = value as 'all' | 'undone';
		setFilter(next);
		setTasksPromise(next === 'all' ? getAllTasks() : getUndoneTasks());
	};

	const refreshTasks = () => {
		setTasksPromise(filter === 'all' ? getAllTasks() : getUndoneTasks());
	};

	const refreshTasksAndCalendar = () => {
		refreshTasks();
		onCalendarUpdate?.();
	};

	const openParentTask = async (taskId: number) => {
		setSelectedTask(await getTaskById(taskId));
	};

	useEffect(() => {
		refreshTasks();
	}, [refreshKey]);

	return (
		<>
			<Container
				className={`${styles.container} ${
					embedded ? styles.embeddedContainer : ''
				}`}
				fluid={embedded}
			>
				<Stack gap="xs" mb="md">
					<Group justify="space-between" align="center">
						<Group gap="xs" align="center">
							<Text size="xl" fw={700}>
								할 일
							</Text>
							{draggableTasks && (
								<Badge size="xs" variant="light">
									드래그 배치
								</Badge>
							)}
						</Group>
						<SegmentedControl
							size="xs"
							value={filter}
							onChange={handleFilterChange}
							data={[
								{ label: '전체', value: 'all' },
								{ label: '미완료', value: 'undone' },
							]}
						/>
					</Group>
					<Group justify="flex-end" gap="xs">
						<Button
							size="xs"
							leftSection={<IconPlus size={14} />}
							onClick={() => setAddTaskOpened(true)}
						>
							할 일 추가
						</Button>
					</Group>
				</Stack>
				<ErrorBoundary FallbackComponent={ErrorMessage} onReset={refreshTasks}>
					<Suspense
						fallback={
							<Center h={200}>
								<Loader />
							</Center>
						}
					>
						<TaskList
							tasksPromise={tasksPromise}
							onTaskClick={setSelectedTask}
							draggableTasks={draggableTasks}
							onTaskDragStart={onTaskDragStart}
							onTaskDragEnd={onTaskDragEnd}
							onParentTaskClick={openParentTask}
						/>
					</Suspense>
				</ErrorBoundary>
			</Container>
			<AddTaskModal
				opened={addTaskOpened}
				onClose={() => setAddTaskOpened(false)}
				onCreated={refreshTasks}
			/>
			{selectedTask && (
				<TaskModal
					task={selectedTask}
					opened={true}
					onClose={() => setSelectedTask(null)}
					onUpdate={refreshTasksAndCalendar}
					onPlanClick={(plan) => {
						setSelectedTask(null);
						setSelectedPlan(plan);
					}}
					onParentTaskClick={openParentTask}
				/>
			)}
			{selectedPlan && (
				<PlanModal
					event={{
						type: 'plan',
						id: selectedPlan.taskid,
						name: selectedPlan.taskname ?? '(이름 없음)',
						date: fromUtc(selectedPlan.startdate).date,
						startTime: fromUtc(selectedPlan.startdate).time,
						estimated: selectedPlan.estimated,
						done: selectedPlan.done,
					}}
					opened={true}
					onClose={() => setSelectedPlan(null)}
					onUpdate={refreshTasksAndCalendar}
					onTaskClick={(task) => {
						setSelectedPlan(null);
						setSelectedTask(task);
					}}
				/>
			)}
		</>
	);
}

export default function Tasks() {
	return <TasksPanel />;
}
