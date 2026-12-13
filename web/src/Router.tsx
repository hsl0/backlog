import { use, useContext, useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router';

import Layout from './layouts/Layout.tsx';
import Calender from './pages/calendar/Calendar.tsx';
import Tasks from './pages/tasks/Tasks.tsx';
import Account from './pages/account/Account.tsx';
import Login from './pages/account/Login.tsx';
import { UserContext } from './auth.ts';
import type { User } from './services/auth.ts';

function RequireUser() {
	const user = useContext(UserContext);
	const location = useLocation();
	if (user) return <Outlet />;
	const next = location.pathname + location.search + location.hash;
	return <Navigate replace to={`/login?${new URLSearchParams({ next })}`} />;
}

export default function Router({ userPromise }: { userPromise: Promise<User | null> }) {
	const user = use(userPromise);
	useEffect(() => {
		// History restoration can revive a document from before logout or an account switch.
		const restored = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
		window.addEventListener('pageshow', restored);
		return () => window.removeEventListener('pageshow', restored);
	}, []);
	return (
		<UserContext value={user}>
			<BrowserRouter>
				<Routes>
					<Route path="/login" element={<Login />} />
					<Route path="/register" element={<Login key="register" signup />} />
					<Route element={<RequireUser />}>
						<Route element={<Layout />}>
							<Route index path="/" element={<Navigate replace to="/calendar" />} />
							<Route path="/calendar" element={<Calender />} />
							<Route path="/tasks" element={<Tasks />} />
							<Route path="/task/:id" element={<Tasks />} />
							<Route path="/account" element={<Account />} />
						</Route>
					</Route>
				</Routes>
			</BrowserRouter>
		</UserContext>
	);
}
