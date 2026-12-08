/**
 * Ekran główny: drzewo Rok → Blok → Zestaw z postępem i zaznaczaniem, plus pasek startu trybów.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { allSets, wordsOfSets, type BlockNode, type SetNode, type YearNode } from '../data/tree';
import type { WordsState } from '../data/useWords';
import { SHEET_CSV_URL } from '../config';
import { directionLabel, flipDirection } from '../logic/direction';
import { stageCounts } from '../logic/progress';
import { modes } from '../modes/registry';
import { useProgress } from '../storage/ProgressContext';
import { useSettings } from '../storage/SettingsContext';
import type { Word } from '../types';
import { percentMastered, StageBar, StageLegend } from './StageBar';

type CheckState = 'none' | 'some' | 'all';

function TriCheckbox({ state, onChange, label }: { state: CheckState; onChange: () => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = state === 'some';
  }, [state]);
  return <input ref={ref} type="checkbox" checked={state === 'all'} onChange={onChange} aria-label={label} />;
}

interface Props {
  tree: YearNode[];
  wordsState: WordsState & { refresh: () => Promise<void> };
  selected: ReadonlySet<string>;
  onSelectedChange: (next: Set<string>) => void;
  onStart: (modeId: string, words: Word[]) => void;
  onOpenSettings: () => void;
}

/** Domyślnie otwarty jest najnowszy rok i jego ostatni blok (nad tym zwykle się pracuje). */
function defaultOpen(tree: YearNode[]): Set<string> {
  const numbered = tree.filter((y) => y.id !== 'r-inne');
  const year = numbered[numbered.length - 1] ?? tree[tree.length - 1];
  if (!year) return new Set();
  const open = new Set([year.id]);
  const block = year.blocks[year.blocks.length - 1];
  if (block) open.add(block.id);
  return open;
}

