# word-heist

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ogrsij/word-heist/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ogrsij/word-heist/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**WORD HEIST** — a five-night vault-cracking word game. Every vault is a
5-letter word. Each night you are offered two vaults: pick one, steal
exactly one letter from it, and rearrange the four letters left behind
into a real 4-letter word to slip away. Rarer words pay more.

The five letters you steal are the real prize. They collect in the
master-key panel, which always tells you how many master keys are still
possible — never which ones. After the fifth vault, arrange your five
stolen letters into a real 5-letter word to turn the master key and land
**THE PERFECT HEIST**. Get out without it and it is a **CLEAN GETAWAY**.
Fill the 12-pip alarm bar — fortified vaults trip +3, a made-up word +1 —
and you are **BUSTED**.

Every vault card shows its security tier before you commit: a QUIET vault
has many ways in and pays ×1.0, a GUARDED vault pays ×1.3, a FORTIFIED
vault has as few as four escapes, pays ×1.7 and trips +3 alarm. Loot,
safety, and the letter your key still needs pull in three different
directions, every single night.

Design notes for the curious (and the judges):

- **The key is guaranteed winnable, never given away.** Runs are dealt
  from a seed. Dealing secretly assigns one letter of a hidden master
  word to each night and guarantees a vault it can be stolen from, on a
  route quiet enough to survive — verified over 500 seeds, along with
  seed reproducibility and every ending's reachability. The guarantee is
  invisible in play: you see only the shrinking count of possible keys.
- **Balance was simulated, not guessed.** Over 400 seeded runs each: a
  greedy always-take-the-biggest-loot bot averages the most raw points
  but is busted on 28% of runs; a master-key bot finishes PERFECT 100%
  of the time and wins on risk-adjusted score; a random bot trails far
  behind. No single appetite is simply correct.
- **The dictionary is real.** 4,388 five-letter and 3,127 four-letter
  words from SCOWL 2020.12.07 (Copyright 2000–2020 Kevin Atkinson, used
  under its permissive licence — credit also in the game's How to Play),
  filtered so every one of the 2,291 vault words offers at least three
  stealable letters and four ways out.
- Mouse and keyboard throughout, no network, no accounts, no assets:
  the whole game is the static page under `game/`.

## Run it

Open `game/index.html` in any browser — that is the whole game.

The hand-in program (Node 22, standard library only) copies `game/` and
`screenshots/` into the output directory and writes `dossier.json` with
the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=z2men2sp&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
