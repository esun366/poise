/**
 * Tiny WebAudio synth for game feedback — no audio assets needed.
 * All sounds are short sine/triangle blips.
 */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

function audio(): AudioContext | null {
  if (!enabled) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq: number, startOffset: number, duration: number, type: OscillatorType = 'sine', gain = 0.12): void {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + startOffset;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + duration);
}

/** Rep counted — pitch climbs with the combo for a rising sense of momentum. */
export function repDing(combo: number): void {
  const base = 440 * Math.pow(2, Math.min(combo, 12) / 12);
  blip(base, 0, 0.18, 'triangle');
}

/** Rep counted but form was off. */
export function formBuzz(): void {
  blip(180, 0, 0.22, 'square', 0.06);
}

/** Combo milestone (every 5). */
export function comboChime(): void {
  blip(660, 0, 0.12);
  blip(880, 0.09, 0.16);
}

/** Level up / quest complete fanfare. */
export function fanfare(): void {
  blip(523, 0, 0.15);
  blip(659, 0.12, 0.15);
  blip(784, 0.24, 0.3);
  blip(1047, 0.36, 0.4);
}
