/**
 * Tryb Learn – rundy po ~7 słówek: wybór → wpisywanie, błąd = powtórka w tej samej rundzie.
 *
 * Cała logika rundy jest w logic/learnEngine.ts (czysta, przetestowana). Ten plik tylko:
 *  - dobiera słówka do rundy,
 *  - pokazuje bieżącą kartę i informację zwrotną,
 *  - zapisuje postęp po każdej odpowiedzi.
 *
 * Odpowiedź jest „zatwierdzana” dopiero po kliknięciu Dalej (lub automatycznie po
 * poprawnej) – dzięki temu przycisk „Miałem rację” może jeszcze zmienić werdykt.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ALMOST_COUNTS_AS_CORRECT, AUTO_ADVANCE_MS, CHOICE_COUNT, ROUND_SIZE } from '../../config';
import { checkAnswer, type CheckResult, type Verdict } from '../../logic/checkAnswer';
import { makeChoices } from '../../logic/distractors';
import { acceptedOf, answerLang, answerOf, directionLabel, promptOf } from '../../logic/direction';
import {
  answerCurrent,
  currentItem,
  isRoundDone,
  startRound,
  summarizeRound,
  type Round,
} from '../../logic/learnEngine';
import { buildWordIndex, pickRoundWords, sample, tiersFor } from '../../logic/pool';
import { stageCounts } from '../../logic/progress';
import { useProgress } from '../../storage/ProgressContext';
import type { Word } from '../../types';
import { AnswerReveal } from '../../ui/AnswerReveal';
import { ChoiceQuestion } from '../../ui/ChoiceQuestion';
import { StageBar, StageLegend } from '../../ui/StageBar';
import { TypingQuestion } from '../../ui/TypingQuestion';
import { useKey } from '../../ui/useKey';
import type { ModeProps } from '../types';

/** Odpowiedź czekająca na zatwierdzenie (Dalej). */
interface Feedback {
  verdict: Verdict;
  selected?: number;
  given?: string;
  result?: CheckResult;
}

const countsAsCorrect = (v: Verdict): boolean => v === 'correct' || (v === 'almost' && ALMOST_COUNTS_AS_CORRECT);

