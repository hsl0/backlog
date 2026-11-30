import type { Plan, RawPlanInput, RawPlanOutput } from '../dto/Plan.ts';
import { request } from '../utils/api.ts';

const planPath = (plan: Pick<Plan, 'taskid' | 'startdate'>) =>
	`/plans/${plan.taskid}/${encodeURIComponent(plan.startdate)}`;

export const getAllPlans = () => request<Plan[]>('/plans');

export const getPlansBetween = (startDate: Date, endDate: Date): Promise<Plan[]> =>
	request(`/plans?${new URLSearchParams({ start: startDate.toISOString(), end: endDate.toISOString() })}`);

export const getPlansByDate = (date: Date): Promise<Plan[]> =>
	request(`/plans?${new URLSearchParams({ date: date.toISOString() })}`);

export const getPlansByTaskId = (taskId: number): Promise<Plan[]> =>
	request(`/tasks/${taskId}/plans`);

export const insertPlan = (plan: RawPlanInput): Promise<RawPlanOutput> =>
	request('/plans', 'POST', plan);

export const updatePlan = (originalPlan: RawPlanInput, newPlan: RawPlanInput): Promise<RawPlanOutput> =>
	request(planPath(originalPlan), 'PUT', newPlan);

export const deletePlan = async (plan: RawPlanInput): Promise<boolean> => {
	await request<void>(planPath(plan), 'DELETE');
	return true;
};
