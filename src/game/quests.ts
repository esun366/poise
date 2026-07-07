import type { ExerciseFamily } from '../exercises/types';
import { totalReps, type WorkoutEvent } from './session';

export interface QuestDef {
  id: string;
  label: string;
  target: number;
  xpReward: number;
  /** How much progress a completed workout contributes. */
  progressFrom(e: WorkoutEvent): number;
}

function familyReps(e: WorkoutEvent, family: ExerciseFamily): number {
  if (e.kind !== 'strength') return 0;
  return e.segments
    .filter((s) => s.family === family)
    .reduce((sum, s) => sum + s.reps.length, 0);
}

const POOL: QuestDef[] = [
  {
    id: 'reps-any-30',
    label: 'Complete 30 reps of anything',
    target: 30,
    xpReward: 60,
    progressFrom: totalReps,
  },
  {
    id: 'squat-15',
    label: 'Do 15 squats (chair squats count)',
    target: 15,
    xpReward: 50,
    progressFrom: (e) => familyReps(e, 'squat'),
  },
  {
    id: 'pushup-10',
    label: 'Do 10 push-ups (wall push-ups count)',
    target: 10,
    xpReward: 50,
    progressFrom: (e) => familyReps(e, 'pushup'),
  },
  {
    id: 'jacks-20',
    label: 'Do 20 jumping jacks',
    target: 20,
    xpReward: 40,
    progressFrom: (e) => familyReps(e, 'jumping-jack'),
  },
  {
    id: 'lunge-12',
    label: 'Do 12 lunges',
    target: 12,
    xpReward: 50,
    progressFrom: (e) => familyReps(e, 'lunge'),
  },
  {
    id: 'situp-15',
    label: 'Do 15 sit-ups',
    target: 15,
    xpReward: 50,
    progressFrom: (e) => familyReps(e, 'situp'),
  },
  {
    id: 'form-85',
    label: 'Finish a workout with 85%+ average form',
    target: 1,
    xpReward: 70,
    progressFrom: (e) =>
      e.kind === 'strength' &&
      e.segments.some((s) => s.reps.length >= 5 && s.avgForm >= 85)
        ? 1
        : 0,
  },
  {
    id: 'combo-8',
    label: 'Hit an 8-rep perfect combo',
    target: 1,
    xpReward: 60,
    progressFrom: (e) =>
      e.kind === 'strength' && e.segments.some((s) => s.bestCombo >= 8) ? 1 : 0,
  },
  {
    id: 'workouts-2',
    label: 'Complete 2 workouts today',
    target: 2,
    xpReward: 50,
    progressFrom: (e) => (countsAsWorkout(e) ? 1 : 0),
  },
  {
    id: 'program-1',
    label: 'Complete a workout program',
    target: 1,
    xpReward: 80,
    progressFrom: (e) => (e.kind === 'strength' && e.isProgram ? 1 : 0),
  },
  {
    id: 'cardio-20min',
    label: 'Log 20 minutes of cardio',
    target: 20,
    xpReward: 60,
    progressFrom: (e) => (e.kind === 'cardio' ? Math.round(e.cardio.minutes) : 0),
  },
  {
    id: 'cardio-2k',
    label: 'Cover 2 km (1.2 mi) of cardio',
    target: 2,
    xpReward: 50,
    progressFrom: (e) => (e.kind === 'cardio' ? e.cardio.km : 0),
  },
];

function countsAsWorkout(e: WorkoutEvent): boolean {
  if (e.kind === 'cardio') return e.cardio.minutes >= 10;
  return totalReps(e) >= 5;
}

export interface QuestState {
  questId: string;
  progress: number;
  completed: boolean;
}

/** Deterministically pick 3 daily quests from the pool based on the date. */
export function questsForDay(dayKey: string): QuestDef[] {
  let seed = 0;
  for (const ch of dayKey) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const indices: number[] = [];
  while (indices.length < 3) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const i = seed % POOL.length;
    if (!indices.includes(i)) indices.push(i);
  }
  return indices.map((i) => POOL[i]);
}

export function getQuestDef(questId: string): QuestDef | undefined {
  return POOL.find((q) => q.id === questId);
}
