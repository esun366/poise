/**
 * Spoken form cues via the browser's speech synthesis — a personal trainer
 * voice for users who can't watch the screen mid-rep (especially useful for
 * push-ups, and for older users who prefer hearing over reading).
 */
let enabled = true;
const lastSpokenAt = new Map<string, number>();
const CUE_COOLDOWN_MS = 6000;

export function setVoiceEnabled(on: boolean): void {
  enabled = on;
  if (!on) window.speechSynthesis?.cancel();
}

/** Speak a cue at most once per cooldown window (keyed by cue id). */
export function speakCue(id: string, message: string): void {
  if (!enabled || !('speechSynthesis' in window)) return;
  const now = performance.now();
  const last = lastSpokenAt.get(id) ?? -Infinity;
  if (now - last < CUE_COOLDOWN_MS) return;
  lastSpokenAt.set(id, now);
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.rate = 1.05;
  window.speechSynthesis.speak(utterance);
}

export function resetCues(): void {
  lastSpokenAt.clear();
  window.speechSynthesis?.cancel();
}
