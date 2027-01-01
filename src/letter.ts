import { PEOPLE, checks, fmt, judge, release, secondsNeeded, type Crossing, type Person } from './engine';

export type Source = 'sample' | 'edited' | 'tapped' | 'video' | 'link';

const METHOD: Record<Source, string> = {
  sample: '', edited: '', link: '',
  tapped: 'I timed the signal by hand.',
  video: 'I timed the signal from a video of one full cycle.',
};

const list = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

export function writeLetter(c: Crossing, people: Person[], place: string, source: Source): string {
  const where = (source !== 'sample' && place.trim()) || '[intersection and which side]';
  const named = people.filter((p) => p.kind !== 'you');
  const late = named.filter((p) => judge(c, p.speed).outcome !== 'across');
  const failed = checks(c).filter((k) => !k.pass);
  const add = secondsNeeded(c, people);
  const s = (n: number) => `${fmt(n)} seconds`;

  const out = [
    'To the traffic engineering department,',
    `I am asking you to review the walk signal timing at ${where}.`,
    `${METHOD[source]} The crossing is about ${fmt(c.width)} feet from curb to curb${c.island ? ', with an island in the middle' : ''}. WALK shows for ${s(c.walk)}, the hand flashes for ${s(c.flash)}, and the hand is solid for ${s(c.buffer)} before cross traffic gets a green. That is ${s(release(c))} in total.`.trim(),
  ];
  if (late.length) {
    const rows = late.map((p) => {
      const r = judge(c, p.speed);
      return `- ${p.label}, ${fmt(p.speed, 2)} ft/s: ${r.outcome === 'island' ? 'only reaches the island' : `${Math.max(1, Math.round(r.shortBy))} feet from the curb`} when cars are released`;
    });
    out.push(`For someone who steps off ${s(c.stepOff)} after WALK appears, these average walking speeds from the Federal Highway Administration do not make it across in time:\n${rows.join('\n')}`);
  } else {
    out.push(`For someone who steps off ${s(c.stepOff)} after WALK appears, all ${PEOPLE.length} average walking speeds I checked, from the Federal Highway Administration, make it across.`);
  }
  if (failed.length) {
    out.push(`Measured against MUTCD Section 4I.06, the timing falls short here:\n${failed.map((k) => `- ${k.title}: needs ${s(k.need)}, has ${s(k.have)}${k.id === 'older' ? ' (paragraph 10a of the 2026 California edition)' : ''}`).join('\n')}`);
  } else {
    out.push('The timing meets the four MUTCD Section 4I.06 checks I ran.');
  }
  if (add > 0) {
    out.push(`Adding ${add} second${add === 1 ? '' : 's'} to the WALK interval would get ${list(people.filter((p) => judge(c, p.speed).outcome !== 'across').map((p) => p.kind === 'you' ? 'a person I timed' : `the ${p.label.toLowerCase()}`))} to the far curb. Please check my measurements on site, and tell me whether a longer WALK, a push button that gives extra time, or a median island is possible here.`);
  } else {
    out.push('Please confirm these measurements, and tell me when this timing was last reviewed.');
  }
  out.push('Thank you,\n[your name]');
  return out.join('\n\n');
}
