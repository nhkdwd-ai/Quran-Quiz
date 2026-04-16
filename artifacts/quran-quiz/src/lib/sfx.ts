/** Tiny sound-effects helper using the Web Audio API — no audio files needed. */

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const C = window.AudioContext ?? (window as any).webkitAudioContext;
  if (!C) return null;
  ctx = new C();
  return ctx;
}

/** Gentle two-note chime for a correct answer. */
export function playCorrectSound(): void {
  try {
    const ac = getCtx();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const now = ac.currentTime;

    // Two-note arpeggio: E5 -> A5
    const notes: Array<{ freq: number; start: number; dur: number }> = [
      { freq: 659.25, start: 0.0, dur: 0.18 },
      { freq: 880.0, start: 0.12, dur: 0.28 },
    ];

    for (const n of notes) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.value = n.freq;
      // Soft attack + decay
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.18, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch { /* ignore */ }
}

/** Soft low thud for a wrong answer. */
export function playIncorrectSound(): void {
  try {
    const ac = getCtx();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.28);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    osc.connect(gain).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.34);
  } catch { /* ignore */ }
}
