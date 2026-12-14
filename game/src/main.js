// Lanternfall — input, the animation loop and screenshot staging.
// Click a Guard unit, click a blue tile to step, click a ringed foe to
// strike (or a ringed ally for Mira to mend). Keyboard mirrors the mouse.

import { TILE } from './data.js';
import {
  alive, attack, bestEnemyMove, checkEnd, forecast, healAlly, moveTiles,
  newGame, pathTo, say, startPlayerRound, targetsFrom, threatTiles, unitAt,
} from './engine.js';
import { draw, W, H } from './render.js';
import { buildSidebar, refreshSidebar } from './ui.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('board');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
let state = newGame(Number(params.get('seed')) || 7);
const view = { selected: null, move: null, threat: null, targets: [], path: null, hoverUnit: null, forecast: null };
let busy = false; // an animation or the enemy phase is running

say(state, 'The Cindermaw warband crosses the bridge. Hold the shrine!', 'bad');
buildSidebar();

function clearSelection() {
  view.selected = null; view.move = null; view.threat = null;
  view.targets = []; view.path = null; view.forecast = null;
  state.selected = null;
}

function select(unit) {
  clearSelection();
  view.selected = unit;
  state.selected = unit;
  state.cursor = { x: unit.x, y: unit.y };
  if (!unit.moved) {
    view.move = moveTiles(state, unit);
    view.threat = threatTiles(state, unit, view.move.tiles);
  } else {
    view.threat = threatTiles(state, unit);
  }
  const { hits, heals } = targetsFrom(state, unit);
  view.targets = unit.moved ? [...hits, ...heals] : [];
  sfx.select();
  refreshSidebar(state, view);
}

function afterAction(unit) {
  clearSelection();
  if (state.phase === 'won') sfx.win();
  if (state.phase === 'lost') sfx.lose();
  refreshSidebar(state, view);
  if (state.phase === 'player' && alive(state, 'player').every(u => u.acted)) {
    setTimeout(endTurn, 650);
  }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// Slide a unit along its path, tile by tile.
async function slide(unit, path) {
  for (const step of path) {
    const sx = unit.px, sy = unit.py, t0 = performance.now();
    await new Promise(done => {
      const tick = now => {
        const k = Math.min(1, (now - t0) / 130);
        unit.px = sx + (step.x - sx) * k;
        unit.py = sy + (step.y - sy) * k;
        if (k < 1) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    });
  }
  unit.px = unit.x; unit.py = unit.y;
}

async function moveSelectedTo(x, y) {
  const unit = view.selected;
  const path = pathTo(view.move, unit, x, y);
  busy = true;
  unit.x = x; unit.y = y; unit.moved = true;
  view.move = null; view.path = null;
  sfx.move();
  await slide(unit, path);
  busy = false;
  if (state.phase !== 'player') return;
  const { hits, heals } = targetsFrom(state, unit);
  view.targets = [...hits, ...heals];
  view.threat = threatTiles(state, unit);
  if (!view.targets.length) {
    unit.acted = true;
    say(state, `${unit.name} holds position.`);
    afterAction(unit);
  } else {
    say(state, `${unit.name} can strike — click a ringed target, or Wait.`);
    refreshSidebar(state, view);
  }
}

function strike(target) {
  const unit = view.selected;
  if (target.side === 'player') { healAlly(state, unit, target); sfx.heal(); }
  else { attack(state, unit, target); sfx.strike(); }
  afterAction(unit);
}

async function endTurn() {
  if (state.phase !== 'player' || busy) return;
  clearSelection();
  state.phase = 'enemy';
  state.banner = { title: 'Cindermaw phase', sub: 'The warband advances…', t: 0 };
  sfx.phase();
  refreshSidebar(state, view);
  busy = true;
  await sleep(1050);
  for (const foe of alive(state, 'enemy')) {
    if (state.phase === 'won' || state.phase === 'lost') break;
    const plan = bestEnemyMove(state, foe);
    const { tiles, prev } = moveTiles(state, foe);
    const path = pathTo({ tiles, prev }, foe, plan.x, plan.y);
    foe.x = plan.x; foe.y = plan.y;
    if (path.length) { sfx.move(); await slide(foe, path); }
    if (plan.target && !plan.target.dead) {
      attack(state, foe, plan.target);
      sfx.strike();
      refreshSidebar(state, view);
      await sleep(620);
    }
    foe.acted = true;
    checkEnd(state);
  }
  busy = false;
  if (state.phase === 'won') { sfx.win(); refreshSidebar(state, view); return; }
  if (state.phase === 'lost') { sfx.lose(); refreshSidebar(state, view); return; }
  startPlayerRound(state);
  sfx.phase();
  refreshSidebar(state, view);
}

function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: Math.floor((e.clientX - r.left) / r.width * (W / TILE)),
    y: Math.floor((e.clientY - r.top) / r.height * (H / TILE)),
  };
}

