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

const ARTICLES = ['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas'] as const;
const ARTICLE_ALT = ARTICLES.join('|');

/** Słowa funkcyjne – sam taki ogon z dłuższego wyrażenia nie jest odpowiedzią. */
const FUNCTION_WORDS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'lo', 'al', 'del',
  'de', 'a', 'en', 'con', 'por', 'para', 'sin', 'sobre', 'entre', 'hacia', 'hasta', 'desde', 'contra',
  'y', 'o', 'u', 'e', 'ni', 'que', 'si', 'pero', 'porque', 'como', 'cuando',
  'mal', 'bien',
  'i', 'w', 'we', 'z', 'ze', 'do', 'od', 'na', 'po', 'za', 'przed', 'przez', 'dla', 'bez', 'ku',
  'czy', 'się', 'nie', 'to', 'te', 'ta', 'ten', 'ci', 'tu',
]);

const PREPOSITIONS = new Set([
  'de', 'a', 'en', 'con', 'por', 'para', 'sin', 'sobre', 'entre',
  'na', 'w', 'we', 'z', 'ze', 'do', 'od', 'po', 'za', 'przed', 'przez', 'dla', 'bez',
]);

const IRREGULAR_INFINITIVES = new Set([
  'ser', 'ir', 'ver', 'dar', 'haber', 'hacer', 'decir', 'poder', 'querer', 'saber',
  'poner', 'venir', 'salir', 'traer', 'tener', 'oír', 'oir', 'huir',
]);

/** Rdzeń tokenu: bez interpunkcji na brzegach, małymi literami. */
function coreTok(tok: string): string {
  return tok.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
}

function tokenize(s: string): string[] {
  return s.split(/\s+/).filter(Boolean);
}

function joinWords(words: readonly string[]): string {
  return collapse(words.join(' '));
}

function isFunc(tok: string): boolean {
  const c = coreTok(tok);
  return !c || FUNCTION_WORDS.has(c);
}

function isArticle(tok: string): boolean {
  return (ARTICLES as readonly string[]).includes(coreTok(tok));
}

function isCapital(tok: string): boolean {
  const t = tok.replace(/^[¿¡"'“„«]+/u, '');
  return /^\p{Lu}/u.test(t);
}

function isInfinitive(tok: string): boolean {
  const c = coreTok(tok);
  if (!c || FUNCTION_WORDS.has(c)) return false;
  return IRREGULAR_INFINITIVES.has(c) || /(?:ar|er|ir|ć)$/i.test(c);
}

/** Dzieli po separatorze poza nawiasami. */
function splitDelim(s: string, sep: ';' | ',' | '/'): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const c of s) {
    if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    if (c === sep && depth === 0) {
      parts.push(cur);
      cur = '';
    } else {
      cur += c;
    }
  }
  parts.push(cur);
  return parts.map((p) => collapse(p)).filter(Boolean);
}

/** Tekst bez grup w nawiasach – do sprawdzenia, czy segment to jedno słowo. */
function withoutParens(s: string): string {
  return collapse(s.replace(/\([^)]*\)/g, ''));
}

/**
 * Przecinek jest separatorem tylko wtedy, gdy każdy kawałek (po odcięciu nawiasów)
 * jest pojedynczym słowem. W przeciwnym razie null – przecinek zostaje w zdaniu.
 */
function splitCommaIfSafe(s: string): string[] | null {
  if (!s.includes(',')) return null;
  const parts = splitDelim(s, ',');
  if (parts.length < 2) return null;
  const safe = parts.every((p) => {
    const bare = withoutParens(p);
    return bare.length > 0 && !/\s/.test(bare);
  });
  return safe ? parts : null;
}

/** Końcówka rodzaju/liczby doklejana ukośnikiem: amigo/a, niños/as, bladym/ą, blondyn/ka. */
function applyEnding(stem: string, ending: string): string {
  const e = ending.toLowerCase();
  if (e === 'a') {
    if (/[oóy]$/i.test(stem)) return stem.slice(0, -1) + 'a';
    return stem + 'a';
  }
  if (e === 'as') {
    if (/os$/i.test(stem)) return stem.slice(0, -2) + 'as';
    if (/o$/i.test(stem)) return stem.slice(0, -1) + 'as';
    return stem + 'as';
  }
  if (e === 'os') {
    if (/[oa]$/i.test(stem)) return stem.slice(0, -1) + 'os';
    return stem + 'os';
  }
  if (e === 'ą') {
    if (/ym$/i.test(stem)) return stem.slice(0, -2) + 'ą';
    if (/y$/i.test(stem)) return stem.slice(0, -1) + 'ą';
    return stem + 'ą';
  }
  if (e === 'e') {
    if (/e$/i.test(stem)) return stem;
    return stem + 'e';
  }
  if (e === 'ka') return stem + 'ka';
  return stem + e;
}

