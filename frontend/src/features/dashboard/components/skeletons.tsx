import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';

const COLUMN_HEIGHTS = [62, 38, 74, 52, 46, 68, 34, 58];
const ROW_WIDTHS = [88, 70, 56, 44, 32, 24];

/** Paired columns on a baseline, like the node utilization chart. */
export function ColumnsSkeleton() {
  return (
    <Box
      aria-hidden
      sx={{
        height: 264,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-around',
        gap: 4,
        px: 8,
        pb: 6,
      }}
    >
      {[0, 1, 2, 3].map((group) => (
        <Box key={group} sx={{ display: 'flex', alignItems: 'flex-end', gap: 1, height: '100%' }}>
          {[0, 1].map((bar) => (
            <Skeleton
              key={bar}
              variant="rounded"
              width={22}
              height={`${COLUMN_HEIGHTS[group * 2 + bar]}%`}
            />
          ))}
        </Box>
      ))}
    </Box>
  );
}

/** Labelled horizontal bars, like the namespace usage chart. */
export function BarsSkeleton() {
  return (
    <Box
      aria-hidden
      sx={{ height: 240, display: 'flex', flexDirection: 'column', justifyContent: 'space-around' }}
    >
      {ROW_WIDTHS.map((width) => (
        <Box key={width} sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <Skeleton width={80} />
          <Box sx={{ flex: 1 }}>
            <Skeleton variant="rounded" height={14} width={`${width}%`} />
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/** A ring and its legend, like the pod phases panel. */
export function DonutSkeleton() {
  return (
    <Box
      aria-hidden
      sx={{
        minHeight: 256,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
      }}
    >
      <Box sx={{ position: 'relative', width: 180, height: 180 }}>
        <Skeleton variant="circular" width={180} height={180} />
        <Box
          sx={{ position: 'absolute', inset: 26, borderRadius: '50%', bgcolor: 'background.paper' }}
        />
      </Box>
      <Box sx={{ width: 180 }}>
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} height={28} />
        ))}
      </Box>
    </Box>
  );
}

/** A header line and two-line rows, like the tables. */
export function RowsSkeleton() {
  return (
    <Box aria-hidden>
      <Skeleton variant="rectangular" height={36} />
      {[0, 1, 2, 3].map((row) => (
        <Box
          key={row}
          sx={{
            height: 52,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            px: 4,
            borderBottom: 1,
            borderColor: 'border.subtle',
          }}
        >
          <Skeleton width={56} />
          <Skeleton variant="rounded" width={96} height={22} />
          <Box sx={{ flex: 1 }}>
            <Skeleton width="55%" />
            <Skeleton width="80%" height={14} />
          </Box>
        </Box>
      ))}
    </Box>
  );
}
