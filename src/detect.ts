// Reads WALK and flashing-hand timing out of video frames. No DOM, no model: color, then rhythm.

export const STRIPS = 4;

export interface Reading { t: number; white: number[]; orange: number[] }

/**
 * Score one cropped RGBA frame. The crop is cut into vertical strips because the
 * countdown digits are the same orange as the hand but sit beside it, so at least
 * one strip sees the hand alone.
 */
export function readFrame(data: Uint8ClampedArray, w: number, h: number, t: number): Reading {
  const white = new Array<number>(STRIPS).fill(0);
  const orange = new Array<number>(STRIPS).fill(0);
  for (let i = 0, p = 0; p < w * h; p++, i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const hi = Math.max(r, g, b);
    if (hi < 110) continue;
    const lo = Math.min(r, g, b);
    const s = Math.min(STRIPS - 1, Math.floor(((p % w) / w) * STRIPS));
    if (r === hi && r - b > 70 && g - b > -12 && g < r * 0.86) orange[s] += (r - b) / 255;
    else if (hi > 170 && (hi - lo) / hi < 0.24) white[s] += lo / 255;
  }
  const n = (w * h) / STRIPS;
  return { t, white: white.map((v) => v / n), orange: orange.map((v) => v / n) };
}

export type Detection =
  | { ok: true; strip: number; walkStart: number; walkEnd: number; flashEnd: number; flashes: number }
  | { ok: false; reason: string };

const quantile = (v: number[], q: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(q * v.length))];

/** On/off with hysteresis between the dark and lit levels of this series. Null when there is no real contrast. */
function binarize(v: number[], minSwing: number): boolean[] | null {
  const lo = quantile(v, 0.04);
  const hi = quantile(v, 0.95);
  if (hi - lo < minSwing) return null;
  let on = v[0] > (lo + hi) / 2;
  return v.map((x) => {
    const k = (x - lo) / (hi - lo);
    if (on ? k < 0.4 : k > 0.6) on = !on;
    return on;
  });
}

interface Run { on: boolean; from: number; to: number }
function runs(on: boolean[]): Run[] {
  const out: Run[] = [];
  on.forEach((v, i) => {
    const last = out[out.length - 1];
    if (last && last.on === v) last.to = i + 1;
    else out.push({ on: v, from: i, to: i + 1 });
  });
  return out;
}

/** Drop single-sample blips, which are compression noise and not a lamp. */
function despeckle(on: boolean[]): boolean[] {
  return on.map((v, i) => (i > 0 && i < on.length - 1 && on[i - 1] === on[i + 1] ? on[i - 1] : v));
}

/**
 * If the flashing stops while the hand happens to be lit, the hand alone gives an end
 * up to 0.6 s early. The countdown going dark is exact, so use it when it is there.
 */
function countdownEnd(readings: Reading[], walkEnd: number, handEnd: number, dt: number): number | null {
  for (let s = STRIPS - 1; s >= 0; s--) {
    const on = binarize(readings.map((r) => r.orange[s]), 0.02);
    if (!on) continue;
    const digits = runs(despeckle(on)).find((r) => r.on && r.to > handEnd && r.from < handEnd);
    if (!digits || digits.from * dt < walkEnd * dt - 1) continue;
    const later = (digits.to - handEnd) * dt;
    if (later <= 0.9) return digits.to;
  }
  return null;
}

export function detect(readings: Reading[]): Detection {
  if (readings.length < 40) return { ok: false, reason: 'The clip is too short. Film one full cycle, from the solid hand through WALK and back to the solid hand.' };
  const dt = (readings[readings.length - 1].t - readings[0].t) / (readings.length - 1);
  const time = (i: number) => readings[Math.min(i, readings.length - 1)].t;
  let best: (Detection & { ok: true }) | null = null;
  let reason = 'No walk signal found in the box. Draw the box tightly around the signal and try again.';
  let seen = 0;

  for (let s = 0; s < STRIPS; s++) {
    const orange = binarize(readings.map((r) => r.orange[s]), 0.02);
    const white = binarize(readings.map((r) => r.white[s]), 0.02);
    if (!orange || !white) continue;
    const hand = runs(despeckle(orange));
    const man = runs(despeckle(white)).filter((r) => r.on && (r.to - r.from) * dt >= 2.5);
    for (const w of man) {
      // A lit hand this soon after the walking person, or this is not the end of WALK.
      const first = hand.findIndex((r) => r.on && Math.abs(r.from - w.to) * dt <= 1);
      if (first < 0) continue;
      if (w.from === 0) {
        if (seen < 1) { seen = 1; reason = 'The clip starts after WALK is already lit. Start filming while the hand is still solid.'; }
        continue;
      }
      let gaps = 0;
      let end = -1;
      for (let k = first; k < hand.length; k++) {
        const len = (hand[k].to - hand[k].from) * dt;
        if (hand[k].on) {
          if (len > 1.25) { end = hand[k].from; break; }
        } else if (len > 1.25) break;
        else gaps++;
      }
      if (gaps < 3 || end < 0) {
        if (seen < 2) { seen = 2; reason = 'WALK is there, but the clip has no full flashing countdown that settles to a solid hand. Keep filming until the hand stops flashing.'; }
        continue;
      }
      if (!best || gaps > best.flashes) {
        best = {
          ok: true, strip: s, flashes: gaps,
          walkStart: time(w.from), walkEnd: time(w.to), flashEnd: time(countdownEnd(readings, w.to, end, dt) ?? end),
        };
      }
    }
  }
  return best ?? { ok: false, reason };
}
