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

const SHOPS = ['Bakery', 'Books', 'Pharmacy', 'Laundry', 'Hardware', 'Flowers', 'Shoe repair'];

/** What is in the window: shelves of the things the shop sells, in front of a lit back wall. */
function stock(e: CanvasRenderingContext2D, shop: number, x: number, y: number, w: number, h: number, rnd: () => number) {
  const pick = (list: string[]) => list[Math.floor(rnd() * list.length)];
  const dot = (cx: number, cy: number, rx: number, ry: number, color: string) => {
    e.fillStyle = color;
    e.beginPath();
    e.ellipse(cx, cy, rx, ry, 0, 0, 7);
    e.fill();
  };
  if (shop === 3) {
    for (let cx = x + 12; cx < x + w - 8; cx += 21) {
      e.fillStyle = '#d9d2c2';
      e.fillRect(cx - 9, y + h - 27, 18, 27);
      dot(cx, y + h - 12, 6.5, 6.5, '#4b4a48');
      dot(cx, y + h - 12, 4.5, 4.5, '#7d8f9c');
    }
    return;
  }
  for (const shelf of [y + h * 0.42, y + h * 0.7, y + h - 2]) {
    e.fillStyle = '#5c3a1e';
    e.fillRect(x, shelf, w, 2);
    for (let cx = x + 5; cx < x + w - 5;) {
      if (shop === 0) { dot(cx + 4, shelf - 3, 5, 3.4, pick(['#9c5a22', '#b87530', '#7f4519'])); cx += 12; }
      else if (shop === 1) { const t = 8 + rnd() * 5; e.fillStyle = pick(['#7b2f2a', '#2e4a63', '#3f5d45', '#a07a33', '#54384f']); e.fillRect(cx, shelf - t, 3, t); cx += rnd() < 0.1 ? 9 : 3.6; }
      else if (shop === 2) { e.fillStyle = pick(['#f4f1e6', '#b9543d', '#5d87a0', '#7c9a6a']); e.fillRect(cx, shelf - 8, 5, 8); cx += 8; }
      else if (shop === 4) { e.fillStyle = pick(['#4a4f54', '#8a3b2a', '#5d4a2e']); const t = 5 + rnd() * 9; e.fillRect(cx, shelf - t, 4 + rnd() * 5, t); cx += 13; }
      else if (shop === 5) { e.fillStyle = '#6f4a2c'; e.fillRect(cx + 1, shelf - 5, 6, 5); dot(cx + 4, shelf - 9, 6, 5, '#55703f'); dot(cx + 1, shelf - 11, 2, 2, pick(['#d9607a', '#e8b93c', '#f3ece0'])); dot(cx + 6, shelf - 10, 2, 2, pick(['#d9607a', '#e8b93c', '#f3ece0'])); cx += 14; }
      else { dot(cx + 4, shelf - 2.5, 5.5, 2.4, pick(['#3c2718', '#70441f', '#22201f'])); e.fillRect(cx, shelf - 7, 4, 5); cx += 14; }
    }
  }
}

/** A facade and the matching map of which windows are lit. Signs are redrawn once the typeface has loaded. */
export function facade(seed: number, floors: number, bays: number, wall: string, firstShop: number, close: boolean) {
  const W = bays * 64;
  const H = floors * 72 + 104;
  const k = close ? 2 : 1;
  const [cv, c] = canvas(W * k, H * k);
  const [lit, e] = canvas(W * k, H * k);
  c.scale(k, k);
  e.scale(k, k);
  const shops = Math.max(1, Math.round(bays / 3));
  const repaint = () => {
    const rnd = random(seed * 7919 + 13);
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
    for (let s = 0; s < shops; s++) {
      const shop = (firstShop + s) % SHOPS.length;
      const x = (s * W) / shops + 10;
      const w = W / shops - 20;
      const door = x + w - 26;
      c.fillStyle = '#1b2024';
      c.fillRect(x, top + 24, w, 72);
      const glow = e.createLinearGradient(0, top + 24, 0, top + 88);
      glow.addColorStop(0, '#f6cd8c');
      glow.addColorStop(1, '#a86d35');
      e.fillStyle = glow;
      e.fillRect(x + 3, top + 28, w - 6, 56);
      stock(e, shop, x + 3, top + 28, door - x - 6, 54, rnd);
      for (const m of [c, e]) {
        m.fillStyle = m === c ? '#15181b' : '#000';
        m.fillRect(door - 3, top + 24, 4, 72);
        m.fillRect(x + (door - x) / 2, top + 24, 2.5, 62);
        m.fillRect(door + 2, top + 74, 21, 22);
      }
      c.fillStyle = ['#7d2f28', '#31486b', '#2f5a4a', '#8a6a24', '#5a3a52', '#24594a', '#6b3f26'][shop];
      c.fillRect(x - 4, top + 2, w + 8, 25);
      c.fillStyle = '#fbf5e6';
      c.font = '700 17px "Overpass Variable", sans-serif';
      c.textAlign = 'center';
      c.fillText(SHOPS[shop], x + w / 2, top + 20.5);
    }
  };
  repaint();
  return { map: texture(cv), lit: texture(lit), shops, repaint };
}
