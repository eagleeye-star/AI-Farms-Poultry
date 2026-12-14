import { SEED } from '../data/seed';
import ROSS308 from '../data/ross308_standard.json';
import { saveSnapshot } from '../backupStore';
import { createContext } from 'react';
import { newId } from './cropHelpers';
import { loadBellPepperTemplate } from './sprayProgramme';


export const STORAGE_KEY = 'aifarms_poultry_tracker_v1'; // legacy key — used only during migration

/* ─── Multi-user profile system ───────────────────────────────────────────
   Each profile gets its own localStorage key and Supabase row.
   The user never needs an email/password — just a name + a 4 or 6-digit PIN.
   ─────────────────────────────────────────────────────────────────────── */
const PROFILES_KEY      = 'aifarms_profiles_v1';      // array of { id, name, farmName, pinHash }
const ACTIVE_PROFILE_KEY = 'aifarms_active_profile';  // id of the currently unlocked profile
export const PROFILE_DATA_KEY  = (uid) => `aifarms_data_${uid}`; // per-profile data key

/** Old 32-bit hash. Kept ONLY so PINs set before v1.21.0 still unlock; they upgrade on next login. */
function legacyHashPin(pin) {
  let h = 0x811c9dc5;
  for (let i = 0; i < pin.length; i++) {
    h ^= pin.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return h.toString(16);
}
const toHex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
export function newPinSalt() {
  const a = new Uint8Array(16);
  (globalThis.crypto || window.crypto).getRandomValues(a);
  return toHex(a);
}
/** Salted PBKDF2-SHA256 (120k rounds). Returns a hex string. */
export async function strongHashPin(pin, salt) {
  const subtle = (globalThis.crypto || window.crypto).subtle;
  const enc = new TextEncoder();
  const key = await subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 120000 }, key, 256);
  return toHex(bits);
}
/** Check a typed PIN against a stored profile (new or old format). */
export async function verifyPin(profile, pin) {
  if (profile.pinSalt) return (await strongHashPin(pin, profile.pinSalt)) === profile.pinHash2;
  return legacyHashPin(pin) === profile.pinHash;
}

export function loadProfiles() {
  try { return JSON.parse(localStorage.getItem(PROFILES_KEY) || '[]'); } catch { return []; }
}
export function saveProfiles(profiles) {
  try { localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles)); } catch {}
}
function getActiveProfileId() {
  try { return localStorage.getItem(ACTIVE_PROFILE_KEY) || null; } catch { return null; }
}
export function setActiveProfileId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_PROFILE_KEY, id);
    else localStorage.removeItem(ACTIVE_PROFILE_KEY);
  } catch {}
}
export function getActiveProfile() {
  const id = getActiveProfileId();
  if (!id) return null;
  return loadProfiles().find((p) => p.id === id) || null;
}

/**
 * Bump this whenever the shape of `data` changes in a way old code
 * couldn't safely read (a field renamed, a record type restructured — not
 * just a new optional field, since migrate() already defaults those). Every
 * backup file and cloud save carries the version it was written with, so a
 * restore or sync can tell "this is from a future version of the app" from
 * "this is just old and needs the usual defaults filled in" instead of
 * guessing from a timestamp alone.
 */
export const SCHEMA_VERSION = 1;

// A breed-standard file may be a plain list of rows, or an object that holds the list
// under a key (for example { ross308_broiler: [...], ross308_meta: {...} }). Always
// hand the rest of the app a list, so a file in either shape cannot crash the flock page.
export function normStandard(raw, fallback = []) {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    for (const k of ['ross308_broiler', 'rows', 'data', 'standard']) if (Array.isArray(raw[k])) return raw[k];
    const firstList = Object.values(raw).find((v) => Array.isArray(v));
    if (firstList) return firstList;
  }
  return fallback;
}

export const STANDARDS = {
  hyline_layer: SEED.feedStandard,
  ross308_broiler: normStandard(ROSS308),
};

/* ---------------- utils ---------------- */

