import { useEffect, useRef } from 'react';

/**
 * Globalny skrót klawiaturowy (komputer). Handler dostaje zdarzenie keydown.
 * Pomija powtarzanie przy przytrzymaniu klawisza oraz kombinacje z Ctrl/Cmd/Alt.
 * Gdy obsługujesz klawisz (np. Enter), wywołaj e.preventDefault(), żeby nie kliknął
 * przypadkiem sfokusowanego przycisku.
 */
export function useKey(handler: (e: KeyboardEvent) => void, active = true): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      ref.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
}
