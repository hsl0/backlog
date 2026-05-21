export const getAllTasks = () => eel.get_all_tasks()();

export const getTaskById = (id: number) => eel.get_task_by_id(id)();

export const getSubtasksById = (id: number) => eel.get_subtasks_by_id(id)();

export const getUndoneTasks = () => eel.get_undone_tasks()();

export const insertTask = (task: { id: number | null; name: string | null; supertaskid: number | null; deadline: string | null; estimated: number; done: number }) =>
	eel.insert_task(task)();

export const updateTask = (task: { id: number; name: string | null; supertaskid: number | null; deadline: string | null; estimated: number; done: number }) =>
	eel.update_task(task)();

export const deleteTask = (id: number): Promise<boolean> =>
	eel.delete_task(id)();
