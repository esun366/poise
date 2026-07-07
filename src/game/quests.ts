import type { SessionSummary } from './session';

export interface QuestDef {
  id: string;
  label: string;
  target: number;
  xpReward: number;
  /** How much progress a completed session contributes. */
  progressFrom(session: SessionSummary): number;
}

const POOL: QuestDef[] = [
  {
    id: 'reps-any-30',
    label: 'Complete 30 reps of anything',
    target: 30,
    xpReward: 60,
    progressFrom: (s) => s.reps.length,
  },
  {
    id: 'squat-15',
    label: 'Do 15 squats (chair squats count)',
    target: 15,
    xpReward: 50,
    progressFrom: (s) => (s.family === 'squat' ? s.reps.length : 0),
  },
  {
    id: 'pushup-10',
    label: 'Do 10 push-ups (wall push-ups count)',
    target: 10,
    xpReward: 50,
    progressFrom: (s) => (s.family === 'pushup' ? s.reps.length : 0),
  },
  {
    id: 'jacks-20',
    label: 'Do 20 jumping jacks',
    target: 20,
    xpReward: 40,
    progressFrom: (s) => (s.family === 'jumping-jack' ? s.reps.length : 0),
  },
  {
    id: 'lunge-12',
    label: 'Do 12 lunges',
    target: 12,
    xpReward: 50,
    progressFrom: (s) => (s.family === 'lunge' ? s.reps.length : 0),
  },
  {
    id: 'situp-15',
    label: 'Do 15 sit-ups',
    target: 15,
    xpReward: 50,
    progressFrom: (s) => (s.family === 'situp' ? s.reps.length : 0),
  },
  {
    id: 'form-85',
    label: 'Finish a workout with 85%+ average form',
    target: 1,
    xpReward: 70,
    progressFrom: (s) => (s.reps.length >= 5 && s.avgForm >= 85 ? 1 : 0),
  },
  {
    id: 'combo-8',
    label: 'Hit an 8-rep perfect combo',
    target: 1,
    xpReward: 60,
    progressFrom: (s) => (s.bestCombo >= 8 ? 1 : 0),
  },
  {
    id: 'workouts-2',
    label: 'Complete 2 workouts today',
    target: 2,
    xpReward: 50,
    progressFrom: (s) => (s.reps.length >= 5 ? 1 : 0),
  },
];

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
