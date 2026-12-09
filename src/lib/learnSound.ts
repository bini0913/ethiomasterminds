// Optional Learn sound effects. Muted by default; preference stored locally.
const KEY = "mm-learn-sound";
let ctx: AudioContext | null = null;
let enabled = false;
export const isLearnSoundOn = () => {
  try { return typeof window !== "undefined" && window.localStorage.getItem(KEY) === "on"; }
  catch { return enabled; }
};
export const setLearnSoundOn = (on: boolean) => {
  enabled = on;
  try { window.localStorage.setItem(KEY, on ? "on" : "off"); }
  catch { /* The current session still works when browser storage is blocked. */ }
};
export function playLearnSound(kind: "correct" | "wrong" | "complete") {
  if (!isLearnSoundOn()) return;
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    ctx = ctx || new AC();
    const audio = ctx;
    if (!audio) return;
    if (audio.state === "suspended") void audio.resume().catch(() => undefined);
    const notes = kind === "correct" ? [660, 880] : kind === "wrong" ? [220, 180] : [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const t = audio.currentTime + i * 0.11;
      osc.type = kind === "wrong" ? "triangle" : "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  } catch { /* sound is optional */ }
}
