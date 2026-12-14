import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import { useAssistant } from '@/features/assistant/assistantContext';
import { ALL_NAMESPACES, refreshOptions } from '@/features/dashboard/constants';

interface DashboardToolbarProps {
  namespaces: string[];
  namespace: string;
  onNamespaceChange: (ns: string) => void;
  refreshSeconds: number;
  onRefreshSecondsChange: (s: number) => void;
  onRefresh: () => void;
  updatedLabel: string;
}

export function DashboardToolbar(props: DashboardToolbarProps) {
  const { ask } = useAssistant();

  return (
    <>
      <Typography variant="caption" color="text.secondary" sx={{ mr: 1, whiteSpace: 'nowrap' }}>
        {props.updatedLabel}
      </Typography>
      <Select
        value={props.namespace}
        onChange={(e) => props.onNamespaceChange(e.target.value)}
        aria-label="Namespace"
        sx={{ minWidth: { sm: 168 }, flex: { xs: '1 1 140px', sm: '0 0 auto' } }}
      >
        <MenuItem value={ALL_NAMESPACES}>All namespaces</MenuItem>
        <Divider />
        {props.namespaces.map((ns) => (
          <MenuItem key={ns} value={ns}>
            {ns}
          </MenuItem>
        ))}
      </Select>
      <Select
        value={props.refreshSeconds}
        onChange={(e) => props.onRefreshSecondsChange(Number(e.target.value))}
        aria-label="Auto refresh"
        renderValue={(v) =>
          `Auto refresh: ${refreshOptions.find((o) => o.value === v)?.label ?? 'Off'}`
        }
        sx={{ minWidth: { sm: 148 }, flex: { xs: '1 1 140px', sm: '0 0 auto' } }}
      >
        {refreshOptions.map((o) => (
          <MenuItem key={o.value} value={o.value}>
            {o.label}
          </MenuItem>
        ))}
      </Select>
      <Tooltip title="Refresh now">
        <IconButton
          onClick={props.onRefresh}
          aria-label="Refresh now"
          sx={{ border: 1, borderColor: 'border.subtle' }}
        >
          <RefreshRounded fontSize="small" />
        </IconButton>
      </Tooltip>
      <Button
        variant="contained"
        startIcon={<InsightsOutlined />}
        onClick={() =>
          ask(
            'Summarise the health of my cluster: nodes, workloads, warning events and resource usage. Highlight anything that needs attention.',
          )
        }
      >
        Summarize health
      </Button>
    </>
  );
}
