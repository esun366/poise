import type { ExerciseId } from '../exercises';

export interface ProgramSegment {
  exerciseId: ExerciseId;
  targetReps: number;
}

export interface ProgramDef {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
  /** Awarded on top of rep XP for finishing every segment. */
  bonusXp: number;
  gentle?: boolean;
  segments: ProgramSegment[];
}

export const REST_SECONDS = 25;

export const PROGRAMS: ProgramDef[] = [
  {
    id: 'morning-starter',
    name: 'Morning Starter',
    emoji: '🌅',
    tagline: 'Wake up the whole body — joint-friendly',
    bonusXp: 40,
    gentle: true,
    segments: [
      { exerciseId: 'chair-squat', targetReps: 10 },
      { exerciseId: 'wall-pushup', targetReps: 10 },
      { exerciseId: 'jumping-jack', targetReps: 20 },
    ],
  },
  {
    id: 'quick-burn',
    name: 'Quick Burn',
    emoji: '⚡',
    tagline: '5 minutes, no excuses',
    bonusXp: 50,
    segments: [
      { exerciseId: 'jumping-jack', targetReps: 30 },
      { exerciseId: 'squat', targetReps: 10 },
      { exerciseId: 'situp', targetReps: 10 },
    ],
  },
  {
    id: 'leg-day',
    name: 'Leg Day',
    emoji: '🦿',
    tagline: 'Squats, lunges, and a cardio finisher',
    bonusXp: 60,
    segments: [
      { exerciseId: 'squat', targetReps: 15 },
      { exerciseId: 'lunge', targetReps: 12 },
      { exerciseId: 'jumping-jack', targetReps: 20 },
    ],
  },
  {
    id: 'full-body-blast',
    name: 'Full Body Blast',
    emoji: '🔥',
    tagline: 'The complete workout — earn that bonus',
    bonusXp: 80,
    segments: [
      { exerciseId: 'squat', targetReps: 15 },
      { exerciseId: 'pushup', targetReps: 10 },
      { exerciseId: 'lunge', targetReps: 12 },
      { exerciseId: 'situp', targetReps: 15 },
    ],
  },
];

export function getProgram(id: string): ProgramDef {
  const def = PROGRAMS.find((p) => p.id === id);
  if (!def) throw new Error(`Unknown program: ${id}`);
  return def;
}
