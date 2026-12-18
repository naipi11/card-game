// data.js — every named thing in The Last Cartographer: 6 schools of chart-magic,
// 240 cards (40 per school, each with its own name and real numbers), 12 rival
// captains with their own decks and skills, 30 voyages across 5 seas, 6 endings.
// All content is generated here from hand-written name tables and stat formulas,
// so the counts the title screen advertises are the counts the game really holds.

// ---------- deterministic rng (mulberry32) ----------
export function rngFrom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hashStr = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

// ---------- the six schools (suits) ----------
export const SCHOOLS = [
  { id: 'tide',  name: 'Tide',  glyph: '≋', color: '#2e9db8', deep: '#0d4a63', glow: '#7fe3f2',
    blurb: 'Heal, shield and draw. The sea provides.' },
  { id: 'ember', name: 'Ember', glyph: '♨', color: '#e2642e', deep: '#6e2410', glow: '#ffb37f',
    blurb: 'Burn first, chart the ashes later.' },
  { id: 'gale',  name: 'Gale',  glyph: '≫', color: '#58b368', deep: '#1d5230', glow: '#b6f2c0',
    blurb: 'Swift sails, swifter knives.' },
  { id: 'stone', name: 'Stone', glyph: '⛰', color: '#c19a4b', deep: '#5c431a', glow: '#f2ddae',
    blurb: 'Harbour walls that learned to fight.' },
  { id: 'star',  name: 'Star',  glyph: '✦', color: '#8a6fe8', deep: '#37246e', glow: '#d3c2ff',
    blurb: 'Fate, read off a burning sky.' },
  { id: 'abyss', name: 'Abyss', glyph: '◉', color: '#b84a7e', deep: '#571631', glow: '#ffadd2',
    blurb: 'What the deep gives back is never free.' },
];
export const schoolById = Object.fromEntries(SCHOOLS.map((s) => [s.id, s]));

// ---------- name tables: 40 unique names per school ----------
const NAMES = {
  tide: {
    epithet: ['Salt', 'Foam', 'Pearl', 'Coral', 'Brine', 'Mist', 'Shell', 'Wave', 'Reef', 'Tidal'],
    noun: ['Sloop', 'Oracle', 'Tidecaller', 'Lantern'],
  },
  ember: {
    epithet: ['Cinder', 'Ash', 'Ember', 'Flint', 'Coal', 'Spark', 'Pyre', 'Soot', 'Blaze', 'Kiln'],
    noun: ['Galleon', 'Witch', 'Bombard', 'Phoenix'],
  },
  gale: {
    epithet: ['Zephyr', 'Squall', 'Trade', 'Monsoon', 'Breeze', 'Cyclone', 'Draft', 'Tempest', 'Vane', 'Gust'],
    noun: ['Clipper', 'Duelist', 'Kite', 'Albatross'],
  },
  stone: {
    epithet: ['Granite', 'Basalt', 'Harbour', 'Bastion', 'Quarry', 'Iron', 'Cliff', 'Anchor', 'Fort', 'Slate'],
    noun: ['Dreadnought', 'Warden', 'Bulwark', 'Colossus'],
  },
  star: {
    epithet: ['Comet', 'Astral', 'Lunar', 'Solar', 'Nova', 'Orbit', 'Zenith', 'Eclipse', 'Meteor', 'Aurora'],
    noun: ['Astrolabe', 'Prophet', 'Orrery', 'Seraph'],
  },
  abyss: {
    epithet: ['Sunken', 'Drowned', 'Hollow', 'Umbral', 'Pale', 'Silent', 'Grave', 'Wraith', 'Deep', 'Lost'],
    noun: ['Leviathan', 'Revenant', 'Bell', 'Maw'],
  },
};

