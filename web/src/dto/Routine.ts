import type { Day } from './Day';

export interface Routine {
  day: Day;
  starttime: string;
  estimated: number;
  id: number | null;
  name: string | null;
  startdate: string | null;
  enddate: string | null;
}
