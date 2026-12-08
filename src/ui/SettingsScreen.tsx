/**
 * Ustawienia: rodzajniki, kierunek, źródło danych oraz eksport/import/reset postępu.
 */
import { useRef, useState } from 'react';
import { SHEET_CSV_URL } from '../config';
import type { WordsState } from '../data/useWords';
import { directionLabel } from '../logic/direction';
import { importProgress, parseProgressFile, serializeProgress, type ImportMode } from '../storage/progressStore';
import { useProgress } from '../storage/ProgressContext';
import { useSettings } from '../storage/SettingsContext';
import type { Direction } from '../types';

interface Props {
  wordsState: WordsState & { refresh: () => Promise<void> };
  onBack: () => void;
}

const DIRECTIONS: Direction[] = ['pl-es', 'es-pl'];

export function SettingsScreen({ wordsState, onBack }: Props) {
  const { settings, update } = useSettings();
  const { data, replaceAll } = useProgress();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const exportFile = () => {
    const blob = new Blob([serializeProgress(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${new Date().toISOString().slice(0, 10)}-postep-slowka-es.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ ok: true, text: 'Postęp zapisany do pliku.' });
  };

  const importFile = async (file: File) => {
    try {
      const imported = parseProgressFile(await file.text());
      replaceAll(importProgress(data, imported, importMode));
      setMessage({
        ok: true,
        text: `Zaimportowano ${Object.keys(imported).length} wpisów (${importMode === 'merge' ? 'połączono z obecnym' : 'zastąpiono obecny'}).`,
      });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : 'Nie udało się wczytać pliku.' });
    }
  };

  const reset = () => {
    if (window.confirm('Na pewno usunąć cały postęp nauki? Tej operacji nie można cofnąć (zrób wcześniej eksport).')) {
      replaceAll({});
      setMessage({ ok: true, text: 'Postęp został wyzerowany.' });
    }
  };

  const entries = Object.keys(data).length;

  return (
    <div className="screen no-bar">
      <div className="mode-head">
        <button type="button" className="btn btn-ghost btn-small" onClick={onBack}>
          ← Wróć
        </button>
        <div className="grow">
          <strong>Ustawienia</strong>
        </div>
      </div>

      <div className="card setting">
        <h2>Kierunek nauki</h2>
        <div className="segmented">
          {DIRECTIONS.map((d) => (
            <button
              key={d}
              type="button"
              className={settings.direction === d ? 'on' : ''}
              onClick={() => update({ direction: d })}
            >
              {directionLabel(d)}
            </button>
          ))}
        </div>
        <p className="muted small">Pierwszy język to pytanie, drugi – odpowiedź. Postęp jest liczony osobno dla każdego kierunku.</p>
      </div>

      <div className="card setting">
        <h2>Rodzajniki (el / la / los / las)</h2>
        <div className="segmented">
          <button
            type="button"
            className={settings.articles === 'required' ? 'on' : ''}
            onClick={() => update({ articles: 'required' })}
          >
            Wymagane
          </button>
          <button
            type="button"
            className={settings.articles === 'optional' ? 'on' : ''}
            onClick={() => update({ articles: 'optional' })}
          >
            Opcjonalne
          </button>
        </div>
        <p className="muted small">Dotyczy wpisywania odpowiedzi po hiszpańsku.</p>
      </div>

      <div className="card setting">
        <h2>Dane</h2>
        <div className="muted small">
          {SHEET_CSV_URL
            ? `Źródło: arkusz Google (${wordsState.origin === 'network' ? 'pobrany teraz' : 'z pamięci podręcznej'}).`
            : 'Źródło: dane przykładowe (brak linku w src/config.ts).'}
          {` Słówek: ${wordsState.words.length}.`}
        </div>
        {wordsState.error && <div className="banner bad">{wordsState.error}</div>}
        {SHEET_CSV_URL && (
          <button type="button" className="btn" onClick={() => void wordsState.refresh()} disabled={wordsState.refreshing}>
            {wordsState.refreshing ? 'Odświeżam…' : 'Odśwież z arkusza'}
          </button>
        )}
      </div>

      <div className="card setting">
        <h2>Postęp nauki</h2>
        <div className="muted small">Zapisane wpisy: {entries}. Postęp jest tylko w tej przeglądarce – eksport pozwala przenieść go na inne urządzenie.</div>
        <button type="button" className="btn" onClick={exportFile}>
          Eksportuj do pliku
        </button>
        <label className="inline small">
          Import:
          <select value={importMode} onChange={(e) => setImportMode(e.target.value as ImportMode)}>
            <option value="merge">połącz (nowszy wpis wygrywa)</option>
            <option value="replace">zastąp obecny postęp</option>
          </select>
        </label>
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
          Importuj z pliku…
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importFile(file);
            e.target.value = ''; // pozwala wybrać ten sam plik ponownie
          }}
        />
        <button type="button" className="btn btn-bad" onClick={reset} disabled={entries === 0}>
          Zresetuj postęp
        </button>
        {message && <div className={`banner ${message.ok ? '' : 'bad'}`}>{message.text}</div>}
      </div>
    </div>
  );
}
