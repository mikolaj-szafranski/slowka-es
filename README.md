# Słówka ES

Darmowa aplikacja webowa do nauki słówek hiszpańskich w stylu Quizleta. Bez backendu i bez logowania:
słówka pobiera z Twojego Google Arkusza, a postęp zapisuje w przeglądarce.

- **Learn** – rundy po 7 słówek: najpierw wybór z 4 opcji, potem wpisywanie. Błąd = słówko wraca w tej samej rundzie.
- **Fiszki** – obracanie (kliknięcie lub spacja), „Umiem / Nie umiem”, tasowanie, filtr „tylko nieopanowane”.
- **Test** – losowe pytania (wybór + wpisywanie) z wybranych zestawów, wynik w %.
- Ekran główny z drzewem **Rok → Blok → Zestaw**, postępem i zaznaczaniem wielu zestawów naraz.
- Mobile-first, ciemny motyw, PWA (dodasz do ekranu głównego, działa offline), skróty klawiszowe na komputerze.

## Szybki start (lokalnie)

Potrzebujesz Node.js 22 lub nowszego.

```bash
npm install
npm run dev        # http://localhost:5173
```

Bez linku do arkusza aplikacja pokazuje wbudowane dane przykładowe (`src/data/sample.csv`).

| Komenda | Co robi |
| --- | --- |
| `npm run dev` | serwer deweloperski |
| `npm test` | testy jednostkowe (Vitest) |
| `npm run typecheck` | sprawdzenie typów |
| `npm run build` | build produkcyjny do `dist/` (z typecheckiem) |
| `npm run preview` | podgląd zbudowanej wersji, razem z service workerem |

## Jak podpiąć arkusz (zmiana linku)

1. W Google Arkuszu: **Plik → Udostępnij → Opublikuj w internecie**.
2. Wybierz zakładkę **„Wszystko”** (nie „Cały dokument”) i format **„Wartości rozdzielane przecinkami (.csv)”**, kliknij **Opublikuj**.
3. Skopiuj link. Wygląda tak: `https://docs.google.com/spreadsheets/d/e/XXXX/pub?gid=0&single=true&output=csv`
4. Wklej go w `src/config.ts`:
   ```ts
   export const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/XXXX/pub?gid=0&single=true&output=csv';
   ```
5. Zrób commit i push – strona zaktualizuje się sama.

Link nie daje nikomu dostępu do edycji, ale każdy, kto go zna, może przeczytać opublikowaną zakładkę. Dlatego link jest jedyną
„daną” w kodzie, a samych słówek w repo nie ma. Jeśli repo jest publiczne, to link też będzie publiczny – publikuj w arkuszu tylko zakładkę „Wszystko”.

### Format arkusza

Kolumny (liczą się nagłówki, kolejność może być inna; bez nagłówka przyjmuję poniższą kolejność):

| Blok | Notatnik | Hiszpański | Polski | Przykład | Plik źródłowy |
| --- | --- | --- | --- | --- | --- |
| Rok 2 Blok 2 | ES R2B2 – 01 Dawniej i dziś | antes | dawniej/kiedyś | Antes vivíamos en un pueblo pequeño. | … |

- **Dodawanie słówek = dopisanie wierszy w arkuszu.** Kod się nie zmienia. Drzewo buduje się samo.
- **Rok i blok** czytam z kolumny „Blok” (`Rok 2 Blok 2`). Gdy jest pusta lub nie pasuje, próbuję kodu z nazwy zestawu
  (`ES R2B2 – …` → Rok 2, Blok 2). Gdy i to zawiedzie, zestaw trafia do grupy „Inne”.
- **Warianty** rozdzielone `/` są traktowane jako osobne poprawne odpowiedzi: `dawniej/kiedyś`.
  Rozumiem też skróty: `el/la turista` → `el turista`, `la turista`; `amigo/a` → `amigo`, `amiga`. Slash w nawiasie nie dzieli: `(él/ella) habla`.
- Wiersze bez hiszpańskiego lub polskiego tekstu są pomijane. Ten sam wiersz dwa razy w jednym zestawie liczy się raz.
- Google odświeża opublikowany CSV z opóźnieniem (zwykle kilka minut).

### Jak aplikacja ładuje dane

Przy starcie pokazuje od razu dane z pamięci podręcznej (localStorage), więc działa też offline, a w tle pobiera świeży CSV.
Gdy pobranie się uda, nowe dane zastępują stare. Gdy nie, zostają stare i pojawia się komunikat. Przycisk „Odśwież” jest na ekranie głównym i w ustawieniach.
Pierwsze uruchomienie (bez cache) wymaga internetu.

