// dictionary.js — lookups over the word data: word levels (rarity), the
// anagram index of the 4-letter words, and a vault word's "exits": for each
// letter that can be stolen, the real words the remaining four letters make.
(function (WH) {
'use strict';

const level4 = new Map();
const level5 = new Map();
const words5 = [];
for (const [level, blob] of Object.entries(WH.WORDS4_BY_LEVEL)) {
  for (const w of blob.split(' ')) level4.set(w, Number(level));
}
for (const [level, blob] of Object.entries(WH.WORDS5_BY_LEVEL)) {
  for (const w of blob.split(' ')) {
    level5.set(w, Number(level));
    words5.push(w);
  }
}
words5.sort();

// The presentation list: common words the game itself deals as vaults and
// hides as the master-key target. Answers may come from the full lists
// above; what the game presents is always a word a player can know.
const vaultWords = WH.VAULT_WORDS.split(' ');
const vaultWordSet = new Set(vaultWords);

const sortedLetters = (w) => [...w].sort().join('');

// anagram key -> every 4-letter word with those letters
const anagram4 = new Map();
for (const w of level4.keys()) {
  const k = sortedLetters(w);
  if (!anagram4.has(k)) anagram4.set(k, []);
  anagram4.get(k).push(w);
}
for (const list of anagram4.values()) list.sort();

// For a vault (5-letter word): a Map from each distinct letter in it to the
// list of valid 4-letter words the other four letters can form. A letter
// with an empty list cannot be stolen — there is no way out with it gone.
// Cached: the same vaults are priced and re-priced all game long.
const exitsCache = new Map();
function exitsOf(vault) {
  let exits = exitsCache.get(vault);
  if (exits) return exits;
  exits = new Map();
  for (const ch of new Set(vault)) {
    const i = vault.indexOf(ch);
    const rest = vault.slice(0, i) + vault.slice(i + 1);
    exits.set(ch, anagram4.get(sortedLetters(rest)) ?? []);
  }
  exitsCache.set(vault, exits);
  return exits;
}

// The letters of `vault` that can actually be stolen (their rest makes a word).
function stealableLetters(vault) {
  const out = [];
  for (const [ch, words] of exitsOf(vault)) if (words.length > 0) out.push(ch);
  return out;
}

// Total number of (letter, word) escapes a vault offers: its openness.
function exitCount(vault) {
  let n = 0;
  for (const words of exitsOf(vault).values()) n += words.length;
  return n;
}

WH.dictionary = {
  isWord4: (w) => level4.has(w),
  isWord5: (w) => level5.has(w),
  levelOf4: (w) => level4.get(w),
  levelOf5: (w) => level5.get(w),
  words5,
  vaultWords,
  isVaultWord: (w) => vaultWordSet.has(w),
  anagramsOf4: (letters) => anagram4.get(sortedLetters(letters)) ?? [],
  exitsOf,
  stealableLetters,
  exitCount,
  sortedLetters,
};

})(window.WH = window.WH || {});
