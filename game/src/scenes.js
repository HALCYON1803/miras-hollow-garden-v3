// Mira's Hollow V3 — scenes.js: the screenshot scenes behind ?shot=.
// Each scene plays the real rules forward from a fresh world for a fixed
// number of days, steered by a simple gardener autopilot (plant the best seed
// the days left allow, water every dry bed, harvest what is ripe, spray what
// Pip spots, sell the surplus at the fair), so the frame is what a real game
// really looks like and the same seed always gives the same frame. No scene
// is staged by hand — the touch-ups only pick states the real game reaches.
// V3's autopilot banks, too: spare coins go to the Hollow Bank at the end of
// each day (100c a press, up to the 500c cap) and the stake comes out at the
// day-21 dawn, so the market frame shows the bank's season of interest.

import { CROP_IDS, CROPS, dearestRipeningCrop } from './plants.js';
import { DAY_SECONDS, SEASON_DAYS } from './settings.js';
import { dawn, depositBank, freshWorld, harvestAt, plantAt, sprayAt, waterAt, withdrawBank } from './garden.js';
import { daysLeft } from './clock.js';
import { pestOnPlot } from './pests.js';
import { logSale } from './ledger.js';

/** Make sure the pouch holds one seed of `id`, buying it when the purse allows. */
function ensureSeed(world, id) {
  if ((world.seeds[id] || 0) > 0) return true;
  if (world.coins < CROPS[id].seedCost) return false;
  world.coins -= CROPS[id].seedCost;
  world.seeds[id] = (world.seeds[id] || 0) + 1;
  world.ledger.spent += CROPS[id].seedCost;
  return true;
}

/** Sell the basket down to a display stock of 1 per crop: the fair fund.
 * Every sale is written to the plant log, so the ledger never counts a crop
 * twice — a sold row must read SOLD, not IN BASKET. */
function sellSurplus(world) {
  for (const id of CROP_IDS) {
    while ((world.harvest[id] || 0) > 1) {
      const price = CROPS[id].sell;
      world.harvest[id] -= 1;
      world.coins += price;
      world.ledger.sold += 1;
      world.ledger.earned += price;
      logSale(world, id);
    }
  }
}

/** One day of honest gardening: spray, harvest, sell the surplus, plant a
 * mix, water, bank the spare coins, dawn. The mix plants a different crop per
 * bed, so the beds show every stage at once. Pass skipHarvest on the last day
 * of a harvest scene, so two cohorts stand ripe in the frame instead of one.
 * The bank takes only what the day leaves over — planting and watering come
 * first, so the stake never starves a bed. */
function gardenOneDay(world, skipHarvest = false) {
  // Spray what Pip spotted first — a pest left alone eats half a crop.
  for (let i = 0; i < world.plots.length; i += 1) {
    if (pestOnPlot(world, i)) {
      world.tool = 'spray';
      sprayAt(world, i);
    }
  }
  // Harvest what is ripe first.
  if (!skipHarvest) {
    for (let i = 0; i < world.plots.length; i += 1) {
      const p = world.plots[i];
      if (p.crop && p.progress >= 1) harvestAt(world, i);
    }
  }
  sellSurplus(world);
  // Plant empty beds with a mix, so the beds show every stage at once:
  // each bed favours a different crop, falling back to cheaper ones the
  // purse or the days left cannot afford.
  for (let i = 0; i < world.plots.length; i += 1) {
    const p = world.plots[i];
    if (p.crop) continue;
    const left = daysLeft(world.season) + 1;
    const order = [CROP_IDS[(i + world.season.day) % CROP_IDS.length], dearestRipeningCrop(left), 'carrot', 'pea'];
    for (const want of order) {
      if (CROPS[want].days > left) continue;
      if (!ensureSeed(world, want)) continue;
      world.selectedSeed = want;
      plantAt(world, i);
      break;
    }
  }
  // Water every bed that is not soaked.
  for (let i = 0; i < world.plots.length; i += 1) {
    if (world.plots[i].soil.moisture < 70) waterAt(world, i);
  }
  // Bank the day's spare coins, 100c at a time, up to the 500c cap. The
  // stake compounds at 4% a dawn — the season's quiet second income.
  while (world.bank.staked < 500 && world.coins >= 100) {
    if (depositBank(world, 100) <= 0) break;
  }
  dawn(world);
}

/**
 * Set `world` to the named scene. Scenes: cover (day 9, beds full at every
 * stage, a pest warning Pip spotted, receipt fresh), ledger (day 14, the
 * Season Ledger open over a worked garden), harvest (day 16, ripe beds
 * everywhere, receipt fresh), market (day 21, the fair, basket full).
 */
export function stageShot(name, world) {
  const seed = world.seed;
  const fresh = freshWorld(seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  const days = name === 'market' ? 20 : name === 'harvest' ? 15 : name === 'ledger' ? 13 : 8;
  for (let d = 0; d < days; d += 1) {
    // The harvest scene skips its last harvest, so the frame holds two ripe
    // cohorts instead of one — still the real rules, one day played lazy.
    gardenOneDay(world, name === 'harvest' && d === days - 1);
  }
  // Final touch-ups so each frame shows the whole game at once.
  if (name === 'market') {
    // Day-21 dawn has settled the bank's last interest: withdraw the stake
    // (the pending interest of a dawn that will never come is forfeited, as
    // the ledger says), then harvest the ripe beds into the basket. The
    // basket stays full: the fair pays x1.5 and the shot shows it.
    withdrawBank(world);
    for (let i = 0; i < world.plots.length; i += 1) {
      const p = world.plots[i];
      if (p.crop && p.progress >= 1) harvestAt(world, i);
    }
    world.tool = 'water';
    world.message = 'MARKET FAIR DAY — the stall pays x1.5! Sell everything before dusk.';
    world.messageTime = 0;
  } else if (name === 'harvest') {
    world.tool = 'harvest';
    world.message = 'Ripe everywhere! Harvest with the basket, then sell at the stall.';
    world.messageTime = 0;
  } else if (name === 'ledger') {
    // The ledger opens over the worked garden: every row counted live.
    world.tool = 'water';
    world.ledgerOpen = true;
    world.message = 'The Season Ledger — every crop, its ripe day, its fair price.';
    world.messageTime = 0;
  } else {
    // Cover: a working garden mid-season, can in hand, a pest Pip spotted.
    world.tool = 'water';
    world.message = 'Day 9 in Mira\u2019s Hollow — beds at every stage, fair in 12 days.';
    world.messageTime = 0;
  }
  // Keep the clock mid-day so the day bar reads clearly, and the receipt
  // fresh so the grade line shows in the frame.
  world.season.dayTime = DAY_SECONDS * 0.45;
  world.shotStaged = true;
  return { tool: world.tool };
}

export const SHOT_NAMES = ['cover', 'ledger', 'harvest', 'market'];
export { SEASON_DAYS };
