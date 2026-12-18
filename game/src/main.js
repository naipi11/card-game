// main.js — screens and interaction for The Last Cartographer: title, the
// 30-voyage map, the 240-card codex, the duel table (hand, boards, captains,
// Ink, intent, ship's log), victory rewards and endings. Engine rules live in
// engine.js; every picture comes from art.js; every sound from audio.js.
import {
  CARDS, CAPTAINS, VOYAGES, ENDINGS, SCHOOLS, COUNTS, RARITY_COLORS,
  cardById, schoolById, captainDeck, starterDeck, rngFrom, hashStr,
} from './data.js';
import {
  newBattle, setEnemyDeck, startBattle, playCard, attack, legalTargets,
  canPlay, cardCost, endTurn, enemyIntent, makeVessel,
} from './engine.js';
import { cardArt, captainPortrait, playerPortrait, compassRose, cardBack, contourTexture } from './art.js';
import { sfx } from './audio.js';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ---------- save ----------
const SAVE_KEY = 'last-cartographer-v1';
function freshSave() {
  const deck = starterDeck();
  return {
    cleared: {}, owned: [...new Set(deck)], deck,
    dailyWins: 0, endlessBest: 0, endings: [], wins: 0, lastDaily: '',
  };
}
let save = freshSave();
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = { ...freshSave(), ...JSON.parse(raw) };
} catch { /* private mode: play unsaved */ }
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* unsaved */ }
}

// ---------- stage scaling ----------
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  $('#stage').style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);

// ---------- shared fragments ----------
const countsChips = () =>
  `<span class="chip"><b>${COUNTS.cards}</b> cards</span>`
  + `<span class="chip"><b>${COUNTS.voyages}</b> voyages</span>`
  + `<span class="chip"><b>${COUNTS.captains}</b> rival captains</span>`
  + `<span class="chip"><b>${COUNTS.endings}</b> endings</span>`;

function cardHTML(card, { mini = false, owned = null, extraClass = '', keyHint = null } = {}) {
  const s = schoolById[card.school];
  const stats = card.type === 'Vessel'
    ? `<span class="stat-badge stat-atk" title="Attack">⚔ ${card.atk}</span>`
      + `<span class="stat-badge stat-hp" title="Hull">♥ ${card.hp}</span>`
    : `<span class="stat-badge" style="background:${s.deep}">${s.glyph} ${s.name}</span><span></span>`;
  return `<div class="card ${mini ? 'mini' : ''} ${extraClass}" data-card="${card.id}"
    style="--school:${s.color};--deep:${s.deep};--rarity:${RARITY_COLORS[card.rarity]}"
    title="${esc(card.name)} — ${esc(card.text)}">
    <div class="c-band"><span class="c-cost">${card.cost}</span><span class="c-name">${esc(card.name)}</span><span class="c-glyph">${s.glyph}</span></div>
    <div class="c-art">${cardArt(card)}</div>
    <div class="c-type"><span>${s.name} ${card.type}</span><span class="c-rarity">${card.rarity}</span></div>
    <div class="c-text">${esc(card.text)}</div>
    <div class="c-stats">${stats}</div>
    ${owned !== null ? `<span class="c-owned">${owned ? '★ owned' : 'not charted'}</span>` : ''}
    ${keyHint !== null ? `<span class="key-hint">${keyHint}</span>` : ''}
  </div>`;
}

function vesselHTML(v, who) {
  const card = cardById[v.cardId];
  const s = schoolById[v.school];
  const classes = ['card', 'vessel'];
  if (who === 'player' && v.ready && v.atk > 0 && battle && battle.state.active === 'player' && !battle.busy) classes.push('ready');
  if (who === 'player' && !v.ready) classes.push('exhausted');
  if (battle && battle.selected === v.uid) classes.push('selected');
  if (who === 'enemy' && battle && battle.selected !== null
      && legalTargets(battle.state, 'player').includes(v.uid)) classes.push('targetable');
  if (battle && battle.lastSummon === v.uid) classes.push('anim-summon');
  const kw = v.guard ? 'Guard' : v.swift ? 'Swift' : '';
  return `<div class="${classes.join(' ')}" data-vessel="${v.uid}" data-who="${who}"
    style="--school:${s.color};--deep:${s.deep};--rarity:${RARITY_COLORS[v.rarity]}"
    title="${esc(v.name)} — ${esc(card.text)}">
    <div class="c-band"><span class="c-cost">${v.cost}</span><span class="c-name">${esc(v.name)}</span><span class="c-glyph">${s.glyph}</span></div>
    <div class="c-art">${cardArt(card)}</div>
    <div class="c-type"><span>${s.name} Vessel</span><span class="c-kw">${kw || v.rarity}</span></div>
    <div class="c-text">${esc(card.text)}</div>
    <div class="c-stats">
      <span class="stat-badge stat-atk">⚔ ${v.atk}</span>
      <span class="stat-badge stat-hp ${v.hp < v.maxHp ? 'hurt' : ''}">♥ ${v.hp}</span>
    </div>
  </div>`;
}

