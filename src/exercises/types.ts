import type { Landmark } from '../pose/landmarks';

export type ExerciseId =
  | 'squat'
  | 'pushup'
  | 'jumping-jack'
  | 'lunge'
  | 'situp'
  | 'chair-squat'
  | 'wall-pushup';

/** Movement family — variants share quest credit with their family. */
export type ExerciseFamily = 'squat' | 'pushup' | 'jumping-jack' | 'lunge' | 'situp';

export interface FormIssue {
  /** Stable id so the same cue isn't spoken repeatedly. */
  id: string;
  /** Short human message, also used for speech cues. */
  message: string;
  /** Points deducted from the rep's form score. */
  penalty: number;
}

export interface RepResult {
  /** 0–100, after penalties. */
  formScore: number;
  issues: FormIssue[];
  durationMs: number;
}

export interface FrameUpdate {
  /** Emitted once when a rep completes. */
  rep?: RepResult;
  /** Coarse phase label for the HUD, e.g. "down" / "up". */
  phase: string;
  /** Blocking guidance, e.g. "step back so your whole body is visible". */
  guidance?: string;
}

export interface ExerciseTracker {
  update(lms: Landmark[], timestampMs: number): FrameUpdate;
  reset(): void;
}

export interface ExerciseDef {
  id: ExerciseId;
  family: ExerciseFamily;
  /** Lower-impact variant shown in the "gentle mode" section. */
  gentle?: boolean;
  name: string;
  emoji: string;
  tagline: string;
  /** Base XP for a perfect-form rep, before combo multipliers. */
  xpPerRep: number;
  /** Landmarks that must be visible for tracking to run. */
  requiredLandmarks: readonly number[];
  /** Setup guidance shown before the workout starts. */
  setup: string;
  tips: string[];
  createTracker(): ExerciseTracker;
}
