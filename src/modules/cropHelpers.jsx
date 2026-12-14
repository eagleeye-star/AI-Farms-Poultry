import { daysBetween, num, todayISO } from './storage';


/* ============================================================= */
/* ==================== PEPPER FIELDS WORKSPACE ================= */
/* ============================================================= */

export const PEST_OPTIONS = [
  'Aphids', 'Whitefly', 'CMV symptoms', 'Thrips', 'Spider mites',
  'Fruit / blossom rot', 'Bacterial spot', 'Leaf miner', 'Caterpillars', 'Healthy check', 'Other',
];
export const SEVERITY = ['Low', 'Medium', 'High'];
export const SPRAY_TYPES = ['Insecticide', 'Fungicide', 'Foliar feed', 'Fertigation', 'Other'];
export const GRADES = ['Grade A', 'Grade B', 'Reject / off-grade'];
const HARVEST_UNITS = ['kg', 'sack', 'crate'];

/** Calculates pepper harvest revenue regardless of unit type.
 *  For kg:    weightKg × pricePerKg
 *  For sack/crate: quantity × pricePerUnit
 *  Falls back gracefully for old records that only have weightKg/pricePerKg. */
export function harvestRev(h) {
  const unit = h.unit || 'kg';
  if (unit === 'kg') {
    return (Number(h.weightKg) || 0) * (Number(h.pricePerKg) || 0);
  }
  return (Number(h.quantity) || 0) * (Number(h.pricePerUnit) || 0);
}

/** Returns a short display string for harvest quantity e.g. "50 kg", "12 sacks", "5 crates" */
export function harvestQtyLabel(h) {
  const unit = h.unit || 'kg';
  if (unit === 'kg') return `${num(h.weightKg, 1)} kg`;
  const qty = Number(h.quantity) || 0;
  if (unit === 'sack') {
    const s5 = sackToSize5(h);
    return `${num(qty, 0)} sack${qty !== 1 ? 's' : ''} (${num(s5, 2)} Size 5)`;
  }
  return `${num(qty, 0)} ${unit}${qty !== 1 ? 's' : ''}`;
}

/** Converts farm 50 kg sacks to market Size 5 sacks.
 *  Size 5 = 2.5 × 50 kg sacks, so Size 5 count = quantity ÷ 2.5.
 *  sackWeightKg defaults to 50 for old records. */
export function sackToSize5(h) {
  const sackKg = Number(h.sackWeightKg) || 50;
  const size5Kg = 125; // 2.5 × 50 kg = 125 kg per Size 5
  const totalKg = (Number(h.quantity) || 0) * sackKg;
  return totalKg / size5Kg;
}

