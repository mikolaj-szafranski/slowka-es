/**
 * Sprawdzanie wpisanej odpowiedzi.
 *
 *  correct – zgodność z dokładnością do wielkości liter, spacji i interpunkcji
 *             (. … , ; : ! ? ¡ ¿ " ' ( ) -); akcenty muszą się zgadzać,
 *  almost  – różni się tylko akcentami/ogonkami (á é í ó ú ñ ą ę ...),
 *  wrong   – reszta.
 *
 * Oryginalny zapis z interpunkcją zostaje w `matched` i na ekranie – normalizacja
 * służy tylko do porównania.
 *
 * Każdy wariant z `accepted` jest poprawną odpowiedzią. Rodzajnik (el/la/...) jest
 * wymagany albo opcjonalny (opts.articles) – dotyczy tylko odpowiedzi po hiszpańsku.
 */
import type { Lang } from '../types';
import { collapse, leadingArticle, looseForm, punctForm, stripArticle } from './text';

export type Verdict = 'correct' | 'almost' | 'wrong';

export interface CheckOptions {
  /** Język odpowiedzi. */
  lang: Lang;
  articles: 'required' | 'optional';
}

/** Fragment poprawnej odpowiedzi; mark = znak, którego użytkownik nie wpisał poprawnie. */
export interface DiffPart {
  text: string;
  mark: boolean;
}

export interface CheckResult {
  verdict: Verdict;
  /** Wariant, do którego dopasowano odpowiedź (null przy 'wrong'). */
  matched: string | null;
  /** Tylko przy 'almost': poprawna odpowiedź z zaznaczonymi różnicami. */
  diff: DiffPart[] | null;
}

const RANK: Record<Verdict, number> = { wrong: 0, almost: 1, correct: 2 };

function judge(input: string, expected: string, opts: CheckOptions): Verdict {
  let a = punctForm(input);
  let b = punctForm(expected);
  let la = looseForm(input);
  let lb = looseForm(expected);

  if (opts.lang === 'es' && opts.articles === 'optional') {
    a = stripArticle(a);
    b = stripArticle(b);
    la = stripArticle(la);
    lb = stripArticle(lb);
  }
  if (!a || !la) return 'wrong';
  if (a === b) return 'correct';
  if (la === lb) return 'almost';
  return 'wrong';
}

/** Które znaki `expected` nie występują (w kolejności) w `given` – najdłuższy wspólny podciąg. */
export function diffExpected(expected: string, given: string): DiffPart[] {
  const e = Array.from(collapse(expected));
  const g = Array.from(collapse(given).toLowerCase());
  const n = e.length;
  const m = g.length;

  // dp[i][j] = długość LCS dla e[i..], g[j..]
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = e[i].toLowerCase() === g[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const marks: boolean[] = new Array<boolean>(n).fill(true);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (e[i].toLowerCase() === g[j]) {
      marks[i] = false;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  // Spacje nie są „błędem” – nie podświetlamy ich.
  const parts: DiffPart[] = [];
  e.forEach((ch, idx) => {
    const mark = marks[idx] && ch !== ' ';
    const last = parts[parts.length - 1];
    if (last && last.mark === mark) last.text += ch;
    else parts.push({ text: ch, mark });
  });
  return parts;
}

export function checkAnswer(input: string, accepted: readonly string[], opts: CheckOptions): CheckResult {
  let best: { verdict: Verdict; expected: string } | null = null;

  for (const expected of accepted) {
    const verdict = judge(input, expected, opts);
    if (!best || RANK[verdict] > RANK[best.verdict]) best = { verdict, expected };
    if (verdict === 'correct') break;
  }

  if (!best || best.verdict === 'wrong') return { verdict: 'wrong', matched: null, diff: null };
  if (best.verdict === 'correct') return { verdict: 'correct', matched: best.expected, diff: null };

  // „prawie dobrze” – przygotuj podświetlenie różnic.
  let given = input;
  if (opts.lang === 'es' && opts.articles === 'optional') {
    // Brak rodzajnika przy opcjonalnym rodzajniku nie jest błędem – nie zaznaczaj go.
    const art = leadingArticle(best.expected);
    if (art && !leadingArticle(input)) given = `${art} ${input}`;
  }
  return { verdict: 'almost', matched: best.expected, diff: diffExpected(best.expected, given) };
}
