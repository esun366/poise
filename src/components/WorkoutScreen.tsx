import { useRef, useState } from 'react';
import type { ExerciseDef, RepResult } from '../exercises';
import type { Landmark } from '../pose/landmarks';
import { usePose } from '../pose/usePose';
import { drawSkeleton, type SkeletonTone } from '../pose/skeleton';
import { COMBO_FORM_THRESHOLD, comboMultiplier, repXp } from '../game/levels';
import { summarizeSession, type SessionSummary } from '../game/session';
import { comboChime, formBuzz, repDing } from '../game/sfx';
import { resetCues, speakCue } from '../game/speech';

interface Props {
  exercise: ExerciseDef;
  /** Program mode: auto-finish once this many reps are counted. */
  targetReps?: number;
  /** Label for the manual finish button (default "Finish workout"). */
  finishLabel?: string;
  onFinish(session: SessionSummary): void;
}

interface LastRep {
  rep: RepResult;
  at: number;
}

export function WorkoutScreen({ exercise, targetReps, finishLabel, onFinish }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackerRef = useRef(exercise.createTracker());
  const startedAtRef = useRef(performance.now());
  const toneRef = useRef<{ tone: SkeletonTone; until: number }>({ tone: 'neutral', until: 0 });

  const repsRef = useRef<RepResult[]>([]);
  const comboRef = useRef(0);
  const bestComboRef = useRef(0);
  const xpRef = useRef(0);
  const finishedRef = useRef(false);

  const [repCount, setRepCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [phase, setPhase] = useState('get ready');
  const [guidance, setGuidance] = useState<string | null>(null);
  const [lastRep, setLastRep] = useState<LastRep | null>(null);

  const { status, error } = usePose(videoRef, (lms: Landmark[], ts: number) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (canvas && video && video.videoWidth > 0) {
      if (canvas.width !== video.videoWidth) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const tone = ts < toneRef.current.until ? toneRef.current.tone : 'neutral';
        drawSkeleton(ctx, lms, tone);
      }
    }

    const result = trackerRef.current.update(lms, ts);
    setPhase(result.phase);
    setGuidance(result.guidance ?? null);
    if (result.guidance) speakCue('visibility', result.guidance);

    if (result.rep) {
      const rep = result.rep;
      const goodForm = rep.formScore >= COMBO_FORM_THRESHOLD;
      const earned = repXp(exercise.xpPerRep, rep.formScore, comboRef.current);

      repsRef.current.push(rep);
      xpRef.current += earned;
      comboRef.current = goodForm ? comboRef.current + 1 : 0;
      bestComboRef.current = Math.max(bestComboRef.current, comboRef.current);
      toneRef.current = { tone: goodForm ? 'good' : 'warn', until: ts + 1200 };

      if (goodForm) {
        repDing(comboRef.current);
        if (comboRef.current > 0 && comboRef.current % 5 === 0) comboChime();
      } else {
        formBuzz();
        const worst = rep.issues[0];
        if (worst) speakCue(worst.id, worst.message);
      }

      setRepCount(repsRef.current.length);
      setCombo(comboRef.current);
      setSessionXp(xpRef.current);
      setLastRep({ rep, at: ts });

      // Program mode: segment done — give the last rep a beat to land.
      if (targetReps && repsRef.current.length >= targetReps && !finishedRef.current) {
        finishedRef.current = true;
        setTimeout(finish, 900);
      }
    }
  });

  function finish() {
    resetCues();
    onFinish(
      summarizeSession(
        exercise.id,
        exercise.family,
        repsRef.current,
        xpRef.current,
        bestComboRef.current,
        performance.now() - startedAtRef.current,
      ),
    );
  }

  const showLastRep = lastRep && performance.now() - lastRep.at < 2500;
  const multiplier = comboMultiplier(combo);

  return (
    <div className="workout">
      <div className="stage">
        <video ref={videoRef} className="camera" playsInline muted />
        <canvas ref={canvasRef} className="overlay" />

        {status === 'loading' && (
          <div className="stage-message">
            <div className="spinner" />
            <p>Warming up the camera & AI coach…</p>
          </div>
        )}
        {status === 'error' && (
          <div className="stage-message">
            <p className="error-text">{error}</p>
          </div>
        )}

        {status === 'ready' && (
          <>
            <div className="hud-top">
              <div className="hud-chip phase-chip">{phase}</div>
              <div className="hud-chip xp-chip">+{sessionXp} XP</div>
            </div>

            <div className="hud-center">
              {guidance && <div className="guidance">{guidance}</div>}
              {showLastRep && !guidance && (
                <div className={`rep-feedback ${lastRep.rep.formScore >= COMBO_FORM_THRESHOLD ? 'good' : 'warn'}`}>
                  {lastRep.rep.formScore >= COMBO_FORM_THRESHOLD
                    ? lastRep.rep.formScore === 100
                      ? 'Perfect! ✨'
                      : 'Nice rep!'
                    : lastRep.rep.issues[0]?.message ?? 'Check your form'}
                  <span className="rep-score">{lastRep.rep.formScore}%</span>
                </div>
              )}
            </div>

            <div className="hud-bottom">
              <div className="rep-counter">
                <span className="rep-number">
                  {repCount}
                  {targetReps ? <span className="rep-target"> / {targetReps}</span> : null}
                </span>
                <span className="rep-label">reps</span>
              </div>
              <div className={`combo-meter ${combo >= 5 ? 'hot' : ''}`}>
                <span className="combo-count">{combo > 0 ? `🔥 ${combo} combo` : 'build a combo'}</span>
                <span className="combo-mult">×{multiplier.toFixed(2)}</span>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="workout-footer">
        <div className="setup-hint">{exercise.setup}</div>
        <button className="btn btn-primary" onClick={finish}>
          {finishLabel ?? 'Finish workout'}
        </button>
      </div>
    </div>
  );
}
