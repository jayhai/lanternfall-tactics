// Lanternfall — the tactics engine: board state, movement, combat, the
// enemy phase and win/lose. Pure rules, no drawing; render.js and ui.js
// read the state this module owns.

import { COLS, ROWS, MAP, TERRAIN, CLASSES, PLAYER_ROSTER, ENEMY_ROSTER } from './data.js';

let nextId = 1;

export function makeUnit(name, cls, side, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, name, cls, side, x, y,
    hp: c.hp, maxHp: c.hp, acted: false, moved: false,
    px: x, py: y, flash: 0, dead: false,
  };
}

export function newGame(seed = 7) {
  nextId = 1;
  const units = [
    ...PLAYER_ROSTER.map(([n, c, x, y]) => makeUnit(n, c, 'player', x, y)),
    ...ENEMY_ROSTER.map(([n, c, x, y]) => makeUnit(n, c, 'enemy', x, y)),
  ];
  return {
    units, round: 1, phase: 'player', // player | enemy | won | lost
    selected: null, cursor: { x: 1, y: 3 },
    log: [], floaters: [], particles: [], banner: null,
    rngState: seed >>> 0 || 1, kills: 0, heals: 0, startedAt: Date.now(),
  };
}

// Small deterministic RNG so a seeded screenshot stages the same battle.
export function roll(state) {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const tileChar = (x, y) => MAP[y][x];
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const unitAt = (state, x, y) => state.units.find(u => !u.dead && u.x === x && u.y === y) || null;
export const alive = (state, side) => state.units.filter(u => !u.dead && u.side === side);
export const stats = u => CLASSES[u.cls];

// A ranged unit standing on a high crag reaches one tile farther.
export function rangeOf(unit, at = unit) {
  const [lo, hi] = stats(unit).range;
  const bonus = hi > 1 && terrainAt(at.x, at.y).high ? 1 : 0;
  return [lo, hi + bonus];
}

export function inRange(attacker, target, from = attacker) {
  const [lo, hi] = rangeOf(attacker, from);
  const d = Math.abs(from.x - target.x) + Math.abs(from.y - target.y);
  return d >= lo && d <= hi;
}

// Dijkstra over terrain costs. Allies may be passed through, foes block,
// and nobody may stop on an occupied tile.
export function moveTiles(state, unit) {
  const budget = stats(unit).move;
  const cost = new Map([[unit.x + ',' + unit.y, 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, c: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.c - b.c);
    const cur = queue.shift();
    if (cur.c > cost.get(cur.x + ',' + cur.y)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const t = terrainAt(x, y);
      if (!t.passable) continue;
      const occ = unitAt(state, x, y);
      if (occ && occ.side !== unit.side) continue;
      const c = cur.c + t.cost;
      if (c > budget) continue;
      const key = x + ',' + y;
      if (c < (cost.get(key) ?? Infinity)) {
        cost.set(key, c);
        prev.set(key, cur.x + ',' + cur.y);
        queue.push({ x, y, c });
      }
    }
  }
  const tiles = new Map();
  for (const [key, c] of cost) {
    const [x, y] = key.split(',').map(Number);
    if (unitAt(state, x, y) && !(x === unit.x && y === unit.y)) continue;
    tiles.set(key, { x, y, cost: c });
  }
  return { tiles, prev };
}

export function pathTo(move, unit, x, y) {
  const path = [];
  let key = x + ',' + y;
  while (key && key !== unit.x + ',' + unit.y) {
    const [px, py] = key.split(',').map(Number);
    path.unshift({ x: px, y: py });
    key = move.prev.get(key);
  }
  return path;
}

// Tiles a unit could strike from any tile it can reach (the red wash), or
// from where it stands once it has moved.
export function threatTiles(state, unit, fromTiles = null) {
  const origins = fromTiles ? [...fromTiles.values()] : [{ x: unit.x, y: unit.y }];
  const out = new Set();
  for (const o of origins) {
    const [lo, hi] = rangeOf(unit, o);
    for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
      const d = Math.abs(o.x - x) + Math.abs(o.y - y);
      if (d >= lo && d <= hi) out.add(x + ',' + y);
    }
  }
  return out;
}

export function targetsFrom(state, unit, from = unit) {
  const foes = alive(state, unit.side === 'player' ? 'enemy' : 'player');
  const hits = foes.filter(f => inRange(unit, f, from));
  const heals = stats(unit).heal
    ? alive(state, unit.side).filter(a => a.id !== unit.id && a.hp < a.maxHp && inRange(unit, a, from))
    : [];
  return { hits, heals };
}

// The strongest guard aura shielding a defender, if any ally stands by.
function guardBonus(state, defender) {
  const guards = alive(state, defender.side)
    .filter(a => a.id !== defender.id && stats(a).guard && dist(a, defender) === 1)
    .map(a => stats(a).guard);
  return guards.length ? Math.max(...guards) : 0;
}

// Damage preview: attack minus defence, terrain cover and a guarding ally.
export function forecast(state, attacker, defender) {
  const cover = terrainAt(defender.x, defender.y).def;
  const guard = guardBonus(state, defender);
  const dmg = Math.max(1, stats(attacker).atk - stats(defender).def - cover - guard);
  const counter = !defender.dead && inRange(defender, attacker)
    ? Math.max(1, stats(defender).atk - stats(attacker).def
        - terrainAt(attacker.x, attacker.y).def - 2)
    : 0;
  return { dmg, counter, cover, guard, lethal: dmg >= defender.hp };
}

function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, t: 0 });
}

