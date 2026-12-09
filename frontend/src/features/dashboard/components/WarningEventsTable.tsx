import ManageSearchRounded from '@mui/icons-material/ManageSearchRounded';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';

import { dataGridSx } from '@/components/dataGridStyles';
import { Panel } from '@/components/Panel';
import { useAssistant } from '@/features/assistant/assistantContext';
import { PanelMenu } from '@/features/dashboard/components/PanelMenu';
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

export function WarningEventsTable({ events }: { events: WarningEvent[] }) {
  const { ask } = useAssistant();

  const columns: GridColDef<WarningEvent>[] = [
    {
      field: 'time',
      headerName: 'Last seen',
      width: 96,
      valueFormatter: (value: string) => formatRelativeTime(value),
    },
    {
      field: 'reason',
      headerName: 'Reason',
      width: 140,
      renderCell: ({ value }) => (
        <Chip
          label={value as string}
          variant="outlined"
          sx={{ color: 'status.warning', borderColor: 'border.strong', fontFamily: 'inherit' }}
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
      <DataGrid
        rows={events}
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
