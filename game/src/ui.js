// ui.js — every screen of WORD HEIST as DOM: the title, the rules, the
// nightly choice of vaults, the cracking table (steal a letter, arrange
// the rest), the master key, and the result. Mouse and keyboard both play.
(function (WH) {
'use strict';

const G = WH.game;
const D = WH.dictionary;
const V = WH.vaults;
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

let state = null;
let crack = null; // { letter, rack: [{ch, used}], slots: [rackIndex|null x4] }
let master = null; // { rack: [{ch, used}], slots: [rackIndex|null x5] }
let candidatesCache = { key: '', value: 0 };
let bannerUp = false; // the crack screen is holding on its success banner
let bannerNight = 0; // the night that was just cracked (state has moved on)
let lastOffer = null; // the vault just cracked (state.current is null by then)

// ---------- original SVG art (drawn for this game, in code) ----------
// The doors are built like the real thing: brushed steel faces with a
// light fall across them, machined grooves, rivets with a highlight
// each, and deco ornament etched into the metal — sunburst fans,
// stepped corners, chevrons. Gradient ids carry a per-instance prefix
// because several of these SVGs share one document.
let svgUid = 0;

// Tick marks around a dial, as one path.
function dialTicks(cx, cy, r0, r1, n, step = 1) {
  let d = '';
  for (let i = 0; i < n; i += step) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    d += `M${(cx + c * r0).toFixed(1)} ${(cy + s * r0).toFixed(1)}L${(cx + c * r1).toFixed(1)} ${(cy + s * r1).toFixed(1)}`;
  }
  return d;
}

// Etched sunburst rays fanning from a centre, as one path.
function sunRays(cx, cy, r0, r1, fromDeg, toDeg, n) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = ((fromDeg + ((toDeg - fromDeg) * i) / Math.max(n - 1, 1)) * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    d += `M${(cx + c * r0).toFixed(1)} ${(cy + s * r0).toFixed(1)}L${(cx + c * r1).toFixed(1)} ${(cy + s * r1).toFixed(1)}`;
  }
  return d;
}

// A rivet: shaded dome with its own pinpoint of light.
function rivet(x, y, r, base, light) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${base}"/><circle cx="${(x - r * 0.32).toFixed(1)}" cy="${(y - r * 0.32).toFixed(1)}" r="${(r * 0.38).toFixed(1)}" fill="${light}"/>`;
}

// A faceted gem: flat cuts, a bright table, one white spark.
function gem(x, y, w, h, main, dark, light) {
  const cx = x + w / 2;
  return `<g stroke="${dark}" stroke-width="1" stroke-linejoin="round">
    <polygon points="${x},${y + h * 0.38} ${x + w * 0.24},${y} ${x + w * 0.76},${y} ${x + w},${y + h * 0.38} ${cx},${y + h}" fill="${main}"/>
    <polygon points="${x + w * 0.24},${y} ${x + w * 0.76},${y} ${x + w * 0.64},${y + h * 0.38} ${x + w * 0.36},${y + h * 0.38}" fill="${light}" opacity="0.75"/>
    <path d="M${x + w * 0.36} ${y + h * 0.38}L${cx} ${y + h}M${x + w * 0.64} ${y + h * 0.38}L${cx} ${y + h}" fill="none"/>
  </g><circle cx="${x + w * 0.3}" cy="${y + h * 0.2}" r="1.6" fill="#ffffff" opacity="0.9"/>`;
}

