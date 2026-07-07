import { useEffect, useState } from 'react';
import { getExercise } from '../exercises';
import type { SessionSummary } from '../game/session';
import { comboChime } from '../game/sfx';
import { REST_SECONDS, type ProgramDef } from '../programs';
import { WorkoutScreen } from './WorkoutScreen';

interface Props {
  program: ProgramDef;
  /** Called with all completed segments — also fired on early exit. */
  onFinish(segments: SessionSummary[], completedAll: boolean): void;
}

type Phase =
  | { name: 'work'; index: number }
  | { name: 'rest'; index: number };

export function ProgramScreen({ program, onFinish }: Props) {
  const [phase, setPhase] = useState<Phase>({ name: 'work', index: 0 });
  const [segments, setSegments] = useState<SessionSummary[]>([]);

  function segmentDone(session: SessionSummary) {
    const done = [...segments, session];
    setSegments(done);
    const next = phase.index + 1;
    if (next >= program.segments.length) {
      onFinish(done, true);
    } else {
      comboChime();
      setPhase({ name: 'rest', index: next });
    }
  }

  const seg = program.segments[phase.index];
  const exercise = getExercise(seg.exerciseId);

  return (
    <div className="program">
      <div className="program-header">
        <span className="program-title">
          {program.emoji} {program.name}
        </span>
        <div className="program-steps">
          {program.segments.map((s, i) => (
            <span
              key={i}
              className={`program-step ${i < phase.index ? 'done' : ''} ${
                i === phase.index ? 'current' : ''
              }`}
            >
              {getExercise(s.exerciseId).emoji} {s.targetReps}
            </span>
          ))}
        </div>
        <button className="btn btn-secondary btn-small" onClick={() => onFinish(segments, false)}>
          End program
        </button>
      </div>

      {phase.name === 'work' ? (
        <WorkoutScreen
          key={phase.index}
          exercise={exercise}
          targetReps={seg.targetReps}
          finishLabel="Skip to next →"
          onFinish={segmentDone}
        />
      ) : (
        <RestCard
          nextName={exercise.name}
          nextEmoji={exercise.emoji}
          nextSetup={exercise.setup}
          targetReps={seg.targetReps}
          onDone={() => setPhase({ name: 'work', index: phase.index })}
        />
      )}
    </div>
  );
}

function RestCard({
  nextName,
  nextEmoji,
  nextSetup,
  targetReps,
  onDone,
}: {
  nextName: string;
  nextEmoji: string;
  nextSetup: string;
  targetReps: number;
  onDone(): void;
}) {
  const [secondsLeft, setSecondsLeft] = useState(REST_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) {
      onDone();
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft, onDone]);

  return (
    <div className="rest-card">
      <span className="rest-countdown">{secondsLeft}</span>
      <p className="rest-label">rest — catch your breath</p>
      <div className="rest-next">
        <span className="rest-next-emoji">{nextEmoji}</span>
        <div>
          <strong>
            Up next: {targetReps} {nextName.toLowerCase()}
          </strong>
          <p className="section-note">{nextSetup}</p>
        </div>
      </div>
      <button className="btn btn-primary" onClick={onDone}>
        I'm ready →
      </button>
    </div>
  );
}
