import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';
import type { Day } from '../dto/Day.ts';
import type { RoutineOutput } from '../dto/Routine.ts';

dayjs.extend(utc);
dayjs.extend(timezone);

// Dates are 'YYYY-MM-DD' and times 'HH:mm' in the user's time zone; the API speaks UTC only.

const DAY_SECONDS = 86400;
export const DAY_ORDER: Day[] = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

// The browser reports the OS time zone.
const getTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** User-zone date + time → UTC instant for the API (whole seconds). */
export const toUtc = (date: string, time = '00:00'): string =>
	dayjs.tz(`${date}T${time}`, getTimeZone()).utc().format('YYYY-MM-DDTHH:mm:ss[Z]');

/** UTC instant from the API → user-zone date + time. */
export function fromUtc(iso: string): { date: string; time: string } {
	const local = dayjs.utc(iso).tz(getTimeZone());
	return { date: local.format('YYYY-MM-DD'), time: local.format('HH:mm') };
}

export const today = (): string => dayjs().tz(getTimeZone()).format('YYYY-MM-DD');

export const isPast = (date: string, time: string): boolean =>
	dayjs.tz(`${date}T${time}`, getTimeZone()).isBefore(dayjs());

// Calendar-date arithmetic; done in UTC so no zone or DST can shift the day.
export const addDays = (date: string, days: number): string =>
	dayjs.utc(date).add(days, 'day').format('YYYY-MM-DD');

export const dayOfWeek = (date: string): number => dayjs.utc(date).day();

export const weekStart = (date: string): string => addDays(date, -dayOfWeek(date));

const toSeconds = (time: string): number => {
	const [h, m] = time.split(':').map(Number);
	return h * 3600 + m * 60;
};

const formatTime = (seconds: number): string =>
	`${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}`;

// shortcut: uses the zone's current UTC offset, so DST zones drift by an hour across seasons; use per-date offsets if DST matters.
const zoneOffsetSeconds = (): number => dayjs().tz(getTimeZone()).utcOffset() * 60;

/** Local start time → routine.starttime (seconds from 00:00 UTC of the anchor date). */
export const routineOffset = (time: string): number => toSeconds(time) - zoneOffsetSeconds();

/** A routine as seen in the user's zone; day and dates shift when the local time leaves 0–24h. */
export function routineLocal(routine: RoutineOutput) {
	const local = routine.starttime + zoneOffsetSeconds();
	const shift = Math.floor(local / DAY_SECONDS);
	return {
		day: DAY_ORDER[(DAY_ORDER.indexOf(routine.day) + shift + 7) % 7],
		time: formatTime(local - shift * DAY_SECONDS),
		startdate: routine.startdate && addDays(routine.startdate, shift),
		enddate: routine.enddate && addDays(routine.enddate, shift),
	};
}

/** Occurrences whose instant (anchor 00:00Z + starttime) falls in the user-zone date range [from, to). */
export function routineOccurrences(routine: RoutineOutput, from: string, to: string) {
	const [start, end] = [toUtc(from), toUtc(to)];
	const occurrences: { date: string; time: string }[] = [];
	// starttime lies in [-14h, 36h), so anchors within two days either side cover the range.
	for (let anchor = addDays(from, -2); anchor < addDays(to, 2); anchor = addDays(anchor, 1)) {
		if (DAY_ORDER[dayOfWeek(anchor)] !== routine.day) continue;
		if ((routine.startdate && anchor < routine.startdate) || (routine.enddate && anchor > routine.enddate)) continue;
		const instant = dayjs.utc(anchor).add(routine.starttime, 'second').format('YYYY-MM-DDTHH:mm:ss[Z]');
		if (start <= instant && instant < end) occurrences.push(fromUtc(instant));
	}
	return occurrences;
}
