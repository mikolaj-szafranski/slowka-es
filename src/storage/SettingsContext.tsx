/**
 * Ustawienia użytkownika (zapisywane w localStorage).
 * Nowe ustawienie: dodaj pole do `Settings` i `DEFAULT_SETTINGS`, a w ui/SettingsScreen.tsx kontrolkę.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Direction } from '../types';
import { readJson, writeJson } from './storage';

export interface Settings {
  /** Kierunek nauki. Domyślnie pytanie po polsku → odpowiedź po hiszpańsku. */
  direction: Direction;
  /** Czy przy odpowiedziach po hiszpańsku wymagamy rodzajnika (el/la/los/las). */
  articles: 'required' | 'optional';
}

export const DEFAULT_SETTINGS: Settings = { direction: 'pl-es', articles: 'required' };

interface SettingsApi {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

const Ctx = createContext<SettingsApi | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readJson<Partial<Settings>>('settings', {}),
  }));

  useEffect(() => {
    writeJson('settings', settings);
  }, [settings]);

  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);
  const api = useMemo(() => ({ settings, update }), [settings, update]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useSettings(): SettingsApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSettings użyty poza <SettingsProvider>');
  return ctx;
}
