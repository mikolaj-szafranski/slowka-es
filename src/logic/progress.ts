/**
 * Model postępu (czyste funkcje; zapis do localStorage jest w storage/).
 *
 * Postęp jest osobny dla każdej pary (słówko, kierunek) – klucz: progressKey().
 *
 * Etapy (stage):
 *   new       – jeszcze nie ćwiczone
 *   learning  – „w trakcie” (ćwiczone, ale jeszcze nie opanowane)
 *   mastered  – opanowane (poprawnie WPISANE odpowiedzi)
 *
 * Na później (powtórki rozłożone w czasie): `lastSeen` już jest zapisywany;
 * wystarczy dodać pola np. `box` i `due` do ProgressEntry i użyć ich w applyAnswer.
 */
import type { Direction, Word } from '../types';
import { progressKey } from './direction';

export type Stage = 'new' | 'learning' | 'mastered';

export interface ProgressEntry {
  correct: number;
  wrong: number;
  stage: Stage;
  /** Epoch ms ostatniej nauki (0 = nigdy). */
  lastSeen: number;
}

/** Klucz = `${wordId}:${direction}`. Brak klucza = słówko nowe. */
export type ProgressData = Record<string, ProgressEntry>;

/** Rodzaj odpowiedzi: wybór, wpisywanie albo fiszka (samoocena). */
export type AnswerKind = 'choice' | 'typing' | 'flip';

export const NEW_ENTRY: ProgressEntry = { correct: 0, wrong: 0, stage: 'new', lastSeen: 0 };

/**
 * Zasady:
 *  - poprawne WPISANIE → mastered
 *  - poprawny wybór / „Umiem” → co najmniej learning (nigdy nie awansuje do mastered)
 *  - błąd → learning (opanowane słówko wraca do nauki)
 */
export function applyAnswer(
  entry: ProgressEntry | undefined,
  kind: AnswerKind,
  correct: boolean,
  now: number = Date.now(),
): ProgressEntry {
  const e = entry ?? NEW_ENTRY;
  if (!correct) return { ...e, wrong: e.wrong + 1, stage: 'learning', lastSeen: now };

  const stage: Stage = kind === 'typing' ? 'mastered' : e.stage === 'mastered' ? 'mastered' : 'learning';
  return { ...e, correct: e.correct + 1, stage, lastSeen: now };
}

export function stageOf(data: ProgressData, wordId: string, d: Direction): Stage {
  return data[progressKey(wordId, d)]?.stage ?? 'new';
}

export interface StageCounts {
  new: number;
  learning: number;
  mastered: number;
  total: number;
}

export function stageCounts(words: readonly Word[], d: Direction, data: ProgressData): StageCounts {
  const c: StageCounts = { new: 0, learning: 0, mastered: 0, total: words.length };
  for (const w of words) c[stageOf(data, w.id, d)]++;
  return c;
}

/**
 * Łączy dwa zapisy postępu (import z pliku, w przyszłości synchronizacja):
 * dla każdego klucza wygrywa wpis z nowszym `lastSeen`.
 */
export function mergeProgress(a: ProgressData, b: ProgressData): ProgressData {
  const out: ProgressData = { ...a };
  for (const [key, entry] of Object.entries(b)) {
    const mine = out[key];
    if (!mine || entry.lastSeen > mine.lastSeen) out[key] = entry;
  }
  return out;
}
