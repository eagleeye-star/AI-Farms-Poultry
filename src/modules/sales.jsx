import { useState, useContext, useEffect } from 'react';
import { salePieces, findDuplicateSale, lastPriceFor } from '../eggStock';
import { listSnapshots } from '../backupStore';
import { Field, Modal, StatCard, useToastConfirm } from './common';
import { CreditBadge, LogPaymentModal, PERIOD_OPTS, PayModeBreakdown, PeriodFilter, calcOwed, calcPayModeTotals, filterByPeriod } from './periodCredit';
import { CRATE_SIZE, EggStockContext, dataRichness, fmtDate, migrate, num, todayISO } from './storage';
import { newId } from './cropHelpers';
import { creditInfo } from '../creditLogic';
import { SALE_ITEMS } from './harvest';


/* ---------------- Sales & profit ---------------- */

/* ─────────────────────────────────────────────
   Buyer Advances Tab
   Track advance payments from egg buyers.
   Each record: id, date, buyer, amount, notes,
   status ('pending'|'fulfilled'|'partial'),
   fulfilledAmount (eggs supplied so far value)
   ───────────────────────────────────────────── */
export function BuyerAdvancesTab({ advances, onAdd, onUpdate, onDelete, onAddSale }) {
  const [modal, setModal] = useState(null); // null | 'add' | advance record (for edit)
  const [period, setPeriod] = useState('all');
  const [customStart, setCS] = useState('');
  const [customEnd,   setCE] = useState('');
  const [fulfillModal, setFulfillModal] = useState(null); // advance record to mark partial/full
  const { askConfirm } = useToastConfirm();

  const [advFilter, setAdvFilter] = useState('all');
  const [advSort, setAdvSort] = useState('date');

  const sorted = [...advances].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  let visible = filterByPeriod(sorted, period, customStart, customEnd);

  const totalReceived  = advances.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const totalFulfilled = advances.reduce((s, r) => s + (Number(r.fulfilledAmount) || 0), 0);
  const totalOwed      = totalReceived - totalFulfilled; // eggs still owed to buyers

  const pending    = advances.filter((r) => (r.status || 'pending') === 'pending');
  const partial    = advances.filter((r) => (r.status || 'pending') === 'partial');
  const fulfilled  = advances.filter((r) => (r.status || 'pending') === 'fulfilled');

  // Count per category
  const advCatCounts = {
    all: advances.length,
    pending: pending.length,
    partial: partial.length,
    fulfilled: fulfilled.length,
  };

  if (advFilter !== 'all') visible = visible.filter((r) => (r.status || 'pending') === advFilter);
  visible = [...visible].sort((a, b) => {
    if (advSort === 'status') {
      const order = { pending: 0, partial: 1, fulfilled: 2 };
      return (order[a.status || 'pending'] ?? 9) - (order[b.status || 'pending'] ?? 9);
    }
    if (advSort === 'amount') return (Number(b.amount) || 0) - (Number(a.amount) || 0);
    return (b.date || '').localeCompare(a.date || '');
  });

  function statusColor(s) {
    if (s === 'fulfilled') return '#7A9A66';
    if (s === 'partial')   return '#D4A537';
    return '#e07070';
  }
  function statusLabel(r) {
    const s = r.status || 'pending';
    if (s === 'fulfilled') return '✓ Fulfilled';
    if (s === 'partial') {
      const left = (Number(r.amount) || 0) - (Number(r.fulfilledAmount) || 0);
      return `⏳ Partial — GH₵ ${num(left, 2)} left`;
    }
    return `⚠️ Pending — GH₵ ${num(r.amount || 0, 2)} owed`;
  }

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 10 }}>
        <h3 style={{ fontSize: 18 }}>Buyer Advances</h3>
        <button className="btn btn-gold" onClick={() => setModal('add')}>+ Record advance</button>
      </div>

      {/* Summary stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 10, marginBottom: 14 }}>
        <StatCard title="Total Received" value={`GH₵ ${num(totalReceived, 2)}`} tone="gold" foot={`${advances.length} advance(s)`} />
        <StatCard title="Eggs Supplied" value={`GH₵ ${num(totalFulfilled, 2)}`} tone="green" foot="value delivered" />
        <StatCard title="Still Owed" value={`GH₵ ${num(Math.max(0, totalOwed), 2)}`} tone={totalOwed > 0 ? 'rust' : 'green'} foot="eggs still to supply" />
        <StatCard title="Pending" value={pending.length + partial.length} foot={`${fulfilled.length} fulfilled`} />
      </div>

      {(pending.length > 0 || partial.length > 0) && (
        <div className="alert-banner" style={{ background: 'rgba(212,165,55,0.12)', border: '1px solid rgba(212,165,55,0.35)', borderRadius: 7, padding: '9px 14px', marginBottom: 14, fontSize: 13, color: '#D4A537' }}>
          🥚 You owe eggs worth <strong>GH₵ {num(Math.max(0, totalOwed), 2)}</strong> to {pending.length + partial.length} buyer(s) who paid in advance.
        </div>
      )}

      <PeriodFilter
        period={period} onPeriod={setPeriod}
        customStart={customStart} customEnd={customEnd}
        onCustomStart={setCS} onCustomEnd={setCE}
      />

      {/* Filter + sort */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Filter:</span>
        {[
          { key: 'all',       label: `All (${advCatCounts.all})` },
          { key: 'pending',   label: `⚠️ Pending (${advCatCounts.pending})` },
          { key: 'partial',   label: `⏳ Partial (${advCatCounts.partial})` },
          { key: 'fulfilled', label: `✓ Fulfilled (${advCatCounts.fulfilled})` },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setAdvFilter(key)}
            style={{
              fontSize: 12, padding: '4px 11px', borderRadius: 20, border: '1px solid var(--border)', cursor: 'pointer',
              background: advFilter === key ? 'var(--gold)' : 'var(--card)',
              color: advFilter === key ? '#111' : 'var(--text2)',
              fontWeight: advFilter === key ? 700 : 400,
            }}>
            {label}
          </button>
        ))}
        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', marginLeft: 8 }}>Sort:</span>
        <select value={advSort} onChange={(e) => setAdvSort(e.target.value)}
          style={{ fontSize: 12, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--card)', color: 'var(--text1)', cursor: 'pointer' }}>
          <option value="date">Date (newest first)</option>
          <option value="status">Status (pending first)</option>
          <option value="amount">Amount (highest first)</option>
        </select>
      </div>

      {visible.length === 0 ? (
        <p className="empty" style={{ padding: '18px 0' }}>
          {advances.length === 0
            ? 'No advances recorded yet. When a buyer pays upfront for eggs, record it here to track what you owe them.'
            : 'No advances in this period.'}
        </p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Date</th>
                <th>Buyer</th>
                <th>Amount Paid (GH₵)</th>
                <th>Value Supplied (GH₵)</th>
                <th>Status</th>
                <th>Notes</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const status = r.status || 'pending';
                return (
                  <tr key={r.id}>
                    <td className="mono">{fmtDate(r.date)}</td>
                    <td><strong>{r.buyer || '—'}</strong></td>
                    <td className="mono">GH₵ {num(r.amount, 2)}</td>
                    <td className="mono">{r.fulfilledAmount > 0 ? `GH₵ ${num(r.fulfilledAmount, 2)}` : '—'}</td>
                    <td>
                      <span style={{ fontSize: 12, fontWeight: 600, color: statusColor(status) }}>
                        {statusLabel(r)}
                      </span>
                    </td>
                    <td className="notes">{r.notes || ''}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {status !== 'fulfilled' && (
                        <button className="link-btn gold" style={{ marginRight: 8 }}
                          onClick={() => setFulfillModal(r)}>
                          Supply eggs
                        </button>
                      )}
                      {status === 'fulfilled' && (
                        <button className="link-btn" style={{ marginRight: 8, fontSize: 11, color: '#888' }}
                          onClick={() => onUpdate(r.id, { status: 'pending', fulfilledAmount: 0 })}>
                          Reopen
                        </button>
                      )}
                      <button className="link-btn rust" onClick={async () => {
                        if (await askConfirm('Delete this advance record?')) onDelete(r.id);
                      }}>Delete</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add advance modal */}
      {modal === 'add' && (
        <BuyerAdvanceForm
          onClose={() => setModal(null)}
          onSave={(entry) => { onAdd(entry); setModal(null); }}
        />
      )}

      {/* Supply eggs (fulfil) modal */}
      {fulfillModal && (
        <FulfilAdvanceModal
          advance={fulfillModal}
          onClose={() => setFulfillModal(null)}
          onSave={({ deliveryDate, item, quantity, unitPrice, amount: deliveredAmount, notes }) => {
            // 1. Update the advance record
            const total = Number(fulfillModal.amount) || 0;
            const newFulfilled = (Number(fulfillModal.fulfilledAmount) || 0) + deliveredAmount;
            const newStatus = newFulfilled >= total - 0.01 ? 'fulfilled' : 'partial';
            onUpdate(fulfillModal.id, { fulfilledAmount: newFulfilled, status: newStatus });
            // 2. Auto-create a matching sale entry (paid via advance — already cash in hand)
            if (onAddSale) {
              onAddSale({
                id: newId(),
                date: deliveryDate,
                item,
                quantity: quantity || null,
                unitPrice: unitPrice || null,
                amount: deliveredAmount,
                buyer: fulfillModal.buyer,
                notes: notes || `Advance delivery — ref: ${fmtDate(fulfillModal.date)}`,
                cashAmount: deliveredAmount,
                momoAmount: 0,
                creditAmount: 0,
                paymentStatus: 'paid',
                payments: [],
                fromAdvance: fulfillModal.id,
              });
            }
            setFulfillModal(null);
          }}
        />
      )}
    </>
  );
}

function BuyerAdvanceForm({ onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), buyer: '', amount: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.date || !f.amount || !f.buyer) return;
    onSave({
      id: newId(),
      date: f.date,
      buyer: f.buyer,
      amount: Number(f.amount),
      notes: f.notes || null,
      status: 'pending',
      fulfilledAmount: 0,
    });
  }
  return (
    <Modal title="Record buyer advance" sub="Money paid upfront before eggs are delivered." onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Buyer name"><input value={f.buyer} onChange={set('buyer')} placeholder="e.g. Madam Ama" /></Field>
        <Field label="Amount paid (GH₵)"><input type="number" step="0.01" min="0" value={f.amount} onChange={set('amount')} placeholder="0.00" /></Field>
        <Field label="Notes"><textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="e.g. 10 crates at GH₵ 30, delivery next week" /></Field>
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 12, justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit} disabled={!f.date || !f.amount || !f.buyer}>Save advance</button>
      </div>
    </Modal>
  );
}

