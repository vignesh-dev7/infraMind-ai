import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';

import { isApiError } from '@/api/client';
import { router } from '@/app/routes';
import { AssistantProvider } from '@/features/assistant/AssistantProvider';
import { ColorModeProvider } from '@/theme/ColorModeProvider';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry once, and only when trying again can help (network, 502/503/504).
      retry: (failureCount, error) => isApiError(error) && error.retryable && failureCount < 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
});

export function App() {
  return (
    <ColorModeProvider>
      <QueryClientProvider client={queryClient}>
        <AssistantProvider>
          <RouterProvider router={router} />
        </AssistantProvider>
      </QueryClientProvider>
    </ColorModeProvider>
  );
}
