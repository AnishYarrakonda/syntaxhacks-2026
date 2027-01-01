import { describe, expect, it } from 'vitest';
import { STRIPS, detect, readFrame, type Reading } from '../src/detect';

let seed = 1;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.02;

/** Solid hand, WALK, flashing hand with digits beside it, solid hand. */
function clip({ lead = 3, walk = 7, flash = 12, tail = 4, fps = 10, countdown = true, period = 1 } = {}): Reading[] {
  const out: Reading[] = [];
  for (let i = 0; i < (lead + walk + flash + tail) * fps; i++) {
    const t = i / fps;
    const k = t - lead;
    const man = k >= 0 && k < walk;
    const flashing = k >= walk && k < walk + flash;
    const hand = flashing ? ((k - walk) / period) % 1 < 0.6 : !man;
    out.push({
      t,
      white: Array.from({ length: STRIPS }, (_, s) => (man && s < 2 ? 0.2 : 0.03) + noise()),
      orange: Array.from({ length: STRIPS }, (_, s) => 0.06 + (s < 2 ? (hand ? 0.3 : 0) : flashing && countdown ? 0.3 : 0) + noise()),
    });
  }
  return out;
}

describe('signal reader', () => {
  it.each([{ walk: 7, flash: 12 }, { walk: 4, flash: 21, countdown: false }, { walk: 18, flash: 9, period: 1.2 }])('times %o to within a fifth of a second', (o) => {
    const d = detect(clip(o));
    expect(d.ok).toBe(true);
    if (!d.ok) return;
    expect(Math.abs(d.walkEnd - d.walkStart - o.walk)).toBeLessThanOrEqual(0.2);
    expect(Math.abs(d.flashEnd - d.walkEnd - o.flash)).toBeLessThanOrEqual(0.2);
  });
  it('says why when the clip is unusable', () => {
    const why = (r: Reading[]) => { const d = detect(r); return d.ok ? 'ok' : d.reason; };
    expect(why(clip({ lead: 0 }))).toMatch(/already lit/);
    expect(why(clip({ tail: 0 }))).toMatch(/Keep filming/);
    expect(why(clip().slice(0, 20))).toMatch(/too short/);
    expect(why(clip().map((r) => ({ ...r, white: [0, 0, 0, 0], orange: [0, 0, 0, 0] })))).toMatch(/No walk signal/);
  });
  it('tells white lamps from orange ones', () => {
    const px = (r: number, g: number, b: number) => readFrame(new Uint8ClampedArray([r, g, b, 255]), 1, 1, 0);
    expect(px(250, 250, 240).white[0]).toBeGreaterThan(0);
    expect(px(255, 122, 26).orange[0]).toBeGreaterThan(0);
    expect(px(40, 42, 44)).toEqual({ t: 0, white: [0, 0, 0, 0], orange: [0, 0, 0, 0] });
  });
});