// One gold bar with a lit top face and a darker foot.
function goldBar(x, y, w, h, gradId) {
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="url(#${gradId})" stroke="#6e5510" stroke-width="1"/>
    <rect x="${x + 3}" y="${y + 2}" width="${w - 6}" height="${h * 0.34}" rx="1.5" fill="#f7e28b" opacity="0.55"/>
  </g>`;
}

// A vault door per security tier: QUIET is a slim single-dial door,
// GUARDED the classic round door, FORTIFIED a bolted strongroom door.
function tierDoorSVG(tierId, size = 104) {
  const p = `td${++svgUid}-`;
  const defs = `<defs>
    <linearGradient id="${p}steel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1a5c4c"/><stop offset="48%" stop-color="#0e463a"/><stop offset="100%" stop-color="#082e26"/>
    </linearGradient>
    <radialGradient id="${p}face" cx="38%" cy="30%" r="82%">
      <stop offset="0%" stop-color="#1f6e58"/><stop offset="55%" stop-color="#0d4237"/><stop offset="100%" stop-color="#06231f"/>
    </radialGradient>
    <linearGradient id="${p}gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f2d878"/><stop offset="52%" stop-color="#c9a227"/><stop offset="100%" stop-color="#8a6f1d"/>
    </linearGradient>
  </defs>`;
  if (tierId === 'quiet') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 104 104" aria-hidden="true">${defs}
      <rect x="17" y="8" width="70" height="88" rx="12" fill="url(#${p}steel)" stroke="#7fc97f" stroke-width="3"/>
      <rect x="24" y="15" width="56" height="74" rx="8" fill="none" stroke="#a8dba8" stroke-width="1" opacity="0.45"/>
      <path d="${sunRays(52, 30, 4, 13, 200, 340, 7)}" stroke="#a8dba8" stroke-width="1.4" opacity="0.6"/>
      <circle cx="52" cy="50" r="16.5" fill="#082e26" stroke="url(#${p}gold)" stroke-width="2.5"/>
      <path d="${dialTicks(52, 50, 12.5, 15, 24, 2)}" stroke="#a8dba8" stroke-width="1.3"/>
      <path d="M52 50 L52 39" stroke="#e8c95e" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M52 50 L60 55" stroke="#e8c95e" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="52" cy="50" r="3.2" fill="url(#${p}gold)"/>
      ${rivet(28, 20, 2.2, '#0a352b', '#bfe8bf')}${rivet(76, 20, 2.2, '#0a352b', '#bfe8bf')}
      ${rivet(28, 84, 2.2, '#0a352b', '#bfe8bf')}${rivet(76, 84, 2.2, '#0a352b', '#bfe8bf')}
      <rect x="38" y="76" width="28" height="7" rx="2" fill="url(#${p}gold)" opacity="0.9"/>
      <path d="M42 79.5h20" stroke="#5d4a0e" stroke-width="1.4"/>
    </svg>`;
  }
  if (tierId === 'fortified') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 104 104" aria-hidden="true">${defs}
      <rect x="7" y="7" width="90" height="90" rx="10" fill="url(#${p}steel)" stroke="#e4572e" stroke-width="3.5"/>
      <rect x="7" y="7" width="90" height="40" rx="10" fill="#ffffff" opacity="0.05"/>
      <rect x="15" y="15" width="74" height="74" rx="7" fill="none" stroke="#e8c95e" stroke-width="1.2" opacity="0.5"/>
      <rect x="20" y="45" width="64" height="9" fill="#e4572e" opacity="0.55"/>
      <rect x="45" y="20" width="9" height="64" fill="#e4572e" opacity="0.55"/>
      <circle cx="52" cy="52" r="21" fill="#082e26" stroke="url(#${p}gold)" stroke-width="2.5"/>
      <path d="${dialTicks(52, 52, 16.5, 19.5, 24, 2)}" stroke="#e4572e" stroke-width="1.6"/>
      <g stroke="url(#${p}gold)" stroke-width="3.6" stroke-linecap="round">
        <path d="M52 38v9M52 57v9M38 52h9M57 52h9"/>
      </g>
      <circle cx="52" cy="52" r="4.6" fill="url(#${p}gold)"/>
      ${rivet(16, 16, 3.1, '#8a6f1d', '#f7e28b')}${rivet(88, 16, 3.1, '#8a6f1d', '#f7e28b')}
      ${rivet(16, 88, 3.1, '#8a6f1d', '#f7e28b')}${rivet(88, 88, 3.1, '#8a6f1d', '#f7e28b')}
      ${rivet(52, 13.5, 2.7, '#8a6f1d', '#f7e28b')}${rivet(52, 90.5, 2.7, '#8a6f1d', '#f7e28b')}
      ${rivet(13.5, 52, 2.7, '#8a6f1d', '#f7e28b')}${rivet(90.5, 52, 2.7, '#8a6f1d', '#f7e28b')}
      <path d="M26 96 l6 -6M38 96 l6 -6M50 96 l6 -6M62 96 l6 -6M74 96 l6 -6" stroke="#e4572e" stroke-width="2.4" opacity="0.65"/>
    </svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 104 104" aria-hidden="true">${defs}
    <circle cx="52" cy="52" r="44" fill="url(#${p}steel)" stroke="url(#${p}gold)" stroke-width="3.5"/>
    <circle cx="52" cy="52" r="44" fill="url(#${p}face)"/>
    <circle cx="52" cy="52" r="35.5" fill="none" stroke="#e8c95e" stroke-width="1" opacity="0.5"/>
    <circle cx="52" cy="52" r="29" fill="none" stroke="#04150f" stroke-width="2.5" opacity="0.55"/>
    <path d="${sunRays(52, 52, 21, 28, 0, 360, 24)}" stroke="#e8c95e" stroke-width="1.2" opacity="0.28"/>
    <g stroke="url(#${p}gold)" stroke-width="3.6" stroke-linecap="round">
      <path d="M52 34v8M52 62v8M34 52h8M62 52h8M39.5 39.5l5.5 5.5M59 59l5.5 5.5M64.5 39.5L59 45M45 59l-5.5 5.5"/>
    </g>
    <circle cx="52" cy="52" r="16.5" fill="none" stroke="url(#${p}gold)" stroke-width="3.4"/>
    <circle cx="52" cy="52" r="5" fill="url(#${p}gold)"/>
    <circle cx="50.4" cy="50.4" r="1.7" fill="#f7e28b"/>
    ${rivet(52, 12.5, 2.5, '#8a6f1d', '#f7e28b')}${rivet(52, 91.5, 2.5, '#8a6f1d', '#f7e28b')}
    ${rivet(12.5, 52, 2.5, '#8a6f1d', '#f7e28b')}${rivet(91.5, 52, 2.5, '#8a6f1d', '#f7e28b')}
    ${rivet(24, 24, 2.5, '#8a6f1d', '#f7e28b')}${rivet(80, 24, 2.5, '#8a6f1d', '#f7e28b')}
    ${rivet(24, 80, 2.5, '#8a6f1d', '#f7e28b')}${rivet(80, 80, 2.5, '#8a6f1d', '#f7e28b')}
  </svg>`;
}

// The big door on the crack screen: a stepped deco frame, a brushed
// steel leaf with etched sunburst and machined grooves, a spoked wheel
// on a gold hub. With .open the wheel spins, the leaf swings, and the
// treasure chamber glows behind it.
function bigDoorSVG(tierId, open) {
  const accent = tierId === 'quiet' ? '#7fc97f' : tierId === 'fortified' ? '#e4572e' : '#c9a227';
  const corner = (x, y) =>
    `<g transform="translate(${x} ${y})"><rect x="-6" y="-6" width="12" height="12" transform="rotate(45)" fill="url(#bd-gold)"/><rect x="-2.8" y="-2.8" width="5.6" height="5.6" transform="rotate(45)" fill="#07271f"/></g>`;
  const bolts = [[118, 36], [118, 200], [36, 118], [200, 118], [60, 60], [176, 60], [60, 176], [176, 176]]
    .map(([x, y]) => rivet(x, y, 3.6, '#8a6f1d', '#f7e28b')).join('');
  return `<svg class="vault-door${open ? ' open' : ''}" width="236" height="236" viewBox="0 0 236 236" aria-hidden="true">
    <defs>
      <linearGradient id="bd-steel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#1a5c4c"/><stop offset="48%" stop-color="#0e463a"/><stop offset="100%" stop-color="#082e26"/>
      </linearGradient>
      <radialGradient id="bd-face" cx="38%" cy="30%" r="82%">
        <stop offset="0%" stop-color="#21755e"/><stop offset="55%" stop-color="#0d4237"/><stop offset="100%" stop-color="#06231f"/>
      </radialGradient>
      <linearGradient id="bd-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f2d878"/><stop offset="52%" stop-color="#c9a227"/><stop offset="100%" stop-color="#8a6f1d"/>
      </linearGradient>
      <radialGradient id="bd-hub" cx="40%" cy="35%" r="78%">
        <stop offset="0%" stop-color="#f6e08a"/><stop offset="60%" stop-color="#c9a227"/><stop offset="100%" stop-color="#7c6216"/>
      </radialGradient>
      <linearGradient id="bd-bar" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f4dc7e"/><stop offset="55%" stop-color="#d9b83c"/><stop offset="100%" stop-color="#a07d1c"/>
      </linearGradient>
      <radialGradient id="bd-chamber" cx="50%" cy="40%" r="68%">
        <stop offset="0%" stop-color="#7a5514"/><stop offset="55%" stop-color="#3a2708"/><stop offset="100%" stop-color="#1c1204"/>
      </radialGradient>
      <clipPath id="bd-clip"><circle cx="118" cy="118" r="82"/></clipPath>
    </defs>
    <rect x="4" y="4" width="228" height="228" rx="20" fill="#05211b" stroke="url(#bd-gold)" stroke-width="2.5"/>
    <rect x="12" y="12" width="212" height="212" rx="15" fill="none" stroke="#c9a227" stroke-width="1" opacity="0.45"/>
    <rect x="19" y="19" width="198" height="198" rx="11" fill="none" stroke="#c9a227" stroke-width="0.8" opacity="0.25"/>
    ${corner(23, 23)}${corner(213, 23)}${corner(23, 213)}${corner(213, 213)}
    <g class="treasure">
      <circle cx="118" cy="118" r="84" fill="url(#bd-chamber)"/>
      <g clip-path="url(#bd-clip)">
        <ellipse cx="118" cy="104" rx="76" ry="58" fill="#e8c95e" opacity="0.14"/>
        ${goldBar(48, 158, 62, 16, 'bd-bar')}${goldBar(48, 141, 62, 16, 'bd-bar')}
        ${goldBar(126, 158, 62, 16, 'bd-bar')}${goldBar(126, 141, 62, 16, 'bd-bar')}
        ${goldBar(80, 124, 62, 16, 'bd-bar')}
        ${gem(66, 76, 34, 30, '#7fd4c9', '#2e7d72', '#d9f4ee')}
        ${gem(112, 64, 40, 36, '#e48ec2', '#8d4a6d', '#f9d7ea')}
        ${gem(158, 82, 30, 26, '#8ecae4', '#3d6d8a', '#dceffb')}
        <g fill="url(#bd-bar)" stroke="#6e5510" stroke-width="0.8">
          <circle cx="96" cy="112" r="6"/><circle cx="150" cy="116" r="6"/><circle cx="122" cy="106" r="5"/>
        </g>
        <g fill="#f7e28b"><path d="M96 92l1.8 4.2L102 98l-4.2 1.8L96 104l-1.8 -4.2L90 98l4.2 -1.8Z"/><path d="M168 122l1.4 3.2 3.2 1.4 -3.2 1.4 -1.4 3.2 -1.4 -3.2 -3.2 -1.4 3.2 -1.4Z"/></g>
        <rect x="30" y="168" width="176" height="34" fill="#000000" opacity="0.28"/>
      </g>
      <circle cx="118" cy="118" r="84" fill="none" stroke="#000000" stroke-opacity="0.4" stroke-width="7"/>
    </g>
    <g class="door-leaf">
      <circle cx="118" cy="118" r="87" fill="url(#bd-steel)" stroke="${accent}" stroke-width="4.5"/>
      <circle cx="118" cy="118" r="87" fill="url(#bd-face)"/>
      <path d="M52 66 A82 82 0 0 1 150 40" fill="none" stroke="#ffffff" stroke-width="7" opacity="0.07" stroke-linecap="round"/>
      <circle cx="118" cy="118" r="75" fill="none" stroke="#e8c95e" stroke-width="1.2" opacity="0.5"/>
      <circle cx="118" cy="118" r="68" fill="none" stroke="#04150f" stroke-width="3" opacity="0.5"/>
      <circle cx="118" cy="118" r="61" fill="none" stroke="#e8c95e" stroke-width="0.9" opacity="0.3"/>
      <g clip-path="url(#bd-clip)"><path d="${sunRays(118, 118, 42, 60, 0, 360, 36)}" stroke="#e8c95e" stroke-width="1.3" opacity="0.20"/></g>
      <path d="${dialTicks(118, 118, 63.5, 66.5, 48, 4)}" stroke="#e8c95e" stroke-width="1.4" opacity="0.65"/>
      <path d="M118 46 l7 10 h-14 Z" fill="url(#bd-gold)"/><path d="M118 190 l7 -10 h-14 Z" fill="url(#bd-gold)"/>
      <g class="wheel">
        <circle cx="118" cy="118" r="35" fill="none" stroke="url(#bd-gold)" stroke-width="7"/>
        <circle cx="118" cy="118" r="35" fill="none" stroke="#04150f" stroke-width="1.2" opacity="0.35"/>
        <g stroke="url(#bd-gold)" stroke-width="6.5" stroke-linecap="round">
          <path d="M118 83v15M118 138v15M83 118h15M138 118h15M93 93l10.5 10.5M132.5 132.5L143 143M143 93l-10.5 10.5M103.5 132.5L93 143"/>
        </g>
        <circle cx="118" cy="118" r="11" fill="url(#bd-hub)" stroke="#6e5510" stroke-width="1.5"/>
        <circle cx="118" cy="118" r="4.6" fill="#7fd4c9" stroke="#e8c95e" stroke-width="1.2"/>
      </g>
      <rect x="29" y="76" width="11" height="26" rx="2.5" fill="#082e26" stroke="#8a6f1d" stroke-width="1.4"/>
      <rect x="29" y="134" width="11" height="26" rx="2.5" fill="#082e26" stroke="#8a6f1d" stroke-width="1.4"/>
      ${bolts}
    </g>
  </svg>`;
}

// The master key, drawn along the key panel: its teeth light up one by
// one as the stolen letters collect above them.
function keySVG(filled) {
  const teeth = [0, 1, 2, 3, 4].map((i) =>
    `<rect class="tooth${i < filled ? ' lit' : ''}" x="${118 + i * 24}" y="30" width="11" height="${[17, 24, 14, 21, 18][i]}" fill="#c9a227"/>`,
  ).join('');
  return `<svg class="key-svg" width="248" height="58" viewBox="0 0 248 58" aria-hidden="true">
    <circle cx="30" cy="29" r="19" fill="none" stroke="#c9a227" stroke-width="5"/>
    <circle cx="30" cy="29" r="9.5" fill="none" stroke="#e8c95e" stroke-width="2.5"/>
    <rect x="47" y="25" width="188" height="8" rx="4" fill="#c9a227"/>
    <rect x="104" y="21" width="10" height="16" rx="3" fill="#e8c95e"/>
    ${teeth}
  </svg>`;
}

// The result-screen art: a treasure vault with its round door swung
// wide and the haul glowing inside, or the same door slammed and
// barred for a bust.
function resultArtSVG(ending) {
  const defs = `<defs>
    <linearGradient id="ra-bar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f4dc7e"/><stop offset="55%" stop-color="#d9b83c"/><stop offset="100%" stop-color="#a07d1c"/>
    </linearGradient>
    <linearGradient id="ra-gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f2d878"/><stop offset="52%" stop-color="#c9a227"/><stop offset="100%" stop-color="#8a6f1d"/>
    </linearGradient>
    <radialGradient id="ra-face" cx="38%" cy="30%" r="82%">
      <stop offset="0%" stop-color="#21755e"/><stop offset="55%" stop-color="#0d4237"/><stop offset="100%" stop-color="#06231f"/>
    </radialGradient>
    <radialGradient id="ra-chamber" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#7a5514"/><stop offset="55%" stop-color="#3a2708"/><stop offset="100%" stop-color="#1c1204"/>
    </radialGradient>
    <clipPath id="ra-clip"><circle cx="168" cy="76" r="56"/></clipPath>
  </defs>`;
  if (ending === 'BUSTED') {
    return `<svg width="320" height="160" viewBox="0 0 320 160" aria-hidden="true">${defs}
      <rect x="102" y="10" width="116" height="140" rx="12" fill="#2a0f08" stroke="#e4572e" stroke-width="3.5"/>
      <rect x="102" y="10" width="116" height="52" rx="12" fill="#ffffff" opacity="0.04"/>
      <rect x="112" y="20" width="96" height="120" rx="8" fill="none" stroke="#e4572e" stroke-width="1.2" opacity="0.5"/>
      <circle cx="160" cy="80" r="33" fill="#1c0a05" stroke="#e4572e" stroke-width="4"/>
      <path d="${dialTicks(160, 80, 26, 30, 24, 2)}" stroke="#e4572e" stroke-width="1.8"/>
      <g stroke="#e4572e" stroke-width="5" stroke-linecap="round">
        <path d="M160 52v13M160 95v13M132 80h13M175 80h13"/>
      </g>
      <circle cx="160" cy="80" r="6.5" fill="#e4572e"/>
      ${rivet(112, 20, 3, '#7c2d12', '#ffb59d')}${rivet(208, 20, 3, '#7c2d12', '#ffb59d')}
      ${rivet(112, 140, 3, '#7c2d12', '#ffb59d')}${rivet(208, 140, 3, '#7c2d12', '#ffb59d')}
      <g stroke="url(#ra-gold)" stroke-width="7" stroke-linecap="round">
        <path d="M92 26 L228 140"/><path d="M92 140 L228 26"/>
      </g>
      <g stroke="#e4572e" stroke-width="3" opacity="0.85">
        <path d="M58 24 l-15 -13M262 24 l15 -13M46 80 h-24M274 80 h24M58 136 l-15 13M262 136 l15 13"/>
      </g>
    </svg>`;
  }
  return `<svg width="320" height="160" viewBox="0 0 320 160" aria-hidden="true">${defs}
    <g stroke="#c9a227" stroke-width="2.6" opacity="0.38">
      <path d="${sunRays(168, 80, 62, 96, 180, 360, 9)}"/>
    </g>
    <circle cx="168" cy="76" r="58" fill="url(#ra-chamber)"/>
    <g clip-path="url(#ra-clip)">
      <ellipse cx="168" cy="66" rx="52" ry="40" fill="#e8c95e" opacity="0.15"/>
      ${goldBar(126, 104, 44, 12, 'ra-bar')}${goldBar(126, 91, 44, 12, 'ra-bar')}
      ${goldBar(172, 104, 44, 12, 'ra-bar')}${goldBar(172, 91, 44, 12, 'ra-bar')}
      ${goldBar(148, 78, 44, 12, 'ra-bar')}
      ${gem(130, 44, 24, 20, '#7fd4c9', '#2e7d72', '#d9f4ee')}
      ${gem(160, 36, 28, 24, '#e48ec2', '#8d4a6d', '#f9d7ea')}
      ${gem(192, 48, 20, 17, '#8ecae4', '#3d6d8a', '#dceffb')}
      <g fill="url(#ra-bar)" stroke="#6e5510" stroke-width="0.7"><circle cx="146" cy="70" r="4"/><circle cx="186" cy="72" r="4"/></g>
      <path d="M150 26l1.5 3.6 3.6 1.5 -3.6 1.5 -1.5 3.6 -1.5 -3.6 -3.6 -1.5 3.6 -1.5Z" fill="#f7e28b"/>
    </g>
    <circle cx="168" cy="76" r="58" fill="none" stroke="#000000" stroke-opacity="0.35" stroke-width="5"/>
    <circle cx="168" cy="76" r="62" fill="none" stroke="url(#ra-gold)" stroke-width="4"/>
    <g transform="translate(86 76)">
      <circle cx="0" cy="0" r="46" fill="url(#ra-face)" stroke="url(#ra-gold)" stroke-width="4"/>
      <circle cx="0" cy="0" r="36" fill="none" stroke="#e8c95e" stroke-width="1" opacity="0.5"/>
      <circle cx="0" cy="0" r="30" fill="none" stroke="#04150f" stroke-width="2.4" opacity="0.5"/>
      <g stroke="url(#ra-gold)" stroke-width="4.6" stroke-linecap="round">
        <path d="M0 -24v10M0 14v10M-24 0h10M14 0h10M-17 -17l7 7M10 10l7 7M17 -17l-7 7M-10 10l-7 7"/>
      </g>
      <circle cx="0" cy="0" r="12.5" fill="none" stroke="url(#ra-gold)" stroke-width="3.6"/>
      <circle cx="0" cy="0" r="3.6" fill="url(#ra-gold)"/>
      ${rivet(-32, -32, 2.6, '#8a6f1d', '#f7e28b')}${rivet(32, -32, 2.6, '#8a6f1d', '#f7e28b')}
      ${rivet(-32, 32, 2.6, '#8a6f1d', '#f7e28b')}${rivet(32, 32, 2.6, '#8a6f1d', '#f7e28b')}
    </g>
    ${goldBar(36, 132, 40, 11, 'ra-bar')}${goldBar(52, 121, 40, 11, 'ra-bar')}
    ${goldBar(238, 132, 40, 11, 'ra-bar')}
    ${gem(246, 108, 22, 18, '#7fd4c9', '#2e7d72', '#d9f4ee')}
    <g fill="url(#ra-bar)" stroke="#6e5510" stroke-width="0.7">
      <circle cx="112" cy="140" r="5"/><circle cx="126" cy="144" r="4"/><circle cx="216" cy="142" r="4.4"/>
    </g>
  </svg>`;
}

// Small stat icons for the choice cards (drawn in code, currentColor).
const ICON_LOOT = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.6" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M10 5.6 L11.5 8.5 L14.6 8.9 L12.3 11 L13 14 L10 12.3 L7 14 L7.7 11 L5.4 8.9 L8.5 8.5Z" fill="currentColor"/></svg>`;
const ICON_ALARM = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.6 a5.4 5.4 0 0 1 5.4 5.4 c0 3.9 1.2 4.9 1.2 4.9 H3.4 s1.2 -1 1.2 -4.9 A5.4 5.4 0 0 1 10 2.6Z" fill="currentColor"/><circle cx="10" cy="16.3" r="1.9" fill="currentColor"/></svg>`;
const ICON_EXIT = `<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.8" y="2.6" width="8.6" height="14.8" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8.6 10 h7.2 M13 6.9 L16.1 10 L13 13.1" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`;

