import type { Plan } from '../dto/Plan';
import { request } from '../utils/api.ts';

type PlanInput = Omit<Plan, 'taskname'>;

const planPath = (plan: Pick<Plan, 'taskid' | 'startdate'>) =>
	`/plans/${plan.taskid}/${encodeURIComponent(plan.startdate)}`;

export const getAllPlans = () => request<Plan[]>('/plans');

export const getPlansBetween = (startDate: Date, endDate: Date): Promise<Plan[]> =>
	request(`/plans?${new URLSearchParams({ start: startDate.toISOString(), end: endDate.toISOString() })}`);

export const getPlansByDate = (date: Date): Promise<Plan[]> =>
	request(`/plans?${new URLSearchParams({ date: date.toISOString() })}`);

export const getPlansByTaskId = (taskId: number): Promise<Plan[]> =>
	request(`/tasks/${taskId}/plans`);

export const insertPlan = (plan: PlanInput): Promise<PlanInput> =>
	request('/plans', 'POST', plan);

export const updatePlan = (originalPlan: PlanInput, newPlan: PlanInput): Promise<PlanInput> =>
	request(planPath(originalPlan), 'PUT', newPlan);

export const deletePlan = async (plan: PlanInput): Promise<boolean> => {
	await request<void>(planPath(plan), 'DELETE');
	return true;
};
