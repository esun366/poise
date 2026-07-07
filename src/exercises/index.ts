import type { ExerciseDef, ExerciseId } from './types';
import { squat, chairSquat } from './squat';
import { pushup, wallPushup } from './pushup';
import { jumpingJack } from './jumpingJack';
import { lunge } from './lunge';
import { situp } from './situp';

export const EXERCISES: ExerciseDef[] = [
  squat,
  pushup,
  jumpingJack,
  lunge,
  situp,
  chairSquat,
  wallPushup,
];

export const STANDARD_EXERCISES = EXERCISES.filter((e) => !e.gentle);
export const GENTLE_EXERCISES = EXERCISES.filter((e) => e.gentle);

export function getExercise(id: ExerciseId): ExerciseDef {
  const def = EXERCISES.find((e) => e.id === id);
  if (!def) throw new Error(`Unknown exercise: ${id}`);
  return def;
}

export type {
  ExerciseDef,
  ExerciseFamily,
  ExerciseId,
  RepResult,
  FormIssue,
  ExerciseTracker,
} from './types';
