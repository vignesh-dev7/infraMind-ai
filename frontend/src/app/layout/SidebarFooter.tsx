import KeyboardDoubleArrowLeft from '@mui/icons-material/KeyboardDoubleArrowLeft';
import KeyboardDoubleArrowRight from '@mui/icons-material/KeyboardDoubleArrowRight';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';

import { clusterApi } from '@/api/endpoints';
import { StatusDot, type Status } from '@/components/StatusChip';
import { useSelectedCluster } from '@/features/clusters/selection';
import { dashboardKeys } from '@/features/dashboard/useDashboardData';

/** The connection to the cluster, shared with the dashboard's health query. */
function useConnection(): { status: Status; title: string; detail: string } {
  const cluster = useSelectedCluster();
  const { data, isError } = useQuery({
    queryKey: dashboardKeys.query(cluster, 'health'),
    queryFn: ({ signal }) => clusterApi.health(cluster, signal),
    refetchInterval: 30_000,
  });

  if (isError) {
    return { status: 'critical', title: 'Cluster unreachable', detail: 'Check the connection' };
  }
  if (!data) return { status: 'unknown', title: 'Connecting…', detail: 'Reading cluster' };
  return {
    status: data.cluster_status === 'Healthy' ? 'healthy' : 'warning',
    title: data.cluster_status === 'Healthy' ? 'Cluster connected' : 'Cluster degraded',
    detail: `${data.cluster_version} · ${data.ready_nodes}/${data.total_nodes} nodes`,
  };
}

export function SidebarFooter({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  const connection = useConnection();
  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const toggle = (
    <Tooltip title={toggleLabel} placement="right">
      <IconButton size="small" onClick={onToggle} aria-label={toggleLabel}>
        {collapsed ? (
          <KeyboardDoubleArrowRight fontSize="small" />
        ) : (
          <KeyboardDoubleArrowLeft fontSize="small" />
        )}
      </IconButton>
    </Tooltip>
  );

  if (collapsed) {
    return (
      <Box sx={{ display: 'grid', justifyItems: 'center', gap: 2, py: 2.5 }}>
        <Tooltip title={`${connection.title} · ${connection.detail}`} placement="right">
          <Box role="status" aria-label={connection.title} sx={{ display: 'flex', p: 1 }}>
            <StatusDot status={connection.status} size={9} />
          </Box>
        </Tooltip>
        {toggle}
      </Box>
    );
  }

  return (
    <Box sx={{ px: 3, pt: 3, pb: 2.5, borderTop: 1, borderColor: 'border.subtle' }}>
      <Box
        role="status"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2.5,
          px: 2.5,
          py: 2,
          borderRadius: 1.5,
          border: 1,
          borderColor: 'border.subtle',
          bgcolor: 'surface.sunken',
        }}
      >
        <StatusDot status={connection.status} size={8} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.4 }} noWrap>
            {connection.title}
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            component="div"
            title={connection.detail}
            noWrap
          >
            {connection.detail}
          </Typography>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 2.5 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" component="div" noWrap>
            © {new Date().getFullYear()} Kubrion
          </Typography>
          <Typography variant="caption" color="text.secondary" component="div" noWrap>
            All rights reserved
          </Typography>
        </Box>
        {toggle}
      </Box>
    </Box>
  );
}
