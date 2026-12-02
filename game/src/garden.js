// Mira's Hollow V3 — garden.js: the garden's state and its rules.
// Beds hold a crop (or nothing) and soil. A day's dawn dries the soil, grows
// what is watered, counts the pests down, and wilts what has been dry too long.
// Planting, watering, harvesting, spraying and clearing are the only verbs,
// and each one answers at once. V3 keeps a plant log, a day grade, and a
// one-line receipt for every dawn — the Season Ledger reads them all.
// V3 adds the HOLLOW BANK: spare coins earn 4% a day, compounded at dawn.
// Deposit 100c at a time (B), up to 500c staked; withdraw any time (X) and
// the purse gets the stake back, but the interest still pending since the
// last dawn is forfeited — pulling out early, before the day-21 fair, costs
// real money, so the bank is a decision, not a free lunch.

import { CROPS, growthStage } from './plants.js';
import { PLOT_COUNT, SPRAY_COST, START_COINS, START_SEEDS, TOOL_CLEAR, TOOL_HARVEST, TOOL_PLANT, TOOL_SPRAY, TOOL_WATER } from './settings.js';
import { dryBed, freshSoil, growthRate, waterBed } from './soil.js';
import { endDay, freshClock, isMarketDay, tickClock, weatherForDay } from './clock.js';
import { dawnPests, pestOnPlot, rollPestCalendar, sprayPlot } from './pests.js';
import { buySeed, freshLedger, gradeDay, logHarvest, logPlanting, logSale, sellAll, sellOne } from './ledger.js';

// ---- HOLLOW BANK: 4% a day, compounded at dawn, 500c deposit cap ---------
export const BANK_RATE = 0.04;
export const BANK_CAP = 500;
export const BANK_CHUNK = 100;

export function freshBank() {
  return {
    staked: 0, // coins sitting in the bank right now
    totalInterest: 0, // every coin of interest ever settled, for the ledger
    pendingInterest: 0, // interest that will settle at the next dawn
    lastSettleDay: 1, // the day the bank last paid out
  };
}

/** Interest due at the next dawn, on the capped stake. */
export function bankPendingInterest(world) {
  return Math.floor(Math.min(world.bank.staked, BANK_CAP) * BANK_RATE);
}

/** Keep the pending figure true after any deposit, withdrawal or settle. */
function syncBankPending(world) {
  world.bank.pendingInterest = bankPendingInterest(world);
}

/** Put `amount` coins in the bank (100c a press, never past the 500c cap,
 * never more than the purse holds). Returns the coins actually staked. */
export function depositBank(world, amount = BANK_CHUNK) {
  if (world.season.over) return 0;
  const room = BANK_CAP - world.bank.staked;
  const paid = Math.max(0, Math.min(amount, room, world.coins));
  if (paid <= 0) {
    say(world, world.bank.staked >= BANK_CAP
      ? 'The Hollow Bank is full — 500c staked, the cap. Withdraw to make room.'
      : 'The purse is too light to bank anything.');
    return 0;
  }
  world.coins -= paid;
  world.bank.staked += paid;
  syncBankPending(world);
  // A short chunk says why: the cap leaves no room, or the purse ran dry.
  const partial = paid < amount
    ? (room < amount ? ` — the cap left room for ${paid}c only.` : ` — the purse held ${paid}c only.`)
    : '.';
  say(world, `Banked ${paid}c at the Hollow Bank — ${world.bank.staked}c staked, +${world.bank.pendingInterest}c a day at 4%${partial}`);
  return paid;
}

/** Take the whole stake back out. The pending interest since the last dawn
 * is forfeited — it never settles — and no more interest ever accrues. */
export function withdrawBank(world) {
  const staked = world.bank.staked;
  if (staked <= 0) {
    say(world, 'Nothing staked at the Hollow Bank — press B to bank 100c first.');
    return { returned: 0, forfeited: 0 };
  }
  const forfeited = world.bank.pendingInterest;
  world.coins += staked;
  world.bank.staked = 0;
  world.bank.pendingInterest = 0;
  say(world, forfeited > 0
    ? `Withdrew ${staked}c from the Hollow Bank — and forfeited ${forfeited}c of pending interest. The bank pays no more.`
    : `Withdrew ${staked}c from the Hollow Bank. The bank pays no more.`);
  return { returned: staked, forfeited };
}

/** One dawn's payout: the pending interest compounds into the stake, counts
 * toward the day's earnings (and so toward its grade), and is remembered in
 * the day's receipt. */