const formatTime = (ms: number) =>
  new Date(ms).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function Home({ tree, wordsState, selected, onSelectedChange, onStart, onOpenSettings }: Props) {
  const { settings, update } = useSettings();
  const { data } = useProgress();
  const direction = settings.direction;

  const [open, setOpen] = useState<Set<string>>(() => defaultOpen(tree));
  const sets = useMemo(() => allSets(tree), [tree]);
  const allWordsList = wordsState.words;
  const selectedWords = useMemo(() => wordsOfSets(tree, selected), [tree, selected]);

  const toggleOpen = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const stateOf = (list: SetNode[]): CheckState => {
    const n = list.filter((s) => selected.has(s.id)).length;
    return n === 0 ? 'none' : n === list.length ? 'all' : 'some';
  };
  const toggleSets = (list: SetNode[]) => {
    const next = new Set(selected);
    const allOn = list.every((s) => next.has(s.id));
    for (const s of list) {
      if (allOn) next.delete(s.id);
      else next.add(s.id);
    }
    onSelectedChange(next);
  };

  const counts = (words: Word[]) => stageCounts(words, direction, data);
  const total = counts(allWordsList);
  const allOpen = open.size >= tree.length + tree.reduce((n, y) => n + y.blocks.length, 0);

  const renderSet = (set: SetNode) => {
    const c = counts(set.words);
    return (
      <label key={set.id} className="set-row">
        <input
          type="checkbox"
          checked={selected.has(set.id)}
          onChange={() => toggleSets([set])}
          aria-label={`Zestaw ${set.name}`}
        />
        <span className="name">
          {set.name}
          <small>{set.words.length} słówek</small>
        </span>
        <span className="node-meta">
          <span>{percentMastered(c)}%</span>
          <StageBar counts={c} />
        </span>
      </label>
    );
  };

  const renderBlock = (block: BlockNode) => {
    const c = counts(block.words);
    const isOpen = open.has(block.id);
    return (
      <div key={block.id} className="node">
        <div className="node-head">
          <button
            type="button"
            className={`chevron ${isOpen ? 'open' : ''}`}
            onClick={() => toggleOpen(block.id)}
            aria-label={isOpen ? 'Zwiń blok' : 'Rozwiń blok'}
            aria-expanded={isOpen}
          >
            ▶
          </button>
          <TriCheckbox state={stateOf(block.sets)} onChange={() => toggleSets(block.sets)} label={`Cały ${block.name}`} />
          <button type="button" className="node-title" onClick={() => toggleOpen(block.id)}>
            {block.name} <span className="muted small">· {block.words.length}</span>
          </button>
          <span className="node-meta">
            <span>{percentMastered(c)}%</span>
            <StageBar counts={c} />
          </span>
        </div>
        {isOpen && <div className="children">{block.sets.map(renderSet)}</div>}
      </div>
    );
  };

  const renderYear = (year: YearNode) => {
    const c = counts(year.words);
    const isOpen = open.has(year.id);
    const yearSets = year.blocks.flatMap((b) => b.sets);
    return (
      <div key={year.id} className="node">
        <div className="node-head">
          <button
            type="button"
            className={`chevron ${isOpen ? 'open' : ''}`}
            onClick={() => toggleOpen(year.id)}
            aria-label={isOpen ? 'Zwiń rok' : 'Rozwiń rok'}
            aria-expanded={isOpen}
          >
            ▶
          </button>
          <TriCheckbox state={stateOf(yearSets)} onChange={() => toggleSets(yearSets)} label={`Cały ${year.name}`} />
          <button type="button" className="node-title" onClick={() => toggleOpen(year.id)}>
            {year.name} <span className="muted small">· {year.words.length}</span>
          </button>
          <span className="node-meta">
            <span>{percentMastered(c)}%</span>
            <StageBar counts={c} />
          </span>
        </div>
        {isOpen && <div className="children">{year.blocks.map(renderBlock)}</div>}
      </div>
    );
  };

  const { origin, fetchedAt, error, refreshing, refresh } = wordsState;

  return (
    <div className="screen">
      <div className="topbar">
        <div className="grow">
          <h1>Słówka ES</h1>
          <div className="title-sub">
            {allWordsList.length} słówek · {sets.length} zestawów
          </div>
        </div>
        <button
          type="button"
          className="pill"
          onClick={() => update({ direction: flipDirection(direction) })}
          title="Zmień kierunek nauki"
          aria-label={`Kierunek nauki: ${directionLabel(direction)}. Kliknij, aby zmienić.`}
        >
          {directionLabel(direction)}
        </button>
        <button type="button" className="icon-btn" onClick={onOpenSettings} aria-label="Ustawienia">
          ⚙
        </button>
      </div>

      {origin === 'sample' && !SHEET_CSV_URL && (
        <div className="banner warn">
          Widzisz dane przykładowe. Aby podpiąć swój arkusz, wklej link CSV do <code>src/config.ts</code> (patrz README).
        </div>
      )}
      {error && (
        <div className="banner bad">
          Nie udało się odświeżyć arkusza: {error} Używam ostatnio zapisanych danych.
        </div>
      )}
      {SHEET_CSV_URL && (
        <div className="muted small" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{fetchedAt ? `Arkusz pobrany: ${formatTime(fetchedAt)}` : 'Arkusz jeszcze nie pobrany'}</span>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => void refresh()} disabled={refreshing}>
            {refreshing ? 'Odświeżam…' : '⟳ Odśwież'}
          </button>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <strong>Opanowane</strong>
          <strong>{percentMastered(total)}%</strong>
        </div>
        <StageBar counts={total} />
        <div style={{ marginTop: 8 }}>
          <StageLegend counts={total} />
        </div>
      </div>

      <div className="btn-row">
        <button
          type="button"
          className="btn btn-small btn-ghost"
          onClick={() =>
            setOpen(allOpen ? new Set() : new Set([...tree.map((y) => y.id), ...tree.flatMap((y) => y.blocks.map((b) => b.id))]))
          }
        >
          {allOpen ? 'Zwiń wszystko' : 'Rozwiń wszystko'}
        </button>
        <button type="button" className="btn btn-small btn-ghost" onClick={() => onSelectedChange(new Set(sets.map((s) => s.id)))}>
          Zaznacz wszystko
        </button>
        <button
          type="button"
          className="btn btn-small btn-ghost"
          onClick={() => onSelectedChange(new Set())}
          disabled={selected.size === 0}
        >
          Wyczyść
        </button>
      </div>

      <div className="tree">{tree.map(renderYear)}</div>

      <div className="action-bar">
        <div>
          <div className="action-info">
            <span>
              {selected.size === 0
                ? 'Zaznacz zestawy albo cały blok'
                : `Wybrano: ${selected.size} zest. · ${selectedWords.length} słówek`}
            </span>
          </div>
          <div className="btn-row">
            {modes.map((m, i) => (
              <button
                key={m.id}
                type="button"
                className={`btn ${i === 0 ? 'btn-primary' : ''}`}
                disabled={selectedWords.length === 0}
                onClick={() => onStart(m.id, selectedWords)}
              >
                {m.icon} {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
