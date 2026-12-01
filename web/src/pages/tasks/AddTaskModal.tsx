import { Modal } from '@mantine/core';
import { useState, useEffect } from 'react';
import { getAllTasks, insertTask } from '../../services/task';
import { errorMessage } from '../../utils/error';
import { toUtc } from '../../utils/time.ts';
import TaskForm, { type TaskFormValues } from '../../components/forms/TaskForm';

interface Props {
	opened: boolean;
	onClose: () => void;
	onCreated?: () => void;
	supertaskId?: number;
}

export default function AddTaskModal({ opened, onClose, onCreated, supertaskId }: Props) {
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [formKey, setFormKey] = useState(0);
	const [supertaskOptions, setSupertaskOptions] = useState<{ value: string; label: string }[]>([]);

	useEffect(() => {
		if (opened) {
			setFormKey((k) => k + 1);
			setError(null);
			getAllTasks().then((tasks) => {
				setSupertaskOptions(
					tasks.map((t) => ({ value: String(t.id), label: t.name ?? '(이름 없음)' })),
				);
			});
		}
	}, [opened]);

	const handleSave = async (values: TaskFormValues) => {
		setSaving(true);
		setError(null);
		try {
			await insertTask({
				id: null,
				name: values.name || null,
				estimated: Number(values.estimated) || 0,
				deadline: values.deadline ? toUtc(values.deadline) : null,
				supertaskid: values.supertaskid ?? supertaskId ?? null,
				done: 0,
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
		<Modal opened={opened} onClose={onClose} title="새 할 일 추가" size="sm">
			<TaskForm
				key={formKey}
				initialValues={{ name: '', estimated: 1, deadline: '', supertaskid: supertaskId ?? null }}
				onSubmit={handleSave}
				onCancel={onClose}
				loading={saving}
				error={error}
				submitLabel="추가"
				supertaskOptions={supertaskOptions}
			/>
		</Modal>
	);
}