const SCREENS = ['title', 'howto', 'choice', 'crack', 'master', 'result'];
function show(name) {
  for (const s of SCREENS) $('screen-' + s).classList.toggle('hidden', s !== name);
  // On the result screen the ledger carries the haul, so the key panel
  // drops its own copy — one history, told once.
  $('keypanel').classList.toggle('on-result', name === 'result');
}

// ---------- shared chrome ----------

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

function renderHud() {
  // On the success banner the run has already stepped past the cracked
  // night; the chrome still speaks of the night just finished.
  const effNight = state ? (bannerUp ? state.cracks.length - 1 : state.night) : 0;
  $('hud-night').textContent = state ? `NIGHT ${Math.min(effNight + 1, 5)} / 5` : 'NIGHT – / 5';
  $('hud-score').textContent = `SCORE ${state ? state.score : 0}`;
  const prog = $('progress');
  prog.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const done = state && (state.cracks.length > i || state.phase === 'over');
    const now = state && !done && effNight === i && state.phase !== 'over';
    const node = el('div', 'night-node' + (done ? ' done' : now ? ' now' : ''));
    node.appendChild(el('span', '', ROMAN[i]));
    prog.appendChild(node);
  }
  const segs = $('alarm-segments');
  segs.innerHTML = '';
  for (let i = 0; i < G.ALARM_MAX; i++) {
    const on = state && i < state.alarm;
    segs.appendChild(el('div', 'alarm-seg' + (on ? ' on' + (i >= 8 ? ' hot' : '') : '')));
  }
  $('alarm-count').textContent = `${state ? state.alarm : 0} / ${G.ALARM_MAX}`;
  $('alarmbar').classList.toggle('danger', !!state && state.alarm >= 9 && state.phase !== 'over');
}

