import { LM, type Landmark } from '../pose/landmarks';
import { angleAt, visibilityOf } from '../pose/geometry';
import { createCycleTracker } from './cycleTracker';
import type { ExerciseDef, FormIssue } from './types';

const LEFT_ARM = [LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST] as const;
const RIGHT_ARM = [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST] as const;
const LEFT_BODY = [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_ANKLE] as const;
const RIGHT_BODY = [LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_ANKLE] as const;
const REQUIRED = [
  LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER,
  LM.LEFT_ELBOW, LM.RIGHT_ELBOW,
  LM.LEFT_WRIST, LM.RIGHT_WRIST,
  LM.LEFT_HIP, LM.RIGHT_HIP,
];

export function elbowAngle(lms: Landmark[]): number | null {
  const side = visibilityOf(lms, LEFT_ARM) >= visibilityOf(lms, RIGHT_ARM) ? LEFT_ARM : RIGHT_ARM;
  const [shoulder, elbow, wrist] = side.map((i) => lms[i]);
  if (!shoulder || !elbow || !wrist) return null;
  return angleAt(shoulder, elbow, wrist);
}

/** Shoulder–hip–ankle angle: ~180 when the body forms a straight plank line. */
function bodyLine(lms: Landmark[]): number {
  const side =
    visibilityOf(lms, LEFT_BODY) >= visibilityOf(lms, RIGHT_BODY) ? LEFT_BODY : RIGHT_BODY;
  const [shoulder, hip, ankle] = side.map((i) => lms[i]);
  if (!shoulder || !hip || !ankle) return 180;
  return angleAt(shoulder, hip, ankle);
}

export const pushup: ExerciseDef = {
  id: 'pushup',
  family: 'pushup',
  name: 'Push-ups',
  emoji: '💪',
  tagline: 'Chest, arms & core',
  xpPerRep: 15,
  requiredLandmarks: REQUIRED,
  setup: 'Place your device on the floor or a low surface, side-on, so your whole body is in frame.',
  tips: [
    'Keep your body in one straight line — no sagging hips',
    'Lower until your elbows reach about 90 degrees',
    'Knee push-ups count too — same rules apply',
  ],
  createTracker: () =>
    createCycleTracker({
      getAngle: elbowAngle,
      topEnterAngle: 150,
      countEnterAngle: 130,
      bottomEnterAngle: 95,
      minRepMs: 1000,
      requiredLandmarks: REQUIRED,
      visibilityGuidance: 'Move so your whole body is visible from the side',
      phaseLabels: { top: 'plank ready', descending: 'lower down', bottom: 'push up!' },
      onFrame(lms, stats) {
        const line = bodyLine(lms);
        stats.extra.worstLine = Math.min(stats.extra.worstLine ?? 180, line);
      },
      evaluate(stats): FormIssue[] {
        const issues: FormIssue[] = [];
        if (stats.minAngle > 115) {
          issues.push({ id: 'depth', message: 'Lower your chest further', penalty: 30 });
        } else if (stats.minAngle > 95) {
          issues.push({ id: 'depth-almost', message: 'A little lower for full credit', penalty: 15 });
        }
        if ((stats.extra.worstLine ?? 180) < 150) {
          issues.push({ id: 'body-line', message: 'Keep your body straight — tight core', penalty: 20 });
        }
        return issues;
      },
    }),
};

export const wallPushup: ExerciseDef = {
  id: 'wall-pushup',
  family: 'pushup',
  gentle: true,
  name: 'Wall Push-ups',
  emoji: '🧱',
  tagline: 'Standing push-ups against a wall',
  xpPerRep: 8,
  requiredLandmarks: [
    LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER,
    LM.LEFT_ELBOW, LM.RIGHT_ELBOW,
    LM.LEFT_WRIST, LM.RIGHT_WRIST,
  ],
  setup: 'Stand an arm\'s length from a wall, side-on to the camera, hands flat on the wall at shoulder height.',
  tips: [
    'Keep your body straight as you lean in',
    'Bend your elbows to bring your face toward the wall',
    'Push back to a full arm extension',
  ],
  createTracker: () =>
    createCycleTracker({
      getAngle: elbowAngle,
      topEnterAngle: 155,
      countEnterAngle: 140,
      bottomEnterAngle: 115,
      minRepMs: 800,
      requiredLandmarks: [
        LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER,
        LM.LEFT_ELBOW, LM.RIGHT_ELBOW,
        LM.LEFT_WRIST, LM.RIGHT_WRIST,
      ],
      visibilityGuidance: 'Turn side-on so your arms are visible',
      phaseLabels: { top: 'arms long', descending: 'lean in', bottom: 'push away!' },
      evaluate(stats): FormIssue[] {
        const issues: FormIssue[] = [];
        if (stats.minAngle > 135) {
          issues.push({ id: 'depth', message: 'Lean in a little closer to the wall', penalty: 20 });
        }
        return issues;
      },
    }),
};