function burst(state, x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = roll(state) * Math.PI * 2, sp = 0.6 + roll(state) * 2.2;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2,
      t: 0, life: 0.5 + roll(state) * 0.5, color,
    });
  }
}

export function say(state, text, kind = '') {
  state.log.unshift({ text, kind, round: state.round });
  if (state.log.length > 40) state.log.pop();
}

function hurt(state, unit, dmg, label) {
  unit.hp = Math.max(0, unit.hp - dmg);
  unit.flash = 1;
  addFloater(state, unit.x, unit.y, `-${dmg}`, label === 'crit' ? '#ffd94e' : '#ff7a6e');
  burst(state, unit.x, unit.y, label === 'crit' ? '#ffd94e' : '#ff8a5c', label === 'crit' ? 22 : 12);
  if (unit.hp <= 0 && !unit.dead) {
    unit.dead = true;
    if (unit.side === 'enemy') state.kills++;
    say(state, `${unit.name} the ${stats(unit).title} falls.`, unit.side === 'enemy' ? 'good' : 'bad');
    burst(state, unit.x, unit.y, '#e8e0ff', 26);
  }
}

// One full exchange: the strike, splash onto neighbours, then a counter
// if the defender still stands and can reach back.
export function attack(state, attacker, defender) {
  const f = forecast(state, attacker, defender);
  const crit = roll(state) < 0.12;
  const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  say(state, `${attacker.name} strikes ${defender.name} for ${dmg}${crit ? ' — a telling blow!' : ''}.`,
    attacker.side === 'player' ? 'good' : 'bad');
  hurt(state, defender, dmg, crit ? 'crit' : '');
  const splash = stats(attacker).splash;
  if (splash) {
    for (const other of alive(state, defender.side)) {
      if (other.id !== defender.id && dist(other, defender) === 1) {
        const sd = Math.max(1, Math.round(dmg * splash));
        say(state, `Embers splash onto ${other.name} for ${sd}.`);
        hurt(state, other, sd, '');
      }
    }
  }
  if (!defender.dead && f.counter > 0 && !attacker.dead) {
    say(state, `${defender.name} answers for ${f.counter}.`);
    hurt(state, attacker, f.counter, '');
  }
  attacker.acted = true;
  checkEnd(state);
}

export function healAlly(state, healer, ally) {
  const amount = Math.min(stats(healer).heal, ally.maxHp - ally.hp);
  ally.hp += amount;
  state.heals += amount;
  addFloater(state, ally.x, ally.y, `+${amount}`, '#9fe8a8');
  burst(state, ally.x, ally.y, '#ffe9a8', 16);
  say(state, `${healer.name} mends ${ally.name} for ${amount}.`, 'good');
  healer.acted = true;
}

