import { addDaysISO } from './cropHelpers';
import { CRATE_SIZE } from './storage';


/* A typical commercial Hy-Line Brown production curve, week of age -> hen-day
   %. Published husbandry figures, not a guarantee — every flock's actual
   curve depends on nutrition, health, heat, and light programme. Used only
   as a reference line to compare against, the same way broiler weight is
   already compared to the Ross 308 standard. */
const HYLINE_LAY_STANDARD = [
  { week: 18, layPct: 5 }, { week: 19, layPct: 20 }, { week: 20, layPct: 45 },
  { week: 21, layPct: 65 }, { week: 22, layPct: 78 }, { week: 23, layPct: 85 },
  { week: 24, layPct: 89 }, { week: 25, layPct: 91 }, { week: 26, layPct: 92 },
  { week: 30, layPct: 93 }, { week: 40, layPct: 92 }, { week: 50, layPct: 90 },
  { week: 60, layPct: 87 }, { week: 70, layPct: 83 }, { week: 80, layPct: 78 },
  { week: 90, layPct: 72 },
];

export function hylineLayStandardForWeek(week) {
  const rows = HYLINE_LAY_STANDARD;
  if (week < rows[0].week) return null;
  if (week >= rows[rows.length - 1].week) return rows[rows.length - 1].layPct;
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1];
    if (week >= a.week && week < b.week) {
      // straight-line interpolation between the two nearest reference points
      const t = (week - a.week) / (b.week - a.week);
      return Math.round((a.layPct + t * (b.layPct - a.layPct)) * 10) / 10;
    }
  }
  return null;
}

/** The date of the earliest daily-log entry with any eggs recorded — the
    flock's real point-of-lay, not a breed-standard guess. Derived from the
    log itself so it can never drift out of sync with what was actually
    recorded. */
export function firstEggDate(dailyLog) {
  const withEggs = dailyLog.filter((r) => (Number(r.eggs) || 0) > 0).sort((a, b) => new Date(a.date) - new Date(b.date));
  return withEggs.length ? withEggs[0].date : null;
}

/** Hen-day % over a date range, weighted by actual eggs and bird-days rather
    than averaging each day's percentage — robust to gaps in logging, where
    a simple average of daily percentages would be skewed by missing days. */
export function weightedLayPct(dailyLog, fromDate, toDate) {
  const rows = dailyLog.filter((r) => r.date >= fromDate && r.date <= toDate && r.closing);
  if (!rows.length) return null;
  const eggs = rows.reduce((s, r) => s + (Number(r.eggs) || 0), 0);
  const birdDays = rows.reduce((s, r) => s + r.closing, 0);
  return birdDays ? (eggs / birdDays) * 100 : null;
}

/** The best 7-day-average laying rate the flock has hit so far, and the
    date it ended on — a rolling week rather than a single day, so one
    unusually good (or under-logged) day doesn't get crowned "peak" on its
    own. Matches how peak production is normally talked about in the
    industry: a peak week, not a peak day. */
export function layPeakSoFar(dailyLog) {
  let best = null;
  dailyLog.forEach((r) => {
    const rate = weightedLayPct(dailyLog, addDaysISO(r.date, -6), r.date);
    if (rate != null && (!best || rate > best.pct)) best = { pct: rate, date: r.date };
  });
  return best;
}

/** Eggs collected (+), cracked (-), and sold (-) merged chronologically into
    one running stock balance — same "ledger" approach already used for feed,
    just for eggs. Sales logged by the crate are converted to pieces using
    CRATE_SIZE so the balance is always in a single, comparable unit. */
function buildEggLedger(dailyLog, sales) {
  const events = [
    ...dailyLog.filter((r) => (Number(r.eggs) || 0) > 0).map((r) => ({ date: r.date, delta: Number(r.eggs), kind: 'collected', ref: r })),
    ...dailyLog.filter((r) => (Number(r.eggsCracked) || 0) > 0).map((r) => ({ date: r.date, delta: -Number(r.eggsCracked), kind: 'cracked', ref: r })),
    ...sales.filter((s) => s.item === 'Eggs (crates)' || s.item === 'Eggs (pieces)').map((s) => {
      const pieces = s.item === 'Eggs (crates)' ? (Number(s.quantity) || 0) * CRATE_SIZE : (Number(s.quantity) || 0);
      return { date: s.date, delta: -pieces, kind: 'sold', ref: s };
    }),
  ].sort((a, b) => {
    const d = new Date(a.date) - new Date(b.date);
    if (d !== 0) return d;
    // same day: eggs collected before any leave as cracked/sold, so the
    // balance never dips negative purely from same-day ordering
    return a.kind === 'collected' ? -1 : (b.kind === 'collected' ? 1 : 0);
  });
  let running = 0;
  return events.map((e) => { running += e.delta; return { ...e, balance: running }; });
}

