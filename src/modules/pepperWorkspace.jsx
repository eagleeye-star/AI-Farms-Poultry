import { useState, useMemo } from 'react';
import { ResponsiveContainer, ComposedChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Bar, Line, AreaChart, Area } from 'recharts';
import { daysBetween, fmtDate, num, todayISO } from './storage';
import { addDaysISO, harvestRev, latestFieldRound, nurseryStatus, readinessVerdict, sev2num } from './cropHelpers';
import { chargedToDate } from './financeHelpers';
import { DayRing, StatCard } from './common';
import { ManureReadingForm, NewBatchForm, NurseryBatchForm, NurseryTab, SoilBatchesTab, SoilReadingForm, TransplantNurseryForm } from './soilNursery';
import { AddFieldForm, FieldForm, ScoutForm, ScoutingTab, SprayProgrammeTab, fieldHasRecords, loadBellPepperTemplate } from './sprayProgramme';
import { SprayForm, SprayLibraryTab, SprayTab } from './sprayLibrary';
import { HarvestForm, HarvestTab } from './harvest';
import { AddCropExpenseForm, CropsFinancialsErrorBoundary, CropsFinancialsTab, InputForm, InputsTab } from './cropFinancials';
import { ReminderForm, RemindersTab } from './remindersSync';
import { PayModeBreakdown, calcPayModeTotals } from './periodCredit';


