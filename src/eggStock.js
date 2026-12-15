// Farm-wide egg stock. One running balance across EVERY layer flock:
//   + eggs collected (Daily Log)
//   - eggs cracked/eaten (Daily Log)
//   - eggs sold (Sales, any flock, by crate or by piece)
//   - eggs that left another way: broken in store, staff, gift, home use
//     (Egg Stock screen -> "Eggs out")
//   = evening counts: a physical count resets the balance to what was counted
//     (the gap is kept as the variance so it can be explained)
// Orders marked Delivered in Egg Market do NOT change stock any more.
// Only sales and "Eggs out" entries take eggs out.
// Everything is in pieces; crates are converted with the crate size.

const num = (v) => Number(v) || 0;
const isEggItem = (item) => item === 'Eggs (crates)' || item === 'Eggs (pieces)';
const norm = (s) => (s || '').trim().toLowerCase();
const DAY_MS = 86400000;

export const DEFAULT_MAX_EGG_AGE = 5;     // days eggs may stay in store before the warning
export const OUTFLOW_REASONS = ['Broken in store', 'Staff', 'Gift', 'Home use', 'Other'];

export function salePieces(sale, crateSize = 30) {
  if (!sale) return 0;
  return sale.item === 'Eggs (crates)' ? num(sale.quantity) * crateSize : num(sale.quantity);
}

function layerIdSet(flocks) {
  return new Set((flocks || []).filter((f) => f.type === 'layer').map((f) => f.id));
}

// A log row counts if its flock is a layer flock. Rows whose flock no longer
// exists (or with no flock at all) belong to the original layer flock.
export function isLayerRow(row, flocks) {
  const layers = layerIdSet(flocks);
  const known = new Set((flocks || []).map((f) => f.id));
  const id = row.flockId || 'layers';
  return layers.has(id) || !known.has(id);
}

export function orderPieces(order, crateSize = 30) {
  if (order.unit === 'eggs' && order.eggs != null) return num(order.eggs);
  if (order.crates != null && order.crates !== '') return Math.round(num(order.crates) * crateSize);
  return num(order.eggs);
}

// crates + loose eggs  ->  pieces, and back
export const toPieces = (crates, loose, crateSize = 30) => Math.round(num(crates) * crateSize + num(loose));
export function splitPieces(pieces, crateSize = 30) {
  const p = Math.round(num(pieces));
  const sign = p < 0 ? -1 : 1;
  const a = Math.abs(p);
  return { crates: sign * Math.floor(a / crateSize), loose: sign * (a % crateSize) };
}
export function fmtPieces(pieces, crateSize = 30) {
  const p = Math.round(num(pieces));
  const { crates, loose } = splitPieces(Math.abs(p), crateSize);
  if (!crates && !loose) return '0';
  const bits = [];
  if (crates) bits.push(`${crates} crate${crates === 1 ? '' : 's'}`);
  if (loose) bits.push(`${loose} egg${loose === 1 ? '' : 's'}`);
  return (p < 0 ? '-' : '') + bits.join(' + ');
}

const KIND_ORDER = { collected: 0, cracked: 1, sold: 1, outflow: 1, count: 2 };

// A count is either taken at the START of its day (before that day's eggs: it is
// the opening stock, and the day's eggs, sales and eggs out are applied on top)
// or at the END of the day (the default, and how every older count behaves: it
// is the truth for the day and replaces the calculated balance).
export const countTiming = (c) => (c && c.timing === 'start' ? 'start' : 'end');
const orderOf = (e) => (e.kind === 'count' && countTiming(e.ref) === 'start' ? -1 : (KIND_ORDER[e.kind] ?? 1));

