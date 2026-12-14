import { useState } from 'react';
import { Field, Modal, StatCard, useToastConfirm } from './common';
import { MANURE_LOCATIONS, NURSERY_DEFAULT_DAYS, NURSERY_METHODS, NURSERY_STATUSES, averageReading, fertility, harvestRev, latestFieldRound, nearestSoilRound, newId, nurseryStatus, readinessVerdict } from './cropHelpers';
import { daysBetween, fmtDate, num, todayISO } from './storage';


/* ============================================================= */
/* ==================== SOIL & BATCHES (PEPPER) ================= */
/* ============================================================= */

function verdictTag(overall) {
  if (overall === 'Safe') return <span className="tag green">Safe to transplant</span>;
  if (overall === 'Caution') return <span className="tag gold">Caution</span>;
  if (overall === 'Not safe') return <span className="tag rust">Not safe yet</span>;
  return <span className="tag">No data</span>;
}

function bandTag(status) {
  if (status === 'ok') return <span className="tag green">OK</span>;
  if (status === 'below') return <span className="tag gold">Low</span>;
  if (status === 'above') return <span className="tag rust">High</span>;
  return <span className="tag">—</span>;
}

export function SoilBatchesTab({
  view, setView, scope, fields, fieldsScoped, manureReadings, soilReadings, batches,
  harvests, scouting, sprays, onAddManure, onDeleteManure, onAddSoil, onDeleteSoil, onDeleteBatch,
}) {
  const { askConfirm } = useToastConfirm();
  const manureAvg = averageReading(manureReadings);
  const sortedManure = [...manureReadings].sort((a, b) => new Date(b.date) - new Date(a.date));
  const sortedSoil = [...soilReadings]
    .filter((r) => scope === 'all' || r.fieldId === scope)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  const readinessCards = fieldsScoped.map((f) => {
    const round = latestFieldRound(soilReadings, f.id);
    const verdict = readinessVerdict(round.avg, f);
    const daysSinceMix = f.manureAppliedDate ? daysBetween(f.manureAppliedDate, todayISO()) : null;
    return { field: f, round, verdict, daysSinceMix };
  });

  return (
    <>
      <div className="field-seg" style={{ marginBottom: 20 }}>
        <button className={view === 'soil' ? 'active' : ''} onClick={() => setView('soil')}>Soil Monitoring</button>
        <button className={view === 'batches' ? 'active' : ''} onClick={() => setView('batches')}>Batch Performance</button>
      </div>

      {view === 'soil' && (<>
        <p className="section-title" style={{ marginTop: 0 }}>Transplant readiness</p>
        <div className="grid grid-2">
          {readinessCards.map(({ field, round, verdict, daysSinceMix }) => (
            <div className="panel" key={field.id}>
              <div className="panel-head">
                <h3>{field.name}</h3>
                {verdictTag(verdict.overall)}
              </div>
              <p className="stat-foot" style={{ marginTop: 0 }}>
                {field.manureAppliedDate
                  ? `Manure applied ${fmtDate(field.manureAppliedDate)} (${daysSinceMix}d ago)`
                  : 'No manure-applied date set — add one in Crop Cycle → Edit.'}
                {round.date && ` · last tested ${fmtDate(round.date)}`}
              </p>
              {round.avg ? (
                <div style={{ padding: '4px 0 6px' }}>
                  <div className="kv"><span className="k">EC</span><span className="v">{num(round.avg.ec)} µs/cm ({field.targetECMin}–{field.targetECMax}) {bandTag(verdict.ec)}</span></div>
                  <div className="kv"><span className="k">pH</span><span className="v">{num(round.avg.ph, 1)} ({field.targetPHMin}–{field.targetPHMax}) {bandTag(verdict.ph)}</span></div>
                  <div className="kv"><span className="k">Nitrogen</span><span className="v">{num(round.avg.n)} mg/kg ({field.targetNMin}–{field.targetNMax}) {bandTag(verdict.n)}</span></div>
                  <div className="kv"><span className="k">Phosphorus</span><span className="v">{num(round.avg.p)} mg/kg ({field.targetPMin}–{field.targetPMax}) {bandTag(verdict.p)}</span></div>
                  <div className="kv"><span className="k">Potassium</span><span className="v">{num(round.avg.k)} mg/kg ({field.targetKMin}–{field.targetKMax}) {bandTag(verdict.k)}</span></div>
                </div>
              ) : (
                <p className="empty" style={{ padding: '10px 0' }}>No soil tests logged for this field yet.</p>
              )}
            </div>
          ))}
        </div>
        <p className="stat-foot">
          The Safe/Caution/Not safe verdict follows EC and pH — the actual gate for transplanting.
          Nitrogen, Phosphorus and Potassium are shown for information against this field's own targets
          (set in Crop Cycle → Edit → Soil targets).
        </p>

        <div className="panel-head" style={{ margin: '22px 0 14px' }}>
          <h3 style={{ fontSize: 18 }}>Manure pile readings</h3>
          <button className="btn btn-green" onClick={onAddManure}>+ Add sample</button>
        </div>
        {manureAvg && (
          <div className="grid grid-4" style={{ marginBottom: 14 }}>
            <StatCard title="Avg EC" value={`${num(manureAvg.ec)} µs/cm`} foot="raw manure, before mixing" />
            <StatCard title="Avg pH" value={num(manureAvg.ph, 1)} foot={`${manureReadings.length} sample(s)`} />
            <StatCard title="Avg N-P-K" value={`${num(manureAvg.n)}-${num(manureAvg.p)}-${num(manureAvg.k)}`} foot="mg/kg" />
            <StatCard title="Fertility" value={num(fertility(manureAvg))} foot="N+P+K, mg/kg" />
          </div>
        )}
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>Date</th><th>Location</th><th>Moisture %</th><th>EC</th><th>pH</th><th>N</th><th>P</th><th>K</th><th>Fertility</th><th></th></tr>
            </thead>
            <tbody>
              {sortedManure.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{fmtDate(r.date)}</td>
                  <td>{r.location || '—'}</td>
                  <td className="mono">{r.moisture != null ? num(r.moisture, 1) : '—'}</td>
                  <td className="mono">{r.ec != null ? num(r.ec) : '—'}</td>
                  <td className="mono">{r.ph != null ? num(r.ph, 1) : '—'}</td>
                  <td className="mono">{r.n != null ? num(r.n) : '—'}</td>
                  <td className="mono">{r.p != null ? num(r.p) : '—'}</td>
                  <td className="mono">{r.k != null ? num(r.k) : '—'}</td>
                  <td className="mono">{fertility(r)}</td>
                  <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this sample?')) onDeleteManure(r.id); }}>Delete</button></td>
                </tr>
              ))}
              {sortedManure.length === 0 && <tr><td colSpan={10} className="empty">No manure samples logged yet — test a few spots in the pile before mixing.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="panel-head" style={{ margin: '22px 0 14px' }}>
          <h3 style={{ fontSize: 18 }}>Field soil readings</h3>
          <button className="btn btn-green" onClick={onAddSoil}>+ Add soil test</button>
        </div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>Date</th><th>Field</th><th>Days since mix</th><th>Location</th><th>Moisture %</th><th>EC</th><th>pH</th><th>N</th><th>P</th><th>K</th><th></th></tr>
            </thead>
            <tbody>
              {sortedSoil.map((r) => {
                const field = fields.find((f) => f.id === r.fieldId);
                const days = field && field.manureAppliedDate ? daysBetween(field.manureAppliedDate, r.date) : null;
                return (
                  <tr key={r.id}>
                    <td className="mono">{fmtDate(r.date)}</td>
                    <td>{field ? field.name : r.fieldId}</td>
                    <td className="mono">{days != null ? `Day ${days}` : '—'}</td>
                    <td>{r.location || '—'}</td>
                    <td className="mono">{r.moisture != null ? num(r.moisture, 1) : '—'}</td>
                    <td className="mono">{r.ec != null ? num(r.ec) : '—'}</td>
                    <td className="mono">{r.ph != null ? num(r.ph, 1) : '—'}</td>
                    <td className="mono">{r.n != null ? num(r.n) : '—'}</td>
                    <td className="mono">{r.p != null ? num(r.p) : '—'}</td>
                    <td className="mono">{r.k != null ? num(r.k) : '—'}</td>
                    <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this test?')) onDeleteSoil(r.id); }}>Delete</button></td>
                  </tr>
                );
              })}
              {sortedSoil.length === 0 && <tr><td colSpan={11} className="empty">No soil tests logged yet — test several spots on the same day, then average, same as the manure log.</td></tr>}
            </tbody>
          </table>
        </div>
      </>)}

      {view === 'batches' && (
        <BatchPerformanceView
          fields={fieldsScoped} batches={batches} soilReadings={soilReadings}
          harvests={harvests} scouting={scouting} sprays={sprays}
          onDeleteBatch={onDeleteBatch}
        />
      )}
    </>
  );
}

