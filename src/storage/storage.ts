/**
 * Bezpieczne odczyty/zapisy localStorage (tryb prywatny lub pełny dysk nie mogą wywalić aplikacji).
 * Wszystkie klucze mają przedrostek z config.ts.
 */
import { STORAGE_PREFIX } from '../config';

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

/** Zwraca false, gdy zapis się nie udał (np. brak miejsca). */
export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(STORAGE_PREFIX + key);
  } catch {
    /* ignoruj */
  }
}