export function PepperWorkspace({
  pepper, farmProfile, reminders, expenses, onUpdateField, onRenameField, onRenameEnterprise, onAddField, onDeleteField, onAddScouting, onAddSpray, onAddHarvest,
  onAddInput, onUpdateInput, onDeleteInput, onAddReminder, onToggleReminder, onDeleteReminder,
  onAddManureReading, onDeleteManureReading, onAddSoilReading, onDeleteSoilReading,
  onStartNewBatch, onDeleteBatch,
  onAddNurseryBatch, onUpdateNurseryBatch, onDeleteNurseryBatch, onTransplantNurseryBatch,
  onInvoiceHarvest, onUpdateHarvest, onHarvestPayment,
  onSendEventToTask,
  onAddCropExpense, onUpdateCropExpense, onDeleteCropExpense,
  onAddCustomProduct, onDeleteCustomProduct,
}) {
  const [ptab, setPtab] = useState('dashboard');
  const [soilView, setSoilView] = useState('soil'); // 'soil' | 'batches'
  const [scope, setScope] = useState('all');   // 'all' | any field id
  const [modal, setModal] = useState(null);      // 'field:A' | 'scout' | 'spray' | 'harvest' | 'manure' | 'soil' | 'batch:A'
  const [sprayPrefill, setSprayPrefill] = useState(null); // pre-fill data when opening SprayForm from the programme
  const [editingEnterpriseName, setEditingEnterpriseName] = useState(false);
  const [enterpriseNameDraft, setEnterpriseDraft] = useState('');
  const [editingFieldId, setEditingFieldId] = useState(null); // which field name is being renamed inline
  const [fieldNameDraft, setFieldNameDraft] = useState('');

  const fields = pepper.fields;
  const enterpriseName = pepper.enterpriseName || 'Bell Pepper Fields';
  const inScope = (fieldId) => scope === 'all' || fieldId === scope;
  const fieldName = (id) => (fields.find((f) => f.id === id) || {}).name || id;

  const scouting = useMemo(() => [...pepper.scouting].sort((a, b) => new Date(a.date) - new Date(b.date)), [pepper.scouting]);
  const sprays = useMemo(() => [...pepper.sprays].sort((a, b) => new Date(a.date) - new Date(b.date)), [pepper.sprays]);
  const harvests = useMemo(() => [...pepper.harvests].sort((a, b) => new Date(a.date) - new Date(b.date)), [pepper.harvests]);

  const scoutScoped = scouting.filter((s) => inScope(s.fieldId));
  const sprayScoped = sprays.filter((s) => inScope(s.fieldId));
  const harvestScoped = harvests.filter((s) => inScope(s.fieldId));
  const fieldsScoped = fields.filter((f) => inScope(f.id));

  const activeField = scope === 'all' ? null : fields.find((f) => f.id === scope);
  const datOf = (f) => (f && f.transplantDate ? daysBetween(f.transplantDate, todayISO()) : null);
  const headerDat = datOf(activeField);
  const headerRingPct = activeField && headerDat != null && activeField.expectedHarvestDAT
    ? headerDat / activeField.expectedHarvestDAT : 1;

  const totalPlants = fieldsScoped.reduce((s, f) => s + (Number(f.plantCount) || 0), 0);
  const totalKg = harvestScoped.reduce((s, h) => s + (Number(h.weightKg) || 0), 0);
  const revenue = harvestScoped.reduce((s, h) => s + harvestRev(h), 0);
  const inputCost = sprayScoped.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const setupCost = fieldsScoped.reduce((s, f) => s + (Number(f.setupCost) || 0), 0);
  // Structures (net houses, drip) charged over their life, plus running
  // expenses booked against these fields in the Whole Farm view.
  const scopedExpenses = (expenses || []).filter(
    (e) => e.scope === 'pepper' && (scope === 'all' || e.target === scope || e.target === 'shared')
  );
  const structureCost = scopedExpenses.filter((e) => e.capital).reduce((s, e) => s + chargedToDate(e), 0);
  const structureInvested = scopedExpenses.filter((e) => e.capital).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const otherRunning = scopedExpenses.filter((e) => !e.capital).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalCost = inputCost + setupCost + structureCost + otherRunning;
  const margin = revenue - totalCost;
  const avgPrice = totalKg ? revenue / totalKg : null;

  const latestScout = scoutScoped[scoutScoped.length - 1];
  const pressureTone = latestScout
    ? (latestScout.severity === 'High' ? 'rust' : latestScout.severity === 'Medium' ? 'gold' : 'green')
    : undefined;

  // Pre-harvest interval: track ALL active PHI countdowns simultaneously.
  // Safe harvest date = the LATEST expiry across every spray still inside its window.
  const phiWindows = fields.map((f) => {
    const fs = sprays.filter((s) => s.fieldId === f.id && s.phiDays);
    if (!fs.length) return null;
    // Build an expiry entry for every spray with a PHI, then pick the one
    // with the furthest-out safe date (i.e. the one still blocking harvest longest).
    let maxSafe = null;
    let maxProduct = null;
    let maxDaysLeft = 0;
    fs.forEach((s) => {
      const safe = addDaysISO(s.date, s.phiDays);
      const daysLeft = daysBetween(todayISO(), safe);
      if (daysLeft > 0 && (!maxSafe || safe > maxSafe)) {
        maxSafe = safe;
        maxDaysLeft = daysLeft;
        maxProduct = s.product;
      }
    });
    return maxSafe ? { field: f, safe: maxSafe, daysLeft: maxDaysLeft, product: maxProduct } : null;
  }).filter(Boolean);
  const scopePhi = phiWindows.filter((w) => inScope(w.field.id));
  const soonestClear = scopePhi.length ? Math.min(...scopePhi.map((w) => w.daysLeft)) : null;

  // Resistance nudge: last two insecticides on a field sharing the same active ingredient.
  const resistanceFlags = fields.map((f) => {
    const ins = sprays.filter((s) => s.fieldId === f.id && s.type === 'Insecticide' && s.activeIngredient);
    if (ins.length < 2) return null;
    const a = ins[ins.length - 1], b = ins[ins.length - 2];
    if (a.activeIngredient.trim().toLowerCase() === b.activeIngredient.trim().toLowerCase()) {
      return { field: f, ai: a.activeIngredient };
    }
    return null;
  }).filter(Boolean);
  const scopeResistance = resistanceFlags.filter((w) => inScope(w.field.id));

  // Auto reminders for the pepper side: active harvest holds + scouting overdue.
  const lastScoutByField = {};
  scouting.forEach((s) => { lastScoutByField[s.fieldId] = s.date; });
  const soilReadings = pepper.soilReadings || [];
  const manureReadings = pepper.manureReadings || [];
  const soilRetestReminders = fields.map((f) => {
    if (!f.manureAppliedDate) return null;
    const round = latestFieldRound(soilReadings, f.id);
    const verdict = readinessVerdict(round.avg, f);
    if (verdict.overall === 'Safe') return null; // no need to keep nudging once it's ready
    const lastTest = round.date || f.manureAppliedDate;
    const days = daysBetween(lastTest, todayISO());
    if (days < 7) return null;
    return {
      id: `soil-${f.id}`,
      title: `Retest soil — ${f.name} (${days}d since last check, not yet ready)`,
      dueDate: todayISO(),
      source: f.name,
    };
  }).filter(Boolean);
  const nurseryBatches = (pepper.nurseryBatches || []).filter((b) => b.status === 'active');
  const nurseryReminders = nurseryBatches.map((b) => {
    const ns = nurseryStatus(b);
    if (ns.needsGerminationCheck) {
      return { id: `nursery-germ-${b.id}`, title: `Check germination — ${b.batchLabel} (${ns.daysSinceSow}d since sowing)`, dueDate: todayISO(), source: 'Nursery' };
    }
    if (ns.daysToReady <= 3) {
      return { id: `nursery-ready-${b.id}`, title: `${b.batchLabel} nearing transplant-ready (${ns.daysToReady <= 0 ? 'due now' : `in ${ns.daysToReady}d`})`, dueDate: ns.expectedReady, source: 'Nursery' };
    }
    return null;
  }).filter(Boolean);
  const pepperAuto = [
    ...phiWindows.map((w) => ({ id: `phi-${w.field.id}`, title: `${w.field.name}: harvest hold (${w.product || 'spray'})`, dueDate: w.safe, source: w.field.name })),
    ...fields.map((f) => {
      const last = lastScoutByField[f.id];
      const days = last ? daysBetween(last, todayISO()) : null;
      if (last && days <= 4) return null;
      return { id: `scout-${f.id}`, title: `Scout ${f.name}${last ? ` (last ${days}d ago)` : ' (not scouted yet)'}`, dueDate: todayISO(), source: f.name };
    }).filter(Boolean),
    ...soilRetestReminders,
    ...nurseryReminders,
  ];

  const harvestChart = harvestScoped.map((h) => ({
    date: fmtDate(h.date).slice(0, 6),
    kg: Number(h.weightKg) || 0,
    revenue: Math.round(harvestRev(h)),
  }));
  const pressureChart = scoutScoped.map((s) => ({
    date: fmtDate(s.date).slice(0, 6),
    pressure: sev2num(s.severity),
    pest: s.pest,
  }));

  const scopeOptions = [['all', fields.length > 1 ? 'All fields' : 'Whole farm'], ...fields.map((f) => [f.id, f.name])];

  return (
    <>
      <header className="header">
        <div>
          <p className="brand-eyebrow pepper">{farmProfile.farmName || 'My Farm'} · Crops</p>
          {editingEnterpriseName ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
              <input
                autoFocus
                value={enterpriseNameDraft}
                onChange={(e) => setEnterpriseDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { onRenameEnterprise && onRenameEnterprise(enterpriseNameDraft.trim() || enterpriseName); setEditingEnterpriseName(false); }
                  if (e.key === 'Escape') setEditingEnterpriseName(false);
                }}
                style={{ fontSize: 20, fontWeight: 700, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(212,165,55,0.5)', borderRadius: 6, padding: '4px 8px', color: '#fff', width: 220 }}
              />
              <button className="btn btn-gold" style={{ padding: '4px 12px', fontSize: 13 }}
                onClick={() => { onRenameEnterprise && onRenameEnterprise(enterpriseNameDraft.trim() || enterpriseName); setEditingEnterpriseName(false); }}>
                Save
              </button>
              <button className="btn" style={{ padding: '4px 10px', fontSize: 13 }}
                onClick={() => setEditingEnterpriseName(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <h1 className="brand-title" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
              title="Tap to rename"
              onClick={() => { setEnterpriseDraft(enterpriseName); setEditingEnterpriseName(true); }}>
              {enterpriseName}
              <span style={{ fontSize: 13, fontWeight: 400, color: '#7A9A66', opacity: 0.7 }}>✏️</span>
            </h1>
          )}
          <p className="brand-sub">
            {farmProfile.location || 'Location not set'} · {fields.length} fields
            {activeField ? ` · viewing ${activeField.name}` : ' · all fields combined'}
          </p>
        </div>
        <div className="day-stamp">
          <DayRing pct={headerRingPct} color="#7A9A66" />
          <div>
            <div className="num pepper">
              {activeField
                ? (headerDat != null ? `DAT ${headerDat}` : '—')
                : num(totalPlants)}
              <span className="week-chip">
                {activeField
                  ? (headerDat != null ? `Wk ${Math.ceil((headerDat + 1) / 7)}` : 'set date')
                  : 'plants'}
              </span>
            </div>
            <div className="label">
              {activeField
                ? (activeField.variety || 'no variety set')
                : 'total in ground'}
            </div>
          </div>
        </div>
      </header>

      <div className="field-seg">
        {scopeOptions.map(([id, label]) => {
          // 'all' pill — not editable
          if (id === 'all') return (
            <button key={id} className={scope === id ? 'active' : ''} onClick={() => setScope(id)}>{label}</button>
          );
          // Individual field pill — double-tap or long-press to rename
          const isEditing = editingFieldId === id;
          if (isEditing) {
            return (
              <span key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <input
                  autoFocus
                  value={fieldNameDraft}
                  onChange={(e) => setFieldNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const n = fieldNameDraft.trim();
                      if (n && onRenameField) onRenameField(id, n);
                      setEditingFieldId(null);
                    }
                    if (e.key === 'Escape') setEditingFieldId(null);
                  }}
                  style={{ width: 110, fontSize: 13, padding: '3px 7px', borderRadius: 6, border: '1px solid #7A9A66', background: '#1e1e1e', color: '#fff' }}
                />
                <button style={{ background: '#7A9A66', border: 'none', borderRadius: 5, color: '#000', fontWeight: 700, fontSize: 12, padding: '3px 8px', cursor: 'pointer' }}
                  onClick={() => { const n = fieldNameDraft.trim(); if (n && onRenameField) onRenameField(id, n); setEditingFieldId(null); }}>
                  ✓
                </button>
                <button style={{ background: 'none', border: 'none', color: '#888', fontSize: 13, cursor: 'pointer', padding: '3px 4px' }}
                  onClick={() => setEditingFieldId(null)}>×</button>
              </span>
            );
          }
          return (
            <button key={id}
              className={scope === id ? 'active' : ''}
              onClick={() => setScope(id)}
              onDoubleClick={() => { setFieldNameDraft(label); setEditingFieldId(id); }}
              title="Double-tap to rename"
            >
              {label} <span style={{ fontSize: 10, opacity: 0.45, marginLeft: 2 }}>✏️</span>
            </button>
          );
        })}
        <button onClick={() => setModal('add-field')} title="Add another field">+ Add field</button>
      </div>

      <nav className="tabs pepper">
        {[
          ['dashboard', 'Dashboard'],
          ['nursery', 'Nursery'],
          ['cycle', 'Crop Cycle'],
          ['programme', 'Spray Programme'],
          ['soil', 'Soil & Batches'],
          ['scout', 'Scouting'],
          ['spray', 'Spray & Fertigation'],
          ['library', '🌿 Spray Library'],
          ['inputs', 'Input Stock'],
          ['harvest', 'Harvest & Sales'],
          ['financials', '💰 Financials'],
          ['reminders', 'Reminders'],
        ].map(([id, label]) => (
          <button key={id} className={`tab${ptab === id ? ' active' : ''}`} onClick={() => setPtab(id)}>{label}</button>
        ))}
      </nav>

      {ptab === 'dashboard' && (
        <PepperDashboard
          scope={scope} fieldsScoped={fieldsScoped} totalPlants={totalPlants} totalKg={totalKg}
          revenue={revenue} totalCost={totalCost} inputCost={inputCost} setupCost={setupCost}
          structureCost={structureCost} structureInvested={structureInvested} otherRunning={otherRunning}
          expenses={expenses}
          margin={margin} avgPrice={avgPrice} latestScout={latestScout} pressureTone={pressureTone}
          scopePhi={scopePhi} soonestClear={soonestClear} scopeResistance={scopeResistance}
          harvestChart={harvestChart} pressureChart={pressureChart} harvestScoped={harvestScoped}
          datOf={datOf}
          onAddHarvest={() => setModal('harvest')}
        />
      )}

      {ptab === 'nursery' && (
        <NurseryTab
          batches={pepper.nurseryBatches || []}
          fields={fields}
          onAdd={() => setModal('nursery')}
          onEdit={(b) => setModal(`nursery:${b.id}`)}
          onDelete={onDeleteNurseryBatch}
          onTransplant={(b) => setModal(`transplant-nursery:${b.id}`)}
        />
      )}

      {ptab === 'cycle' && (
        <CropCycleTab
          fields={fieldsScoped} datOf={datOf}
          onEdit={(id) => setModal(`field:${id}`)}
          onNewBatch={(id) => setModal(`batch:${id}`)}
        />
      )}

      {ptab === 'programme' && (
        <SprayProgrammeTab
          field={activeField || fields[0]}
          reminders={reminders}
          onAddReminder={onAddReminder}
          onLogNow={(prefill) => { setSprayPrefill(prefill); setModal('spray'); }}
          showPepperRules
          onAddEvent={(ev) => {
            const fld = activeField || fields[0];
            onUpdateField(fld.id, { sprayProgramme: { events: [...((fld.sprayProgramme && fld.sprayProgramme.events) || []), ev] } });
          }}
          onAddPattern={(events) => {
            const fld = activeField || fields[0];
            onUpdateField(fld.id, { sprayProgramme: { events: [...((fld.sprayProgramme && fld.sprayProgramme.events) || []), ...events] } });
          }}
          onLoadTemplate={() => {
            const fld = activeField || fields[0];
            onUpdateField(fld.id, { sprayProgramme: { events: loadBellPepperTemplate() } });
          }}
          onUploadCsv={(events) => {
            const fld = activeField || fields[0];
            onUpdateField(fld.id, { sprayProgramme: { events: [...((fld.sprayProgramme && fld.sprayProgramme.events) || []), ...events] } });
          }}
          onDeleteEvent={(eventId) => {
            const fld = activeField || fields[0];
            onUpdateField(fld.id, { sprayProgramme: { events: ((fld.sprayProgramme && fld.sprayProgramme.events) || []).filter((e) => e.id !== eventId) } });
          }}
          onSendEventToTask={onSendEventToTask}
        />
      )}

      {ptab === 'soil' && (
        <SoilBatchesTab
          view={soilView} setView={setSoilView}
          scope={scope} fields={fields} fieldsScoped={fieldsScoped}
          manureReadings={manureReadings} soilReadings={soilReadings}
          batches={pepper.batches || []} harvests={harvests} scouting={scouting} sprays={sprays}
          onAddManure={() => setModal('manure')}
          onDeleteManure={onDeleteManureReading}
          onAddSoil={() => setModal('soil')}
          onDeleteSoil={onDeleteSoilReading}
          onDeleteBatch={onDeleteBatch}
        />
      )}

      {ptab === 'scout' && (
        <ScoutingTab rows={[...scoutScoped].reverse()} fieldName={fieldName} onAdd={() => setModal('scout')} />
      )}

      {ptab === 'spray' && (
        <SprayTab
          rows={[...sprayScoped].reverse()} fieldName={fieldName}
          scopePhi={scopePhi} scopeResistance={scopeResistance} onAdd={() => setModal('spray')}
        />
      )}

      {ptab === 'library' && (
        <SprayLibraryTab
          fields={fields}
          sprays={pepper.sprays || []}
          customProducts={pepper.customSprayProducts || []}
          onAddCustomProduct={onAddCustomProduct}
          onDeleteCustomProduct={onDeleteCustomProduct}
          onAddSpray={onAddSpray}
        />
      )}

      {ptab === 'harvest' && (
        <HarvestTab
          rows={[...harvestScoped].reverse()} fieldName={fieldName} totalKg={totalKg} revenue={revenue}
          onAdd={() => setModal('harvest')}
          onInvoice={(h) => onInvoiceHarvest(h, fieldName(h.fieldId))}
          onUpdateHarvest={onUpdateHarvest}
          onHarvestPayment={onHarvestPayment}
        />
      )}

      {ptab === 'inputs' && (
        <InputsTab
          inputs={pepper.inputs || []}
          onAdd={() => setModal('input')}
          onUpdate={onUpdateInput}
          onDelete={onDeleteInput}
        />
      )}

      {ptab === 'reminders' && (
        <RemindersTab
          reminders={reminders}
          scope="pepper"
          accent="green"
          autoItems={[
            ...pepperAuto,
            ...(pepper.inputs || [])
              .filter((i) => i.reorderAt != null && Number(i.quantity) <= Number(i.reorderAt))
              .map((i) => ({
                id: `input-${i.id}`,
                title: `Restock ${i.name} — ${num(i.quantity, 1)} ${i.unit} left`,
                dueDate: todayISO(),
                source: 'Input stock',
              })),
          ]}
          onAdd={() => setModal('reminder')}
          onToggle={onToggleReminder}
          onDelete={onDeleteReminder}
        />
      )}

      {ptab === 'financials' && (
        <CropsFinancialsErrorBoundary>
          <CropsFinancialsTab
            fields={fields}
            harvests={pepper.harvests || []}
            sprays={pepper.sprays || []}
            cropExpenses={pepper.cropExpenses || []}
            onAddExpense={() => setModal('crop-expense')}
            onDeleteExpense={onDeleteCropExpense}
            onUpdateField={onUpdateField}
          />
        </CropsFinancialsErrorBoundary>
      )}

      {modal === 'add-field' && (
        <AddFieldForm
          defaultName={`Field ${fields.length + 1}`}
          existingNames={fields.map((f) => f.name)}
          onClose={() => setModal(null)}
          onSave={(name) => { const id = onAddField(name); setScope(id); setModal(`field:${id}`); }}
        />
      )}
      {modal && modal.startsWith('field:') && fields.find((f) => f.id === modal.split(':')[1]) && (
        <FieldForm
          field={fields.find((f) => f.id === modal.split(':')[1])}
          onClose={() => setModal(null)}
          onSave={(patch) => { onUpdateField(modal.split(':')[1], patch); setModal(null); }}
          canDelete={fields.length > 1 && !fieldHasRecords(pepper, modal.split(':')[1])}
          deleteBlockedReason={fields.length <= 1 ? 'A farm needs at least one field.' : (fieldHasRecords(pepper, modal.split(':')[1]) ? 'This field has scouting, spray, harvest, soil or batch records, so it cannot be deleted.' : '')}
          onDelete={() => { const id = modal.split(':')[1]; if (scope === id) setScope('all'); onDeleteField(id); setModal(null); }}
        />
      )}
      {modal === 'scout' && (
        <ScoutForm fields={fields} defaultField={scope === 'all' ? fields[0].id : scope}
          onClose={() => setModal(null)} onSave={(e) => { onAddScouting(e); setModal(null); }} />
      )}
      {modal === 'spray' && (
        <SprayForm
          fields={fields}
          inputStock={pepper.inputs || []}
          defaultField={sprayPrefill?.fieldId || (scope === 'all' ? fields[0].id : scope)}
          prefill={sprayPrefill}
          onClose={() => { setModal(null); setSprayPrefill(null); }}
          onSave={(e) => { onAddSpray(e); setModal(null); setSprayPrefill(null); }}
        />
      )}
      {modal === 'harvest' && (
        <HarvestForm fields={fields} defaultField={scope === 'all' ? fields[0].id : scope}
          onClose={() => setModal(null)} onSave={(e) => { onAddHarvest(e); setModal(null); }} />
      )}
      {modal === 'reminder' && (
        <ReminderForm scope="pepper" onClose={() => setModal(null)} onSave={(e) => { onAddReminder(e); setModal(null); }} />
      )}
      {modal === 'input' && (
        <InputForm onClose={() => setModal(null)} onSave={(e) => { onAddInput(e); setModal(null); }} />
      )}
      {modal === 'crop-expense' && (
        <AddCropExpenseForm
          fields={fields}
          defaultField={scope === 'all' ? fields[0].id : scope}
          onClose={() => setModal(null)}
          onSave={(e) => { onAddCropExpense(e); setModal(null); }}
        />
      )}
      {modal === 'manure' && (
        <ManureReadingForm onClose={() => setModal(null)} onSave={(e) => { onAddManureReading(e); setModal(null); }} />
      )}
      {modal === 'soil' && (
        <SoilReadingForm fields={fields} defaultField={scope === 'all' ? fields[0].id : scope}
          onClose={() => setModal(null)} onSave={(e) => { onAddSoilReading(e); setModal(null); }} />
      )}
      {modal && modal.startsWith('batch:') && (
        <NewBatchForm
          field={fields.find((f) => f.id === modal.split(':')[1])}
          onClose={() => setModal(null)}
          onSave={(patch) => { onStartNewBatch(modal.split(':')[1], patch); setModal(null); }}
        />
      )}
      {(modal === 'nursery' || (typeof modal === 'string' && modal.startsWith('nursery:'))) && (
        <NurseryBatchForm
          entry={modal.startsWith('nursery:') ? (pepper.nurseryBatches || []).find((b) => b.id === modal.split(':')[1]) : null}
          onClose={() => setModal(null)}
          onSave={(e) => {
            if (modal.startsWith('nursery:')) onUpdateNurseryBatch(e.id, e);
            else onAddNurseryBatch(e);
            setModal(null);
          }}
        />
      )}
      {modal && modal.startsWith('transplant-nursery:') && (
        <TransplantNurseryForm
          batch={(pepper.nurseryBatches || []).find((b) => b.id === modal.split(':')[1])}
          fields={fields}
          onClose={() => setModal(null)}
          onSave={(fieldId, patch) => {
            onTransplantNurseryBatch(modal.split(':')[1], fieldId, patch);
            setModal(null);
          }}
        />
      )}
    </>
  );
}