/** „policjant(ka)”, „warzywo(a)”, „owoc(e)” → forma podstawowa i z końcówką. */
function expandSuffixParens(text: string): string[] {
  const re = /(\p{L}+)\((ka|as|os|ą|e|a)\)/giu;
  const matches = [...text.matchAll(re)];
  if (matches.length === 0) return [text];

  let acc = [''];
  let last = 0;
  for (const m of matches) {
    const idx = m.index ?? 0;
    const prefix = text.slice(last, idx);
    const stem = m[1];
    const forms = unique([stem, applyEnding(stem, m[2])]);
    acc = acc.flatMap((base) => forms.map((f) => base + prefix + f));
    last = idx + m[0].length;
  }
  const tail = text.slice(last);
  return unique(acc.map((s) => collapse(s + tail)));
}

/**
 * Nawias ze spacją przed nim to dopisek opcjonalny: „(cerca)”, „(rano)”, „(narodowość)”.
 * Zwraca wersję bez dopisku i wersję z nawiasem (żeby dało się go pominąć).
 * Samo wpisanie słowa z nawiasu i tak pasuje, bo porównanie ignoruje nawiasy.
 * Nawias na początku („(él/ella) habla”) zostaje, bo to nie dopisek.
 */
function expandGlossParens(text: string): string[] {
  if (!/\s+\([^)]*\)/.test(text)) return [text];
  const without = collapse(text.replace(/\s+\([^)]*\)/g, ''));
  return unique([without, collapse(text)].filter(Boolean));
}

function expandParens(text: string): string[] {
  return unique(expandSuffixParens(text).flatMap(expandGlossParens));
}

/** „el/la”, „un/una” bez spacji wokół ukośnika – w dowolnym miejscu zdania. */
function expandArticles(text: string): string[] {
  const re = new RegExp(
    `(^|[^\\p{L}/])((?:${ARTICLE_ALT})(?:/(?:${ARTICLE_ALT}))+)(?=$|[^\\p{L}/])`,
    'giu',
  );
  const matches = [...text.matchAll(re)];
  if (matches.length === 0) return [text];

  let acc = [''];
  let last = 0;
  for (const m of matches) {
    const idx = m.index ?? 0;
    const prefix = text.slice(last, idx) + m[1];
    const arts = m[2].split('/');
    acc = acc.flatMap((base) => arts.map((a) => base + prefix + a));
    last = idx + m[0].length;
  }
  const tail = text.slice(last);
  return unique(acc.map((s) => collapse(s + tail)));
}