function showScreen(name) {
  for (const id of ['title', 'map', 'codex', 'battle', 'result']) {
    $(`#screen-${id}`).classList.toggle('hidden', id !== name);
  }
}

// ---------- title ----------
function renderTitle() {
  $('#title-compass').innerHTML = compassRose(168);
  $('#title-counts').innerHTML = [
    [COUNTS.cards, 'Cards to chart'], [COUNTS.voyages, 'Voyages'],
    [COUNTS.captains, 'Rival captains'], [COUNTS.endings, 'Endings'],
  ].map(([n, l]) => `<div class="count-big"><div class="n">${n}</div><div class="l">${l}</div></div>`).join('');
  $('#captain-strip').innerHTML = CAPTAINS.map((c) =>
    `<figure><div class="port">${captainPortrait(c, 82)}</div><figcaption>${esc(c.name)}<br>${esc(c.title)}</figcaption></figure>`).join('');
  const cleared = Object.keys(save.cleared).length;
  $('#btn-campaign').innerHTML = cleared
    ? `⚓&ensp;Campaign — ${cleared}/30 Voyages Charted`
    : '⚓&ensp;Campaign — 30 Voyages';
}

// ---------- voyage map ----------
function renderMap() {
  $('#map-counts').innerHTML = countsChips();
  const cleared = Object.keys(save.cleared).length;
  const stars = Object.values(save.cleared).reduce((a, b) => a + b, 0);
  $('#map-progress').textContent =
    `${cleared} of 30 voyages charted · ${stars}/90 stars · your deck holds ${save.deck.length} cards · ${save.owned.length}/240 cards owned`;
  const unlocked = Math.min(30, cleared + 1 + (cleared === 30 ? 0 : 0));
  let html = '';
  let lastSea = '';
  for (const v of VOYAGES) {
    if (v.sea !== lastSea) {
      lastSea = v.sea;
      html += `<div class="sea-band"><h3>${esc(v.sea)}</h3><span>${esc(v.weather)} — ${esc(v.weatherText)}</span></div>`;
    }
    const cap = CAPTAINS[v.captain];
    const got = save.cleared[v.n] || 0;
    const open = v.n <= Math.max(unlocked, ...Object.keys(save.cleared).map(Number), 1) || got > 0;
    html += `<button class="voyage ${got ? 'cleared' : ''}" data-voyage="${v.n}" ${open ? '' : 'disabled'}>
      <div class="v-top"><span class="v-n">VOYAGE ${v.n}/30</span>
      <span class="v-stars">${'★'.repeat(got)}<span class="off">${'★'.repeat(3 - got)}</span></span></div>
      <div class="v-name">${esc(v.name)}</div>
      <div class="v-cap">${esc(cap.name)} · ${esc(cap.title)}</div>
      <div class="v-meta"><span>♥ ${cap.hp + v.hpBonus} Hull</span><span>${schoolById[cap.school].glyph} ${schoolById[cap.school].name} school</span></div>
    </button>`;
  }
  $('#voyage-grid').innerHTML = html;
  for (const btn of document.querySelectorAll('[data-voyage]')) {
    btn.addEventListener('click', () => { sfx.bell(); startVoyage(Number(btn.dataset.voyage)); });
  }
}

// ---------- codex ----------
let codexTab = 'all';
function renderCodex() {
  $('#codex-counts').innerHTML = countsChips();
  $('#codex-progress').textContent =
    `${save.owned.length} of 240 cards charted · 6 schools × 40 cards · win voyages to claim new cards for your ${save.deck.length}-card deck`;
  $('#codex-tabs').innerHTML = [{ id: 'all', name: 'All 240', glyph: '✦' }, ...SCHOOLS]
    .map((s) => `<button class="codex-tab ${codexTab === s.id ? 'on' : ''}" data-tab="${s.id}">${s.glyph} ${s.name}${s.id === 'all' ? '' : ' · 40'}</button>`).join('');
  for (const btn of document.querySelectorAll('[data-tab]')) {
    btn.addEventListener('click', () => { codexTab = btn.dataset.tab; renderCodex(); });
  }
  const list = codexTab === 'all'
    ? [...CARDS].sort((a, b) => (Number(a.id.split('-')[1]) - Number(b.id.split('-')[1]))
        || (SCHOOLS.findIndex((s) => s.id === a.school) - SCHOOLS.findIndex((s) => s.id === b.school)))
    : CARDS.filter((c) => c.school === codexTab);
  $('#codex-grid').innerHTML = list.map((c) =>
    cardHTML(c, { mini: true, owned: save.owned.includes(c.id), extraClass: save.owned.includes(c.id) ? '' : 'unowned' })).join('');
  $('#codex-endings').innerHTML = ENDINGS.map((e) => {
    const earned = save.endings.includes(e.name);
    return `<div class="ending-card ${earned ? 'earned' : ''}"><h4>${earned ? '★ ' : ''}${esc(e.name)}</h4>
      <p class="need">${esc(e.need)}</p><p>${esc(e.text)}</p></div>`;
  }).join('');
}