function candidates() {
  if (!state) return 0;
  const key = [state.phase, state.night, state.alarm, state.stolen.join(''), state.current?.vault ?? ''].join('|');
  if (candidatesCache.key !== key) {
    candidatesCache = { key, value: G.masterCandidates(state) };
  }
  return candidatesCache.value;
}

function renderPanel() {
  $('key-visual').innerHTML = keySVG(state ? state.stolen.length : 0);
  const slots = $('key-slots');
  slots.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const s = el('div', 'key-slot' + (state && state.stolen[i] ? ' full' : ''));
    s.textContent = state && state.stolen[i] ? state.stolen[i].toUpperCase() : '';
    slots.appendChild(s);
  }
  const count = $('key-count');
  if (!state) count.innerHTML = 'Steal five letters, one a night, and they may just spell a way out.';
  else if (state.phase === 'over') count.innerHTML = state.masterWord
    ? `The key turned: <b>${state.masterWord.toUpperCase()}</b>.`
    : 'The key never turned.';
  else {
    const n = candidates();
    count.innerHTML = n > 0
      ? `<b>${n}</b> master key${n === 1 ? '' : 's'} still possible. The words stay secret.`
      : 'No master key can be made now — play for a clean getaway.';
  }
  const haul = $('haul-list');
  haul.innerHTML = '';
  if (!state || state.cracks.length === 0) {
    haul.appendChild(el('p', 'dim', 'Nothing yet. The night is young.'));
  } else {
    for (const c of state.cracks) {
      const row = el('div', 'haul-row');
      row.innerHTML = `N${c.night} <b>${c.vault.toUpperCase()}</b> → ${c.word.toUpperCase()} · stole <b>${c.letter.toUpperCase()}</b> · +${c.gained}`;
      haul.appendChild(row);
    }
  }
}

