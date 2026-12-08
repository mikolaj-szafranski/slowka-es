/**
 * Płaska lista słówek → drzewo Rok → Blok → Zestaw (do ekranu głównego).
 * Drzewo jest budowane z danych, więc nowy rok/blok/zestaw w arkuszu pojawia się sam.
 */
import type { Word } from '../types';

export interface SetNode {
  id: string;
  /** Pełna nazwa z arkusza, np. „ES R2B2 – 01 Dawniej i dziś”. */
  fullName: string;
  /** Nazwa do wyświetlenia (bez prefiksu „ES R2B2 – ”). */
  name: string;
  words: Word[];
}
export interface BlockNode {
  id: string;
  name: string;
  sets: SetNode[];
  words: Word[];
}
export interface YearNode {
  id: string;
  name: string;
  blocks: BlockNode[];
  words: Word[];
}

/** „ES R2B2 – 01 Dawniej i dziś” → „01 Dawniej i dziś”. */
export function displaySetName(fullName: string): string {
  const stripped = fullName.replace(/^ES\s*R\d+\s*B\d+\s*[–—-]\s*/i, '').trim();
  return stripped || fullName;
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pl', { numeric: true });

export function buildTree(words: Word[]): YearNode[] {
  const years = new Map<string, YearNode & { rok: number | null }>();
  const blocks = new Map<string, BlockNode & { blokNr: number | null }>();
  const sets = new Map<string, SetNode>();

  for (const w of words) {
    let year = years.get(w.yearId);
    if (!year) {
      year = {
        id: w.yearId,
        rok: w.rok,
        name: w.rok === null ? 'Inne' : `Rok ${w.rok}`,
        blocks: [],
        words: [],
      };
      years.set(w.yearId, year);
    }

    let block = blocks.get(w.blockId);
    if (!block) {
      block = {
        id: w.blockId,
        blokNr: w.blokNr,
        name: w.blokNr === null ? 'Inne' : `Blok ${w.blokNr}`,
        sets: [],
        words: [],
      };
      blocks.set(w.blockId, block);
      year.blocks.push(block);
    }

    let set = sets.get(w.setId);
    if (!set) {
      set = { id: w.setId, fullName: w.zestaw, name: displaySetName(w.zestaw), words: [] };
      sets.set(w.setId, set);
      block.sets.push(set);
    }

    set.words.push(w);
    block.words.push(w);
    year.words.push(w);
  }

  // Sortowanie: numerycznie rosnąco, „Inne” zawsze na końcu.
  const numLast = (n: number | null) => (n === null ? Number.POSITIVE_INFINITY : n);
  const result = Array.from(years.values()).sort((a, b) => numLast(a.rok) - numLast(b.rok));
  for (const y of result) {
    y.blocks = (y.blocks as Array<BlockNode & { blokNr: number | null }>).sort(
      (a, b) => numLast(a.blokNr) - numLast(b.blokNr),
    );
    for (const b of y.blocks) b.sets.sort(byName);
  }
  return result;
}

/** Wszystkie zestawy z drzewa w kolejności wyświetlania. */
export function allSets(tree: YearNode[]): SetNode[] {
  return tree.flatMap((y) => y.blocks.flatMap((b) => b.sets));
}

/** Unikalne słówka z wybranych zestawów (to samo słówko w dwóch zestawach liczymy raz). */
export function wordsOfSets(tree: YearNode[], setIds: ReadonlySet<string>): Word[] {
  const seen = new Set<string>();
  const out: Word[] = [];
  for (const set of allSets(tree)) {
    if (!setIds.has(set.id)) continue;
    for (const w of set.words) {
      if (seen.has(w.id)) continue;
      seen.add(w.id);
      out.push(w);
    }
  }
  return out;
}
