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
// A vault door per security tier: QUIET is a slim single-dial door,
// GUARDED the classic round door, FORTIFIED a bolted double door.
function tierDoorSVG(tierId) {
  if (tierId === 'quiet') {
    return `<svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
      <rect x="18" y="10" width="68" height="84" rx="12" fill="#0e4a3a" stroke="#7fc97f" stroke-width="3"/>
      <rect x="27" y="19" width="50" height="66" rx="8" fill="none" stroke="#7fc97f" stroke-width="1.5" opacity="0.6"/>
      <circle cx="52" cy="46" r="14" fill="none" stroke="#a8dba8" stroke-width="3.5"/>
      <circle cx="52" cy="46" r="4" fill="#a8dba8"/>
      <path d="M52 32v6M52 54v6M38 46h6M60 46h6" stroke="#a8dba8" stroke-width="3"/>
      <rect x="40" y="72" width="24" height="5" rx="2.5" fill="#7fc97f" opacity="0.7"/>
    </svg>`;
  }
  if (tierId === 'fortified') {
    return `<svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
      <rect x="8" y="8" width="88" height="88" rx="10" fill="#4a2413" stroke="#e4572e" stroke-width="3.5"/>
      <rect x="17" y="17" width="70" height="70" rx="7" fill="none" stroke="#e8c95e" stroke-width="1.5" opacity="0.55"/>
      <circle cx="52" cy="52" r="19" fill="none" stroke="#e4572e" stroke-width="4"/>
      <circle cx="52" cy="52" r="5" fill="#e4572e"/>
      <path d="M52 33v8M52 63v8M33 52h8M63 52h8M39 39l6 6M59 59l6 6M65 39l-6 6M45 59l-6 6" stroke="#e4572e" stroke-width="3.5"/>
      <g fill="#e8c95e">
        <circle cx="15" cy="15" r="3"/><circle cx="89" cy="15" r="3"/><circle cx="15" cy="89" r="3"/><circle cx="89" cy="89" r="3"/>
        <circle cx="52" cy="13" r="3"/><circle cx="52" cy="91" r="3"/><circle cx="13" cy="52" r="3"/><circle cx="91" cy="52" r="3"/>
      </g>
      <rect x="24" y="24" width="56" height="6" fill="#e4572e" opacity="0.5"/>
      <rect x="24" y="74" width="56" height="6" fill="#e4572e" opacity="0.5"/>
    </svg>`;
  }
  return `<svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
    <circle cx="52" cy="52" r="42" fill="#0e4a3a" stroke="#c9a227" stroke-width="4"/>
    <circle cx="52" cy="52" r="33" fill="none" stroke="#e8c95e" stroke-width="1.5" opacity="0.6"/>
    <circle cx="52" cy="52" r="17" fill="none" stroke="#c9a227" stroke-width="4"/>
    <circle cx="52" cy="52" r="4.5" fill="#e8c95e"/>
    <path d="M52 35v7M52 62v7M35 52h7M62 52h7" stroke="#c9a227" stroke-width="4"/>
    <g fill="#e8c95e">
      <circle cx="52" cy="14" r="2.6"/><circle cx="52" cy="90" r="2.6"/><circle cx="14" cy="52" r="2.6"/><circle cx="90" cy="52" r="2.6"/>
      <circle cx="25" cy="25" r="2.6"/><circle cx="79" cy="25" r="2.6"/><circle cx="25" cy="79" r="2.6"/><circle cx="79" cy="79" r="2.6"/>
    </g>
  </svg>`;
}

