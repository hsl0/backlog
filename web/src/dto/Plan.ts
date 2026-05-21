export interface Plan {
	taskid: number;
	startdate: string;
	estimated: number;
	taskname: string | null;
	done: number | null;
}
