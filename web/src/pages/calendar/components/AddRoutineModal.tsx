import { Modal } from '@mantine/core';
import { useEffect, useState } from 'react';
import type { Day } from '../../../dto/Day';
import { insertRoutine } from '../../../services/routine';
import { errorMessage } from '../../../utils/error';
import RoutineForm, { type RoutineFormValues } from '../../../components/forms/RoutineForm';

const DATE_DAY: Day[] = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function formatDateInputValue(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

function parseDateInputValue(value?: string): Date {
	if (!value) {
		return new Date();
	}

	const [year, month, day] = value.split('-').map(Number);
	if (!year || !month || !day) {
		return new Date();
	}

	return new Date(year, month - 1, day);
}


function defaultEndTime(starttime: string): string {
	const [hour, minute] = starttime.split(':').map(Number);
	const date = new Date();
	date.setHours(hour + 1, minute || 0, 0, 0);
	return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function estimateHours(starttime: string, endtime: string): number {
	const [sh, sm] = starttime.split(':').map(Number);
	const [eh, em] = endtime.split(':').map(Number);
	const minutes = eh * 60 + em - (sh * 60 + sm);
	return Math.max(Math.ceil(minutes / 60), 0);
}

export interface AddRoutineInitialValues {
	date?: string;
	time?: string;
	endTime?: string;
}

interface Props {
	opened: boolean;
	onClose: () => void;
	onCreated?: () => void;
	initialValues?: AddRoutineInitialValues;
}

export default function AddRoutineModal({
	opened,
	onClose,
	onCreated,
	initialValues = {},
}: Props) {
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [formKey, setFormKey] = useState(0);

	useEffect(() => {
		if (opened) {
			setFormKey((k) => k + 1);
			setError(null);
		}
	}, [opened, initialValues.date, initialValues.time, initialValues.endTime]);

	const handleSave = async (values: RoutineFormValues) => {
		setSaving(true);
		setError(null);
		try {
			await insertRoutine({
				id: null,
				name: values.name || null,
				day: values.day,
				starttime: `${values.starttime}:00`,
				estimated: estimateHours(values.starttime, values.endtime),
				startdate: values.startdate || null,
				enddate: values.enddate || null,
			});
			onCreated?.();
			onClose();
		} catch (e) {
			setError(errorMessage(e));
		} finally {
			setSaving(false);
		}
	};

	return (
		<Modal opened={opened} onClose={onClose} title="새 루틴 추가" size="sm">
			<RoutineForm
				key={formKey}
				initialValues={{
					name: '',
					day: DATE_DAY[parseDateInputValue(initialValues.date).getDay()],
					starttime: initialValues.time ?? '09:00',
					endtime:
						initialValues.endTime ??
						defaultEndTime(initialValues.time ?? '09:00'),
					startdate:
						initialValues.date ?? formatDateInputValue(new Date()),
					enddate: '',
				}}
				onSubmit={handleSave}
				onCancel={onClose}
				loading={saving}
				error={error}
				submitLabel="추가"
			/>
		</Modal>
	);
}
