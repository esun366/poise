import { getExercise } from '../exercises';
import type { SessionEvents } from '../game/profile';
import type { SessionSummary } from '../game/session';

interface Props {
  session: SessionSummary;
  events: SessionEvents;
  onDone(): void;
  onGoAgain(): void;
}

export function SummaryScreen({ session, events, onDone, onGoAgain }: Props) {
  const exercise = getExercise(session.exerciseId);
  const minutes = Math.max(1, Math.round(session.durationMs / 60000));

  return (
    <div className="summary">
      <h1>Workout complete! {exercise.emoji}</h1>

      {events.leveledUpTo !== null && (
        <div className="banner level-up">🎉 Level up! You reached level {events.leveledUpTo}</div>
      )}
      {events.streakExtended && (
        <div className="banner streak-up">🔥 {events.streak}-day streak!</div>
      )}

      <div className="summary-grid">
        <div className="stat big">
          <span className="stat-value">{session.reps.length}</span>
          <span className="stat-label">{exercise.name.toLowerCase()}</span>
        </div>
        <div className="stat big">
          <span className="stat-value">{session.avgForm}%</span>
          <span className="stat-label">avg form</span>
        </div>
        <div className="stat big">
          <span className="stat-value">{session.bestCombo}</span>
          <span className="stat-label">best combo</span>
        </div>
        <div className="stat big">
          <span className="stat-value">{minutes}m</span>
          <span className="stat-label">duration</span>
        </div>
      </div>

      <div className="xp-breakdown">
        <div className="xp-line">
          <span>Rep XP</span>
          <span>+{session.repXp}</span>
        </div>
        {events.questXp > 0 && (
          <div className="xp-line">
            <span>Quest rewards</span>
            <span>+{events.questXp}</span>
          </div>
        )}
        <div className="xp-line total">
          <span>Total earned</span>
          <span>+{events.xpGained} XP</span>
        </div>
      </div>

      {events.completedQuests.length > 0 && (
        <div className="quest-completions">
          {events.completedQuests.map((label) => (
            <div key={label} className="banner quest-done">
              ✅ Quest complete: {label}
            </div>
          ))}
        </div>
      )}

      {session.avgForm < 80 && session.reps.length > 0 && (
        <div className="form-tips">
          <h3>Coach's notes</h3>
          <ul>
            {topIssues(session).map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="summary-actions">
        <button className="btn btn-secondary" onClick={onGoAgain}>
          Go again
        </button>
        <button className="btn btn-primary" onClick={onDone}>
          Back home
        </button>
      </div>
    </div>
  );
}

/** The most frequent form issues across the session, most common first. */
function topIssues(session: SessionSummary): string[] {
  const counts = new Map<string, { message: string; n: number }>();
  for (const rep of session.reps) {
    for (const issue of rep.issues) {
      const entry = counts.get(issue.id) ?? { message: issue.message, n: 0 };
      entry.n += 1;
      counts.set(issue.id, entry);
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
    .map((e) => e.message);
}
