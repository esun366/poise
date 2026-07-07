import { getExercise } from '../exercises';
import type { WorkoutEvents } from '../game/profile';
import type { SessionSummary } from '../game/session';
import type { ProgramDef } from '../programs';

interface Props {
  segments: SessionSummary[];
  program?: ProgramDef;
  events: WorkoutEvents;
  onDone(): void;
  onGoAgain(): void;
}

export function SummaryScreen({ segments, program, events, onDone, onGoAgain }: Props) {
  const reps = segments.reduce((s, seg) => s + seg.reps.length, 0);
  const repXp = segments.reduce((s, seg) => s + seg.repXp, 0);
  const bestCombo = Math.max(...segments.map((s) => s.bestCombo));
  const durationMs = segments.reduce((s, seg) => s + seg.durationMs, 0);
  const minutes = Math.max(1, Math.round(durationMs / 60000));
  const avgForm =
    reps === 0
      ? 0
      : Math.round(segments.reduce((s, seg) => s + seg.avgForm * seg.reps.length, 0) / reps);
  const title = program
    ? `${program.name} complete! ${program.emoji}`
    : `Workout complete! ${getExercise(segments[0].exerciseId).emoji}`;

  return (
    <div className="summary">
      <h1>{title}</h1>

      {events.leveledUpTo !== null && (
        <div className="banner level-up">🎉 Level up! You reached level {events.leveledUpTo}</div>
      )}
      {events.streakExtended && (
        <div className="banner streak-up">🔥 {events.streak}-day streak!</div>
      )}

      {segments.length > 1 && (
        <div className="segment-chips">
          {segments.map((seg, i) => {
            const ex = getExercise(seg.exerciseId);
            return (
              <span key={i} className="segment-chip">
                {ex.emoji} {seg.reps.length} {ex.name.toLowerCase()}
              </span>
            );
          })}
        </div>
      )}

      <div className="summary-grid">
        <div className="stat big">
          <span className="stat-value">{reps}</span>
          <span className="stat-label">
            {segments.length > 1 ? 'total reps' : getExercise(segments[0].exerciseId).name.toLowerCase()}
          </span>
        </div>
        <div className="stat big">
          <span className="stat-value">{avgForm}%</span>
          <span className="stat-label">avg form</span>
        </div>
        <div className="stat big">
          <span className="stat-value">{bestCombo}</span>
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
          <span>+{repXp}</span>
        </div>
        {events.programBonusXp > 0 && (
          <div className="xp-line">
            <span>Program bonus</span>
            <span>+{events.programBonusXp}</span>
          </div>
        )}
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

      {avgForm < 80 && reps > 0 && (
        <div className="form-tips">
          <h3>Coach's notes</h3>
          <ul>
            {topIssues(segments).map((msg) => (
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

/** The most frequent form issues across all segments, most common first. */
function topIssues(segments: SessionSummary[]): string[] {
  const counts = new Map<string, { message: string; n: number }>();
  for (const seg of segments) {
    for (const rep of seg.reps) {
      for (const issue of rep.issues) {
        const entry = counts.get(issue.id) ?? { message: issue.message, n: 0 };
        entry.n += 1;
        counts.set(issue.id, entry);
      }
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
    .map((e) => e.message);
}