// ---------- battle ----------
let battle = null; // { state, mode, voyage, wave, selected, busy, lastSummon, rewardChoices }

function startBattleCommon({ mode, captainIdx, hpBonus, weather, seed, label, wave = 0, playerHp = null }) {
  const state = newBattle({
    playerDeck: save.deck, captainIdx, hpBonus, weather, seed, endlessWave: wave,
  });
  const tier = mode === 'campaign' ? VOYAGES[battle?.voyage - 1]?.deckTier ?? 2 : Math.min(7, 2 + wave);
  setEnemyDeck(state, captainDeck(captainIdx, tier, seed ^ 0x9e37));
  if (playerHp !== null) { state.player.hp = playerHp; }
  battle = { state, mode, captainIdx, label, wave, selected: null, busy: false, lastSummon: null, rewardChoices: null, voyage: battle?.voyage ?? null };
  startBattle(state);
  showScreen('battle');
  $('#battle-counts').innerHTML = countsChips();
  $('#battle-voyage').textContent = label;
  renderBattle();
  banner(`${CAPTAINS[captainIdx].name}`, `${CAPTAINS[captainIdx].title} · ${weather}`, 1400);
}

function startVoyage(n) {
  const v = VOYAGES[n - 1];
  battle = { voyage: n };
  startBattleCommon({
    mode: 'campaign', captainIdx: v.captain, hpBonus: v.hpBonus, weather: v.weather,
    seed: hashStr(`voyage-${n}-${save.wins}`),
    label: `Voyage ${n}/30 · ${v.name} · ${v.sea}`,
  });
  battle.voyage = n;
}

function startDaily() {
  const today = new Date().toISOString().slice(0, 10);
  const seed = hashStr(`daily-${today}`);
  const rng = rngFrom(seed);
  const captainIdx = Math.floor(rng() * 12);
  const weather = ['Calm Ink', 'Ashfall', 'Trade Winds', 'Heavy Swell', 'Starfall'][Math.floor(rng() * 5)];
  battle = { voyage: null };
  startBattleCommon({
    mode: 'daily', captainIdx, hpBonus: 8, weather, seed,
    label: `Daily Chart · ${today} · ${weather}`,
  });
}

function startEndless(wave = 1, playerHp = null) {
  const captainIdx = (wave * 5 + 3) % 12;
  const weather = ['Calm Ink', 'Ashfall', 'Trade Winds', 'Heavy Swell', 'Starfall'][wave % 5];
  battle = { voyage: null };
  startBattleCommon({
    mode: 'endless', captainIdx, hpBonus: wave * 4, weather,
    seed: hashStr(`endless-${wave}-${save.wins}`), wave,
    label: `Endless Abyss · Wave ${wave} · ${weather}`, playerHp,
  });
}

function banner(title, sub = '', ms = 1500) {
  const el = $('#battle-banner');
  el.innerHTML = `${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ''}`;
  el.classList.remove('hidden');
  clearTimeout(banner.timer);
  banner.timer = setTimeout(() => el.classList.add('hidden'), ms);
}