export function sev2num(s) { return s === 'High' ? 3 : s === 'Medium' ? 2 : s === 'Low' ? 1 : 0; }
export function addDaysISO(iso, days) {
  const d = new Date(iso);
  d.setDate(d.getDate() + (Number(days) || 0));
  return d.toISOString().slice(0, 10);
}
export function newId() { return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

/* ---------------- Medication course helpers ---------------- */

/** Every calendar day a medication course covers, from its start date for
    `duration` days. A course with no duration set is treated as one day. */
function medCourseDates(med) {
  const start = med.start || med.date;
  const duration = Math.max(1, Number(med.duration) || 1);
  const days = [];
  for (let i = 0; i < duration; i++) days.push(addDaysISO(start, i));
  return days;
}

/** Where a course stands today: which days are confirmed given, which are
    still open, and whether it's finished, on track, or has a missed day. */
export function medCourseStatus(med, asOf = todayISO()) {
  const dates = medCourseDates(med);
  const given = new Set(med.daysGiven || []);
  const givenCount = dates.filter((d) => given.has(d)).length;
  const complete = givenCount >= dates.length;
  const overdue = !complete && dates.some((d) => d < asOf && !given.has(d));
  const activeToday = dates.includes(asOf);
  return { dates, givenCount, total: dates.length, complete, overdue, activeToday };
}

/* ---------------- Soil monitoring helpers ---------------- */

const SOIL_FIELDS = ['moisture', 'ec', 'ph', 'n', 'p', 'k'];
export const MANURE_LOCATIONS = ['Wet section', 'Drier section', 'Centre of pile', 'Edge of pile', 'Other'];

/** N+P+K, matching the workbook's "Fertility (mg/kg)" column. */
export function fertility(r) {
  return (Number(r.n) || 0) + (Number(r.p) || 0) + (Number(r.k) || 0);
}

/** Plain average of moisture/EC/pH/N/P/K across a set of readings. */
export function averageReading(rows) {
  if (!rows.length) return null;
  const avg = {};
  SOIL_FIELDS.forEach((k) => {
    const vals = rows.map((r) => Number(r[k])).filter((v) => !isNaN(v));
    avg[k] = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
  });
  return avg;
}

/** Only the most recent test round for a field — same idea as the workbook's
    "test every spot on the same day, then average" approach. */
export function latestFieldRound(soilReadings, fieldId) {
  const rows = soilReadings.filter((r) => r.fieldId === fieldId);
  if (!rows.length) return { date: null, rows: [], avg: null };
  const latestDate = rows.reduce((max, r) => (r.date > max ? r.date : max), rows[0].date);
  const round = rows.filter((r) => r.date === latestDate);
  return { date: latestDate, rows: round, avg: averageReading(round) };
}

/** Where a value sits against a min/max target: 'below' | 'ok' | 'above'. */
function bandStatus(value, min, max) {
  if (value == null || min == null || max == null) return null;
  if (min > max) [min, max] = [max, min]; // guards against a mistyped/swapped target range
  if (value < min) return 'below';
  if (value > max) return 'above';
  return 'ok';
}

/**
 * Transplant readiness verdict, following the workbook's own decision guide:
 * EC and pH are the actual gate ("Target transplant: after EC drops below
 * 2,500 and pH reaches 6.0–6.8"); N/P/K are shown for information since the
 * sheet never gates the transplant decision on them.
 */
export function readinessVerdict(avg, field) {
  if (!avg) return { overall: 'No data', ec: null, ph: null, n: null, p: null, k: null };
  const ec = bandStatus(avg.ec, field.targetECMin, field.targetECMax);
  const ph = bandStatus(avg.ph, field.targetPHMin, field.targetPHMax);
  const n = bandStatus(avg.n, field.targetNMin, field.targetNMax);
  const p = bandStatus(avg.p, field.targetPMin, field.targetPMax);
  const k = bandStatus(avg.k, field.targetKMin, field.targetKMax);

  let overall = 'Safe';
  if (avg.ec != null && avg.ec > 3500) overall = 'Not safe';
  else if (avg.ph != null && (avg.ph > 7.4 || avg.ph < 5.5)) overall = 'Not safe';
  else if (ec === 'above' || ec === 'below' || ph === 'above' || ph === 'below') overall = 'Caution';

  return { overall, ec, ph, n, p, k };
}

/** The closest soil test (any field) to a given date, within a tolerance —
    used to pair a batch's transplant with the reading that informed it. */
export function nearestSoilRound(soilReadings, fieldId, date, toleranceDays = 10) {
  const byDate = {};
  soilReadings.filter((r) => r.fieldId === fieldId).forEach((r) => {
    (byDate[r.date] = byDate[r.date] || []).push(r);
  });
  let best = null, bestDiff = Infinity;
  Object.entries(byDate).forEach(([d, rows]) => {
    const diff = Math.abs(daysBetween(d, date));
    if (diff < bestDiff) { bestDiff = diff; best = { date: d, rows, avg: averageReading(rows) }; }
  });
  return best && bestDiff <= toleranceDays ? best : null;
}

/* ---------------- Nursery helpers ---------------- */

export const NURSERY_METHODS = ['Seed trays', 'Seedbed', 'Poly bags', 'Other'];
export const NURSERY_DEFAULT_DAYS = 30; // typical bell pepper nursery duration before transplant-ready
export const NURSERY_STATUSES = { active: 'Active', transplanted: 'Transplanted', failed: 'Failed / discarded' };

/** Where a nursery batch stands: days since sowing, days until it's expected
    to be transplant-ready, and whether that expected date has passed
    without a germination check ever being logged (worth a nudge). */
export function nurseryStatus(batch, asOf = todayISO()) {
  const daysSinceSow = daysBetween(batch.seedSowDate, asOf);
  const expectedReady = addDaysISO(batch.seedSowDate, batch.expectedNurseryDays || NURSERY_DEFAULT_DAYS);
  const daysToReady = daysBetween(asOf, expectedReady);
  const needsGerminationCheck = !batch.germinationDate && daysSinceSow >= 7;
  return { daysSinceSow, expectedReady, daysToReady, needsGerminationCheck };
}
