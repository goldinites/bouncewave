// Local diagnostic only. CPU throttling does not emulate a phone's GPU or Safari.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [scene = 'monkeyLeague', rateArg = '2', runsArg = '1'] = process.argv.slice(2);
const rate = Number(rateArg);
const runs = Number(runsArg);
if (
  !/^[a-zA-Z]+$/.test(scene) ||
  !Number.isFinite(rate) ||
  rate < 1 ||
  !Number.isSafeInteger(runs) ||
  runs < 1
)
  throw new Error('Expected scene, CPU slowdown >= 1 and positive run count');

function summary(rows) {
  const sorted = rows.map((r) => r.interval).sort((a, b) => a - b);
  const percentile = (p) => sorted[Math.ceil(sorted.length * p) - 1]?.toFixed(1);
  const median = (key) =>
    rows
      .map((r) => r[key])
      .sort((a, b) => a - b)
      [Math.ceil(rows.length / 2) - 1]?.toFixed(2);
  return {
    frames: rows.length,
    p95: percentile(0.95),
    p99: percentile(0.99),
    max: percentile(1),
    over25: rows.filter((r) => r.interval > 25).length,
    over50: rows.filter((r) => r.interval > 50).length,
    workP50: median('work'),
    postP50: median('postMs'),
    splitFrames: rows.filter((r) => r.splitPx > 0).length,
  };
}

async function measure(browser, base, portrait, run) {
  const orientation = portrait ? 'portrait' : 'landscape';
  const page = await browser.newPage({
    viewport: portrait ? { width: 393, height: 852 } : { width: 852, height: 393 },
    deviceScaleFactor: 3,
    hasTouch: true,
    reducedMotion: 'no-preference',
  });
  try {
    await page.goto(`${base}e2e/impact/index.html`);
    await page.waitForFunction(() => !!window.measureRally);
    await page.addStyleTag({
      content: `#gameStage canvas {
      width:628.8px; height:393px; transform-origin:top left;
      transform:${portrait ? 'translateX(393px) rotate(90deg)' : 'none'};
    }`,
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    const rows = await page.evaluate((opts) => window.measureRally(opts), { scene, portrait });
    const file = `renders/stress/${scene}-x${rate}-${orientation}-${run}.json`;
    await writeFile(file, JSON.stringify(rows));
    const rally = rows.filter((r) => r.hit !== 'serve' && !r.goal);
    const impact = (kind) => summary(rally.filter((r) => r.hit === kind && r.age < 180));
    console.info(file, {
      rally: summary(rally),
      resize: summary(rows.filter((r) => r.resized)),
      plain: impact('plain'),
      perfect: impact('perfect'),
      power: impact('power'),
      peakCacheMiB: (Math.max(...rows.map((r) => r.bytes)) / 1048576).toFixed(2),
    });
  } finally {
    await page.close();
  }
}

await mkdir('renders/stress', { recursive: true });
// Dependency discovery must never reload a rally halfway through a measurement.
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  for (let run = 1; run <= runs; run++) {
    for (const portrait of [false, true])
      await measure(browser, server.resolvedUrls.local[0], portrait, run);
  }
} finally {
  await browser?.close();
  await server.close();
}
