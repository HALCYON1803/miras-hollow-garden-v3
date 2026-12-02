// Mira's Hollow V2 — plants.js: the six crops of Hollow Vale.
// Fast and cheap pays this week; slow and dear pays at the fair. Every crop
// names its own days-to-ripe, seed price and sell price, so the choice of what
// to plant now, against the days left in the season, is the whole game.

export const CROP_IDS = ['pea', 'carrot', 'sunpetal', 'pepper', 'melon', 'berry'];

export const CROPS = {
  pea: {
    id: 'pea', name: 'Sprout Pea', days: 2, seedCost: 4, sell: 9,
    blurb: 'Quick and thrifty — ripe in 2 days.',
    sprout: '#7ec850', leaf: '#4e9b3a', fruit: '#8fd14f', ripe: '#a8e063',
  },
  carrot: {
    id: 'carrot', name: 'Hollow Carrot', days: 3, seedCost: 6, sell: 14,
    blurb: 'Sweet roots, steady coin.',
    sprout: '#6fb84a', leaf: '#3f8f2f', fruit: '#e8821e', ripe: '#f59a2e',
  },
  sunpetal: {
    id: 'sunpetal', name: 'Sunpetal', days: 4, seedCost: 10, sell: 26,
    blurb: 'Turns its face to the sun.',
    sprout: '#79c25a', leaf: '#3e7d2c', fruit: '#f2c230', ripe: '#ffd94a',
  },
  pepper: {
    id: 'pepper', name: 'Ember Pepper', days: 5, seedCost: 14, sell: 38,
    blurb: 'Hot as the kiln — wilts if left dry.',
    sprout: '#69b455', leaf: '#2f7a2a', fruit: '#d9381e', ripe: '#ff5a2a',
  },
  melon: {
    id: 'melon', name: 'Moonmelon', days: 7, seedCost: 22, sell: 60,
    blurb: 'A week of patience, a purse of coin.',
    sprout: '#5fae52', leaf: '#2e6e2b', fruit: '#3f9e4d', ripe: '#7ed957',
  },
  berry: {
    id: 'berry', name: 'Frostberry', days: 6, seedCost: 18, sell: 52,
    blurb: 'Fair-day favourite: sells best at the market.',
    sprout: '#7bbf6a', leaf: '#356b33', fruit: '#7b4fd0', ripe: '#a06be8',
  },
};

/** Growth stage 0..3 from progress 0..1: seed, sprout, growing, ripe. */
export function growthStage(progress) {
  if (progress >= 1) return 3;
  if (progress >= 0.66) return 2;
  if (progress >= 0.3) return 1;
  return 0;
}

export function stageName(stage) {
  return ['Seed', 'Sprout', 'Growing', 'RIPE'][stage];
}

/** Coins a crop sells for today (market-day fair pays 1.5x, rounded down). */
export function sellPrice(crop, isMarketDay) {
  return isMarketDay ? Math.floor(crop.sell * 1.5) : crop.sell;
}

/** The dearest crop that still ripens before the fair, for the days left. */
export function dearestRipeningCrop(daysLeft) {
  let best = 'pea';
  for (const id of CROP_IDS) {
    if (CROPS[id].days <= daysLeft && CROPS[id].sell > CROPS[best].sell) best = id;
  }
  return best;
}
