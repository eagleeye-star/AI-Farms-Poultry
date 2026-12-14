import { useState, useMemo, useCallback } from 'react';
import { ResponsiveContainer, ComposedChart, CartesianGrid, XAxis, YAxis, Tooltip, Line, Legend, Bar } from 'recharts';
import { daysBetween, fmtDate, num, todayISO } from './storage';
import { CreditBadge, LogPaymentModal, PayModeBreakdown, PeriodFilter, calcOwed, calcPayModeTotals, filterByPeriod } from './periodCredit';
import { DayRing, Field, Modal, StatCard, useToastConfirm } from './common';
import { addDaysISO, newId } from './cropHelpers';
import { ReminderForm, RemindersTab } from './remindersSync';


/* ============================================================= */
/* ============================ GOATS ============================ */
/* ============================================================= */

const GOAT_BREEDS = ['West African Dwarf', 'Sahel / Sudan', 'Boer cross', 'Nubian cross', 'Mixed / local', 'Other'];
const GOAT_STATUSES = ['active', 'quarantine', 'sold', 'deceased', 'culled'];
const HEALTH_TYPES = ['Deworming', 'Vaccination', 'FAMACHA', 'BCS', 'Treatment'];
const KID_MORT_CAUSES = ['Stillbirth', 'Crushed by dam', 'Disease', 'Weak birth / chill', 'Predator', 'Unknown', 'Other'];

function ageLabel(dob) {
  if (!dob) return '—';
  const days = daysBetween(dob, todayISO());
  if (days < 0) return '—';
  if (days < 60) return `${days}d`;
  const months = Math.floor(days / 30.44);
  if (months < 24) return `${months}mo`;
  return `${(days / 365.25).toFixed(1)}yr`;
}

function goatAncestors(animals, id, depth, maxDepth, acc) {
  if (!id || depth > maxDepth) return;
  const a = animals.find((x) => x.id === id);
  if (!a) return;
  if (!acc.has(id) || acc.get(id) > depth) acc.set(id, depth);
  if (a.sireId) goatAncestors(animals, a.sireId, depth + 1, maxDepth, acc);
  if (a.damId) goatAncestors(animals, a.damId, depth + 1, maxDepth, acc);
}

/** Traces both pedigrees up to 3 generations and flags shared ancestry.
    'block' = direct parent/offspring or full siblings; 'caution' = half
    siblings or a shared ancestor further back; 'clear' = nothing found in
    the recorded pedigree (which may simply mean the pedigree isn't known). */
function checkInbreeding(animals, doeId, buckId) {
  const doe = animals.find((a) => a.id === doeId);
  const buck = animals.find((a) => a.id === buckId);
  if (!doe || !buck || doeId === buckId) return { level: 'block', reason: 'Same animal or missing record' };
  if (doe.sireId === buckId || doe.damId === buckId || buck.sireId === doeId || buck.damId === doeId) {
    return { level: 'block', reason: 'Direct parent / offspring pair' };
  }
  const sameSire = doe.sireId && buck.sireId && doe.sireId === buck.sireId;
  const sameDam = doe.damId && buck.damId && doe.damId === buck.damId;
  if (sameSire && sameDam) return { level: 'block', reason: 'Full siblings — same sire and dam' };
  if (sameSire || sameDam) return { level: 'caution', reason: 'Half-siblings — share one parent' };
  const doeAnc = new Map();
  goatAncestors(animals, doe.sireId, 1, 3, doeAnc);
  goatAncestors(animals, doe.damId, 1, 3, doeAnc);
  const buckAnc = new Map();
  goatAncestors(animals, buck.sireId, 1, 3, buckAnc);
  goatAncestors(animals, buck.damId, 1, 3, buckAnc);
  for (const [id] of doeAnc) {
    if (buckAnc.has(id)) return { level: 'caution', reason: 'Shared ancestor within 3 generations' };
  }
  if (!doe.sireId && !doe.damId && !buck.sireId && !buck.damId) {
    return { level: 'clear', reason: 'No pedigree on file for either animal yet' };
  }
  return { level: 'clear', reason: 'No shared ancestry found in recorded pedigree' };
}

function inbreedingBadge(level) {
  if (level === 'block') return <span className="tag rust">🔴 Blocked — close relatives</span>;
  if (level === 'caution') return <span className="tag gold">🟡 Caution — related line</span>;
  return <span className="tag green">🟢 Clear</span>;
}

