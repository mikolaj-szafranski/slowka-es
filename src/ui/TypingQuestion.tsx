import { useRef, useState, type FormEvent } from 'react';
import type { Verdict } from '../logic/checkAnswer';
import type { Lang } from '../types';

const ES_CHARS = ['á', 'é', 'í', 'ó', 'ú', 'ü', 'ñ', '¿', '¡'];

interface Props {
  label: string;
  prompt: string;
  /** Język odpowiedzi – dla hiszpańskiego pokazujemy przyciski ze znakami specjalnymi. */
  answerLang: Lang;
  /** Po odpowiedzi pole jest zablokowane i podświetlone zależnie od werdyktu. */
  disabled?: boolean;
  verdict?: Verdict | null;
  /** Wartość początkowa (np. wcześniej wpisana odpowiedź). */
  initialValue?: string;
  submitLabel?: string;
  skipLabel?: string;
  onSubmit: (value: string) => void;
}

/**
 * Pytanie z wpisywaniem. Enter = zatwierdź. Komponent trzyma wpisany tekst sam –
 * rodzic ustawia `key` na numer karty, żeby dla każdej karty pole było nowe.
 */
export function TypingQuestion({
  label,
  prompt,
  answerLang,
  disabled = false,
  verdict = null,
  initialValue = '',
  submitLabel = 'Sprawdź',
  skipLabel = 'Nie wiem',
  onSubmit,
}: Props) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    onSubmit(value);
  };

  const insert = (ch: string) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    setValue(value.slice(0, start) + ch + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + 1, start + 1);
    });
  };

  const tone = verdict === 'correct' ? 'good' : verdict === 'almost' ? 'almost' : verdict === 'wrong' ? 'bad' : '';

  return (
    <>
      <div className="card question">
        <div className="label">{label}</div>
        <div className="prompt">{prompt}</div>
      </div>
      <form className="typing" onSubmit={submit}>
        <input
          ref={inputRef}
          className={`typing-input ${tone}`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          readOnly={disabled}
          autoFocus
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="done"
          lang={answerLang}
          placeholder={answerLang === 'es' ? 'Wpisz po hiszpańsku…' : 'Wpisz po polsku…'}
          aria-label="Twoja odpowiedź"
        />
        {!disabled && answerLang === 'es' && (
          <div className="accent-bar" aria-label="Znaki specjalne">
            {ES_CHARS.map((ch) => (
              <button
                key={ch}
                type="button"
                // mouseDown + preventDefault: przycisk nie zabiera fokusu polu (klawiatura na telefonie zostaje)
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insert(ch)}
              >
                {ch}
              </button>
            ))}
          </div>
        )}
        {!disabled && (
          <div className="btn-row">
            <button type="button" className="btn btn-ghost" onClick={() => onSubmit('')}>
              {skipLabel}
            </button>
            <button type="submit" className="btn btn-primary">
              {submitLabel}
              <span className="kbd">Enter</span>
            </button>
          </div>
        )}
      </form>
    </>
  );
}
