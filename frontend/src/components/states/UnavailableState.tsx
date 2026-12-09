import ReportGmailerrorredOutlined from '@mui/icons-material/ReportGmailerrorredOutlined';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

/**
 * Shown when a data source is unavailable. Never render missing data as zero
 * or healthy: say what is missing and how to fix it.
 */
export function UnavailableState({ title, hint }: { title: string; hint?: string }) {
  return (
    <Box
      sx={{
        height: '100%',
        minHeight: 160,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        textAlign: 'center',
        color: 'text.secondary',
      }}
    >
      <ReportGmailerrorredOutlined sx={{ fontSize: 20, color: 'status.warning' }} />
      <Typography variant="subtitle2" color="text.primary">
        {title}
      </Typography>
      {hint && <Typography variant="caption">{hint}</Typography>}
    </Box>
  );
}
