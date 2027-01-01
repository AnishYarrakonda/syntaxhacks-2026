// Street sound, synthesized. Real accessible signals tick fast during WALK and once a second the rest of the time.

let ctx: AudioContext | null = null;
let out: GainNode;
let engine: GainNode;
let muted = false;

export const isMuted = () => muted;
export function setMuted(on: boolean) {
  muted = on;
  if (ctx) out.gain.setTargetAtTime(on ? 0 : 0.5, ctx.currentTime, 0.03);
}

export function startSound() {
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.5;
    out.connect(ctx.destination);
    // Idling engines: filtered noise with a slow throb.
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let low = 0;
    for (let i = 0; i < d.length; i++) d[i] = low = low * 0.97 + (Math.random() * 2 - 1) * 0.12;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 150;
    engine = ctx.createGain();
    engine.gain.value = 0;
    src.connect(lp).connect(engine).connect(out);
    src.start();
  }
  void ctx.resume();
  setEngine(0.5);
}

export const stopSound = () => { if (ctx) setEngine(0); };

export function setEngine(level: number) {
  if (ctx) engine.gain.setTargetAtTime(level, ctx.currentTime, 0.25);
}

function blip(freq: number, len: number, gain: number, type: OscillatorType = 'square') {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime;
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len);
}

/** Call every frame with the signal clock. Plays any tick that fell inside the step. */
export function tick(from: number, to: number, walkOn: boolean) {
  const rate = walkOn ? 8 : 1;
  if (Math.floor(from * rate) !== Math.floor(to * rate)) blip(walkOn ? 1000 : 880, 0.035, 0.1);
}

export const step = (aid: boolean) => blip(aid ? 210 : 95, aid ? 0.07 : 0.09, aid ? 0.14 : 0.2, 'triangle');

export function horn() {
  if (!ctx) return;
  for (const f of [392, 494]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    o.type = 'sawtooth';
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.07, t + 0.03);
    g.gain.setValueAtTime(0.07, t + 0.4);
    g.gain.linearRampToValueAtTime(0, t + 0.5);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.55);
  }
}