function renderAll() {
  renderHud();
  renderPanel();
}

// ---------- vault choice ----------

function renderChoice() {
  show('choice');
  renderAll();
  $('choice-title').textContent = `NIGHT ${state.night + 1} — PICK YOUR VAULT`;
  const n = candidates();
  $('choice-hint').textContent = n > 0
    ? `${n} master key${n === 1 ? '' : 's'} still possible after tonight. Weigh the loot, the alarm, and the letter you need.`
    : 'The master key is out of reach — tonight is about loot and staying free.';
  const wrap = $('vault-cards');
  wrap.innerHTML = '';
  const pair = state.run.nights[state.night];
  [pair.a, pair.b].forEach((vault, idx) => {
    const offer = G.vaultOffer(vault);
    const card = el('div', `vault-card tier-${offer.tier.id}`);
    const art = el('div', 'door-art');
    art.innerHTML = tierDoorSVG(offer.tier.id, 148);
    card.appendChild(art);
    card.appendChild(el('div', 'word', vault.toUpperCase()));
    const badge = el('span', `tier tier-${offer.tier.id}`, `${offer.tier.name} VAULT`);
    card.appendChild(badge);
    // The price of the vault at a glance, biggest first: what it can
    // pay, what it costs the alarm, how many ways in it hides.
    const stats = el('div', 'card-stats');
    const stat = (icon, num, label, cls = '') => {
      const s = el('div', 'stat ' + cls);
      s.innerHTML = `<span class="stat-icon">${icon}</span><span class="stat-num">${num}</span><span class="stat-label">${label}</span>`;
      return s;
    };
    stats.appendChild(stat(ICON_LOOT, offer.lootMax, 'BEST LOOT · PTS', 'stat-loot'));
    stats.appendChild(stat(ICON_ALARM, `+${offer.tier.alarm}`, 'ALARM WHEN OPENED', 'stat-alarm'));
    stats.appendChild(stat(ICON_EXIT, offer.exitTotal, 'WAYS IN', 'stat-exit'));
    card.appendChild(stats);
    // What each stealable letter does to the master key, priced exactly:
    // the count of keys still completable after taking that letter.
    const impact = el('div', 'key-impact');
    impact.appendChild(el('div', 'ki-label', 'MASTER KEYS LEFT AFTER YOU STEAL…'));
    const chips = el('div', 'ki-chips');
    for (const [ch, words] of offer.exits) {
      if (!words.length) continue;
      const n = G.candidatesAfter(state, vault, ch);
      const chip = el('span', 'ki-chip' + (n === 0 ? ' dead' : ''));
      chip.innerHTML = `<b>${ch.toUpperCase()}</b> → ${n === 0 ? 'key lost' : n}`;
      chip.title = n === 0
        ? `Stealing ${ch.toUpperCase()} tonight ends the master key`
        : `Stealing ${ch.toUpperCase()} leaves ${n} master keys possible`;
      chips.appendChild(chip);
    }
    impact.appendChild(chips);
    card.appendChild(impact);
    card.appendChild(el('div', 'pick', `Click — or press ${idx + 1} — to rob this vault`));
    card.addEventListener('click', () => chooseVault(idx === 0 ? 'a' : 'b'));
    wrap.appendChild(card);
  });
}

