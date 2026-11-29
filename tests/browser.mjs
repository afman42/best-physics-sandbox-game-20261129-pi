// Optional real-browser QA; playwright-core is a test-only dependency installed outside the game.
import assert from 'node:assert/strict';
import { mkdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--no-sandbox'] });
const errors = [], external = [];
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, offline: true });
await context.addInitScript(() => {
  window.__audioEvidence = { oscillators: 0, states: [] };
  const original = AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator = function (...args) {
    __audioEvidence.oscillators++; __audioEvidence.states.push(this.state);
    return original.apply(this, args);
  };
});
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
page.on('request', request => { if (!request.url().startsWith('file:') && !request.url().startsWith('data:')) external.push(request.url()); });
const base = new URL('../game/index.html', import.meta.url).href;
const count = () => page.evaluate(() => __foundry.snapshot().parts.length);
async function open(query = '') { await page.goto(base + query); await page.waitForFunction(() => window.__shotReady); }
async function point(x, y) {
  return page.evaluate(({ x, y }) => {
    const rect = stage.getBoundingClientRect(), scale = Math.min(rect.width / 1100, rect.height / 700);
    return { x: rect.left + (rect.width - 1100 * scale) / 2 + x * scale, y: rect.top + (rect.height - 700 * scale) / 2 + y * scale };
  }, { x, y });
}
async function place(x, y) { const p = await point(x, y); await page.mouse.click(p.x, p.y); }
try {
  await open('?seed=17');
  assert(await page.locator('#welcome').evaluate(element => element.open));
  await page.click('#start'); await page.click('#play');
  await page.selectOption('#scene', 'blank'); assert.equal(await count(), 0);
  for (const [tool, x] of [['box', 250], ['circle', 400], ['plank', 550], ['ramp', 750]]) {
    await page.click(`[data-tool=${tool}]`); await place(x, 350);
  }
  await page.click('#fix'); await place(800, 450); await page.click('#fix');
  assert.equal(await count(), 5);
  assert(await page.evaluate(() => __foundry.snapshot().parts.at(-1).fixed));
  await page.click('[data-tool=grab]'); await place(250, 350);
  const angle = await page.evaluate(() => __foundry.state.selected.angle);
  await page.click('#rotate-right');
  assert(Math.abs(await page.evaluate(() => __foundry.state.selected.angle) - angle - Math.PI / 12) < 1e-8);
  const from = await point(250, 350), to = await point(320, 260);
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up();
  assert(Math.abs(await page.evaluate(() => __foundry.snapshot().parts[0].x) - 320) < 1);
  await page.click('#save'); await page.click('#clear'); assert.equal(await count(), 0); await page.click('#load'); assert.equal(await count(), 5);
  await page.click('[data-tool=erase]'); await place(400, 350); assert.equal(await count(), 4); await page.click('#undo'); assert.equal(await count(), 5);
  await page.click('[data-tool=grab]'); await place(400, 350); await page.click('#delete'); assert.equal(await count(), 4);
  await page.keyboard.press('Control+z'); assert.equal(await count(), 5);
  await page.selectOption('#gravity', '-400'); assert.equal(await page.evaluate(() => __foundry.state.world.gravity), -400);
  await page.selectOption('#gravity', '750'); await page.click('[data-tool=pulse]'); await place(550, 400);
  assert(await page.evaluate(() => __foundry.snapshot().parts.some(part => !part.fixed && Math.hypot(part.vx, part.vy) > 10)));
  const beforeStep = await page.evaluate(() => __foundry.snapshot().parts[0].y); await page.click('#step');
  assert.notEqual(await page.evaluate(() => __foundry.snapshot().parts[0].y), beforeStep);
  await page.click('#help'); assert(await page.locator('#guide').evaluate(element => element.open)); await page.keyboard.press('Escape');
  await page.click('#sound'); assert.equal(await page.locator('#sound').textContent(), 'Sound on');
  const audio = await page.evaluate(() => __audioEvidence); assert(audio.oscillators > 0); assert(audio.states.includes('running'));
  console.log('PASS construction, editing, save/load, undo, gravity, pulse, step, help and running WebAudio oscillators');

  await page.selectOption('#scene', 'blank'); await page.selectOption('#material', 'metal');
  await page.locator('#size').fill('160'); await page.click('[data-tool=box]'); await place(400, 250);
  let part = await page.evaluate(() => __foundry.snapshot().parts[0]); assert.equal(part.material, 'metal'); assert.equal(part.w, 83.2);
  await page.locator('#size').fill('60'); await page.selectOption('#material', 'rubber'); await page.click('[data-tool=circle]'); await place(600, 250);
  part = await page.evaluate(() => __foundry.snapshot().parts[1]); assert.equal(part.r, 15); assert.equal(part.material, 'rubber');
  await page.click('[data-tool=grab]'); await page.selectOption('#gravity', '0'); await page.locator('#stage').focus(); await page.keyboard.press('Space');
  const grab = await point(400, 250), pull = await point(540, 200);
  await page.mouse.move(grab.x, grab.y); await page.mouse.down(); await page.mouse.move(pull.x, pull.y, { steps: 12 });
  await page.waitForTimeout(180); assert(await page.evaluate(() => !!__foundry.state.world.drag)); await page.mouse.up();
  assert.equal(await page.evaluate(() => __foundry.state.world.drag), null);
  assert(await page.evaluate(() => Math.hypot(__foundry.snapshot().parts[0].vx, __foundry.snapshot().parts[0].vy) > 10));
  await page.keyboard.press('Space'); assert(await page.evaluate(() => __foundry.state.paused));
  for (const scene of ['tower', 'bridge', 'cascade']) {
    await page.selectOption('#scene', scene); assert(await count() > 8); await page.click('#reset'); assert(await count() > 8);
  }
  await page.selectOption('#scene', 'blank'); await page.click('[data-tool=box]');
  for (let i = 0; i < 161; i++) await place(260 + (i % 16) * 35, 200 + Math.floor(i / 16) * 35);
  assert.equal(await count(), 160); assert((await page.locator('#toast').textContent()).includes('160 max'));
  assert(await page.evaluate(() => !__foundry.validSnapshot({ ...__foundry.snapshot(), parts: [{ x: NaN }] })));
  console.log('PASS materials, size, live spring drag and release velocity, presets, 161st-part refusal and invalid save rejection');
  for (const [width, height] of [[1280, 900], [1280, 800], [1024, 768], [900, 700]]) {
    await page.setViewportSize({ width, height });
    const rect = await page.locator('#delete').boundingBox(); assert(rect.y + rect.height <= height);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  console.log('PASS four desktop layouts, including 900 × 700');
  await page.setViewportSize({ width: 1280, height: 900 });
  const shots = [['start', '1-cover.png'], ['play', '2-motion.png'], ['end', '3-collapse.png'], ['build', '4-build.png']];
  const shotEvidence = [];
  for (const [shot, name] of shots) {
    await open(`?shot=${shot}&seed=1`);
    const first = await page.evaluate(() => JSON.stringify(__foundry.snapshot()));
    await open(`?shot=${shot}&seed=1`);
    assert.equal(await page.evaluate(() => JSON.stringify(__foundry.snapshot())), first);
    const evidence = await page.evaluate(() => ({ parts: __foundry.snapshot().parts.length,
      moving: __foundry.snapshot().parts.filter(b => !b.fixed && Math.hypot(b.vx, b.vy) > 30).length,
      rotated: __foundry.snapshot().parts.filter(b => Math.abs(b.angle) > 0.25).length,
      trailPoints: __foundry.state.world.bodies.reduce((n, b) => n + b.trail.length, 0) }));
    if (shot === 'play' || shot === 'end') { assert(evidence.moving > 0); assert(evidence.trailPoints > 0); }
    if (shot === 'end') assert(evidence.rotated > 2);
    if (process.env.SCREENSHOTS_DIR) {
      mkdirSync(process.env.SCREENSHOTS_DIR, { recursive: true });
      const file = resolve(process.env.SCREENSHOTS_DIR, name); await page.screenshot({ path: file });
      evidence.bytes = statSync(file).size; assert(evidence.bytes <= 262144);
    }
    shotEvidence.push({ shot, ...evidence });
  }
  console.log('PASS deterministic genuine scene renders', JSON.stringify(shotEvidence));
  await open('?shot=start&seed=1');
  const timing = await page.evaluate(() => {
    const begin = performance.now(); for (let i = 0; i < 600; i++) __foundry.simulate();
    assertFinite: for (const b of __foundry.state.world.bodies) for (const k of ['x', 'y', 'vx', 'vy', 'angle', 'omega']) if (!Number.isFinite(b[k])) throw new Error('Nonfinite body');
    return (performance.now() - begin) / 600;
  });
  console.log(`Physics benchmark: ${timing.toFixed(3)} ms/120 Hz tick for the default scene (600 ticks)`);
  assert.deepEqual(errors, []); assert.deepEqual(external, []);
  console.log('PASS offline file loading, zero external requests and no browser errors');
} finally { await browser.close(); }
