import SearchRounded from '@mui/icons-material/SearchRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, useState } from 'react';

import { StatusChip, type Status } from '@/components/StatusChip';
import { useLogs, type Logs } from '@/features/pods/useLogs';
import { fonts } from '@/theme/tokens';

const STATES: Record<Logs['state'], { label: string; status: Status }> = {
  loading: { label: 'Connecting…', status: 'unknown' },
  live: { label: 'Live', status: 'healthy' },
  ended: { label: 'Ended', status: 'info' },
  error: { label: 'Disconnected', status: 'critical' },
};

export function LogView(props: {
  cluster: string | undefined;
  namespace: string;
  pod: string;
  container: string;
  previous: boolean;
}) {
  const [attempt, setAttempt] = useState(0);
  const logs = useLogs(props, attempt);
  const [filter, setFilter] = useState('');
  // While paused the lines on screen stay as they were.
  const [frozen, setFrozen] = useState<string[] | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);

  const needle = filter.toLowerCase();
  const all = frozen ?? logs.lines;
  const lines = needle ? all.filter((line) => line.toLowerCase().includes(needle)) : all;

  const lastLine = lines.at(-1);
  useEffect(() => {
    const el = scrollRef.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [lines.length, lastLine]);

  const state =
    props.previous && logs.state === 'ended'
      ? { label: 'Before last restart', status: 'info' as const }
      : STATES[logs.state];

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <StatusChip status={state.status} label={frozen ? 'Paused' : state.label} />
        <TextField
          size="small"
          placeholder="Filter lines"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          slotProps={{
            htmlInput: { 'aria-label': 'Filter log lines' },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded sx={{ fontSize: 16 }} />
                </InputAdornment>
              ),
            },
          }}
          sx={{ flex: 1, minWidth: 160 }}
        />
        {!props.previous && (
          <Button variant="outlined" onClick={() => setFrozen(frozen ? null : logs.lines)}>
            {frozen ? 'Resume' : 'Pause'}
          </Button>
        )}
        {(logs.state === 'error' || logs.state === 'ended') && (
          <Button variant="outlined" onClick={() => setAttempt((n) => n + 1)}>
            Reload
          </Button>
        )}
      </Box>

      {logs.error && <Alert severity="warning">{logs.error}</Alert>}

      <Box
        ref={scrollRef}
        onScroll={(event) => {
          const el = event.currentTarget;
          // Follow new lines only while the reader is at the end.
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        tabIndex={0}
        aria-label={`Logs of ${props.pod}`}
        sx={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          p: 3,
          borderRadius: 1.5,
          border: 1,
          borderColor: 'border.subtle',
          bgcolor: 'surface.sunken',
          fontFamily: fonts.mono,
          fontSize: 12,
          lineHeight: 1.6,
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
        }}
      >
        {lines.length === 0 ? (
          <Typography variant="caption" color="text.secondary">
            {logs.state === 'loading'
              ? 'Loading…'
              : needle
                ? 'No lines match the filter.'
                : 'No log lines yet.'}
          </Typography>
        ) : (
          lines.map((line, index) => <div key={index}>{line}</div>)
        )}
      </Box>
    </Box>
  );
}