// Effect templates per school. `kind` is what engine.js executes; `text(n)` is the
// readable card text with the real number baked in. n scales with card tier.
const EFFECTS = {
  tide: [
    { kind: 'heal',    text: (n) => `Restore ${n} Hull to your captain.` },
    { kind: 'shield',  text: (n) => `Gain ${n} Shield.` },
    { kind: 'draw',    text: (n) => `Draw ${Math.max(1, Math.round(n / 3))} card${n >= 6 ? 's' : ''}.` },
    { kind: 'mendAll', text: (n) => `Restore ${Math.ceil(n / 2)} Hull to all your vessels.` },
  ],
  ember: [
    { kind: 'burn',    text: (n) => `Deal ${n} damage to the enemy captain.` },
    { kind: 'blast',   text: (n) => `Deal ${n} damage to a random enemy vessel.` },
    { kind: 'volley',  text: (n) => `Deal ${Math.ceil(n / 2)} damage to all enemy vessels.` },
    { kind: 'rage',    text: (n) => `Your vessels gain +${Math.max(1, Math.round(n / 3))} Attack.` },
  ],
  gale: [
    { kind: 'swift',   text: () => `Swift — can attack the turn it is played.` },
    { kind: 'draw',    text: (n) => `Draw ${Math.max(1, Math.round(n / 3))} card${n >= 6 ? 's' : ''}.` },
    { kind: 'gust',    text: (n) => `Deal ${n} damage to the weakest enemy vessel.` },
    { kind: 'wind',    text: (n) => `Gain ${Math.max(1, Math.round(n / 4))} Ink this turn.` },
  ],
  stone: [
    { kind: 'guard',   text: () => `Guard — enemies must attack this first.` },
    { kind: 'shield',  text: (n) => `Gain ${n} Shield.` },
    { kind: 'armor',   text: (n) => `Your vessels gain +${Math.max(1, Math.round(n / 3))} Hull.` },
    { kind: 'quake',   text: (n) => `Deal ${Math.ceil(n / 2)} damage to all vessels.` },
  ],
  star: [
    { kind: 'fate',    text: (n) => `Deal ${n} damage to the strongest enemy vessel.` },
    { kind: 'draw',    text: (n) => `Draw ${Math.max(1, Math.round(n / 3))} card${n >= 6 ? 's' : ''}.` },
    { kind: 'bless',   text: (n) => `A random friendly vessel gains +${Math.max(1, Math.round(n / 2))}/+${Math.max(1, Math.round(n / 2))}.` },
    { kind: 'nova',    text: (n) => `Deal ${n} damage split among all enemies.` },
  ],
  abyss: [
    { kind: 'drain',   text: (n) => `Deal ${n} damage to the enemy captain, restore ${Math.ceil(n / 2)} Hull.` },
    { kind: 'doom',    text: (n) => `Destroy the weakest enemy vessel if it has ${n} Hull or less.` },
    { kind: 'sacrifice', text: (n) => `Lose 3 Hull. Draw ${Math.max(2, Math.round(n / 2))} cards.` },
    { kind: 'curse',   text: (n) => `All enemy vessels lose ${Math.max(1, Math.round(n / 3))} Attack.` },
  ],
};

