import { describe, expect, it } from 'vitest';
import { checkAnswer, diffExpected } from './checkAnswer';
import { makeChoices } from './distractors';
import {
  answerCurrent,
  currentItem,
  GAP_AFTER_CORRECT_CHOICE,
  GAP_AFTER_MISS,
  isRoundDone,
  startRound,
  summarizeRound,
} from './learnEngine';
import { pickRoundWords } from './pool';
import { applyAnswer, mergeProgress, stageCounts, type ProgressData } from './progress';
import { progressKey } from './direction';
import { seededRng } from './text';
import { parseWords, splitVariants } from '../data/parse';
import type { Word } from '../types';

const es = { lang: 'es', articles: 'required' } as const;
const esOpt = { lang: 'es', articles: 'optional' } as const;
const pl = { lang: 'pl', articles: 'required' } as const;

describe('checkAnswer', () => {
  it('ignoruje wielkość liter i spacje na końcach', () => {
    expect(checkAnswer('  LA Casa ', ['la casa'], es).verdict).toBe('correct');
  });

  it('akceptuje każdy wariant', () => {
    expect(checkAnswer('kiedyś', ['dawniej', 'kiedyś'], pl).verdict).toBe('correct');
    expect(checkAnswer('dawniej', ['dawniej', 'kiedyś'], pl).verdict).toBe('correct');
  });

  it('brak akcentu = prawie dobrze, z podświetleniem różnicy', () => {
    const r = checkAnswer('esta', ['está'], es);
    expect(r.verdict).toBe('almost');
    expect(r.diff).toEqual([
      { text: 'est', mark: false },
      { text: 'á', mark: true },
    ]);
  });

  it('brak ñ = prawie dobrze', () => {
    expect(checkAnswer('el ano', ['el año'], es).verdict).toBe('almost');
  });

  it('brak ¿ i ? przy braku akcentu = prawie dobrze, zaznacza brakujące znaki', () => {
    const r = checkAnswer('Como te llamas', ['¿Cómo te llamas?'], es);
    expect(r.verdict).toBe('almost');
    const marked = r.diff!.filter((p) => p.mark).map((p) => p.text).join('');
    expect(marked).toContain('¿');
    expect(marked).toContain('ó');
    expect(marked).toContain('?');
  });

  it('sama interpunkcja nie odbiera poprawnej odpowiedzi i nie zmienia zapisu wzorca', () => {
    const r = checkAnswer('antes ahora', ['antes... ahora'], es);
    expect(r.verdict).toBe('correct');
    expect(r.matched).toBe('antes... ahora');
    expect(r.diff).toBeNull();
    expect(checkAnswer('antes...ahora', ['antes... ahora'], es).verdict).toBe('correct');
    expect(checkAnswer('qué tal', ['¿Qué tal?'], es)).toMatchObject({ verdict: 'correct', matched: '¿Qué tal?' });
    expect(checkAnswer('hola', ['"hola"'], es).verdict).toBe('correct');
    expect(checkAnswer('bien ahora', ['bien-ahora'], es).verdict).toBe('correct');
    expect(checkAnswer('a b', ['a, b'], es).verdict).toBe('correct');
    expect(checkAnswer('a b', ['a; b'], es).verdict).toBe('correct');
    expect(checkAnswer('por aquí cerca', ['por aquí (cerca)'], es).verdict).toBe('correct');
    expect(checkAnswer("hola", ["'hola'"], es).verdict).toBe('correct');
  });

  it('brak akcentu zostaje „prawie”, nawet gdy interpunkcja też się różni', () => {
    expect(checkAnswer('que tal', ['¿Qué tal?'], es).verdict).toBe('almost');
    expect(checkAnswer('por aqui cerca', ['por aquí (cerca)'], es).verdict).toBe('almost');
  });

  it('akcent w złym miejscu / inna litera = źle', () => {
    expect(checkAnswer('la cosa', ['la casa'], es).verdict).toBe('wrong');
  });

  it('puste pole = źle', () => {
    expect(checkAnswer('   ', ['la casa'], es).verdict).toBe('wrong');
  });

  it('akcent w formie rozłożonej (NFD, np. macOS) też działa', () => {
    expect(checkAnswer('está', ['está'], es).verdict).toBe('correct');
  });

  it('rodzajnik wymagany: brak rodzajnika = źle', () => {
    expect(checkAnswer('casa', ['la casa'], es).verdict).toBe('wrong');
  });

  it('rodzajnik opcjonalny: brak rodzajnika = dobrze, ale zły rodzajnik tego samego typu też przechodzi', () => {
    expect(checkAnswer('casa', ['la casa'], esOpt).verdict).toBe('correct');
    expect(checkAnswer('la casa', ['la casa'], esOpt).verdict).toBe('correct');
  });

  it('rodzajnik opcjonalny + brak akcentu: nie podświetla brakującego rodzajnika', () => {
    const r = checkAnswer('canción', ['la cancion'], esOpt);
    expect(r.verdict).toBe('almost');
    expect(r.diff!.some((p) => p.mark && p.text.includes('la'))).toBe(false);
  });

  it('polskie ogonki bez ogonków = prawie dobrze', () => {
    expect(checkAnswer('zolty', ['żółty'], pl).verdict).toBe('almost');
    expect(checkAnswer('lodz', ['łódź'], pl).verdict).toBe('almost');
  });

  it('wybiera najlepszy wariant (correct > almost)', () => {
    const r = checkAnswer('el jugo', ['el zumo', 'el jugo'], es);
    expect(r.verdict).toBe('correct');
    expect(r.matched).toBe('el jugo');
  });

  it('warianty z arkusza: pełny zapis i każdy człon, bez urwanych ogonów', () => {
    const accept = (raw: string, lang: 'es' | 'pl') => [...splitVariants(raw, lang)];
    const opts = (lang: 'es' | 'pl') => ({ lang, articles: 'required' as const });
    const esRaw = 'caer bien / mal';
    expect(checkAnswer('caer mal', accept(esRaw, 'es'), opts('es')).verdict).toBe('correct');
    expect(checkAnswer('caer bien', accept(esRaw, 'es'), opts('es')).verdict).toBe('correct');
    expect(checkAnswer(esRaw, accept(esRaw, 'es'), opts('es')).verdict).toBe('correct');
    expect(checkAnswer('mal', accept(esRaw, 'es'), opts('es')).verdict).toBe('wrong');

    const como = 'trabajar de / como';
    expect(checkAnswer('trabajar como', accept(como, 'es'), opts('es')).verdict).toBe('correct');
    expect(checkAnswer('como', accept(como, 'es'), opts('es')).verdict).toBe('wrong');

    const plRaw = 'dobry wieczór; dobranoc';
    expect(checkAnswer('dobranoc', accept(plRaw, 'pl'), opts('pl')).verdict).toBe('correct');
    expect(checkAnswer(plRaw, accept(plRaw, 'pl'), opts('pl')).verdict).toBe('correct');

    const pair = 'mój, moja';
    expect(checkAnswer('moja', accept(pair, 'pl'), opts('pl')).verdict).toBe('correct');
    expect(checkAnswer('mój moja', accept(pair, 'pl'), opts('pl')).verdict).toBe('correct');

    const job = 'policjant(ka)';
    expect(checkAnswer('policjantka', accept(job, 'pl'), opts('pl')).verdict).toBe('correct');
    expect(checkAnswer('policjant', accept(job, 'pl'), opts('pl')).verdict).toBe('correct');

    const donde = '¿Hay un/una… por aquí (cerca)?';
    expect(checkAnswer('Hay una por aqui', accept(donde, 'es'), opts('es')).verdict).toBe('almost');
    expect(checkAnswer('Hay una por aquí cerca', accept(donde, 'es'), opts('es')).verdict).toBe('correct');
    expect(checkAnswer('Hay un', accept(donde, 'es'), opts('es')).verdict).toBe('wrong');
  });

  it('diffExpected nie podświetla spacji', () => {
    const parts = diffExpected('a b', 'ab');
    expect(parts.every((p) => !p.mark)).toBe(true);
  });
});

