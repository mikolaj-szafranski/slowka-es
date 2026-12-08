import { useKey } from './useKey';

interface Props {
  /** Etykieta nad pytaniem, np. „Wybierz tłumaczenie”. */
  label: string;
  prompt: string;
  options: string[];
  /** Zaznaczona opcja (null = brak). */
  selected: number | null;
  /** Gdy podane – odsłania poprawność (zielone / czerwone). W teście zostaje null. */
  correctIndex: number | null;
  /** Blokuje klikanie (po odpowiedzi w Learn). */
  locked: boolean;
  onSelect: (index: number) => void;
}

/** Pytanie wyboru. Klawisze 1–4 wybierają odpowiedź. */
export function ChoiceQuestion({ label, prompt, options, selected, correctIndex, locked, onSelect }: Props) {
  useKey((e) => {
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= options.length) onSelect(n - 1);
  }, !locked);

  return (
    <>
      <div className="card question">
        <div className="label">{label}</div>
        <div className="prompt">{prompt}</div>
      </div>
      <div className="choices">
        {options.map((text, i) => {
          let cls = 'choice';
          if (correctIndex !== null) {
            if (i === correctIndex) cls += ' correct';
            else if (i === selected) cls += ' wrong';
          } else if (i === selected) {
            cls += ' selected';
          }
          return (
            <button key={i} type="button" className={cls} disabled={locked} onClick={() => onSelect(i)}>
              <span className="num">{i + 1}</span>
              <span>{text}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
