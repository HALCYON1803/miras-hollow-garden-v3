// Mira's Hollow V3 — paint.js: every pixel on the 1280x720 canvas.
// The beds are the hero: big, warm, and readable at a glance. V2 prints the
// season clock in big type on the top bar (DAY n/21 · MARKET IN nd nh · SOIL
// n/5), the moisture as a number on every bed, the pest's name and answer on
// the bed it threatens, Pip the scarecrow beside Mira, and the day's receipt
// as a gold banner under the top bar. The calendar, seed pouch, harvest
// basket and ledger frame the beds on the right; [L] opens the Season Ledger.
// V3 draws Mira and Pip as people, not icons: Mira is a farmer with a big
// expressive face, straw hat, green shirt and blue overalls, a basket of
// produce in one hand and her watering can in the other; Pip has a real face,
// a waving straw hand, and a crow on his hat. V3 also paints the Hollow Bank
// in the top bar — the stake, the day's pay, the interest earned so far —
// with its two buttons, and a BANK row in the Season Ledger.

import { CANVAS_HEIGHT, CANVAS_WIDTH, DAY_SECONDS, GARDEN, MARKET_DAY, PANEL, PLOT_COLS, PLOT_ROWS, RECEIPT, SEASON_DAYS, TOOLBAR, TOOL_CLEAR, TOOL_HARVEST, TOOL_PLANT, TOOL_SPRAY, TOOL_WATER, WEATHER } from './settings.js';
import { CROPS, CROP_IDS, growthStage, sellPrice, stageName } from './plants.js';
import { bankSummary, basketValue, fairNote, ledgerExpectedFair, nextJob } from './ledger.js';
import { marketCountdown, isMarketDay } from './clock.js';
import { soilScore } from './soil.js';
import { PEST_KINDS, pestOnPlot, visiblePests } from './pests.js';
import { bankPendingInterest, finalGrade } from './garden.js';

const INK = '#2e2118';
const CREAM = '#f7ead0';
const PANEL_BG = '#fff6df';
const GREEN_DARK = '#2f6b2a';

export function plotRect(col, row) {
  return {
    x: GARDEN.x + col * (GARDEN.plotW + GARDEN.gapX),
    y: GARDEN.y + row * (GARDEN.plotH + GARDEN.gapY),
    w: GARDEN.plotW,
    h: GARDEN.plotH,
  };
}

export function plotIndexAt(x, y) {
  for (let row = 0; row < PLOT_ROWS; row += 1) {
    for (let col = 0; col < PLOT_COLS; col += 1) {
      const r = plotRect(col, row);
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return row * PLOT_COLS + col;
    }
  }
  return -1;
}

