import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import type { PendingAction } from '@/api/types';

interface ApprovalCardProps {
  action: PendingAction;
  onDecide: (approved: boolean) => void;
}

/** Shows exactly what will change; nothing happens until Approve is pressed. */
export function ApprovalCard({ action, onDecide }: ApprovalCardProps) {
  return (
    <Card sx={{ p: 4, borderColor: 'warning.main' }} role="group" aria-label="Approval needed">
      <Typography variant="h5" sx={{ mb: 2 }}>
        Approval needed
      </Typography>
      {action.action === 'kubectl' ? (
        <Box
          component="pre"
          sx={{
            m: 0,
            mb: 2,
            p: 3,
            maxHeight: 320,
            overflow: 'auto',
            fontFamily: 'monospace',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            bgcolor: 'surface.raised',
            borderRadius: 1,
          }}
        >
          {action.summary}
        </Box>
      ) : (
        <Typography variant="body2" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
          {action.summary}
        </Typography>
      )}
      <Typography
        variant="caption"
        component="p"
        color="text.secondary"
        sx={{ mb: 3, overflowWrap: 'anywhere' }}
      >
        Cluster {action.cluster} · namespace {action.namespace} · {action.target}
      </Typography>
      <Stack direction="row" spacing={2}>
        <Button variant="contained" color="warning" onClick={() => onDecide(true)}>
          Approve
        </Button>
        <Button variant="outlined" onClick={() => onDecide(false)}>
          Reject
        </Button>
      </Stack>
    </Card>
  );
}