## Zasady sprawdzania odpowiedzi (wpisywanie)

- Wielkość liter i spacje na końcach są ignorowane. Każdy wariant jest poprawny.
- Brak akcentu lub ogonka (á é í ó ú ñ, a po polsku ą ę ś ł…), brak `¿ ¡` albo końcowej interpunkcji = **„prawie dobrze”**:
  pokazuję poprawną formę z podświetloną różnicą. Domyślnie to zalicza słówko (zmiana: `ALMOST_COUNTS_AS_CORRECT` w `src/config.ts`).
- Przy błędnej odpowiedzi jest przycisk **„Miałem rację”**, który zalicza ją mimo wszystko.
- **Rodzajniki** (el/la/los/las): w Ustawieniach wybierasz „wymagane” albo „opcjonalne”.
- Pod polem są przyciski ze znakami `á é í ó ú ü ñ ¿ ¡`, więc nie trzeba szukać ich na klawiaturze telefonu.

## Skróty klawiszowe (komputer)

| Gdzie | Klawisz | Działanie |
| --- | --- | --- |
| Learn / Test | `Enter` | sprawdź / dalej |
| Pytanie wyboru | `1`–`4` | wybór odpowiedzi |
| Fiszki | `Spacja` lub `Enter` | obróć |
| Fiszki | `→` / `←` | Umiem / Nie umiem |

## Postęp nauki

- Zapisywany w `localStorage` osobno dla **każdego słówka i kierunku** (PL→ES i ES→PL liczą się niezależnie):
  liczba poprawnych i błędnych, etap (`new` / `learning` / `mastered`) i data ostatniej nauki.
- **Opanowane** = poprawnie wpisana odpowiedź. Błąd cofa opanowane słówko do „w trakcie”. Poprawny wybór lub „Umiem” na fiszce daje „w trakcie”, ale nie „opanowane”.
- Ustawienia → **Eksportuj / Importuj** (plik JSON). Import może połączyć postęp z obecnym (nowszy wpis wygrywa) albo go zastąpić.
  To też sposób na przeniesienie postępu między telefonem a laptopem, dopóki nie ma synchronizacji.
- Id słówka to hash z tekstu hiszpańskiego i polskiego. Przenoszenie wierszy i zmiana nazw zestawów nie kasuje postępu,
  ale **poprawienie literówki w słówku** zaczyna jego postęp od zera.

## Struktura projektu

```
src/
  config.ts              ← JEDYNY plik konfiguracyjny: link do arkusza, rozmiar rundy…
  types.ts               ← typy: Word, Direction
  data/
    parse.ts             ← CSV → słówka (warianty, rok/blok, stabilne id)
    tree.ts              ← słówka → drzewo Rok → Blok → Zestaw
    useWords.ts          ← pobieranie z arkusza + cache offline
    sample.csv           ← dane przykładowe (gdy SHEET_CSV_URL jest pusty)
  logic/                 ← czyste funkcje, bez Reacta, pokryte testami
    checkAnswer.ts       ← sprawdzanie wpisanej odpowiedzi, „prawie dobrze”, diff
    learnEngine.ts       ← maszyna stanów rundy Learn
    distractors.ts       ← złe opcje w pytaniu wyboru (zestaw → blok → wszystko)
    progress.ts          ← model postępu, applyAnswer, mergeProgress
    pool.ts              ← dobór słówek do rundy
    direction.ts         ← kierunek PL→ES / ES→PL
  storage/               ← localStorage: postęp, ustawienia, eksport/import
  modes/                 ← tryby nauki (learn, flashcards, test) + registry.ts
  ui/                    ← ekran główny, ustawienia, wspólne komponenty pytań
  styles.css             ← wszystkie style (zmienne kolorów na górze)
```

### Model danych

`Word`: `id`, `rok`, `blokNr`, `zestaw`, `es`/`pl` (tekst z arkusza) oraz `esVariants`/`plVariants` (każdy wariant to poprawna odpowiedź),
`example`, `source`. Postęp: `Record<"wordId:kierunek", { correct, wrong, stage, lastSeen }>`.

### Jak działa runda Learn

Czysta logika jest w `src/logic/learnEngine.ts` (testy w `src/logic/logic.test.ts`):

