import { useState } from 'react';
import { daysBetween, fmtDate, num, todayISO } from './storage';
import { BSF_SUBSTRATES, BSF_USES, CAPEX_CATEGORIES, CAPEX_DEFAULT_LIFE, EXPENSE_CATEGORIES, FUEL_EQUIPMENT, FUEL_TYPES, PAYMENT_KINDS, PAYMENT_METHODS, PAY_TYPES, annualCharge, bookValue, bsfBatchStatus, chargedToDate, nextPaymentDue, ownerLoanBalance, paymentBalanceImpact, paymentCostImpact, paymentRawAmount, staffBalanceOwed } from './financeHelpers';
import { newId } from './cropHelpers';
import { Field, Modal, StatCard, useToastConfirm } from './common';


export function ExpenseForm({ entry, fields, flocks, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    date: entry?.date || todayISO(),
    kind: entry?.capital ? 'capital' : 'running',
    category: (!entry?.capital && entry?.category) || 'Labour',
    capexCategory: (entry?.capital && entry?.category) || 'Insect net house',
    description: entry?.description || '',
    amount: entry?.amount ?? '',
    scope: entry?.scope || 'general',
    target: entry?.target || 'shared',
    usefulLifeYears: entry?.usefulLifeYears ?? 4,
    notes: entry?.notes || '',
  });
  const isCapital = f.kind === 'capital';

  function set(k) {
    return (e) => {
      const v = e.target.value;
      // Picking a capital category pulls in its typical working life.
      if (k === 'capexCategory') {
        setF({ ...f, capexCategory: v, usefulLifeYears: CAPEX_DEFAULT_LIFE[v] ?? 5 });
        return;
      }
      // Changing enterprise resets the target, since the options differ.
      if (k === 'scope') {
        setF({ ...f, scope: v, target: 'shared' });
        return;
      }
      setF({ ...f, [k]: v });
    };
  }

  const targetOptions = f.scope === 'pepper'
    ? [...fields.map((fl) => [fl.id, fl.name]), ['shared', 'All fields / shared']]
    : f.scope === 'poultry'
      ? [...flocks.map((fl) => [fl.id, fl.flockName]), ['shared', 'All flocks / shared']]
      : f.scope === 'goats'
        ? [['shared', 'Whole herd']]
        : [['shared', 'Whole farm']];

  const amount = Number(f.amount) || 0;
  const life = Number(f.usefulLifeYears) || 1;
  const perYear = isCapital && amount ? amount / life : null;

  function submit() {
    if (!f.date || f.amount === '') return;
    onSave({
      id: entry?.id || newId(), date: f.date,
      capital: isCapital,
      category: isCapital ? f.capexCategory : f.category,
      description: f.description || null,
      amount, scope: f.scope, target: f.target,
      usefulLifeYears: isCapital ? life : null,
      notes: f.notes || null,
    });
  }

  return (
    <Modal
      title={isEdit ? 'Edit entry' : (isCapital ? 'Add structure or equipment' : 'Add farm expense')}
      sub={isCapital
        ? 'Something that lasts several seasons — a net house, coop, or borehole.'
        : "Running costs the poultry, pepper, and goat logs don't already capture."}
      onClose={onClose}
    >
      <div className="kind-toggle">
        <button
          className={!isCapital ? 'active' : ''}
          onClick={() => setF({ ...f, kind: 'running' })}
        >Running cost</button>
        <button
          className={isCapital ? 'active' : ''}
          onClick={() => setF({ ...f, kind: 'capital' })}
        >Structure / equipment</button>
      </div>

      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>

        {isCapital ? (
          <Field label="What is it?">
            <select value={f.capexCategory} onChange={set('capexCategory')}>
              {CAPEX_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        ) : (
          <Field label="Category">
            <select value={f.category} onChange={set('category')}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        )}

        <Field label="Enterprise">
          <select value={f.scope} onChange={set('scope')}>
            <option value="general">Whole farm</option>
            <option value="poultry">Poultry</option>
            <option value="pepper">Bell pepper</option>
            <option value="goats">Goats</option>
          </select>
        </Field>

        <Field label={f.scope === 'pepper' ? 'Which field?' : f.scope === 'poultry' ? 'Which flock / house?' : 'Applies to'}>
          <select value={f.target} onChange={set('target')}>
            {targetOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </Field>

        <Field label="Description" span2>
          <input value={f.description} onChange={set('description')}
            placeholder={isCapital ? 'e.g. 50-mesh net house, 25m x 20m' : 'e.g. casual labour, 3 days'} />
        </Field>

        <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} /></Field>

        {isCapital && (
          <Field label="Useful life (years)">
            <input type="number" step="1" min="1" value={f.usefulLifeYears} onChange={set('usefulLifeYears')} />
          </Field>
        )}

        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>

      {isCapital && perYear != null && (
        <p className="stat-foot" style={{ marginTop: 4 }}>
          Spread over {life} year(s), this charges about <strong>GH₵ {num(perYear, 2)} per year</strong> to
          {f.scope === 'pepper' ? ' this field' : f.scope === 'poultry' ? ' this flock' : ' the farm'} instead of
          the full GH₵ {num(amount, 2)} landing on one season.
        </p>
      )}

      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : (isCapital ? 'Save structure' : 'Save expense')}</button>
      </div>
    </Modal>
  );
}

