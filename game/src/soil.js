// Mira's Hollow V2 — soil.js: soil moisture that carries between days.
// Watering is not a one-day trick: moisture set today is still there tomorrow,
// and a dry bed stalls growth, then wilts. Rain waters everything for free.
// V2 prints the moisture as a number on every bed, not just a colour.

import { WATER_ADD, WATER_MAX, GROWTH_MOISTURE_MIN, WILT_DAYS, WILT_MOISTURE, WEATHER } from './settings.js';

/** A fresh bed's soil: damp enough to sprout, dry enough to need Mira. */
export function freshSoil() {
  return { moisture: 55, dryDays: 0, wilted: false };
}

/** Pour the can on a bed: moisture rises, wilt risk resets. */
export function waterBed(plot) {
  plot.soil.moisture = Math.min(WATER_MAX, plot.soil.moisture + WATER_ADD);
  plot.soil.dryDays = 0;
  if (plot.soil.wilted && plot.soil.moisture >= 50) plot.soil.wilted = false;
  return plot.soil.moisture;
}

/** One dawn's drying, by the weather. Rain soaks every bed. */
export function dryBed(plot, weatherId) {
  const weather = WEATHER[weatherId];
  plot.soil.moisture = Math.max(0, Math.min(WATER_MAX, plot.soil.moisture - weather.dry));
  if (plot.crop && plot.soil.moisture < WILT_MOISTURE) {
    plot.soil.dryDays += 1;
    if (plot.soil.dryDays >= WILT_DAYS) plot.soil.wilted = true;
  } else {
    plot.soil.dryDays = 0;
  }
}

/** How fast a planted crop grows today: 0 when the soil is too dry or wilted. */
export function growthRate(plot, weatherId) {
  if (!plot.crop || plot.soil.wilted) return 0;
  if (plot.soil.moisture < GROWTH_MOISTURE_MIN) return 0;
  const damp = 0.6 + (plot.soil.moisture / WATER_MAX) * 0.6;
  return WEATHER[weatherId].growth * damp;
}

/** Soil shade name for the legend and the bed tint. */
export function soilLabel(moisture) {
  if (moisture >= 70) return 'Soaked';
  if (moisture >= 45) return 'Damp';
  if (moisture >= 25) return 'Dry';
  return 'Parched';
}

/** The garden's soil score, 0..5: the mean moisture in fifths. The HUD prints
 * it big as SOIL n/5, so the whole garden's thirst is one number. */
export function soilScore(plots) {
  if (plots.length === 0) return 0;
  const mean = plots.reduce((sum, p) => sum + p.soil.moisture, 0) / plots.length;
  return Math.max(0, Math.min(5, Math.round(mean / 20)));
}
