// Clicks every control. node scripts/e2e.mjs [url]   Needs a global playwright and Chrome.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');
const url = process.argv[2] ?? 'http://localhost:5199/';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: '/usr/bin/google-chrome', proxy: url.startsWith('https') && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined });

async function run(name, viewport, mobile) {
  const ctx = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  const problems = [];
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver Message') && problems.push(m.text()));
  p.on('pageerror', (e) => problems.push(e.message));
  p.on('requestfailed', (r) => problems.push(`failed ${r.url()}`));
  await p.goto(url);
  const walk = () => p.getAttribute('#grip-walk', 'aria-valuenow').then(Number);
  const now = (id) => p.getAttribute(`#grip-${id}`, 'aria-valuenow').then(Number);
  const text = (sel) => p.textContent(sel);
  const drag = async (sel, dx) => {
    const b = await p.locator(sel).boundingBox();
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + dx, y, { steps: 4 });
    await p.mouse.up();
  };
  const fits = async (what) => assert.ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= viewport.width, `sideways scroll: ${what}`);
  await fits('page');
  assert.match(await text('#verdict'), /^2 of 5/);

  // Fix, then undo. The letter keeps describing the original timing.
  await p.click('#fix');
  assert.equal(await walk(), 16);
  assert.match(await text('#verdict'), /^Everyone/);
  assert.match(await p.inputValue('#letter-text'), /WALK shows for 7 seconds/);
  await p.click('#fix');
  assert.equal(await walk(), 7);

  // The signal bar and the road.
  await drag('#grip-walk', 30); assert.ok((await walk()) > 7);
  await drag('#grip-flash', -30); assert.ok((await now('flash')) < 18);
  await drag('#grip-solid', 20); assert.ok((await now('solid')) > 3);
  await p.focus('#grip-walk'); const w0 = await walk(); await p.keyboard.press('ArrowRight'); assert.equal(await walk(), w0 + 0.5);
  await p.fill('#width', '90'); assert.equal(await text('#width-out'), '90 ft');
  await p.click('#play'); assert.equal(await p.getAttribute('#play', 'aria-label'), 'Play');
  const at = () => p.evaluate(() => document.querySelector('#playhead').style.left);
  const a0 = await at(); await p.waitForTimeout(250); assert.equal(await at(), a0, 'paused');
  const bb = await p.locator('#bar').boundingBox(); await p.mouse.click(bb.x + bb.width - 12, bb.y + 20); await p.waitForTimeout(250); assert.notEqual(await at(), a0);

  // Cross a short road in first person: fail it, take the extra seconds, then make it.
  await p.goto('about:blank');
  await p.goto(`${url}#ft=24&walk=3&flash=3&solid=1&off=2`);
  await p.click('#cross');
  await p.waitForFunction(() => !document.querySelector('#stride').disabled);
  await p.click('#stride'); assert.equal(await text('#stride'), 'Stop');
  await p.mouse.move(200, 250); await p.mouse.down(); await p.mouse.move(120, 260, { steps: 3 }); await p.mouse.up();
  await p.click('#sound'); assert.equal(await text('#sound'), 'Sound on');
  await p.click('#stride'); assert.equal(await text('#stride'), 'Keep walking');
  await p.waitForSelector('#result:not([hidden])', { timeout: 60000 });
  assert.match(await text('#result-h'), /cars have a green/);
  assert.match(await text('#again'), /more second/);
  await fits('result');
  await p.click('#again');
  await p.waitForFunction(() => !document.querySelector('#stride').disabled);
  await p.click('#stride');
  await p.waitForSelector('#result:not([hidden])', { timeout: 60000 });
  assert.match(await text('#result-h'), /^Across/);
  await p.click('#back'); assert.equal(await p.isVisible('#dock'), true);
  await p.click('#cast button:nth-child(2)'); await p.click('#leave');
  await p.click('#cast button:nth-child(1)'); await p.keyboard.press('Escape'); assert.equal(await p.isVisible('#hud'), false);

  // Time a person: 5 ft in about 2 s.
  await p.click('#add-person'); await p.fill('#pace-ft', '5'); await p.click('#pace-btn'); await p.waitForTimeout(1900); await p.click('#pace-btn');
  assert.equal(await p.locator('#cast button').count(), 7);
  await p.click('#add-person'); assert.equal(await p.locator('#cast button').count(), 6);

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
  assert.match(await text('#v-msg'), /WALK (5\.9|6|6\.1) s, flashing hand (12\.9|13|13\.1) s/);
  await p.click('#v-go'); await p.click('#c-go');
  assert.ok(Math.abs((await now('flash')) - 13) < 0.11);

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
const sizes = { desktop: [{ width: 1440, height: 900 }, false], phone: [{ width: 390, height: 844 }, true] };
const only = process.argv[3];
try {
  for (const [name, [size, mobile]] of Object.entries(sizes)) if (!only || only === name) await run(name, size, mobile);
} catch (e) { console.error(e); process.exitCode = 1; }
await browser.close();
