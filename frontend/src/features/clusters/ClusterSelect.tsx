import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';

import { clusterApi } from '@/api/endpoints';
import { setSelectedCluster, useSelectedCluster } from '@/features/clusters/selection';

/** Picks the cluster for the dashboard and chat. Hidden when there is only one. */
export function ClusterSelect() {
  const selected = useSelectedCluster();
  const { data } = useQuery({
    queryKey: ['clusters'],
    queryFn: ({ signal }) => clusterApi.clusters(signal),
    staleTime: 60_000,
  });

  // A remembered cluster may since have been removed from the kubeconfig.
  const stale = Boolean(data && selected && !data.clusters.includes(selected));
  useEffect(() => {
    if (stale) setSelectedCluster(undefined);
  }, [stale]);

  if (!data || data.clusters.length < 2) return null;

  return (
    <TextField
      select
      size="small"
      value={stale ? data.default : (selected ?? data.default)}
      onChange={(event) => setSelectedCluster(event.target.value)}
      slotProps={{ htmlInput: { 'aria-label': 'Cluster' } }}
      sx={{ width: { xs: 140, md: 220 } }}
    >
      {data.clusters.map((name) => (
        <MenuItem key={name} value={name}>
          {name}
        </MenuItem>
      ))}
    </TextField>
  );
}
