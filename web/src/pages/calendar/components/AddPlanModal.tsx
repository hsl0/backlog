import {
	Badge,
	Card,
	Combobox,
	Group,
	InputBase,
	Loader,
	Modal,
	Stack,
	Text,
	useCombobox,
} from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getPlansByTaskId, insertPlan } from '../../../services/plan';
import { getTaskById, getUndoneTasks, insertTask } from '../../../services/task';
import type { Plan } from '../../../dto/Plan';
import type { Task } from '../../../dto/Task';
import { errorMessage } from '../../../utils/error';
import PlanForm, { type PlanFormValues } from '../../../components/forms/PlanForm';

const CREATE_TASK_VALUE = '__create_task__';

function formatDateInputValue(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

function formatDeadline(deadline: string | null): string | null {
	if (!deadline) return null;
	const [, month, day] = deadline.slice(0, 10).split('-').map(Number);
	return `${month}/${day}`;
}

function formatHours(value: number): string {
	return Number.isInteger(value) ? `${value}h` : `${value.toFixed(1)}h`;
}

export interface AddPlanInitialValues {
	date?: string;
	time?: string;
	taskId?: number;
	estimated?: number;
}

interface Props {
	taskId?: number;
	opened: boolean;
	onClose: () => void;
	onCreated?: () => void;
	defaultEstimated?: number;
	initialValues?: AddPlanInitialValues;
}

type ContentProps = Omit<Props, 'opened'> & { defaultEstimated: number; initialValues: AddPlanInitialValues };

function AddPlanModalContent({
	taskId,
	onClose,
	onCreated,
	defaultEstimated,
	initialValues,
}: ContentProps) {
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [fixedTask, setFixedTask] = useState<Task | null>(null);
	const [tasks, setTasks] = useState<Task[]>([]);
	const [loadingTasks, setLoadingTasks] = useState(taskId == null);
	const [selectedTaskId, setSelectedTaskId] = useState<string>(
		String(taskId ?? initialValues.taskId ?? ''),
	);
	const [selectedTaskPlans, setSelectedTaskPlans] = useState<Plan[]>([]);
	const [oneOffName, setOneOffName] = useState('');
	const [taskSearch, setTaskSearch] = useState('');
	const [estimated, setEstimated] = useState<number | string>(
		Number(initialValues.estimated ?? defaultEstimated) || 0,
	);
	const [dragEstimated, setDragEstimated] = useState<number | null>(null);
	const barRef = useRef<HTMLDivElement>(null);
	const tasksRef = useRef(tasks);
	const taskSearchRef = useRef(taskSearch);
	const initialEstimatedRef = useRef(initialValues.estimated);
	const combobox = useCombobox();

	useLayoutEffect(() => {
		tasksRef.current = tasks;
		taskSearchRef.current = taskSearch;
	});

	useEffect(() => {
		if (taskId != null) return;
		getUndoneTasks()
			.then((t) => {
				setTasks(t);
				setLoadingTasks(false);
			})
			.catch((e) => {
				setError(errorMessage(e));
				setLoadingTasks(false);
			});
	}, [taskId]);

	useEffect(() => {
		if (!selectedTaskId || oneOffName) return;

		const taskIdNum = Number(selectedTaskId);
		const resolveTask = (): Promise<Task | null> => {
			const found = tasksRef.current.find((t) => t.id === taskIdNum);
			if (found) return Promise.resolve(found);
			return getTaskById(taskIdNum).catch(() => null);
		};

		let ignore = false;
		Promise.all([getPlansByTaskId(taskIdNum), resolveTask()])
			.then(([plans, taskObj]) => {
				if (ignore) return;
				setSelectedTaskPlans(plans);
				if (taskObj) {
					setFixedTask(taskObj);
					if (!taskSearchRef.current) setTaskSearch(taskObj.name ?? '(이름 없음)');
				}
				if (taskObj) {
					const doneSum = plans.reduce((s, p) => s + (p.done ?? 0), 0);
					const plannedSum = plans.reduce((s, p) => s + (p.done === null ? p.estimated : 0), 0);
					const unplanned = Math.max(taskObj.estimated - doneSum - plannedSum, 0);
					const cap = initialEstimatedRef.current;
					setEstimated(cap != null ? Math.min(unplanned, cap) : unplanned);
				}
			})
			.catch((e) => {
				if (!ignore) setError(errorMessage(e));
			});

		return () => {
			ignore = true;
		};
	}, [selectedTaskId, oneOffName]);

	const effectivePlans = !selectedTaskId || oneOffName ? [] : selectedTaskPlans;

	const confirmOneOffTask = (name: string) => {
		const nextName = name.trim();
		if (!nextName) return;
		setOneOffName(nextName);
		setSelectedTaskId('');
		setTaskSearch(nextName);
		setError(null);
		combobox.closeDropdown();
	};

	const selectExistingTask = (value: string) => {
		const task = tasks.find((item) => item.id === Number(value));
		if (!task) return;
		setSelectedTaskId(value);
		setOneOffName('');
		setTaskSearch(task.name ?? '(이름 없음)');
		const unplanned = Math.max(task.estimated - task.planned, 0) || 1;
		const cap = initialValues.estimated;
		setEstimated(cap != null ? Math.min(unplanned, cap) : unplanned);
		setDragEstimated(null);
		setError(null);
		combobox.closeDropdown();
	};

	const getConfirmedOneOffName = () => {
		const explicitName = oneOffName.trim();
		if (explicitName) return explicitName;
		const searchName = taskSearch.trim();
		if (!searchName) return '';
		const searchKey = searchName.toLocaleLowerCase();
		const hasMatch = tasks.some((task) =>
			(task.name ?? '(이름 없음)').trim().toLocaleLowerCase().includes(searchKey),
		);
		return hasMatch ? '' : searchName;
	};

	const handleSave = async (values: PlanFormValues) => {
		const estimatedNum = Number(values.estimated) || 0;
		let resolvedTaskId = taskId ?? Number(selectedTaskId);
		const oneOffTaskName = getConfirmedOneOffName();
		if (!resolvedTaskId) {
			if (!oneOffTaskName) {
				setError('할 일을 선택하거나 새 할 일을 생성해 주세요.');
				return;
			}
		}

		setSaving(true);
		setError(null);
		try {
			if (!resolvedTaskId) {
				const task = await insertTask({
					id: null,
					name: oneOffTaskName,
					estimated: estimatedNum,
					deadline: null,
					supertaskid: null,
					done: 0,
				});
				resolvedTaskId = task.id!;
			}
			await insertPlan({
				taskid: resolvedTaskId,
				startdate: `${values.date}T${values.time}:00`,
				estimated: estimatedNum,
				done: null,
			});
			onCreated?.();
			onClose();
		} catch (e) {
			setError(errorMessage(e));
		} finally {
			setSaving(false);
		}
	};

	const normalizedOneOffName = oneOffName.trim();
	const selectedTask = tasks.find((task) => task.id === Number(selectedTaskId));
	const displayTask = fixedTask ?? selectedTask;
	const selectedTaskLabel = selectedTask?.name ?? '(이름 없음)';
	const normalizedSearch = taskSearch.trim();
	const normalizedSearchKey = normalizedSearch.toLocaleLowerCase();
	const matchingTasks = normalizedSearchKey
		? tasks.filter((task) =>
				(task.name ?? '(이름 없음)').trim().toLocaleLowerCase().includes(normalizedSearchKey),
			)
		: tasks;
	const hasExactTaskMatch = tasks.some(
		(task) =>
			(task.name ?? '(이름 없음)').trim().toLocaleLowerCase() === normalizedSearchKey,
	);
	const canCreateOneOff =
		taskId == null &&
		normalizedSearch.length > 0 &&
		!selectedTask &&
		!normalizedOneOffName &&
		!hasExactTaskMatch;
	const createTaskName = normalizedOneOffName || normalizedSearch;
	const canUseImplicitOneOff = canCreateOneOff && matchingTasks.length === 0;
	const activeOneOffName = normalizedOneOffName || (canUseImplicitOneOff ? normalizedSearch : '');
	const showCreateOption = createTaskName.length > 0 && !hasExactTaskMatch;

	const remainingEstimated =
		displayTask != null
			? Math.max(displayTask.estimated - displayTask.done, 0) || displayTask.estimated
			: undefined;
	const selectedDeadline = formatDeadline(displayTask?.deadline ?? null);
	const doneEstimated = effectivePlans.reduce((sum, plan) => sum + (plan.done ?? 0), 0);
	const plannedEstimated = effectivePlans.reduce(
		(sum, plan) => sum + (plan.done === null ? plan.estimated : 0),
		0,
	);
	const currentEstimated = Math.max((dragEstimated ?? Number(estimated)) || 0, 0);
	const unplannedEstimated =
		displayTask != null
			? Math.max(displayTask.estimated - doneEstimated - plannedEstimated - currentEstimated, 0)
			: 0;
	const timelineTotal =
		displayTask != null
			? Math.max(displayTask.estimated, doneEstimated + plannedEstimated + currentEstimated, 1)
			: 1;
	const maxDraggable = displayTask
		? Math.max(displayTask.estimated - doneEstimated - plannedEstimated, 0)
		: 0;

	const handleBarMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
		if (!barRef.current || !displayTask || maxDraggable <= 0) return;

		const rect = barRef.current.getBoundingClientRect();
		const initialHours = ((e.clientX - rect.left) / rect.width) * timelineTotal;
		if (initialHours < doneEstimated + plannedEstimated) return;

		e.preventDefault();

		const getValueFromX = (clientX: number): number => {
			const r = barRef.current!.getBoundingClientRect();
			const ratio = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
			const hours = ratio * timelineTotal;
			const raw = hours - doneEstimated - plannedEstimated;
			return Math.round(Math.max(0, Math.min(maxDraggable, raw)) * 2) / 2;
		};

		setDragEstimated(getValueFromX(e.clientX));

		const onMove = (ev: MouseEvent) => setDragEstimated(getValueFromX(ev.clientX));
		const onUp = (ev: MouseEvent) => {
			setDragEstimated(null);
			setEstimated(getValueFromX(ev.clientX));
			window.removeEventListener('mousemove', onMove);
		};

		window.addEventListener('mousemove', onMove);
		window.addEventListener('mouseup', onUp, { once: true });
	};

	const timeSegments = displayTask
		? [
				{ label: '완료', value: doneEstimated, color: '#2f9e44' },
				{ label: '계획됨', value: plannedEstimated, color: '#228be6' },
				{ label: '새 일정', value: currentEstimated, color: '#f08c00' },
				{ label: '미계획', value: unplannedEstimated, color: '#ced4da' },
			]
		: [];
	const submitDisabled =
		taskId == null && selectedTask == null && activeOneOffName.length === 0;

	return (
		<Stack gap="xs">
			{taskId == null && (
				<>
					<Combobox
						store={combobox}
						onOptionSubmit={(value) => {
							if (value === CREATE_TASK_VALUE) {
								confirmOneOffTask(createTaskName);
							} else {
								selectExistingTask(value);
							}
						}}
					>
						<Combobox.Target>
							<InputBase
								component="input"
								label="할 일"
								placeholder="기존 할 일을 검색하거나 새 할 일 입력"
								value={normalizedOneOffName || taskSearch}
								rightSection={loadingTasks ? <Loader size="xs" /> : <Combobox.Chevron />}
								rightSectionPointerEvents="none"
								onFocus={() => combobox.openDropdown()}
								onClick={() => combobox.openDropdown()}
								onChange={(event) => {
									const value = event.currentTarget.value;
									setTaskSearch(value);
									combobox.openDropdown();
									combobox.updateSelectedOptionIndex();
									if (normalizedOneOffName) setOneOffName('');
									if (selectedTask && value !== selectedTaskLabel) {
										setSelectedTaskId('');
									}
								}}
								onBlur={() => {
									if (canUseImplicitOneOff) {
										confirmOneOffTask(normalizedSearch);
									} else {
										combobox.closeDropdown();
									}
								}}
							/>
						</Combobox.Target>
						<Combobox.Dropdown>
							<Combobox.Options>
								{matchingTasks.map((task) => (
									<Combobox.Option key={task.id} value={String(task.id)}>
										{task.name ?? '(이름 없음)'}
									</Combobox.Option>
								))}
								{showCreateOption && (
									<Combobox.Option value={CREATE_TASK_VALUE}>
										<Group gap="xs" wrap="nowrap">
											<IconPlus size={14} />
											<Text size="sm">할 일 생성: {createTaskName}</Text>
										</Group>
									</Combobox.Option>
								)}
								{matchingTasks.length === 0 && !showCreateOption && (
									<Combobox.Empty>검색 결과 없음</Combobox.Empty>
								)}
							</Combobox.Options>
						</Combobox.Dropdown>
					</Combobox>
					{activeOneOffName && (
						<Card withBorder radius="sm" p="xs">
							<Group justify="space-between" gap="xs" wrap="nowrap">
								<Text size="sm" fw={600} lineClamp={1}>
									{activeOneOffName}
								</Text>
								<Badge size="xs" color="green" variant="light">
									새로 추가
								</Badge>
							</Group>
							<Text size="xs" c="dimmed">
								저장하면 같은 이름의 할 일이 자동으로 생성됩니다.
							</Text>
						</Card>
					)}
				</>
			)}
			{displayTask && !activeOneOffName && (
				<Card withBorder radius="sm" p="xs">
					<Text size="sm" fw={600} lineClamp={1}>
						{displayTask.name ?? '(이름 없음)'}
					</Text>
					<Text size="xs" c="dimmed">
						남은 {formatHours(remainingEstimated ?? 0)} · 마감 {selectedDeadline ?? '없음'}
					</Text>
					<div
						ref={barRef}
						onMouseDown={handleBarMouseDown}
						style={{
							display: 'flex',
							height: 10,
							overflow: 'hidden',
							borderRadius: 999,
							background: '#f1f3f5',
							marginTop: 8,
							userSelect: 'none',
						}}
					>
						{timeSegments.map((segment) => {
							const isDraggable =
								segment.label === '새 일정' || segment.label === '미계획';
							return (
								<div
									key={segment.label}
									title={`${segment.label} ${formatHours(segment.value)}`}
									style={{
										flex: `0 0 ${(segment.value / timelineTotal) * 100}%`,
										width: `${(segment.value / timelineTotal) * 100}%`,
										flexShrink: 0,
										background: segment.color,
										cursor: isDraggable && maxDraggable > 0 ? 'ew-resize' : 'default',
									}}
								/>
							);
						})}
					</div>
					<Group gap={6} mt={6}>
						{timeSegments.map((segment) => (
							<Badge
								key={segment.label}
								size="xs"
								variant={segment.label === '새 일정' ? 'filled' : 'light'}
								color={
									segment.label === '완료'
										? 'green'
										: segment.label === '계획됨'
											? 'blue'
											: segment.label === '새 일정'
												? 'orange'
												: 'gray'
								}
							>
								{segment.label} {formatHours(segment.value)}
							</Badge>
						))}
					</Group>
					<Text size="xs" c="dimmed">
						전체 {formatHours(displayTask.estimated)}
					</Text>
				</Card>
			)}
			<PlanForm
				initialValues={{
					date: initialValues.date ?? formatDateInputValue(new Date()),
					time: initialValues.time ?? '09:00',
				}}
				estimated={estimated}
				onEstimatedChange={setEstimated}
				onSubmit={handleSave}
				onCancel={onClose}
				loading={saving}
				error={error}
				submitLabel="추가"
				submitDisabled={submitDisabled}
			/>
		</Stack>
	);
}

export default function AddPlanModal({
	opened,
	onClose,
	onCreated,
	defaultEstimated = 1,
	initialValues = {},
	taskId,
}: Props) {
	return (
		<Modal opened={opened} onClose={onClose} title="새 일정 추가" size="sm">
			{opened && (
				<AddPlanModalContent
					taskId={taskId}
					onClose={onClose}
					onCreated={onCreated}
					defaultEstimated={defaultEstimated}
					initialValues={initialValues}
				/>
			)}
		</Modal>
	);
}
