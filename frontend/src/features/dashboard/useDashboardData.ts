import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { clusterApi } from '@/api/endpoints';
import { ALL_NAMESPACES } from '@/features/dashboard/constants';

export const dashboardKeys = {
  all: ['dashboard'] as const,
  health: () => [...dashboardKeys.all, 'health'] as const,
  namespaces: () => [...dashboardKeys.all, 'namespaces'] as const,
  pods: (ns: string) => [...dashboardKeys.all, 'pods', ns] as const,
  events: (ns: string) => [...dashboardKeys.all, 'events', ns] as const,
  nodeMetrics: () => [...dashboardKeys.all, 'node-metrics'] as const,
  namespaceMetrics: () => [...dashboardKeys.all, 'namespace-metrics'] as const,
  recommendations: (ns: string) => [...dashboardKeys.all, 'recommendations', ns] as const,
};

/**
 * All live queries behind the dashboard. Each panel reads its own query so one
 * failing source (e.g. metrics-server down) never blanks the whole page.
 */
export function useDashboardData(namespace: string, refreshSeconds: number) {
  const ns = namespace === ALL_NAMESPACES ? undefined : namespace;
  const refetchInterval = refreshSeconds > 0 ? refreshSeconds * 1000 : false;
  const common = { refetchInterval, refetchIntervalInBackground: false } as const;

  return {
    health: useQuery({
      queryKey: dashboardKeys.health(),
      queryFn: ({ signal }) => clusterApi.health(signal),
      ...common,
    }),
    namespaces: useQuery({
      queryKey: dashboardKeys.namespaces(),
      queryFn: ({ signal }) => clusterApi.namespaces(signal),
      staleTime: 60_000,
    }),
    pods: useQuery({
      queryKey: dashboardKeys.pods(namespace),
      queryFn: ({ signal }) => clusterApi.pods(ns, signal),
      ...common,
    }),
    events: useQuery({
      queryKey: dashboardKeys.events(namespace),
      queryFn: ({ signal }) => clusterApi.warningEvents(ns, signal),
      ...common,
    }),
    nodeMetrics: useQuery({
      queryKey: dashboardKeys.nodeMetrics(),
      queryFn: ({ signal }) => clusterApi.nodeMetrics(signal),
      ...common,
    }),
    namespaceMetrics: useQuery({
      queryKey: dashboardKeys.namespaceMetrics(),
      queryFn: ({ signal }) => clusterApi.namespaceMetrics(signal),
      ...common,
    }),
    recommendations: useQuery({
      queryKey: dashboardKeys.recommendations(namespace),
      queryFn: ({ signal }) => clusterApi.recommendations(ns, signal),
      ...common,
    }),
  };
}

export function useDashboardRefresh() {
  const queryClient = useQueryClient();
  const fetching = useIsFetching({ queryKey: dashboardKeys.all }) > 0;
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
    [queryClient],
  );
  return { refresh, fetching };
}
