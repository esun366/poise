import { LM, type Landmark } from '../pose/landmarks';
import { angleAt, leanFromVertical, visibilityOf } from '../pose/geometry';
import { createCycleTracker } from './cycleTracker';
import type { ExerciseDef, FormIssue } from './types';

const LEFT = [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE] as const;
const RIGHT = [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE] as const;
const REQUIRED = [
  LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER,
  LM.LEFT_HIP, LM.RIGHT_HIP,
  LM.LEFT_KNEE, LM.RIGHT_KNEE,
  LM.LEFT_ANKLE, LM.RIGHT_ANKLE,
];

/** Knee angle from whichever leg the camera sees better. */
export function kneeAngle(lms: Landmark[]): number | null {
  const side = visibilityOf(lms, LEFT) >= visibilityOf(lms, RIGHT) ? LEFT : RIGHT;
  const [hip, knee, ankle] = side.map((i) => lms[i]);
  if (!hip || !knee || !ankle) return null;
  return angleAt(hip, knee, ankle);
}

export function torsoLean(lms: Landmark[]): number {
  const shoulder = midpoint(lms[LM.LEFT_SHOULDER], lms[LM.RIGHT_SHOULDER]);
  const hip = midpoint(lms[LM.LEFT_HIP], lms[LM.RIGHT_HIP]);
  return leanFromVertical(shoulder, hip);
}

export function midpoint(a: Landmark, b: Landmark): Landmark {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

interface SquatVariant {
  bottomEnterAngle: number;
  countEnterAngle: number;
  /** Depth penalties: [fullPenaltyAbove, halfPenaltyAbove]. */
  depthAngles: [number, number];
  leanLimit: number;
}

function makeSquatTracker(v: SquatVariant) {
  return () =>
    createCycleTracker({
      getAngle: kneeAngle,
      topEnterAngle: 160,
      countEnterAngle: v.countEnterAngle,
      bottomEnterAngle: v.bottomEnterAngle,
      minRepMs: 1200,
      requiredLandmarks: REQUIRED,
      visibilityGuidance: 'Step back so your whole body is visible',
      phaseLabels: { top: 'stand tall', descending: 'squat down', bottom: 'drive up!' },
      onFrame(lms, stats) {
        stats.extra.maxLean = Math.max(stats.extra.maxLean ?? 0, torsoLean(lms));
      },
      evaluate(stats): FormIssue[] {
        const issues: FormIssue[] = [];
        if (stats.minAngle > v.depthAngles[0]) {
          issues.push({ id: 'depth', message: 'Go deeper — sit into it', penalty: 30 });
        } else if (stats.minAngle > v.depthAngles[1]) {
          issues.push({ id: 'depth-almost', message: 'Almost there — a little deeper', penalty: 15 });
        }
        if ((stats.extra.maxLean ?? 0) > v.leanLimit) {
          issues.push({ id: 'lean', message: 'Keep your chest up', penalty: 20 });
        }
        return issues;
      },
    });
}

export const squat: ExerciseDef = {
  id: 'squat',
  family: 'squat',
  name: 'Squats',
  emoji: '🏋️',
  tagline: 'Legs & glutes — the king of exercises',
  xpPerRep: 12,
  requiredLandmarks: REQUIRED,
  setup: 'Stand sideways or facing the camera, far enough back that your whole body is in frame.',
  tips: [
    'Keep your chest up and back straight',
    'Push your hips back like sitting into a chair',
    'Aim to get your thighs parallel to the floor',
  ],
  createTracker: makeSquatTracker({
    bottomEnterAngle: 105,
    countEnterAngle: 140,
    depthAngles: [120, 105],
    leanLimit: 50,
  }),
};

export const chairSquat: ExerciseDef = {
  id: 'chair-squat',
  family: 'squat',
  gentle: true,
  name: 'Chair Squats',
  emoji: '🪑',
  tagline: 'Sit-to-stand with a chair for safety',
  xpPerRep: 8,
  requiredLandmarks: REQUIRED,
  setup: 'Place a sturdy chair behind you, side-on to the camera, with your whole body in frame.',
  tips: [
    'Lower yourself slowly toward the chair',
    'Lightly touch down (or hover) and stand back up',
    'Use your arms for balance, not for pushing off',
  ],
  createTracker: makeSquatTracker({
    bottomEnterAngle: 125,
    countEnterAngle: 150,
    depthAngles: [145, 130],
    leanLimit: 60,
  }),
};