/** Every clickable rectangle, so controls.js and paint.js agree. */
export function layout(world) {
  const zones = { plots: [], seeds: [], harvest: [], tools: [], endDay: null, sellAll: null, ledger: null, bankDeposit: null, bankWithdraw: null };
  for (let i = 0; i < world.plots.length; i += 1) {
    zones.plots.push(plotRect(i % PLOT_COLS, Math.floor(i / PLOT_COLS)));
  }
  // Seed stall rows inside the right panel (button at the row's right end).
  const seedY = PANEL.y + 152;
  CROP_IDS.forEach((id, i) => {
    zones.seeds.push({ id, x: PANEL.x + 310, y: seedY + i * 28, w: 60, h: 24 });
  });
  // Harvest basket rows.
  const harvY = PANEL.y + 342;
  CROP_IDS.forEach((id, i) => {
    zones.harvest.push({ id, x: PANEL.x + 310, y: harvY + i * 20, w: 60, h: 18 });
  });
  // Tool belt at the bottom (five tools now: the spray bottle joins them).
  const tools = [TOOL_PLANT, TOOL_WATER, TOOL_HARVEST, TOOL_CLEAR, TOOL_SPRAY];
  tools.forEach((tool, i) => {
    zones.tools.push({ tool, x: 24 + i * 140, y: TOOLBAR.y + 6, w: 132, h: 46 });
  });
  zones.endDay = { x: 740, y: TOOLBAR.y + 6, w: 140, h: 46 };
  zones.sellAll = { x: PANEL.x + 250, y: PANEL.y + 318, w: 120, h: 24 };
  zones.ledger = { x: PANEL.x + 14, y: PANEL.y + 500, w: 356, h: 0 };
  // Hollow Bank buttons in the top bar (see drawBankBox for the same rects).
  zones.bankDeposit = { x: 1024, y: 12, w: 100, h: 22 };
  zones.bankWithdraw = { x: 1024, y: 40, w: 100, h: 22 };
  return zones;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function soilColor(moisture) {
  // Dry tan -> damp brown -> soaked dark.
  const t = moisture / 100;
  const r = Math.round(168 - 90 * t);
  const g = Math.round(128 - 62 * t);
  const b = Math.round(79 - 38 * t);
  return `rgb(${r},${g},${b})`;
}

function drawCrop(ctx, plot, rect) {
  if (!plot.crop) return;
  const crop = CROPS[plot.crop];
  const stage = growthStage(plot.progress);
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 26;
  if (plot.soil.wilted) {
    // Wilted: brown, drooping stem, no fruit.
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.quadraticCurveTo(cx - 14, base - 14, cx - 22, base - 6);
    ctx.stroke();
    ctx.fillStyle = '#8a6b3f';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WILTED', cx, rect.y + 16);
    return;
  }
  if (stage === 0) {
    ctx.fillStyle = '#e8d9a8';
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.arc(cx + dx, base - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  const height = stage === 1 ? 18 : stage === 2 ? 34 : 46;
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, base);
  ctx.lineTo(cx, base - height);
  ctx.stroke();
  // Leaves.
  ctx.fillStyle = crop.leaf;
  for (const [dx, dy, s] of [[-10, -height * 0.45, 1], [10, -height * 0.6, -1]]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx, base + dy, 11, 5, s * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stage >= 2) {
    ctx.fillStyle = crop.fruit;
    const fruits = stage === 2 ? [[-8, -height + 6], [8, -height + 2]] : [[-11, -height + 8], [0, -height - 2], [11, -height + 4]];
    for (const [fx, fy] of fruits) {
      ctx.beginPath();
      ctx.arc(cx + fx, base + fy, stage === 2 ? 5 : 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Ripe beds wear a gold frame instead of a text shout — the bottom-right
  // label already says RIPE, and the frame reads at a glance.
}

function drawPestTag(ctx, world, plot, index, rect) {
  const pest = pestOnPlot(world, index);
  if (!pest) return;
  const kind = PEST_KINDS[pest.kind];
  // Two short lines, no icon: the line is the whole answer — what it is, when
  // it lands, and what to spray. One line never fits the bed.
  const line1 = pest.active ? `${kind.name} — EATS IN ${pest.daysLeft}d` : `${kind.name} IN ${Math.max(0, pest.arrivesDay - world.season.day)}d`;
  ctx.fillStyle = '#b3261e';
  roundRect(ctx, rect.x + 2, rect.y + 18, rect.w - 4, 32, 5);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(line1, rect.x + rect.w / 2, rect.y + 31);
  ctx.fillText(`SPRAY: ${kind.remedy}`, rect.x + rect.w / 2, rect.y + 44);
}

function drawPlot(ctx, world, plot, index, rect) {
  ctx.fillStyle = '#7a5230';
  roundRect(ctx, rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 10);
  ctx.fill();
  ctx.fillStyle = soilColor(plot.soil.moisture);
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  // A ripe bed wears a gold frame.
  if (plot.crop && plot.progress >= 1 && !plot.soil.wilted) {
    ctx.strokeStyle = '#f2c230';
    ctx.lineWidth = 3;
    roundRect(ctx, rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 8);
    ctx.stroke();
  }
  // Moisture bar along the bottom of the bed.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(rect.x + 8, rect.y + rect.h - 12, rect.w - 16, 5);
  ctx.fillStyle = '#5db7e8';
  ctx.fillRect(rect.x + 8, rect.y + rect.h - 12, (rect.w - 16) * (plot.soil.moisture / 100), 5);
  drawCrop(ctx, plot, rect);
  drawPestTag(ctx, world, plot, index, rect);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`#${index + 1}`, rect.x + 6, rect.y + 14);
  // Moisture as a number, not just a colour: top-right on every bed, where the
  // bottom-right crop label can never run into it.
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`💧${Math.round(plot.soil.moisture)}%`, rect.x + rect.w - 6, rect.y + 14);
  if (plot.crop) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${CROPS[plot.crop].name} · ${stageName(growthStage(plot.progress))}`, rect.x + rect.w - 6, rect.y + rect.h - 16);
  }
}

/** Mira, keeper of the Hollow — a farmer, drawn as a person: a big round
 * face with big eyes and an open smile under a wide straw hat, brown hair,
 * a green shirt under blue overalls with yellow buttons, brown gloves and
 * boots, a woven basket of produce in one hand and her watering can in the
 * other. She stands on the grass strip at the foot of the beds, her name and
 * the tool in her hand written beside her, as before. */
function drawMira(ctx, world, time) {
  const x = 84;
  const base = 628;
  const bob = Math.sin(time * 2) * 2;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, base - 4, 44, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Boots: brown, with a darker sole line.
  ctx.fillStyle = '#6b4a2a';
  roundRect(ctx, x - 17, base - 12, 15, 12, 4);
  ctx.fill();
  roundRect(ctx, x + 2, base - 12, 15, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#4a2f1a';
  ctx.fillRect(x - 17, base - 4, 15, 3);
  ctx.fillRect(x + 2, base - 4, 15, 3);
  // Legs: blue overalls.
  ctx.fillStyle = '#2f6fb2';
  ctx.fillRect(x - 15, base - 28, 13, 18);
  ctx.fillRect(x + 2, base - 28, 13, 18);
  // Shirt: green, with rounded shoulders.
  ctx.fillStyle = '#58a447';
  roundRect(ctx, x - 21, base - 44, 42, 22, 9);
  ctx.fill();
  // Overalls over the shirt: bib, straps, yellow buttons, front pocket.
  ctx.fillStyle = '#2f6fb2';
  roundRect(ctx, x - 16, base - 40, 32, 22, 5);
  ctx.fill();
  ctx.fillRect(x - 13, base - 46, 6, 10);
  ctx.fillRect(x + 7, base - 46, 6, 10);
  ctx.fillStyle = '#f2c230';
  ctx.beginPath();
  ctx.arc(x - 10, base - 36, 2.5, 0, Math.PI * 2);
  ctx.arc(x + 10, base - 36, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#245a94';
  roundRect(ctx, x - 9, base - 28, 18, 9, 2);
  ctx.fill();
  ctx.strokeStyle = '#9ec7e8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 9, base - 24);
  ctx.lineTo(x + 9, base - 24);
  ctx.stroke();
  // Left arm (her basket arm): green sleeve down to the basket handle.
  // The glove itself is painted after the basket, so it rests on the rim
  // instead of hiding behind the weave.
  ctx.strokeStyle = '#58a447';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x - 19, base - 38);
  ctx.lineTo(x - 28, base - 24);
  ctx.stroke();
  // The basket: woven, with a carrot, a tomato and lettuce poking out.
  // Produce first (behind the rim), then the weave over their stalks.
  ctx.fillStyle = '#e8821e';
  ctx.beginPath();
  ctx.ellipse(x - 48, base - 34, 6, 9, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3f8f2f';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - 48, base - 42);
  ctx.lineTo(x - 52, base - 50);
  ctx.moveTo(x - 48, base - 42);
  ctx.lineTo(x - 44, base - 50);
  ctx.stroke();
  ctx.fillStyle = '#d9381e';
  ctx.beginPath();
  ctx.arc(x - 36, base - 33, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f8f2f';
  ctx.beginPath();
  ctx.arc(x - 36, base - 39, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7ed957';
  ctx.beginPath();
  ctx.ellipse(x - 27, base - 36, 5, 8, 0.3, 0, Math.PI * 2);
  ctx.ellipse(x - 23, base - 34, 4, 7, 0.5, 0, Math.PI * 2);
  ctx.fill();
  // Basket weave + handle.
  ctx.strokeStyle = '#8a5a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x - 38, base - 26, 12, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#c98f4a';
  roundRect(ctx, x - 56, base - 28, 36, 24, 5);
  ctx.fill();
  ctx.strokeStyle = '#a86f2e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 54, base - 20);
  ctx.lineTo(x - 22, base - 20);
  ctx.moveTo(x - 54, base - 12);
  ctx.lineTo(x - 22, base - 12);
  ctx.stroke();
  // The basket hand, on the rim where it can be seen.
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath();
  ctx.arc(x - 29, base - 23, 5, 0, Math.PI * 2);
  ctx.fill();
  // Right arm: out toward the beds, brown glove on the watering can.
  ctx.strokeStyle = '#f2c89b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + 18, base - 38);
  ctx.lineTo(x + 34, base - 42 + bob);
  ctx.stroke();
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath();
  ctx.arc(x + 35, base - 42 + bob, 5, 0, Math.PI * 2);
  ctx.fill();
  // The watering can — always in Mira's hand.
  ctx.fillStyle = '#5b8c5a';
  roundRect(ctx, x + 30, base - 52 + bob, 30, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#4a7349';
  ctx.fillRect(x + 56, base - 50 + bob, 16, 5);
  ctx.fillStyle = '#7fb069';
  ctx.beginPath();
  ctx.arc(x + 74, base - 46 + bob, 5, 0, Math.PI * 2);
  ctx.fill();
  // Neck, then the head: hair behind, face in front, so the hairline reads.
  ctx.fillStyle = '#f2c89b';
  ctx.fillRect(x - 5, base - 48, 10, 7);
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.arc(x, base - 62, 16.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x, base - 59, 15.5, 0, Math.PI * 2);
  ctx.fill();
  // Ears + hair tufts at the temples.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x - 15.5, base - 60, 3.5, 0, Math.PI * 2);
  ctx.arc(x + 15.5, base - 60, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.arc(x - 14, base - 70, 4, 0, Math.PI * 2);
  ctx.arc(x + 14, base - 70, 4, 0, Math.PI * 2);
  ctx.fill();
  // Big eyes: white, black pupils, a glint in each.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.ellipse(x - 7, base - 62, 4.5, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 7, base - 62, 4.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e2118';
  ctx.beginPath();
  ctx.arc(x - 7, base - 61, 2.8, 0, Math.PI * 2);
  ctx.arc(x + 7, base - 61, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x - 8, base - 63, 1, 0, Math.PI * 2);
  ctx.arc(x + 6, base - 63, 1, 0, Math.PI * 2);
  ctx.fill();
  // Eyebrows, a small nose, an open smile, blush.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x - 7, base - 70, 4.5, Math.PI * 1.15, Math.PI * 1.85);
  ctx.arc(x + 7, base - 70, 4.5, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, base - 56, 2, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = '#8a2a1e';
  ctx.beginPath();
  ctx.arc(x, base - 53, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e87a7a';
  ctx.beginPath();
  ctx.arc(x, base - 50, 3, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = 'rgba(242,160,160,0.7)';
  ctx.beginPath();
  ctx.arc(x - 13, base - 54, 3.5, 0, Math.PI * 2);
  ctx.arc(x + 13, base - 54, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Straw hat: wide brim, crown, brown band, straw ticks.
  ctx.fillStyle = '#e8c95a';
  ctx.beginPath();
  ctx.ellipse(x, base - 74, 34, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b89a3a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, base - 74, 34, 7.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  roundRect(ctx, x - 15, base - 90, 30, 17, 6);
  ctx.fillStyle = '#e8c95a';
  ctx.fill();
  ctx.fillStyle = '#8a5a2a';
  ctx.fillRect(x - 15, base - 80, 30, 6);
  ctx.strokeStyle = '#c9a83f';
  ctx.lineWidth = 1.5;
  for (const dx of [-24, -10, 8, 20]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, base - 76);
    ctx.lineTo(x + dx + 5, base - 73);
    ctx.stroke();
  }
  ctx.fillStyle = '#2e2118';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Mira — keeper of the Hollow', x + 96, base - 30);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#4a3a28';
  const toolNote = world.tool === TOOL_WATER ? 'Watering can in hand — click a bed to water it.'
    : world.tool === TOOL_PLANT ? `Planting ${CROPS[world.selectedSeed].name} — click an empty bed.`
    : world.tool === TOOL_HARVEST ? 'Harvest hands ready — click a RIPE crop.'
    : world.tool === TOOL_SPRAY ? 'Spray bottle in hand — click a pest-tagged bed.'
    : 'Clearing — click a wilted or unwanted crop.';
  ctx.fillText(toolNote, x + 96, base - 14);
  // Droplets when the can is the active tool.
  if (world.tool === TOOL_WATER) {
    ctx.fillStyle = '#5db7e8';
    for (let i = 0; i < 3; i += 1) {
      const dy = ((time * 60 + i * 14) % 34);
      ctx.beginPath();
      ctx.arc(x + 66 + i * 6, base - 40 + bob + dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Pip the scarecrow — GUARD. He stands the beds, crows fear him, and he
 * spots every pest two days before it lands, so the warning is never a
 * surprise. His job is written under his name, not hidden in a menu. V3
 * gives him a face of his own: bright eyes, a stitched smile, rosy cheeks,
 * a little orange nose, a straw hat with a flower in the band — and a crow
 * perched on his brim, because even the guard has company. One straw hand
 * waves; the other rests on the crossbar. */
function drawPip(ctx, world, time) {
  const x = 800;
  const base = 628;
  const sway = Math.sin(time * 1.3) * 2;
  const wave = Math.sin(time * 2.2) * 3;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, base - 4, 38, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Post + crossbar.
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, base - 6);
  ctx.lineTo(x, base - 72);
  ctx.moveTo(x - 26, base - 36);
  ctx.lineTo(x + 26, base - 36);
  ctx.stroke();
  // Straw-stuffed trousers + tuft feet.
  ctx.fillStyle = '#8a6b3f';
  roundRect(ctx, x - 14, base - 18, 28, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#e8c95a';
  ctx.beginPath();
  ctx.arc(x - 8, base - 5, 4, 0, Math.PI * 2);
  ctx.arc(x + 8, base - 5, 4, 0, Math.PI * 2);
  ctx.fill();
  // Patched shirt, with buttons and a collar.
  ctx.fillStyle = '#4a6b8a';
  roundRect(ctx, x - 21, base - 42, 42, 28, 5);
  ctx.fill();
  ctx.fillStyle = '#c96f4a';
  ctx.fillRect(x - 14, base - 36, 11, 11);
  ctx.fillStyle = CREAM;
  ctx.fillRect(x + 4, base - 28, 10, 10);
  ctx.fillStyle = '#2e2118';
  ctx.beginPath();
  ctx.arc(x, base - 36, 1.8, 0, Math.PI * 2);
  ctx.arc(x, base - 28, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.moveTo(x - 7, base - 42);
  ctx.lineTo(x, base - 36);
  ctx.lineTo(x + 7, base - 42);
  ctx.closePath();
  ctx.fill();
  // Left arm raised, waving; right arm resting on the crossbar.
  ctx.strokeStyle = '#4a6b8a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x - 19, base - 38);
  ctx.lineTo(x - 34, base - 54 + wave);
  ctx.moveTo(x + 19, base - 38);
  ctx.lineTo(x + 26, base - 36);
  ctx.stroke();
  ctx.fillStyle = '#e8c95a';
  ctx.beginPath();
  ctx.arc(x - 36, base - 56 + wave, 6, 0, Math.PI * 2);
  ctx.arc(x + 28, base - 36, 6, 0, Math.PI * 2);
  ctx.fill();
  // Waving motion ticks beside the raised hand.
  ctx.strokeStyle = '#8a6b3f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 44, base - 60 + wave);
  ctx.lineTo(x - 40, base - 64 + wave);
  ctx.moveTo(x - 46, base - 52 + wave);
  ctx.lineTo(x - 41, base - 52 + wave);
  ctx.stroke();
  // Head: a straw face with a real smile.
  ctx.fillStyle = '#f2d8a0';
  ctx.beginPath();
  ctx.arc(x, base - 58, 14, 0, Math.PI * 2);
  ctx.fill();
  // Straw hair tufts at the temples.
  ctx.strokeStyle = '#e8c95a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 13, base - 62);
  ctx.lineTo(x - 18, base - 66);
  ctx.moveTo(x + 13, base - 62);
  ctx.lineTo(x + 18, base - 66);
  ctx.stroke();
  // Bright eyes with glints, brows, a little orange nose.
  ctx.fillStyle = '#2e2118';
  ctx.beginPath();
  ctx.arc(x - 6, base - 60, 2.5, 0, Math.PI * 2);
  ctx.arc(x + 6, base - 60, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x - 7, base - 61, 1, 0, Math.PI * 2);
  ctx.arc(x + 5, base - 61, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 9, base - 66);
  ctx.lineTo(x - 3, base - 67);
  ctx.moveTo(x + 3, base - 67);
  ctx.lineTo(x + 9, base - 66);
  ctx.stroke();
  ctx.fillStyle = '#e8821e';
  ctx.beginPath();
  ctx.moveTo(x - 2.5, base - 57);
  ctx.lineTo(x + 2.5, base - 57);
  ctx.lineTo(x, base - 52);
  ctx.closePath();
  ctx.fill();
  // Stitched smile, with its stitches, and rosy cheeks.
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, base - 56, 6.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 5, base - 54);
  ctx.lineTo(x - 5, base - 50);
  ctx.moveTo(x, base - 52);
  ctx.lineTo(x, base - 48);
  ctx.moveTo(x + 5, base - 54);
  ctx.lineTo(x + 5, base - 50);
  ctx.stroke();
  ctx.fillStyle = 'rgba(242,160,160,0.7)';
  ctx.beginPath();
  ctx.arc(x - 10, base - 54, 2.8, 0, Math.PI * 2);
  ctx.arc(x + 10, base - 54, 2.8, 0, Math.PI * 2);
  ctx.fill();
  // Straw hat, tilted with his sway, a flower in the band, and his crow.
  ctx.fillStyle = '#e8c95a';
  ctx.beginPath();
  ctx.ellipse(x + sway, base - 72, 28, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, x - 11 + sway, base - 84, 22, 13, 5);
  ctx.fillStyle = '#e8c95a';
  ctx.fill();
  ctx.fillStyle = '#8a5a2a';
  ctx.fillRect(x - 11 + sway, base - 76, 22, 5);
  ctx.fillStyle = '#d9381e';
  ctx.beginPath();
  ctx.arc(x + 9 + sway, base - 78, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f8f2f';
  ctx.beginPath();
  ctx.arc(x + 12 + sway, base - 76, 1.5, 0, Math.PI * 2);
  ctx.fill();
  // The crow on his brim.
  ctx.fillStyle = '#2e2118';
  ctx.beginPath();
  ctx.ellipse(x + 24 + sway, base - 76, 5, 3.5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 28 + sway, base - 79, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 30 + sway, base - 79);
  ctx.lineTo(x + 33 + sway, base - 78);
  ctx.lineTo(x + 30 + sway, base - 77);
  ctx.closePath();
  ctx.fill();
  // Name + job, to his left, clear of Mira's lines and the message.
  ctx.fillStyle = '#2e2118';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Pip the scarecrow', x - 44, base - 40);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#4a3a28';
  ctx.fillText('GUARD — spots pests 2 days early', x - 44, base - 24);
}

/** The Hollow Bank, in the top bar: the stake, the day's pay at 4% on the
 * first 500c, the interest settled so far and the interest still pending
 * — plus its two buttons, B to bank 100c and X to withdraw it all. The
 * stake can read past 500c: deposits stop at 500c, but the interest the
 * bank settles each dawn compounds into the stake, so the stake is never
 * "out of 500" and the panel never says so. The pending figure is the
 * price of pulling out early: withdrawing forfeits it, and the ledger
 * spells that out. */
function drawBankBox(ctx, world) {
  const bx = 848;
  const by = 6;
  const bw = 284;
  const bh = 68;
  const bank = world.bank;
  const perDay = bankPendingInterest(world);
  ctx.fillStyle = '#5a3d1e';
  roundRect(ctx, bx, by, bw, bh, 8);
  ctx.fill();
  ctx.strokeStyle = '#f2c230';
  ctx.lineWidth = 2;
  roundRect(ctx, bx, by, bw, bh, 8);
  ctx.stroke();
  ctx.fillStyle = '#f2c230';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🏦 HOLLOW BANK', bx + 10, by + 18);
  ctx.fillStyle = '#fff6df';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`STAKED ${bank.staked}c · +${perDay}c/day`, bx + 10, by + 36);
  ctx.font = '11px sans-serif';
  ctx.fillText(`TOTAL INT ${bank.totalInterest}c · PEND ${bank.pendingInterest}c`, bx + 10, by + 52);
  // Buttons: deposit 100c (green), withdraw all (brown).
  const dep = { x: 1024, y: 12, w: 100, h: 22 };
  const wit = { x: 1024, y: 40, w: 100, h: 22 };
  ctx.fillStyle = '#2f6b2a';
  roundRect(ctx, dep.x, dep.y, dep.w, dep.h, 5);
  ctx.fill();
  ctx.fillStyle = '#8a5a2a';
  roundRect(ctx, wit.x, wit.y, wit.w, wit.h, 5);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('B +100c', dep.x + dep.w / 2, dep.y + 15);
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('X WITHDRAW', wit.x + wit.w / 2, wit.y + 15);
}

/** The top bar: the garden's name, and the season clock in big type — the day,
 * the fair countdown in days and hours, and the soil score out of five. */
function drawTopBar(ctx, world) {
  const s = world.season;
  ctx.fillStyle = '#3d2b1a';
  ctx.fillRect(0, 0, CANVAS_WIDTH, 80);
  ctx.fillStyle = '#f2c230';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🌻 MIRA\u2019S HOLLOW', 24, 34);
  ctx.fillStyle = '#f7ead0';
  ctx.font = '14px sans-serif';
  ctx.fillText('The last garden in Hollow Vale.', 24, 58);
  // The big-type season clock, centred left of the bank box so the SOIL
  // score never slides under it: the full line ends well clear of x=848.
  ctx.fillStyle = '#fff6df';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  const clockLine = s.over
    ? 'SEASON OVER'
    : `DAY ${s.day}/21 · ${marketCountdown(s)} · SOIL ${soilScore(world.plots)}/5`;
  ctx.fillText(clockLine, 615, 36);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(440, 46, 400, 10);
  ctx.fillStyle = '#7ed957';
  ctx.fillRect(440, 46, 400 * (s.dayTime / DAY_SECONDS), 10);
  ctx.fillStyle = '#f7ead0';
  ctx.font = '12px sans-serif';
  ctx.fillText(s.over ? 'the fair has closed' : `${Math.ceil(DAY_SECONDS - s.dayTime)}s to dawn · ${SEASON_DAYS - s.day} days left`, 640, 70);
  // The Hollow Bank's box, between the clock and the purse.
  drawBankBox(ctx, world);
  // Coins + weather.
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`🪙 ${world.coins}`, 1240, 34);
  ctx.fillStyle = '#f7ead0';
  ctx.font = '14px sans-serif';
  ctx.fillText(`${WEATHER[s.weather].label} ${s.weather === 'rain' ? '🌧' : s.weather === 'sunny' ? '☀️' : '☁️'}`, 1240, 58);
}

/** The end-of-day receipt: one gold line, fresh for the first seconds of the
 * new day — the grade and the next job, counted, not guessed. A dawn that
 * paid bank interest says so on the same line. */
function drawReceipt(ctx, world) {
  if (!world.dayReport) return;
  // In live play the receipt fades after the first seconds of the day; in a
  // staged shot it stays, because the shot is the receipt's portrait.
  if (!world.shotStaged && world.season.dayTime > 8) return;
  ctx.fillStyle = '#f2c230';
  roundRect(ctx, 300, RECEIPT.y, 680, RECEIPT.h, 8);
  ctx.fill();
  ctx.fillStyle = '#2e2118';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  const interestNote = world.dayReport.interest > 0 ? ` · BANK +${world.dayReport.interest}c` : '';
  ctx.fillText(`DAY ${world.dayReport.day} DONE · GRADE ${world.dayReport.grade} · NEXT: ${nextJob(world)}${interestNote}`, 640, RECEIPT.y + 18);
}

function drawCalendar(ctx, world) {
  const x0 = PANEL.x + 14;
  const y0 = PANEL.y + 24;
  ctx.fillStyle = INK;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('📅 SEASON CALENDAR — 21 DAYS', x0, PANEL.y + 16);
  const cw = 50;
  const ch = 24;
  for (let d = 1; d <= SEASON_DAYS; d += 1) {
    const col = (d - 1) % 7;
    const row = Math.floor((d - 1) / 7);
    const x = x0 + col * (cw + 3);
    const y = y0 + row * (ch + 4);
    const past = d < world.season.day;
    const today = d === world.season.day && !world.season.over;
    ctx.fillStyle = today ? '#f2c230' : d === MARKET_DAY ? '#c96f4a' : past ? '#d8c9a8' : '#efe3c2';
    roundRect(ctx, x, y, cw, ch, 5);
    ctx.fill();
    ctx.fillStyle = today ? '#2e2118' : '#5a4632';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d === MARKET_DAY ? `${d} ★` : `${d}`, x + cw / 2, y + 17);
  }
  ctx.fillStyle = '#5a4632';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('★ Day 21 = Market Fair (sell x1.5) · gold = today', x0, y0 + 3 * 28 + 8);
}

function drawSeeds(ctx, world, zones) {
  const x0 = PANEL.x + 14;
  const y0 = PANEL.y + 140;
  ctx.fillStyle = INK;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🌱 SEED POUCH — click a seed to plant it', x0, y0);
  ctx.font = '12px sans-serif';
  CROP_IDS.forEach((id, i) => {
    const crop = CROPS[id];
    const y = y0 + 12 + i * 28;
    const selected = world.selectedSeed === id;
    ctx.fillStyle = selected ? '#ffe9a8' : '#f3e7c8';
    roundRect(ctx, x0, y, 356, 24, 6);
    ctx.fill();
    ctx.fillStyle = crop.ripe;
    ctx.beginPath();
    ctx.arc(x0 + 14, y + 13, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.fillText(`${crop.name} — ${crop.days}d · sells ${crop.sell}c`, x0 + 28, y + 17);
    ctx.textAlign = 'right';
    ctx.fillText(`x${world.seeds[id] || 0}`, x0 + 250, y + 17);
    const zone = zones.seeds[i];
    ctx.fillStyle = world.coins >= crop.seedCost ? '#2f6b2a' : '#9a8a72';
    roundRect(ctx, zone.x, zone.y, zone.w, zone.h, 5);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Buy ${crop.seedCost}c`, zone.x + zone.w / 2, zone.y + 16);
    ctx.font = '12px sans-serif';
  });
}

