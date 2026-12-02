// Mira's Hollow V2 — clock.js: the ticking season clock.
// One season is 21 days. Each day lasts DAY_SECONDS of real time and ends with
// a dawn: weather rolls, soil dries, crops grow, pests count down. Day 21 is
// the market fair — sell prices pay 1.5x, and when the fair closes the season
// is over. V2 counts the fair down in days AND hours, in big type on the HUD.

import { DAY_SECONDS, MARKET_DAY, SEASON_DAYS, WEATHER_ORDER } from './settings.js';

export function freshClock(seed) {
  return {
    day: 1,
    dayTime: 0, // seconds into the current day
    weather: 'sunny',
    weatherByDay: rollWeather(seed),
    over: false,
  };
}

/** Deterministic weather for the whole season, from the run's seed. */
export function rollWeather(seed) {
  const days = [];
  let s = (seed * 2654435761) >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let d = 1; d <= SEASON_DAYS; d += 1) {
    const r = next();
    days.push(r < 0.45 ? 'sunny' : r < 0.7 ? 'cloudy' : r < 0.88 ? 'rain' : 'wind');
  }
  return days;
}

export function weatherForDay(clock, day) {
  return clock.weatherByDay[day - 1] || 'sunny';
}

/** Advance the clock by dt seconds; returns true when a dawn just broke. */
export function tickClock(clock, dt) {
  if (clock.over) return false;
  clock.dayTime += dt;
  if (clock.dayTime < DAY_SECONDS) return false;
  clock.dayTime = 0;
  return true;
}

export function isMarketDay(clock) {
  return clock.day === MARKET_DAY;
}

export function daysLeft(clock) {
  return SEASON_DAYS - clock.day;
}

/** Whole hours left in the current day, on a 24-hour day dial (0..23). */
export function hoursLeftToday(clock) {
  return Math.max(0, Math.min(23, Math.floor((1 - clock.dayTime / DAY_SECONDS) * 24)));
}

/** "MARKET IN 12d 13h": days left, then the hours left in this day. */
export function marketCountdown(clock) {
  if (clock.over) return 'FAIR CLOSED';
  if (isMarketDay(clock)) return 'MARKET TODAY';
  return `MARKET IN ${daysLeft(clock)}d ${hoursLeftToday(clock)}h`;
}

/** End-of-season check: after the fair day's dawn the season is over. */
export function endDay(clock) {
  if (clock.day >= SEASON_DAYS) {
    clock.over = true;
    return true;
  }
  clock.day += 1;
  clock.weather = weatherForDay(clock, clock.day);
  return false;
}

export function seasonTitle(clock) {
  return clock.over ? 'Season Over' : `Day ${clock.day} of ${SEASON_DAYS}`;
}

export function weatherLabel(id) {
  return WEATHER_ORDER.includes(id) ? id : 'sunny';
}
