/**
 * CSV → lista słówek (Word[]).
 *
 * Oczekiwane kolumny (kolejność nie jest ważna, liczą się nagłówki):
 *   Blok | Notatnik | Hiszpański | Polski | Przykład | Plik źródłowy
 * Gdy brakuje wiersza nagłówka, przyjmujemy powyższą kolejność.
 *
 * Dodawanie nowych słówek = dopisanie wierszy w arkuszu. Kod się nie zmienia.
 */
import type { Word } from '../types';
import { collapse, stripAccents, unique } from '../logic/text';

// ---------------------------------------------------------------- CSV

/** Minimalny parser CSV (cudzysłowy, "" jako cudzysłów, nowe linie w polach, CRLF, BOM). */
export function parseCsv(text: string): string[][] {
  const s = text.replace(/^﻿/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

// ------------------------------------------------------------ warianty

const ARTICLES = 'el|la|los|las|un|una';
/** „el/la estudiante” → ['el estudiante', 'la estudiante'] */
const SHARED_NOUN_RE = new RegExp(`^((?:${ARTICLES})(?:/(?:${ARTICLES}))+)\\s+(.+)$`, 'i');

/** Dzieli po „/” poza nawiasami: „(él/ella) habla/hablan” → ['(él/ella) habla', 'hablan']. */
function splitTopLevel(s: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const c of s) {
    if (c === '(') depth++;
    if (c === ')') depth = Math.max(0, depth - 1);
    if (c === '/' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else {
      cur += c;
    }
  }
  parts.push(cur);
  return parts.map((p) => collapse(p)).filter(Boolean);
}

/**
 * Rozbija pole z arkusza na poprawne warianty odpowiedzi.
 *  - „dawniej/kiedyś”        → ['dawniej', 'kiedyś']
 *  - „el/la estudiante”      → ['el estudiante', 'la estudiante']
 *  - „amigo/a”, „niño/as”    → ['amigo', 'amiga'] (tylko dla hiszpańskiego: lang = 'es')
 */
export function splitVariants(raw: string, lang: 'es' | 'pl'): string[] {
  const text = collapse(raw);
  if (!text) return [];

  if (lang === 'es') {
    const shared = SHARED_NOUN_RE.exec(text);
    if (shared) {
      const noun = shared[2];
      return unique(shared[1].split('/').map((a) => `${a.toLowerCase()} ${noun}`));
    }
  }

  const parts = splitTopLevel(text);
  if (lang !== 'es') return unique(parts);

  const out: string[] = [];
  parts.forEach((part, i) => {
    const prev = parts[i - 1];
    if (i > 0 && /^(a|as)$/i.test(part) && prev) {
      // końcówka żeńska: amigo/a → amiga, niños/as → niñas, profesor/a → profesora
      const fem = part.toLowerCase();
      if (/os$/i.test(prev) && fem === 'as') out.push(prev.replace(/os$/i, 'as'));
      else if (/o$/i.test(prev) && fem === 'a') out.push(prev.replace(/o$/i, 'a'));
      else out.push(prev + fem);
    } else {
      out.push(part);
    }
  });
  return unique(out);
}

// ----------------------------------------------------- rok / blok / zestaw

/** „Rok 2 Blok 2” (kolumna Blok) albo kod „R2B2” (np. w nazwie zestawu „ES R2B2 – 01 …”). */
export function parseLocation(blokCell: string, notatnik: string): { rok: number | null; blokNr: number | null } {
  const rokM = /rok\s*(\d+)/i.exec(blokCell);
  const blokM = /blok\s*(\d+)/i.exec(blokCell);
  const code = /\bR(\d+)\s*B(\d+)\b/i.exec(blokCell) ?? /\bR(\d+)\s*B(\d+)\b/i.exec(notatnik);

  return {
    rok: rokM ? Number(rokM[1]) : code ? Number(code[1]) : null,
    blokNr: blokM ? Number(blokM[1]) : code ? Number(code[2]) : null,
  };
}

export const yearIdOf = (rok: number | null): string => (rok === null ? 'r-inne' : `r${rok}`);
export const blockIdOf = (rok: number | null, blokNr: number | null): string =>
  `${yearIdOf(rok)}b${blokNr === null ? '-inne' : blokNr}`;

// ------------------------------------------------------------------ id

/** cyrb53 – szybki 53-bitowy hash; kolizje przy kilku tysiącach słówek praktycznie niemożliwe. */
function cyrb53(str: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/**
 * Id słówka zależy tylko od treści (hiszpański + polski), nie od zestawu ani kolejności.
 * Dzięki temu przenoszenie wierszy i zmiana nazw zestawów nie kasuje postępu.
 * Zmiana tekstu hiszpańskiego/polskiego = nowe słówko (postęp od zera).
 */
export function wordId(es: string, pl: string): string {
  const key = `${collapse(es).toLowerCase()}|${collapse(pl).toLowerCase()}`;
  return cyrb53(key).toString(36);
}

// ---------------------------------------------------------- wiersze → Word

const norm = (s: string) => stripAccents(collapse(s).toLowerCase());

const COLUMN_ALIASES: Record<'blok' | 'notatnik' | 'es' | 'pl' | 'example' | 'source', string[]> = {
  blok: ['blok'],
  notatnik: ['notatnik', 'zestaw'],
  es: ['hiszpanski', 'es', 'spanish'],
  pl: ['polski', 'pl', 'polish'],
  example: ['przyklad', 'example'],
  source: ['plik zrodlowy', 'zrodlo', 'source'],
};
const DEFAULT_ORDER = ['blok', 'notatnik', 'es', 'pl', 'example', 'source'] as const;
type ColumnKey = (typeof DEFAULT_ORDER)[number];

function mapColumns(header: string[]): { index: Record<ColumnKey, number>; hasHeader: boolean } {
  const names = header.map(norm);
  const index = {} as Record<ColumnKey, number>;
  for (const key of DEFAULT_ORDER) {
    index[key] = names.findIndex((n) => COLUMN_ALIASES[key].includes(n)); // -1 = brak kolumny
  }
  // Nagłówek uznajemy za prawdziwy, gdy znaleźliśmy obie kolumny ze słówkami
  // (pozostałe kolumny są opcjonalne).
  if (index.es >= 0 && index.pl >= 0) return { index, hasHeader: true };

  // Brak nagłówka → zakładamy domyślną kolejność kolumn.
  DEFAULT_ORDER.forEach((key, pos) => (index[key] = pos));
  return { index, hasHeader: false };
}

/** Zamienia tabelę CSV na słówka. Rzuca błąd, gdy dane wyglądają na nieprawidłowe. */
export function rowsToWords(rows: string[][]): Word[] {
  if (rows.length === 0) return [];
  const { index, hasHeader } = mapColumns(rows[0]);
  const dataRows = hasHeader ? rows.slice(1) : rows;
  if (!hasHeader && rows[0].length < 4) {
    throw new Error('Nie rozpoznaję kolumn arkusza. Oczekiwane: Blok, Notatnik, Hiszpański, Polski, Przykład, Plik źródłowy.');
  }

  const cell = (row: string[], key: ColumnKey): string => (index[key] >= 0 ? (row[index[key]] ?? '').trim() : '');
  const seen = new Set<string>(); // duplikaty (to samo słówko w tym samym zestawie) pomijamy
  const words: Word[] = [];

  for (const row of dataRows) {
    const es = collapse(cell(row, 'es'));
    const pl = collapse(cell(row, 'pl'));
    if (!es || !pl) continue;

    const blok = cell(row, 'blok');
    const zestaw = collapse(cell(row, 'notatnik')) || 'Bez nazwy';
    const { rok, blokNr } = parseLocation(blok, zestaw);
    const yearId = yearIdOf(rok);
    const blockId = blockIdOf(rok, blokNr);
    const setId = `${blockId}|${zestaw}`;
    const id = wordId(es, pl);

    const dupKey = `${setId}|${id}`;
    if (seen.has(dupKey)) continue;
    seen.add(dupKey);

    words.push({
      id,
      rok,
      blokNr,
      blok,
      zestaw,
      yearId,
      blockId,
      setId,
      es,
      pl,
      esVariants: splitVariants(es, 'es'),
      plVariants: splitVariants(pl, 'pl'),
      example: cell(row, 'example'),
      source: cell(row, 'source'),
    });
  }
  return words;
}

/** Cały pipeline: tekst CSV → słówka. */
export function parseWords(csvText: string): Word[] {
  if (/^\s*<(!doctype|html)/i.test(csvText)) {
    throw new Error('Pod linkiem jest strona HTML, a nie CSV. Opublikuj zakładkę w formacie CSV (patrz README).');
  }
  return rowsToWords(parseCsv(csvText));
}
