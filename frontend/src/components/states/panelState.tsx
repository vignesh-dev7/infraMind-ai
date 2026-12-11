import Skeleton from '@mui/material/Skeleton';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { isApiError } from '@/api/client';
import { UnavailableState } from '@/components/states/UnavailableState';

export const METRICS_HINT =
  'metrics-server may be missing or still starting. On Minikube: minikube addons enable metrics-server';

/** Plain-language reason a query failed. */
export function errorMessage(error: unknown): string {
  if (isApiError(error)) return error.userMessage;
  return error instanceof Error ? error.message : 'Unknown error';
}

function errorHint(error: unknown, fallbackHint?: string): string | undefined {
  if (isApiError(error) && error.status === 0) {
    return 'Start the backend on port 8000 (uvicorn app.main:app).';
  }
  if (isApiError(error) && error.status >= 500 && error.status !== 503 && !error.detail) {
    return 'The backend did not respond. Check that it is running on port 8000.';
  }
  return fallbackHint;
}

/**
 * Loading and error placeholders for a dashboard panel. Returns null when the
 * query has data, so the caller renders its content. Data that failed to load
 * is shown as unavailable, never as zero or healthy.
 */
export function panelState(
  query: Pick<UseQueryResult, 'isPending' | 'isError' | 'error' | 'data'>,
  options: { title: string; hint?: string; height?: number; skeleton?: ReactNode },
): ReactNode | null {
  const height = options.height ?? 240;
  if (query.isPending) {
    return options.skeleton ?? <Skeleton variant="rounded" height={height} sx={{ mt: 2 }} />;
  }
  // Keep showing the last good data when a background refresh fails.
  if (query.isError && query.data === undefined) {
    return (
      <UnavailableState
        title={options.title}
        hint={errorHint(query.error, options.hint) ?? errorMessage(query.error)}
      />
    );
  }
  return null;
}
