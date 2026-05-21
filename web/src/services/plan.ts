import type { Plan } from '../dto/Plan';

export const getAllPlans = eel.get_all_plans();

export const getPlansBetween = (startDate: Date, endDate: Date): Promise<Plan[]> =>
	eel.get_plans_between(startDate, endDate)();

export const getPlansByDate = (date: Date): Promise<Plan[]> =>
	eel.get_plans_by_date(date)();

export const getPlansByTaskId = (taskId: number): Promise<Plan[]> =>
	eel.get_plans_by_task_id(taskId)();

export const insertPlan = (plan: {
	taskid: number;
	startdate: string;
	estimated: number;
	done: number | null;
}): Promise<{ taskid: number; startdate: string; estimated: number; done: number | null }> =>
	eel.insert_plan(plan)();

export const updatePlan = (
	originalPlan: { taskid: number; startdate: string; estimated: number; done: number | null },
	newPlan: { taskid: number; startdate: string; estimated: number; done: number | null },
): Promise<{ taskid: number; startdate: string; estimated: number; done: number | null }> =>
	eel.update_plan(originalPlan, newPlan)();

export const deletePlan = (plan: { taskid: number; startdate: string; estimated: number; done: number | null }): Promise<boolean> =>
	eel.delete_plan(plan)();
