// main.js — boot the game, and (for the maker's own screenshots) drive a
// seeded run to a chosen screen when the page is opened with
// ?shot=<screen>&seed=<seed>. The states are real states of the real game,
// reached by playing it through its own controls — the crack shot holds
// on the success banner exactly as a player's screen does.
(function (WH) {
'use strict';

WH.ui.boot();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = params.get('seed') ?? '151';

if (shot === 'howto') {
  WH.ui.showHowto();
} else if (shot === 'choice' || shot === 'crack' || shot === 'perfect') {
  WH.ui.startRun(seed);
  const state = WH.ui.getState();
  const route = WH.vaults.planMasterRoute(state.run.nights, 0, []);
  // Play a route step with the commonest word that step's letter opens
  // (lowest SCOWL level; best score breaks ties), so the dossier
  // screenshots show the game in everyday words, not obscurities.
  const playStep = (step, moveOn) => {
    const pair = state.run.nights[step.night];
    WH.ui.chooseVault(pair.a === step.vault ? 'a' : 'b');
    const offer = WH.game.vaultOffer(step.vault);
    const words = offer.exits.get(step.letter);
    const word = words.reduce((a, b) => {
      const la = WH.dictionary.levelOf4(a);
      const lb = WH.dictionary.levelOf4(b);
      if (lb !== la) return lb < la ? b : a;
      return WH.game.wordScore4(b) > WH.game.wordScore4(a) ? b : a;
    }, words[0]);
    WH.ui.crackWith(step.letter, word);
    if (moveOn) WH.ui.continueCrack();
  };
  if (shot === 'choice') {
    // Two nights in, on the third night's choice, key partly collected.
    playStep(route.steps[0], true);
    playStep(route.steps[1], true);
  } else if (shot === 'crack') {
    // The first vault, cracked: the success banner over the open door,
    // the loot banked, the stolen letter already in the key panel.
    playStep(route.steps[0], false);
  } else if (shot === 'perfect') {
    // The whole route, played clean: the result screen of a perfect heist.
    for (const step of route.steps) playStep(step, true);
    WH.ui.masterWith(route.masterWord);
  }
}

})(window.WH = window.WH || {});
