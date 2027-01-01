// Side-view people, drawn from strokes. Pose depends only on distance walked, so scrubbing works both ways.
import type { Person } from './engine';

interface Look { coat: string; legs: string; skin: string; hair: string; lean: number }

export const LOOKS: Record<Person['kind'], Look> = {
  adult: { coat: '#1f6fb2', legs: '#22303c', skin: '#a8704a', hair: '#2a1c14', lean: 0.02 },
  wheelchair: { coat: '#8c2f4b', legs: '#2c2b38', skin: '#e0aa82', hair: '#5b3a22', lean: 0 },
  older: { coat: '#2f7d5b', legs: '#4b4238', skin: '#e6bd9c', hair: '#b9b5ad', lean: 0.05 },
  cane: { coat: '#d9a514', legs: '#3a3f46', skin: '#7c4f34', hair: '#8d8a85', lean: 0.08 },
  walker: { coat: '#7a5ba6', legs: '#3d3a36', skin: '#eac3a4', hair: '#a9a59d', lean: 0.13 },
  you: { coat: '#e9562f', legs: '#1d2730', skin: '#c48a62', hair: '#32231a', lean: 0.02 },
};

const TAU = Math.PI * 2;

/** x, y is the point on the ground under the hips. h is standing height in px. */
export function drawPerson(
  ctx: CanvasRenderingContext2D, kind: Person['kind'], x: number, y: number, h: number,
  feet: number, speed: number, moving: boolean,
) {
  const look = LOOKS[kind];
  const stride = 1.1 + speed * 0.85;
  const phase = moving ? (feet / stride) * TAU : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Cast shadow: afternoon sun from the upper left.
  ctx.fillStyle = 'rgba(20,22,26,.34)';
  ctx.beginPath();
  ctx.ellipse(h * 0.2, h * 0.015, h * 0.34, h * 0.055, 0.06, 0, TAU);
  ctx.fill();

  if (kind === 'wheelchair') drawWheelchair(ctx, look, h, feet);
  else drawWalking(ctx, kind, look, h, phase, moving, speed);
  ctx.restore();
}

function limb(ctx: CanvasRenderingContext2D, color: string, width: number, pts: number[][]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
}

function head(ctx: CanvasRenderingContext2D, look: Look, x: number, y: number, r: number) {
  ctx.fillStyle = look.skin;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.1, Math.PI * 0.72, Math.PI * 1.82);
  ctx.closePath();
  ctx.fill();
}