// The big door on the crack screen. Closed, it is all wheel and rivets;
// with .open the wheel spins, the leaf swings, and the treasure shows.
function bigDoorSVG(tierId, open) {
  const accent = tierId === 'quiet' ? '#7fc97f' : tierId === 'fortified' ? '#e4572e' : '#c9a227';
  return `<svg class="vault-door${open ? ' open' : ''}" width="236" height="236" viewBox="0 0 236 236" aria-hidden="true">
    <rect x="6" y="6" width="224" height="224" rx="18" fill="#07271f" stroke="${accent}" stroke-width="3"/>
    <rect x="16" y="16" width="204" height="204" rx="13" fill="none" stroke="#c9a227" stroke-width="1.5" opacity="0.45"/>
    <defs><clipPath id="chamberClip"><circle cx="118" cy="118" r="84"/></clipPath></defs>
    <g class="treasure">
      <circle cx="118" cy="118" r="84" fill="#33200a"/>
      <g clip-path="url(#chamberClip)" transform="translate(18 0)">
        <rect x="52" y="152" width="60" height="15" fill="#c9a227"/><rect x="52" y="136" width="60" height="15" fill="#e8c95e"/>
        <rect x="118" y="152" width="60" height="15" fill="#e8c95e"/><rect x="118" y="136" width="60" height="15" fill="#c9a227"/>
        <rect x="84" y="120" width="60" height="15" fill="#c9a227"/>
        <polygon points="76,84 92,104 60,104" fill="#7fd4c9"/><polygon points="122,74 142,100 102,100" fill="#e48ec2"/>
        <polygon points="164,88 180,108 148,108" fill="#8ecae4"/>
        <circle cx="98" cy="112" r="5" fill="#e8c95e"/><circle cx="156" cy="116" r="5" fill="#e8c95e"/>
      </g>
    </g>
    <g class="door-leaf">
      <circle cx="118" cy="118" r="86" fill="#0d4237" stroke="${accent}" stroke-width="5"/>
      <circle cx="118" cy="118" r="70" fill="none" stroke="#e8c95e" stroke-width="1.5" opacity="0.55"/>
      <g class="wheel">
        <circle cx="118" cy="118" r="34" fill="none" stroke="${accent}" stroke-width="6"/>
        <circle cx="118" cy="118" r="8" fill="${accent}"/>
        <path d="M118 84v14M118 138v14M84 118h14M138 118h14M94 94l10 10M132 132l10 10M142 94l-10 10M104 132l-10 10" stroke="${accent}" stroke-width="6"/>
      </g>
      <g fill="#e8c95e">
        <circle cx="118" cy="40" r="3.4"/><circle cx="118" cy="196" r="3.4"/><circle cx="40" cy="118" r="3.4"/><circle cx="196" cy="118" r="3.4"/>
        <circle cx="63" cy="63" r="3.4"/><circle cx="173" cy="63" r="3.4"/><circle cx="63" cy="173" r="3.4"/><circle cx="173" cy="173" r="3.4"/>
      </g>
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

// The result-screen art: an opened vault spilling gold and gems for a
// getaway, or the same door slammed and barred for a bust.
function resultArtSVG(ending) {
  if (ending === 'BUSTED') {
    return `<svg width="300" height="150" viewBox="0 0 300 150" aria-hidden="true">
      <rect x="95" y="12" width="110" height="126" rx="10" fill="#2a0f08" stroke="#e4572e" stroke-width="3.5"/>
      <circle cx="150" cy="75" r="30" fill="none" stroke="#e4572e" stroke-width="5"/>
      <circle cx="150" cy="75" r="6" fill="#e4572e"/>
      <path d="M150 45v12M150 93v12M120 75h12M168 75h12" stroke="#e4572e" stroke-width="5"/>
      <g stroke="#e8c95e" stroke-width="6">
        <path d="M88 30 L212 118"/><path d="M88 118 L212 30"/>
      </g>
      <g stroke="#e4572e" stroke-width="3" opacity="0.85">
        <path d="M52 22 l-14 -12M248 22 l14 -12M40 75 h-22M260 75 h22M52 128 l-14 12M248 128 l14 12"/>
      </g>
    </svg>`;
  }
  return `<svg width="300" height="150" viewBox="0 0 300 150" aria-hidden="true">
    <g stroke="#c9a227" stroke-width="3" opacity="0.4">
      <path d="M150 70 L28 14"/><path d="M150 70 L66 4"/><path d="M150 70 L234 4"/><path d="M150 70 L272 14"/>
      <path d="M150 70 L16 66"/><path d="M150 70 L284 66"/>
    </g>
    <rect x="88" y="10" width="124" height="130" rx="10" fill="#07271f" stroke="#c9a227" stroke-width="3"/>
    <g>
      <rect x="104" y="104" width="56" height="15" fill="#c9a227"/><rect x="104" y="88" width="56" height="15" fill="#e8c95e"/>
      <rect x="140" y="104" width="56" height="15" fill="#e8c95e"/><rect x="140" y="88" width="56" height="15" fill="#c9a227"/>
      <rect x="122" y="72" width="56" height="15" fill="#c9a227"/>
      <polygon points="118,34 134,54 102,54" fill="#7fd4c9"/><polygon points="156,26 176,50 136,50" fill="#e48ec2"/>
      <polygon points="188,40 202,58 174,58" fill="#8ecae4"/>
      <circle cx="128" cy="64" r="4.5" fill="#e8c95e"/><circle cx="168" cy="66" r="4.5" fill="#e8c95e"/>
      <polygon points="70,132 84,118 92,132" fill="#c9a227"/><polygon points="216,132 228,120 236,132" fill="#e8c95e"/>
      <circle cx="58" cy="134" r="5" fill="#7fd4c9"/><circle cx="246" cy="134" r="5" fill="#e48ec2"/>
    </g>
  </svg>`;
}

const SCREENS = ['title', 'howto', 'choice', 'crack', 'master', 'result'];
function show(name) {
  for (const s of SCREENS) $('screen-' + s).classList.toggle('hidden', s !== name);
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
    art.innerHTML = tierDoorSVG(offer.tier.id);
    card.appendChild(art);
    card.appendChild(el('div', 'word', vault.toUpperCase()));
    const badge = el('span', `tier tier-${offer.tier.id}`, `${offer.tier.name} VAULT`);
    card.appendChild(badge);
    const table = el('table');
    const rows = [
      ['Ways in', `${offer.exitTotal} escapes`],
      ['Best loot', `up to ${offer.lootMax} pts`],
      ['Alarm when opened', `+${offer.tier.alarm}`],
    ];
    for (const [k, v] of rows) {
      const tr = el('tr');
      tr.appendChild(el('td', '', k));
      tr.appendChild(el('td', '', v));
      table.appendChild(tr);
    }
    card.appendChild(table);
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
  $('result-art').innerHTML = resultArtSVG(state.ending);
  $('result-title').textContent = title;
  $('result-line').textContent = line;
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
  $('result-score').innerHTML =
    `FINAL SCORE <span class="final">${state.score}</span> pts<br>` +
    `<span class="rating">${G.ratingOf(state)}</span><br>` +
    `Run seed: <b>${state.seed}</b> · Alarm: ${state.alarm}/${G.ALARM_MAX}`;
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
