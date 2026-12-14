import React from 'react';
import { daysBetween, num, todayISO } from './storage';
import { newId } from './cropHelpers';
import { Field, Modal } from './common';


/* ---------------- Brooding tab ---------------- */

// Standard temperature targets (°C) by week of age — Hy-Line / Ross 308 combined reference
const BROODING_TEMP_TARGETS = [
  { week: 1, floorC: 32, airC: 30, label: 'Week 1 (Day 1–7)' },
  { week: 2, floorC: 29, airC: 27, label: 'Week 2 (Day 8–14)' },
  { week: 3, floorC: 26, airC: 24, label: 'Week 3 (Day 15–21)' },
  { week: 4, floorC: 23, airC: 21, label: 'Week 4 (Day 22–28)' },
  { week: 5, floorC: 21, airC: 19, label: 'Week 5 (Day 29–35)' },
  { week: 6, floorC: 20, airC: 18, label: 'Week 6 (Day 36–42)' },
];

export function BroodingTab({ flock, onSaveFlock }) {
  const [view, setView] = React.useState('summary'); // 'summary' | 'log' | 'fuel'
  const [showLogForm, setShowLogForm] = React.useState(false);
  const [showFuelForm, setShowFuelForm] = React.useState(false);
  const [editingEntry, setEditingEntry] = React.useState(null);
  const [editingFuel, setEditingFuel] = React.useState(null);

  const logs = flock.broodingLogs || [];
  const fuelCosts = flock.broodingFuelCosts || [];

  // Compute flock age in weeks from startDate
  const flockAgeWeeks = flock.startDate
    ? Math.floor(daysBetween(flock.startDate, todayISO()) / 7) + 1
    : null;
  const currentTarget = flockAgeWeeks != null
    ? BROODING_TEMP_TARGETS.find((t) => t.week === Math.min(flockAgeWeeks, 6))
    : null;

  // Latest log entry
  const sortedLogs = [...logs].sort((a, b) => (a.date > b.date ? -1 : 1));
  const latestLog = sortedLogs[0] || null;

  // Brooder mortality total (separate from main flock mortality)
  const totalBrooderMortality = logs.reduce((s, l) => s + (Number(l.mortality) || 0), 0);

  // Total fuel cost
  const totalFuelCost = fuelCosts.reduce((s, f) => s + (Number(f.cost) || 0), 0);

  function saveLog(entry) {
    const updated = editingEntry
      ? logs.map((l) => (l.id === editingEntry.id ? { ...entry, id: editingEntry.id } : l))
      : [...logs, { ...entry, id: newId() }];
    onSaveFlock({ ...flock, broodingLogs: updated });
    setShowLogForm(false);
    setEditingEntry(null);
  }

  function deleteLog(id) {
    onSaveFlock({ ...flock, broodingLogs: logs.filter((l) => l.id !== id) });
  }

  function saveFuel(entry) {
    const updated = editingFuel
      ? fuelCosts.map((f) => (f.id === editingFuel.id ? { ...entry, id: editingFuel.id } : f))
      : [...fuelCosts, { ...entry, id: newId() }];
    onSaveFlock({ ...flock, broodingFuelCosts: updated });
    setShowFuelForm(false);
    setEditingFuel(null);
  }

  function deleteFuel(id) {
    onSaveFlock({ ...flock, broodingFuelCosts: fuelCosts.filter((f) => f.id !== id) });
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, color: 'var(--gold)', fontSize: 16 }}>🐣 Chick Brooding</h3>
        {flockAgeWeeks != null && (
          <span style={{ fontSize: 12, background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, padding: '3px 10px', color: 'var(--text2)' }}>
            Week {Math.min(flockAgeWeeks, 6)}+ of age
          </span>
        )}
      </div>

      {/* Current temp target card */}
      {currentTarget && (
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px', marginBottom: 18 }}>
          <p style={{ margin: '0 0 10px', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)' }}>
            Hy-Line / Ross 308 — {currentTarget.label}
          </p>
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <div>
              <p style={{ margin: 0, fontSize: 11, color: 'var(--text3)' }}>Floor / brooder</p>
              <p style={{ margin: 0, fontSize: 24, fontWeight: 800, color: 'var(--gold)' }}>{currentTarget.floorC}°C</p>
            </div>
            <div>
              <p style={{ margin: 0, fontSize: 11, color: 'var(--text3)' }}>Air temp</p>
              <p style={{ margin: 0, fontSize: 24, fontWeight: 800, color: 'var(--text1)' }}>{currentTarget.airC}°C</p>
            </div>
            {latestLog && latestLog.tempC != null && (
              <div>
                <p style={{ margin: 0, fontSize: 11, color: 'var(--text3)' }}>Last recorded</p>
                <p style={{ margin: 0, fontSize: 24, fontWeight: 800, color: Number(latestLog.tempC) < currentTarget.airC - 2 || Number(latestLog.tempC) > currentTarget.floorC + 2 ? 'var(--rust)' : 'var(--green)' }}>
                  {latestLog.tempC}°C
                </p>
              </div>
            )}
          </div>
          {flockAgeWeeks > 6 && (
            <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text3)' }}>Chicks are past brooding phase (6+ weeks). Ambient housing temperature should suffice.</p>
          )}
        </div>
      )}

      {/* Full week-by-week reference table */}
      <details style={{ marginBottom: 18 }}>
        <summary style={{ cursor: 'pointer', fontSize: 13, color: 'var(--text2)', fontWeight: 600, padding: '6px 0' }}>
          Full temperature reference (all 6 weeks)
        </summary>
        <div className="table-wrap" style={{ marginTop: 10 }}>
          <table className="data">
            <thead>
              <tr>
                <th>Week</th>
                <th>Floor / brooder</th>
                <th>Air temp</th>
                <th>Standard</th>
              </tr>
            </thead>
            <tbody>
              {BROODING_TEMP_TARGETS.map((t) => (
                <tr key={t.week} style={flockAgeWeeks != null && t.week === Math.min(flockAgeWeeks, 6) ? { background: 'rgba(212,165,55,.12)' } : {}}>
                  <td style={{ fontWeight: flockAgeWeeks != null && t.week === Math.min(flockAgeWeeks, 6) ? 700 : undefined }}>{t.label}</td>
                  <td className="mono">{t.floorC}°C</td>
                  <td className="mono">{t.airC}°C</td>
                  <td style={{ fontSize: 11, color: 'var(--text3)' }}>Hy-Line / Ross 308</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {/* Sub-nav */}
      <nav className="tabs" style={{ marginBottom: 16 }}>
        {[['summary', 'Summary'], ['log', 'Daily Brooding Log'], ['fuel', 'Heat / Fuel Costs']].map(([id, label]) => (
          <button key={id} className={`tab${view === id ? ' active' : ''}`} onClick={() => setView(id)}>{label}</button>
        ))}
      </nav>

      {view === 'summary' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginBottom: 20 }}>
            <div className="stat-card">
              <span className="stat-label">Brooder mortality</span>
              <span className="stat-value" style={{ color: totalBrooderMortality > 0 ? 'var(--rust)' : undefined }}>{totalBrooderMortality}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Log entries</span>
              <span className="stat-value">{logs.length}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Total fuel cost</span>
              <span className="stat-value" style={{ fontSize: 15 }}>GH₵ {num(totalFuelCost, 2)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Fuel entries</span>
              <span className="stat-value">{fuelCosts.length}</span>
            </div>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 0 }}>
            Use the <strong>Daily Brooding Log</strong> tab to record actual temperatures and brooder mortality each day.
            Use <strong>Heat / Fuel Costs</strong> to track charcoal, gas, or electricity spend on heating.
          </p>
        </div>
      )}

      {view === 'log' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
            <button className="btn btn-green" onClick={() => { setEditingEntry(null); setShowLogForm(true); }}>+ Add entry</button>
          </div>
          {showLogForm && (
            <BroodingLogForm
              entry={editingEntry}
              onClose={() => { setShowLogForm(false); setEditingEntry(null); }}
              onSave={saveLog}
            />
          )}
          {sortedLogs.length === 0 ? (
            <p style={{ color: 'var(--text3)', fontSize: 14 }}>No brooding log entries yet. Click <strong>+ Add entry</strong> to record today's temperature and mortality.</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Temp (°C)</th>
                    <th>Target</th>
                    <th>Status</th>
                    <th>Mortality</th>
                    <th>Notes</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {sortedLogs.map((l) => {
                    const ageWeeks = flock.startDate ? Math.floor(daysBetween(flock.startDate, l.date) / 7) + 1 : null;
                    const target = ageWeeks != null ? BROODING_TEMP_TARGETS.find((t) => t.week === Math.min(ageWeeks, 6)) : null;
                    const tempVal = l.tempC != null ? Number(l.tempC) : null;
                    let tempStatus = null;
                    if (target && tempVal != null) {
                      if (tempVal < target.airC - 2) tempStatus = 'low';
                      else if (tempVal > target.floorC + 2) tempStatus = 'high';
                      else tempStatus = 'ok';
                    }
                    return (
                      <tr key={l.id}>
                        <td>{l.date}</td>
                        <td className="mono">{l.tempC != null ? `${l.tempC}°C` : '—'}</td>
                        <td className="mono" style={{ color: 'var(--text3)', fontSize: 12 }}>{target ? `${target.airC}–${target.floorC}°C` : '—'}</td>
                        <td>
                          {tempStatus === 'ok' && <span style={{ color: 'var(--green)', fontWeight: 600 }}>✓ OK</span>}
                          {tempStatus === 'low' && <span style={{ color: '#5bc0de', fontWeight: 600 }}>↓ Low</span>}
                          {tempStatus === 'high' && <span style={{ color: 'var(--rust)', fontWeight: 600 }}>↑ High</span>}
                          {tempStatus == null && '—'}
                        </td>
                        <td className="mono" style={{ color: (Number(l.mortality) || 0) > 0 ? 'var(--rust)' : undefined }}>
                          {Number(l.mortality) || 0}
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--text3)', maxWidth: 160 }}>{l.notes || '—'}</td>
                        <td>
                          <button className="btn" style={{ fontSize: 11, padding: '2px 8px', marginRight: 4 }} onClick={() => { setEditingEntry(l); setShowLogForm(true); }}>Edit</button>
                          <button className="btn btn-danger" style={{ fontSize: 11, padding: '2px 8px' }} onClick={() => deleteLog(l.id)}>Del</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {view === 'fuel' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
            <button className="btn btn-green" onClick={() => { setEditingFuel(null); setShowFuelForm(true); }}>+ Add cost</button>
          </div>
          {showFuelForm && (
            <BroodingFuelForm
              entry={editingFuel}
              onClose={() => { setShowFuelForm(false); setEditingFuel(null); }}
              onSave={saveFuel}
            />
          )}
          <div className="stat-card" style={{ display: 'inline-block', marginBottom: 16 }}>
            <span className="stat-label">Total heat / fuel spend</span>
            <span className="stat-value" style={{ fontSize: 16 }}>GH₵ {num(totalFuelCost, 2)}</span>
          </div>
          {fuelCosts.length === 0 ? (
            <p style={{ color: 'var(--text3)', fontSize: 14 }}>No fuel costs recorded yet. Click <strong>+ Add cost</strong> to log charcoal, gas, or electricity spend.</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Fuel type</th>
                    <th>Qty / description</th>
                    <th>Cost (GH₵)</th>
                    <th>Notes</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {[...fuelCosts].sort((a, b) => (a.date > b.date ? -1 : 1)).map((f) => (
                    <tr key={f.id}>
                      <td>{f.date}</td>
                      <td>{f.fuelType || '—'}</td>
                      <td style={{ fontSize: 13 }}>{f.qty || '—'}</td>
                      <td className="mono">GH₵ {num(Number(f.cost) || 0, 2)}</td>
                      <td style={{ fontSize: 12, color: 'var(--text3)' }}>{f.notes || '—'}</td>
                      <td>
                        <button className="btn" style={{ fontSize: 11, padding: '2px 8px', marginRight: 4 }} onClick={() => { setEditingFuel(f); setShowFuelForm(true); }}>Edit</button>
                        <button className="btn btn-danger" style={{ fontSize: 11, padding: '2px 8px' }} onClick={() => deleteFuel(f.id)}>Del</button>
                      </td>
                    </tr>
                  ))}
                  <tr style={{ fontWeight: 700, borderTop: '2px solid var(--border)' }}>
                    <td colSpan={3}>Total</td>
                    <td className="mono">GH₵ {num(totalFuelCost, 2)}</td>
                    <td colSpan={2}></td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BroodingLogForm({ entry, onClose, onSave }) {
  const [date, setDate] = React.useState(entry?.date || todayISO());
  const [tempC, setTempC] = React.useState(entry?.tempC != null ? String(entry.tempC) : '');
  const [mortality, setMortality] = React.useState(entry?.mortality != null ? String(entry.mortality) : '0');
  const [notes, setNotes] = React.useState(entry?.notes || '');

  function submit(e) {
    e.preventDefault();
    onSave({ date, tempC: tempC !== '' ? Number(tempC) : null, mortality: Number(mortality) || 0, notes });
  }

  return (
    <Modal title={entry ? 'Edit brooding log entry' : 'Add brooding log entry'} sub="Record actual temperature and brooder mortality for the day." onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-grid">
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Brooder temp (°C)" hint="Measured at chick level">
            <input type="number" step="0.1" value={tempC} onChange={(e) => setTempC(e.target.value)} placeholder="e.g. 30" />
          </Field>
          <Field label="Brooder mortality (birds)" hint="Deaths in the brooder today only">
            <input type="number" min="0" step="1" value={mortality} onChange={(e) => setMortality(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Notes" hint="Behaviour, huddling, panting, etc.">
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
          </Field>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-green">Save</button>
        </div>
      </form>
    </Modal>
  );
}

function BroodingFuelForm({ entry, onClose, onSave }) {
  const [date, setDate] = React.useState(entry?.date || todayISO());
  const [fuelType, setFuelType] = React.useState(entry?.fuelType || 'Charcoal');
  const [qty, setQty] = React.useState(entry?.qty || '');
  const [cost, setCost] = React.useState(entry?.cost != null ? String(entry.cost) : '');
  const [notes, setNotes] = React.useState(entry?.notes || '');

  function submit(e) {
    e.preventDefault();
    if (!cost) return;
    onSave({ date, fuelType, qty, cost: Number(cost), notes });
  }

  return (
    <Modal title={entry ? 'Edit fuel cost' : 'Add heat / fuel cost'} sub="Log charcoal, gas, or electricity spend for brooding heat." onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-grid">
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Fuel type">
            <select value={fuelType} onChange={(e) => setFuelType(e.target.value)}>
              <option>Charcoal</option>
              <option>Firewood</option>
              <option>Gas (LPG)</option>
              <option>Electricity</option>
              <option>Kerosene</option>
              <option>Other</option>
            </select>
          </Field>
          <Field label="Quantity / description" hint="e.g. 2 bags, 5 kg, 10 kWh">
            <input type="text" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Optional" />
          </Field>
          <Field label="Cost (GH₵)" hint="Total amount paid">
            <input type="number" step="0.01" min="0" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0.00" required />
          </Field>
          <Field label="Notes">
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
          </Field>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-green">Save</button>
        </div>
      </form>
    </Modal>
  );
}
