// Crossing model. Pure functions, no DOM. Distances in feet, times in seconds.

export interface Crossing {
  /** Curb to curb distance. */
  width: number;
  /** Length of the steady WALK interval. */
  walk: number;
  /** Length of the flashing hand (pedestrian change interval). */
  flash: number;
  /** Solid hand before cross traffic gets a green. */
  buffer: number;
  /** How long after WALK appears people step off the curb. */
  stepOff: number;
  /** A refuge island in the middle of the road. */
  island: boolean;
}

export interface Person {
  id: string;
  label: string;
  speed: number;
  kind: 'adult' | 'older' | 'cane' | 'walker' | 'wheelchair' | 'you';
}

export const ISLAND_WIDTH = 6;
export const LANE_WIDTH = 11;

export const LIMITS = {
  width: [20, 140],
  walk: [3, 60],
  flash: [3, 60],
  buffer: [0, 10],
  speed: [0.8, 7],
} as const;

export const SAMPLE: Crossing = {
  width: 72, walk: 7, flash: 18, buffer: 3, stepOff: 2, island: false,
};

/** Mean walking speeds from the FHWA University Course on Bicycle and Pedestrian Transportation, lesson 8. */
export const PEOPLE: Person[] = [
  { id: 'adult', label: 'Average adult', speed: 4.0, kind: 'adult' },
  { id: 'wheelchair', label: 'Wheelchair user', speed: 3.55, kind: 'wheelchair' },
  { id: 'older', label: 'Older adult', speed: 2.8, kind: 'older' },
  { id: 'cane', label: 'Cane user', speed: 2.62, kind: 'cane' },
  { id: 'walker', label: 'Person with a walker', speed: 2.07, kind: 'walker' },
];

export const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

/** Seconds after WALK appears when cross traffic is released. */
export const release = (c: Crossing) => c.walk + c.flash + c.buffer;

export type Phase = 'walk' | 'flash' | 'solid' | 'released';

export function phaseAt(c: Crossing, t: number): Phase {
  if (t < c.walk) return 'walk';
  if (t < c.walk + c.flash) return 'flash';
  if (t < release(c)) return 'solid';
  return 'released';
}

const islandEdges = (c: Crossing) => [(c.width - ISLAND_WIDTH) / 2, (c.width + ISLAND_WIDTH) / 2] as const;

export type Outcome = 'across' | 'island' | 'stranded';

export interface Result {
  outcome: Outcome;
  /** When they reach the far curb if they never stop. */
  arrival: number;
  /** Feet still to go when cross traffic is released. */
  shortBy: number;
  /** Seconds past the release. Negative means time to spare. */
  lateBy: number;
}

/** True when the person reaches the island and cannot finish the second half in time. */
function stopsOnIsland(c: Crossing, speed: number): boolean {
  if (!c.island) return false;
  const near = islandEdges(c)[0];
  return c.stepOff + near / speed <= release(c) && c.stepOff + c.width / speed > release(c);
}

export function positionAt(c: Crossing, speed: number, t: number): number {
  const free = Math.max(0, t - c.stepOff) * speed;
  if (stopsOnIsland(c, speed)) return Math.min(free, c.width / 2);
  return free;
}

export function judge(c: Crossing, speed: number): Result {
  const end = release(c);
  const arrival = c.stepOff + c.width / speed;
  const lateBy = arrival - end;
  if (lateBy <= 1e-9) return { outcome: 'across', arrival, shortBy: 0, lateBy };
  const at = Math.max(0, end - c.stepOff) * speed;
  return {
    outcome: stopsOnIsland(c, speed) ? 'island' : 'stranded',
    arrival, lateBy, shortBy: c.width - at,
  };
}

/** Whole seconds to add to WALK so that everyone in the list reaches the far curb. */
export function secondsNeeded(c: Crossing, people: Person[]): number {
  const worst = Math.max(...people.map((p) => c.stepOff + c.width / p.speed - release(c)));
  return Math.max(0, Math.ceil(worst - 1e-9));
}

export interface Check {
  id: 'walk' | 'clearance' | 'total' | 'older';
  title: string;
  need: number;
  have: number;
  pass: boolean;
  how: string;
}

/**
 * The timing guidance in MUTCD Section 4I.06, with the 2.8 ft/s figure from
 * paragraph 10a of the 2026 California edition.
 */
export function checks(c: Crossing): Check[] {
  const clearance = c.flash + c.buffer;
  const make = (id: Check['id'], title: string, need: number, have: number, how: string): Check =>
    ({ id, title, need, have, pass: have + 1e-9 >= need, how });
  return [
    make('walk', 'WALK lasts at least 7 seconds', 7, c.walk, 'Paragraph 11. As short as 4 is allowed in some cases.'),
    make('clearance', 'Time to clear the road at 3.5 ft/s', c.width / 3.5, clearance,
      `Paragraph 7. ${fmt(c.width)} ft ÷ 3.5, against flashing plus solid hand.`),
    make('total', 'Whole crossing at 3 ft/s', (c.width + 6) / 3, c.walk + clearance,
      `Paragraph 14. ${fmt(c.width)} ft plus 6 ft back from the curb, ÷ 3.`),
    make('older', 'Time to clear the road at 2.8 ft/s', c.width / 2.8, clearance,
      'Paragraph 10a, 2026 California edition. To be considered where older or disabled people routinely cross.'),
  ];
}

export const fmt = (n: number, d = 1) => {
  const s = n.toFixed(d);
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
};

export function toHash(c: Crossing, name: string, you: number | null): string {
  const p = new URLSearchParams({
    ft: fmt(c.width), walk: fmt(c.walk), flash: fmt(c.flash), solid: fmt(c.buffer), off: fmt(c.stepOff),
  });
  if (c.island) p.set('island', '1');
  if (you) p.set('you', fmt(you, 2));
  if (name) p.set('at', name);
  return p.toString();
}

export function fromHash(hash: string): { crossing: Crossing; name: string; you: number | null } | null {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const num = (k: string) => {
    const raw = p.get(k);
    const v = raw === null || raw.trim() === '' ? NaN : Number(raw);
    return Number.isFinite(v) ? v : null;
  };
  const [width, walk, flash] = [num('ft'), num('walk'), num('flash')];
  if (width === null || walk === null || flash === null) return null;
  const crossing: Crossing = {
    width: clamp(width, LIMITS.width),
    walk: clamp(walk, LIMITS.walk),
    flash: clamp(flash, LIMITS.flash),
    buffer: clamp(num('solid') ?? 3, LIMITS.buffer),
    stepOff: 0,
    island: p.get('island') === '1',
  };
  crossing.stepOff = clamp(num('off') ?? 2, [0, crossing.walk]);
  const you = num('you');
  return { crossing, name: (p.get('at') ?? '').slice(0, 80), you: you === null ? null : clamp(you, LIMITS.speed) };
}
