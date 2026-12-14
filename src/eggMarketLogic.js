// Pure egg-market helpers (no React) so the main app can use them without
// loading the whole Egg Market screen.
const emId  = () => `em_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
const emDate = (offset=0) => { const d=new Date(); d.setDate(d.getDate()+offset); return d.toISOString().slice(0,10); };

// ── Daily Log → production ──────────────────────────────────
// Production is NOT typed into Egg Market any more. It is the total eggs
// collected in the Daily Log, summed across LAYER flocks only (broilers are
// excluded), converted to crates.
export function eggProductionFromLog(dailyLog=[], flocks=[], crateSize=30) {
  const layerIds = new Set((flocks||[]).filter(f=>f.type==='layer').map(f=>f.id));
  // Older entries without a flockId belonged to the original layer flock.
  const isLayer = (r) => layerIds.has(r.flockId || 'layers');
  const byDate = {};
  (dailyLog||[]).forEach(r=>{
    if(!r.date || !isLayer(r)) return;
    const eggs = Number(r.eggs)||0;
    const broken = Number(r.eggsCracked)||0;
    if(!eggs && !broken) return;
    const d = byDate[r.date] || (byDate[r.date] = { eggs:0, brokenEggs:0 });
    d.eggs += eggs; d.brokenEggs += broken;
  });
  return Object.keys(byDate).sort().map(date=>({
    id:`log_${date}`, date, source:'log',
    eggs: byDate[date].eggs,
    crates: Math.round((byDate[date].eggs/crateSize)*100)/100,
    brokenEggs: byDate[date].brokenEggs,
  }));
}

// Daily Log wins. Older hand-typed production rows are kept, and still count,
// but only for dates the Daily Log has no eggs for (so nothing is counted twice).
export function mergeProduction(logProd=[], manual=[]) {
  const logDates = new Set(logProd.map(p=>p.date));
  const kept = (manual||[]).map(p=>({...p, source:'manual', superseded: logDates.has(p.date)}));
  return [...logProd, ...kept.filter(p=>!p.superseded)];
}

export const isOpen   = (o) => o.status==='Pending' || o.status==='Partial';
export const reqDateOf = (o) => o.requestedDate || o.createdDate || '';

// ── Orders entered from the main dashboard ───────────────────
// entry: { customerName, qty, unit:'crates'|'eggs', requestedDate, dueDate, pricePerCrate }
// Returns the new eggMarket object (matches/creates the customer by name).
export function addDashboardEggOrder(em, entry, crateSize=30) {
  const base = em || defaultEggMarket();
  const name = (entry.customerName||'').trim();
  let customers = base.customers || [];
  let cust = customers.find(c=>(c.name||'').trim().toLowerCase()===name.toLowerCase());
  if(!cust){
    cust = { id: emId(), name, phone:'', category:'Individual', location:'', notes:'', createdDate: emDate() };
    customers = [...customers, cust];
  }
  const qty = Number(entry.qty)||0;
  const crates = entry.unit==='eggs' ? Math.round((qty/crateSize)*100)/100 : qty;
  const price = Number(entry.pricePerCrate)||0;
  const order = {
    id: emId(), ref:`ORD-${Date.now().toString().slice(-5)}`,
    customerId: cust.id, customerName: cust.name,
    crates, unit: entry.unit==='eggs' ? 'eggs' : 'crates', eggs: entry.unit==='eggs' ? qty : Math.round(crates*crateSize),
    pricePerCrate: price, total: Math.round(crates*price*100)/100,
    status:'Pending', paymentTerm:'Cash on delivery', notes:'',
    requestedDate: entry.requestedDate || emDate(), createdDate: emDate(),
    dueDate: entry.dueDate || entry.requestedDate || emDate(),
    fulfilledDate: null, source:'dashboard',
  };
  return { ...base, customers, orders: [...(base.orders||[]), order] };
}

// A sale to a named buyer should show up in the customer list. Adds the
// customer (matched by name, ignoring case) when it is not there yet.
export function ensureEggCustomer(em, name) {
  const base = em || defaultEggMarket();
  const n = (name||'').trim();
  if(!n) return base;
  if((base.customers||[]).some(c=>(c.name||'').trim().toLowerCase()===n.toLowerCase())) return base;
  const cust = { id: emId(), name:n, phone:'', category:'Individual', location:'', notes:'', createdDate: emDate() };
  return { ...base, customers: [...(base.customers||[]), cust] };
}

export function deliverEggOrder(em, orderId, date) {
  const base = em || defaultEggMarket();
  return { ...base, orders: (base.orders||[]).map(o=>o.id===orderId
    ? { ...o, status:'Fulfilled', fulfilledDate: date || emDate() } : o) };  // status only: Delivered does not change egg stock
}

export const defaultEggMarket = () => ({
  customers: [],
  orders: [],
  production: [],
  settings: {
    farmName: 'AI Farms',
    crateSize: 30,
    currentLayers: 437,
    avgCratesPerDay: 14,
    priceMin: 40,
    priceMax: 45,
    demand3DayMin: 60,
    demand3DayMax: 80,
    lowStockAlertCrates: 5,
    overdueOrderDays: 2,
    maxEggAgeDays: 5,
    creditDueDays: 5,
  }
});

