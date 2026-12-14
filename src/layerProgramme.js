/* Layer programme: what to feed and what to give, by day of age.

   Sources (all supplied by the farmer):
   - Hatchline Poultry & Agri Ltd vaccination & medication chart (layer column,
     days 1-106) -> medication / vaccine calendar.
   - Hy-Line W-80 and Hy-Line Brown Commercial Layer management guides (2024)
     -> weekly target weight and feed per bird, plus the points at which feed
     is changed.
   Day 1 = the flock start date in the app (the day the chicks arrived).

   Everything here is pure (no React, no storage) so it can be unit tested.
   It is a guide only: confirm vaccines and drugs with a vet. */

/* ---------------- Medication / vaccine chart (Hatchline, days 1-106) ---------------- */

export const ITEM_KINDS = {
  vaccine: { label: 'Vaccine', tone: 'rust' },
  drug: { label: 'Medication', tone: 'gold' },
  vitamin: { label: 'Vitamins', tone: 'green' },
  water: { label: 'Raw water', tone: '' },
  task: { label: 'Task', tone: 'gold' },
};

const T = {
  GLU: { key: 'glucose', kind: 'vitamin', title: 'Glucose in the water', detail: 'Day 1 start: glucose in drinking water.' },
  VIT: { key: 'vitamins', kind: 'vitamin', title: 'Vitamins in the water', detail: 'Multivitamin in drinking water.' },
  RAW: { key: 'rawwater', kind: 'water', title: 'Raw water only', detail: 'Plain clean water. No drug or vitamin today.' },
  COC: { key: 'coccidiostat', kind: 'drug', title: 'Coccidiostat in the water', detail: 'Coccidiosis prevention, 3-day course. Use the dose on the pack.' },
  ABV: { key: 'antibio_vit', kind: 'drug', title: 'Antibiotic + vitamins in the water', detail: 'Antibiotic course with vitamins. Dose on the pack; ask the vet if birds look sick.' },
  ABX: { key: 'antibiotics', kind: 'drug', title: 'Antibiotics in the water', detail: 'Antibiotic course. Dose on the pack; ask the vet if birds look sick.' },
  GUM1: { key: 'gumboro1', kind: 'vaccine', title: 'Gumboro vaccine (intermediate plus)', detail: 'Gumboro (IBD), 1st dose, in the drinking water.', route: 'Drinking water' },
  GUM2: { key: 'gumboro2', kind: 'vaccine', title: 'Gumboro vaccine (intermediate plus)', detail: 'Gumboro (IBD), 2nd dose, in the drinking water.', route: 'Drinking water' },
  LAS1: { key: 'lasota1', kind: 'vaccine', title: 'Newcastle vaccine (Lasota)', detail: 'Newcastle disease, in the drinking water.', route: 'Drinking water' },
  LAS2: { key: 'lasota2', kind: 'vaccine', title: 'Newcastle vaccine (Lasota)', detail: 'Newcastle disease booster, in the drinking water.', route: 'Drinking water' },
  DEW: { key: 'dewormer', kind: 'drug', title: 'Dewormer', detail: 'Deworm the flock. Repeat every 3 months.', route: 'Drinking water' },
  POX1: { key: 'fowlpox1', kind: 'vaccine', title: '1st Fowl pox vaccine (AVI)', detail: 'Wing inoculation. Hatchline administers this.', route: 'Wing web', hatchline: true },
  POX2: { key: 'fowlpox2', kind: 'vaccine', title: '2nd Fowl pox vaccine (AVI)', detail: 'Wing inoculation. Hatchline administers this.', route: 'Wing web', hatchline: true },
  DEBEAK: { key: 'debeak', kind: 'task', title: 'Debeak', detail: 'Hatchline does the debeaking.', hatchline: true },
  ND3: { key: 'newcastle3', kind: 'vaccine', title: '3rd Newcastle vaccine', detail: 'Injection in the thigh (intramuscular). Hatchline administers this.', route: 'Thigh injection', hatchline: true },
};

