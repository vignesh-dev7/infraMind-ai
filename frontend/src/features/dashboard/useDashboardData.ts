import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { clusterApi } from '@/api/endpoints';
import { useSelectedCluster } from '@/features/clusters/selection';
import { ALL_NAMESPACES } from '@/features/dashboard/constants';

export const dashboardKeys = {
  all: ['dashboard'] as const,
  /** Keys include the cluster so one cluster's data is never shown for another. */
  query: (cluster: string | undefined, name: string, ns?: string) =>
    [...dashboardKeys.all, cluster ?? '', name, ns ?? ''] as const,
};

/**
 * All live queries behind the dashboard. Each panel reads its own query so one
 * failing source (e.g. metrics-server down) never blanks the whole page.
 */
export function useDashboardData(namespace: string, refreshSeconds: number) {
  const cluster = useSelectedCluster();
  const ns = namespace === ALL_NAMESPACES ? undefined : namespace;
  const refetchInterval = refreshSeconds > 0 ? refreshSeconds * 1000 : false;
  const common = { refetchInterval, refetchIntervalInBackground: false } as const;

  return {
    health: useQuery({
      queryKey: dashboardKeys.query(cluster, 'health'),
      queryFn: ({ signal }) => clusterApi.health(cluster, signal),
      ...common,
    }),
    namespaces: useQuery({
      queryKey: dashboardKeys.query(cluster, 'namespaces'),
      queryFn: ({ signal }) => clusterApi.namespaces(cluster, signal),
      staleTime: 60_000,
    }),
    pods: useQuery({
      queryKey: dashboardKeys.query(cluster, 'pods', namespace),
      queryFn: ({ signal }) => clusterApi.pods(cluster, ns, signal),
      ...common,
    }),
    events: useQuery({
      queryKey: dashboardKeys.query(cluster, 'events', namespace),
      queryFn: ({ signal }) => clusterApi.warningEvents(cluster, ns, signal),
      ...common,
    }),
    nodeMetrics: useQuery({
      queryKey: dashboardKeys.query(cluster, 'node-metrics'),
      queryFn: ({ signal }) => clusterApi.nodeMetrics(cluster, signal),
      ...common,
    }),
    namespaceMetrics: useQuery({
      queryKey: dashboardKeys.query(cluster, 'namespace-metrics', namespace),
      queryFn: ({ signal }) => clusterApi.namespaceMetrics(cluster, ns, signal),
      ...common,
    }),
    recommendations: useQuery({
      queryKey: dashboardKeys.query(cluster, 'recommendations', namespace),
      queryFn: ({ signal }) => clusterApi.recommendations(cluster, ns, signal),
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
