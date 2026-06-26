import type { Flashcard } from './db';

/** Quality of recall, mapped to SM-2 grades. */
export type Grade = 'again' | 'hard' | 'good' | 'easy';

const QUALITY: Record<Grade, number> = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
};

/**
 * SM-2 spaced repetition. Returns the next scheduling fields for a card given a
 * recall grade. Implemented from the classic SuperMemo-2 algorithm with gentle
 * tuning so early reviews aren't punishing.
 */
export function schedule(card: Flashcard, grade: Grade, now = Date.now()): Partial<Flashcard> {
  const q = QUALITY[grade];
  let { ease, interval, reps, lapses } = card;

  if (q < 3) {
    // Lapse — relearn soon.
    reps = 0;
    interval = 0; // due again within the session / ~10 min
    lapses += 1;
  } else {
    reps += 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 3;
    else interval = Math.round(interval * ease);
  }

  // Update ease factor.
  ease = ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  ease = Math.max(1.3, ease);

  const dueDate = q < 3 ? now + 10 * 60_000 : now + interval * 86_400_000;

  return { ease, interval, reps, lapses, dueDate };
}

export function newCardDefaults(): Pick<Flashcard, 'ease' | 'interval' | 'reps' | 'lapses' | 'dueDate'> {
  return { ease: 2.5, interval: 0, reps: 0, lapses: 0, dueDate: Date.now() };
}

export function isDue(card: Flashcard, now = Date.now()): boolean {
  return card.dueDate <= now;
}
