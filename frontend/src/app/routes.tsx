import { createBrowserRouter, Navigate } from 'react-router-dom';

import { LaunchScreen } from '@/app/LaunchScreen';
import { AppShell } from '@/app/layout/AppShell';
import { NotFoundPage } from '@/app/NotFoundPage';
import { paths } from '@/app/paths';

export interface RouteHandle {
  title: string;
}

const loadChatPage = () =>
  import('@/features/chat/ChatPage').then((m) => ({ Component: m.ChatPage }));

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    HydrateFallback: LaunchScreen,
    children: [
      { index: true, element: <Navigate to={paths.dashboard} replace /> },
      {
        path: paths.dashboard,
        lazy: () =>
          import('@/features/dashboard/DashboardPage').then((m) => ({
            Component: m.DashboardPage,
          })),
        handle: { title: 'Overview' } satisfies RouteHandle,
      },
      {
        path: paths.pods,
        lazy: () => import('@/features/pods/PodsPage').then((m) => ({ Component: m.PodsPage })),
        handle: { title: 'Pods' } satisfies RouteHandle,
      },
      {
        path: paths.chat,
        lazy: loadChatPage,
        handle: { title: 'Conversations' } satisfies RouteHandle,
      },
      {
        path: `${paths.chat}/:sessionId`,
        lazy: loadChatPage,
        handle: { title: 'Conversations' } satisfies RouteHandle,
      },
      {
        path: paths.knowledge,
        lazy: () =>
          import('@/features/knowledge/KnowledgePage').then((m) => ({
            Component: m.KnowledgePage,
          })),
        handle: { title: 'Knowledge' } satisfies RouteHandle,
      },
      {
        path: '*',
        element: <NotFoundPage />,
        handle: { title: 'Not found' } satisfies RouteHandle,
      },
    ],
  },
]);
