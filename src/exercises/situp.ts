import { LM, type Landmark } from '../pose/landmarks';
import { angleAt, visibilityOf } from '../pose/geometry';
import { createCycleTracker } from './cycleTracker';
import type { ExerciseDef, FormIssue } from './types';

const LEFT = [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_KNEE] as const;
const RIGHT = [LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_KNEE] as const;
const REQUIRED = [
  LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER,
  LM.LEFT_HIP, LM.RIGHT_HIP,
  LM.LEFT_KNEE, LM.RIGHT_KNEE,
];

/**
 * Hip angle (shoulder–hip–knee): ~160–180° lying flat, well under 100° when
 * sitting up. Lying = "top" of the cycle, sitting up = "bottom", so the
 * standard cycle tracker fits directly.
 */
function hipAngle(lms: Landmark[]): number | null {
  const side = visibilityOf(lms, LEFT) >= visibilityOf(lms, RIGHT) ? LEFT : RIGHT;
  const [shoulder, hip, knee] = side.map((i) => lms[i]);
  if (!shoulder || !hip || !knee) return null;
  return angleAt(shoulder, hip, knee);
}

export const situp: ExerciseDef = {
  id: 'situp',
  family: 'situp',
  name: 'Sit-ups',
  emoji: '🧗',
  tagline: 'Core strength, no equipment',
  xpPerRep: 10,
  requiredLandmarks: REQUIRED,
  setup: 'Lie on your back side-on to the camera, knees bent, whole torso in frame.',
  tips: [
    'Curl all the way up toward your knees',
    'Lower back down with control',
    'Keep your feet planted',
  ],
  createTracker: () =>
    createCycleTracker({
      getAngle: hipAngle,
      topEnterAngle: 140,
      countEnterAngle: 120,
      bottomEnterAngle: 90,
      minRepMs: 1000,
      requiredLandmarks: REQUIRED,
      visibilityGuidance: 'Lie side-on so your torso and knees are visible',
      phaseLabels: { top: 'lie back', descending: 'curl up', bottom: 'ease down!' },
      evaluate(stats): FormIssue[] {
        const issues: FormIssue[] = [];
        if (stats.minAngle > 105) {
          issues.push({ id: 'range', message: 'Curl up higher toward your knees', penalty: 30 });
        } else if (stats.minAngle > 90) {
          issues.push({ id: 'range-almost', message: 'Almost — come up a bit higher', penalty: 15 });
        }
        return issues;
      },
    }),
};
