/**
 * Zapis postępu + eksport/import do pliku JSON.
 *
 * `ProgressStore` to mały interfejs. Dziś jest jedna implementacja (localStorage).
 * Synchronizację między urządzeniami dodasz jako drugą implementację (np. Gist / Drive)
 * albo jako dodatkowy krok w save()/load() – reszta aplikacji się nie zmieni.
 */
import { mergeProgress, type ProgressData, type ProgressEntry, type Stage } from '../logic/progress';
import { readJson, writeJson } from './storage';

export interface ProgressStore {
  load(): ProgressData;
  save(data: ProgressData): void;
}

const KEY = 'progress';

export const localProgressStore: ProgressStore = {
  load: () => sanitize(readJson<unknown>(KEY, {})),
  save: (data) => {
    writeJson(KEY, data);
  },
};

// ---------------------------------------------------------------- plik JSON

export const PROGRESS_FILE_VERSION = 1;

interface ProgressFile {
  app: 'slowka-es';
  version: number;
  exportedAt: string;
  progress: ProgressData;
}

export function serializeProgress(data: ProgressData, now: Date = new Date()): string {
  const file: ProgressFile = {
    app: 'slowka-es',
    version: PROGRESS_FILE_VERSION,
    exportedAt: now.toISOString(),
    progress: data,
  };
  return JSON.stringify(file, null, 2);
}

const STAGES: readonly Stage[] = ['new', 'learning', 'mastered'];

function isEntry(v: unknown): v is ProgressEntry {
  if (typeof v !== 'object' || v === null) return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.correct === 'number' &&
    typeof e.wrong === 'number' &&
    typeof e.lastSeen === 'number' &&
    typeof e.stage === 'string' &&
    (STAGES as readonly string[]).includes(e.stage)
  );
}

/** Zostawia tylko poprawne wpisy (uszkodzony zapis nie może zablokować aplikacji). */
function sanitize(raw: unknown): ProgressData {
  const out: ProgressData = {};
  if (typeof raw !== 'object' || raw === null) return out;
  for (const [key, value] of Object.entries(raw)) {
    if (isEntry(value)) out[key] = value;
  }
  return out;
}

/** Czyta plik wyeksportowany przez serializeProgress. Rzuca czytelny błąd po polsku. */
export function parseProgressFile(text: string): ProgressData {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('To nie jest poprawny plik JSON.');
  }
  const file = json as Partial<ProgressFile> | null;
  if (!file || file.app !== 'slowka-es' || typeof file.progress !== 'object' || file.progress === null) {
    throw new Error('To nie jest plik postępu z tej aplikacji.');
  }
  if (typeof file.version === 'number' && file.version > PROGRESS_FILE_VERSION) {
    throw new Error('Plik pochodzi z nowszej wersji aplikacji.');
  }
  const data = sanitize(file.progress);
  if (Object.keys(data).length === 0 && Object.keys(file.progress).length > 0) {
    throw new Error('Plik nie zawiera poprawnych wpisów postępu.');
  }
  return data;
}

export type ImportMode = 'merge' | 'replace';

export function importProgress(current: ProgressData, imported: ProgressData, mode: ImportMode): ProgressData {
  return mode === 'replace' ? imported : mergeProgress(current, imported);
}
