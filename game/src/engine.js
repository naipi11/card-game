// engine.js — the duel itself: turns, Ink, hands, boards, combat, card effects,
// captain skills, voyage weather, and the rival AI. Pure state + functions; the
// UI in main.js renders whatever this returns and animates the event log.
import { CAPTAINS, cardById, rngFrom } from './data.js';

export const BOARD_MAX = 5;
export const HAND_MAX = 8;

let uidCounter = 1;
export function makeVessel(card) {
  return {
    uid: uidCounter++, cardId: card.id, name: card.name, school: card.school,
    atk: card.atk, hp: card.hp, maxHp: card.hp, cost: card.cost,
    guard: card.fx === 'guard', swift: card.fx === 'swift',
    ready: card.fx === 'swift', justPlayed: true, rarity: card.rarity,
  };
}

function makeSide(deckIds, hp, rng) {
  const deck = [...deckIds];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return {
    hp, maxHp: hp, shield: 0, ink: 0, inkMax: 0,
    deck, hand: [], discard: [], board: [], fatigue: 0,
  };
}

export function newBattle({ playerDeck, captainIdx, hpBonus = 0, weather = 'Calm Ink', seed = 1, endlessWave = 0 }) {
  const rng = rngFrom(seed);
  const cap = CAPTAINS[captainIdx];
  const enemyHp = cap.hp + hpBonus + endlessWave * 8;
  const state = {
    rng, weather, captainIdx, endlessWave,
    turn: 0, active: 'player', over: null, log: [],
    player: makeSide(playerDeck, 40, rng),
    enemy: makeSide([], enemyHp, rng),
    omenUsed: false, nullCounter: 0,
  };
  return state;
}

export function setEnemyDeck(state, deckIds) {
  const rng = state.rng;
  const deck = [...deckIds];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  state.enemy.deck = deck;
}

const other = (who) => (who === 'player' ? 'enemy' : 'player');
export function logEvent(state, kind, text, extra = {}) {
  state.log.push({ kind, text, ...extra });
  if (state.log.length > 60) state.log.shift();
}

export function drawCards(state, who, n) {
  const side = state[who];
  const drawn = [];
  for (let i = 0; i < n; i++) {
    if (side.deck.length === 0) {
      side.fatigue += 1;
      damageCaptain(state, who, side.fatigue, 'fatigue');
      logEvent(state, 'fatigue', `${who === 'player' ? 'You' : 'Rival'} draw from an empty chart — ${side.fatigue} fatigue damage.`);
      continue;
    }
    const id = side.deck.pop();
    if (side.hand.length < HAND_MAX) { side.hand.push(id); drawn.push(id); }
    else { side.discard.push(id); logEvent(state, 'burn', `Hand full — ${cardById[id].name} is lost to the wake.`); }
  }
  return drawn;
}

export function damageCaptain(state, who, amount, source = 'hit') {
  const side = state[who];
  let dmg = amount;
  if (who === 'enemy' && state.captainIdx === 9 && source !== 'fatigue') dmg = Math.max(0, dmg - 1); // Petra Voss
  const absorbed = Math.min(side.shield, dmg);
  side.shield -= absorbed;
  side.hp -= dmg - absorbed;
  if (who === 'enemy' && state.captainIdx === 10 && !state.omenUsed && side.hp <= 20 && side.hp > 0) {
    state.omenUsed = true;
    for (const id of ['star-9', 'star-17']) {
      if (side.board.length < BOARD_MAX) side.board.push(makeVessel(cardById[id]));
    }
    logEvent(state, 'skill', 'Dark Omen! Noor al-Sayf summons two Star vessels.');
  }
  checkOver(state);
  return dmg;
}

export function checkOver(state) {
  if (state.over) return state.over;
  if (state.enemy.hp <= 0) state.over = 'player';
  else if (state.player.hp <= 0) state.over = 'enemy';
  if (state.over) logEvent(state, 'over', state.over === 'player' ? 'The rival colours strike!' : 'Your chart goes under…');
  return state.over;
}

