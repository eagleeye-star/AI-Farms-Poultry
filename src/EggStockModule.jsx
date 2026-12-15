import React, { useMemo, useState } from 'react';
import { buildFarmEggLedger, countTiming, eggDayView, expectedStockAt, fmtPieces, splitPieces, toPieces, varianceHistory,
  OUTFLOW_REASONS, DEFAULT_MAX_EGG_AGE, salePieces } from './eggStock';
import { creditInfo, owedByBuyer, DEFAULT_CREDIT_DAYS } from './creditLogic';
import { fmtDate, num, todayISO } from './modules/storage';
import { newId } from './modules/cropHelpers';
import { Field, Modal } from './modules/common';
import { LogPaymentModal } from './modules/periodCredit';
import { SaleForm } from './modules/sales';
import { ensureEggCustomer } from './eggMarketLogic';

const VARIANCE_REASONS = [
  'Sale not recorded', 'Broken, not recorded', 'Given out, not recorded',
  'Counting mistake', 'Eggs found', 'Unknown, will check', 'Other',
];
const isEggItem = (i) => i === 'Eggs (crates)' || i === 'Eggs (pieces)';
const gh = (n) => `GH₵ ${num(n, 2)}`;
const timeOf = (iso) => { try { return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
const addDays = (iso, n) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);

const box = { background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border, #333)', borderRadius: 10, padding: '12px 14px' };
const tile = (label, value, color, sub) => (
  <div style={{ ...box, flex: 1, minWidth: 130 }}>
    <div style={{ fontSize: 11, color: '#888', marginBottom: 3 }}>{label}</div>
    <div style={{ fontWeight: 700, fontSize: 17, color: color || 'inherit' }}>{value}</div>
    {sub && <div style={{ fontSize: 11, color: '#777', marginTop: 2 }}>{sub}</div>}
  </div>
);

export default function EggStockModule({ data, crateSize = 30, settings = {}, onUpdate, initialTab = 'today' }) {
  const [tab, setTab] = useState(initialTab);
  const [date, setDate] = useState(todayISO());
  const [saleOpen, setSaleOpen] = useState(false);
  const [payFor, setPayFor] = useState(null);
  const today = todayISO();
  const maxAge = Number(settings.maxEggAgeDays) > 0 ? Number(settings.maxEggAgeDays) : DEFAULT_MAX_EGG_AGE;
  const creditDays = Number(settings.creditDueDays) > 0 ? Number(settings.creditDueDays) : DEFAULT_CREDIT_DAYS;

  const ledger = useMemo(() => buildFarmEggLedger(data, crateSize, { today, maxAge }), [data, crateSize, today, maxAge]);
  const day = useMemo(() => eggDayView(data, date, crateSize), [data, date, crateSize]);
  const staff = useMemo(() => (data.staff || []).filter((s) => (s.status || 'active') === 'active'), [data.staff]);
  const layerFlock = (data.flocks || []).find((f) => f.type === 'layer') || (data.flocks || [])[0];

  const phoneOf = (name) => {
    const n = (name || '').trim().toLowerCase();
    const c = ((data.eggMarket && data.eggMarket.customers) || []).find((x) => (x.name || '').trim().toLowerCase() === n && x.phone);
    if (c) return c.phone;
    const b = (data.buyers || []).find((x) => (x.name || '').trim().toLowerCase() === n && x.phone);
    return b ? b.phone : '';
  };

  const TABS = [['today', '📅 Today'], ['count', '🔢 Count'], ['out', '📤 Eggs out'], ['owed', '💸 Who owes me'], ['history', '📈 History']];

  function addRecord(key, rec) { onUpdate((d) => ({ ...d, [key]: [...(d[key] || []), rec] })); }
  /** Switch an existing count between Start of day and End of day; its gap is recomputed against the books. */
  function retimeCount(id, timing) {
    onUpdate((d) => {
      const rec = (d.eggCounts || []).find((c) => c.id === id);
      if (!rec) return d;
      const rest = { ...d, eggCounts: (d.eggCounts || []).filter((c) => c.id !== id) };
      const expected = expectedStockAt(rest, rec.date, crateSize, timing);
      const variance = Number(rec.countedPieces || 0) - expected;
      return { ...d, eggCounts: d.eggCounts.map((c) => (c.id === id ? { ...c, timing, expectedPieces: expected, variance } : c)) };
    });
  }
  function removeRecord(key, id) { onUpdate((d) => ({ ...d, [key]: (d[key] || []).filter((r) => r.id !== id) })); }
  function saveRule(k, v) {
    onUpdate((d) => ({ ...d, eggMarket: { ...(d.eggMarket || { customers: [], orders: [], production: [] }),
      settings: { ...((d.eggMarket && d.eggMarket.settings) || {}), [k]: v } } }));
  }
  function logPayment(saleId, payment, fullyPaid) {
    onUpdate((d) => ({ ...d, sales: (d.sales || []).map((r) => (r.id !== saleId ? r : {
      ...r, payments: [...(r.payments || []), payment], ...(fullyPaid ? { paymentStatus: 'paid' } : {}),
    })) }));
  }

  return (
    <div style={{ paddingBottom: 32 }}>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--gold, #D4A537)' }}>📦 Egg Stock</div>
        <div style={{ fontSize: 13, color: '#888' }}>Every egg counted: made, sold, lost and counted at night.</div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        {tile('Stock now', fmtPieces(ledger.stock, crateSize), ledger.stock < 0 ? '#e05c5c' : undefined, `${num(ledger.stock)} eggs`)}
        {tile('Oldest eggs', ledger.aging.lots.length ? `${ledger.aging.oldestAge} days` : '—',
          ledger.aging.oldPieces > 0 ? '#e0a23c' : undefined,
          ledger.aging.oldPieces > 0 ? `${fmtPieces(ledger.aging.oldPieces, crateSize)} past ${maxAge} days` : `limit ${maxAge} days`)}
      </div>

      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 16, borderBottom: '1px solid var(--border, #333)' }}>
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} style={{
            padding: '8px 12px', borderRadius: '6px 6px 0 0', border: '1px solid var(--border, #333)',
            background: tab === k ? 'var(--card-bg, rgba(255,255,255,0.06))' : 'transparent',
            color: tab === k ? 'var(--gold, #D4A537)' : '#999', fontWeight: tab === k ? 700 : 400, fontSize: 13, cursor: 'pointer', marginBottom: -1,
          }}>{l}</button>
        ))}
      </div>

      {tab === 'today' && (
        <TodayTab day={day} date={date} setDate={setDate} today={today} crateSize={crateSize} ledger={ledger}
          maxAge={maxAge} creditDays={creditDays} onCount={() => setTab('count')} onSale={() => setSaleOpen(true)}
          onOut={() => setTab('out')} saveRule={saveRule} />
      )}
      {tab === 'count' && (
        <CountTab data={data} date={date} setDate={setDate} crateSize={crateSize} staff={staff}
          onSave={(rec) => addRecord('eggCounts', rec)} onDeleteLast={(id) => removeRecord('eggCounts', id)} onRetime={retimeCount} />
      )}
      {tab === 'out' && (
        <OutTab data={data} crateSize={crateSize} staff={staff} today={today}
          onAdd={(rec) => addRecord('eggOutflows', rec)} onDelete={(id) => removeRecord('eggOutflows', id)} />
      )}
      {tab === 'owed' && (
        <OwedTab sales={data.sales || []} today={today} creditDays={creditDays} phoneOf={phoneOf} onPay={setPayFor} />
      )}
      {tab === 'history' && <HistoryTab data={data} crateSize={crateSize} />}

      {saleOpen && layerFlock && (
        <SaleForm flock={layerFlock} onClose={() => setSaleOpen(false)}
          onSave={(entry) => {
            onUpdate((d) => ({
              ...d,
              eggMarket: isEggItem(entry.item) ? ensureEggCustomer(d.eggMarket, entry.buyer) : d.eggMarket,
              sales: [...(d.sales || []), { ...entry, flockId: layerFlock.id, paymentStatus: entry.paymentStatus || 'paid', payments: entry.payments || [] }],
            }));
            setSaleOpen(false);
          }} />
      )}
      {payFor && (
        <LogPaymentModal sale={payFor.sale} saleAmount={payFor.orig} buyerName={payFor.sale.buyer}
          onClose={() => setPayFor(null)}
          onLogPayment={(payment, fullyPaid) => logPayment(payFor.sale.id, payment, fullyPaid)}
          onMarkPaid={() => onUpdate((d) => ({ ...d, sales: (d.sales || []).map((r) => (r.id === payFor.sale.id ? { ...r, paymentStatus: 'paid' } : r)) }))} />
      )}
    </div>
  );
}

