export interface CalendarEvent {
	type: 'plan' | 'routine';
	id: number;
	name: string;
	date: string;      // YYYY-MM-DD
	startTime: string; // HH:mm
	estimated: number; // hours
	done?: number | null; // plan only — actual hours done
}