function BatchPerformanceView({ fields, batches, soilReadings, harvests, scouting, sprays, onDeleteBatch }) {
  const { askConfirm } = useToastConfirm();
  // Every batch to show per field: its closed history, plus the current
  // live planting synthesized from the field's own state.
  const entries = [];
  fields.forEach((field) => {
    const closed = batches
      .filter((b) => b.fieldId === field.id)
      .sort((a, b) => new Date(a.transplantDate) - new Date(b.transplantDate));
    closed.forEach((b) => entries.push({ ...b, field, isCurrent: false }));
    if (field.transplantDate) {
      entries.push({
        id: `current-${field.id}`, fieldId: field.id, field,
        batchLabel: field.currentBatchLabel || 'Current planting',
        variety: field.variety, transplantDate: field.transplantDate,
        plantCount: field.plantCount, expectedHarvestDAT: field.expectedHarvestDAT,
        setupCost: field.setupCost, closedDate: null, isCurrent: true,
      });
    }
  });
  entries.sort((a, b) => new Date(b.transplantDate) - new Date(a.transplantDate));

  return (
    <>
      <p className="section-title" style={{ marginTop: 0 }}>Batch performance</p>
      {entries.length === 0 ? (
        <p className="empty" style={{ padding: '18px 0' }}>
          No plantings recorded yet — set a transplant date in Crop Cycle to start your first batch.
        </p>
      ) : entries.map((b) => {
        const windowEnd = b.closedDate || todayISO();
        const inWindow = (r) => r.fieldId === b.fieldId && r.date >= b.transplantDate && r.date <= windowEnd;
        const batchHarvests = harvests.filter(inWindow);
        const batchScouting = scouting.filter(inWindow);
        const batchSprays = sprays.filter(inWindow);
        const kg = batchHarvests.reduce((s, h) => s + (Number(h.weightKg) || 0), 0);
        const revenue = batchHarvests.reduce((s, h) => s + harvestRev(h), 0);
        const sprayCost = batchSprays.reduce((s, r) => s + (Number(r.cost) || 0), 0);
        const cost = (Number(b.setupCost) || 0) + sprayCost;
        const margin = revenue - cost;
        const highPressureDays = batchScouting.filter((s) => s.severity === 'High').length;
        const soilAtTransplant = nearestSoilRound(soilReadings, b.fieldId, b.transplantDate, 14);
        const daysGrown = b.closedDate ? daysBetween(b.transplantDate, b.closedDate) : daysBetween(b.transplantDate, todayISO());

        return (
          <div className="panel" key={b.id}>
            <div className="panel-head">
              <h3>{b.field.name} — {b.batchLabel}{b.isCurrent && <span className="tag gold" style={{ marginLeft: 8 }}>Ongoing</span>}</h3>
              {!b.isCurrent && <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this batch record? Harvest/scouting history is not affected.')) onDeleteBatch(b.id); }}>Delete</button>}
            </div>
            <p className="stat-foot" style={{ marginTop: 0 }}>
              {b.variety || 'no variety set'} · transplanted {fmtDate(b.transplantDate)} ·{' '}
              {b.closedDate ? `closed ${fmtDate(b.closedDate)}` : 'still growing'} · {daysGrown} days
            </p>

            <div className="grid grid-4">
              <StatCard title="Yield" value={kg ? `${num(kg, 1)} kg` : '—'} tone="gold" foot={`${batchHarvests.length} pick(s)`} />
              <StatCard title="Revenue" value={`GH₵ ${num(revenue, 2)}`} tone="green" />
              <StatCard title="Cost" value={`GH₵ ${num(cost, 2)}`} tone="rust" foot="setup + sprays in this window" />
              <StatCard title="Margin" value={`GH₵ ${num(margin, 2)}`} tone={margin >= 0 ? 'green' : 'rust'} />
            </div>

            <div style={{ padding: '10px 0 4px' }}>
              <div className="kv">
                <span className="k">Soil at transplant</span>
                <span className="v">
                  {soilAtTransplant
                    ? `EC ${num(soilAtTransplant.avg.ec)} · pH ${num(soilAtTransplant.avg.ph, 1)} · N ${num(soilAtTransplant.avg.n)} (tested ${fmtDate(soilAtTransplant.date)})`
                    : 'no soil test within 14 days of transplant'}
                </span>
              </div>
              <div className="kv"><span className="k">Pest pressure</span><span className="v">{batchScouting.length ? `${batchScouting.length} check(s), ${highPressureDays} high` : 'not scouted'}</span></div>
            </div>
          </div>
        );
      })}
      <p className="stat-foot">
        Cost here is this batch's own setup cost plus sprays logged in its date window — it doesn&apos;t
        include the field's shared structures or general expenses, which stay at the field level in
        the Dashboard and Whole Farm views.
      </p>
    </>
  );
}

export function ManureReadingForm({ onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), location: MANURE_LOCATIONS[0], moisture: '', ec: '', ph: '', n: '', p: '', k: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.date) return;
    onSave({
      id: newId(), date: f.date, location: f.location,
      moisture: f.moisture === '' ? null : Number(f.moisture),
      ec: f.ec === '' ? null : Number(f.ec), ph: f.ph === '' ? null : Number(f.ph),
      n: f.n === '' ? null : Number(f.n), p: f.p === '' ? null : Number(f.p), k: f.k === '' ? null : Number(f.k),
      notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add manure sample" sub="Test a few spots in the pile before mixing into soil." onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Location in pile">
          <select value={f.location} onChange={set('location')}>
            {MANURE_LOCATIONS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </Field>
        <Field label="Moisture (%)"><input type="number" step="0.1" value={f.moisture} onChange={set('moisture')} /></Field>
        <Field label="EC (µs/cm)"><input type="number" value={f.ec} onChange={set('ec')} /></Field>
        <Field label="pH"><input type="number" step="0.1" value={f.ph} onChange={set('ph')} /></Field>
        <Field label="Nitrogen (mg/kg)"><input type="number" value={f.n} onChange={set('n')} /></Field>
        <Field label="Phosphorus (mg/kg)"><input type="number" value={f.p} onChange={set('p')} /></Field>
        <Field label="Potassium (mg/kg)"><input type="number" value={f.k} onChange={set('k')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save sample</button>
      </div>
    </Modal>
  );
}

export function SoilReadingForm({ fields, defaultField, onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), fieldId: defaultField, location: '', moisture: '', ec: '', ph: '', n: '', p: '', k: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.date || !f.fieldId) return;
    onSave({
      id: newId(), date: f.date, fieldId: f.fieldId, location: f.location || null,
      moisture: f.moisture === '' ? null : Number(f.moisture),
      ec: f.ec === '' ? null : Number(f.ec), ph: f.ph === '' ? null : Number(f.ph),
      n: f.n === '' ? null : Number(f.n), p: f.p === '' ? null : Number(f.p), k: f.k === '' ? null : Number(f.k),
      notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add soil test" sub="Test several spots in the field on the same day — the app averages them for you." onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>
        <Field label="Location in field"><input value={f.location} onChange={set('location')} placeholder="e.g. North corner" /></Field>
        <Field label="Moisture (%)"><input type="number" step="0.1" value={f.moisture} onChange={set('moisture')} /></Field>
        <Field label="EC (µs/cm)"><input type="number" value={f.ec} onChange={set('ec')} /></Field>
        <Field label="pH"><input type="number" step="0.1" value={f.ph} onChange={set('ph')} /></Field>
        <Field label="Nitrogen (mg/kg)"><input type="number" value={f.n} onChange={set('n')} /></Field>
        <Field label="Phosphorus (mg/kg)"><input type="number" value={f.p} onChange={set('p')} /></Field>
        <Field label="Potassium (mg/kg)"><input type="number" value={f.k} onChange={set('k')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save test</button>
      </div>
    </Modal>
  );
}

export function NewBatchForm({ field, onClose, onSave }) {
  const [f, setF] = useState({
    batchLabel: '', variety: '', transplantDate: todayISO(), plantCount: '', spacing: field?.spacing || '',
    expectedHarvestDAT: field?.expectedHarvestDAT ?? 70, setupCost: '', manureAppliedDate: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const hadPrior = Boolean(field?.transplantDate);
  function submit() {
    if (!f.transplantDate) return;
    onSave({
      currentBatchLabel: f.batchLabel || 'New batch',
      variety: f.variety || '', transplantDate: f.transplantDate,
      plantCount: f.plantCount === '' ? null : Number(f.plantCount),
      spacing: f.spacing || '',
      expectedHarvestDAT: f.expectedHarvestDAT === '' ? null : Number(f.expectedHarvestDAT),
      setupCost: f.setupCost === '' ? null : Number(f.setupCost),
      manureAppliedDate: f.manureAppliedDate || null,
      notes: f.notes || '',
    });
  }
  return (
    <Modal
      title={`Start new batch — ${field ? field.name : ''}`}
      sub={hadPrior
        ? "This archives the current planting to Batch Performance and starts fresh with these details."
        : 'This becomes the first recorded batch for this field.'}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Batch label" span2><input value={f.batchLabel} onChange={set('batchLabel')} placeholder="e.g. Batch 2 — dry season" /></Field>
        <Field label="Variety"><input value={f.variety} onChange={set('variety')} /></Field>
        <Field label="Transplant date"><input type="date" value={f.transplantDate} onChange={set('transplantDate')} /></Field>
        <Field label="Plants in ground"><input type="number" value={f.plantCount} onChange={set('plantCount')} /></Field>
        <Field label="Spacing"><input value={f.spacing} onChange={set('spacing')} /></Field>
        <Field label="Expected 1st harvest (DAT)"><input type="number" value={f.expectedHarvestDAT} onChange={set('expectedHarvestDAT')} /></Field>
        <Field label="Setup cost (GH₵)"><input type="number" step="0.01" value={f.setupCost} onChange={set('setupCost')} placeholder="seedlings for this batch" /></Field>
        <Field label="Manure applied date"><input type="date" value={f.manureAppliedDate} onChange={set('manureAppliedDate')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Start batch</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ========================= NURSERY ============================ */
/* ============================================================= */

function nurseryStatusTag(batch) {
  if (batch.status === 'transplanted') return <span className="tag green">Transplanted</span>;
  if (batch.status === 'failed') return <span className="tag rust">Failed / discarded</span>;
  return <span className="tag gold">Active</span>;
}

export function NurseryTab({ batches, fields, onAdd, onEdit, onDelete, onTransplant }) {
  const { askConfirm } = useToastConfirm();
  const active = batches.filter((b) => b.status !== 'transplanted' && b.status !== 'failed');
  const past = batches.filter((b) => b.status === 'transplanted' || b.status === 'failed');

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 6 }}>
        <h3 style={{ fontSize: 18 }}>Nursery</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Sow new batch</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 18 }}>
        Track seedlings from sowing through germination to transplant-ready, before they ever reach
        one of your fields. Typical bell pepper nursery duration is around 30 days, but every batch can set
        its own.
      </p>

      {active.length === 0 && past.length === 0 ? (
        <p className="empty" style={{ padding: '18px 0' }}>
          No nursery batches yet — log one when you sow seeds, and this tracks it through to transplant.
        </p>
      ) : (
        <div className="field-card-grid">
          {active.map((b) => {
            const ns = nurseryStatus(b);
            return (
              <div className="panel" key={b.id} style={{ marginBottom: 0 }}>
                <div className="panel-head">
                  <h3>{b.batchLabel}</h3>
                  {nurseryStatusTag(b)}
                </div>
                <div style={{ padding: '4px 0 10px' }}>
                  <div className="kv"><span className="k">Variety</span><span className="v">{b.variety || '—'}</span></div>
                  <div className="kv"><span className="k">Sown</span><span className="v">{fmtDate(b.seedSowDate)} ({ns.daysSinceSow}d ago)</span></div>
                  <div className="kv"><span className="k">Method</span><span className="v">{b.method || '—'}</span></div>
                  <div className="kv"><span className="k">Quantity sown</span><span className="v">{num(b.quantitySown)}</span></div>
                  <div className="kv">
                    <span className="k">Germination</span>
                    <span className="v">{b.germinationDate ? `${num(b.germinationPct)}% on ${fmtDate(b.germinationDate)}` : 'not checked yet'}</span>
                  </div>
                  <div className="kv">
                    <span className="k">Expected ready</span>
                    <span className="v">{fmtDate(ns.expectedReady)}{ns.daysToReady > 0 ? ` (${ns.daysToReady}d)` : ' (due)'}</span>
                  </div>
                  {b.notes && <div className="kv"><span className="k">Notes</span><span className="v" style={{ textAlign: 'right' }}>{b.notes}</span></div>}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn" onClick={() => onEdit(b)}>Edit / log germination</button>
                  <button className="btn btn-green" onClick={() => onTransplant(b)}>Transplant to field</button>
                  <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this nursery batch?')) onDelete(b.id); }}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {past.length > 0 && (
        <>
          <p className="section-title">Past batches</p>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Batch</th><th>Variety</th><th>Sown</th><th>Status</th><th>Transplanted</th><th></th></tr></thead>
              <tbody>
                {past.map((b) => (
                  <tr key={b.id}>
                    <td>{b.batchLabel}</td>
                    <td>{b.variety || '—'}</td>
                    <td className="mono">{fmtDate(b.seedSowDate)}</td>
                    <td>{nurseryStatusTag(b)}</td>
                    <td className="mono">
                      {b.transplantedDate
                        ? `${fmtDate(b.transplantedDate)} → ${(fields.find((f) => f.id === b.transplantedToFieldId) || {}).name || '—'}`
                        : '—'}
                    </td>
                    <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this nursery batch?')) onDelete(b.id); }}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

export function NurseryBatchForm({ entry, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    batchLabel: entry?.batchLabel || '', variety: entry?.variety || '',
    seedSowDate: entry?.seedSowDate || todayISO(), seedSource: entry?.seedSource || '',
    method: entry?.method || NURSERY_METHODS[0], quantitySown: entry?.quantitySown ?? '',
    expectedNurseryDays: entry?.expectedNurseryDays ?? NURSERY_DEFAULT_DAYS,
    germinationDate: entry?.germinationDate || '', germinationPct: entry?.germinationPct ?? '',
    status: entry?.status || 'active', notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.batchLabel || !f.seedSowDate) return;
    onSave({
      id: entry?.id || newId(),
      batchLabel: f.batchLabel, variety: f.variety || null, seedSowDate: f.seedSowDate,
      seedSource: f.seedSource || null, method: f.method,
      quantitySown: f.quantitySown === '' ? null : Number(f.quantitySown),
      expectedNurseryDays: f.expectedNurseryDays === '' ? NURSERY_DEFAULT_DAYS : Number(f.expectedNurseryDays),
      germinationDate: f.germinationDate || null,
      germinationPct: f.germinationPct === '' ? null : Number(f.germinationPct),
      status: f.status, notes: f.notes || null,
    });
  }
  return (
    <Modal title={isEdit ? `Edit ${entry.batchLabel}` : 'Sow new nursery batch'} sub="Seeds sown, method, and germination progress." onClose={onClose}>
      <div className="form-grid">
        <Field label="Batch label"><input value={f.batchLabel} onChange={set('batchLabel')} placeholder="e.g. June sowing" /></Field>
        <Field label="Variety"><input value={f.variety} onChange={set('variety')} placeholder="e.g. California Wonder" /></Field>
        <Field label="Seed sowing date"><input type="date" value={f.seedSowDate} onChange={set('seedSowDate')} /></Field>
        <Field label="Seed source"><input value={f.seedSource} onChange={set('seedSource')} placeholder="supplier / variety batch" /></Field>
        <Field label="Method">
          <select value={f.method} onChange={set('method')}>
            {NURSERY_METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Quantity sown"><input type="number" value={f.quantitySown} onChange={set('quantitySown')} placeholder="seeds or trays" /></Field>
        <Field label="Expected nursery days"><input type="number" value={f.expectedNurseryDays} onChange={set('expectedNurseryDays')} placeholder={String(NURSERY_DEFAULT_DAYS)} /></Field>
        <Field label="Germination check date"><input type="date" value={f.germinationDate} onChange={set('germinationDate')} /></Field>
        <Field label="Germination rate (%)"><input type="number" value={f.germinationPct} onChange={set('germinationPct')} /></Field>
        {isEdit && (
          <Field label="Status">
            <select value={f.status} onChange={set('status')}>
              {Object.entries(NURSERY_STATUSES).filter(([k]) => k !== 'transplanted').map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        )}
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="damping-off watch, shading, hardening off..." /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>{isEdit ? 'Save changes' : 'Sow batch'}</button>
      </div>
    </Modal>
  );
}

export function TransplantNurseryForm({ batch, fields, onClose, onSave }) {
  const [f, setF] = useState({
    fieldId: fields[0]?.id || '', transplantDate: todayISO(), plantCount: batch?.quantitySown ?? '',
    spacing: '', expectedHarvestDAT: 70, setupCost: '', manureAppliedDate: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ns = batch ? nurseryStatus(batch, f.transplantDate) : null;
  function submit() {
    if (!f.fieldId || !f.transplantDate) return;
    onSave(f.fieldId, {
      currentBatchLabel: `From nursery: ${batch.batchLabel}`,
      variety: batch.variety || '', transplantDate: f.transplantDate,
      plantCount: f.plantCount === '' ? null : Number(f.plantCount),
      spacing: f.spacing || '',
      expectedHarvestDAT: f.expectedHarvestDAT === '' ? null : Number(f.expectedHarvestDAT),
      setupCost: f.setupCost === '' ? null : Number(f.setupCost),
      manureAppliedDate: f.manureAppliedDate || null,
      notes: f.notes || `Transplanted from nursery batch "${batch.batchLabel}" (sown ${fmtDate(batch.seedSowDate)}).`,
    });
  }
  if (!batch) return null;
  return (
    <Modal
      title={`Transplant ${batch.batchLabel}`}
      sub={ns ? `${ns.daysSinceSow} days in the nursery by this transplant date.` : undefined}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>
        <Field label="Transplant date"><input type="date" value={f.transplantDate} onChange={set('transplantDate')} /></Field>
        <Field label="Plants transplanted"><input type="number" value={f.plantCount} onChange={set('plantCount')} /></Field>
        <Field label="Spacing"><input value={f.spacing} onChange={set('spacing')} placeholder="e.g. 45cm × 60cm" /></Field>
        <Field label="Expected 1st harvest (DAT)"><input type="number" value={f.expectedHarvestDAT} onChange={set('expectedHarvestDAT')} /></Field>
        <Field label="Setup cost (GH₵)"><input type="number" step="0.01" value={f.setupCost} onChange={set('setupCost')} placeholder="land prep, drip, labour" /></Field>
        <Field label="Manure applied date"><input type="date" value={f.manureAppliedDate} onChange={set('manureAppliedDate')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <p className="stat-foot" style={{ marginTop: 4 }}>
        This closes out whatever's currently planted on that field (archived to Batch Performance) and
        starts this batch as the new planting, carrying the variety across from the nursery record.
      </p>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Transplant</button>
      </div>
    </Modal>
  );
}
