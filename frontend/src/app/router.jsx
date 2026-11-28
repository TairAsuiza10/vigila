import { createBrowserRouter } from 'react-router';
import AppLayout from '../layouts/AppLayout.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import MonitorPage from '../pages/MonitorPage.jsx';
import CamerasPage from '../pages/CamerasPage.jsx';
import RecordingsPage from '../pages/RecordingsPage.jsx';
import EventsPage from '../pages/EventsPage.jsx';
import UsersPage from '../pages/UsersPage.jsx';
import AuditPage from '../pages/AuditPage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import AccessDeniedPage from '../pages/AccessDeniedPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import { ProtectedRoute, RequireRole } from '../components/auth/ProtectedRoute.jsx';
import { ACCESS_DENIED_ROUTE, LOGIN_ROUTE } from '../config/navigation.js';
import { getLayoutChildRoutes, NOT_FOUND_ROUTE_ID } from './routeDefinition.js';

/**
 * Registro de páginas por identificador. Las rutas se construyen a partir de
 * routeDefinition.js, que a su vez deriva de la fuente única navigation.js.
 */
const PAGES = {
  dashboard: <DashboardPage />,
  monitor: <MonitorPage />,
  cameras: <CamerasPage />,
  recordings: <RecordingsPage />,
  events: <EventsPage />,
  users: <UsersPage />,
  audit: <AuditPage />,
  settings: <SettingsPage />,
  [NOT_FOUND_ROUTE_ID]: <NotFoundPage />,
};

const children = getLayoutChildRoutes().map(({ element, roles, ...route }) => {
  const page = PAGES[element];

  return {
    ...route,
    element: roles ? <RequireRole roles={roles}>{page}</RequireRole> : page,
  };
});

children.push({
  path: ACCESS_DENIED_ROUTE.replace(/^\//, ''),
  element: <AccessDeniedPage />,
});

export const router = createBrowserRouter([
  {
    path: LOGIN_ROUTE,
    element: <LoginPage />,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children,
  },
]);
