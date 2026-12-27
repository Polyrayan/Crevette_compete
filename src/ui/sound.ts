// Tous les sons sont fabriqués par le navigateur : aucun fichier à charger.
import { loadPrefs, storePrefs } from './storage';

let ctx: AudioContext | null = null; let master: GainNode; let hiss: AudioBuffer;
let on = loadPrefs().sound;

/** Les navigateurs n'autorisent le son qu'après un premier appui. */
export function unlock(): void {
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return;
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0.55;
    const soft = ctx.createDynamicsCompressor();
    master.connect(soft).connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = hiss.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {}); // refusé hors d'un appui : on réessaiera au suivant
}
function tone(type: OscillatorType, from: number, to: number, at: number, length: number, level: number): void {
  const t = ctx!.currentTime + at; const osc = ctx!.createOscillator(); const gain = ctx!.createGain();
  osc.type = type; osc.frequency.setValueAtTime(from, t); osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(level, t + 0.008); gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(master); osc.start(t); osc.stop(t + length + 0.02);
}
function noise(at: number, length: number, level: number, from: number, to: number): void {
  const t = ctx!.currentTime + at; const src = ctx!.createBufferSource(); const filter = ctx!.createBiquadFilter(); const gain = ctx!.createGain();
  src.buffer = hiss; filter.type = 'bandpass'; filter.frequency.setValueAtTime(from, t); filter.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(level, t); gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(filter).connect(gain).connect(master); src.start(t); src.stop(t + length);
}
const SOUNDS = {
  tap: () => tone('sine', 520, 260, 0, 0.09, 0.35),
  plop: () => { tone('sine', 220, 760, 0, 0.12, 0.45); tone('sine', 330, 980, 0.09, 0.1, 0.25); },
  coin: () => { tone('square', 988, 988, 0, 0.07, 0.12); tone('square', 1319, 1319, 0.07, 0.28, 0.12); },
  news: () => [523, 523, 784, 1047].forEach((hz, i) => tone('triangle', hz, hz, i * 0.13, i === 3 ? 0.5 : 0.12, 0.35)),
  drum: () => { for (let i = 0; i < 14; i += 1) noise(i * 0.05, 0.05, 0.12 + i * 0.015, 300, 180); noise(0.74, 0.4, 0.5, 5000, 2500); },
  ouch: () => { tone('sawtooth', 420, 90, 0, 0.42, 0.3); noise(0, 0.22, 0.6, 1200, 300); },
  sneaky: () => [196, 233, 220, 175].forEach((hz, i) => tone('triangle', hz, hz, i * 0.15, 0.13, 0.4)),
  gavel: () => [0, 0.2].forEach((at) => { noise(at, 0.08, 0.9, 900, 400); tone('square', 160, 80, at, 0.09, 0.3); }),
  tick: () => tone('square', 1200, 1100, 0, 0.03, 0.1),
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((hz, i) => tone('triangle', hz, hz, i * 0.11, 0.3, 0.35)),
};
export type SoundName = keyof typeof SOUNDS;
export function play(name: SoundName): void { if (on && ctx?.state === 'running') SOUNDS[name](); }
export const soundOn = (): boolean => on;
export function toggleSound(): boolean { on = !on; storePrefs({ sound: on }); if (on) { unlock(); play('plop'); } return on; }
export const buzz = (pattern: number | number[]): void => { if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern); };
