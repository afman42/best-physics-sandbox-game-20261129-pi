import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context = vm.createContext({ console, Math });
vm.runInContext(readFileSync(new URL('../game/src/physics.js', import.meta.url), 'utf8'), context);
const { World, Body, collide } = context.FoundryPhysics;
let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`PASS ${name}`); }
function floor(w) { w.add(new Body('box', 550, 650, { w: 1100, h: 60, fixed: true })); }
function run(w, seconds) { for (let i = 0; i < seconds * 120; i++) w.step(1 / 120); }
test('circle and rotated rectangle collision; separated bodies do not collide', () => {
  const a = new Body('box', 100, 100, { w: 100, h: 20, angle: 0.4 });
  const b = new Body('circle', 100, 100, { r: 18 });
  assert.ok(collide(a, b)); b.x = 300; assert.equal(collide(a, b), null);
});
test('circle settles above floor without persistent penetration', () => {
  const w = new World(); floor(w); const b = w.add(new Body('circle', 300, 100, { r: 20 }));
  run(w, 8); assert.ok(Math.abs(b.y - 600) < 1, `y=${b.y}`); assert.ok(Math.abs(b.vy) < 5);
});
test('six-box tower stays upright for eight seconds', () => {
  const w = new World(); floor(w);
  const boxes = Array.from({ length: 6 }, (_, i) => w.add(new Body('box', 550, 594 - i * 52, { w: 52, h: 52 })));
  run(w, 8); for (const b of boxes) { assert.ok(Math.abs(b.x - 550) < 8, `x=${b.x}`); assert.ok(Math.abs(b.angle) < 0.1, `angle=${b.angle}`); }
});
test('off-centre collision produces angular motion', () => {
  const w = new World(); w.gravity = 0;
  const a = w.add(new Body('box', 450, 300, { w: 80, h: 80 }));
  const b = w.add(new Body('circle', 360, 273, { r: 20 })); b.vx = 500;
  run(w, 0.2); assert.ok(Math.abs(a.omega) > 0.1); assert.ok(a.vx > 0);
});
test('maximum-speed ball cannot cross a 16-pixel plank', () => {
  const w = new World(); w.gravity = 0; w.add(new Body('box', 600, 350, { w: 16, h: 500, fixed: true }));
  const b = w.add(new Body('circle', 100, 350, { r: 12 })); b.vx = 950;
  run(w, 1); assert.ok(b.x < 580, `x=${b.x}`);
});
test('fixed bodies never move; pulse launches dynamic bodies', () => {
  const w = new World(); const fixed = w.add(new Body('box', 500, 400, { fixed: true }));
  const b = w.add(new Body('circle', 550, 400)); w.pulse(500, 420); run(w, 0.05);
  assert.equal(fixed.x, 500); assert.equal(fixed.y, 400); assert.ok(b.vx > 0);
});
test('identical world inputs give identical results', () => {
  function sample() { const w = new World(); floor(w); w.add(new Body('box', 450, 250, { angle: 0.3 })); w.add(new Body('circle', 470, 80)); run(w, 3); return JSON.stringify(w.bodies); }
  assert.equal(sample(), sample());
});
console.log(`${passed} physics fixtures passed`);
