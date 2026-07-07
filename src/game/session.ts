import type { ExerciseFamily, ExerciseId, RepResult } from '../exercises/types';

/** Everything a finished workout hands to the game layer. */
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