canvas.addEventListener('mousemove', e => {
  if (busy) return;
  const { x, y } = tileFromEvent(e);
  state.cursor = { x, y };
  view.hoverUnit = unitAt(state, x, y);
  view.path = null; view.forecast = null;
  const sel = view.selected;
  if (sel && view.move?.tiles.has(x + ',' + y) && !(x === sel.x && y === sel.y)) {
    view.path = pathTo(view.move, sel, x, y);
  }
  if (sel && view.targets.some(t => t.x === x && t.y === y) && view.hoverUnit?.side === 'enemy') {
    view.forecast = { attacker: sel, defender: view.hoverUnit, ...forecast(state, sel, view.hoverUnit) };
  }
  refreshSidebar(state, view);
});

canvas.addEventListener('click', e => {
  if (busy || state.phase !== 'player') return;
  const { x, y } = tileFromEvent(e);
  state.cursor = { x, y };
  const clicked = unitAt(state, x, y);
  const sel = view.selected;
  if (sel && view.targets.some(t => t.x === x && t.y === y)) { strike(clicked); return; }
  if (sel && view.move?.tiles.has(x + ',' + y)) {
    if (x === sel.x && y === sel.y) { // stay and strike from here
      sel.moved = true;
      const { hits, heals } = targetsFrom(state, sel);
      view.targets = [...hits, ...heals];
      view.move = null; view.threat = threatTiles(state, sel);
      if (!view.targets.length) { sel.acted = true; afterAction(sel); }
      else refreshSidebar(state, view);
    } else moveSelectedTo(x, y);
    return;
  }
  if (clicked?.side === 'player' && !clicked.acted) select(clicked);
  else if (clicked?.side === 'enemy') { // inspect a foe's reach
    clearSelection();
    view.hoverUnit = clicked;
    view.threat = threatTiles(state, clicked, moveTiles(state, clicked).tiles);
    refreshSidebar(state, view);
  } else { clearSelection(); refreshSidebar(state, view); }
});

canvas.addEventListener('contextmenu', e => {
  e.preventDefault();
  if (!busy) { clearSelection(); refreshSidebar(state, view); }
});

document.getElementById('end-turn').addEventListener('click', endTurn);
document.getElementById('wait').addEventListener('click', () => {
  const unit = view.selected;
  if (!unit || busy) return;
  unit.acted = true;
  say(state, `${unit.name} waits, lantern raised.`);
  afterAction(unit);
});
document.getElementById('restart').addEventListener('click', () => {
  if (busy) return;
  state = newGame(Number(params.get('seed')) || 7);
  clearSelection();
  say(state, 'A new dusk. The warband crosses again.', 'bad');
  refreshSidebar(state, view);
});
document.getElementById('mute').addEventListener('click', e => {
  e.target.textContent = toggleMute() ? '🔇 Sound off' : '🔊 Sound on';
});
document.getElementById('turn-order').addEventListener('click', e => {
  const row = e.target.closest('[data-unit]');
  if (!row || busy || state.phase !== 'player') return;
  const unit = state.units.find(u => u.id === Number(row.dataset.unit));
  if (unit?.side === 'player' && !unit.acted && !unit.dead) select(unit);
});

