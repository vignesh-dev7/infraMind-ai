import ManageSearchRounded from '@mui/icons-material/ManageSearchRounded';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import type { ReactNode } from 'react';

import { dataGridSx } from '@/components/dataGridStyles';
import { Panel } from '@/components/Panel';
import { EmptyState } from '@/components/states/EmptyState';
import { useAssistant } from '@/features/assistant/assistantContext';
import { PanelMenu } from '@/features/dashboard/components/PanelMenu';
import { tableHeight } from '@/features/dashboard/components/tableHeight';
import { enter } from '@/theme/motion';
import { formatRelativeTime } from '@/utils/format';

export interface WarningEvent {
  id: string;
  time: string;
  namespace: string;
  object: string;
  reason: string;
  message: string;
  count: number;
}

function investigateQuestion(e: WarningEvent): string {
  return `Investigate the ${e.reason} warning on ${e.object} in namespace ${e.namespace}: "${e.message}". What is the cause and how do I fix it?`;
}

function NoEvents() {
  return (
    <EmptyState
      compact
      title="No warning events"
      description="Nothing reported in the last hour."
    />
  );
}

export function WarningEventsTable({
  events,
  state,
}: {
  events: WarningEvent[];
  state?: ReactNode;
}) {
  const { ask } = useAssistant();

  const columns: GridColDef<WarningEvent>[] = [
    {
      field: 'time',
      headerName: 'Last seen',
      width: 96,
      valueFormatter: (value: string) => (value ? formatRelativeTime(value) : '—'),
    },
    {
      field: 'reason',
      headerName: 'Reason',
      width: 140,
      renderCell: ({ value }) => (
        <Chip
          label={value as string}
          variant="outlined"
          sx={{ color: 'status.warningText', borderColor: 'border.strong', fontFamily: 'inherit' }}
        />
      ),
    },
    {
      field: 'object',
      headerName: 'Object',
      flex: 1,
      minWidth: 200,
      renderCell: ({ row }) => (
        <div style={{ minWidth: 0 }}>
          <Typography variant="mono" component="div" noWrap>
            {row.object}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="div" noWrap>
            {row.namespace} · {row.message}
          </Typography>
        </div>
      ),
    },
    {
      field: 'count',
      headerName: 'Count',
      width: 72,
      type: 'number',
    },
    {
      field: 'actions',
      headerName: '',
      width: 52,
      sortable: false,
      disableColumnMenu: true,
      renderCell: ({ row }) => (
        <Tooltip title="Investigate with InfraMind">
          <IconButton
            className="row-action"
            aria-label={`Investigate ${row.reason} on ${row.object}`}
            onClick={() => ask(investigateQuestion(row))}
          >
            <ManageSearchRounded sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <Panel
      title="Recent warning events"
      description="Last hour, newest first"
      flush
      actions={
        <PanelMenu question="Summarise the recent warning events in my cluster and group them by root cause." />
      }
    >
      {state ? (
        <Box sx={{ px: 4, pb: 3.5 }}>{state}</Box>
      ) : (
        <Box sx={{ height: tableHeight(events.length), ...enter() }}>
          <DataGrid
            rows={events}
            columns={columns}
            rowHeight={52}
            columnHeaderHeight={36}
            hideFooter
            disableRowSelectionOnClick
            disableColumnMenu
            slots={{ noRowsOverlay: NoEvents }}
            sx={dataGridSx}
          />
        </Box>
      )}
    </Panel>
  );
}
