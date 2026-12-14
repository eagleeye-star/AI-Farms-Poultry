import { useState, useMemo } from 'react';
import { Field, Modal, StatCard, useToastConfirm } from './common';
import { INGREDIENTS, LITTER_ACTIONS, LITTER_CHANGE_DAYS, LITTER_CONDITIONS, LITTER_MATERIALS, RATION_TARGETS } from './eggLedger';
import { fmtDate, num, todayISO } from './storage';
import { newId } from './cropHelpers';


/* ============================================================= */
/* ==================== LITTER & MANURE ======================== */
/* ============================================================= */

export function LitterTab({ rows, daysSinceChange, condition, due, manureHarvested, litterCost, onAdd, onEdit, onDelete }) {
  const { askConfirm } = useToastConfirm();
  const conditionTone = condition === 'Wet' || condition === 'Caked' ? 'rust' : condition === 'Damp' ? 'gold' : 'green';
  const toManure = rows.filter((r) => r.action === 'Removed to field');
  const byField = {};
  toManure.forEach((r) => {
    const key = r.toField || 'Unassigned';
    byField[key] = (byField[key] || 0) + (Number(r.quantity) || 0);
  });
  // Batches marked "Stored / composting" haven't gone to a field yet —
  // surface them so it's obvious there's manure waiting to be assigned.
  const awaitingField = toManure.filter((r) => r.toField === 'Stored / composting' || !r.toField);
  const awaitingBags = awaitingField.reduce((s, r) => s + (Number(r.quantity) || 0), 0);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Litter &amp; Manure</h3>
        <button className="btn btn-gold" onClick={onAdd}>+ Log litter</button>
      </div>

      <div className="grid grid-4">
        <StatCard
          title="Litter Age"
          value={daysSinceChange != null ? `${daysSinceChange} days` : '—'}
          tone={due ? 'rust' : daysSinceChange != null ? 'green' : undefined}
          foot={due ? `change overdue (${LITTER_CHANGE_DAYS}d guide)` : `guide: change by ${LITTER_CHANGE_DAYS} days`}
        />
        <StatCard
          title="Condition"
          value={condition || '—'}
          tone={condition ? conditionTone : undefined}
          foot={condition === 'Wet' || condition === 'Caked' ? 'ammonia / footpad risk' : 'last logged condition'}
        />
        <StatCard title="Manure to Fields" value={manureHarvested ? `${num(manureHarvested, 1)} bags` : '—'} tone="green" foot="cleared litter used as manure" />
        <StatCard title="Litter Cost" value={`GH₵ ${num(litterCost, 2)}`} tone="rust" foot="counts toward flock cost" />
      </div>

      {(condition === 'Wet' || condition === 'Caked') && (
        <div className="stale-banner" style={{ marginTop: 16 }}>
          ⚠ <span>
            Litter last logged as <strong>{condition.toLowerCase()}</strong>. Wet or caked litter drives ammonia,
            footpad burn and coccidiosis — turn it, top up with dry material, and check for leaking drinkers.
          </span>
        </div>
      )}

      {awaitingBags > 0 && (
        <div className="stale-banner" style={{ marginTop: 16, borderColor: 'rgba(122, 154, 102, 0.4)' }}>
          🌱 <span>
            <strong>{num(awaitingBags, 1)} bag(s)</strong> across {awaitingField.length} batch{awaitingField.length === 1 ? '' : 'es'} of
            cleared litter {awaitingField.length === 1 ? 'is' : 'are'} not yet assigned to a field:
            {' '}{awaitingField.map((r, i) => (
              <span key={r.id}>
                {i > 0 ? ', ' : ' '}
                <strong>{r.batchLabel || `${num(r.quantity, 1)} bags, ${fmtDate(r.date)}`}</strong>
              </span>
            ))}. Find one below and hit <strong>Edit</strong> to set its field.
          </span>
        </div>
      )}

      {Object.keys(byField).length > 0 && (
        <>
          <p className="section-title">Manure sent to fields</p>
          <div className="grid grid-4">
            {Object.entries(byField).map(([field, qty]) => (
              <StatCard key={field} title={field} value={`${num(qty, 1)} bags`} tone="green" foot="manure applied" />
            ))}
          </div>
        </>
      )}

      <p className="section-title">Litter records</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Action</th><th>Batch</th><th>Material</th><th>Qty (bags)</th><th>Condition</th><th>Cost</th><th>To field</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td>{r.action === 'Removed to field'
                  ? <span className="tag green">{r.action}</span>
                  : r.action}
                </td>
                <td>{r.batchLabel || '—'}</td>
                <td>{r.material || '—'}</td>
                <td className="mono">{r.quantity != null ? num(r.quantity, 1) : '—'}</td>
                <td>{r.condition ? <span className={`tag ${r.condition === 'Wet' || r.condition === 'Caked' ? 'rust' : r.condition === 'Damp' ? 'gold' : 'green'}`}>{r.condition}</span> : '—'}</td>
                <td className="mono">{r.cost != null ? `GH₵ ${num(r.cost, 2)}` : '—'}</td>
                <td>
                  {r.action === 'Removed to field' && (r.toField === 'Stored / composting' || !r.toField)
                    ? <span className="tag gold">Awaiting field</span>
                    : (r.toField || '—')}
                </td>
                <td className="notes">{r.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onEdit(r)}>Edit</button>
                    {onDelete && (
                      <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this litter record?')) onDelete(r.id); }}>Delete</button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={10} className="empty">No litter logged yet — record the material laid, top-ups, condition checks, and manure cleared to your fields.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">
        Log a condition check whenever you walk the house. Dry litter keeps ammonia down and coccidiosis
        pressure low; caked or wet litter is the early warning that something needs fixing.
      </p>
    </>
  );
}

export function LitterForm({ entry, fields, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    date: entry?.date || todayISO(),
    action: entry?.action || 'Top-up',
    material: entry?.material || 'Sawdust',
    quantity: entry?.quantity ?? '',
    condition: entry?.condition || 'Dry',
    cost: entry?.cost ?? '',
    toField: entry?.toField || '',
    batchLabel: entry?.batchLabel || '',
    notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const isManure = f.action === 'Removed to field';
  function submit() {
    if (!f.date) return;
    onSave({
      id: entry?.id || newId(), date: f.date, action: f.action,
      material: isManure ? (f.material || null) : f.material,
      quantity: f.quantity === '' ? null : Number(f.quantity),
      condition: isManure ? null : f.condition,
      cost: f.cost === '' ? null : Number(f.cost),
      toField: isManure ? (f.toField || null) : null,
      batchLabel: isManure ? (f.batchLabel || null) : null,
      notes: f.notes || null,
    });
  }
  return (
    <Modal
      title={isEdit ? 'Edit litter record' : 'Log litter'}
      sub={isEdit && isManure
        ? 'Assign this batch to a field now that you know where it\'s going, or update anything else.'
        : (isManure ? 'Cleared litter going to the fields as manure.' : 'Litter laid, topped up, turned, or checked.')}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Action">
          <select value={f.action} onChange={set('action')}>
            {LITTER_ACTIONS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </Field>
        <Field label="Material">
          <select value={f.material} onChange={set('material')}>
            {LITTER_MATERIALS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Quantity (bags)"><input type="number" step="0.5" value={f.quantity} onChange={set('quantity')} /></Field>
        {isManure ? (
          <>
            <Field label="Batch label">
              <input
                value={f.batchLabel} onChange={set('batchLabel')}
                placeholder="e.g. Broiler coop, 1 Aug clean-out"
              />
            </Field>
            <Field label="To field">
              <select value={f.toField} onChange={set('toField')}>
                <option value="">— choose field —</option>
                {fields.map((fl) => <option key={fl.id} value={fl.name}>{fl.name}</option>)}
                <option value="Stored / composting">Stored / composting</option>
              </select>
            </Field>
          </>
        ) : (
          <Field label="Condition">
            <select value={f.condition} onChange={set('condition')}>
              {LITTER_CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        )}
        <Field label="Cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} placeholder={isManure ? 'cartage, optional' : 'sawdust purchase'} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {isManure && (
        <p className="stat-foot" style={{ marginTop: 4 }}>
          Compost or age poultry manure before applying near young plants — fresh litter is high in
          ammonia and can scorch roots.
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : 'Save'}</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ================= FEED MIX / RATION CALCULATOR ============== */
/* ============================================================= */

function starterMix(flockType) {
  // Sensible opening blend per 100 kg — the farmer tunes from here.
  // Both land inside their target protein/calcium/energy bands.
  if (flockType === 'broiler') {
    return { maize: 63, bran: 1, broilerconc: 28, soya: 5, oil: 2, salt: 1 };
  }
  return { maize: 58, bran: 8, layerconc: 30, oyster: 3, salt: 1 };
}

export function FeedMixTab({ recipes, flock, onSave, onDelete }) {
  const [target, setTarget] = useState(flock.type === 'broiler' ? 'broiler_finisher' : 'layer');
  const [batchKg, setBatchKg] = useState(100);
  const [parts, setParts] = useState(() => starterMix(flock.type));
  const [prices, setPrices] = useState(() => {
    const p = {};
    INGREDIENTS.forEach((i) => { p[i.id] = i.defaultPrice; });
    return p;
  });
  const [bagPrice, setBagPrice] = useState(400);   // what a 50kg bag of compound feed costs
  const [recipeName, setRecipeName] = useState('');

  const used = INGREDIENTS.filter((i) => Number(parts[i.id]) > 0);
  const totalParts = used.reduce((s, i) => s + Number(parts[i.id] || 0), 0);

  // Weighted nutrient values across the blend.
  const calc = useMemo(() => {
    if (!totalParts) return null;
    let protein = 0, calcium = 0, energy = 0, cost = 0;
    used.forEach((i) => {
      const share = Number(parts[i.id]) / totalParts;
      protein += i.protein * share;
      calcium += i.calcium * share;
      energy += i.energy * share;
      cost += (Number(prices[i.id]) || 0) * share;
    });
    return { protein, calcium, energy, costPerKg: cost };
  }, [parts, prices, totalParts, used]);

  const t = RATION_TARGETS[target];
  const inRange = (v, [lo, hi]) => v >= lo && v <= hi;
  const tone = (v, range) => (inRange(v, range) ? 'green' : 'rust');

  const bagCostPerKg = Number(bagPrice) / 50;
  const savingPerKg = calc ? bagCostPerKg - calc.costPerKg : null;
  const batchCost = calc ? calc.costPerKg * Number(batchKg || 0) : null;
  const batchSaving = savingPerKg != null ? savingPerKg * Number(batchKg || 0) : null;

  const scale = totalParts ? Number(batchKg || 0) / totalParts : 0;

  function setPart(id, v) { setParts({ ...parts, [id]: v }); }
  function setPrice(id, v) { setPrices({ ...prices, [id]: v }); }

  function saveThis() {
    if (!recipeName.trim() || !calc) return;
    onSave({
      id: newId(), name: recipeName.trim(), target, batchKg: Number(batchKg),
      parts: { ...parts }, prices: { ...prices },
      protein: calc.protein, calcium: calc.calcium, energy: calc.energy,
      costPerKg: calc.costPerKg, savedOn: todayISO(), flockId: flock.id,
    });
    setRecipeName('');
  }

  function loadRecipe(r) {
    setTarget(r.target); setBatchKg(r.batchKg); setParts(r.parts); setPrices(r.prices);
  }

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Feed Mix Calculator</h3>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select value={target} onChange={(e) => setTarget(e.target.value)} className="inline-select">
            {Object.entries(RATION_TARGETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <button className="btn" onClick={() => setParts(starterMix(flock.type))}>Reset blend</button>
        </div>
      </div>

      <div className="grid grid-4">
        <StatCard
          title="Protein"
          value={calc ? `${num(calc.protein, 1)}%` : '—'}
          tone={calc ? tone(calc.protein, t.protein) : undefined}
          foot={`target ${t.protein[0]}–${t.protein[1]}%`}
        />
        <StatCard
          title="Calcium"
          value={calc ? `${num(calc.calcium, 2)}%` : '—'}
          tone={calc ? tone(calc.calcium, t.calcium) : undefined}
          foot={`target ${t.calcium[0]}–${t.calcium[1]}%`}
        />
        <StatCard
          title="Energy (ME)"
          value={calc ? `${num(calc.energy)} Kcal` : '—'}
          tone={calc ? tone(calc.energy, t.energy) : undefined}
          foot={`target ${t.energy[0]}–${t.energy[1]}`}
        />
        <StatCard
          title="Your Cost / kg"
          value={calc ? `GH₵ ${num(calc.costPerKg, 2)}` : '—'}
          tone={savingPerKg > 0 ? 'green' : 'rust'}
          foot={savingPerKg != null ? `bagged feed: GH₵ ${num(bagCostPerKg, 2)}/kg` : ''}
        />
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <div className="panel-head"><h3>What you save</h3></div>
        <div className="mix-compare">
          <div className="field" style={{ maxWidth: 220 }}>
            <label>Bagged feed price (GH₵ / 50kg bag)</label>
            <input type="number" value={bagPrice} onChange={(e) => setBagPrice(e.target.value)} />
          </div>
          <div className="field" style={{ maxWidth: 180 }}>
            <label>Batch size (kg)</label>
            <input type="number" value={batchKg} onChange={(e) => setBatchKg(e.target.value)} />
          </div>
          <div className="mix-saving">
            {savingPerKg != null && (
              savingPerKg > 0 ? (
                <>
                  <div className="stat-value green">GH₵ {num(batchSaving, 2)}</div>
                  <p className="stat-foot">
                    saved on a {num(batchKg)} kg batch (GH₵ {num(savingPerKg, 2)}/kg cheaper).
                    Batch costs you GH₵ {num(batchCost, 2)}.
                  </p>
                </>
              ) : (
                <>
                  <div className="stat-value rust">GH₵ {num(Math.abs(batchSaving), 2)} more</div>
                  <p className="stat-foot">
                    Mixing is costing more than bagged feed right now — usually means maize prices are high.
                  </p>
                </>
              )
            )}
          </div>
        </div>
      </div>

      <p className="section-title">Blend &amp; ingredient prices</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Ingredient</th><th>Parts (per 100)</th><th>Price GH₵/kg</th><th>Weigh out</th><th>Protein %</th><th>Calcium %</th><th>Cost in batch</th></tr>
          </thead>
          <tbody>
            {INGREDIENTS.map((i) => {
              const p = Number(parts[i.id]) || 0;
              const kg = p * scale;
              return (
                <tr key={i.id}>
                  <td>{i.name}</td>
                  <td>
                    <input
                      className="mini-input" type="number" step="0.5" value={parts[i.id] ?? ''}
                      onChange={(e) => setPart(i.id, e.target.value)} placeholder="0"
                    />
                  </td>
                  <td>
                    <input
                      className="mini-input" type="number" step="0.1" value={prices[i.id] ?? ''}
                      onChange={(e) => setPrice(i.id, e.target.value)}
                    />
                  </td>
                  <td className="mono">{p > 0 ? `${num(kg, 1)} kg` : '—'}</td>
                  <td className="mono">{num(i.protein, 1)}</td>
                  <td className="mono">{num(i.calcium, 2)}</td>
                  <td className="mono">{p > 0 ? `GH₵ ${num(kg * (Number(prices[i.id]) || 0), 2)}` : '—'}</td>
                </tr>
              );
            })}
            <tr>
              <td><strong>Total</strong></td>
              <td className="mono"><strong>{num(totalParts, 1)}</strong></td>
              <td></td>
              <td className="mono"><strong>{num(Number(batchKg) || 0, 1)} kg</strong></td>
              <td colSpan={2}></td>
              <td className="mono"><strong>{batchCost != null ? `GH₵ ${num(batchCost, 2)}` : '—'}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <div className="panel-head"><h3>Save this recipe</h3></div>
        <div className="mix-compare">
          <div className="field" style={{ maxWidth: 300 }}>
            <label>Recipe name</label>
            <input value={recipeName} onChange={(e) => setRecipeName(e.target.value)} placeholder="e.g. Layer mix — Aug maize price" />
          </div>
          <button className="btn btn-gold" onClick={saveThis} style={{ alignSelf: 'flex-end' }}>Save recipe</button>
        </div>
        {recipes.length > 0 && (
          <div className="table-wrap" style={{ marginTop: 14 }}>
            <table className="data">
              <thead>
                <tr><th>Recipe</th><th>Target</th><th>Protein</th><th>Calcium</th><th>Cost/kg</th><th>Saved</th><th></th></tr>
              </thead>
              <tbody>
                {recipes.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{RATION_TARGETS[r.target]?.label || r.target}</td>
                    <td className="mono">{num(r.protein, 1)}%</td>
                    <td className="mono">{num(r.calcium, 2)}%</td>
                    <td className="mono">GH₵ {num(r.costPerKg, 2)}</td>
                    <td className="mono">{fmtDate(r.savedOn)}</td>
                    <td>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button className="link-btn" onClick={() => loadRecipe(r)}>Load</button>
                        <button className="link-btn rust" onClick={() => onDelete(r.id)}>Delete</button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="stale-banner" style={{ marginTop: 18 }}>
        ⚠ <span>
          Nutrient figures here are typical book values used to compare blends and catch a bad ratio —
          they are not a lab analysis. <strong>Always follow the inclusion rate printed on your concentrate bag</strong>,
          since brands differ. And check your maize: mouldy maize carries aflatoxin, which quietly cuts
          laying, weakens shells, and can kill birds — no calculator can see that.
        </span>
      </div>
    </>
  );
}
