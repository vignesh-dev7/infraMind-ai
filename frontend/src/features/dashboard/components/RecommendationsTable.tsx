import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import type { ReactNode } from 'react';

import type { Severity } from '@/api/types';
import { dataGridSx } from '@/components/dataGridStyles';
import { Panel } from '@/components/Panel';
import { EmptyState } from '@/components/states/EmptyState';
import { StatusChip, type Status } from '@/components/StatusChip';
import { useAssistant } from '@/features/assistant/assistantContext';
import { PanelMenu } from '@/features/dashboard/components/PanelMenu';
import { tableHeight } from '@/features/dashboard/components/tableHeight';
import { enter } from '@/theme/motion';

export interface Recommendation {
  id: string;
  workload: string;
  namespace: string;
  container: string;
  /** Finding label, e.g. "Missing request · CPU". */
  kind: string;
  severity: Severity;
  confidence: 'high' | 'medium' | 'low';
  message: string;
  recommendation: string;
  /** System workloads are advisory only. */
  system: boolean;
}

const SEVERITY_STATUS: Record<Severity, Status> = {
  critical: 'critical',
  warning: 'warning',
  info: 'info',
};

function NoRecommendations() {
  return (
    <EmptyState compact title="No recommendations" description="Requests and limits look fine." />
  );
}

export function RecommendationsTable({
  items,
  state,
}: {
  items: Recommendation[];
  state?: ReactNode;
}) {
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
            {row.system ? ' · system' : ''}
          </Typography>
        </div>
      ),
    },
    {
      field: 'kind',
      headerName: 'Finding',
      width: 196,
      renderCell: ({ row }) => (
        <Tooltip title={`Severity ${row.severity}, confidence ${row.confidence}`}>
          <span>
            <StatusChip status={SEVERITY_STATUS[row.severity]} label={row.kind} />
          </span>
        </Tooltip>
      ),
    },
    {
      field: 'message',
      headerName: 'Details',
      flex: 1.2,
      minWidth: 220,
      sortable: false,
      renderCell: ({ row }) => (
        <Tooltip title={row.recommendation}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" component="div" noWrap>
              {row.message}
            </Typography>
            <Typography variant="caption" component="div" color="text.secondary" noWrap>
              {row.recommendation}
            </Typography>
          </Box>
        </Tooltip>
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
                `Explain the "${row.kind}" finding for ${row.workload} (container ${row.container}) in namespace ${row.namespace}: ${row.message} What should I change, and is it safe?`,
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
      description={
        state
          ? 'Requests and limits compared with observed usage'
          : `${items.length} findings, most severe first`
      }
      flush
      actions={
        <PanelMenu question="Review the resource recommendations and tell me which to apply first." />
      }
    >
      {state ? (
        <Box sx={{ px: 4, pb: 3.5 }}>{state}</Box>
      ) : (
        <Box sx={{ height: tableHeight(items.length), ...enter() }}>
          <DataGrid
            rows={items}
            columns={columns}
            rowHeight={52}
            columnHeaderHeight={36}
            hideFooter
            disableRowSelectionOnClick
            disableColumnMenu
            slots={{ noRowsOverlay: NoRecommendations }}
            sx={dataGridSx}
          />
        </Box>
      )}
    </Panel>
  );
}