// code -> days. Order matters only for readability.
const CHART_DAYS = {
  GLU: [1],
  VIT: [2, 3, 4, 6, 8, 20, 28, 29, 34, 42, 43, 51, 62, 63, 74, 75, 78, 79, 80, 82, 92, 93, 94, 95, 103, 104],
  RAW: [5, 9, 13, 15, 19, 22, 26, 27, 30, 33, 35, 39, 41, 44, 48, 53, 57, 61, 65, 69, 73, 77, 81, 86, 90, 96, 100, 101, 102, 106],
  COC: [10, 11, 12, 23, 24, 25, 36, 37, 38, 45, 46, 47, 54, 55, 56, 70, 71, 72],
  ABV: [16, 17, 18, 49, 50, 66, 67, 68, 87, 88, 89, 97, 98, 99],
  ABX: [31, 32, 58, 59, 60, 76, 83, 85],
  GUM1: [7], LAS1: [14], GUM2: [21], DEW: [40], POX1: [52], LAS2: [64], POX2: [84], DEBEAK: [91], ND3: [105],
};

export const CHART_LAST_DAY = 106;

const CHART = {};
Object.keys(CHART_DAYS).forEach((code) => CHART_DAYS[code].forEach((d) => { (CHART[d] = CHART[d] || []).push(code); }));

/* Repeating jobs after the chart (Hatchline notes). */
export const REPEATS = [
  { code: 'LAS_R', start: 161, every: 56, item: { key: 'lasota_repeat', kind: 'vaccine', title: 'Newcastle vaccine (Lasota), repeat', detail: 'Repeat Lasota every 8 weeks after the 3rd Newcastle.', route: 'Drinking water' } },
  { code: 'DEW_R', start: 130, every: 90, item: { key: 'dewormer_repeat', kind: 'drug', title: 'Dewormer (every 3 months)', detail: 'Deworm every 3 months. Dose on the pack.' } },
  { code: 'LICE', start: 80, every: 90, item: { key: 'delouse', kind: 'task', title: 'Delouse the flock (every 3 months)', detail: 'Delouse at least every 3 months. First round starts at week 12.' } },
];

export const AFTER_CHART = { key: 'vitamins_daily', kind: 'vitamin', title: 'Raw water + vitamins', detail: 'After 16 weeks Hatchline says: raw water and vitamins only.' };

/** Medication / vaccine items for a given day of age (1-based). */
export function medicationForDay(day) {
  if (!(day >= 1)) return [];
  const items = [];
  if (day <= CHART_LAST_DAY) {
    (CHART[day] || []).forEach((code) => items.push({ ...T[code], day }));
  } else {
    items.push({ ...AFTER_CHART, day });
  }
  REPEATS.forEach((r) => {
    if (day >= r.start && (day - r.start) % r.every === 0) items.push({ ...r.item, day });
  });
  return items;
}

/** "Do something today" items (not the raw-water / plain-vitamin days). */
export function isActionItem(it) {
  return it.kind === 'vaccine' || it.kind === 'drug' || it.kind === 'task';
}

/* ---------------- Feed stages ---------------- */

export const BREEDS = {
  brown: {
    label: 'Hy-Line Brown',
    // week: [weight lo, weight hi, feed lo, feed hi] (g, g/bird/day)
    weekly: {
      1: [70, 80, 12, 14], 2: [115, 145, 17, 21], 3: [190, 220, 20, 25], 4: [270, 320, 25, 30],
      5: [360, 420, 29, 36], 6: [470, 520, 35, 44], 7: [570, 640, 41, 49], 8: [680, 760, 47, 56],
      9: [780, 880, 52, 61], 10: [885, 995, 56, 64], 11: [995, 1105, 60, 69], 12: [1095, 1205, 62, 72],
      13: [1175, 1295, 64, 74], 14: [1265, 1365, 66, 77], 15: [1345, 1445, 68, 79], 16: [1410, 1510, 70, 82],
      17: [1485, 1590, 72, 85],
    },
    switchWeight: { grower: 495 }, // Starter 2 runs until about this weight
    daysTo50: 144,
  },
  w80: {
    label: 'Hy-Line W-80 (white)',
    weekly: {
      1: [68, 72, 12, 15], 2: [122, 130, 16, 20], 3: [184, 196, 21, 25], 4: [255, 271, 26, 30],
      5: [331, 352, 31, 35], 6: [411, 437, 35, 39], 7: [518, 551, 38, 44], 8: [605, 644, 42, 47],
      9: [692, 736, 45, 51], 10: [776, 826, 48, 54], 11: [857, 912, 52, 57], 12: [934, 994, 55, 60],
      13: [1003, 1067, 58, 63], 14: [1065, 1133, 61, 66], 15: [1120, 1191, 64, 69], 16: [1167, 1241, 68, 73],
      17: [1218, 1296, 71, 76], 18: [1252, 1332, 75, 82],
    },
    switchWeight: { grower: 424 },
    daysTo50: 143,
  },
};

