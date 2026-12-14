import CloseRounded from '@mui/icons-material/CloseRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import { useState } from 'react';

import type { Pod } from '@/api/types';
import { useAssistant } from '@/features/assistant/assistantContext';
import { LogView } from '@/features/pods/components/LogView';
import { podHealth } from '@/features/pods/podHealth';

interface Props {
  cluster: string | undefined;
  /** The pod to show; null closes the drawer. */
  pod: Pod | null;
  onClose: () => void;
}

/** Stays mounted, so that it can slide out as smoothly as it slides in. */
export function LogDrawer({ cluster, pod, onClose }: Props) {
  // The last pod is kept on screen while the drawer slides out.
  const [shown, setShown] = useState(pod);
  if (pod && pod !== shown) setShown(pod);

  return (
    <Drawer
      anchor="right"
      open={pod !== null}
      onClose={onClose}
      transitionDuration={{ enter: 320, exit: 260 }}
      slotProps={{
        paper: { sx: { width: 'min(960px, 100%)', p: { xs: 3, sm: 4 }, gap: 3 } },
        transition: { onExited: () => setShown(null) },
      }}
    >
      {shown && (
        <LogContent
          key={`${shown.namespace}/${shown.name}`}
          cluster={cluster}
          pod={shown}
          onClose={onClose}
        />
      )}
    </Drawer>
  );
}

/** Keyed by pod, so the container choice starts over for each. */
function LogContent({ cluster, pod, onClose }: Props & { pod: Pod }) {
  const { ask } = useAssistant();
  // Start on the container that has a problem, if there is one.
  const [container, setContainer] = useState(
    (pod.containers.find((c) => !c.ready) ?? pod.containers[0])?.name ?? '',
  );
  const [previous, setPrevious] = useState(false);
  const restarts = pod.containers.find((c) => c.name === container)?.restart_count ?? 0;

  function investigate() {
    onClose();
    ask(
      `Investigate pod ${pod.name} in namespace ${pod.namespace} (${podHealth(pod).label}, ` +
        `${pod.restart_count} restarts). Check its logs and events and tell me what is wrong.`,
    );
  }

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 3 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h5" component="h2" sx={{ overflowWrap: 'anywhere' }}>
            {pod.name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {pod.namespace} · {pod.node ?? 'not scheduled'} · {podHealth(pod).label}
          </Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close logs">
          <CloseRounded fontSize="small" />
        </IconButton>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <Select
          size="small"
          value={container}
          onChange={(event) => setContainer(event.target.value)}
          inputProps={{ 'aria-label': 'Container' }}
        >
          {pod.containers.map((c) => (
            <MenuItem key={c.name} value={c.name}>
              {c.name}
            </MenuItem>
          ))}
        </Select>
        {restarts > 0 && (
          <Button variant="outlined" onClick={() => setPrevious((value) => !value)}>
            {previous ? 'Show current logs' : 'Show logs before restart'}
          </Button>
        )}
        <Button variant="contained" onClick={investigate} sx={{ ml: 'auto' }}>
          Ask Kubrion
        </Button>
      </Box>

      {container ? (
        <LogView
          key={`${container}/${previous}`}
          cluster={cluster}
          namespace={pod.namespace}
          pod={pod.name}
          container={container}
          previous={previous}
        />
      ) : (
        <Typography variant="body2" color="text.secondary">
          This pod has not started a container yet, so it has no logs.
        </Typography>
      )}
    </>
  );
}
