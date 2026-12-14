import { useState } from 'react';
import { num, todayISO } from './storage';
import { Field, Modal } from './common';


/* ============================================================
   CREDIT SALES — shared utilities for all 4 sections
   ============================================================ */

/* ── Period filter helpers ─────────────────────────────────────── */

/**
 * Returns { start, end } ISO strings for a given period preset relative to today.
 * 'custom' returns null (caller must supply dates).
 */
function getPeriodRange(period, today) {
  const d = today ? new Date(today) : new Date();
  const iso = (dt) => dt.toISOString().slice(0, 10);
  const startOfDay = (dt) => { const x = new Date(dt); x.setHours(0,0,0,0); return x; };
  switch (period) {
    case 'today': {
      const s = startOfDay(d);
      return { start: iso(s), end: iso(s) };
    }
    case 'week': {
      const day = d.getDay(); // 0=Sun
      const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Mon
      const s = startOfDay(new Date(d.setDate(diff)));
      return { start: iso(s), end: iso(new Date()) };
    }
    case 'month': {
      const s = new Date(d.getFullYear(), d.getMonth(), 1);
      return { start: iso(s), end: iso(new Date()) };
    }
    case 'year': {
      const s = new Date(d.getFullYear(), 0, 1);
      return { start: iso(s), end: iso(new Date()) };
    }
    default: return null;
  }
}

export function filterByPeriod(records, period, customStart, customEnd, dateField = 'date') {
  if (period === 'all') return records;
  let start, end;
  if (period === 'custom') {
    start = customStart || '';
    end = customEnd || '';
  } else {
    const r = getPeriodRange(period);
    if (!r) return records;
    start = r.start; end = r.end;
  }
  return records.filter((rec) => {
    const d = (rec[dateField] || '').slice(0, 10);
    if (start && d < start) return false;
    if (end && d > end) return false;
    return true;
  });
}

