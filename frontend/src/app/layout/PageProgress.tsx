import Box from '@mui/material/Box';
import Fade from '@mui/material/Fade';
import LinearProgress from '@mui/material/LinearProgress';
import { useIsFetching } from '@tanstack/react-query';
import { useNavigation } from 'react-router-dom';

/** Shown for first loads and page changes, not for background refreshes. */
export function PageProgress() {
  const navigating = useNavigation().state !== 'idle';
  const loading = useIsFetching({ predicate: (query) => query.state.data === undefined }) > 0;

  return (
    <Box sx={{ height: 2, mb: '-2px', position: 'relative', zIndex: 1, flexShrink: 0 }}>
      <Fade in={navigating || loading} timeout={250} unmountOnExit>
        <LinearProgress aria-label="Loading" sx={{ height: 2, bgcolor: 'transparent' }} />
      </Fade>
    </Box>
  );
}
