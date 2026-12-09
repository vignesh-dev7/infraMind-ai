import Box from '@mui/material/Box';
import { useTheme } from '@mui/material/styles';

/** Geometric InfraMind mark: a hexagon (cluster) around a node (insight). */
export function BrandMark({ size = 24 }: { size?: number }) {
  const theme = useTheme();
  return (
    <Box
      component="svg"
      viewBox="0 0 32 32"
      sx={{ width: size, height: size, flexShrink: 0, display: 'block' }}
      aria-hidden
    >
      <rect width="32" height="32" rx="7" fill={theme.palette.primary.main} />
      <path
        d="M16 6.5 24.2 11.25v9.5L16 25.5 7.8 20.75v-9.5Z"
        fill="none"
        stroke={theme.palette.primary.contrastText}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="3" fill={theme.palette.primary.contrastText} />
    </Box>
  );
}
