# Instrukcja dla asystenta AI (i człowieka) pracującego nad tym repo

Aplikacja do nauki słówek hiszpańskich w stylu Quizleta: Vite + React + TypeScript, bez backendu.
Interfejs i komentarze są po polsku – trzymaj się tego.

## Zasada nr 1: słówka NIE są w repo
Słówka żyją w Google Sheecie (zakładka „Wszystko”, opublikowana jako CSV). Dodanie nowego zestawu =
dopisanie wierszy w arkuszu. **Nie zmieniaj kodu ani nie dodawaj danych do repo, żeby dodać słówka.**
Format kolumn: `Blok | Notatnik | Hiszpański | Polski | Przykład | Plik źródłowy` (patrz README).
Jedyny plik z danymi w repo to `src/data/sample.csv` (przykład do testów i podglądu).

## Komendy
```bash
npm ci            # instalacja (czysta, z package-lock.json)
npm run dev       # serwer deweloperski
npm test          # testy jednostkowe (Vitest) – muszą przechodzić
npm run typecheck # sprawdzenie typów
npm run build     # typecheck + build produkcyjny do dist/
```

## Jak wprowadzać zmiany
1. Zmień kod. Dla logiki w `src/logic/` i `src/data/` dopisz lub zaktualizuj testy (`*.test.ts` obok kodu).
2. Uruchom `npm test` i `npm run build` – oba muszą przejść.
3. Zrób zwykły commit i push do `main`. GitHub Actions (`.github/workflows/deploy.yml`) sam uruchomi testy,
   zbuduje i opublikuje stronę na GitHub Pages. Nie ma ręcznych kroków. Gdy testy lub build padną, deploy się nie wykona.
   Przy większych zmianach można użyć pull requesta – workflow sprawdzi go bez publikacji.

## Mapa projektu
- `src/config.ts` – **jedyny plik konfiguracyjny** (link do arkusza CSV, rozmiar rundy itd.).
- `src/data/` – pobieranie CSV z cache offline (`useWords.ts`), parser (`parse.ts`), drzewo Rok→Blok→Zestaw (`tree.ts`).
- `src/logic/` – czyste funkcje bez Reacta: sprawdzanie odpowiedzi, rozpraszacze, silnik rundy Learn, model postępu.
- `src/storage/` – postęp i ustawienia (localStorage), eksport/import JSON. Interfejs `ProgressStore` = miejsce na synchronizację.
- `src/modes/` – tryby nauki. Nowy tryb = nowy folder + wpis w `src/modes/registry.ts`.
- `src/ui/` – wspólne komponenty i ekrany (ekran główny, ustawienia).

## Ważne zasady projektowe (nie łam bez powodu)
- **Id słówka** = hash z tekstu hiszpańskiego i polskiego (`wordId` w `parse.ts`). Zmiana tego algorytmu skasuje użytkownikowi cały postęp.
- **Klucz postępu** = `${wordId}:${direction}`; format zapisu w localStorage i w pliku eksportu ma wersję
  (`PROGRESS_FILE_VERSION`). Zmieniając strukturę, zadbaj o zgodność wstecz lub migrację.
- Logika rundy Learn jest w `logic/learnEngine.ts` jako czysta maszyna stanów – zmiany zasad rób tam i w testach, nie w komponencie.
- `vite.config.ts` używa `base: './'` (ścieżki względne), więc nazwa repo nie ma znaczenia – nie zmieniaj tego.
- Brak backendu i logowania; nie dodawaj zewnętrznych usług bez ustalenia z właścicielem.

## Planowane rozszerzenia (projekt jest na nie przygotowany)
Opis, gdzie je podpiąć, jest w README (sekcja „Rozwój”): powtórki rozłożone w czasie, czasowniki z zakładki „Czasowniki”,
synchronizacja postępu między urządzeniami.
