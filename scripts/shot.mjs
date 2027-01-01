// node scripts/shot.mjs <url> <out.png> <width> <height> [seconds to wait] [js to run first]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');
const [url, out, w, h, wait = '2', js] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: '/usr/bin/google-chrome', proxy: url.startsWith('https') && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('console', m.text()));
p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.goto(url);
if (js) await p.evaluate(js);
await p.waitForTimeout(+wait * 1000);
await p.screenshot({ path: out, fullPage: process.env.FULL === '1' });
await b.close();
