import Box from '@mui/material/Box';
import { memo } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

const components: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  ),
  table: ({ children }) => (
    <Box sx={{ overflowX: 'auto', my: 3 }}>
      <table>{children}</table>
    </Box>
  ),
};

/**
 * Assistant answer rendered as GitHub-flavoured Markdown. Raw HTML in the
 * answer is not rendered (react-markdown escapes it by default).
 */
export const MarkdownMessage = memo(function MarkdownMessage({ content }: { content: string }) {
  return (
    <Box
      sx={(theme) => ({
        fontSize: '0.875rem',
        lineHeight: 1.65,
        color: 'text.primary',
        overflowWrap: 'anywhere',
        '& > :first-of-type': { mt: 0 },
        '& > :last-child': { mb: 0 },
        '& p': { my: 2 },
        '& h1, & h2, & h3, & h4': {
          fontSize: '0.9375rem',
          fontWeight: 600,
          lineHeight: 1.4,
          mt: 5,
          mb: 2,
        },
        '& ul, & ol': { my: 2, pl: 5 },
        '& li': { my: 0.75 },
        '& li > p': { my: 0.5 },
        '& strong': { fontWeight: 600 },
        '& a': { color: 'primary.main' },
        '& code': {
          fontFamily: theme.typography.mono.fontFamily,
          fontSize: '0.8125rem',
          px: 1,
          py: 0.25,
          borderRadius: 0.75,
          bgcolor: 'surface.sunken',
          border: 1,
          borderColor: 'border.subtle',
        },
        '& pre': {
          my: 3,
          p: 3,
          borderRadius: 1.5,
          overflowX: 'auto',
          bgcolor: 'surface.sunken',
          border: 1,
          borderColor: 'border.subtle',
        },
        '& pre code': { p: 0, border: 0, bgcolor: 'transparent', fontSize: '0.8125rem' },
        '& blockquote': {
          my: 3,
          mx: 0,
          pl: 3,
          borderLeft: 3,
          borderColor: 'border.strong',
          color: 'text.secondary',
        },
        '& table': { borderCollapse: 'collapse', fontSize: '0.8125rem', width: '100%' },
        '& th, & td': {
          border: 1,
          borderColor: 'border.subtle',
          px: 2,
          py: 1.25,
          textAlign: 'left',
          verticalAlign: 'top',
        },
        '& th': { fontWeight: 600, bgcolor: 'surface.raised' },
        '& hr': { border: 0, borderTop: 1, borderColor: 'border.subtle', my: 4 },
      })}
    >
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </Markdown>
    </Box>
  );
});