/* ---------------- Assets & structures table ---------------- */

export function AssetsTable({ capital, labelFor, onDelete }) {
  if (!capital.length) {
    return (
      <p className="empty" style={{ padding: '18px 0' }}>
        No structures logged yet — add your net house, coops, drip system or borehole so their cost
        is spread across the seasons they actually serve.
      </p>
    );
  }
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th>Built</th><th>Structure</th><th>Description</th><th>Assigned to</th>
            <th>Cost</th><th>Life</th><th>Per year</th><th>Written off</th><th>Book value</th><th></th>
          </tr>
        </thead>
        <tbody>
          {capital.map((r) => (
            <tr key={r.id}>
              <td className="mono">{fmtDate(r.date)}</td>
              <td>{r.category}</td>
              <td>{r.description || '—'}</td>
              <td>{labelFor(r)}</td>
              <td className="mono">GH₵ {num(r.amount, 2)}</td>
              <td className="mono">{r.usefulLifeYears}y</td>
              <td className="mono">GH₵ {num(annualCharge(r), 2)}</td>
              <td className="mono">GH₵ {num(chargedToDate(r), 2)}</td>
              <td className="mono"><span className="tag green">GH₵ {num(bookValue(r), 2)}</span></td>
              <td><button className="link-btn rust" onClick={() => onDelete(r.id)}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ============================================================= */
/* =================== FARM TEAM & PAYROLL ====================== */
/* ============================================================= */

export function StaffPayrollTab({ staff, payments, labelFor, onAddStaff, onEditStaff, onDeleteStaff, onAddPayment, onEditPayment, onDeletePayment }) {
  const { askConfirm } = useToastConfirm();
  const active = staff.filter((s) => s.status !== 'inactive');
  const inactive = staff.filter((s) => s.status === 'inactive');

  // Who's due or overdue for their next expected payment.
  const dueSoon = active
    .map((s) => {
      const due = nextPaymentDue(s, payments);
      const daysLeft = due ? daysBetween(todayISO(), due) : null;
      return { staff: s, due, daysLeft };
    })
    .filter((x) => x.daysLeft !== null && x.daysLeft <= 2)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  const withBalance = active
    .map((s) => ({ staff: s, balance: staffBalanceOwed(payments, s.id) }))
    .filter((x) => x.balance > 0);

  const totalPaidToDate = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const sortedPayments = [...payments].sort((a, b) => new Date(b.date) - new Date(a.date));
  const nameFor = (id) => (staff.find((s) => s.id === id) || {}).name || 'Former staff';

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Farm Team</h3>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={onAddStaff}>+ Add staff</button>
          <button className="btn btn-gold" onClick={onAddPayment} disabled={!active.length}>+ Log payment</button>
        </div>
      </div>

      <div className="grid grid-4">
        <StatCard title="Active Staff" value={num(active.length)} tone="gold" foot={`${staff.length} total on record`} />
        <StatCard title="Paid to Date" value={`GH₵ ${num(totalPaidToDate, 2)}`} tone="rust" foot="all wages & advances" />
        <StatCard
          title="Payments Due"
          value={dueSoon.length ? String(dueSoon.length) : 'None'}
          tone={dueSoon.some((x) => x.daysLeft < 0) ? 'rust' : dueSoon.length ? 'gold' : 'green'}
          foot={dueSoon.length ? 'within 2 days or overdue' : 'nothing due soon'}
        />
        <StatCard
          title="Advances Outstanding"
          value={withBalance.length ? `GH₵ ${num(withBalance.reduce((s, x) => s + x.balance, 0), 2)}` : '—'}
          tone={withBalance.length ? 'gold' : 'green'}
          foot={withBalance.length ? `owed by ${withBalance.length} staff` : 'all settled'}
        />
      </div>

      {dueSoon.length > 0 && (
        <div style={{ marginTop: 16 }}>
          {dueSoon.map(({ staff: s, due, daysLeft }) => (
            <div className="stale-banner" key={s.id} style={{ marginBottom: 8 }}>
              ⚠ <span>
                <strong>{s.name}</strong> ({s.payType.toLowerCase()}) —{' '}
                {daysLeft < 0 ? `payment overdue by ${Math.abs(daysLeft)}d` : daysLeft === 0 ? 'payment due today' : `payment due in ${daysLeft}d`}
                {' '}(expected {fmtDate(due)}).
              </span>
            </div>
          ))}
        </div>
      )}

      <p className="section-title">Staff</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Name</th><th>Role</th><th>Pay</th><th>Phone</th><th>Started</th><th>Balance owed</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {[...active, ...inactive].map((s) => {
              const balance = staffBalanceOwed(payments, s.id);
              return (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.role || '—'}</td>
                  <td className="mono">{s.payType} · GH₵ {num(s.rate, 2)}</td>
                  <td>{s.phone || '—'}</td>
                  <td className="mono">{s.startDate ? fmtDate(s.startDate) : '—'}</td>
                  <td className="mono">{balance > 0 ? <span className="tag gold">GH₵ {num(balance, 2)}</span> : '—'}</td>
                  <td>{s.status === 'inactive' ? <span className="tag">Inactive</span> : <span className="tag green">Active</span>}</td>
                  <td>
                    <span style={{ display: 'flex', gap: 8 }}>
                      <button className="link-btn" onClick={() => onEditStaff(s)}>Edit</button>
                      {payments.some((p) => p.staffId === s.id) ? (
                        <span className="stat-foot" style={{ margin: 0 }} title="Has payment history — mark Inactive instead">has history</span>
                      ) : (
                        <button className="link-btn rust" onClick={async () => { if (await askConfirm(`Remove ${s.name} from the team?`)) onDeleteStaff(s.id); }}>Delete</button>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
            {staff.length === 0 && <tr><td colSpan={8} className="empty">No farm help on record yet — add your first team member to start tracking payments.</td></tr>}
          </tbody>
        </table>
      </div>

      <p className="section-title">Payments</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Staff</th><th>Type</th><th>Amount</th><th>Method</th><th>Assigned to</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {sortedPayments.map((p) => (
              <tr key={p.id}>
                <td className="mono">{fmtDate(p.date)}</td>
                <td>{nameFor(p.staffId)}</td>
                <td>
                  <span className={`tag ${p.paymentKind === 'Advance' ? 'gold' : p.paymentKind === 'Wage' ? 'green' : ''}`}>
                    {p.paymentKind}
                  </span>
                </td>
                <td className="mono">
                  {p.paymentKind === 'Repaid in cash' ? '−' : ''}GH₵ {num(paymentRawAmount(p), 2)}
                </td>
                <td>{p.method || '—'}</td>
                <td>{labelFor(p)}</td>
                <td className="notes">{p.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onEditPayment(p)}>Edit</button>
                    <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this payment record?')) onDeletePayment(p.id); }}>Delete</button>
                  </span>
                </td>
              </tr>
            ))}
            {payments.length === 0 && <tr><td colSpan={8} className="empty">No payments logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">
        Advances count as cost the day they're paid out — real cash left the farm. "Worked off" clears
        the balance without adding new cost, since no fresh cash moved. "Repaid in cash" refunds the
        cost when the money actually comes back.
      </p>
    </>
  );
}

export function StaffForm({ entry, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    name: entry?.name || '', role: entry?.role || '', phone: entry?.phone || '',
    payType: entry?.payType || 'Weekly', rate: entry?.rate ?? '',
    startDate: entry?.startDate || todayISO(), status: entry?.status || 'active', notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.name) return;
    onSave({
      id: entry?.id || newId(), name: f.name, role: f.role || null, phone: f.phone || null,
      payType: f.payType, rate: f.rate === '' ? null : Number(f.rate),
      startDate: f.startDate || null, status: f.status, notes: f.notes || null,
    });
  }
  return (
    <Modal title={isEdit ? `Edit ${entry.name}` : 'Add staff'} sub="Farm help — a family member, casual worker, or hired hand." onClose={onClose}>
      <div className="form-grid">
        <Field label="Name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Comfort" /></Field>
        <Field label="Role"><input value={f.role} onChange={set('role')} placeholder="e.g. General farm hand" /></Field>
        <Field label="Phone"><input value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Pay type">
          <select value={f.payType} onChange={set('payType')}>
            {PAY_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Rate (GH₵)"><input type="number" step="0.01" value={f.rate} onChange={set('rate')} placeholder="usual amount per period" /></Field>
        <Field label="Start date"><input type="date" value={f.startDate} onChange={set('startDate')} /></Field>
        {isEdit && (
          <Field label="Status">
            <select value={f.status} onChange={set('status')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
        )}
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : 'Add staff'}</button>
      </div>
    </Modal>
  );
}

export function PaymentForm({ entry, staff, fields, flocks, payments, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const activeStaff = staff.filter((s) => s.status !== 'inactive' || (entry && entry.staffId === s.id));
  const [f, setF] = useState({
    staffId: entry?.staffId || (activeStaff[0] && activeStaff[0].id) || '',
    date: entry?.date || todayISO(),
    kind: entry?.paymentKind || 'Wage',
    amount: entry ? (paymentRawAmount(entry) || '') : '',
    method: entry?.method || 'Cash',
    scope: entry?.scope || 'general',
    target: entry?.target || 'shared',
    notes: entry?.notes || '',
  });

  function set(k) {
    return (e) => {
      const v = e.target.value;
      if (k === 'scope') { setF({ ...f, scope: v, target: 'shared' }); return; }
      if (k === 'staffId') {
        // Suggest the person's usual rate when switching to them, for Wage payments.
        const person = staff.find((s) => s.id === v);
        const suggest = f.kind === 'Wage' && person && person.rate != null && f.amount === '';
        setF({ ...f, staffId: v, amount: suggest ? String(person.rate) : f.amount });
        return;
      }
      setF({ ...f, [k]: v });
    };
  }

  const selectedStaff = staff.find((s) => s.id === f.staffId);
  const currentBalance = selectedStaff ? staffBalanceOwed(payments.filter((p) => p.id !== entry?.id), selectedStaff.id) : 0;

  const targetOptions = f.scope === 'pepper'
    ? [...fields.map((fl) => [fl.id, fl.name]), ['shared', 'All fields / shared']]
    : f.scope === 'poultry'
      ? [...flocks.map((fl) => [fl.id, fl.flockName]), ['shared', 'All flocks / shared']]
      : f.scope === 'goats'
        ? [['shared', 'Whole herd']]
        : [['shared', 'Whole farm']];

  function submit() {
    if (!f.staffId || !f.date || f.amount === '') return;
    const person = staff.find((s) => s.id === f.staffId);
    const amount = Number(f.amount) || 0;
    onSave({
      id: entry?.id || newId(),
      date: f.date,
      capital: false,
      category: 'Labour',
      staffId: f.staffId,
      paymentKind: f.kind,
      description: `${f.kind} — ${person ? person.name : ''}`,
      amount: paymentCostImpact(f.kind, amount),
      balanceAmount: paymentBalanceImpact(f.kind, amount),
      method: f.method,
      scope: f.scope,
      target: f.target,
      notes: f.notes || null,
    });
  }

  return (
    <Modal
      title={isEdit ? 'Edit payment' : 'Log payment'}
      sub={
        f.kind === 'Advance' ? "Cash given ahead of work — counts as cost now, and adds to their balance owed."
        : f.kind === 'Worked off' ? 'Clears balance owed through work done — no new cash cost.'
        : f.kind === 'Repaid in cash' ? 'They paid cash back — reduces cost and their balance owed.'
        : 'Normal payment for work completed.'
      }
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Staff member" span2>
          <select value={f.staffId} onChange={set('staffId')}>
            {activeStaff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Type">
          <select value={f.kind} onChange={set('kind')}>
            {PAYMENT_KINDS.map((k) => <option key={k}>{k}</option>)}
          </select>
        </Field>
        <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Method">
          <select value={f.method} onChange={set('method')}>
            {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Enterprise">
          <select value={f.scope} onChange={set('scope')}>
            <option value="general">Whole farm</option>
            <option value="poultry">Poultry</option>
            <option value="pepper">Bell pepper</option>
            <option value="goats">Goats</option>
          </select>
        </Field>
        <Field label={f.scope === 'pepper' ? 'Which field?' : f.scope === 'poultry' ? 'Which flock?' : 'Applies to'}>
          <select value={f.target} onChange={set('target')}>
            {targetOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {selectedStaff && currentBalance > 0 && (
        <p className="stat-foot" style={{ marginTop: 4 }}>
          {selectedStaff.name} currently owes the farm <strong>GH₵ {num(currentBalance, 2)}</strong> from a past advance.
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : 'Save payment'}</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ========================= FUEL TRACKER ======================= */
/* ============================================================= */

export function FuelTab({ fuel, labelFor, onAdd, onEdit, onDelete }) {
  const { askConfirm } = useToastConfirm();
  const sorted = [...fuel].sort((a, b) => new Date(b.date) - new Date(a.date));
  const totalSpent = fuel.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const totalLiters = fuel.reduce((s, r) => s + (Number(r.liters) || 0), 0);
  const avgPrice = totalLiters ? totalSpent / totalLiters : null;

  const byEquipment = {};
  fuel.forEach((r) => {
    const key = r.equipment || 'Unspecified';
    byEquipment[key] = (byEquipment[key] || 0) + (Number(r.amount) || 0);
  });
  const topEquipment = Object.entries(byEquipment).sort((a, b) => b[1] - a[1]).slice(0, 4);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Fuel</h3>
        <button className="btn btn-gold" onClick={onAdd}>+ Log purchase</button>
      </div>

      <div className="grid grid-4">
        <StatCard title="Total Spent" value={`GH₵ ${num(totalSpent, 2)}`} tone="rust" foot={`${fuel.length} purchase(s)`} />
        <StatCard title="Total Liters" value={`${num(totalLiters, 1)} L`} tone="gold" />
        <StatCard title="Avg Price / Liter" value={avgPrice != null ? `GH₵ ${num(avgPrice, 2)}` : '—'} foot="across all purchases" />
        <StatCard title="Last Purchase" value={sorted.length ? fmtDate(sorted[0].date) : '—'} tone="green" foot={sorted.length ? (sorted[0].equipment || '—') : ''} />
      </div>

      {topEquipment.length > 0 && (
        <>
          <p className="section-title">Spend by equipment</p>
          <div className="grid grid-4" style={{ marginBottom: 6 }}>
            {topEquipment.map(([eq, amt]) => (
              <StatCard key={eq} title={eq} value={`GH₵ ${num(amt, 2)}`} foot="spent to date" />
            ))}
          </div>
        </>
      )}

      <p className="section-title">Purchases</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Type</th><th>Equipment</th><th>Liters</th><th>Price/L</th><th>Cost</th><th>Assigned to</th><th>Supplier</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.id}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td>{r.fuelType || '—'}</td>
                <td>{r.equipment || '—'}</td>
                <td className="mono">{r.liters != null ? num(r.liters, 1) : '—'}</td>
                <td className="mono">{r.pricePerLiter != null ? num(r.pricePerLiter, 2) : '—'}</td>
                <td className="mono">GH₵ {num(r.amount, 2)}</td>
                <td>{labelFor(r)}</td>
                <td>{r.supplier || '—'}</td>
                <td className="notes">{r.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onEdit(r)}>Edit</button>
                    <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this fuel record?')) onDelete(r.id); }}>Delete</button>
                  </span>
                </td>
              </tr>
            ))}
            {sorted.length === 0 && <tr><td colSpan={10} className="empty">No fuel purchases logged yet — track what the generator, pump, or vehicle actually costs to run.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">
        Fuel counts as a running cost the same as labour or feed — assigning a purchase to a field or
        flock (rather than "Whole farm") means it shows up in that field's or flock's own margin too.
      </p>
    </>
  );
}

export function FuelForm({ entry, fields, flocks, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    date: entry?.date || todayISO(),
    fuelType: entry?.fuelType || FUEL_TYPES[1], // Diesel default — most common for generators/tillers
    equipment: entry?.equipment || FUEL_EQUIPMENT[0],
    liters: entry?.liters ?? '',
    pricePerLiter: entry?.pricePerLiter ?? '',
    amount: entry?.amount ?? '',
    supplier: entry?.supplier || '',
    scope: entry?.scope || 'general',
    target: entry?.target || 'shared',
    notes: entry?.notes || '',
  });

  function set(k) {
    return (e) => {
      const v = e.target.value;
      if (k === 'scope') { setF({ ...f, scope: v, target: 'shared' }); return; }
      setF({ ...f, [k]: v });
    };
  }

  const autoAmount = (Number(f.liters) || 0) * (Number(f.pricePerLiter) || 0);
  const amount = f.amount !== '' ? Number(f.amount) : autoAmount;

  const targetOptions = f.scope === 'pepper'
    ? [...fields.map((fl) => [fl.id, fl.name]), ['shared', 'All fields / shared']]
    : f.scope === 'poultry'
      ? [...flocks.map((fl) => [fl.id, fl.flockName]), ['shared', 'All flocks / shared']]
      : f.scope === 'goats'
        ? [['shared', 'Whole herd']]
        : [['shared', 'Whole farm']];

  function submit() {
    if (!f.date || (f.liters === '' && f.amount === '')) return;
    onSave({
      id: entry?.id || newId(), date: f.date, capital: false, category: 'Fuel',
      fuelType: f.fuelType, equipment: f.equipment,
      liters: f.liters === '' ? null : Number(f.liters),
      pricePerLiter: f.pricePerLiter === '' ? null : Number(f.pricePerLiter),
      description: `${f.fuelType} — ${f.equipment}`,
      amount, supplier: f.supplier || null,
      scope: f.scope, target: f.target,
      notes: f.notes || null,
    });
  }

  return (
    <Modal
      title={isEdit ? 'Edit fuel purchase' : 'Log fuel purchase'}
      sub={autoAmount ? `Cost: GH₵ ${num(autoAmount, 2)}.` : 'Enter liters × price, or type the total directly.'}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Fuel type">
          <select value={f.fuelType} onChange={set('fuelType')}>
            {FUEL_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Equipment / purpose">
          <select value={f.equipment} onChange={set('equipment')}>
            {FUEL_EQUIPMENT.map((eq) => <option key={eq}>{eq}</option>)}
          </select>
        </Field>
        <Field label="Liters"><input type="number" step="0.1" value={f.liters} onChange={set('liters')} /></Field>
        <Field label="Price per liter (GH₵)"><input type="number" step="0.01" value={f.pricePerLiter} onChange={set('pricePerLiter')} /></Field>
        <Field label="Total cost (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} placeholder={autoAmount ? `auto ${num(autoAmount, 2)}` : 'or type total'} /></Field>
        <Field label="Supplier"><input value={f.supplier} onChange={set('supplier')} /></Field>
        <Field label="Enterprise">
          <select value={f.scope} onChange={set('scope')}>
            <option value="general">Whole farm</option>
            <option value="poultry">Poultry</option>
            <option value="pepper">Bell pepper</option>
            <option value="goats">Goats</option>
          </select>
        </Field>
        <Field label={f.scope === 'pepper' ? 'Which field?' : f.scope === 'poultry' ? 'Which flock?' : 'Applies to'}>
          <select value={f.target} onChange={set('target')}>
            {targetOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : 'Save purchase'}</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ================== BLACK SOLDIER FLY LARVAE =================== */
/* ============================================================= */

function bsfStatusTag(batch) {
  const s = bsfBatchStatus(batch);
  if (s.complete) return <span className="tag green">Harvested</span>;
  if (s.nearingHarvest) return <span className="tag gold">Nearing harvest</span>;
  return <span className="tag">Growing</span>;
}

export function BsfTab({ batches, onAdd, onEdit, onDelete }) {
  const { askConfirm } = useToastConfirm();
  const active = batches.filter((b) => !b.harvestDate);
  const harvested = [...batches.filter((b) => b.harvestDate)].sort((a, b) => new Date(b.harvestDate) - new Date(a.harvestDate));
  const totalLarvaeKg = harvested.reduce((s, b) => s + (Number(b.larvaeHarvestedKg) || 0), 0);
  const totalDriedKg = harvested.reduce((s, b) => s + (Number(b.driedKg) || 0), 0);
  const totalSubstrateKg = batches.reduce((s, b) => s + (Number(b.substrateKg) || 0), 0);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 6 }}>
        <h3 style={{ fontSize: 18 }}>Black Soldier Fly Larvae</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Start batch</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 18 }}>
        Turning manure and farm waste into protein-rich larvae for poultry feed. A batch is usually
        harvest-ready within about 3–6 weeks of starting, though heat and substrate change the pace.
      </p>

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <StatCard title="Larvae Harvested" value={`${num(totalLarvaeKg, 1)} kg`} tone="green" foot="lifetime, fresh weight" />
        <StatCard title="Dried & Stored" value={`${num(totalDriedKg, 1)} kg`} tone="gold" />
        <StatCard title="Substrate Used" value={`${num(totalSubstrateKg, 1)} kg`} foot="manure/scraps fed to larvae" />
        <StatCard title="Active Batches" value={num(active.length)} tone={active.length ? 'gold' : undefined} />
      </div>

      {active.length > 0 && (
        <div className="field-card-grid" style={{ marginBottom: 20 }}>
          {active.map((b) => {
            const s = bsfBatchStatus(b);
            return (
              <div className="panel" key={b.id} style={{ marginBottom: 0 }}>
                <div className="panel-head">
                  <h3>{b.batchLabel || `Started ${fmtDate(b.startDate)}`}</h3>
                  {bsfStatusTag(b)}
                </div>
                <div style={{ padding: '4px 0 10px' }}>
                  <div className="kv"><span className="k">Started</span><span className="v">{fmtDate(b.startDate)} ({s.daysRunning}d ago)</span></div>
                  <div className="kv"><span className="k">Substrate</span><span className="v">{b.substrateType}{b.substrateKg ? ` — ${num(b.substrateKg, 1)} kg` : ''}</span></div>
                  {b.notes && <div className="kv"><span className="k">Notes</span><span className="v" style={{ textAlign: 'right' }}>{b.notes}</span></div>}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn" onClick={() => onEdit(b)}>Edit / log harvest</button>
                  <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this batch?')) onDelete(b.id); }}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {harvested.length > 0 && (
        <>
          <p className="section-title">Harvest history</p>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Batch</th><th>Substrate</th><th>Started</th><th>Harvested</th><th>Larvae (kg)</th><th>Dried (kg)</th><th>Used for</th><th></th></tr></thead>
              <tbody>
                {harvested.map((b) => (
                  <tr key={b.id}>
                    <td>{b.batchLabel || '—'}</td>
                    <td>{b.substrateType}</td>
                    <td className="mono">{fmtDate(b.startDate)}</td>
                    <td className="mono">{fmtDate(b.harvestDate)}</td>
                    <td className="mono">{num(b.larvaeHarvestedKg, 1)}</td>
                    <td className="mono">{b.driedKg ? num(b.driedKg, 1) : '—'}</td>
                    <td>{b.usedFor || '—'}</td>
                    <td>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button className="link-btn" onClick={() => onEdit(b)}>Edit</button>
                        <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this batch?')) onDelete(b.id); }}>Delete</button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {active.length === 0 && harvested.length === 0 && (
        <p className="empty" style={{ padding: '18px 0' }}>
          No batches yet — start one when you set up a bin. Wild BSF already visiting the farm will find it
          on their own; no need to buy starter larvae.
        </p>
      )}
    </>
  );
}

export function BsfBatchForm({ entry, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    batchLabel: entry?.batchLabel || '', startDate: entry?.startDate || todayISO(),
    substrateType: entry?.substrateType || BSF_SUBSTRATES[0], substrateKg: entry?.substrateKg ?? '',
    harvestDate: entry?.harvestDate || '', larvaeHarvestedKg: entry?.larvaeHarvestedKg ?? '',
    driedKg: entry?.driedKg ?? '', usedFor: entry?.usedFor || BSF_USES[0],
    notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.startDate) return;
    onSave({
      id: entry?.id || newId(),
      batchLabel: f.batchLabel || null, startDate: f.startDate,
      substrateType: f.substrateType, substrateKg: f.substrateKg === '' ? null : Number(f.substrateKg),
      harvestDate: f.harvestDate || null,
      larvaeHarvestedKg: f.larvaeHarvestedKg === '' ? null : Number(f.larvaeHarvestedKg),
      driedKg: f.driedKg === '' ? null : Number(f.driedKg),
      usedFor: f.harvestDate ? f.usedFor : null,
      notes: f.notes || null,
    });
  }
  return (
    <Modal
      title={isEdit ? 'Edit BSF batch' : 'Start new BSF batch'}
      sub="Log the harvest once larvae are ready — leave harvest fields blank while it's still growing."
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Batch label"><input value={f.batchLabel} onChange={set('batchLabel')} placeholder="e.g. Bin 1 — Sept batch" /></Field>
        <Field label="Start date"><input type="date" value={f.startDate} onChange={set('startDate')} /></Field>
        <Field label="Substrate">
          <select value={f.substrateType} onChange={set('substrateType')}>
            {BSF_SUBSTRATES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Substrate fed (kg)"><input type="number" step="0.1" value={f.substrateKg} onChange={set('substrateKg')} /></Field>
        <Field label="Harvest date"><input type="date" value={f.harvestDate} onChange={set('harvestDate')} /></Field>
        <Field label="Larvae harvested (kg, fresh)"><input type="number" step="0.1" value={f.larvaeHarvestedKg} onChange={set('larvaeHarvestedKg')} /></Field>
        <Field label="Dried weight (kg)"><input type="number" step="0.1" value={f.driedKg} onChange={set('driedKg')} placeholder="if dried for storage" /></Field>
        {f.harvestDate && (
          <Field label="Used for">
            <select value={f.usedFor} onChange={set('usedFor')}>
              {BSF_USES.map((u) => <option key={u}>{u}</option>)}
            </select>
          </Field>
        )}
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>{isEdit ? 'Save changes' : 'Start batch'}</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ==================== OWNER LOANS (OWNER-AS-BANKER) ============ */
/* ============================================================= */

export function OwnerLoansTab({ loans, repayments, labelFor, onAdd, onEdit, onDelete, onRepay, onDeleteRepayment }) {
  const { askConfirm } = useToastConfirm();

  const withBalances = loans.map((loan) => ({ loan, balance: ownerLoanBalance(loan, repayments) }));
  const active = withBalances.filter((x) => x.balance.totalOwed > 0.01);
  const closed = withBalances.filter((x) => x.balance.totalOwed <= 0.01);

  const totalLent = loans.reduce((s, l) => s + (Number(l.principal) || 0), 0);
  const totalOutstanding = active.reduce((s, x) => s + x.balance.totalOwed, 0);
  const totalInterestAccrued = withBalances.reduce((s, x) => s + x.balance.interestAccrued, 0);
  const allRepayments = [...repayments].sort((a, b) => new Date(b.date) - new Date(a.date));
  const totalRepaid = repayments.reduce((s, r) => s + (Number(r.amount) || 0), 0);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 6 }}>
        <h3 style={{ fontSize: 18 }}>Owner Loans</h3>
        <button className="btn btn-green" onClick={onAdd}>+ New loan</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 18 }}>
        Lending your own money to the business as a real, interest-bearing loan rather than an informal
        top-up — principal, rate, and repayments tracked like any other lender would.
      </p>

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <StatCard title="Total Lent" value={`GH₵ ${num(totalLent, 2)}`} tone="gold" foot="lifetime, all loans" />
        <StatCard title="Total Repaid" value={`GH₵ ${num(totalRepaid, 2)}`} tone="green" />
        <StatCard title="Outstanding" value={`GH₵ ${num(totalOutstanding, 2)}`} tone={totalOutstanding > 0 ? 'rust' : 'green'} foot="principal + interest owed" />
        <StatCard title="Interest Accrued" value={`GH₵ ${num(totalInterestAccrued, 2)}`} foot="across all loans, to date" />
      </div>

      {active.length > 0 && (
        <div className="field-card-grid" style={{ marginBottom: 20 }}>
          {active.map(({ loan, balance }) => {
            const daysActive = daysBetween(loan.date, todayISO());
            return (
              <div className="panel" key={loan.id} style={{ marginBottom: 0 }}>
                <div className="panel-head">
                  <h3>{loan.label || `Loan — ${fmtDate(loan.date)}`}</h3>
                  <span className="tag gold">{num(loan.interestRatePct, 1)}% / yr</span>
                </div>
                <div style={{ padding: '4px 0 10px' }}>
                  <div className="kv"><span className="k">Lent</span><span className="v">GH₵ {num(loan.principal, 2)} on {fmtDate(loan.date)} ({daysActive}d ago)</span></div>
                  <div className="kv"><span className="k">To</span><span className="v">{labelFor(loan)}</span></div>
                  <div className="kv"><span className="k">Principal outstanding</span><span className="v">GH₵ {num(balance.principalOutstanding, 2)}</span></div>
                  <div className="kv"><span className="k">Interest accrued</span><span className="v">GH₵ {num(balance.interestAccrued, 2)}</span></div>
                  <div className="kv"><span className="k"><strong>Total owed</strong></span><span className="v"><strong>GH₵ {num(balance.totalOwed, 2)}</strong></span></div>
                  {loan.notes && <div className="kv"><span className="k">Notes</span><span className="v" style={{ textAlign: 'right' }}>{loan.notes}</span></div>}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn btn-gold" onClick={() => onRepay(loan.id)}>+ Log repayment</button>
                  <button className="btn" onClick={() => onEdit(loan)}>Edit</button>
                  <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this loan? Its repayment history goes with it.')) onDelete(loan.id); }}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {closed.length > 0 && (
        <>
          <p className="section-title">Repaid in full</p>
          <div className="table-wrap" style={{ marginBottom: 20 }}>
            <table className="data">
              <thead><tr><th>Loan</th><th>Lent</th><th>Rate</th><th>To</th><th>Principal</th><th></th></tr></thead>
              <tbody>
                {closed.map(({ loan }) => (
                  <tr key={loan.id}>
                    <td>{loan.label || '—'}</td>
                    <td className="mono">{fmtDate(loan.date)}</td>
                    <td className="mono">{num(loan.interestRatePct, 1)}%</td>
                    <td>{labelFor(loan)}</td>
                    <td className="mono">GH₵ {num(loan.principal, 2)}</td>
                    <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this loan? Its repayment history goes with it.')) onDelete(loan.id); }}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {loans.length === 0 && (
        <p className="empty" style={{ padding: '18px 0' }}>
          No loans logged yet — record one whenever you put your own money into the business, with a
          real rate attached.
        </p>
      )}

      {allRepayments.length > 0 && (
        <>
          <p className="section-title">Repayment history</p>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Date</th><th>Loan</th><th>Amount</th><th>Notes</th><th></th></tr></thead>
              <tbody>
                {allRepayments.map((r) => {
                  const loan = loans.find((l) => l.id === r.loanId);
                  return (
                    <tr key={r.id}>
                      <td className="mono">{fmtDate(r.date)}</td>
                      <td>{loan ? (loan.label || fmtDate(loan.date)) : '—'}</td>
                      <td className="mono">GH₵ {num(r.amount, 2)}</td>
                      <td className="notes">{r.notes || ''}</td>
                      <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this repayment record?')) onDeleteRepayment(r.id); }}>Delete</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="stat-foot">
        Interest accrues daily (simple interest) on whatever principal is still outstanding. Each
        repayment clears accrued interest first, then whatever's left reduces the principal — the same
        order a real lender would apply it.
      </p>
    </>
  );
}

export function OwnerLoanForm({ entry, fields, flocks, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    label: entry?.label || '', date: entry?.date || todayISO(),
    principal: entry?.principal ?? '', interestRatePct: entry?.interestRatePct ?? 15,
    scope: entry?.scope || 'general', target: entry?.target || 'shared',
    notes: entry?.notes || '',
  });
  function set(k) {
    return (e) => {
      const v = e.target.value;
      if (k === 'scope') { setF({ ...f, scope: v, target: 'shared' }); return; }
      setF({ ...f, [k]: v });
    };
  }
  const targetOptions = f.scope === 'pepper'
    ? [...fields.map((fl) => [fl.id, fl.name]), ['shared', 'All fields / shared']]
    : f.scope === 'poultry'
      ? [...flocks.map((fl) => [fl.id, fl.flockName]), ['shared', 'All flocks / shared']]
      : [['shared', 'Whole farm']];

  function submit() {
    if (!f.date || f.principal === '') return;
    onSave({
      id: entry?.id || newId(),
      label: f.label || null, date: f.date,
      principal: Number(f.principal), interestRatePct: f.interestRatePct === '' ? 0 : Number(f.interestRatePct),
      scope: f.scope, target: f.target, notes: f.notes || null,
    });
  }
  return (
    <Modal
      title={isEdit ? 'Edit loan' : 'New owner loan'}
      sub="A real loan from you to the business — principal, an actual rate, tracked like any other lender would."
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Label" span2><input value={f.label} onChange={set('label')} placeholder="e.g. Layer house expansion" /></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Principal (GH₵)"><input type="number" step="0.01" value={f.principal} onChange={set('principal')} /></Field>
        <Field label="Interest rate (% per year)"><input type="number" step="0.1" value={f.interestRatePct} onChange={set('interestRatePct')} placeholder="0 for interest-free" /></Field>
        <Field label="Enterprise">
          <select value={f.scope} onChange={set('scope')}>
            <option value="general">Whole farm</option>
            <option value="poultry">Poultry</option>
            <option value="pepper">Bell pepper</option>
          </select>
        </Field>
        <Field label={f.scope === 'pepper' ? 'Which field?' : f.scope === 'poultry' ? 'Which flock?' : 'Applies to'}>
          <select value={f.target} onChange={set('target')}>
            {targetOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>{isEdit ? 'Save changes' : 'Log loan'}</button>
      </div>
    </Modal>
  );
}

export function LoanRepaymentForm({ loan, repayments, onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), amount: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const preview = loan ? ownerLoanBalance(loan, repayments, f.date) : null;
  function submit() {
    if (!loan || !f.date || f.amount === '') return;
    onSave({ id: newId(), loanId: loan.id, date: f.date, amount: Number(f.amount), notes: f.notes || null });
  }
  if (!loan) return null;
  return (
    <Modal
      title={`Log repayment — ${loan.label || fmtDate(loan.date)}`}
      sub={preview ? `Currently owed: GH₵ ${num(preview.totalOwed, 2)} (GH₵ ${num(preview.interestAccrued, 2)} interest, GH₵ ${num(preview.principalOutstanding, 2)} principal).` : undefined}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <p className="stat-foot" style={{ marginTop: 4 }}>
        Applied to interest owed first, then whatever's left reduces the principal.
      </p>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Log repayment</button>
      </div>
    </Modal>
  );
}
