/* Original rigid-body solver: SAT, circle manifolds, angular contact impulses and friction. */
(function (root) {
  'use strict';
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rotate = (p, a) => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });
  class Body {
    constructor(shape, x, y, options = {}) {
      Object.assign(this, { shape, x, y, w: 52, h: 52, r: 23, angle: 0, vx: 0, vy: 0, omega: 0, fixed: false, material: 'metal', trail: [] }, options);
      const density = this.material === 'wood' ? 0.65 : this.material === 'rubber' ? 0.8 : 1.3;
      const mass = (shape === 'circle' ? Math.PI * this.r ** 2 : this.w * this.h) * density / 1400;
      this.invMass = this.fixed ? 0 : 1 / mass;
      const inertia = shape === 'circle' ? mass * this.r ** 2 / 2 : mass * (this.w ** 2 + this.h ** 2) / 12;
      this.invI = this.fixed ? 0 : 1 / inertia;
      this.bounce = this.material === 'rubber' ? 0.68 : 0.12;
      this.friction = this.material === 'rubber' ? 0.65 : 0.48;
    }
    vertices() { return [{ x: -this.w / 2, y: -this.h / 2 }, { x: this.w / 2, y: -this.h / 2 }, { x: this.w / 2, y: this.h / 2 }, { x: -this.w / 2, y: this.h / 2 }].map(p => { const v = rotate(p, this.angle); return { x: v.x + this.x, y: v.y + this.y }; }); }
    contains(x, y) { const p = rotate({ x: x - this.x, y: y - this.y }, -this.angle); return this.shape === 'circle' ? p.x ** 2 + p.y ** 2 <= this.r ** 2 : Math.abs(p.x) <= this.w / 2 && Math.abs(p.y) <= this.h / 2; }
  }
  function polygonIntersection(subject, clip) {
    let out = subject;
    for (let i = 0; i < 4; i++) {
      const a = clip[i], b = clip[(i + 1) % 4], edge = { x: b.x - a.x, y: b.y - a.y };
      const inside = p => cross(edge, { x: p.x - a.x, y: p.y - a.y }) >= -0.001;
      const input = out; out = [];
      for (let j = 0; j < input.length; j++) {
        const p = input[j], q = input[(j + 1) % input.length], pi = inside(p), qi = inside(q);
        if (pi) out.push(p);
        if (pi !== qi) {
          const delta = { x: q.x - p.x, y: q.y - p.y };
          const t = cross(edge, { x: a.x - p.x, y: a.y - p.y }) / cross(edge, delta);
          out.push({ x: p.x + t * delta.x, y: p.y + t * delta.y });
        }
      }
      if (!out.length) break;
    }
    return out;
  }
  function collide(a, b) {
    const ra = a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
    const rb = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
    if (Math.abs(a.x - b.x) > ra + rb || Math.abs(a.y - b.y) > ra + rb) return null;
    if (a.shape === 'circle' && b.shape === 'circle') {
      const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy), depth = a.r + b.r - dist;
      if (depth <= 0) return null;
      const n = dist > 0.0001 ? { x: dx / dist, y: dy / dist } : { x: 1, y: 0 };
      return { a, b, n, depth, points: [{ x: a.x + n.x * (a.r - depth / 2), y: a.y + n.y * (a.r - depth / 2) }] };
    }
    if (a.shape === 'circle' || b.shape === 'circle') {
      const circle = a.shape === 'circle' ? a : b, box = circle === a ? b : a;
      const p = rotate({ x: circle.x - box.x, y: circle.y - box.y }, -box.angle);
      const q = { x: clamp(p.x, -box.w / 2, box.w / 2), y: clamp(p.y, -box.h / 2, box.h / 2) };
      const d = { x: p.x - q.x, y: p.y - q.y }; const len = Math.hypot(d.x, d.y);
      let depth = circle.r - len, localN;
      if (len > 0.0001) localN = { x: d.x / len, y: d.y / len };
      else {
        const dx = box.w / 2 - Math.abs(p.x), dy = box.h / 2 - Math.abs(p.y);
        localN = dx < dy ? { x: Math.sign(p.x) || 1, y: 0 } : { x: 0, y: Math.sign(p.y) || 1 };
        depth = circle.r + Math.min(dx, dy); q.x = p.x + localN.x * Math.min(dx, dy); q.y = p.y + localN.y * Math.min(dx, dy);
      }
      if (depth <= 0) return null;
      let n = rotate(localN, box.angle); const point = rotate(q, box.angle);
      if (circle === a) n = { x: -n.x, y: -n.y };
      return { a, b, n, depth, points: [{ x: point.x + box.x, y: point.y + box.y }] };
    }
    const av = a.vertices(), bv = b.vertices(); let depth = Infinity, n;
    for (const angle of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
      const axis = { x: Math.cos(angle), y: Math.sin(angle) };
      const ap = av.map(p => dot(p, axis)), bp = bv.map(p => dot(p, axis));
      const overlap = Math.min(Math.max(...ap), Math.max(...bp)) - Math.max(Math.min(...ap), Math.min(...bp));
      if (overlap <= 0) return null;
      if (overlap < depth) { depth = overlap; n = axis; }
    }
    if (dot(n, { x: b.x - a.x, y: b.y - a.y }) < 0) n = { x: -n.x, y: -n.y };
    const intersection = polygonIntersection(av, bv); if (!intersection.length) return null;
    const tangent = { x: -n.y, y: n.x };
    intersection.sort((p, q) => dot(p, tangent) - dot(q, tangent));
    const plane = (Math.max(...av.map(p => dot(p, n))) + Math.min(...bv.map(p => dot(p, n)))) / 2;
    const contact = p => { const t = dot(p, tangent); return { x: n.x * plane + tangent.x * t, y: n.y * plane + tangent.y * t }; };
    const points = [contact(intersection[0])];
    if (dot(intersection[intersection.length - 1], tangent) - dot(intersection[0], tangent) > 2) points.push(contact(intersection[intersection.length - 1]));
    return { a, b, n, depth, points };
  }
  function velocity(b, r) { return { x: b.vx - b.omega * r.y, y: b.vy + b.omega * r.x }; }
  function apply(b, impulse, r, sign) { if (!b.invMass) return; b.vx += impulse.x * b.invMass * sign; b.vy += impulse.y * b.invMass * sign; b.omega += cross(r, impulse) * b.invI * sign; }
  function solvePair(m) {
    const { a, b, n } = m, [c, d] = m.constraints;
    const k = (u, v) => a.invMass + b.invMass + cross(u.ra, n) * cross(v.ra, n) * a.invI + cross(u.rb, n) * cross(v.rb, n) * b.invI;
    const vn = c => { const va = velocity(a, c.ra), vb = velocity(b, c.rb); return dot({ x: vb.x - va.x, y: vb.y - va.y }, n); };
    const aa = k(c, c), bb = k(c, d), dd = k(d, d), det = aa * dd - bb * bb;
    if (det < 1e-8) return false;
    const u = c.bounce - vn(c) + aa * c.normal + bb * d.normal;
    const v = d.bounce - vn(d) + bb * c.normal + dd * d.normal;
    let x = (dd * u - bb * v) / det, y = (aa * v - bb * u) / det;
    if (x < 0) { x = 0; y = Math.max(0, v / dd); }
    if (y < 0) { y = 0; x = Math.max(0, u / aa); }
    for (const [point, value] of [[c, x], [d, y]]) {
      const impulse = { x: n.x * (value - point.normal), y: n.y * (value - point.normal) };
      apply(a, impulse, point.ra, -1); apply(b, impulse, point.rb, 1); point.normal = value;
    }
    return true;
  }
  class World {
    constructor() { this.bodies = []; this.gravity = 750; this.contacts = 0; this.drag = null; this.cache = new Map(); }
    add(b) { this.bodies.push(b); return b; }
    pulse(x, y, power = 700) {
      for (const b of this.bodies) { if (b.fixed) continue; const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy); if (d < 240) { const f = (1 - d / 240) * power; b.vx += dx / Math.max(15, d) * f; b.vy += dy / Math.max(15, d) * f - f * 0.25; b.omega += dx * 0.01; } }
    }
    step(dt) {
      for (const b of this.bodies) {
        if (b.fixed) continue;
        if (this.drag?.body === b) {
          const r = rotate(this.drag.local, b.angle), v = velocity(b, r);
          const force = { x: clamp((this.drag.x - b.x - r.x) * 65 - v.x * 13, -6500, 6500) / b.invMass, y: clamp((this.drag.y - b.y - r.y) * 65 - v.y * 13, -6500, 6500) / b.invMass };
          apply(b, { x: force.x * dt, y: force.y * dt }, r, 1);
        }
        b.vy += this.gravity * dt;
        b.vx = clamp(b.vx * 0.9995, -950, 950); b.vy = clamp(b.vy * 0.9995, -950, 950); b.omega = clamp(b.omega * 0.998, -15, 15);
        b.x += b.vx * dt; b.y += b.vy * dt; b.angle += b.omega * dt;
      }
      const manifolds = [];
      for (let i = 0; i < this.bodies.length; i++) for (let j = i + 1; j < this.bodies.length; j++) {
        const a = this.bodies[i], b = this.bodies[j]; if (!a.invMass && !b.invMass) continue;
        const m = collide(a, b); if (m) { m.key = `${i}:${j}`; manifolds.push(m); }
      }
      this.contacts = manifolds.length;
      for (const m of manifolds) m.constraints = m.points.map(p => {
        const ra = { x: p.x - m.a.x, y: p.y - m.a.y }, rb = { x: p.x - m.b.x, y: p.y - m.b.y };
        const va = velocity(m.a, ra), vb = velocity(m.b, rb), vn = dot({ x: vb.x - va.x, y: vb.y - va.y }, m.n);
        return { ra, rb, normal: 0, friction: 0, bounce: vn < -65 ? -vn * Math.min(m.a.bounce, m.b.bounce) : 0 };
      });
      for (const m of manifolds) {
        const cached = this.cache.get(m.key);
        if (cached && dot(cached.n, m.n) > 0.98 && cached.values.length === m.constraints.length) {
          m.constraints.forEach((c, index) => {
            if (Math.hypot(c.ra.x - cached.values[index].ra.x, c.ra.y - cached.values[index].ra.y) > 5) return;
            c.normal = cached.values[index].normal * 0.85; c.friction = cached.values[index].friction * 0.85;
            const impulse = { x: m.n.x * c.normal - m.n.y * c.friction, y: m.n.y * c.normal + m.n.x * c.friction };
            apply(m.a, impulse, c.ra, -1); apply(m.b, impulse, c.rb, 1);
          });
        }
      }
      for (let iteration = 0; iteration < 22; iteration++) for (const m of manifolds) {
        const paired = m.constraints.length === 2 && solvePair(m);
        for (const c of m.constraints) {
        const { a, b, n } = m, { ra, rb } = c;
        const va = velocity(a, ra), vb = velocity(b, rb), relative = { x: vb.x - va.x, y: vb.y - va.y };
        const k = a.invMass + b.invMass + cross(ra, n) ** 2 * a.invI + cross(rb, n) ** 2 * b.invI;
        const old = c.normal; if (!paired) c.normal = Math.max(0, old + (c.bounce - dot(relative, n)) / k);
        const impulse = { x: n.x * (c.normal - old), y: n.y * (c.normal - old) };
        apply(a, impulse, ra, -1); apply(b, impulse, rb, 1);
        const t = { x: -n.y, y: n.x }, at = velocity(a, ra), bt = velocity(b, rb);
        const kt = a.invMass + b.invMass + cross(ra, t) ** 2 * a.invI + cross(rb, t) ** 2 * b.invI;
        const limit = Math.sqrt(a.friction * b.friction) * c.normal;
        const previous = c.friction; c.friction = clamp(previous - dot({ x: bt.x - at.x, y: bt.y - at.y }, t) / kt, -limit, limit);
        const f = { x: t.x * (c.friction - previous), y: t.y * (c.friction - previous) }; apply(a, f, ra, -1); apply(b, f, rb, 1);
      }}
      this.cache = new Map(manifolds.map(m => [m.key, { n: m.n, values: m.constraints }]));
      for (const { a, b, n, depth } of manifolds) {
        const amount = Math.max(0, depth - 0.12) * 0.65 / (a.invMass + b.invMass);
        a.x -= n.x * amount * a.invMass; a.y -= n.y * amount * a.invMass; b.x += n.x * amount * b.invMass; b.y += n.y * amount * b.invMass;
      }
    }
  }
  root.FoundryPhysics = { Body, World, collide, rotate, clamp };
})(globalThis);
