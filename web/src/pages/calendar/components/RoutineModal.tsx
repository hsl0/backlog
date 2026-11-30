import {
	ActionIcon,
	Badge,
	Button,
	Center,
	Divider,
	Group,
	Loader,
	Modal,
	Stack,
	Text,
} from '@mantine/core';
import { IconEdit, IconTrash } from '@tabler/icons-react';
import { use, useMemo, useState } from 'react';
import { Suspense } from 'react';
import type { CalendarEvent } from '../../../dto/CalendarEvent';
import type { RoutineOutput } from '../../../dto/Routine';
import { deleteRoutine, getRoutineById, updateRoutine } from '../../../services/routine';
import { errorMessage } from '../../../utils/error';
import RoutineForm, { type RoutineFormValues } from '../../../components/forms/RoutineForm';

const DAY_LABEL: Record<string, string> = {
	MON: '월',
	TUE: '화',
	WED: '수',
	THU: '목',
	FRI: '금',
	SAT: '토',
	SUN: '일',
};

function toIsoDate(val: string | null | undefined): string {
	if (!val) return '';
	const m = String(val).match(/^(\d{4}-\d{2}-\d{2})/);
	if (m) return m[1];
	const d = new Date(String(val));
	if (!isNaN(d.getTime())) return d.toLocaleDateString('sv');
	return '';
}

function formatDate(iso: string): string {
	const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
	return `${y}년 ${m}월 ${d}일`;
}

function addHours(timeStr: string, hours: number): string {
	const [h, m] = timeStr.split(':').map(Number);
	const total = h * 60 + m + Math.round(hours * 60);
	return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function RoutineModalContent({
	routinePromise,
	onClose,
	onUpdate,
}: {
	routinePromise: Promise<RoutineOutput>;
	onClose: () => void;
	onUpdate?: () => void;
}) {
	const routine = use(routinePromise);

	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	const [deleting, setDeleting] = useState(false);

	const handleEdit = () => {
		setEditing(true);
	};

	const handleCancel = () => { setEditing(false); setError(null); };

	const handleDelete = async () => {
		setDeleting(true);
		setError(null);
		try {
			await deleteRoutine(routine.id!);
			onUpdate?.();
			onClose();
		} catch (e) {
			setError(errorMessage(e));
		} finally {
			setDeleting(false);
		}
	};

	const handleSave = async (values: RoutineFormValues) => {
		setSaving(true);
		setError(null);
		try {
			const [sh, sm] = values.starttime.split(':').map(Number);
			const [eh, em] = values.endtime.split(':').map(Number);
			const estimated = Math.ceil(((eh * 60 + em) - (sh * 60 + sm)) / 60);
			await updateRoutine({
				id: routine.id!,
				name: values.name || null,
				day: values.day,
				starttime: values.starttime + ':00',
				estimated: Math.max(estimated, 0),
				startdate: values.startdate || null,
				enddate: values.enddate || null,
			});
			setEditing(false);
			onUpdate?.();
		} catch (e) {
			setError(errorMessage(e));
		} finally {
			setSaving(false);
		}
	};

	if (editing) {
		const st = routine.starttime.slice(0, 5);
		return (
			<RoutineForm
				initialValues={{
					name: routine.name ?? '',
					day: routine.day,
					starttime: st,
					endtime: addHours(st, routine.estimated),
					startdate: toIsoDate(routine.startdate),
					enddate: toIsoDate(routine.enddate),
				}}
				onSubmit={handleSave}
				onCancel={handleCancel}
				loading={saving}
				error={error}
			/>
		);
	}

	return (
		<Stack gap="sm">
			<Group justify="space-between" align="flex-start">
				<div style={{ borderLeft: '3px solid var(--mantine-color-teal-6)', paddingLeft: 12, flex: 1 }}>
					<Text fw={700} size="md" lineClamp={2}>
						{routine.name}
					</Text>
				</div>
				<Group gap={4}>
					<ActionIcon variant="subtle" color="gray" size="sm" onClick={handleEdit}>
						<IconEdit size={16} />
					</ActionIcon>
					<ActionIcon variant="subtle" color="red" size="sm" onClick={() => setConfirmingDelete(true)}>
						<IconTrash size={16} />
					</ActionIcon>
				</Group>
			</Group>

			<Divider />

			<Stack gap={6}>
				<Group gap="xs">
					<Text size="sm" c="dimmed" w={60}>
						요일
					</Text>
					<Badge color="teal" variant="light" size="sm">
						{DAY_LABEL[routine.day] ?? routine.day}
					</Badge>
				</Group>
				<Group gap="xs">
					<Text size="sm" c="dimmed" w={60}>
						시작 시간
					</Text>
					<Text size="sm">{routine.starttime.slice(0, 5)}</Text>
				</Group>
				<Group gap="xs">
					<Text size="sm" c="dimmed" w={60}>
						종료 시간
					</Text>
					<Text size="sm">{addHours(routine.starttime, routine.estimated)}</Text>
				</Group>
				<Group gap="xs">
					<Text size="sm" c="dimmed" w={60}>
						기간
					</Text>
					<Text size="sm">
						{routine.startdate ? formatDate(routine.startdate) : '?'} ~{' '}
						{routine.enddate ? formatDate(routine.enddate) : '종료 없음'}
					</Text>
				</Group>
			</Stack>

			{error && <Text size="xs" c="red">{error}</Text>}
			{confirmingDelete && (
				<>
					<Divider />
					<Group gap="xs" align="center">
						<Text size="sm" c="dimmed">정말 삭제하시겠습니까?</Text>
						<Button size="xs" color="red" loading={deleting} onClick={handleDelete}>삭제</Button>
						<Button size="xs" variant="default" onClick={() => setConfirmingDelete(false)}>취소</Button>
					</Group>
				</>
			)}
		</Stack>
	);
}

interface Props {
	event: CalendarEvent;
	opened: boolean;
	onClose: () => void;
	onUpdate?: () => void;
}

export default function RoutineModal({ event, opened, onClose, onUpdate }: Props) {
	const routinePromise = useMemo(() => getRoutineById(event.id), [event.id]);

	return (
		<Modal opened={opened} onClose={onClose} title={null} size="md">
			<Suspense
				fallback={
					<Center h={100}>
						<Loader size="sm" />
					</Center>
				}
			>
				<RoutineModalContent routinePromise={routinePromise} onClose={onClose} onUpdate={onUpdate} />
			</Suspense>
		</Modal>
	);
}