function floater(text, x, y, cls = '') {
  const el = document.createElement('div');
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  $('#floaters').appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

function renderBattle() {
  if (!battle) return;
  const { state } = battle;
  const cap = CAPTAINS[state.captainIdx];
  const e = state.enemy, p = state.player;

  $('#enemy-panel').innerHTML = `
    <div class="port">${captainPortrait(cap, 118)}</div>
    <h3>${esc(cap.name)}</h3>
    <div class="e-title">${esc(cap.title)} · ${schoolById[cap.school].glyph} ${schoolById[cap.school].name}</div>
    <div class="hp-row"><span class="hp-big">♥ ${Math.max(0, e.hp)}<small>/${e.maxHp}</small></span>
    ${e.shield ? `<span class="shield-badge">⛨ ${e.shield}</span>` : ''}</div>
    <div class="hp-bar"><i style="width:${Math.max(0, (e.hp / e.maxHp) * 100)}%"></i></div>
    <div class="skill-box"><b>${esc(cap.skill)}</b> — ${esc(cap.skillText)}</div>
    <div class="intent">⚠ ${esc(enemyIntent(state))}</div>
    <div class="enemy-hand">${e.hand.map(() => `<span class="back">${cardBack(34, 48)}</span>`).join('') || '<span class="pile-line">no cards in hand</span>'}</div>
    <div class="pile-line"><span>Deck <b>${e.deck.length}</b></span><span>Discard <b>${e.discard.length}</b></span><span>Hand <b>${e.hand.length}</b></span></div>`;
  $('#enemy-panel').style.cursor = battle.selected !== null
    && legalTargets(state, 'player').includes('captain') ? 'crosshair' : 'default';
  $('#enemy-panel').style.boxShadow = battle.selected !== null
    && legalTargets(state, 'player').includes('captain') ? '0 0 0 3px var(--danger), 0 0 26px rgba(232,93,74,.7)' : 'none';

  $('#enemy-board').innerHTML = e.board.length
    ? e.board.map((v) => vesselHTML(v, 'enemy')).join('')
    : '<div class="board-empty">— the rival fleet has not launched —</div>';
  $('#player-board').innerHTML = p.board.length
    ? p.board.map((v) => vesselHTML(v, 'player')).join('')
    : '<div class="board-empty">— your fleet awaits orders: play a Vessel —</div>';
  $('#field-divider').textContent =
    `Turn ${state.turn} · ${state.weather} · ${state.active === 'player' ? 'your move' : `${cap.name} is plotting`}`;

  $('#battle-log').innerHTML = state.log.slice(-26)
    .map((l) => `<p class="${l.kind}">${esc(l.text)}</p>`).join('');
  $('#battle-log').scrollTop = $('#battle-log').scrollHeight;
  $('#pile-counts').innerHTML =
    `Your deck <b>${p.deck.length}</b> cards<br>Discard <b>${p.discard.length}</b> · Hand <b>${p.hand.length}/8</b><br>`
    + `Collection <b>${save.owned.length}/240</b> cards<br>Endings <b>${save.endings.length}/6</b> earned`;

  $('#player-panel').innerHTML = `
    <div class="p-head"><div class="port">${playerPortrait(54)}</div>
      <div><h3>You — the Last Cartographer</h3><div class="p-sub">${save.deck.length}-card deck · ${Object.keys(save.cleared).length}/30 voyages charted</div></div></div>
    <div class="hp-row"><span class="hp-big">♥ ${Math.max(0, p.hp)}<small>/${p.maxHp}</small></span>
    ${p.shield ? `<span class="shield-badge">⛨ ${p.shield}</span>` : ''}</div>
    <div class="hp-bar player"><i style="width:${Math.max(0, (p.hp / p.maxHp) * 100)}%"></i></div>`;

  const n = p.hand.length;
  $('#hand').innerHTML = p.hand.map((id, i) => {
    const card = cardById[id];
    const playable = canPlay(state, 'player', i) && !battle.busy;
    const rot = n > 1 ? (i - (n - 1) / 2) * 2.6 : 0;
    const lift = n > 1 ? Math.abs(i - (n - 1) / 2) * 5 : 0;
    return `<div data-hand="${i}" style="transform: rotate(${rot}deg) translateY(${lift}px); z-index:${i}">
      ${cardHTML(card, { extraClass: playable ? 'playable anim-deal' : 'unplayable', keyHint: i + 1 })}</div>`;
  }).join('') || '<div class="board-empty">hand empty — end the turn to draw</div>';

  $('#ink-orbs').innerHTML = Array.from({ length: p.inkMax }, (_, i) =>
    `<span class="orb ${i < p.ink ? '' : 'spent'}"></span>`).join('')
    + `<div style="width:100%;text-align:center;color:var(--muted);font-size:13px">Ink ${p.ink}/${p.inkMax}</div>`;
  $('#btn-end-turn').disabled = battle.busy || state.active !== 'player' || !!state.over;
  $('#turn-label').textContent = state.over ? 'duel decided'
    : battle.busy ? `${cap.name} is moving…`
    : battle.selected !== null ? 'choose a target (Esc cancels)'
    : 'play cards, then attack';

  // wire clicks
  for (const el of document.querySelectorAll('[data-hand]')) {
    el.addEventListener('click', () => playFromHand(Number(el.dataset.hand)));
  }
  for (const el of document.querySelectorAll('[data-vessel]')) {
    el.addEventListener('click', () => vesselClicked(Number(el.dataset.vessel), el.dataset.who));
  }
  battle.lastSummon = null;
}

function snapshot() {
  const { state } = battle;
  return { pHp: state.player.hp, eHp: state.enemy.hp, pShield: state.player.shield, eShield: state.enemy.shield };
}
function showDiffs(before) {
  const { state } = battle;
  const dE = state.enemy.hp - before.eHp;
  const dP = state.player.hp - before.pHp;
  if (dE < 0) floater(`${dE} ♥`, 150, 300, '');
  if (dE > 0) floater(`+${dE} ♥`, 150, 300, 'good');
  if (dP < 0) floater(`${dP} ♥`, 150, 560, '');
  if (dP > 0) floater(`+${dP} ♥`, 150, 560, 'good');
  if (state.enemy.shield > before.eShield) floater(`⛨ +${state.enemy.shield - before.eShield}`, 150, 345, 'info');
  if (state.player.shield > before.pShield) floater(`⛨ +${state.player.shield - before.pShield}`, 150, 605, 'info');
}

function playFromHand(i) {
  if (!battle || battle.busy) return;
  const { state } = battle;
  if (!canPlay(state, 'player', i)) { sfx.error(); return; }
  const before = snapshot();
  const card = playCard(state, 'player', i);
  if (!card) return;
  if (card.type === 'Vessel') {
    battle.lastSummon = state.player.board[state.player.board.length - 1]?.uid;
    sfx.summon();
  } else if (['heal', 'mendAll', 'drain'].includes(card.fx)) sfx.heal();
  else if (card.fx === 'shield') sfx.shield();
  else sfx.play();
  battle.selected = null;
  renderBattle();
  showDiffs(before);
  maybeFinish();
}

function vesselClicked(uid, who) {
  if (!battle || battle.busy) return;
  const { state } = battle;
  if (state.active !== 'player' || state.over) return;
  if (who === 'player') {
    const v = state.player.board.find((x) => x.uid === uid);
    if (v && v.ready && v.atk > 0) {
      battle.selected = battle.selected === uid ? null : uid;
      sfx.draw();
      renderBattle();
    }
    return;
  }
  if (battle.selected !== null) doAttack(battle.selected, uid);
}

function doAttack(attackerUid, target) {
  const { state } = battle;
  const before = snapshot();
  if (!attack(state, 'player', attackerUid, target)) { sfx.error(); return; }
  sfx.attack();
  battle.selected = null;
  renderBattle();
  showDiffs(before);
  if (target === 'captain') $('#enemy-panel').classList.add('anim-shake');
  setTimeout(() => $('#enemy-panel').classList.remove('anim-shake'), 360);
  maybeFinish();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function playerEndTurn() {
  if (!battle || battle.busy || battle.state.active !== 'player' || battle.state.over) return;
  battle.busy = true;
  battle.selected = null;
  const { state } = battle;
  endTurn(state, 'player');
  renderBattle();
  await sleep(650);
  // rival plays its hand, most expensive first — same brain as engine.runEnemyTurn,
  // stepped here so each card lands with weight.
  let guard = 0;
  while (!state.over && guard++ < 12) {
    const options = state.enemy.hand
      .map((id, i) => ({ i, card: cardById[id] }))
      .filter(({ i }) => canPlay(state, 'enemy', i))
      .sort((a, b) => (b.card.cost - a.card.cost) || (a.card.type === 'Vessel' ? -1 : 1));
    if (!options.length) break;
    const before = snapshot();
    const card = playCard(state, 'enemy', options[0].i);
    if (card?.type === 'Vessel') {
      battle.lastSummon = state.enemy.board[state.enemy.board.length - 1]?.uid;
      sfx.summon();
    } else sfx.play();
    renderBattle();
    showDiffs(before);
    await sleep(620);
  }
  for (const v of [...state.enemy.board]) {
    if (state.over) break;
    if (!v.ready || v.atk <= 0) continue;
    const targets = legalTargets(state, 'enemy');
    const killable = state.player.board
      .filter((p) => targets.includes(p.uid) && p.hp <= v.atk)
      .sort((a, b) => b.atk - a.atk)[0];
    const bigThreat = state.player.board
      .filter((p) => targets.includes(p.uid) && p.atk >= 5)
      .sort((a, b) => b.atk - a.atk)[0];
    const before = snapshot();
    if (killable) attack(state, 'enemy', v.uid, killable.uid);
    else if (bigThreat && state.player.hp > 12) attack(state, 'enemy', v.uid, bigThreat.uid);
    else if (targets.includes('captain')) attack(state, 'enemy', v.uid, 'captain');
    else attack(state, 'enemy', v.uid, targets[0]);
    sfx.attack();
    renderBattle();
    showDiffs(before);
    await sleep(560);
  }
  if (!state.over) {
    endTurn(state, 'enemy');
    sfx.turn();
    banner(`Turn ${state.turn}`, `Ink refilled to ${state.player.inkMax} · ${enemyIntent(state)}`, 1100);
  }
  battle.busy = false;
  renderBattle();
  maybeFinish();
}

function maybeFinish() {
  if (!battle || !battle.state.over || battle.finishing) return;
  battle.finishing = true;
  const won = battle.state.over === 'player';
  setTimeout(() => (won ? showVictory() : showDefeat()), 900);
}

// ---------- endings ----------
function checkEndings() {
  const earned = [];
  const grant = (name) => {
    if (!save.endings.includes(name)) { save.endings.push(name); earned.push(name); }
  };
  if (Object.keys(save.cleared).length >= 30) grant('The Chart Completed');
  if (SCHOOLS.every((s) => save.owned.filter((id) => cardById[id].school === s.id).length >= 40)) grant('Keeper of Six Schools');
  if (save.dailyWins >= 7) grant('The Daily Mariner');
  if (save.endlessBest >= 10) grant('Into the Endless Abyss');
  if (battle && battle.captainIdx === 11 && battle.state.over === 'player') grant('The Eraser Erased');
  if (battle && battle.state.over === 'player' && battle.state.player.hp === 1) grant('The Unwritten Sea');
  return earned;
}

function rewardChoices() {
  const rng = rngFrom(hashStr(`reward-${save.wins}-${Date.now() % 100000}`));
  const unowned = CARDS.filter((c) => !save.owned.includes(c.id));
  const pool = unowned.length >= 3 ? unowned : CARDS;
  const picks = [];
  while (picks.length < 3) {
    const c = pool[Math.floor(rng() * pool.length)];
    if (!picks.includes(c)) picks.push(c);
  }
  return picks;
}

function showVictory() {
  const { state, mode } = battle;
  const cap = CAPTAINS[state.captainIdx];
  sfx.victory();
  save.wins += 1;
  let stars = 0;
  if (mode === 'campaign' && battle.voyage) {
    stars = state.player.hp >= 25 ? 3 : state.player.hp >= 12 ? 2 : 1;
    save.cleared[battle.voyage] = Math.max(save.cleared[battle.voyage] || 0, stars);
  }
  if (mode === 'daily') {
    const today = new Date().toISOString().slice(0, 10);
    if (save.lastDaily !== today) { save.dailyWins += 1; save.lastDaily = today; }
  }
  if (mode === 'endless') save.endlessBest = Math.max(save.endlessBest, battle.wave);
  const newEndings = checkEndings();
  battle.rewardChoices = rewardChoices();
  battle.rewardPicked = null;
  persist();
  const cleared = Object.keys(save.cleared).length;
  $('#screen-result').innerHTML = `
    <div class="result-medal">⚓</div>
    <h2 class="result-title">Voyage Charted!</h2>
    <p class="result-sub">${esc(cap.name)} strikes colours. Another coast is inked onto the one true map —
      ${cleared} of 30 voyages now bear your hand.</p>
    <div class="result-stats">
      <span class="chip">Turns <b>${state.turn}</b></span>
      <span class="chip">Hull left <b>${Math.max(0, state.player.hp)}/40</b></span>
      ${stars ? `<span class="chip">Stars <b>${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</b></span>` : ''}
      <span class="chip">Collection <b>${save.owned.length}/240</b></span>
      <span class="chip">Endings <b>${save.endings.length}/6</b></span>
    </div>
    <p style="color:var(--gold);letter-spacing:.1em;font-size:14px">CHOOSE ONE CARD TO ADD TO YOUR DECK</p>
    <div class="reward-row">${battle.rewardChoices.map((c, i) =>
      `<div data-reward="${i}">${cardHTML(c)}</div>`).join('')}</div>
    ${newEndings.length ? `<div class="ending-note">★ Ending earned — <b>${esc(newEndings[0])}</b><br>${esc(ENDINGS.find((e) => e.name === newEndings[0]).text)}</div>` : ''}
    <div class="result-actions" style="margin-top:18px">
      ${mode === 'campaign' && battle.voyage < 30 ? `<button class="btn btn-hero" id="res-next">Next Voyage ${battle.voyage + 1}/30 →</button>` : ''}
      ${mode === 'endless' ? `<button class="btn btn-hero" id="res-next">Wave ${battle.wave + 1} →</button>` : ''}
      <button class="btn" id="res-map">Voyage Map</button>
      <button class="btn" id="res-codex">Codex · ${save.owned.length}/240</button>
      <button class="btn btn-ghost" id="res-title">Title</button>
    </div>`;
  showScreen('result');
  for (const el of document.querySelectorAll('[data-reward]')) {
    el.addEventListener('click', () => {
      if (battle.rewardPicked !== null) return;
      battle.rewardPicked = Number(el.dataset.reward);
      const card = battle.rewardChoices[battle.rewardPicked];
      if (!save.owned.includes(card.id)) save.owned.push(card.id);
      save.deck.push(card.id);
      checkEndings();
      persist();
      sfx.bell();
      el.querySelector('.card').classList.add('picked');
      floater(`+ ${card.name}`, 640, 300, 'good');
    });
  }
  const next = $('#res-next');
  if (next) next.addEventListener('click', () => {
    if (mode === 'endless') startEndless(battle.wave + 1, Math.min(40, state.player.hp + 10));
    else startVoyage(battle.voyage + 1);
  });
  $('#res-map').addEventListener('click', () => { renderMap(); showScreen('map'); });
  $('#res-codex').addEventListener('click', () => { renderCodex(); showScreen('codex'); });
  $('#res-title').addEventListener('click', () => { renderTitle(); showScreen('title'); });
}

function showDefeat() {
  const { state, mode } = battle;
  const cap = CAPTAINS[state.captainIdx];
  sfx.defeat();
  if (mode === 'endless') { save.endlessBest = Math.max(save.endlessBest, battle.wave - 1); checkEndings(); persist(); }
  $('#screen-result').innerHTML = `
    <div class="result-medal">◉</div>
    <h2 class="result-title">The Chart Goes Under</h2>
    <p class="result-sub">${esc(cap.name)} keeps this page of the sea — for now. Your deck of ${save.deck.length} cards
      and ${save.owned.length}/240 charted cards remain yours. Re-ink and sail again.</p>
    <div class="result-stats">
      <span class="chip">Survived <b>${state.turn} turns</b></span>
      <span class="chip">Rival Hull left <b>${Math.max(0, state.enemy.hp)}</b></span>
      <span class="chip">Voyages charted <b>${Object.keys(save.cleared).length}/30</b></span>
      <span class="chip">Endings <b>${save.endings.length}/6</b></span>
    </div>
    <div class="result-actions" style="margin-top:26px">
      <button class="btn btn-hero" id="res-retry">Sail Again</button>
      <button class="btn" id="res-map">Voyage Map</button>
      <button class="btn btn-ghost" id="res-title">Title</button>
    </div>`;
  showScreen('result');
  $('#res-retry').addEventListener('click', () => {
    if (mode === 'campaign') startVoyage(battle.voyage);
    else if (mode === 'daily') startDaily();
    else startEndless(1);
  });
  $('#res-map').addEventListener('click', () => { renderMap(); showScreen('map'); });
  $('#res-title').addEventListener('click', () => { renderTitle(); showScreen('title'); });
}

// ---------- staged screenshot scenes (?shot=…) ----------
function stageCover() {
  // A mid-duel tableau vs Captain Null on the final voyage: both fleets out,
  // a Guard holding the line, five playable cards in hand, every count visible.
  save.cleared = Object.fromEntries(Array.from({ length: 29 }, (_, i) => [i + 1, 3]));
  save.owned = CARDS.slice(0, 186).map((c) => c.id);
  save.endings = ['The Daily Mariner', 'Into the Endless Abyss'];
  battle = { voyage: 30 };
  startBattleCommon({
    mode: 'campaign', captainIdx: 11, hpBonus: 0, weather: 'Starfall',
    seed: 20261218, label: 'Voyage 30/30 · The Final Chart · The Uncharted Deep',
  });
  battle.voyage = 30;
  const { state } = battle;
  state.turn = 7;
  state.player.hp = 31; state.player.shield = 6;
  state.player.inkMax = 9; state.player.ink = 7;
  state.enemy.hp = 34; state.enemy.shield = 4;
  const put = (side, id, hp, ready) => {
    const v = makeVessel(cardById[id]);
    v.hp = hp; v.ready = ready; v.justPlayed = false;
    state[side].board.push(v);
    return v;
  };
  state.player.board = []; state.enemy.board = [];
  put('enemy', 'abyss-6', 6, true);             // Grave Leviathan 5/8
  put('enemy', 'abyss-12', 4, true);            // Hollow Revenant 3/6
  put('enemy', 'star-6', 7, true);              // Zenith Astrolabe 5/8
  put('player', 'stone-20', 9, true);           // Granite Bulwark, Guard
  put('player', 'gale-20', 4, true);            // Zephyr Kite, Swift
  put('player', 'ember-12', 5, true);           // Ember Witch 4/6
  state.player.hand = ['tide-18', 'ember-10', 'star-26', 'gale-6', 'abyss-35'];
  state.enemy.hand = ['abyss-3', 'abyss-11', 'star-8', 'abyss-22'];
  state.player.deck = state.player.deck.slice(0, 11);
  state.enemy.deck = state.enemy.deck.slice(0, 9);
  state.log = [
    { kind: 'start', text: 'Captain Null, The Last Eraser — Unmaking: every third turn your strongest vessel is erased.' },
    { kind: 'turn', text: '— Your turn 7 · 7 Ink —' },
    { kind: 'weather', text: 'Starfall strikes Hollow Revenant for 3.' },
    { kind: 'attack', text: 'Ember Witch rakes the rival flagship for 4.' },
    { kind: 'play', text: 'You play Granite Bulwark (4 Ink).' },
    { kind: 'skill', text: 'Unmaking stirs… one turn until the erasure.' },
  ];
  renderBattle();
  clearTimeout(banner.timer);
  $('#battle-banner').classList.add('hidden');
}

function stageMap() {
  save.cleared = Object.fromEntries(Array.from({ length: 17 }, (_, i) => [i + 1, i % 4 === 0 ? 2 : 3]));
  save.owned = CARDS.slice(0, 132).map((c) => c.id);
  renderMap();
  showScreen('map');
}

function stageCodex() {
  save.owned = CARDS.slice(0, 168).map((c) => c.id);
  save.endings = ['The Daily Mariner', 'Into the Endless Abyss', 'The Eraser Erased'];
  codexTab = 'all';
  renderCodex();
  showScreen('codex');
}

function stageVictory() {
  save.cleared = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, 3]));
  save.owned = CARDS.slice(0, 231).map((c) => c.id);
  save.endings = ['The Daily Mariner', 'Into the Endless Abyss', 'The Eraser Erased', 'The Unwritten Sea'];
  battle = { voyage: 30 };
  startBattleCommon({
    mode: 'campaign', captainIdx: 11, hpBonus: 0, weather: 'Starfall',
    seed: 777, label: 'Voyage 30/30 · The Final Chart',
  });
  battle.voyage = 30;
  battle.state.turn = 11;
  battle.state.player.hp = 18;
  battle.state.enemy.hp = 0;
  battle.state.over = 'player';
  battle.finishing = true;
  showVictory();
  // showVictory incremented wins and re-picked rewards; pin the staged numbers
  const first = document.querySelector('[data-reward="0"] .card');
  if (first) first.classList.add('picked');
}