const darker = (hex: string, k = 0.72) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[16, 8, 0].map((s) => Math.round(((n >> s) & 255) * k)).join(',')})`;
};

function drawWalking(
  ctx: CanvasRenderingContext2D, kind: Person['kind'], look: Look, h: number, phase: number, moving: boolean, speed: number,
) {
  const reach = moving ? h * (0.055 + Math.min(speed, 5) * 0.026) : h * 0.03;
  const bob = moving ? Math.abs(Math.cos(phase)) * h * 0.012 : 0;
  const hip = [0, -h * 0.5 - bob];
  const neck = [h * look.lean, -h * 0.83 - bob];

  const leg = (ph: number, color: string) => {
    const fx = moving ? Math.sin(ph) * reach : Math.sign(Math.sin(ph) || 1) * reach * 0.6;
    const lift = moving ? Math.max(0, Math.cos(ph)) * h * 0.05 : 0;
    const foot = [fx, -h * 0.03 - lift];
    const knee = [(hip[0] + foot[0]) / 2 + h * (0.025 + (lift / h) * 0.9), (hip[1] + foot[1]) / 2];
    limb(ctx, color, h * 0.085, [hip, knee, foot]);
    limb(ctx, '#17181a', h * 0.06, [foot, [foot[0] + h * 0.055, foot[1] + h * 0.008]]);
  };
  const shoulder = [neck[0] * 0.9, -h * 0.77 - bob];
  const swing = moving ? Math.sin(phase) * h * (0.03 + Math.min(speed, 5) * 0.022) : 0;

  const far = darker(look.coat);
  if (kind === 'walker') limb(ctx, far, h * 0.065, [shoulder, [h * 0.14, -h * 0.58], [h * 0.25, -h * 0.5]]);
  else limb(ctx, far, h * 0.065, [shoulder, [shoulder[0] + swing * 0.5 - h * 0.02, -h * 0.62 - bob], [shoulder[0] + swing, -h * 0.48 - bob]]);

  leg(phase + Math.PI, darker(look.legs, 0.75));
  leg(phase, look.legs);

  limb(ctx, look.coat, h * 0.17, [[hip[0], hip[1] - h * 0.03], [shoulder[0], shoulder[1] + h * 0.03]]);
  head(ctx, look, neck[0] + h * 0.02, neck[1] - h * 0.075, h * 0.072);

  const sleeve = darker(look.coat, 0.86);
  if (kind === 'walker') {
    const sway = moving ? Math.sin(phase) * h * 0.012 : 0;
    const top = [h * 0.28 + sway, -h * 0.5];
    limb(ctx, '#c8ccd0', h * 0.024, [[top[0] + h * 0.07, -h * 0.01], top, [top[0] - h * 0.07, -h * 0.01]]);
    limb(ctx, '#c8ccd0', h * 0.02, [[top[0] - h * 0.035, -h * 0.25], [top[0] + h * 0.035, -h * 0.25]]);
    limb(ctx, sleeve, h * 0.065, [shoulder, [h * 0.14, -h * 0.58], top]);
  } else if (kind === 'cane') {
    const plant = Math.sin(phase + Math.PI) * reach;
    const hand = [h * 0.15 + plant * 0.35, -h * 0.47];
    limb(ctx, '#6b4423', h * 0.026, [[hand[0] - h * 0.035, hand[1]], [hand[0] + h * 0.02, hand[1]], [h * 0.17 + plant, -h * 0.01]]);
    limb(ctx, sleeve, h * 0.065, [shoulder, [h * 0.08, -h * 0.6], hand]);
  } else {
    const hand = [shoulder[0] - swing, -h * 0.48 - bob];
    limb(ctx, sleeve, h * 0.065, [shoulder, [(shoulder[0] + hand[0]) / 2 - h * 0.02, -h * 0.62 - bob], hand]);
    if (kind === 'older') {
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(hand[0] - h * 0.06, hand[1], h * 0.13, h * 0.15);
    }
  }
}

function drawWheelchair(ctx: CanvasRenderingContext2D, look: Look, h: number, feet: number) {
  const r = h * 0.17;
  const wx = -h * 0.04;
  const roll = (feet * h) / 5.6 / r;
  const push = Math.sin(feet * 1.5);

  limb(ctx, look.legs, h * 0.085, [[wx, -h * 0.33], [h * 0.17, -h * 0.33], [h * 0.2, -h * 0.09]]);
  limb(ctx, '#17181a', h * 0.06, [[h * 0.2, -h * 0.07], [h * 0.26, -h * 0.065]]);
  limb(ctx, '#3b4046', h * 0.03, [[wx - h * 0.1, -h * 0.58], [wx - h * 0.07, -h * 0.27], [h * 0.14, -h * 0.27], [h * 0.18, -h * 0.05]]);
  limb(ctx, look.coat, h * 0.16, [[wx, -h * 0.38], [wx + h * 0.02, -h * 0.57]]);
  head(ctx, look, wx + h * 0.045, -h * 0.72, h * 0.072);

  ctx.strokeStyle = '#1d2023';
  ctx.lineWidth = h * 0.028;
  ctx.beginPath();
  ctx.arc(wx, -r, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#aeb4b9';
  ctx.lineWidth = h * 0.009;
  for (let i = 0; i < 6; i++) {
    const a = roll + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(wx, -r);
    ctx.lineTo(wx + Math.cos(a) * r * 0.93, -r + Math.sin(a) * r * 0.93);
    ctx.stroke();
  }
  ctx.strokeStyle = '#1d2023';
  ctx.lineWidth = h * 0.022;
  ctx.beginPath();
  ctx.arc(h * 0.15, -h * 0.045, h * 0.035, 0, TAU);
  ctx.stroke();
  limb(ctx, darker(look.coat, 0.86), h * 0.062, [[wx + h * 0.02, -h * 0.56], [wx - h * 0.03 + push * h * 0.02, -h * 0.43], [wx + h * 0.06 + push * h * 0.06, -h * 0.34]]);
}
