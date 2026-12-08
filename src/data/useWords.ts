/**
 * Ładowanie słówek: cache (localStorage) od razu, potem świeże dane z arkusza w tle.
 *
 *  - SHEET_CSV_URL pusty  → dane przykładowe (sample.csv),
 *  - jest cache           → aplikacja startuje natychmiast, offline też,
 *  - pobranie się udało   → nowe dane zastępują stare i trafiają do cache,
 *  - pobranie się nie udało → zostają stare dane + komunikat.
 */
import { useCallback, useEffect, useState } from 'react';
import { FETCH_TIMEOUT_MS, SHEET_CSV_URL } from '../config';
import { readJson, writeJson } from '../storage/storage';
import type { Word } from '../types';
import { parseWords } from './parse';
import sampleCsv from './sample.csv?raw';

const CACHE_KEY = 'csv-cache';

interface Cache {
  csv: string;
  fetchedAt: number;
}

export type WordsOrigin = 'sample' | 'cache' | 'network';

export interface WordsState {
  words: Word[];
  /** loading = pierwsze uruchomienie bez cache, czekamy na sieć. */
  status: 'loading' | 'ready' | 'error';
  origin: WordsOrigin;
  /** Kiedy dane pobrano z arkusza (epoch ms) – null dla danych przykładowych. */
  fetchedAt: number | null;
  error: string | null;
  refreshing: boolean;
}

function initialState(): WordsState {
  const base = { error: null, refreshing: false };
  if (!SHEET_CSV_URL) {
    return { ...base, words: parseWords(sampleCsv), status: 'ready', origin: 'sample', fetchedAt: null };
  }
  const cache = readJson<Cache | null>(CACHE_KEY, null);
  if (cache) {
    try {
      return { ...base, words: parseWords(cache.csv), status: 'ready', origin: 'cache', fetchedAt: cache.fetchedAt };
    } catch {
      /* uszkodzony cache – pobierzemy od nowa */
    }
  }
  return { ...base, words: [], status: 'loading', origin: 'cache', fetchedAt: null };
}

async function fetchCsv(url: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`Arkusz zwrócił błąd ${res.status}.`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function describeError(e: unknown): string {
  if (e instanceof DOMException && e.name === 'AbortError') return 'Przekroczono czas pobierania arkusza.';
  if (e instanceof TypeError) return 'Brak połączenia z arkuszem (offline?).';
  return e instanceof Error ? e.message : 'Nieznany błąd pobierania arkusza.';
}

export function useWords(): WordsState & { refresh: () => Promise<void> } {
  const [state, setState] = useState<WordsState>(initialState);

  const refresh = useCallback(async () => {
    if (!SHEET_CSV_URL) return;
    setState((s) => ({ ...s, refreshing: true }));
    try {
      const csv = await fetchCsv(SHEET_CSV_URL);
      const words = parseWords(csv);
      if (words.length === 0) throw new Error('Arkusz nie zawiera żadnych słówek.');
      const fetchedAt = Date.now();
      writeJson(CACHE_KEY, { csv, fetchedAt } satisfies Cache);
      setState({ words, status: 'ready', origin: 'network', fetchedAt, error: null, refreshing: false });
    } catch (e) {
      setState((s) => ({
        ...s,
        status: s.words.length > 0 ? 'ready' : 'error',
        error: describeError(e),
        refreshing: false,
      }));
    }
  }, []);

  // Pobierz przy starcie i po odzyskaniu połączenia.
  useEffect(() => {
    void refresh();
    const onOnline = () => void refresh();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [refresh]);

  return { ...state, refresh };
}
