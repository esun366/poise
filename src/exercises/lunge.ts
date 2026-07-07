import { LM, type Landmark } from '../pose/landmarks';
import { angleAt, visibilityOf } from '../pose/geometry';
import { createCycleTracker } from './cycleTracker';
import { torsoLean } from './squat';
import type { ExerciseDef, FormIssue } from './types';

const LEFT = [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE] as const;
const RIGHT = [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE] as const;
const REQUIRED = [
  LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER,
  LM.LEFT_HIP, LM.RIGHT_HIP,
  LM.LEFT_KNEE, LM.RIGHT_KNEE,
  LM.LEFT_ANKLE, LM.RIGHT_ANKLE,
];

/**
 * In a lunge both knees bend; drive the cycle from whichever knee bends more
 * (the working legs alternate, and the deeper angle tracks the movement
 * regardless of which leg is forward).
 */
function deepestKneeAngle(lms: Landmark[]): number | null {
  const angles: number[] = [];
  for (const side of [LEFT, RIGHT]) {
    if (visibilityOf(lms, side) < 0.5) continue;
    const [hip, knee, ankle] = side.map((i) => lms[i]);
    if (hip && knee && ankle) angles.push(angleAt(hip, knee, ankle));
  }
  if (angles.length === 0) return null;
  return Math.min(...angles);
}

export const lunge: ExerciseDef = {
  id: 'lunge',
  family: 'lunge',
  name: 'Lunges',
  emoji: '🦵',
  tagline: 'Single-leg strength & balance',
  xpPerRep: 12,
  requiredLandmarks: REQUIRED,
  setup: 'Stand side-on to the camera with room to step forward, whole body in frame.',
  tips: [
    'Step forward and drop your back knee toward the floor',
    'Keep your torso upright — no leaning forward',
    'Alternate legs between reps',
  ],
  createTracker: () =>
    createCycleTracker({
      getAngle: deepestKneeAngle,
      topEnterAngle: 160,
      countEnterAngle: 140,
      bottomEnterAngle: 110,
      minRepMs: 1200,
      requiredLandmarks: REQUIRED,
      visibilityGuidance: 'Step back so your whole body is visible',
      phaseLabels: { top: 'stand tall', descending: 'lunge down', bottom: 'push up!' },
      onFrame(lms, stats) {
        stats.extra.maxLean = Math.max(stats.extra.maxLean ?? 0, torsoLean(lms));
      },
      evaluate(stats): FormIssue[] {
        const issues: FormIssue[] = [];
        if (stats.minAngle > 125) {
          issues.push({ id: 'depth', message: 'Drop your back knee lower', penalty: 30 });
        } else if (stats.minAngle > 110) {
          issues.push({ id: 'depth-almost', message: 'A little deeper on the lunge', penalty: 15 });
        }
        if ((stats.extra.maxLean ?? 0) > 30) {
          issues.push({ id: 'lean', message: 'Stay upright — torso tall', penalty: 20 });
        }
        return issues;
      },
    }),
};
