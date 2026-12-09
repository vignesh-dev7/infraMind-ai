import Box from '@mui/material/Box';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';

export type Status = 'healthy' | 'warning' | 'critical' | 'info' | 'unknown';

const LABELS: Record<Status, string> = {
  healthy: 'Healthy',
  warning: 'Warning',
  critical: 'Critical',
  info: 'Info',
  unknown: 'Unknown',
};

export function StatusDot({ status, size = 8 }: { status: Status; size?: number }) {
  const theme = useTheme();
  return (
    <Box
      component="span"
      sx={{
        width: size,
        height: size,
        borderRadius: '50%',
        flexShrink: 0,
        display: 'inline-block',
        backgroundColor: theme.palette.status[status],
      }}
    />
  );
}

/** Compact status label: coloured dot + text. Colour is never the only signal. */
export function StatusChip({ status, label }: { status: Status; label?: string }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1.5,
        px: 2,
        height: 22,
        borderRadius: 1,
        border: 1,
        borderColor: 'border.subtle',
        bgcolor: 'surface.raised',
      }}
    >
      <StatusDot status={status} size={7} />
      <Typography variant="caption" sx={{ fontWeight: 500, color: 'text.primary' }}>
        {label ?? LABELS[status]}
      </Typography>
    </Box>
  );
}
