import AddRounded from '@mui/icons-material/AddRounded';
import ForumOutlined from '@mui/icons-material/ForumOutlined';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';

import { EmptyState } from '@/components/states/EmptyState';
import { Composer } from '@/features/chat/components/Composer';
import { layout } from '@/theme';

/** Full-page conversations view. Connected to the API in later steps. */
export function ChatPage() {
  const [draft, setDraft] = useState('');

  return (
    <Card
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '280px 1fr' },
        height: `calc(100vh - ${layout.topBarHeight}px - 48px)`,
        minHeight: 480,
      }}
    >
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          borderRight: 1,
          borderColor: 'border.subtle',
          minHeight: 0,
        }}
      >
        <Box sx={{ p: 3, display: 'grid', gap: 2, borderBottom: 1, borderColor: 'border.subtle' }}>
          <Button variant="outlined" startIcon={<AddRounded />} fullWidth>
            New conversation
          </Button>
          <TextField
            placeholder="Search"
            fullWidth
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
        <Box sx={{ flex: 1, display: 'grid', placeItems: 'center', p: 4 }}>
          <Typography variant="body2" color="text.secondary">
            No conversations yet
          </Typography>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <EmptyState
            icon={<ForumOutlined />}
            title="Start a conversation"
            description="Ask about cluster health, failing workloads or resource usage. Answers combine live cluster data with your runbooks and cite their sources."
          />
        </Box>
        <Box sx={{ p: 4, borderTop: 1, borderColor: 'border.subtle' }}>
          <Box sx={{ maxWidth: 820, mx: 'auto' }}>
            <Composer
              value={draft}
              onChange={setDraft}
              disabled
              disabledReason="Chat is not connected yet"
            />
          </Box>
        </Box>
      </Box>
    </Card>
  );
}
