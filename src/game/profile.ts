import type { ExerciseId } from '../exercises/types';
import { levelFromXp } from './levels';
import { getQuestDef, questsForDay, type QuestState } from './quests';
import {
  countsForStreak,
  totalReps,
  type CardioActivity,
  type WorkoutEvent,
} from './session';

export interface Profile {
  xp: number;
  streak: { count: number; lastWorkoutDay: string };
  totals: {
    reps: number;
    workouts: number;
    byExercise: Partial<Record<ExerciseId, number>>;
    cardio: {
      sessions: number;
      km: number;
      minutes: number;
      byActivity: Partial<Record<CardioActivity, number>>;
    };
  };
  bestCombo: number;
  /** Daily quest progress; regenerated when the day changes. */
  questDay: string;
  quests: QuestState[];
  settings: { voiceCues: boolean; sound: boolean; units: 'km' | 'mi' };
}

const STORAGE_KEY = 'poise-profile-v1';

/** Local calendar date as YYYY-MM-DD. */
export function todayKey(): string {
  return new Date().toLocaleDateString('en-CA');
}

function freshProfile(): Profile {
  return {
    xp: 0,
    streak: { count: 0, lastWorkoutDay: '' },
    totals: {
      reps: 0,
      workouts: 0,
      byExercise: {},
      cardio: { sessions: 0, km: 0, minutes: 0, byActivity: {} },
    },
    bestCombo: 0,
    questDay: '',
    quests: [],
    settings: { voiceCues: true, sound: true, units: 'mi' },
  };
}

export function loadProfile(): Profile {
  let profile = freshProfile();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Profile>;
      const fresh = freshProfile();
      // Deep-merge the nested objects so profiles saved by older versions of
      // the app pick up newly added fields (e.g. cardio totals, units).
      profile = {
        ...fresh,
        ...parsed,
        totals: {
          ...fresh.totals,
          ...parsed.totals,
          cardio: { ...fresh.totals.cardio, ...parsed.totals?.cardio },
        },
        settings: { ...fresh.settings, ...parsed.settings },
      } as Profile;
    }
  } catch {
    // Corrupted storage — start fresh rather than crash.
  }
  return refreshQuests(profile);
}

export function saveProfile(profile: Profile): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

/** Regenerate daily quests if the calendar day has rolled over. */
export function refreshQuests(profile: Profile): Profile {
  const day = todayKey();
  if (profile.questDay === day) return profile;
  return {
    ...profile,
    questDay: day,
    quests: questsForDay(day).map((q) => ({ questId: q.id, progress: 0, completed: false })),
  };
}

export interface WorkoutEvents {
  xpGained: number;
  questXp: number;
  programBonusXp: number;
  completedQuests: string[];
  leveledUpTo: number | null;
  streak: number;
  streakExtended: boolean;
}

/**
 * Fold a finished workout (single exercise, program, or cardio) into the
 * profile; returns events for the summary UI.
 */
export function applyWorkout(
  profile: Profile,
  event: WorkoutEvent,
  programBonusXp = 0,
): { profile: Profile; events: WorkoutEvents } {
  const p = structuredClone(refreshQuests(profile));
  const before = levelFromXp(p.xp);
  const day = todayKey();

  // Quests
  let questXp = 0;
  const completedQuests: string[] = [];
  for (const state of p.quests) {
    if (state.completed) continue;
    const def = getQuestDef(state.questId);
    if (!def) continue;
    state.progress = Math.min(def.target, state.progress + def.progressFrom(event));
    if (state.progress >= def.target) {
      state.completed = true;
      questXp += def.xpReward;
      completedQuests.push(def.label);
    }
  }

  // Streak — only meaningful workouts keep the flame alive.
  let streakExtended = false;
  if (countsForStreak(event) && p.streak.lastWorkoutDay !== day) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = yesterday.toLocaleDateString('en-CA');
    p.streak.count = p.streak.lastWorkoutDay === yesterdayKey ? p.streak.count + 1 : 1;
    p.streak.lastWorkoutDay = day;
    streakExtended = true;
  }

  // Totals + XP
  let baseXp: number;
  if (event.kind === 'strength') {
    baseXp = event.segments.reduce((s, seg) => s + seg.repXp, 0);
    p.totals.reps += totalReps(event);
    p.totals.workouts += 1;
    for (const seg of event.segments) {
      p.totals.byExercise[seg.exerciseId] =
        (p.totals.byExercise[seg.exerciseId] ?? 0) + seg.reps.length;
      p.bestCombo = Math.max(p.bestCombo, seg.bestCombo);
    }
  } else {
    baseXp = event.cardio.xp;
    p.totals.workouts += 1;
    p.totals.cardio.sessions += 1;
    p.totals.cardio.km += event.cardio.km;
    p.totals.cardio.minutes += event.cardio.minutes;
    p.totals.cardio.byActivity[event.cardio.activity] =
      (p.totals.cardio.byActivity[event.cardio.activity] ?? 0) + event.cardio.km;
  }
  const xpGained = baseXp + questXp + programBonusXp;
  p.xp += xpGained;

  const after = levelFromXp(p.xp);
  return {
    profile: p,
    events: {
      xpGained,
      questXp,
      programBonusXp,
      completedQuests,
      leveledUpTo: after.level > before.level ? after.level : null,
      streak: p.streak.count,
      streakExtended,
    },
  };
}
