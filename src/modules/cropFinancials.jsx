import React, { Component, useState } from 'react';
import { Field, Modal } from './common';
import { fmtDate, num, todayISO } from './storage';
import { filterByPeriod } from './periodCredit';
import { harvestQtyLabel, harvestRev, newId } from './cropHelpers';


/* ============================================================= */
/* ============= AGROCHEMICAL / INPUT STOCK (PEPPER) =========== */
/* ============================================================= */

// ── Crops Financials ──────────────────────────────────────────────────────────

export class CropsFinancialsErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(e) { return { error: e }; }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, background: 'var(--card-bg)', borderRadius: 10, border: '1px solid var(--border)' }}>
          <p style={{ color: '#c0392b', fontWeight: 700, marginBottom: 8 }}>⚠️ Financials failed to load</p>
          <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 12 }}>Error: {this.state.error.message}</p>
          <button className="btn btn-ghost" onClick={() => this.setState({ error: null })}>Retry</button>
        </div>
      );
    }
    return this.props.children;
  }
}

const CROP_EXP_CATS = ['Labour', 'Irrigation', 'Fertiliser', 'Fungicide', 'Insecticide', 'Seeds / Seedlings', 'Transport', 'Other'];
const PERIOD_OPTS_CROP = [
  { value: 'all',   label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: 'week',  label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'year',  label: 'This year' },
  { value: 'custom',label: 'Custom' },
];

/* ── Budget set modal (shared for pepper fields and poultry flocks) ── */
export function BudgetSetModal({ title, categories, currentBudget, onClose, onSave }) {
  const [vals, setVals] = React.useState(() => {
    const b = currentBudget || {};
    const out = {};
    categories.forEach((c) => { out[c.key] = b[c.key] != null ? String(b[c.key]) : ''; });
    return out;
  });
  function submit() {
    const budget = {};
    categories.forEach((c) => { if (vals[c.key] !== '') budget[c.key] = Number(vals[c.key]); });
    onSave(budget);
  }
  return (
    <Modal title={title || 'Set Budget'} sub="Enter planned spend per category for this cycle." onClose={onClose}>
      <div className="form-grid">
        {categories.map((c) => (
          <Field key={c.key} label={`${c.label} (GH₵)`}>
            <input
              type="number" step="0.01" min="0"
              value={vals[c.key]}
              onChange={(e) => setVals({ ...vals, [c.key]: e.target.value })}
              placeholder="0.00"
            />
          </Field>
        ))}
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save budget</button>
      </div>
    </Modal>
  );
}