function settleBank(world) {
  const interest = bankPendingInterest(world);
  if (interest <= 0 || world.bank.staked <= 0) {
    world.bank.lastSettleDay = world.season.day;
    syncBankPending(world);
    return 0;
  }
  world.bank.staked += interest;
  world.bank.totalInterest += interest;
  world.bank.lastSettleDay = world.season.day;
  syncBankPending(world);
  world.ledger.earned += interest;
  world.dayStats.earned += interest;
  return interest;
}

export function freshWorld(seed) {
  const plots = [];
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    plots.push({ crop: null, progress: 0, soil: freshSoil() });
  }
  const world = {
    seed,
    season: freshClock(seed),
    plots,
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    harvest: { pea: 0, carrot: 0, sunpetal: 0, pepper: 0, melon: 0, berry: 0 },
    tool: TOOL_PLANT,
    selectedSeed: 'pea',
    ledger: freshLedger(),
    bank: freshBank(),
    plantLog: [],
    pestCalendar: rollPestCalendar(seed),
    dayStats: { planted: 0, watered: 0, harvested: 0, sold: 0, earned: 0 },
    dayReport: null, // { day, grade, interest } — shown as a banner after each dawn
    gradeHistory: [], // { day, grade } — the last few days, for the ledger
    ledgerOpen: false,
    message: 'Welcome to Mira\u2019s Hollow! Plant a seed, water it, harvest it, sell it at the fair. Press L for the Season Ledger, B for the Hollow Bank.',
    messageTime: 0,
    lastRain: null,
  };
  return world;
}

