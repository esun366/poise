import { GENTLE_EXERCISES, STANDARD_EXERCISES, type ExerciseDef } from '../exercises';
import { levelFromXp } from '../game/levels';
import { getQuestDef } from '../game/quests';
import { todayKey, type Profile } from '../game/profile';
import type { ApiUser } from '../api/client';

interface Props {
  profile: Profile;
  user: ApiUser | null;
  onStart(exercise: ExerciseDef): void;
  onToggleSetting(key: 'voiceCues' | 'sound'): void;
  onOpenSocial(): void;
}

export function HomeScreen({ profile, user, onStart, onToggleSetting, onOpenSocial }: Props) {
  const level = levelFromXp(profile.xp);
  const xpPct = Math.round((level.intoLevel / level.toNext) * 100);
  const streakAlive =
    profile.streak.lastWorkoutDay === todayKey() ||
    profile.streak.lastWorkoutDay === yesterdayKey();
  const streak = streakAlive ? profile.streak.count : 0;
  const workedOutToday = profile.streak.lastWorkoutDay === todayKey();

  return (
    <div className="home">
      <header className="hero">
        <div className="brand">
          <h1>Poise</h1>
          <p className="tagline">Your camera is your coach</p>
        </div>
        <div className="level-badge">
          <div className="level-ring">
            <span className="level-number">{level.level}</span>
          </div>
          <div className="level-meta">
            <span className="level-title">{level.title}</span>
            <div className="xp-bar">
              <div className="xp-fill" style={{ width: `${xpPct}%` }} />
            </div>
            <span className="xp-text">
              {level.intoLevel} / {level.toNext} XP
            </span>
          </div>
        </div>
      </header>

      <button className="social-banner" onClick={onOpenSocial}>
        <span>🏆</span>
        <span className="social-banner-text">
          {user
            ? `Leaderboards & crews — playing as ${user.displayName}`
            : 'Leaderboards & crews — compete with family and friends'}
        </span>
        <span className="social-banner-arrow">→</span>
      </button>

      <section className="streak-card">
        <span className="streak-flame">{streak > 0 ? '🔥' : '🩶'}</span>
        <div>
          <strong>
            {streak > 0 ? `${streak}-day streak` : 'Start your streak'}
          </strong>
          <p>
            {workedOutToday
              ? 'Workout done today — flame secured!'
              : streak > 0
                ? 'Work out today to keep the flame alive'
                : 'Complete a workout (5+ reps) to light the flame'}
          </p>
        </div>
      </section>

      <section>
        <h2>Daily quests</h2>
        <div className="quest-list">
          {profile.quests.map((q) => {
            const def = getQuestDef(q.questId);
            if (!def) return null;
            const pct = Math.round((q.progress / def.target) * 100);
            return (
              <div key={q.questId} className={`quest-card ${q.completed ? 'done' : ''}`}>
                <div className="quest-row">
                  <span className="quest-label">
                    {q.completed ? '✅ ' : ''}
                    {def.label}
                  </span>
                  <span className="quest-reward">+{def.xpReward} XP</span>
                </div>
                <div className="quest-bar">
                  <div className="quest-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="quest-progress">
                  {q.progress} / {def.target}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2>Choose your challenge</h2>
        <div className="exercise-grid">
          {STANDARD_EXERCISES.map((ex) => (
            <ExerciseCard key={ex.id} ex={ex} onStart={onStart} />
          ))}
        </div>
      </section>

      <section>
        <h2>Gentle mode</h2>
        <p className="section-note">
          Lower-impact versions — same quests, same streak, kinder on the joints.
        </p>
        <div className="exercise-grid">
          {GENTLE_EXERCISES.map((ex) => (
            <ExerciseCard key={ex.id} ex={ex} onStart={onStart} />
          ))}
        </div>
      </section>

      {profile.totals.workouts > 0 && (
        <section className="stats-row">
          <div className="stat">
            <span className="stat-value">{profile.totals.reps}</span>
            <span className="stat-label">total reps</span>
          </div>
          <div className="stat">
            <span className="stat-value">{profile.totals.workouts}</span>
            <span className="stat-label">workouts</span>
          </div>
          <div className="stat">
            <span className="stat-value">{profile.bestCombo}</span>
            <span className="stat-label">best combo</span>
          </div>
        </section>
      )}

      <footer className="settings-row">
        <label className="toggle">
          <input
            type="checkbox"
            checked={profile.settings.sound}
            onChange={() => onToggleSetting('sound')}
          />
          Sound effects
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={profile.settings.voiceCues}
            onChange={() => onToggleSetting('voiceCues')}
          />
          Voice coach
        </label>
      </footer>
    </div>
  );
}

function ExerciseCard({ ex, onStart }: { ex: ExerciseDef; onStart(ex: ExerciseDef): void }) {
  return (
    <button className="exercise-card" onClick={() => onStart(ex)}>
      <span className="exercise-emoji">{ex.emoji}</span>
      <span className="exercise-name">{ex.name}</span>
      <span className="exercise-tagline">{ex.tagline}</span>
      <span className="exercise-xp">+{ex.xpPerRep} XP / rep</span>
    </button>
  );
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toLocaleDateString('en-CA');
}