export function LearnMode({ words, allWords, direction, articles, onExit }: ModeProps) {
  const { data, record } = useProgress();
  const index = useMemo(() => buildWordIndex(allWords), [allWords]);
  const byId = useMemo(() => new Map(allWords.map((w) => [w.id, w])), [allWords]);

  /** Tryb powtórki: gdy wszystko opanowane, losujemy słówka także z opanowanych. */
  const [review, setReview] = useState(false);
  const [roundNo, setRoundNo] = useState(1);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const makeRound = (reviewMode: boolean): Round | null => {
    const picked: Word[] = reviewMode ? sample(words, ROUND_SIZE) : pickRoundWords(words, direction, data, ROUND_SIZE);
    return picked.length > 0 ? startRound(picked.map((w) => w.id)) : null;
  };
  /** null = nie ma już czego się uczyć w wybranych zestawach. */
  const [round, setRound] = useState<Round | null>(() => makeRound(false));

  const item = round ? currentItem(round) : null;
  const word = item ? byId.get(item.wordId) ?? null : null;
  const phase: 'finished' | 'summary' | 'card' = !round ? 'finished' : isRoundDone(round) ? 'summary' : 'card';

  // Opcje pytania wyboru losujemy raz na kartę (klucz = numer rundy + numer odpowiedzi).
  const cardKey = round ? `${roundNo}:${round.asked}` : '';
  const choices = useMemo(
    () =>
      item && word && item.step === 'choice'
        ? makeChoices(word, tiersFor(word, index), direction, CHOICE_COUNT)
        : null,
    // Zależymy tylko od cardKey: jednoznacznie opisuje kartę, a `word`/`item` zmieniają się razem z nim.
    [cardKey, direction, index],
  );

  // ---------------------------------------------------------------- akcje

  const commit = (forceCorrect = false) => {
    if (!feedback || !item || !word || !round) return;
    const correct = forceCorrect || countsAsCorrect(feedback.verdict);
    record(word.id, direction, item.step, correct);
    setRound(answerCurrent(round, correct));
    setFeedback(null);
  };

  const nextRound = (reviewMode = review) => {
    setReview(reviewMode);
    setRoundNo((n) => n + 1);
    setFeedback(null);
    setRound(makeRound(reviewMode));
  };

  const onSelect = (i: number) => {
    if (feedback || !choices) return;
    setFeedback({ verdict: i === choices.correctIndex ? 'correct' : 'wrong', selected: i });
  };

  const onTyped = (value: string) => {
    if (feedback || !word) return;
    const result = checkAnswer(value, acceptedOf(word, direction), { lang: answerLang(direction), articles });
    setFeedback({ verdict: result.verdict, given: value, result });
  };

  // Poprawna odpowiedź → automatyczne przejście dalej (Enter przyspiesza).
  const commitRef = useRef(commit);
  useEffect(() => {
    commitRef.current = commit;
  });
  useEffect(() => {
    if (feedback?.verdict !== 'correct') return;
    const t = setTimeout(() => commitRef.current(), AUTO_ADVANCE_MS);
    return () => clearTimeout(t);
  }, [feedback]);

  // Enter = dalej (po odpowiedzi) / następna runda (na podsumowaniu).
  useKey(
    (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (phase === 'summary') nextRound();
      else commit();
    },
    feedback !== null || phase === 'summary',
  );

  // ---------------------------------------------------------------- widok

  const counts = stageCounts(words, direction, data);
  const header = (
    <div className="mode-head">
      <button type="button" className="btn btn-ghost btn-small" onClick={onExit}>
        ← Zakończ
      </button>
      <div className="grow">
        <strong>Learn</strong> <span className="muted small">· {directionLabel(direction)}</span>
      </div>
      {round && <span className="muted small">Runda {roundNo}</span>}
    </div>
  );

  if (phase === 'finished' || !round) {
    return (
      <div className="screen no-bar">
        {header}
        <div className="card summary">
          <h2>Wszystko opanowane 🎉</h2>
          <p className="muted">W wybranych zestawach nie ma już nowych ani trudnych słówek.</p>
          <StageBar counts={counts} />
          <div className="btn-row" style={{ marginTop: 14 }}>
            <button type="button" className="btn" onClick={onExit}>
              Wróć
            </button>
            <button type="button" className="btn btn-primary" onClick={() => nextRound(true)}>
              Powtórz wszystko
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'summary') {
    const s = summarizeRound(round);
    return (
      <div className="screen no-bar">
        {header}
        <div className="card summary">
          <div className="big">
            {s.flawless}/{s.total}
          </div>
          <p className="muted">słówek zaliczonych bez błędu w tej rundzie</p>
          {s.struggled.length > 0 && (
            <>
              <h2 style={{ marginTop: 14, textAlign: 'left' }}>Do powtórki</h2>
              <ul className="word-list">
                {s.struggled.map((r) => {
                  const w = byId.get(r.wordId);
                  return (
                    <li key={r.wordId}>
                      <span>
                        {w ? `${w.es} — ${w.pl}` : r.wordId}
                      </span>
                      <span className="miss">× {r.misses}</span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
        <div className="card">
          <StageBar counts={counts} />
          <div style={{ marginTop: 8 }}>
            <StageLegend counts={counts} />
          </div>
        </div>
        <div className="btn-row">
          <button type="button" className="btn" onClick={onExit}>
            Zakończ
          </button>
          <button type="button" className="btn btn-primary" onClick={() => nextRound()}>
            Następna runda<span className="kbd">Enter</span>
          </button>
        </div>
      </div>
    );
  }

  // --- karta
  if (!item || !word) return null; // nie powinno się zdarzyć
  const doneCount = round.done.length;
  const stepLabel =
    item.step === 'choice'
      ? 'Wybierz tłumaczenie'
      : `Wpisz tłumaczenie po ${answerLang(direction) === 'es' ? 'hiszpańsku' : 'polsku'}`;

  return (
    <div className="screen no-bar">
      {header}
      <div>
        <div className="round-dots" aria-label={`Zaliczone ${doneCount} z ${round.total}`}>
          {Array.from({ length: round.total }, (_, i) => (
            <span key={i} className={i < doneCount ? 'done' : i === doneCount ? 'current' : ''} />
          ))}
        </div>
        <div style={{ marginTop: 8 }}>
          <StageBar counts={counts} />
        </div>
      </div>

      {item.step === 'choice' && choices ? (
        <ChoiceQuestion
          key={cardKey}
          label={stepLabel}
          prompt={promptOf(word, direction)}
          options={choices.options}
          selected={feedback?.selected ?? null}
          correctIndex={feedback ? choices.correctIndex : null}
          locked={feedback !== null}
          onSelect={onSelect}
        />
      ) : (
        <TypingQuestion
          key={cardKey}
          label={stepLabel}
          prompt={promptOf(word, direction)}
          answerLang={answerLang(direction)}
          disabled={feedback !== null}
          verdict={feedback?.verdict ?? null}
          onSubmit={onTyped}
        />
      )}

      {feedback && feedback.verdict === 'wrong' && (
        <AnswerReveal
          tone="bad"
          title="Poprawna odpowiedź"
          answer={answerOf(word, direction)}
          example={word.example}
          given={feedback.given}
        />
      )}
      {feedback && feedback.verdict === 'almost' && (
        <AnswerReveal
          tone="almost"
          title={
            ALMOST_COUNTS_AS_CORRECT
              ? 'Prawie dobrze – zaliczone, ale uważaj na zaznaczone znaki'
              : 'Prawie dobrze – popraw zaznaczone znaki'
          }
          answer={answerOf(word, direction)}
          diff={feedback.result?.diff}
          example={word.example}
        />
      )}

      {feedback && feedback.verdict !== 'correct' && (
        <div className="btn-row">
          {/* „Miałem rację” tylko przy wpisywaniu i tylko gdy odpowiedź nie została już zaliczona */}
          {item.step === 'typing' && !(feedback.verdict === 'almost' && ALMOST_COUNTS_AS_CORRECT) && (
            <button type="button" className="btn" onClick={() => commit(true)}>
              Miałem rację
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => commit()}>
            Dalej<span className="kbd">Enter</span>
          </button>
        </div>
      )}
    </div>
  );
}
