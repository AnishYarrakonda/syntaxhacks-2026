import {
  ISLAND_WIDTH, judge, positionAt, release, type Crossing, type Person,
} from './engine';
import { drawPerson } from './figures';
import { drawSignal } from './led';

const PAINT = '#f0eee3';
const YELLOW = '#eeb211';
const CAR_COLORS = ['#b9372c', '#dfe2e3', '#28455e', '#8d9396', '#1f2224', '#c9b68c', '#3c6b57', '#dfe2e3', '#6c2630', '#4d6f93', '#d8d4ca', '#33373a', '#a6511f'];

export interface SceneState { crossing: Crossing; people: Person[]; time: number }

export interface Layout {
  w: number; h: number; left: number; right: number; ppf: number;
  bandTop: number; bandBottom: number; rowGap: number; personH: number;
}

export function lanesFor(width: number, island: boolean) {
  const usable = width - (island ? ISLAND_WIDTH : 0);
  const n = Math.max(2, Math.round(usable / 12));
  const size = usable / n;
  const half = Math.ceil(n / 2);
  return Array.from({ length: n }, (_, i) => {
    const gap = island && i >= half ? ISLAND_WIDTH : 0;
    return { from: i * size + gap, to: (i + 1) * size + gap, down: i < half };
  });
}

export function layout(w: number, h: number, c: Crossing, count: number): Layout {
  const walkway = Math.max(46, Math.min(w * 0.11, 170));
  const avail = w - walkway * 2;
  const ppf = avail / Math.max(72, c.width);
  const left = walkway;
  const personH = Math.max(Math.min(5.6 * ppf, h * 0.135), 44);
  const rowGap = Math.min(personH * 0.62, (h * 0.4) / count);
  const band = rowGap * (count - 1) + personH * 0.5;
  const bandTop = Math.round(h * 0.34);
  return { w, h, left, right: left + c.width * ppf, ppf, bandTop, bandBottom: bandTop + band, rowGap, personH };
}

