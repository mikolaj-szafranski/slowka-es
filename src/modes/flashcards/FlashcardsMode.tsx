/**
 * Tryb Fiszki – przód/tył, „Umiem / Nie umiem”, tasowanie, filtr „tylko nieopanowane”.
 * Skróty: Spacja/Enter = obróć, → = Umiem, ← = Nie umiem.
 */
import { useState } from 'react';
import { directionLabel, answerOf, promptOf } from '../../logic/direction';
import { stageOf } from '../../logic/progress';
import { shuffle } from '../../logic/text';
import { useProgress } from '../../storage/ProgressContext';
import type { Word } from '../../types';
import { useKey } from '../../ui/useKey';
import type { ModeProps } from '../types';

export function FlashcardsMode({ words, direction, onExit }: ModeProps) {
  const { data, record } = useProgress();
  const [shuffled, setShuffled] = useState(true);
  const [onlyUnmastered, setOnlyUnmastered] = useState(false);

  const buildDeck = (source: Word[], shuffle_: boolean, unmasteredOnly: boolean): Word[] => {
    const filtered = unmasteredOnly ? source.filter((w) => stageOf(data, w.id, direction) !== 'mastered') : source;
    return shuffle_ ? shuffle(filtered) : filtered;
  };

  const [deck, setDeck] = useState<Word[]>(() => buildDeck(words, true, false));
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState<Set<string>>(new Set());
  const [unknown, setUnknown] = useState<Set<string>>(new Set());

  const restart = (source: Word[], shuffle_ = shuffled, unmasteredOnly = onlyUnmastered) => {
    setDeck(buildDeck(source, shuffle_, unmasteredOnly));
    setPos(0);
    setFlipped(false);
    setKnown(new Set());
    setUnknown(new Set());
  };

  const word = deck[pos] ?? null;
  const finished = pos >= deck.length;

  const answer = (isKnown: boolean) => {
    if (!word) return;
    record(word.id, direction, 'flip', isKnown);
    (isKnown ? setKnown : setUnknown)((s) => new Set(s).add(word.id));
    setPos((p) => p + 1);
    setFlipped(false);
  };

  useKey((e) => {
    if (finished) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      setFlipped((f) => !f);
    } else if (e.key === 'ArrowRight') {
      answer(true);
    } else if (e.key === 'ArrowLeft') {
      answer(false);
    }
  });

  const toggleShuffle = () => {
    const next = !shuffled;
    setShuffled(next);
    restart(words, next, onlyUnmastered);
  };
  const toggleUnmastered = () => {
    const next = !onlyUnmastered;
    setOnlyUnmastered(next);
    restart(words, shuffled, next);
  };

  return (
    <div className="screen no-bar">
      <div className="mode-head">
        <button type="button" className="btn btn-ghost btn-small" onClick={onExit}>
          ← Zakończ
        </button>
        <div className="grow">
          <strong>Fiszki</strong> <span className="muted small">· {directionLabel(direction)}</span>
        </div>
        {deck.length > 0 && !finished && (
          <span className="muted small">
            {pos + 1} / {deck.length}
          </span>
        )}
      </div>

      <div className="btn-row">
        <button type="button" className={`btn btn-small ${shuffled ? 'btn-primary' : ''}`} onClick={toggleShuffle}>
          Tasuj
        </button>
        <button
          type="button"
          className={`btn btn-small ${onlyUnmastered ? 'btn-primary' : ''}`}
          onClick={toggleUnmastered}
        >
          Tylko nieopanowane
        </button>
      </div>

      {deck.length === 0 && (
        <div className="card summary">
          <h2>Brak fiszek</h2>
          <p className="muted">Wszystkie wybrane słówka są już opanowane. Wyłącz filtr „Tylko nieopanowane”.</p>
        </div>
      )}

      {word && !finished && (
        <>
          <div
            className={`flip ${flipped ? 'flipped' : ''}`}
            role="button"
            tabIndex={0}
            aria-label="Obróć fiszkę"
            onClick={() => setFlipped((f) => !f)}
          >
            <div className="flip-inner">
              <div className="face front">
                <div>{promptOf(word, direction)}</div>
                <div className="hint">Kliknij lub naciśnij spację, aby obrócić</div>
              </div>
              <div className="face back">
                <div>{answerOf(word, direction)}</div>
                {word.example && <div className="example">{word.example}</div>}
              </div>
            </div>
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn-bad" onClick={() => answer(false)}>
              Nie umiem<span className="kbd">←</span>
            </button>
            <button type="button" className="btn btn-good" onClick={() => answer(true)}>
              Umiem<span className="kbd">→</span>
            </button>
          </div>
        </>
      )}

      {finished && deck.length > 0 && (
        <div className="card summary">
          <div className="big">
            {known.size}/{deck.length}
          </div>
          <p className="muted">fiszek oznaczonych jako „Umiem”</p>
          <div className="btn-row" style={{ marginTop: 14, flexDirection: 'column' }}>
            {unknown.size > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => restart(deck.filter((w) => unknown.has(w.id)), shuffled, false)}
              >
                Powtórz te, których nie umiem ({unknown.size})
              </button>
            )}
            <button type="button" className="btn" onClick={() => restart(words)}>
              Od nowa
            </button>
            <button type="button" className="btn btn-ghost" onClick={onExit}>
              Wróć
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