export function checkEnd(state) {
  if (state.phase === 'won' || state.phase === 'lost') return;
  if (alive(state, 'enemy').length === 0) {
    state.phase = 'won';
    state.banner = { title: 'The shrine still burns', sub: gradeLine(state) };
    say(state, 'Every Cindermaw is driven off. The lanterns hold.', 'good');
  } else if (alive(state, 'player').length === 0) {
    state.phase = 'lost';
    state.banner = { title: 'The lanterns go dark', sub: `The Guard held for ${state.round} rounds. Press R to try again.` };
    say(state, 'The Lantern Guard has fallen.', 'bad');
  }
}

export function gradeLine(state) {
  const standing = alive(state, 'player').length;
  const grade = state.round <= 6 && standing === 4 ? 'S'
    : state.round <= 8 && standing >= 3 ? 'A'
    : state.round <= 11 ? 'B' : 'C';
  return `Victory in ${state.round} rounds · ${standing}/4 of the Guard standing · Grade ${grade}`;
}

// ---- Enemy phase -------------------------------------------------------

// How tempting a target is: raw damage, a kill, and soft high-value prey.
function targetScore(state, unit, foe) {
  const f = forecast(state, unit, foe);
  return f.dmg + (f.lethal ? 30 : 0) + (foe.cls === 'cleric' ? 6 : 0);
}

// Score every reachable tile: prefer ending in range of a soft target,
// value cover, dislike standing where the whole Guard can hit back.
export function bestEnemyMove(state, unit) {
  const { tiles } = moveTiles(state, unit);
  const foes = alive(state, 'player');
  let best = { x: unit.x, y: unit.y, score: -Infinity, target: null };
  for (const tile of tiles.values()) {
    const { hits } = targetsFrom(state, unit, tile);
    let score = terrainAt(tile.x, tile.y).def * 2.2;
    let target = null;
    if (hits.length) {
      target = hits.sort((a, b) => targetScore(state, unit, b) - targetScore(state, unit, a))[0];
      const f = forecast(state, unit, target);
      score += 40 + f.dmg * 2 + (f.lethal ? 60 : 0) - f.counter * 1.4
        + (target.cls === 'cleric' ? 10 : 0) + (target.cls === 'mage' ? 6 : 0);
    } else {
      const nearest = Math.min(...foes.map(f => Math.abs(f.x - tile.x) + Math.abs(f.y - tile.y)));
      score += 20 - nearest * 3;
      if (unit.cls === 'warlord') score -= Math.abs(tile.x - 10) + Math.abs(tile.y - 7); // guards the shrine
    }
    // A whisper of randomness keeps the warband from marching in lockstep.
    score += roll(state) * 0.6;
    if (score > best.score) best = { ...tile, score, target };
  }
  return best;
}

// Returns a list of steps for main.js to animate one at a time:
// {unit, from, moveTo, target} for each foe that acts.
export function planEnemyPhase(state) {
  const steps = [];
  for (const unit of alive(state, 'enemy')) {
    if (state.phase === 'won' || state.phase === 'lost') break;
    const plan = bestEnemyMove(state, unit);
    steps.push({ unit, moveTo: { x: plan.x, y: plan.y }, target: plan.target });
    // Apply at once so the next foe plans against the true board; the
    // animator replays the motion from the recorded start tile.
    steps[steps.length - 1].from = { x: unit.x, y: unit.y };
    unit.x = plan.x; unit.y = plan.y;
    if (plan.target && !plan.target.dead) attack(state, unit, plan.target);
    unit.acted = true;
    checkEnd(state);
  }
  return steps;
}

export function startPlayerRound(state) {
  state.round++;
  state.phase = 'player';
  for (const u of state.units) { u.acted = false; u.moved = false; }
  for (const u of alive(state, 'player')) {
    const heal = terrainAt(u.x, u.y).heal;
    if (heal && u.hp < u.maxHp) {
      const amount = Math.min(heal, u.maxHp - u.hp);
      u.hp += amount;
      addFloater(state, u.x, u.y, `+${amount}`, '#9fe8a8');
      say(state, `${u.name} rests at the ${terrainAt(u.x, u.y).name.toLowerCase()} (+${amount}).`, 'good');
    }
  }
  state.banner = { title: `Round ${state.round}`, sub: 'The Lantern Guard moves.', t: 0 };
}
