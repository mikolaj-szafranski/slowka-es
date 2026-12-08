/**
 * Postęp nauki dostępny w całej aplikacji (React context).
 * Tryby nauki wołają tylko `record(...)` – nie wiedzą, gdzie postęp jest zapisany.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Direction } from '../types';
import { progressKey } from '../logic/direction';
import { applyAnswer, type AnswerKind, type ProgressData } from '../logic/progress';
import { localProgressStore, type ProgressStore } from './progressStore';

interface ProgressApi {
  data: ProgressData;
  /** Zapisuje jedną odpowiedź (słówko, kierunek, rodzaj, czy poprawna). */
  record: (wordId: string, d: Direction, kind: AnswerKind, correct: boolean) => void;
  /** Podmienia cały postęp (import / reset). */
  replaceAll: (data: ProgressData) => void;
}

const Ctx = createContext<ProgressApi | null>(null);

export function ProgressProvider({
  children,
  store = localProgressStore,
}: {
  children: ReactNode;
  store?: ProgressStore;
}) {
  const [data, setData] = useState<ProgressData>(() => store.load());

  // Zapis po każdej zmianie.
  useEffect(() => {
    store.save(data);
  }, [data, store]);

  const record = useCallback<ProgressApi['record']>((wordId, d, kind, correct) => {
    const key = progressKey(wordId, d);
    setData((prev) => ({ ...prev, [key]: applyAnswer(prev[key], kind, correct) }));
  }, []);

  const replaceAll = useCallback((next: ProgressData) => setData(next), []);

  const api = useMemo(() => ({ data, record, replaceAll }), [data, record, replaceAll]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useProgress(): ProgressApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useProgress użyty poza <ProgressProvider>');
  return ctx;
}
