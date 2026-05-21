import { Button, Group, NumberInput, Stack, Text, TextInput } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { useState } from 'react';

export interface PlanFormValues {
	date: string;
	time: string;
	estimated: number | string;
}

interface Props {
	initialValues: { date: string; time: string };
	estimated: number | string;
	onEstimatedChange: (v: number | string) => void;
	onSubmit: (values: PlanFormValues) => void;
	onCancel: () => void;
	loading?: boolean;
	error?: string | null;
	submitLabel?: string;
	submitDisabled?: boolean;
}

export default function PlanForm({
	initialValues,
	estimated,
	onEstimatedChange,
	onSubmit,
	onCancel,
	loading = false,
	error = null,
	submitLabel = '저장',
	submitDisabled = false,
}: Props) {
	const [date, setDate] = useState(initialValues.date);
	const [time, setTime] = useState(initialValues.time);

	const handleSubmit = () => {
		onSubmit({ date, time, estimated });
	};

	return (
		<Stack gap="xs">
			<Group grow gap="xs">
				<TextInput
					label="날짜"
					type="date"
					size="xs"
					value={date}
					onChange={(e) => setDate(e.currentTarget.value)}
				/>
				<TextInput
					label="시작 시간"
					type="time"
					size="xs"
					value={time}
					onChange={(e) => setTime(e.currentTarget.value)}
				/>
			</Group>
			<NumberInput
				label="예상 시간 (h)"
				size="xs"
				value={estimated}
				onChange={onEstimatedChange}
				min={0}
				step={0.5}
			/>
			{error && (
				<Text size="xs" c="red">
					{error}
				</Text>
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
				<Button
					size="xs"
					loading={loading}
					disabled={submitDisabled}
					onClick={handleSubmit}
				>
					{submitLabel}
				</Button>
			</Group>
		</Stack>
	);
}
