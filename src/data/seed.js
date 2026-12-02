/**
 * seed.js — Default/seed data for AI Farms Tracker
 * Used as fallback when no saved data is present in localStorage.
 */

/** Hy-Line W-36 / typical layer feed standard (grams per bird per day) */
const feedStandard = [
  { week: 1,  feedType: 'Chick Mash',   feedIntakePerBirdG: 10,  estWeightG: 70   },
  { week: 2,  feedType: 'Chick Mash',   feedIntakePerBirdG: 18,  estWeightG: 120  },
  { week: 3,  feedType: 'Chick Mash',   feedIntakePerBirdG: 24,  estWeightG: 180  },
  { week: 4,  feedType: 'Chick Mash',   feedIntakePerBirdG: 30,  estWeightG: 250  },
  { week: 5,  feedType: 'Chick Mash',   feedIntakePerBirdG: 36,  estWeightG: 330  },
  { week: 6,  feedType: 'Chick Mash',   feedIntakePerBirdG: 40,  estWeightG: 420  },
  { week: 7,  feedType: 'Chick Mash',   feedIntakePerBirdG: 44,  estWeightG: 510  },
  { week: 8,  feedType: 'Chick Mash',   feedIntakePerBirdG: 48,  estWeightG: 600  },
  { week: 9,  feedType: 'Grower Mash',  feedIntakePerBirdG: 52,  estWeightG: 690  },
  { week: 10, feedType: 'Grower Mash',  feedIntakePerBirdG: 55,  estWeightG: 780  },
  { week: 11, feedType: 'Grower Mash',  feedIntakePerBirdG: 57,  estWeightG: 870  },
  { week: 12, feedType: 'Grower Mash',  feedIntakePerBirdG: 59,  estWeightG: 950  },
  { week: 13, feedType: 'Grower Mash',  feedIntakePerBirdG: 61,  estWeightG: 1030 },
  { week: 14, feedType: 'Grower Mash',  feedIntakePerBirdG: 63,  estWeightG: 1100 },
  { week: 15, feedType: 'Grower Mash',  feedIntakePerBirdG: 65,  estWeightG: 1170 },
  { week: 16, feedType: 'Grower Mash',  feedIntakePerBirdG: 67,  estWeightG: 1240 },
  { week: 17, feedType: 'Grower Mash',  feedIntakePerBirdG: 69,  estWeightG: 1310 },
  { week: 18, feedType: 'Grower Mash',  feedIntakePerBirdG: 71,  estWeightG: 1380 },
  { week: 19, feedType: 'Layer Mash',   feedIntakePerBirdG: 100, estWeightG: 1450 },
  { week: 20, feedType: 'Layer Mash',   feedIntakePerBirdG: 105, estWeightG: 1510 },
  { week: 21, feedType: 'Layer Mash',   feedIntakePerBirdG: 108, estWeightG: 1560 },
  { week: 22, feedType: 'Layer Mash',   feedIntakePerBirdG: 110, estWeightG: 1600 },
  { week: 23, feedType: 'Layer Mash',   feedIntakePerBirdG: 112, estWeightG: 1630 },
  { week: 24, feedType: 'Layer Mash',   feedIntakePerBirdG: 114, estWeightG: 1650 },
];

/** Default flock metadata (spread into makeLayerFlock) */
const flock = {
  flockName: 'Layer Flock',
  breed: 'Hy-Line',
  startDate: '',
  initialBirds: 0,
  location: '',
};

/** Default empty arrays for state initialisation */
const dailyLog = [];
const meds = [];
const vax = [];
const feed = [];

export const SEED = {
  feedStandard,
  flock,
  dailyLog,
  meds,
  vax,
  feed,
};
