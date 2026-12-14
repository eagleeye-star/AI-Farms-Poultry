import { useState } from 'react';
import { CreditBadge, LogPaymentModal, PeriodFilter, calcOwed, filterByPeriod } from './periodCredit';
import { GRADES, harvestQtyLabel, harvestRev, newId, sackToSize5 } from './cropHelpers';
import { fmtDate, num, todayISO } from './storage';
import { Field, Modal } from './common';


/* ---------------- Harvest & sales ---------------- */

// Derive the 4-category payment status for a harvest row
function harvestPayCat(r) {
  const status = r.paymentStatus || 'paid';
  const owed = calcOwed(r, harvestRev(r));
  const hasPart = status === 'credit' && owed > 0 && (r.payments || []).length > 0;
  if (status === 'paid' && (r.payments || []).length === 0) return 'cash';
  if (status === 'paid' && (r.payments || []).length > 0) return 'settled';
  if (hasPart) return 'partial';
  return 'unpaid';
}

export function HarvestTab({ rows, fieldName, totalKg, revenue, onAdd, onInvoice, onUpdateHarvest, onHarvestPayment }) {
  const [payModal, setPayModal] = useState(null);
  const [period, setPeriod] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [payFilter, setPayFilter] = useState('all');
  const [sortBy, setSortBy] = useState('date');

  const totalOwed = rows.reduce((s, r) => {
    if ((r.paymentStatus || 'paid') === 'credit') {
      s += calcOwed(r, harvestRev(r));
    }
    return s;
  }, 0);

  // Count per category for filter buttons
  const catCounts = { all: rows.length, cash: 0, unpaid: 0, partial: 0, settled: 0 };
  rows.forEach((r) => { catCounts[harvestPayCat(r)] = (catCounts[harvestPayCat(r)] || 0) + 1; });

  let visibleRows = filterByPeriod(rows, period, customStart, customEnd);
  if (payFilter !== 'all') visibleRows = visibleRows.filter((r) => harvestPayCat(r) === payFilter);
  // Sort
  visibleRows = [...visibleRows].sort((a, b) => {
    if (sortBy === 'status') {
      const order = { unpaid: 0, partial: 1, settled: 2, cash: 3 };
      return (order[harvestPayCat(a)] ?? 9) - (order[harvestPayCat(b)] ?? 9);
    }
    if (sortBy === 'revenue') return harvestRev(b) - harvestRev(a);
    // default: date desc
    return a.date > b.date ? -1 : 1;
  });
  const periodKg = visibleRows.reduce((s, r) => s + (Number(r.weightKg) || 0), 0);
  const periodRev = visibleRows.reduce((s, r) => s + harvestRev(r), 0);
  const periodSacks = visibleRows.filter((r) => (r.unit || 'kg') === 'sack').reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  const periodSize5 = visibleRows.filter((r) => (r.unit || 'kg') === 'sack').reduce((s, r) => s + sackToSize5(r), 0);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Harvest &amp; Sales</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Log harvest</button>
      </div>
      {rows.length > 0 && (() => {
        const allSacks = rows.filter((r) => (r.unit || 'kg') === 'sack').reduce((s, r) => s + (Number(r.quantity) || 0), 0);
        const allSize5 = rows.filter((r) => (r.unit || 'kg') === 'sack').reduce((s, r) => s + sackToSize5(r), 0);
        return (
          <p className="stat-foot" style={{ marginBottom: 10 }}>
            All time:
            {totalKg > 0 && <> <strong style={{ color: 'var(--green)' }}>{num(totalKg, 1)} kg</strong></>}
            {allSacks > 0 && <> · <strong style={{ color: '#D4A537' }}>{num(allSacks, 0)} sacks</strong> ({num(allSize5, 2)} Size 5)</>}
            {' '}· revenue <strong style={{ color: 'var(--gold)' }}>GH₵ {num(revenue, 2)}</strong>
          </p>
        );
      })()}
      {totalOwed > 0 && (
        <div className="alert-banner" style={{ background: 'rgba(192,57,43,0.12)', border: '1px solid rgba(192,57,43,0.3)', borderRadius: 7, padding: '9px 14px', marginBottom: 14, fontSize: 13, color: '#e07070' }}>
          ⚠️ Outstanding credit: <strong>GH₵ {num(totalOwed, 2)}</strong> still owed from pepper harvests.
        </div>
      )}
      <PeriodFilter
        period={period} onPeriod={setPeriod}
        customStart={customStart} customEnd={customEnd}
        onCustomStart={setCustomStart} onCustomEnd={setCustomEnd}
      />

      {/* Payment status filter + sort */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Filter:</span>
        {[
          { key: 'all',     label: `All (${catCounts.all})` },
          { key: 'cash',    label: `✓ Cash (${catCounts.cash || 0})` },
          { key: 'unpaid',  label: `○ Owing (${catCounts.unpaid || 0})` },
          { key: 'partial', label: `⬤ Part-paid (${catCounts.partial || 0})` },
          { key: 'settled', label: `✓ Settled (${catCounts.settled || 0})` },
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
          <option value="revenue">Revenue (highest first)</option>
        </select>
      </div>

      {period !== 'all' && visibleRows.length > 0 && (
        <p style={{ fontSize: 12, color: '#aaa', marginBottom: 10 }}>
          {visibleRows.length} harvest(s)
          {periodKg > 0 && <> · <strong style={{ color: 'var(--green)' }}>{num(periodKg, 1)} kg</strong></>}
          {periodSacks > 0 && <> · <strong style={{ color: '#D4A537' }}>{num(periodSacks, 0)} sacks</strong> (<strong style={{ color: '#D4A537' }}>{num(periodSize5, 2)} Size 5</strong>)</>}
          {' '}· Revenue: <strong style={{ color: 'var(--gold)' }}>GH₵ {num(periodRev, 2)}</strong>
        </p>
      )}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Field</th><th>Qty / Weight</th><th>Unit</th><th>Size 5 equiv.</th><th>Grade</th><th>Price/unit</th><th>Revenue</th><th>Buyer</th><th>Status</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {visibleRows.map((r) => {
              const rev = harvestRev(r);
              const unit = r.unit || 'kg';
              const priceLabel = unit === 'kg' ? (r.pricePerKg != null ? `GH₵ ${num(r.pricePerKg, 2)}/kg` : '—')
                : (r.pricePerUnit != null ? `GH₵ ${num(r.pricePerUnit, 2)}/${unit}` : '—');
              return (
                <tr key={r.id}>
                  <td className="mono">{fmtDate(r.date)}</td>
                  <td>{fieldName(r.fieldId)}</td>
                  <td className="mono">{unit === 'sack' ? `${num(r.quantity, 0)} sack${Number(r.quantity) !== 1 ? 's' : ''}` : harvestQtyLabel(r)}</td>
                  <td><span className={`tag ${unit === 'kg' ? '' : unit === 'sack' ? 'gold' : 'green'}`}>{unit}</span></td>
                  <td className="mono" style={{ color: unit === 'sack' ? '#D4A537' : '#666' }}>
                    {unit === 'sack' ? `${num(sackToSize5(r), 2)}` : '—'}
                  </td>
                  <td>{r.grade ? <span className={`tag ${r.grade.startsWith('Grade A') ? 'green' : r.grade.startsWith('Grade B') ? 'gold' : 'rust'}`}>{r.grade}</span> : '—'}</td>
                  <td className="mono">{priceLabel}</td>
                  <td className="mono">{rev ? `GH₵ ${num(rev, 2)}` : '—'}</td>
                  <td>{r.buyer || '—'}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <CreditBadge sale={r} saleAmount={rev} />
                      {(r.paymentStatus || 'paid') === 'paid' && onUpdateHarvest && (
                        <button className="link-btn" style={{ fontSize: 11, color: '#888' }}
                          onClick={() => onUpdateHarvest(r.id, { paymentStatus: 'credit' })}>→ Credit</button>
                      )}
                      {(r.paymentStatus || 'paid') === 'credit' && onHarvestPayment && (
                        <button className="link-btn" style={{ fontSize: 11 }} onClick={() => setPayModal({ ...r, _rev: harvestRev(r) })}>Log payment</button>
                      )}
                    </div>
                  </td>
                  <td className="notes">{r.notes || ''}</td>
                  <td><button className="link-btn" onClick={() => onInvoice(r)}>Invoice</button></td>
                </tr>
              );
            })}
            {visibleRows.length === 0 && <tr><td colSpan={12} className="empty">{rows.length === 0 ? 'No harvest logged yet — record each pick to build your yield and revenue picture.' : 'No harvests in this period.'}</td></tr>}
          </tbody>
        </table>
      </div>
      {payModal && (
        <LogPaymentModal
          sale={payModal}
          saleAmount={payModal._rev}
          buyerName={payModal.buyer}
          onClose={() => setPayModal(null)}
          onLogPayment={(payment, fullyPaid) => {
            onHarvestPayment(payModal.id, payment);
            if (fullyPaid) onUpdateHarvest(payModal.id, { paymentStatus: 'paid' });
          }}
          onMarkPaid={() => onUpdateHarvest(payModal.id, { paymentStatus: 'paid' })}
        />
      )}
    </>
  );
}

export function HarvestForm({ fields, defaultField, onClose, onSave }) {
  const [f, setF] = useState({
    date: todayISO(), fieldId: defaultField,
    unit: 'kg',
    weightKg: '',      // used when unit === 'kg'
    quantity: '',      // used when unit === 'sack' or 'crate'
    sackWeightKg: '50', // weight of each farm sack (default 50 kg)
    grade: GRADES[0],
    pricePerKg: '',    // used when unit === 'kg'
    pricePerUnit: '',  // used when unit === 'sack' or 'crate'
    buyer: '', notes: '', cashAmount: '', momoAmount: '', creditAmount: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const isByWeight = f.unit === 'kg';
  const isSack = f.unit === 'sack';
  const rev = isByWeight
    ? (Number(f.weightKg) || 0) * (Number(f.pricePerKg) || 0)
    : (Number(f.quantity) || 0) * (Number(f.pricePerUnit) || 0);

  // Size 5 equivalent — only meaningful for sacks
  const previewSize5 = isSack
    ? ((Number(f.quantity) || 0) * (Number(f.sackWeightKg) || 50)) / 125
    : null;

  const splitTotal = (Number(f.cashAmount) || 0) + (Number(f.momoAmount) || 0) + (Number(f.creditAmount) || 0);
  const splitOk = splitTotal === 0 || Math.abs(splitTotal - rev) < 0.01;
  const hasCreditSplit = (Number(f.creditAmount) || 0) > 0;

  const canSave = f.date && f.fieldId && (isByWeight ? f.weightKg !== '' : f.quantity !== '');

  function submit() {
    if (!canSave) return;
    const cash = Number(f.cashAmount) || 0;
    const momo = Number(f.momoAmount) || 0;
    const credit = Number(f.creditAmount) || 0;
    const hasAnySplit = cash + momo + credit > 0;
    const base = {
      id: newId(), date: f.date, fieldId: f.fieldId,
      unit: f.unit,
      grade: f.grade || null,
      buyer: f.buyer || null, notes: f.notes || null,
      cashAmount: hasAnySplit ? cash : rev,
      momoAmount: hasAnySplit ? momo : 0,
      creditAmount: hasAnySplit ? credit : 0,
      paymentStatus: hasCreditSplit ? 'credit' : 'paid',
      payments: [],
    };
    if (isByWeight) {
      onSave({ ...base, weightKg: Number(f.weightKg), pricePerKg: f.pricePerKg === '' ? null : Number(f.pricePerKg) });
    } else if (f.unit === 'sack') {
      const sackKg = Number(f.sackWeightKg) || 50;
      const size5Sacks = ((Number(f.quantity) || 0) * sackKg) / 125;
      onSave({ ...base, quantity: Number(f.quantity), sackWeightKg: sackKg, size5Sacks, pricePerUnit: f.pricePerUnit === '' ? null : Number(f.pricePerUnit) });
    } else {
      onSave({ ...base, quantity: Number(f.quantity), pricePerUnit: f.pricePerUnit === '' ? null : Number(f.pricePerUnit) });
    }
  }

  const unitLabel = f.unit === 'sack' ? 'sack' : f.unit === 'crate' ? 'crate' : 'kg';

  return (
    <Modal title="Log harvest" sub={rev ? `Revenue: GH₵ ${num(rev, 2)}.` : 'Enter quantity and price to see revenue.'} onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>

        {/* Unit selector */}
        <Field label="Sell by">
          <select value={f.unit} onChange={set('unit')}>
            <option value="kg">Weight (kg)</option>
            <option value="sack">Sacks</option>
            <option value="crate">Crates</option>
          </select>
        </Field>

        {/* Quantity field — label changes with unit */}
        {isByWeight
          ? <Field label="Weight (kg)"><input type="number" step="0.1" min="0" value={f.weightKg} onChange={set('weightKg')} placeholder="e.g. 50" /></Field>
          : <Field label={`No. of ${unitLabel}s`}><input type="number" step="1" min="0" value={f.quantity} onChange={set('quantity')} placeholder={`how many ${unitLabel}s`} /></Field>
        }

        {/* Sack weight + Size 5 conversion — only shown when unit = sack */}
        {isSack && (
          <Field label="Each sack weighs (kg)">
            <input type="number" step="1" min="1" value={f.sackWeightKg} onChange={set('sackWeightKg')} placeholder="50" />
          </Field>
        )}
        {isSack && previewSize5 != null && Number(f.quantity) > 0 && (
          <Field label="= Size 5 sacks (market)">
            <input value={`${num(previewSize5, 2)} Size 5 sack${previewSize5 !== 1 ? 's' : ''}`} disabled style={{ color: '#D4A537', fontWeight: 600 }} />
          </Field>
        )}

        <Field label="Grade">
          <select value={f.grade} onChange={set('grade')}>
            {GRADES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </Field>

        {/* Price field — label changes with unit */}
        {isByWeight
          ? <Field label="Price per kg (GH₵)"><input type="number" step="0.01" min="0" value={f.pricePerKg} onChange={set('pricePerKg')} placeholder="per kg" /></Field>
          : <Field label={`Price per ${unitLabel} (GH₵)`}><input type="number" step="0.01" min="0" value={f.pricePerUnit} onChange={set('pricePerUnit')} placeholder={`per ${unitLabel}`} /></Field>
        }

        <Field label="Buyer"><input value={f.buyer} onChange={set('buyer')} placeholder="market, aggregator, trader…" /></Field>
        <Field label="Revenue (auto)"><input value={rev ? `GH₵ ${num(rev, 2)}` : '—'} disabled /></Field>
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
          ⚠️ Split total GH₵ {num(splitTotal, 2)} ≠ revenue GH₵ {num(rev, 2)}
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit} disabled={!canSave || (splitTotal > 0 && !splitOk)}>Save harvest</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ============= FLOCK / SALES / REMINDERS COMPONENTS ========== */
/* ============================================================= */

export const SALE_ITEMS = ['Eggs (crates)', 'Eggs (pieces)', 'Spent hens', 'Broilers', 'Cockerels', 'Other'];

export function FarmProfileForm({ profile, onClose, onSave }) {
  const [f, setF] = useState({
    farmName: profile?.farmName || '', location: profile?.location || '',
    email: profile?.email || '', phone: profile?.phone || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.farmName) return;
    onSave({ farmName: f.farmName, location: f.location || '', email: f.email || '', phone: f.phone || '' });
  }
  return (
    <Modal
      title="Farm Profile"
      sub="Shown across the app's headers, invoices, and backups — this is what makes it your farm, not a copy of someone else's."
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Farm name" span2><input value={f.farmName} onChange={set('farmName')} placeholder="e.g. Green Valley Farms" /></Field>
        <Field label="Location"><input value={f.location} onChange={set('location')} placeholder="e.g. Kasoa, Central Region" /></Field>
        <Field label="Contact email"><input type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Contact phone / WhatsApp" span2><input value={f.phone} onChange={set('phone')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit} disabled={!f.farmName}>Save profile</button>
      </div>
    </Modal>
  );
}

export function FlockForm({ flock, onClose, onSave }) {
  const isNew = !flock;
  const [f, setF] = useState({
    flockName: flock?.flockName || '', type: flock?.type || 'broiler',
    breed: flock?.breed || '', startDate: flock?.startDate || todayISO(),
    initialBirds: flock?.initialBirds ?? '', location: flock?.location || 'Eikwe, Western Region',
    setupCost: flock?.setupCost ?? '', notes: flock?.notes || '',
    polWeekOverride: flock?.polWeekOverride ?? '', status: flock?.status || 'active',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.flockName || f.initialBirds === '') return;
    onSave({
      id: flock?.id || newId(),
      flockName: f.flockName,
      type: f.type,
      breed: f.breed || (f.type === 'broiler' ? 'Ross 308' : 'Layers'),
      startDate: f.startDate,
      initialBirds: Number(f.initialBirds),
      location: f.location || '',
      standardKey: f.type === 'broiler' ? 'ross308_broiler' : 'hyline_layer',
      setupCost: f.setupCost === '' ? null : Number(f.setupCost),
      notes: f.notes || '',
      polWeekOverride: f.polWeekOverride === '' ? null : Number(f.polWeekOverride),
      status: isNew ? 'active' : f.status,
    });
  }
  return (
    <Modal title={isNew ? 'Add flock / new batch' : `Edit ${flock.flockName}`} sub={isNew ? 'Start a new broiler batch or layer flock — each keeps its own log and standard.' : 'Flock details and setup cost.'} onClose={onClose}>
      <div className="form-grid">
        <Field label="Flock name" span2><input value={f.flockName} onChange={set('flockName')} placeholder="e.g. Broilers — Aug batch" /></Field>
        <Field label="Type">
          <select value={f.type} onChange={set('type')}>
            <option value="broiler">Broiler (Ross 308 standard)</option>
            <option value="layer">Layer (Hy-Line standard)</option>
          </select>
        </Field>
        <Field label="Breed"><input value={f.breed} onChange={set('breed')} placeholder={f.type === 'broiler' ? 'Ross 308' : 'Hy-Line'} /></Field>
        <Field label="Start / arrival date"><input type="date" value={f.startDate} onChange={set('startDate')} /></Field>
        <Field label="Birds placed"><input type="number" value={f.initialBirds} onChange={set('initialBirds')} /></Field>
        <Field label="Location"><input value={f.location} onChange={set('location')} /></Field>
        <Field label="Setup cost (GH₵)"><input type="number" step="0.01" value={f.setupCost} onChange={set('setupCost')} placeholder="chicks, brooding, etc." /></Field>
        {f.type === 'layer' && (
          <Field label="Expected point of lay (week)">
            <input type="number" value={f.polWeekOverride} onChange={set('polWeekOverride')} placeholder="21 (Hy-Line standard) — set your own if different" />
          </Field>
        )}
        {!isNew && (
          <Field label="Status">
            <select value={f.status} onChange={set('status')}>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
            </select>
          </Field>
        )}
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {!isNew && f.status === 'completed' && (
        <p className="stat-foot" style={{ marginTop: 0 }}>
          Marking this flock Completed just moves it out of the everyday flock switcher — nothing is
          deleted, and its full Daily Log, Sales &amp; Profit, and history stay exactly as they are.
          You can switch it back to Active anytime, or find it under "Show completed" in the switcher.
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isNew ? 'Create flock' : 'Save flock'}</button>
      </div>
    </Modal>
  );
}