describe('learnEngine', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

  it('idealna runda: 2 odpowiedzi na słówko, na końcu kolejka pusta', () => {
    let r = startRound(ids);
    let n = 0;
    while (!isRoundDone(r)) {
      r = answerCurrent(r, true);
      n++;
      expect(n).toBeLessThan(100);
    }
    expect(n).toBe(ids.length * 2);
    expect(r.done).toHaveLength(7);
    expect(summarizeRound(r)).toMatchObject({ total: 7, flawless: 7, struggled: [] });
  });

  it('karta zaczyna od wyboru, po poprawnym wyborze wraca jako wpisywanie po kilku innych', () => {
    let r = startRound(ids);
    expect(currentItem(r)).toMatchObject({ wordId: 'a', step: 'choice' });
    r = answerCurrent(r, true);
    expect(r.queue[GAP_AFTER_CORRECT_CHOICE]).toMatchObject({ wordId: 'a', step: 'typing' });
  });

  it('błąd: słówko wraca do wyboru po kilku innych i liczy się jako pomyłka', () => {
    let r = startRound(ids);
    r = answerCurrent(r, false);
    expect(r.queue[GAP_AFTER_MISS]).toMatchObject({ wordId: 'a', step: 'choice', misses: 1 });
    expect(r.done).toHaveLength(0);
  });

  it('błąd na wpisywaniu cofa do wyboru', () => {
    let r = startRound(['a']);
    r = answerCurrent(r, true); // a: choice ✓ → typing
    expect(currentItem(r)).toMatchObject({ step: 'typing' });
    r = answerCurrent(r, false);
    expect(currentItem(r)).toMatchObject({ step: 'choice', misses: 1 });
  });

  it('jedno słówko: kolejka krótsza niż odstęp – wstawia na koniec bez błędu', () => {
    let r = startRound(['x']);
    r = answerCurrent(r, true);
    r = answerCurrent(r, true);
    expect(isRoundDone(r)).toBe(true);
  });

  it('nie mutuje poprzedniego stanu', () => {
    const r0 = startRound(ids);
    const snapshot = JSON.stringify(r0);
    answerCurrent(r0, false);
    expect(JSON.stringify(r0)).toBe(snapshot);
  });

  it('losowy gracz zawsze kończy rundę, a każde słówko trafia do „done” raz', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = seededRng(seed);
      let r = startRound(ids);
      let n = 0;
      while (!isRoundDone(r)) {
        r = answerCurrent(r, rng() < 0.6);
        if (++n > 2000) throw new Error('runda się nie kończy');
      }
      expect(r.done.map((d) => d.wordId).sort()).toEqual(ids);
    }
  });

  it('summarizeRound sortuje trudne słówka', () => {
    let r = startRound(['a', 'b']);
    r = answerCurrent(r, false); // a miss 1
    r = answerCurrent(r, true); // b choice
    while (!isRoundDone(r)) r = answerCurrent(r, true);
    const s = summarizeRound(r);
    expect(s.flawless).toBe(1);
    expect(s.struggled).toEqual([{ wordId: 'a', misses: 1 }]);
  });
});

