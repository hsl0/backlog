import type { Day } from '../dto/Day';
import type { Routine } from '../dto/Routine';

export const getRoutinesBetween = (startDate: Date, endDate: Date): Promise<Routine[]> =>
	eel.get_routines_between(startDate, endDate)();

export const getRoutinesByDay = (day: Day, date: Date): Promise<Routine[]> =>
	eel.get_routines_by_day(day, date)();

export const getRoutineById = (id: number): Promise<Routine> =>
	eel.get_routine_by_id(id)();

export const insertRoutine = (routine: { id: number | null; name: string | null; day: Day; starttime: string; estimated: number; startdate: string | null; enddate: string | null }): Promise<Routine> =>
	eel.insert_routine(routine)();

export const updateRoutine = (routine: { id: number; name: string | null; day: import('../dto/Day').Day; starttime: string; estimated: number; startdate: string | null; enddate: string | null }): Promise<Routine> =>
	eel.update_routine(routine)();

export const deleteRoutine = (id: number): Promise<boolean> =>
	eel.delete_routine(id)();
