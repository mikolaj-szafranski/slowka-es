/**
 * Tryb Test – losowe pytania z wybranych zestawów (mieszanka wyboru i wpisywania).
 * Bez informacji zwrotnej w trakcie; wynik w % i lista błędów na końcu.
 * Postęp zapisujemy dopiero po zakończeniu testu.
 */
import { useMemo, useState } from 'react';
import { ALMOST_COUNTS_AS_CORRECT, CHOICE_COUNT } from '../../config';
import { checkAnswer, type Verdict } from '../../logic/checkAnswer';
import { makeChoices, type Choices } from '../../logic/distractors';
import { acceptedOf, answerLang, answerOf, directionLabel, promptOf } from '../../logic/direction';
import { buildWordIndex, sample, tiersFor } from '../../logic/pool';
import { useProgress } from '../../storage/ProgressContext';
import type { Word } from '../../types';
import { AnswerReveal } from '../../ui/AnswerReveal';
import { ChoiceQuestion } from '../../ui/ChoiceQuestion';
import { TypingQuestion } from '../../ui/TypingQuestion';
import { useKey } from '../../ui/useKey';
import type { ModeProps } from '../types';

type Question = { word: Word; kind: 'typing' } | ({ word: Word; kind: 'choice' } & Choices);

interface Answer {
  /** Wybrana opcja (pytanie wyboru). */
  selected?: number;
  /** Wpisany tekst (pytanie z wpisywaniem). */
  given?: string;
  verdict: Verdict;
}

const answeredCorrectly = (a: Answer | undefined): boolean =>
  !!a && (a.verdict === 'correct' || (a.verdict === 'almost' && ALMOST_COUNTS_AS_CORRECT));