1. Do rundy trafia 7 słówek: najpierw „w trakcie” (najtrudniejsze pierwsze), potem nowe. Opanowane są pomijane.
2. Każde słówko zaczyna od pytania wyboru (4 opcje, rozpraszacze z tego samego zestawu, a gdy ich brak – z bloku i z całej bazy).
3. Poprawny wybór → słówko wraca po 3 innych kartach jako wpisywanie. Poprawne wpisanie → zaliczone w rundzie.
4. Błąd → pokazuję poprawną odpowiedź i przykład, a słówko wraca do wyboru po 2 innych kartach. Runda kończy się, gdy wszystkie są zaliczone.
5. Po rundzie jest podsumowanie (ile bez błędu, które słówka sprawiły kłopot).

## Jak dodać nowy tryb nauki

1. Utwórz `src/modes/<nazwa>/<Nazwa>Mode.tsx` z komponentem przyjmującym `ModeProps` (`src/modes/types.ts`):
   dostajesz `words` (wybrane słówka), `allWords`, `direction`, `articles` i `onExit`.
2. Postęp zapisuj przez `useProgress().record(wordId, direction, 'choice' | 'typing' | 'flip', czyPoprawnie)`.
   Gotowe elementy: `ChoiceQuestion`, `TypingQuestion`, `AnswerReveal`, `StageBar` w `src/ui/`; sprawdzanie odpowiedzi: `checkAnswer`.
3. Dodaj wpis w `src/modes/registry.ts`. Przycisk na ekranie głównym pojawi się sam.

## Deploy (GitHub Pages, automatycznie po pushu)

1. Utwórz **publiczne** repo na GitHubie i wypchnij kod:
   ```bash
   git init -b main
   git add .
   git commit -m "Pierwsza wersja"
   git remote add origin https://github.com/<twoj-login>/<nazwa-repo>.git
   git push -u origin main
   ```
2. W repo: **Settings → Pages → Build and deployment → Source: GitHub Actions** (jednorazowo).
3. Gotowe. Każdy push do `main` uruchamia `.github/workflows/deploy.yml`: testy → build → publikacja.
   Adres: `https://<twoj-login>.github.io/<nazwa-repo>/`. Aplikacja używa ścieżek względnych, więc nazwa repo nie ma znaczenia.
4. Na telefonie otwórz adres i wybierz „Dodaj do ekranu głównego” (Chrome/Safari). Wtedy działa jak zwykła aplikacja, także offline.

**Alternatywa – Vercel:** zaimportuj repo na vercel.com (framework Vite wykrywa się sam, build `npm run build`, katalog `dist`).
Auto-deploy po pushu działa tak samo, a Vercel obsługuje też repozytoria prywatne.

### Praca z asystentem AI

Zmiany idą zwykłymi commitami do `main`, a deploy robi się sam. Gdy testy lub build nie przejdą, nic się nie opublikuje.
Instrukcja dla asystenta jest w `AGENTS.md`. Słówka dopisuje on w arkuszu, nie w kodzie.

## Rozwój: na co projekt jest przygotowany

- **Powtórki rozłożone w czasie (spaced repetition):** `lastSeen` i liczniki są już zapisywane. Dodaj pola (np. `box`, `due`) do `ProgressEntry`
  w `src/logic/progress.ts`, rozbuduj `applyAnswer` i napisz nowy tryb „Powtórki” (patrz „Jak dodać nowy tryb”), który wybiera słówka z `due <= teraz`.
  Stare zapisy bez nowych pól wystarczy traktować jako „do powtórki od razu”.
- **Czasowniki (zakładka „Czasowniki”):** dane ładuje `src/data/useWords.ts` z jednego linku. Dodaj drugi link w `config.ts`, osobny parser
  (np. `data/parseVerbs.ts`) i tryb odmiany czasowników w `src/modes/`. Pytania `ChoiceQuestion`/`TypingQuestion` są niezależne od typu danych.
- **Synchronizacja postępu między urządzeniami:** zapis idzie przez interfejs `ProgressStore` (`src/storage/progressStore.ts`).
  Napisz drugą implementację (np. do prywatnego Gista lub pliku na Dysku Google) i przekaż ją do `<ProgressProvider store={…}>` w `main.tsx`.
  Łączenie konfliktów już jest: `mergeProgress` wybiera nowszy wpis.

## Testy

`npm test` uruchamia testy parsera CSV, drzewa, wariantów, sprawdzania odpowiedzi, rozpraszaczy, silnika Learn, postępu i eksportu/importu.
Testy interfejsu w przeglądarce nie są częścią repo.