/** „amigo/a”, „estar situado/a en”, „tanto/a/os/as… como”, „bladym/ą”. */
function expandMorph(text: string): string[] {
  const re = /(\p{L}+)((?:\/(?:ka|as|os|ą|e|a))+)(?=$|[\s.…,;:!?¿¡)"'])/giu;
  const matches = [...text.matchAll(re)];
  if (matches.length === 0) return [text];

  let acc = [''];
  let last = 0;
  for (const m of matches) {
    const idx = m.index ?? 0;
    const prefix = text.slice(last, idx);
    const stem = m[1];
    const endings = m[2].slice(1).split('/');
    const forms = unique([stem, ...endings.map((e) => applyEnding(stem, e))]);
    acc = acc.flatMap((base) => forms.map((f) => base + prefix + f));
    last = idx + m[0].length;
  }
  const tail = text.slice(last);
  return unique(acc.map((s) => collapse(s + tail)));
}

function commonEdge(ws: string[][], fromEnd: boolean): number {
  const min = Math.min(...ws.map((w) => w.length));
  let n = 0;
  while (n < min) {
    const ref = coreTok(fromEnd ? ws[0][ws[0].length - 1 - n] : ws[0][n]);
    if (!ws.every((w) => coreTok(fromEnd ? w[w.length - 1 - n] : w[n]) === ref)) break;
    n++;
  }
  return n;
}

/** Równa liczba słów: pełne alternatywy albo ramka „en esa / aquella época”. */
function expandEqual(parts: string[], ws: string[][]): string[] {
  const plain = parts.map(collapse);
  const n = ws[0].length;
  if (n === 1) return plain;
  if (ws.every((w) => isArticle(w[0]))) return plain;
  if (ws.every((w) => isInfinitive(w[0]))) return plain;
  if (parts.some((p) => p.includes(','))) return plain;
  if (ws.every((w) => isCapital(w[0]))) return plain;
  if (commonEdge(ws, false) > 0 || commonEdge(ws, true) > 0) return plain;
  if (ws.length !== 2 || n < 2) return plain;

  const [L, R] = ws;
  let p = 0;
  while (p < n - 1 && isFunc(L[p])) p++;
  if (p === 0 && isInfinitive(L[0]) && !isInfinitive(R[0]) && !isArticle(R[0])) p = n - 1;
  if (p === 0 || isFunc(R[0]) || isArticle(R[0])) return plain;
  const suffix = R.slice(1);
  if (suffix.length === 0 || L.slice(p).length !== 1) return plain;
  const prefix = L.slice(0, p);
  return [joinWords([...prefix, ...L.slice(p), ...suffix]), joinWords([...prefix, R[0], ...suffix])];
}

/** Krótszy człon siedzi w dłuższym („lubić” w „nie lubić kogoś”) – doklejamy ogon. */
function tryLexical(ws: string[][]): string[] | null {
  const maxLen = Math.max(...ws.map((w) => w.length));
  const longs = ws.filter((w) => w.length === maxLen);
  if (longs.length !== 1 || maxLen < 2) return null;
  const host = longs[0];
  const out: string[][] = [];
  for (const w of ws) {
    if (w === host) {
      out.push(w);
      continue;
    }
    if (w.length === 0 || w.length >= host.length) return null;
    let at = -1;
    for (let i = 0; i <= host.length - w.length; i++) {
      if (w.every((t, k) => coreTok(t) === coreTok(host[i + k]))) {
        at = i;
        break;
      }
    }
    // Dopasowanie od początku to zwykły przedrostek – niech zajmie się tym ogólna reguła.
    if (at <= 0) return null;
    out.push([...w, ...host.slice(at + w.length)]);
  }
  return out.map(joinWords);
}

/**
 * Ukośnik między słowami funkcyjnymi: „caer bien / mal a tu profesor”, „trabajar de / como”.
 * Wspólny przedrostek zostaje z lewej, wspólny przyrostek z prawej.
 */
function tryFuncBoundary(ws: string[][]): string[] | null {
  if (ws.length !== 2) return null;
  const [L, R] = ws;
  if (L.length === 0 || R.length === 0) return null;
  if (!isFunc(L[L.length - 1]) || !isFunc(R[0])) return null;
  const prefix = L.slice(0, -1);
  const suffix = R.slice(1);
  if (prefix.length === 0 && suffix.length === 0) return null;
  return [joinWords([...prefix, L[L.length - 1], ...suffix]), joinWords([...prefix, R[0], ...suffix])];
}

function sameEnding(a: string, b: string): boolean {
  const x = coreTok(a);
  const y = coreTok(b);
  return x.length >= 2 && y.length >= 2 && x.slice(-2) === y.slice(-2);
}

/**
 * Różna liczba słów: krótszy człon wchodzi w kontekst dłuższego
 * (wspólny przedrostek z pierwszego kawałka, przyrostek z ostatniego).
 * Nazwy własne i dwa pełne wyrażenia zostawiamy osobno.
 */
function expandUnequal(ws: string[][]): string[] | null {
  const altLen = Math.min(...ws.map((w) => w.length));
  if (altLen < 1) return null;
  const first = ws[0];
  const last = ws[ws.length - 1];
  const p = first.length - altLen;
  const s = last.length - altLen;
  if (p < 0 || s < 0) return null;

  const alts: string[][] = [];
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i];
    let alt: string[];
    if (i === 0 && i === ws.length - 1) alt = s ? w.slice(p, w.length - s) : w.slice(p);
    else if (i === 0) alt = w.slice(p);
    else if (i === ws.length - 1) alt = s ? w.slice(0, w.length - s) : w.slice();
    else alt = w.slice();
    if (alt.length === 0) return null;
    alts.push(alt);
  }

  const prefix = first.slice(0, p);
  const suffix = s ? last.slice(last.length - s) : [];

  // „Holanda / Países Bajos”, „orzechy / suszone owoce” – dłuższy człon to całość, nie ogon.
  if (p === 0 && s > 0 && suffix.every((t) => !isFunc(t))) {
    const short = first;
    const longHead = last[0];
    const bothVerbs = short.length === 1 && isInfinitive(short[0]) && isInfinitive(longHead);
    if (!bothVerbs) return null;
  }
  if (s === 0 && p > 0 && last.length === altLen && isCapital(last[0]) && prefix.every((t) => !isFunc(t))) {
    return null;
  }
  // „w Wielkim Tygodniu / na Wielkanoc” – dwa pełne wyrażenia przyimkowe.
  if (
    prefix.length <= 1 &&
    last.length >= 2 &&
    isFunc(last[0]) &&
    isFunc(first[0]) &&
    prefix.every((t) => isFunc(t))
  ) {
    return null;
  }
  // „dziś w nocy / wieczorem” vs „jazda na łyżwach / rolkach”:
  // przyimek na końcu przedrostka zostaje tylko, gdy zamiennik ma podobną końcówkę.
  if (prefix.length > 1 && isFunc(prefix[prefix.length - 1]) && PREPOSITIONS.has(coreTok(prefix[prefix.length - 1]))) {
    const replaced = first[first.length - 1];
    const singles = alts.filter((a) => a.length === 1);
    if (singles.length > 0 && singles.some((a) => !sameEnding(replaced, a[0]))) return null;
  }

  return alts.map((alt) => joinWords([...prefix, ...alt, ...suffix]));
}

