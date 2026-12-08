/**
 * Wspólne typy aplikacji. Jeśli dodajesz nowe pole do danych – zacznij tutaj.
 */

/** Język słówka. */
export type Lang = 'es' | 'pl';

/**
 * Kierunek nauki = (język pytania)-(język odpowiedzi).
 * Domyślnie 'pl-es': pytanie po polsku, odpowiedź po hiszpańsku.
 */
export type Direction = 'pl-es' | 'es-pl';

/** Jedno słówko (jeden wiersz arkusza). Tworzone w data/parse.ts. */
export interface Word {
  /** Stabilny identyfikator = hash z (hiszpański + polski). Nie zależy od zestawu ani kolejności wierszy. */
  id: string;
  /** Numer roku i bloku wyciągnięty z arkusza (null = nie udało się ustalić → grupa „Inne”). */
  rok: number | null;
  blokNr: number | null;
  /** Surowa wartość z kolumny „Blok”, np. „Rok 2 Blok 2”. */
  blok: string;
  /** Nazwa zestawu (kolumna „Notatnik”). */
  zestaw: string;
  /** Identyfikatory węzłów drzewa, do którego należy słówko (patrz data/tree.ts). */
  yearId: string;
  blockId: string;
  setId: string;
  /** Tekst tak, jak jest w arkuszu (może zawierać warianty rozdzielone „/”). */
  es: string;
  pl: string;
  /** Każdy wariant jest poprawną odpowiedzią. */
  esVariants: string[];
  plVariants: string[];
  example: string;
  source: string;
}
