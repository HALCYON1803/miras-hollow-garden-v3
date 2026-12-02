// Mira's Hollow V2 — settings.js: every number the garden runs on.
// One season is 21 days; each day is 75 real seconds. The market fair closes
// at the end of day 21, so everything unsold by then is worth nothing. V2 adds
// three pest kinds, a named scarecrow guard, and a one-page Season Ledger.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const SEASON_DAYS = 21;
export const DAY_SECONDS = 75;
export const MARKET_DAY = 21;
export const MARKET_BONUS = 1.5;

export const PLOT_COLS = 6;
export const PLOT_ROWS = 4;
export const PLOT_COUNT = PLOT_COLS * PLOT_ROWS;

// The beds are the hero; the panels frame them. A thin strip between the top
// bar and the beds carries the end-of-day receipt when one is fresh.
export const GARDEN = { x: 24, y: 112, plotW: 126, plotH: 100, gapX: 10, gapY: 10 };
export const PANEL = { x: 872, y: 112, w: 384, h: 504 };
export const TOPBAR = { h: 80 };
export const RECEIPT = { y: 82, h: 26 };
export const TOOLBAR = { y: 632, h: 72 };

export const START_COINS = 150;
export const START_SEEDS = { pea: 6, carrot: 4, sunpetal: 2, pepper: 0, melon: 0, berry: 0 };

// Moisture model: a bed dries a little every day; watering refills it.
export const WATER_ADD = 45;
export const WATER_MAX = 100;
export const GROWTH_MOISTURE_MIN = 30;
export const WILT_MOISTURE = 15;
export const WILT_DAYS = 2;

// Tools Mira can hold. The watering can is always in her hand; the spray
// bottle answers the pests Pip spots.
export const TOOL_PLANT = 'plant';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';
export const TOOL_CLEAR = 'clear';
export const TOOL_SPRAY = 'spray';

export const SPRAY_COST = 5;

export const WEATHER = {
  sunny: { label: 'Sunny', dry: 34, growth: 1.0, color: '#f2b705' },
  cloudy: { label: 'Cloudy', dry: 20, growth: 0.85, color: '#8fa3b8' },
  rain: { label: 'Rain', dry: -60, growth: 0.7, color: '#4a90d9' },
  wind: { label: 'Windy', dry: 28, growth: 0.9, color: '#7fb069' },
};
export const WEATHER_ORDER = ['sunny', 'cloudy', 'rain', 'wind'];
