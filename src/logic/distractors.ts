/**
 * Pytanie wyboru: poprawna odpowiedź + rozpraszacze.
 *
 * Rozpraszacze bierzemy najpierw z tego samego zestawu, a gdy jest ich za mało –
 * z tego samego bloku, a na końcu z całej bazy (tiers = kolejne „kręgi”).
 */
import type { Direction, Word } from '../types';
import { answerOf } from './direction';
import { looseForm, shuffle, type Rng } from './text';

export interface Choices {
  options: string[];
  correctIndex: number;
}

/**
 * @param tiers kręgi kandydatów od najbliższego (zestaw) do najdalszego (wszystkie słówka)
 */
export function makeChoices(
  target: Word,
  tiers: readonly (readonly Word[])[],
  direction: Direction,
  count: number,
  rng: Rng = Math.random,
): Choices {
  const correct = answerOf(target, direction);
  const taken = new Set<string>([looseForm(correct)]);
  const picked: string[] = [];

  for (const tier of tiers) {
    if (picked.length >= count - 1) break;
    for (const w of shuffle(tier, rng)) {
      if (picked.length >= count - 1) break;
      if (w.id === target.id) continue;
      const text = answerOf(w, direction);
      const key = looseForm(text);
      if (taken.has(key)) continue; // identyczna odpowiedź = nie byłoby jednej poprawnej
      taken.add(key);
      picked.push(text);
    }
  }

  const options = shuffle([correct, ...picked], rng);
  return { options, correctIndex: options.indexOf(correct) };
}
