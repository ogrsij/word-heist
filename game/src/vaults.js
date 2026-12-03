// vaults.js — the vault pool, the security tiers, and the seeded dealing of
// a run: five nights, two vaults a night, built so that at least one route
// through the run steals exactly the letters of a real 5-letter word — the
// master key is always completable at the start, if the player finds it.
(function (WH) {
'use strict';

const D = WH.dictionary;

// A vault worth robbing: at least 3 different letters can be stolen from it
// and they open at least 4 words between them, so the player always has a
// real choice and more than one way out.
const POOL = D.words5.filter((v) => {
  const exits = D.exitsOf(v);
  let good = 0;
  let total = 0;
  for (const words of exits.values()) {
    if (words.length > 0) good++;
    total += words.length;
  }
  return good >= 3 && total >= 4;
});

// Security tiers, from how many escapes a vault offers. A quiet vault is
// easy to crack but pays common words; a fortified one hides the rare words
// behind very few escapes, pays a premium, and trips more alarm.
const TIERS = [
  { id: 'quiet', name: 'QUIET', minExits: 12, lootMult: 1.0, alarm: 1 },
  { id: 'guarded', name: 'GUARDED', minExits: 7, lootMult: 1.3, alarm: 2 },
  { id: 'fortified', name: 'FORTIFIED', minExits: 0, lootMult: 1.7, alarm: 3 },
];

const tierCache = new Map();
function tierOf(vault) {
  let tier = tierCache.get(vault);
  if (tier) return tier;
  const n = D.exitCount(vault);
  tier = TIERS[TIERS.length - 1];
  for (const t of TIERS) if (n >= t.minExits) { tier = t; break; }
  tierCache.set(vault, tier);
  return tier;
}

// Vaults from which `letter` can be stolen (removing it leaves a word).
const vaultsByStealable = new Map();
for (const v of POOL) {
  for (const ch of D.stealableLetters(v)) {
    if (!vaultsByStealable.has(ch)) vaultsByStealable.set(ch, []);
    vaultsByStealable.get(ch).push(v);
  }
}

// Every multiset of 5 stolen letters a player can end with, playing from
// `night` onward with `stolen` already in the bag: walk both vaults of each
// remaining night and every letter that can be stolen from each.
function reachableFinalKeys(nights, night, stolen) {
  const found = new Set();
  const walk = (n, bag) => {
    if (n >= nights.length) {
      found.add(D.sortedLetters(bag.join('')));
      return;
    }
    for (const vault of [nights[n].a, nights[n].b]) {
      for (const ch of D.stealableLetters(vault)) {
        bag.push(ch);
        walk(n + 1, bag);
        bag.pop();
      }
    }
  };
  walk(night, stolen.slice());
  return found;
}

// How many real 5-letter words the stolen letters can still become, given
// the nights left. Only the count is ever shown to the player, never words.
function masterCandidateCount(nights, night, stolen) {
  const finals = reachableFinalKeys(nights, night, stolen);
  let n = 0;
  for (const w of D.words5) if (finals.has(D.sortedLetters(w))) n++;
  return n;
}

// One concrete route to a master key from the current position, or null:
// a list of { night, vault, letter, word } plus the master word it builds.
// Used to verify the guarantee and to script the screenshot playthrough.
// The letters a word needs can be stolen in any order across the nights,
// so assigning them is a small backtracking search, not a fixed order.
function planMasterRoute(nights, night, stolen) {
  const finals = reachableFinalKeys(nights, night, stolen);
  for (const target of D.words5) {
    if (!finals.has(D.sortedLetters(target))) continue;
    const need = [...target];
    for (const ch of stolen) {
      const i = need.indexOf(ch);
      if (i >= 0) need.splice(i, 1);
    }
    const steps = assignLetters(nights, night, need);
    if (steps) return { steps, masterWord: target };
  }
  return null;
}

function assignLetters(nights, n, need) {
  if (n >= nights.length) return need.length === 0 ? [] : null;
  // Quieter vaults first, so the route this finds is one a careful crew
  // can actually survive: the guarantee is a route that does not, by
  // itself, fill the alarm bar.
  const pair = [nights[n].a, nights[n].b].sort((x, y) => tierOf(x).alarm - tierOf(y).alarm);
  for (const ch of new Set(need)) {
    for (const vault of pair) {
      const words = D.exitsOf(vault).get(ch) ?? [];
      if (words.length === 0) continue;
      const rest = need.slice();
      rest.splice(rest.indexOf(ch), 1);
      const tail = assignLetters(nights, n + 1, rest);
      if (tail) return [{ night: n, vault, letter: ch, word: words[0] }, ...tail];
    }
  }
  return null;
}

// Deal a run. One letter of the hidden master word is assigned to each
// night; that night's pair always contains a vault the letter can be
// stolen from, so a perfect route exists before the first move is made.
// The route vaults lean quiet — the key must be winnable without the
// alarm alone ending the run — and a dealt run is only accepted when
// its planned master route trips at most ROUTE_ALARM_MAX alarm, leaving
// slack for a mistake or two. The loud vaults wait as decoys, tempting
// the crew with loot the key does not need.
const ROUTE_ALARM_MAX = 10;

function generateRun(seed) {
  const rng = WH.createRng(seed);
  // The hidden master word: a fairly common 5-letter word whose letters can
  // each be sourced from at least a handful of vaults.
  const targets = D.words5.filter(
    (w) => D.levelOf5(w) <= 35 && [...new Set(w)].every((ch) => (vaultsByStealable.get(ch) ?? []).length >= 8),
  );
  let best = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const used = new Set();
    const target = rng.pick(targets);
    const letters = rng.shuffle([...target]);
    const fresh = (list) => {
      const options = list.filter((v) => !used.has(v));
      return options.length ? rng.pick(options) : rng.pick(list);
    };
    // A route vault for `letter`, preferring the quietest tier on offer.
    const routeFor = (letter) => {
      const options = (vaultsByStealable.get(letter) ?? []).filter((v) => !used.has(v));
      if (!options.length) return fresh(vaultsByStealable.get(letter));
      const minAlarm = Math.min(...options.map((v) => tierOf(v).alarm));
      return rng.pick(options.filter((v) => tierOf(v).alarm === minAlarm));
    };
    const nights = [];
    for (let n = 0; n < 5; n++) {
      const route = routeFor(letters[n]);
      used.add(route);
      // The decoy: prefer the opposite temper of vault, so the choice bites.
      const routeTier = tierOf(route).id;
      const decoys = POOL.filter((v) => !used.has(v) && tierOf(v).id !== routeTier);
      const decoy = decoys.length ? rng.pick(decoys) : fresh(POOL);
      used.add(decoy);
      nights.push(rng.next() < 0.5 ? { a: route, b: decoy } : { a: decoy, b: route });
    }
    const plan = planMasterRoute(nights, 0, []);
    const alarm = plan ? plan.steps.reduce((sum, s) => sum + tierOf(s.vault).alarm, 0) : Infinity;
    if (!best || alarm < best.alarm) best = { seed, nights, target, alarm };
    if (plan && alarm <= ROUTE_ALARM_MAX) return { seed, nights, target };
  }
  return { seed: best.seed, nights: best.nights, target: best.target };
}

WH.vaults = {
  POOL,
  TIERS,
  tierOf,
  generateRun,
  masterCandidateCount,
  planMasterRoute,
};

})(window.WH = window.WH || {});
