import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import InputAdornment from '@mui/material/InputAdornment';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import TextField from '@mui/material/TextField';
import useMediaQuery from '@mui/material/useMediaQuery';
import Typography from '@mui/material/Typography';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { clusterApi } from '@/api/endpoints';
import type { Pod } from '@/api/types';
import { dataGridSx } from '@/components/dataGridStyles';
import { PageHeader } from '@/components/PageHeader';
import { panelState } from '@/components/states/panelState';
import { StatusChip } from '@/components/StatusChip';
import { useSelectedCluster } from '@/features/clusters/selection';
import { LogDrawer } from '@/features/pods/components/LogDrawer';
import { groupByNamespace, podHealth } from '@/features/pods/podHealth';
import { formatRelativeTime } from '@/utils/format';

const columns: GridColDef<Pod>[] = [
  {
    field: 'name',
    headerName: 'Pod',
    flex: 2,
    minWidth: 170,
    renderCell: ({ row }) => (
      <Typography variant="mono" noWrap title={row.name}>
        {row.name}
      </Typography>
    ),
  },
  { field: 'namespace', headerName: 'Namespace', flex: 1, minWidth: 130 },
  {
    field: 'status',
    headerName: 'Status',
    width: 160,
    valueGetter: (_value, row) => podHealth(row).label,
    renderCell: ({ row }) => <StatusChip {...podHealth(row)} />,
  },
  {
    field: 'ready',
    headerName: 'Ready',
    width: 76,
    valueGetter: (_value, row) =>
      `${row.containers.filter((c) => c.ready).length}/${row.containers.length}`,
  },
  { field: 'restart_count', headerName: 'Restarts', width: 90, type: 'number' },
  { field: 'node', headerName: 'Node', flex: 1, minWidth: 120 },
  {
    field: 'created_at',
    headerName: 'Created',
    width: 100,
    valueFormatter: (value: string | null) => (value ? formatRelativeTime(value) : '—'),
  },
];

const PHONE_COLUMNS = {
  namespace: false,
  ready: false,
  restart_count: false,
  node: false,
  created_at: false,
};

export function PodsPage() {
  const cluster = useSelectedCluster();
  // A phone shows the pod and its status; the rest is in the log panel.
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [params, setParams] = useSearchParams();
  const namespace = params.get('namespace') ?? '';
  const openPod = params.get('pod');
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['pods', cluster ?? ''],
    queryFn: ({ signal }) => clusterApi.pods(cluster, undefined, signal),
    refetchInterval: 15_000,
  });

  const pods = query.data?.pods ?? [];
  const groups = groupByNamespace(pods);
  const needle = search.trim().toLowerCase();
  const rows = pods.filter(
    (pod) => (!namespace || pod.namespace === namespace) && pod.name.toLowerCase().includes(needle),
  );
  const selected = pods.find((pod) => pod.name === openPod && pod.namespace === namespace);

  const select = (next: { namespace?: string; pod?: string }) =>
    setParams(
      Object.fromEntries(Object.entries(next).filter(([, value]) => value)) as Record<
        string,
        string
      >,
    );

  const state = panelState(query, { title: 'Pods unavailable', height: 320 });
  const choices = [
    {
      namespace: '',
      label: 'All namespaces',
      count: pods.length,
      problems: groups.reduce((sum, group) => sum + group.problems, 0),
    },
    ...groups.map((group) => ({
      namespace: group.namespace,
      label: group.namespace,
      count: group.pods.length,
      problems: group.problems,
    })),
  ];

  return (
    <>
      <PageHeader
        title="Pods"
        description="Pods in each namespace. Click a pod to follow its logs."
        actions={
          <TextField
            size="small"
            placeholder="Search pods"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            sx={{ width: { xs: '100%', sm: 280 } }}
            slotProps={{
              htmlInput: { 'aria-label': 'Search pods' },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded sx={{ fontSize: 16 }} />
                  </InputAdornment>
                ),
              },
            }}
          />
        }
      />
      {state ?? (
        <Box sx={{ display: 'grid', gap: 4, gridTemplateColumns: { xs: '1fr', lg: '260px 1fr' } }}>
          <Card sx={{ p: 2, maxHeight: { xs: 240, lg: 640 }, overflowY: 'auto' }}>
            <List disablePadding aria-label="Namespaces" sx={{ display: 'grid', gap: 0.5 }}>
              {choices.map((choice) => (
                <ListItemButton
                  key={choice.namespace}
                  selected={choice.namespace === namespace}
                  onClick={() => select({ namespace: choice.namespace })}
                  sx={{ gap: 2, borderRadius: 1.5 }}
                >
                  <Typography variant="body2" noWrap title={choice.label} sx={{ flex: 1 }}>
                    {choice.label}
                  </Typography>
                  {choice.problems > 0 && (
                    <Typography variant="caption" sx={{ color: 'status.warningText' }}>
                      {choice.problems} ⚠
                    </Typography>
                  )}
                  <Typography variant="caption" color="text.secondary">
                    {choice.count}
                  </Typography>
                </ListItemButton>
              ))}
            </List>
          </Card>
          <Card sx={{ height: 640, minWidth: 0 }}>
            <DataGrid
              rows={rows}
              columns={columns}
              columnVisibilityModel={phone ? PHONE_COLUMNS : {}}
              getRowId={(row) => `${row.namespace}/${row.name}`}
              rowHeight={44}
              columnHeaderHeight={36}
              disableRowSelectionOnClick
              disableColumnMenu
              onRowClick={({ row }) => select({ namespace: row.namespace, pod: row.name })}
              sx={[dataGridSx, { '& .MuiDataGrid-row': { cursor: 'pointer' } }].flat()}
            />
          </Card>
        </Box>
      )}
      <LogDrawer
        cluster={cluster}
        pod={selected ?? null}
        // Keep the namespace that was being browsed.
        onClose={() => select({ namespace })}
      />
    </>
  );
}