const RARITIES = ['Common', 'Common', 'Fine', 'Fine', 'Rare', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLORS = {
  Common: '#9db4c0', Fine: '#5fd68a', Rare: '#4aa8e8', Epic: '#b07fe8', Legendary: '#f2b63c',
};

// Build the full 240-card codex. Index i in 0..39 per school: cost climbs with i,
// type cycles vessel/chart/relic, stats follow cost so every card is playable.
function buildCards() {
  const cards = [];
  for (const school of SCHOOLS) {
    const { epithet, noun } = NAMES[school.id];
    for (let i = 0; i < 40; i++) {
      const tier = i % 8;                       // 0..7 power tier
      const row = Math.floor(i / 8);            // 0..4 flavour row
      const cost = Math.min(9, Math.floor(tier * 1.15) + (row === 4 ? 1 : 0));
      const type = i % 5 === 3 ? 'Chart' : i % 5 === 4 ? 'Relic' : 'Vessel';
      const fx = EFFECTS[school.id][i % 4];
      const power = 2 + tier * 2 + row;         // effect magnitude
      const atk = type === 'Vessel' ? Math.max(1, cost + (i % 3) - 1 + (school.id === 'ember' ? 1 : 0)) : 0;
      const hp = type === 'Vessel'
        ? Math.max(2, cost + 2 - (i % 3) + (school.id === 'stone' ? 2 : 0)) : 0;
      cards.push({
        id: `${school.id}-${i}`,
        name: `${epithet[i % 10]} ${noun[Math.floor(i / 10)]}`,
        school: school.id,
        type,
        cost,
        atk,
        hp,
        rarity: RARITIES[tier],
        fx: fx.kind,
        fxPower: power,
        text: type === 'Vessel' && (fx.kind === 'swift' || fx.kind === 'guard')
          ? fx.text(power)
          : `On play: ${fx.text(power)}`,
        seed: hashStr(`${school.id}-${i}`),
      });
    }
  }
  return cards;
}
export const CARDS = buildCards();
export const cardById = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const cardsOfSchool = (id) => CARDS.filter((c) => c.school === id);

// ---------- the 12 rival captains ----------
export const CAPTAINS = [
  { name: 'Mara Vane',      title: 'The Salt Widow',        school: 'tide',  hp: 34, skill: 'Tidebound',   skillText: 'Gains 2 Shield at the start of her turn.', hue: 195, hat: 'tricorn', emblem: '≋' },
  { name: 'Caspian Pyre',   title: 'Admiral of Ashes',      school: 'ember', hp: 38, skill: 'Cinder Wake', skillText: 'His vessels deal +1 damage when they attack.', hue: 18,  hat: 'admiral', emblem: '♨' },
  { name: 'Ines Galeano',   title: 'The Fastest Pen',       school: 'gale',  hp: 36, skill: 'Tailwind',    skillText: 'Draws an extra card every other turn.', hue: 130, hat: 'cap', emblem: '≫' },
  { name: 'Bram Harrow',    title: 'Warden of the Wall',    school: 'stone', hp: 46, skill: 'Breakwater',  skillText: 'Starts with 10 Shield.', hue: 42,  hat: 'helm', emblem: '⛰' },
  { name: 'Sister Lumen',   title: 'Keeper of the Ninth Star', school: 'star', hp: 40, skill: 'Written Fate', skillText: 'Her first card each turn costs 1 less.', hue: 262, hat: 'hood', emblem: '✦' },
  { name: 'The Drowned King', title: 'He Who Charts Below', school: 'abyss', hp: 44, skill: 'Cold Tithe',  skillText: 'You lose 1 Hull at the start of your turn.', hue: 330, hat: 'crown', emblem: '◉' },
  { name: 'Odile Marchand', title: 'The Pearl Broker',      school: 'tide',  hp: 42, skill: 'Deep Pockets', skillText: 'Starts with an extra card in hand.', hue: 185, hat: 'tricorn', emblem: '≋' },
  { name: 'Rurik Flint',    title: 'The Powder Saint',      school: 'ember', hp: 44, skill: 'Powder Keg',  skillText: 'When his vessel sinks, it deals 2 to all yours.', hue: 8,   hat: 'bandana', emblem: '♨' },
  { name: 'Yuki Amamiya',   title: 'Storm Cartographer',    school: 'gale',  hp: 42, skill: 'Eye of Calm', skillText: 'Her vessels have Swift.', hue: 150, hat: 'cap', emblem: '≫' },
  { name: 'Petra Voss',     title: 'The Living Harbour',    school: 'stone', hp: 54, skill: 'Granite Heart', skillText: 'Takes 1 less damage from every hit.', hue: 36,  hat: 'helm', emblem: '⛰' },
  { name: 'Noor al-Sayf',   title: 'Reader of Eclipses',    school: 'star',  hp: 48, skill: 'Dark Omen',   skillText: 'At 20 Hull she summons two Star vessels.', hue: 275, hat: 'hood', emblem: '✦' },
  { name: 'Captain Null',   title: 'The Last Eraser',       school: 'abyss', hp: 58, skill: 'Unmaking',    skillText: 'Every third turn, your strongest vessel is erased.', hue: 300, hat: 'crown', emblem: '◉' },
];

// ---------- 30 voyages: 5 seas × 6 crossings ----------
const SEAS = [
  { name: 'The Shallow Ink',   weather: 'Calm Ink',     weatherText: 'No weather. Learn the ropes.' },
  { name: 'The Ember Straits', weather: 'Ashfall',      weatherText: 'Both captains take 1 damage each round.' },
  { name: 'The Gale Reaches',  weather: 'Trade Winds',  weatherText: 'Both sides draw an extra card each turn.' },
  { name: 'The Stone Shelf',   weather: 'Heavy Swell',  weatherText: 'Vessels cost 1 more Ink.' },
  { name: 'The Uncharted Deep', weather: 'Starfall',    weatherText: 'A random vessel takes 3 damage each round.' },
];
const VOYAGE_NAMES = [
  'First Sounding', 'The Widow’s Shoal', 'Ink on the Water', 'A Margin of Error', 'The Quiet Anchorage', 'Where Maps End',
  'Cinder Crossing', 'The Burning Buoys', 'Powder and Prayer', 'Ashes to Leeward', 'The Admiral’s Toll', 'Fire on the Horizon',
  'Running Before It', 'The Kite Fields', 'Squall Line', 'Nine Knots to Nowhere', 'The Duelist’s Wake', 'Eye of the Gale',
  'The Harbour Wall', 'Granite Teeth', 'A Toll of Stone', 'The Sunken Causeway', 'Bastion Reef', 'The Living Harbour',
  'Below the Last Line', 'The Drowned Meridian', 'Stars Over Black Water', 'The Eclipse Road', 'What the Deep Returns', 'The Final Chart',
];
export const VOYAGES = VOYAGE_NAMES.map((name, i) => {
  const sea = Math.floor(i / 6);
  const captain = CAPTAINS[i % 12];
  return {
    n: i + 1,
    name,
    sea: SEAS[sea].name,
    weather: SEAS[sea].weather,
    weatherText: SEAS[sea].weatherText,
    captain: i % 12,
    hpBonus: Math.floor(i / 3) * 4,
    deckTier: Math.min(7, Math.floor(i / 4)),
    reward: 3,
    stars: 3,
  };
});
export const SEAS_LIST = SEAS;

// ---------- 6 endings ----------
export const ENDINGS = [
  { name: 'The Chart Completed', text: 'Every coast named, every rival out-drawn. The sea keeps your name in its margins.', need: 'Clear all 30 voyages' },
  { name: 'Keeper of Six Schools', text: 'Tide, Ember, Gale, Stone, Star and Abyss — all six inks answer to one hand.', need: 'Own 40 cards of every school' },
  { name: 'The Daily Mariner', text: 'Seven dawns, seven charts. The harbour clock is set by your sail.', need: 'Win 7 Daily Charts' },
  { name: 'Into the Endless Abyss', text: 'You stopped counting waves somewhere past the hundredth. The deep respects that.', need: 'Survive 10 Endless waves' },
  { name: 'The Eraser Erased', text: 'Captain Null is a smudge now. Some maps are better unfinished — his, for instance.', need: 'Defeat Captain Null' },
  { name: 'The Unwritten Sea', text: 'You burned the last chart yourself and sailed by memory. It was enough.', need: 'Win a voyage with 1 Hull left' },
];

// A captain's deck: mostly their school, splashed with the neighbouring school,
// tier rising with the voyage. 24 cards, real ids from the codex.
export function captainDeck(captainIdx, tier, seed) {
  const cap = CAPTAINS[captainIdx];
  const splash = SCHOOLS[(SCHOOLS.findIndex((s) => s.id === cap.school) + 1) % 6].id;
  const rng = rngFrom(seed);
  const pool = [
    ...cardsOfSchool(cap.school).filter((c) => c.cost <= 3 + tier),
    ...cardsOfSchool(splash).filter((c) => c.cost <= 2 + tier),
  ];
  const deck = [];
  for (let i = 0; i < 24; i++) deck.push(pool[Math.floor(rng() * pool.length)].id);
  return deck;
}

// The player's starting deck: a balanced 24 from the low tiers of all schools.
export function starterDeck() {
  const deck = [];
  for (const s of SCHOOLS) {
    const low = cardsOfSchool(s.id).filter((c) => c.cost <= 4);
    deck.push(low[0].id, low[3].id, low[7].id, low[11].id);
  }
  return deck;
}

export const COUNTS = {
  cards: CARDS.length, voyages: VOYAGES.length, captains: CAPTAINS.length,
  endings: ENDINGS.length, schools: SCHOOLS.length,
};
