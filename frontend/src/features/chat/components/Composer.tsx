import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import InputBase from '@mui/material/InputBase';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: (value: string) => void;
  disabled?: boolean;
  disabledReason?: string;
  autoFocus?: boolean;
}

export function Composer({
  value,
  onChange,
  onSubmit,
  disabled,
  disabledReason,
  autoFocus,
}: ComposerProps) {
  const canSend = !disabled && Boolean(onSubmit) && value.trim().length > 0;

  function submit() {
    if (canSend && onSubmit) onSubmit(value.trim());
  }

  return (
    <Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 2,
          p: 2,
          pl: 3.5,
          borderRadius: 2,
          border: 1,
          borderColor: 'border.subtle',
          bgcolor: 'surface.sunken',
          transition: (t) => t.transitions.create('border-color'),
          '&:focus-within': { borderColor: 'primary.main' },
        }}
      >
        <InputBase
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Ask about your cluster…"
          multiline
          maxRows={8}
          autoFocus={autoFocus}
          fullWidth
          inputProps={{ 'aria-label': 'Message', maxLength: 4000 }}
          sx={{ py: 1, fontSize: '0.875rem' }}
        />
        <Tooltip title={disabled && disabledReason ? disabledReason : 'Send'}>
          <span>
            <IconButton
              onClick={submit}
              disabled={!canSend}
              aria-label="Send message"
              sx={{
                bgcolor: canSend ? 'primary.main' : 'action.disabledBackground',
                color: canSend ? 'primary.contrastText' : 'text.disabled',
                '&:hover': { bgcolor: 'primary.dark', color: 'primary.contrastText' },
                '&.Mui-disabled': { color: 'text.disabled' },
              }}
            >
              <ArrowUpwardRounded sx={{ fontSize: 18 }} />
            </IconButton>
          </span>
        </Tooltip>
      </Box>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: 'block', mt: 1.5, px: 1 }}
      >
        Enter to send · Shift+Enter for a new line · Answers use live cluster data and internal
        runbooks
      </Typography>
    </Box>
  );
}
