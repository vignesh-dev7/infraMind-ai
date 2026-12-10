export const paths = {
  dashboard: '/dashboard',
  chat: '/chat',
  chatSession: (sessionId: string) => `/chat/${encodeURIComponent(sessionId)}`,
} as const;

/** The Conversations page, with or without a session in the URL. */
export const isChatPath = (pathname: string) =>
  pathname === paths.chat || pathname.startsWith(`${paths.chat}/`);
