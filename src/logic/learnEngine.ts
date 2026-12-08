/**
 * Silnik jednej rundy trybu Learn – czysta maszyna stanów, bez Reacta i bez localStorage.
 *
 * Zasady (jak w Quizlecie):
 *  1. Runda = kilka słówek (domyślnie 7). Każde zaczyna od testu wyboru ('choice').
 *  2. Poprawny wybór → słówko wraca w kolejce później jako wpisywanie ('typing').
 *  3. Poprawne wpisanie → słówko zaliczone w tej rundzie (wypada z kolejki).
 *  4. Błąd (na dowolnym etapie) → słówko wraca do etapu 'choice' i pojawia się
 *     ponownie po kilku innych kartach. Runda kończy się dopiero, gdy kolejka jest pusta.
 *
 * Zapis postępu (stage new/learning/mastered) robi warstwa wyżej, na podstawie odpowiedzi.
 */

export type Step = 'choice' | 'typing';

export interface RoundItem {
  wordId: string;
  step: Step;
  /** Ile razy w tej rundzie odpowiedziano źle. */
  misses: number;
}

export interface RoundResult {
  wordId: string;
  misses: number;
}

export interface Round {
  /** Kolejka kart; głowa (indeks 0) to bieżąca karta. */
  queue: RoundItem[];
  /** Słówka już zaliczone w tej rundzie. */
  done: RoundResult[];
  total: number;
  /** Liczba udzielonych odpowiedzi – unikalny numer kolejnej karty (do kluczy w React). */
  asked: number;
}

/** Po ilu innych kartach wróci słówko po poprawnym wyborze (przejście do wpisywania). */
export const GAP_AFTER_CORRECT_CHOICE = 3;
/** Po ilu innych kartach wróci słówko po błędzie. */
export const GAP_AFTER_MISS = 2;

export function startRound(wordIds: readonly string[]): Round {
  return {
    queue: wordIds.map((wordId) => ({ wordId, step: 'choice', misses: 0 })),
    done: [],
    total: wordIds.length,
    asked: 0,
  };
}

export const currentItem = (r: Round): RoundItem | null => r.queue[0] ?? null;
export const isRoundDone = (r: Round): boolean => r.queue.length === 0;

/** Wstawia kartę po `gap` innych kartach (albo na koniec, gdy kolejka jest krótsza). */
function reinsert(queue: RoundItem[], item: RoundItem, gap: number): RoundItem[] {
  const pos = Math.min(queue.length, gap);
  return [...queue.slice(0, pos), item, ...queue.slice(pos)];
}

/** Rejestruje odpowiedź na bieżącą kartę i zwraca nowy stan rundy (nie zmienia starego). */
export function answerCurrent(round: Round, correct: boolean): Round {
  const [head, ...rest] = round.queue;
  if (!head) return round;
  const asked = round.asked + 1;

  if (!correct) {
    const retry: RoundItem = { wordId: head.wordId, step: 'choice', misses: head.misses + 1 };
    return { ...round, asked, queue: reinsert(rest, retry, GAP_AFTER_MISS) };
  }

  if (head.step === 'choice') {
    const next: RoundItem = { ...head, step: 'typing' };
    return { ...round, asked, queue: reinsert(rest, next, GAP_AFTER_CORRECT_CHOICE) };
  }

  return {
    ...round,
    asked,
    queue: rest,
    done: [...round.done, { wordId: head.wordId, misses: head.misses }],
  };
}

export interface RoundSummary {
  total: number;
  /** Słówka zaliczone bez żadnego błędu. */
  flawless: number;
  /** Słówka, przy których pojawiły się błędy (najtrudniejsze na górze). */
  struggled: RoundResult[];
}

export function summarizeRound(round: Round): RoundSummary {
  const struggled = round.done.filter((r) => r.misses > 0).sort((a, b) => b.misses - a.misses);
  return { total: round.total, flawless: round.done.length - struggled.length, struggled };
}
