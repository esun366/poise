/** XP needed to advance FROM the given level to the next. */
export function xpToNext(level: number): number {
  return 100 + (level - 1) * 50;
}

export interface LevelInfo {
  level: number;
  /** XP accumulated within the current level. */
  intoLevel: number;
  /** XP needed to reach the next level. */
  toNext: number;
  title: string;
}

const TITLES: Array<[minLevel: number, title: string]> = [
  [1, 'Rookie'],
  [3, 'Mover'],
  [5, 'Athlete'],
  [8, 'Warrior'],
  [12, 'Champion'],
  [17, 'Titan'],
  [25, 'Legend'],
];

export function levelFromXp(totalXp: number): LevelInfo {
  let level = 1;
  let remaining = totalXp;
  while (remaining >= xpToNext(level)) {
    remaining -= xpToNext(level);
    level += 1;
  }
  let title = TITLES[0][1];
  for (const [min, t] of TITLES) {
    if (level >= min) title = t;
  }
  return { level, intoLevel: remaining, toNext: xpToNext(level), title };
}

/** Combo multiplier: +5% per consecutive good-form rep, capped at 2×. */
export function comboMultiplier(combo: number): number {
  return 1 + Math.min(combo, 20) * 0.05;
}

/** XP for one rep: base scaled by form quality (50%–100%) and combo. */
export function repXp(baseXp: number, formScore: number, combo: number): number {
  const formFactor = 0.5 + (formScore / 100) * 0.5;
  return Math.round(baseXp * formFactor * comboMultiplier(combo));
}

/** A rep at or above this form score keeps the combo alive. */
export const COMBO_FORM_THRESHOLD = 80;
