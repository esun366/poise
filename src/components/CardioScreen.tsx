import { useState } from 'react';
import { CARDIO_ACTIVITIES } from '../game/cardio';
import type { WorkoutEvents } from '../game/profile';
import { cardioXp, type CardioActivity } from '../game/session';

const KM_PER_MI = 1.60934;

interface Props {
  initialActivity: CardioActivity;
  units: 'km' | 'mi';
  /** Applies the workout to the profile and returns the resulting events. */
  onLog(activity: CardioActivity, km: number, minutes: number): WorkoutEvents;
  onBack(): void;
}

export function CardioScreen({ initialActivity, units, onLog, onBack }: Props) {
  const [activity, setActivity] = useState<CardioActivity>(initialActivity);
  const [distance, setDistance] = useState('');
  const [minutes, setMinutes] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<WorkoutEvents | null>(null);

  const dist = parseFloat(distance);
  const mins = parseFloat(minutes);
  const km = units === 'mi' ? dist * KM_PER_MI : dist;
  const valid = dist > 0 && mins > 0;
  const previewXp = valid ? cardioXp(activity, km, mins) : 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) {
      setError('Enter a distance and duration');
      return;
    }
    if (mins > 24 * 60) {
      setError('Duration looks too long — enter minutes');
      return;
    }
    const paceKmh = km / (mins / 60);
    const maxKmh = activity === 'bike' ? 60 : activity === 'run' ? 25 : 10;
    if (paceKmh > maxKmh) {
      setError(`That pace looks too fast for a ${activity} — double-check your numbers`);
      return;
    }
    setError('');
    setResult(onLog(activity, km, mins));
  }

  if (result) {
    return (
      <div className="cardio">
        <h1>Cardio logged! {CARDIO_ACTIVITIES.find((a) => a.id === activity)?.emoji}</h1>
        {result.leveledUpTo !== null && (
          <div className="banner level-up">🎉 Level up! You reached level {result.leveledUpTo}</div>
        )}
        {result.streakExtended && (
          <div className="banner streak-up">🔥 {result.streak}-day streak!</div>
        )}
        {result.completedQuests.map((label) => (
          <div key={label} className="banner quest-done">
            ✅ Quest complete: {label}
          </div>
        ))}
        <div className="xp-breakdown">
          <div className="xp-line total">
            <span>XP earned</span>
            <span>+{result.xpGained}</span>
          </div>
        </div>
        <div className="summary-actions">
          <button className="btn btn-primary" onClick={onBack}>
            Back home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="cardio">
      <div className="social-header">
        <button className="btn btn-secondary btn-small" onClick={onBack}>
          ← Home
        </button>
        <h1>Log cardio</h1>
      </div>

      <div className="pill-row cardio-picker">
        {CARDIO_ACTIVITIES.map((a) => (
          <button
            key={a.id}
            className={activity === a.id ? 'active' : ''}
            onClick={() => setActivity(a.id)}
          >
            {a.emoji} {a.name}
          </button>
        ))}
      </div>

      <form className="card auth-form" onSubmit={submit}>
        <label className="field-label">
          Distance ({units})
          <input
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            placeholder={units === 'mi' ? 'e.g. 2.5' : 'e.g. 4.0'}
            value={distance}
            onChange={(e) => setDistance(e.target.value)}
          />
        </label>
        <label className="field-label">
          Duration (minutes)
          <input
            type="number"
            step="1"
            min="0"
            inputMode="numeric"
            placeholder="e.g. 30"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </label>
        {valid && (
          <p className="section-note">
            ≈ {(dist / (mins / 60)).toFixed(1)} {units}/h · you'll earn{' '}
            <strong>+{previewXp} XP</strong>
          </p>
        )}
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn-primary">Log it</button>
        <p className="section-note">
          Manual entry for now — live GPS tracking arrives once Poise is on your phone.
        </p>
      </form>
    </div>
  );
}
