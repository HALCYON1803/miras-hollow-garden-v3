# MIRA'S HOLLOW V3 — 21-day season, 24 beds, 6 crops, 3 pests, Season Ledger, Hollow Bank, 4 staged shots

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/HALCYON1803/miras-hollow-garden-v3/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/HALCYON1803/miras-hollow-garden-v3/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

Mira keeps the last garden in Hollow Vale. One season is 21 days, each day
about 75 real seconds, and the market fair closes at the end of day 21 — sell
before it does, or the frost takes everything. V3 counts everything out loud:
the clock in big type, the moisture as a number on every bed, the pests by
name with their answer, the whole season on one ledger page — and now the
Hollow Bank, where spare coins earn 4% a day. Mira and Pip are drawn as
people this time: Mira with a big smile, straw hat, green shirt and blue
overalls, a basket of produce in one hand and her watering can in the other;
Pip with a real face, a waving straw hand, and a crow on his hat.

## How to play

- **Plant** (1–6): pick a seed from the pouch, click an empty bed. Six crops,
  from 2-day Sprout Peas to 7-day Moonmelons: fast and cheap pays this week,
  slow and dear pays at the fair.
- **Water** (W): Mira's watering can is always in her hand. Soil moisture
  carries between days — a soaked bed still grows tomorrow. Every bed prints
  its moisture as a number (💧62%), not just a colour. Dry beds stall, then
  wilt.
- **Spray** (V): Pip the scarecrow spots aphids, slugs and mildew 2 days
  before they land. The bed itself says the pest, the days left, and the
  answer — "🐛 APHIDS IN 2d — SPRAY: NEEM". A pest left alone 2 days eats
  half the crop and wilts the bed. Spray costs 5 coins.
- **Harvest** (H): pick ripe crops into the basket. Ripe beds wear a gold frame.
- **Sell**: at the seed stall and the basket in the right panel. The fair on
  day 21 pays 1.5x — hold your best harvest for it.
- **Ledger** (L): the Season Ledger — one page with every crop planted, its
  ripe day, its fair value, its status (growing / in basket / sold), the pest
  watch, the day grades, and the expected fair value. Nothing to remember.
- **Hollow Bank** (B / X): the bank in the top bar. **B** banks 100c at a
  time, up to 500c staked; every dawn pays 4% on the stake, compounded, and
  the day's receipt says how much ("DAY 8 DONE · GRADE B · BANK +12c"). **X**
  withdraws the whole stake — but forfeits the interest still pending since
  the last dawn, and the bank pays no more. Pulling out early, before the
  day-21 fair, costs real money: the pending interest plus every dawn of
  interest up to day 21. The ledger's BANK row counts it all: staked,
  +/day, total interest, and what withdrawing now would lose.
- **N**: end the day early. Every dawn ends with a receipt in big type:
  "DAY 8 DONE · GRADE B · NEXT: HARVEST ROW 3". Rain waters every bed free.
- **Pip the scarecrow — GUARD**: stands the beds beside Mira. Crows fear him,
  and his two-day pest warning is the reason no pest is ever a surprise.

The season calendar, seed pouch, harvest basket and ledger are always on
screen, and every day dawns with new weather.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network, no library: plain static files under `game/`
(`index.html` + ES modules in `game/src/`).

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/src/settings.js` — every number the garden runs on (21 days, 24 beds).
- `game/src/plants.js` — the 6 crops and their schedules.
- `game/src/soil.js` — soil moisture that carries between days, scored 0–5.
- `game/src/clock.js` — the 21-day ticking clock, weather and the fair countdown.
- `game/src/pests.js` — the 3 pests, their calendar, and the spray.
- `game/src/ledger.js` — the seed stall, selling, the plant log, day grades, bank summary.
- `game/src/garden.js` — the garden's state and its rules, including the Hollow Bank.
- `game/src/paint.js` — every pixel on the 1280×720 canvas.
- `game/src/controls.js` — mouse and keyboard.
- `game/src/scenes.js` — the 4 screenshot scenes (`?shot=cover|ledger|harvest|market`).
- `game/src/boot.js` — the page's entry point and game loop.
- `screenshots/` — four real renders of the game's own code.

Entry for the make.fun bounty
[best-gardening-game-20261201-2200](https://make.fun/bounty/best-gardening-game-20261201-2200)
("Make the best gardening game", $100). MIT licensed.
