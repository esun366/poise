import type { Landmark } from '../pose/landmarks';
import { Smoother, visibilityOf } from '../pose/geometry';
import type { ExerciseTracker, FormIssue, FrameUpdate } from './types';

/**
 * Generic tracker for exercises that cycle between an extended ("top") and a
 * contracted ("bottom") position along a single joint angle — squats
 * (knee angle) and push-ups (elbow angle) both fit this shape.
 *
 * Hysteresis: the rep must cross below `bottomEnterAngle` and then rise back
 * above `topEnterAngle` to count, so jitter around a single threshold never
 * double-counts.
 */
export interface CycleStats {
  /** Smallest angle reached during the current rep. */
  minAngle: number;
  startMs: number;
  /** Scratch space for exercise-specific accumulators (e.g. max torso lean). */
  extra: Record<string, number>;
}

export interface CycleConfig {
  /** Extract the driving angle; null when required landmarks are occluded. */
  getAngle(lms: Landmark[]): number | null;
  /** Angle above which we consider the body back at the top/extended. */
  topEnterAngle: number;
  /** Angle below which the rep "arms" — user reached the bottom. */
  bottomEnterAngle: number;
  /**
   * A rep only counts if the angle dipped below this. Between this and
   * bottomEnterAngle the rep counts but is penalized as shallow; above it the
   * movement is discarded as a wobble.
   */
  countEnterAngle: number;
  /** Reps faster than this are flagged as rushed. */
  minRepMs: number;
  requiredLandmarks: readonly number[];
  /** Minimum mean visibility before tracking runs. */
  minVisibility?: number;
  visibilityGuidance: string;
  /** Called every frame mid-rep to accumulate extra form stats. */
  onFrame?(lms: Landmark[], stats: CycleStats): void;
  /** Score the completed rep: return the list of form issues. */
  evaluate(stats: CycleStats): FormIssue[];
  phaseLabels?: { top: string; descending: string; bottom: string };
}

type Phase = 'top' | 'descending' | 'bottom';

export function createCycleTracker(config: CycleConfig): ExerciseTracker {
  const labels = config.phaseLabels ?? { top: 'ready', descending: 'down', bottom: 'up!' };
  const minVisibility = config.minVisibility ?? 0.5;
  const smoother = new Smoother();
  let phase: Phase = 'top';
  let stats: CycleStats | null = null;

  return {
    update(lms: Landmark[], timestampMs: number): FrameUpdate {
      if (visibilityOf(lms, config.requiredLandmarks) < minVisibility) {
        return { phase: labels[phase], guidance: config.visibilityGuidance };
      }
      const raw = config.getAngle(lms);
      if (raw === null) {
        return { phase: labels[phase], guidance: config.visibilityGuidance };
      }
      const angle = smoother.push(raw);

      if (phase !== 'top' && stats) {
        stats.minAngle = Math.min(stats.minAngle, angle);
        config.onFrame?.(lms, stats);
      }

      let rep: FrameUpdate['rep'];
      switch (phase) {
        case 'top':
          if (angle < config.topEnterAngle - 10) {
            phase = 'descending';
            stats = { minAngle: angle, startMs: timestampMs, extra: {} };
          }
          break;
        case 'descending':
          if (angle < config.bottomEnterAngle) phase = 'bottom';
          else if (angle > config.topEnterAngle) {
            // Came back up without reaching the bottom. Count it as a shallow
            // rep if it got at least partway down; discard mere wobbles.
            if (stats && stats.minAngle < config.countEnterAngle) {
              rep = finishRep(timestampMs);
            } else {
              stats = null;
            }
            phase = 'top';
          }
          break;
        case 'bottom':
          if (angle > config.topEnterAngle) {
            rep = finishRep(timestampMs);
            phase = 'top';
          }
          break;
      }

      return { rep, phase: labels[phase] };
    },

    reset() {
      phase = 'top';
      stats = null;
      smoother.reset();
    },
  };

  function finishRep(timestampMs: number) {
    if (!stats) return undefined;
    const durationMs = timestampMs - stats.startMs;
    const issues = config.evaluate(stats);
    if (durationMs < config.minRepMs) {
      issues.push({ id: 'rushed', message: 'Slow down — control the movement', penalty: 10 });
    }
    const formScore = Math.max(0, 100 - issues.reduce((sum, i) => sum + i.penalty, 0));
    stats = null;
    return { formScore, issues, durationMs };
  }
}
