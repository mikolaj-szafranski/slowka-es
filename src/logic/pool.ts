/**
 * Wybór słówek do rundy / fiszek / testu oraz „kręgi” rozpraszaczy.
 */
import type { Direction, Word } from '../types';
import { stageOf, type ProgressData } from './progress';
import { progressKey } from './direction';
import { shuffle, type Rng } from './text';

/**
 * Słówka do rundy Learn: najpierw „w trakcie” (najtrudniejsze pierwsze), potem nowe
 * (w kolejności z arkusza). Opanowane są pomijane.
 */
export function pickRoundWords(
  candidates: readonly Word[],
  d: Direction,
  data: ProgressData,
  size: number,
): Word[] {
  const learning = candidates
    .filter((w) => stageOf(data, w.id, d) === 'learning')
    .sort((a, b) => difficulty(data, b, d) - difficulty(data, a, d));
  const fresh = candidates.filter((w) => stageOf(data, w.id, d) === 'new');
  return [...learning, ...fresh].slice(0, size);
}

function difficulty(data: ProgressData, w: Word, d: Direction): number {
  const e = data[progressKey(w.id, d)];
  return e ? e.wrong - e.correct : 0;
}

/** Losowa próbka bez powtórzeń. */
export function sample<T>(items: readonly T[], n: number, rng: Rng = Math.random): T[] {
  return shuffle(items, rng).slice(0, n);
}

/** Indeksy do szybkiego wyszukiwania zestawu/bloku słówka (rozpraszacze). */
export interface WordIndex {
  bySet: Map<string, Word[]>;
  byBlock: Map<string, Word[]>;
  all: Word[];
}

export function buildWordIndex(all: Word[]): WordIndex {
  const bySet = new Map<string, Word[]>();
  const byBlock = new Map<string, Word[]>();
  for (const w of all) {
    (bySet.get(w.setId) ?? bySet.set(w.setId, []).get(w.setId)!).push(w);
    (byBlock.get(w.blockId) ?? byBlock.set(w.blockId, []).get(w.blockId)!).push(w);
  }
  return { bySet, byBlock, all };
}

/** Kręgi rozpraszaczy dla słówka: jego zestaw → jego blok → wszystko. */
export function tiersFor(w: Word, index: WordIndex): Word[][] {
  return [index.bySet.get(w.setId) ?? [], index.byBlock.get(w.blockId) ?? [], index.all];
}
