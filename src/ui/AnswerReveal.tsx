import type { DiffPart } from '../logic/checkAnswer';

interface Props {
  tone: 'good' | 'almost' | 'bad';
  title: string;
  /** Poprawna odpowiedź w pełnym brzmieniu (z wariantami). */
  answer: string;
  example?: string;
  /** Przy „prawie dobrze”: poprawny wariant z podświetlonymi różnicami. */
  diff?: DiffPart[] | null;
  /** Co wpisał użytkownik (pokazujemy przy błędzie). */
  given?: string;
}

/** Ramka z poprawną odpowiedzią i przykładem użycia – pokazywana po błędzie. */
export function AnswerReveal({ tone, title, answer, example, diff, given }: Props) {
  return (
    <div className={`reveal ${tone}`} role="status">
      <div className="title">{title}</div>
      <div className="answer">
        {diff
          ? diff.map((p, i) =>
              p.mark ? (
                <mark key={i} className="diff-mark">
                  {p.text}
                </mark>
              ) : (
                <span key={i}>{p.text}</span>
              ),
            )
          : answer}
      </div>
      {given !== undefined && given.trim() !== '' && <div className="your-answer">Twoja odpowiedź: {given}</div>}
      {example && <div className="example">{example}</div>}
    </div>
  );
}
