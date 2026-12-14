import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import Collapse from '@mui/material/Collapse';
import Typography from '@mui/material/Typography';
import { useState } from 'react';

import { toolLabel, type ToolUse } from '@/features/chat/turns';

/** Which tools an answer called. Collapsed by default. */
export function ToolsUsed({ tools }: { tools: ToolUse[] }) {
  const [open, setOpen] = useState(false);
  const failed = tools.filter((tool) => tool.failed).length;

  return (
    <Box sx={{ mb: 2 }}>
      <ButtonBase
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        sx={{ gap: 1, borderRadius: 1, color: 'text.secondary' }}
      >
        <Typography variant="caption">
          Tools used ({tools.length}){failed > 0 && ` · ${failed} failed`}
        </Typography>
        <ExpandMoreRounded sx={{ fontSize: 16, transform: open ? 'rotate(180deg)' : 'none' }} />
      </ButtonBase>
      <Collapse in={open} unmountOnExit>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, pt: 1.5 }}>
          {tools.map((tool, index) => (
            <Chip
              key={index}
              size="small"
              variant="outlined"
              color={tool.failed ? 'warning' : 'default'}
              sx={tool.failed ? { color: 'status.warningText' } : undefined}
              label={tool.failed ? `${toolLabel(tool.name)} (failed)` : toolLabel(tool.name)}
            />
          ))}
        </Box>
      </Collapse>
    </Box>
  );
}
