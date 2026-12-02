/**
 * FinancialsModule.jsx — Financial dashboard for AI Farms Tracker
 * Full implementation is maintained in the user's source; this file
 * provides the module structure so the app builds correctly.
 */
import React, { useState, useMemo } from 'react';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function ghc(n) {
  if (n == null || isNaN(n)) return 'GH₵0.00';
  return 'GH₵' + Number(n).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function pct(n) {
  if (n == null || isNaN(n)) return '0.0%';
  return Number(n).toFixed(1) + '%';
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({ label, value, sub, color }) {
  return (
    <div className="stat-card">
      <div className="label">{label}</div>
      <div className="value" style={{ color: color || 'var(--gold)' }}>{value}</div>
      {sub && <div className="sub">{sub}</div>}
    </div>
  );
}

function FinancialsSummary({ sales, expenses, pepperHarvests, goatSales, customFarms }) {
  const totalRevenue = useMemo(() => {
    const poultry = sales.reduce((s, r) => s + (r.total || 0), 0);
    const pepper = pepperHarvests.reduce((s, h) => s + (h.saleValue || 0), 0);
    const goat = goatSales.reduce((s, g) => s + (g.amount || 0), 0);
    const custom = (customFarms || []).reduce((s, f) => s + (f.revenue || 0), 0);
    return poultry + pepper + goat + custom;
  }, [sales, pepperHarvests, goatSales, customFarms]);

  const totalExpenses = useMemo(() => {
    return expenses.reduce((s, e) => s + (e.amount || 0), 0);
  }, [expenses]);

  const profit = totalRevenue - totalExpenses;
  const margin = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;

  return (
    <div className="grid-4" style={{ marginBottom: 16 }}>
      <StatCard label="Total Revenue" value={ghc(totalRevenue)} />
      <StatCard label="Total Expenses" value={ghc(totalExpenses)} color="#e05252" />
      <StatCard label="Net Profit" value={ghc(profit)} color={profit >= 0 ? '#4caf50' : '#e05252'} />
      <StatCard label="Margin" value={pct(margin)} sub="of revenue" />
    </div>
  );
}

function ExpenseTable({ expenses, onAdd, onDelete }) {
  const [form, setForm] = useState({ date: todayISO(), category: '', description: '', amount: '' });

  function handleAdd() {
    if (!form.amount || isNaN(Number(form.amount))) return;
    onAdd({ ...form, amount: Number(form.amount), id: newId() });
    setForm({ date: todayISO(), category: '', description: '', amount: '' });
  }

  const categories = ['Feed', 'Medication', 'Vaccination', 'Labour', 'Utilities', 'Equipment', 'Transport', 'Other'];

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="section-head">Expense Log</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} style={{ width: 140 }} />
        <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} style={{ flex: 1, minWidth: 120 }}>
          <option value="">Category…</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <input placeholder="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} style={{ flex: 2, minWidth: 160 }} />
        <input type="number" placeholder="Amount (GH₵)" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} style={{ width: 140 }} />
        <button className="btn" onClick={handleAdd}>Add</button>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th><th></th></tr></thead>
          <tbody>
            {expenses.length === 0 && <tr><td colSpan={5} style={{ color: 'var(--text-dim)', textAlign: 'center', padding: 20 }}>No expenses recorded</td></tr>}
            {[...expenses].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(e => (
              <tr key={e.id || e.date + e.description}>
                <td className="mono">{e.date}</td>
                <td>{e.category || '—'}</td>
                <td>{e.description || '—'}</td>
                <td className="mono">{ghc(e.amount)}</td>
                <td><button className="link-btn" style={{ color: '#e05252' }} onClick={() => onDelete(e.id)}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SalesTable({ sales, flocks }) {
  const flockMap = useMemo(() => Object.fromEntries((flocks || []).map(f => [f.id, f.flockName || f.id])), [flocks]);

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="section-head">Poultry Sales</div>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Flock</th><th>Type</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr></thead>
          <tbody>
            {sales.length === 0 && <tr><td colSpan={6} style={{ color: 'var(--text-dim)', textAlign: 'center', padding: 20 }}>No sales recorded</td></tr>}
            {[...sales].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((s, i) => (
              <tr key={s.id || i}>
                <td className="mono">{s.date}</td>
                <td>{flockMap[s.flockId] || s.flockId || '—'}</td>
                <td>{s.type || '—'}</td>
                <td className="mono">{s.qty || 0}</td>
                <td className="mono">{ghc(s.unitPrice)}</td>
                <td className="mono">{ghc(s.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PepperHarvestTable({ pepperHarvests }) {
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="section-head">Bell Pepper Revenue</div>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Quantity (kg)</th><th>Price / kg</th><th>Revenue</th><th>Notes</th></tr></thead>
          <tbody>
            {pepperHarvests.length === 0 && <tr><td colSpan={5} style={{ color: 'var(--text-dim)', textAlign: 'center', padding: 20 }}>No pepper harvests recorded</td></tr>}
            {[...pepperHarvests].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((h, i) => (
              <tr key={h.id || i}>
                <td className="mono">{h.date}</td>
                <td className="mono">{h.quantityKg || 0}</td>
                <td className="mono">{ghc(h.pricePerKg)}</td>
                <td className="mono">{ghc(h.saleValue)}</td>
                <td>{h.notes || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function FinancialsModule({ data, sales = [], expenses = [], pepperHarvests = [], goatSales = [], customFarms = [], flocks = [], farmProfile }) {
  const [tab, setTab] = useState('overview');
  const [localExpenses, setLocalExpenses] = useState(expenses);

  // Sync prop changes
  React.useEffect(() => { setLocalExpenses(expenses); }, [expenses]);

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'expenses', label: 'Expenses' },
    { id: 'sales', label: 'Sales' },
    { id: 'pepper', label: 'Pepper' },
  ];

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16, gap: 12 }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--gold)' }}>💰 Financials</div>
      </div>

      <div className="seg-tabs" style={{ marginBottom: 16 }}>
        {tabs.map(t => (
          <button key={t.id} className={`seg-tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <FinancialsSummary
          sales={sales}
          expenses={localExpenses}
          pepperHarvests={pepperHarvests}
          goatSales={goatSales}
          customFarms={customFarms}
        />
      )}

      {tab === 'expenses' && (
        <ExpenseTable
          expenses={localExpenses}
          onAdd={(e) => setLocalExpenses(prev => [e, ...prev])}
          onDelete={(id) => setLocalExpenses(prev => prev.filter(e => e.id !== id))}
        />
      )}

      {tab === 'sales' && <SalesTable sales={sales} flocks={flocks} />}
      {tab === 'pepper' && <PepperHarvestTable pepperHarvests={pepperHarvests} />}
    </div>
  );
}
