// The pedestrian signal head: shapes sampled onto a dot grid, so it reads as LEDs at any size.
import { phaseAt, type Crossing } from './engine';

const COLS = 44;
const ROWS = 24;

function sample(draw: (c: CanvasRenderingContext2D) => void): boolean[] {
  const k = 8;
  const cv = document.createElement('canvas');
  cv.width = COLS * k;
  cv.height = ROWS * k;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.scale(k, k);
  c.fillStyle = c.strokeStyle = '#fff';
  c.lineCap = c.lineJoin = 'round';
  draw(c);
  const { data } = c.getImageData(0, 0, cv.width, cv.height);
  return Array.from({ length: COLS * ROWS }, (_, i) => {
    const px = (i % COLS) * k + k / 2;
    const py = Math.floor(i / COLS) * k + k / 2;
    return data[(py * cv.width + px) * 4 + 3] > 120;
  });
}

const line = (c: CanvasRenderingContext2D, w: number, ...p: number[]) => {
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.stroke();
};

const hand = (c: CanvasRenderingContext2D) => {
  line(c, 2.3, 7, 12, 7, 5);
  line(c, 2.3, 10, 12, 10, 3);
  line(c, 2.3, 13, 12, 13, 3.5);
  line(c, 2.3, 16, 13, 16, 6);
  line(c, 2.4, 3.6, 12, 8, 18);
  c.beginPath();
  c.roundRect(6, 11, 11.2, 11, 3.5);
  c.fill();
};

const man = (c: CanvasRenderingContext2D) => {
  c.beginPath();
  c.arc(12, 3.6, 2.2, 0, 7);
  c.fill();
  line(c, 3.6, 11.5, 8.5, 10.5, 13.5);
  line(c, 1.9, 11.5, 8, 7, 10, 5.8, 13.5);
  line(c, 1.9, 12, 8, 15, 11.5, 17.5, 12);
  line(c, 2.3, 10.5, 14, 13.5, 17.5, 14.5, 22);
  line(c, 2.3, 10.3, 14, 8.6, 18, 5, 21.5);
};

const cache = new Map<string, boolean[]>();
const digits = (n: number) => {
  const key = String(n);
  let grid = cache.get(key);
  if (!grid) {
    grid = sample((c) => {
      c.font = '800 23px "Overpass Mono", monospace';
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.fillText(key, 32.5, 20.5, 20);
    });
    cache.set(key, grid);
  }
  return grid;
};
let shapes: { hand: boolean[]; man: boolean[] } | null = null;
export const resetLed = () => cache.clear();

export function signalState(c: Crossing, t: number) {
  const phase = phaseAt(c, t);
  const into = t - c.walk;
  return {
    phase,
    man: phase === 'walk',
    hand: phase === 'flash' ? into % 1 < 0.6 : phase !== 'walk',
    count: phase === 'flash' ? Math.ceil(c.flash - into - 1e-6) : null,
  };
}

/** Changes only when a different set of lamps is lit. */
export function signalKey(c: Crossing, t: number) {
  const s = signalState(c, t);
  return `${s.man}${s.hand}${s.count}`;
}

export function paintSignal(ctx: CanvasRenderingContext2D, c: Crossing, t: number) {
  shapes ??= { hand: sample(hand), man: sample(man) };
  const s = signalState(c, t);
  const num = s.count === null ? null : digits(s.count);
  const { width, height } = ctx.canvas;
  const cell = width / (COLS + 2);
  const top = (height - cell * ROWS) / 2;
  ctx.fillStyle = '#0b0c0d';
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < COLS * ROWS; i++) {
    const on = (s.man && shapes.man[i]) ? '#fffdf0' : (s.hand && shapes.hand[i]) || num?.[i] ? '#ff7a1a' : '#1b1d1f';
    ctx.fillStyle = on;
    ctx.beginPath();
    ctx.arc(((i % COLS) + 1.5) * cell, top + (Math.floor(i / COLS) + 0.5) * cell, cell * (on === '#1b1d1f' ? 0.36 : 0.47), 0, 7);
    ctx.fill();
  }
}
