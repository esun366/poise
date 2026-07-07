import { useCallback, useEffect, useState } from 'react';
import {
  api,
  ApiError,
  setToken,
  type ApiUser,
  type CrewDetail,
  type LeaderboardRow,
} from '../api/client';
import { levelFromXp } from '../game/levels';

interface Props {
  user: ApiUser | null;
  onUser(user: ApiUser | null): void;
  /** Local XP/reps to import into a fresh account so offline progress counts. */
  localTotals: { xp: number; reps: number };
  onBack(): void;
}

export function SocialScreen({ user, onUser, localTotals, onBack }: Props) {
  return (
    <div className="social">
      <div className="social-header">
        <button className="btn btn-secondary btn-small" onClick={onBack}>
          ← Home
        </button>
        <h1>Leaderboard & Crews</h1>
      </div>
      {user ? (
        <LoggedIn user={user} onUser={onUser} />
      ) : (
        <AuthCard onUser={onUser} localTotals={localTotals} />
      )}
    </div>
  );
}

function AuthCard({
  onUser,
  localTotals,
}: {
  onUser(user: ApiUser): void;
  localTotals: { xp: number; reps: number };
}) {
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result =
        mode === 'signup'
          ? await api.signup(username, password, displayName)
          : await api.login(username, password);
      setToken(result.token);
      let finalUser = result.user;
      if (localTotals.xp > 0) {
        // Bring pre-account local progress along (server takes the max).
        finalUser = (await api.syncLocal(localTotals.xp, localTotals.reps)).user;
      }
      onUser(finalUser);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server — is it running?');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card auth-card">
      <div className="auth-tabs">
        <button
          className={mode === 'signup' ? 'active' : ''}
          onClick={() => setMode('signup')}
        >
          Sign up
        </button>
        <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>
          Log in
        </button>
      </div>
      <p className="section-note">
        Compete with friends and family. Your workouts stay on your device — only XP totals are
        shared.
      </p>
      <form onSubmit={submit} className="auth-form">
        <input
          placeholder="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
        />
        {mode === 'signup' && (
          <input
            placeholder="display name (shown on leaderboards)"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        )}
        <input
          type="password"
          placeholder="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
        />
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-primary" disabled={busy}>
          {busy ? '…' : mode === 'signup' ? 'Create account' : 'Log in'}
        </button>
      </form>
    </div>
  );
}

function LoggedIn({ user, onUser }: { user: ApiUser; onUser(user: ApiUser | null): void }) {
  const [scope, setScope] = useState<'global' | 'crew'>('global');
  const [period, setPeriod] = useState<'week' | 'all'>('week');
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [crew, setCrew] = useState<CrewDetail | null>(null);
  const [crewName, setCrewName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const level = levelFromXp(user.totalXp);

  const refresh = useCallback(async () => {
    try {
      const [lb, myCrew] = await Promise.all([api.leaderboard(scope, period), api.myCrew()]);
      setRows(lb.rows);
      setCrew(myCrew.crew);
      setError('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server');
    }
  }, [scope, period]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function crewAction(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
      const me = await api.me();
      onUser(me.user);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server');
    }
  }

  return (
    <>
      <div className="card you-card">
        <div>
          <strong>{user.displayName}</strong>
          <p className="section-note">
            @{user.username} · Level {level.level} {level.title} · {user.totalXp} XP synced
          </p>
        </div>
        <button
          className="btn btn-secondary btn-small"
          onClick={() => {
            setToken(null);
            onUser(null);
          }}
        >
          Log out
        </button>
      </div>

      <div className="card">
        <div className="lb-controls">
          <div className="pill-row">
            <button className={scope === 'global' ? 'active' : ''} onClick={() => setScope('global')}>
              🌍 Global
            </button>
            <button className={scope === 'crew' ? 'active' : ''} onClick={() => setScope('crew')}>
              👨‍👩‍👧 My crew
            </button>
          </div>
          <div className="pill-row">
            <button className={period === 'week' ? 'active' : ''} onClick={() => setPeriod('week')}>
              This week
            </button>
            <button className={period === 'all' ? 'active' : ''} onClick={() => setPeriod('all')}>
              All time
            </button>
          </div>
        </div>
        {rows === null ? (
          <p className="section-note">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="section-note">
            {scope === 'crew' && !crew
              ? 'Join a crew below to see your crew leaderboard.'
              : 'No XP logged yet this period — get moving!'}
          </p>
        ) : (
          <ol className="lb-list">
            {rows.map((r) => (
              <li key={r.username} className={r.you ? 'you' : ''}>
                <span className="lb-rank">{medal(r.rank)}</span>
                <span className="lb-name">
                  {r.displayName}
                  {r.you ? ' (you)' : ''}
                </span>
                <span className="lb-xp">{r.xp} XP</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="card">
        <h2 className="card-title">Your crew</h2>
        {crew ? (
          <>
            <p className="section-note">
              <strong>{crew.name}</strong> — invite family & friends with code{' '}
              <code className="crew-code">{crew.code}</code>
            </p>
            <ol className="lb-list">
              {crew.members.map((m, i) => (
                <li key={m.username} className={m.username === user.username ? 'you' : ''}>
                  <span className="lb-rank">{medal(i + 1)}</span>
                  <span className="lb-name">
                    {m.displayName}
                    {m.username === user.username ? ' (you)' : ''}
                  </span>
                  <span className="lb-xp">{m.weeklyXp} XP this week</span>
                </li>
              ))}
            </ol>
            <button
              className="btn btn-secondary btn-small"
              onClick={() => crewAction(() => api.leaveCrew())}
            >
              Leave crew
            </button>
          </>
        ) : (
          <div className="crew-forms">
            <p className="section-note">
              A crew is a private leaderboard for your family or friends. Create one and share the
              code, or join with a code someone sent you.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (crewName.trim()) void crewAction(() => api.createCrew(crewName));
              }}
            >
              <input
                placeholder="crew name (e.g. Sun Family)"
                value={crewName}
                onChange={(e) => setCrewName(e.target.value)}
              />
              <button className="btn btn-primary btn-small">Create</button>
            </form>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (joinCode.trim()) void crewAction(() => api.joinCrew(joinCode));
              }}
            >
              <input
                placeholder="join code (e.g. 7A2F9B)"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
              />
              <button className="btn btn-primary btn-small">Join</button>
            </form>
          </div>
        )}
      </div>

      {error && <p className="error-text">{error}</p>}
    </>
  );
}

function medal(rank: number): string {
  return rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}.`;
}
