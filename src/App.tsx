/**
 * Korzeń aplikacji: ładowanie danych, nawigacja między ekranami (bez routera),
 * zapamiętywanie zaznaczonych zestawów.
 *
 * Nawigacja jest oparta o stan + History API: przycisk „wstecz” w telefonie
 * wraca z trybu/ustawień na ekran główny zamiast zamykać aplikację.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { allSets, buildTree } from './data/tree';
import { useWords } from './data/useWords';
import { modeById } from './modes/registry';
import { useSettings } from './storage/SettingsContext';
import { readJson, writeJson } from './storage/storage';
import type { Word } from './types';
import { Home } from './ui/Home';
import { SettingsScreen } from './ui/SettingsScreen';

type Screen = { name: 'home' } | { name: 'settings' } | { name: 'mode'; modeId: string; words: Word[] };

export default function App() {
  const wordsState = useWords();
  const { settings } = useSettings();
  const tree = useMemo(() => buildTree(wordsState.words), [wordsState.words]);

  // ----- zaznaczone zestawy (pamiętane między uruchomieniami)
  const [selectedRaw, setSelectedRaw] = useState<Set<string>>(() => new Set(readJson<string[]>('selection', [])));
  const selected = useMemo(() => {
    const valid = new Set(allSets(tree).map((s) => s.id));
    return new Set([...selectedRaw].filter((id) => valid.has(id)));
  }, [tree, selectedRaw]);
  useEffect(() => {
    // Nie zapisuj, dopóki dane się nie załadowały (puste drzewo skasowałoby zapamiętany wybór).
    if (tree.length > 0) writeJson('selection', [...selected]);
  }, [tree, selected]);

  // ----- nawigacja
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const go = useCallback((next: Screen) => {
    window.history.pushState({ in: true }, '');
    setScreen(next);
    window.scrollTo(0, 0);
  }, []);
  const goHome = useCallback(() => {
    if ((window.history.state as { in?: boolean } | null)?.in) window.history.back();
    else setScreen({ name: 'home' });
  }, []);
  useEffect(() => {
    const onPop = () => {
      setScreen({ name: 'home' });
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // ----- stany ładowania
  if (wordsState.status === 'loading') {
    return (
      <div className="screen no-bar center">
        <div>
          <h2>Pobieram słówka…</h2>
          <p className="muted">Pierwsze uruchomienie wymaga internetu. Potem aplikacja działa także offline.</p>
        </div>
      </div>
    );
  }
  if (wordsState.status === 'error' && wordsState.words.length === 0) {
    return (
      <div className="screen no-bar center">
        <div>
          <h2>Nie udało się pobrać słówek</h2>
          <p className="muted">{wordsState.error}</p>
          <button type="button" className="btn btn-primary" onClick={() => void wordsState.refresh()}>
            Spróbuj ponownie
          </button>
        </div>
      </div>
    );
  }

  if (screen.name === 'settings') {
    return <SettingsScreen wordsState={wordsState} onBack={goHome} />;
  }

  if (screen.name === 'mode') {
    const mode = modeById(screen.modeId);
    if (mode) {
      const Mode = mode.component;
      return (
        <Mode
          key={mode.id}
          words={screen.words}
          allWords={wordsState.words}
          direction={settings.direction}
          articles={settings.articles}
          onExit={goHome}
        />
      );
    }
  }

  return (
    <Home
      tree={tree}
      wordsState={wordsState}
      selected={selected}
      onSelectedChange={setSelectedRaw}
      onStart={(modeId, words) => go({ name: 'mode', modeId, words })}
      onOpenSettings={() => go({ name: 'settings' })}
    />
  );
}
