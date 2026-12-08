import type { StageCounts } from '../logic/progress';

/** Procent opanowanych słówek (0–100). */
export const percentMastered = (c: StageCounts): number => (c.total === 0 ? 0 : Math.round((c.mastered / c.total) * 100));

/** Pasek: opanowane (zielony) + w trakcie (żółty) + nowe (szary tor). */
export function StageBar({ counts }: { counts: StageCounts }) {
  const pct = (n: number) => (counts.total === 0 ? 0 : (n / counts.total) * 100);
  return (
    <div
      className="stagebar"
      role="img"
      aria-label={`Opanowane ${counts.mastered}, w trakcie ${counts.learning}, nowe ${counts.new}`}
      title={`Opanowane: ${counts.mastered} · w trakcie: ${counts.learning} · nowe: ${counts.new}`}
    >
      <div className="mastered" style={{ width: `${pct(counts.mastered)}%` }} />
      <div className="learning" style={{ width: `${pct(counts.learning)}%` }} />
    </div>
  );
}

export function StageLegend({ counts }: { counts: StageCounts }) {
  return (
    <div className="legend">
      <span>
        <i className="dot" />
        nowe {counts.new}
      </span>
      <span>
        <i className="dot learning" />w trakcie {counts.learning}
      </span>
      <span>
        <i className="dot mastered" />
        opanowane {counts.mastered}
      </span>
    </div>
  );
}
