import type { Task } from './dto/Task';
import type { Plan } from './dto/Plan';
import type { Routine } from './dto/Routine';
import type { Day } from './dto/Day';

declare global {
	const eel: {
		wait_db_connection(): () => Promise<void>;
		get_all_tasks(): () => Promise<Task[]>;
		get_task_by_id(id: number): () => Promise<Task>;
		get_subtasks_by_id(id: number): () => Promise<Task[]>;
		get_all_plans(): () => Promise<Plan[]>;
		get_undone_tasks(): () => Promise<Task[]>;
		get_plans_between(startDate: Date, endDate: Date): () => Promise<Plan[]>;
		get_plans_by_date(date: Date): () => Promise<Plan[]>;
		get_plans_by_task_id(taskId: number): () => Promise<Plan[]>;
		get_routines_between(startDate: Date, endDate: Date): () => Promise<Routine[]>;
		get_routines_by_day(day: Day, date: Date): () => Promise<Routine[]>;
		get_routine_by_id(id: number): () => Promise<Routine>;
		insert_task(task: { id: number | null; name: string | null; supertaskid: number | null; deadline: string | null; estimated: number; done: number }): () => Promise<Task>;
		insert_plan(plan: { taskid: number; startdate: string; estimated: number; done: number | null }): () => Promise<{ taskid: number; startdate: string; estimated: number; done: number | null }>;
		insert_routine(routine: { id: number | null; name: string | null; day: Day; starttime: string; estimated: number; startdate: string | null; enddate: string | null }): () => Promise<Routine>;
		update_task(task: { id: number; name: string | null; supertaskid: number | null; deadline: string | null; estimated: number; done: number }): () => Promise<Task>;
		update_routine(routine: { id: number; name: string | null; day: Day; starttime: string; estimated: number; startdate: string | null; enddate: string | null }): () => Promise<Routine>;
		update_plan(originalPlan: { taskid: number; startdate: string; estimated: number; done: number | null }, newPlan: { taskid: number; startdate: string; estimated: number; done: number | null }): () => Promise<{ taskid: number; startdate: string; estimated: number; done: number | null }>;
		delete_task(id: number): () => Promise<boolean>;
		delete_plan(plan: { taskid: number; startdate: string; estimated: number; done: number | null }): () => Promise<boolean>;
		delete_routine(id: number): () => Promise<boolean>;
	};
}

export const { wait_db_connection } = eel;

export default eel;
