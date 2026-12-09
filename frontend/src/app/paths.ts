export const paths = {
  dashboard: '/dashboard',
  chat: '/chat',
  chatSession: (sessionId: string) => `/chat/${encodeURIComponent(sessionId)}`,
} as const;
