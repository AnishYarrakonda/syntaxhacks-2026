import { describe, expect, it } from 'vitest';
import { PEOPLE, SAMPLE, checks, fromHash, judge, phaseAt, positionAt, release, secondsNeeded, toHash } from '../src/engine';

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;

describe('crossing model', () => {
  it('moves through the phases in order', () => {
    expect([0, 7, 24.9, 25, 28].map((t) => phaseAt(SAMPLE, t))).toEqual(['walk', 'flash', 'flash', 'solid', 'released']);
  });
  it('strands the cane and walker users on the sample road', () => {
    expect(PEOPLE.filter((p) => judge(SAMPLE, p.speed).outcome === 'stranded').map((p) => p.id)).toEqual(['cane', 'walker']);
    // 26 s of walking at 2.07 ft/s is 53.82 ft of a 72 ft road.
    expect(judge(SAMPLE, person('walker').speed).shortBy).toBeCloseTo(18.18, 2);
  });
  it('adds the fewest whole seconds that get everyone across', () => {
    const add = secondsNeeded(SAMPLE, PEOPLE);
    const fixed = { ...SAMPLE, walk: SAMPLE.walk + add };
    const almost = { ...SAMPLE, walk: SAMPLE.walk + add - 1 };
    expect(add).toBe(9);
    expect(PEOPLE.every((p) => judge(fixed, p.speed).outcome === 'across')).toBe(true);
    expect(PEOPLE.every((p) => judge(almost, p.speed).outcome === 'across')).toBe(false);
  });
  it('lets slow walkers wait on an island', () => {
    const c = { ...SAMPLE, island: true };
    expect(judge(c, 2.07).outcome).toBe('island');
    expect(positionAt(c, 2.07, release(c))).toBe(36);
    expect(judge(c, 4).outcome).toBe('across');
    expect(judge(c, 1).outcome).toBe('stranded');
  });
  it('passes the national checks and fails the 2.8 ft/s one on the sample', () => {
    expect(checks(SAMPLE).map((k) => k.pass)).toEqual([true, true, true, false]);
  });
});

describe('share links', () => {
  it('round trips', () => {
    const c = { ...SAMPLE, island: true, walk: 7.5 };
    expect(fromHash('#' + toHash(c, 'Oak & 1st', 2.35))).toEqual({ crossing: c, name: 'Oak & 1st', you: 2.35 });
  });
  it('rejects junk and clamps extremes', () => {
    expect(fromHash('#hello')).toBeNull();
    expect(fromHash('#ft=&walk=&flash=')).toBeNull();
    expect(fromHash('#ft=9999&walk=-4&flash=10&off=900')!.crossing).toMatchObject({ width: 140, walk: 3, stepOff: 3 });
  });
});
