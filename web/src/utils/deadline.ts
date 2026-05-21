const WINDOW_DAYS = 14;

export function daysUntilDeadline(iso: string): number {
	const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
	const deadline = new Date(y, m - 1, d);
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	return Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function deadlineBarProps(iso: string): { value: number; color: string; label: string } {
	const days = daysUntilDeadline(iso);
	const value = Math.max(0, Math.min(100, Math.round((WINDOW_DAYS - days) / WINDOW_DAYS * 100)));
	const color = days <= 0 ? 'red' : days <= 3 ? 'orange' : days <= 7 ? 'yellow' : 'teal';
	const label = days > 0 ? `D-${days}` : days === 0 ? 'D-DAY' : `D+${-days}`;
	return { value, color, label };
}