function FulfilAdvanceModal({ advance, onClose, onSave }) {
  const remaining = (Number(advance.amount) || 0) - (Number(advance.fulfilledAmount) || 0);
  const [f, setF] = useState({
    deliveryDate: todayISO(),
    item: 'Eggs (crates)',
    quantity: '',
    unitPrice: '',
    amount: '',
    notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const autoAmount = (Number(f.quantity) || 0) * (Number(f.unitPrice) || 0);
  const deliveredAmount = f.amount !== '' ? Number(f.amount) : autoAmount;
  const overLimit = deliveredAmount > remaining + 0.01;
  const isEggItem = f.item === 'Eggs (crates)' || f.item === 'Eggs (pieces)';
  const qtyMissing = isEggItem && !(Number(f.quantity) > 0);
  const { stock: eggStock } = useContext(EggStockContext);
  const delPcs = isEggItem ? salePieces({ item: f.item, quantity: Number(f.quantity) || 0 }, CRATE_SIZE) : 0;
  const canSave = deliveredAmount > 0 && !overLimit && f.deliveryDate && !qtyMissing;

  return (
    <Modal
      title="Supply eggs against advance"
      sub={`${advance.buyer} · GH₵ ${num(remaining, 2)} still to be covered`}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Delivery date">
          <input type="date" value={f.deliveryDate} onChange={set('deliveryDate')} />
        </Field>
        <Field label="Item">
          <select value={f.item} onChange={set('item')}>
            <option>Eggs (crates)</option>
            <option>Eggs (pieces)</option>
          </select>
        </Field>
        <Field label="Quantity">
          <input type="number" step="0.01" min="0" value={f.quantity} onChange={set('quantity')} placeholder={f.item === 'Eggs (crates)' ? 'crates' : 'pieces'} />
        </Field>
        <Field label="Unit price (GH₵)">
          <input type="number" step="0.01" min="0" value={f.unitPrice} onChange={set('unitPrice')} placeholder="per crate / piece" />
        </Field>
        <Field label="Total value delivered (GH₵)">
          <input type="number" step="0.01" min="0" value={f.amount} onChange={set('amount')}
            placeholder={autoAmount ? `auto ${num(autoAmount, 2)}` : `up to ${num(remaining, 2)}`} />
        </Field>
        <Field label="Notes (optional)">
          <input value={f.notes} onChange={set('notes')} placeholder="e.g. partial delivery" />
        </Field>
      </div>
      {deliveredAmount > 0 && (
        <p style={{ fontSize: 12, color: overLimit ? '#e05c5c' : '#aaa', margin: '4px 0 10px' }}>
          {overLimit
            ? `⚠️ GH₵ ${num(deliveredAmount, 2)} exceeds the remaining balance of GH₵ ${num(remaining, 2)}.`
            : `Delivering GH₵ ${num(deliveredAmount, 2)} — ${num(remaining - deliveredAmount, 2) <= 0.01 ? 'this clears the advance ✓' : `GH₵ ${num(remaining - deliveredAmount, 2)} will remain outstanding`}.`}
        </p>
      )}
      {qtyMissing && (
        <p style={{ color: '#e05c5c', fontSize: 12, margin: '0 0 8px' }}>
          ⚠️ Enter how many {f.item === 'Eggs (crates)' ? 'crates' : 'eggs'} were delivered. Without a quantity your egg stock would not go down.
        </p>
      )}
      {!qtyMissing && eggStock != null && delPcs > eggStock && (
        <p style={{ color: '#e0a23c', fontSize: 12, margin: '0 0 8px' }}>
          ⚠️ This delivery is {num(delPcs)} eggs but only {num(Math.max(0, eggStock))} are in stock. Check the quantity. You can still save.
        </p>
      )}
      <p style={{ fontSize: 11, color: '#888', margin: '0 0 12px' }}>
        A matching sale record will be created automatically in Sales &amp; Profit.
      </p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={() => canSave && onSave({ ...f, amount: deliveredAmount })} disabled={!canSave}>
          Record delivery
        </button>
      </div>
    </Modal>
  );
}

/* ── Credit Summary helpers ── */
/**
 * Derive the original credit portion at time of sale.
 * r.amount, r.cashAmount, r.momoAmount are immutable after save — they give the true split.
 * r.creditAmount was historically mutated when payments came in (a bug now fixed), so we
 * use derivedCredit = amount − cash − momo as the source of truth for origCredit.
 * For very old records that predate split amounts (cashAmount == null), derivedCredit falls
 * back to r.amount (all-credit sale).
 */
function saleOrigCredit(r) {
  const amt = Number(r.amount) || 0;
  if (r.cashAmount == null && r.momoAmount == null) {
    // Pre-split record: paymentStatus 'credit' means the whole sale was on credit
    return (r.paymentStatus === 'credit' || (r.payments || []).length > 0) ? amt : 0;
  }
  const derived = amt - (Number(r.cashAmount) || 0) - (Number(r.momoAmount) || 0);
  return Math.max(0, derived);
}

function buildCreditSummary(sales) {
  let totalCash = 0, totalMomo = 0, totalCreditGiven = 0, totalCreditCollected = 0;
  (sales || []).forEach((r) => {
    totalCash  += Number(r.cashAmount)  || 0;
    totalMomo  += Number(r.momoAmount)  || 0;
    const origCredit = saleOrigCredit(r);
    if (origCredit > 0 && (r.paymentStatus === 'credit' || (r.payments || []).length > 0)) {
      totalCreditGiven += origCredit;
      // collected = sum of all payments logged against this sale
      const collected = (r.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
      totalCreditCollected += Math.min(collected, origCredit);
    }
  });
  const totalCreditOutstanding = Math.max(0, totalCreditGiven - totalCreditCollected);
  return { totalCash, totalMomo, totalCreditGiven, totalCreditCollected, totalCreditOutstanding };
}

/** Quick-glance card shown at top of Sales & Profit */
function CreditSummaryCard({ sales }) {
  const { totalCash, totalMomo, totalCreditGiven, totalCreditCollected, totalCreditOutstanding } = buildCreditSummary(sales);
  if (totalCash + totalMomo + totalCreditGiven === 0) return null;
  const tiles = [
    { label: '💵 Cash', val: totalCash, color: '#6abf6a' },
    { label: '📱 MoMo', val: totalMomo, color: '#D4A537' },
    { label: '📋 Credit Given', val: totalCreditGiven, color: '#9b8ec4' },
    { label: '✅ Collected', val: totalCreditCollected, color: '#6abf6a' },
    { label: '⚠️ Outstanding', val: totalCreditOutstanding, color: totalCreditOutstanding > 0 ? '#e05c5c' : '#6abf6a' },
  ];
  return (
    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #333', borderRadius: 10, padding: '12px 14px', marginBottom: 14 }}>
      <div style={{ fontSize: 11, color: '#888', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>Payment Summary</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {tiles.map(({ label, val, color }) => (
          <div key={label} style={{ flex: 1, minWidth: 100, background: 'rgba(255,255,255,0.03)', border: `1px solid ${color}33`, borderRadius: 8, padding: '8px 10px' }}>
            <div style={{ fontSize: 10, color: '#777', marginBottom: 2 }}>{label}</div>
            <div style={{ fontWeight: 700, fontSize: 13, color }}>{`GH₵ ${num(val, 2)}`}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Full credit summary sub-tab with period filter and per-buyer breakdown */
function CreditSummarySubTab({ sales }) {
  const [period, setPeriod] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const filtered = filterByPeriod(sales || [], period, customStart, customEnd);
  const { totalCash, totalMomo, totalCreditGiven, totalCreditCollected, totalCreditOutstanding } = buildCreditSummary(filtered);

  // Per-buyer credit breakdown — same origCredit logic as buildCreditSummary
  const buyerMap = {};
  filtered.forEach((r) => {
    const origCredit = saleOrigCredit(r);
    if (origCredit <= 0) return;
    if (r.paymentStatus !== 'credit' && (r.payments || []).length === 0) return;
    const buyer = r.buyer || 'Unknown buyer';
    if (!buyerMap[buyer]) buyerMap[buyer] = { given: 0, collected: 0 };
    buyerMap[buyer].given += origCredit;
    const collected = (r.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    buyerMap[buyer].collected += Math.min(collected, origCredit);
  });
  const buyerRows = Object.entries(buyerMap).sort((a, b) => (b[1].given - b[1].collected) - (a[1].given - a[1].collected));

  const statTile = (label, val, color, sub) => (
    <div style={{ flex: 1, minWidth: 130, background: 'rgba(255,255,255,0.04)', border: `1px solid ${color}44`, borderRadius: 10, padding: '12px 14px' }}>
      <div style={{ fontSize: 11, color: '#888', marginBottom: 4 }}>{label}</div>
      <div style={{ fontWeight: 700, fontSize: 18, color }}>{`GH₵ ${num(val, 2)}`}</div>
      {sub && <div style={{ fontSize: 10, color: '#555', marginTop: 2 }}>{sub}</div>}
    </div>
  );

  return (
    <div>
      <PeriodFilter period={period} onPeriod={setPeriod} customStart={customStart} customEnd={customEnd} onCustomStart={setCustomStart} onCustomEnd={setCustomEnd} />

      {/* Top stats */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
        {statTile('💵 Cash Received', totalCash, '#6abf6a')}
        {statTile('📱 MoMo Received', totalMomo, '#D4A537')}
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
        {statTile('📋 Total Credit Given', totalCreditGiven, '#9b8ec4', 'All credit ever extended (paid + unpaid)')}
        {statTile('✅ Credit Collected', totalCreditCollected, '#6abf6a', 'Payments received on credit sales')}
        {statTile('⚠️ Credit Outstanding', totalCreditOutstanding, totalCreditOutstanding > 0 ? '#e05c5c' : '#6abf6a', 'Still owed to you')}
      </div>

      {/* Per-buyer credit breakdown */}
      {buyerRows.length > 0 && (
        <>
          <div style={{ fontSize: 12, color: '#888', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Credit by Buyer</div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Buyer</th>
                  <th>Credit Given</th>
                  <th>Collected</th>
                  <th>Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {buyerRows.map(([buyer, { given, collected }]) => {
                  const outstanding = Math.max(0, given - collected);
                  return (
                    <tr key={buyer}>
                      <td>{buyer}</td>
                      <td>GH₵ {num(given, 2)}</td>
                      <td style={{ color: '#6abf6a' }}>GH₵ {num(collected, 2)}</td>
                      <td style={{ color: outstanding > 0 ? '#e05c5c' : '#6abf6a', fontWeight: outstanding > 0 ? 700 : 400 }}>
                        {outstanding > 0 ? `GH₵ ${num(outstanding, 2)}` : '✓ Cleared'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {buyerRows.length === 0 && (
        <p style={{ color: '#555', fontSize: 13, textAlign: 'center', marginTop: 24 }}>No credit sales in this period.</p>
      )}
    </div>
  );
}

export function SalesTab({ sales, flock, totalRevenue, flockMargin, totalFeedCost, litterCost, coopCharge, coopInvested, flockRunning, flockPettyCost, feedRecords, litterRecords, allPettyCosts, allFlockExpenses, onAdd, onEditFlock, onInvoice, onUpdateSale, onLogPayment }) {
  const setup = Number(flock.setupCost) || 0;
  const { creditDays: dueDays = 5 } = useContext(EggStockContext);
  const [payModal, setPayModal] = useState(null);
  const [editSale, setEditSale] = useState(null);
  const [period, setPeriod] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [salesSubTab, setSalesSubTab] = useState('list');
  const [payFilter, setPayFilter] = useState('all');
  const [sortBy, setSortBy] = useState('date');

  // Period-filtered sales
  let visibleSales = filterByPeriod(sales, period, customStart, customEnd);

  // Payment category helper for poultry sales
  function salePayCat(r) {
    const status = r.paymentStatus || 'paid';
    const owed = calcOwed(r, saleOrigCredit(r));
    if (status === 'paid' && (r.payments || []).length === 0) return 'cash';
    if (status === 'paid' && (r.payments || []).length > 0) return 'settled';
    if (status === 'credit' && owed > 0 && (r.payments || []).length > 0) return 'partial';
    if (status === 'credit') return 'unpaid';
    return 'cash';
  }

  // Count per category
  const saleCatCounts = { all: sales.length, cash: 0, unpaid: 0, partial: 0, settled: 0 };
  sales.forEach((r) => { const c = salePayCat(r); saleCatCounts[c] = (saleCatCounts[c] || 0) + 1; });

  if (payFilter !== 'all') visibleSales = visibleSales.filter((r) => salePayCat(r) === payFilter);
  visibleSales = [...visibleSales].sort((a, b) => {
    if (sortBy === 'status') {
      const order = { unpaid: 0, partial: 1, settled: 2, cash: 3 };
      return (order[salePayCat(a)] ?? 9) - (order[salePayCat(b)] ?? 9);
    }
    if (sortBy === 'revenue') return (Number(b.amount) || 0) - (Number(a.amount) || 0);
    return a.date > b.date ? -1 : 1;
  });

  // Period-filtered cost components — each source has a date field
  const periodFeedCost  = filterByPeriod(feedRecords || [], period, customStart, customEnd)
    .reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const periodLitterCost = filterByPeriod(litterRecords || [], period, customStart, customEnd)
    .reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const periodPettyCost = filterByPeriod(
    (allPettyCosts || []).filter((c) => c.farm === 'poultry'), period, customStart, customEnd
  ).reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const periodRunning = filterByPeriod(
    (allFlockExpenses || []).filter((e) => !e.capital), period, customStart, customEnd
  ).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  // Setup cost and coop depreciation are one-off charges — only include in 'all time' view
  const periodSetup  = period === 'all' ? setup : 0;
  const periodCoop   = period === 'all' ? (coopCharge || 0) : 0;

  const periodRevenue  = visibleSales.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const periodTotalCost = periodFeedCost + periodLitterCost + periodPettyCost + periodRunning + periodSetup + periodCoop;
  const periodProfit   = periodRevenue - periodTotalCost;

  const isFiltered = period !== 'all';
  const periodLabel = isFiltered ? PERIOD_OPTS.find((o) => o.value === period)?.label || period : 'All time';

  // saleOrigCredit gives the true credit portion at time of sale (immutable).
  // calcOwed subtracts sum(payments) to get the remaining balance.
  const totalOwed = sales.reduce((s, r) => {
    if ((r.paymentStatus || 'paid') === 'credit') s += calcOwed(r, saleOrigCredit(r));
    return s;
  }, 0);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 10 }}>
        <h3 style={{ fontSize: 18 }}>Sales &amp; Profit — {flock.flockName}</h3>
        <button className="btn btn-gold" onClick={onAdd}>+ Log sale</button>
      </div>

      {/* ── Credit quick-glance card — always visible ── */}
      <CreditSummaryCard sales={sales} />

      {/* ── Sub-tab switcher ── */}
      <div style={{ display: 'flex', gap: 6, margin: '10px 0 4px' }}>
        {['list', 'summary'].map((t) => (
          <button
            key={t}
            onClick={() => setSalesSubTab(t)}
            style={{
              padding: '5px 16px', borderRadius: 6, fontSize: 13, fontWeight: 600,
              border: '1px solid',
              borderColor: salesSubTab === t ? '#D4A537' : 'rgba(255,255,255,0.12)',
              background: salesSubTab === t ? 'rgba(212,165,55,0.15)' : 'transparent',
              color: salesSubTab === t ? '#D4A537' : '#aaa',
              cursor: 'pointer', transition: 'all .15s',
            }}
          >
            {t === 'list' ? 'Sales List' : 'Credit Summary'}
          </button>
        ))}
      </div>

      {/* ── Credit Summary sub-tab ── */}
      {salesSubTab === 'summary' && <CreditSummarySubTab sales={sales} />}

      {salesSubTab === 'list' && <>
      {/* ── Period selector at the top so KPIs respond to it ── */}
      <PeriodFilter
        period={period} onPeriod={setPeriod}
        customStart={customStart} customEnd={customEnd}
        onCustomStart={setCustomStart} onCustomEnd={setCustomEnd}
      />

      {/* ── Payment status filter + sort ── */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Filter:</span>
        {[
          { key: 'all',     label: `All (${saleCatCounts.all})` },
          { key: 'cash',    label: `✓ Cash (${saleCatCounts.cash || 0})` },
          { key: 'unpaid',  label: `○ Owing (${saleCatCounts.unpaid || 0})` },
          { key: 'partial', label: `⬤ Part-paid (${saleCatCounts.partial || 0})` },
          { key: 'settled', label: `✓ Settled (${saleCatCounts.settled || 0})` },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setPayFilter(key)}
            style={{
              fontSize: 12, padding: '4px 11px', borderRadius: 20, border: '1px solid var(--border)', cursor: 'pointer',
              background: payFilter === key ? 'var(--gold)' : 'var(--card)',
              color: payFilter === key ? '#111' : 'var(--text2)',
              fontWeight: payFilter === key ? 700 : 400,
            }}>
            {label}
          </button>
        ))}
        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', marginLeft: 8 }}>Sort:</span>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}
          style={{ fontSize: 12, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--card)', color: 'var(--text1)', cursor: 'pointer' }}>
          <option value="date">Date (newest first)</option>
          <option value="status">Status (owing first)</option>
          <option value="revenue">Amount (highest first)</option>
        </select>
      </div>

      {/* ── Hero P&L row — updates with period ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, margin: '14px 0 10px' }}>
        <div style={{ background: 'rgba(122,154,102,0.10)', border: '1px solid rgba(122,154,102,0.25)', borderRadius: 8, padding: '12px 14px' }}>
          <p style={{ margin: '0 0 4px', fontSize: 10, textTransform: 'uppercase', letterSpacing: '.08em', color: '#7A9A66', fontWeight: 700 }}>Revenue</p>
          <p style={{ margin: 0, fontSize: 20, fontWeight: 700, fontFamily: 'monospace', color: '#7A9A66' }}>GH₵ {num(periodRevenue, 2)}</p>
          <p style={{ margin: '3px 0 0', fontSize: 11, color: '#666' }}>{visibleSales.length} sale(s) · {periodLabel}</p>
        </div>
        <div style={{ background: 'rgba(192,57,43,0.10)', border: '1px solid rgba(192,57,43,0.22)', borderRadius: 8, padding: '12px 14px' }}>
          <p style={{ margin: '0 0 4px', fontSize: 10, textTransform: 'uppercase', letterSpacing: '.08em', color: '#e07070', fontWeight: 700 }}>Total Cost</p>
          <p style={{ margin: 0, fontSize: 20, fontWeight: 700, fontFamily: 'monospace', color: '#e07070' }}>GH₵ {num(periodTotalCost, 2)}</p>
          <p style={{ margin: '3px 0 0', fontSize: 11, color: '#666' }}>feed + litter + running{period === 'all' ? ' + setup' : ''}</p>
        </div>
        <div style={{ background: periodProfit >= 0 ? 'rgba(122,154,102,0.08)' : 'rgba(192,57,43,0.08)', border: `1px solid ${periodProfit >= 0 ? 'rgba(122,154,102,0.3)' : 'rgba(192,57,43,0.3)'}`, borderRadius: 8, padding: '12px 14px' }}>
          <p style={{ margin: '0 0 4px', fontSize: 10, textTransform: 'uppercase', letterSpacing: '.08em', color: periodProfit >= 0 ? '#7A9A66' : '#e07070', fontWeight: 700 }}>Net Profit</p>
          <p style={{ margin: 0, fontSize: 20, fontWeight: 700, fontFamily: 'monospace', color: periodProfit >= 0 ? '#7A9A66' : '#e07070' }}>{periodProfit >= 0 ? '+' : ''}GH₵ {num(periodProfit, 2)}</p>
          <p style={{ margin: '3px 0 0', fontSize: 11, color: '#666' }}>{periodRevenue > 0 ? `${num((periodProfit / periodRevenue) * 100, 1)}% margin` : 'no sales yet'}</p>
        </div>
      </div>

      {/* ── Cost breakdown row ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 8, marginBottom: 14 }}>
        <StatCard title="Feed Cost" value={`GH₵ ${num(periodFeedCost, 2)}`} tone="rust" foot={isFiltered ? periodLabel : 'from feed records'} />
        <StatCard title="Litter" value={`GH₵ ${num(periodLitterCost, 2)}`} foot={isFiltered ? periodLabel : 'litter purchases'} />
        <StatCard title="Running / Petty" value={`GH₵ ${num(periodPettyCost + periodRunning, 2)}`} tone="rust" foot="meds, labour, sundries" />
        {period === 'all' && <StatCard title="Setup + Coop" value={`GH₵ ${num(periodSetup + periodCoop, 2)}`} foot="one-off charges" />}
      </div>

      {/* Payment mode breakdown */}
      {(() => { const pm = calcPayModeTotals(visibleSales, (r) => r.amount); return <PayModeBreakdown cash={pm.cash} momo={pm.momo} credit={pm.credit} />; })()}

      {totalOwed > 0 && (
        <div className="alert-banner" style={{ background: 'rgba(192,57,43,0.12)', border: '1px solid rgba(192,57,43,0.3)', borderRadius: 7, padding: '9px 14px', marginBottom: 14, fontSize: 13, color: '#e07070' }}>
          ⚠️ Outstanding credit: <strong>GH₵ {num(totalOwed, 2)}</strong> still owed across {sales.filter((r) => (r.paymentStatus || 'paid') === 'credit' && calcOwed(r, saleOrigCredit(r)) > 0).length} sale(s).
        </div>
      )}

      <p className="stat-foot" style={{ margin: '4px 0 14px' }}>
        <button className="link-btn" onClick={onEditFlock}>Edit setup cost</button> to update chick &amp; brooding cost.
        {coopInvested > 0 && <> Coop investment GH₵ {num(coopInvested, 2)} is spread over its working life.</>}
        {!isFiltered && <> Setup &amp; coop charges are included in all-time cost but excluded from period views.</>}
      </p>

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th><th>Buyer</th><th>Status</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {visibleSales.map((r) => (
              <tr key={r.id}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td>{r.item}</td>
                <td className="mono">{num(r.quantity)}</td>
                <td className="mono">{r.unitPrice != null ? num(r.unitPrice, 2) : '—'}</td>
                <td className="mono">GH₵ {num(r.amount, 2)}</td>
                <td>{r.buyer || '—'}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <CreditBadge sale={r} saleAmount={saleOrigCredit(r)} />
                    {(() => {
                      const ci = creditInfo(r, todayISO(), dueDays);
                      if (ci.owed <= 0) return null;
                      return <span style={{ fontSize: 11, color: ci.overdue ? '#e05c5c' : '#e0a23c', whiteSpace: 'nowrap' }}>
                        {ci.overdue ? `${ci.daysOverdue}d overdue` : `due ${fmtDate(ci.dueDate)}`}
                      </span>;
                    })()}
                    {(r.paymentStatus || 'paid') === 'paid' && onUpdateSale && (
                      <button className="link-btn" style={{ fontSize: 11, color: '#888' }}
                        onClick={() => onUpdateSale(r.id, { paymentStatus: 'credit' })}>→ Credit</button>
                    )}
                    {(r.paymentStatus || 'paid') === 'credit' && onLogPayment && (
                      <button className="link-btn" style={{ fontSize: 11 }} onClick={() => setPayModal(r)}>Log payment</button>
                    )}
                  </div>
                </td>
                <td className="notes">{r.notes || ''}</td>
                <td style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button className="link-btn" onClick={() => setEditSale(r)}>Edit</button>
                  <button className="link-btn" onClick={() => onInvoice(r)}>Invoice</button>
                </td>
              </tr>
            ))}
            {visibleSales.length === 0 && <tr><td colSpan={9} className="empty">{sales.length === 0 ? 'No sales logged yet — record egg or bird sales to build your profit picture.' : 'No sales in this period.'}</td></tr>}
          </tbody>
        </table>
      </div>
      </>}

      {payModal && (
        <LogPaymentModal
          sale={payModal}
          saleAmount={saleOrigCredit(payModal)}
          buyerName={payModal.buyer}
          onClose={() => setPayModal(null)}
          onLogPayment={(payment, fullyPaid) => {
            onLogPayment(payModal.id, payment);
            if (fullyPaid) onUpdateSale(payModal.id, { paymentStatus: 'paid' });
          }}
          onMarkPaid={() => onUpdateSale(payModal.id, { paymentStatus: 'paid' })}
        />
      )}
      {editSale && (
        <SaleForm
          flock={flock}
          prefill={editSale}
          onClose={() => setEditSale(null)}
          onSave={(updated) => { onUpdateSale(editSale.id, updated); setEditSale(null); }}
        />
      )}
    </>
  );
}

export function SaleForm({ flock, onClose, onSave, prefill }) {
  const layer = flock.type === 'layer';
  const { stock: eggStock, sales: allSales, customers: knownBuyers = [], creditDays = 5 } = useContext(EggStockContext);
  const [ackKey, setAckKey] = useState('');
  const isEdit = !!prefill;
  const [f, setF] = useState(() => {
    if (prefill) {
      return {
        date: prefill.date || todayISO(),
        item: prefill.item || (layer ? 'Eggs (crates)' : 'Broilers'),
        quantity: prefill.quantity != null ? String(prefill.quantity) : '',
        unitPrice: prefill.unitPrice != null ? String(prefill.unitPrice) : '',
        amount: prefill.amount != null ? String(prefill.amount) : '',
        buyer: prefill.buyer || '',
        notes: prefill.notes || '',
        cashAmount: prefill.cashAmount != null ? String(prefill.cashAmount) : '',
        momoAmount: prefill.momoAmount != null ? String(prefill.momoAmount) : '',
        creditAmount: prefill.creditAmount != null ? String(prefill.creditAmount) : '',
      };
    }
    return { date: todayISO(), item: layer ? 'Eggs (crates)' : 'Broilers', quantity: '', unitPrice: '', amount: '', buyer: '', notes: '', cashAmount: '', momoAmount: '', creditAmount: '' };
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const autoAmount = (Number(f.quantity) || 0) * (Number(f.unitPrice) || 0);
  const amount = f.amount !== '' ? Number(f.amount) : autoAmount;
  const splitTotal = (Number(f.cashAmount) || 0) + (Number(f.momoAmount) || 0) + (Number(f.creditAmount) || 0);
  const splitOk = splitTotal === 0 || Math.abs(splitTotal - amount) < 0.01;
  const hasCreditSplit = (Number(f.creditAmount) || 0) > 0;
  const lastPrice = (f.item === 'Eggs (crates)' || f.item === 'Eggs (pieces)') && f.buyer.trim() ? lastPriceFor(allSales, f.buyer, f.item) : null;
  const dueOn = hasCreditSplit && f.date ? new Date(Date.parse(f.date) + creditDays * 86400000).toISOString().slice(0, 10) : null;
  const isEggSale = f.item === 'Eggs (crates)' || f.item === 'Eggs (pieces)';
  const qtyNum = Number(f.quantity) || 0;
  const qtyMissing = isEggSale && !(qtyNum > 0);
  const salePcs = isEggSale ? salePieces({ item: f.item, quantity: qtyNum }, CRATE_SIZE) : 0;
  // when editing, give the old quantity back before checking what is left
  const oldPcs = isEdit && prefill && (prefill.item === 'Eggs (crates)' || prefill.item === 'Eggs (pieces)') ? salePieces(prefill, CRATE_SIZE) : 0;
  const availablePcs = eggStock != null ? eggStock + oldPcs : null;
  const overStock = isEggSale && availablePcs != null && salePcs > availablePcs;
  const dupSale = findDuplicateSale(allSales, { date: f.date, item: f.item, buyer: f.buyer, quantity: f.quantity, amount }, isEdit ? prefill.id : undefined);
  const dupKey = `${f.date}|${f.item}|${f.buyer}|${f.quantity}|${amount}`;
  const dupBlocked = !!dupSale && ackKey !== dupKey;
  function submit() {
    if (!f.date || (f.quantity === '' && f.amount === '')) return;
    if (qtyMissing) return;
    if (dupBlocked) { setAckKey(dupKey); return; }
    const cash = Number(f.cashAmount) || 0;
    const momo = Number(f.momoAmount) || 0;
    const credit = Number(f.creditAmount) || 0;
    const hasAnySplit = cash + momo + credit > 0;
    onSave({
      date: f.date, item: f.item,
      quantity: f.quantity === '' ? null : Number(f.quantity),
      unitPrice: f.unitPrice === '' ? null : Number(f.unitPrice),
      amount, buyer: f.buyer || null, notes: f.notes || null,
      cashAmount: hasAnySplit ? cash : amount,
      momoAmount: hasAnySplit ? momo : 0,
      creditAmount: hasAnySplit ? credit : 0,
      paymentStatus: hasCreditSplit ? 'credit' : 'paid',
      ...(isEdit ? {} : { id: newId(), payments: [] }),
    });
  }
  return (
    <Modal title={isEdit ? 'Edit sale' : 'Log sale'} sub={amount ? `Amount: GH₵ ${num(amount, 2)}.` : 'Enter quantity × unit price, or type the amount directly.'} onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Item">
          <select value={f.item} onChange={set('item')}>
            {SALE_ITEMS.map((i) => <option key={i}>{i}</option>)}
          </select>
        </Field>
        <Field label="Quantity"><input type="number" step="0.01" value={f.quantity} onChange={set('quantity')} /></Field>
        <Field label="Unit price (GH₵)"><input type="number" step="0.01" value={f.unitPrice} onChange={set('unitPrice')} /></Field>
        <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} placeholder={autoAmount ? `auto ${num(autoAmount, 2)}` : 'or type total'} /></Field>
        <Field label="Buyer">
          <input value={f.buyer} onChange={set('buyer')} list="buyer-names" autoComplete="off" />
          <datalist id="buyer-names">{knownBuyers.map((n) => <option key={n} value={n} />)}</datalist>
        </Field>
      </div>
      {lastPrice != null && Number(f.unitPrice) !== lastPrice && (
        <p style={{ fontSize: 12, color: '#aaa', margin: '2px 0 6px' }}>
          {f.buyer.trim()} last paid <strong>GH₵ {num(lastPrice, 2)}</strong> {f.item === 'Eggs (crates)' ? 'per crate' : 'per egg'}.{' '}
          <button type="button" className="link-btn" style={{ fontSize: 12 }} onClick={() => setF({ ...f, unitPrice: String(lastPrice) })}>Use this price</button>
        </p>
      )}
      {/* Payment mode split */}
      <div style={{ margin: '10px 0 4px', fontSize: 12, color: '#aaa', fontWeight: 600 }}>
        💰 How was it paid? <span style={{ color: '#666', fontWeight: 400 }}>(split the total across modes — leave blank if all cash)</span>
      </div>
      <div className="form-grid">
        <Field label="💵 Cash (GH₵)"><input type="number" step="0.01" min="0" value={f.cashAmount} onChange={set('cashAmount')} placeholder="0.00" /></Field>
        <Field label="📱 MoMo (GH₵)"><input type="number" step="0.01" min="0" value={f.momoAmount} onChange={set('momoAmount')} placeholder="0.00" /></Field>
        <Field label="📋 Credit (GH₵)"><input type="number" step="0.01" min="0" value={f.creditAmount} onChange={set('creditAmount')} placeholder="0.00" /></Field>
        <Field label="Notes"><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {dueOn && (
        <p style={{ fontSize: 12, color: '#e0a23c', margin: '4px 0 8px' }}>
          Credit is due by <strong>{fmtDate(dueOn)}</strong> ({creditDays} days). {f.buyer.trim() ? '' : 'Add the buyer name so you know who owes you.'}
        </p>
      )}
      {splitTotal > 0 && !splitOk && (
        <p style={{ color: '#e05c5c', fontSize: 12, margin: '4px 0 8px' }}>
          ⚠️ Split total GH₵ {num(splitTotal, 2)} ≠ sale amount GH₵ {num(amount, 2)}
        </p>
      )}
      {qtyMissing && (
        <p style={{ color: '#e05c5c', fontSize: 12, margin: '4px 0 8px' }}>
          ⚠️ Enter how many {f.item === 'Eggs (crates)' ? 'crates' : 'eggs'} were sold. Without a quantity this sale would not reduce your egg stock.
        </p>
      )}
      {!qtyMissing && overStock && (
        <p style={{ color: '#e0a23c', fontSize: 12, margin: '4px 0 8px' }}>
          ⚠️ This sale is {num(salePcs)} eggs (≈ {num(salePcs / CRATE_SIZE, 1)} crates) but only {num(Math.max(0, availablePcs))} eggs (≈ {num(Math.max(0, availablePcs) / CRATE_SIZE, 1)} crates) are in stock. Check the quantity or the Daily Log. You can still save.
        </p>
      )}
      {dupSale && (
        <p style={{ color: '#e0a23c', fontSize: 12, margin: '4px 0 8px' }}>
          ⚠️ A sale with the same date, buyer, item, quantity and amount is already saved. {dupBlocked ? 'Tap “Save anyway” if this is a second, separate sale.' : 'Saving a second one.'}
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit} disabled={(splitTotal > 0 && !splitOk) || qtyMissing}>{dupBlocked ? 'Save anyway' : (isEdit ? 'Update sale' : 'Save sale')}</button>
      </div>
    </Modal>
  );
}

export function AutoBackupsModal({ profileId, onClose, onRestore }) {
  const [items, setItems] = useState(null);
  useEffect(() => {
    let alive = true;
    listSnapshots(profileId).then((r) => { if (alive) setItems(r); }).catch(() => { if (alive) setItems([]); });
    return () => { alive = false; };
  }, [profileId]);
  return (
    <Modal title="Automatic backups" sub="A copy is saved on this device once a day (newest 7 kept). These are not files: download a backup now and then too." onClose={onClose}>
      {items === null && <p className="stat-foot">Loading…</p>}
      {items && items.length === 0 && <p className="stat-foot">No automatic backups yet. The first one is made a few seconds after you open the app on a new day.</p>}
      {items && items.map((r) => (
        <div key={r.id} className="kv" style={{ alignItems: 'center' }}>
          <span className="k">{r.kind === 'emergency' ? 'Safety copy (after a failed save)' : fmtDate(r.date)} · {new Date(r.savedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · {dataRichness(migrate(r.data))} records</span>
          <span className="v"><button className="btn" onClick={() => onRestore(r)}>Restore</button></span>
        </div>
      ))}
      <div className="modal-actions"><button className="btn btn-ghost" onClick={onClose}>Close</button></div>
    </Modal>
  );
}
