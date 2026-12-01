import {
	ActionIcon,
	Badge,
	Button,
	Card,
	Center,
	Collapse,
	Divider,
	Group,
	Loader,
	Modal,
	Progress,
	Stack,
	Text,
	UnstyledButton,
} from '@mantine/core';
import {
	IconCalendarPlus,
	IconChevronDown,
	IconChevronUp,
	IconEdit,
	IconPlus,
	IconSubtask,
	IconTrash,
} from '@tabler/icons-react';
import { use, useMemo, useState } from 'react';
import { Suspense } from 'react';
import type { Task } from '../../dto/Task';
import type { Plan } from '../../dto/Plan';
import { getPlansByTaskId } from '../../services/plan';
import { deleteTask, getAllTasks, getSubtasksById, updateTask } from '../../services/task';
import { errorMessage } from '../../utils/error';
import { deadlineBarProps } from '../../utils/deadline';
import { fromUtc, toUtc } from '../../utils/time.ts';
import AddPlanModal from '../calendar/components/AddPlanModal';
import AddTaskModal from './AddTaskModal';
import TaskForm, { type TaskFormValues } from '../../components/forms/TaskForm';

const DAY_NAMES_KO = ['일', '월', '화', '수', '목', '금', '토'];

function formatPlanRow(plan: Plan): string {
	if (!plan.startdate) return '(날짜 없음)';
	const { date, time: startTime } = fromUtc(plan.startdate);
	const [y, m, d] = date.split('-').map(Number);
	const dow = new Date(y, m - 1, d).getDay();
	const timeInfo = plan.done != null ? `${plan.done}h 완료` : `${plan.estimated}h`;
	return `${m}/${d} (${DAY_NAMES_KO[dow]})  ${startTime}  ${timeInfo}`;
}

function formatDeadline(iso: string): string {
	const [, m, d] = fromUtc(iso).date.split('-').map(Number);
	return `${m}월 ${d}일`;
}

function PlanList({
	plansPromise,
	onPlanClick,
}: {
	plansPromise: Promise<Plan[]>;
	onPlanClick?: (plan: Plan) => void;
}) {
	const plans = use(plansPromise);

	if (plans.length === 0) {
		return (
			<Text size="xs" c="dimmed">
				등록된 일정이 없습니다.
			</Text>
		);
	}

	return (
		<Stack gap={6}>
			{plans.map((p, i) => (
				<Card
					key={i}
					radius="sm"
					p="xs"
					withBorder
					style={{ cursor: 'pointer' }}
					onClick={() => onPlanClick?.(p)}
				>
					<Group justify="space-between" gap="xs" wrap="nowrap">
						<Text size="xs" c="dimmed" style={{ flex: 1 }}>
							{formatPlanRow(p)}
						</Text>
						{p.done != null && p.done > 0 ? (
							<Badge
								size="xs"
								color={p.done >= p.estimated ? 'green' : 'yellow'}
								variant="light"
							>
								{p.done >= p.estimated ? '완료' : '부분'}
							</Badge>
						) : p.done === 0 ? (
							<Badge size="xs" color="red" variant="light">
								누락
							</Badge>
						) : null}
					</Group>
				</Card>
			))}
		</Stack>
	);
}

function SubtaskList({
	subtasksPromise,
	onSubtaskClick,
	onAddSubtask,
}: {
	subtasksPromise: Promise<Task[]>;
	onSubtaskClick?: (taskId: number) => void;
	onAddSubtask?: () => void;
}) {
	const subtasks = use(subtasksPromise);
	return (
		<>
			<Divider />
			<Stack gap={4}>
				<Group justify="space-between" align="center">
					<Group gap="xs">
						<IconSubtask size={14} color="var(--mantine-color-dimmed)" />
						<Text size="xs" c="dimmed">하위 할 일</Text>
					</Group>
					<Button variant="subtle" size="xs" leftSection={<IconPlus size={12} />} onClick={onAddSubtask}>
						추가
					</Button>
				</Group>
				{subtasks.map((sub) => {
					const progress = sub.estimated > 0
						? Math.round((sub.done / sub.estimated) * 100)
						: 0;
					const done = sub.done >= sub.estimated;
					return (
						<Card
							key={sub.id}
							withBorder
							radius="sm"
							p="xs"
							style={{ cursor: 'pointer' }}
							onClick={() => onSubtaskClick?.(sub.id!)}
						>
							<Group justify="space-between" gap="xs" wrap="nowrap">
								<Text size="xs" fw={500} lineClamp={1} style={{ flex: 1, minWidth: 0 }}>
									{sub.name ?? '(이름 없음)'}
								</Text>
								{done ? (
									<Badge size="xs" color="green" variant="light">완료</Badge>
								) : (
									<Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
										{sub.done}h / {sub.estimated}h
									</Text>
								)}
							</Group>
							<Progress value={progress} size="xs" color={done ? 'green' : 'blue'} mt={4} />
						</Card>
					);
				})}
			</Stack>
		</>
	);
}


