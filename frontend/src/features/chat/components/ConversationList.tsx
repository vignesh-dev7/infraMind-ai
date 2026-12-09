import AddRounded from '@mui/icons-material/AddRounded';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import InputBase from '@mui/material/InputBase';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMemo, useState } from 'react';

import type { Conversation } from '@/api/types';
import { errorMessage } from '@/components/states/panelState';
import { useConversationActions, useConversationList } from '@/features/chat/useChat';
import { formatRelativeTime } from '@/utils/format';

const DAY_MS = 24 * 60 * 60 * 1000;

function groupLabel(iso: string, now: Date): string {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const time = new Date(iso).getTime();
  if (time >= startOfToday) return 'Today';
  if (time >= startOfToday - DAY_MS) return 'Yesterday';
  if (time >= startOfToday - 7 * DAY_MS) return 'Previous 7 days';
  if (time >= startOfToday - 30 * DAY_MS) return 'Previous 30 days';
  return 'Older';
}

function groupConversations(items: Conversation[]) {
  const now = new Date();
  const groups: { label: string; items: Conversation[] }[] = [];
  for (const item of items) {
    const label = groupLabel(item.updated_at, now);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

interface ConversationListProps {
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  /** Called after the active conversation was deleted. */
  onActiveDeleted?: () => void;
  autoFocusSearch?: boolean;
}

export function ConversationList({
  activeId,
  onSelect,
  onNew,
  onActiveDeleted,
  autoFocusSearch,
}: ConversationListProps) {
  const list = useConversationList();
  const { rename, clear, remove } = useConversationActions();
  const [search, setSearch] = useState('');
  const [menu, setMenu] = useState<{ anchor: HTMLElement; item: Conversation } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<Conversation | null>(null);

  const groups = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const items = list.data?.conversations ?? [];
    return groupConversations(
      needle ? items.filter((c) => c.title.toLowerCase().includes(needle)) : items,
    );
  }, [list.data, search]);

  function saveRename(item: Conversation) {
    const title = editTitle.trim();
    setEditingId(null);
    if (title && title !== item.title) rename.mutate({ id: item.session_id, title });
  }

  const actionError = rename.error ?? clear.error ?? remove.error;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <Box sx={{ p: 2.5, display: 'grid', gap: 2, borderBottom: 1, borderColor: 'border.subtle' }}>
        <Button variant="outlined" startIcon={<AddRounded />} fullWidth onClick={onNew}>
          New conversation
        </Button>
        <TextField
          placeholder="Search conversations"
          fullWidth
          autoFocus={autoFocusSearch}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded sx={{ fontSize: 16 }} />
                </InputAdornment>
              ),
            },
          }}
        />
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 1.5 }}>
        {actionError && (
          <Alert
            severity="error"
            sx={{ m: 1 }}
            onClose={() => [rename, clear, remove].forEach((m) => m.reset())}
          >
            {errorMessage(actionError)}
          </Alert>
        )}
        {list.isPending &&
          [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={44} sx={{ m: 1 }} />)}
        {list.isError && (
          <Alert
            severity="warning"
            sx={{ m: 1 }}
            action={
              <Button color="inherit" size="small" onClick={() => void list.refetch()}>
                Retry
              </Button>
            }
          >
            {errorMessage(list.error)}
          </Alert>
        )}
        {list.isSuccess && groups.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 6 }}>
            {search ? 'No matching conversations' : 'No conversations yet'}
          </Typography>
        )}

        {groups.map((group) => (
          <Box key={group.label} sx={{ mb: 2 }}>
            <Typography
              variant="label"
              color="text.secondary"
              component="div"
              sx={{ px: 2.5, pt: 2, pb: 1 }}
            >
              {group.label}
            </Typography>
            {group.items.map((item) => {
              const active = item.session_id === activeId;
              if (editingId === item.session_id) {
                return (
                  <Box key={item.session_id} sx={{ px: 1, py: 0.5 }}>
                    <InputBase
                      autoFocus
                      fullWidth
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onBlur={() => saveRename(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveRename(item);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      inputProps={{ 'aria-label': 'Conversation title', maxLength: 255 }}
                      sx={{
                        px: 2,
                        py: 1,
                        fontSize: '0.875rem',
                        borderRadius: 1.5,
                        border: 1,
                        borderColor: 'primary.main',
                      }}
                    />
                  </Box>
                );
              }
              return (
                <Box
                  key={item.session_id}
                  sx={{
                    position: 'relative',
                    borderRadius: 1.5,
                    bgcolor: active ? 'action.selected' : 'transparent',
                    '&:hover': { bgcolor: active ? 'action.selected' : 'action.hover' },
                    '&:hover .conv-menu, & .conv-menu[aria-expanded="true"]': { opacity: 1 },
                  }}
                >
                  <ButtonBase
                    onClick={() => onSelect(item.session_id)}
                    aria-current={active ? 'true' : undefined}
                    sx={{
                      width: '100%',
                      display: 'block',
                      textAlign: 'left',
                      px: 2.5,
                      py: 1.75,
                      pr: 9,
                      borderRadius: 1.5,
                    }}
                  >
                    <Typography variant="body2" noWrap sx={{ fontWeight: active ? 600 : 400 }}>
                      {item.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap component="div">
                      {formatRelativeTime(item.updated_at)}
                    </Typography>
                  </ButtonBase>
                  <IconButton
                    className="conv-menu"
                    aria-label={`Actions for ${item.title}`}
                    aria-haspopup="menu"
                    aria-expanded={menu?.item.session_id === item.session_id}
                    onClick={(e) => setMenu({ anchor: e.currentTarget, item })}
                    sx={{
                      position: 'absolute',
                      right: 6,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      opacity: { xs: 1, md: 0 },
                      '&:focus-visible': { opacity: 1 },
                    }}
                  >
                    <MoreHorizRounded sx={{ fontSize: 16 }} />
                  </IconButton>
                </Box>
              );
            })}
          </Box>
        ))}
      </Box>

      <Menu
        anchorEl={menu?.anchor}
        open={Boolean(menu)}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <MenuItem
          onClick={() => {
            if (!menu) return;
            setEditTitle(menu.item.title);
            setEditingId(menu.item.session_id);
            setMenu(null);
          }}
        >
          Rename
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menu) clear.mutate(menu.item.session_id);
            setMenu(null);
          }}
        >
          Clear messages
        </MenuItem>
        <MenuItem
          sx={{ color: 'error.main' }}
          onClick={() => {
            if (menu) setConfirmDelete(menu.item);
            setMenu(null);
          }}
        >
          Delete
        </MenuItem>
      </Menu>

      <Dialog open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)}>
        <DialogTitle>Delete conversation?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            “{confirmDelete?.title}” and all its messages will be permanently deleted.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              if (!confirmDelete) return;
              const id = confirmDelete.session_id;
              setConfirmDelete(null);
              remove.mutate(id, {
                onSuccess: () => {
                  if (id === activeId) onActiveDeleted?.();
                },
              });
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
