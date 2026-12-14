// Lanternfall — canvas rendering: the ember vale at dusk, unit tokens,
// range washes, particles and banners. All art is drawn in code.

import { COLS, ROWS, TILE } from './data.js';
import { tileChar, stats, unitAt } from './engine.js';

export const W = COLS * TILE;   // 792
export const H = ROWS * TILE;   // 576

const TAU = Math.PI * 2;

// Deterministic per-tile jitter so the vale looks hand-scattered but stable.
function jitter(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function tileBase(ctx, x, y, ch, time) {
  const px = x * TILE, py = y * TILE;
  const checker = (x + y) % 2 === 0;
  if (ch === '~') {
    const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
    g.addColorStop(0, '#1d4e6e'); g.addColorStop(1, '#2a6a94');
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(180,225,255,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const yy = py + 14 + i * 22 + Math.sin(time / 700 + x + i) * 3;
      ctx.beginPath();
      ctx.moveTo(px + 8, yy);
      ctx.quadraticCurveTo(px + TILE / 2, yy - 6, px + TILE - 8, yy);
      ctx.stroke();
    }
    // Drifting lantern reflections.
    const lx = px + 12 + jitter(x, y, 5) * 44, ly = py + 12 + jitter(x, y, 6) * 44;
    const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 16);
    glow.addColorStop(0, 'rgba(255,190,90,0.85)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly, 16, 0, TAU); ctx.fill();
    return;
  }
  const ground = {
    '.': checker ? '#3d5a34' : '#44643a',
    'F': checker ? '#2e4d2c' : '#33552f',
    'H': checker ? '#6b6257' : '#756a5e',
    '=': '#8a7a63',
    'R': checker ? '#5c5a4e' : '#646254',
    '*': '#5e4a3a',
  }[ch] || '#3d5a34';
  ctx.fillStyle = ground; ctx.fillRect(px, py, TILE, TILE);

  if (ch === '.' || ch === 'F') { // grass flecks and ember motes
    ctx.strokeStyle = 'rgba(160,210,130,0.35)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      const gx = px + 6 + jitter(x, y, i) * 60, gy = py + 10 + jitter(x, y, i + 20) * 54;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 6); ctx.stroke();
    }
    if (jitter(x, y, 40) > 0.55) {
      ctx.fillStyle = 'rgba(255,180,80,0.8)';
      ctx.beginPath(); ctx.arc(px + 10 + jitter(x, y, 41) * 52, py + 10 + jitter(x, y, 42) * 52, 2, 0, TAU); ctx.fill();
    }
  }
  if (ch === 'F') { // three pines
    for (let i = 0; i < 3; i++) {
      const tx = px + 16 + i * 20 + jitter(x, y, i + 50) * 8;
      const ty = py + 52 - (i % 2) * 16;
      ctx.fillStyle = '#4a3220'; ctx.fillRect(tx - 2, ty - 8, 4, 10);
      ctx.fillStyle = i % 2 ? '#1f4426' : '#265430';
      for (let layer = 0; layer < 3; layer++) {
        const w = 15 - layer * 4, yy = ty - 6 - layer * 11;
        ctx.beginPath();
        ctx.moveTo(tx - w, yy); ctx.lineTo(tx + w, yy); ctx.lineTo(tx, yy - 15);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  if (ch === 'H') { // crag facets
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 58); ctx.lineTo(px + 34, py + 14); ctx.lineTo(px + 52, py + 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.moveTo(px + 34, py + 14); ctx.lineTo(px + 66, py + 58); ctx.lineTo(px + 52, py + 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.moveTo(px + 27, py + 26); ctx.lineTo(px + 34, py + 14); ctx.lineTo(px + 41, py + 26);
    ctx.lineTo(px + 34, py + 21); ctx.closePath(); ctx.fill();
  }
  if (ch === '=') { // bridge planks and rails
    ctx.fillStyle = '#9a8668'; ctx.fillRect(px, py + 10, TILE, TILE - 20);
    ctx.strokeStyle = 'rgba(60,44,28,0.55)'; ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(px + i * 14.4, py + 10); ctx.lineTo(px + i * 14.4, py + TILE - 10); ctx.stroke();
    }
    ctx.fillStyle = '#6e5638';
    ctx.fillRect(px, py + 6, TILE, 5); ctx.fillRect(px, py + TILE - 11, TILE, 5);
  }
  if (ch === 'R' || ch === '*') { // broken pillars; the shrine burns
    ctx.fillStyle = '#cfc8b4';
    for (const [ox, hgt] of [[12, 34], [52, 24]]) {
      ctx.fillRect(px + ox, py + 58 - hgt, 9, hgt);
      ctx.fillRect(px + ox - 2, py + 54 - hgt, 13, 5);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(px + 26, py + 56, 20, 6);
    if (ch === '*') {
      const fx = px + TILE / 2, fy = py + 40 + Math.sin(time / 180) * 2;
      const glow = ctx.createRadialGradient(fx, fy, 2, fx, fy, 34);
      glow.addColorStop(0, 'rgba(255,170,60,0.95)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(fx, fy, 34, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd94e';
      ctx.beginPath();
      ctx.moveTo(fx, fy - 20); ctx.quadraticCurveTo(fx + 9, fy - 2, fx, fy + 8);
      ctx.quadraticCurveTo(fx - 9, fy - 2, fx, fy - 20); ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(10,16,10,0.22)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawUnit(ctx, state, u, time) {
  const c = stats(u);
  const cx = (u.px + 0.5) * TILE, cy = (u.py + 0.5) * TILE + Math.sin(time / 600 + u.id * 1.7) * 1.6;
  // Ground shadow and side ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 22, 7, 0, 0, TAU); ctx.fill();
  const done = u.side === 'player' && u.acted && state.phase === 'player';
  const grad = ctx.createRadialGradient(cx - 8, cy - 12, 4, cx, cy, 30);
  grad.addColorStop(0, done ? '#8b8b8b' : c.color);
  grad.addColorStop(1, done ? '#555' : c.dark);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, 26, 0, TAU); ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = u.side === 'player' ? '#ffe9a8' : '#ffb0a0';
  if (done) ctx.strokeStyle = '#999';
  ctx.stroke();
  if (u.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${u.flash * 0.75})`;
    ctx.beginPath(); ctx.arc(cx, cy, 26, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#fff8ea';
  ctx.font = '30px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 3;
  ctx.fillText(c.glyph, cx, cy - 3);
  ctx.shadowBlur = 0;
  // Name plate.
  ctx.font = 'bold 11px Georgia, serif';
  const label = u.name;
  const w = ctx.measureText(label).width + 10;
  ctx.fillStyle = 'rgba(16,12,8,0.72)';
  ctx.beginPath(); ctx.roundRect(cx - w / 2, cy + 15, w, 14, 4); ctx.fill();
  ctx.fillStyle = '#ffeecb';
  ctx.fillText(label, cx, cy + 22.5);
  // HP bar.
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(cx - 24, cy - 36, 48, 7);
  ctx.fillStyle = frac > 0.5 ? '#7fd08a' : frac > 0.25 ? '#f2c14e' : '#ff6e5c';
  ctx.fillRect(cx - 23, cy - 35, 46 * frac, 5);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px Georgia, serif';
  ctx.fillText(`${u.hp}`, cx, cy - 32.5);
}

export function draw(ctx, state, view, time) {
  ctx.clearRect(0, 0, W, H);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    tileBase(ctx, x, y, tileChar(x, y), time);
  }
  // Range washes: blue for steps, red for strikes.
  if (view.threat) {
    ctx.fillStyle = 'rgba(255,70,50,0.34)';
    for (const key of view.threat) {
      const [x, y] = key.split(',').map(Number);
      if (view.move?.tiles.has(key)) continue;
      ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  if (view.move) {
    for (const t of view.move.tiles.values()) {
      ctx.fillStyle = 'rgba(90,160,255,0.34)';
      ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = 'rgba(170,210,255,0.8)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(t.x * TILE + 2.5, t.y * TILE + 2.5, TILE - 5, TILE - 5);
    }
  }
  // Hovered path.
  if (view.path?.length) {
    ctx.strokeStyle = 'rgba(255,233,168,0.95)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    const s = view.selected;
    ctx.moveTo((s.x + 0.5) * TILE, (s.y + 0.5) * TILE);
    for (const p of view.path) ctx.lineTo((p.x + 0.5) * TILE, (p.y + 0.5) * TILE);
    ctx.stroke();
  }
  // Target markers.
  for (const t of view.targets || []) {
    const cx = (t.x + 0.5) * TILE, cy = (t.y + 0.5) * TILE;
    const pulse = 30 + Math.sin(time / 160) * 3;
    ctx.strokeStyle = t.side === 'enemy' ? '#ff5340' : '#7fe89a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, pulse, 0, TAU); ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(t.side === 'enemy' ? '⚔' : '✚', cx + 24, cy - 24);
  }
  // Cursor.
  if (state.phase === 'player') {
    const { x, y } = state.cursor;
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
    const px = x * TILE, py = y * TILE, L = 16;
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.moveTo(cx + dx * 3, cy + dy * L); ctx.lineTo(cx + dx * 3, cy + dy * 3); ctx.lineTo(cx + dx * L, cy + dy * 3);
    }
    ctx.stroke();
  }
  // Units, back row first.
  const sorted = [...state.units].filter(u => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, state, u, time);
  // Selected ring on top.
  if (view.selected && !view.selected.dead) {
    const u = view.selected;
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]); ctx.lineDashOffset = -time / 40;
    ctx.beginPath(); ctx.arc((u.px + 0.5) * TILE, (u.py + 0.5) * TILE, 33, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Particles and floating numbers.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc((p.x + 0.5) * TILE + p.vx * p.t * 60, (p.y + 0.5) * TILE + p.vy * p.t * 60, 3.2, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    ctx.font = 'bold 24px Georgia, serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 4;
    const fx = (f.x + 0.5) * TILE, fy = (f.y + 0.5) * TILE - 34 - f.t * 34;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color; ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
  // Dusk vignette.
  const v = ctx.createRadialGradient(W / 2, H / 2, H / 2.4, W / 2, H / 2, W / 1.35);
  v.addColorStop(0, 'rgba(20,10,40,0)'); v.addColorStop(1, 'rgba(16,8,36,0.42)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  // Phase / end banner.
  if (state.banner) {
    const b = state.banner;
    const alpha = b.t === undefined ? 1 : Math.min(1, b.t * 3, Math.max(0, (2.2 - b.t) * 2));
    if (alpha > 0) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(18,12,26,0.78)';
      ctx.fillRect(0, H / 2 - 74, W, 148);
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, H / 2 - 74); ctx.lineTo(W, H / 2 - 74);
      ctx.moveTo(0, H / 2 + 74); ctx.lineTo(W, H / 2 + 74); ctx.stroke();
      ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
      ctx.font = 'bold 44px Georgia, serif';
      ctx.fillText(b.title, W / 2, H / 2 - 8);
      ctx.font = '19px Georgia, serif'; ctx.fillStyle = '#e8ddc8';
      ctx.fillText(b.sub || '', W / 2, H / 2 + 34);
      ctx.globalAlpha = 1;
    }
  }
}

export { unitAt };
