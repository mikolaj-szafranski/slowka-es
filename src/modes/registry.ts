/**
 * Rejestr trybów nauki – ekran główny buduje przyciski z tej listy.
 *
 * Jak dodać nowy tryb (np. powtórki rozłożone w czasie):
 *  1. Utwórz folder src/modes/<nazwa>/ z komponentem przyjmującym ModeProps (patrz modes/types.ts).
 *     Postęp zapisuj przez useProgress().record(...), a słówka bierz z props.words.
 *  2. Dodaj wpis poniżej. Nic więcej nie trzeba zmieniać.
 */
import { FlashcardsMode } from './flashcards/FlashcardsMode';
import { LearnMode } from './learn/LearnMode';
import { TestMode } from './test/TestMode';
import type { ModeDef } from './types';

export const modes: ModeDef[] = [
  { id: 'learn', label: 'Learn', icon: '🧠', component: LearnMode },
  { id: 'flashcards', label: 'Fiszki', icon: '🗂️', component: FlashcardsMode },
  { id: 'test', label: 'Test', icon: '📝', component: TestMode },
];

export const modeById = (id: string): ModeDef | undefined => modes.find((m) => m.id === id);
