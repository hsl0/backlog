import {
	ActionIcon,
	Badge,
	Button,
	Card,
	Center,
	Divider,
	Group,
	Loader,
	Modal,
	NumberInput,
	Progress,
	Stack,
	Text,
} from '@mantine/core';
import { IconEdit, IconTrash } from '@tabler/icons-react';
import { use, useMemo, useRef, useState } from 'react';
import { Suspense } from 'react';
import type { CalendarEvent } from '../../../dto/CalendarEvent';
import { getTaskById } from '../../../services/task';
import { deletePlan, getPlansByTaskId, updatePlan } from '../../../services/plan';
import { errorMessage } from '../../../utils/error';
import { deadlineBarProps } from '../../../utils/deadline';
import { fromUtc, toUtc } from '../../../utils/time.ts';
import type { Task } from '../../../dto/Task';
import type { Plan } from '../../../dto/Plan';
import PlanForm, { type PlanFormValues } from '../../../components/forms/PlanForm';

const DAY_NAMES_KO = ['일', '월', '화', '수', '목', '금', '토'];

function addHours(timeStr: string, hours: number): string {
	const [h, m] = timeStr.split(':').map(Number);
	const total = h * 60 + m + Math.round(hours * 60);
	return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function formatPlanDateLabel(isoDate: string): string {
	const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
	const dow = new Date(y, m - 1, d).getDay();
	return `${y}년 ${m}월 ${d}일 (${DAY_NAMES_KO[dow]})`;
}

function formatDeadline(iso: string): string {
	const [, m, d] = fromUtc(iso).date.split('-').map(Number);
	return `${m}월 ${d}일`;
}


interface ContentProps {
	event: CalendarEvent;
	taskPromise: Promise<Task>;
	plansPromise: Promise<Plan[]>;
	onClose: () => void;
	onUpdate?: () => void;
	onTaskClick?: (task: Task) => void;
}

function PlanModalContent({ event, taskPromise, plansPromise, onClose, onUpdate, onTaskClick }: ContentProps) {
	const [showPartial, setShowPartial] = useState(false);
	const [doneInput, setDoneInput] = useState<number | string>('');
	const [saving, setSaving] = useState(false);
	const [committedDone, setCommittedDone] = useState<number | null | undefined>(undefined);
	const [committedTaskDone, setCommittedTaskDone] = useState<number | undefined>(undefined);

	const [editingPlan, setEditingPlan] = useState(false);
	const [editEstimated, setEditEstimated] = useState<number | string>(0);
	const [savingPlan, setSavingPlan] = useState(false);
	const [committedStartdate, setCommittedStartdate] = useState<string | undefined>(undefined);
	const [committedEstimated, setCommittedEstimated] = useState<number | undefined>(undefined);
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);
	const task = use(taskPromise);
	const [plans, setPlans] = useState(use(plansPromise));

	const currentPlan =
		plans.find((p) =>
			committedStartdate
				? p.startdate === committedStartdate
				: fromUtc(p.startdate).date === event.date && fromUtc(p.startdate).time === event.startTime,
		);

	const displayedTaskDone = committedTaskDone ?? task.done;
	const progress =
		task.estimated > 0 ? Math.round((displayedTaskDone / task.estimated) * 100) : 0;

	const displayedDone =
		committedDone !== undefined ? committedDone : (currentPlan?.done ?? null);


	const displayEstimated = committedEstimated ?? currentPlan?.estimated ?? event.estimated;
	const displayTime = committedStartdate ? fromUtc(committedStartdate).time : event.startTime;

	const barRef = useRef<HTMLDivElement>(null);
	const [isDragging, setIsDragging] = useState(false);
	const [dragDone, setDragDone] = useState<number | null>(null);

	const activeDoneForBar = isDragging
		? dragDone
		: showPartial && doneInput !== ''
		? Number(doneInput)
		: displayedDone;

	const barPercent = activeDoneForBar != null && displayEstimated > 0
		? Math.min(Math.round((activeDoneForBar / displayEstimated) * 100), 100)
		: 0;
	const barColor = activeDoneForBar == null
		? 'blue'
		: activeDoneForBar === 0
		? 'red'
		: barPercent >= 100
		? 'green'
		: 'yellow';

	const isBarEditable = true;

	const handleBarMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
		if (!barRef.current || saving || !isBarEditable) return;
		e.preventDefault();

		const getValueFromX = (clientX: number): number => {
			const rect = barRef.current!.getBoundingClientRect();
			const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
			return Math.round(ratio * displayEstimated * 2) / 2;
		};

		setIsDragging(true);
		setDragDone(getValueFromX(e.clientX));

		const onMove = (ev: MouseEvent) => setDragDone(getValueFromX(ev.clientX));
		const onUp = (ev: MouseEvent) => {
			const finalValue = getValueFromX(ev.clientX);
			setIsDragging(false);
			setDragDone(null);
			window.removeEventListener('mousemove', onMove);
			if (showPartial) {
				setDoneInput(String(finalValue));
			} else {
				handleSaveDone(finalValue);
			}
		};

		window.addEventListener('mousemove', onMove);
		window.addEventListener('mouseup', onUp, { once: true });
	};

	const handleSaveDone = async (done: number | null) => {
		if (!currentPlan) return;
		setSaving(true);
		setSaveError(null);
		try {
			await updatePlan(
				{
					taskid: currentPlan.taskid,
					startdate: currentPlan.startdate,
					estimated: currentPlan.estimated,
					done: currentPlan.done,
				},
				{
					taskid: currentPlan.taskid,
					startdate: currentPlan.startdate,
					estimated: currentPlan.estimated,
					done,
				},
			);
			const oldDone = displayedDone ?? 0;
			const newDone = done ?? 0;
			setCommittedTaskDone(displayedTaskDone - oldDone + newDone);
			setCommittedDone(done);
			setShowPartial(false);
			onUpdate?.();
			setPlans(await getPlansByTaskId(event.id));
		} catch (e) {
			setSaveError(errorMessage(e));
		} finally {
			setSaving(false);
		}
	};

	const handleEditPlan = () => {
		if (!currentPlan) return;
		setEditEstimated(currentPlan.estimated ?? 0);
		setEditingPlan(true);
	};

	const handleDelete = async () => {
		if (!currentPlan) return;
		setDeleting(true);
		setSaveError(null);
		try {
			await deletePlan({
				taskid: currentPlan.taskid,
				startdate: currentPlan.startdate,
				estimated: currentPlan.estimated,
				done: currentPlan.done,
			});
			onUpdate?.();
			onClose();
		} catch (e) {
			setSaveError(errorMessage(e));
		} finally {
			setDeleting(false);
		}
	};

	const handleSavePlan = async (values: PlanFormValues) => {
		if (!currentPlan) return;
		setSavingPlan(true);
		setSaveError(null);
		try {
			const newStartdate = toUtc(values.date, values.time);
			await updatePlan(
				{
					taskid: currentPlan.taskid,
					startdate: currentPlan.startdate,
					estimated: currentPlan.estimated,
					done: currentPlan.done,
				},
				{
					taskid: currentPlan.taskid,
					startdate: newStartdate,
					estimated: Number(editEstimated) || 0,
					done: currentPlan.done,
				},
			);
			setCommittedStartdate(newStartdate);
			setCommittedEstimated(Number(editEstimated) || 0);
			setEditingPlan(false);
			onUpdate?.();
			setPlans(await getPlansByTaskId(event.id));
		} catch (e) {
			setSaveError(errorMessage(e));
		} finally {
			setSavingPlan(false);
		}
	};

	return (
		<Stack gap="sm">
			<Card
				withBorder
				radius="md"
				p="sm"
				style={{ cursor: onTaskClick ? 'pointer' : 'default' }}
				onClick={() => onTaskClick?.(task)}
			>
				<Text fw={700} size="md" lineClamp={2}>
					{task.name}
				</Text>
				<Group gap="xs" mt={4} wrap="nowrap">
					<Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
						{displayedTaskDone}h / {task.estimated}h
					</Text>
					<Progress value={progress} size="xs" style={{ flex: 1 }} />
					<Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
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
			</Card>

			<Divider />

			<Stack gap={4}>
				{editingPlan ? (
					<PlanForm
						initialValues={{
							date: currentPlan ? fromUtc(currentPlan.startdate).date : '',
							time: currentPlan ? fromUtc(currentPlan.startdate).time : '',
						}}
						estimated={editEstimated}
						onEstimatedChange={setEditEstimated}
						onSubmit={handleSavePlan}
						onCancel={() => setEditingPlan(false)}
						loading={savingPlan}
						error={saveError}
					/>
				) : (
				<>
				<Group gap={4} align="center" justify="space-between">
					<Group gap={4} align="center">
						<Text size="sm" fw={500}>
							{formatPlanDateLabel(committedStartdate ? fromUtc(committedStartdate).date : event.date)}
						</Text>
						{displayedDone != null && displayedDone > 0 ? (
							<Badge
								size="xs"
								color={displayedDone >= (committedEstimated ?? event.estimated) ? 'green' : 'yellow'}
								variant="light"
							>
								{displayedDone >= (committedEstimated ?? event.estimated) ? '완료' : '부분'}
							</Badge>
						) : displayedDone === 0 ? (
							<Badge size="xs" color="red" variant="light">
								누락
							</Badge>
						) : null}
					</Group>
					<Group gap={4}>
						<ActionIcon variant="subtle" color="gray" size="sm" onClick={handleEditPlan}>
							<IconEdit size={14} />
						</ActionIcon>
						<ActionIcon variant="subtle" color="red" size="sm" onClick={() => setConfirmingDelete(true)}>
							<IconTrash size={14} />
						</ActionIcon>
					</Group>
				</Group>
				<Group gap="xs">
					<Text size="sm" c="dimmed">
						{displayTime} ~ {addHours(displayTime, displayEstimated)}
					</Text>
					<Text size="sm" c="dimmed">·</Text>
					<Text size="sm" c="dimmed">계획 {displayEstimated}h</Text>
				</Group>
				<Group gap="xs" mt={2} wrap="nowrap">
					<div
						ref={barRef}
						onMouseDown={handleBarMouseDown}
						style={{
							flex: 1,
							height: 8,
							borderRadius: 4,
							backgroundColor: 'var(--mantine-color-gray-2)',
							cursor: saving ? 'not-allowed' : isBarEditable ? 'ew-resize' : 'default',
							position: 'relative',
							overflow: 'hidden',
							userSelect: 'none',
						}}
					>
						<div
							style={{
								height: '100%',
								width: `${barPercent}%`,
								backgroundColor: `var(--mantine-color-${barColor}-6)`,
								transition: isDragging ? 'none' : 'width 0.15s ease',
								borderRadius: 4,
							}}
						/>
					</div>
					<Text
						size="xs"
						c={activeDoneForBar != null ? barColor : 'dimmed'}
						fw={500}
						style={{ whiteSpace: 'nowrap', minWidth: 64, textAlign: 'right' }}
					>
						{activeDoneForBar != null ? `${activeDoneForBar}h / ${displayEstimated}h` : `- / ${displayEstimated}h`}
					</Text>
				</Group>
				<Group gap="xs" align="center" mt={4}>
					{showPartial ? (
						<>
							<NumberInput
								size="xs"
								value={
									doneInput !== '' ? doneInput : (displayedDone ?? '')
								}
								onChange={setDoneInput}
								min={0}
								step={0.5}
								w={70}
								placeholder="0"
								autoFocus
							/>
							<Text size="xs" c="dimmed">
								h
							</Text>
							<Button
								size="xs"
								variant="default"
								loading={saving}
								disabled={doneInput === ''}
								onClick={() => handleSaveDone(doneInput === '' ? null : Number(doneInput))}
							>
								저장
							</Button>
							<Button
								size="xs"
								variant="subtle"
								color="gray"
								onClick={() => setShowPartial(false)}
							>
								취소
							</Button>
						</>
					) : displayedDone == null ? (
						<>
							<Button
								size="xs"
								variant="light"
								color="green"
								loading={saving}
								onClick={() =>
									handleSaveDone(
										currentPlan?.estimated ?? event.estimated,
									)
								}
							>
								완료
							</Button>
							<Button
								size="xs"
								variant="light"
								color="yellow"
								onClick={() => setShowPartial(true)}
							>
								부분
							</Button>
							<Button
								size="xs"
								variant="light"
								color="red"
								loading={saving}
								onClick={() => handleSaveDone(0)}
							>
								누락
							</Button>
						</>
					) : (
						<>
							<Text size="sm" c="dimmed">
								완료 {displayedDone}h
							</Text>
							<Button
								size="xs"
								variant="subtle"
								color="gray"
								loading={saving}
								onClick={() => handleSaveDone(null)}
							>
								초기화
							</Button>
						</>
					)}
				</Group>

				{saveError && <Text size="xs" c="red">{saveError}</Text>}

				{confirmingDelete && (
					<Group gap="xs" align="center" mt={4}>
						<Text size="sm" c="dimmed">정말 삭제하시겠습니까?</Text>
						<Button size="xs" color="red" loading={deleting} onClick={handleDelete}>삭제</Button>
						<Button size="xs" variant="default" onClick={() => setConfirmingDelete(false)}>취소</Button>
					</Group>
				)}
				</>
				)}
			</Stack>

		</Stack>
	);
}

interface Props {
	event: CalendarEvent;
	opened: boolean;
	onClose: () => void;
	onUpdate?: () => void;
	onTaskClick?: (task: Task) => void;
}

export default function PlanModal({ event, opened, onClose, onUpdate, onTaskClick }: Props) {
	const taskPromise = useMemo(() => getTaskById(event.id), [event.id]);
	const plansPromise = useMemo(() => getPlansByTaskId(event.id), [event.id]);

	return (
		<Modal opened={opened} onClose={onClose} title={null} size="sm">
			<Suspense
				fallback={
					<Center h={120}>
						<Loader size="sm" />
					</Center>
				}
			>
				<PlanModalContent
					event={event}
					taskPromise={taskPromise}
					plansPromise={plansPromise}
					onClose={onClose}
					onUpdate={onUpdate}
					onTaskClick={onTaskClick}
				/>
			</Suspense>
		</Modal>
	);
}
