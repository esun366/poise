import { CONNECTIONS, type Landmark } from './landmarks';

export type SkeletonTone = 'neutral' | 'good' | 'warn';

const COLORS: Record<SkeletonTone, { line: string; joint: string }> = {
  neutral: { line: 'rgba(148, 163, 255, 0.9)', joint: '#c7d2fe' },
  good: { line: 'rgba(74, 222, 128, 0.95)', joint: '#bbf7d0' },
  warn: { line: 'rgba(251, 146, 60, 0.95)', joint: '#fed7aa' },
};

/** Draw the pose skeleton onto a canvas sized to match the video frame. */
export function drawSkeleton(
  ctx: CanvasRenderingContext2D,
  lms: Landmark[],
  tone: SkeletonTone,
): void {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const { line, joint } = COLORS[tone];

  ctx.lineWidth = Math.max(3, width / 240);
  ctx.strokeStyle = line;
  ctx.lineCap = 'round';
  for (const [a, b] of CONNECTIONS) {
    const p = lms[a];
    const q = lms[b];
    if (!p || !q || (p.visibility ?? 0) < 0.4 || (q.visibility ?? 0) < 0.4) continue;
    ctx.beginPath();
    ctx.moveTo(p.x * width, p.y * height);
    ctx.lineTo(q.x * width, q.y * height);
    ctx.stroke();
  }

  ctx.fillStyle = joint;
  const r = Math.max(4, width / 200);
  const drawn = new Set(CONNECTIONS.flat());
  for (const i of drawn) {
    const p = lms[i];
    if (!p || (p.visibility ?? 0) < 0.4) continue;
    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, r, 0, Math.PI * 2);
    ctx.fill();
  }
}