const sampleWords: Word[] = parseWords(
  [
    'Blok,Notatnik,Hiszpański,Polski',
    'Rok 1 Blok 1,ES R1B1 – 01 A,casa,dom',
    'Rok 1 Blok 1,ES R1B1 – 01 A,mesa,stół',
    'Rok 1 Blok 1,ES R1B1 – 01 A,silla,krzesło',
    'Rok 1 Blok 1,ES R1B1 – 01 A,puerta,drzwi',
    'Rok 1 Blok 1,ES R1B1 – 02 B,perro,pies',
    'Rok 1 Blok 1,ES R1B1 – 02 B,gato,kot',
    'Rok 1 Blok 1,ES R1B1 – 02 B,duplicado,dom',
    'Rok 2 Blok 1,ES R2B1 – 01 C,ventana,okno',
  ].join('\n'),
);
const w = (es: string) => sampleWords.find((x) => x.es === es)!;

describe('makeChoices', () => {
  it('zwraca poprawną odpowiedź + rozpraszacze z najbliższego kręgu', () => {
    const tiers = [
      sampleWords.filter((x) => x.setId === w('casa').setId),
      sampleWords.filter((x) => x.blockId === w('casa').blockId),
      sampleWords,
    ];
    const c = makeChoices(w('casa'), tiers, 'pl-es', 4, seededRng(1));
    expect(c.options).toHaveLength(4);
    expect(c.options[c.correctIndex]).toBe('casa');
    expect(new Set(c.options).size).toBe(4);
    // zestaw A ma 4 słówka → wszystkie opcje z tego zestawu
    expect(c.options.sort()).toEqual(['casa', 'mesa', 'puerta', 'silla']);
  });

  it('dobiera z dalszych kręgów, gdy zestaw jest za mały', () => {
    const tiers = [[w('ventana')], sampleWords];
    const c = makeChoices(w('ventana'), tiers, 'pl-es', 4, seededRng(2));
    expect(c.options).toHaveLength(4);
    expect(c.options[c.correctIndex]).toBe('ventana');
  });

  it('nie dopuszcza dwóch opcji o tej samej treści (inna odpowiedź musi być unikalna)', () => {
    // „casa” i „duplicado” mają to samo polskie tłumaczenie „dom” – kierunek es-pl
    const c = makeChoices(w('casa'), [sampleWords], 'es-pl', 8, seededRng(3));
    expect(c.options.filter((o) => o === 'dom')).toHaveLength(1);
  });

  it('zwraca mniej opcji, gdy nie ma dość różnych odpowiedzi', () => {
    const c = makeChoices(w('casa'), [[w('casa'), w('mesa')]], 'pl-es', 4, seededRng(4));
    expect(c.options).toHaveLength(2);
  });
});

