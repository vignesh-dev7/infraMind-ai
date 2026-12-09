import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';

import { router } from '@/app/routes';
import { AssistantProvider } from '@/features/assistant/AssistantProvider';
import { ColorModeProvider } from '@/theme/ColorModeProvider';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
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