/* Helper: render a budget vs actual comparison table */
export function BudgetVsActual({ categories, budget, actuals, title }) {
  if (!budget || Object.keys(budget).length === 0) return null;
  const totalBudget = categories.reduce((s, c) => s + (Number(budget[c.key]) || 0), 0);
  const totalActual = categories.reduce((s, c) => s + (Number(actuals[c.key]) || 0), 0);
  const totalVar = totalActual - totalBudget;
  return (
    <div style={{ marginBottom: 20 }}>
      {title && <p style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)', margin: '0 0 8px' }}>{title}</p>}
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Category</th><th>Budget</th><th>Actual</th><th>Variance</th><th>%</th></tr></thead>
          <tbody>
            {categories.map((c) => {
              const bud = Number(budget[c.key]) || 0;
              const act = Number(actuals[c.key]) || 0;
              const v = act - bud;
              const pct = bud > 0 ? ((v / bud) * 100).toFixed(0) : null;
              if (bud === 0 && act === 0) return null;
              return (
                <tr key={c.key}>
                  <td>{c.label}</td>
                  <td className="mono">{bud > 0 ? `GH₵ ${num(bud, 2)}` : '—'}</td>
                  <td className="mono">{act > 0 ? `GH₵ ${num(act, 2)}` : '—'}</td>
                  <td className="mono" style={{ color: v > 0 ? 'var(--rust)' : v < 0 ? 'var(--green)' : undefined }}>
                    {bud > 0 ? `${v >= 0 ? '+' : ''}GH₵ ${num(v, 2)}` : '—'}
                  </td>
                  <td className="mono" style={{ color: v > 0 ? 'var(--rust)' : v < 0 ? 'var(--green)' : undefined }}>
                    {pct != null ? `${v >= 0 ? '+' : ''}${pct}%` : '—'}
                  </td>
                </tr>
              );
            })}
            <tr style={{ fontWeight: 700, borderTop: '2px solid var(--border)' }}>
              <td>Total</td>
              <td className="mono">{totalBudget > 0 ? `GH₵ ${num(totalBudget, 2)}` : '—'}</td>
              <td className="mono">{totalActual > 0 ? `GH₵ ${num(totalActual, 2)}` : '—'}</td>
              <td className="mono" style={{ color: totalVar > 0 ? 'var(--rust)' : totalVar < 0 ? 'var(--green)' : undefined }}>
                {totalBudget > 0 ? `${totalVar >= 0 ? '+' : ''}GH₵ ${num(totalVar, 2)}` : '—'}
              </td>
              <td className="mono" style={{ color: totalVar > 0 ? 'var(--rust)' : totalVar < 0 ? 'var(--green)' : undefined }}>
                {totalBudget > 0 ? `${totalVar >= 0 ? '+' : ''}${((totalVar / totalBudget) * 100).toFixed(0)}%` : '—'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

const PEPPER_BUDGET_CATS = [
  { key: 'sprays',  label: 'Sprays & Inputs' },
  { key: 'labour',  label: 'Labour & Misc' },
  { key: 'setup',   label: 'Setup / Land prep' },
  { key: 'other',   label: 'Other expenses' },
];

export const POULTRY_BUDGET_CATS = [
  { key: 'chicks',  label: 'Day-old chicks' },
  { key: 'feed',    label: 'Feed' },
  { key: 'meds',    label: 'Meds & vaccines' },
  { key: 'litter',  label: 'Litter' },
  { key: 'labour',  label: 'Labour & other' },
];

export function CropsFinancialsTab({ fields, harvests, sprays, cropExpenses, onAddExpense, onDeleteExpense, onUpdateField }) {
  const ghc = (v) => `GH₵ ${num(v, 2)}`;
  const [fieldTab, setFieldTab] = useState('all');   // 'all' | field.id
  const [period, setPeriod]     = useState('all');
  const [customStart, setCS]    = useState('');
  const [customEnd,   setCE]    = useState('');
  const [subTab, setSubTab]     = useState('summary'); // 'summary' | 'income' | 'expenses'
  const [showBudgetModal, setShowBudgetModal] = useState(false);

  // ── defensive: guard against missing dates or fieldIds in old records ──
  const safeHarvests     = (harvests     || []).filter((h) => h && h.date);
  const safeSprays       = (sprays       || []).filter((s) => s && s.date);
  const safeCropExpenses = (cropExpenses || []).filter((e) => e && e.date);

  // ── period filter (delegates to the shared filterByPeriod utility) ──
  function filterByP(arr, dateField = 'date') {
    return filterByPeriod(arr, period, customStart, customEnd, dateField);
  }

  // ── field filter ──
  const inField = (r) => fieldTab === 'all' || r.fieldId === fieldTab;
  const fieldName = (id) => (fields.find((f) => f.id === id) || {}).name || id;
  const activeFields = fieldTab === 'all' ? fields : fields.filter((f) => f.id === fieldTab);

  // ── per-field summary for "all" view ──
  function fieldSummary(fid) {
    const fHarvests = filterByP(safeHarvests.filter((h) => h.fieldId === fid));
    const fSprays   = filterByP(safeSprays.filter((s) => s.fieldId === fid));
    const fExp      = filterByP(safeCropExpenses.filter((e) => e.fieldId === fid));
    const setupCost = (fields.find((f) => f.id === fid) || {}).setupCost || 0;
    const rev  = fHarvests.reduce((s, h) => s + harvestRev(h), 0);
    const cost = fSprays.reduce((s, r) => s + (Number(r.cost) || 0), 0)
               + fExp.reduce((s, e) => s + (Number(e.amount) || 0), 0)
               + (period === 'all' ? Number(setupCost) : 0);
    return { rev, cost, profit: rev - cost, harvests: fHarvests, sprays: fSprays, expenses: fExp };
  }

  // ── combined totals for currently selected field/period ──
  const visHarvests = filterByP(safeHarvests.filter(inField));
  const visSprays   = filterByP(safeSprays.filter(inField));
  const visExp      = filterByP(safeCropExpenses.filter(inField));
  const visSetup    = period === 'all'
    ? activeFields.reduce((s, f) => s + (Number(f.setupCost) || 0), 0)
    : 0;

  const totalRev    = visHarvests.reduce((s, h) => s + harvestRev(h), 0);
  const sprayCost   = visSprays.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const expCost     = visExp.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalCost   = sprayCost + expCost + visSetup;
  const profit      = totalRev - totalCost;

  const periodLabel = period === 'custom'
    ? (customStart && customEnd ? `${customStart} → ${customEnd}` : 'Custom')
    : (PERIOD_OPTS_CROP.find((o) => o.value === period)?.label || 'All time');

  if (!fields || fields.length === 0) {
    return <p className="empty" style={{ padding: 24 }}>No fields found. Add a field under the Dashboard tab first.</p>;
  }

  return (
    <div>
      {/* Period filter */}
      <div className="panel-head" style={{ marginBottom: 12 }}>
        <h3 style={{ fontSize: 18 }}>💰 Crops Financials</h3>
        <button className="btn btn-green" onClick={onAddExpense}>+ Log Expense</button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14, alignItems: 'center' }}>
        <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)', marginRight: 4 }}>Period:</span>
        {PERIOD_OPTS_CROP.map((o) => (
          <button
            key={o.value}
            className={`tag${period === o.value ? ' green' : ''}`}
            style={{ cursor: 'pointer', border: '1px solid var(--border)', background: period === o.value ? undefined : 'transparent' }}
            onClick={() => setPeriod(o.value)}
          >{o.label}</button>
        ))}
      </div>
      {period === 'custom' && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
          <input type="date" value={customStart} onChange={(e) => setCS(e.target.value)}
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 6, padding: '4px 8px', fontSize: 13 }} />
          <span style={{ color: 'var(--text3)' }}>→</span>
          <input type="date" value={customEnd} onChange={(e) => setCE(e.target.value)}
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 6, padding: '4px 8px', fontSize: 13 }} />
        </div>
      )}

      {/* Field sub-tabs */}
      <nav className="tab-row" style={{ marginBottom: 14 }}>
        <button className={`tab${fieldTab === 'all' ? ' active' : ''}`} onClick={() => setFieldTab('all')}>🌾 All Fields</button>
        {fields.map((f) => (
          <button key={f.id} className={`tab${fieldTab === f.id ? ' active' : ''}`} onClick={() => setFieldTab(f.id)}>
            🌶 {f.name}
          </button>
        ))}
      </nav>

      {/* Hero KPI tiles */}
      <div className="stat-grid" style={{ marginBottom: 14 }}>
        <div className="stat-card">
          <span className="stat-label">Revenue</span>
          <span className="stat-value gold">{ghc(totalRev)}</span>
          <span className="stat-foot">{periodLabel} · {fieldTab === 'all' ? 'all fields' : fieldName(fieldTab)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Cost</span>
          <span className="stat-value rust">{ghc(totalCost)}</span>
          <span className="stat-foot">sprays + expenses{period === 'all' ? ' + setup' : ''}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Net Profit</span>
          <span className={`stat-value ${profit >= 0 ? 'green' : 'rust'}`}>{profit >= 0 ? '+' : ''}{ghc(profit)}</span>
          <span className="stat-foot">{totalRev > 0 ? `${num((profit / totalRev) * 100, 1)}% margin` : 'no sales yet'}</span>
        </div>
      </div>

      {/* Cost breakdown row */}
      <div className="stat-grid" style={{ marginBottom: 16 }}>
        <div className="stat-card">
          <span className="stat-label">Spray / Input Costs</span>
          <span className="stat-value rust">{ghc(sprayCost)}</span>
          <span className="stat-foot">from spray log</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Labour &amp; Other</span>
          <span className="stat-value rust">{ghc(expCost)}</span>
          <span className="stat-foot">from expense log</span>
        </div>
        {period === 'all' && visSetup > 0 && (
          <div className="stat-card">
            <span className="stat-label">Setup Cost</span>
            <span className="stat-value rust">{ghc(visSetup)}</span>
            <span className="stat-foot">field preparation</span>
          </div>
        )}
      </div>

      {/* Input cost per kg / per sack metrics */}
      {(() => {
        const totalKgSold = visHarvests.reduce((s, h) => (h.unit || 'kg') === 'kg' ? s + (Number(h.weightKg) || 0) : s, 0);
        const totalSacks = visHarvests.filter((h) => (h.unit || 'kg') === 'sack').reduce((s, h) => s + (Number(h.quantity) || 0), 0);
        const sackKgTotal = visHarvests.filter((h) => (h.unit || 'kg') === 'sack').reduce((s, h) => s + (Number(h.sackWeightKg) || 50) * (Number(h.quantity) || 0), 0);
        const totalKgEquiv = totalKgSold + sackKgTotal;
        const sprayInputCost = sprayCost;
        if (sprayInputCost <= 0 || (totalKgSold === 0 && totalSacks === 0)) return null;
        const costPerKg = totalKgSold > 0 ? sprayInputCost / totalKgSold : null;
        const costPerKgEquiv = totalKgEquiv > 0 ? sprayInputCost / totalKgEquiv : null;
        const costPerSack = totalSacks > 0 ? sprayInputCost / totalSacks : null;
        return (
          <div className="stat-grid" style={{ marginBottom: 16 }}>
            {costPerKg != null && (
              <div className="stat-card">
                <span className="stat-label">Input Cost / kg</span>
                <span className="stat-value rust">{ghc(costPerKg)}</span>
                <span className="stat-foot">spray costs ÷ kg sold</span>
              </div>
            )}
            {costPerKgEquiv != null && totalSacks > 0 && (
              <div className="stat-card">
                <span className="stat-label">Input Cost / kg (all)</span>
                <span className="stat-value rust">{ghc(costPerKgEquiv)}</span>
                <span className="stat-foot">incl. sack kg equivalent</span>
              </div>
            )}
            {costPerSack != null && (
              <div className="stat-card">
                <span className="stat-label">Input Cost / sack</span>
                <span className="stat-value rust">{ghc(costPerSack)}</span>
                <span className="stat-foot">{num(totalSacks, 0)} sack{totalSacks !== 1 ? 's' : ''} in period</span>
              </div>
            )}
          </div>
        );
      })()}

      {/* Budget vs Actual — shown only when a single field is selected */}
      {fieldTab !== 'all' && onUpdateField && (() => {
        const selField = fields.find((f) => f.id === fieldTab);
        if (!selField) return null;
        const budget = selField.budget || {};
        const actuals = {
          sprays: sprayCost,
          labour: visExp.filter((e) => !e.capital).reduce((s, e) => s + (Number(e.amount) || 0), 0),
          setup: visSetup,
          other: visExp.filter((e) => e.capital).reduce((s, e) => s + (Number(e.amount) || 0), 0),
        };
        const hasBudget = Object.keys(budget).length > 0;
        return (
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <p style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)', margin: 0 }}>Budget vs Actual — {selField.name}</p>
              <button className="btn" style={{ fontSize: 11, padding: '3px 10px' }} onClick={() => setShowBudgetModal(true)}>
                {hasBudget ? '✏️ Edit budget' : '+ Set budget'}
              </button>
            </div>
            {hasBudget
              ? <BudgetVsActual categories={PEPPER_BUDGET_CATS} budget={budget} actuals={actuals} />
              : <p style={{ fontSize: 13, color: 'var(--text3)', margin: 0 }}>No budget set for this field yet. Click <strong>+ Set budget</strong> to plan your spend.</p>
            }
            {showBudgetModal && (
              <BudgetSetModal
                title={`Set budget — ${selField.name}`}
                categories={PEPPER_BUDGET_CATS}
                currentBudget={budget}
                onClose={() => setShowBudgetModal(false)}
                onSave={(b) => { onUpdateField(fieldTab, { budget: b }); setShowBudgetModal(false); }}
              />
            )}
          </div>
        );
      })()}

      {/* Per-field breakdown only when viewing all fields */}
      {fieldTab === 'all' && fields.length > 1 && (
        <div style={{ marginBottom: 18 }}>
          <p style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)', margin: '0 0 8px' }}>Field-by-Field</p>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Field</th><th>Revenue</th><th>Total Cost</th><th>Net Profit</th><th>Margin</th></tr></thead>
              <tbody>
                {fields.map((f) => {
                  const s = fieldSummary(f.id);
                  return (
                    <tr key={f.id} style={{ cursor: 'pointer' }} onClick={() => setFieldTab(f.id)}>
                      <td><strong>{f.name}</strong>{f.variety ? <span style={{ color: 'var(--text3)', fontSize: 11, marginLeft: 6 }}>{f.variety}</span> : null}</td>
                      <td className="mono" style={{ color: 'var(--gold)' }}>{ghc(s.rev)}</td>
                      <td className="mono rust">{ghc(s.cost)}</td>
                      <td className={`mono ${s.profit >= 0 ? 'green' : 'rust'}`}>{s.profit >= 0 ? '+' : ''}{ghc(s.profit)}</td>
                      <td className="mono">{s.rev > 0 ? `${num((s.profit / s.rev) * 100, 1)}%` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 11, color: 'var(--text3)', margin: '6px 0 0' }}>Click a row to drill into that field's detail.</p>
        </div>
      )}

      {/* Sub-tabs: Summary / Harvests / Expenses */}
      <nav className="tab-row" style={{ marginBottom: 12 }}>
        <button className={`tab${subTab === 'summary' ? ' active' : ''}`}  onClick={() => setSubTab('summary')}>📊 Summary</button>
        <button className={`tab${subTab === 'income' ? ' active' : ''}`}   onClick={() => setSubTab('income')}>📥 Harvests</button>
        <button className={`tab${subTab === 'expenses' ? ' active' : ''}`} onClick={() => setSubTab('expenses')}>📤 Expenses</button>
      </nav>

      {subTab === 'summary' && (
        <div>
          {visHarvests.length === 0 && visExp.length === 0 ? (
            <p className="empty">No records for this period{fieldTab !== 'all' ? ` on ${fieldName(fieldTab)}` : ''}. Log a harvest or an expense to start tracking.</p>
          ) : (
            <>
              <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 10 }}>
                <strong style={{ color: 'var(--text)' }}>{visHarvests.length}</strong> harvest(s) ·{' '}
                <strong style={{ color: 'var(--text)' }}>{visSprays.length + visExp.length}</strong> expense record(s) ·{' '}
                period: <strong style={{ color: 'var(--gold)' }}>{periodLabel}</strong>
              </p>
            </>
          )}
        </div>
      )}

      {subTab === 'income' && (
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Date</th><th>Field</th><th>Buyer</th><th>Grade</th><th>Qty</th><th>Unit</th><th>Price</th><th>Amount</th></tr></thead>
            <tbody>
              {[...visHarvests].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((h) => {
                const amt = harvestRev(h);
                const unit = h.unit || 'kg';
                return (
                  <tr key={h.id}>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--text3)' }}>{fmtDate(h.date)}</td>
                    <td>{fieldName(h.fieldId)}</td>
                    <td>{h.buyer || '—'}</td>
                    <td>{h.grade ? <span className="tag green">{h.grade}</span> : '—'}</td>
                    <td className="mono">{harvestQtyLabel(h)}</td>
                    <td><span className={`tag ${unit === 'kg' ? '' : unit === 'sack' ? 'gold' : 'green'}`}>{unit}</span></td>
                    <td className="mono">{unit === 'kg' ? (h.pricePerKg ? `GH₵ ${num(h.pricePerKg,2)}/kg` : '—') : (h.pricePerUnit ? `GH₵ ${num(h.pricePerUnit,2)}/${unit}` : '—')}</td>
                    <td className="mono gold">{ghc(amt)}</td>
                  </tr>
                );
              })}
              {visHarvests.length === 0 && <tr><td colSpan={7} className="empty">No harvests in this period.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'expenses' && (
        <>
          <div style={{ marginBottom: 12 }}>
            <button className="btn btn-green" onClick={onAddExpense}>+ Log Expense</button>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Date</th><th>Field</th><th>Description</th><th>Category</th><th>Amount</th><th></th></tr></thead>
              <tbody>
                {/* Spray records (from spray log) */}
                {[...visSprays].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((r) => (
                  <tr key={`spray-${r.id}`}>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--text3)' }}>{fmtDate(r.date)}</td>
                    <td>{fieldName(r.fieldId)}</td>
                    <td>{r.product || r.type || 'Spray'}</td>
                    <td><span className="tag gold">Spray</span></td>
                    <td className="mono rust">{r.cost ? ghc(r.cost) : '—'}</td>
                    <td style={{ color: 'var(--text3)', fontSize: 11 }}>spray log</td>
                  </tr>
                ))}
                {/* Manual crop expenses */}
                {[...visExp].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((e) => (
                  <tr key={e.id}>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--text3)' }}>{fmtDate(e.date)}</td>
                    <td>{fieldName(e.fieldId)}</td>
                    <td>{e.description}</td>
                    <td><span className="tag">{e.category}</span></td>
                    <td className="mono rust">{ghc(e.amount)}</td>
                    <td><button className="link-btn rust" onClick={() => onDeleteExpense(e.id)}>Delete</button></td>
                  </tr>
                ))}
                {visSprays.length === 0 && visExp.length === 0 && (
                  <tr><td colSpan={6} className="empty">No expenses in this period.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export function AddCropExpenseForm({ fields, defaultField, onClose, onSave }) {
  const [f, setF] = useState({
    date: todayISO(),
    fieldId: defaultField || (fields[0] && fields[0].id) || '',
    description: '',
    category: 'Labour',
    amount: '',
    notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit(ev) {
    ev.preventDefault();
    if (!f.description || !f.amount || !f.fieldId) return;
    onSave({ id: newId(), ...f, amount: Number(f.amount) });
  }
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Log Crop Expense</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit}>
          <div className="form-grid">
            <Field label="Date"><input type="date" required value={f.date} onChange={set('date')} /></Field>
            <Field label="Field">
              <select value={f.fieldId} onChange={set('fieldId')}>
                {fields.map((fi) => <option key={fi.id} value={fi.id}>{fi.name}</option>)}
              </select>
            </Field>
            <Field label="Description"><input required value={f.description} onChange={set('description')} placeholder="e.g. Casual labour — weeding" /></Field>
            <Field label="Category">
              <select value={f.category} onChange={set('category')}>
                {CROP_EXP_CATS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Amount (GH₵)"><input required type="number" step="0.01" min="0" value={f.amount} onChange={set('amount')} placeholder="0.00" /></Field>
            <Field label="Notes (optional)"><input value={f.notes} onChange={set('notes')} placeholder="optional" /></Field>
          </div>
          <div className="modal-foot">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-green">Save Expense</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Input stock ───────────────────────────────────────────────────────────────

const INPUT_UNITS = ['ml', 'L', 'g', 'kg', 'sachets', 'bags'];
const INPUT_TYPES = ['Insecticide', 'Fungicide', 'Fertiliser', 'Foliar feed', 'Herbicide', 'Other'];

export function InputsTab({ inputs, onAdd, onUpdate, onDelete }) {
  const low = inputs.filter((i) => i.reorderAt != null && Number(i.quantity) <= Number(i.reorderAt));
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Agrochemical &amp; Input Stock</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Add input</button>
      </div>

      {low.map((i) => (
        <div className="stale-banner" key={i.id} style={{ marginBottom: 10 }}>
          ⚠ <span><strong>{i.name}</strong> is low — {num(i.quantity, 1)} {i.unit} left (reorder at {num(i.reorderAt, 1)}). Restock before you need it mid-outbreak.</span>
        </div>
      ))}

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Input</th><th>Type</th><th>Active ingredient</th><th>In stock</th><th>Reorder at</th><th>Unit cost</th><th>Adjust</th><th></th></tr>
          </thead>
          <tbody>
            {inputs.map((i) => {
              const isLow = i.reorderAt != null && Number(i.quantity) <= Number(i.reorderAt);
              return (
                <tr key={i.id}>
                  <td>{i.name}</td>
                  <td>{i.type}</td>
                  <td>{i.activeIngredient || '—'}</td>
                  <td className="mono">
                    <span className={isLow ? 'tag rust' : 'tag green'}>{num(i.quantity, 1)} {i.unit}</span>
                  </td>
                  <td className="mono">{i.reorderAt != null ? `${num(i.reorderAt, 1)} ${i.unit}` : '—'}</td>
                  <td className="mono">{i.unitCost != null ? `GH₵ ${num(i.unitCost, 2)}` : '—'}</td>
                  <td>
                    <span style={{ display: 'flex', gap: 6 }}>
                      <button className="link-btn" onClick={() => onUpdate(i.id, { quantity: Math.max(0, Number(i.quantity) - 1) })}>−1</button>
                      <button className="link-btn" onClick={() => onUpdate(i.id, { quantity: Number(i.quantity) + 1 })}>+1</button>
                    </span>
                  </td>
                  <td><button className="link-btn rust" onClick={() => onDelete(i.id)}>Delete</button></td>
                </tr>
              );
            })}
            {inputs.length === 0 && <tr><td colSpan={8} className="empty">No inputs tracked yet — add your sprays and fertilisers with a reorder level so you never run dry mid-season.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">
        Set a reorder level a little above what one full spray round uses, so a warning gives you time
        to buy before the next application is due.
      </p>
    </>
  );
}

export function InputForm({ onClose, onSave }) {
  const [f, setF] = useState({ name: '', type: 'Insecticide', activeIngredient: '', quantity: '', unit: 'L', reorderAt: '', unitCost: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.name || f.quantity === '') return;
    onSave({
      id: newId(), name: f.name, type: f.type, activeIngredient: f.activeIngredient || null,
      quantity: Number(f.quantity), unit: f.unit,
      reorderAt: f.reorderAt === '' ? null : Number(f.reorderAt),
      unitCost: f.unitCost === '' ? null : Number(f.unitCost),
      notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add input to stock" sub="Sprays, fertilisers and foliar feeds you keep on hand." onClose={onClose}>
      <div className="form-grid">
        <Field label="Name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Imida Super" /></Field>
        <Field label="Type">
          <select value={f.type} onChange={set('type')}>
            {INPUT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Active ingredient"><input value={f.activeIngredient} onChange={set('activeIngredient')} placeholder="e.g. Imidacloprid" /></Field>
        <Field label="Quantity in stock"><input type="number" step="0.1" value={f.quantity} onChange={set('quantity')} /></Field>
        <Field label="Unit">
          <select value={f.unit} onChange={set('unit')}>
            {INPUT_UNITS.map((u) => <option key={u}>{u}</option>)}
          </select>
        </Field>
        <Field label="Warn me at"><input type="number" step="0.1" value={f.reorderAt} onChange={set('reorderAt')} placeholder="reorder level" /></Field>
        <Field label="Unit cost (GH₵)"><input type="number" step="0.01" value={f.unitCost} onChange={set('unitCost')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save input</button>
      </div>
    </Modal>
  );
}
