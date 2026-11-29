/* The entire workshop illustration is drawn from live simulation state. */
(function (root) {
  const palette = { wood: ['#e9b768', '#f7d598', '#95683a'], metal: ['#dc846b', '#f1aa90', '#925948'], rubber: ['#45a7a0', '#81cdc0', '#246c69'] };
  const titles = { tower: ['The tipping point.', 'A balancing act. A bouncing ball. Endless possibilities.'], bridge: ['Bridge department.', 'A little span of imagination. How much can it hold?'], cascade: ['Chain reaction.', 'Small beginnings. Satisfyingly big consequences.'], blank: ['What happens if…', 'An empty workbench. A world of possibilities.'] };
  function render(ctx, state) {
    const { world, selected, pointer, tool, effects, paused } = state;
    ctx.clearRect(0, 0, 1100, 700); ctx.fillStyle = '#f5f1e7'; ctx.fillRect(0, 0, 1100, 700);
    ctx.fillStyle = '#cbd3c5';
    for (let x = 20; x < 1100; x += 25) for (let y = 12; y < 620; y += 25) { ctx.beginPath(); ctx.arc(x, y, 0.8, 0, Math.PI * 2); ctx.fill(); }
    text(ctx, 'EXPERIMENT / ' + ({ tower: '001', bridge: '002', cascade: '003', blank: '004' }[world.scene] || '005'), 42, 44, 10, '#7d8a79', 'bold', 2);
    text(ctx, titles[world.scene]?.[0] || 'Your own invention.', 40, 88, 39, '#19393d', 'bold');
    text(ctx, titles[world.scene]?.[1] || 'Saved, restored, ready for another experiment.', 42, 114, 12, '#7c8979');
    ctx.strokeStyle = '#c6cfc0'; ctx.beginPath(); ctx.moveTo(42, 137); ctx.lineTo(1058, 137); ctx.stroke();
    text(ctx, 'BUILD  /  BALANCE  /  LET GO', 1056, 44, 9, '#7d8a79', 'bold', 1, 'right');
    if (state.shot === 'end') text(ctx, 'CONTROLLED CHAOS', 1056, 86, 14, '#b66c4c', 'bold', 1, 'right');
    else text(ctx, paused ? 'TIME IS YOUR TOOL.' : 'GRAVITY HAS ENTERED THE CHAT.', 1056, 86, 10, '#6a8478', 'bold', 0.5, 'right');
    // Drafting annotations stay behind the editable construction.
    ctx.save(); ctx.setLineDash([4, 5]); ctx.strokeStyle = '#b3c4b5'; ctx.lineWidth = 1;
    if (world.scene === 'tower') {
      ctx.beginPath(); ctx.moveTo(926, 290); ctx.lineTo(990, 290); ctx.lineTo(990, 595); ctx.lineTo(926, 595); ctx.stroke();
      ctx.restore(); text(ctx, 'THE LEANING', 1042, 381, 9, '#84927d', 'bold', 1, 'right'); text(ctx, 'TOWER OF TRY.', 1042, 397, 9, '#84927d', 'bold', 1, 'right');
      label(ctx, 210, 330, '01', 'A LITTLE LEVERAGE', 'Try dropping a ball on either end.');
      ctx.save(); ctx.setLineDash([3, 6]); ctx.strokeStyle = '#9ab4a5'; ctx.beginPath(); ctx.moveTo(325, 360); ctx.quadraticCurveTo(275, 405, 290, 489); ctx.stroke(); ctx.restore(); arrow(ctx, 290, 489, 0.1);
    } else if (world.scene === 'bridge') {
      ctx.beginPath(); ctx.moveTo(225, 530); ctx.lineTo(875, 530); ctx.stroke(); ctx.restore();
      label(ctx, 380, 200, '02', 'LOAD TEST IN PROGRESS', 'Pause. Add a part. Find the breaking point.');
      text(ctx, '650 mm OF OPTIMISM', 550, 550, 9, '#84927d', 'bold', 2, 'center');
    } else { ctx.restore(); if (world.scene === 'cascade') label(ctx, 430, 265, '03', 'ONE THING LEADS TO ANOTHER', 'Give the first domino a little nudge.'); }
    // Faint shadows on the tabletop ground objects without obscuring contacts.
    for (const b of world.bodies) if (!b.boundary) {
      const altitude = Math.max(0, 620 - b.y); ctx.fillStyle = `rgba(31,57,45,${Math.max(0.015, 0.09 - altitude / 7000)})`;
      ctx.beginPath(); ctx.ellipse(b.x, 624, Math.max(12, (b.shape === 'circle' ? b.r : b.w / 2) * (1 - Math.min(0.6, altitude / 900))), 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (const b of world.bodies) if (!b.boundary && b.trail?.length > 1 && Math.hypot(b.vx, b.vy) > 70) {
      ctx.strokeStyle = b.material === 'rubber' ? '#399b8b55' : '#c47c4e44'; ctx.lineWidth = b.shape === 'circle' ? 5 : 2; ctx.setLineDash([3, 7]);
      ctx.beginPath(); b.trail.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const b of world.bodies) if (!b.boundary) drawBody(ctx, b, b === selected);
    // The floor is a drawing-board edge, with millimetre marks.
    ctx.fillStyle = '#e1e4d7'; ctx.fillRect(0, 623, 1100, 77); ctx.fillStyle = '#284b47'; ctx.fillRect(0, 620, 1100, 4);
    ctx.strokeStyle = '#92a392'; ctx.lineWidth = 1;
    for (let x = 0; x <= 1100; x += 10) { ctx.beginPath(); ctx.moveTo(x, 625); ctx.lineTo(x, x % 100 === 0 ? 641 : x % 50 === 0 ? 635 : 630); ctx.stroke(); if (x % 100 === 0 && x > 0 && x < 1100) text(ctx, String(x), x + 3, 647, 7, '#7a8b78'); }
    text(ctx, 'THE FOUNDRY / EST. TODAY', 550, 683, 8, '#82907d', 'bold', 2, 'center');
    for (const e of effects) {
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - e.age / 0.65); ctx.strokeStyle = '#e4a54e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(e.x, e.y, 12 + e.age * 310, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; const r = 18 + e.age * (170 + i % 3 * 30); ctx.fillStyle = i % 2 ? '#cc775b' : '#d6a849'; ctx.fillRect(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r + e.age ** 2 * 100, 4, 4); }
      ctx.restore();
    }
    if (world.drag) { const d = world.drag, r = root.FoundryPhysics.rotate(d.local, d.body.angle); ctx.strokeStyle = '#177d7b'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(d.body.x + r.x, d.body.y + r.y); ctx.lineTo(d.x, d.y); ctx.stroke(); ctx.setLineDash([]); }
    if (pointer.inside && pointer.y < 620) {
      if (['box', 'circle', 'plank', 'ramp'].includes(tool)) { ctx.save(); ctx.globalAlpha = 0.42; drawBody(ctx, state.preview(), false); ctx.restore(); }
      else if (tool === 'pulse') { ctx.strokeStyle = '#be8b43'; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(pointer.x, pointer.y, 65, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); text(ctx, 'CLICK TO NUDGE THE UNIVERSE', pointer.x, pointer.y - 80, 9, '#9b7544', 'bold', 0, 'center'); }
    }
  }
  function text(ctx, s, x, y, size, color, weight = '', spacing = 0, align = 'left') { ctx.save(); ctx.font = `${weight} ${size}px Arial`; ctx.fillStyle = color; ctx.textAlign = align; ctx.letterSpacing = `${spacing}px`; ctx.fillText(s, x, y); ctx.restore(); }
  function label(ctx, x, y, num, title, subtitle) { ctx.fillStyle = '#e5e9dd'; ctx.beginPath(); ctx.arc(x + 14, y - 5, 17, 0, Math.PI * 2); ctx.fill(); text(ctx, num, x + 14, y - 1, 10, '#6d8b7c', 'bold', 0, 'center'); text(ctx, title, x + 43, y - 9, 10, '#526f63', 'bold', 1); text(ctx, subtitle, x + 43, y + 10, 10, '#8b9684'); }
  function arrow(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = '#9ab4a5'; ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(0, 0); ctx.lineTo(5, -8); ctx.stroke(); ctx.restore(); }
  function drawBody(ctx, b, selected) {
    const [base, light, dark] = palette[b.material] || palette.wood;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle); ctx.lineWidth = 2; ctx.strokeStyle = '#29473f'; ctx.fillStyle = base;
    ctx.shadowColor = '#183c3020'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 4;
    ctx.beginPath(); if (b.shape === 'circle') ctx.arc(0, 0, b.r, 0, Math.PI * 2); else ctx.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 3); ctx.fill(); ctx.stroke(); ctx.shadowColor = 'transparent';
    if (b.shape === 'circle') {
      ctx.strokeStyle = light; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r - 6, -2.5, -0.5); ctx.stroke();
      ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.43, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, -b.r + 5, 2, 0, Math.PI * 2); ctx.fill();
      if (b.material === 'metal') { ctx.fillStyle = light; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); }
    } else {
      ctx.strokeStyle = light; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-b.w / 2 + 5, -b.h / 2 + 4); ctx.lineTo(b.w / 2 - 5, -b.h / 2 + 4); ctx.stroke();
      if (b.material === 'wood') { ctx.strokeStyle = dark + '55'; ctx.lineWidth = 1; for (let y = -b.h / 2 + 10; y < b.h / 2 - 3; y += 10) { ctx.beginPath(); ctx.moveTo(-b.w / 2 + 8, y); ctx.bezierCurveTo(-b.w * 0.1, y - 3, b.w * 0.1, y + 4, b.w / 2 - 8, y - 1); ctx.stroke(); } }
      for (const x of [-b.w / 2 + 7, b.w / 2 - 7]) { ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(x, 0, 2, 0, Math.PI * 2); ctx.fill(); }
      if (b.material === 'metal' && b.h > 35) { ctx.strokeStyle = dark + '66'; ctx.lineWidth = 1; ctx.strokeRect(-b.w / 2 + 8, -b.h / 2 + 10, b.w - 16, b.h - 20); }
    }
    if (b.fixed) { ctx.strokeStyle = '#29473f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.moveTo(0, -6); ctx.lineTo(0, 6); ctx.stroke(); }
    if (selected) { ctx.strokeStyle = '#148e82'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); if (b.shape === 'circle') ctx.arc(0, 0, b.r + 7, 0, Math.PI * 2); else ctx.rect(-b.w / 2 - 6, -b.h / 2 - 6, b.w + 12, b.h + 12); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
  }
  root.FoundryRender = { render };
})(globalThis);
