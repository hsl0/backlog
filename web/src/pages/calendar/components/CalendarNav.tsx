import { ActionIcon, Button, Group, Popover, SegmentedControl, Text, UnstyledButton } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useState } from 'react';

export type ViewScope = 'week' | 'day';

const DAY_NAMES_KO = ['일', '월', '화', '수', '목', '금', '토'];

function formatWeekLabel(weekStart: Date): string {
	const weekEnd = new Date(weekStart);
	weekEnd.setDate(weekStart.getDate() + 6);
	const sm = weekStart.getMonth() + 1;
	const sd = weekStart.getDate();
	const em = weekEnd.getMonth() + 1;
	const ed = weekEnd.getDate();
	const year = weekStart.getFullYear();
	if (sm === em) {
		return `${year}년 ${sm}월 ${sd}일 - ${ed}일`;
	}
	return `${year}년 ${sm}월 ${sd}일 - ${em}월 ${ed}일`;
}

function formatDayLabel(date: Date): string {
	const y = date.getFullYear();
	const m = date.getMonth() + 1;
	const d = date.getDate();
	return `${y}년 ${m}월 ${d}일 (${DAY_NAMES_KO[date.getDay()]})`;
}

interface Props {
	viewScope: ViewScope;
	onViewScopeChange: (v: ViewScope) => void;
	weekStart: Date;
	currentDay: Date;
	selectedDate: string;
	onNavigate: (delta: number) => void;
	onToday: () => void;
	onDateSelect: (date: string) => void;
}

export default function CalendarNav({
	viewScope,
	onViewScopeChange,
	weekStart,
	currentDay,
	selectedDate,
	onNavigate,
	onToday,
	onDateSelect,
}: Props) {
	const [pickerOpen, setPickerOpen] = useState(false);
	const label =
		viewScope === 'week' ? formatWeekLabel(weekStart) : formatDayLabel(currentDay);


	return (
		<Group justify="space-between" mb="md">
			<Group gap="xs">
				<ActionIcon variant="subtle" onClick={() => onNavigate(-1)}>
					<IconChevronLeft size={16} />
				</ActionIcon>
				<Popover opened={pickerOpen} onChange={setPickerOpen} position="bottom">
					<Popover.Target>
						<UnstyledButton onClick={() => setPickerOpen((o) => !o)}>
							<Text fw={500} w={230} ta="center" size="sm" style={{ cursor: 'pointer' }}>
								{label}
							</Text>
						</UnstyledButton>
					</Popover.Target>
					<Popover.Dropdown p="xs">
						<DatePicker
							value={selectedDate}
							onChange={(date) => {
								if (date) {
									onDateSelect(date);
									setPickerOpen(false);
								}
							}}
						/>
					</Popover.Dropdown>
				</Popover>
				<ActionIcon variant="subtle" onClick={() => onNavigate(1)}>
					<IconChevronRight size={16} />
				</ActionIcon>
				<Button variant="subtle" size="xs" onClick={onToday}>
					오늘
				</Button>
			</Group>
			<SegmentedControl
				size="xs"
				value={viewScope}
				onChange={(v) => onViewScopeChange(v as ViewScope)}
				data={[
					{ label: '주간', value: 'week' },
					{ label: '일간', value: 'day' },
				]}
			/>
		</Group>
	);
}