// ---------- wiring ----------
function init() {
  $('#sea-bg').innerHTML = contourTexture(11, 1280, 720);
  fitStage();
  renderTitle();
  $('#btn-campaign').addEventListener('click', () => { sfx.bell(); renderMap(); showScreen('map'); });
  $('#btn-daily').addEventListener('click', () => { sfx.bell(); startDaily(); });
  $('#btn-endless').addEventListener('click', () => { sfx.bell(); startEndless(1); });
  $('#btn-codex').addEventListener('click', () => { sfx.draw(); renderCodex(); showScreen('codex'); });
  $('#btn-how').addEventListener('click', () => $('#how-overlay').classList.remove('hidden'));
  $('#btn-how-close').addEventListener('click', () => $('#how-overlay').classList.add('hidden'));
  for (const btn of document.querySelectorAll('[data-nav="title"]')) {
    btn.addEventListener('click', () => { renderTitle(); showScreen('title'); });
  }
  $('#btn-end-turn').addEventListener('click', playerEndTurn);
  $('#btn-flee').addEventListener('click', () => {
    if (battle?.mode === 'campaign') { renderMap(); showScreen('map'); }
    else { renderTitle(); showScreen('title'); }
    battle = null;
  });
  $('#btn-mute').addEventListener('click', (e) => {
    e.currentTarget.textContent = sfx.toggleMute() ? '✕' : '♪';
  });
  $('#enemy-panel').addEventListener('click', () => {
    if (battle && battle.selected !== null && !battle.busy
        && legalTargets(battle.state, 'player').includes('captain')) {
      doAttack(battle.selected, 'captain');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (!battle || $('#screen-battle').classList.contains('hidden')) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); playerEndTurn(); }
    else if (e.key === 'Escape') { battle.selected = null; renderBattle(); }
    else if (/^[1-8]$/.test(e.key)) playFromHand(Number(e.key) - 1);
  });

  const shot = new URLSearchParams(location.search).get('shot');
  if (shot === 'cover') stageCover();
  else if (shot === 'map') stageMap();
  else if (shot === 'codex') stageCodex();
  else if (shot === 'victory') stageVictory();
  else showScreen('title');

  // exposed for the playtest harness (and curious captains in devtools)
  window.__cartographer = {
    get battle() { return battle; },
    get save() { return save; },
    startVoyage, startDaily, startEndless, playFromHand, playerEndTurn,
    counts: COUNTS,
  };
}
init();