interface Props {
	task: Task;
	opened: boolean;
	onClose: () => void;
	onUpdate?: () => void;
	onPlanClick?: (plan: Plan) => void;
	onParentTaskClick?: (taskId: number) => void;
}

export default function TaskModal({
	task,
	opened,
	onClose,
	onUpdate,
	onPlanClick,
	onParentTaskClick,
}: Props) {
	const [expanded, setExpanded] = useState(false);
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [plansRefreshKey, setPlansRefreshKey] = useState(0);
	const [addPlanOpened, setAddPlanOpened] = useState(false);
	const [addSubtaskOpened, setAddSubtaskOpened] = useState(false);
	const [subtasksRefreshKey, setSubtasksRefreshKey] = useState(0);
	const [supertaskOptions, setSupertaskOptions] = useState<{ value: string; label: string }[]>([]);

	const plansPromise = useMemo(
		() => getPlansByTaskId(task.id!),
		[task.id, plansRefreshKey],
	);

	const subtasksPromise = useMemo(
		() => getSubtasksById(task.id!),
		[task.id, subtasksRefreshKey],
	);

	const progress =
		task.estimated > 0 ? Math.round((task.done / task.estimated) * 100) : 0;
	const defaultPlanEstimated =
		Math.max(task.estimated - task.done, 0) || task.estimated;

	const handleEdit = () => {
		setEditing(true);
		getAllTasks().then((tasks) => {
			setSupertaskOptions(
				tasks
					.filter((t) => t.id !== task.id)
					.map((t) => ({ value: String(t.id), label: t.name ?? '(이름 없음)' })),
			);
		});
	};

	const handleCancel = () => {
		setEditing(false);
		setError(null);
	};

	const handleDelete = async () => {
		setDeleting(true);
		setError(null);
		try {
			await deleteTask(task.id!);
			onUpdate?.();
			onClose();
		} catch (e) {
			setError(errorMessage(e));
		} finally {
			setDeleting(false);
		}
	};

	const handleSave = async (values: TaskFormValues) => {
		setSaving(true);
		setError(null);
		try {
			await updateTask({
				id: task.id!,
				name: values.name || null,
				estimated: Number(values.estimated) || 0,
				deadline: values.deadline ? toUtc(values.deadline) : null,
				supertaskid: values.supertaskid !== undefined ? values.supertaskid : task.supertaskid,
				done: task.done,
			});
			setEditing(false);
			onUpdate?.();
		} catch (e) {
			setError(errorMessage(e));
		} finally {
			setSaving(false);
		}
	};

	const handlePlanCreated = () => {
		setPlansRefreshKey((v) => v + 1);
		onUpdate?.();
	};

	return (
		<>
			<Modal opened={opened} onClose={onClose} title={null} size="sm">
				<Stack gap="sm">
					{editing ? (
						<TaskForm
							initialValues={{
								name: task.name ?? '',
								estimated: task.estimated,
								deadline: task.deadline ? fromUtc(task.deadline).date : '',
								supertaskid: task.supertaskid,
							}}
							onSubmit={handleSave}
							onCancel={handleCancel}
							loading={saving}
							error={error}
							supertaskOptions={supertaskOptions}
						/>
					) : (
						<>
							<Group justify="space-between" align="flex-start">
								<div
									style={{
										borderLeft:
											'3px solid var(--mantine-color-blue-6)',
										paddingLeft: 12,
										flex: 1,
									}}
								>
									{task.supertaskname && (
										<UnstyledButton
											mb={2}
											onClick={() => task.supertaskid != null && onParentTaskClick?.(task.supertaskid)}
										>
											<Group gap={4} wrap="nowrap">
												<IconSubtask size={12} color="var(--mantine-color-dimmed)" style={{ flexShrink: 0 }} />
												<Text size="xs" c="dimmed" lineClamp={1}>
													{task.supertaskname}
												</Text>
											</Group>
										</UnstyledButton>
									)}
									<Text fw={700} size="md" lineClamp={2}>
										{task.name ?? '(이름 없음)'}
									</Text>
									<Group gap="xs" mt={4} wrap="nowrap">
										<Text
											size="xs"
											c="dimmed"
											style={{ whiteSpace: 'nowrap' }}
										>
											{task.done}h / {task.estimated}h
										</Text>
										<Progress
											value={progress}
											size="xs"
											style={{ flex: 1 }}
										/>
										<Text
											size="xs"
											c="dimmed"
											style={{ whiteSpace: 'nowrap' }}
										>
											{progress}%
										</Text>
									</Group>
									{task.deadline && (() => {
										const dl = deadlineBarProps(task.deadline);
										return (
											<Group gap="xs" mt={2} wrap="nowrap">
												<Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
													~{formatDeadline(task.deadline)}
												</Text>
												<Progress value={dl.value} size="xs" color={dl.color} style={{ flex: 1 }} />
												<Text size="xs" c={dl.color} fw={500} style={{ whiteSpace: 'nowrap' }}>
													{dl.label}
												</Text>
											</Group>
										);
									})()}
								</div>
								<Group gap={4}>
									<ActionIcon
										variant="subtle"
										color="gray"
										size="sm"
										onClick={handleEdit}
									>
										<IconEdit size={16} />
									</ActionIcon>
									<ActionIcon
										variant="subtle"
										color="red"
										size="sm"
										onClick={() => setConfirmingDelete(true)}
									>
										<IconTrash size={16} />
									</ActionIcon>
								</Group>
							</Group>


							<Suspense fallback={null}>
								<SubtaskList
									subtasksPromise={subtasksPromise}
									onSubtaskClick={onParentTaskClick}
									onAddSubtask={() => setAddSubtaskOpened(true)}
								/>
							</Suspense>

							<Divider />


							<Group justify="space-between" align="center">
								<UnstyledButton onClick={() => setExpanded((v) => !v)}>
									<Group gap={4}>
										<Text size="xs" c="dimmed">
											일정 목록
										</Text>
										{expanded ? (
											<IconChevronUp
												size={12}
												color="var(--mantine-color-dimmed)"
											/>
										) : (
											<IconChevronDown
												size={12}
												color="var(--mantine-color-dimmed)"
											/>
										)}
									</Group>
								</UnstyledButton>
								<Button
									variant="light"
									size="xs"
									leftSection={<IconCalendarPlus size={14} />}
									onClick={() => setAddPlanOpened(true)}
								>
									일정 추가
								</Button>
							</Group>
							<Collapse expanded={expanded}>
								<Suspense
									fallback={
										<Center h={48}>
											<Loader size="xs" />
										</Center>
									}
								>
									<PlanList
										plansPromise={plansPromise}
										onPlanClick={onPlanClick}
									/>
								</Suspense>
							</Collapse>

							{error && (
								<Text size="xs" c="red">{error}</Text>
							)}
							{confirmingDelete && (
								<>
									<Divider />
									<Group gap="xs" align="center">
										<Text size="sm" c="dimmed">
											정말 삭제하시겠습니까?
										</Text>
										<Button
											size="xs"
											color="red"
											loading={deleting}
											onClick={handleDelete}
										>
											삭제
										</Button>
										<Button
											size="xs"
											variant="default"
											onClick={() => setConfirmingDelete(false)}
										>
											취소
										</Button>
									</Group>
								</>
							)}
						</>
					)}
				</Stack>
			</Modal>
			<AddPlanModal
				taskId={task.id!}
				opened={addPlanOpened}
				onClose={() => setAddPlanOpened(false)}
				onCreated={handlePlanCreated}
				defaultEstimated={defaultPlanEstimated}
			/>
			<AddTaskModal
				supertaskId={task.id!}
				opened={addSubtaskOpened}
				onClose={() => setAddSubtaskOpened(false)}
				onCreated={() => {
					setSubtasksRefreshKey((v) => v + 1);
					onUpdate?.();
				}}
			/>
		</>
	);
}
