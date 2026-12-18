// art.js — every picture in the game is drawn here as inline SVG: card art
// scenes per school, rival captain portraits, the compass rose, card backs.
// No image files, no network — just paths, gradients and a seeded hand.
import { rngFrom, schoolById } from './data.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// A little seascape for a card: sky gradient in the school's colours, a sun or
// moon, layered waves, and a vessel silhouette whose rig varies by seed.
export function cardArt(card, w = 200, h = 120) {
  const s = schoolById[card.school];
  const rng = rngFrom(card.seed);
  const sunX = 30 + rng() * (w - 60);
  const sunY = 22 + rng() * 30;
  const sunR = 10 + rng() * 12;
  const masts = 1 + Math.floor(rng() * 3);
  const hullW = 52 + rng() * 44;
  const hullX = w / 2 - hullW / 2 + (rng() - 0.5) * 30;
  const seaY = h * 0.66;
  const gid = `g${card.seed % 100000}`;
  let stars = '';
  if (card.school === 'star' || card.school === 'abyss') {
    for (let i = 0; i < 26; i++) {
      stars += `<circle cx="${(rng() * w).toFixed(1)}" cy="${(rng() * seaY).toFixed(1)}" r="${(0.6 + rng() * 1.3).toFixed(1)}" fill="#fff" opacity="${(0.35 + rng() * 0.6).toFixed(2)}"/>`;
    }
  }
  let waves = '';
  for (let row = 0; row < 4; row++) {
    const y = seaY + row * ((h - seaY) / 4);
    const amp = 3 + row * 1.6;
    const phase = rng() * 40;
    let d = `M -10 ${y.toFixed(1)}`;
    for (let x = -10; x <= w + 10; x += 16) {
      d += ` Q ${(x + 8).toFixed(1)} ${(y - amp + Math.sin((x + phase) / 22) * 2).toFixed(1)} ${(x + 16).toFixed(1)} ${y.toFixed(1)}`;
    }
    d += ` L ${w + 10} ${h + 4} L -10 ${h + 4} Z`;
    waves += `<path d="${d}" fill="${row % 2 ? s.deep : s.color}" opacity="${0.35 + row * 0.18}"/>`;
  }
  let rig = '';
  for (let m = 0; m < masts; m++) {
    const mx = hullX + hullW * (0.25 + (0.5 * m) / Math.max(1, masts - 1 || 1)) + (masts === 1 ? hullW * 0.25 : 0);
    const mastH = 34 + rng() * 22;
    const sailW = 13 + rng() * 9;
    rig += `<line x1="${mx.toFixed(1)}" y1="${seaY}" x2="${mx.toFixed(1)}" y2="${(seaY - mastH).toFixed(1)}" stroke="#2a1c10" stroke-width="2.4"/>`;
    rig += `<path d="M ${mx.toFixed(1)} ${(seaY - mastH).toFixed(1)} L ${(mx + sailW).toFixed(1)} ${(seaY - mastH * 0.45).toFixed(1)} L ${mx.toFixed(1)} ${(seaY - 4).toFixed(1)} Z" fill="#f4ead2" opacity="0.94"/>`;
    rig += `<path d="M ${mx.toFixed(1)} ${(seaY - mastH * 0.92).toFixed(1)} L ${(mx - sailW * 0.8).toFixed(1)} ${(seaY - mastH * 0.5).toFixed(1)} L ${mx.toFixed(1)} ${(seaY - 6).toFixed(1)} Z" fill="${s.glow}" opacity="0.85"/>`;
    rig += `<path d="M ${mx.toFixed(1)} ${(seaY - mastH).toFixed(1)} l 9 3 l -9 3 Z" fill="${s.color}"/>`;
  }
  const hull = `<path d="M ${hullX.toFixed(1)} ${seaY} L ${(hullX + hullW).toFixed(1)} ${seaY} L ${(hullX + hullW - 10).toFixed(1)} ${(seaY + 13).toFixed(1)} L ${(hullX + 10).toFixed(1)} ${(seaY + 13).toFixed(1)} Z" fill="#3a2415"/>`
    + `<rect x="${hullX.toFixed(1)}" y="${seaY - 3}" width="${hullW.toFixed(1)}" height="4" fill="${s.color}"/>`;
  const motif = card.type === 'Chart'
    ? `<circle cx="${w / 2}" cy="${h * 0.42}" r="17" fill="none" stroke="${s.glow}" stroke-width="2" opacity="0.9"/><path d="M ${w / 2} ${h * 0.42 - 24} L ${w / 2 + 5} ${h * 0.42} L ${w / 2} ${h * 0.42 + 24} L ${w / 2 - 5} ${h * 0.42} Z" fill="${s.glow}"/>`
    : card.type === 'Relic'
      ? `<path d="M ${w / 2 - 15} ${h * 0.3} h 30 l -6 26 h -18 Z" fill="none" stroke="${s.glow}" stroke-width="2.4"/><circle cx="${w / 2}" cy="${h * 0.3 - 7}" r="6" fill="${s.glow}"/>`
      : '';
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`
    + `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">`
    + `<stop offset="0" stop-color="${s.deep}"/><stop offset="0.62" stop-color="${s.color}"/><stop offset="1" stop-color="${s.deep}"/>`
    + `</linearGradient></defs>`
    + `<rect width="${w}" height="${h}" fill="url(#${gid})"/>${stars}`
    + `<circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="${sunR.toFixed(1)}" fill="${s.glow}" opacity="0.9"/>`
    + `<circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="${(sunR * 1.7).toFixed(1)}" fill="${s.glow}" opacity="0.18"/>`
    + waves + rig + hull + motif + `</svg>`;
}

