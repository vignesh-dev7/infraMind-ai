import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import {
  AssistantContext,
  type AssistantContextValue,
} from '@/features/assistant/assistantContext';
import { usePersistentState } from '@/hooks/usePersistentState';
import { layout } from '@/theme';

function clampWidth(width: number): number {
  return Math.min(layout.assistantMaxWidth, Math.max(layout.assistantMinWidth, Math.round(width)));
}

export function AssistantProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = usePersistentState('inframind.assistant.open', false);
  const [storedWidth, setStoredWidth] = usePersistentState<number>(
    'inframind.assistant.width',
    layout.assistantWidth,
  );
  const [draft, setDraft] = useState('');

  const openAssistant = useCallback(() => setOpen(true), [setOpen]);
  const closeAssistant = useCallback(() => setOpen(false), [setOpen]);
  const toggleAssistant = useCallback(() => setOpen((o) => !o), [setOpen]);
  const setWidth = useCallback((w: number) => setStoredWidth(clampWidth(w)), [setStoredWidth]);
  const ask = useCallback(
    (question: string) => {
      setDraft(question);
      setOpen(true);
    },
    [setOpen],
  );

  // Ctrl/⌘ + K toggles the assistant from anywhere.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        toggleAssistant();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleAssistant]);

  const value = useMemo<AssistantContextValue>(
    () => ({
      open,
      width: clampWidth(storedWidth),
      draft,
      openAssistant,
      closeAssistant,
      toggleAssistant,
      setWidth,
      setDraft,
      ask,
    }),
    [open, storedWidth, draft, openAssistant, closeAssistant, toggleAssistant, setWidth, ask],
  );

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}
