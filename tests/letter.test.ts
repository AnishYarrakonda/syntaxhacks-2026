import { expect, it } from 'vitest';
import { PEOPLE, SAMPLE } from '../src/engine';
import { writeLetter } from '../src/letter';

it('reports the numbers and only claims a method that was used', () => {
  const tapped = writeLetter(SAMPLE, PEOPLE, 'Oak at 1st', 'tapped');
  expect(tapped).toContain('at Oak at 1st.');
  expect(tapped).toContain('I timed the signal by hand.');
  expect(tapped).toContain('Person with a walker, 2.07 ft/s: 18 feet from the curb');
  expect(tapped).toContain('Adding 9 seconds');
  expect(writeLetter(SAMPLE, PEOPLE, '', 'edited')).not.toMatch(/I timed/);
  expect(writeLetter(SAMPLE, PEOPLE, 'Sample video', 'sample')).toContain('[intersection and which side]');
});
it('does not ask for time nobody needs', () => {
  const easy = writeLetter({ ...SAMPLE, width: 30 }, PEOPLE, 'x', 'tapped');
  expect(easy).toContain('make it across');
  expect(easy).not.toContain('Adding');
});