/** Speckle used for asphalt grain and for wearing the paint. */
function speckle(alpha: number, size = 256): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < size * 22; i++) {
    c.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${rnd() * alpha})`;
    const s = rnd() * 1.6 + 0.4;
    c.fillRect(rnd() * size, rnd() * size, s, s);
  }
  return cv;
}

export class Scene {
  private ctx: CanvasRenderingContext2D;
  private ground = document.createElement('canvas');
  private groundKey = '';
  private grain = speckle(0.13);
  private dpr = 1;
  geo!: Layout;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  invalidate() { this.groundKey = ''; }

  draw({ crossing: c, people, time }: SceneState) {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.round(w * this.dpr);
    const bh = Math.round(h * this.dpr);
    if (this.canvas.width !== bw || this.canvas.height !== bh) {
      this.canvas.width = bw;
      this.canvas.height = bh;
      this.groundKey = '';
    }
    const g = (this.geo = layout(w, h, c, people.length));
    const results = people.map((p) => judge(c, p.speed));
    const stranded = results.filter((r) => r.outcome === 'stranded').length;
    const waiting = results.filter((r) => r.outcome === 'island').length;

    const key = [bw, bh, c.width, c.island, people.length, stranded, waiting].join();
    if (key !== this.groundKey) {
      this.paintGround(g, c, stranded, waiting);
      this.groundKey = key;
    }
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.ground, 0, 0);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.drawCars(g, c, people, time);

    const end = release(c);
    people.forEach((p, i) => {
      const pos = positionAt(c, p.speed, time);
      const r = results[i];
      const y = g.bandTop + g.personH * 0.42 + i * g.rowGap;
      // Alternate rows stand a step apart on the sidewalk, so nobody hides the person behind.
      const apart = (i % 2) * Math.min(g.personH * 0.5, g.left * 0.34);
      const startX = g.left - Math.min(g.personH * 0.32, g.left * 0.3) - apart;
      const past = Math.min(Math.max(0, pos - c.width) * g.ppf, Math.min(g.personH * 0.45, g.left * 0.3) + apart);
      const x = time <= c.stepOff ? startX + (g.left - startX) * Math.min(1, Math.max(0, time / Math.max(c.stepOff, 0.01)))
        : g.left + Math.min(pos, c.width) * g.ppf + past;
      const moving = time > 0 && pos < c.width + 2 + apart / g.ppf && !(r.outcome === 'island' && pos >= c.width / 2);
      const caught = r.outcome === 'stranded' && time >= end && pos < c.width;
      if (caught) this.ring(x, y, g.personH);
      const feetTravelled = time <= c.stepOff ? (x - startX) / g.ppf : pos;
      drawPerson(ctx, p.kind, x, y, g.personH, feetTravelled, p.speed, moving);
      if (caught) this.tag(x, y - g.personH * 1.04, `${Math.max(1, Math.round(c.width - pos))} ft to go`, g);
    });

    const sw = Math.max(112, Math.min(g.w * 0.17, 230));
    const sx = Math.min(g.right - sw * 0.55, g.w - sw - 12);
    const sy = Math.max(10, g.bandTop * 0.16);
    ctx.fillStyle = '#4e5356';
    const pole = Math.max(sx + sw * 0.47, g.right + Math.max(7, g.ppf));
    ctx.fillRect(pole, sy + sw * 0.4, sw * 0.06, g.bandTop - sy - sw * 0.34);
    drawSignal(ctx, sx, sy, sw, c, time);
  }

  private ring(x: number, y: number, ph: number) {
    const ctx = this.ctx;
    ctx.strokeStyle = '#ff6a13';
    ctx.lineWidth = Math.max(2.5, ph * 0.05);
    ctx.beginPath();
    ctx.ellipse(x, y, ph * 0.4, ph * 0.12, 0, 0, 7);
    ctx.stroke();
  }

  private tag(x: number, y: number, text: string, g: Layout) {
    const ctx = this.ctx;
    const size = Math.max(11, Math.min(15, g.personH * 0.2));
    ctx.font = `800 ${size}px "Overpass Variable", sans-serif`;
    const tw = ctx.measureText(text).width + size;
    const tx = Math.min(Math.max(x - tw / 2, 4), g.w - tw - 4);
    ctx.fillStyle = '#ff6a13';
    ctx.beginPath();
    ctx.roundRect(tx, y - size * 1.5, tw, size * 1.55, 3);
    ctx.fill();
    ctx.fillStyle = '#17120c';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, tx + size / 2, y - size * 0.68);
  }

  private drawCars(g: Layout, c: Crossing, people: Person[], time: number) {
    const ctx = this.ctx;
    const end = release(c);
    const carL = 15 * g.ppf;
    const carW = 6.2 * g.ppf;
    lanesFor(c.width, c.island).forEach((lane, i) => {
      // A driver waits until nobody is left in, or still has to walk through, the lane ahead.
      let go = end + 0.5 + (i % 3) * 0.35;
      for (const p of people) {
        const r = judge(c, p.speed);
        if (r.outcome === 'island' ? lane.from >= c.width / 2 : false) continue;
        const clear = c.stepOff + (lane.to + 2) / p.speed;
        if (r.outcome !== 'across') go = Math.max(go, clear + 0.3);
      }
      const dt = Math.max(0, time - go);
      const travel = 0.5 * 9 * dt * dt * g.ppf;
      const x = g.left + ((lane.from + lane.to) / 2) * g.ppf;
      const stop = lane.down ? g.bandTop - 5.5 * g.ppf - 6 : g.bandBottom + 5.5 * g.ppf + 6;
      const nose = lane.down ? stop + travel : stop - travel;
      if (nose - carL > g.h + 40 || nose + carL < -40) return;
      ctx.save();
      ctx.translate(x, nose);
      if (!lane.down) ctx.rotate(Math.PI);
      if (time >= end && dt === 0) this.beams(carW, g.ppf);
      this.car(carW, carL, CAR_COLORS[i % CAR_COLORS.length], lane.down);
      ctx.restore();
    });
  }

  /** Nose at the origin, body extending up the page. */
  private car(w: number, l: number, color: string, down: boolean) {
    const ctx = this.ctx;
    const r = (x: number, y: number, ww: number, hh: number, rad: number | number[], fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x, y, ww, hh, rad);
      ctx.fill();
    };
    const s = down ? 1 : -1;
    r(-w / 2 + w * 0.1 * s, -l + w * 0.1 * s, w, l, w * 0.25, 'rgba(20,22,26,.35)');
    r(-w / 2, -l, w, l, [w * 0.22, w * 0.22, w * 0.32, w * 0.32], color);
    r(-w * 0.41, -l * 0.4, w * 0.82, l * 0.13, [w * 0.05, w * 0.05, w * 0.18, w * 0.18], '#17222b');
    r(-w * 0.38, -l * 0.9, w * 0.76, l * 0.09, w * 0.08, '#17222b');
    r(-w * 0.38, -l * 0.79, w * 0.76, l * 0.38, w * 0.08, 'rgba(255,255,255,.13)');
    r(-w * 0.44, -l * 0.035, w * 0.2, l * 0.035, 2, '#fff6cf');
    r(w * 0.24, -l * 0.035, w * 0.2, l * 0.035, 2, '#fff6cf');
  }

  private beams(w: number, ppf: number) {
    const ctx = this.ctx;
    const len = 15 * ppf;
    const grad = ctx.createLinearGradient(0, 0, 0, len);
    grad.addColorStop(0, 'rgba(255,240,180,.5)');
    grad.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, 0);
    ctx.lineTo(w * 0.42, 0);
    ctx.lineTo(w * 0.75, len);
    ctx.lineTo(-w * 0.75, len);
    ctx.fill();
  }

  private paintGround(g: Layout, c: Crossing, stranded: number, waiting: number) {
    this.ground.width = this.canvas.width;
    this.ground.height = this.canvas.height;
    const ctx = this.ground.getContext('2d')!;
    ctx.scale(this.dpr, this.dpr);
    const { w, h, left, right, ppf, bandTop, bandBottom } = g;

    // Sidewalks with expansion joints.
    ctx.fillStyle = '#cfc9bb';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(70,62,48,.22)';
    ctx.lineWidth = 1.5;
    const slab = Math.max(34, 5 * ppf);
    for (let y = bandTop % slab; y < h; y += slab) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(left, y);
      ctx.moveTo(right, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Asphalt.
    ctx.fillStyle = '#56595b';
    ctx.fillRect(left, 0, right - left, h);
    ctx.fillStyle = ctx.createPattern(this.grain, 'repeat')!;
    ctx.fillRect(0, 0, w, h);

    const lanes = lanesFor(c.width, c.island);
    const X = (ft: number) => left + ft * ppf;
    for (const lane of lanes) {
      ctx.fillStyle = 'rgba(25,27,29,.1)';
      for (const k of [0.27, 0.73]) {
        ctx.fillRect(X(lane.from + (lane.to - lane.from) * k) - ppf * 0.8, 0, ppf * 1.6, h);
      }
    }
    // Curbs.
    const curb = Math.max(4, ppf * 0.6);
    ctx.fillStyle = '#e4dfd2';
    ctx.fillRect(left - curb, 0, curb, h);
    ctx.fillRect(right, 0, curb, h);
    ctx.fillStyle = 'rgba(20,22,26,.4)';
    ctx.fillRect(left, 0, curb * 0.5, h);

    // Paint goes on its own layer so it can be worn down.
    const layer = document.createElement('canvas');
    layer.width = this.ground.width;
    layer.height = this.ground.height;
    const p = layer.getContext('2d')!;
    p.scale(this.dpr, this.dpr);
    const lw = Math.max(1.5, ppf * 0.36);
    const near = bandTop - 4 * ppf;
    const far = bandBottom + 4 * ppf;
    const mid = lanes.findIndex((l) => !l.down);

    lanes.forEach((lane, i) => {
      if (!i) return;
      if (i === mid) {
        if (c.island) return;
        p.fillStyle = YELLOW;
        for (const o of [-lw * 1.4, lw * 0.4]) {
          p.fillRect(X(lane.from) + o, 0, lw, near);
          p.fillRect(X(lane.from) + o, far, lw, h - far);
        }
        return;
      }
      p.fillStyle = PAINT;
      for (let y = near - 10 * ppf; y > -40; y -= 13 * ppf) p.fillRect(X(lane.from) - lw / 2, y, lw, 8 * ppf);
      // The verdict takes the near half of the road on the left, so no dashes run through it.
      if (!lane.down) for (let y = far + 2 * ppf; y < h; y += 13 * ppf) p.fillRect(X(lane.from) - lw / 2, y, lw, 8 * ppf);
    });
    // Stop lines.
    p.fillStyle = PAINT;
    const split = mid < 0 ? c.width : lanes[mid - 1].to;
    p.fillRect(X(0) + ppf, near - ppf * 0.9, split * ppf - ppf * 2, ppf * 1.3);
    if (mid > 0) p.fillRect(X(lanes[mid].from) + ppf, far - ppf * 0.4, (c.width - lanes[mid].from) * ppf - ppf * 2, ppf * 1.3);
    // Continental crosswalk bars.
    const bar = 2 * ppf;
    for (let ft = 1; ft + 2 <= c.width; ft += 4) p.fillRect(X(ft), bandTop, bar, bandBottom - bandTop);

    this.paintWords(p, g, split, stranded, waiting, far);

    p.globalCompositeOperation = 'destination-out';
    p.fillStyle = p.createPattern(speckle(0.55), 'repeat')!;
    p.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.93;
    ctx.drawImage(layer, 0, 0, w, h);
    ctx.globalAlpha = 1;

    if (c.island) {
      const ix = X((c.width - ISLAND_WIDTH) / 2);
      const iw = ISLAND_WIDTH * ppf;
      const block = (y0: number, y1: number, rad: number[]) => {
        ctx.fillStyle = '#e4dfd2';
        ctx.beginPath();
        ctx.roundRect(ix, y0, iw, y1 - y0, rad);
        ctx.fill();
        ctx.fillStyle = '#6d8b52';
        ctx.beginPath();
        ctx.roundRect(ix + iw * 0.17, y0 + 4, iw * 0.66, y1 - y0 - iw * 0.3, rad.map((r) => r * 0.7));
        ctx.fill();
      };
      block(-20, bandTop - 2, [0, 0, iw * 0.3, iw * 0.3]);
      ctx.fillStyle = '#cfc9bb';
      ctx.fillRect(ix, bandTop - 2, iw, bandBottom - bandTop + 4);
      block(bandBottom + 2, h + 20, [iw * 0.3, iw * 0.3, 0, 0]);
    }
  }

  /** The verdict, painted on the road like SCHOOL or STOP AHEAD. */
  private paintWords(p: CanvasRenderingContext2D, g: Layout, split: number, stranded: number, waiting: number, far: number) {
    const words = stranded ? [`${stranded} STILL`, 'IN ROAD'] : waiting ? [`${waiting} WAIT${waiting === 1 ? 'S' : ''}`, 'MIDWAY'] : ['EVERYONE', 'ACROSS'];
    const room = split * g.ppf * 0.86;
    const top = far + g.ppf * 0.5 + 6;
    const each = Math.min((g.h - top - 12) / 2.18, room * 0.42);
    if (each < 16) return;
    p.fillStyle = PAINT;
    p.textAlign = 'center';
    p.textBaseline = 'alphabetic';
    const cx = g.left + (split * g.ppf) / 2;
    words.forEach((word, i) => {
      p.save();
      p.font = '800 100px "Overpass Variable", sans-serif';
      const m = p.measureText(word);
      p.translate(cx, top + each * (i * 1.14 + 1));
      p.scale(Math.min(room / m.width, (each / m.actualBoundingBoxAscent) * 1.1), each / m.actualBoundingBoxAscent);
      p.fillText(word, 0, 0);
      p.restore();
    });
  }
}