function collectEvents(data, crateSize, opts = {}) {
  const flocks = data.flocks || [];
  const log = (data.dailyLog || []).filter((r) => isLayerRow(r, flocks));
  const sales = (data.sales || []).filter((s) => isEggItem(s.item));
  const outflows = data.eggOutflows || [];
  let counts = data.eggCounts || [];
  if (opts.countsBefore) counts = counts.filter((c) => c.date < opts.countsBefore);
  // books for the end of a day, ignoring the end-of-day counts already saved for that day
  if (opts.skipEndCountsOn) counts = counts.filter((c) => c.date !== opts.skipEndCountsOn || countTiming(c) === 'start');
  const events = [
    ...log.filter((r) => num(r.eggs) > 0).map((r) => ({ date: r.date, delta: num(r.eggs), kind: 'collected', ref: r })),
    ...log.filter((r) => num(r.eggsCracked) > 0).map((r) => ({ date: r.date, delta: -num(r.eggsCracked), kind: 'cracked', ref: r })),
    ...sales.map((s) => ({ date: s.date, delta: -salePieces(s, crateSize), kind: 'sold', ref: s })),
    ...outflows.filter((o) => num(o.pieces) > 0).map((o) => ({ date: o.date, delta: -num(o.pieces), kind: 'outflow', ref: o })),
    ...counts.map((c) => ({ date: c.date, delta: 0, kind: 'count', ref: c })),
  ];
  const upTo = opts.upTo;
  const kept = upTo ? events.filter((e) => e.date <= upTo) : events;
  kept.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const ko = orderOf(a) - orderOf(b);
    if (ko !== 0) return ko;
    if (a.kind === 'count') return String(a.ref.savedAt || '').localeCompare(String(b.ref.savedAt || ''));
    return 0;
  });
  return kept;
}

const daysBetweenISO = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);

export function buildFarmEggLedger(data, crateSize = 30, opts = {}) {
  const events = collectEvents(data, crateSize, opts);
  let running = 0;
  const lots = []; // FIFO: [{date, pieces}], oldest first
  let deficit = 0; // eggs sold/removed before they were recorded as laid; later eggs cover them
  const lotsSum = () => lots.reduce((a, l) => a + l.pieces, 0);
  const take = (n) => {
    let left = n;
    while (left > 0 && lots.length) {
      const lot = lots[0];
      if (lot.pieces <= left) { left -= lot.pieces; lots.shift(); }
      else { lot.pieces -= left; left = 0; }
    }
    deficit += left;
  };
  const give = (date, n) => {
    let add = n;
    if (deficit > 0) { const use = Math.min(deficit, add); deficit -= use; add -= use; }
    if (add > 0) lots.push({ date, pieces: add });
  };
  const ledger = events.map((e) => {
    let delta = e.delta;
    if (e.kind === 'count') {
      // a physical count wins over the calculated balance
      const counted = Math.max(0, num(e.ref.countedPieces));
      delta = counted - running;
      deficit = 0;
      const have = lotsSum();
      if (counted > have) lots.push({ date: e.date, pieces: counted - have });
      else if (counted < have) take(have - counted);
      deficit = 0;
    } else if (delta > 0) give(e.date, delta);
    else if (delta < 0) take(-delta);
    running += delta;
    return { ...e, delta, balance: running };
  });
  const totals = { collected: 0, cracked: 0, sold: 0, delivered: 0, outflow: 0, countGain: 0, countLoss: 0 };
  ledger.forEach((e) => {
    if (e.kind === 'count') { if (e.delta >= 0) totals.countGain += e.delta; else totals.countLoss += -e.delta; }
    else totals[e.kind] += Math.abs(e.delta);
  });

  const today = opts.today || new Date().toISOString().slice(0, 10);
  const maxAge = num(opts.maxAge) > 0 ? num(opts.maxAge) : DEFAULT_MAX_EGG_AGE;
  const live = lots.filter((l) => l.pieces > 0).map((l) => ({ ...l, age: Math.max(0, daysBetweenISO(l.date, today)) }));
  const old = live.filter((l) => l.age > maxAge);
  const aging = {
    lots: live,
    maxAge,
    oldestDate: live.length ? live[0].date : null,
    oldestAge: live.length ? live[0].age : 0,
    oldPieces: old.reduce((s, l) => s + l.pieces, 0),
    oldLots: old,
  };
  return { ledger, stock: running, totals, aging };
}

// What the app expects to be in the store at the END of `date`, ignoring any
// count already saved for that date (so a re-count is compared with the books).
export function expectedStockAt(data, date, crateSize = 30, timing = 'end') {
  if (timing === 'start') return openingStockAt(data, date, crateSize);
  return buildFarmEggLedger(data, crateSize, { upTo: date, skipEndCountsOn: date }).stock;
}