// ---------- cracking ----------

function newCrack() {
  return { letter: null, rack: [], slots: [null, null, null, null] };
}

function chooseVault(which) {
  G.chooseVault(state, which);
  lastOffer = state.current;
  crack = newCrack();
  bannerUp = false;
  renderCrack();
}

function stealLetter(ch) {
  if (crack.letter) return;
  const offer = state.current;
  if (!offer || (offer.exits.get(ch) ?? []).length === 0) {
    setMessage('crack', `The ${ch.toUpperCase()} is welded in — no word survives without it.`, 'bad');
    return;
  }
  crack.letter = ch;
  const rest = offer.vault.replace(ch, '');
  crack.rack = [...rest].map((c) => ({ ch: c, used: false }));
  crack.slots = [null, null, null, null];
  setMessage('crack', `You pocket the ${ch.toUpperCase()}. Now leave a word behind.`, '');
  renderCrack();
}

function unsteal() {
  crack = newCrack();
  setMessage('crack', 'You slip the letter back. Choose again.', '');
  renderCrack();
}

function placeRackTile(i) {
  const t = crack.rack[i];
  if (!t || t.used) return;
  const j = crack.slots.indexOf(null);
  if (j < 0) return;
  t.used = true;
  crack.slots[j] = i;
  renderCrack();
}

function placeLetter(ch) {
  const i = crack.rack.findIndex((t) => !t.used && t.ch === ch);
  if (i >= 0) placeRackTile(i);
}

function unplaceSlot(j) {
  const i = crack.slots[j];
  if (i === null) return;
  crack.rack[i].used = false;
  crack.slots[j] = null;
  renderCrack();
}

function clearSlots() {
  for (const t of crack.rack) t.used = false;
  crack.slots = [null, null, null, null];
  renderCrack();
}

function crackWord() {
  if (crack.slots.includes(null)) return '';
  return crack.slots.map((i) => crack.rack[i].ch).join('');
}

function submitCrack() {
  if (bannerUp) return;
  const word = crackWord();
  if (!crack.letter || word.length < 4) return;
  const letter = crack.letter;
  bannerNight = state.night;
  const res = G.submitCrack(state, letter, word);
  if (!res.ok) {
    if (res.busted) return renderResult();
    setMessage('crack', `${word.toUpperCase()} is not a word — the alarm creeps up. (+1)`, 'bad');
    renderHud();
    return;
  }
  if (state.phase === 'over') return renderResult(); // busted on the crack itself
  // Hold on the success banner: the open door, the loot, the stolen
  // letter and the updated key panel all stay on screen together until
  // the player chooses to move on.
  bannerUp = true;
  setMessage('crack', '', '');
  const n = candidates();
  $('banner-detail').innerHTML =
    `<b>${word.toUpperCase()}</b> slips you out with <b>+${res.gained} pts</b>.<br>` +
    `The <b>${letter.toUpperCase()}</b> joins your key — ` +
    (n > 0 ? `<b>${n}</b> master key${n === 1 ? '' : 's'} still possible.` : 'no master key can be made now.');
  renderCrack();
}

// Move on from the success banner to whatever the night brought next.
function continueCrack() {
  if (!bannerUp) return;
  bannerUp = false;
  crack = null;
  if (state.phase === 'choice') renderChoice();
  else if (state.phase === 'master') renderMaster();
  else renderResult();
}

// Set the crack table to a complete play at once (screenshot driver).
function crackWith(letter, word) {
  stealLetter(letter);
  for (const ch of word) placeLetter(ch);
  submitCrack();
}

function setMessage(which, text, kind) {
  const m = $(which + '-message');
  m.textContent = text;
  m.className = 'message' + (kind ? ' ' + kind : '');
}