// Rival portrait: shoulders, coat in the school colour, a face, and the hat that
// tells you who you are facing before you read a word.
export function captainPortrait(cap, size = 120) {
  const s = schoolById[cap.school];
  const skin = ['#e8b98d', '#c98a5e', '#8a5a3b', '#f0cba8'][cap.name.length % 4];
  const hair = ['#2a1c10', '#5c3a1a', '#cfcfcf', '#7a2e1a', '#1a1a2e'][cap.title.length % 5];
  const hats = {
    tricorn: `<path d="M 18 44 Q 60 14 102 44 Q 60 34 18 44 Z" fill="#241a30"/><rect x="42" y="26" width="36" height="16" rx="5" fill="#32234a"/><path d="M 42 38 h 36" stroke="${s.color}" stroke-width="4"/>`,
    admiral: `<path d="M 30 42 Q 60 18 90 42 L 86 30 Q 60 20 34 30 Z" fill="#7a1f14"/><rect x="38" y="24" width="44" height="14" rx="4" fill="#93291a"/><circle cx="60" cy="31" r="5" fill="#f2b63c"/>`,
    cap: `<path d="M 34 42 Q 60 20 86 42 Z" fill="${s.deep}"/><path d="M 78 40 Q 102 38 106 46 Q 90 50 78 46 Z" fill="${s.color}"/>`,
    helm: `<path d="M 34 58 Q 32 24 60 22 Q 88 24 86 58 L 78 58 Q 78 36 60 34 Q 42 36 42 58 Z" fill="#6b7280"/><rect x="56" y="14" width="8" height="16" fill="#9aa3ad"/>`,
    hood: `<path d="M 28 78 Q 24 26 60 20 Q 96 26 92 78 Q 78 52 60 50 Q 42 52 28 78 Z" fill="${s.deep}"/><circle cx="60" cy="24" r="4" fill="${s.glow}"/>`,
    crown: `<path d="M 36 40 L 40 20 L 52 32 L 60 16 L 68 32 L 80 20 L 84 40 Z" fill="#f2b63c"/><rect x="36" y="38" width="48" height="6" fill="#d99a26"/>`,
    bandana: `<path d="M 32 44 Q 60 22 88 44 L 88 36 Q 60 24 32 36 Z" fill="#93291a"/><circle cx="88" cy="40" r="5" fill="#7a1f14"/><path d="M 90 44 l 8 14 l -10 2 Z" fill="#93291a"/>`,
  };
  return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true">`
    + `<defs><radialGradient id="cp${cap.hue}" cx="0.5" cy="0.35" r="0.9">`
    + `<stop offset="0" stop-color="hsl(${cap.hue} 55% 34%)"/><stop offset="1" stop-color="hsl(${cap.hue} 60% 14%)"/>`
    + `</radialGradient></defs>`
    + `<rect width="120" height="120" fill="url(#cp${cap.hue})"/>`
    + `<circle cx="60" cy="58" r="46" fill="none" stroke="${s.color}" stroke-width="1.6" opacity="0.65"/>`
    + `<circle cx="60" cy="58" r="40" fill="none" stroke="${s.glow}" stroke-width="0.8" opacity="0.5" stroke-dasharray="3 5"/>`
    + `<path d="M 16 120 Q 24 88 60 84 Q 96 88 104 120 Z" fill="${s.deep}"/>`
    + `<path d="M 44 88 L 60 108 L 76 88 L 68 84 L 60 94 L 52 84 Z" fill="#f4ead2"/>`
    + `<circle cx="60" cy="100" r="6" fill="${s.color}"/><text x="60" y="104" text-anchor="middle" font-size="9" fill="#fff">${esc(cap.emblem)}</text>`
    + `<ellipse cx="60" cy="58" rx="21" ry="24" fill="${skin}"/>`
    + `<path d="M 39 52 Q 40 34 60 33 Q 80 34 81 52 Q 72 40 60 41 Q 48 40 39 52 Z" fill="${hair}"/>`
    + `<circle cx="52" cy="58" r="2.4" fill="#1c1410"/><circle cx="68" cy="58" r="2.4" fill="#1c1410"/>`
    + `<path d="M 47 52 q 5 -3 10 0 M 63 52 q 5 -3 10 0" stroke="${hair}" stroke-width="2" fill="none"/>`
    + `<path d="M 60 60 q 3 6 0 8" stroke="${skin}" stroke-width="2" fill="none" filter="brightness(0.8)"/>`
    + `<path d="M 52 74 q 8 5 16 0" stroke="#7a3b2e" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
    + (hats[cap.hat] || hats.tricorn)
    + `</svg>`;
}

// The player's own portrait — ink-stained cartographer with a brass astrolabe.
export function playerPortrait(size = 96) {
  return captainPortrait(
    { name: 'You', title: 'The Last Cartographer', school: 'star', hue: 222, hat: 'tricorn', emblem: '✦' },
    size,
  );
}

// Compass rose for the title screen and map.
export function compassRose(size = 180) {
  let points = '';
  for (let i = 0; i < 16; i++) {
    const long = i % 2 === 0;
    const r = long ? 86 : 46;
    const a = (i * Math.PI) / 8;
    const a1 = a - 0.09, a2 = a + 0.09;
    points += `<path d="M ${100 + Math.cos(a1) * 14} ${100 + Math.sin(a1) * 14} L ${100 + Math.cos(a) * r} ${100 + Math.sin(a) * r} L ${100 + Math.cos(a2) * 14} ${100 + Math.sin(a2) * 14} Z" fill="${i % 4 === 0 ? '#f2b63c' : '#c8a55c'}" opacity="${long ? 1 : 0.55}"/>`;
  }
  return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" aria-hidden="true" class="compass">`
    + `<circle cx="100" cy="100" r="94" fill="none" stroke="#c8a55c" stroke-width="1.6" opacity="0.7"/>`
    + `<circle cx="100" cy="100" r="70" fill="none" stroke="#c8a55c" stroke-width="0.8" opacity="0.45" stroke-dasharray="2 6"/>`
    + points
    + `<circle cx="100" cy="100" r="13" fill="#10283c" stroke="#f2b63c" stroke-width="2"/>`
    + `<text x="100" y="106" text-anchor="middle" font-size="15" fill="#f2b63c">✦</text>`
    + `<text x="100" y="16" text-anchor="middle" font-size="14" fill="#f4ead2">N</text></svg>`;
}