export function resetWorld(world, seed) {
  const fresh = freshWorld(seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}

export function marketDayNow(world) {
  return isMarketDay(world.season);
}

function say(world, text) {
  world.message = text;
  world.messageTime = 0;
}

/** Plant the selected seed in an empty bed. */
export function plantAt(world, index) {
  const plot = world.plots[index];
  if (!plot || plot.crop) return false;
  const id = world.selectedSeed;
  if ((world.seeds[id] || 0) <= 0) {
    say(world, `No ${CROPS[id].name} seeds left — buy more at the stall.`);
    return false;
  }
  world.seeds[id] -= 1;
  plot.crop = id;
  plot.progress = 0;
  plot.soil.wilted = false;
  world.ledger.planted += 1;
  world.dayStats.planted += 1;
  logPlanting(world, index, id);
  say(world, `Planted ${CROPS[id].name} in bed #${index + 1} — ripe day ${world.season.day + CROPS[id].days}, fair ${Math.floor(CROPS[id].sell * 1.5)}c. Water it so it can grow.`);
  return true;
}

/** Pour the can on a bed. */
export function waterAt(world, index) {
  const plot = world.plots[index];
  if (!plot) return false;
  waterBed(plot);
  world.ledger.watered += 1;
  world.dayStats.watered += 1;
  say(world, `Watered bed #${index + 1} — soil soaked to ${Math.round(plot.soil.moisture)}%.`);
  return true;
}

/** Spray the pest on a bed, if Pip has spotted one there. */
export function sprayAt(world, index) {
  const pest = pestOnPlot(world, index);
  if (!pest) {
    say(world, `No pest on bed #${index + 1} — Pip sees nothing to spray.`);
    return false;
  }
  if (!sprayPlot(world, index)) {
    say(world, `Spray costs ${SPRAY_COST} coins — the purse is too light.`);
    return false;
  }
  say(world, `Sprayed the ${pest.kind} on bed #${index + 1} — Pip nods. The crop is safe.`);
  return true;
}

/** Pick a ripe crop into the basket. */
export function harvestAt(world, index) {
  const plot = world.plots[index];
  if (!plot || !plot.crop) return false;
  if (plot.progress < 1) {
    say(world, `${CROPS[plot.crop].name} is not ripe yet (${['seed', 'sprout', 'growing'][growthStage(plot.progress)]}).`);
    return false;
  }
  const id = plot.crop;
  world.harvest[id] = (world.harvest[id] || 0) + 1;
  plot.crop = null;
  plot.progress = 0;
  world.ledger.harvested += 1;
  world.dayStats.harvested += 1;
  logHarvest(world, index, id);
  say(world, `Harvested ${CROPS[id].name}! Sell it at the stall — the fair pays more.`);
  return true;
}

/** Clear a bed: wilted crops and mistakes go to the compost. */
export function clearAt(world, index) {
  const plot = world.plots[index];
  if (!plot || !plot.crop) return false;
  if (plot.soil.wilted) world.ledger.wiltedLost += 1;
  say(world, plot.soil.wilted ? `Composted a wilted ${CROPS[plot.crop].name}.` : `Cleared ${CROPS[plot.crop].name} to compost.`);
  plot.crop = null;
  plot.progress = 0;
  plot.soil.wilted = false;
  return true;
}

/** One click or tap on a bed, with the tool in hand. */
export function useToolAt(world, index) {
  if (world.season.over) return false;
  if (world.tool === TOOL_PLANT) return plantAt(world, index);
  if (world.tool === TOOL_WATER) return waterAt(world, index);
  if (world.tool === TOOL_HARVEST) return harvestAt(world, index);
  if (world.tool === TOOL_SPRAY) return sprayAt(world, index);
  if (world.tool === TOOL_CLEAR) return clearAt(world, index);
  return false;
}

/** One dawn: dry the soil, grow the watered, count the pests, pay the bank,
 * grade the day. The grade is for the day just ended; the NEXT job is read
 * from the garden as it stands after the dawn's growth, so the receipt
 * matches the frame. The bank settles before the grade, so a dawn's interest
 * is part of the day it closes. */
export function dawn(world) {
  const doneDay = world.season.day;

  const weather = weatherForDay(world.season, world.season.day);
  world.season.weather = weather;
  if (weather === 'rain') world.lastRain = world.season.day;
  for (const plot of world.plots) {
    // Grow first, on the water the bed holds, then dry it: a crop watered
    // every day ripens exactly on its ledger day (a pea in 2 dawns, not 3).
    // Drying first would steal the growth the watering just paid for.
    if (plot.crop && !plot.soil.wilted) {
      const rate = growthRate(plot, weather);
      plot.progress = Math.min(1, plot.progress + rate / CROPS[plot.crop].days);
    }
    dryBed(plot, weather);
  }
  dawnPests(world);
  const interest = settleBank(world);
  const grade = gradeDay(world.dayStats);
  world.gradeHistory.push({ day: doneDay, grade });
  if (world.gradeHistory.length > 5) world.gradeHistory.shift();
  // The receipt keeps the day, the grade, and the bank's dawn payout; the
  // NEXT job is composed at draw time from the garden as it stands, so it
  // never goes stale.
  world.dayReport = { day: doneDay, grade, interest };
  world.dayStats = { planted: 0, watered: 0, harvested: 0, sold: 0, earned: 0 };

  const over = endDay(world.season);
  if (over) {
    say(world, `The fair has closed. Season over — ${world.coins} coins in the purse. Final grade ${finalGrade(world)}.`);
  } else {
    say(world, `Day ${world.season.day} dawns — ${weather}. ${world.season.day === 21 ? 'MARKET FAIR TODAY!' : ''}`);
  }
}

/** The season's final grade: the mean of the daily letters, A best. */
export function finalGrade(world) {
  const points = { S: 5, A: 4, B: 3, C: 2, D: 1 };
  if (world.gradeHistory.length === 0 && !world.dayReport) return '—';
  const all = [...world.gradeHistory.map((g) => g.grade)];
  if (world.dayReport) all.push(world.dayReport.grade);
  const mean = all.reduce((sum, g) => sum + (points[g] || 1), 0) / all.length;
  return mean >= 4.5 ? 'S' : mean >= 3.5 ? 'A' : mean >= 2.5 ? 'B' : mean >= 1.5 ? 'C' : 'D';
}

/** Advance the world by dt seconds of real play. */
export function stepWorld(world, dt) {
  if (world.season.over) return;
  world.messageTime += dt;
  if (tickClock(world.season, dt)) dawn(world);
}

export function endDayNow(world) {
  if (world.season.over) return;
  world.season.dayTime = 0;
  dawn(world);
}

export function buySeedFor(world, cropId) {
  return buySeed(world, cropId);
}

export function sellOneFor(world, cropId) {
  const price = sellOne(world, cropId, marketDayNow(world));
  if (price > 0) {
    say(world, `Sold ${CROPS[cropId].name} for ${price} coins.`);
    world.dayStats.sold += 1;
    world.dayStats.earned += price;
    logSale(world, cropId);
  }
  return price;
}

export function sellAllFor(world) {
  const before = { ...world.harvest };
  const result = sellAll(world, marketDayNow(world));
  if (result.count > 0) {
    say(world, `Sold ${result.count} harvests for ${result.total} coins!`);
    world.dayStats.sold += result.count;
    world.dayStats.earned += result.total;
    // One ledger row per crop actually sold, not one per kind.
    for (const id of Object.keys(before)) {
      const sold = (before[id] || 0) - (world.harvest[id] || 0);
      for (let n = 0; n < sold; n += 1) logSale(world, id);
    }
  }
  return result;
}

/** How many beds hold a ripe crop right now. */
export function ripeCount(world) {
  return world.plots.filter((p) => p.crop && p.progress >= 1).length;
}

export function plantedCount(world) {
  return world.plots.filter((p) => p.crop).length;
}