function sinkDead(state) {
  for (const who of ['player', 'enemy']) {
    const side = state[who];
    const dead = side.board.filter((v) => v.hp <= 0);
    side.board = side.board.filter((v) => v.hp > 0);
    for (const v of dead) {
      side.discard.push(v.cardId);
      logEvent(state, 'sink', `${v.name} sinks beneath the ink.`, { uid: v.uid, who });
      if (who === 'enemy' && state.captainIdx === 7) {
        for (const pv of state.player.board) pv.hp -= 2;
        logEvent(state, 'skill', 'Powder Keg! The sinking vessel blasts your fleet for 2.');
      }
    }
  }
  // powder keg may have chained
  if (state.player.board.some((v) => v.hp <= 0) || state.enemy.board.some((v) => v.hp <= 0)) sinkDead(state);
}

export function startBattle(state) {
  const cap = CAPTAINS[state.captainIdx];
  drawCards(state, 'player', 5);
  drawCards(state, 'enemy', state.captainIdx === 6 ? 6 : 5);
  if (state.captainIdx === 3) state.enemy.shield = 10;
  logEvent(state, 'start', `${cap.name}, ${cap.title} — ${cap.skill}: ${cap.skillText}`);
  beginTurn(state, 'player');
}

export function beginTurn(state, who) {
  state.active = who;
  if (who === 'player') state.turn += 1;
  const side = state[who];
  side.inkMax = Math.min(10, 2 + state.turn);
  side.ink = side.inkMax;
  for (const v of side.board) { v.ready = true; v.justPlayed = false; }
  if (state.turn > 1 || who === 'enemy') {
    let draws = 1;
    if (state.weather === 'Trade Winds') draws += 1;
    if (who === 'enemy' && state.captainIdx === 2 && state.turn % 2 === 0) draws += 1;
    drawCards(state, who, draws);
  }
  if (who === 'enemy' && state.captainIdx === 0) side.shield += 2;
  if (who === 'player' && state.captainIdx === 5) {
    damageCaptain(state, 'player', 1, 'skill');
    logEvent(state, 'skill', 'Cold Tithe — the deep takes 1 Hull.');
  }
  if (who === 'player' && state.captainIdx === 11) {
    state.nullCounter += 1;
    if (state.nullCounter % 3 === 0 && state.player.board.length) {
      const target = [...state.player.board].sort((a, b) => b.atk + b.hp - (a.atk + a.hp))[0];
      state.player.board = state.player.board.filter((v) => v !== target);
      state.player.discard.push(target.cardId);
      logEvent(state, 'skill', `Unmaking! Captain Null erases your ${target.name}.`);
    }
  }
  if (who === 'player') roundWeather(state);
  logEvent(state, 'turn', who === 'player' ? `— Your turn ${state.turn} · ${side.ink} Ink —` : `— ${CAPTAINS[state.captainIdx].name} plots… —`);
  checkOver(state);
}

function roundWeather(state) {
  if (state.turn <= 1) return;
  if (state.weather === 'Ashfall') {
    damageCaptain(state, 'player', 1, 'weather');
    damageCaptain(state, 'enemy', 1, 'weather');
    logEvent(state, 'weather', 'Ashfall scorches both captains for 1.');
  }
  if (state.weather === 'Starfall') {
    const all = [...state.player.board.map((v) => ['player', v]), ...state.enemy.board.map((v) => ['enemy', v])];
    if (all.length) {
      const [, v] = all[Math.floor(state.rng() * all.length)];
      v.hp -= 3;
      logEvent(state, 'weather', `Starfall strikes ${v.name} for 3.`);
      sinkDead(state);
    }
  }
}

export function cardCost(state, who, card) {
  let cost = card.cost;
  if (state.weather === 'Heavy Swell' && card.type === 'Vessel') cost += 1;
  if (who === 'enemy' && state.captainIdx === 4 && !state.omenDiscountUsed) cost = Math.max(0, cost - 1);
  return cost;
}

export function canPlay(state, who, handIdx) {
  if (state.over || state.active !== who) return false;
  const side = state[who];
  const card = cardById[side.hand[handIdx]];
  if (!card) return false;
  if (cardCost(state, who, card) > side.ink) return false;
  if (card.type === 'Vessel' && side.board.length >= BOARD_MAX) return false;
  return true;
}