function renderCrack() {
  show('crack');
  renderAll();
  // On the success banner the table tidies itself away: the spent rack
  // and the dead buttons go, the made word and the open door stay, and
  // the banner with its CONTINUE takes the stage.
  $('screen-crack').classList.toggle('banner-mode', bannerUp);
  $('label-vault').textContent = bannerUp
    ? 'THE VAULT WORD — CRACKED'
    : 'THE VAULT WORD — CLICK A LETTER TO STEAL IT';
  const offer = state.current ?? lastOffer;
  // the door on the left: shut while you work, swung open on the banner
  $('vault-visual').innerHTML = bigDoorSVG(offer.tier.id, bannerUp);
  $('vault-caption').innerHTML =
    `<b>${offer.vault.toUpperCase()}</b> · ${offer.tier.name}<br>` +
    `pays ×${offer.tier.lootMult} · trips +${offer.tier.alarm} alarm`;
  $('crack-banner').classList.toggle('hidden', !bannerUp);
  $('crack-title').textContent = `NIGHT ${(bannerUp ? bannerNight : state.night) + 1} — CRACK THE ${offer.tier.name} VAULT`;
  $('crack-hint').textContent = bannerUp
    ? 'The vault is open and the take is yours. Catch your breath — then move on.'
    : crack.letter
      ? `Arrange the four letters left behind into a real word. Rarer words pay more; this vault pays ×${offer.tier.lootMult}.`
      : `Click a letter of ${offer.vault.toUpperCase()} to steal it. Welded letters stay put. Opening this vault trips +${offer.tier.alarm} alarm.`;
  // the vault word, one tile a letter
  const vw = $('vault-word');
  vw.innerHTML = '';
  const tiles = el('div', 'tiles');
  [...offer.vault].forEach((ch, i) => {
    const isStolen = crack.letter === ch && offer.vault.indexOf(ch) === i;
    const canSteal = (offer.exits.get(ch) ?? []).length > 0;
    const t = el('div', 'tile' + (isStolen ? ' stolen' : '') + (!canSteal ? ' welded' : ''), ch.toUpperCase());
    t.addEventListener('click', () => {
      if (bannerUp) return;
      crack.letter ? unsteal() : stealLetter(ch);
    });
    tiles.appendChild(t);
  });
  vw.appendChild(tiles);
  // the stolen letter, pocketed — with what it does to the master key
  const ss = $('stolen-slot');
  ss.innerHTML = '';
  ss.appendChild(el('span', 'label', 'STOLEN:'));
  if (crack.letter) {
    const t = el('div', 'tile in-slot', crack.letter.toUpperCase());
    t.title = 'Click to put it back';
    t.addEventListener('click', () => { if (!bannerUp) unsteal(); });
    ss.appendChild(t);
    const note = el('span', 'key-note');
    if (bannerUp) {
      note.innerHTML = '→ in the bag — watch the key panel';
    } else {
      const n = G.candidatesAfter(state, offer.vault, crack.letter);
      note.innerHTML = n > 0
        ? `→ <b>${n}</b> master key${n === 1 ? '' : 's'} still possible with it`
        : '→ this letter ends the master key — the loot had better be worth it';
    }
    ss.appendChild(note);
  } else {
    ss.appendChild(el('span', 'dim', 'nothing yet — click a letter above'));
  }
  // answer slots and the rack of remaining letters
  const slots = $('answer-slots');
  slots.innerHTML = '';
  crack.slots.forEach((rackIdx, j) => {
    const s = el('div', 'slot');
    if (rackIdx !== null) {
      const t = el('div', 'tile in-slot', crack.rack[rackIdx].ch.toUpperCase());
      t.addEventListener('click', () => { if (!bannerUp) unplaceSlot(j); });
      s.appendChild(t);
    }
    slots.appendChild(s);
  });
  const rack = $('tile-rack');
  rack.innerHTML = '';
  crack.rack.forEach((t, i) => {
    const tile = el('div', 'tile' + (t.used ? ' used' : ''), t.ch.toUpperCase());
    tile.addEventListener('click', () => { if (!bannerUp) placeRackTile(i); });
    rack.appendChild(tile);
  });
  $('btn-crack').disabled = bannerUp || !(crack.letter && !crack.slots.includes(null));
  $('btn-shuffle').disabled = bannerUp;
  $('btn-clear').disabled = bannerUp;
}

// ---------- the master key ----------

function newMaster() {
  return { rack: state.stolen.map((ch) => ({ ch, used: false })), slots: [null, null, null, null, null] };
}

function renderMaster() {
  show('master');
  renderAll();
  if (!master) master = newMaster();
  $('master-art').innerHTML = keySVG(master.slots.filter((s) => s !== null).length);
  const slots = $('master-slots');
  slots.innerHTML = '';
  master.slots.forEach((rackIdx, j) => {
    const s = el('div', 'slot');
    if (rackIdx !== null) {
      const t = el('div', 'tile in-slot', master.rack[rackIdx].ch.toUpperCase());
      t.addEventListener('click', () => {
        master.rack[rackIdx].used = false;
        master.slots[j] = null;
        renderMaster();
      });
      s.appendChild(t);
    }
    slots.appendChild(s);
  });
  const rack = $('master-rack');
  rack.innerHTML = '';
  master.rack.forEach((t, i) => {
    const tile = el('div', 'tile' + (t.used ? ' used' : ''), t.ch.toUpperCase());
    tile.addEventListener('click', () => {
      if (t.used) return;
      const j = master.slots.indexOf(null);
      if (j < 0) return;
      t.used = true;
      master.slots[j] = i;
      renderMaster();
    });
    rack.appendChild(tile);
  });
  $('btn-master-go').disabled = master.slots.includes(null);
}

function masterWord() {
  if (!master || master.slots.includes(null)) return '';
  return master.slots.map((i) => master.rack[i].ch).join('');
}

function submitMaster() {
  const res = G.submitMaster(state, masterWord());
  if (!res.ok) {
    setMessage('master', 'The key grinds and will not turn — that is not a word these letters make.', 'bad');
    return;
  }
  master = null;
  renderResult();
}

function masterWith(word) {
  if (!master) master = newMaster();
  for (const ch of word) {
    const i = master.rack.findIndex((t) => !t.used && t.ch === ch);
    if (i < 0) return;
    master.rack[i].used = true;
    master.slots[master.slots.indexOf(null)] = i;
  }
  submitMaster();
}

// ---------- the result ----------

const ENDINGS = {
  PERFECT: ['THE PERFECT HEIST', 'Every vault cracked, and the master key turned. The crew vanishes into legend.'],
  CLEAN: ['A CLEAN GETAWAY', 'Every vault cracked and the alarm never caught you. The key stays a story for another night.'],
  BUSTED: ['BUSTED!', 'The alarm hit its limit and the night ended in handcuffs. The haul is evidence now.'],
};

