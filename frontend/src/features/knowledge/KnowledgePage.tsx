import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { knowledgeApi } from '@/api/endpoints';
import type { DocType } from '@/api/types';
import { PageHeader } from '@/components/PageHeader';
import { errorMessage } from '@/components/states/panelState';

const DOC_TYPES: DocType[] = ['runbook', 'environment', 'architecture'];

function UploadForm() {
  const queryClient = useQueryClient();
  const [docType, setDocType] = useState<DocType>('runbook');
  const upload = useMutation({
    mutationFn: async (file: File) =>
      knowledgeApi.upload({
        filename: file.name,
        doc_type: docType,
        content: await file.text(),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['knowledge'] }),
  });

  return (
    <Card sx={{ p: 5 }}>
      <Typography variant="h5" sx={{ mb: 1 }}>
        Add a document
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
        A Markdown file with front matter: title, doc_type, category, tags, resources and
        last_verified. Do not include passwords or keys: the text is sent to the AI provider.
      </Typography>
      <Stack direction="row" spacing={3} sx={{ alignItems: 'center' }}>
        <TextField
          select
          size="small"
          label="Type"
          value={docType}
          onChange={(event) => setDocType(event.target.value as DocType)}
          sx={{ width: 180 }}
        >
          {DOC_TYPES.map((type) => (
            <MenuItem key={type} value={type}>
              {type}
            </MenuItem>
          ))}
        </TextField>
        <Button
          component="label"
          variant="contained"
          startIcon={<UploadFileOutlined />}
          loading={upload.isPending}
        >
          Choose file
          <input
            hidden
            type="file"
            accept=".md"
            onChange={(event) => {
              const file = event.target.files?.[0];
              // Allow choosing the same file again after fixing it.
              event.target.value = '';
              if (file) upload.mutate(file);
            }}
          />
        </Button>
      </Stack>
      {upload.isError && (
        <Alert severity="error" sx={{ mt: 3 }}>
          {errorMessage(upload.error)}
        </Alert>
      )}
      {upload.isSuccess && (
        <Alert severity="success" sx={{ mt: 3 }}>
          Added {upload.data.source}. The assistant can use it now.
        </Alert>
      )}
    </Card>
  );
}

/** The documents the assistant can cite, and upload when it is enabled. */
export function KnowledgePage() {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: knowledgeApi.remove,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['knowledge'] }),
  });
  const documents = useQuery({
    queryKey: ['knowledge'],
    queryFn: ({ signal }) => knowledgeApi.list(signal),
  });

  return (
    <>
      <PageHeader title="Knowledge base" description="Runbooks and notes used in answers" />

      <Stack spacing={4}>
        {documents.isError && <Alert severity="warning">{errorMessage(documents.error)}</Alert>}
        {documents.data &&
          (documents.data.upload_enabled ? (
            <UploadForm />
          ) : (
            <Alert severity="info">
              Upload is turned off. Set KNOWLEDGE_UPLOAD_ENABLED=true on the backend to allow it.
            </Alert>
          ))}

        {remove.isError && <Alert severity="error">{errorMessage(remove.error)}</Alert>}

        {documents.data && (
          <Card>
            {documents.data.documents.map((document) => (
              <Box
                key={`${document.uploaded}:${document.source}`}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 3,
                  px: 5,
                  py: 3,
                  borderBottom: 1,
                  borderColor: 'border.subtle',
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2">{document.title}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {document.source}
                  </Typography>
                </Box>
                {document.uploaded && <Chip size="small" variant="outlined" label="uploaded" />}
                {document.uploaded && documents.data.upload_enabled && (
                  <IconButton
                    size="small"
                    aria-label={`Delete ${document.title}`}
                    disabled={remove.isPending}
                    onClick={() => {
                      if (window.confirm(`Delete ${document.source}?`)) {
                        remove.mutate(document.source);
                      }
                    }}
                  >
                    <DeleteOutlined fontSize="small" />
                  </IconButton>
                )}
              </Box>
            ))}
          </Card>
        )}
      </Stack>
    </>
  );
}