// Play a card from hand. Returns the card played (or null).
export function playCard(state, who, handIdx) {
  if (!canPlay(state, who, handIdx)) return null;
  const side = state[who];
  const foe = state[other(who)];
  const card = cardById[side.hand[handIdx]];
  side.ink -= cardCost(state, who, card);
  if (who === 'enemy' && state.captainIdx === 4) state.omenDiscountUsed = true;
  side.hand.splice(handIdx, 1);
  logEvent(state, 'play', `${who === 'player' ? 'You play' : CAPTAINS[state.captainIdx].name + ' plays'} ${card.name} (${card.cost} Ink).`, { who, cardId: card.id });
  if (card.type === 'Vessel') {
    const vessel = makeVessel(card);
    if (who === 'enemy' && state.captainIdx === 8) { vessel.swift = true; vessel.ready = true; }
    side.board.push(vessel);
  } else {
    side.discard.push(card.id);
  }
  applyEffect(state, who, card);
  sinkDead(state);
  checkOver(state);
  return card;
}

function applyEffect(state, who, card) {
  const side = state[who];
  const foe = state[other(who)];
  const n = card.fxPower;
  const weakest = (list) => [...list].sort((a, b) => a.hp - b.hp)[0];
  const strongest = (list) => [...list].sort((a, b) => b.atk + b.hp - (a.atk + a.hp))[0];
  switch (card.fx) {
    case 'heal': side.hp = Math.min(side.maxHp, side.hp + n); break;
    case 'shield': side.shield += n; break;
    case 'draw': drawCards(state, who, Math.max(1, Math.round(n / 3))); break;
    case 'mendAll': for (const v of side.board) v.hp = Math.min(v.maxHp, v.hp + Math.ceil(n / 2)); break;
    case 'burn': damageCaptain(state, other(who), n); break;
    case 'blast': if (foe.board.length) foe.board[Math.floor(state.rng() * foe.board.length)].hp -= n;
      else damageCaptain(state, other(who), Math.ceil(n / 2)); break;
    case 'volley': for (const v of foe.board) v.hp -= Math.ceil(n / 2); break;
    case 'rage': for (const v of side.board) v.atk += Math.max(1, Math.round(n / 3)); break;
    case 'gust': { const t = weakest(foe.board); if (t) t.hp -= n; else damageCaptain(state, other(who), Math.ceil(n / 2)); break; }
    case 'wind': side.ink += Math.max(1, Math.round(n / 4)); break;
    case 'armor': for (const v of side.board) { v.hp += Math.max(1, Math.round(n / 3)); v.maxHp += Math.max(1, Math.round(n / 3)); } break;
    case 'quake': for (const v of [...side.board, ...foe.board]) v.hp -= Math.ceil(n / 2); break;
    case 'fate': { const t = strongest(foe.board); if (t) t.hp -= n; else damageCaptain(state, other(who), Math.ceil(n / 2)); break; }
    case 'bless': if (side.board.length) { const t = side.board[Math.floor(state.rng() * side.board.length)];
      t.atk += Math.max(1, Math.round(n / 2)); t.hp += Math.max(1, Math.round(n / 2)); t.maxHp += Math.max(1, Math.round(n / 2)); } break;
    case 'nova': { let left = n; const targets = [...foe.board];
      while (left > 0) { if (targets.length && state.rng() < 0.7) targets[Math.floor(state.rng() * targets.length)].hp -= 1;
        else damageCaptain(state, other(who), 1); left -= 1; } break; }
    case 'drain': damageCaptain(state, other(who), n); side.hp = Math.min(side.maxHp, side.hp + Math.ceil(n / 2)); break;
    case 'doom': { const t = weakest(foe.board); if (t && t.hp <= n) t.hp = 0; break; }
    case 'sacrifice': damageCaptain(state, who, 3, 'sacrifice'); drawCards(state, who, Math.max(2, Math.round(n / 2))); break;
    case 'curse': for (const v of foe.board) v.atk = Math.max(0, v.atk - Math.max(1, Math.round(n / 3))); break;
    default: break; // swift / guard are passive keywords
  }
}