export const LITTER_CHANGE_DAYS = 42;      // typical deep-litter interval before a full change
export const LITTER_MATERIALS = ['Sawdust', 'Wood shavings', 'Rice husk', 'Groundnut shell', 'Other'];
export const LITTER_ACTIONS = ['Laid fresh', 'Top-up', 'Turned / stirred', 'Full change', 'Removed to field'];
export const LITTER_CONDITIONS = ['Dry', 'Damp', 'Caked', 'Wet'];

/* Standard vaccination programmes. Dates are calculated from the flock start
   date. These are typical Ghanaian schedules — always confirm against your
   hatchery's advice and your vet, since local disease pressure varies. */
export const VAX_TEMPLATES = {
  hyline_layer: [
    { day: 7, disease: 'Newcastle + IB', vaccine: 'NDV/IB (Ma5 + Clone30)', route: 'Eye drop' },
    { day: 14, disease: 'Gumboro (IBD)', vaccine: 'IBD intermediate', route: 'Drinking water' },
    { day: 21, disease: 'Gumboro (IBD)', vaccine: 'IBD booster', route: 'Drinking water' },
    { day: 28, disease: 'Newcastle', vaccine: 'Lasota', route: 'Drinking water' },
    { day: 42, disease: 'Fowl Pox', vaccine: 'Fowl pox', route: 'Wing web' },
    { day: 56, disease: 'Newcastle', vaccine: 'Lasota booster', route: 'Drinking water' },
    { day: 70, disease: 'Fowl Typhoid', vaccine: 'Fowl typhoid 9R', route: 'Injection' },
    { day: 112, disease: 'Newcastle', vaccine: 'ND killed (pre-lay)', route: 'Injection' },
  ],
  ross308_broiler: [
    { day: 7, disease: 'Newcastle + IB', vaccine: 'NDV/IB (Ma5 + Clone30)', route: 'Eye drop' },
    { day: 14, disease: 'Gumboro (IBD)', vaccine: 'IBD intermediate', route: 'Drinking water' },
    { day: 21, disease: 'Gumboro (IBD)', vaccine: 'IBD booster', route: 'Drinking water' },
    { day: 28, disease: 'Newcastle', vaccine: 'Lasota booster', route: 'Drinking water' },
  ],
};

/* Feed-mix ingredients. Nutrient values are typical book figures for Ghanaian
   inputs — good enough to compare blends and catch a bad ratio, but the
   concentrate bag's own label always wins. */
export const INGREDIENTS = [
  { id: 'maize', name: 'Maize', protein: 8.5, calcium: 0.02, energy: 3350, defaultPrice: 5.5 },
  { id: 'bran', name: 'Wheat bran', protein: 15.0, calcium: 0.14, energy: 1300, defaultPrice: 3.5 },
  { id: 'layerconc', name: 'Layer concentrate', protein: 38.0, calcium: 9.0, energy: 2000, defaultPrice: 14.0 },
  { id: 'broilerconc', name: 'Broiler concentrate', protein: 40.0, calcium: 3.0, energy: 2100, defaultPrice: 15.0 },
  { id: 'soya', name: 'Soya meal', protein: 44.0, calcium: 0.3, energy: 2230, defaultPrice: 9.0 },
  { id: 'fishmeal', name: 'Fish meal', protein: 60.0, calcium: 5.0, energy: 2800, defaultPrice: 18.0 },
  { id: 'oil', name: 'Palm / vegetable oil', protein: 0, calcium: 0, energy: 8800, defaultPrice: 16.0 },
  { id: 'oyster', name: 'Oyster shell / limestone', protein: 0, calcium: 38.0, energy: 0, defaultPrice: 2.0 },
  { id: 'salt', name: 'Salt / premix', protein: 0, calcium: 0, energy: 0, defaultPrice: 6.0 },
];

export const RATION_TARGETS = {
  layer: { label: 'Layer (in lay)', protein: [16, 18], calcium: [3.4, 4.2], energy: [2600, 2800] },
  grower: { label: 'Grower / pullet', protein: [14.5, 16.5], calcium: [0.9, 1.3], energy: [2500, 2750] },
  broiler_starter: { label: 'Broiler starter', protein: [21, 23], calcium: [0.8, 1.2], energy: [2800, 3050] },
  broiler_finisher: { label: 'Broiler finisher', protein: [18, 20], calcium: [0.8, 1.2], energy: [2900, 3200] },
};