function renderResult() {
  show('result');
  renderAll();
  const [title, line] = ENDINGS[state.ending];
  // The hero side is the celebration: the opened vault, the title, the
  // score in big figures, the rating plaque, and the master key itself.
  $('result-art').innerHTML = resultArtSVG(state.ending);
  $('result-title').textContent = title;
  $('result-line').textContent = line;
  $('result-score').innerHTML =
    `<span class="score-label">FINAL SCORE</span>` +
    `<span class="final">${state.score}</span><span class="score-unit">pts</span>` +
    `<span class="rating">${G.ratingOf(state)}</span>`;
  const keyBox = $('result-key');
  keyBox.innerHTML = '';
  if (state.masterWord) {
    keyBox.appendChild(el('div', 'result-key-art')).innerHTML = keySVG(5);
    const tiles = el('div', 'key-word-tiles');
    for (const ch of state.masterWord) tiles.appendChild(el('span', 'mini-tile', ch.toUpperCase()));
    keyBox.appendChild(tiles);
    keyBox.appendChild(el('p', 'key-turned', `THE MASTER KEY TURNED · +${state.masterBonus} pts`));
  } else if (state.ending === 'CLEAN') {
    keyBox.appendChild(el('div', 'result-key-art dim')).innerHTML = keySVG(state.stolen.length);
    keyBox.appendChild(el('p', 'key-turned dim', 'THE KEY NEVER TURNED — THE HAUL IS YOURS ANYWAY'));
  }
  // The ledger side keeps the one detailed history of the night.
  const list = $('result-list');
  list.innerHTML = '';
  for (const c of state.cracks) {
    const row = el('div', 'haul-row');
    row.innerHTML = `NIGHT ${c.night} — <b>${c.vault.toUpperCase()}</b> cracked with <b>${c.word.toUpperCase()}</b>, stole <b>${c.letter.toUpperCase()}</b> · +${c.gained} pts`;
    list.appendChild(row);
  }
  const mrow = el('div', 'haul-row');
  mrow.innerHTML = state.masterWord
    ? `MASTER KEY — <b>${state.masterWord.toUpperCase()}</b> turned · +${state.masterBonus} pts`
    : 'MASTER KEY — never turned';
  list.appendChild(mrow);
  $('result-meta').innerHTML =
    `Run seed: <b>${state.seed}</b> · Alarm: ${state.alarm}/${G.ALARM_MAX} · Stolen: <b>${state.stolen.join(' ').toUpperCase()}</b>`;
}

// ---------- run control ----------

function startRun(seed) {
  state = G.newRun(seed);
  crack = null;
  master = null;
  bannerUp = false;
  lastOffer = null;
  candidatesCache = { key: '', value: 0 };
  renderChoice();
}

function boot() {
  $('btn-play').addEventListener('click', () => startRun(String(Math.floor(Math.random() * 1e9))));
  $('btn-howto').addEventListener('click', () => show('howto'));
  $('btn-howto-back').addEventListener('click', () => show(state ? currentScreen() : 'title'));
  $('btn-shuffle').addEventListener('click', () => {
    if (!crack) return;
    const rng = WH.createRng(Date.now());
    crack.rack = rng.shuffle(crack.rack);
    // rack indices changed: rebuild slot references by letter identity is
    // overkill — clearing the slots keeps it simple and predictable.
    for (const t of crack.rack) t.used = false;
    crack.slots = [null, null, null, null];
    renderCrack();
  });
  $('btn-clear').addEventListener('click', clearSlots);
  $('btn-crack').addEventListener('click', submitCrack);
  $('btn-continue').addEventListener('click', continueCrack);
  $('btn-master-clear').addEventListener('click', () => { master = newMaster(); renderMaster(); });
  $('btn-master-go').addEventListener('click', submitMaster);
  $('btn-master-leave').addEventListener('click', () => { G.leaveMaster(state); master = null; renderResult(); });
  $('btn-again').addEventListener('click', () => startRun(String(Math.floor(Math.random() * 1e9))));
  $('btn-replay').addEventListener('click', () => startRun(state.seed));
  document.addEventListener('keydown', onKey);
  renderHud();
  renderPanel();
}

function currentScreen() {
  if (!state) return 'title';
  return { choice: 'choice', crack: 'crack', master: 'master', over: 'result' }[state.phase] ?? 'title';
}

function onKey(e) {
  const visible = SCREENS.find((s) => !$('screen-' + s).classList.contains('hidden'));
  if (visible === 'title' && e.key === 'Enter') return startRun(String(Math.floor(Math.random() * 1e9)));
  if (visible === 'choice') {
    if (e.key === '1') chooseVault('a');
    if (e.key === '2') chooseVault('b');
    return;
  }
  if (visible === 'crack' && crack) {
    if (bannerUp) {
      if (e.key === 'Enter') continueCrack();
      return;
    }
    if (e.key === 'Enter') return submitCrack();
    if (e.key === 'Escape') return clearSlots();
    if (e.key === 'Backspace') {
      e.preventDefault();
      const filled = crack.slots.map((v, j) => (v !== null ? j : -1)).filter((j) => j >= 0);
      if (filled.length) unplaceSlot(filled[filled.length - 1]);
      else if (crack.letter) unsteal();
      return;
    }
    if (/^[a-zA-Z]$/.test(e.key)) {
      const ch = e.key.toLowerCase();
      if (!crack.letter) stealLetter(ch);
      else placeLetter(ch);
    }
    return;
  }
  if (visible === 'master' && master) {
    if (e.key === 'Enter') return submitMaster();
    if (e.key === 'Escape') { master = newMaster(); return renderMaster(); }
    if (e.key === 'Backspace') {
      e.preventDefault();
      const filled = master.slots.map((v, j) => (v !== null ? j : -1)).filter((j) => j >= 0);
      if (filled.length) {
        const j = filled[filled.length - 1];
        master.rack[master.slots[j]].used = false;
        master.slots[j] = null;
        renderMaster();
      }
      return;
    }
    if (/^[a-zA-Z]$/.test(e.key)) {
      const ch = e.key.toLowerCase();
      const i = master.rack.findIndex((t) => !t.used && t.ch === ch);
      if (i >= 0) {
        master.rack[i].used = true;
        master.slots[master.slots.indexOf(null)] = i;
        renderMaster();
      }
    }
  }
}

WH.ui = {
  boot,
  startRun,
  showHowto: () => show('howto'),
  chooseVault,
  stealLetter,
  placeLetter,
  crackWith,
  continueCrack,
  masterWith,
  getState: () => state,
};

})(window.WH = window.WH || {});
