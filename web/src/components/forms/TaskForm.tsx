import { Button, Group, NumberInput, Select, Stack, Text, TextInput } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { useState } from 'react';

export interface TaskFormValues {
	name: string;
	estimated: number | string;
	deadline: string;
	supertaskid?: number | null;
}

interface Props {
	initialValues?: TaskFormValues;
	onSubmit: (values: TaskFormValues) => void;
	onCancel: () => void;
	loading?: boolean;
	error?: string | null;
	submitLabel?: string;
	supertaskOptions?: { value: string; label: string }[];
}

export default function TaskForm({
	initialValues = { name: '', estimated: 1, deadline: '' },
	onSubmit,
	onCancel,
	loading = false,
	error = null,
	submitLabel = '저장',
	supertaskOptions,
}: Props) {
	const [name, setName] = useState(initialValues.name);
	const [estimated, setEstimated] = useState<number | string>(initialValues.estimated);
	const [deadline, setDeadline] = useState(initialValues.deadline);
	const [supertaskid, setSupertaskid] = useState<number | null>(
		initialValues.supertaskid ?? null,
	);

	const handleSubmit = () => {
		onSubmit({ name, estimated, deadline, supertaskid });
	};

	return (
		<Stack gap="xs">
			<TextInput
				label="이름"
				value={name}
				onChange={(e) => setName(e.currentTarget.value)}
				autoFocus
			/>
			<NumberInput
				label="예상 시간 (h)"
				value={estimated}
				onChange={setEstimated}
				min={0}
				step={0.5}
			/>
			<TextInput
				label="마감일"
				type="date"
				value={deadline}
				onChange={(e) => setDeadline(e.currentTarget.value)}
			/>
			{supertaskOptions && (
				<Select
					label="상위 할 일"
					placeholder="없음"
					clearable
					data={supertaskOptions}
					value={supertaskid != null ? String(supertaskid) : null}
					onChange={(v) => setSupertaskid(v != null ? Number(v) : null)}
					searchable
				/>
			)}
			{error && (
				<Text size="xs" c="red">{error}</Text>
			)}
			<Group justify="flex-end" gap="xs">
				<Button
					variant="default"
					size="xs"
					leftSection={<IconX size={14} />}
					onClick={onCancel}
				>
					취소
				</Button>
				<Button size="xs" loading={loading} onClick={handleSubmit}>
					{submitLabel}
				</Button>
			</Group>
		</Stack>
	);
}