/* ───────────── TODAY ───────────── */
function TodayTab({ day, date, setDate, today, crateSize, ledger, maxAge, creditDays, onCount, onSale, onOut, saveRule }) {
  const eggSales = day.sales;
  const cnt = day.count;
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn" onClick={() => setDate(addDays(date, -1))}>←</button>
        <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ width: 150 }} />
        <button className="btn" onClick={() => setDate(addDays(date, 1))} disabled={date >= today}>→</button>
        {date !== today && <button className="btn" onClick={() => setDate(today)}>Today</button>}
        <span style={{ flex: 1 }} />
        <button className="btn btn-gold" onClick={onSale}>+ Log sale</button>
        <button className="btn" onClick={onOut}>+ Eggs out</button>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {tile('Opening', fmtPieces(day.opening, crateSize), undefined, day.startCount ? `start-of-day count, ${day.startCount.countedBy || 'someone'} ${timeOf(day.startCount.savedAt)}` : 'from last count or books')}
        {tile('+ Produced', fmtPieces(day.produced - day.cracked, crateSize), '#6abf6a', day.cracked ? `${num(day.produced)} laid, ${num(day.cracked)} cracked` : 'from the Daily Log')}
        {tile('Expected closing', fmtPieces(day.expectedClosing, crateSize), undefined, `${num(day.expectedClosing)} eggs after sales and eggs out`)}
        {cnt
          ? tile('Counted', fmtPieces(cnt.countedPieces, crateSize),
              day.variance === 0 ? '#6abf6a' : '#e0a23c',
              `${cnt.countedBy || 'Someone'} at ${timeOf(cnt.savedAt)}`)
          : tile('End-of-day count', 'Not yet', '#888', 'optional check at night')}
      </div>

      {cnt && (
        <div style={{ ...box, borderColor: day.variance === 0 ? '#6abf6a66' : '#e0a23c66' }}>
          {day.variance === 0
            ? '✓ The count matches the books.'
            : <>Variance: <strong style={{ color: '#e0a23c' }}>{day.variance > 0 ? '+' : ''}{fmtPieces(day.variance, crateSize)}</strong> ({day.variance > 0 ? 'more' : 'fewer'} than expected). Reason: {cnt.reason || '—'}{cnt.note ? `, ${cnt.note}` : ''}</>}
        </div>
      )}
      {!cnt && <button className="btn btn-gold" onClick={onCount}>{day.startCount ? 'Do the end-of-day count' : 'Do the count'} for {fmtDate(date)}</button>}

      <div className="card" style={{ margin: 0 }}>
        <div className="card-title">Where the eggs went on {fmtDate(date)}</div>
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>What</th><th>Who</th><th>Eggs</th><th>Price</th><th>Money</th></tr></thead>
            <tbody>
              {eggSales.map((s) => {
                const ci = creditInfo(s, today, creditDays);
                return (
                  <tr key={s.id}>
                    <td>Sale</td><td>{s.buyer || '—'}</td>
                    <td className="mono">{fmtPieces(salePieces(s, crateSize), crateSize)}</td>
                    <td className="mono">{s.unitPrice != null ? gh(s.unitPrice) : '—'}</td>
                    <td className="mono">{gh(s.amount)}{ci.owed > 0 && <span style={{ color: ci.overdue ? '#e05c5c' : '#e0a23c' }}> (owes {gh(ci.owed)})</span>}</td>
                  </tr>
                );
              })}
              {day.outflows.map((o) => (
                <tr key={o.id}><td>{o.reason}</td><td>{o.recordedBy || '—'}</td><td className="mono">{fmtPieces(o.pieces, crateSize)}</td><td>—</td><td>{o.note || ''}</td></tr>
              ))}
              {day.cracked > 0 && (
                <tr><td>Cracked (Daily Log)</td><td>—</td><td className="mono">{fmtPieces(day.cracked, crateSize)}</td><td>—</td><td></td></tr>
              )}
              {!eggSales.length && !day.outflows.length && !day.cracked && (
                <tr><td colSpan={5} className="empty">Nothing left the store on this day.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {ledger.aging.lots.length > 0 && (
        <div className="card" style={{ margin: 0 }}>
          <div className="card-title">How old are the eggs in store?</div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Laid on</th><th>Left</th><th>Age</th><th></th></tr></thead>
              <tbody>
                {ledger.aging.lots.map((l, i) => (
                  <tr key={i}>
                    <td>{fmtDate(l.date)}</td><td className="mono">{fmtPieces(l.pieces, crateSize)}</td>
                    <td className="mono">{l.age} day{l.age === 1 ? '' : 's'}</td>
                    <td style={{ color: '#e0a23c' }}>{l.age > maxAge ? 'Too old, sell first' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 11, color: '#777', margin: '8px 0 0' }}>Oldest eggs are treated as sold first.</p>
        </div>
      )}

      <div className="card" style={{ margin: 0 }}>
        <div className="card-title">Rules</div>
        <div className="form-grid">
          <Field label="Eggs may stay in store (days)">
            <input type="number" min="1" value={maxAge} onChange={(e) => Number(e.target.value) > 0 && saveRule('maxEggAgeDays', Number(e.target.value))} />
          </Field>
          <Field label="Customer must pay within (days)">
            <input type="number" min="1" value={creditDays} onChange={(e) => Number(e.target.value) > 0 && saveRule('creditDueDays', Number(e.target.value))} />
          </Field>
        </div>
      </div>
    </div>
  );
}

/* ───────────── COUNT ───────────── */
function CountTab({ data, date, setDate, crateSize, staff, onSave, onRetime }) {
  const [who, setWho] = useState('');
  const [crates, setCrates] = useState('');
  const [loose, setLoose] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(null);
  // Start of day = opening stock (the day's eggs are added on top). End of day = a check against the books.
  // Default: Start of day while the day has no eggs logged yet, End of day once it has. A manual choice sticks.
  const dayHasEggs = useMemo(() => eggDayView(data, date, crateSize).produced > 0, [data, date, crateSize]);
  const [pick, setPick] = useState(null); // { date, timing }
  const timing = pick && pick.date === date ? pick.timing : (dayHasEggs ? 'end' : 'start');
  const expected = expectedStockAt(data, date, crateSize, timing);
  const entered = crates !== '' || loose !== '';
  const counted = toPieces(crates, loose, crateSize);
  const variance = counted - expected;
  const needReason = entered && variance !== 0;
  const canSave = !!who && entered && (!needReason || !!reason);
  const prev = (data.eggCounts || []).filter((c) => c.date === date);

  function save() {
    if (!canSave) return;
    const person = staff.find((s) => s.id === who);
    const rec = {
      id: newId(), date, timing, savedAt: new Date().toISOString(),
      countedPieces: counted, expectedPieces: expected, variance,
      reason: variance === 0 ? null : reason, note: note || null,
      countedBy: who === 'owner' ? 'Owner' : (person ? person.name : who), countedById: who === 'owner' ? null : who,
    };
    onSave(rec);
    setSaved(rec);
    setCrates(''); setLoose(''); setReason(''); setNote('');
  }

  return (
    <div style={{ display: 'grid', gap: 14, maxWidth: 560 }}>
      <div style={{ ...box }}>
        <div style={{ fontSize: 12, color: '#888' }}>The books say there should be</div>
        <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--gold, #D4A537)' }}>{fmtPieces(expected, crateSize)}</div>
        <div style={{ fontSize: 11, color: '#777' }}>{num(expected)} eggs {timing === 'start' ? `at the start of ${fmtDate(date)} (what was left from the day before)` : `at the end of ${fmtDate(date)}`}</div>
      </div>

      <div className="form-grid">
        <Field label="When did you count?" span2>
          <select value={timing} onChange={(e) => setPick({ date, timing: e.target.value })}>
            <option value="start">Start of day (before today's eggs): today's eggs are added on top</option>
            <option value="end">End of day: a check against the books</option>
          </select>
        </Field>
      </div>

      <div className="form-grid">
        <Field label="Date of count"><input type="date" value={date} max={todayISO()} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
        <Field label="Who counted?">
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Pick a name</option>
            <option value="owner">Me (owner)</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label={`Crates (${crateSize} eggs each)`}><input type="number" min="0" inputMode="numeric" value={crates} onChange={(e) => setCrates(e.target.value)} placeholder="0" /></Field>
        <Field label="Loose eggs"><input type="number" min="0" inputMode="numeric" value={loose} onChange={(e) => setLoose(e.target.value)} placeholder="0" /></Field>
      </div>

      {entered && (
        <div style={{ ...box, borderColor: variance === 0 ? '#6abf6a66' : '#e0a23c66' }}>
          <div>Counted: <strong>{fmtPieces(counted, crateSize)}</strong> ({num(counted)} eggs)</div>
          <div style={{ marginTop: 4, color: variance === 0 ? '#6abf6a' : '#e0a23c' }}>
            {variance === 0 ? '✓ Matches the books.' : `${variance > 0 ? '+' : ''}${fmtPieces(variance, crateSize)}. ${variance < 0 ? 'Fewer' : 'More'} than the books say.`}
          </div>
        </div>
      )}

      {needReason && (
        <div className="form-grid">
          <Field label="Why the difference? (required)">
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">Pick a reason</option>
              {VARIANCE_REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="Note (optional)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. sold 2 crates to Ama on credit" /></Field>
        </div>
      )}

      <button className="btn btn-gold" disabled={!canSave} onClick={save}>Save count</button>
      {!canSave && entered && !who && <div style={{ fontSize: 12, color: '#e0a23c' }}>Pick who counted.</div>}
      {!canSave && needReason && !reason && <div style={{ fontSize: 12, color: '#e0a23c' }}>A reason is needed before the day can close.</div>}

      <div style={{ fontSize: 11, color: '#777' }}>
        {timing === 'start'
          ? 'A start-of-day count is your opening stock. The eggs you log in the Daily Log that day, and any sales or eggs out, are worked out from it.'
          : 'An end-of-day count is the truth for its date. Sales or eggs out you log later for the same date will explain the gap, but will not take eggs out a second time.'}
      </div>
      {saved && (
        <div style={{ ...box, borderColor: '#6abf6a66' }}>
          ✓ Saved by {saved.countedBy} at {timeOf(saved.savedAt)}. {saved.timing === 'start'
            ? `Opening stock for ${fmtDate(saved.date)} is ${fmtPieces(saved.countedPieces, crateSize)}. Eggs logged that day are added to it.`
            : `Stock is now ${fmtPieces(saved.countedPieces, crateSize)}, and tomorrow starts from here.`}
        </div>
      )}
      {prev.length > 0 && (
        <div style={{ fontSize: 12, color: '#888' }}>
          Counts already saved for this day:
          {prev.map((c) => (
            <div key={c.id} style={{ marginTop: 4 }}>
              {countTiming(c) === 'start' ? 'Start of day' : 'End of day'}: {c.countedBy} {timeOf(c.savedAt)} ({fmtPieces(c.countedPieces, crateSize)}){' '}
              <button className="link-btn" onClick={() => onRetime && onRetime(c.id, countTiming(c) === 'start' ? 'end' : 'start')}>
                make it {countTiming(c) === 'start' ? 'End of day' : 'Start of day'}
              </button>
            </div>
          ))}
          The latest of each kind is used.
        </div>
      )}
    </div>
  );
}

/* ───────────── EGGS OUT ───────────── */
function OutTab({ data, crateSize, staff, today, onAdd, onDelete }) {
  const [f, setF] = useState({ date: today, crates: '', loose: '', reason: OUTFLOW_REASONS[0], note: '', by: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pieces = toPieces(f.crates, f.loose, crateSize);
  const list = [...(data.eggOutflows || [])].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 80);
  function submit() {
    if (!f.date || pieces <= 0) return;
    const person = staff.find((s) => s.id === f.by);
    onAdd({ id: newId(), date: f.date, pieces, reason: f.reason, note: f.note || null,
      recordedBy: f.by === 'owner' ? 'Owner' : (person ? person.name : null), savedAt: new Date().toISOString() });
    setF({ ...f, crates: '', loose: '', note: '' });
  }
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <p style={{ fontSize: 13, color: '#999', margin: 0 }}>
        Use this for eggs that left the store but were not sold: broken, given to staff, gifts, eaten at home. Sales go in Sales. Delivered orders do not change stock.
      </p>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} max={todayISO()} onChange={set('date')} /></Field>
        <Field label="Why">
          <select value={f.reason} onChange={set('reason')}>{OUTFLOW_REASONS.map((r) => <option key={r}>{r}</option>)}</select>
        </Field>
        <Field label="Crates"><input type="number" min="0" inputMode="numeric" value={f.crates} onChange={set('crates')} placeholder="0" /></Field>
        <Field label="Loose eggs"><input type="number" min="0" inputMode="numeric" value={f.loose} onChange={set('loose')} placeholder="0" /></Field>
        <Field label="Recorded by">
          <select value={f.by} onChange={set('by')}>
            <option value="">Not said</option><option value="owner">Me (owner)</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Note (optional)"><input value={f.note} onChange={set('note')} placeholder="e.g. tray dropped" /></Field>
      </div>
      <div><button className="btn btn-gold" disabled={pieces <= 0} onClick={submit}>Save{pieces > 0 ? ` ${fmtPieces(pieces, crateSize)}` : ''}</button></div>

      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Why</th><th>Eggs</th><th>By</th><th>Note</th><th></th></tr></thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.id}>
                <td className="mono">{fmtDate(o.date)}</td><td>{o.reason}</td><td className="mono">{fmtPieces(o.pieces, crateSize)}</td>
                <td>{o.recordedBy || '—'}</td><td className="notes">{o.note || ''}</td>
                <td><button className="link-btn" onClick={() => onDelete(o.id)}>Delete</button></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="empty">Nothing recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ───────────── WHO OWES ME ───────────── */
function OwedTab({ sales, today, creditDays, phoneOf, onPay }) {
  const rows = owedByBuyer(sales, today, creditDays, phoneOf);
  const total = rows.reduce((s, r) => s + r.owed, 0);
  const overdue = rows.reduce((s, r) => s + r.overdueAmount, 0);
  const [open, setOpen] = useState(null);
  if (!rows.length) return <div style={{ ...box, color: '#6abf6a' }}>✓ Nobody owes you anything.</div>;
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {tile('Total owed', gh(total), '#e0a23c', `${rows.length} customer${rows.length === 1 ? '' : 's'}`)}
        {tile('Past the deadline', gh(overdue), overdue > 0 ? '#e05c5c' : '#6abf6a', `deadline: ${creditDays} days after the sale`)}
      </div>
      {rows.map((r) => (
        <div key={r.buyer} style={box}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700 }}>{r.buyer}</div>
              <div style={{ fontSize: 12, color: r.maxDaysOverdue > 0 ? '#e05c5c' : '#e0a23c' }}>
                {r.maxDaysOverdue > 0 ? `${r.maxDaysOverdue} day${r.maxDaysOverdue === 1 ? '' : 's'} overdue` : 'not yet due'} · oldest sale {fmtDate(r.oldestDate)}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 800, fontSize: 18, color: r.maxDaysOverdue > 0 ? '#e05c5c' : '#e0a23c' }}>{gh(r.owed)}</div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                {r.phone ? <a className="link-btn" href={`tel:${r.phone}`}>📞 {r.phone}</a> : <span style={{ fontSize: 11, color: '#777' }}>no phone saved</span>}
                <button className="link-btn" onClick={() => setOpen(open === r.buyer ? null : r.buyer)}>{open === r.buyer ? 'Hide' : 'Sales'}</button>
              </div>
            </div>
          </div>
          {open === r.buyer && (
            <div style={{ marginTop: 10, display: 'grid', gap: 6 }}>
              {[...r.sales].sort((a, b) => (a.sale.date < b.sale.date ? -1 : 1)).map((x) => (
                <div key={x.sale.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', fontSize: 13, borderTop: '1px solid #333', paddingTop: 6 }}>
                  <div>
                    {fmtDate(x.sale.date)} · {x.sale.item === 'Eggs (crates)' ? `${num(x.sale.quantity, 1)} crates` : x.sale.item} · total {gh(x.sale.amount)}
                    <div style={{ fontSize: 11, color: x.overdue ? '#e05c5c' : '#e0a23c' }}>
                      owes {gh(x.owed)} · {x.overdue ? `${x.daysOverdue}d overdue` : `due ${fmtDate(x.dueDate)}`}
                      {(x.sale.payments || []).length > 0 && ` · ${(x.sale.payments || []).length} part-payment${(x.sale.payments || []).length === 1 ? '' : 's'}`}
                    </div>
                  </div>
                  <button className="btn btn-green" onClick={() => onPay({ sale: x.sale, orig: x.orig })}>Log payment</button>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ───────────── HISTORY ───────────── */
function HistoryTab({ data, crateSize }) {
  const list = varianceHistory(data);
  const cut = addDays(todayISO(), -30);
  const recent = list.filter((c) => c.date >= cut);
  const gaps = recent.filter((c) => Number(c.variance) !== 0);
  const missing = recent.reduce((s, c) => s + Math.min(0, Number(c.variance) || 0), 0);
  const found = recent.reduce((s, c) => s + Math.max(0, Number(c.variance) || 0), 0);
  if (!list.length) return <div style={{ ...box, color: '#999' }}>No counts saved yet. Do the first count in the Count tab.</div>;
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {tile('Counts, last 30 days', String(recent.length))}
        {tile('Days with a gap', String(gaps.length), gaps.length ? '#e0a23c' : '#6abf6a')}
        {tile('Eggs short', fmtPieces(-missing, crateSize), missing < 0 ? '#e05c5c' : '#6abf6a')}
        {tile('Eggs extra', fmtPieces(found, crateSize))}
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>When</th><th>Counted by</th><th>Books said</th><th>Counted</th><th>Gap</th><th>Reason</th></tr></thead>
          <tbody>
            {list.slice(0, 120).map((c) => (
              <tr key={c.id}>
                <td className="mono">{fmtDate(c.date)} {timeOf(c.savedAt)}</td>
                <td>{countTiming(c) === 'start' ? 'Start of day' : 'End of day'}</td>
                <td>{c.countedBy || '—'}</td>
                <td className="mono">{fmtPieces(c.expectedPieces, crateSize)}</td>
                <td className="mono">{fmtPieces(c.countedPieces, crateSize)}</td>
                <td className="mono" style={{ color: Number(c.variance) === 0 ? '#6abf6a' : (Number(c.variance) < 0 ? '#e05c5c' : '#e0a23c') }}>
                  {Number(c.variance) === 0 ? '0' : `${c.variance > 0 ? '+' : ''}${fmtPieces(c.variance, crateSize)}`}
                </td>
                <td className="notes">{c.reason || ''}{c.note ? `: ${c.note}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
