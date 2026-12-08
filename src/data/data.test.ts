import { describe, expect, it } from 'vitest';
import sampleCsv from './sample.csv?raw';
import { parseCsv, parseLocation, parseWords, splitVariants, wordId } from './parse';
import { buildTree, displaySetName, wordsOfSets } from './tree';

describe('parseCsv', () => {
  it('obsługuje cudzysłowy, przecinki w polach, "" i nowe linie w polu', () => {
    const rows = parseCsv('a,"b, c","d ""q"" e","x\ny"\n1,2,3,4');
    expect(rows).toEqual([
      ['a', 'b, c', 'd "q" e', 'x\ny'],
      ['1', '2', '3', '4'],
    ]);
  });

  it('obsługuje CRLF, BOM i puste linie', () => {
    const rows = parseCsv('﻿a,b\r\n\r\nc,d\r\n');
    expect(rows).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
  });
});

describe('splitVariants', () => {
  it('dzieli warianty po "/"', () => {
    expect(splitVariants('dawniej/kiedyś', 'pl')).toEqual(['dawniej', 'kiedyś', 'dawniej/kiedyś']);
    expect(splitVariants('dawniej / kiedyś', 'pl')).toEqual(['dawniej', 'kiedyś', 'dawniej / kiedyś']);
  });
  it('rozwija wspólny rzeczownik: el/la estudiante', () => {
    expect(splitVariants('el/la estudiante', 'es')).toEqual(['el estudiante', 'la estudiante', 'el/la estudiante']);
  });
  it('rozwija końcówki żeńskie: amigo/a, niños/as, profesor/a', () => {
    expect(splitVariants('amigo/a', 'es')).toEqual(['amigo', 'amiga', 'amigo/a']);
    expect(splitVariants('los niños/as', 'es')).toEqual(['los niños', 'los niñas', 'los niños/as']);
    expect(splitVariants('profesor/a', 'es')).toEqual(['profesor', 'profesora', 'profesor/a']);
  });
  it('nie dzieli wewnątrz nawiasów', () => {
    expect(splitVariants('(él/ella) habla', 'es')).toEqual(['(él/ella) habla']);
  });
  it('zwykły tekst zostaje jednym wariantem', () => {
    expect(splitVariants('la casa', 'es')).toEqual(['la casa']);
  });

  it('średnik rozdziela znaczenia i zostawia pełny zapis', () => {
    expect(splitVariants('dobry wieczór; dobranoc', 'pl')).toEqual([
      'dobry wieczór',
      'dobranoc',
      'dobry wieczór; dobranoc',
    ]);
    expect(splitVariants('widzieć; oglądać', 'pl')).toEqual(['widzieć', 'oglądać', 'widzieć; oglądać']);
  });

  it('przecinek tylko między pojedynczymi słowami; policjant(ka) to dwie formy', () => {
    expect(splitVariants('mój, moja', 'pl')).toEqual(['mój', 'moja', 'mój, moja']);
    expect(splitVariants('lekarz, lekarka', 'pl')).toEqual(['lekarz', 'lekarka', 'lekarz, lekarka']);
    expect(splitVariants('policjant(ka)', 'pl')).toEqual(['policjant', 'policjantka', 'policjant(ka)']);
    // przecinek w dopisku nie rozcina znaczenia
    expect(splitVariants('być (cecha, tożsamość)', 'pl')).toEqual(['być', 'być (cecha, tożsamość)']);
  });

  it('ukośnik z niepełnym członem dokleja wspólny kontekst, a nie urwany ogon', () => {
    expect(splitVariants('caer bien / mal', 'es')).toEqual(['caer bien', 'caer mal', 'caer bien / mal']);
    expect(splitVariants('trabajar de / como', 'es')).toEqual(['trabajar de', 'trabajar como', 'trabajar de / como']);
    expect(splitVariants('en esa / aquella época', 'es')).toEqual([
      'en esa época',
      'en aquella época',
      'en esa / aquella época',
    ]);
    expect(splitVariants('caer bien / mal', 'es')).not.toContain('mal');
    expect(splitVariants('trabajar de / como', 'es')).not.toContain('como');
  });

  it('pełne alternatywy po ukośniku zostają bez sklejania', () => {
    expect(splitVariants('encantado / encantada', 'es')).toEqual([
      'encantado',
      'encantada',
      'encantado / encantada',
    ]);
    expect(splitVariants('el profesor / la profesora', 'es')).toEqual([
      'el profesor',
      'la profesora',
      'el profesor / la profesora',
    ]);
  });

  it('opcjonalne (cerca) i rodzajnik un/una nie dają fragmentu „¿Hay un”', () => {
    const v = splitVariants('¿Hay un/una… por aquí (cerca)?', 'es');
    expect(v).not.toContain('¿Hay un');
    expect(v).toEqual([
      '¿Hay un… por aquí?',
      '¿Hay una… por aquí?',
      '¿Hay un… por aquí (cerca)?',
      '¿Hay una… por aquí (cerca)?',
      '¿Hay un/una… por aquí (cerca)?',
    ]);
    // nawias jest opcjonalny także przy wpisywaniu – interpunkcja znika przy porównaniu
    expect(v.some((x) => x.includes('(cerca)'))).toBe(true);
  });
});

