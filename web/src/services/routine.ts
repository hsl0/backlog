import type { RoutineInput, RoutineOutput } from '../dto/Routine.ts';
import { request } from '../utils/api.ts';
import { toUtc } from '../utils/time.ts';

/** Routines that may occur in the user-zone date range [from, to); expand with routineOccurrences. */
export const getRoutinesBetween = (from: string, to: string): Promise<RoutineOutput[]> =>
	request(`/routines?${new URLSearchParams({ start: toUtc(from), end: toUtc(to) })}`);

export const getRoutineById = (id: number): Promise<RoutineOutput> =>
	request(`/routines/${id}`);

export const insertRoutine = (routine: RoutineInput): Promise<RoutineOutput> =>
	request('/routines', 'POST', routine);

export const updateRoutine = (routine: RoutineInput & { id: number }): Promise<boolean> =>
	request(`/routines/${routine.id}`, 'PUT', routine);

export const deleteRoutine = async (id: number): Promise<boolean> => {
	await request<void>(`/routines/${id}`, 'DELETE');
	return true;
};
