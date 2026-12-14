import Box from '@mui/material/Box';

import { brandMark } from '@/theme/tokens';

/** InfraMind mark, a signal hub: cluster signals (outer nodes) flowing into one mind. */
export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 32 32"
      sx={{ width: size, height: size, flexShrink: 0, display: 'block' }}
      aria-hidden
    >
      <rect width="32" height="32" rx="7" fill={brandMark.tile} />
      <path
        d="M16 17.5V7.9M16 17.5l7.6 4.9M16 17.5l-7.6 4.9"
        stroke={brandMark.ink}
        strokeWidth="1.4"
      />
      <g fill="none" stroke={brandMark.ink} strokeWidth="1.6">
        <circle cx="16" cy="5" r="2.2" />
        <circle cx="26" cy="24" r="2.2" />
        <circle cx="6" cy="24" r="2.2" />
      </g>
      <circle cx="16" cy="17.5" r="3.8" fill={brandMark.ink} />
    </Box>
  );
}