function drawHarvest(ctx, world, zones) {
  const x0 = PANEL.x + 14;
  const y0 = PANEL.y + 330;
  const market = isMarketDay(world.season);
  ctx.fillStyle = INK;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`🧺 HARVEST — worth ${basketValue(world, market)}c`, x0, y0);
  ctx.font = '12px sans-serif';
  CROP_IDS.forEach((id, i) => {
    const crop = CROPS[id];
    const y = y0 + 12 + i * 20;
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.fillText(`${crop.name}`, x0, y + 12);
    ctx.textAlign = 'right';
    ctx.fillText(`x${world.harvest[id] || 0} · ${sellPrice(crop, market)}c each`, x0 + 250, y + 12);
    if ((world.harvest[id] || 0) > 0) {
      const zone = zones.harvest[i];
      ctx.fillStyle = '#c96f4a';
      roundRect(ctx, zone.x, zone.y, zone.w, zone.h, 4);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Sell', zone.x + zone.w / 2, zone.y + 13);
      ctx.font = '12px sans-serif';
    }
  });
  // Ledger line.
  const l = world.ledger;
  ctx.fillStyle = '#5a4632';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Ledger — planted ${l.planted} · watered ${l.watered} · harvested ${l.harvested} · sold ${l.sold}`, x0, PANEL.y + 466);
  ctx.fillText(`Spent ${l.spent}c · earned ${l.earned}c · fair bonus +${l.fairBonus}c · sprayed ${l.sprayed}`, x0, PANEL.y + 484);
  ctx.fillStyle = market ? '#b3261e' : '#5a4632';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(fairNote(market), x0, PANEL.y + 500);
  const za = zones.sellAll;
  ctx.fillStyle = '#2f6b2a';
  roundRect(ctx, za.x, za.y, za.w, za.h, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SELL ALL', za.x + za.w / 2, za.y + 18);
}

function drawToolbar(ctx, world, zones) {
  const tools = [
    { tool: TOOL_PLANT, label: '🌱 Plant (1–6)' },
    { tool: TOOL_WATER, label: '💧 Water can (W)' },
    { tool: TOOL_HARVEST, label: '🧺 Harvest (H)' },
    { tool: TOOL_CLEAR, label: '🪓 Clear (C)' },
    { tool: TOOL_SPRAY, label: '🧴 Spray (V)' },
  ];
  ctx.fillStyle = '#3d2b1a';
  ctx.fillRect(0, TOOLBAR.y, CANVAS_WIDTH, TOOLBAR.h);
  tools.forEach((t, i) => {
    const z = zones.tools[i];
    const active = world.tool === t.tool;
    ctx.fillStyle = active ? '#f2c230' : '#5a4632';
    roundRect(ctx, z.x, z.y, z.w, z.h, 8);
    ctx.fill();
    ctx.fillStyle = active ? INK : '#f7ead0';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.label, z.x + z.w / 2, z.y + 29);
  });
  const za = zones.endDay;
  ctx.fillStyle = '#c96f4a';
  roundRect(ctx, za.x, za.y, za.w, za.h, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🌙 End Day (N)', za.x + za.w / 2, za.y + 29);
  ctx.fillStyle = '#f7ead0';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Keys: 1-6 seed · W water · H harvest · V spray · L ledger · N day · R new', 900, TOOLBAR.y + 28);
  ctx.fillText('B +100c to bank · X withdraw · water carries to tomorrow.', 900, TOOLBAR.y + 48);
}

/** The Season Ledger [L]: one page holding the whole cycle — every crop ever
 * planted, the day it ripens, what the fair will pay for it, and whether it
 * is still growing, in the basket, or sold. Plus the pest watch, the Hollow
 * Bank row, the day grades, and the expected fair value. Nothing to
 * remember; it is all here. */
function drawLedger(ctx, world) {
  ctx.fillStyle = 'rgba(20,14,8,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const x0 = 90;
  const y0 = 64;
  const w = 1100;
  const h = 592;
  ctx.fillStyle = PANEL_BG;
  roundRect(ctx, x0, y0, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  roundRect(ctx, x0, y0, w, h, 16);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('📖 SEASON LEDGER — every crop, every coin, counted', x0 + 28, y0 + 42);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#5a4632';
  const ripe = world.plantLog.filter((r) => r.status !== 'growing').length;
  ctx.fillText(`Day ${world.season.day} of 21 · ${world.plantLog.length} crops planted · ${ripe} picked or sold · expected fair value ${ledgerExpectedFair(world)}c · earned ${world.ledger.earned}c`, x0 + 28, y0 + 68);

  // Column headings.
  const colX = [x0 + 28, x0 + 130, x0 + 380, x0 + 500, x0 + 620, x0 + 760, x0 + 920];
  const heads = ['BED', 'CROP', 'PLANTED', 'RIPE DAY', 'FAIR VALUE', 'STATUS', 'PIP SAYS'];
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = INK;
  heads.forEach((head, i) => ctx.fillText(head, colX[i], y0 + 104));
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(x0 + 28, y0 + 112, w - 56, 2);

  // Rows: newest plantings first, twelve to a page.
  const rows = [...world.plantLog].reverse().slice(0, 12);
  ctx.font = '14px sans-serif';
  rows.forEach((row, i) => {
    const y = y0 + 140 + i * 30;
    if (i % 2 === 0) {
      ctx.fillStyle = '#f3e7c8';
      roundRect(ctx, x0 + 20, y - 18, w - 40, 26, 5);
      ctx.fill();
    }
    const crop = CROPS[row.crop];
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.fillText(`#${row.bed}`, colX[0], y);
    ctx.fillText(crop.name, colX[1], y);
    ctx.fillText(`Day ${row.plantedDay}`, colX[2], y);
    ctx.fillText(`Day ${row.ripeDay}`, colX[3], y);
    ctx.fillText(`${row.fairValue}c`, colX[4], y);
    ctx.fillStyle = row.status === 'sold' ? '#8a7a5e' : row.status === 'in basket' ? '#2f6b2a' : '#5a4632';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(row.status === 'growing' ? 'GROWING' : row.status === 'in basket' ? 'IN BASKET' : 'SOLD', colX[5], y);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#5a4632';
    const note = row.status === 'growing'
      ? (row.ripeDay <= world.season.day ? 'ripe — harvest it' : `${row.ripeDay - world.season.day}d to ripe`)
      : row.status === 'in basket' ? 'sell at the fair x1.5' : 'counted';
    ctx.fillText(note, colX[6], y);
  });
  if (world.plantLog.length === 0) {
    ctx.fillStyle = '#5a4632';
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Nothing planted yet — plant a seed and it appears here, with its ripe day and its fair price.', x0 + 28, y0 + 140);
  }
  // (More than twelve plantings? The totals line at the top counts them all;
  // the page shows the newest twelve.)

  // Pest watch, bank row, day grades, footer.
  const footY = y0 + 140 + 12 * 30 + 8;
  const pests = visiblePests(world);
  ctx.fillStyle = pests.length > 0 ? '#b3261e' : '#2f6b2a';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  const pestLine = pests.length > 0
    ? `PEST WATCH — Pip: ${pests.map((p) => `${PEST_KINDS[p.kind].name} on bed #${p.plot + 1} ${p.active ? `eats in ${p.daysLeft}d` : `in ${Math.max(0, p.arrivesDay - world.season.day)}d`} — SPRAY: ${PEST_KINDS[p.kind].remedy}`).join(' · ')}`
    : 'PEST WATCH — Pip sees nothing. The beds are clear.';
  ctx.fillText(pestLine, x0 + 28, footY);
  ctx.fillStyle = '#8a6b1f';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(bankSummary(world).line, x0 + 28, footY + 26);
  const grades = world.gradeHistory.length > 0
    ? world.gradeHistory.map((g) => `D${g.day} ${g.grade}`).join(' · ')
    : 'no day graded yet';
  ctx.fillStyle = '#5a4632';
  ctx.font = '14px sans-serif';
  ctx.fillText(`DAY GRADES — ${grades}`, x0 + 28, footY + 52);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText('Press L to close · the fair pays x1.5 on Day 21 · every number here is counted live from your garden.', x0 + 28, footY + 78);
}

