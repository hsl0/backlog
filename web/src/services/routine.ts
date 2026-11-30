import type { Day } from '../dto/Day';
import type { Routine } from '../dto/Routine';
import { request } from '../utils/api.ts';

export const getRoutinesBetween = (startDate: Date, endDate: Date): Promise<Routine[]> =>
	request(`/routines?${new URLSearchParams({ start: startDate.toISOString(), end: endDate.toISOString() })}`);

export const getRoutinesByDay = (day: Day, date: Date): Promise<Routine[]> =>
	request(`/routines?${new URLSearchParams({ day, date: date.toISOString() })}`);

export const getRoutineById = (id: number): Promise<Routine> =>
	request(`/routines/${id}`);

export const insertRoutine = (routine: Routine): Promise<Routine> =>
	request('/routines', 'POST', routine);

export const updateRoutine = (routine: Routine & { id: number }): Promise<boolean> =>
	request(`/routines/${routine.id}`, 'PUT', routine);

export const deleteRoutine = async (id: number): Promise<boolean> => {
	await request<void>(`/routines/${id}`, 'DELETE');
	return true;
};
