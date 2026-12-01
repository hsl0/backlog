import { fromUtc, today } from './time.ts';

const WINDOW_DAYS = 14;

export function daysUntilDeadline(iso: string): number {
	// Both are user-zone calendar dates; Date.parse reads 'YYYY-MM-DD' as UTC midnight, so the difference is whole days.
	return Math.round((Date.parse(fromUtc(iso).date) - Date.parse(today())) / (1000 * 60 * 60 * 24));
}

export function deadlineBarProps(iso: string): { value: number; color: string; label: string } {
	const days = daysUntilDeadline(iso);
	const value = Math.max(0, Math.min(100, Math.round((WINDOW_DAYS - days) / WINDOW_DAYS * 100)));
	const color = days <= 0 ? 'red' : days <= 3 ? 'orange' : days <= 7 ? 'yellow' : 'teal';
	const label = days > 0 ? `D-${days}` : days === 0 ? 'D-DAY' : `D+${-days}`;
	return { value, color, label };
}