describe('parseLocation', () => {
  it('czyta „Rok 2 Blok 2”', () => {
    expect(parseLocation('Rok 2 Blok 2', 'cokolwiek')).toEqual({ rok: 2, blokNr: 2 });
  });
  it('gdy Blok pusty – bierze kod R2B2 z nazwy zestawu', () => {
    expect(parseLocation('', 'ES R2B2 – 01 Dawniej i dziś')).toEqual({ rok: 2, blokNr: 2 });
    expect(parseLocation('', 'ES R1B2 – 01 Dom')).toEqual({ rok: 1, blokNr: 2 });
  });
  it('gdy nic nie pasuje – null (grupa „Inne”)', () => {
    expect(parseLocation('', 'Różne')).toEqual({ rok: null, blokNr: null });
  });
  it('Blok z samym rokiem + kod w nazwie zestawu', () => {
    expect(parseLocation('Rok 3', 'ES R3B4 – 02 Coś')).toEqual({ rok: 3, blokNr: 4 });
  });
});

describe('wordId', () => {
  it('jest stabilne i niezależne od wielkości liter / spacji', () => {
    expect(wordId('La Casa', 'dom')).toBe(wordId(' la  casa ', 'DOM'));
  });
  it('różni się dla różnych słówek', () => {
    expect(wordId('casa', 'dom')).not.toBe(wordId('casa', 'domek'));
  });
});

describe('parseWords', () => {
  it('wczytuje dane przykładowe', () => {
    const words = parseWords(sampleCsv);
    expect(words.length).toBeGreaterThan(60);
    expect(new Set(words.map((w) => w.id)).size).toBe(words.length);
    const ids = words.map((w) => w.id);
    expect(ids.every(Boolean)).toBe(true);
  });

  it('warianty z "/" trafiają do esVariants / plVariants', () => {
    const words = parseWords(sampleCsv);
    const antes = words.find((w) => w.es === 'antes')!;
    expect(antes.plVariants).toEqual(['dawniej', 'kiedyś', 'dawniej/kiedyś']);
    const vecino = words.find((w) => w.es.startsWith('el vecino'))!;
    expect(vecino.esVariants).toEqual(['el vecino', 'la vecina', 'el vecino/la vecina']);
  });

  it('działa bez nagłówka (kolejność domyślna) i pomija wiersze bez tłumaczenia', () => {
    const words = parseWords('Rok 1 Blok 1,ES R1B1 – 01 X,casa,dom,Mi casa,a.pdf\nRok 1 Blok 1,ES R1B1 – 01 X,vacío,,,\n');
    expect(words).toHaveLength(1);
    expect(words[0].pl).toBe('dom');
  });

  it('kolejność kolumn nie ma znaczenia, gdy jest nagłówek', () => {
    const words = parseWords('Polski,Hiszpański,Notatnik,Blok\ndom,la casa,ES R2B1 – 01 Dom,Rok 2 Blok 1');
    expect(words[0].es).toBe('la casa');
    expect(words[0].rok).toBe(2);
    expect(words[0].blokNr).toBe(1);
  });

  it('pomija duplikaty w tym samym zestawie', () => {
    const csv = 'Blok,Notatnik,Hiszpański,Polski\nRok 1 Blok 1,Z,casa,dom\nRok 1 Blok 1,Z,casa,dom';
    expect(parseWords(csv)).toHaveLength(1);
  });

  it('rzuca czytelny błąd, gdy pod linkiem jest HTML', () => {
    expect(() => parseWords('<!DOCTYPE html><html></html>')).toThrow(/HTML/);
  });
});

describe('buildTree', () => {
  const words = parseWords(sampleCsv);
  const tree = buildTree(words);

  it('układa Rok → Blok → Zestaw w kolejności, „Inne” na końcu', () => {
    expect(tree.map((y) => y.name)).toEqual(['Rok 1', 'Rok 2', 'Inne']);
    const rok2 = tree.find((y) => y.name === 'Rok 2')!;
    expect(rok2.blocks.map((b) => b.name)).toEqual(['Blok 1', 'Blok 2']);
    expect(rok2.blocks[1].sets.map((s) => s.name)).toEqual(['01 Dawniej i dziś', '02 Podróże']);
  });

  it('zestaw z pustą kolumną Blok trafia do właściwego bloku dzięki kodowi R1B2', () => {
    const rok1 = tree.find((y) => y.name === 'Rok 1')!;
    expect(rok1.blocks.map((b) => b.name)).toEqual(['Blok 1', 'Blok 2']);
    expect(rok1.blocks[1].sets[0].fullName).toBe('ES R1B2 – 01 Dom');
  });

  it('zestaw bez rozpoznanego bloku ląduje w „Inne”', () => {
    const inne = tree.find((y) => y.name === 'Inne')!;
    expect(inne.blocks[0].sets[0].name).toBe('Różne');
  });

  it('displaySetName obcina prefiks', () => {
    expect(displaySetName('ES R2B2 – 01 Dawniej i dziś')).toBe('01 Dawniej i dziś');
    expect(displaySetName('Różne')).toBe('Różne');
  });

  it('wordsOfSets zwraca unikalne słówka wybranych zestawów', () => {
    const set = tree[1].blocks[1].sets[0];
    const picked = wordsOfSets(tree, new Set([set.id, set.id]));
    expect(picked).toHaveLength(set.words.length);
  });
});
