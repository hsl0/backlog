import type { Day } from '../dto/Day.ts';
import type { RoutineInput, RoutineOutput } from '../dto/Routine.ts';
import { request } from '../utils/api.ts';

export const getRoutinesBetween = (startDate: Date, endDate: Date): Promise<RoutineOutput[]> =>
	request(`/routines?${new URLSearchParams({ start: startDate.toISOString(), end: endDate.toISOString() })}`);

export const getRoutinesByDay = (day: Day, date: Date): Promise<RoutineOutput[]> =>
	request(`/routines?${new URLSearchParams({ day, date: date.toISOString() })}`);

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
