import type { Direction, Lang, Word } from '../types';
import { unique } from './text';

/** Język pytania / odpowiedzi dla kierunku. */
export const promptLang = (d: Direction): Lang => (d === 'pl-es' ? 'pl' : 'es');
export const answerLang = (d: Direction): Lang => (d === 'pl-es' ? 'es' : 'pl');

/** Tekst pytania (pełny tekst z arkusza, wraz z wariantami). */
export const promptOf = (w: Word, d: Direction): string => w[promptLang(d)];

/** Tekst odpowiedzi do wyświetlenia (pełny, z wariantami). */
export const answerOf = (w: Word, d: Direction): string => w[answerLang(d)];

/** Wszystkie akceptowane odpowiedzi: każdy wariant + pełny tekst z arkusza. */
export function acceptedOf(w: Word, d: Direction): string[] {
  const lang = answerLang(d);
  const variants = lang === 'es' ? w.esVariants : w.plVariants;
  return unique([...variants, w[lang]]);
}

export const flipDirection = (d: Direction): Direction => (d === 'pl-es' ? 'es-pl' : 'pl-es');

export const directionLabel = (d: Direction): string => (d === 'pl-es' ? 'PL → ES' : 'ES → PL');

/** Klucz postępu: ten sam wyraz ma osobny postęp w każdym kierunku. */
export const progressKey = (wordId: string, d: Direction): string => `${wordId}:${d}`;