/* Stages in the farmer's own feed names. Hy-Line stage names are kept as the
   small print. There is no pre-lay feed: grower mash carries on until layer
   mash starts at the first egg (or week 18 at the latest). */
export const FEED_STAGES = [
  { key: 'chick', name: 'Chick mash', hyline: 'Hy-Line Starter 1 and 2', fromWeek: 1, toWeek: 6, blurb: 'Protein about 20% then 18%.' },
  { key: 'grower', name: 'Grower mash', hyline: 'Hy-Line Grower and Developer', fromWeek: 7, toWeek: 17, blurb: 'Lower protein, keeps the pullets lean until laying starts.' },
  { key: 'layer', name: 'Layer mash', hyline: 'Hy-Line Peaking and Layer 2-5', fromWeek: 18, toWeek: null, blurb: 'High calcium (about 4%) for shell quality. Start at the first egg, or week 18 at the latest.' },
];

export const LAY_FEED_G = [105, 112]; // Hy-Line typical g/bird/day in lay
export const HATCHLINE_LAY_FEED_G = 120; // Hatchline chart: "Feed 0.12 kg" after 16 weeks
export const LAYER_START_WEEK = 18;

export function ageWeek(day) { return Math.max(1, Math.ceil(day / 7)); }

export function stageForWeek(week, hasEggs) {
  if (hasEggs || week >= LAYER_START_WEEK) return FEED_STAGES[2];
  return week <= 6 ? FEED_STAGES[0] : FEED_STAGES[1];
}

/** The day (1-based) a given feed stage starts, from age alone. */
export function stageStartDay(stageKey) {
  const s = FEED_STAGES.find((x) => x.key === stageKey);
  return s ? (s.fromWeek - 1) * 7 + 1 : null;
}

/** Feed plan for a day of age. opts: breed ('brown'|'w80'|null), hasEggs, birds, sampleG. */
export function feedForDay(day, opts = {}) {
  const week = ageWeek(day);
  const hasEggs = !!opts.hasEggs;
  const stage = stageForWeek(week, hasEggs);
  const breed = BREEDS[opts.breed] || null;
  const out = { day, week, stage, breed: opts.breed || null, gLo: null, gHi: null, wLo: null, wHi: null, kgPerDay: null, note: '' };
  if (stage.key === 'layer') {
    out.gLo = LAY_FEED_G[0]; out.gHi = LAY_FEED_G[1];
    out.note = `Hy-Line: about ${LAY_FEED_G[0]}-${LAY_FEED_G[1]} g per bird per day in lay. Hatchline's chart says 0.12 kg (120 g). Adjust to what the hens leave in the trough and to egg output.`;
  } else if (breed) {
    const w = breed.weekly[Math.min(week, Math.max(...Object.keys(breed.weekly).map(Number)))];
    if (w) { out.wLo = w[0]; out.wHi = w[1]; out.gLo = w[2]; out.gHi = w[3]; }
  }
  if (out.gLo != null && opts.birds > 0) {
    out.kgPerDay = [Math.round(out.gLo * opts.birds / 100) / 10, Math.round(out.gHi * opts.birds / 100) / 10];
  }
  // body-weight check: chick mash ends when the birds reach the breed's weight
  if (breed && opts.sampleG > 0 && stage.key === 'chick') {
    const target = breed.switchWeight.grower;
    out.weightHint = `Last weight sample ${Math.round(opts.sampleG)} g. Chick mash ends at about ${target} g (${breed.label}, around week 6).`;
  }
  return out;
}