/** Po rozbiciu ukośnika jeszcze raz tniemy bezpieczne listy przecinkowe. */
function postProcessCommas(parts: string[]): string[] {
  const out: string[] = [];
  for (const p of parts) {
    const bits = splitCommaIfSafe(p);
    if (!bits) out.push(p);
    else out.push(...bits.flatMap((b) => expandParens(b)));
  }
  return out;
}

function expandSlashParts(parts: string[]): string[] {
  const ws = parts.map(tokenize);
  if (ws.some((w) => w.length === 0)) return parts.map(collapse);
  if (ws.every((w) => w.length === ws[0].length)) return expandEqual(parts, ws);
  return tryLexical(ws) ?? tryFuncBoundary(ws) ?? expandUnequal(ws) ?? parts.map(collapse);
}

function expandPiece(text: string, lang: 'es' | 'pl'): string[] {
  const bases = expandParens(text);
  const out: string[] = [];
  for (const base of bases) {
    const withArticles = lang === 'es' ? expandArticles(base) : [base];
    for (const art of withArticles) {
      for (const morphed of expandMorph(art)) {
        const parts = splitDelim(morphed, '/');
        if (parts.length < 2) out.push(collapse(morphed));
        else out.push(...postProcessCommas(expandSlashParts(parts)));
      }
    }
  }
  return out;
}

/**
 * Odrzuca urwany ogon: pojedyncze słowo funkcyjne albo jednoliterową końcówkę,
 * jeśli obok jest dłuższy wariant, który to słowo zawiera.
 * Pełnego zapisu z arkusza nie traktujemy jako takiego wariantu.
 */
function dropBareFragments(original: string, variants: string[]): string[] {
  const longer = variants.filter((v) => v !== original && tokenize(v).length >= 2);
  return variants.filter((v) => {
    if (v === original) return true;
    const ws = tokenize(v);
    if (ws.length !== 1) return true;
    const tok = coreTok(ws[0]);
    if (!tok) return false;
    if (tok.length === 1 && longer.length > 0) return false;
    if (!FUNCTION_WORDS.has(tok)) return true;
    return !longer.some((l) => tokenize(l).some((w) => coreTok(w) === tok));
  });
}

/**
 * Rozbija pole z arkusza na poprawne warianty odpowiedzi.
 * Zawsze zostawia też pełny zapis (ostatni element, gdy różni się od reszty).
 *
 *  - „dawniej/kiedyś”                         → dawniej | kiedyś
 *  - „dobry wieczór; dobranoc”                → każde znaczenie osobno
 *  - „mój, moja”, „policjant(ka)”             → każda forma; przecinek tylko między pojedynczymi słowami
 *  - „el/la estudiante”, „amigo/a”            → odmiana rodzajowa
 *  - „caer bien / mal”, „en esa / aquella época” → krótszy człon dostaje kontekst dłuższego
 *  - „(cerca)”                                → dopisek opcjonalny
 */
export function splitVariants(raw: string, lang: 'es' | 'pl'): string[] {
  const text = collapse(raw);
  if (!text) return [];

  const out: string[] = [];
  for (const meaning of splitDelim(text, ';')) {
    const comma = splitCommaIfSafe(meaning);
    const pieces = comma ?? [meaning];
    for (const piece of pieces) out.push(...expandPiece(piece, lang));
  }
  out.push(text);
  return dropBareFragments(text, unique(out.map(collapse).filter(Boolean)));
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
