import type { ExerciseId } from '../exercises/types';
import { levelFromXp } from './levels';
import { getQuestDef, questsForDay, type QuestState } from './quests';
import type { SessionSummary } from './session';

export interface Profile {
  xp: number;
  streak: { count: number; lastWorkoutDay: string };
  totals: {
    reps: number;
    workouts: number;
    byExercise: Partial<Record<ExerciseId, number>>;
  };
  bestCombo: number;
  /** Daily quest progress; regenerated when the day changes. */
  questDay: string;
  quests: QuestState[];
  settings: { voiceCues: boolean; sound: boolean };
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
    totals: { reps: 0, workouts: 0, byExercise: {} },
    bestCombo: 0,
    questDay: '',
    quests: [],
    settings: { voiceCues: true, sound: true },
  };
}

export function loadProfile(): Profile {
  let profile = freshProfile();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) profile = { ...profile, ...(JSON.parse(raw) as Profile) };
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

export interface SessionEvents {
  xpGained: number;
  questXp: number;
  completedQuests: string[];
  leveledUpTo: number | null;
  streak: number;
  streakExtended: boolean;
}

/** Fold a finished session into the profile; returns events for the summary UI. */
export function applySession(
  profile: Profile,
  session: SessionSummary,
): { profile: Profile; events: SessionEvents } {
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
    state.progress = Math.min(def.target, state.progress + def.progressFrom(session));
    if (state.progress >= def.target) {
      state.completed = true;
      questXp += def.xpReward;
      completedQuests.push(def.label);
    }
  }

  // Streak — only meaningful workouts (5+ reps) keep the flame alive.
  let streakExtended = false;
  if (session.reps.length >= 5 && p.streak.lastWorkoutDay !== day) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = yesterday.toLocaleDateString('en-CA');
    p.streak.count = p.streak.lastWorkoutDay === yesterdayKey ? p.streak.count + 1 : 1;
    p.streak.lastWorkoutDay = day;
    streakExtended = true;
  }

  // Totals + XP
  p.xp += session.repXp + questXp;
  p.totals.reps += session.reps.length;
  p.totals.workouts += 1;
  p.totals.byExercise[session.exerciseId] =
    (p.totals.byExercise[session.exerciseId] ?? 0) + session.reps.length;
  p.bestCombo = Math.max(p.bestCombo, session.bestCombo);

  const after = levelFromXp(p.xp);
  return {
    profile: p,
    events: {
      xpGained: session.repXp + questXp,
      questXp,
      completedQuests,
      leveledUpTo: after.level > before.level ? after.level : null,
      streak: p.streak.count,
      streakExtended,
    },
  };
}