export const PERIOD_OPTS = [
  { value: 'all', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
];

export function PeriodFilter({ period, onPeriod, customStart, customEnd, onCustomStart, onCustomEnd }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 14 }}>
      <span style={{ fontSize: 12, color: '#aaa', marginRight: 2 }}>Period:</span>
      {PERIOD_OPTS.map((o) => (
        <button
          key={o.value}
          onClick={() => onPeriod(o.value)}
          style={{
            padding: '4px 12px', borderRadius: 20, fontSize: 12, border: 'none', cursor: 'pointer',
            background: period === o.value ? 'var(--gold)' : 'rgba(255,255,255,0.07)',
            color: period === o.value ? '#111' : '#ccc', fontWeight: period === o.value ? 700 : 400,
          }}
        >{o.label}</button>
      ))}
      {period === 'custom' && (
        <>
          <input type="date" value={customStart} onChange={(e) => onCustomStart(e.target.value)}
            style={{ background: '#2a2a2a', border: '1px solid #444', borderRadius: 6, color: '#fff', padding: '3px 8px', fontSize: 12 }} />
          <span style={{ color: '#888', fontSize: 12 }}>to</span>
          <input type="date" value={customEnd} onChange={(e) => onCustomEnd(e.target.value)}
            style={{ background: '#2a2a2a', border: '1px solid #444', borderRadius: 6, color: '#fff', padding: '3px 8px', fontSize: 12 }} />
        </>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────── */

/** Compute how much of a sale has been paid and what's still owed */
export function calcOwed(sale, saleAmount) {
  const paid = (sale.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  return Math.max(0, (saleAmount || 0) - paid);
}

/**
 * Sum cash / momo / credit across an array of sale or harvest records.
 * Works for both old records (paymentStatus 'paid'/'credit') and new ones
 * with explicit cashAmount / momoAmount / creditAmount fields.
 * `getTotal(r)` extracts the total sale value from one record.
 */
export function calcPayModeTotals(records, getTotal) {
  let cash = 0, momo = 0, credit = 0;
  records.forEach((r) => {
    const total = Number(getTotal(r)) || 0;
    if (r.cashAmount != null || r.momoAmount != null || r.creditAmount != null) {
      // New-style: explicit split
      cash   += Number(r.cashAmount)   || 0;
      momo   += Number(r.momoAmount)   || 0;
      credit += Number(r.creditAmount) || 0;
    } else {
      // Old-style: paymentStatus binary
      if ((r.paymentStatus || 'paid') === 'credit') credit += total;
      else cash += total; // treat old "paid" as cash
    }
  });
  return { cash, momo, credit };
}

/** A row of Cash / MoMo / Credit breakdown tiles */
export function PayModeBreakdown({ cash, momo, credit }) {
  const total = cash + momo + credit;
  if (total === 0) return null;
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
      {[
        { label: '💵 Cash', val: cash, color: '#6abf6a' },
        { label: '📱 MoMo', color: '#D4A537', val: momo },
        { label: '📋 Credit', val: credit, color: credit > 0 ? '#e05c5c' : '#6abf6a' },
      ].map(({ label, val, color }) => (
        <div key={label} style={{
          flex: 1, minWidth: 110, background: 'rgba(255,255,255,0.04)',
          border: `1px solid ${color}44`, borderRadius: 8, padding: '8px 12px',
        }}>
          <div style={{ fontSize: 11, color: '#888', marginBottom: 2 }}>{label}</div>
          <div style={{ fontWeight: 700, fontSize: 15, color }}>{`GH₵ ${num(val, 2)}`}</div>
          {total > 0 && <div style={{ fontSize: 10, color: '#555' }}>{Math.round((val/total)*100)}% of revenue</div>}
        </div>
      ))}
    </div>
  );
}

/** Small badge: Paid / Credit / Part-paid */
export function CreditBadge({ sale, saleAmount }) {
  const status = sale.paymentStatus || 'paid';
  const owed = calcOwed(sale, saleAmount);
  const hasPart = status === 'credit' && owed > 0 && (sale.payments || []).length > 0;
  const label = status === 'paid' ? '✓ Paid' : hasPart ? '⬤ Part-paid' : '○ Credit';
  const cls = status === 'paid' ? 'tag green' : hasPart ? 'tag gold' : 'tag rust';
  return <span className={cls} style={{ fontSize: 11 }}>{label}</span>;
}

/** Modal to log a payment toward a credit sale */
export function LogPaymentModal({ sale, saleAmount, buyerName, onClose, onLogPayment, onMarkPaid }) {
  const owed = calcOwed(sale, saleAmount);
  const [date, setDate] = useState(todayISO());
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const num2 = (v) => (isNaN(Number(v)) ? '—' : Number(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

  function submit() {
    const amt = Number(amount);
    if (!date || !amt || amt <= 0) return;
    const payment = { id: Math.random().toString(36).slice(2, 10), date, amount: amt, note: note || null };
    onLogPayment(payment, amt >= owed);
    onClose();
  }
  function markFullyPaid() {
    // Create a synthetic payment covering the remaining owed balance so the
    // payments ledger is complete. This keeps calcOwed and buildCreditSummary
    // accurate — outstanding drops to zero and collected reflects reality.
    if (owed > 0) {
      const payment = { id: Math.random().toString(36).slice(2, 10), date, amount: owed, note: 'Marked as fully paid' };
      onLogPayment(payment, true);
    } else {
      onMarkPaid();
    }
    onClose();
  }

  return (
    <Modal title="Log payment" sub={`${buyerName || 'Customer'} owes GH₵ ${num2(owed)}`} onClose={onClose}>
      <div className="form-grid">
        <Field label="Payment date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label={`Amount (GH₵) — still owed: ${num2(owed)}`}>
          <input type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`max ${num2(owed)}`} />
        </Field>
        <Field label="Note (optional)" className="span-2"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. bank transfer" /></Field>
      </div>
      {(sale.payments || []).length > 0 && (
        <div style={{ margin: '10px 0', fontSize: 12, color: '#888' }}>
          <strong style={{ color: '#b9ad9a' }}>Payment history:</strong>
          {[...(sale.payments || [])].sort((a, b) => a.date.localeCompare(b.date)).map((p) => (
            <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <span>{p.date}</span>
              <span style={{ color: '#D4A537' }}>GH₵ {num2(p.amount)}</span>
              <span>{p.note || ''}</span>
            </div>
          ))}
        </div>
      )}
      <div className="modal-actions" style={{ flexWrap: 'wrap', gap: 8 }}>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        {owed > 0 && <button className="btn btn-ghost" onClick={markFullyPaid} style={{ borderColor: '#7a9a66', color: '#7a9a66' }}>Mark fully paid</button>}
        <button className="btn btn-gold" onClick={submit} disabled={!amount || Number(amount) <= 0}>Log payment</button>
      </div>
    </Modal>
  );
}
