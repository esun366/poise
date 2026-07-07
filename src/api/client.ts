/**
 * Thin client for the Poise API. All calls go through the Vite dev proxy
 * (`/api` → localhost:3001). The auth token lives in localStorage so login
 * survives reloads; the app works fully offline when logged out.
 */

const TOKEN_KEY = 'poise-token';

export interface ApiUser {
  username: string;
  displayName: string;
  totalXp: number;
  totalReps: number;
  crew: { id: number; name: string; code: string } | null;
}

export interface LeaderboardRow {
  rank: number;
  username: string;
  displayName: string;
  xp: number;
  you: boolean;
}

export interface CrewMember {
  username: string;
  displayName: string;
  totalXp: number;
  weeklyXp: number;
}

export interface CrewDetail {
  id: number;
  name: string;
  code: string;
  members: CrewMember[];
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) setToken(null);
    throw new ApiError((body as { error?: string }).error ?? `Request failed (${res.status})`);
  }
  return body as T;
}

export const api = {
  signup: (username: string, password: string, displayName: string) =>
    request<{ token: string; user: ApiUser }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ username, password, displayName }),
    }),
  login: (username: string, password: string) =>
    request<{ token: string; user: ApiUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  me: () => request<{ user: ApiUser }>('/api/me'),
  postSession: (session: { exerciseId: string; reps: number; xp: number; avgForm: number }) =>
    request<{ user: ApiUser }>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(session),
    }),
  syncLocal: (xp: number, reps: number) =>
    request<{ user: ApiUser }>('/api/sync-local', {
      method: 'POST',
      body: JSON.stringify({ xp, reps }),
    }),
  leaderboard: (scope: 'global' | 'crew', period: 'week' | 'all') =>
    request<{ rows: LeaderboardRow[] }>(`/api/leaderboard?scope=${scope}&period=${period}`),
  createCrew: (name: string) =>
    request<{ crew: CrewDetail }>('/api/crews', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
  joinCrew: (code: string) =>
    request<{ crew: CrewDetail }>('/api/crews/join', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  leaveCrew: () => request<{ ok: true }>('/api/crews/leave', { method: 'POST' }),
  myCrew: () => request<{ crew: CrewDetail | null }>('/api/crews/me'),
};
