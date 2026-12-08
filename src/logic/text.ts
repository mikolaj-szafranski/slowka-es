/**
 * Drobne funkcje do normalizacji tekstu. Bez zależności od Reacta.
 */

/** Usuwa akcenty i polskie ogonki (á→a, ñ→n, ą→a, ł→l ...). */
export function stripAccents(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L');
}

/** Przycina i zwija wielokrotne spacje. Zawsze w NFC (macOS potrafi wysłać „á” jako a + akcent). */
export function collapse(s: string): string {
  return s.normalize('NFC').replace(/\s+/g, ' ').trim();
}

/**
 * Znaki ignorowane przy porównywaniu odpowiedzi.
 * Zamieniamy je na spację, żeby „antes...ahora” i „antes ahora” znaczyły to samo.
 */
const PUNCT_RE = /[.…,;:!?¡¿"'“”„«»‘’()\u2010\u2011\u2013\u2014-]/g;

/** Usuwa interpunkcję i zwija spacje. Akcenty zostają. */
export function stripPunctuation(s: string): string {
  return collapse(s.replace(PUNCT_RE, ' '));
}

/** Forma „ścisła”: bez różnic w wielkości liter i spacjach, ale z akcentami i interpunkcją. */
export function strictForm(s: string): string {
  return collapse(s).toLowerCase();
}

/**
 * Forma do zaliczenia odpowiedzi: bez wielkości liter, interpunkcji i zbędnych spacji,
 * ale z akcentami. „antes... ahora” i „antes ahora” są tu równe; „qué” i „que” – nie.
 */
export function punctForm(s: string): string {
  return stripPunctuation(strictForm(s));
}

/** Forma „luźna”: jak punctForm, dodatkowo bez akcentów i ogonków. */
export function looseForm(s: string): string {
  return stripPunctuation(stripAccents(strictForm(s)));
}

const ARTICLE_RE = /^(el|la|los|las|un|una|unos|unas)\s+/;

/** Odcina początkowy rodzajnik (el/la/los/las/un/una...). Zakłada tekst małymi literami. */
export function stripArticle(s: string): string {
  return s.replace(ARTICLE_RE, '');
}

/** Zwraca początkowy rodzajnik (małymi literami) albo null. */
export function leadingArticle(s: string): string | null {
  const m = ARTICLE_RE.exec(s.toLowerCase());
  return m ? m[1] : null;
}

/** Mały generator liczb losowych (0..1). Podmieniany w testach na deterministyczny. */
export type Rng = () => number;

/** Tasowanie Fisher–Yates; nie zmienia tablicy wejściowej. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Deterministyczny RNG (mulberry32) – do testów. */
export function seededRng(seed: number): Rng {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bez duplikatów, z zachowaniem kolejności. */
export function unique<T>(items: readonly T[]): T[] {
  return Array.from(new Set(items));
}
