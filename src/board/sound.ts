// Every sound is made here in code, so there are no audio files to load.
import type { World } from "./scene";

let ac: AudioContext | null = null;
let out: GainNode;
let on = true;
const LOUD = 0.8;

/** Browsers only allow sound once someone has touched the page. Safe to call any time. */
export function wake(): boolean {
  if (!ac) {
    const touched = navigator.userActivation?.hasBeenActive ?? true;
    if (!touched || typeof AudioContext === "undefined") return false;
    ac = new AudioContext();
    out = ac.createGain();
    out.gain.value = on ? LOUD : 0;
    out.connect(ac.createDynamicsCompressor()).connect(ac.destination);
  }
  ac.resume().catch(() => {});
  return true;
}

export function setSound(next: boolean) {
  on = next;
  if (ac) out.gain.setTargetAtTime(on ? LOUD : 0, ac.currentTime, 0.05);
}

type Note = { at?: number; len?: number; type?: OscillatorType; vol?: number; to?: number; soft?: number };
function note(freq: number, { at = 0, len = 0.2, type = "triangle", vol = 0.25, to = freq, soft = 0.005 }: Note = {}) {
  if (!ac) return;
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(vol, t + soft);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(amp).connect(out);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

let noise: AudioBuffer | null = null;
type Hiss = { at?: number; len?: number; from?: number; to?: number; vol?: number; kind?: BiquadFilterType };
function hiss({ at = 0, len = 0.3, from = 800, to = from, vol = 0.2, kind = "bandpass" }: Hiss = {}) {
  if (!ac) return;
  if (!noise) {
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime + at;
  const src = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const amp = ac.createGain();
  src.buffer = noise;
  src.loop = true;
  filter.type = kind;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + len);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(vol, t + Math.min(0.04, len / 4));
  amp.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(filter).connect(amp).connect(out);
  src.start(t);
  src.stop(t + len + 0.02);
}

const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
const run = (freqs: number[], gap: number, o: Note) => freqs.forEach((f, i) => note(f, { ...o, at: (o.at ?? 0) + i * gap }));

export const sfx = {
  tap: () => note(620, { len: 0.07, to: 820, vol: 0.14, type: "sine" }),
  whoosh: () => hiss({ len: 0.35, from: 400, to: 2400, vol: 0.12 }),
  /** Each coin in a run rings a step higher than the last. */
  coin: (i: number) => {
    const f = SCALE[i % SCALE.length];
    note(f * 2, { len: 0.3, vol: 0.12, type: "sine" });
    note(f * 3.01, { len: 0.12, vol: 0.06 });
  },
  /** Walking back is soft and a bit silly, never a buzzer. */
  back: (i: number) => note(587 * 0.93 ** Math.min(i, 14), { len: 0.16, to: 480 * 0.93 ** Math.min(i, 14), type: "sine", vol: 0.2 }),
  pop: () => (note(300, { len: 0.09, to: 1100, type: "sine", vol: 0.35 }), hiss({ len: 0.06, from: 2500, vol: 0.12 })),
  bang: () => (hiss({ len: 0.7, from: 1800, to: 200, vol: 0.3, kind: "lowpass" }), note(90, { len: 0.3, to: 40, type: "sine", vol: 0.4 })),
  win: () => {
    run([523.25, 659.25, 783.99, 1046.5], 0.11, { len: 0.28, type: "square", vol: 0.09 });
    run([1046.5, 1318.5, 1568], 0, { at: 0.48, len: 0.9, vol: 0.13 });
  },
  good: () => run([783.99, 1046.5, 1318.5], 0.08, { len: 0.3, vol: 0.16 }),
};

// One quiet loop per world: chord roots, then which steps of the chord to pluck.
type Tune = { bpm: number; wave: OscillatorType; chords: number[][]; steps: number[]; up: number; beat?: boolean };
const TUNES: Record<World, Tune> = {
  island: { bpm: 104, wave: "triangle", chords: [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]], steps: [0, 2, 1, 2, 0, 2, 1, 1], up: 2 },
  space: { bpm: 84, wave: "sine", chords: [[220, 277, 330], [247, 311, 370], [185, 233, 277], [208, 262, 311]], steps: [0, 1, 2, 1, 2, 1, 0, 2], up: 2 },
  city: { bpm: 78, wave: "triangle", chords: [[220, 262, 330], [175, 220, 262], [262, 330, 392], [196, 247, 294]], steps: [0, 1, 2, 2, 1, 0, 2, 1], up: 1, beat: true },
};

/** Plays until the returned function is called. */
export function playTune(world: World): () => void {
  const tune = TUNES[world];
  const step = 60 / tune.bpm / 2;
  let i = 0;
  let next = 0;
  const timer = setInterval(() => {
    if (!ac) return;
    if (ac.state !== "running" || document.hidden || !on || next < ac.currentTime) next = ac.currentTime + 0.1;
    if (ac.state !== "running" || document.hidden || !on) return;
    while (next < ac.currentTime + 0.3) {
      const at = next - ac.currentTime;
      const chord = tune.chords[Math.floor(i / 8) % tune.chords.length];
      const s = i % 8;
      if (s === 0) note(chord[0] / 2, { at, len: step * 7, type: "sine", vol: 0.08, soft: 0.03 });
      if ((i * 7) % 5 !== 3) note(chord[tune.steps[s]] * tune.up, { at, len: step * 1.8, type: tune.wave, vol: 0.035 });
      if (tune.beat && s % 4 === 0) note(110, { at, len: 0.14, to: 42, type: "sine", vol: 0.14 });
      if (tune.beat && s % 4 === 2) hiss({ at, len: 0.09, from: 5200, vol: 0.025 });
      i++;
      next += step;
    }
  }, 90);
  return () => clearInterval(timer);
}
