import type { RawTaskInput, RawTaskOutput, Task } from '../dto/Task.ts';
import { request } from '../utils/api.ts';

export const getAllTasks = () => request<Task[]>('/tasks');

export const getTaskById = (id: number) => request<Task>(`/tasks/${id}`);

export const getSubtasksById = (id: number) => request<Task[]>(`/tasks/${id}/subtasks`);

export const getUndoneTasks = () => request<Task[]>('/tasks?undone=true');

export const insertTask = (task: RawTaskInput) => request<RawTaskOutput>('/tasks', 'POST', task);

export const updateTask = (task: RawTaskInput & { id: number }) =>
	request<RawTaskOutput>(`/tasks/${task.id}`, 'PUT', task);

export const deleteTask = async (id: number): Promise<boolean> => {
	await request<void>(`/tasks/${id}`, 'DELETE');
	return true;
};
