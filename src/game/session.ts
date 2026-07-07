import type { ExerciseFamily, ExerciseId, RepResult } from '../exercises/types';

/** Everything a finished strength workout hands to the game layer. */
export interface SessionSummary {
  exerciseId: ExerciseId;
  /** Movement family — gentle variants share quest credit with their family. */
  family: ExerciseFamily;
  reps: RepResult[];
  /** XP earned from reps during the session (combo multipliers included). */
  repXp: number;
  bestCombo: number;
  avgForm: number;
  durationMs: number;
}

export type CardioActivity = 'walk' | 'run' | 'bike';

/** A manually logged cardio session (GPS recording can feed this later). */
export interface CardioSummary {
  activity: CardioActivity;
  km: number;
  minutes: number;
  xp: number;
}

/**
 * One completed workout of any kind, as seen by quests and profile logic.
 * A single exercise is a one-segment strength event; a program has several.
 */
export type WorkoutEvent =
  | { kind: 'strength'; segments: SessionSummary[]; isProgram: boolean }
  | { kind: 'cardio'; cardio: CardioSummary };

export function summarizeSession(
  exerciseId: ExerciseId,
  family: ExerciseFamily,
  reps: RepResult[],
  repXp: number,
  bestCombo: number,
  durationMs: number,
): SessionSummary {
  const avgForm =
    reps.length === 0 ? 0 : Math.round(reps.reduce((s, r) => s + r.formScore, 0) / reps.length);
  return { exerciseId, family, reps, repXp, bestCombo, avgForm, durationMs };
}

export function totalReps(e: WorkoutEvent): number {
  return e.kind === 'strength' ? e.segments.reduce((s, seg) => s + seg.reps.length, 0) : 0;
}

/** Whether this workout is substantial enough to feed the daily streak. */
export function countsForStreak(e: WorkoutEvent): boolean {
  if (e.kind === 'cardio') return e.cardio.minutes >= 10;
  return totalReps(e) >= 5;
}

const CARDIO_RATES: Record<CardioActivity, { perMin: number; perKm: number }> = {
  walk: { perMin: 4, perKm: 10 },
  run: { perMin: 9, perKm: 15 },
  bike: { perMin: 6, perKm: 8 },
};

export function cardioXp(activity: CardioActivity, km: number, minutes: number): number {
  const rate = CARDIO_RATES[activity];
  return Math.round(minutes * rate.perMin + km * rate.perKm);
}
