import { useState, useRef } from 'react';
import { fmtDate, num, todayISO } from './storage';
import { harvestRev, newId } from './cropHelpers';


/* ═══════════════════════════════════════════════════════════════
   PettyCostPanel — quick running / petty costs per farm section
   ─ Poultry and Goats are single buckets
   ─ Pepper is broken into individual fields — new fields auto-appear
   ─ pepperFields prop: array of { id, name } from data.pepper.fields
   ═══════════════════════════════════════════════════════════════ */
export function PettyCostPanel({ costs, fuelExpenses, pepperFields, onAdd, onDelete, onClose }) {
  // Build the dynamic FARMS list:
  // 🐔 Poultry | one entry per pepper field | 🐐 Goats
  const pepperEntries = (pepperFields || []).map((f, i) => ({
    key: `pepper__${f.id}`,
    label: `🌶️ ${f.name || `Field ${i + 1}`}`,
    color: '#7A9A66',
    isField: true,
    fieldId: f.id,
  }));
  const noPepperFields = pepperEntries.length === 0;
  const FARMS = [
    { key: 'poultry', label: '🐔 Poultry', color: '#D4A537' },
    ...(noPepperFields
      ? [{ key: 'pepper', label: '🌶️ Pepper', color: '#7A9A66' }]  // fallback if no fields yet
      : pepperEntries),
    { key: 'goat', label: '🐐 Goats', color: '#8fa8c8' },
  ];

  const [farm, setFarm] = useState('poultry');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [filterFarm, setFilterFarm] = useState('all');
  const inputRef = useRef(null);

  // If selected farm no longer exists (e.g. field deleted), reset to poultry
  const farmObj = FARMS.find((f) => f.key === farm) || FARMS[0];
  const safeFarm = farmObj.key;

  function handleAdd() {
    const amt = parseFloat(amount);
    if (!desc.trim() || isNaN(amt) || amt <= 0) return;
    onAdd({ farm: safeFarm, desc: desc.trim(), amount: amt, date });
    setDesc('');
    setAmount('');
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  // For filter: "all pepper fields" grouping
  const isPepperKey = (key) => key === 'pepper' || key.startsWith('pepper__');

  // Map fuel scope → panel farm key
  function fuelScopeToFarm(scope) {
    if (scope === 'poultry') return 'poultry';
    if (scope === 'pepper')  return noPepperFields ? 'pepper' : 'pepper'; // stays 'pepper' (matches isPepperKey)
    if (scope === 'goats')   return 'goat';
    return 'general'; // 'general' = whole-farm fuel
  }

  // Build normalised fuel rows for display (read-only)
  const fuelRows = (fuelExpenses || []).map((e) => ({
    id: e.id,
    farm: fuelScopeToFarm(e.scope),
    desc: `${e.fuelType || 'Fuel'} — ${e.equipment || ''}`.trim().replace(/—\s*$/, '').trim(),
    amount: Number(e.amount) || 0,
    date: e.date,
    _isFuel: true,   // flag: read-only, no delete, fuel badge
    liters: e.liters,
  }));

  // Merged list for totals (manual costs + fuel rows)
  const allCosts = [...(costs || []), ...fuelRows];

  const visible = allCosts
    .filter((c) => {
      if (filterFarm === 'all') return true;
      if (filterFarm === 'pepper_group') return isPepperKey(c.farm);
      if (filterFarm === 'general') return c.farm === 'general';
      return c.farm === filterFarm;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalAll    = allCosts.reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const pepperTotal = allCosts.filter((c) => isPepperKey(c.farm)).reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // Summary tiles: Poultry, Pepper (combined), Goats, Total
  const summaryTiles = [
    { key: 'poultry', label: '🐔 Poultry', color: '#D4A537',
      total: allCosts.filter((c) => c.farm === 'poultry').reduce((s, c) => s + (Number(c.amount) || 0), 0) },
    { key: 'pepper_group', label: '🌶️ Pepper', color: '#7A9A66', total: pepperTotal },
    { key: 'goat', label: '🐐 Goats', color: '#8fa8c8',
      total: allCosts.filter((c) => c.farm === 'goat').reduce((s, c) => s + (Number(c.amount) || 0), 0) },
    { key: 'all', label: '📊 Total', color: '#ccc', total: totalAll },
  ];

  // Resolve display label for a cost row (handles both old 'pepper' key and new 'pepper__fieldId')
  function costFarmLabel(c) {
    if (c.farm === 'general') return { label: '🏚️ General', color: '#aaa' };
    const f = FARMS.find((x) => x.key === c.farm);
    if (f) return { label: f.label, color: f.color };
    if (isPepperKey(c.farm)) return { label: '🌶️ Pepper', color: '#7A9A66' };
    return { label: c.farm, color: '#888' };
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1200,
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{
        background: '#1e1e1e', borderRadius: '16px 16px 0 0', width: '100%', maxWidth: 680,
        maxHeight: '92vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        boxShadow: '0 -8px 32px rgba(0,0,0,0.6)',
      }}>
        {/* Header */}
        <div style={{ padding: '16px 20px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#D4A537' }}>🧾 Running Costs</h2>
            <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', lineHeight: 1, padding: '2px 6px' }}>×</button>
          </div>
          <div style={{ fontSize: 12, color: '#777' }}>Petty / day-to-day expenses · Pepper costs are per field</div>
        </div>

        {/* Summary tiles */}
        <div style={{ display: 'flex', gap: 8, padding: '12px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0, overflowX: 'auto' }}>
          {summaryTiles.map((t) => (
            <div key={t.key} style={{
              flex: '1 1 110px', minWidth: 100, background: 'rgba(255,255,255,0.04)',
              border: `1px solid ${t.color}33`, borderRadius: 8, padding: '8px 12px', cursor: 'pointer',
              outline: filterFarm === t.key ? `1px solid ${t.color}88` : 'none',
            }} onClick={() => setFilterFarm(filterFarm === t.key ? 'all' : t.key)}>
              <div style={{ fontSize: 11, color: '#777', marginBottom: 2 }}>{t.label}</div>
              <div style={{ fontWeight: 700, fontSize: 15, color: t.color }}>GH₵ {num(t.total, 2)}</div>
            </div>
          ))}
        </div>

        {/* Scrollable body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>

          {/* Quick-add form */}
          <div style={{ background: 'rgba(212,165,55,0.07)', border: '1px solid rgba(212,165,55,0.2)', borderRadius: 10, padding: '14px 16px', marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#D4A537', marginBottom: 10 }}>+ Add expense</div>

            {/* Section picker — wrapping pill buttons */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
              {FARMS.map((f) => (
                <button key={f.key} onClick={() => setFarm(f.key)} style={{
                  padding: '5px 12px', borderRadius: 20,
                  border: `1px solid ${farm === f.key ? f.color : 'rgba(255,255,255,0.12)'}`,
                  background: farm === f.key ? `${f.color}22` : 'rgba(255,255,255,0.04)',
                  color: farm === f.key ? f.color : '#888', fontSize: 12, cursor: 'pointer',
                  fontWeight: farm === f.key ? 600 : 400,
                }}>{f.label}</button>
              ))}
            </div>

            {/* Date */}
            <div style={{ marginBottom: 10 }}>
              <label style={{ fontSize: 11, color: '#888', display: 'block', marginBottom: 4 }}>Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
                style={{ width: '100%', background: '#2a2a2a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 7, padding: '7px 10px', color: '#fff', fontSize: 13, boxSizing: 'border-box' }} />
            </div>

            {/* Description + Amount */}
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, color: '#888', display: 'block', marginBottom: 4 }}>What was bought / reason</label>
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="e.g. bought rope, fuel for pump…"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
                  style={{ width: '100%', background: '#2a2a2a', border: `1px solid ${farmObj.color}44`, borderRadius: 7, padding: '7px 10px', color: '#fff', fontSize: 13, boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ width: 120 }}>
                <label style={{ fontSize: 11, color: '#888', display: 'block', marginBottom: 4 }}>GH₵ Amount</label>
                <input
                  type="number" min="0" step="0.01" placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
                  style={{ width: '100%', background: '#2a2a2a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 7, padding: '7px 10px', color: '#fff', fontSize: 13, boxSizing: 'border-box' }}
                />
              </div>
              <button
                onClick={handleAdd}
                disabled={!desc.trim() || !(parseFloat(amount) > 0)}
                style={{
                  padding: '8px 18px', borderRadius: 7, border: 'none',
                  background: (!desc.trim() || !(parseFloat(amount) > 0)) ? '#333' : farmObj.color,
                  color: (!desc.trim() || !(parseFloat(amount) > 0)) ? '#555' : '#000',
                  fontWeight: 700, fontSize: 13, cursor: (!desc.trim() || !(parseFloat(amount) > 0)) ? 'default' : 'pointer',
                  whiteSpace: 'nowrap', height: 36,
                }}
              >Add</button>
            </div>
          </div>

          {/* Per-pepper-field breakdown (shown when any pepper costs exist) */}
          {pepperEntries.length > 1 && pepperTotal > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: '#7A9A66', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>🌶️ Pepper — by field</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {pepperEntries.map((f) => {
                  const fieldTotal = allCosts.filter((c) => c.farm === f.key).reduce((s, c) => s + (Number(c.amount) || 0), 0);
                  return (
                    <div key={f.key} style={{
                      background: 'rgba(122,154,102,0.08)', border: '1px solid rgba(122,154,102,0.2)',
                      borderRadius: 7, padding: '6px 12px', minWidth: 120,
                    }}>
                      <div style={{ fontSize: 11, color: '#7A9A66', marginBottom: 2 }}>{f.label}</div>
                      <div style={{ fontWeight: 700, color: '#a8c87a', fontSize: 14 }}>GH₵ {num(fieldTotal, 2)}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Fuel note — shown when fuel rows are present */}
          {fuelRows.length > 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              background: 'rgba(212,165,55,0.06)', border: '1px solid rgba(212,165,55,0.18)',
              borderRadius: 8, padding: '8px 12px', marginBottom: 14, fontSize: 12, color: '#aaa',
            }}>
              <span style={{ fontSize: 16 }}>⛽</span>
              <span>
                <strong style={{ color: '#D4A537' }}>{fuelRows.length} fuel {fuelRows.length === 1 ? 'entry' : 'entries'}</strong>
                {' '}pulled automatically from Fuel Tracker · GH₵ {num(fuelRows.reduce((s, r) => s + r.amount, 0), 2)} total
              </span>
            </div>
          )}

          {/* Cost list */}
          {visible.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#555', padding: '28px 0', fontSize: 14 }}>
              No expenses logged yet. Use the form above to add your first entry.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {visible.map((c) => {
                const { label, color } = costFarmLabel(c);
                return (
                  <div key={c.id} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    background: c._isFuel ? 'rgba(212,165,55,0.04)' : 'rgba(255,255,255,0.03)',
                    border: c._isFuel ? '1px solid rgba(212,165,55,0.18)' : '1px solid rgba(255,255,255,0.07)',
                    borderRadius: 8, padding: '9px 12px',
                  }}>
                    {/* Farm badge */}
                    <div style={{
                      fontSize: 10, fontWeight: 600, color,
                      background: `${color}18`, border: `1px solid ${color}33`,
                      borderRadius: 4, padding: '2px 6px', whiteSpace: 'nowrap', flexShrink: 0,
                    }}>{label}</div>
                    {/* Fuel badge */}
                    {c._isFuel && (
                      <div style={{
                        fontSize: 10, fontWeight: 600, color: '#D4A537',
                        background: 'rgba(212,165,55,0.12)', border: '1px solid rgba(212,165,55,0.3)',
                        borderRadius: 4, padding: '2px 6px', whiteSpace: 'nowrap', flexShrink: 0,
                      }}>⛽ Fuel</div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, color: c._isFuel ? '#c9a84c' : '#ddd', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.desc}
                        {c._isFuel && c.liters ? <span style={{ color: '#888', marginLeft: 6 }}>({c.liters}L)</span> : null}
                      </div>
                      <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>
                        {fmtDate(c.date)}
                        {c._isFuel && <span style={{ marginLeft: 6, color: '#555' }}>· from Fuel Tracker</span>}
                      </div>
                    </div>
                    <div style={{ fontWeight: 700, color: '#e07070', fontSize: 14, flexShrink: 0 }}>
                      − GH₵ {num(Number(c.amount), 2)}
                    </div>
                    {c._isFuel ? (
                      <div style={{ width: 28, flexShrink: 0 }} title="Edit in Fuel Tracker tab" />
                    ) : (
                      <button onClick={() => onDelete(c.id)} style={{
                        background: 'none', border: 'none', color: '#555', fontSize: 16, cursor: 'pointer', padding: '2px 4px', flexShrink: 0,
                      }} title="Delete">🗑</button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function BuyerPhonebook({ buyers, onSave, onDelete, onClose }) {
  const [editing, setEditing] = useState(null); // null | {} | existing buyer
  const CATS = ['Poultry', 'Pepper', 'Eggs', 'Goats', 'Other'];

  function blank() {
    return { id: newId(), name: '', phone: '', category: 'Poultry', notes: '' };
  }

  function submit(e) {
    e.preventDefault();
    if (!editing.name.trim()) return;
    onSave({ ...editing, name: editing.name.trim(), phone: editing.phone.trim() });
    setEditing(null);
  }

  const modal = {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
    display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    zIndex: 1200, padding: '0 0 env(safe-area-inset-bottom,0)',
  };
  const sheet = {
    background: 'var(--bg2,#1e1e1e)', borderRadius: '18px 18px 0 0',
    width: '100%', maxWidth: 520, maxHeight: '85vh', display: 'flex',
    flexDirection: 'column', boxShadow: '0 -4px 40px rgba(0,0,0,0.6)',
    border: '1px solid rgba(212,165,55,0.2)',
  };

  return (
    <div style={modal} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={sheet}>
        {/* header */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '16px 18px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <span style={{ fontSize: 20, marginRight: 8 }}>📒</span>
          <span style={{ fontWeight: 700, fontSize: 17, flex: 1, color: '#fff' }}>Buyer Phonebook</span>
          {!editing && (
            <button onClick={() => setEditing(blank())}
              style={{ background: 'var(--gold,#D4A537)', border: 'none', color: '#000', borderRadius: 8, padding: '6px 14px', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>
              + Add
            </button>
          )}
          <button onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', marginLeft: 10, lineHeight: 1 }}>✕</button>
        </div>

        <div style={{ overflowY: 'auto', flex: 1, padding: '12px 16px 20px' }}>
          {/* Add / Edit form */}
          {editing && (
            <form onSubmit={submit} style={{ background: 'rgba(212,165,55,0.06)', border: '1px solid rgba(212,165,55,0.2)', borderRadius: 12, padding: 14, marginBottom: 14 }}>
              <p style={{ margin: '0 0 10px', fontWeight: 700, color: '#D4A537', fontSize: 13 }}>
                {editing.id && buyers.find((b) => b.id === editing.id) ? 'Edit Buyer' : 'New Buyer'}
              </p>
              <div className="field">
                <label>Name *</label>
                <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Buyer's name" />
              </div>
              <div className="field">
                <label>Phone</label>
                <input value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} placeholder="0244 000 000" type="tel" />
              </div>
              <div className="field">
                <label>Buys</label>
                <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                  {CATS.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Notes</label>
                <input value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} placeholder="e.g. Prefers live birds, pays cash" />
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="submit" className="btn btn-gold" style={{ flex: 1 }}>Save</button>
                <button type="button" className="btn" onClick={() => setEditing(null)} style={{ flex: 1 }}>Cancel</button>
              </div>
            </form>
          )}

          {/* Buyer list */}
          {buyers.length === 0 && !editing ? (
            <p style={{ color: '#666', textAlign: 'center', padding: '32px 0', fontSize: 14 }}>
              No buyers saved yet. Tap + Add to record your first buyer.
            </p>
          ) : (
            buyers.map((b) => (
              <div key={b.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'rgba(212,165,55,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>👤</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: 700, color: '#fff', fontSize: 14 }}>{b.name}</p>
                  {b.phone && (
                    <a href={`tel:${b.phone}`} style={{ color: '#D4A537', fontSize: 12, textDecoration: 'none' }}>{b.phone}</a>
                  )}
                  <p style={{ margin: '2px 0 0', color: '#888', fontSize: 12 }}>
                    {b.category}{b.notes ? ` · ${b.notes}` : ''}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {b.phone && (
                    <a href={`https://wa.me/${b.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"
                      style={{ background: '#25D366', color: '#fff', border: 'none', borderRadius: 7, padding: '5px 9px', fontSize: 14, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>💬</a>
                  )}
                  <button onClick={() => setEditing({ ...b })}
                    style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#ccc', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', fontSize: 13 }}>✏️</button>
                  <button onClick={() => onDelete(b.id)}
                    style={{ background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', color: '#f87171', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', fontSize: 13 }}>🗑</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================= */
/* =================== DRUG / VACCINE STOCK ==================== */
/* ============================================================= */
export function DrugStockPanel({ items, onSave, onAdjust, onDelete, onClose }) {
  const [editing, setEditing] = useState(null);
  const [adjusting, setAdjusting] = useState(null); // { item, delta:'', note:'' }

  function blankItem() {
    return { id: newId(), name: '', category: 'Vaccine', quantityOnHand: '', unit: 'doses', reorderLevel: 5, expiryDate: '', notes: '', adjustments: [] };
  }

  function submitItem(e) {
    e.preventDefault();
    if (!editing.name.trim()) return;
    onSave({ ...editing, quantityOnHand: Number(editing.quantityOnHand) || 0, reorderLevel: Number(editing.reorderLevel) || 5 });
    setEditing(null);
  }

  function submitAdjust(e) {
    e.preventDefault();
    const delta = Number(adjusting.delta);
    if (!delta) return;
    onAdjust(adjusting.item.id, delta, adjusting.note);
    setAdjusting(null);
  }

  function expiryColor(date) {
    if (!date) return '#666';
    const days = Math.ceil((new Date(date) - new Date()) / 86400000);
    if (days < 0) return '#f87171';
    if (days <= 30) return '#fbbf24';
    return '#4ade80';
  }

  const CATS = ['Vaccine', 'Antibiotic', 'Vitamin', 'Dewormer', 'Disinfectant', 'Other'];
  const UNITS = ['doses', 'ml', 'tablets', 'g', 'kg', 'sachets', 'bottles'];

  const modal = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 1200 };
  const sheet = { background: 'var(--bg2,#1e1e1e)', borderRadius: '18px 18px 0 0', width: '100%', maxWidth: 520, maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 -4px 40px rgba(0,0,0,0.6)', border: '1px solid rgba(212,165,55,0.2)' };

  return (
    <div style={modal} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={sheet}>
        <div style={{ display: 'flex', alignItems: 'center', padding: '16px 18px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <span style={{ fontSize: 20, marginRight: 8 }}>💊</span>
          <span style={{ fontWeight: 700, fontSize: 17, flex: 1, color: '#fff' }}>Medicine & Vaccine Stock</span>
          {!editing && !adjusting && (
            <button onClick={() => setEditing(blankItem())}
              style={{ background: 'var(--gold,#D4A537)', border: 'none', color: '#000', borderRadius: 8, padding: '6px 14px', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>+ Add</button>
          )}
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', marginLeft: 10 }}>✕</button>
        </div>

        <div style={{ overflowY: 'auto', flex: 1, padding: '12px 16px 20px' }}>
          {/* Adjust form */}
          {adjusting && (
            <form onSubmit={submitAdjust} style={{ background: 'rgba(212,165,55,0.06)', border: '1px solid rgba(212,165,55,0.25)', borderRadius: 12, padding: 14, marginBottom: 14 }}>
              <p style={{ margin: '0 0 8px', fontWeight: 700, color: '#D4A537', fontSize: 13 }}>Adjust: {adjusting.item.name}</p>
              <p style={{ margin: '0 0 10px', color: '#aaa', fontSize: 12 }}>Current: {adjusting.item.quantityOnHand} {adjusting.item.unit}</p>
              <div className="field">
                <label>Amount (+ to add, - to use)</label>
                <input required type="number" value={adjusting.delta}
                  onChange={(e) => setAdjusting({ ...adjusting, delta: e.target.value })}
                  placeholder="e.g. -10 or +50" />
              </div>
              <div className="field">
                <label>Note</label>
                <input value={adjusting.note} onChange={(e) => setAdjusting({ ...adjusting, note: e.target.value })}
                  placeholder="e.g. Vaccinated batch A" />
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="submit" className="btn btn-gold" style={{ flex: 1 }}>Apply</button>
                <button type="button" className="btn" onClick={() => setAdjusting(null)} style={{ flex: 1 }}>Cancel</button>
              </div>
            </form>
          )}

          {/* Add/Edit form */}
          {editing && (
            <form onSubmit={submitItem} style={{ background: 'rgba(212,165,55,0.06)', border: '1px solid rgba(212,165,55,0.25)', borderRadius: 12, padding: 14, marginBottom: 14 }}>
              <p style={{ margin: '0 0 10px', fontWeight: 700, color: '#D4A537', fontSize: 13 }}>
                {items.find((x) => x.id === editing.id) ? 'Edit Item' : 'New Item'}
              </p>
              <div className="field"><label>Name *</label><input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Newcastle Vaccine" /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="field">
                  <label>Category</label>
                  <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                    {CATS.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Unit</label>
                  <select value={editing.unit} onChange={(e) => setEditing({ ...editing, unit: e.target.value })}>
                    {UNITS.map((u) => <option key={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="field"><label>Qty on hand</label><input type="number" min="0" value={editing.quantityOnHand} onChange={(e) => setEditing({ ...editing, quantityOnHand: e.target.value })} /></div>
                <div className="field"><label>Reorder at</label><input type="number" min="0" value={editing.reorderLevel} onChange={(e) => setEditing({ ...editing, reorderLevel: e.target.value })} /></div>
              </div>
              <div className="field"><label>Expiry date</label><input type="date" value={editing.expiryDate} onChange={(e) => setEditing({ ...editing, expiryDate: e.target.value })} /></div>
              <div className="field"><label>Notes</label><input value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} placeholder="Storage instructions, supplier…" /></div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="submit" className="btn btn-gold" style={{ flex: 1 }}>Save</button>
                <button type="button" className="btn" onClick={() => setEditing(null)} style={{ flex: 1 }}>Cancel</button>
              </div>
            </form>
          )}

          {/* Stock list */}
          {items.length === 0 && !editing ? (
            <p style={{ color: '#666', textAlign: 'center', padding: '32px 0', fontSize: 14 }}>No medicines or vaccines tracked yet.</p>
          ) : (
            items.map((item) => {
              const low = Number(item.quantityOnHand) <= Number(item.reorderLevel);
              const expired = item.expiryDate && new Date(item.expiryDate) < new Date();
              return (
                <div key={item.id} style={{ padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, color: '#fff', fontSize: 14 }}>{item.name}</span>
                        <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.08)', color: '#aaa', borderRadius: 4, padding: '1px 6px' }}>{item.category}</span>
                        {low && <span style={{ fontSize: 11, background: 'rgba(251,191,36,0.15)', color: '#fbbf24', borderRadius: 4, padding: '1px 6px' }}>⚠ Low stock</span>}
                        {expired && <span style={{ fontSize: 11, background: 'rgba(248,113,113,0.15)', color: '#f87171', borderRadius: 4, padding: '1px 6px' }}>Expired</span>}
                      </div>
                      <p style={{ margin: '3px 0 0', color: '#D4A537', fontWeight: 700, fontSize: 16 }}>
                        {num(item.quantityOnHand)} <span style={{ fontSize: 12, color: '#888', fontWeight: 400 }}>{item.unit}</span>
                      </p>
                      {item.expiryDate && (
                        <p style={{ margin: '2px 0 0', fontSize: 12, color: expiryColor(item.expiryDate) }}>
                          Expires: {fmtDate(item.expiryDate)}
                        </p>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button onClick={() => setAdjusting({ item, delta: '', note: '' })}
                        style={{ background: 'rgba(74,222,128,0.12)', border: '1px solid rgba(74,222,128,0.25)', color: '#4ade80', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', fontSize: 13 }}>±</button>
                      <button onClick={() => setEditing({ ...item })}
                        style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#ccc', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', fontSize: 13 }}>✏️</button>
                      <button onClick={() => onDelete(item.id)}
                        style={{ background: 'rgba(220,38,38,0.12)', border: '1px solid rgba(220,38,38,0.25)', color: '#f87171', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', fontSize: 13 }}>🗑</button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================= */
/* ═══════════════════════════════════════════════════════════════
   ProfitGoalTracker  —  per-farm × per-period profit targets
   ─ Period toggle: Month | Quarter | Year
   ─ Per-farm cards: Poultry / Pepper / Goats
   ─ Combined card at top aggregates all farms
   ─ Costs include feed, meds, spray, purchases + petty costs
   ─ Goals stored as { id, farm, period, target, notes }
   ═══════════════════════════════════════════════════════════════ */
export function RevenueGoalTracker({ goals, data, onSave, onDelete, onClose }) {
  const now = new Date();

  // ── Period helpers ────────────────────────────────────────────
  const PERIODS = [
    { key: 'month',   label: 'Month' },
    { key: 'quarter', label: 'Quarter' },
    { key: 'year',    label: 'Year' },
  ];
  const [period, setPeriod] = useState('month');
  const [editingFarm, setEditingFarm] = useState(null); // 'poultry'|'pepper'|'goat'|'combined'
  const [editingPeriod, setEditingPeriod] = useState('month');
  const [editTarget, setEditTarget] = useState('');
  const [editNotes, setEditNotes] = useState('');

  function periodRange(p) {
    const y = now.getFullYear();
    const m = now.getMonth(); // 0-based
    const q = Math.floor(m / 3); // 0-based quarter
    if (p === 'month') {
      const start = new Date(y, m, 1).toISOString().slice(0, 10);
      const end   = new Date(y, m + 1, 0).toISOString().slice(0, 10);
      return { start, end };
    }
    if (p === 'quarter') {
      const start = new Date(y, q * 3, 1).toISOString().slice(0, 10);
      const end   = new Date(y, q * 3 + 3, 0).toISOString().slice(0, 10);
      return { start, end };
    }
    // year
    return { start: `${y}-01-01`, end: `${y}-12-31` };
  }

  function periodLabel(p) {
    const y = now.getFullYear();
    const m = now.getMonth();
    const q = Math.floor(m / 3) + 1;
    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    if (p === 'month') return `${monthNames[m]} ${y}`;
    if (p === 'quarter') return `Q${q} ${y}`;
    return `${y}`;
  }

  const inRange = (date, p) => {
    const { start, end } = periodRange(p);
    return date >= start && date <= end;
  };

  // ── Petty cost helper ─────────────────────────────────────────
  // pettyCosts use keys: 'poultry', 'goat', 'pepper__<fieldId>'
  const pettyCostForFarm = (farmKey, p) => {
    const { start, end } = periodRange(p);
    return (data.pettyCosts || [])
      .filter((c) => {
        const d = c.date || '';
        if (d < start || d > end) return false;
        if (farmKey === 'poultry') return c.farm === 'poultry';
        if (farmKey === 'goat')    return c.farm === 'goat';
        if (farmKey === 'pepper')  return c.farm === 'pepper' || (c.farm || '').startsWith('pepper__');
        return false;
      })
      .reduce((s, c) => s + (Number(c.amount) || 0), 0);
  };

  // ── Actual figures per farm ───────────────────────────────────
  function poultryFigures(p) {
    const { start, end } = periodRange(p);
    const inP = (d) => d >= start && d <= end;
    const revenue = (data.sales || []).filter((s) => inP(s.date || '')).reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const feedCost = (data.feed || []).filter((r) => inP(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const medCost  = (data.meds || []).filter((r) => inP(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const litterCost = (data.litter || []).filter((r) => inP(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const expCost  = (data.expenses || []).filter((e) => e.scope === 'poultry' && inP(e.date || '')).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const pettyCost = pettyCostForFarm('poultry', p);
    const cost = feedCost + medCost + litterCost + expCost + pettyCost;
    return { revenue, cost, profit: revenue - cost, feedCost, medCost, pettyCost };
  }

  function pepperFigures(p) {
    const { start, end } = periodRange(p);
    const inP = (d) => d >= start && d <= end;
    const pp = data.pepper || {};
    const revenue = (pp.harvests || []).filter((h) => inP(h.date || '')).reduce((s, h) => s + harvestRev(h), 0);
    const sprayCost = (pp.sprays || []).filter((r) => inP(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const expCost   = (data.expenses || []).filter((e) => e.scope === 'pepper' && inP(e.date || '')).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const pettyCost = pettyCostForFarm('pepper', p);
    const cost = sprayCost + expCost + pettyCost;
    return { revenue, cost, profit: revenue - cost, sprayCost, pettyCost };
  }

  function goatFigures(p) {
    const { start, end } = periodRange(p);
    const inP = (d) => d >= start && d <= end;
    const g = data.goats || {};
    const revenue = (g.sales || []).filter((s) => inP(s.date || '')).reduce((s, r) => s + (Number(r.price) || 0), 0);
    const healthCost = (g.health || []).filter((r) => inP(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const purchaseCost = (g.animals || []).filter((a) => a.source === 'Purchased' && inP(a.dateIn || '')).reduce((s, a) => s + (Number(a.cost) || 0), 0);
    const expCost   = (data.expenses || []).filter((e) => e.scope === 'goats' && inP(e.date || '')).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const pettyCost = pettyCostForFarm('goat', p);
    const cost = healthCost + purchaseCost + expCost + pettyCost;
    return { revenue, cost, profit: revenue - cost, healthCost, purchaseCost, pettyCost };
  }

  // ── Goals lookup helpers ──────────────────────────────────────
  function getGoal(farm, p) {
    return (goals || []).find((g) => g.farm === farm && g.period === p) || null;
  }
  function goalTarget(farm, p) {
    return getGoal(farm, p)?.target || 0;
  }

  // ── Progress helpers ──────────────────────────────────────────
  function pct(profit, target) {
    if (!target) return null;
    return Math.min(150, Math.round((profit / target) * 100));
  }
  function barColor(p) {
    if (p === null) return '#444';
    if (p >= 100) return '#4ade80';
    if (p >= 60)  return '#D4A537';
    return '#f87171';
  }

  // ── Save / delete ─────────────────────────────────────────────
  function saveGoal(farm, p) {
    const amt = parseFloat(editTarget);
    if (isNaN(amt) || amt < 0) return;
    const existing = getGoal(farm, p);
    onSave({
      id: existing?.id || newId(),
      farm, period: p,
      target: amt,
      notes: editNotes.trim(),
    });
    setEditingFarm(null);
  }

  function openEdit(farm, p) {
    const g = getGoal(farm, p);
    setEditingFarm(farm);
    setEditingPeriod(p);
    setEditTarget(g?.target != null ? String(g.target) : '');
    setEditNotes(g?.notes || '');
  }

  // ── Farm config ───────────────────────────────────────────────
  const FARMS = [
    { key: 'poultry', label: '🐔 Poultry', color: '#D4A537', getFigs: poultryFigures },
    { key: 'pepper',  label: '🌶️ Pepper',  color: '#7A9A66', getFigs: pepperFigures },
    { key: 'goat',    label: '🐐 Goats',   color: '#8fa8c8', getFigs: goatFigures },
  ];

  // Current period figures for all farms
  const figures = {};
  FARMS.forEach((f) => { figures[f.key] = f.getFigs(period); });
  const combinedRevenue = FARMS.reduce((s, f) => s + figures[f.key].revenue, 0);
  const combinedCost    = FARMS.reduce((s, f) => s + figures[f.key].cost, 0);
  const combinedProfit  = combinedRevenue - combinedCost;
  const combinedTarget  = goalTarget('combined', period);
  const combinedPct     = pct(combinedProfit, combinedTarget);

  // ── Sub-component: progress bar ───────────────────────────────
  function ProgressBar({ profit, target, color }) {
    const p = pct(profit, target);
    const c = barColor(p);
    return (
      <div>
        <div style={{ background: 'rgba(255,255,255,0.07)', borderRadius: 6, height: 7, overflow: 'hidden', marginBottom: 4 }}>
          <div style={{ width: `${Math.max(0, Math.min(100, p ?? 0))}%`, height: '100%', background: c, borderRadius: 6, transition: 'width 0.4s' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
          <span style={{ color: c }}>{p !== null ? `${p}% of target` : 'No target set'}</span>
          {target > 0 && <span style={{ color: '#777' }}>GH₵ {num(profit, 2)} / {num(target, 2)}</span>}
        </div>
      </div>
    );
  }

  // ── Edit modal ────────────────────────────────────────────────
  function EditModal() {
    if (!editingFarm) return null;
    const farmObj = editingFarm === 'combined' ? { label: '🎯 Combined', color: '#D4A537' } : FARMS.find((f) => f.key === editingFarm);
    const existing = getGoal(editingFarm, editingPeriod);
    return (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 1300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
        onClick={(e) => { if (e.target === e.currentTarget) setEditingFarm(null); }}>
        <div style={{ background: '#222', borderRadius: 14, padding: 20, width: '100%', maxWidth: 360, border: `1px solid ${farmObj?.color || '#D4A537'}44` }}>
          <div style={{ fontWeight: 700, color: farmObj?.color || '#D4A537', fontSize: 15, marginBottom: 4 }}>
            {farmObj?.label} — {PERIODS.find((p) => p.key === editingPeriod)?.label} Target
          </div>
          <div style={{ fontSize: 12, color: '#666', marginBottom: 14 }}>{periodLabel(editingPeriod)}</div>

          <div className="field" style={{ marginBottom: 10 }}>
            <label>Profit target (GH₵)</label>
            <input type="number" min="0" step="0.01" placeholder="e.g. 5000"
              value={editTarget} onChange={(e) => setEditTarget(e.target.value)}
              autoFocus
              style={{ width: '100%', background: '#2a2a2a', border: `1px solid ${farmObj?.color || '#D4A537'}44`, borderRadius: 7, padding: '8px 10px', color: '#fff', fontSize: 14, boxSizing: 'border-box' }}
            />
          </div>
          <div className="field" style={{ marginBottom: 16 }}>
            <label>Notes (optional)</label>
            <input type="text" placeholder="e.g. After feed deductions"
              value={editNotes} onChange={(e) => setEditNotes(e.target.value)}
              style={{ width: '100%', background: '#2a2a2a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 7, padding: '8px 10px', color: '#fff', fontSize: 13, boxSizing: 'border-box' }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => saveGoal(editingFarm, editingPeriod)}
              disabled={!(parseFloat(editTarget) >= 0)}
              style={{ flex: 1, padding: '9px 0', borderRadius: 8, border: 'none', background: farmObj?.color || '#D4A537', color: '#000', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
              Save target
            </button>
            {existing && (
              <button onClick={() => { onDelete(existing.id); setEditingFarm(null); }}
                style={{ padding: '9px 14px', borderRadius: 8, border: '1px solid rgba(220,38,38,0.3)', background: 'rgba(220,38,38,0.1)', color: '#f87171', fontSize: 13, cursor: 'pointer' }}>
                Remove
              </button>
            )}
            <button onClick={() => setEditingFarm(null)}
              style={{ padding: '9px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', color: '#aaa', fontSize: 13, cursor: 'pointer' }}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <EditModal />
      <div style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1200,
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div style={{
          background: '#1e1e1e', borderRadius: '16px 16px 0 0', width: '100%', maxWidth: 680,
          maxHeight: '93vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
          boxShadow: '0 -8px 32px rgba(0,0,0,0.6)',
        }}>
          {/* ── Header ── */}
          <div style={{ padding: '16px 20px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#D4A537' }}>🎯 Profit Goals</h2>
              <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', padding: '2px 6px' }}>×</button>
            </div>
            <div style={{ fontSize: 12, color: '#777', marginTop: 2 }}>
              Revenue − costs (feed · meds · spray · running expenses)
            </div>
          </div>

          {/* ── Period toggle ── */}
          <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
            {PERIODS.map((p) => (
              <button key={p.key} onClick={() => setPeriod(p.key)} style={{
                flex: 1, padding: '10px 4px', border: 'none', cursor: 'pointer',
                background: period === p.key ? 'rgba(212,165,55,0.1)' : 'transparent',
                borderBottom: period === p.key ? '2px solid #D4A537' : '2px solid transparent',
                color: period === p.key ? '#D4A537' : '#666',
                fontWeight: period === p.key ? 700 : 400, fontSize: 13,
              }}>
                {p.label}
                <span style={{ display: 'block', fontSize: 10, color: period === p.key ? '#D4A537aa' : '#444', fontWeight: 400, marginTop: 1 }}>
                  {periodLabel(p.key)}
                </span>
              </button>
            ))}
          </div>

          {/* ── Scrollable body ── */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 24px' }}>

            {/* ── Combined card ── */}
            <div style={{
              background: 'rgba(212,165,55,0.07)', border: '1px solid rgba(212,165,55,0.25)',
              borderRadius: 12, padding: '14px 16px', marginBottom: 14,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div>
                  <div style={{ fontWeight: 700, color: '#D4A537', fontSize: 15 }}>🎯 All Farms Combined</div>
                  <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>{periodLabel(period)}</div>
                </div>
                <button onClick={() => openEdit('combined', period)} style={{
                  background: 'rgba(212,165,55,0.15)', border: '1px solid rgba(212,165,55,0.3)',
                  color: '#D4A537', borderRadius: 7, padding: '5px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 600,
                }}>
                  {combinedTarget > 0 ? '✏️ Edit target' : '+ Set target'}
                </button>
              </div>

              {/* 3-column stat row */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
                {[
                  { label: 'Revenue', value: combinedRevenue, color: '#4ade80' },
                  { label: 'Total Costs', value: combinedCost, color: '#f87171' },
                  { label: 'Profit', value: combinedProfit, color: combinedProfit >= 0 ? '#4ade80' : '#f87171' },
                ].map((s) => (
                  <div key={s.label} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '8px 10px', textAlign: 'center' }}>
                    <div style={{ fontSize: 10, color: '#777', marginBottom: 3 }}>{s.label}</div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: s.color }}>GH₵ {num(s.value, 2)}</div>
                  </div>
                ))}
              </div>

              <ProgressBar profit={combinedProfit} target={combinedTarget} />
              {combinedTarget > 0 && (
                <div style={{ fontSize: 11, color: '#666', marginTop: 6 }}>
                  Target: GH₵ {num(combinedTarget, 2)} · Remaining: GH₵ {num(Math.max(0, combinedTarget - combinedProfit), 2)}
                </div>
              )}
            </div>

            {/* ── Per-farm cards ── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {FARMS.map((farm) => {
                const figs = figures[farm.key];
                const target = goalTarget(farm.key, period);
                const p = pct(figs.profit, target);
                return (
                  <div key={farm.key} style={{
                    background: 'rgba(255,255,255,0.03)', border: `1px solid ${farm.color}22`,
                    borderRadius: 12, padding: '14px 16px',
                    borderLeft: `3px solid ${farm.color}`,
                  }}>
                    {/* Farm header */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                      <div>
                        <div style={{ fontWeight: 700, color: farm.color, fontSize: 14 }}>{farm.label}</div>
                        <div style={{ fontSize: 11, color: '#555', marginTop: 1 }}>{periodLabel(period)}</div>
                      </div>
                      <button onClick={() => openEdit(farm.key, period)} style={{
                        background: `${farm.color}18`, border: `1px solid ${farm.color}33`,
                        color: farm.color, borderRadius: 7, padding: '5px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 600,
                      }}>
                        {target > 0 ? '✏️ Edit' : '+ Target'}
                      </button>
                    </div>

                    {/* Stat row */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 10 }}>
                      {[
                        { label: 'Revenue', value: figs.revenue, color: '#4ade80' },
                        { label: 'Costs', value: figs.cost, color: '#f87171' },
                        { label: 'Profit', value: figs.profit, color: figs.profit >= 0 ? '#4ade80' : '#f87171' },
                      ].map((s) => (
                        <div key={s.label} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 7, padding: '7px 8px', textAlign: 'center' }}>
                          <div style={{ fontSize: 10, color: '#666', marginBottom: 2 }}>{s.label}</div>
                          <div style={{ fontWeight: 700, fontSize: 13, color: s.color }}>GH₵ {num(s.value, 2)}</div>
                        </div>
                      ))}
                    </div>

                    {/* Cost breakdown (collapsible via hover — just show inline small) */}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                      {farm.key === 'poultry' && [
                        { label: 'Feed', val: figs.feedCost },
                        { label: 'Meds', val: figs.medCost },
                        { label: 'Running', val: figs.pettyCost },
                      ].filter((x) => x.val > 0).map((x) => (
                        <span key={x.label} style={{ fontSize: 10, color: '#888', background: 'rgba(255,255,255,0.05)', borderRadius: 4, padding: '2px 7px' }}>
                          {x.label}: GH₵ {num(x.val, 2)}
                        </span>
                      ))}
                      {farm.key === 'pepper' && [
                        { label: 'Spray', val: figs.sprayCost },
                        { label: 'Running', val: figs.pettyCost },
                      ].filter((x) => x.val > 0).map((x) => (
                        <span key={x.label} style={{ fontSize: 10, color: '#888', background: 'rgba(255,255,255,0.05)', borderRadius: 4, padding: '2px 7px' }}>
                          {x.label}: GH₵ {num(x.val, 2)}
                        </span>
                      ))}
                      {farm.key === 'goat' && [
                        { label: 'Purchases', val: figs.purchaseCost },
                        { label: 'Health', val: figs.healthCost },
                        { label: 'Running', val: figs.pettyCost },
                      ].filter((x) => x.val > 0).map((x) => (
                        <span key={x.label} style={{ fontSize: 10, color: '#888', background: 'rgba(255,255,255,0.05)', borderRadius: 4, padding: '2px 7px' }}>
                          {x.label}: GH₵ {num(x.val, 2)}
                        </span>
                      ))}
                    </div>

                    {/* Progress bar */}
                    <ProgressBar profit={figs.profit} target={target} />

                    {/* Notes */}
                    {getGoal(farm.key, period)?.notes && (
                      <div style={{ fontSize: 11, color: '#666', marginTop: 6 }}>📝 {getGoal(farm.key, period).notes}</div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* ── All-period targets summary ── */}
            <div style={{ marginTop: 20, padding: '14px 16px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12 }}>
              <div style={{ fontSize: 12, color: '#777', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>All targets at a glance</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                <div style={{ fontSize: 10, color: '#555', padding: '4px 6px', fontWeight: 700 }}></div>
                {PERIODS.map((p) => <div key={p.key} style={{ fontSize: 10, color: '#D4A537', padding: '4px 6px', fontWeight: 700, textAlign: 'center' }}>{p.label}</div>)}
              </div>
              {[{ key: 'combined', label: '🎯 Combined' }, ...FARMS.map((f) => ({ key: f.key, label: f.label }))].map((row, i) => (
                <div key={row.key} style={{
                  display: 'grid', gridTemplateColumns: '1fr repeat(3, 1fr)',
                  background: i % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'transparent',
                  borderRadius: 6,
                }}>
                  <div style={{ fontSize: 12, color: '#aaa', padding: '6px 6px', fontWeight: 600 }}>{row.label}</div>
                  {PERIODS.map((p) => {
                    const t = goalTarget(row.key, p.key);
                    return (
                      <div key={p.key} onClick={() => openEdit(row.key, p.key)}
                        style={{ fontSize: 11, color: t > 0 ? '#D4A537' : '#444', padding: '6px 4px', textAlign: 'center', cursor: 'pointer', borderRadius: 4 }}
                        title={`Edit ${row.label} ${p.label} target`}>
                        {t > 0 ? `GH₵ ${num(t, 0)}` : '—'}
                      </div>
                    );
                  })}
                </div>
              ))}
              <div style={{ fontSize: 10, color: '#555', marginTop: 8 }}>Tap any cell to set or edit that target.</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ============================================================= */
/* ================ EXPENSE TEMPLATES VIEW ==================== */
/* ============================================================= */
export function ExpenseTemplatesView({ templates, onSave, onDelete, onApply }) {
  const [editing, setEditing] = useState(null);
  const CATS = ['Feed', 'Medicine', 'Fuel', 'Labour', 'Utilities', 'Maintenance', 'Supplies', 'Other'];
  const SCOPES = ['whole farm', 'poultry', 'pepper', 'goats'];

  function blank() {
    return { id: newId(), name: '', category: 'Feed', description: '', amount: '', scope: 'whole farm', notes: '' };
  }

  function submit(e) {
    e.preventDefault();
    if (!editing.name.trim() || !editing.amount) return;
    onSave({ ...editing, amount: Number(editing.amount) });
    setEditing(null);
  }

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div>
          <p className="section-title" style={{ margin: 0 }}>Quick Expense Templates</p>
          <p className="stat-foot" style={{ margin: '4px 0 0' }}>Save recurring expenses so you can log them in one tap — no need to re-enter the details each time.</p>
        </div>
        {!editing && (
          <button className="btn btn-gold" onClick={() => setEditing(blank())} style={{ flexShrink: 0 }}>+ Template</button>
        )}
      </div>

      {editing && (
        <form onSubmit={submit} className="panel" style={{ padding: 16, marginBottom: 18 }}>
          <p style={{ margin: '0 0 12px', fontWeight: 700, color: '#D4A537', fontSize: 14 }}>
            {templates.find((t) => t.id === editing.id) ? 'Edit Template' : 'New Template'}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field" style={{ gridColumn: '1/-1' }}>
              <label>Template name *</label>
              <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Weekly feed top-up" />
            </div>
            <div className="field">
              <label>Category</label>
              <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                {CATS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Charge to</label>
              <select value={editing.scope} onChange={(e) => setEditing({ ...editing, scope: e.target.value })}>
                {SCOPES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="field" style={{ gridColumn: '1/-1' }}>
              <label>Description</label>
              <input value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="What it covers" />
            </div>
            <div className="field">
              <label>Amount (GH₵) *</label>
              <input required type="number" min="0" step="0.01" value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: e.target.value })} />
            </div>
            <div className="field">
              <label>Notes</label>
              <input value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} placeholder="Optional" />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button type="submit" className="btn btn-gold" style={{ flex: 1 }}>Save template</button>
            <button type="button" className="btn" onClick={() => setEditing(null)} style={{ flex: 1 }}>Cancel</button>
          </div>
        </form>
      )}

      {templates.length === 0 && !editing ? (
        <div className="panel" style={{ padding: '32px 20px', textAlign: 'center' }}>
          <p style={{ color: '#666', margin: 0, fontSize: 14 }}>No templates yet. Create one for any expense you log regularly.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {templates.map((tpl) => (
            <div key={tpl.id} className="panel" style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 700, color: '#fff', fontSize: 14 }}>{tpl.name}</p>
                <p style={{ margin: '2px 0 0', color: '#888', fontSize: 12 }}>
                  {tpl.category} · {tpl.scope} · GH₵ {num(tpl.amount, 2)}
                  {tpl.description ? ` — ${tpl.description}` : ''}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button
                  onClick={() => onApply(tpl.id)}
                  style={{ background: 'rgba(74,222,128,0.12)', border: '1px solid rgba(74,222,128,0.3)', color: '#4ade80', borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>
                  + Log
                </button>
                <button onClick={() => setEditing({ ...tpl })}
                  style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#ccc', borderRadius: 7, padding: '6px 10px', cursor: 'pointer', fontSize: 13 }}>✏️</button>
                <button onClick={() => onDelete(tpl.id)}
                  style={{ background: 'rgba(220,38,38,0.12)', border: '1px solid rgba(220,38,38,0.25)', color: '#f87171', borderRadius: 7, padding: '6px 10px', cursor: 'pointer', fontSize: 13 }}>🗑</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
