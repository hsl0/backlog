import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { daysUntilDeadline } from '../src/utils/deadline.ts';
import {
	addDays,
	fromUtc,
	routineLocal,
	routineOccurrences,
	routineOffset,
	toUtc,
	weekStart,
} from '../src/utils/time.ts';

// Node re-reads the OS zone whenever TZ is assigned.
const setZone = (zone: string) => {
	process.env.TZ = zone;
};
beforeEach(() => setZone('Asia/Seoul'));

// Seoul Monday 01:00 → anchor Monday, 00:00 UTC − 8h
const seoulRoutine = {
	id: 1, name: null, day: 'MON' as const, starttime: -8 * 3600, estimated: 1,
	startdate: '2026-11-23', enddate: '2026-11-30',
};

test('instants convert between the user zone and UTC', () => {
	assert.equal(toUtc('2026-11-23', '01:00'), '2026-11-22T16:00:00Z');
	assert.equal(toUtc('2026-11-23'), '2026-11-22T15:00:00Z');
	assert.deepEqual(fromUtc('2026-11-22T16:00:00Z'), { date: '2026-11-23', time: '01:00' });
	setZone('UTC');
	assert.deepEqual(fromUtc('2026-11-22T16:00:00Z'), { date: '2026-11-22', time: '16:00' });
});

test('calendar-date arithmetic is zone independent', () => {
	assert.equal(addDays('2026-11-30', 1), '2026-12-01');
	assert.equal(weekStart('2026-11-25'), '2026-11-22');
});

test('routine start offsets follow the user zone', () => {
	assert.equal(routineOffset('01:00'), -8 * 3600);
	assert.deepEqual(routineLocal(seoulRoutine), { day: 'MON', time: '01:00', startdate: '2026-11-23', enddate: '2026-11-30' });
	// Viewed from UTC the same instants fall on Sunday 16:00; saving those values keeps the instants.
	setZone('UTC');
	assert.deepEqual(routineLocal(seoulRoutine), { day: 'SUN', time: '16:00', startdate: '2026-11-22', enddate: '2026-11-29' });
	assert.equal(routineOffset('16:00'), 16 * 3600);
});

test('routine occurrences land on the user-zone date of their instant', () => {
	assert.deepEqual(routineOccurrences(seoulRoutine, '2026-11-22', '2026-11-29'), [{ date: '2026-11-23', time: '01:00' }]);
	assert.deepEqual(routineOccurrences(seoulRoutine, '2026-11-15', '2026-11-22'), []);
	setZone('UTC');
	assert.deepEqual(routineOccurrences(seoulRoutine, '2026-11-22', '2026-11-29'), [
		{ date: '2026-11-22', time: '16:00' },
	]);
	// Open bounds repeat every week.
	const open = { ...seoulRoutine, startdate: null, enddate: null };
	assert.equal(routineOccurrences(open, '2026-11-01', '2026-11-29').length, 4);
});

test('deadline days count user-zone calendar days', () => {
	const tomorrow = addDays(fromUtc(new Date().toISOString()).date, 1);
	assert.equal(daysUntilDeadline(toUtc(tomorrow)), 1);
});
