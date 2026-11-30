import type { Task } from '../dto/Task';
import { request } from '../utils/api.ts';

type TaskInput = Omit<Task, 'supertaskname' | 'planned'>;

export const getAllTasks = () => request<Task[]>('/tasks');

export const getTaskById = (id: number) => request<Task>(`/tasks/${id}`);

export const getSubtasksById = (id: number) => request<Task[]>(`/tasks/${id}/subtasks`);

export const getUndoneTasks = () => request<Task[]>('/tasks?undone=true');

export const insertTask = (task: TaskInput) => request<TaskInput>('/tasks', 'POST', task);

export const updateTask = (task: TaskInput & { id: number }) =>
	request<TaskInput>(`/tasks/${task.id}`, 'PUT', task);

export const deleteTask = async (id: number): Promise<boolean> => {
	await request<void>(`/tasks/${id}`, 'DELETE');
	return true;
};
