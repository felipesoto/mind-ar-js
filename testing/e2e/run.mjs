// End-to-end tests: serves the repository, opens each test page in real browsers (with a simulated
// camera, see pages/fake-camera.js) and waits for the page to report pass / fail.
//
//   BROWSERS=chromium,firefox,webkit  browsers to test (default: chromium,firefox)
//   REPO_ROOT=/path/to/mind-ar-js     repository root (default: two directories up)
//   PAGES=image-three,face-three      test pages to run (default: all)
//   RETRIES=1                         extra attempts for a failed page (default: 1)
import * as playwright from 'playwright';
import {startServer} from './serve.mjs';

const browsers = (process.env.BROWSERS || 'chromium,firefox').split(',').map((s) => s.trim()).filter(Boolean);
const pages = (process.env.PAGES || 'image-compiler,image-three,image-aframe,face-three,face-aframe,studio').split(',').map((s) => s.trim()).filter(Boolean);
const TIMEOUT = Number(process.env.TIMEOUT || 150000);
const RETRIES = Number(process.env.RETRIES || 1);

const {server, port} = await startServer();
const origin = `http://127.0.0.1:${port}`;

// headless browsers have no gpu: enable software rendered webgl
const launchOptions = {
  chromium: {args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']},
  // headless firefox cannot create a webgl context without a gpu: it runs headed inside a virtual display (xvfb)
  firefox: {
    headless: !process.env.XVFB_DISPLAY,
    env: process.env.XVFB_DISPLAY ? {...process.env, DISPLAY: process.env.XVFB_DISPLAY} : process.env,
    firefoxUserPrefs: {'webgl.force-enabled': true, 'media.autoplay.default': 0},
  },
  webkit: {},
};

const runPage = async (browserName, pageName) => {
  // a fresh browser per page, for full isolation
  const browser = await playwright[browserName].launch(launchOptions[browserName] || {});
  const context = await browser.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2});
  const page = await context.newPage();
  const logs = [];
  page.on('console', (msg) => { if (['error', 'warning'].includes(msg.type())) logs.push(`[${msg.type()}] ${msg.text()}`); });
  page.on('pageerror', (err) => logs.push(`[pageerror] ${err.message}`));

  const startTime = Date.now();
  let result;
  try {
    await page.goto(`${origin}/testing/e2e/pages/${pageName}.html`);
    await page.waitForFunction(() => window.__mindarTest && window.__mindarTest.status !== 'pending', null, {timeout: TIMEOUT});
    result = await page.evaluate(() => window.__mindarTest);
  } catch (e) {
    // timeout: report what the page was doing
    const diagnostics = await page.evaluate(() => {
      const video = document.querySelector('video');
      return {
        lastStep: window.__mindarTest && window.__mindarTest.step,
        video: video ? {readyState: video.readyState, width: video.videoWidth, paused: video.paused} : null,
      };
    }).catch(() => ({}));
    result = {status: 'fail', detail: {error: e.message.split(String.fromCharCode(10))[0], ...diagnostics}};
  }
  await browser.close();
  return {...result, logs, seconds: ((Date.now() - startTime) / 1000).toFixed(1)};
};

let failed = 0;
for (const browserName of browsers) {
  for (const pageName of pages) {
    let result;
    let attempt = 0;
    do {
      attempt += 1;
      result = await runPage(browserName, pageName);
      const ok = result.status === 'pass';
      const label = ok ? (attempt > 1 ? 'PASS (retry)' : 'PASS') : 'FAIL';
      console.log(`${label.padEnd(5)} ${browserName.padEnd(8)} ${pageName.padEnd(14)} ${result.seconds.padStart(5)}s  ${JSON.stringify(result.detail)}`);
      if (!ok || process.env.VERBOSE) result.logs.slice(0, 20).forEach((line) => console.log(`      ${line.slice(0, 300)}`));
    } while (result.status !== 'pass' && attempt <= RETRIES);
    if (result.status !== 'pass') failed += 1;
  }
}

server.close();
console.log(failed === 0 ? '\nall tests passed' : `\n${failed} test(s) failed`);
process.exit(failed === 0 ? 0 : 1);