window.addEventListener('keydown', e => {
  if (busy) return;
  const cur = state.cursor;
  if (e.key === 'ArrowLeft') cur.x = Math.max(0, cur.x - 1);
  else if (e.key === 'ArrowRight') cur.x = Math.min(W / TILE - 1, cur.x + 1);
  else if (e.key === 'ArrowUp') cur.y = Math.max(0, cur.y - 1);
  else if (e.key === 'ArrowDown') cur.y = Math.min(H / TILE - 1, cur.y + 1);
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent('click', {
      clientX: r.left + (cur.x + 0.5) / (W / TILE) * r.width,
      clientY: r.top + (cur.y + 0.5) / (H / TILE) * r.height,
    }));
  }
  else if (e.key === 'Escape') { clearSelection(); refreshSidebar(state, view); }
  else if (e.key === 'e' || e.key === 'E') endTurn();
  else if (e.key === 'Tab') {
    e.preventDefault();
    const ready = alive(state, 'player').filter(u => !u.acted);
    if (ready.length) select(ready[(ready.indexOf(view.selected) + 1) % ready.length]);
  }
  else if (e.key === 'r' || e.key === 'R') document.getElementById('restart').click();
  view.hoverUnit = unitAt(state, cur.x, cur.y);
});

// ---- Screenshot staging: real engine states, posed for the camera ------
function place(name, x, y, hp) {
  const u = state.units.find(u => u.name === name);
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

function stage(shot) {
  state.log = [];
  if (shot === 'deploy') {
    say(state, 'The Cindermaw warband crosses the bridge. Hold the shrine!', 'bad');
    select(state.units.find(u => u.name === 'Bram'));
  } else if (shot === 'battle') {
    state.round = 3;
    place('Bram', 5, 3, 27); place('Sella', 4, 2, 24);
    place('Ivo', 4, 5, 18); place('Mira', 3, 4, 25);
    place('Ghor', 7, 3, 19); place('Tusk', 7, 4, 30);
    place('Skrit', 8, 2, 12); place('Vess', 8, 5, 21);
    place('Pell', 9, 3, 19); place('Morvain', 9, 6, 23);
    place('Kazghar', 10, 7, 42);
    say(state, 'Bram strikes Ghor for 6.', 'good');
    say(state, 'Sella can strike — click a ringed target, or Wait.');
    const sella = select(state.units.find(u => u.name === 'Sella')) || view.selected;
    view.hoverUnit = state.units.find(u => u.name === 'Ghor');
    view.forecast = { attacker: sella, defender: view.hoverUnit, ...forecast(state, sella, view.hoverUnit) };
  } else if (shot === 'aoe') {
    state.round = 4;
    place('Bram', 7, 3, 22); place('Sella', 5, 1, 24);
    place('Ivo', 7, 5, 22); place('Mira', 6, 3, 19);
    place('Ghor', 8, 4, 14); place('Tusk', 8, 5, 17);
    place('Skrit', 8, 6, 9); place('Vess', 9, 5, 21);
    place('Pell', 9, 3, 19); place('Morvain', 9, 6, 15);
    place('Kazghar', 10, 7, 35);
    say(state, 'The warband bunches at the bridgehead — Ivo smiles.', 'good');
    const ivo = state.units.find(u => u.name === 'Ivo');
    ivo.moved = true;
    select(ivo);
    view.hoverUnit = state.units.find(u => u.name === 'Tusk');
    view.forecast = { attacker: ivo, defender: view.hoverUnit, ...forecast(state, ivo, view.hoverUnit) };
  } else if (shot === 'victory') {
    state.round = 6;
    place('Bram', 9, 6, 18); place('Sella', 8, 5, 24);
    place('Ivo', 8, 7, 12); place('Mira', 9, 7, 25);
    for (const foe of alive(state, 'enemy')) { foe.dead = true; foe.hp = 0; }
    state.kills = 7;
    say(state, 'Kazghar the Ember Warlord falls.', 'good');
    checkEnd(state);
  }
  refreshSidebar(state, view);
}

if (params.get('shot')) stage(params.get('shot'));
else refreshSidebar(state, view);

// ---- Animation loop ------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const u of state.units) u.flash = Math.max(0, u.flash - dt * 2.4);
  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter(f => f.t < 1.15);
  for (const p of state.particles) { p.t += dt; p.vy += dt * 2.4; }
  state.particles = state.particles.filter(p => p.t < p.life);
  if (state.banner && state.banner.t !== undefined) {
    state.banner.t += dt;
    if (state.banner.t > 2.2 && state.phase !== 'won' && state.phase !== 'lost') state.banner = null;
  }
  draw(ctx, state, view, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
