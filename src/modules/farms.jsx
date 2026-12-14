import { useState } from 'react';
import { ResponsiveContainer, ComposedChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Bar } from 'recharts';
import { DayRing, Field, Modal, StatCard, useToastConfirm } from './common';
import { fmtDate, num, todayISO } from './storage';
import { harvestRev, newId } from './cropHelpers';
import { SprayProgrammeTab, loadBellPepperTemplate } from './sprayProgramme';
import { CreditBadge, LogPaymentModal, PeriodFilter, calcOwed, filterByPeriod } from './periodCredit';
import { annualCharge, bookValue, chargedToDate } from './financeHelpers';
import { AssetsTable, BsfBatchForm, BsfTab, ExpenseForm, FuelForm, FuelTab, LoanRepaymentForm, OwnerLoanForm, OwnerLoansTab, PaymentForm, StaffForm, StaffPayrollTab } from './expenses';
import { ExpenseTemplatesView } from './panels';
import { ExportCenterTab } from './exportCenter';


/* ============================================================= */
/* ===================== GENERIC "MY FARMS" ======================= */
/* Any crop or livestock type Gilbert adds beyond the built-in     */
/* Poultry / Bell Pepper / Goats modules. Crop farms reuse the same */
/* SprayProgrammeTab as Bell Pepper — same engine, same UI, any crop. */
/* ============================================================= */

const FARM_CATEGORIES = [['crop', 'Crop'], ['livestock', 'Livestock']];

export function FarmsWorkspace({
  farms, reminders, onAddFarm, onUpdateFarm, onDeleteFarm,
  onAddField, onUpdateField, onDeleteField,
  onAddReminder, onAddScouting, onDeleteScouting, onAddHarvest, onDeleteHarvest,
  onAddHealthLog, onDeleteHealthLog, onAddFeedLog, onDeleteFeedLog, onAddSale, onDeleteSale,
  onUpdateCustomSale, onAddCustomSalePayment,
}) {
  const { askConfirm } = useToastConfirm();
  const [activeFarmId, setActiveFarmId] = useState(farms[0]?.id || null);
  const [modal, setModal] = useState(null);
  const [editingFarm, setEditingFarm] = useState(null);
  const [showCompleted, setShowCompleted] = useState(false);

  const activeFarm = farms.find((f) => f.id === activeFarmId) || farms.find((f) => f.status !== 'completed') || farms[0];

  return (
    <>
      <header className="header">
        <div>
          <p className="brand-eyebrow">My Farms</p>
          <h1 className="brand-title">{activeFarm ? activeFarm.name : 'Add your first farm'}</h1>
          <p className="brand-sub">
            {activeFarm ? `${activeFarm.category === 'crop' ? 'Crop' : 'Livestock'} · ${activeFarm.subtype || 'unspecified type'}` : 'Any crop or livestock type not already covered by Poultry, Bell Pepper, or Goats'}
            {activeFarm && <>{' '}<button className="link-btn" onClick={() => { setEditingFarm(activeFarm); setModal('farm'); }}>Edit farm</button></>}
          </p>
        </div>
      </header>

      <div className="seg-row">
        <div className="flock-seg">
          {farms
            .filter((f) => f.status !== 'completed' || showCompleted || f.id === activeFarmId)
            .map((f) => (
              <button key={f.id} className={activeFarmId === f.id || (!activeFarmId && f.id === activeFarm?.id) ? 'active' : ''} onClick={() => setActiveFarmId(f.id)}>
                {f.name}{f.status === 'completed' ? ' ✓' : ''}
              </button>
            ))}
          <button className="seg-add" onClick={() => { setEditingFarm(null); setModal('farm'); }}>+ Add farm</button>
          {farms.some((f) => f.status === 'completed') && (
            <button className="seg-add" onClick={() => setShowCompleted((v) => !v)}>{showCompleted ? 'Hide completed' : 'Show completed'}</button>
          )}
        </div>
      </div>

      {!activeFarm ? (
        <p className="empty" style={{ padding: '18px 0' }}>
          No farms added yet — tap <strong>+ Add farm</strong> to set up any crop or livestock type
          not already covered by Poultry, Bell Pepper, or Goats. Each crop farm gets its own fields
          and spray programme (manual entry, a repeating pattern, CSV upload, or the Bell Pepper
          template as a starting point) — livestock farms get a headcount, health log, feed log,
          and sales log.
        </p>
      ) : activeFarm.category === 'crop' ? (
        <CropFarmDetail
          farm={activeFarm} reminders={reminders}
          onAddField={(field) => onAddField(activeFarm.id, field)}
          onUpdateField={(fieldId, patch) => onUpdateField(activeFarm.id, fieldId, patch)}
          onDeleteField={(fieldId) => onDeleteField(activeFarm.id, fieldId)}
          onAddReminder={onAddReminder}
          onAddScouting={(entry) => onAddScouting(activeFarm.id, entry)}
          onDeleteScouting={(id) => onDeleteScouting(activeFarm.id, id)}
          onAddHarvest={(entry) => onAddHarvest(activeFarm.id, entry)}
          onDeleteHarvest={(id) => onDeleteHarvest(activeFarm.id, id)}
        />
      ) : (
        <LivestockFarmDetail
          farm={activeFarm}
          onAddHealthLog={(entry) => onAddHealthLog(activeFarm.id, entry)}
          onDeleteHealthLog={(id) => onDeleteHealthLog(activeFarm.id, id)}
          onAddFeedLog={(entry) => onAddFeedLog(activeFarm.id, entry)}
          onDeleteFeedLog={(id) => onDeleteFeedLog(activeFarm.id, id)}
          onAddSale={(entry) => onAddSale(activeFarm.id, entry)}
          onDeleteSale={(id) => onDeleteSale(activeFarm.id, id)}
          onUpdateSale={onUpdateCustomSale}
          onLogPayment={onAddCustomSalePayment}
        />
      )}

      {modal === 'farm' && (
        <FarmForm
          farm={editingFarm}
          onClose={() => { setModal(null); setEditingFarm(null); }}
          onSave={(f) => {
            if (editingFarm) onUpdateFarm(f.id, f);
            else { onAddFarm(f); setActiveFarmId(f.id); }
            setModal(null); setEditingFarm(null);
          }}
          onDelete={editingFarm ? async () => {
            if (await askConfirm(`Delete ${editingFarm.name} and everything logged under it? This can't be undone.`)) {
              onDeleteFarm(editingFarm.id);
              setModal(null); setEditingFarm(null);
              setActiveFarmId(null);
            }
          } : null}
        />
      )}
    </>
  );
}