/* ---------------- Pepper dashboard ---------------- */

function PepperDashboard({
  fieldsScoped, totalPlants, totalKg, revenue, totalCost, inputCost, setupCost,
  structureCost, structureInvested, otherRunning, expenses, scope,
  margin, avgPrice, latestScout, pressureTone, scopePhi, soonestClear, scopeResistance,
  harvestChart, pressureChart, harvestScoped, datOf, onAddHarvest,
}) {
  // Structures assigned to one field, so Field A and Field B compare fairly.
  const fieldCapex = (id) => {
    const rows = (expenses || []).filter((e) => e.capital && e.scope === 'pepper' && e.target === id);
    return {
      invested: rows.reduce((s, e) => s + (Number(e.amount) || 0), 0),
      charged: rows.reduce((s, e) => s + chargedToDate(e), 0),
    };
  };
  const alerts = [];
  scopePhi.forEach((w) => alerts.push({ tone: 'rust', text: `${w.field.name}: don't harvest for ${w.daysLeft} more day(s) — pre-harvest interval after ${w.product || 'last spray'} clears ${fmtDate(w.safe)}.` }));
  scopeResistance.forEach((w) => alerts.push({ tone: 'gold', text: `${w.field.name}: last two insecticides both used "${w.ai}". Rotate to a different active ingredient to slow resistance.` }));
  if (latestScout && latestScout.severity === 'High') {
    alerts.push({ tone: 'rust', text: `High pest pressure last logged (${latestScout.pest}) on ${fmtDate(latestScout.date)}. Act before it spreads — aphids/whitefly drive CMV.` });
  }

  return (
    <>
      {/* Quick harvest entry button */}
      {onAddHarvest && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
          <button
            onClick={onAddHarvest}
            style={{
              background: 'var(--gold)', color: '#111', border: 'none', borderRadius: 8,
              padding: '9px 20px', fontWeight: 700, fontSize: 14, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 7,
              boxShadow: '0 2px 8px rgba(0,0,0,.35)',
            }}
          >
            🌶 + Log Harvest
          </button>
        </div>
      )}

      <div className="grid grid-4">
        <StatCard title="Plant Stand" value={num(totalPlants)} tone="green" foot={scope === 'all' ? 'all fields' : 'in this field'} />
        <StatCard
          title="Pest Pressure"
          value={latestScout ? latestScout.severity : 'None yet'}
          tone={pressureTone}
          foot={latestScout ? `${latestScout.pest} · ${fmtDate(latestScout.date)}` : 'log a scouting round'}
        />
        <StatCard
          title="Harvest Hold"
          value={soonestClear != null ? `${soonestClear}d` : 'Clear'}
          tone={soonestClear != null ? 'rust' : 'green'}
          foot={soonestClear != null ? 'within pre-harvest interval' : 'safe to pick'}
        />
        <StatCard title="Harvested" value={`${num(totalKg, 1)} kg`} tone="gold" foot={`${harvestScoped.length} pick(s) logged`} />
      </div>

      <div className="grid grid-4" style={{ marginTop: 16 }}>
        <StatCard title="Revenue" value={`GH₵ ${num(revenue, 2)}`} tone="green" foot="from harvest sales" />
        <StatCard title="Cost" value={`GH₵ ${num(totalCost, 2)}`} tone="rust" foot={`inputs ${num(inputCost, 0)} + structures ${num(structureCost, 0)}`} />
        <StatCard title="Margin" value={`GH₵ ${num(margin, 2)}`} tone={margin >= 0 ? 'green' : 'rust'} foot={margin >= 0 ? 'in profit' : 'below break-even'} />
        <StatCard title="Avg Price" value={avgPrice != null ? `GH₵ ${num(avgPrice, 2)}` : '—'} foot="per kg sold" />
      </div>

      {/* Input cost per kg / per sack metrics */}
      {(() => {
        const totalKgAll = harvestScoped.reduce((s, h) => s + (Number(h.weightKg) || 0), 0);
        const totalSacks = harvestScoped.filter((h) => (h.unit || 'kg') === 'sack').reduce((s, h) => s + (Number(h.quantity) || 0), 0);
        const avgSackKg = totalSacks > 0
          ? harvestScoped.filter((h) => (h.unit || 'kg') === 'sack').reduce((s, h) => s + (Number(h.sackWeightKg) || 50) * (Number(h.quantity) || 0), 0) / totalSacks
          : 50;
        const costPerKg = totalKgAll > 0 ? inputCost / totalKgAll : null;
        const kgEquivFromSacks = totalSacks * avgSackKg;
        const totalKgEquiv = totalKgAll + kgEquivFromSacks;
        const costPerKgEquiv = totalKgEquiv > 0 ? inputCost / totalKgEquiv : null;
        const costPerSack = totalSacks > 0 ? inputCost / totalSacks : null;
        if (inputCost <= 0) return null;
        return (
          <div className="grid grid-4" style={{ marginTop: 16 }}>
            {costPerKg != null && <StatCard title="Input Cost / kg" value={`GH₵ ${num(costPerKg, 2)}`} tone="rust" foot="spray & input cost per kg sold" />}
            {costPerKgEquiv != null && totalSacks > 0 && <StatCard title="Input Cost / kg (all)" value={`GH₵ ${num(costPerKgEquiv, 2)}`} tone="rust" foot={`incl. sack weight (avg ${num(avgSackKg,0)} kg/sack)`} />}
            {costPerSack != null && <StatCard title="Input Cost / sack" value={`GH₵ ${num(costPerSack, 2)}`} tone="rust" foot={`${num(totalSacks, 0)} sack${totalSacks !== 1 ? 's' : ''} sold`} />}
          </div>
        );
      })()}

      {/* Payment mode breakdown — pepper */}
      {(() => {
        const pm = calcPayModeTotals(harvestScoped, (h) => harvestRev(h));
        return <PayModeBreakdown cash={pm.cash} momo={pm.momo} credit={pm.credit} />;
      })()}

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head"><h3>Alerts &amp; actions</h3></div>
        {alerts.length === 0 ? (
          <p className="empty" style={{ padding: '18px 0' }}>All clear — no active harvest holds, resistance nudges, or high-pressure flags in this view.</p>
        ) : (
          <div style={{ paddingBottom: 10 }}>
            {alerts.map((a, i) => (
              <div className="alert-row" key={i}>
                <span className={`tag ${a.tone}`}>{a.tone === 'rust' ? '!' : '•'}</span>
                <span>{a.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-2">
        <div className="panel">
          <div className="panel-head"><h3>Harvest (kg) &amp; revenue (GH₵)</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={harvestChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis yAxisId="left" tickLine={false} axisLine={false} />
                <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                <Bar yAxisId="left" dataKey="kg" name="Harvest (kg)" fill="#7A9A66" barSize={12} radius={[3, 3, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="revenue" name="Revenue (GH₵)" stroke="#D4A537" strokeWidth={2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><h3>Pest pressure trend</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={pressureChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis domain={[0, 3]} ticks={[0, 1, 2, 3]} tickFormatter={(v) => ['–', 'Low', 'Med', 'High'][v]} tickLine={false} axisLine={false} width={44} />
                <Tooltip
                  contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }}
                  formatter={(v, n, p) => [['–', 'Low', 'Medium', 'High'][v], p.payload.pest]}
                />
                <Area type="monotone" dataKey="pressure" name="Pressure" fill="#C15F4122" stroke="#C15F41" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <p className="section-title">Field snapshot</p>
      {structureInvested > 0 && (
        <p className="stat-foot" style={{ marginTop: -6, marginBottom: 12 }}>
          Structures on {scope === 'all' ? 'these fields' : 'this field'}: <strong>GH₵ {num(structureInvested, 2)}</strong> invested,
          of which <strong>GH₵ {num(structureCost, 2)}</strong> is charged to the crop so far
          (the rest sits as remaining value). Running expenses booked here: GH₵ {num(otherRunning, 2)}.
        </p>
      )}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Field</th><th>Variety</th><th>DAT</th><th>Plants</th><th>Structures</th><th>Charged so far</th><th>Expected 1st harvest</th></tr>
          </thead>
          <tbody>
            {fieldsScoped.map((f) => {
              const dat = datOf(f);
              const firstHarvest = f.transplantDate && f.expectedHarvestDAT ? addDaysISO(f.transplantDate, f.expectedHarvestDAT) : null;
              return (
                <tr key={f.id}>
                  <td>{f.name}</td>
                  <td>{f.variety || '—'}</td>
                  <td className="mono">{dat != null ? dat : '—'}</td>
                  <td className="mono">{num(f.plantCount)}</td>
                  <td className="mono">{fieldCapex(f.id).invested ? `GH₵ ${num(fieldCapex(f.id).invested, 2)}` : '—'}</td>
                  <td className="mono">{fieldCapex(f.id).charged ? `GH₵ ${num(fieldCapex(f.id).charged, 2)}` : '—'}</td>
                  <td className="mono">{firstHarvest ? fmtDate(firstHarvest) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------------- Crop cycle ---------------- */

function CropCycleTab({ fields, datOf, onEdit, onNewBatch }) {
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Crop Cycle</h3>
      </div>
      <div className="field-card-grid">
        {fields.map((f) => {
          const dat = datOf(f);
          const week = dat != null ? Math.ceil((dat + 1) / 7) : null;
          const firstHarvest = f.transplantDate && f.expectedHarvestDAT ? addDaysISO(f.transplantDate, f.expectedHarvestDAT) : null;
          const toHarvest = firstHarvest ? daysBetween(todayISO(), firstHarvest) : null;
          return (
            <div className="panel" key={f.id} style={{ marginBottom: 0 }}>
              <div className="panel-head">
                <h3>{f.name}{f.currentBatchLabel ? <span className="tag gold" style={{ marginLeft: 8 }}>{f.currentBatchLabel}</span> : null}</h3>
                <span style={{ display: 'flex', gap: 8 }}>
                  <button className="btn" onClick={() => onEdit(f.id)}>Edit</button>
                  <button className="btn btn-green" onClick={() => onNewBatch(f.id)}>+ New Batch</button>
                </span>
              </div>
              <div style={{ padding: '4px 0 10px' }}>
                <div className="kv"><span className="k">Variety</span><span className="v">{f.variety || '—'}</span></div>
                <div className="kv"><span className="k">Transplanted</span><span className="v">{f.transplantDate ? fmtDate(f.transplantDate) : '—'}</span></div>
                <div className="kv"><span className="k">Days after transplant</span><span className="v">{dat != null ? `${dat} (Wk ${week})` : '—'}</span></div>
                <div className="kv"><span className="k">Plants in ground</span><span className="v">{num(f.plantCount)}</span></div>
                <div className="kv"><span className="k">Spacing</span><span className="v">{f.spacing || '—'}</span></div>
                <div className="kv"><span className="k">Expected 1st harvest</span><span className="v">{firstHarvest ? `${fmtDate(firstHarvest)}${toHarvest != null ? (toHarvest > 0 ? ` (${toHarvest}d)` : ' (due)') : ''}` : '—'}</span></div>
                <div className="kv"><span className="k">Setup cost</span><span className="v">{f.setupCost != null ? `GH₵ ${num(f.setupCost, 2)}` : '—'}</span></div>
                <div className="kv"><span className="k">Manure applied</span><span className="v">{f.manureAppliedDate ? fmtDate(f.manureAppliedDate) : '—'}</span></div>
                {f.notes && <div className="kv"><span className="k">Notes</span><span className="v" style={{ textAlign: 'right' }}>{f.notes}</span></div>}
              </div>
            </div>
          );
        })}
      </div>
      <p className="stat-foot" style={{ marginTop: 14 }}>
        Bell peppers usually reach first harvest around 60–90 days after transplant; the default is set to 70. Adjust per field once you see how your crop runs.
        Starting a <strong>New Batch</strong> archives the current planting to Soil &amp; Batches → Batch Performance and begins the next one.
      </p>
    </>
  );
}
