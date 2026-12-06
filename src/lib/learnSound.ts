// Optional Learn sound effects. Muted by default; preference stored locally.
const KEY = "mm-learn-sound";
let ctx: AudioContext | null = null;
export const isLearnSoundOn = () => typeof window !== "undefined" && localStorage.getItem(KEY) === "on";
export const setLearnSoundOn = (on: boolean) => localStorage.setItem(KEY, on ? "on" : "off");
export function playLearnSound(kind: "correct" | "wrong" | "complete") {
  if (!isLearnSoundOn()) return;
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    ctx = ctx || new AC();
    const notes = kind === "correct" ? [660, 880] : kind === "wrong" ? [220, 180] : [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      const t = ctx!.currentTime + i * 0.11;
      osc.type = kind === "wrong" ? "triangle" : "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  } catch { /* sound is optional */ }
}