function FarmForm({ farm, onClose, onSave, onDelete }) {
  const isEdit = Boolean(farm);
  const [f, setF] = useState({
    name: farm?.name || '', category: farm?.category || 'crop', subtype: farm?.subtype || '',
    startDate: farm?.startDate || todayISO(), location: farm?.location || '',
    status: farm?.status || 'active', notes: farm?.notes || '',
    headcount: farm?.headcount ?? '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.name || !f.subtype) return;
    onSave({
      id: farm?.id || newId(), name: f.name, category: f.category, subtype: f.subtype,
      startDate: f.startDate, location: f.location || '', status: f.status, notes: f.notes || '',
      fields: farm?.fields || [], scouting: farm?.scouting || [], harvests: farm?.harvests || [],
      headcount: f.headcount === '' ? null : Number(f.headcount),
      healthLog: farm?.healthLog || [], feedLog: farm?.feedLog || [], salesLog: farm?.salesLog || [],
    });
  }
  return (
    <Modal
      title={isEdit ? `Edit ${farm.name}` : 'Add a new farm'}
      sub="Any crop or livestock type not already covered by Poultry, Bell Pepper, or Goats."
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Farm name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Maize Plot, Rabbit Hutch" /></Field>
        <Field label="Category">
          <select value={f.category} onChange={set('category')}>
            {FARM_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field label={f.category === 'crop' ? 'Crop type' : 'Species / type'}>
          <input value={f.subtype} onChange={set('subtype')} placeholder={f.category === 'crop' ? 'e.g. Maize, Tomatoes' : 'e.g. Rabbits, Cattle'} />
        </Field>
        <Field label="Start date"><input type="date" value={f.startDate} onChange={set('startDate')} /></Field>
        <Field label="Location"><input value={f.location} onChange={set('location')} /></Field>
        {f.category === 'livestock' && (
          <Field label="Headcount"><input type="number" value={f.headcount} onChange={set('headcount')} /></Field>
        )}
        {isEdit && (
          <Field label="Status">
            <select value={f.status} onChange={set('status')}>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
            </select>
          </Field>
        )}
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions" style={{ justifyContent: onDelete ? 'space-between' : 'flex-end' }}>
        {onDelete && <button className="link-btn rust" onClick={onDelete}>Delete farm</button>}
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-green" onClick={submit}>{isEdit ? 'Save changes' : 'Add farm'}</button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------------- Crop farm detail (generic — any crop) ---------------- */

function CropFarmDetail({
  farm, reminders, onAddField, onUpdateField, onDeleteField, onAddReminder,
  onAddScouting, onDeleteScouting, onAddHarvest, onDeleteHarvest,
}) {
  const { askConfirm } = useToastConfirm();
  const [view, setView] = useState('fields'); // 'fields' | 'programme' | 'scouting' | 'harvest'
  const [modal, setModal] = useState(null);
  const [activeFieldId, setActiveFieldId] = useState(farm.fields?.[0]?.id || null);
  const fields = farm.fields || [];
  const activeField = fields.find((fl) => fl.id === activeFieldId) || fields[0];

  return (
    <>
      <div className="field-seg" style={{ marginBottom: 18 }}>
        <button className={view === 'fields' ? 'active' : ''} onClick={() => setView('fields')}>Fields</button>
        <button className={view === 'programme' ? 'active' : ''} onClick={() => setView('programme')}>Spray Programme</button>
        <button className={view === 'scouting' ? 'active' : ''} onClick={() => setView('scouting')}>Scouting</button>
        <button className={view === 'harvest' ? 'active' : ''} onClick={() => setView('harvest')}>Harvest</button>
      </div>

      {view === 'fields' && (
        <>
          <div className="panel-head" style={{ marginBottom: 6 }}>
            <h3 style={{ fontSize: 18 }}>Fields</h3>
            <button className="btn btn-green" onClick={() => setModal('field')}>+ Add field</button>
          </div>
          {fields.length === 0 ? (
            <p className="empty" style={{ padding: '18px 0' }}>No fields yet for {farm.name} — add one to start tracking planting dates and a spray programme.</p>
          ) : (
            <div className="field-card-grid">
              {fields.map((fl) => (
                <div className="panel" key={fl.id} style={{ marginBottom: 0 }}>
                  <div className="panel-head"><h3>{fl.name}</h3></div>
                  <div style={{ padding: '4px 0 10px' }}>
                    <div className="kv"><span className="k">Planted</span><span className="v">{fl.transplantDate ? fmtDate(fl.transplantDate) : 'not set'}</span></div>
                    {fl.sizeAcres != null && <div className="kv"><span className="k">Size</span><span className="v">{num(fl.sizeAcres, 2)} acres</span></div>}
                    {fl.notes && <div className="kv"><span className="k">Notes</span><span className="v" style={{ textAlign: 'right' }}>{fl.notes}</span></div>}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="btn" onClick={() => { setActiveFieldId(fl.id); setModal('field:' + fl.id); }}>Edit</button>
                    <button className="btn" onClick={() => { setActiveFieldId(fl.id); setView('programme'); }}>Spray programme</button>
                    <button className="link-btn rust" onClick={async () => { if (await askConfirm(`Delete ${fl.name}? Its spray programme and history go with it.`)) onDeleteField(fl.id); }}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {view === 'programme' && (
        fields.length === 0 ? (
          <p className="empty" style={{ padding: '18px 0' }}>Add a field first to plan its spray programme.</p>
        ) : (
          <>
            {fields.length > 1 && (
              <div className="field-seg" style={{ marginBottom: 14 }}>
                {fields.map((fl) => (
                  <button key={fl.id} className={activeField?.id === fl.id ? 'active' : ''} onClick={() => setActiveFieldId(fl.id)}>{fl.name}</button>
                ))}
              </div>
            )}
            <SprayProgrammeTab
              field={activeField}
              reminders={reminders}
              onAddReminder={onAddReminder}
              onLogNow={() => {}}
              showPepperRules={false}
              onAddEvent={(ev) => onUpdateField(activeField.id, { sprayProgramme: { events: [...((activeField.sprayProgramme && activeField.sprayProgramme.events) || []), ev] } })}
              onAddPattern={(events) => onUpdateField(activeField.id, { sprayProgramme: { events: [...((activeField.sprayProgramme && activeField.sprayProgramme.events) || []), ...events] } })}
              onLoadTemplate={() => onUpdateField(activeField.id, { sprayProgramme: { events: loadBellPepperTemplate() } })}
              onUploadCsv={(events) => onUpdateField(activeField.id, { sprayProgramme: { events: [...((activeField.sprayProgramme && activeField.sprayProgramme.events) || []), ...events] } })}
              onDeleteEvent={(eventId) => onUpdateField(activeField.id, { sprayProgramme: { events: ((activeField.sprayProgramme && activeField.sprayProgramme.events) || []).filter((e) => e.id !== eventId) } })}
            />
          </>
        )
      )}

      {view === 'scouting' && (
        <GenericLogView
          title="Scouting" farm={farm} entries={farm.scouting || []}
          onAdd={() => setModal('scouting')} onDelete={onDeleteScouting}
          columns={[['date', 'Date'], ['notes', 'Observation'], ['severity', 'Severity']]}
        />
      )}

      {view === 'harvest' && (
        <GenericLogView
          title="Harvest" farm={farm} entries={farm.harvests || []}
          onAdd={() => setModal('harvest')} onDelete={onDeleteHarvest}
          columns={[['date', 'Date'], ['quantityKg', 'Qty (kg)'], ['notes', 'Notes']]}
        />
      )}

      {(modal === 'field' || (typeof modal === 'string' && modal.startsWith('field:'))) && (
        <CustomFieldForm
          field={typeof modal === 'string' && modal.startsWith('field:') ? fields.find((fl) => fl.id === modal.split(':')[1]) : null}
          onClose={() => setModal(null)}
          onSave={(fl) => {
            if (fl.id && fields.some((x) => x.id === fl.id)) onUpdateField(fl.id, fl);
            else onAddField(fl);
            setModal(null);
          }}
        />
      )}
      {modal === 'scouting' && (
        <SimpleLogForm
          title="Add scouting observation"
          fields={[['date', 'Date', 'date'], ['severity', 'Severity', 'text'], ['notes', 'Observation', 'textarea']]}
          onClose={() => setModal(null)}
          onSave={(entry) => { onAddScouting(entry); setModal(null); }}
        />
      )}
      {modal === 'harvest' && (
        <SimpleLogForm
          title="Log a harvest"
          fields={[['date', 'Date', 'date'], ['quantityKg', 'Quantity (kg)', 'number'], ['notes', 'Notes', 'textarea']]}
          onClose={() => setModal(null)}
          onSave={(entry) => { onAddHarvest(entry); setModal(null); }}
        />
      )}
    </>
  );
}

function CustomFieldForm({ field, onClose, onSave }) {
  const isEdit = Boolean(field);
  const [f, setF] = useState({
    name: field?.name || '', sizeAcres: field?.sizeAcres ?? '',
    transplantDate: field?.transplantDate || '', notes: field?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.name) return;
    onSave({
      id: field?.id || newId(), name: f.name,
      sizeAcres: f.sizeAcres === '' ? null : Number(f.sizeAcres),
      transplantDate: f.transplantDate || '', notes: f.notes || '',
      sprayProgramme: field?.sprayProgramme || { events: [] },
    });
  }
  return (
    <Modal title={isEdit ? `Edit ${field.name}` : 'Add a field'} onClose={onClose}>
      <div className="form-grid">
        <Field label="Field name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Plot 1" /></Field>
        <Field label="Size (acres)"><input type="number" step="0.1" value={f.sizeAcres} onChange={set('sizeAcres')} /></Field>
        <Field label="Planting / start date"><input type="date" value={f.transplantDate} onChange={set('transplantDate')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>{isEdit ? 'Save changes' : 'Add field'}</button>
      </div>
    </Modal>
  );
}

/* ---------------- Livestock farm detail (generic — any species) ---------------- */

function LivestockFarmDetail({ farm, onAddHealthLog, onDeleteHealthLog, onAddFeedLog, onDeleteFeedLog, onAddSale, onDeleteSale, onUpdateSale, onLogPayment }) {
  const [view, setView] = useState('overview');
  const [modal, setModal] = useState(null);
  const [payModal, setPayModal] = useState(null); // { sale, saleAmount }
  const [period, setPeriod] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const { askConfirm } = useToastConfirm();
  const totalFeedCost = (farm.feedLog || []).reduce((s, e) => s + (Number(e.cost) || 0), 0);
  const totalSalesRevenue = (farm.salesLog || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalOwed = (farm.salesLog || []).reduce((s, e) => s + calcOwed(e, Number(e.amount) || 0), 0);

  const sortedSales = [...(farm.salesLog || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
  const visibleSales = filterByPeriod(sortedSales, period, customStart, customEnd);
  const periodRevenue = visibleSales.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  return (
    <>
      <div className="field-seg" style={{ marginBottom: 18 }}>
        <button className={view === 'overview' ? 'active' : ''} onClick={() => setView('overview')}>Overview</button>
        <button className={view === 'health' ? 'active' : ''} onClick={() => setView('health')}>Health</button>
        <button className={view === 'feed' ? 'active' : ''} onClick={() => setView('feed')}>Feed</button>
        <button className={view === 'sales' ? 'active' : ''} onClick={() => setView('sales')}>Sales</button>
      </div>

      {view === 'overview' && (
        <>
          <p className="stat-foot" style={{ marginTop: 0 }}>
            A general-purpose tracker for {farm.subtype} — headcount, health, feed, and sales. This is
            deliberately simpler than the Poultry or Goats modules, which are built around the specific
            biology of those animals; for a new species this covers the basics without assuming details
            that don't apply.
          </p>
          <div className="grid grid-4">
            <StatCard title="Headcount" value={farm.headcount != null ? num(farm.headcount) : '—'} tone="gold" />
            <StatCard title="Feed Cost" value={`GH₵ ${num(totalFeedCost, 2)}`} />
            <StatCard title="Sales Revenue" value={`GH₵ ${num(totalSalesRevenue, 2)}`} tone="green" />
            <StatCard title="Health Entries" value={num((farm.healthLog || []).length)} />
          </div>
          {totalOwed > 0 && (
            <div className="alert-banner" style={{ marginTop: 14 }}>
              ⚠ GH₵ {num(totalOwed, 2)} outstanding in credit sales —{' '}
              <button className="link-btn" onClick={() => setView('sales')}>view sales</button>
            </div>
          )}
        </>
      )}

      {view === 'health' && (
        <GenericLogView
          title="Health" farm={farm} entries={farm.healthLog || []}
          onAdd={() => setModal('health')} onDelete={onDeleteHealthLog}
          columns={[['date', 'Date'], ['type', 'Type'], ['notes', 'Notes']]}
        />
      )}
      {view === 'feed' && (
        <GenericLogView
          title="Feed" farm={farm} entries={farm.feedLog || []}
          onAdd={() => setModal('feed')} onDelete={onDeleteFeedLog}
          columns={[['date', 'Date'], ['feedType', 'Feed'], ['quantityKg', 'Qty (kg)'], ['cost', 'Cost (GHS)']]}
        />
      )}

      {view === 'sales' && (
        <>
          <div className="panel-head" style={{ marginBottom: 6 }}>
            <h3 style={{ fontSize: 18 }}>Sales</h3>
            <button className="btn btn-green" onClick={() => setModal('sale')}>+ Log sale</button>
          </div>
          {totalOwed > 0 && (
            <div className="alert-banner" style={{ marginBottom: 10 }}>
              ⚠ GH₵ {num(totalOwed, 2)} outstanding across credit sales
            </div>
          )}
          <PeriodFilter
            period={period} onPeriod={setPeriod}
            customStart={customStart} customEnd={customEnd}
            onCustomStart={setCustomStart} onCustomEnd={setCustomEnd}
          />
          {period !== 'all' && (
            <p style={{ fontSize: 12, color: '#aaa', marginBottom: 10 }}>
              {visibleSales.length} sale(s) · Revenue: <strong style={{ color: 'var(--gold)' }}>GH₵ {num(periodRevenue, 2)}</strong>
            </p>
          )}
          {sortedSales.length === 0 ? (
            <p className="empty" style={{ padding: '18px 0' }}>No sales logged yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th><th>Buyer</th><th>Qty</th><th>Amount (GH₵)</th><th>Status</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {visibleSales.length === 0 ? (
                    <tr><td colSpan={6} className="empty">No sales in this period.</td></tr>
                  ) : visibleSales.map((s) => {
                    const saleAmount = Number(s.amount) || 0;
                    const owed = calcOwed(s, saleAmount);
                    return (
                      <tr key={s.id}>
                        <td className="mono">{fmtDate(s.date)}</td>
                        <td>{s.buyer || '—'}</td>
                        <td>{s.quantity || '—'}</td>
                        <td>GH₵ {num(saleAmount, 2)}</td>
                        <td><CreditBadge sale={s} saleAmount={saleAmount} /></td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {s.paymentStatus === 'credit' && owed > 0 && onLogPayment && (
                            <button className="link-btn gold" style={{ marginRight: 8 }}
                              onClick={() => setPayModal({ sale: s, saleAmount })}>
                              Log payment
                            </button>
                          )}
                          <button className="link-btn rust" onClick={async () => {
                            if (await askConfirm('Delete this sale record?')) onDeleteSale(s.id);
                          }}>Delete</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {modal === 'health' && (
        <SimpleLogForm
          title="Add health record"
          fields={[['date', 'Date', 'date'], ['type', 'Type (vaccination, treatment, etc.)', 'text'], ['notes', 'Notes', 'textarea']]}
          onClose={() => setModal(null)}
          onSave={(entry) => { onAddHealthLog(entry); setModal(null); }}
        />
      )}
      {modal === 'feed' && (
        <SimpleLogForm
          title="Log feed"
          fields={[['date', 'Date', 'date'], ['feedType', 'Feed type', 'text'], ['quantityKg', 'Quantity (kg)', 'number'], ['cost', 'Cost (GHS)', 'number']]}
          onClose={() => setModal(null)}
          onSave={(entry) => { onAddFeedLog(entry); setModal(null); }}
        />
      )}
      {modal === 'sale' && (
        <CustomSaleForm
          onClose={() => setModal(null)}
          onSave={(entry) => { onAddSale(entry); setModal(null); }}
        />
      )}

      {payModal && (
        <LogPaymentModal
          sale={payModal.sale}
          saleAmount={payModal.saleAmount}
          buyerName={payModal.sale.buyer}
          onClose={() => setPayModal(null)}
          onLogPayment={(payment, fullyPaid) => {
            if (onLogPayment) onLogPayment(farm.id, payModal.sale.id, payment);
            if (fullyPaid && onUpdateSale) onUpdateSale(farm.id, payModal.sale.id, { paymentStatus: 'paid' });
            setPayModal(null);
          }}
          onMarkPaid={() => {
            if (onUpdateSale) onUpdateSale(farm.id, payModal.sale.id, { paymentStatus: 'paid' });
            setPayModal(null);
          }}
        />
      )}
    </>
  );
}

function CustomSaleForm({ onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), buyer: '', quantity: '', amount: '', notes: '', paymentStatus: 'paid' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (f.amount === '') return;
    onSave({ ...f, quantity: f.quantity === '' ? null : Number(f.quantity), amount: Number(f.amount), paymentStatus: f.paymentStatus, payments: [] });
  }
  return (
    <Modal title="Log a sale" onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Buyer"><input value={f.buyer} onChange={set('buyer')} /></Field>
        <Field label="Quantity"><input type="number" step="1" value={f.quantity} onChange={set('quantity')} /></Field>
        <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Payment">
          <select value={f.paymentStatus} onChange={set('paymentStatus')}>
            <option value="paid">Paid (cash / transfer)</option>
            <option value="credit">Credit (pay later)</option>
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save sale</button>
      </div>
    </Modal>
  );
}

/* ---------------- Shared small pieces ---------------- */

function GenericLogView({ title, entries, onAdd, onDelete, columns }) {
  const { askConfirm } = useToastConfirm();
  const sorted = [...entries].sort((a, b) => new Date(b.date) - new Date(a.date));
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 6 }}>
        <h3 style={{ fontSize: 18 }}>{title}</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Add</button>
      </div>
      {sorted.length === 0 ? (
        <p className="empty" style={{ padding: '18px 0' }}>Nothing logged yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead><tr>{columns.map(([k, label]) => <th key={k}>{label}</th>)}<th></th></tr></thead>
            <tbody>
              {sorted.map((e) => (
                <tr key={e.id}>
                  {columns.map(([k]) => (
                    <td key={k} className={k === 'date' ? 'mono' : undefined}>
                      {k === 'date' ? fmtDate(e[k]) : (e[k] ?? '—')}
                    </td>
                  ))}
                  <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this entry?')) onDelete(e.id); }}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** A small generic add-entry form driven by a field spec, used for every
    simple log (scouting, harvest, health, feed, sales) so those five don't
    each need their own bespoke form component. */
function SimpleLogForm({ title, fields, onClose, onSave }) {
  const initial = { date: todayISO() };
  fields.forEach(([key]) => { if (!(key in initial)) initial[key] = ''; });
  const [f, setF] = useState(initial);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    const out = { id: newId() };
    fields.forEach(([key, , type]) => {
      const v = f[key];
      out[key] = type === 'number' ? (v === '' ? null : Number(v)) : (v || null);
    });
    onSave(out);
  }
  return (
    <Modal title={title} onClose={onClose}>
      <div className="form-grid">
        {fields.map(([key, label, type]) => (
          <Field key={key} label={label} span2={type === 'textarea'}>
            {type === 'textarea'
              ? <textarea rows={2} value={f[key]} onChange={set(key)} />
              : <input type={type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'} value={f[key]} onChange={set(key)} />}
          </Field>
        ))}
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

export function FarmWorkspace({ data, onAddExpense, onUpdateExpense, onDeleteExpense, onSaveStaff, onDeleteStaff, onNewInvoice, onDeleteInvoice, onAddBsfBatch, onUpdateBsfBatch, onDeleteBsfBatch, onAddOwnerLoan, onUpdateOwnerLoan, onDeleteOwnerLoan, onAddLoanRepayment, onDeleteLoanRepayment, onSaveExpenseTemplate, onDeleteExpenseTemplate, onApplyExpenseTemplate }) {
  const [modal, setModal] = useState(null);
  const [view, setView] = useState('pl');   // 'pl' | 'assets' | 'staff' | 'fuel' | 'bsf' | 'loans' | 'templates'
  const [editingPayment, setEditingPayment] = useState(null);
  const [editingStaff, setEditingStaff] = useState(null);
  const [editingFuel, setEditingFuel] = useState(null);
  const [editingBsfBatch, setEditingBsfBatch] = useState(null);
  const [editingOwnerLoan, setEditingOwnerLoan] = useState(null);
  const [repayingLoanId, setRepayingLoanId] = useState(null);

  const allExpenses = data.expenses || [];
  const capital = allExpenses.filter((e) => e.capital);
  const running = allExpenses.filter((e) => !e.capital);
  const staff = data.staff || [];
  const payments = allExpenses.filter((e) => e.staffId);
  const fuel = allExpenses.filter((e) => e.category === 'Fuel');

  const fields = (data.pepper && data.pepper.fields) || [];
  const flocks = data.flocks || [];
  const labelFor = (e) => {
    if (e.target === 'shared' || !e.target) {
      return e.scope === 'pepper' ? 'All fields' : e.scope === 'poultry' ? 'All flocks' : e.scope === 'goats' ? 'Whole herd' : 'Whole farm';
    }
    const f = fields.find((x) => x.id === e.target);
    if (f) return f.name;
    const fl = flocks.find((x) => x.id === e.target);
    return fl ? fl.flockName : 'Whole farm';
  };

  // Capital is charged over its life, so only the written-off share hits margin.
  const capexCharge = (scope) => capital
    .filter((e) => e.scope === scope)
    .reduce((s, e) => s + chargedToDate(e), 0);
  const runningCost = (scope) => running
    .filter((e) => e.scope === scope)
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);

  // ---- Poultry ----
  const poultryRevenue = (data.sales || []).reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const feedCost = (data.feed || []).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const litterCost = (data.litter || []).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const flockSetup = flocks.reduce((s, f) => s + (Number(f.setupCost) || 0), 0);
  const medCost = (data.meds || []).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const poultryCost = feedCost + litterCost + flockSetup + medCost + runningCost('poultry') + capexCharge('poultry');
  const poultryMargin = poultryRevenue - poultryCost;

  // ---- Pepper ----
  const p = data.pepper || {};
  const pepperRevenue = (p.harvests || []).reduce((s, h) => s + harvestRev(h), 0);
  const sprayCost = (p.sprays || []).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const fieldSetup = fields.reduce((s, f) => s + (Number(f.setupCost) || 0), 0);
  const pepperCost = sprayCost + fieldSetup + runningCost('pepper') + capexCharge('pepper');
  const pepperMargin = pepperRevenue - pepperCost;

  // ---- Goats ----
  const g = data.goats || {};
  const goatAnimals = g.animals || [];
  const goatRevenue = (g.sales || []).reduce((s, r) => s + (Number(r.price) || 0), 0);
  const goatPurchaseCost = goatAnimals.filter((a) => a.source === 'Purchased').reduce((s, a) => s + (Number(a.cost) || 0), 0);
  const goatHealthCost = (g.health || []).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const goatCost = goatPurchaseCost + goatHealthCost + runningCost('goats') + capexCharge('goats');
  const goatMargin = goatRevenue - goatCost;

  // ---- General ----
  const generalCost = runningCost('general') + capexCharge('general');

  const totalRevenue = poultryRevenue + pepperRevenue + goatRevenue;
  const totalCost = poultryCost + pepperCost + goatCost + generalCost;
  const netProfit = totalRevenue - totalCost;

  const totalInvested = capital.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalBookValue = capital.reduce((s, e) => s + bookValue(e), 0);

  const manureBags = (data.litter || [])
    .filter((r) => r.action === 'Removed to field')
    .reduce((s, r) => s + (Number(r.quantity) || 0), 0);

  const enterpriseChart = [
    { name: 'Poultry', revenue: Math.round(poultryRevenue), cost: Math.round(poultryCost) },
    { name: 'Bell pepper', revenue: Math.round(pepperRevenue), cost: Math.round(pepperCost) },
    { name: 'Goats', revenue: Math.round(goatRevenue), cost: Math.round(goatCost) },
    { name: 'General', revenue: 0, cost: Math.round(generalCost) },
  ];

  const sortedRunning = [...running].sort((a, b) => new Date(b.date) - new Date(a.date));
  const byCategory = {};
  sortedRunning.forEach((e) => { byCategory[e.category] = (byCategory[e.category] || 0) + (Number(e.amount) || 0); });

  return (
    <>
      <header className="header">
        <div>
          <p className="brand-eyebrow">{data.farmProfile.farmName || 'My Farm'} · Whole Farm</p>
          <h1 className="brand-title">Farm Profit &amp; Loss</h1>
          <p className="brand-sub">{data.farmProfile.location || 'Location not set'} · poultry + bell pepper combined</p>
        </div>
        <div className="day-stamp">
          <DayRing pct={totalRevenue ? Math.max(0, Math.min(1, netProfit / Math.max(totalRevenue, 1))) : 0} color={netProfit >= 0 ? '#7A9A66' : '#C15F41'} />
          <div>
            <div className={`num ${netProfit >= 0 ? 'pepper' : ''}`}>GH₵ {num(netProfit, 2)}</div>
            <div className="label">net {netProfit >= 0 ? 'profit' : 'loss'} to date</div>
          </div>
        </div>
      </header>

      <div className="field-seg" style={{ marginBottom: 20 }}>
        <button className={view === 'pl' ? 'active' : ''} onClick={() => setView('pl')}>Profit &amp; loss</button>
        <button className={view === 'assets' ? 'active' : ''} onClick={() => setView('assets')}>Structures &amp; assets</button>
        <button className={view === 'staff' ? 'active' : ''} onClick={() => setView('staff')}>Farm Team</button>
        <button className={view === 'fuel' ? 'active' : ''} onClick={() => setView('fuel')}>Fuel</button>
        <button className={view === 'bsf' ? 'active' : ''} onClick={() => setView('bsf')}>BSF Larvae</button>
        <button className={view === 'loans' ? 'active' : ''} onClick={() => setView('loans')}>Owner Loans</button>
        <button className={view === 'templates' ? 'active' : ''} onClick={() => setView('templates')}>Quick expenses</button>
        <button className={view === 'export' ? 'active' : ''} onClick={() => setView('export')}>Export</button>
      </div>

      {view === 'pl' && (<>
        <div className="grid grid-4">
          <StatCard title="Total Revenue" value={`GH₵ ${num(totalRevenue, 2)}`} tone="green" foot="poultry + pepper sales" />
          <StatCard title="Total Cost" value={`GH₵ ${num(totalCost, 2)}`} tone="rust" foot="inputs + running + structure share" />
          <StatCard title="Net Profit" value={`GH₵ ${num(netProfit, 2)}`} tone={netProfit >= 0 ? 'green' : 'rust'} foot={netProfit >= 0 ? 'farm is in profit' : 'farm below break-even'} />
          <StatCard title="Manure Recycled" value={manureBags ? `${num(manureBags, 1)} bags` : '—'} tone="green" foot="poultry litter to fields" />
        </div>

        <div className="grid grid-2" style={{ marginTop: 18 }}>
          <div className="panel">
            <div className="panel-head"><h3>Revenue vs cost by enterprise</h3></div>
            <div className="chart-card">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={enterpriseChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: '#423827' }} />
                  <YAxis tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                  <Bar dataKey="revenue" name="Revenue (GH₵)" fill="#7A9A66" barSize={18} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="cost" name="Cost (GH₵)" fill="#C15F41" barSize={18} radius={[3, 3, 0, 0]} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head"><h3>Enterprise breakdown</h3></div>
            <div style={{ padding: '4px 0 10px' }}>
              <div className="kv"><span className="k">Poultry revenue</span><span className="v">GH₵ {num(poultryRevenue, 2)}</span></div>
              <div className="kv"><span className="k">Poultry cost</span><span className="v">GH₵ {num(poultryCost, 2)}</span></div>
              <div className="kv">
                <span className="k">Poultry margin</span>
                <span className="v" style={{ color: poultryMargin >= 0 ? 'var(--green)' : 'var(--rust)' }}>GH₵ {num(poultryMargin, 2)}</span>
              </div>
              <div className="kv"><span className="k">Pepper revenue</span><span className="v">GH₵ {num(pepperRevenue, 2)}</span></div>
              <div className="kv"><span className="k">Pepper cost</span><span className="v">GH₵ {num(pepperCost, 2)}</span></div>
              <div className="kv">
                <span className="k">Pepper margin</span>
                <span className="v" style={{ color: pepperMargin >= 0 ? 'var(--green)' : 'var(--rust)' }}>GH₵ {num(pepperMargin, 2)}</span>
              </div>
              <div className="kv"><span className="k">Goat revenue</span><span className="v">GH₵ {num(goatRevenue, 2)}</span></div>
              <div className="kv"><span className="k">Goat cost</span><span className="v">GH₵ {num(goatCost, 2)}</span></div>
              <div className="kv">
                <span className="k">Goat margin</span>
                <span className="v" style={{ color: goatMargin >= 0 ? 'var(--green)' : 'var(--rust)' }}>GH₵ {num(goatMargin, 2)}</span>
              </div>
              <div className="kv"><span className="k">General costs</span><span className="v">GH₵ {num(generalCost, 2)}</span></div>
              <div className="kv">
                <span className="k">Net profit</span>
                <span className="v" style={{ color: netProfit >= 0 ? 'var(--green)' : 'var(--rust)', fontWeight: 600 }}>GH₵ {num(netProfit, 2)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="panel-head" style={{ margin: '22px 0 14px' }}>
          <h3 style={{ fontSize: 18 }}>Running expenses</h3>
          <button className="btn btn-gold" onClick={() => setModal('expense')}>+ Add expense</button>
        </div>

        {Object.keys(byCategory).length > 0 && (
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            {Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([cat, amt]) => (
              <StatCard key={cat} title={cat} value={`GH₵ ${num(amt, 2)}`} tone="rust" foot="spent to date" />
            ))}
          </div>
        )}

        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>Date</th><th>Category</th><th>Description</th><th>Assigned to</th><th>Amount</th><th></th></tr>
            </thead>
            <tbody>
              {sortedRunning.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{fmtDate(r.date)}</td>
                  <td>{r.category}</td>
                  <td>{r.description || '—'}</td>
                  <td>{labelFor(r)}</td>
                  <td className="mono">GH₵ {num(r.amount, 2)}</td>
                  <td>
                    <span style={{ display: 'flex', gap: 8 }}>
                      {!r.staffId && r.category !== 'Fuel' && (
                        <button className="link-btn" onClick={() => setModal(`expense:${r.id}`)}>Edit</button>
                      )}
                      {r.category === 'Fuel' && <span className="stat-foot" style={{ margin: 0 }}>edit in Fuel tab</span>}
                      <button className="link-btn rust" onClick={() => onDeleteExpense(r.id)}>Delete</button>
                    </span>
                  </td>
                </tr>
              ))}
              {sortedRunning.length === 0 && <tr><td colSpan={6} className="empty">No running expenses yet — add labour, transport, utilities and repairs for a true farm P&amp;L.</td></tr>}
            </tbody>
          </table>
        </div>

        <p className="stat-foot">
          Feed, litter, sprays and flock setup costs are pulled automatically from the poultry and
          pepper workspaces. Add here only what those don&apos;t already capture.
        </p>
      </>)}

      {view === 'assets' && (<>
        <div className="grid grid-4">
          <StatCard title="Total Invested" value={`GH₵ ${num(totalInvested, 2)}`} tone="gold" foot={`${capital.length} structure(s)`} />
          <StatCard title="Remaining Value" value={`GH₵ ${num(totalBookValue, 2)}`} tone="green" foot="life still left in them" />
          <StatCard title="Charged to Date" value={`GH₵ ${num(totalInvested - totalBookValue, 2)}`} tone="rust" foot="written off into margins" />
          <StatCard
            title="Yearly Charge"
            value={`GH₵ ${num(capital.reduce((s, e) => s + annualCharge(e), 0), 2)}`}
            foot="what structures cost per year"
          />
        </div>

        <div className="panel-head" style={{ margin: '22px 0 14px' }}>
          <h3 style={{ fontSize: 18 }}>Structures &amp; equipment</h3>
          <button className="btn btn-gold" onClick={() => setModal('expense')}>+ Add structure</button>
        </div>

        <AssetsTable capital={capital} labelFor={labelFor} onDelete={onDeleteExpense} />

        <p className="stat-foot">
          A net house or coop serves many seasons, so its cost is spread across its useful life rather
          than charged entirely to the season it was built. That keeps one big build from making an
          otherwise good season look like a loss.
        </p>
      </>)}

      {view === 'staff' && (
        <StaffPayrollTab
          staff={staff}
          payments={payments}
          labelFor={labelFor}
          onAddStaff={() => { setEditingStaff(null); setModal('staff'); }}
          onEditStaff={(s) => { setEditingStaff(s); setModal('staff'); }}
          onDeleteStaff={onDeleteStaff}
          onAddPayment={() => { setEditingPayment(null); setModal('payment'); }}
          onEditPayment={(p) => { setEditingPayment(p); setModal('payment'); }}
          onDeletePayment={onDeleteExpense}
        />
      )}

      {view === 'fuel' && (
        <FuelTab
          fuel={fuel}
          labelFor={labelFor}
          onAdd={() => { setEditingFuel(null); setModal('fuel'); }}
          onEdit={(f) => { setEditingFuel(f); setModal('fuel'); }}
          onDelete={onDeleteExpense}
        />
      )}

      {view === 'bsf' && (
        <BsfTab
          batches={data.bsf?.batches || []}
          onAdd={() => { setEditingBsfBatch(null); setModal('bsf'); }}
          onEdit={(b) => { setEditingBsfBatch(b); setModal('bsf'); }}
          onDelete={onDeleteBsfBatch}
        />
      )}

      {view === 'loans' && (
        <OwnerLoansTab
          loans={data.ownerLoans?.loans || []}
          repayments={data.ownerLoans?.repayments || []}
          labelFor={labelFor}
          onAdd={() => { setEditingOwnerLoan(null); setModal('loan'); }}
          onEdit={(l) => { setEditingOwnerLoan(l); setModal('loan'); }}
          onDelete={onDeleteOwnerLoan}
          onRepay={(loanId) => { setRepayingLoanId(loanId); setModal('repayment'); }}
          onDeleteRepayment={onDeleteLoanRepayment}
        />
      )}

      {view === 'templates' && (
        <ExpenseTemplatesView
          templates={data.expenseTemplates || []}
          onSave={onSaveExpenseTemplate}
          onDelete={onDeleteExpenseTemplate}
          onApply={onApplyExpenseTemplate}
        />
      )}

      {view === 'export' && <ExportCenterTab data={data} onNewInvoice={onNewInvoice} onDeleteInvoice={onDeleteInvoice} />}

      {(modal === 'expense' || (typeof modal === 'string' && modal.startsWith('expense:'))) && (
        <ExpenseForm
          entry={modal.startsWith('expense:') ? running.concat(capital).find((r) => r.id === modal.split(':')[1]) : null}
          fields={fields}
          flocks={flocks}
          onClose={() => setModal(null)}
          onSave={(e) => {
            if (modal.startsWith('expense:')) onUpdateExpense(e.id, e);
            else onAddExpense(e);
            setModal(null);
          }}
        />
      )}

      {modal === 'staff' && (
        <StaffForm
          entry={editingStaff}
          onClose={() => { setModal(null); setEditingStaff(null); }}
          onSave={(s) => { onSaveStaff(s); setModal(null); setEditingStaff(null); }}
        />
      )}

      {modal === 'payment' && (
        <PaymentForm
          entry={editingPayment}
          staff={staff}
          fields={fields}
          flocks={flocks}
          payments={payments}
          onClose={() => { setModal(null); setEditingPayment(null); }}
          onSave={(e) => {
            if (editingPayment) onUpdateExpense(e.id, e);
            else onAddExpense(e);
            setModal(null);
            setEditingPayment(null);
          }}
        />
      )}

      {modal === 'fuel' && (
        <FuelForm
          entry={editingFuel}
          fields={fields}
          flocks={flocks}
          onClose={() => { setModal(null); setEditingFuel(null); }}
          onSave={(e) => {
            if (editingFuel) onUpdateExpense(e.id, e);
            else onAddExpense(e);
            setModal(null);
            setEditingFuel(null);
          }}
        />
      )}
      {modal === 'bsf' && (
        <BsfBatchForm
          entry={editingBsfBatch}
          onClose={() => { setModal(null); setEditingBsfBatch(null); }}
          onSave={(e) => {
            if (editingBsfBatch) onUpdateBsfBatch(e.id, e);
            else onAddBsfBatch(e);
            setModal(null);
            setEditingBsfBatch(null);
          }}
        />
      )}
      {modal === 'loan' && (
        <OwnerLoanForm
          entry={editingOwnerLoan}
          fields={fields}
          flocks={flocks}
          onClose={() => { setModal(null); setEditingOwnerLoan(null); }}
          onSave={(e) => {
            if (editingOwnerLoan) onUpdateOwnerLoan(e.id, e);
            else onAddOwnerLoan(e);
            setModal(null);
            setEditingOwnerLoan(null);
          }}
        />
      )}
      {modal === 'repayment' && (
        <LoanRepaymentForm
          loan={(data.ownerLoans?.loans || []).find((l) => l.id === repayingLoanId)}
          repayments={data.ownerLoans?.repayments || []}
          onClose={() => { setModal(null); setRepayingLoanId(null); }}
          onSave={(e) => {
            onAddLoanRepayment(e);
            setModal(null);
            setRepayingLoanId(null);
          }}
        />
      )}
    </>
  );
}
