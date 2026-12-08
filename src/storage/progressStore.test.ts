import { describe, expect, it } from 'vitest';
import { importProgress, parseProgressFile, serializeProgress } from './progressStore';
import type { ProgressData } from '../logic/progress';

const data: ProgressData = {
  'abc:pl-es': { correct: 2, wrong: 1, stage: 'learning', lastSeen: 100 },
};

describe('eksport / import postępu', () => {
  it('round-trip: eksport → import daje te same dane', () => {
    expect(parseProgressFile(serializeProgress(data))).toEqual(data);
  });

  it('odrzuca nie-JSON i cudze pliki z czytelnym błędem', () => {
    expect(() => parseProgressFile('nie json')).toThrow(/JSON/);
    expect(() => parseProgressFile('{"foo":1}')).toThrow(/nie jest plik/);
  });

  it('odrzuca plik z nowszej wersji', () => {
    const text = JSON.stringify({ app: 'slowka-es', version: 99, progress: {} });
    expect(() => parseProgressFile(text)).toThrow(/nowszej/);
  });

  it('pomija uszkodzone wpisy', () => {
    const text = JSON.stringify({
      app: 'slowka-es',
      version: 1,
      progress: { ok: data['abc:pl-es'], zly: { correct: 'x' } },
    });
    expect(Object.keys(parseProgressFile(text))).toEqual(['ok']);
  });

  it('merge łączy, replace podmienia', () => {
    const other: ProgressData = { 'zzz:es-pl': { correct: 1, wrong: 0, stage: 'learning', lastSeen: 5 } };
    expect(Object.keys(importProgress(data, other, 'merge')).sort()).toEqual(['abc:pl-es', 'zzz:es-pl']);
    expect(Object.keys(importProgress(data, other, 'replace'))).toEqual(['zzz:es-pl']);
  });
});
