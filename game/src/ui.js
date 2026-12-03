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

const SCREENS = ['title', 'howto', 'choice', 'crack', 'master', 'result'];
function show(name) {
  for (const s of SCREENS) $('screen-' + s).classList.toggle('hidden', s !== name);
}

// ---------- shared chrome ----------

function renderHud() {
  $('hud-night').textContent = state ? `NIGHT ${Math.min(state.night + 1, 5)} / 5` : 'NIGHT – / 5';
  $('hud-score').textContent = `SCORE ${state ? state.score : 0}`;
  const pips = $('hud-alarm');
  pips.innerHTML = '';
  for (let i = 0; i < G.ALARM_MAX; i++) {
    const p = el('span', 'pip' + (state && i < state.alarm ? ' on' : ''));
    pips.appendChild(p);
  }
}

function candidates() {
  if (!state) return 0;
  const key = [state.phase, state.night, state.stolen.join(''), state.current?.vault ?? ''].join('|');
  if (candidatesCache.key !== key) {
    candidatesCache = { key, value: G.masterCandidates(state) };
  }
  return candidatesCache.value;
}

function renderPanel() {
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
    const card = el('div', 'vault-card');
    const door = el('div', 'door-mini', vault[0].toUpperCase());
    card.appendChild(door);
    card.appendChild(el('div', 'word', vault.toUpperCase()));
    const badge = el('span', `tier tier-${offer.tier.id}`, `${offer.tier.name} VAULT`);
    card.appendChild(badge);
    const table = el('table');
    const rows = [
      ['Ways in', `${offer.exitTotal} escapes`],
      ['Best loot', `up to ${offer.lootMax} pts`],
      ['Alarm when opened', `+${offer.tier.alarm}`],
      ['Letters on offer', [...offer.exits.keys()].filter((ch) => offer.exits.get(ch).length > 0).map((c) => c.toUpperCase()).join(' · ')],
    ];
    for (const [k, v] of rows) {
      const tr = el('tr');
      tr.appendChild(el('td', '', k));
      tr.appendChild(el('td', '', v));
      table.appendChild(tr);
    }
    card.appendChild(table);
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
  crack = newCrack();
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
  const word = crackWord();
  if (!crack.letter || word.length < 4) return;
  const res = G.submitCrack(state, crack.letter, word);
  if (!res.ok) {
    if (res.busted) return renderResult();
    setMessage('crack', `${word.toUpperCase()} is not a word — the alarm creeps up. (+1)`, 'bad');
    renderHud();
    return;
  }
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
  const offer = state.current;
  $('crack-title').textContent = `NIGHT ${state.night + 1} — CRACK THE ${offer.tier.name} VAULT`;
  $('crack-hint').textContent = crack.letter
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
    t.addEventListener('click', () => (crack.letter ? unsteal() : stealLetter(ch)));
    tiles.appendChild(t);
  });
  vw.appendChild(tiles);
  // the stolen letter, pocketed
  const ss = $('stolen-slot');
  ss.innerHTML = '';
  ss.appendChild(el('span', 'label', 'STOLEN:'));
  if (crack.letter) {
    const t = el('div', 'tile in-slot', crack.letter.toUpperCase());
    t.title = 'Click to put it back';
    t.addEventListener('click', unsteal);
    ss.appendChild(t);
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
      t.addEventListener('click', () => unplaceSlot(j));
      s.appendChild(t);
    }
    slots.appendChild(s);
  });
  const rack = $('tile-rack');
  rack.innerHTML = '';
  crack.rack.forEach((t, i) => {
    const tile = el('div', 'tile' + (t.used ? ' used' : ''), t.ch.toUpperCase());
    tile.addEventListener('click', () => placeRackTile(i));
    rack.appendChild(tile);
  });
  $('btn-crack').disabled = !(crack.letter && !crack.slots.includes(null));
}

// ---------- the master key ----------

function newMaster() {
  return { rack: state.stolen.map((ch) => ({ ch, used: false })), slots: [null, null, null, null, null] };
}

function renderMaster() {
  show('master');
  renderAll();
  if (!master) master = newMaster();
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
    `Rating: <b>${G.ratingOf(state)}</b> · Run seed: <b>${state.seed}</b> · Alarm: ${state.alarm}/${G.ALARM_MAX}`;
}

// ---------- run control ----------

function startRun(seed) {
  state = G.newRun(seed);
  crack = null;
  master = null;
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
  masterWith,
  getState: () => state,
};

})(window.WH = window.WH || {});
