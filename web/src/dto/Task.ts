export interface Task {
	estimated: number;
	id: number | null;
	name: string | null;
	supertaskid: number | null;
	supertaskname: string | null;
	deadline: string | null;
	planned: number;
	done: number;
}