function drawSeasonOver(ctx, world) {
  ctx.fillStyle = 'rgba(20,14,8,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = PANEL_BG;
  roundRect(ctx, 340, 150, 600, 420, 16);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🌻 The Season Is Over', 640, 205);
  ctx.font = '16px sans-serif';
  ctx.fillText('The fair has closed and the frost is on its way.', 640, 238);
  const l = world.ledger;
  const lines = [
    `Coins in the purse: ${world.coins}`,
    `Planted ${l.planted} · watered ${l.watered} · harvested ${l.harvested} · sold ${l.sold}`,
    `Spent ${l.spent}c on seed · earned ${l.earned}c at the stall (fair bonus +${l.fairBonus}c)`,
    `Hollow Bank — staked ${world.bank.staked}c · total interest ${world.bank.totalInterest}c`,
    `Wilted and composted: ${l.wiltedLost} · pests sprayed: ${l.sprayed}`,
    `Harvest left unsold: ${Object.values(world.harvest).reduce((a, b) => a + b, 0)} (worth 0 now — sell before the fair closes!)`,
  ];
  ctx.font = '15px sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, 640, 290 + i * 32));
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#b3261e';
  ctx.fillText(`SEASON GRADE: ${finalGrade(world)} — the mean of your daily grades. Press R for a new season.`, 640, 500);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText('Press R — a new season, a new chance.', 640, 530);
}

/** Draw the whole game. `time` is seconds since the page loaded (for bobbing). */
export function drawGame(ctx, world, time) {
  // Meadow backdrop.
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  grad.addColorStop(0, '#bfe3a0');
  grad.addColorStop(1, '#8fc47a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  drawTopBar(ctx, world);
  drawReceipt(ctx, world);
  const zones = layout(world);
  world.plots.forEach((plot, i) => drawPlot(ctx, world, plot, i, zones.plots[i]));
  // Right panel.
  ctx.fillStyle = PANEL_BG;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.stroke();
  drawCalendar(ctx, world);
  drawSeeds(ctx, world, zones);
  drawHarvest(ctx, world, zones);
  drawMira(ctx, world, time);
  drawPip(ctx, world, time);
  // Message line on the grass strip at the foot of the beds.
  if (world.messageTime < 6) {
    ctx.fillStyle = '#2e2118';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(world.message.slice(0, 70), 300, 560);
  }
  drawToolbar(ctx, world, zones);
  if (world.ledgerOpen) drawLedger(ctx, world);
  if (world.season.over) drawSeasonOver(ctx, world);
}
