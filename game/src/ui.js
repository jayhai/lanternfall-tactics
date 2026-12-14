// Lanternfall — the sidebar: turn order, unit card, damage forecast and
// the battle log. DOM beside the canvas, refreshed from engine state.

import { INTRO } from './data.js';
import { alive, stats, terrainAt } from './engine.js';

const $ = id => document.getElementById(id);

export function buildSidebar() {
  const introEl = $('intro');
  if (introEl) introEl.innerHTML = INTRO.map(line => `<p>${line}</p>`).join('');
}

function unitRow(state, u, selected) {
  const c = stats(u);
  const frac = Math.max(0, u.hp / u.maxHp) * 100;
  const cls = ['turn-row', u.side, u.dead ? 'dead' : '', u.acted ? 'acted' : '',
    selected?.id === u.id ? 'selected' : ''].join(' ');
  return `<div class="${cls}" data-unit="${u.id}">
    <span class="glyph" style="background:${c.dark};color:${c.color}">${c.glyph}</span>
    <span class="who"><b>${u.name}</b><small>${c.title}</small></span>
    <span class="hpbar"><i style="width:${frac}%"></i></span>
    <span class="hpnum">${u.dead ? '✝' : u.hp}</span>
  </div>`;
}

// The unit card: stats of whoever is selected or hovered.
function unitCardHtml(focus) {
  if (!focus) {
    return '<p class="hint">Select a Lantern Guard unit. Blue tiles are steps, red tiles are strikes.</p>';
  }
  const c = stats(focus), t = terrainAt(focus.x, focus.y);
  const range = c.range[0] === c.range[1] ? `${c.range[0]}` : `${c.range[0]}–${c.range[1]}`;
  const gift = c.guard ? `Guard +${c.guard} to adjacent allies`
    : c.splash ? `Splash ${Math.round(c.splash * 100)}% to neighbours`
    : c.heal ? `Mends an ally for ${c.heal}` : '—';
  return `
      <h3><span style="color:${c.color}">${c.glyph}</span> ${focus.name}
        <small>${c.title} · ${focus.side === 'player' ? 'Lantern Guard' : 'Cindermaw'}</small></h3>
      <div class="stats">
        <span>HP <b>${focus.hp}/${focus.maxHp}</b></span>
        <span>Move <b>${c.move}</b></span>
        <span>Attack <b>${c.atk}</b></span>
        <span>Defence <b>${c.def}</b></span>
        <span>Range <b>${range}</b></span>
        <span>Ground <b>${t.name}${t.def ? ` (+${t.def} def)` : ''}${t.heal ? ` (+${t.heal} HP)` : ''}</b></span>
      </div><p class="gift">${gift}</p>`;
}

function forecastHtml(f) {
  if (!f) return '';
  return `
    <h3>⚔ ${f.attacker.name} → ${f.defender.name}</h3>
    <p>Deals <b class="dmg">${f.dmg}</b>${f.cover ? ` (cover −${f.cover})` : ''}${f.guard ? ` (guard −${f.guard})` : ''}
       ${f.lethal ? '<b class="lethal">— a killing blow</b>' : ''}</p>
    <p>${f.counter ? `Counter for <b class="dmg">${f.counter}</b>` : 'No counter — out of reach'}</p>`;
}

export function refreshSidebar(state, view) {
  const phaseText = state.phase === 'player' ? 'Your move'
    : state.phase === 'enemy' ? 'Cindermaw phase'
    : state.phase === 'won' ? 'Victory' : 'Defeat';
  $('round').textContent = `Round ${state.round}`;
  $('phase').textContent = phaseText;
  $('phase').className = state.phase;
  $('score').textContent =
    `Foes felled ${state.kills}/7 · Guard standing ${alive(state, 'player').length}/4`;

  const order = [...state.units].sort((a, b) =>
    (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
  $('turn-order').innerHTML = order.map(u => unitRow(state, u, view.selected)).join('');

  $('unit-card').innerHTML = unitCardHtml(view.hoverUnit || view.selected);
  $('forecast').innerHTML = forecastHtml(view.forecast);

  $('log').innerHTML = state.log.slice(0, 6)
    .map(e => `<li class="${e.kind}"><span>R${e.round}</span>${e.text}</li>`).join('');

  $('end-turn').disabled = state.phase !== 'player';
  $('wait').disabled = !(state.phase === 'player' && view.selected && !view.selected.acted);
}
