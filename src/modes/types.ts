import type { ComponentType } from 'react';
import type { Settings } from '../storage/SettingsContext';
import type { Direction, Word } from '../types';

/** Wszystko, co dostaje każdy tryb nauki od aplikacji. */
export interface ModeProps {
  /** Słówka z zaznaczonych zestawów (unikalne). */
  words: Word[];
  /** Cała baza słówek – np. do losowania błędnych odpowiedzi w pytaniach wyboru. */
  allWords: Word[];
  direction: Direction;
  articles: Settings['articles'];
  /** Powrót na ekran główny. */
  onExit: () => void;
}

/** Opis trybu na liście (ekran główny). Patrz modes/registry.ts. */
export interface ModeDef {
  /** Unikalny identyfikator, np. 'learn'. */
  id: string;
  label: string;
  icon: string;
  component: ComponentType<ModeProps>;
}
