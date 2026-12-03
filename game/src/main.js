// main.js — boot the game, and (for the maker's own screenshots) drive a
// seeded run to a chosen screen when the page is opened with
// ?shot=<screen>&seed=<seed>. The states are real states of the real game,
// reached by playing it through its own controls.
(function (WH) {
'use strict';

WH.ui.boot();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = params.get('seed') ?? '7';

if (shot === 'howto') {
  WH.ui.showHowto();
} else if (shot === 'choice' || shot === 'crack' || shot === 'perfect') {
  WH.ui.startRun(seed);
  const state = WH.ui.getState();
  const route = WH.vaults.planMasterRoute(state.run.nights, 0, []);
  const playStep = (step) => {
    const pair = state.run.nights[step.night];
    WH.ui.chooseVault(pair.a === step.vault ? 'a' : 'b');
    WH.ui.crackWith(step.letter, step.word);
  };
  if (shot === 'choice') {
    // Two nights in, on the third night's choice, key partly collected.
    playStep(route.steps[0]);
    playStep(route.steps[1]);
  } else if (shot === 'crack') {
    // One night in; on night two, the route letter is stolen and the
    // first two letters of the escape word are already placed.
    playStep(route.steps[0]);
    const step = route.steps[1];
    const pair = state.run.nights[step.night];
    WH.ui.chooseVault(pair.a === step.vault ? 'a' : 'b');
    WH.ui.stealLetter(step.letter);
    WH.ui.placeLetter(step.word[0]);
    WH.ui.placeLetter(step.word[1]);
  } else if (shot === 'perfect') {
    // The whole route, played clean: the result screen of a perfect heist.
    for (const step of route.steps) playStep(step);
    WH.ui.masterWith(route.masterWord);
  }
}

})(window.WH = window.WH || {});
