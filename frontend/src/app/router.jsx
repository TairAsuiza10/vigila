import { createBrowserRouter } from 'react-router';
import AppLayout from '../layouts/AppLayout.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import MonitorPage from '../pages/MonitorPage.jsx';
import CamerasPage from '../pages/CamerasPage.jsx';
import RecordingsPage from '../pages/RecordingsPage.jsx';
import EventsPage from '../pages/EventsPage.jsx';
import UsersPage from '../pages/UsersPage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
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
  settings: <SettingsPage />,
  [NOT_FOUND_ROUTE_ID]: <NotFoundPage />,
};

const children = getLayoutChildRoutes().map(({ element, ...route }) => ({
  ...route,
  element: PAGES[element],
}));

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children,
  },
]);
