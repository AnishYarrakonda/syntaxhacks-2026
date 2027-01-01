// Clicks every control. node scripts/e2e.mjs [url]   Needs a global playwright and Chrome.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');
const url = process.argv[2] ?? 'http://localhost:5199/';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', proxy: url.startsWith('https') && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined });

async function run(name, viewport, mobile) {
  const ctx = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  const problems = [];
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
  p.on('pageerror', (e) => problems.push(e.message));
  p.on('requestfailed', (r) => problems.push(`failed ${r.url()}`));
  await p.goto(url);
  const val = (id) => p.inputValue(`#in-${id}`).then(Number);
  const text = (sel) => p.textContent(sel);
  const drag = async (sel, dx) => {
    await p.locator(sel).scrollIntoViewIfNeeded();
    const b = await p.locator(sel).boundingBox();
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + dx / 2, y, { steps: 3 });
    await p.mouse.move(x + dx, y, { steps: 3 });
    await p.mouse.up();
  };
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'sideways scroll');
  assert.match(await text('#verdict'), /^2 of 5/);

  // Fix, then undo. The letter keeps describing the original timing.
  await p.click('#fix');
  assert.equal(await val('walk'), 16);
  assert.match(await text('#verdict'), /^Everyone/);
  assert.match(await p.inputValue('#letter-text'), /WALK shows for 7 seconds/);
  await p.click('#fix');
  assert.equal(await val('walk'), 7);

  // Drag both grips, the step-off marker and the curb.
  await drag('#grip-walk', 40); assert.ok((await val('walk')) > 7);
  await drag('#grip-flash', -30); assert.ok((await val('flash')) < 18);
  const off = await p.getAttribute('#grip-off', 'aria-valuenow');
  await drag('#grip-off', 15); assert.notEqual(await p.getAttribute('#grip-off', 'aria-valuenow'), off);
  await drag('#curb', -60); assert.ok((await val('width')) < 72);
  await p.focus('#curb'); await p.keyboard.press('ArrowRight');

  // Steppers and typed values, including junk.
  const w = await val('width');
  await p.click('[aria-label="More road width"]'); assert.equal(await val('width'), w + 1);
  await p.fill('#in-walk', '999'); await p.press('#in-walk', 'Enter'); assert.equal(await val('walk'), 60);
  await p.fill('#in-walk', ''); await p.press('#in-walk', 'Tab'); assert.equal(await val('walk'), 60);
  await p.goto('about:blank');
  await p.goto(`${url}#ft=72&walk=7&flash=18&solid=3&off=2`);
  await p.check('#island');
  assert.match(await text('#verdict'), /wait on the island/);
  await p.uncheck('#island');

  // Transport.
  await p.click('#play'); assert.equal(await p.getAttribute('#play', 'aria-label'), 'Play');
  const t0 = await text('#now'); await p.waitForTimeout(200); assert.equal(await text('#now'), t0);
  await p.locator('#bar').click({ position: { x: 150, y: 12 } }); await p.waitForTimeout(60); assert.notEqual(await text('#now'), t0);
  await p.click('#rate'); assert.equal(await text('#rate'), 'Real time');
  await p.click('#play');

  // Pace: 5 ft in about 2 s.
  await p.fill('#pace-ft', '5'); await p.click('#pace-btn'); await p.waitForTimeout(1900); await p.click('#pace-btn');
  assert.match(await text('#pace-out'), /on the crosswalk now/);
  assert.equal(await p.locator('#people li').count(), 6);
  await p.click('#pace-clear'); assert.equal(await p.locator('#people li').count(), 5);

  // Letter and link.
  await p.fill('#place', 'Oak at 1st');
  assert.match(await p.inputValue('#letter-text'), /Oak at 1st/);
  await p.click('#copy-letter'); assert.match(await p.evaluate(() => navigator.clipboard.readText()), /Oak at 1st/);
  await p.click('#copy-link');
  const link = await p.evaluate(() => navigator.clipboard.readText());
  assert.match(await p.getAttribute('#mail-letter', 'href'), /^mailto:\?subject=/);
  const p2 = await ctx.newPage(); await p2.goto(link); assert.equal(await p2.inputValue('#place'), 'Oak at 1st'); await p2.close();

  // Tap along.
  await p.evaluate(() => scrollTo(0, 0));
  await p.click('#open-clock'); await p.click('#w-tap');
  await p.click('#hit'); await p.waitForTimeout(3100); await p.click('#hit'); await p.waitForTimeout(3100); await p.click('#hit');
  await p.click('#skip');
  assert.ok(Math.abs(Number(await p.inputValue('#c-walk')) - 3.1) < 0.4);
  await p.fill('#c-lanes', '4'); assert.equal(await p.inputValue('#c-width'), '44');
  await p.fill('#c-width', '3'); await p.click('#c-go'); assert.match(await text('#c-msg'), /between 20 and 140/);
  await p.fill('#c-width', '44'); await p.click('#c-go');
  assert.match(await p.inputValue('#letter-text'), /I timed the signal by hand/);

  // Sample video, read for real, with a box drawn by hand.
  await p.click('#open-clock'); await p.click('#w-sample'); await p.waitForSelector('#v-go:enabled');
  const b = await p.locator('#v-canvas').boundingBox();
  await p.mouse.move(b.x + b.width * 0.24, b.y + b.height * 0.15); await p.mouse.down();
  await p.mouse.move(b.x + b.width * 0.78, b.y + b.height * 0.62, { steps: 4 }); await p.mouse.up();
  await p.click('#v-go');
  await p.waitForFunction(() => /Use these/.test(document.querySelector('#v-go').textContent), null, { timeout: 60000 });
  assert.match(await text('#v-msg'), /WALK 6 s, flashing hand 13 s/);
  await p.click('#v-go'); await p.click('#c-go');
  assert.equal(await val('flash'), 13);

  // A file that is not a video, and closing partway through a read.
  await p.click('#open-clock');
  await p.setInputFiles('#file', { name: 'x.mp4', mimeType: 'video/mp4', buffer: Buffer.from('nope') });
  await p.waitForFunction(() => /can’t open/.test(document.querySelector('#v-msg').textContent));
  await p.click('#v-back'); await p.click('#w-sample'); await p.waitForSelector('#v-go:enabled'); await p.click('#v-go');
  await p.waitForTimeout(300); await p.click('.x');
  assert.equal(await p.locator('#clock[open]').count(), 0);
  assert.deepEqual(problems, []);
  console.log('ok', name);
  await ctx.close();
}
const results = await Promise.allSettled([run('desktop', { width: 1440, height: 900 }, false), run('phone', { width: 390, height: 844 }, true)]);
await browser.close();
for (const r of results) if (r.status === 'rejected') { console.error(r.reason); process.exitCode = 1; }