describe('progress', () => {
  it('poprawne wpisanie = opanowane, poprawny wybór = w trakcie', () => {
    const a = applyAnswer(undefined, 'choice', true, 10);
    expect(a).toEqual({ correct: 1, wrong: 0, stage: 'learning', lastSeen: 10 });
    const b = applyAnswer(a, 'typing', true, 20);
    expect(b.stage).toBe('mastered');
  });

  it('błąd cofa opanowane słówko do „w trakcie”', () => {
    const m = applyAnswer(applyAnswer(undefined, 'typing', true, 1), 'choice', false, 2);
    expect(m).toMatchObject({ stage: 'learning', wrong: 1, correct: 1 });
  });

  it('fiszka „Umiem” nie awansuje do opanowanych, ale nie cofa opanowanych', () => {
    expect(applyAnswer(undefined, 'flip', true, 1).stage).toBe('learning');
    const mastered = applyAnswer(undefined, 'typing', true, 1);
    expect(applyAnswer(mastered, 'flip', true, 2).stage).toBe('mastered');
  });

  it('mergeProgress wybiera nowszy wpis', () => {
    const a: ProgressData = {
      x: { correct: 1, wrong: 0, stage: 'learning', lastSeen: 10 },
      y: { correct: 5, wrong: 0, stage: 'mastered', lastSeen: 50 },
    };
    const b: ProgressData = {
      x: { correct: 2, wrong: 1, stage: 'mastered', lastSeen: 20 },
      y: { correct: 1, wrong: 0, stage: 'learning', lastSeen: 5 },
      z: { correct: 0, wrong: 1, stage: 'learning', lastSeen: 1 },
    };
    const m = mergeProgress(a, b);
    expect(m.x.lastSeen).toBe(20);
    expect(m.y.lastSeen).toBe(50);
    expect(m.z).toBeDefined();
  });

  it('stageCounts liczy etapy w danym kierunku', () => {
    const data: ProgressData = {
      [progressKey(w('casa').id, 'pl-es')]: { correct: 1, wrong: 0, stage: 'mastered', lastSeen: 1 },
      [progressKey(w('mesa').id, 'pl-es')]: { correct: 1, wrong: 0, stage: 'learning', lastSeen: 1 },
      [progressKey(w('silla').id, 'es-pl')]: { correct: 1, wrong: 0, stage: 'mastered', lastSeen: 1 },
    };
    const c = stageCounts(sampleWords, 'pl-es', data);
    expect(c).toMatchObject({ mastered: 1, learning: 1, new: sampleWords.length - 2, total: sampleWords.length });
  });
});

describe('pickRoundWords', () => {
  it('najpierw „w trakcie” (najtrudniejsze), potem nowe; pomija opanowane; respektuje rozmiar', () => {
    const data: ProgressData = {
      [progressKey(w('casa').id, 'pl-es')]: { correct: 3, wrong: 0, stage: 'mastered', lastSeen: 1 },
      [progressKey(w('mesa').id, 'pl-es')]: { correct: 1, wrong: 0, stage: 'learning', lastSeen: 1 },
      [progressKey(w('silla').id, 'pl-es')]: { correct: 0, wrong: 3, stage: 'learning', lastSeen: 1 },
    };
    const picked = pickRoundWords(sampleWords, 'pl-es', data, 4);
    expect(picked.map((x) => x.es)).toEqual(['silla', 'mesa', 'puerta', 'perro']);
    expect(picked.some((x) => x.es === 'casa')).toBe(false);
  });
});
