import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import { shrinkImageFile } from '../photoUtil';
import { PEST_OPTIONS, SEVERITY, addDaysISO, newId } from './cropHelpers';
import { Field, Modal, StatCard, useToastConfirm } from './common';
import { daysBetween, fmtDate, num, todayISO } from './storage';


/* ============================================================= */
/* =================== BELL PEPPER SPRAY PROGRAMME =============== */
/* ============================================================= */

/* Day offsets are relative to transplant (Day 0). Dates shown in the app are
   computed live from each field's own transplant date — this is the same
   14-week nutrition/pest/disease regimen, just not locked to one calendar. */
const PEPPER_PROGRAMME = [
  { day: 0, week: 1, title: 'Transplant Day — Imidacloprid Drench + Vital 05 + Algua', cat: 'transplant', time: '6am' },
  { day: 4, week: 1, title: 'Omex Starter + Algua + Vital 05 + OFA', cat: 'nutrition', time: '6am' },
  { day: 7, week: 1, title: 'Omex Starter + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 8, week: 2, title: 'Omex Starter + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 11, week: 2, title: 'Omex Starter + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 14, week: 2, title: 'Neem Oil (EVENING ONLY)', cat: 'neem', time: '5pm' },
  { day: 15, week: 3, title: 'Omex Starter + Vital 05 + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 18, week: 3, title: 'Konmidor (systemic insecticide)', cat: 'pesticide', time: '6am' },
  { day: 21, week: 3, title: 'CYDIM SUPER (preventive fungicide)', cat: 'fungicide', time: '6am' },
  { day: 22, week: 4, title: 'Urea Foliar + Omex Starter + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 25, week: 4, title: 'Emamectin Benzoate + CYDIM SUPER', cat: 'pesticide', time: '6am' },
  { day: 28, week: 4, title: 'Omex Starter + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 29, week: 5, title: 'Alt Sulfur (MORNING — check temp <30°C)', cat: 'fungicide', time: '6am' },
  { day: 32, week: 5, title: 'Omex Starter + Algua + OFA + Vital 05', cat: 'nutrition', time: '6am' },
  { day: 35, week: 5, title: 'Neem Oil (EVENING ONLY)', cat: 'neem', time: '5pm' },
  { day: 36, week: 6, title: 'FINAL UREA + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 39, week: 6, title: 'Konmidor (2nd rotation)', cat: 'pesticide', time: '6am' },
  { day: 42, week: 6, title: 'SWITCH: Boom Boost begins + Algua + OFA', cat: 'transition', time: '6am' },
  { day: 43, week: 7, title: 'Boom Boost + CalMag + Algua + Vital 05 + BORON', cat: 'flowering', time: '6am' },
  { day: 46, week: 7, title: 'Emamectin + CYDIM SUPER + CalMag', cat: 'pesticide', time: '6am' },
  { day: 49, week: 7, title: 'Boom Boost + CalMag + Algua + Boron (2nd & final)', cat: 'flowering', time: '6am' },
  { day: 50, week: 8, title: 'Boom Boost + CalMag + Algua + OFA', cat: 'flowering', time: '6am' },
  { day: 53, week: 8, title: 'Neem Oil (EVENING ONLY)', cat: 'neem', time: '5pm' },
  { day: 56, week: 8, title: 'Boom Boost + CalMag + OFA', cat: 'flowering', time: '6am' },
  { day: 57, week: 9, title: 'Alt Sulfur (MORNING — check temp <30°C)', cat: 'fungicide', time: '6am' },
  { day: 60, week: 9, title: 'Boom Boost + CalMag 3ml + Vital 05 + Algua', cat: 'flowering', time: '6am' },
  { day: 63, week: 9, title: 'Konmidor + Boom Boost + CalMag 3ml', cat: 'pesticide', time: '6am' },
  { day: 64, week: 10, title: 'Boom Boost + Finisher Pro (BEGINS) + CalMag', cat: 'fruiting', time: '6am' },
  { day: 67, week: 10, title: 'Emamectin + CalMag + Algua', cat: 'pesticide', time: '6am' },
  { day: 70, week: 10, title: 'CYDIM SUPER + Finisher Pro + CalMag', cat: 'fungicide', time: '6am' },
  { day: 71, week: 11, title: 'Finisher Pro + CalMag + Algua + OFA', cat: 'fruiting', time: '6am' },
  { day: 74, week: 11, title: 'Neem Oil (EVENING ONLY)', cat: 'neem', time: '5pm' },
  { day: 77, week: 11, title: 'Alt Sulfur MORNING — 48hrs after Neem', cat: 'fungicide', time: '6am' },
  { day: 78, week: 12, title: 'Finisher Pro + CalMag + Vital 05 + Algua', cat: 'fruiting', time: '6am' },
  { day: 81, week: 12, title: 'Konmidor + Finisher Pro + CalMag (PHI 7d)', cat: 'pesticide', time: '6am' },
  { day: 84, week: 12, title: 'CYDIM SUPER + Finisher Pro + CalMag (PHI 7d)', cat: 'fungicide', time: '6am' },
  { day: 85, week: 13, title: 'Finisher Pro + CalMag 2ml + OFA', cat: 'fruiting', time: '6am' },
  { day: 88, week: 13, title: 'Emamectin IF needed (PHI 3d)', cat: 'pesticide', time: '6am' },
  { day: 91, week: 13, title: 'FINAL FOLIAR SPRAY — Finisher Pro + CalMag + OFA', cat: 'fruiting', time: '6am' },
  { day: 92, week: 14, title: 'OFA DRIP ONLY', cat: 'harvest', time: '6am' },
  { day: 95, week: 14, title: 'OFA DRIP ONLY — Monitor harvest readiness', cat: 'harvest', time: '6am' },
  { day: 98, week: 14, title: 'HARVEST — Inspect and begin picking', cat: 'harvest', time: '6am' },
];

const PEPPER_STAGES = [
  { weeks: [1, 2], label: 'Establishment' },
  { weeks: [3, 4, 5], label: 'Vegetative' },
  { weeks: [6], label: 'Pre-flower Transition' },
  { weeks: [7, 8, 9], label: 'Flowering' },
  { weeks: [10, 11, 12], label: 'Fruiting' },
  { weeks: [13, 14], label: 'Harvest Approach' },
];

function pepperStageForWeek(week) {
  return (PEPPER_STAGES.find((s) => s.weeks.includes(week)) || PEPPER_STAGES[0]).label;
}

const PEPPER_CAT_LABEL = {
  transplant: 'Transplant', nutrition: 'Nutrition', pesticide: 'Pesticide', fungicide: 'Fungicide',
  neem: 'Neem Oil (5pm)', transition: 'Transition', flowering: 'Flowering', fruiting: 'Fruiting', harvest: 'Harvest',
};

// What each category becomes in the Spray & Fertigation log's own Type field.
const PEPPER_CAT_SPRAY_TYPE = {
  transplant: 'Insecticide', nutrition: 'Foliar feed', pesticide: 'Insecticide', fungicide: 'Fungicide',
  neem: 'Insecticide', transition: 'Foliar feed', flowering: 'Foliar feed', fruiting: 'Foliar feed', harvest: 'Other',
};

const PEPPER_RATES = {
  transplant: 'Imidacloprid 70WG: 1g/1000L drip (ONE TIME ONLY) · Vital 05: 10ml/15L · Algua: 10ml/15L · OFA drip: 60ml/1000L',
  nutrition: 'Omex Starter: 4–5ml/15L · Algua: 10ml/15L · OFA: 10ml/15L · Urea (if applicable): 5g/15L dissolved first · OFA drip: 60ml/1000L',
  pesticide: 'Konmidor: 5ml/15L OR Emamectin: 5ml/15L · Algua: 10ml/15L · OFA: 10ml/15L · Rotate between the two every 2–3 weeks',
  fungicide: 'CYDIM SUPER: 25–30g/15L OR Alt Sulfur: 30–35g/15L (spray alone, temp <30°C) · Apply before rain as preventive',
  neem: 'Neem Oil: 25ml/15L + 2ml dish soap · SPRAY ALONE — mix with nothing · APPLY AFTER 5PM ONLY · Never on same day as Sulfur',
  transition: 'Omex Boom Boost: 5ml/15L · Algua: 10ml/15L · OFA: 10ml/15L · STOP Omex Starter from today',
  flowering: 'Boom Boost: 5ml/15L · CalMag: 2–3ml/15L (never stop once started) · Algua: 10ml/15L · Boron (Solubor): 1–2g/15L (Wk7 only)',
  fruiting: 'Finisher Pro: 5ml/15L · CalMag: 2–3ml/15L · Algua: 10ml/15L · OFA: 10ml/15L · Check PHI for any pesticides',
  harvest: 'OFA drip only: 30ml/1000L · NO foliar spray · Monitor fruit colour — harvest at 70–80% colour change · Early morning 5–8am',
};

/* ============================================================= */
/* =================== CUCUMBER PROGRAMME ======================= */
/* 10-week open-field hybrid cucumber programme (65–70 DAP).      */
/* Day offsets are from SOWING DATE (day 0 = day seeds go in).   */
/* ============================================================= */

const CUCUMBER_PROGRAMME = [
  // ── WEEK 1 — Soil prep & germination ──
  { day: 0,  week: 1, title: 'Sowing Day — Basal fertilizer (NPK 15-15-15) + Mulch beds', cat: 'nutrition', time: '7am' },
  { day: 2,  week: 1, title: 'First irrigation check — keep soil moist, check germination spots', cat: 'scouting', time: '7am' },
  { day: 5,  week: 1, title: 'Scout for damping-off; apply Metalaxyl+Mancozeb (Ridomil Gold) if soil wet', cat: 'fungicide', time: '7am' },

  // ── WEEK 2 — Establishment ──
  { day: 8,  week: 2, title: 'Seedling emergence check — thin to 1 plant/hole if double germination', cat: 'scouting', time: '7am' },
  { day: 10, week: 2, title: 'First foliar: Nitrogen boost — Urea 5g/15L + Seaweed extract (Algua) 10ml/15L', cat: 'nutrition', time: '6am' },
  { day: 12, week: 2, title: 'Neem Oil spray (EVENING) — aphid & whitefly prevention', cat: 'neem', time: '5pm' },
  { day: 14, week: 2, title: 'Preventive fungicide: Mancozeb 30g/15L — downy mildew & damping-off', cat: 'fungicide', time: '6am' },

  // ── WEEK 3 — Vegetative push ──
  { day: 17, week: 3, title: 'Begin vine training / trellising — tie main stem, remove side shoots below 4th node', cat: 'cultural', time: '8am' },
  { day: 18, week: 3, title: 'Top-dress: NPK 20-10-10 @ 50g/plant — vegetative push', cat: 'nutrition', time: '7am' },
  { day: 19, week: 3, title: 'Insecticide: Abamectin 1.8EC 5ml/15L — spider mites & thrips', cat: 'pesticide', time: '6am' },
  { day: 21, week: 3, title: 'Foliar: NPK 20-10-10 dissolved 20g/15L + Algua 10ml/15L', cat: 'nutrition', time: '6am' },

  // ── WEEK 4 — Vegetative / pre-flower ──
  { day: 24, week: 4, title: 'Fungicide rotation: Copper Hydroxide 35g/15L — alternaria & anthracnose', cat: 'fungicide', time: '6am' },
  { day: 25, week: 4, title: 'Vine training — continue tying, remove tendrils from main stem', cat: 'cultural', time: '8am' },
  { day: 26, week: 4, title: 'Foliar: Urea 5g/15L + Algua 10ml/15L + Boron 1g/15L (flower initiation)', cat: 'nutrition', time: '6am' },
  { day: 28, week: 4, title: 'Scout: check for powdery mildew on undersides of leaves', cat: 'scouting', time: '7am' },

  // ── WEEK 5 — Flower initiation ──
  { day: 31, week: 5, title: 'Switch fertilizer: NPK 12-24-12 @ 50g/plant (root-zone top-dress) — flower support', cat: 'nutrition', time: '7am' },
  { day: 32, week: 5, title: 'Neem Oil spray (EVENING) — repeat whitefly & mite buffer', cat: 'neem', time: '5pm' },
  { day: 33, week: 5, title: 'Insecticide: Lambda-cyhalothrin 2.5EC 5ml/15L — cucumber beetles & aphids', cat: 'pesticide', time: '6am' },
  { day: 35, week: 5, title: 'Fungicide: Metalaxyl+Mancozeb (Ridomil Gold) 30g/15L — prevent downy mildew before heavy flowering', cat: 'fungicide', time: '6am' },

  // ── WEEK 6 — Full flowering (⚠️ protect pollinators) ──
  { day: 38, week: 6, title: '⚠️ POLLINATOR WINDOW BEGINS — NO systemic insecticides until fruit set. Scout only.', cat: 'scouting', time: '7am' },
  { day: 39, week: 6, title: 'Foliar: Calcium Nitrate 15g/15L + Potassium Sulphate 10g/15L (prevent blossom issues)', cat: 'nutrition', time: '6am' },
  { day: 42, week: 6, title: 'Foliar: NPK 12-24-12 dissolved 20g/15L + Algua 10ml/15L — flower retention', cat: 'nutrition', time: '6am' },

  // ── WEEK 7 — Fruit set ──
  { day: 44, week: 7, title: 'Fruit set confirmed — resume insecticide: Abamectin 5ml/15L (mites, safe at fruit set)', cat: 'pesticide', time: '6am' },
  { day: 45, week: 7, title: 'Foliar: Potassium Sulphate 20g/15L — fruit swell support', cat: 'nutrition', time: '6am' },
  { day: 46, week: 7, title: 'Fungicide: Mancozeb 30g/15L — Anthracnose & powdery mildew prevention', cat: 'fungicide', time: '6am' },
  { day: 49, week: 7, title: 'Calcium foliar: Calcium Nitrate 15g/15L — prevent blossom end rot', cat: 'nutrition', time: '6am' },

  // ── WEEK 8 — Rapid fruit development ──
  { day: 51, week: 8, title: 'Top-dress: Potassium Sulphate 50g/plant (root zone) — fruit quality', cat: 'nutrition', time: '7am' },
  { day: 52, week: 8, title: 'Insecticide: Lambda-cyhalothrin 5ml/15L — beetles; rotate from Abamectin', cat: 'pesticide', time: '6am' },
  { day: 53, week: 8, title: 'Neem Oil spray (EVENING) — continue mite & whitefly suppression', cat: 'neem', time: '5pm' },
  { day: 55, week: 8, title: 'Fungicide: Copper Hydroxide 35g/15L — maintain fruit clean, prevent late blight', cat: 'fungicide', time: '6am' },
  { day: 56, week: 8, title: 'Scout for angular leaf spot, gummosis on stems — record severity', cat: 'scouting', time: '7am' },

  // ── WEEK 9 — First harvest window ──
  { day: 59, week: 9, title: '🥒 FIRST HARVEST CHECK — inspect oldest fruits (check Day 65 target). Harvest when 15–20cm, firm & dark green.', cat: 'harvest', time: '6am' },
  { day: 60, week: 9, title: 'Foliar: Potassium Sulphate 20g/15L + Calcium Nitrate 10g/15L — maintain fruit quality during harvest', cat: 'nutrition', time: '6am' },
  { day: 62, week: 9, title: 'Fungicide: Metalaxyl+Mancozeb 30g/15L (PHI 7d) — last preventive before peak harvest', cat: 'fungicide', time: '6am' },
  { day: 63, week: 9, title: 'Insecticide: Abamectin 5ml/15L (PHI 3d) — final pest control before continuous harvest', cat: 'pesticide', time: '6am' },

  // ── WEEK 10 — Peak harvest ──
  { day: 65, week: 10, title: '🥒 PEAK HARVEST BEGINS — pick every 2–3 days. Overripe fruits reduce vine productivity.', cat: 'harvest', time: '6am' },
  { day: 67, week: 10, title: 'Harvest & inspect — remove yellowing / diseased fruits. Keep vine clean.', cat: 'harvest', time: '6am' },
  { day: 70, week: 10, title: 'Final foliar: Potassium Sulphate 20g/15L — maintain sugar & crispness to end of crop', cat: 'nutrition', time: '6am' },
  { day: 72, week: 10, title: '🥒 Last scheduled harvest — assess crop continuation vs. replant decision', cat: 'harvest', time: '6am' },
];

const CUCUMBER_CAT_LABEL = {
  nutrition: 'Nutrition / Fertilizer', pesticide: 'Pesticide', fungicide: 'Fungicide',
  neem: 'Neem Oil (5pm)', cultural: 'Farm Practice', scouting: 'Scouting', harvest: 'Harvest',
};

const CUCUMBER_RATES = {
  nutrition: 'NPK 15-15-15 basal: 100–150g/plant preplant · NPK 20-10-10 veg: 50g/plant top-dress · NPK 12-24-12 flower: 50g/plant · Potassium Sulphate fruiting: 50g/plant root-zone or 20g/15L foliar · Calcium Nitrate foliar: 15g/15L · Urea foliar: 5g/15L · Algua: 10ml/15L',
  pesticide: 'Abamectin 1.8EC: 5ml/15L (mites & thrips, PHI 3d) · Lambda-cyhalothrin 2.5EC: 5ml/15L (beetles & aphids, PHI 7d) · Rotate these two on alternate applications',
  fungicide: 'Mancozeb 80WP: 30g/15L (preventive, weekly) · Metalaxyl+Mancozeb (Ridomil Gold 68WP): 30g/15L (downy mildew, PHI 7d) · Copper Hydroxide: 35g/15L (anthracnose, alternaria)',
  neem: 'Neem Oil: 25ml/15L + 2ml dish soap · SPRAY ALONE — EVENING ONLY (after 5pm) · Never on same day as fungicide · Every 10–14 days',
  cultural: 'Trellising: twine or bamboo poles at 1.5–2m · Tie main stem every 20–25cm · Remove all side shoots below the 4th node · 1 plant per hole, 60×90cm spacing recommended',
  scouting: 'Check undersides of leaves for whitefly, mites, thrips. Look for yellowing (N deficiency), water-soaked lesions (downy mildew), white powder (powdery mildew). Record pest pressure 1–5 scale.',
  harvest: 'Harvest at 15–20cm length, firm and dark green — do NOT wait for yellowing. Pick every 2–3 days. Harvest early morning (5–8am). Use clean sharp knife. Pack in shade.',
};

/** Converts the Cucumber 10-week template into the unified spray-programme
    event format, with the anchor date shifted to sowing day (day 0).
    Bakes dosage/rate text onto each event for self-contained records. */
function loadCucumberTemplate(sowingDate) {
  return CUCUMBER_PROGRAMME.map((ev) => ({
    id: newId(),
    dayOffset: ev.day,
    // If a sowing date is supplied, resolve to absolute dates so they show
    // without needing a separate anchor set on the field.
    date: sowingDate ? addDaysISO(sowingDate, ev.day) : null,
    title: ev.title,
    cat: ev.cat,
    rate: CUCUMBER_RATES[ev.cat] || null,
    phi: null,
    notes: `Week ${ev.week} · ${CUCUMBER_CAT_LABEL[ev.cat] || ev.cat}`,
    week: ev.week,
  }));
}

/* ============================================================= */
/* ================= UNIFIED SPRAY PROGRAMME ENGINE ============= */
/* Works identically whether the field is Bell Pepper or a custom */
/* crop farm — one stored events array, three ways to populate it */
/* (manual, repeating pattern, CSV) plus the Bell Pepper template. */
/* ============================================================= */

const SPRAY_CAT_TONE = {
  transplant: 'gold', nutrition: 'green', pesticide: 'rust', fungicide: 'gold',
  neem: 'green', transition: 'gold', flowering: 'gold', fruiting: 'rust', harvest: 'green',
};

/** Turns stored events (each carrying either a dayOffset from an anchor, or
    its own absolute date) into a chronologically sorted list with real
    dates resolved. Absolute-date events pass straight through, so manual
    and CSV entries never need an anchor at all. */
function materializeSprayEvents(events, anchorDate) {
  return (events || [])
    .map((ev) => ({
      ...ev,
      resolvedDate: (ev.dayOffset != null && anchorDate) ? addDaysISO(anchorDate, ev.dayOffset) : ev.date,
    }))
    .filter((ev) => ev.resolvedDate)
    .sort((a, b) => new Date(a.resolvedDate) - new Date(b.resolvedDate));
}

/** Repeating-pattern generator: "every N days, do X, repeated Y times." */
function generateSprayPattern({ startOffset, intervalDays, repeatCount, title, cat, rate, phi, notes }) {
  const events = [];
  for (let i = 0; i < repeatCount; i++) {
    events.push({
      id: newId(), dayOffset: Number(startOffset) + i * Number(intervalDays),
      title, cat: cat || 'other', rate: rate || null, phi: phi === '' || phi == null ? null : Number(phi),
      notes: notes || null,
    });
  }
  return events;
}

/** Converts the built-in Bell Pepper 14-week template into the unified
    event format, baking each event's dosage/rate text directly onto it —
    so the loaded events are fully self-contained, same as any manual or
    CSV entry, with no separate category-keyed lookup table required. */
export function loadBellPepperTemplate() {
  return PEPPER_PROGRAMME.map((ev) => ({
    id: newId(), dayOffset: ev.day, title: ev.title, cat: ev.cat,
    rate: PEPPER_RATES[ev.cat] || null, phi: null, notes: null,
  }));
}

/** Parses an uploaded CSV into spray events. Expected columns (header row
    required, case-insensitive): day_offset OR date, title, category, rate,
    phi, notes. Exactly one of day_offset/date must be present per row. */
function parseSprayCsv(rows) {
  const errors = [];
  const events = [];
  rows.forEach((row, i) => {
    const get = (key) => {
      const k = Object.keys(row).find((rk) => rk.trim().toLowerCase() === key);
      return k ? String(row[k]).trim() : '';
    };
    const rowNum = i + 2; // header is row 1
    const dayOffsetRaw = get('day_offset') || get('dayoffset') || get('day');
    const dateRaw = get('date');
    const title = get('title') || get('event') || get('task');
    if (!title) { errors.push(`Row ${rowNum}: missing title`); return; }
    if (!dayOffsetRaw && !dateRaw) { errors.push(`Row ${rowNum}: needs either day_offset or date`); return; }
    let dayOffset = null, date = null;
    if (dayOffsetRaw) {
      const n = Number(dayOffsetRaw);
      if (Number.isNaN(n)) { errors.push(`Row ${rowNum}: day_offset "${dayOffsetRaw}" isn't a number`); return; }
      dayOffset = n;
    } else {
      if (Number.isNaN(new Date(dateRaw).getTime())) { errors.push(`Row ${rowNum}: date "${dateRaw}" isn't valid — use YYYY-MM-DD`); return; }
      date = dateRaw;
    }
    const phiRaw = get('phi');
    events.push({
      id: newId(), dayOffset, date, title,
      cat: get('category') || get('cat') || 'other',
      rate: get('rate') || get('dosage') || null,
      phi: phiRaw ? Number(phiRaw) : null,
      notes: get('notes') || null,
    });
  });
  return { events, errors };
}

export function SprayProgrammeTab({
  field, reminders, onAddReminder, onLogNow, showPepperRules,
  onAddEvent, onAddPattern, onLoadTemplate, onUploadCsv, onDeleteEvent,
  onSendEventToTask,
}) {
  const { showToast, askConfirm } = useToastConfirm();
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState(null);
  const [modal, setModal] = useState(null); // 'event' | 'pattern' | 'cucumber-load' | null
  const [cucumberSowingDate, setCucumberSowingDate] = useState(todayISO());
  const fileRef = useRef(null);

  if (!field) {
    return <p className="empty" style={{ padding: '18px 0' }}>Add a field first to plan its spray programme.</p>;
  }

  const anchor = field.transplantDate || null;
  const rawEvents = (field.sprayProgramme && field.sprayProgramme.events) || [];
  const resolved = materializeSprayEvents(rawEvents, anchor).map((ev) => ({
    ...ev,
    daysLeft: daysBetween(todayISO(), ev.resolvedDate),
    week: ev.dayOffset != null ? Math.ceil((ev.dayOffset + 1) / 7) : null,
  }));

  const cats = [...new Set(resolved.map((e) => e.cat || 'other'))];
  const filtered = filter === 'all' ? resolved : resolved.filter((e) => (e.cat || 'other') === filter);
  const weeks = [...new Set(resolved.map((e) => e.week).filter((w) => w != null))];
  const undated = filtered.filter((e) => e.week == null);

  const counts = {};
  resolved.forEach((e) => { const c = e.cat || 'other'; counts[c] = (counts[c] || 0) + 1; });
  const topCats = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);

  function generateReminders() {
    if (!anchor) { showToast('Set a start/transplant date for this field first.', 'rust'); return; }
    const existingIds = new Set((reminders || []).map((r) => r.id));
    let added = 0;
    resolved.forEach((ev) => {
      if (ev.daysLeft < 0) return;
      const id = `prog-${field.id}-${ev.id}`;
      if (existingIds.has(id)) return;
      onAddReminder({
        id, title: `${field.name}: ${ev.title}`, dueDate: ev.resolvedDate,
        repeatDays: null, scope: 'pepper', notes: ev.rate || null, done: false,
      });
      added += 1;
    });
    showToast(added ? `Added ${added} reminder(s) for ${field.name}'s remaining programme.` : 'All upcoming events already have reminders.', added ? 'green' : 'default');
  }

  function handleCsvFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: (results) => {
        const { events, errors } = parseSprayCsv(results.data);
        if (events.length) onUploadCsv(events);
        if (errors.length) {
          showToast(`Imported ${events.length} event(s), skipped ${errors.length}: ${errors.slice(0, 2).join('; ')}${errors.length > 2 ? '…' : ''}`, events.length ? 'gold' : 'rust');
        } else {
          showToast(`Imported ${events.length} event(s) from CSV.`, 'green');
        }
      },
      error: () => showToast('Could not read that CSV file.', 'rust'),
    });
    e.target.value = '';
  }

  const renderEvent = (ev) => {
    const isOpen = openId === ev.id;
    const overdue = ev.daysLeft != null && ev.daysLeft < 0;
    return (
      <div className="panel" key={ev.id} style={{ marginBottom: 0, cursor: 'pointer' }} onClick={() => setOpenId(isOpen ? null : ev.id)}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <span className={`tag ${SPRAY_CAT_TONE[ev.cat] || ''}`} style={{ flexShrink: 0 }}>
            {PEPPER_CAT_LABEL[ev.cat] || ev.cat || 'Event'}
          </span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{ev.title}</div>
            <div className="stat-foot" style={{ margin: '3px 0 0' }}>
              {ev.week != null && `Week ${ev.week} · `}
              {ev.resolvedDate && fmtDate(ev.resolvedDate)}
              {ev.daysLeft != null && (
                overdue ? ` · ${Math.abs(ev.daysLeft)}d ago` : ev.daysLeft === 0 ? ' · today' : ` · in ${ev.daysLeft}d`
              )}
              {ev.phi != null && ` · PHI ${ev.phi}d`}
            </div>
            {isOpen && (
              <>
                <div className="stat-foot" style={{ marginTop: 8, padding: '8px 10px', background: 'var(--bg-alt)', borderRadius: 6, borderLeft: '3px solid var(--gold-dim)' }}>
                  {ev.rate || ev.notes || 'No rate/notes recorded for this event.'}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-green"
                    onClick={(e) => {
                      e.stopPropagation();
                      onLogNow({
                        fieldId: field.id, product: ev.title, rate: ev.rate || '',
                        type: PEPPER_CAT_SPRAY_TYPE[ev.cat] || 'Other',
                        notes: `From spray programme${ev.week != null ? ` — Week ${ev.week}` : ''}`,
                      });
                    }}
                  >
                    ⤓ Log this spray now
                  </button>
                  {onSendEventToTask && ev.resolvedDate && (
                    <button
                      className="btn"
                      style={{ background: 'rgba(122,154,102,0.18)', border: '1px solid #7A9A6655', color: '#7A9A66', fontWeight: 700 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSendEventToTask({
                          date: ev.resolvedDate,
                          fieldId: field.id,
                          fieldName: field.name,
                          title: ev.title,
                          cat: ev.cat,
                          rate: ev.rate || null,
                          week: ev.week,
                        });
                      }}
                    >
                      → Task List
                    </button>
                  )}
                  <button
                    className="link-btn rust"
                    onClick={async (e) => { e.stopPropagation(); if (await askConfirm('Remove this event from the programme?')) onDeleteEvent(ev.id); }}
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 6 }}>
        <h3 style={{ fontSize: 18 }}>{field.name} — Spray Programme</h3>
        <button className="btn btn-green" onClick={generateReminders}>⤓ Generate reminders</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 14 }}>
        {anchor
          ? <>Anchored to {fmtDate(anchor)} — day-offset events below are computed from this date.</>
          : <>No start/transplant date set for {field.name} yet — day-offset events will show once you set one; events with their own fixed date still work regardless.</>}
        {' '}This is a plan, not a log — record what you actually spray in <strong>Spray &amp; Fertigation</strong> as you go.
      </p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <button className="btn" onClick={() => setModal('event')}>+ Add event</button>
        <button className="btn" onClick={() => setModal('pattern')}>+ Repeating pattern</button>
        <button className="btn" onClick={() => fileRef.current && fileRef.current.click()}>⤒ Upload CSV</button>
        <button className="btn btn-gold" onClick={() => { onLoadTemplate(); showToast('Loaded the standard Bell Pepper 14-week programme.', 'green'); }}>
          Load Bell Pepper template
        </button>
        <button className="btn" style={{ background: 'rgba(122,154,102,0.18)', border: '1px solid #7A9A6655', color: '#7A9A66', fontWeight: 700 }}
          onClick={() => setModal('cucumber-load')}>
          🥒 Load Cucumber template
        </button>
        <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={handleCsvFile} />
      </div>

      {resolved.length === 0 ? (
        <p className="empty" style={{ padding: '18px 0' }}>
          No spray programme yet for {field.name} — add events by hand, generate a repeating pattern,
          upload a CSV, or load the Bell Pepper or Cucumber standard template as a starting point to edit from.
        </p>
      ) : (
        <>
          <div className="field-seg" style={{ marginBottom: 18 }}>
            <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All events</button>
            {cats.map((c) => (
              <button key={c} className={filter === c ? 'active' : ''} onClick={() => setFilter(c)}>{PEPPER_CAT_LABEL[c] || c}</button>
            ))}
          </div>

          {weeks.sort((a, b) => a - b).map((wk) => {
            const wkEvents = filtered.filter((e) => e.week === wk);
            if (!wkEvents.length) return null;
            return (
              <div key={wk} style={{ marginBottom: 16 }}>
                <div className="panel-head" style={{ marginBottom: 8 }}>
                  <h3 style={{ fontSize: 14 }}>Week {wk}{showPepperRules ? ` · ${pepperStageForWeek(wk)}` : ''}</h3>
                  <span className="stat-foot" style={{ margin: 0 }}>{wkEvents.length} event{wkEvents.length > 1 ? 's' : ''}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {wkEvents.map(renderEvent)}
                </div>
              </div>
            );
          })}

          {undated.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <p className="section-title" style={{ marginTop: 0 }}>Fixed-date events</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {undated.map(renderEvent)}
              </div>
            </div>
          )}

          <p className="section-title">Programme summary</p>
          <div className="grid grid-4">
            <StatCard title="Total Events" value={String(resolved.length)} tone="gold" />
            {topCats.map(([cat, n]) => (
              <StatCard key={cat} title={PEPPER_CAT_LABEL[cat] || cat} value={String(n)} tone={SPRAY_CAT_TONE[cat] || undefined} />
            ))}
          </div>

          {showPepperRules && (
            <div className="stale-banner" style={{ marginTop: 18 }}>
              ⚠ <span>
                Key rules: never mix Neem with Sulfur · stop Urea after Day 36 (the final Urea foliar) ·
                CalMag joins every spray from Day 42 onward · check temperature is under 30°C before any
                Alt Sulfur application.
              </span>
            </div>
          )}
        </>
      )}

      {modal === 'cucumber-load' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 900, display: 'flex', alignItems: 'flex-end' }}
          onClick={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
          <div style={{ background: '#1e1e1e', borderRadius: '18px 18px 0 0', padding: '28px 20px 36px', width: '100%', maxWidth: 480, margin: '0 auto', boxSizing: 'border-box' }}>
            <h3 style={{ margin: '0 0 4px', fontSize: 18, color: '#7A9A66' }}>🥒 Load Cucumber Template</h3>
            <p style={{ margin: '0 0 18px', fontSize: 13, color: '#aaa', lineHeight: 1.5 }}>
              Loads a <strong style={{ color: '#fff' }}>40-event, 10-week open-field cucumber programme</strong> covering fungicides, pesticides, fertilizers, vine training, pollinator windows, and harvest checks.
              Enter your sowing date and all task dates shift automatically.
            </p>

            {field.sprayProgramme?.events?.length > 0 && (
              <div style={{ background: 'rgba(212,165,55,0.12)', border: '1px solid rgba(212,165,55,0.35)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 13, color: '#D4A537' }}>
                ⚠️ <strong>{field.sprayProgramme.events.length} existing event{field.sprayProgramme.events.length !== 1 ? 's' : ''}</strong> on {field.name} will be kept — cucumber tasks are added on top. Remove them manually if you want a clean slate.
              </div>
            )}

            <label style={{ display: 'block', fontSize: 13, color: '#ccc', marginBottom: 6 }}>Sowing date</label>
            <input
              type="date"
              value={cucumberSowingDate}
              onChange={(e) => setCucumberSowingDate(e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 8, border: '1px solid rgba(122,154,102,0.5)', background: '#111', color: '#fff', fontSize: 15, marginBottom: 20 }}
            />

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="btn btn-gold"
                style={{ flex: 1, padding: '12px 0', fontSize: 15, fontWeight: 700 }}
                onClick={() => {
                  const events = loadCucumberTemplate(cucumberSowingDate);
                  onAddPattern(events);
                  setModal(null);
                  showToast(`Loaded 40 cucumber programme tasks from ${fmtDate(cucumberSowingDate)}.`, 'green');
                }}
              >
                Load 40 tasks
              </button>
              <button className="btn" style={{ padding: '12px 18px' }} onClick={() => setModal(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {modal === 'event' && (
        <SprayEventForm
          onClose={() => setModal(null)}
          onSave={(ev) => { onAddEvent(ev); setModal(null); }}
        />
      )}
      {modal === 'pattern' && (
        <SprayPatternForm
          onClose={() => setModal(null)}
          onSave={(events) => { onAddPattern(events); setModal(null); }}
        />
      )}
    </>
  );
}

function SprayEventForm({ onClose, onSave }) {
  const [f, setF] = useState({
    dateMode: 'offset', dayOffset: '', date: todayISO(),
    title: '', cat: 'other', rate: '', phi: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.title) return;
    if (f.dateMode === 'offset' && f.dayOffset === '') return;
    onSave({
      id: newId(),
      dayOffset: f.dateMode === 'offset' ? Number(f.dayOffset) : null,
      date: f.dateMode === 'date' ? f.date : null,
      title: f.title, cat: f.cat || 'other',
      rate: f.rate || null, phi: f.phi === '' ? null : Number(f.phi), notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add spray event" sub="One event in this field's programme." onClose={onClose}>
      <div className="form-grid">
        <Field label="Timing" span2>
          <select value={f.dateMode} onChange={set('dateMode')}>
            <option value="offset">Days from start/transplant date</option>
            <option value="date">Fixed calendar date</option>
          </select>
        </Field>
        {f.dateMode === 'offset'
          ? <Field label="Day offset"><input type="number" value={f.dayOffset} onChange={set('dayOffset')} placeholder="e.g. 14" /></Field>
          : <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>}
        <Field label="Title" span2><input value={f.title} onChange={set('title')} placeholder="e.g. Fungicide spray" /></Field>
        <Field label="Category"><input value={f.cat} onChange={set('cat')} placeholder="e.g. fungicide, nutrition" /></Field>
        <Field label="PHI (days)"><input type="number" value={f.phi} onChange={set('phi')} placeholder="pre-harvest interval" /></Field>
        <Field label="Rate / dosage" span2><input value={f.rate} onChange={set('rate')} placeholder="e.g. 30g/15L" /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Add event</button>
      </div>
    </Modal>
  );
}

function SprayPatternForm({ onClose, onSave }) {
  const [f, setF] = useState({
    startOffset: '0', intervalDays: '14', repeatCount: '3',
    title: '', cat: 'other', rate: '', phi: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const preview = (() => {
    const n = Number(f.repeatCount) || 0, start = Number(f.startOffset) || 0, interval = Number(f.intervalDays) || 0;
    const days = [];
    for (let i = 0; i < Math.min(n, 8); i++) days.push(start + i * interval);
    return days;
  })();
  function submit() {
    if (!f.title || f.repeatCount === '' || f.intervalDays === '') return;
    onSave(generateSprayPattern({
      startOffset: f.startOffset || 0, intervalDays: f.intervalDays, repeatCount: f.repeatCount,
      title: f.title, cat: f.cat || 'other', rate: f.rate, phi: f.phi, notes: f.notes,
    }));
  }
  return (
    <Modal
      title="Generate a repeating pattern"
      sub="E.g. 'every 14 days, spray fungicide, 5 times' — generates the individual dated events for you."
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Starts on day"><input type="number" value={f.startOffset} onChange={set('startOffset')} /></Field>
        <Field label="Repeat every (days)"><input type="number" value={f.intervalDays} onChange={set('intervalDays')} /></Field>
        <Field label="Number of repeats"><input type="number" value={f.repeatCount} onChange={set('repeatCount')} /></Field>
        <Field label="Category"><input value={f.cat} onChange={set('cat')} placeholder="e.g. fungicide" /></Field>
        <Field label="Title" span2><input value={f.title} onChange={set('title')} placeholder="e.g. Fungicide rotation" /></Field>
        <Field label="PHI (days)"><input type="number" value={f.phi} onChange={set('phi')} /></Field>
        <Field label="Rate / dosage" span2><input value={f.rate} onChange={set('rate')} placeholder="e.g. 30g/15L" /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {preview.length > 0 && (
        <p className="stat-foot">
          Will create events on day{preview.length > 1 ? 's' : ''}: {preview.join(', ')}{Number(f.repeatCount) > 8 ? '…' : ''}
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Generate {f.repeatCount || 0} event(s)</button>
      </div>
    </Modal>
  );
}


export function FieldForm({ field, onClose, onSave, onDelete, canDelete, deleteBlockedReason }) {
  const [section, setSection] = useState('crop'); // 'crop' | 'soil'
  const [f, setF] = useState({
    name: field.name || '',
    variety: field.variety || '', transplantDate: field.transplantDate || '',
    plantCount: field.plantCount ?? '', spacing: field.spacing || '',
    expectedHarvestDAT: field.expectedHarvestDAT ?? 70, setupCost: field.setupCost ?? '', notes: field.notes || '',
    manureAppliedDate: field.manureAppliedDate || '',
    targetECMin: field.targetECMin ?? '', targetECMax: field.targetECMax ?? '',
    targetPHMin: field.targetPHMin ?? '', targetPHMax: field.targetPHMax ?? '',
    targetNMin: field.targetNMin ?? '', targetNMax: field.targetNMax ?? '',
    targetPMin: field.targetPMin ?? '', targetPMax: field.targetPMax ?? '',
    targetKMin: field.targetKMin ?? '', targetKMax: field.targetKMax ?? '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const num2 = (v) => (v === '' ? null : Number(v));
  function submit() {
    onSave({
      name: (f.name || '').trim() || field.name,
      variety: f.variety || '', transplantDate: f.transplantDate || '',
      plantCount: f.plantCount === '' ? null : Number(f.plantCount),
      spacing: f.spacing || '',
      expectedHarvestDAT: f.expectedHarvestDAT === '' ? null : Number(f.expectedHarvestDAT),
      setupCost: f.setupCost === '' ? null : Number(f.setupCost),
      notes: f.notes || '',
      manureAppliedDate: f.manureAppliedDate || null,
      targetECMin: num2(f.targetECMin), targetECMax: num2(f.targetECMax),
      targetPHMin: num2(f.targetPHMin), targetPHMax: num2(f.targetPHMax),
      targetNMin: num2(f.targetNMin), targetNMax: num2(f.targetNMax),
      targetPMin: num2(f.targetPMin), targetPMax: num2(f.targetPMax),
      targetKMin: num2(f.targetKMin), targetKMax: num2(f.targetKMax),
    });
  }
  return (
    <Modal title={`Edit ${field.name}`} sub="Crop cycle details and soil targets for this field." onClose={onClose}>
      <div className="kind-toggle">
        <button className={section === 'crop' ? 'active' : ''} onClick={() => setSection('crop')}>Crop cycle</button>
        <button className={section === 'soil' ? 'active' : ''} onClick={() => setSection('soil')}>Soil targets</button>
      </div>

      {section === 'crop' ? (
        <div className="form-grid">
          <Field label="Field name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Field C, North plot" /></Field>
          <Field label="Variety"><input value={f.variety} onChange={set('variety')} placeholder="e.g. California Wonder" /></Field>
          <Field label="Transplant date"><input type="date" value={f.transplantDate} onChange={set('transplantDate')} /></Field>
          <Field label="Plants in ground"><input type="number" value={f.plantCount} onChange={set('plantCount')} /></Field>
          <Field label="Spacing"><input value={f.spacing} onChange={set('spacing')} placeholder="e.g. 45cm × 60cm" /></Field>
          <Field label="Expected 1st harvest (DAT)"><input type="number" value={f.expectedHarvestDAT} onChange={set('expectedHarvestDAT')} /></Field>
          <Field label="Setup cost (GH₵)"><input type="number" step="0.01" value={f.setupCost} onChange={set('setupCost')} placeholder="seedlings, land prep, drip, labour" /></Field>
          <Field label="Manure applied date"><input type="date" value={f.manureAppliedDate} onChange={set('manureAppliedDate')} /></Field>
          <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
        </div>
      ) : (
        <>
          <p className="stat-foot" style={{ marginTop: 0 }}>
            What Soil &amp; Batches checks readings against for this field. Defaults come from typical
            bell pepper ranges — adjust to whatever your agronomy calls for.
          </p>
          <div className="form-grid">
            <Field label="EC min (µs/cm)"><input type="number" value={f.targetECMin} onChange={set('targetECMin')} /></Field>
            <Field label="EC max (µs/cm)"><input type="number" value={f.targetECMax} onChange={set('targetECMax')} /></Field>
            <Field label="pH min"><input type="number" step="0.1" value={f.targetPHMin} onChange={set('targetPHMin')} /></Field>
            <Field label="pH max"><input type="number" step="0.1" value={f.targetPHMax} onChange={set('targetPHMax')} /></Field>
            <Field label="Nitrogen min (mg/kg)"><input type="number" value={f.targetNMin} onChange={set('targetNMin')} /></Field>
            <Field label="Nitrogen max (mg/kg)"><input type="number" value={f.targetNMax} onChange={set('targetNMax')} /></Field>
            <Field label="Phosphorus min (mg/kg)"><input type="number" value={f.targetPMin} onChange={set('targetPMin')} /></Field>
            <Field label="Phosphorus max (mg/kg)"><input type="number" value={f.targetPMax} onChange={set('targetPMax')} /></Field>
            <Field label="Potassium min (mg/kg)"><input type="number" value={f.targetKMin} onChange={set('targetKMin')} /></Field>
            <Field label="Potassium max (mg/kg)"><input type="number" value={f.targetKMax} onChange={set('targetKMax')} /></Field>
          </div>
        </>
      )}

      {onDelete && (
        <p className="stat-foot" style={{ marginTop: 12 }}>
          {canDelete
            ? <button className="btn" onClick={() => { if (window.confirm(`Delete ${field.name}? This cannot be undone.`)) onDelete(); }}>Delete this field</button>
            : deleteBlockedReason}
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save field</button>
      </div>
    </Modal>
  );
}

/** True when any record still points at this field, so deleting it would orphan data. */
export function fieldHasRecords(pepper, fieldId) {
  const hit = (arr) => (arr || []).some((r) => r.fieldId === fieldId || r.transplantedToFieldId === fieldId);
  return hit(pepper.scouting) || hit(pepper.sprays) || hit(pepper.harvests) || hit(pepper.soilReadings)
    || hit(pepper.batches) || hit(pepper.nurseryBatches);
}

export function AddFieldForm({ defaultName, existingNames, onClose, onSave }) {
  const [name, setName] = useState(defaultName);
  const clash = existingNames.some((n) => n.trim().toLowerCase() === name.trim().toLowerCase());
  return (
    <Modal title="Add field" sub="A new field gets its own crop cycle, spray programme, soil targets and records." onClose={onClose}>
      <div className="form-grid">
        <Field label="Field name" span2><input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
      </div>
      {clash && <p className="stat-foot">Another field already uses that name.</p>}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" disabled={!name.trim() || clash} onClick={() => onSave(name)}>Add field</button>
      </div>
    </Modal>
  );
}

/* ---------------- Scouting ---------------- */

export function ScoutingTab({ rows, fieldName, onAdd }) {
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Scouting — Pest &amp; Disease</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Log scouting round</button>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Field</th><th>Pest / issue</th><th>Severity</th><th>% affected</th><th>Action taken</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td>{fieldName(r.fieldId)}</td>
                <td>{r.pest}</td>
                <td>
                  <span className={`tag ${r.severity === 'High' ? 'rust' : r.severity === 'Medium' ? 'gold' : 'green'}`}>{r.severity}</span>
                </td>
                <td className="mono">{r.pctAffected != null ? `${num(r.pctAffected)}%` : '—'}</td>
                <td>{r.action || '—'}</td>
                <td className="notes">{r.notes || ''}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="empty">No scouting logged yet — walk the rows and record what you see, even a clean check.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">Scout at least twice a week. Catching aphids and whitefly early is your best defence against CMV — the trend chart on the dashboard shows whether pressure is building.</p>
    </>
  );
}

export function ScoutForm({ fields, defaultField, onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), fieldId: defaultField, pest: PEST_OPTIONS[0], severity: 'Low', pctAffected: '', action: '', notes: '' });
  const [photoDataUrl, setPhotoDataUrl] = useState(null);
  const [photoName, setPhotoName] = useState('');
  const fileRef = React.useRef(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function handlePhotoChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    setPhotoName(file.name);
    // Shrunk to about 1280 px so photos do not fill the device's storage.
    setPhotoDataUrl(await shrinkImageFile(file));
  }

  function submit() {
    if (!f.date || !f.fieldId) return;
    onSave({
      id: newId(), date: f.date, fieldId: f.fieldId, pest: f.pest, severity: f.severity,
      pctAffected: f.pctAffected === '' ? null : Number(f.pctAffected),
      action: f.action || null, notes: f.notes || null,
      photo: photoDataUrl || null,
      photoName: photoName || null,
    });
  }
  return (
    <Modal title="Log scouting round" sub="What you saw walking the field today." onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>
        <Field label="Pest / issue">
          <select value={f.pest} onChange={set('pest')}>
            {PEST_OPTIONS.map((p) => <option key={p}>{p}</option>)}
          </select>
        </Field>
        <Field label="Severity">
          <select value={f.severity} onChange={set('severity')}>
            {SEVERITY.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="% plants affected"><input type="number" value={f.pctAffected} onChange={set('pctAffected')} /></Field>
        <Field label="Action taken"><input value={f.action} onChange={set('action')} placeholder="e.g. sprayed, rogued plants" /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
        <Field label="📷 Photo (optional)" span2>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={handlePhotoChange} />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => fileRef.current?.click()}>
              {photoDataUrl ? '📷 Change photo' : '📷 Attach photo'}
            </button>
            {photoName && <span style={{ fontSize: 12, color: 'var(--text3)' }}>{photoName}</span>}
          </div>
          {photoDataUrl && (
            <div style={{ marginTop: 8, position: 'relative', display: 'inline-block' }}>
              <img src={photoDataUrl} alt="Scouting photo" style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 6, border: '1px solid var(--border)' }} />
              <button type="button" onClick={() => { setPhotoDataUrl(null); setPhotoName(''); }}
                style={{ position: 'absolute', top: 4, right: 4, background: 'rgba(0,0,0,0.6)', color: '#fff', border: 'none', borderRadius: 4, padding: '2px 7px', cursor: 'pointer', fontSize: 12 }}>✕</button>
            </div>
          )}
        </Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}