function GoatFinancialsPanel({ sales, revenue, purchaseCost, healthCost, margin, activeAnimals, goatLabel, onAddSale, onDeleteSale, onUpdateSale, onLogPayment, onInvoiceSale }) {
  const [payModal, setPayModal] = useState(null);
  const [period, setPeriod] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const totalOwed = sales.reduce((s, r) => {
    if ((r.paymentStatus || 'paid') === 'credit') s += calcOwed(r, Number(r.price) || 0);
    return s;
  }, 0);

  const sorted = [...sales].sort((a, b) => new Date(b.date) - new Date(a.date));
  const visibleSales = filterByPeriod(sorted, period, customStart, customEnd);
  const periodRevenue = visibleSales.reduce((s, r) => s + (Number(r.price) || 0), 0);

  return (
    <>
      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <StatCard title="Revenue" value={`GH₵ ${num(revenue, 2)}`} tone="green" foot="all time goat sales" />
        <StatCard title="Purchase Cost" value={`GH₵ ${num(purchaseCost, 2)}`} tone="rust" foot="animals bought in" />
        <StatCard title="Health Cost" value={`GH₵ ${num(healthCost, 2)}`} tone="rust" foot="deworm, vax, treatment" />
        <StatCard title="Margin" value={`GH₵ ${num(margin, 2)}`} tone={margin >= 0 ? 'green' : 'rust'} foot="revenue − all cost" />
      </div>

      {/* Payment mode breakdown */}
      {(() => { const pm = calcPayModeTotals(sales, (r) => r.price); return <PayModeBreakdown cash={pm.cash} momo={pm.momo} credit={pm.credit} />; })()}

      {totalOwed > 0 && (
        <div className="alert-banner" style={{ background: 'rgba(192,57,43,0.12)', border: '1px solid rgba(192,57,43,0.3)', borderRadius: 7, padding: '9px 14px', marginBottom: 14, fontSize: 13, color: '#e07070' }}>
          ⚠️ Outstanding credit: <strong>GH₵ {num(totalOwed, 2)}</strong> still owed from goat sales.
        </div>
      )}
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Sales</h3>
        <button className="btn btn-green" onClick={onAddSale} disabled={!activeAnimals.length}>+ Record sale</button>
      </div>
      <PeriodFilter
        period={period} onPeriod={setPeriod}
        customStart={customStart} customEnd={customEnd}
        onCustomStart={setCustomStart} onCustomEnd={setCustomEnd}
      />
      {period !== 'all' && (
        <p style={{ fontSize: 12, color: '#aaa', marginBottom: 10 }}>
          {visibleSales.length} sale(s) · Revenue: <strong style={{ color: 'var(--gold)' }}>GH₵ {num(periodRevenue, 2)}</strong>
        </p>
      )}
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Animal</th><th>Buyer</th><th>Weight (kg)</th><th>Price</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {visibleSales.map((s) => (
              <tr key={s.id}>
                <td className="mono">{fmtDate(s.date)}</td>
                <td>{goatLabel(s.animalId)}</td>
                <td>{s.buyer || '—'}</td>
                <td className="mono">{s.weightKg ? num(s.weightKg, 1) : '—'}</td>
                <td className="mono">GH₵ {num(s.price, 2)}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <CreditBadge sale={s} saleAmount={Number(s.price) || 0} />
                    {(s.paymentStatus || 'paid') === 'paid' && onUpdateSale && (
                      <button className="link-btn" style={{ fontSize: 11, color: '#888' }}
                        onClick={() => onUpdateSale(s.id, { paymentStatus: 'credit' })}>→ Credit</button>
                    )}
                    {(s.paymentStatus || 'paid') === 'credit' && onLogPayment && (
                      <button className="link-btn" style={{ fontSize: 11 }} onClick={() => setPayModal(s)}>Log payment</button>
                    )}
                  </div>
                </td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onInvoiceSale(s, goatLabel(s.animalId))}>Invoice</button>
                    <button className="link-btn rust" onClick={() => onDeleteSale(s.id)}>Delete</button>
                  </span>
                </td>
              </tr>
            ))}
            {visibleSales.length === 0 && <tr><td colSpan={7} className="empty">{sales.length === 0 ? 'No goat sales yet.' : 'No sales in this period.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot" style={{ marginTop: 14 }}>
        Running goat costs (housing, mineral licks, general vet visits) are logged as expenses in
        <strong> Whole Farm → Profit &amp; loss</strong> with enterprise set to "Goats" — they flow into this
        margin automatically. Full CSV export for every goat dataset is in <strong>Whole Farm → Export</strong>.
      </p>
      {payModal && (
        <LogPaymentModal
          sale={payModal}
          saleAmount={Number(payModal.price) || 0}
          buyerName={payModal.buyer}
          onClose={() => setPayModal(null)}
          onLogPayment={(payment, fullyPaid) => {
            onLogPayment(payModal.id, payment);
            if (fullyPaid) onUpdateSale(payModal.id, { paymentStatus: 'paid' });
          }}
          onMarkPaid={() => onUpdateSale(payModal.id, { paymentStatus: 'paid' })}
        />
      )}
    </>
  );
}

export function GoatWorkspace({
  goats, farmProfile, reminders, expenses,
  onAddGoat, onUpdateGoat, onDeleteGoat,
  onAddHeat, onDeleteHeat,
  onAddMating, onDeleteMating,
  onAddKidding, onDeleteKidding,
  onAddKidMortality, onDeleteKidMortality,
  onAddHealth, onDeleteHealth,
  onAddWeight, onDeleteWeight,
  onAddSale, onDeleteSale, onUpdateSale, onLogPayment,
  onAddReminder, onToggleReminder, onDeleteReminder,
  onInvoiceSale,
}) {
  const { showToast, askConfirm } = useToastConfirm();
  const [gtab, setGtab] = useState('dashboard');
  const [modal, setModal] = useState(null);
  const [editingGoat, setEditingGoat] = useState(null);
  const [matingPrefillDoe, setMatingPrefillDoe] = useState(null);
  const [kiddingPrefill, setKiddingPrefill] = useState(null);
  const [mortalityPrefill, setMortalityPrefill] = useState(null);

  // Memoized (not just `|| []`) so hooks further down that depend on these
  // — the reminders list, the explorer's scenario calcs — actually get to
  // skip recomputation instead of seeing a "new" array every render.
  const animals = useMemo(() => goats.animals || [], [goats.animals]);
  const heats = useMemo(() => goats.heats || [], [goats.heats]);
  const matings = useMemo(() => goats.matings || [], [goats.matings]);
  const kiddings = useMemo(() => goats.kiddings || [], [goats.kiddings]);
  const kidMortality = useMemo(() => goats.kidMortality || [], [goats.kidMortality]);
  const health = useMemo(() => goats.health || [], [goats.health]);
  const weights = useMemo(() => goats.weights || [], [goats.weights]);
  const sales = useMemo(() => goats.sales || [], [goats.sales]);

  const activeAnimals = animals.filter((a) => a.status === 'active' || a.status === 'quarantine');
  const does = activeAnimals.filter((a) => a.sex === 'doe');
  const bucks = activeAnimals.filter((a) => a.sex === 'buck');
  const goatLabel = useCallback((id) => { const a = animals.find((x) => x.id === id); return a ? `${a.name || a.tag}${a.tag && a.name ? ` (${a.tag})` : ''}` : '—'; }, [animals]);

  const now = todayISO();

  /* ---- auto reminders: deworm cycle, expected heat, expected kidding ---- */
  const autoItems = useMemo(() => {
    const items = [];
    activeAnimals.forEach((a) => {
      const lastDeworm = [...health].filter((h) => h.animalId === a.id && h.type === 'Deworming')
        .sort((x, y) => new Date(y.date) - new Date(x.date))[0];
      const base = lastDeworm ? lastDeworm.date : (a.acquiredDate || a.dob);
      if (base) {
        const due = addDaysISO(base, 90);
        const daysLeft = daysBetween(now, due);
        if (daysLeft <= 14) items.push({ id: `deworm-${a.id}`, title: `Deworm — ${a.name || a.tag}`, dueDate: due, daysLeft, source: 'goats · deworm cycle' });
      }
      if (a.sex === 'doe') {
        const pregnant = matings.some((m) => m.doeId === a.id && !kiddings.some((k) => k.matingId === m.id) && daysBetween(m.date, now) < 155);
        if (!pregnant) {
          const lastHeat = [...heats].filter((h) => h.doeId === a.id).sort((x, y) => new Date(y.date) - new Date(x.date))[0];
          if (lastHeat) {
            const due = addDaysISO(lastHeat.date, 20);
            const daysLeft = daysBetween(now, due);
            if (daysLeft <= 5) items.push({ id: `heat-${a.id}`, title: `Expect heat — ${a.name || a.tag}`, dueDate: due, daysLeft, source: 'goats · heat cycle (~20d)' });
          }
        }
      }
    });
    matings.forEach((m) => {
      if (!kiddings.some((k) => k.matingId === m.id)) {
        const due = addDaysISO(m.date, 150);
        const daysLeft = daysBetween(now, due);
        if (daysLeft <= 14) items.push({ id: `kid-${m.id}`, title: `Expect kidding — ${goatLabel(m.doeId)}`, dueDate: due, daysLeft, source: 'goats · gestation (~150d)' });
      }
    });
    return items;
  }, [activeAnimals, health, heats, matings, kiddings, now, goatLabel]);

  /* ---- dashboard stats ---- */
  const totalHerd = activeAnimals.length;
  const soldCount = animals.filter((a) => a.status === 'sold').length;
  const deceasedCount = animals.filter((a) => a.status === 'deceased' || a.status === 'culled').length;
  const totalBornLive = kiddings.reduce((s, k) => s + (Number(k.liveKids) || 0), 0);
  const totalStillborn = kiddings.reduce((s, k) => s + (Number(k.stillborn) || 0), 0);
  const kidDeaths = kidMortality.length;
  const kidSurvivalRate = totalBornLive ? Math.round(((totalBornLive - kidDeaths) / totalBornLive) * 1000) / 10 : null;
  const avgKidsPerKidding = kiddings.length ? Math.round((totalBornLive / kiddings.length) * 10) / 10 : null;
  const revenue = sales.reduce((s, r) => s + (Number(r.price) || 0), 0);
  const purchaseCost = animals.filter((a) => a.source === 'Purchased').reduce((s, a) => s + (Number(a.cost) || 0), 0);
  const healthCost = health.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const goatExpenses = (expenses || []).filter((e) => e.scope === 'goats').reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalCost = purchaseCost + healthCost + goatExpenses;
  const margin = revenue - totalCost;
  const blockedCount = matings.filter((m) => m.inbreedingLevel === 'block').length;
  const overdueDeworm = autoItems.filter((i) => i.id.startsWith('deworm-') && i.daysLeft < 0).length;
  const preWeaningDeaths = kidMortality.filter((k) => k.stage === 'pre-weaning').length;
  const postWeaningDeaths = kidMortality.filter((k) => k.stage === 'post-weaning').length;
  const mortByCause = {};
  kidMortality.forEach((k) => { mortByCause[k.cause] = (mortByCause[k.cause] || 0) + 1; });

  const weightChart = useMemo(() => {
    const byMonth = {};
    weights.forEach((w) => {
      const key = (w.date || '').slice(0, 7);
      if (!key) return;
      if (!byMonth[key]) byMonth[key] = { total: 0, n: 0 };
      byMonth[key].total += Number(w.weightKg) || 0;
      byMonth[key].n += 1;
    });
    return Object.entries(byMonth).sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, v]) => ({ month, avgKg: Math.round((v.total / v.n) * 10) / 10 }));
  }, [weights]);

  function submitGoat(entry) {
    if (editingGoat) onUpdateGoat(editingGoat.id, entry); else onAddGoat({ ...entry, id: newId() });
    setModal(null); setEditingGoat(null);
  }

  async function submitMating(entry) {
    const check = checkInbreeding(animals, entry.doeId, entry.buckId);
    if (check.level === 'block' && !(await askConfirm(
      `🔴 ${check.reason}. This pairing is flagged as inbreeding. Proceed anyway? It will be logged as an overridden mating.`
    ))) return;
    if (check.level === 'caution' && !(await askConfirm(
      `🟡 ${check.reason}. Proceed with this pairing?`
    ))) return;
    onAddMating({ ...entry, id: newId(), inbreedingLevel: check.level, overridden: check.level !== 'clear' });
    setModal(null); setMatingPrefillDoe(null);
    showToast(check.level === 'clear' ? 'Mating logged.' : 'Mating logged with a flagged pairing.', check.level === 'block' ? 'rust' : 'green');
  }

  return (
    <>
      <header className="header">
        <div>
          <p className="brand-eyebrow">{farmProfile.farmName || 'My Farm'} · Goats</p>
          <h1 className="brand-title">Goat Herd</h1>
          <p className="brand-sub">{totalHerd} active · {does.length} does · {bucks.length} bucks · {farmProfile.location || 'location not set'}</p>
        </div>
        <div className="day-stamp">
          <DayRing pct={margin >= 0 ? 1 : 0} color={margin >= 0 ? '#7A9A66' : '#C15F41'} />
          <div>
            <div className={`num ${margin >= 0 ? 'pepper' : ''}`}>GH₵ {num(margin, 2)}</div>
            <div className="label">goat margin to date</div>
          </div>
        </div>
      </header>

      <div className="field-seg" style={{ marginBottom: 20 }}>
        <button className={gtab === 'dashboard' ? 'active' : ''} onClick={() => setGtab('dashboard')}>Dashboard</button>
        <button className={gtab === 'herd' ? 'active' : ''} onClick={() => setGtab('herd')}>Herd</button>
        <button className={gtab === 'breeding' ? 'active' : ''} onClick={() => setGtab('breeding')}>Breeding</button>
        <button className={gtab === 'health' ? 'active' : ''} onClick={() => setGtab('health')}>Health</button>
        <button className={gtab === 'growth' ? 'active' : ''} onClick={() => setGtab('growth')}>Growth</button>
        <button className={gtab === 'financials' ? 'active' : ''} onClick={() => setGtab('financials')}>Sales &amp; P&amp;L</button>
        <button className={gtab === 'reminders' ? 'active' : ''} onClick={() => setGtab('reminders')}>Reminders</button>
        <button className={gtab === 'explore' ? 'active' : ''} onClick={() => setGtab('explore')}>Explore Scenarios</button>
      </div>

      {gtab === 'dashboard' && (
        <>
          <div className="grid grid-4">
            <StatCard title="Active Herd" value={num(totalHerd)} tone="green" foot={`${does.length} does · ${bucks.length} bucks`} />
            <StatCard title="Kid Survival Rate" value={kidSurvivalRate != null ? `${kidSurvivalRate}%` : '—'} tone={kidSurvivalRate == null ? undefined : kidSurvivalRate >= 85 ? 'green' : 'gold'} foot={`${kidDeaths} death(s) of ${totalBornLive} born live · ${totalStillborn} stillborn`} />
            <StatCard title="Avg Kids / Kidding" value={avgKidsPerKidding != null ? num(avgKidsPerKidding, 1) : '—'} tone="gold" foot={`${kiddings.length} kidding(s) recorded`} />
            <StatCard title="Sold / Culled" value={`${soldCount} / ${deceasedCount}`} tone="rust" foot="lifetime herd movement" />
          </div>
          <div className="grid grid-4" style={{ marginTop: 14 }}>
            <StatCard title="Revenue" value={`GH₵ ${num(revenue, 2)}`} tone="green" foot="goat sales" />
            <StatCard title="Cost" value={`GH₵ ${num(totalCost, 2)}`} tone="rust" foot="purchase + health + running" />
            <StatCard title="Margin" value={`GH₵ ${num(margin, 2)}`} tone={margin >= 0 ? 'green' : 'rust'} foot={margin >= 0 ? 'in profit' : 'below break-even'} />
            <StatCard title="Matings Flagged" value={num(blockedCount)} tone={blockedCount ? 'rust' : 'green'} foot="blocked for inbreeding risk" />
          </div>

          {(overdueDeworm > 0 || preWeaningDeaths + postWeaningDeaths > 0) && (
            <div className="stale-banner" style={{ marginTop: 18 }}>
              ⚠️ <span>
                {overdueDeworm > 0 && <>{overdueDeworm} animal(s) overdue for deworming. </>}
                {preWeaningDeaths + postWeaningDeaths > 0 && <>{preWeaningDeaths} pre-weaning and {postWeaningDeaths} post-weaning kid death(s) logged — check the Breeding tab for cause patterns.</>}
              </span>
            </div>
          )}

          {Object.keys(mortByCause).length > 0 && (
            <div className="panel" style={{ marginTop: 18 }}>
              <div className="panel-head"><h3>Kid mortality by cause</h3></div>
              <div style={{ padding: '4px 0 10px' }}>
                {Object.entries(mortByCause).sort((a, b) => b[1] - a[1]).map(([cause, n]) => (
                  <div className="kv" key={cause}><span className="k">{cause}</span><span className="v">{n}</span></div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {gtab === 'herd' && (
        <>
          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Herd Registry</h3>
            <button className="btn btn-green" onClick={() => { setEditingGoat(null); setModal('goat'); }}>+ Add goat</button>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Tag / Name</th><th>Sex</th><th>Breed</th><th>Age</th><th>Sire / Dam</th><th>Bloodline</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {animals.map((a) => (
                  <tr key={a.id}>
                    <td>{a.name || a.tag}{a.name && a.tag ? <span className="stat-foot" style={{ margin: 0 }}> {a.tag}</span> : null}</td>
                    <td style={{ textTransform: 'capitalize' }}>{a.sex}</td>
                    <td>{a.breed || '—'}</td>
                    <td className="mono">{ageLabel(a.dob)}</td>
                    <td>{goatLabel(a.sireId)} / {goatLabel(a.damId)}</td>
                    <td>{a.bloodline || '—'}</td>
                    <td><span className={`tag ${a.status === 'active' ? 'green' : a.status === 'quarantine' ? 'gold' : 'rust'}`}>{a.status}</span></td>
                    <td>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button className="link-btn" onClick={() => { setEditingGoat(a); setModal('goat'); }}>Edit</button>
                        <button className="link-btn rust" onClick={async () => { if (await askConfirm(`Delete ${a.name || a.tag}? This does not delete linked breeding/health records.`)) onDeleteGoat(a.id); }}>Delete</button>
                      </span>
                    </td>
                  </tr>
                ))}
                {animals.length === 0 && <tr><td colSpan={8} className="empty">No goats yet — add your first doe or buck.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {gtab === 'breeding' && (
        <>
          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Heat Observations</h3>
            <button className="btn btn-gold" onClick={() => setModal('heat')} disabled={!does.length}>+ Log heat</button>
          </div>
          <div className="table-wrap" style={{ marginBottom: 24 }}>
            <table className="data">
              <thead><tr><th>Date</th><th>Doe</th><th>Intensity</th><th>Next expected</th><th>Notes</th><th></th></tr></thead>
              <tbody>
                {[...heats].sort((a, b) => new Date(b.date) - new Date(a.date)).map((h) => (
                  <tr key={h.id}>
                    <td className="mono">{fmtDate(h.date)}</td>
                    <td>{goatLabel(h.doeId)}</td>
                    <td>{h.intensity || '—'}</td>
                    <td className="mono">{fmtDate(addDaysISO(h.date, 20))}</td>
                    <td>{h.notes || '—'}</td>
                    <td>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button className="link-btn" onClick={() => { setMatingPrefillDoe(h.doeId); setModal('mating'); }}>Log mating</button>
                        <button className="link-btn rust" onClick={() => onDeleteHeat(h.id)}>Delete</button>
                      </span>
                    </td>
                  </tr>
                ))}
                {heats.length === 0 && <tr><td colSpan={6} className="empty">No heat observations logged yet.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Matings</h3>
            <button className="btn btn-gold" onClick={() => setModal('mating')} disabled={!does.length || !bucks.length}>+ Log mating</button>
          </div>
          <div className="table-wrap" style={{ marginBottom: 24 }}>
            <table className="data">
              <thead><tr><th>Date</th><th>Doe × Buck</th><th>Pedigree check</th><th>Expected kidding</th><th></th></tr></thead>
              <tbody>
                {[...matings].sort((a, b) => new Date(b.date) - new Date(a.date)).map((m) => {
                  const kidded = kiddings.find((k) => k.matingId === m.id);
                  const returnedToHeat = heats.some((h) => h.doeId === m.doeId && !kidded && daysBetween(m.date, h.date) >= 16 && daysBetween(m.date, h.date) <= 26);
                  return (
                    <tr key={m.id}>
                      <td className="mono">{fmtDate(m.date)}</td>
                      <td>{goatLabel(m.doeId)} × {goatLabel(m.buckId)}</td>
                      <td>{inbreedingBadge(m.inbreedingLevel || 'clear')}</td>
                      <td className="mono">
                        {fmtDate(addDaysISO(m.date, 150))}
                        {kidded && <span className="tag green" style={{ marginLeft: 6 }}>Kidded</span>}
                        {!kidded && returnedToHeat && <span className="tag rust" style={{ marginLeft: 6 }}>⚠ Returned to heat</span>}
                      </td>
                      <td>
                        <span style={{ display: 'flex', gap: 8 }}>
                          {!kidded && (
                            <button className="link-btn" onClick={() => { setKiddingPrefill({ matingId: m.id, doeId: m.doeId }); setModal('kidding'); }}>Record kidding</button>
                          )}
                          <button className="link-btn rust" onClick={() => onDeleteMating(m.id)}>Delete</button>
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {matings.length === 0 && <tr><td colSpan={5} className="empty">No matings logged yet.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Kiddings</h3>
            <button className="btn btn-green" onClick={() => { setKiddingPrefill(null); setModal('kidding'); }} disabled={!does.length}>+ Record kidding</button>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Date</th><th>Doe</th><th>Live / Stillborn</th><th>Complications</th><th></th></tr></thead>
              <tbody>
                {[...kiddings].sort((a, b) => new Date(b.date) - new Date(a.date)).map((k) => (
                  <tr key={k.id}>
                    <td className="mono">{fmtDate(k.date)}</td>
                    <td>{goatLabel(k.doeId)}</td>
                    <td className="mono">{k.liveKids || 0} / {k.stillborn || 0}</td>
                    <td>{k.complications || '—'}</td>
                    <td>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button className="link-btn rust" onClick={() => { setMortalityPrefill({ kiddingId: k.id, doeId: k.doeId }); setModal('kidmort'); }}>+ Kid death</button>
                        <button className="link-btn rust" onClick={() => onDeleteKidding(k.id)}>Delete</button>
                      </span>
                    </td>
                  </tr>
                ))}
                {kiddings.length === 0 && <tr><td colSpan={5} className="empty">No kiddings recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>

          {kidMortality.length > 0 && (
            <>
              <p className="section-title" style={{ marginTop: 22 }}>Kid Mortality Log</p>
              <div className="table-wrap">
                <table className="data">
                  <thead><tr><th>Date</th><th>Dam</th><th>Cause</th><th>Stage</th><th>Notes</th><th></th></tr></thead>
                  <tbody>
                    {[...kidMortality].sort((a, b) => new Date(b.date) - new Date(a.date)).map((k) => (
                      <tr key={k.id}>
                        <td className="mono">{fmtDate(k.date)}</td>
                        <td>{goatLabel(k.doeId)}</td>
                        <td>{k.cause}</td>
                        <td style={{ textTransform: 'capitalize' }}>{k.stage}</td>
                        <td>{k.notes || '—'}</td>
                        <td><button className="link-btn rust" onClick={() => onDeleteKidMortality(k.id)}>Delete</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {gtab === 'health' && (
        <>
          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Health Log</h3>
            <button className="btn btn-gold" onClick={() => setModal('health')} disabled={!animals.length}>+ Add record</button>
          </div>
          <p className="stat-foot" style={{ marginTop: 0 }}>
            Deworm every ~3 months (parasites, especially barber-pole worm, are the top killer of goats in humid
            climates) and check FAMACHA (eyelid colour) between full dewormings to avoid over-treating and
            building resistance. Vaccinate against PPR annually.
          </p>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Date</th><th>Animal</th><th>Type</th><th>Detail</th><th>Cost</th><th></th></tr></thead>
              <tbody>
                {[...health].sort((a, b) => new Date(b.date) - new Date(a.date)).map((h) => (
                  <tr key={h.id}>
                    <td className="mono">{fmtDate(h.date)}</td>
                    <td>{goatLabel(h.animalId)}</td>
                    <td><span className="tag gold">{h.type}</span></td>
                    <td>
                      {h.type === 'Deworming' && `${h.product || ''} ${h.dosage || ''}`}
                      {h.type === 'Vaccination' && (h.product || 'PPR')}
                      {h.type === 'FAMACHA' && `Score ${h.score}/5`}
                      {h.type === 'BCS' && `Score ${h.score}/5`}
                      {h.type === 'Treatment' && (h.diagnosis || h.notes || '—')}
                    </td>
                    <td className="mono">{h.cost ? `GH₵ ${num(h.cost, 2)}` : '—'}</td>
                    <td><button className="link-btn rust" onClick={() => onDeleteHealth(h.id)}>Delete</button></td>
                  </tr>
                ))}
                {health.length === 0 && <tr><td colSpan={6} className="empty">No health records yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {gtab === 'growth' && (
        <>
          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Weight Tracking</h3>
            <button className="btn btn-gold" onClick={() => setModal('weight')} disabled={!animals.length}>+ Log weight</button>
          </div>
          {weightChart.length > 1 && (
            <div className="panel" style={{ marginBottom: 18 }}>
              <div className="panel-head"><h3>Average herd weight by month</h3></div>
              <div className="chart-card">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={weightChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: '#423827' }} />
                    <YAxis tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                    <Line type="monotone" dataKey="avgKg" name="Avg weight (kg)" stroke="#7A9A66" strokeWidth={2} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Date</th><th>Animal</th><th>Weight (kg)</th><th>Notes</th><th></th></tr></thead>
              <tbody>
                {[...weights].sort((a, b) => new Date(b.date) - new Date(a.date)).map((w) => (
                  <tr key={w.id}>
                    <td className="mono">{fmtDate(w.date)}</td>
                    <td>{goatLabel(w.animalId)}</td>
                    <td className="mono">{num(w.weightKg, 1)}</td>
                    <td>{w.notes || '—'}</td>
                    <td><button className="link-btn rust" onClick={() => onDeleteWeight(w.id)}>Delete</button></td>
                  </tr>
                ))}
                {weights.length === 0 && <tr><td colSpan={5} className="empty">No weight samples yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {gtab === 'financials' && (
        <GoatFinancialsPanel
          sales={sales} revenue={revenue} purchaseCost={purchaseCost} healthCost={healthCost} margin={margin}
          activeAnimals={activeAnimals} goatLabel={goatLabel}
          onAddSale={() => setModal('sale')}
          onDeleteSale={onDeleteSale}
          onUpdateSale={onUpdateSale}
          onLogPayment={onLogPayment}
          onInvoiceSale={onInvoiceSale}
        />
      )}

      {gtab === 'reminders' && (
        <RemindersTab
          reminders={reminders}
          scope="goats"
          autoItems={autoItems}
          onAdd={() => setModal('reminder')}
          onToggle={onToggleReminder}
          onDelete={onDeleteReminder}
          accent="green"
        />
      )}

      {gtab === 'explore' && <GoatExplorer />}

      {modal === 'goat' && (
        <GoatForm
          goat={editingGoat}
          animals={animals}
          onClose={() => { setModal(null); setEditingGoat(null); }}
          onSave={submitGoat}
        />
      )}
      {modal === 'heat' && (
        <HeatForm does={does} onClose={() => setModal(null)} onSave={(e) => { onAddHeat({ ...e, id: newId() }); setModal(null); }} />
      )}
      {modal === 'mating' && (
        <MatingForm does={does} bucks={bucks} defaultDoe={matingPrefillDoe} onClose={() => { setModal(null); setMatingPrefillDoe(null); }} onSave={submitMating} />
      )}
      {modal === 'kidding' && (
        <KiddingForm does={does} prefill={kiddingPrefill} onClose={() => { setModal(null); setKiddingPrefill(null); }}
          onSave={(e) => { onAddKidding({ ...e, id: newId() }); setModal(null); setKiddingPrefill(null); }} />
      )}
      {modal === 'kidmort' && (
        <KidMortalityForm does={does} prefill={mortalityPrefill} onClose={() => { setModal(null); setMortalityPrefill(null); }}
          onSave={(e) => { onAddKidMortality({ ...e, id: newId() }); setModal(null); setMortalityPrefill(null); }} />
      )}
      {modal === 'health' && (
        <GoatHealthForm animals={animals} onClose={() => setModal(null)} onSave={(e) => { onAddHealth({ ...e, id: newId() }); setModal(null); }} />
      )}
      {modal === 'weight' && (
        <GoatWeightForm animals={animals} onClose={() => setModal(null)} onSave={(e) => { onAddWeight({ ...e, id: newId() }); setModal(null); }} />
      )}
      {modal === 'sale' && (
        <GoatSaleForm animals={activeAnimals} onClose={() => setModal(null)} onSave={(e) => { onAddSale({ ...e, id: newId() }); setModal(null); }} />
      )}
      {modal === 'reminder' && (
        <ReminderForm scope="goats" onClose={() => setModal(null)} onSave={(e) => { onAddReminder(e); setModal(null); }} />
      )}
    </>
  );
}

/* ============================================================= */
/* =============== GOAT PROFITABILITY EXPLORER =================== */
/* ============================================================= */

function GoatSlider({ label, value, min, max, step, onChange, suffix = '', hint }) {
  return (
    <div className="field span-2" style={{ marginBottom: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <label>{label}</label>
        <span className="mono" style={{ color: 'var(--gold)', fontWeight: 600, fontSize: 13 }}>{value}{suffix}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} className="goat-range" />
      {hint && <p className="stat-foot" style={{ margin: '2px 0 0' }}>{hint}</p>}
    </div>
  );
}

function GoatToggle({ label, checked, onChange, onLabel = 'ON', offLabel = 'OFF', hint }) {
  return (
    <div className="field span-2" style={{ marginBottom: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label style={{ margin: 0 }}>{label}</label>
        <button type="button" onClick={() => onChange(!checked)}
          className={`goat-toggle-btn${checked ? ' on' : ''}`}>
          {checked ? onLabel : offLabel}
        </button>
      </div>
      {hint && <p className="stat-foot" style={{ margin: '2px 0 0' }}>{hint}</p>}
    </div>
  );
}

function GoatEditableCell({ value, computedValue, overridden, onChange, onReset }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {overridden && (
        <button type="button" onClick={onReset} title={`Reset to modeled value (${computedValue.toFixed(1)})`}
          className="link-btn" style={{ padding: 0, fontSize: 12 }}>↺</button>
      )}
      <input
        type="number" step="0.1" value={Number(value.toFixed(2))}
        onChange={(e) => onChange(e.target.value === '' ? computedValue : Number(e.target.value))}
        className={`goat-edit-cell${overridden ? ' overridden' : ''}`}
      />
    </span>
  );
}

function GoatExplorer() {
  const [initialFemales, setInitialFemales] = useState(5);
  const [initialMales, setInitialMales] = useState(1);

  const [keepAllFemales, setKeepAllFemales] = useState(false);
  const [femaleRetentionPct, setFemaleRetentionPct] = useState(30);
  const [keepAllMales, setKeepAllMales] = useState(false);
  const [maleRetentionPct, setMaleRetentionPct] = useState(0);

  const [kidsPerDoeYear, setKidsPerDoeYear] = useState(1.9);
  const [mortalityPct, setMortalityPct] = useState(6);

  const [doePrice, setDoePrice] = useState(450);
  const [buckPrice, setBuckPrice] = useState(550);
  const [salePrice, setSalePrice] = useState(400);
  const [housingCost, setHousingCost] = useState(4500);

  const [feedAdultMonthly, setFeedAdultMonthly] = useState(15);
  const [feedKidMonthly, setFeedKidMonthly] = useState(6);
  const [healthAdultYearly, setHealthAdultYearly] = useState(70);
  const [healthKidYearly, setHealthKidYearly] = useState(35);

  const [years, setYears] = useState(10);
  const [buckRotationYear, setBuckRotationYear] = useState(3);
  const [rotateBuck, setRotateBuck] = useState(true);

  const [herdOverrides, setHerdOverrides] = useState({});
  const setDoesOverride = (year, value) =>
    setHerdOverrides((prev) => ({ ...prev, [year]: { ...prev[year], does: value } }));
  const setBucksOverride = (year, value) =>
    setHerdOverrides((prev) => ({ ...prev, [year]: { ...prev[year], bucks: value } }));
  const clearOverride = (year, field) =>
    setHerdOverrides((prev) => {
      const next = { ...prev, [year]: { ...prev[year] } };
      delete next[year][field];
      if (Object.keys(next[year]).length === 0) delete next[year];
      return next;
    });

  const [viewYear, setViewYear] = useState(10);

  const femaleRetention = keepAllFemales ? 1 : femaleRetentionPct / 100;
  const maleRetention = keepAllMales ? 1 : maleRetentionPct / 100;
  const mortality = mortalityPct / 100;

  const projection = useMemo(() => {
    const setupCost = doePrice * initialFemales + buckPrice * initialMales + housingCost;
    const rows = [{
      year: 0, label: 'Setup', does: initialFemales, bucks: initialMales,
      kids: 0, sold: 0, revenue: 0, feedCost: 0, healthCost: 0, buckReplaceCost: setupCost,
      totalCost: setupCost, netCashFlow: -setupCost, cumulative: -setupCost,
    }];

    let does = initialFemales;
    let bucks = initialMales;
    let cumulative = -setupCost;

    for (let y = 1; y <= years; y++) {
      const kids = does * kidsPerDoeYear;
      const femaleKids = kids * 0.5;
      const maleKids = kids * 0.5;

      const retainedDoes = femaleKids * femaleRetention;
      const soldDoelings = femaleKids - retainedDoes;
      const retainedBucks = maleKids * maleRetention;
      const soldBucklings = maleKids - retainedBucks;

      const totalSold = soldDoelings + soldBucklings;
      const revenue = totalSold * salePrice;

      const feedCost = feedAdultMonthly * 12 * (does + bucks) + feedKidMonthly * 6 * kids;
      const healthCost = healthAdultYearly * (does + bucks) + healthKidYearly * 0.5 * kids;
      const buckReplaceCost = (rotateBuck && buckRotationYear > 0 && y % buckRotationYear === 0) ? buckPrice : 0;
      const totalCost = feedCost + healthCost + buckReplaceCost;

      const netCashFlow = revenue - totalCost;
      cumulative += netCashFlow;

      const doesEndComputed = does * (1 - mortality) + retainedDoes;
      // A bought replacement buck should actually join the herd count, not
      // just show up as a cost while the buck population keeps decaying —
      // otherwise the model charges you for a buck it never adds back.
      const bucksEndComputed = bucks * (1 - mortality) + retainedBucks + (buckReplaceCost > 0 ? 1 : 0);
      const override = herdOverrides[y] || {};
      const doesEnd = override.does != null ? override.does : doesEndComputed;
      const bucksEnd = override.bucks != null ? override.bucks : bucksEndComputed;

      rows.push({
        year: y, label: `Yr ${y}`, does: doesEnd, bucks: bucksEnd,
        doesComputed: doesEndComputed, bucksComputed: bucksEndComputed,
        doesOverridden: override.does != null, bucksOverridden: override.bucks != null,
        kids, soldDoelings, soldBucklings, sold: totalSold, revenue, feedCost, healthCost, buckReplaceCost,
        totalCost, netCashFlow, cumulative, marginPerGoat: totalSold ? netCashFlow / totalSold : null,
      });

      does = doesEnd;
      bucks = bucksEnd;
    }
    return { rows, setupCost };
  }, [
    initialFemales, initialMales, femaleRetention, maleRetention, kidsPerDoeYear,
    mortality, doePrice, buckPrice, salePrice, housingCost, feedAdultMonthly,
    feedKidMonthly, healthAdultYearly, healthKidYearly, years, rotateBuck, buckRotationYear,
    herdOverrides,
  ]);

  const last = projection.rows[projection.rows.length - 1];
  const breakEvenRow = projection.rows.find((r) => r.year > 0 && r.cumulative >= 0);
  const totalRevenue = projection.rows.reduce((s, r) => s + r.revenue, 0);
  const totalCost = projection.rows.reduce((s, r) => s + r.totalCost, 0);
  const totalSold = projection.rows.reduce((s, r) => s + (r.sold || 0), 0);

  const clampedViewYear = Math.min(Math.max(viewYear, 0), years);
  const viewRow = projection.rows.find((r) => r.year === clampedViewYear) || last;
  const rowsThroughView = projection.rows.filter((r) => r.year <= clampedViewYear);
  const soldThroughView = rowsThroughView.reduce((s, r) => s + (r.sold || 0), 0);
  const revenueThroughView = rowsThroughView.reduce((s, r) => s + r.revenue, 0);
  const costThroughView = rowsThroughView.reduce((s, r) => s + r.totalCost, 0);

  const resetDefaults = () => {
    setInitialFemales(5); setInitialMales(1);
    setKeepAllFemales(false); setFemaleRetentionPct(30);
    setKeepAllMales(false); setMaleRetentionPct(0);
    setKidsPerDoeYear(1.9); setMortalityPct(6);
    setDoePrice(450); setBuckPrice(550); setSalePrice(400); setHousingCost(4500);
    setFeedAdultMonthly(15); setFeedKidMonthly(6); setHealthAdultYearly(70); setHealthKidYearly(35);
    setYears(10); setBuckRotationYear(3); setRotateBuck(true);
    setHerdOverrides({}); setViewYear(10);
  };

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Goat Profitability Explorer</h3>
        <button className="link-btn" onClick={resetDefaults}>Reset to defaults</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 18 }}>
        Every number below is an assumption you can change — herd size, sex mix, what you keep vs sell,
        reproduction, mortality, prices and running costs. The projection recalculates as you move it.
      </p>

      <div className="goat-explorer-grid">
        {/* ---------------- Controls ---------------- */}
        <div className="panel">
          <div className="form-grid">
            <p className="section-title">1 · Starting herd</p>
            <Field label="Females (does) to start with">
              <input type="number" min={1} value={initialFemales} onChange={(e) => setInitialFemales(Number(e.target.value))} />
            </Field>
            <Field label="Males (bucks) to start with">
              <input type="number" min={1} value={initialMales} onChange={(e) => setInitialMales(Number(e.target.value))} />
            </Field>

            <p className="section-title">2 · Keep or sell strategy</p>
            <GoatToggle label="Keep all female kids" checked={keepAllFemales} onChange={setKeepAllFemales}
              onLabel="KEEP ALL" offLabel="PARTIAL"
              hint="On = maximise herd growth, nothing female is sold." />
            {!keepAllFemales && (
              <GoatSlider label="Female kids retained" value={femaleRetentionPct} min={0} max={100} step={5}
                onChange={setFemaleRetentionPct} suffix="%" hint="Rest are sold as young does." />
            )}
            <GoatToggle label="Keep all male kids" checked={keepAllMales} onChange={setKeepAllMales}
              onLabel="KEEP ALL" offLabel="PARTIAL" hint="Off = sell every buckling as meat, the usual approach." />
            {!keepAllMales && (
              <GoatSlider label="Male kids retained" value={maleRetentionPct} min={0} max={100} step={5}
                onChange={setMaleRetentionPct} suffix="%" />
            )}

            <p className="section-title">3 · Reproduction &amp; survival</p>
            <GoatSlider label="Kids weaned per doe / year" value={kidsPerDoeYear} min={0.8} max={3} step={0.1}
              onChange={setKidsPerDoeYear} hint="Kiddings/yr × litter size × survival to weaning, combined." />
            <GoatSlider label="Annual mortality / culling" value={mortalityPct} min={0} max={25} step={1}
              onChange={setMortalityPct} suffix="%" />

            <p className="section-title">4 · Prices (GH₵)</p>
            <Field label="Price per breeding doe"><input type="number" step={10} value={doePrice} onChange={(e) => setDoePrice(Number(e.target.value))} /></Field>
            <Field label="Price per buck"><input type="number" step={10} value={buckPrice} onChange={(e) => setBuckPrice(Number(e.target.value))} /></Field>
            <Field label="Average sale price per goat"><input type="number" step={10} value={salePrice} onChange={(e) => setSalePrice(Number(e.target.value))} /></Field>
            <Field label="Housing / pen setup"><input type="number" step={100} value={housingCost} onChange={(e) => setHousingCost(Number(e.target.value))} /></Field>

            <p className="section-title">5 · Running costs (GH₵)</p>
            <Field label="Feed/mineral — per adult / month"><input type="number" value={feedAdultMonthly} onChange={(e) => setFeedAdultMonthly(Number(e.target.value))} /></Field>
            <Field label="Feed/mineral — per kid / month"><input type="number" value={feedKidMonthly} onChange={(e) => setFeedKidMonthly(Number(e.target.value))} /></Field>
            <Field label="Health — per adult / year"><input type="number" step={5} value={healthAdultYearly} onChange={(e) => setHealthAdultYearly(Number(e.target.value))} /></Field>
            <Field label="Health — per kid / year"><input type="number" step={5} value={healthKidYearly} onChange={(e) => setHealthKidYearly(Number(e.target.value))} /></Field>

            <p className="section-title">6 · Time horizon</p>
            <GoatSlider label="Years to project" value={years} min={1} max={20} step={1} onChange={setYears}
              hint="No cap — push this out as far as you want to see the herd compound." />
            <GoatToggle label="Buck rotation (new bloodline)" checked={rotateBuck} onChange={setRotateBuck}
              hint="Recommended every 2-3 years on a small herd to avoid inbreeding." />
            {rotateBuck && (
              <GoatSlider label="Rotate buck every N years" value={buckRotationYear} min={1} max={10} step={1}
                onChange={setBuckRotationYear} hint="Recurring for the whole projection." />
            )}
          </div>
        </div>

        {/* ---------------- Results ---------------- */}
        <div>
          <div className="grid grid-4" style={{ marginBottom: 18 }}>
            <StatCard title="Setup cost" value={`GH₵ ${num(projection.setupCost, 0)}`} tone="rust" foot="does + bucks + housing" />
            <StatCard title={`Herd after Yr ${years}`} value={`${num(last.does, 1)} does`} tone="gold" foot={`${num(last.bucks, 1)} bucks`} />
            <StatCard title="Total sold" value={num(totalSold, 1)} foot="goats, all years" />
            <StatCard title="Total revenue" value={`GH₵ ${num(totalRevenue, 0)}`} tone="green" />
            <StatCard title="Total cost" value={`GH₵ ${num(totalCost, 0)}`} tone="rust" foot="setup + running" />
            <StatCard title={`Cumulative profit — Yr ${years}`} value={`GH₵ ${num(last.cumulative, 0)}`} tone={last.cumulative >= 0 ? 'green' : 'rust'} />
            <StatCard title="Break-even year" value={breakEvenRow ? `Year ${breakEvenRow.year}` : `> Yr ${years}`} tone={breakEvenRow ? 'green' : 'rust'} />
            <StatCard title={`Yearly profit — Yr ${years}`} value={`GH₵ ${num(last.netCashFlow, 0)}`} tone={last.netCashFlow >= 0 ? 'green' : 'rust'} foot="that year alone" />
          </div>

          {/* ---- Jump-to-year snapshot ---- */}
          <div className="panel" style={{ marginBottom: 18 }}>
            <div className="panel-head" style={{ marginBottom: 12 }}>
              <h3>Snapshot for a specific year</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input type="number" min={0} max={years} value={clampedViewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  style={{ width: 60, textAlign: 'center' }} />
                <input type="range" min={0} max={years} step={1} value={clampedViewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))} className="goat-range" style={{ width: 140 }} />
              </div>
            </div>
            <div className="grid grid-2">
              <div>
                <p className="section-title">Year {clampedViewYear} only {clampedViewYear === 0 && '(setup)'}</p>
                <div className="kv"><span className="k">Kids weaned</span><span className="v">{viewRow.kids ? num(viewRow.kids, 1) : '—'}</span></div>
                <div className="kv"><span className="k">Goats sold</span><span className="v">{viewRow.sold ? num(viewRow.sold, 1) : '—'}</span></div>
                <div className="kv"><span className="k">Revenue</span><span className="v">GH₵ {num(viewRow.revenue, 0)}</span></div>
                <div className="kv"><span className="k">Total cost</span><span className="v">GH₵ {num(viewRow.totalCost, 0)}</span></div>
                <div className="kv"><span className="k">Net cash flow</span>
                  <span className="v" style={{ color: viewRow.netCashFlow >= 0 ? 'var(--green)' : 'var(--rust)', fontWeight: 600 }}>GH₵ {num(viewRow.netCashFlow, 0)}</span>
                </div>
              </div>
              <div>
                <p className="section-title">Cumulative through Year {clampedViewYear}</p>
                <div className="kv"><span className="k">Herd on hand</span><span className="v">{num(viewRow.does, 1)} does · {num(viewRow.bucks, 1)} bucks</span></div>
                <div className="kv"><span className="k">Total goats sold</span><span className="v">{num(soldThroughView, 1)}</span></div>
                <div className="kv"><span className="k">Total revenue</span><span className="v">GH₵ {num(revenueThroughView, 0)}</span></div>
                <div className="kv"><span className="k">Total cost</span><span className="v">GH₵ {num(costThroughView, 0)}</span></div>
                <div className="kv"><span className="k">Cumulative profit</span>
                  <span className="v" style={{ color: viewRow.cumulative >= 0 ? 'var(--green)' : 'var(--rust)', fontWeight: 600 }}>GH₵ {num(viewRow.cumulative, 0)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ---- Chart ---- */}
          <div className="panel" style={{ marginBottom: 18 }}>
            <div className="panel-head"><h3>Yearly profit vs cumulative profit</h3></div>
            <p className="stat-foot" style={{ marginTop: 0 }}>
              Bars = that year's revenue and cost. Gold line = cumulative profit. Blue line = that year's
              net profit alone — watch it climb as the herd compounds past break-even.
            </p>
            <div className="chart-card">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={projection.rows} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#423827' }} />
                  <YAxis tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }}
                    formatter={(v, name) => [`GH₵ ${num(v, 0)}`, name]} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                  <Bar dataKey="revenue" name="Revenue" fill="#7A9A66" barSize={14} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="totalCost" name="Cost" fill="#C15F41" barSize={14} radius={[3, 3, 0, 0]} />
                  <Line dataKey="netCashFlow" name="Yearly net profit" stroke="#5B9BD9" strokeWidth={2} dot={{ r: 2.5 }} />
                  <Line dataKey="cumulative" name="Cumulative profit" stroke="#D4A537" strokeWidth={2.5} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ---- Table ---- */}
          <div className="table-wrap">
            <p className="stat-foot" style={{ margin: '0 0 8px' }}>
              <strong style={{ color: 'var(--gold)' }}>Does and Bucks are editable</strong> — type your actual
              headcount for any year and every later year recalculates from that real number instead of the model.
            </p>
            <table className="data">
              <thead>
                <tr>
                  <th>Year</th><th>Does</th><th>Bucks</th><th>Kids</th><th>Sold</th>
                  <th>Revenue</th><th>Cost</th><th>Net cash flow</th><th>Cumulative</th>
                </tr>
              </thead>
              <tbody>
                {projection.rows.map((r) => (
                  <tr key={r.year}>
                    <td>{r.label}</td>
                    <td className="mono">
                      {r.year === 0 ? num(r.does, 1) : (
                        <GoatEditableCell value={r.does} computedValue={r.doesComputed} overridden={r.doesOverridden}
                          onChange={(v) => setDoesOverride(r.year, v)} onReset={() => clearOverride(r.year, 'does')} />
                      )}
                    </td>
                    <td className="mono">
                      {r.year === 0 ? num(r.bucks, 1) : (
                        <GoatEditableCell value={r.bucks} computedValue={r.bucksComputed} overridden={r.bucksOverridden}
                          onChange={(v) => setBucksOverride(r.year, v)} onReset={() => clearOverride(r.year, 'bucks')} />
                      )}
                    </td>
                    <td className="mono">{r.kids ? num(r.kids, 1) : '—'}</td>
                    <td className="mono">{r.sold ? num(r.sold, 1) : '—'}</td>
                    <td className="mono">GH₵ {num(r.revenue, 0)}</td>
                    <td className="mono">GH₵ {num(r.totalCost, 0)}</td>
                    <td className="mono" style={{ color: r.netCashFlow >= 0 ? 'var(--green)' : 'var(--rust)' }}>GH₵ {num(r.netCashFlow, 0)}</td>
                    <td className="mono" style={{ color: r.cumulative >= 0 ? 'var(--green)' : 'var(--rust)', fontWeight: 600 }}>GH₵ {num(r.cumulative, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="stat-foot" style={{ marginTop: 14 }}>
            Modeled averages — actual births and sales land on whole animals. Feed assumes browse is
            mostly free; the feed figures cover mineral licks and dry-season supplement only.
          </p>
        </div>
      </div>
    </>
  );
}

function GoatForm({ goat, animals, onClose, onSave }) {
  const [f, setF] = useState({
    tag: goat?.tag || '', name: goat?.name || '', sex: goat?.sex || 'doe', breed: goat?.breed || GOAT_BREEDS[0],
    dob: goat?.dob || '', source: goat?.source || 'Born on farm', acquiredDate: goat?.acquiredDate || todayISO(),
    cost: goat?.cost ?? '', sireId: goat?.sireId || '', damId: goat?.damId || '',
    bloodline: goat?.bloodline || '', status: goat?.status || 'active', notes: goat?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const possibleSires = animals.filter((a) => a.sex === 'buck' && a.id !== goat?.id);
  const possibleDams = animals.filter((a) => a.sex === 'doe' && a.id !== goat?.id);
  function submit() {
    if (!f.tag && !f.name) return;
    onSave({
      ...f, cost: f.cost === '' ? null : Number(f.cost),
      sireId: f.sireId || null, damId: f.damId || null,
    });
  }
  return (
    <Modal title={goat ? 'Edit goat' : 'Add goat'} sub="Tag or name, sex, and pedigree — pedigree powers the inbreeding check." onClose={onClose}>
      <div className="form-grid">
        <Field label="Tag / ID"><input value={f.tag} onChange={set('tag')} placeholder="e.g. G-014" /></Field>
        <Field label="Name"><input value={f.name} onChange={set('name')} /></Field>
        <Field label="Sex">
          <select value={f.sex} onChange={set('sex')}><option value="doe">Doe (female)</option><option value="buck">Buck (male)</option><option value="wether">Wether (castrated)</option></select>
        </Field>
        <Field label="Breed">
          <select value={f.breed} onChange={set('breed')}>{GOAT_BREEDS.map((b) => <option key={b}>{b}</option>)}</select>
        </Field>
        <Field label="Date of birth"><input type="date" value={f.dob} onChange={set('dob')} /></Field>
        <Field label="Source">
          <select value={f.source} onChange={set('source')}><option>Born on farm</option><option>Purchased</option></select>
        </Field>
        <Field label="Acquired / born date"><input type="date" value={f.acquiredDate} onChange={set('acquiredDate')} /></Field>
        {f.source === 'Purchased' && <Field label="Purchase cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} /></Field>}
        <Field label="Sire (buck)">
          <select value={f.sireId} onChange={set('sireId')}>
            <option value="">Unknown / none</option>
            {possibleSires.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}
          </select>
        </Field>
        <Field label="Dam (doe)">
          <select value={f.damId} onChange={set('damId')}>
            <option value="">Unknown / none</option>
            {possibleDams.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}
          </select>
        </Field>
        <Field label="Bloodline / group"><input value={f.bloodline} onChange={set('bloodline')} placeholder="e.g. Founding stock A" /></Field>
        <Field label="Status">
          <select value={f.status} onChange={set('status')}>{GOAT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save goat</button>
      </div>
    </Modal>
  );
}

function HeatForm({ does, onClose, onSave }) {
  const [f, setF] = useState({ doeId: does[0]?.id || '', date: todayISO(), intensity: 'Normal', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() { if (!f.doeId) return; onSave(f); }
  return (
    <Modal title="Log heat observation" sub="Tail wagging, mounting behaviour, swelling/reddening, bleating, reduced appetite." onClose={onClose}>
      <div className="form-grid">
        <Field label="Doe"><select value={f.doeId} onChange={set('doeId')}>{does.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Intensity">
          <select value={f.intensity} onChange={set('intensity')}><option>Low</option><option>Normal</option><option>Strong</option></select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

function MatingForm({ does, bucks, defaultDoe, onClose, onSave }) {
  const [f, setF] = useState({ doeId: defaultDoe || does[0]?.id || '', buckId: bucks[0]?.id || '', date: todayISO(), notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() { if (!f.doeId || !f.buckId) return; onSave(f); }
  return (
    <Modal title="Log mating" sub="Checked against recorded pedigree for inbreeding risk before it saves." onClose={onClose}>
      <div className="form-grid">
        <Field label="Doe"><select value={f.doeId} onChange={set('doeId')}>{does.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Buck"><select value={f.buckId} onChange={set('buckId')}>{bucks.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save mating</button>
      </div>
    </Modal>
  );
}

function KiddingForm({ does, prefill, onClose, onSave }) {
  const [f, setF] = useState({
    matingId: prefill?.matingId || null, doeId: prefill?.doeId || does[0]?.id || '', date: todayISO(),
    liveKids: '', stillborn: '', males: '', females: '', avgBirthWeightKg: '', complications: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.doeId) return;
    onSave({
      ...f, liveKids: Number(f.liveKids) || 0, stillborn: Number(f.stillborn) || 0,
      males: Number(f.males) || 0, females: Number(f.females) || 0,
      avgBirthWeightKg: f.avgBirthWeightKg === '' ? null : Number(f.avgBirthWeightKg),
    });
  }
  return (
    <Modal title="Record kidding" sub="Gestation is ~150 days from mating." onClose={onClose}>
      <div className="form-grid">
        <Field label="Doe"><select value={f.doeId} onChange={set('doeId')}>{does.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Live kids"><input type="number" value={f.liveKids} onChange={set('liveKids')} /></Field>
        <Field label="Stillborn"><input type="number" value={f.stillborn} onChange={set('stillborn')} /></Field>
        <Field label="Males"><input type="number" value={f.males} onChange={set('males')} /></Field>
        <Field label="Females"><input type="number" value={f.females} onChange={set('females')} /></Field>
        <Field label="Avg birth weight (kg)"><input type="number" step="0.1" value={f.avgBirthWeightKg} onChange={set('avgBirthWeightKg')} /></Field>
        <Field label="Complications"><input value={f.complications} onChange={set('complications')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save kidding</button>
      </div>
    </Modal>
  );
}

function KidMortalityForm({ does, prefill, onClose, onSave }) {
  const [f, setF] = useState({
    kiddingId: prefill?.kiddingId || null, doeId: prefill?.doeId || does[0]?.id || '',
    date: todayISO(), cause: KID_MORT_CAUSES[0], stage: 'pre-weaning', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() { if (!f.doeId) return; onSave(f); }
  return (
    <Modal title="Log kid death" sub="Cause and stage help you see where to intervene — bedding, supervision, or the dam herself." onClose={onClose}>
      <div className="form-grid">
        <Field label="Dam"><select value={f.doeId} onChange={set('doeId')}>{does.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Cause"><select value={f.cause} onChange={set('cause')}>{KID_MORT_CAUSES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Stage">
          <select value={f.stage} onChange={set('stage')}><option value="pre-weaning">Pre-weaning</option><option value="post-weaning">Post-weaning</option></select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

function GoatHealthForm({ animals, onClose, onSave }) {
  const [f, setF] = useState({
    animalId: animals[0]?.id || '', date: todayISO(), type: 'Deworming', product: '', dosage: '',
    score: '3', diagnosis: '', cost: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.animalId) return;
    onSave({ ...f, cost: f.cost === '' ? null : Number(f.cost), score: (f.type === 'FAMACHA' || f.type === 'BCS') ? Number(f.score) : null });
  }
  return (
    <Modal title="Add health record" onClose={onClose}>
      <div className="form-grid">
        <Field label="Animal"><select value={f.animalId} onChange={set('animalId')}>{animals.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Type"><select value={f.type} onChange={set('type')}>{HEALTH_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        {(f.type === 'Deworming' || f.type === 'Vaccination') && (
          <>
            <Field label={f.type === 'Deworming' ? 'Dewormer product' : 'Vaccine (e.g. PPR)'}><input value={f.product} onChange={set('product')} /></Field>
            {f.type === 'Deworming' && <Field label="Dosage"><input value={f.dosage} onChange={set('dosage')} /></Field>}
          </>
        )}
        {(f.type === 'FAMACHA' || f.type === 'BCS') && (
          <Field label={f.type === 'FAMACHA' ? 'FAMACHA score (1 red = healthy, 5 white = severe anaemia)' : 'Body Condition Score (1 thin – 5 fat, 3 ideal)'}>
            <select value={f.score} onChange={set('score')}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </Field>
        )}
        {f.type === 'Treatment' && <Field label="Diagnosis / treatment" span2><input value={f.diagnosis} onChange={set('diagnosis')} /></Field>}
        <Field label="Cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save record</button>
      </div>
    </Modal>
  );
}

function GoatWeightForm({ animals, onClose, onSave }) {
  const [f, setF] = useState({ animalId: animals[0]?.id || '', date: todayISO(), weightKg: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() { if (!f.animalId || f.weightKg === '') return; onSave({ ...f, weightKg: Number(f.weightKg) }); }
  return (
    <Modal title="Log weight" onClose={onClose}>
      <div className="form-grid">
        <Field label="Animal"><select value={f.animalId} onChange={set('animalId')}>{animals.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Weight (kg)"><input type="number" step="0.1" value={f.weightKg} onChange={set('weightKg')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

function GoatSaleForm({ animals, onClose, onSave }) {
  const [f, setF] = useState({ animalId: animals[0]?.id || '', date: todayISO(), buyer: '', weightKg: '', price: '', notes: '', cashAmount: '', momoAmount: '', creditAmount: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const price = Number(f.price) || 0;
  const splitTotal = (Number(f.cashAmount) || 0) + (Number(f.momoAmount) || 0) + (Number(f.creditAmount) || 0);
  const splitOk = splitTotal === 0 || Math.abs(splitTotal - price) < 0.01;
  const hasCreditSplit = (Number(f.creditAmount) || 0) > 0;
  function submit() {
    if (!f.animalId || f.price === '') return;
    const cash = Number(f.cashAmount) || 0;
    const momo = Number(f.momoAmount) || 0;
    const credit = Number(f.creditAmount) || 0;
    const hasAnySplit = cash + momo + credit > 0;
    onSave({
      ...f, weightKg: f.weightKg === '' ? null : Number(f.weightKg), price,
      cashAmount: hasAnySplit ? cash : price,
      momoAmount: hasAnySplit ? momo : 0,
      creditAmount: hasAnySplit ? credit : 0,
      paymentStatus: hasCreditSplit ? 'credit' : 'paid',
      payments: [],
    });
  }
  return (
    <Modal title="Record goat sale" sub="Ghana goat prices spike around Christmas, Easter, funerals, and Eid — this builds your own seasonal price history." onClose={onClose}>
      <div className="form-grid">
        <Field label="Animal"><select value={f.animalId} onChange={set('animalId')}>{animals.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Buyer"><input value={f.buyer} onChange={set('buyer')} /></Field>
        <Field label="Weight (kg)"><input type="number" step="0.1" value={f.weightKg} onChange={set('weightKg')} /></Field>
        <Field label="Price (GH₵)"><input type="number" step="0.01" value={f.price} onChange={set('price')} /></Field>
      </div>
      {/* Payment mode split */}
      <div style={{ margin: '10px 0 4px', fontSize: 12, color: '#aaa', fontWeight: 600 }}>
        💰 How was it paid? <span style={{ color: '#666', fontWeight: 400 }}>(split across modes — leave blank if all cash)</span>
      </div>
      <div className="form-grid">
        <Field label="💵 Cash (GH₵)"><input type="number" step="0.01" min="0" value={f.cashAmount} onChange={set('cashAmount')} placeholder="0.00" /></Field>
        <Field label="📱 MoMo (GH₵)"><input type="number" step="0.01" min="0" value={f.momoAmount} onChange={set('momoAmount')} placeholder="0.00" /></Field>
        <Field label="📋 Credit (GH₵)"><input type="number" step="0.01" min="0" value={f.creditAmount} onChange={set('creditAmount')} placeholder="0.00" /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {splitTotal > 0 && !splitOk && (
        <p style={{ color: '#e05c5c', fontSize: 12, margin: '4px 0 8px' }}>
          ⚠️ Split total GH₵ {num(splitTotal, 2)} ≠ price GH₵ {num(price, 2)}
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit} disabled={splitTotal > 0 && !splitOk}>Save sale</button>
      </div>
    </Modal>
  );
}