export function TestMode({ words, allWords, direction, articles, onExit }: ModeProps) {
  const { record } = useProgress();
  const index = useMemo(() => buildWordIndex(allWords), [allWords]);

  const [phase, setPhase] = useState<'setup' | 'running' | 'results'>('setup');
  const [count, setCount] = useState(Math.min(20, words.length));
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<(Answer | undefined)[]>([]);
  const [pos, setPos] = useState(0);

  const countOptions = Array.from(new Set([10, 20, 30, words.length].filter((n) => n <= words.length && n > 0))).sort(
    (a, b) => a - b,
  );

  const start = (source: Word[], n: number) => {
    const picked = sample(source, n);
    setQuestions(
      picked.map((word): Question => {
        // około połowa pytań to wybór, połowa wpisywanie
        if (Math.random() < 0.5) return { word, kind: 'typing' };
        return { word, kind: 'choice', ...makeChoices(word, tiersFor(word, index), direction, CHOICE_COUNT) };
      }),
    );
    setAnswers([]);
    setPos(0);
    setPhase('running');
  };

  const setAnswer = (i: number, a: Answer) => setAnswers((prev) => Object.assign([...prev], { [i]: a }));

  const finish = (finalAnswers: (Answer | undefined)[]) => {
    questions.forEach((q, i) => {
      record(q.word.id, direction, q.kind, answeredCorrectly(finalAnswers[i]));
    });
    setPhase('results');
  };

  const next = (finalAnswers = answers) => {
    if (pos + 1 >= questions.length) finish(finalAnswers);
    else setPos(pos + 1);
  };

  const q = questions[pos];
  const current = answers[pos];

  useKey((e) => {
    if (phase === 'running' && q?.kind === 'choice' && e.key === 'Enter') {
      e.preventDefault();
      next();
    }
  }, phase === 'running');

  const header = (
    <div className="mode-head">
      <button type="button" className="btn btn-ghost btn-small" onClick={onExit}>
        ← Zakończ
      </button>
      <div className="grow">
        <strong>Test</strong> <span className="muted small">· {directionLabel(direction)}</span>
      </div>
      {phase === 'running' && (
        <span className="muted small">
          {pos + 1} / {questions.length}
        </span>
      )}
    </div>
  );

  if (phase === 'setup') {
    return (
      <div className="screen no-bar">
        {header}
        <div className="card setting">
          <h2>Ile pytań?</h2>
          <div className="segmented">
            {countOptions.map((n) => (
              <button key={n} type="button" className={count === n ? 'on' : ''} onClick={() => setCount(n)}>
                {n === words.length ? `Wszystkie (${n})` : n}
              </button>
            ))}
          </div>
          <p className="muted small">Pytania są losowe: część z wyborem odpowiedzi, część do wpisania.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => start(words, count)}>
          Start
        </button>
      </div>
    );
  }

  if (phase === 'running' && q) {
    const isLast = pos + 1 >= questions.length;
    return (
      <div className="screen no-bar">
        {header}
        {q.kind === 'choice' ? (
          <>
            <ChoiceQuestion
              key={pos}
              label="Wybierz tłumaczenie"
              prompt={promptOf(q.word, direction)}
              options={q.options}
              selected={current?.selected ?? null}
              correctIndex={null}
              locked={false}
              onSelect={(i) =>
                setAnswer(pos, { selected: i, verdict: i === q.correctIndex ? 'correct' : 'wrong' })
              }
            />
            <button type="button" className="btn btn-primary" onClick={() => next()}>
              {current ? (isLast ? 'Zakończ test' : 'Dalej') : 'Pomiń'}
              <span className="kbd">Enter</span>
            </button>
          </>
        ) : (
          <TypingQuestion
            key={pos}
            label={`Wpisz tłumaczenie po ${answerLang(direction) === 'es' ? 'hiszpańsku' : 'polsku'}`}
            prompt={promptOf(q.word, direction)}
            answerLang={answerLang(direction)}
            submitLabel={isLast ? 'Zakończ test' : 'Dalej'}
            skipLabel="Pomiń"
            onSubmit={(value) => {
              const result = checkAnswer(value, acceptedOf(q.word, direction), {
                lang: answerLang(direction),
                articles,
              });
              const a: Answer = { given: value, verdict: result.verdict };
              const updated = Object.assign([...answers], { [pos]: a });
              setAnswers(updated);
              next(updated);
            }}
          />
        )}
      </div>
    );
  }

  // --- wyniki
  const correctCount = questions.filter((_, i) => answeredCorrectly(answers[i])).length;
  const pct = questions.length === 0 ? 0 : Math.round((correctCount / questions.length) * 100);
  const wrong = questions.map((qq, i) => ({ qq, a: answers[i] })).filter(({ a }) => !answeredCorrectly(a));
  const scoreClass = pct >= 80 ? 'score-good' : pct >= 50 ? 'score-mid' : 'score-low';

  return (
    <div className="screen no-bar">
      {header}
      <div className={`card summary ${scoreClass}`}>
        <div className="big">{pct}%</div>
        <p className="muted">
          {correctCount} z {questions.length} poprawnie
        </p>
      </div>

      {wrong.length > 0 && (
        <>
          <h2>Do powtórki ({wrong.length})</h2>
          {wrong.map(({ qq, a }) => {
            const given =
              qq.kind === 'choice' && a?.selected !== undefined ? qq.options[a.selected] : a?.given;
            return (
              <div key={qq.word.id} className="card">
                <div className="muted small">{promptOf(qq.word, direction)}</div>
                <AnswerReveal
                  tone="bad"
                  title="Poprawna odpowiedź"
                  answer={answerOf(qq.word, direction)}
                  example={qq.word.example}
                  given={given}
                />
              </div>
            );
          })}
        </>
      )}

      <div className="btn-row" style={{ flexDirection: 'column' }}>
        {wrong.length > 0 && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => start(wrong.map(({ qq }) => qq.word), wrong.length)}
          >
            Powtórz błędne ({wrong.length})
          </button>
        )}
        <button type="button" className="btn" onClick={() => setPhase('setup')}>
          Nowy test
        </button>
        <button type="button" className="btn btn-ghost" onClick={onExit}>
          Wróć
        </button>
      </div>
    </div>
  );
}