/** Next feed change: { day, inDays, from, to } or null (already on layer mash). */
export function nextFeedChange(day, opts = {}) {
  const cur = stageForWeek(ageWeek(day), !!opts.hasEggs);
  if (cur.key === 'layer') return null;
  const next = cur.key === 'chick' ? FEED_STAGES[1] : FEED_STAGES[2];
  const startDay = (next.fromWeek - 1) * 7 + 1;
  return { day: startDay, inDays: startDay - day, from: cur, to: next, atLatest: next.key === 'layer' };
}

/* ---------------- Whole-day plan, calendar, reminders ---------------- */

export function planForDay(day, opts = {}) {
  return { day, week: ageWeek(day), feed: feedForDay(day, opts), items: medicationForDay(day) };
}

export function dayOfAge(startDate, todayStr) {
  const a = Date.parse(startDate);
  const b = Date.parse(todayStr);
  if (isNaN(a) || isNaN(b)) return null;
  return Math.round((b - a) / 86400000) + 1;
}

export function dateOfDay(startDate, day) {
  const d = new Date(startDate);
  d.setUTCDate(d.getUTCDate() + (day - 1));
  return d.toISOString().slice(0, 10);
}

export function checkId(flockId, day, key) { return `plan:${flockId}:${day}:${key}`; }

/** Plan rows for the next `n` days starting today (inclusive). Action days only when onlyActions. */
export function upcoming(startDate, todayStr, n, opts = {}) {
  const d0 = dayOfAge(startDate, todayStr);
  if (d0 == null) return [];
  const rows = [];
  for (let i = 0; i < n; i++) {
    const day = d0 + i;
    if (day < 1) continue;
    const items = medicationForDay(day).filter((it) => !opts.onlyActions || isActionItem(it));
    if (items.length) rows.push({ day, date: dateOfDay(startDate, day), inDays: i, items });
  }
  return rows;
}

/** Items for the Reminders tab: today + next 2 days in full (so raw-water and
    vitamin days prompt too), and every vaccine / drug / task in the next 14 days. */
export function reminderItems(flock, todayStr, checks = []) {
  if (!flock || flock.type !== 'layer' || !flock.startDate) return [];
  const done = new Set((checks || []).map((c) => c.id));
  const d0 = dayOfAge(flock.startDate, todayStr);
  if (d0 == null || d0 < 1) return [];
  const out = [];
  const seen = new Set();
  const push = (day, it) => {
    const id = checkId(flock.id, day, it.key);
    if (seen.has(id) || done.has(id)) return;
    seen.add(id);
    const date = dateOfDay(flock.startDate, day);
    out.push({
      id, title: `Day ${day}: ${it.title}${it.hatchline ? ' (Hatchline does this)' : ''}`,
      dueDate: date, daysLeft: day - d0, source: `${flock.flockName} programme`,
    });
  };
  for (let day = d0; day <= d0 + 2; day++) medicationForDay(day).forEach((it) => push(day, it));
  for (let day = d0; day <= d0 + 14; day++) medicationForDay(day).filter(isActionItem).forEach((it) => push(day, it));
  // yesterday's unticked vaccine / drug items stay as overdue
  for (let day = Math.max(1, d0 - 3); day < d0; day++) medicationForDay(day).filter(isActionItem).forEach((it) => push(day, it));
  return out;
}

export function diseaseForKey(key) {
  return key.startsWith('gumboro') ? 'Gumboro (IBD)' : key.startsWith('fowlpox') ? 'Fowl Pox' : 'Newcastle';
}

/** The vaccines of the chart as rows for the Health tab "Load programme" button. */
export function vaccineTemplate() {
  const rows = [];
  for (let day = 1; day <= 330; day++) {
    medicationForDay(day).filter((it) => it.kind === 'vaccine').forEach((it) => {
      rows.push({
        day,
        disease: diseaseForKey(it.key),
        vaccine: it.key === 'newcastle3' ? 'Newcastle (3rd, thigh injection)' : it.title.replace(/ vaccine/i, '').replace(/^\d(st|nd|rd) /, ''),
        route: it.route || 'Drinking water',
      });
    });
  }
  return rows;
}
