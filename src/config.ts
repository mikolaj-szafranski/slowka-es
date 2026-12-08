/**
 * JEDYNY plik konfiguracyjny aplikacji.
 *
 * Najważniejsze: SHEET_CSV_URL – link do arkusza opublikowanego jako CSV.
 * Jak go zdobyć – patrz README.md, sekcja „Jak podpiąć arkusz”.
 */

/**
 * Link do zakładki „Wszystko” opublikowanej jako CSV
 * (Plik → Udostępnij → Opublikuj w internecie → zakładka „Wszystko” → format CSV).
 * Wygląda mniej więcej tak:
 *   https://docs.google.com/spreadsheets/d/e/XXXX/pub?gid=0&single=true&output=csv
 *
 * Gdy jest pusty (''), aplikacja używa wbudowanych danych przykładowych (src/data/sample.csv).
 */
export const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ_K0Ng04sx9BLprL_i54dCHYZ2JgeUxQtn8sQmfXwQ23e3E4ruZfgeOlfVdQI36ClhZIi8yUEfPF0r/pub?gid=738692272&single=true&output=csv';

/** Ile słówek w jednej rundzie trybu Learn. */
export const ROUND_SIZE = 7;

/** Ile opcji w pytaniu wyboru (1 poprawna + reszta rozpraszaczy). */
export const CHOICE_COUNT = 4;

/**
 * Czy odpowiedź „prawie dobrze” (np. brak akcentu) liczy się jako poprawna w postępie?
 * true  → słówko idzie dalej, ale pokazujemy podświetloną różnicę.
 * false → liczy się jako błąd (użytkownik może kliknąć „Miałem rację”).
 */
export const ALMOST_COUNTS_AS_CORRECT = true;

/** Po ilu ms po poprawnej odpowiedzi automatycznie przechodzimy dalej (Learn). */
export const AUTO_ADVANCE_MS = 700;

/** Limit czasu pobierania arkusza. Po jego przekroczeniu używamy cache. */
export const FETCH_TIMEOUT_MS = 10_000;

/** Przedrostek kluczy w localStorage (żeby nie mieszać z innymi aplikacjami na tej samej domenie). */
export const STORAGE_PREFIX = 'slowka-es:';
