import { BrowserRouter, Navigate, Route, Routes } from 'react-router';

import Layout from './layouts/Layout.tsx';
import Calender from './pages/calendar/Calendar.tsx';
import Tasks from './pages/tasks/Tasks.tsx';

export default function Router() {
	return (
		<BrowserRouter>
			<Routes>
				<Route element={<Layout />}>
					<Route index path="/" element={<Navigate replace to="/calendar" />} />
					<Route path="/calendar" element={<Calender />} />
					<Route path="/tasks" element={<Tasks />} />
					<Route path="/task/:id" element={<Tasks />} />
				</Route>
			</Routes>
		</BrowserRouter>
	);
}
