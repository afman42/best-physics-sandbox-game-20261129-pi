/* Reproducible constructions assembled from ordinary editable sandbox parts. */
(function (root) {
  const { Body, World } = root.FoundryPhysics;
  function random(seed) { let s = seed >>> 0; return () => { s += 0x6d2b79f5; let t = Math.imul(s ^ s >>> 15, s | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function createScene(name, seed = 1) {
    const world = new World(), rng = random(seed);
    const box = (x, y, w, h, material = 'wood', angle = 0, fixed = false) => world.add(new Body('box', x, y, { w, h, material, angle, fixed }));
    const ball = (x, y, r = 23, material = 'rubber') => world.add(new Body('circle', x, y, { r, material, angle: rng() * 2 }));
    box(550, 650, 1120, 60, 'metal', 0, true).boundary = true;
    box(-20, 320, 40, 700, 'metal', 0, true).boundary = true;
    box(1120, 320, 40, 700, 'metal', 0, true).boundary = true;
    box(550, -25, 1100, 50, 'metal', 0, true).boundary = true;
    if (name === 'tower') {
      for (let row = 0; row < 4; row++) {
        box(735, 588 - row * 83, 54, 64, row % 2 ? 'wood' : 'metal');
        box(865, 588 - row * 83, 54, 64, row % 2 ? 'wood' : 'metal');
        box(800, 547 - row * 83, 220, 18);
      }
      ball(800, 270, 19); ball(340, 468, 26);
      box(335, 602, 50, 36, 'metal', 0, true);
      box(335, 573, 320, 20, 'wood', -0.08);
      ball(458, 395, 37, 'metal');
      box(154, 568, 130, 18, 'wood', -0.28, true);
      ball(145, 530, 17);
    } else if (name === 'bridge') {
      box(225, 555, 100, 130, 'metal', 0, true); box(875, 555, 100, 130, 'metal', 0, true);
      box(340, 478, 250, 22, 'wood', 0, true); box(760, 478, 250, 22, 'wood', 0, true);
      box(550, 478, 220, 22, 'wood');
      for (let i = 0; i < 3; i++) box(485 + i * 65, 442, 48, 48, i % 2 ? 'metal' : 'wood');
      ball(340, 430, 34); ball(765, 430, 34);
      box(550, 340, 150, 18, 'wood', -0.14);
      ball(555, 276, 32, 'metal');
    } else if (name === 'cascade') {
      for (let i = 0; i < 13; i++) box(280 + i * 52, 566, 17, 108, i % 3 ? 'wood' : 'metal', i === 0 ? 0.12 : 0);
      box(135, 450, 160, 18, 'wood', 0.5, true);
      const b = ball(103, 400, 32, 'metal'); b.vx = 130;
      ball(1000, 575, 42);
    }
    world.scene = name;
    return world;
  }
  function stageShot(kind, seed) {
    const world = createScene(kind === 'build' ? 'bridge' : 'tower', seed);
    let frames = 0;
    if (kind === 'start') frames = 1;
    if (kind === 'play') { const striker = world.bodies.find(b => b.shape === 'circle' && b.material === 'metal'); striker.vx = -120; frames = 80; }
    if (kind === 'end') { for (let i = 0; i < 60; i++) world.step(1 / 120); world.pulse(740, 520, 850); frames = 42; }
    if (kind === 'build') frames = 0;
    for (let i = 0; i < frames; i++) {
      world.step(1 / 120);
      if (i % 3 === 0) for (const b of world.bodies) { b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 14) b.trail.shift(); }
    }
    return world;
  }
  root.FoundryScenes = { createScene, stageShot };
})(globalThis);
