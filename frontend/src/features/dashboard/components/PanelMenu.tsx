import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import QuestionAnswerOutlined from '@mui/icons-material/QuestionAnswerOutlined';
import IconButton from '@mui/material/IconButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { useState } from 'react';

import { useAssistant } from '@/features/assistant/assistantContext';

/** "⋯" menu on each panel. Its main action hands a prepared question to the assistant. */
export function PanelMenu({
  question,
  label = 'Explain this panel',
}: {
  question: string;
  label?: string;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { ask } = useAssistant();

  return (
    <>
      <IconButton aria-label="Panel actions" onClick={(e) => setAnchor(e.currentTarget)}>
        <MoreHorizRounded fontSize="small" />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <MenuItem
          onClick={() => {
            setAnchor(null);
            ask(question);
          }}
        >
          <ListItemIcon>
            <QuestionAnswerOutlined sx={{ fontSize: 16 }} />
          </ListItemIcon>
          {label}
        </MenuItem>
      </Menu>
    </>
  );
}
