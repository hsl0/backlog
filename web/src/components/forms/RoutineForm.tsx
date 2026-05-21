import { Button, Group, Select, Stack, Text, TextInput } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import type { Day } from '../../dto/Day';

const DAY_OPTIONS: { value: Day; label: string }[] = [
	{ value: 'MON', label: '월요일' },
	{ value: 'TUE', label: '화요일' },
	{ value: 'WED', label: '수요일' },
	{ value: 'THU', label: '목요일' },
	{ value: 'FRI', label: '금요일' },
	{ value: 'SAT', label: '토요일' },
	{ value: 'SUN', label: '일요일' },
];

export interface RoutineFormValues {
	name: string;
	day: Day;
	starttime: string;
	endtime: string;
	startdate: string;
	enddate: string;
}

interface Props {
	initialValues: RoutineFormValues;
	onSubmit: (values: RoutineFormValues) => void;
	onCancel: () => void;
	loading?: boolean;
	error?: string | null;
	submitLabel?: string;
}

export default function RoutineForm({
	initialValues,
	onSubmit,
	onCancel,
	loading = false,
	error = null,
	submitLabel = '저장',
}: Props) {
	const [name, setName] = useState(initialValues.name);
	const [day, setDay] = useState<Day>(initialValues.day);
	const [starttime, setStarttime] = useState(initialValues.starttime);
	const [endtime, setEndtime] = useState(initialValues.endtime);
	const [startdate, setStartdate] = useState(initialValues.startdate);
	const [enddate, setEnddate] = useState(initialValues.enddate);

	useEffect(() => {
		setName(initialValues.name);
		setDay(initialValues.day);
		setStarttime(initialValues.starttime);
		setEndtime(initialValues.endtime);
		setStartdate(initialValues.startdate);
		setEnddate(initialValues.enddate);
	}, [initialValues]);

	const handleSubmit = () => {
		onSubmit({ name, day, starttime, endtime, startdate, enddate });
	};

	return (
		<Stack gap="sm">
			<TextInput
				label="이름"
				value={name}
				onChange={(e) => setName(e.currentTarget.value)}
				autoFocus
			/>
			<Select
				label="요일"
				value={day}
				onChange={(v) => v && setDay(v as Day)}
				data={DAY_OPTIONS}
			/>
			<Group grow gap="xs">
				<TextInput
					label="시작 시간"
					type="time"
					value={starttime}
					onChange={(e) => setStarttime(e.currentTarget.value)}
				/>
				<TextInput
					label="종료 시간"
					type="time"
					value={endtime}
					onChange={(e) => setEndtime(e.currentTarget.value)}
				/>
			</Group>
			<Group grow gap="xs">
				<TextInput
					label="시작일"
					type="date"
					value={startdate}
					onChange={(e) => setStartdate(e.currentTarget.value)}
				/>
				<TextInput
					label="종료일"
					type="date"
					value={enddate}
					onChange={(e) => setEnddate(e.currentTarget.value)}
				/>
			</Group>
			{error && (
				<Text size="xs" c="red">{error}</Text>
			)}
			<Group justify="flex-end" gap="xs">
				<Button variant="default" size="xs" leftSection={<IconX size={14} />} onClick={onCancel}>
					취소
				</Button>
				<Button size="xs" loading={loading} onClick={handleSubmit}>
					{submitLabel}
				</Button>
			</Group>
		</Stack>
	);
}