export function todayISO() {
  // Local Y/M/D, not toISOString() (which is always UTC) — otherwise "today"
  // can read as tomorrow or yesterday for anyone west/east of UTC in the
  // evening/early morning. daysBetween() itself doesn't need this fix: ISO
  // date-only strings always parse as UTC regardless of device timezone, so
  // a difference between two of them is timezone-invariant already.
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysBetween(a, b) {
  const d1 = new Date(a);
  const d2 = new Date(b);
  return Math.round((d2 - d1) / 86400000);
}

export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  // Force UTC when reading the date back out — the ISO string was parsed as
  // UTC midnight, so rendering in the viewer's *local* zone can silently
  // shift the displayed day by one for anyone west of UTC.
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function num(v, digits = 0) {
  if (v === null || v === undefined || v === '' || isNaN(v)) return '—';
  return Number(v).toLocaleString('en-GB', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function feedPhaseForWeek(week, standard) {
  const list = standard || FEED_STANDARD;
  let phase = null;
  for (const r of list) {
    if (r.week > week) break;
    if (r.feedType) phase = r.feedType;
  }
  return phase;
}

export function standardWeightForWeek(week, standard) {
  const list = standard || FEED_STANDARD;
  const exact = list.find((r) => r.week === week);
  if (exact) return exact.estWeightG;
  if (week < list[0].week) return null;
  if (week > list[list.length - 1].week) return list[list.length - 1].estWeightG;
  return null;
}

export function polWeek(standard) {
  const list = Array.isArray(standard) ? standard : FEED_STANDARD;
  const layer = list.find((r) => (r.feedType || '').toLowerCase().includes('layer'));
  return layer ? layer.week : 21;
}

export function fieldSoilDefaults() {
  // From the soil monitoring workbook — sensible bell-pepper defaults,
  // editable per field since soil and crop needs vary by plot.
  return {
    manureAppliedDate: null, currentBatchLabel: 'Batch 1',
    targetECMin: 1000, targetECMax: 2500,
    targetPHMin: 6.0, targetPHMax: 6.8,
    targetNMin: 150, targetNMax: 200,
    targetPMin: 40, targetPMax: 80,
    targetKMin: 150, targetKMax: 250,
  };
}

function defaultPepper() {
  return {
    enterpriseName: 'Bell Pepper Fields', // user-editable enterprise label
    fields: [
      { id: 'A', name: 'Field A', variety: '', transplantDate: '', plantCount: null, spacing: '', expectedHarvestDAT: 70, setupCost: null, notes: '', sprayProgramme: { events: [] }, ...fieldSoilDefaults() },
      { id: 'B', name: 'Field B', variety: '', transplantDate: '', plantCount: null, spacing: '', expectedHarvestDAT: 70, setupCost: null, notes: '', sprayProgramme: { events: [] }, ...fieldSoilDefaults() },
    ],
    scouting: [],
    sprays: [],
    harvests: [],
    inputs: [],          // agrochemical / fertiliser stock
    manureReadings: [],  // raw manure pile samples before mixing into soil
    soilReadings: [],    // per-field soil tests after manure mix, over time
    batches: [],         // closed planting cycles per field (history)
    nurseryBatches: [],  // seed-sowing through germination, before transplant
    cropExpenses: [],    // per-field cash expense log (labour, irrigation, misc)
  };
}

function defaultGoats() {
  return {
    animals: [],        // herd registry — does, bucks, wethers, kids once tagged
    heats: [],           // heat/estrus observations per doe
    matings: [],         // buck x doe pairings, with inbreeding check result
    kiddings: [],        // birth records linked to a mating
    kidMortality: [],    // deaths of kids, pre/post weaning, with cause
    health: [],          // dewormings, vaccinations, FAMACHA, BCS, treatments — one shared log, filtered by `type`
    weights: [],         // periodic weight samples per animal
    sales: [],           // goat sales
  };
}

function tagEntries(arr, flockId) {
  // Every record needs BOTH a flock link and a stable id — older entries
  // (and a few record types before this fix) may be missing either, so
  // this repairs both without disturbing anything else about the record.
  return (arr || []).map((e) => {
    const withFlock = e.flockId ? e : { ...e, flockId };
    return withFlock.id ? withFlock : { ...withFlock, id: newId() };
  });
}

function makeLayerFlock(meta) {
  return { type: 'layer', standardKey: 'hyline_layer', setupCost: null, ...(meta || SEED.flock), id: 'layers' };
}

function makeBroilerFlock() {
  return {
    id: 'broilers', flockName: 'Broiler Batch — Ross 308', breed: 'Ross 308 (+ cockerels)', type: 'broiler',
    startDate: '2026-06-15', initialBirds: 69, location: 'Eikwe, Western Region',
    standardKey: 'ross308_broiler', setupCost: null,
  };
}

/** The farm identity shown in headers, invoices, and backups. This is the
    MIGRATION fallback only — it fills in the field for an account that
    already has real farm data saved from before this field existed. A
    brand-new account never hits this default; see freshData() below. */
function defaultFarmProfile() {
  return {
    farmName: 'AI Farms',
    location: 'Eikwe, Western Region',
    email: 'aifarms101@gmail.com',
    phone: '0597147460',
  };
}

/** Genuinely empty starter flocks for a brand-new account — no name, no
    history, no borrowed dates or bird counts. Distinct from makeLayerFlock()
    /makeBroilerFlock() above, which intentionally keep their real defaults
    since those two are also used to recover an existing pre-multi-flock
    save's actual data during migration. */
function starterFlocks() {
  return [
    { id: 'layers', flockName: 'Layer Flock', type: 'layer', standardKey: 'hyline_layer', breed: 'Hy-Line', startDate: todayISO(), initialBirds: 0, location: '', setupCost: null },
    { id: 'broilers', flockName: 'Broiler Batch', type: 'broiler', standardKey: 'ross308_broiler', breed: 'Ross 308', startDate: todayISO(), initialBirds: 0, location: '', setupCost: null },
  ];
}

function freshData() {
  return {
    flocks: starterFlocks(),
    dailyLog: [], meds: [], vax: [], feed: [], weightSamples: [],
    sales: [],
    eggOutflows: [],  // eggs that left another way: broken in store, staff, gift, home use
    eggCounts: [],    // physical egg counts (evening count): counted, expected, variance, reason, who counted
    planChecks: [],   // layer programme jobs ticked as done (id = plan:flock:day:key)
    reminders: [],
    litter: [],       // litter laid / topped up / changed / harvested as manure
    expenses: [],     // whole-farm general costs (labour, transport, utilities) + staff payments
    staff: [],        // farm help roster
    recipes: [],      // saved home-mix feed formulations
    invoices: [],     // invoices/receipts issued to buyers
    bsf: { batches: [] }, // black soldier fly larvae production — manure/waste to poultry protein
    ownerLoans: { loans: [], repayments: [] }, // owner-as-banker: real loans to the business, with interest
    customFarms: [], // user-defined farms beyond poultry/pepper/goats — any crop or livestock type
    buyers: [],           // buyer phonebook — name, phone, what they buy
    buyerAdvances: [],    // advance payments from egg buyers — name, amount, date, fulfilled status
    drugStock: [],        // medicine / vaccine inventory — doses on hand, expiry
    expenseTemplates: [], // recurring expense templates
    revenueGoals: [],     // profit / revenue targets per section + period
    dailyTasks: [],       // farm day-plan tasks — date, text, done flag
    pettyCosts: [],       // petty / running costs per farm — date, farm, item, amount
    pepper: defaultPepper(),
    goats: defaultGoats(),
    farmProfile: { farmName: '', location: '', email: '', phone: '' },
    eggMarket: { customers: [], orders: [], production: [], settings: { farmName: 'AI Farms', crateSize: 30, currentLayers: 437, avgCratesPerDay: 14, priceMin: 40, priceMax: 45, demand3DayMin: 60, demand3DayMax: 80, lowStockAlertCrates: 5, overdueOrderDays: 2 } },
    updatedAt: new Date().toISOString(),
    schemaVersion: SCHEMA_VERSION,
  };
}

/**
 * Rough count of "real" records across the farm, used to sanity-check sync
 * direction. A device whose local storage was wiped or reinstalled still
 * gets a fresh, later `updatedAt` the moment the app loads — so timestamp
 * comparison ALONE can't tell a genuine edit from a wipe. If local looks
 * dramatically emptier than the cloud, that's the wipe, not real editing,
 * and sync should recover from the cloud rather than overwrite it.
 */
export function dataRichness(d) {
  if (!d) return 0;
  const p = d.pepper || {};
  const g = d.goats || {};
  return (
    (d.dailyLog || []).length + (d.feed || []).length + (d.meds || []).length +
    (d.vax || []).length + (d.weightSamples || []).length + (d.sales || []).length +
    (d.litter || []).length + (d.expenses || []).length + (d.staff || []).length +
    (d.eggOutflows || []).length + (d.eggCounts || []).length + (d.planChecks || []).length +
    (d.reminders || []).length + (d.recipes || []).length + (d.invoices || []).length +
    (d.buyers || []).length + (d.buyerAdvances || []).length + (d.drugStock || []).length + (d.dailyTasks || []).length + (d.pettyCosts || []).length +
    (d.bsf?.batches || []).length +
    (d.ownerLoans?.loans || []).length + (d.ownerLoans?.repayments || []).length +
    (d.customFarms || []).reduce((s, f) => s + 1 + (f.fields || []).length + (f.scouting || []).length +
      (f.harvests || []).length + (f.healthLog || []).length + (f.feedLog || []).length + (f.salesLog || []).length, 0) +
    (p.scouting || []).length + (p.sprays || []).length + (p.harvests || []).length +
    (p.manureReadings || []).length + (p.soilReadings || []).length + (p.batches || []).length +
    (p.nurseryBatches || []).length +
    (p.inputs || []).length +
    (g.animals || []).length + (g.heats || []).length + (g.matings || []).length +
    (g.kiddings || []).length + (g.kidMortality || []).length + (g.health || []).length +
    (g.weights || []).length + (g.sales || []).length
  );
}

/* ---------------- CSV export ---------------- */

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  // RFC4180: quote a field whenever it contains a comma, quote, or newline,
  // and double up any quotes inside it. A reader (Excel, Sheets) treats an
  // embedded newline inside quotes as part of the cell, not a new row.
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function toCSV(rows, columns) {
  const header = columns.map((c) => csvCell(c.label)).join(',');
  const body = rows
    .map((r) => columns.map((c) => csvCell(typeof c.get === 'function' ? c.get(r) : r[c.key])).join(','))
    .join('\n');
  return rows.length ? `${header}\n${body}` : header;
}

export function downloadCSV(filename, csv) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------------- Invoices & receipts ---------------- */

/** Next sequential number for this year and doc type, e.g. INV-2026-004.
    Counts existing invoices rather than storing a running counter, so it
    stays correct even after a restore or a sync from another device. */
export function nextInvoiceNumber(invoices, kind, date) {
  const prefix = kind === 'receipt' ? 'RCT' : 'INV';
  const year = (date || todayISO()).slice(0, 4);
  const countThisYear = (invoices || []).filter(
    (i) => i.kind === kind && (i.docNumber || '').startsWith(`${prefix}-${year}-`)
  ).length;
  return `${prefix}-${year}-${String(countThisYear + 1).padStart(3, '0')}`;
}

/** True if a saved payload was written by a newer app version than this
    build understands. Never guess at upgrading it — just flag it so the
    caller (restore, sync) can decide whether to proceed. */
export function isFromNewerSchema(saved) {
  return Boolean(saved) && Number(saved.schemaVersion) > SCHEMA_VERSION;
}

export function migrate(saved) {
  let flocks = saved.flocks;
  if (!flocks || !flocks.length) {
    // Old single-flock save: the existing flock becomes the layer flock.
    flocks = [makeLayerFlock(saved.flock), makeBroilerFlock()];
  }
  flocks = flocks.map((f) => ({ status: 'active', ...f }));
  const pepper = saved.pepper || defaultPepper();
  // Existing fields from before the unified spray programme system predate
  // stored events entirely — their programme used to be computed live from
  // the hardcoded template. Backfill it once here so an in-use field (one
  // with a transplant date already set) doesn't suddenly look empty; a
  // field nobody has started yet just gets a clean, empty programme.
  pepper.fields = (pepper.fields || []).map((f) => {
    if (f.sprayProgramme && f.sprayProgramme.events) return f;
    return { ...f, sprayProgramme: { events: f.transplantDate ? loadBellPepperTemplate() : [] } };
  });
  return {
    flocks,
    dailyLog: tagEntries(saved.dailyLog || SEED.dailyLog, 'layers'),
    meds: tagEntries(saved.meds || SEED.meds, 'layers'),
    vax: tagEntries(saved.vax || SEED.vax, 'layers'),
    feed: tagEntries(saved.feed || SEED.feed, 'layers'),
    weightSamples: tagEntries(saved.weightSamples || [], 'layers'),
    sales: saved.sales || [],
    eggOutflows: saved.eggOutflows || [],
    eggCounts: saved.eggCounts || [],
    planChecks: saved.planChecks || [],
    reminders: saved.reminders || [],
    litter: saved.litter || [],
    expenses: saved.expenses || [],
    staff: (saved.staff || []).map((s) => (s.id ? s : { ...s, id: newId() })),
    recipes: saved.recipes || [],
    invoices: saved.invoices || [],
    buyers: saved.buyers || [],
    buyerAdvances: saved.buyerAdvances || [],
    drugStock: saved.drugStock || [],
    expenseTemplates: saved.expenseTemplates || [],
    revenueGoals: saved.revenueGoals || [],
    dailyTasks: saved.dailyTasks || [],
    pettyCosts: saved.pettyCosts || [],
    bsf: { batches: (saved.bsf && saved.bsf.batches) || [] },
    ownerLoans: {
      loans: (saved.ownerLoans && saved.ownerLoans.loans) || [],
      repayments: (saved.ownerLoans && saved.ownerLoans.repayments) || [],
    },
    customFarms: (saved.customFarms || []).map((f) => ({
      ...f,
      fields: (f.fields || []).map((fl) => ({
        ...fl,
        sprayProgramme: (fl.sprayProgramme && fl.sprayProgramme.events) ? fl.sprayProgramme : { events: [] },
      })),
    })),
    farmProfile: saved.farmProfile || defaultFarmProfile(),
    pepper: {
      ...defaultPepper(),
      ...pepper,
      fields: (pepper.fields && pepper.fields.length ? pepper.fields : defaultPepper().fields)
        .map((f) => ({ ...fieldSoilDefaults(), ...f })),
      inputs: pepper.inputs || [],
      manureReadings: pepper.manureReadings || [],
      soilReadings: pepper.soilReadings || [],
      batches: pepper.batches || [],
      nurseryBatches: pepper.nurseryBatches || [],
      cropExpenses: pepper.cropExpenses || [],
    },
    goats: { ...defaultGoats(), ...(saved.goats || {}) },
    eggMarket: saved.eggMarket || { customers: [], orders: [], production: [], settings: { farmName: 'AI Farms', crateSize: 30, currentLayers: 437, avgCratesPerDay: 14, priceMin: 40, priceMax: 45, demand3DayMin: 60, demand3DayMax: 80, lowStockAlertCrates: 5, overdueOrderDays: 2 } },
    updatedAt: saved.updatedAt || new Date().toISOString(),
    // Always stamped with what THIS build produced, not what was read in —
    // once migrate() has run, the in-memory shape matches the current
    // schema regardless of how old the source file or cloud record was.
    schemaVersion: SCHEMA_VERSION,
  };
}

export function loadData(profileId) {
  try {
    // Try profile-specific key first
    const key = profileId ? PROFILE_DATA_KEY(profileId) : null;
    if (key) {
      const raw = localStorage.getItem(key);
      if (raw) return migrate(JSON.parse(raw));
    }
    // Fall back to legacy key (migration path — owner claims existing data)
    const legacy = localStorage.getItem(STORAGE_KEY);
    if (legacy) return migrate(JSON.parse(legacy));
  } catch (e) { /* ignore corrupt storage */ }
  return freshData();
}

export const NEARLY_FULL_CHARS = 3800000; // local storage holds roughly 5 million characters
export function saveData(profileId, dataObj) {
  try {
    const key = profileId ? PROFILE_DATA_KEY(profileId) : STORAGE_KEY;
    const json = JSON.stringify(dataObj);
    localStorage.setItem(key, json);
    window.dispatchEvent(new CustomEvent('aifarms:save', { detail: { ok: true, chars: json.length } }));
  } catch (e) {
    console.warn('Local save failed:', e);
    // Keep the data safe somewhere else and tell the person - never fail silently.
    saveSnapshot(profileId || 'default', dataObj, 'emergency').catch(() => {});
    window.dispatchEvent(new CustomEvent('aifarms:save', { detail: { ok: false } }));
  }
}

export const FEED_STANDARD = SEED.feedStandard;

/* ---------------- Laying rate & egg tracking ---------------- */

export const EggStockContext = createContext({ stock: null, sales: [], customers: [], creditDays: 5 });
export const CRATE_SIZE = 30; // eggs per crate — the common Ghanaian standard; adjust your own count if yours differs
export const LAY_DROP_ALERT_PTS = 10; // a week-over-week fall of this many percentage points is worth flagging
export const LAY_DROP_MIN_BASELINE = 15; // don't fire the alert during the noisy early ramp-up before a real rate is established