// Stock at the START of `date` (= end of the day before, last count applied)
export function openingStockAt(data, date, crateSize = 30) {
  const prev = new Date(Date.parse(date) - DAY_MS).toISOString().slice(0, 10);
  return buildFarmEggLedger(data, crateSize, { upTo: prev }).stock;
}

// One day's story: produced, where it went, closing count, variance.
export function eggDayView(data, date, crateSize = 30) {
  const booksOpening = openingStockAt(data, date, crateSize);
  const flocks = data.flocks || [];
  const log = (data.dailyLog || []).filter((r) => r.date === date && isLayerRow(r, flocks));
  const produced = log.reduce((s, r) => s + num(r.eggs), 0);
  const cracked = log.reduce((s, r) => s + num(r.eggsCracked), 0);
  const sales = (data.sales || []).filter((s) => s.date === date && isEggItem(s.item));
  const soldPieces = sales.reduce((s, r) => s + salePieces(r, crateSize), 0);
  const outflows = (data.eggOutflows || []).filter((o) => o.date === date);
  const outPieces = outflows.reduce((s, o) => s + num(o.pieces), 0);
  const counts = (data.eggCounts || []).filter((c) => c.date === date)
    .sort((a, b) => String(a.savedAt || '').localeCompare(String(b.savedAt || '')));
  const startCounts = counts.filter((c) => countTiming(c) === 'start');
  const endCounts = counts.filter((c) => countTiming(c) === 'end');
  const startCount = startCounts.length ? startCounts[startCounts.length - 1] : null;
  const count = endCounts.length ? endCounts[endCounts.length - 1] : null; // the end-of-day count
  // a start-of-day count is the real opening stock; the day's eggs are added on top
  const opening = startCount ? num(startCount.countedPieces) : booksOpening;
  const expectedClosing = opening + produced - cracked - soldPieces - outPieces;
  return { date, opening, booksOpening, startCount, produced, cracked, sales, soldPieces, outflows, outPieces, expectedClosing, count, counts,
    variance: count ? num(count.countedPieces) - expectedClosing : null };
}

// Counts newest first, with the variance that was saved at the time.
export function varianceHistory(data) {
  return [...(data.eggCounts || [])]
    .sort((a, b) => (a.date === b.date ? String(b.savedAt || '').localeCompare(String(a.savedAt || '')) : (a.date < b.date ? 1 : -1)));
}

// Same buyer, item, quantity and date already saved?
export function findDuplicateSale(sales, candidate, ignoreId) {
  const b = norm(candidate.buyer);
  return (sales || []).find((s) =>
    s.id !== ignoreId &&
    s.date === candidate.date &&
    s.item === candidate.item &&
    norm(s.buyer) === b &&
    num(s.quantity) === num(candidate.quantity) &&
    num(s.amount) === num(candidate.amount)
  ) || null;
}

// Delivered orders that have no matching sale logged. These do not take stock
// out, so the farmer is reminded to log the sale.
export function deliveredWithoutSale(data, crateSize = 30) {
  const sales = (data.sales || []).filter((s) => isEggItem(s.item));
  const keys = sales.map((s) => ({ date: s.date, buyer: norm(s.buyer), pieces: salePieces(s, crateSize) }));
  return ((data.eggMarket && data.eggMarket.orders) || [])
    .filter((o) => o.status === 'Fulfilled' && o.fulfilledDate)
    .filter((o) => {
      const p = orderPieces(o, crateSize);
      return !keys.some((k) => k.date === o.fulfilledDate && k.buyer === norm(o.customerName) && k.pieces === p);
    });
}

// Last price per crate / per piece a buyer paid, newest sale first.
export function lastPriceFor(sales, buyer, item) {
  const b = norm(buyer);
  if (!b) return null;
  const hit = [...(sales || [])]
    .filter((s) => norm(s.buyer) === b && s.item === item && num(s.unitPrice) > 0)
    .sort((x, y) => (x.date === y.date ? 0 : (x.date < y.date ? 1 : -1)))[0];
  return hit ? num(hit.unitPrice) : null;
}
