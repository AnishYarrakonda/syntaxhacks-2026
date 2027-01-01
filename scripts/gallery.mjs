// Takes the 3:2 gallery images from a running copy. node scripts/gallery.mjs <url> <out dir> [job numbers]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');
const [url, out, only] = process.argv.slice(2);
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: '/usr/bin/google-chrome',
  proxy: url.startsWith('https') && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined,
});
const open = async (hash = '') => {
  const p = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  await p.goto(`${url}?quality=high${hash}`);
  await p.evaluate(() => document.fonts.ready);
  return p;
};
const seek = async (p, seconds, span) => {
  await p.click('#play');
  const b = await p.locator('#bar').boundingBox();
  await p.mouse.click(b.x + (b.width * seconds) / span, b.y + 20);
  await p.mouse.move(700, 300);
  await p.evaluate(() => document.activeElement?.blur());
  await p.waitForTimeout(1500);
};
const walk = async (p) => {
  await p.click('#cross');
  await p.waitForFunction(() => !document.querySelector('#stride').disabled, null, { timeout: 60000 });
  await p.click('#stride');
};
const jobs = [
  async () => {
    const p = await open();
    await walk(p);
    await p.waitForFunction(() => parseInt(document.querySelector('#to-go').textContent) <= 27, null, { timeout: 90000 });
    await p.screenshot({ path: `${out}/2-crossing-with-a-walker.png` });
    await p.waitForSelector('#result:not([hidden])', { timeout: 90000 });
    await p.waitForTimeout(1200);
    await p.screenshot({ path: `${out}/1-caught-by-the-green.png` });
  },
  async () => { const p = await open(); await seek(p, 28.9, 38.8); await p.screenshot({ path: `${out}/3-two-still-in-the-road.png` }); },
  async () => {
    const p = await open();
    await p.click('#open-clock'); await p.click('#w-sample'); await p.waitForSelector('#v-go:enabled'); await p.click('#v-go');
    await p.waitForFunction(() => /Use these/.test(document.querySelector('#v-go').textContent), null, { timeout: 60000 });
    await p.screenshot({ path: `${out}/4-reading-a-signal-from-video.png` });
  },
  async () => { const p = await open(); await p.fill('#place', 'Main at 2nd, north side'); await p.evaluate(() => document.activeElement.blur());
    await p.evaluate(() => scrollTo(0, document.querySelector('#letter-text').getBoundingClientRect().top + scrollY - 28)); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/5-letter-to-the-city.png` }); },
  async () => {
    const p = await open();
    await seek(p, 28.9, 38.8);
    await p.addStyleTag({ content: '.dock,.below,#open-clock,#cross,#place-label{display:none!important}.stage{height:1000px!important}h1{font-size:104px!important}header::before{height:300px!important}#tags span{font-size:26px!important}' });
    await p.waitForTimeout(3500);
    await p.screenshot({ path: `${out}/thumbnail.png` });
  },
];
for (const i of only ? only.split(',').map(Number) : jobs.keys()) {
  await jobs[i]();
  for (const c of browser.contexts()) await c.close();
}
await browser.close();
