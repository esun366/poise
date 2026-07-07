import { LM, type Landmark } from '../pose/landmarks';
import { distance, visibilityOf } from '../pose/geometry';
import type { ExerciseDef, ExerciseTracker, FormIssue, FrameUpdate } from './types';

const REQUIRED = [
  LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER,
  LM.LEFT_WRIST, LM.RIGHT_WRIST,
  LM.LEFT_HIP, LM.RIGHT_HIP,
  LM.LEFT_ANKLE, LM.RIGHT_ANKLE,
];

/**
 * Jumping jacks don't fit the single-angle cycle model, so this is a custom
 * two-pose state machine: "closed" (arms down, feet together) ↔ "open"
 * (arms overhead, feet wide). One full close→open→close cycle = one rep.
 */
function createTracker(): ExerciseTracker {
  type Phase = 'closed' | 'open';
  let phase: Phase = 'closed';
  let repStartMs = 0;
  let armsFullyUp = false;

  return {
    update(lms: Landmark[], timestampMs: number): FrameUpdate {
      if (visibilityOf(lms, REQUIRED) < 0.5) {
        return { phase: label(), guidance: 'Step back so your whole body is visible' };
      }

      const hipWidth = distance(lms[LM.LEFT_HIP], lms[LM.RIGHT_HIP]);
      const ankleSpread = distance(lms[LM.LEFT_ANKLE], lms[LM.RIGHT_ANKLE]);
      const shoulderY = (lms[LM.LEFT_SHOULDER].y + lms[LM.RIGHT_SHOULDER].y) / 2;
      const noseY = lms[LM.NOSE]?.y ?? shoulderY;
      const wristsAboveShoulders =
        lms[LM.LEFT_WRIST].y < shoulderY && lms[LM.RIGHT_WRIST].y < shoulderY;
      const wristsAboveHead = lms[LM.LEFT_WRIST].y < noseY && lms[LM.RIGHT_WRIST].y < noseY;
      const feetWide = ankleSpread > hipWidth * 1.6;
      const feetTogether = ankleSpread < hipWidth * 1.1;
      const armsDown = lms[LM.LEFT_WRIST].y > shoulderY && lms[LM.RIGHT_WRIST].y > shoulderY;

      let rep: FrameUpdate['rep'];
      if (phase === 'closed') {
        if (wristsAboveShoulders && feetWide) {
          phase = 'open';
          if (repStartMs === 0) repStartMs = timestampMs;
          armsFullyUp = wristsAboveHead;
        }
      } else {
        armsFullyUp = armsFullyUp || wristsAboveHead;
        if (armsDown && feetTogether) {
          phase = 'closed';
          const issues: FormIssue[] = [];
          if (!armsFullyUp) {
            issues.push({ id: 'arms', message: 'Reach all the way overhead', penalty: 15 });
          }
          rep = {
            formScore: Math.max(0, 100 - issues.reduce((s, i) => s + i.penalty, 0)),
            issues,
            durationMs: timestampMs - repStartMs,
          };
          repStartMs = timestampMs;
        }
      }

      return { rep, phase: label() };
    },
    reset() {
      phase = 'closed';
      repStartMs = 0;
      armsFullyUp = false;
    },
  };

  function label() {
    return phase === 'closed' ? 'jump out!' : 'jump in!';
  }
}

export const jumpingJack: ExerciseDef = {
  id: 'jumping-jack',
  family: 'jumping-jack',
  name: 'Jumping Jacks',
  emoji: '🤸',
  tagline: 'Full-body cardio warm-up',
  xpPerRep: 6,
  requiredLandmarks: REQUIRED,
  setup: 'Stand facing the camera with room to spread your arms and legs.',
  tips: [
    'Reach your hands all the way overhead',
    'Land softly on the balls of your feet',
    'Keep a steady rhythm',
  ],
  createTracker,
};
