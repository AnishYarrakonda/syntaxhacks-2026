// Takes the 3:2 gallery images from a running copy. node scripts/gallery.mjs <url> <out dir>
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: '/usr/bin/google-chrome', proxy: url.startsWith('https') && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined });
const open = async (hash = '') => {
  const p = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  await p.goto(url + hash);
  await p.evaluate(() => document.fonts.ready);
  return p;
};
/** Pause, then click the timeline at a given second. */
const at = async (p, seconds, span) => {
  await p.click('#play');
  const b = await p.locator('#bar').boundingBox();
  await p.mouse.click(b.x + (b.width * seconds) / span, b.y + 8);
  await p.mouse.move(700, 300);
  await p.evaluate(() => document.activeElement?.blur());
  await p.waitForTimeout(300);
};
const jobs = [
  async () => { const p = await open(); await at(p, 28.7, 38.8); await p.screenshot({ path: `${out}/1-still-in-the-road.png` }); },
  async () => {
    const p = await open();
    await p.click('#open-clock'); await p.click('#w-sample'); await p.waitForSelector('#v-go:enabled'); await p.click('#v-go');
    await p.waitForFunction(() => /Use these/.test(document.querySelector('#v-go').textContent), null, { timeout: 60000 });
    await p.screenshot({ path: `${out}/2-reading-a-signal-from-video.png` });
  },
  async () => { const p = await open(); await p.click('#fix'); await at(p, 36.3, 42); await p.screenshot({ path: `${out}/3-nine-more-seconds.png` }); },
  async () => { const p = await open(); await p.locator('.book').evaluate((e) => scrollTo(0, e.offsetTop - 50)); await p.screenshot({ path: `${out}/4-manual-checks.png` }); },
  async () => { const p = await open('#ft=72&walk=6&flash=13&solid=3&off=2'); await p.locator('#letter').evaluate((e) => scrollTo(0, e.offsetTop - 40)); await p.screenshot({ path: `${out}/5-letter-to-the-city.png` }); },
  async () => {
    const p = await open();
    await at(p, 28.9, 38.8);
    await p.addStyleTag({ content: '.dock,.below,footer,.clock-open,.curb-handle,.blade p{display:none!important}.stage{height:1000px!important;max-height:none!important}.blade{scale:2;transform-origin:0 0}' });
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${out}/thumbnail.png` });
  },
];
await Promise.all(jobs.map((j) => j()));
await browser.close();
