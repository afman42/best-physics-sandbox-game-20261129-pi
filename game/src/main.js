/* Player controls, fixed-step scheduling, local snapshots and synthesized sound. */
(function (root) {
  'use strict';
  const { Body, rotate, clamp } = root.FoundryPhysics;
  const { createScene, stageShot } = root.FoundryScenes;
  const $ = id => document.getElementById(id);
  const canvas = $('stage'), ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const parsedSeed = Number(params.get('seed') || 1), seed = Number.isFinite(parsedSeed) ? parsedSeed : 1;
  const shot = ['start', 'play', 'end', 'build'].includes(params.get('shot')) ? params.get('shot') : '';
  const state = {
    world: shot ? stageShot(shot, seed) : createScene('tower', seed), tool: 'grab', selected: null,
    pointer: { x: 0, y: 0, inside: false }, effects: [], paused: shot === 'build', frozen: !!shot, shot,
    material: 'wood', size: 1, angle: 0, fixed: false,
  };
  let history = [], savedMemory = null, toastTimer, audio = null, sound = false, tick = 0, accumulated = 0, last = performance.now(), lastChime = 0;
  function tone(freq = 360, duration = 0.09, kind = 'sine', volume = 0.035) {
    if (!sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const oscillator = audio.createOscillator(), gain = audio.createGain(); oscillator.type = kind;
      oscillator.frequency.setValueAtTime(freq, audio.currentTime); oscillator.frequency.exponentialRampToValueAtTime(freq * 0.45, audio.currentTime + duration);
      gain.gain.setValueAtTime(volume, audio.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
      oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + duration);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    } catch { sound = false; $('sound').textContent = 'Sound unavailable'; }
  }
  function toast(message) { $('toast').textContent = message; $('toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 2300); }
  function dataOf(b) { const { shape, x, y, w, h, r, angle, vx, vy, omega, fixed, material } = b; return { shape, x, y, w, h, r, angle, vx, vy, omega, fixed, material }; }
  function snapshot() { return { version: 1, scene: state.world.scene, gravity: state.world.gravity, parts: state.world.bodies.filter(b => !b.boundary).map(dataOf) }; }
  function validSnapshot(data) {
    return data?.version === 1 && ['tower', 'bridge', 'cascade', 'blank'].includes(data.scene) && [-400, 0, 200, 750].includes(data.gravity) && Array.isArray(data.parts) && data.parts.length <= 160 && data.parts.every(p =>
      ['circle', 'box'].includes(p.shape) && ['wood', 'metal', 'rubber'].includes(p.material) && typeof p.fixed === 'boolean' && ['x', 'y', 'w', 'h', 'r', 'angle', 'vx', 'vy', 'omega'].every(k => Number.isFinite(p[k])) && p.w >= 8 && p.w <= 400 && p.h >= 8 && p.h <= 400 && p.r >= 5 && p.r <= 100 && Math.abs(p.x) < 5000 && Math.abs(p.y) < 5000);
  }
  function restore(data) {
    if (!validSnapshot(data)) throw new Error('Invalid bench');
    const w = createScene('blank', seed); w.scene = data.scene; w.gravity = data.gravity;
    for (const part of data.parts) w.add(new Body(part.shape, part.x, part.y, part));
    state.world = w; state.selected = null; state.effects = []; $('gravity').value = String(w.gravity); $('scene').value = w.scene; sync();
  }
  function remember() { history.push(snapshot()); if (history.length > 30) history.shift(); }
  function choose(tool) {
    state.tool = tool; state.world.drag = null;
    document.querySelectorAll('[data-tool]').forEach(b => { const active = b.dataset.tool === tool; b.classList.toggle('active', active); b.setAttribute('aria-pressed', String(active)); });
    canvas.style.cursor = tool === 'grab' ? 'grab' : tool === 'erase' ? 'not-allowed' : 'crosshair';
    $('hint').textContent = tool === 'grab' ? 'DRAG TO GRAB · Q / E ROTATE · SPACE TO PAUSE' : tool === 'pulse' ? 'CLICK NEAR A CONSTRUCTION TO SEND IT FLYING' : tool === 'erase' ? 'CLICK A PART TO REMOVE IT · CTRL + Z TO UNDO' : 'CLICK TO PLACE · Q / E ROTATE · SHIFT FOR FIXED';
  }
  function makePart(x, y) {
    const s = state.size, opts = { material: state.tool === 'circle' && state.material === 'wood' ? 'rubber' : state.material, angle: state.angle, fixed: state.fixed };
    if (state.tool === 'plank' || state.tool === 'ramp') { opts.w = (state.tool === 'ramp' ? 165 : 150) * s; opts.h = 18 * s; opts.angle += state.tool === 'ramp' ? -Math.PI / 6 : 0; }
    else { opts.w = 52 * s; opts.h = 52 * s; opts.r = 25 * s; }
    return new Body(state.tool === 'circle' ? 'circle' : 'box', x, y, opts);
  }
  state.preview = () => makePart(state.pointer.x, state.pointer.y);
  function hit(x, y) { return [...state.world.bodies].reverse().find(b => !b.boundary && b.contains(x, y)); }
  function position(event) {
    const rect = canvas.getBoundingClientRect(), scale = Math.min(rect.width / 1100, rect.height / 700);
    state.pointer.x = (event.clientX - rect.left - (rect.width - 1100 * scale) / 2) / scale;
    state.pointer.y = (event.clientY - rect.top - (rect.height - 700 * scale) / 2) / scale;
    state.pointer.inside = state.pointer.x >= 0 && state.pointer.x <= 1100 && state.pointer.y >= 0 && state.pointer.y < 620;
  }
  function sync() {
    $('part-count').textContent = state.world.bodies.filter(b => !b.boundary).length;
    $('contact-count').textContent = state.world.contacts;
    $('selection').textContent = state.selected ? `${state.selected.fixed ? 'Fixed' : 'Selected'} ${state.selected.material} ${state.selected.shape === 'circle' ? 'ball' : 'part'}` : 'Nothing selected';
    $('delete').disabled = !state.selected; $('undo').disabled = !history.length;
    $('play').textContent = state.paused ? '▶ Play' : 'Ⅱ Pause'; $('play').setAttribute('aria-pressed', String(state.paused));
    $('sim-state').textContent = state.paused ? 'PAUSED / MAKE YOUR MOVE' : 'LIVE SIMULATION';
  }
  function activate() { state.frozen = false; state.shot = ''; }
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return; position(event); if (!state.pointer.inside) return;
    canvas.focus(); activate(); const { x, y } = state.pointer; const b = hit(x, y); canvas.setPointerCapture(event.pointerId);
    if (state.tool === 'grab') {
      state.selected = b || null;
      if (b) { remember(); state.world.drag = { body: b, x, y, local: rotate({ x: x - b.x, y: y - b.y }, -b.angle) }; }
    } else if (state.tool === 'erase') {
      if (b) { remember(); state.world.bodies.splice(state.world.bodies.indexOf(b), 1); state.world.cache.clear(); if (state.selected === b) state.selected = null; tone(180); }
    } else if (state.tool === 'pulse') {
      remember(); state.world.pulse(x, y); state.effects.push({ x, y, age: 0 }); tone(90, 0.3, 'triangle', 0.08); toast(state.paused ? 'Impulse loaded. Press Play to let it fly.' : 'A little chaos, delivered.');
    } else {
      if (state.world.bodies.length >= 164) { toast('Bench full: erase a few parts to make room (160 max).'); return; }
      remember(); const part = makePart(x, y);
      if (event.shiftKey && !part.fixed) { part.fixed = true; part.invMass = 0; part.invI = 0; }
      state.selected = state.world.add(part); tone(460 + state.world.bodies.length * 3, 0.08, 'triangle');
    }
    sync();
  });
  canvas.addEventListener('pointermove', event => {
    position(event); const d = state.world.drag; if (!d) return;
    d.x = clamp(state.pointer.x, 5, 1095); d.y = clamp(state.pointer.y, 5, 610);
    if (state.paused || d.body.fixed) { const r = rotate(d.local, d.body.angle); d.body.x = d.x - r.x; d.body.y = d.y - r.y; d.body.vx = d.body.vy = d.body.omega = 0; state.world.cache.clear(); }
  });
  function release() { state.world.drag = null; }
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release); canvas.addEventListener('lostpointercapture', release);
  canvas.addEventListener('pointerleave', () => { state.pointer.inside = false; });
  document.querySelectorAll('[data-tool]').forEach(button => button.addEventListener('click', () => choose(button.dataset.tool)));
  $('material').onchange = event => { state.material = event.target.value; };
  $('size').oninput = event => { state.size = Number(event.target.value) / 100; $('size-label').textContent = `${event.target.value}%`; };
  function rotatePart(direction) {
    activate(); if (state.selected && state.tool === 'grab') { remember(); state.selected.angle += direction * Math.PI / 12; state.selected.omega = 0; state.world.cache.clear(); }
    else state.angle += direction * Math.PI / 12;
    tone(300, 0.05); sync();
  }
  $('rotate-left').onclick = () => rotatePart(-1); $('rotate-right').onclick = () => rotatePart(1);
  $('fix').onclick = () => { state.fixed = !state.fixed; $('fix').setAttribute('aria-pressed', String(state.fixed)); toast(state.fixed ? 'New parts will be fixed foundations.' : 'New parts will move freely.'); };
  function togglePause() { activate(); state.paused = !state.paused; accumulated = 0; sync(); tone(state.paused ? 280 : 550); }
  $('play').onclick = togglePause;
  $('step').onclick = () => { activate(); state.paused = true; simulate(); sync(); };
  function reset() { activate(); state.world = createScene($('scene').value, seed); state.world.gravity = Number($('gravity').value); state.selected = null; state.effects = []; history = []; sync(); toast('Fresh experiment. Same infinite possibilities.'); }
  $('scene').onchange = reset; $('reset').onclick = reset;
  $('gravity').onchange = () => { activate(); remember(); state.world.gravity = Number($('gravity').value); toast(`${$('gravity').selectedOptions[0].textContent} gravity selected`); sync(); };
  function removeSelected() { if (!state.selected) return; remember(); const i = state.world.bodies.indexOf(state.selected); if (i >= 0) state.world.bodies.splice(i, 1); state.world.cache.clear(); state.selected = null; sync(); tone(200); }
  $('delete').onclick = removeSelected;
  $('undo').onclick = () => { if (!history.length) return; activate(); restore(history.pop()); toast('Last edit undone.'); };
  $('clear').onclick = () => { activate(); remember(); state.world.bodies = state.world.bodies.filter(b => b.boundary); state.world.cache.clear(); state.world.drag = null; state.selected = null; sync(); toast('A clean bench. What next?'); };
  $('save').onclick = () => { savedMemory = snapshot(); try { localStorage.setItem('tumble-foundry-v1', JSON.stringify(savedMemory)); toast('Bench saved on this device.'); } catch { toast('Bench saved for this session.'); } tone(660); };
  $('load').onclick = () => {
    try { let data = savedMemory; try { const raw = localStorage.getItem('tumble-foundry-v1'); if (raw) data = JSON.parse(raw); } catch { /* Restricted file contexts keep a session copy. */ }
      if (!data) { toast('Save a bench first, then bring it back here.'); return; }
      if (!validSnapshot(data)) throw new Error('Invalid bench'); activate(); remember(); restore(data); toast('Your experiment, right where you left it.');
    } catch { toast('That saved bench could not be read. Your current bench is safe.'); }
  };
  $('sound').onclick = () => { sound = !sound; $('sound').textContent = sound ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', String(sound)); tone(550); };
  $('help').onclick = () => { if (!$('guide').open) { state.world.drag = null; $('guide').showModal(); } };
  $('close-guide').onclick = () => $('guide').close();
  $('start').onclick = () => { $('welcome').close(); canvas.focus(); tone(500); toast('Try Grab to pick up a part, or choose a shape to build.'); };
  document.addEventListener('keydown', event => {
    const tag = event.target.tagName;
    if ($('welcome').open || $('guide').open || ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag)) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); $('undo').click(); return; }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const toolKeys = { '1': 'grab', '2': 'box', '3': 'circle', '4': 'plank', '5': 'ramp', '6': 'pulse', x: 'erase' };
    const key = event.key.toLowerCase();
    if (toolKeys[key]) choose(toolKeys[key]);
    else if (key === ' ' && tag !== 'BUTTON') { event.preventDefault(); togglePause(); }
    else if (key === 'q') rotatePart(-1); else if (key === 'e') rotatePart(1);
    else if (key === '.' ) { event.preventDefault(); $('step').click(); }
    else if (key === 'delete' || key === 'backspace') { event.preventDefault(); removeSelected(); }
    else if (key === 'r') reset(); else if (key === 'h') $('help').click(); else if (key === 'escape') { choose('grab'); state.selected = null; sync(); }
  });
  window.addEventListener('blur', () => { release(); accumulated = 0; });
  function simulate() {
    state.world.step(1 / 120); tick++;
    if (tick % 3 === 0) for (const b of state.world.bodies) if (!b.boundary) { b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 14) b.trail.shift(); }
    // Contact sound has a strict rate and loudness budget.
    if (sound && state.world.contacts > 0 && performance.now() - lastChime > 130 && state.world.bodies.some(b => !b.fixed && Math.hypot(b.vx, b.vy) > 180)) { tone(110 + state.world.contacts * 10, 0.05, 'triangle', 0.012); lastChime = performance.now(); }
  }
  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, 0.05); last = now;
    if (!state.paused && !state.frozen && !$('welcome').open && !$('guide').open && document.hasFocus()) { accumulated = Math.min(accumulated + elapsed, 0.1); let steps = 0; while (accumulated >= 1 / 120 && steps++ < 8) { simulate(); accumulated -= 1 / 120; } }
    else accumulated = 0;
    if (!state.frozen) for (const e of state.effects) e.age += elapsed;
    state.effects = state.effects.filter(e => e.age < 0.65);
    root.FoundryRender.render(ctx, state);
    if (tick % 10 === 0 || state.frozen) sync();
    root.__shotReady = true; requestAnimationFrame(frame);
  }
  $('scene').value = state.world.scene;
  if (shot === 'end') state.effects.push({ x: 740, y: 520, age: 0.24 });
  if (shot === 'build') { state.selected = state.world.bodies.find(b => b.w === 220); choose('plank'); }
  sync(); if (!shot) $('welcome').showModal();
  // Inspection seam for deterministic browser QA, also useful while experimenting in DevTools.
  root.__foundry = { state, snapshot, restore, simulate, reset, validSnapshot, get history() { return history.length; } };
  requestAnimationFrame(frame);
})(globalThis);
