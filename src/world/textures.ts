import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

export const PAINT = '#efece0';
const YELLOW = '#e3a512';

export function canvas(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w);
  cv.height = Math.round(h);
  return [cv, cv.getContext('2d')!] as const;
}

const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export function texture(cv: HTMLCanvasElement, repeat = false) {
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

const speckles = new Map<string, HTMLCanvasElement>();
function speckle(alpha: number, dark = false): HTMLCanvasElement {
  const key = `${alpha}${dark}`;
  let cv = speckles.get(key);
  if (cv) return cv;
  const [made, c] = canvas(512, 512);
  cv = made;
  const rnd = random(7);
  for (let i = 0; i < 26000; i++) {
    c.fillStyle = `rgba(${!dark && rnd() > 0.5 ? '255,250,240' : '0,0,0'},${rnd() * alpha})`;
    const s = rnd() * 2 + 0.5;
    c.fillRect(rnd() * 512, rnd() * 512, s, s);
  }
  speckles.set(key, cv);
  return cv;
}

export interface Lane { from: number; to: number; near: boolean }
export function lanesFor(width: number): Lane[] {
  const n = Math.max(2, Math.round(width / 12));
  const half = Math.ceil(n / 2);
  return Array.from({ length: n }, (_, i) => ({ from: (i * width) / n, to: ((i + 1) * width) / n, near: i < half }));
}

/** Half the length of the painted bars, measured along the road. */
export const BAND = 7.5;
export const STOP = BAND + 5;
/** The detailed road surface runs this far each way from the crosswalk. */
export const REACH = 72;

/** Canvas x is distance across the road. Canvas y runs along it, with the crosswalk in the middle. */
export function roadTexture(width: number) {
  const k = Math.min(14, 2048 / width, 2048 / (REACH * 2));
  const [cv, c] = canvas(width * k, REACH * 2 * k);
  c.scale(k, k);
  const H = REACH * 2;
  c.fillStyle = '#4a4d50';
  c.fillRect(0, 0, width, H);
  const lanes = lanesFor(width);
  const rnd = random(11);
  for (const lane of lanes) {
    c.fillStyle = 'rgba(18,20,22,.13)';
    for (const t of [0.27, 0.73]) c.fillRect(lane.from + (lane.to - lane.from) * t - 0.9, 0, 1.8, H);
    c.fillStyle = 'rgba(12,13,14,.16)';
    c.beginPath();
    c.ellipse((lane.from + lane.to) / 2, REACH + (lane.near ? -1 : 1) * (STOP + 7), 1.2, 5, 0, 0, 7);
    c.fill();
  }
  // Sealed cracks and a patch, as on any old street.
  c.strokeStyle = 'rgba(16,17,18,.55)';
  c.lineWidth = 0.22;
  for (let i = 0; i < 9; i++) {
    let [x, y] = [rnd() * width, rnd() * H];
    c.beginPath();
    c.moveTo(x, y);
    for (let j = 0; j < 9; j++) c.lineTo((x += (rnd() - 0.5) * 5), (y += rnd() * 4));
    c.stroke();
  }
  c.fillStyle = 'rgba(24,26,28,.4)';
  c.fillRect(width * 0.6, REACH - 34, 7, 13);

  const [layer, p] = canvas(cv.width, cv.height);
  p.scale(k, k);
  const mid = lanes.findIndex((l) => !l.near);
  lanes.forEach((lane, i) => {
    if (!i) return;
    if (i === mid) {
      p.fillStyle = YELLOW;
      for (const o of [-0.55, 0.2]) {
        p.fillRect(lane.from + o, 0, 0.36, REACH - BAND - 3);
        p.fillRect(lane.from + o, REACH + BAND + 3, 0.36, H);
      }
      return;
    }
    p.fillStyle = PAINT;
    for (let y = REACH - STOP - 11; y > -10; y -= 24) p.fillRect(lane.from - 0.18, y, 0.36, 10);
    for (let y = REACH + STOP + 1; y < H; y += 24) if (!lane.near) p.fillRect(lane.from - 0.18, y, 0.36, 10);
  });
  p.fillStyle = PAINT;
  const split = lanes[mid].from;
  p.fillRect(0.8, REACH - STOP, split - 1.8, 1.5);
  p.fillRect(split + 1, REACH + STOP - 1.5, width - split - 1.8, 1.5);
  for (let ft = 1; ft + 2 <= width; ft += 4) p.fillRect(ft, REACH - BAND, 2, BAND * 2);
  wear(p, cv.width, cv.height);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 0.94;
  c.drawImage(layer, 0, 0);
  c.globalAlpha = 1;
  c.fillStyle = c.createPattern(speckle(0.16), 'repeat')!;
  c.fillRect(0, 0, cv.width, cv.height);
  return texture(cv);
}

function wear(p: CanvasRenderingContext2D, w: number, h: number) {
  p.setTransform(1, 0, 0, 1, 0, 0);
  p.globalCompositeOperation = 'destination-out';
  p.fillStyle = p.createPattern(speckle(0.36, true), 'repeat')!;
  p.fillRect(0, 0, w, h);
}

/** Words stretched along the road, the way SCHOOL and STOP AHEAD are. */
export function verdictTexture(words: string[]) {
  const [cv, p] = canvas(1024, 1024);
  p.fillStyle = PAINT;
  p.textAlign = 'center';
  words.forEach((word, i) => {
    p.save();
    p.font = '800 200px "Overpass Variable", sans-serif';
    const m = p.measureText(word);
    const each = 1024 / words.length - 46;
    p.translate(512, (i + 1) * (1024 / words.length) - 23);
    p.scale(Math.min(980 / m.width, (each / m.actualBoundingBoxAscent) * 1.15), each / m.actualBoundingBoxAscent);
    p.fillText(word, 0, 0);
    p.restore();
  });
  wear(p, 1024, 1024);
  return texture(cv);
}

/** Lane lines only, repeated down the rest of the block. One tile is 24 ft long. */
export function farRoadTexture(width: number) {
  const k = Math.min(8, 1024 / width);
  const [cv, c] = canvas(width * k, 24 * k);
  c.scale(k, k);
  c.fillStyle = '#4a4d50';
  c.fillRect(0, 0, width, 24);
  const lanes = lanesFor(width);
  const mid = lanes.findIndex((l) => !l.near);
  lanes.forEach((lane, i) => {
    if (!i) return;
    c.fillStyle = i === mid ? YELLOW : PAINT;
    if (i === mid) { c.fillRect(lane.from - 0.55, 0, 0.36, 24); c.fillRect(lane.from + 0.2, 0, 0.36, 24); } else c.fillRect(lane.from - 0.18, 0, 0.36, 10);
  });
  return texture(cv, true);
}

/** One tile is a 5 ft slab. */
export function sidewalkTexture() {
  const [cv, c] = canvas(256, 256);
  c.fillStyle = '#b9b3a5';
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = c.createPattern(speckle(0.14), 'repeat')!;
  c.fillRect(0, 0, 256, 256);
  c.strokeStyle = 'rgba(60,54,44,.55)';
  c.lineWidth = 4;
  c.strokeRect(0, 0, 256, 256);
  return texture(cv, true);
}

/** Yellow pad with raised domes, found at the foot of curb ramps. */
export function tactileTexture() {
  const [cv, c] = canvas(128, 128);
  c.fillStyle = '#d9a21b';
  c.fillRect(0, 0, 128, 128);
  for (let y = 16; y < 128; y += 32) {
    for (let x = 16; x < 128; x += 32) {
      c.fillStyle = 'rgba(70,45,0,.45)';
      c.beginPath();
      c.arc(x + 2, y + 2, 9, 0, 7);
      c.fill();
      c.fillStyle = '#f0bd3c';
      c.beginPath();
      c.arc(x, y, 8, 0, 7);
      c.fill();
    }
  }
  return texture(cv, true);
}

/** A facade and the matching map of which windows are lit. */
export function facade(seed: number, floors: number, bays: number, wall: string) {
  const rnd = random(seed * 7919 + 13);
  const W = bays * 64;
  const H = floors * 72 + 104;
  const [cv, c] = canvas(W, H);
  const [lit, e] = canvas(W, H);
  c.fillStyle = wall;
  c.fillRect(0, 0, W, H);
  c.fillStyle = c.createPattern(speckle(0.07), 'repeat')!;
  c.fillRect(0, 0, W, H);
  e.fillStyle = '#000';
  e.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.12)';
  c.fillRect(0, 0, W, 9);
  c.fillRect(0, H - 108, W, 6);
  for (let f = 0; f < floors; f++) {
    for (let b = 0; b < bays; b++) {
      const [x, y] = [b * 64 + 17, f * 72 + 20];
      c.fillStyle = 'rgba(0,0,0,.35)';
      c.fillRect(x - 3, y - 3, 36, 48);
      const on = rnd() < 0.34;
      c.fillStyle = on ? '#e7c07a' : '#22303b';
      c.fillRect(x, y, 30, 42);
      if (on) {
        e.fillStyle = ['#ffcf7d', '#ffe0a8', '#f4b45e'][Math.floor(rnd() * 3)];
        const blind = rnd() < 0.4 ? 15 : 0;
        e.fillRect(x, y + blind, 30, 42 - blind);
      }
      c.fillStyle = 'rgba(0,0,0,.5)';
      c.fillRect(x + 14, y, 2, 42);
      c.fillStyle = 'rgba(255,255,255,.18)';
      c.fillRect(x - 4, y + 44, 38, 4);
    }
  }
  const top = H - 96;
  const shops = Math.max(1, Math.round(bays / 3));
  const awning = ['#7d2f28', '#2f5a4a', '#31486b', '#8a6a24'];
  for (let s = 0; s < shops; s++) {
    const x = (s * W) / shops + 10;
    const w = W / shops - 20;
    const open = rnd() < 0.75;
    c.fillStyle = open ? '#e9c98d' : '#1e262d';
    c.fillRect(x, top + 24, w, 62);
    if (open) {
      const glow = e.createLinearGradient(0, top + 24, 0, top + 86);
      glow.addColorStop(0, '#ffdb9c');
      glow.addColorStop(1, '#b9793a');
      e.fillStyle = glow;
      e.fillRect(x, top + 26, w, 60);
      // Shelves and things in the window, in silhouette.
      e.fillStyle = 'rgba(52,26,12,.72)';
      for (let i = 0; i < w / 13; i++) {
        const tall = 6 + rnd() * 20;
        e.fillRect(x + 5 + i * 13, top + 86 - tall, 5 + rnd() * 6, tall);
      }
      e.fillRect(x, top + 50, w, 2);
    }
    for (const m of [c, e]) {
      m.fillStyle = '#15181b';
      for (let i = 1; i < 4; i++) m.fillRect(x + (w * i) / 4, top + 24, 4, 62);
    }
    c.fillStyle = awning[Math.floor(rnd() * 4)];
    c.fillRect(x - 4, top + 4, w + 8, 22);
    c.fillStyle = 'rgba(255,250,235,.88)';
    c.font = 'bold 15px Georgia, serif';
    c.textAlign = 'center';
    c.fillText(['Bakery', 'Books', 'Pharmacy', 'Laundry', 'Hardware', 'Flowers', 'Shoe repair'][(seed * 2 + s * 3) % 7], x + w / 2, top + 20);
  }
  return { map: texture(cv), lit: texture(lit) };
}