// Card back: deep chart-blue with a gold compass and contour rings.
export function cardBack(w = 84, h = 118) {
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">`
    + `<rect width="${w}" height="${h}" rx="8" fill="#10283c"/>`
    + `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="6" fill="none" stroke="#c8a55c" stroke-width="1.6"/>`
    + `<circle cx="${w / 2}" cy="${h / 2}" r="${w * 0.3}" fill="none" stroke="#c8a55c" opacity="0.55"/>`
    + `<circle cx="${w / 2}" cy="${h / 2}" r="${w * 0.2}" fill="none" stroke="#c8a55c" opacity="0.4" stroke-dasharray="3 4"/>`
    + `<path d="M ${w / 2} ${h / 2 - w * 0.34} L ${w / 2 + 6} ${h / 2} L ${w / 2} ${h / 2 + w * 0.34} L ${w / 2 - 6} ${h / 2} Z" fill="#f2b63c"/>`
    + `<path d="M ${w / 2 - w * 0.34} ${h / 2} L ${w / 2} ${h / 2 - 6} L ${w / 2 + w * 0.34} ${h / 2} L ${w / 2} ${h / 2 + 6} Z" fill="#c8a55c"/>`
    + `<text x="${w / 2}" y="${h - 12}" text-anchor="middle" font-size="8" fill="#c8a55c" letter-spacing="2">CHART</text></svg>`;
}

// Faint contour-line chart texture for panels, generated once per seed.
export function contourTexture(seed = 7, w = 640, h = 360) {
  const rng = rngFrom(seed);
  let paths = '';
  for (let ring = 0; ring < 9; ring++) {
    const cx = w * (0.25 + rng() * 0.5), cy = h * (0.3 + rng() * 0.4);
    const base = 26 + ring * 30;
    let d = '';
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = base * (1 + 0.16 * Math.sin(a * 3 + ring) + 0.08 * Math.sin(a * 7 + seed));
      const x = cx + Math.cos(a) * r * 1.5, y = cy + Math.sin(a) * r * 0.72;
      d += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    paths += `<path d="${d}Z" fill="none" stroke="#7fb6c9" stroke-width="1" opacity="${0.16 - ring * 0.012}"/>`;
  }
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" class="contours">${paths}</svg>`;
}
