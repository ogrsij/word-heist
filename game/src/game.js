// game.js — the WORD HEIST state machine, with no DOM in it: deal a run,
// choose a vault, steal a letter, crack the vault with an anagram, watch
// the alarm, and finish with the master key. The UI drives this; the
// balance simulator plays it headlessly through the same calls.
(function (WH) {
'use strict';

const D = WH.dictionary;
const V = WH.vaults;

// ---- scoring knobs (tuned by the balance simulation) ----
const ALARM_MAX = V.ALARM_MAX; // the alarm bar has 12 pips; fill it and you are caught
const LEVEL_BASE4 = { 10: 20, 20: 30, 35: 45, 40: 60, 50: 80, 55: 100, 60: 125, 70: 155 };
const LEVEL_BASE5 = { 10: 40, 20: 60, 35: 90, 40: 120, 50: 160 };
const MASTER_BASE = 400;
const LETTER_VALUES = {
  e: 1, a: 1, i: 1, o: 1, n: 1, r: 1, t: 1, l: 1, s: 1, u: 1,
  d: 2, g: 2, b: 3, c: 3, m: 3, p: 3, f: 4, h: 4, v: 4, w: 4, y: 4,
  k: 5, j: 8, x: 8, q: 10, z: 10,
};

function wordScore4(word) {
  let letters = 0;
  for (const ch of word) letters += LETTER_VALUES[ch] ?? 1;
  return (LEVEL_BASE4[D.levelOf4(word)] ?? 20) + 2 * letters;
}

function masterBonus(word) {
  return MASTER_BASE + (LEVEL_BASE5[D.levelOf5(word)] ?? 40);
}

// What a vault offers, as the choice screen shows it: its tier, how many
// escapes it has, and the best score one escape can pay.
function vaultOffer(vault) {
  const tier = V.tierOf(vault);
  const exits = D.exitsOf(vault);
  let exitTotal = 0;
  let lootMax = 0;
  for (const words of exits.values()) {
    exitTotal += words.length;
    for (const w of words) lootMax = Math.max(lootMax, Math.round(wordScore4(w) * tier.lootMult));
  }
  return { vault, tier, exits, exitTotal, lootMax };
}

function newRun(seed) {
  const run = V.generateRun(seed);
  return {
    seed,
    run,
    night: 0,
    phase: 'choice', // choice -> crack -> (choice | master) -> over
    alarm: 0,
    score: 0,
    stolen: [],
    cracks: [],
    current: null, // the vaultOffer being cracked
    ending: null, // 'PERFECT' | 'CLEAN' | 'BUSTED'
    masterWord: null,
    masterBonus: 0,
  };
}

// Master keys still reachable from here, on routes that stay under the
// alarm bar. While a vault is being cracked the night's other vault is
// already gone, so it counts for nothing.
function masterCandidates(state) {
  if (state.phase === 'master' || state.phase === 'over') {
    let n = 0;
    const key = D.sortedLetters(state.stolen.join(''));
    for (const w of D.words5) if (D.sortedLetters(w) === key) n++;
    return n;
  }
  let nights = state.run.nights;
  if (state.phase === 'crack' && state.current) {
    nights = nights.slice();
    nights[state.night] = { a: state.current.vault, b: state.current.vault };
  }
  return V.masterCandidateCount(nights, state.night, state.stolen, state.alarm);
}

// Master keys that would remain if, tonight, the player robbed `vault`
// and stole `letter` from it — the number the choice and crack screens
// show next to every letter, so a steal's effect on the key is never a
// surprise. Zero also when that vault's alarm would end the run.
function candidatesAfter(state, vault, letter) {
  const alarm = state.alarm + V.tierOf(vault).alarm;
  if (alarm >= ALARM_MAX) return 0;
  const stolen = [...state.stolen, letter];
  if (state.night >= 4) {
    const key = D.sortedLetters(stolen.join(''));
    let n = 0;
    for (const w of D.words5) if (D.sortedLetters(w) === key) n++;
    return n;
  }
  return V.masterCandidateCount(state.run.nights, state.night + 1, stolen, alarm);
}

function chooseVault(state, which) {
  const pair = state.run.nights[state.night];
  state.current = vaultOffer(which === 'a' ? pair.a : pair.b);
  state.phase = 'crack';
  return state.current;
}

// One crack attempt. `letter` is the stolen letter, `word` the arrangement
// of the other four. A word that is not among that letter's escapes trips
// the alarm by one; a good crack pays out and trips the vault's own alarm.
function submitCrack(state, letter, word) {
  const offer = state.current;
  const words = offer.exits.get(letter) ?? [];
  if (!words.includes(word)) {
    state.alarm += 1;
    if (state.alarm >= ALARM_MAX) {
      state.ending = 'BUSTED';
      state.phase = 'over';
    }
    return { ok: false, alarm: state.alarm, busted: state.ending === 'BUSTED' };
  }
  const gained = Math.round(wordScore4(word) * offer.tier.lootMult);
  state.score += gained;
  state.alarm += offer.tier.alarm;
  state.stolen.push(letter);
  state.cracks.push({
    night: state.night + 1,
    vault: offer.vault,
    tier: offer.tier.id,
    letter,
    word,
    gained,
  });
  state.current = null;
  if (state.alarm >= ALARM_MAX) {
    state.ending = 'BUSTED';
    state.phase = 'over';
  } else if (state.night >= 4) {
    state.phase = 'master';
  } else {
    state.night += 1;
    state.phase = 'choice';
  }
  return { ok: true, gained, alarm: state.alarm, busted: state.ending === 'BUSTED' };
}

function submitMaster(state, word) {
  if (!D.isWord5(word) || D.sortedLetters(word) !== D.sortedLetters(state.stolen.join(''))) {
    return { ok: false };
  }
  state.masterWord = word;
  state.masterBonus = masterBonus(word);
  state.score += state.masterBonus;
  state.ending = 'PERFECT';
  state.phase = 'over';
  return { ok: true, bonus: state.masterBonus };
}

function leaveMaster(state) {
  state.ending = 'CLEAN';
  state.phase = 'over';
  return { ok: true };
}

function ratingOf(state) {
  if (state.ending === 'BUSTED') return 'RED-HANDED';
  if (state.ending === 'PERFECT') return state.score >= 1300 ? 'LEGENDARY PHANTOM' : 'MASTER OF THE CRAFT';
  if (state.ending === 'CLEAN') return state.score >= 900 ? 'SMOOTH OPERATOR' : 'SMALL-TIME, BUT FREE';
  return '';
}

WH.game = {
  ALARM_MAX,
  wordScore4,
  masterBonus,
  vaultOffer,
  newRun,
  masterCandidates,
  candidatesAfter,
  chooseVault,
  submitCrack,
  submitMaster,
  leaveMaster,
  ratingOf,
};

})(window.WH = window.WH || {});
