import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';

import { dataGridSx } from '@/components/dataGridStyles';
import { Panel } from '@/components/Panel';
import { StatusChip, type Status } from '@/components/StatusChip';
import { useAssistant } from '@/features/assistant/assistantContext';
import { PanelMenu } from '@/features/dashboard/components/PanelMenu';

export interface Recommendation {
  id: string;
  workload: string;
  namespace: string;
  container: string;
  kind: string;
  current: string;
  suggested: string;
}

function kindStatus(kind: string): Status {
  if (kind.startsWith('Under')) return 'critical';
  if (kind.startsWith('Missing')) return 'warning';
  return 'info';
}

export function RecommendationsTable({ items }: { items: Recommendation[] }) {
  const { ask } = useAssistant();

  const columns: GridColDef<Recommendation>[] = [
    {
      field: 'workload',
      headerName: 'Workload',
      flex: 1,
      minWidth: 180,
      renderCell: ({ row }) => (
        <div style={{ minWidth: 0 }}>
          <Typography variant="mono" component="div" noWrap>
            {row.workload}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="div" noWrap>
            {row.namespace} · {row.container}
          </Typography>
        </div>
      ),
    },
    {
      field: 'kind',
      headerName: 'Finding',
      width: 150,
      renderCell: ({ value }) => (
        <StatusChip status={kindStatus(value as string)} label={value as string} />
      ),
    },
    {
      field: 'change',
      headerName: 'Current → Suggested',
      flex: 1,
      minWidth: 200,
      sortable: false,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="mono" component="div" color="text.secondary" noWrap>
            {row.current}
          </Typography>
          <Typography variant="mono" component="div" noWrap>
            → {row.suggested}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'actions',
      headerName: '',
      width: 52,
      sortable: false,
      renderCell: ({ row }) => (
        <Tooltip title="Explain this recommendation">
          <IconButton
            className="row-action"
            aria-label={`Explain recommendation for ${row.workload}`}
            onClick={() =>
              ask(
                `Explain the "${row.kind}" recommendation for ${row.workload} (container ${row.container}) in namespace ${row.namespace}: ${row.current} → ${row.suggested}. Is it safe to apply?`,
              )
            }
          >
            <HelpOutlineRounded sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <Panel
      title="Resource recommendations"
      description="Requests and limits compared with observed usage"
      flush
      actions={
        <PanelMenu question="Review the resource recommendations and tell me which to apply first." />
      }
    >
      <DataGrid
        rows={items}
        columns={columns}
        rowHeight={52}
        columnHeaderHeight={36}
        hideFooter
        disableRowSelectionOnClick
        disableColumnMenu
        sx={dataGridSx}
      />
    </Panel>
  );
}