// Attack: attacker uid on who's board; target is 'captain' or a vessel uid.
export function legalTargets(state, who) {
  const foe = state[other(who)];
  const guards = foe.board.filter((v) => v.guard);
  return guards.length ? guards.map((v) => v.uid) : ['captain', ...foe.board.map((v) => v.uid)];
}

export function attack(state, who, attackerUid, target) {
  if (state.over || state.active !== who) return false;
  const side = state[who];
  const foe = state[other(who)];
  const atk = side.board.find((v) => v.uid === attackerUid);
  if (!atk || !atk.ready || atk.atk <= 0) return false;
  if (!legalTargets(state, who).includes(target)) return false;
  atk.ready = false;
  const bonus = who === 'enemy' && state.captainIdx === 1 ? 1 : 0;
  if (target === 'captain') {
    const dealt = damageCaptain(state, other(who), atk.atk + bonus);
    logEvent(state, 'attack', `${atk.name} rakes the ${who === 'player' ? 'rival' : 'your'} flagship for ${dealt}.`, { who, target: 'captain', amount: dealt });
  } else {
    const def = foe.board.find((v) => v.uid === target);
    def.hp -= atk.atk + bonus;
    atk.hp -= def.atk;
    logEvent(state, 'attack', `${atk.name} broadsides ${def.name} (${atk.atk + bonus} dealt, ${def.atk} taken).`, { who, target, amount: atk.atk + bonus });
  }
  sinkDead(state);
  checkOver(state);
  return true;
}

export function endTurn(state, who) {
  if (state.over) return;
  if (who === 'enemy') state.omenDiscountUsed = false;
  beginTurn(state, other(who));
}

// ---------- rival AI: readable, counterable ----------
// Plays the most expensive affordable cards first (vessels before charts when the
// board is empty), then attacks: kill a vessel it can finish, else hit the captain
// unless a Guard stands in the way. Its intent line tells the player what's coming.
export function enemyIntent(state) {
  const foe = state.enemy;
  // budget for the rival's next turn (Ink refills and grows), spent greedily
  let budget = Math.min(10, 3 + state.turn);
  const costs = foe.hand.map((id) => cardCost(state, 'enemy', cardById[id])).sort((a, b) => b - a);
  const playable = costs.filter((c) => { if (c <= budget) { budget -= c; return true; } return false; });
  const ready = foe.board.filter((v) => v.ready && v.atk > 0);
  const dmg = ready.reduce((s, v) => s + v.atk, 0);
  const cap = CAPTAINS[state.captainIdx];
  if (state.over) return 'The duel is decided.';
  const parts = [];
  if (playable.length) parts.push(`will play ${Math.min(playable.length, 3)} card${playable.length > 1 ? 's' : ''}`);
  if (dmg) parts.push(`fleet threatens ${dmg} damage`);
  if (!parts.length) parts.push('is regrouping');
  return `${cap.name} ${parts.join(' · ')}.`;
}

export function runEnemyTurn(state) {
  // play cards greedily
  let guard = 0;
  while (!state.over && guard++ < 12) {
    const options = state.enemy.hand
      .map((id, i) => ({ i, card: cardById[id] }))
      .filter(({ i }) => canPlay(state, 'enemy', i))
      .sort((a, b) => (b.card.cost - a.card.cost) || (a.card.type === 'Vessel' ? -1 : 1));
    if (!options.length) break;
    playCard(state, 'enemy', options[0].i);
  }
  // attack with every ready vessel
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
    if (killable) attack(state, 'enemy', v.uid, killable.uid);
    else if (bigThreat && state.player.hp > 12) attack(state, 'enemy', v.uid, bigThreat.uid);
    else if (targets.includes('captain')) attack(state, 'enemy', v.uid, 'captain');
    else attack(state, 'enemy', v.uid, targets[0]);
  }
  if (!state.over) endTurn(state, 'enemy');
}
