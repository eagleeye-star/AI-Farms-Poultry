import React, { useState } from 'react';
import { Field, Modal } from './common';
import { daysBetween, fmtDate, num, todayISO } from './storage';
import { SPRAY_TYPES, addDaysISO, newId } from './cropHelpers';


// ═══════════════════════════════════════════════════════════════════════════
// SPRAY LIBRARY MODULE
// Injected before SprayTab function in App.jsx
// ═══════════════════════════════════════════════════════════════════════════

// ── Built-in West African / Ghanaian product library (read-only) ────────────
const BUILTIN_SPRAY_LIBRARY = [
  // ── Gilbert's 13 products ──────────────────────────────────────────────
  { id: 'sl_emacare', name: 'Emacare Plus', activeIngredient: 'Emamectin Benzoate 1.9% EC', irac: '6', iracClass: 'Avermectin', moa: 'Glutamate-gated Cl⁻ channel activator', mobility: 'Translaminar', pests: ['thrips','leafminers','armyworms','caterpillars','bollworms'], phi: 3, reentry: 12, whoClass: 'IV', resistanceRisk: 'Medium', rateML: 10, notes: 'Excellent for thrips under net house. Rotate with IRAC 5 or 4A.' },
  { id: 'sl_klopar', name: 'Klopar 24 SC', activeIngredient: 'Chlorpyrifos 24% SC', irac: '1B', iracClass: 'Organophosphate', moa: 'AChE inhibitor', mobility: 'Contact + Stomach', pests: ['aphids','whitefly','thrips','caterpillars','stem borers','soil pests'], phi: 14, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 20, notes: 'Broad spectrum. Resistance documented in whitefly — rotate frequently.' },
  { id: 'sl_abamet', name: 'Abamet', activeIngredient: 'Abamectin 1.8% EC', irac: '6', iracClass: 'Avermectin', moa: 'Glutamate-gated Cl⁻ channel activator', mobility: 'Translaminar', pests: ['spider mites','broad mites','thrips','leafminers','whitefly'], phi: 3, reentry: 12, whoClass: 'III', resistanceRisk: 'Medium', rateML: 10, notes: 'Rotate with IRAC 13 or 25 for mites.' },
  { id: 'sl_ataka', name: 'Ataka Super', activeIngredient: 'Cypermethrin + Chlorpyrifos', irac: '3A+1B', iracClass: 'Pyrethroid + Organophosphate', moa: 'Na⁺ channel disruptor + AChE inhibitor', mobility: 'Contact + Knockdown', pests: ['aphids','whitefly','caterpillars','thrips','beetles','armyworms'], phi: 14, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 20, notes: 'Fast knockdown. Use max once per season.' },
  { id: 'sl_spenoda', name: 'Spenoda', activeIngredient: 'Spinetoram (Spinosyn)', irac: '5', iracClass: 'Spinosyn', moa: 'nAChR allosteric activator', mobility: 'Contact + Ingestion', pests: ['thrips','leafminers','armyworms','caterpillars','fruit borers'], phi: 3, reentry: 4, whoClass: 'IV', resistanceRisk: 'Low-Medium', rateML: 10, notes: 'IPM-friendly. Low impact on beneficials.' },
  { id: 'sl_viper', name: 'Viper 46 EC', activeIngredient: 'Chlorpyrifos + Cypermethrin 46% EC', irac: '1B+3A', iracClass: 'Organophosphate + Pyrethroid', moa: 'AChE inhibitor + Na⁺ channel disruptor', mobility: 'Contact + Stomach', pests: ['aphids','caterpillars','whitefly','beetles','stem borers'], phi: 14, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 20, notes: 'Reserve for heavy pressure. Max 1x/season.' },
  { id: 'sl_away', name: 'Away', activeIngredient: 'Acetamiprid (Neonicotinoid)', irac: '4A', iracClass: 'Neonicotinoid', moa: 'nAChR agonist', mobility: 'Systemic', pests: ['whitefly','aphids','thrips','leafhoppers','mealybugs'], phi: 7, reentry: 12, whoClass: 'III', resistanceRisk: 'Medium-High', rateML: 10, notes: 'Systemic — good for pests in growing tips.' },
  { id: 'sl_agrotimal', name: 'Agrotimal', activeIngredient: 'Thiamethoxam (Neonicotinoid)', irac: '4A', iracClass: 'Neonicotinoid', moa: 'nAChR agonist', mobility: 'Systemic', pests: ['whitefly','aphids','thrips','leafhoppers','soil pests'], phi: 3, reentry: 8, whoClass: 'III', resistanceRisk: 'High', rateML: 10, notes: 'Cross-resistance with imidacloprid. Consider drench application.' },
  { id: 'sl_cydim', name: 'Cydim Super', activeIngredient: 'Cymoxanil + Dimethomorph', irac: 'FRAC 27+40', iracClass: 'Fungicide (Oomycide)', moa: 'Oomycete cell wall synthesis inhibitor', mobility: 'Systemic (fungicide)', pests: ['downy mildew','late blight','pythium'], phi: 3, reentry: 4, whoClass: 'III', resistanceRisk: 'N/A', rateML: 15, notes: '⚠️ FUNGICIDE — not an insecticide. Use in fungicide rotation only.' },
  { id: 'sl_sunpyrifos', name: 'Sunpyrifos', activeIngredient: 'Chlorpyrifos (generic)', irac: '1B', iracClass: 'Organophosphate', moa: 'AChE inhibitor', mobility: 'Contact + Stomach', pests: ['aphids','caterpillars','whitefly','soil pests','beetles'], phi: 14, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 20, notes: 'Same class as Klopar — do not use in same rotation slot.' },
  { id: 'sl_imida', name: 'Imida Super', activeIngredient: 'Imidacloprid (Neonicotinoid)', irac: '4A', iracClass: 'Neonicotinoid', moa: 'nAChR agonist', mobility: 'Systemic', pests: ['whitefly','aphids','thrips','leafhoppers','soil insects'], phi: 21, reentry: 12, whoClass: 'II', resistanceRisk: 'High', rateML: 10, notes: 'Longest PHI (21d) among your neonics — plan harvest timing carefully.' },
  { id: 'sl_emastar', name: 'Ema Star 112 EC', activeIngredient: 'Emamectin Benzoate 1.12% EC', irac: '6', iracClass: 'Avermectin', moa: 'Glutamate-gated Cl⁻ channel activator', mobility: 'Translaminar', pests: ['thrips','leafminers','armyworms','caterpillars','bollworms'], phi: 3, reentry: 12, whoClass: 'IV', resistanceRisk: 'Medium', rateML: 10, notes: 'Same IRAC 6 as Emacare Plus — do not use consecutively.' },
  { id: 'sl_priazox', name: 'Priazox Plus', activeIngredient: 'Fenpyroximate 6.24% + Hexythiazox 3.12% SC', irac: '21A+10A', iracClass: 'METI acaricide + Mite growth inhibitor', moa: 'Mitochondrial Complex I inhibitor + Chitin synthesis inhibitor', mobility: 'Contact + Translaminar', pests: ['spider mites','broad mites','rust mites'], phi: 7, reentry: 12, whoClass: 'III', resistanceRisk: 'Low-Medium', rateML: 10, notes: 'Hits all mite life stages (adult + egg + larva). Excellent when mite pressure peaks.' },

  // ── Broader West African / common products ─────────────────────────────
  { id: 'sl_lambda', name: 'Lambda-cyhalothrin', activeIngredient: 'Lambda-cyhalothrin 25g/L EC', irac: '3A', iracClass: 'Pyrethroid', moa: 'Na⁺ channel modulator', mobility: 'Contact + Knockdown', pests: ['aphids','whitefly','caterpillars','beetles','stink bugs'], phi: 7, reentry: 12, whoClass: 'II', resistanceRisk: 'High', rateML: 10, notes: 'Common pyrethroid. Fast knockdown. High resistance in many pests — rotate.' },
  { id: 'sl_cypermethrin', name: 'Cypermethrin 10 EC', activeIngredient: 'Cypermethrin 10% EC', irac: '3A', iracClass: 'Pyrethroid', moa: 'Na⁺ channel modulator', mobility: 'Contact', pests: ['aphids','caterpillars','beetles','whitefly'], phi: 7, reentry: 12, whoClass: 'II', resistanceRisk: 'High', rateML: 15, notes: 'Broad pyrethroid. Can worsen spider mite outbreaks — avoid during mite pressure.' },
  { id: 'sl_dimethoate', name: 'Dimethoate 40 EC', activeIngredient: 'Dimethoate 400g/L EC', irac: '1B', iracClass: 'Organophosphate', moa: 'AChE inhibitor', mobility: 'Systemic + Contact', pests: ['aphids','whitefly','thrips','mites','leafhoppers'], phi: 7, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 10, notes: 'Systemic OP. Phytotoxic on some crops at high temps — use with caution.' },
  { id: 'sl_profenofos', name: 'Profenofos 50 EC', activeIngredient: 'Profenofos 500g/L EC', irac: '1B', iracClass: 'Organophosphate', moa: 'AChE inhibitor', mobility: 'Contact + Stomach', pests: ['thrips','armyworms','caterpillars','aphids','mites'], phi: 7, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 20, notes: 'Commonly used in Ghana for Spodoptera (armyworms). Rotate with non-OP.' },
  { id: 'sl_indoxacarb', name: 'Indoxacarb 15 SC', activeIngredient: 'Indoxacarb 150g/L SC', irac: '22A', iracClass: 'Oxadiazine', moa: 'Na⁺ channel blocker (voltage-dependent)', mobility: 'Contact + Ingestion', pests: ['caterpillars','armyworms','fruit borers','diamondback moth'], phi: 3, reentry: 12, whoClass: 'III', resistanceRisk: 'Low-Medium', rateML: 10, notes: 'Excellent for Lepidoptera (moths/butterflies). No cross-resistance with pyrethroids or OPs.' },
  { id: 'sl_chlorfenapyr', name: 'Chlorfenapyr 36 SC', activeIngredient: 'Chlorfenapyr 360g/L SC', irac: '13', iracClass: 'Pyrrole (uncoupler)', moa: 'Mitochondrial oxidative phosphorylation uncoupler', mobility: 'Translaminar', pests: ['spider mites','thrips','whitefly','armyworms','caterpillars','aphids'], phi: 7, reentry: 12, whoClass: 'III', resistanceRisk: 'Low', rateML: 15, notes: 'Broad spectrum — works on both insects AND mites. Unique MoA, no cross-resistance with OPs/pyrethroids/neonics.' },
  { id: 'sl_germkill', name: 'Germ Kill', activeIngredient: 'Copper oxychloride + Metalaxyl', irac: 'FRAC M1+4', iracClass: 'Fungicide (multi-site contact + systemic)', moa: 'Multi-site contact (copper) + RNA polymerase I inhibitor (phenylamide)', mobility: 'Contact + Systemic (fungicide)', pests: ['phytophthora blight','damping off','pythium','downy mildew','late blight'], phi: null, reentry: null, whoClass: null, resistanceRisk: 'Medium', rateML: null, notes: 'FUNGICIDE. Copper oxychloride (FRAC M1) + metalaxyl (FRAC 4). Metalaxyl resistance is documented, so do not use FRAC 4 products back to back. Rotate with a different group, for example Cydim (FRAC 27+40) or mancozeb (M3). Rate, PHI and re-entry are not entered. Follow the pack label, or edit the product to add them.' },
  { id: 'sl_spiromesifen', name: 'Spiromesifen (Oberon)', activeIngredient: 'Spiromesifen 240 SC', irac: '23', iracClass: 'Tetronic acid derivative', moa: 'Acetyl-CoA carboxylase inhibitor (lipid biosynthesis)', mobility: 'Translaminar', pests: ['spider mites','whitefly','broad mites'], phi: 3, reentry: 4, whoClass: 'IV', resistanceRisk: 'Low', rateML: 10, notes: 'Very safe profile. Excellent for mite and whitefly resistance management.' },
  { id: 'sl_thiocyclam', name: 'Cartap / Thiocyclam', activeIngredient: 'Thiocyclam hydrogen oxalate', irac: '14', iracClass: 'Nereistoxin analogue', moa: 'nAChR channel blocker', mobility: 'Systemic + Contact', pests: ['caterpillars','stem borers','rice bugs','thrips'], phi: 7, reentry: 12, whoClass: 'III', resistanceRisk: 'Low-Medium', rateML: 20, notes: 'Useful for stem borers. Different MoA from neonicotinoids despite targeting nAChR.' },
  { id: 'sl_bifenazate', name: 'Bifenazate (Floramite)', activeIngredient: 'Bifenazate 24% SC', irac: '25', iracClass: 'Carbazate', moa: 'Mitochondrial electron transport inhibitor (Complex III)', mobility: 'Contact', pests: ['spider mites','broad mites'], phi: 3, reentry: 4, whoClass: 'IV', resistanceRisk: 'Low', rateML: 10, notes: 'Mite-specific. Excellent rotation partner with IRAC 6 (Abamectin/Avermectins).' },
  { id: 'sl_mancozeb', name: 'Mancozeb 80 WP', activeIngredient: 'Mancozeb 800g/kg WP', irac: 'FRAC M3', iracClass: 'Fungicide (multi-site)', moa: 'Multi-site contact fungicide', mobility: 'Contact (fungicide)', pests: ['early blight','late blight','cercospora','downy mildew','anthracnose'], phi: 7, reentry: 24, whoClass: 'III', resistanceRisk: 'Very Low', rateML: 25, notes: 'FUNGICIDE. Broad spectrum protectant. Weekly preventive spray. No resistance risk (multi-site).' },
  { id: 'sl_metalaxyl', name: 'Metalaxyl + Mancozeb', activeIngredient: 'Metalaxyl 8% + Mancozeb 64% WP', irac: 'FRAC 4+M3', iracClass: 'Fungicide (systemic + multi-site)', moa: 'RNA polymerase inhibitor + multi-site contact', mobility: 'Systemic (fungicide)', pests: ['late blight','downy mildew','pythium','phytophthora'], phi: 7, reentry: 4, whoClass: 'III', resistanceRisk: 'Medium', rateML: 25, notes: 'FUNGICIDE. Systemic + protectant. Metalaxyl resistance documented — rotate with FRAC 40 (Cydim).' },
];

// ── Pest master list (for pest-to-product lookup) ──────────────────────────
const SPRAY_PEST_LIST = [
  'aphids','whitefly','thrips','spider mites','broad mites','rust mites',
  'armyworms','caterpillars','leafminers','fruit borers','stem borers',
  'beetles','leafhoppers','mealybugs','soil pests','stink bugs',
  'downy mildew','late blight','early blight','cercospora','anthracnose','pythium',
];

// ── IRAC rotation score for a field ────────────────────────────────────────
function calcRotationScore(fieldSprays, allProducts) {
  const insect = fieldSprays.filter((s) => {
    const p = allProducts.find((x) => x.name === s.product);
    return p && p.irac && !p.irac.startsWith('FRAC');
  }).slice(-6); // last 6 insecticide sprays
  if (insect.length < 2) return { score: 'green', label: 'Good', detail: 'Not enough data yet' };
  const groups = insect.map((s) => {
    const p = allProducts.find((x) => x.name === s.product);
    return p ? p.irac : null;
  }).filter(Boolean);
  // Check consecutive repeats in last 3
  const last3 = groups.slice(-3);
  const uniqueLast3 = new Set(last3).size;
  const consecutivePairs = last3.filter((g, i) => i > 0 && g === last3[i - 1]).length;
  if (consecutivePairs >= 1) return { score: 'red', label: 'Poor — IRAC repeated consecutively', detail: `Same group used back-to-back in last 3 sprays` };
  if (uniqueLast3 < 2) return { score: 'amber', label: 'Moderate', detail: 'Limited rotation in last 3 sprays' };
  return { score: 'green', label: 'Good', detail: `${new Set(groups).size} different IRAC groups in last ${groups.length} sprays` };
}

// ── Built-in product edit modal ─────────────────────────────────────────────
function BuiltinProductEditModal({ product, defaultProduct, onClose, onSave }) {
  const [f, setF] = React.useState({
    rateML: String(product.rateML ?? ''),
    phi: String(product.phi ?? ''),
    reentry: String(product.reentry ?? ''),
    notes: product.notes || '',
    pests: (product.pests || []).join(', '),
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    onSave({
      rateML: f.rateML === '' ? defaultProduct.rateML : Number(f.rateML),
      phi: f.phi === '' ? defaultProduct.phi : Number(f.phi),
      reentry: f.reentry === '' ? defaultProduct.reentry : Number(f.reentry),
      notes: f.notes || defaultProduct.notes,
      pests: f.pests ? f.pests.split(',').map((s) => s.trim()).filter(Boolean) : defaultProduct.pests,
    });
  }
  return (
    <Modal title={`Edit: ${product.name}`} sub="Edits are saved locally to your device. Reset to default restores the original." onClose={onClose}>
      <div className="form-grid">
        <Field label={`Default rate (ml/L) — default: ${defaultProduct.rateML}`}>
          <input type="number" step="0.5" value={f.rateML} onChange={set('rateML')} placeholder={String(defaultProduct.rateML)} />
        </Field>
        <Field label={`PHI (days) — default: ${defaultProduct.phi}`}>
          <input type="number" step="1" value={f.phi} onChange={set('phi')} placeholder={String(defaultProduct.phi)} />
        </Field>
        <Field label={`Re-entry interval (hrs) — default: ${defaultProduct.reentry}`}>
          <input type="number" step="1" value={f.reentry} onChange={set('reentry')} placeholder={String(defaultProduct.reentry)} />
        </Field>
        <Field label="Target pests (comma-separated)" span2>
          <input value={f.pests} onChange={set('pests')} placeholder="e.g. aphids, whitefly, thrips" />
        </Field>
        <Field label="Notes / tips" span2>
          <textarea rows={3} value={f.notes} onChange={set('notes')} placeholder={defaultProduct.notes} />
        </Field>
      </div>
      <p style={{ fontSize: 11, color: 'var(--text3)', margin: '6px 0 10px' }}>
        ⚠ Only rate, PHI, re-entry, pests and notes can be edited. Product name, IRAC group and active ingredient are fixed.
      </p>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save edits</button>
      </div>
    </Modal>
  );
}

// ── Tank Calculator (Spray volume → ml per product) ─────────────────────────
function TankCalculatorView({ allProducts }) {
  const [tankL, setTankL] = React.useState('16');
  const [selectedProduct, setSelectedProduct] = React.useState('');
  const [customRate, setCustomRate] = React.useState('');

  const product = allProducts.find((p) => p.name === selectedProduct);
  const rateML = customRate !== '' ? Number(customRate) : (product?.rateML ?? null);
  const tankSize = Number(tankL) || 0;
  const totalML = rateML != null && tankSize > 0 ? rateML * tankSize : null;

  return (
    <div>
      <h3 style={{ fontSize: 15, marginBottom: 6 }}>🧪 Spray Tank Calculator</h3>
      <p style={{ fontSize: 12, color: 'var(--text-faint)', marginBottom: 14 }}>
        Enter your tank size and select a product to get the exact amount to mix.
      </p>
      <div className="panel" style={{ padding: 16, maxWidth: 460 }}>
        <div className="form-grid">
          <Field label="Tank size (litres)">
            <input type="number" step="1" min="1" value={tankL} onChange={(e) => setTankL(e.target.value)} placeholder="e.g. 16" />
          </Field>
          <Field label="Product">
            <select value={selectedProduct} onChange={(e) => { setSelectedProduct(e.target.value); setCustomRate(''); }}>
              <option value="">— choose from library —</option>
              {allProducts.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
          </Field>
          <Field label={`Rate (ml per litre)${product?.rateML != null ? ` — library: ${product.rateML} ml/L` : ''}`}>
            <input type="number" step="0.1" min="0"
              value={customRate !== '' ? customRate : (product?.rateML ?? '')}
              onChange={(e) => setCustomRate(e.target.value)}
              placeholder="ml per litre of water" />
          </Field>
        </div>

        {totalML != null ? (
          <div style={{ marginTop: 16, background: 'rgba(212,165,55,0.1)', border: '1px solid rgba(212,165,55,0.3)', borderRadius: 8, padding: '14px 18px' }}>
            <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 4 }}>
              {product?.name || 'Product'} · {rateML} ml/L · {tankSize} L tank
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#D4A537' }}>
              {num(totalML, 1)} ml
            </div>
            <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 4 }}>
              = {num(totalML / 1000, 3)} litres of product per full tank
            </div>
            {totalML >= 1000 && (
              <div style={{ fontSize: 12, color: '#e07070', marginTop: 6 }}>
                ⚠️ That's over 1 litre of product — double-check your rate.
              </div>
            )}
          </div>
        ) : (
          <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 12 }}>
            Select a product and enter tank size to calculate.
          </p>
        )}

        {product && (
          <div style={{ marginTop: 14, fontSize: 12, color: 'var(--text3)', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
            <strong style={{ color: 'var(--text2)' }}>{product.name}:</strong> {product.notes || 'No notes.'}<br />
            {product.phi != null && <span>PHI: {product.phi} days · </span>}
            {product.whoClass && <span>WHO class: {product.whoClass}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

// ── SprayLibraryTab component ───────────────────────────────────────────────
const BUILTIN_SPRAY_OVERRIDES_KEY = 'aifarms_builtin_spray_overrides';
function loadBuiltinOverrides() {
  try { return JSON.parse(localStorage.getItem(BUILTIN_SPRAY_OVERRIDES_KEY) || '{}'); } catch { return {}; }
}
function saveBuiltinOverrides(overrides) {
  try { localStorage.setItem(BUILTIN_SPRAY_OVERRIDES_KEY, JSON.stringify(overrides)); } catch {}
}

export function SprayLibraryTab({ fields, sprays, customProducts, onAddCustomProduct, onDeleteCustomProduct, onAddSpray }) {
  const [view, setView] = React.useState('log'); // 'log' | 'library' | 'lookup' | 'stock' | 'tankCalc'
  const [showAddProductForm, setShowAddProductForm] = React.useState(false);
  const [showLogForm, setShowLogForm] = React.useState(false);
  const [lookupPest, setLookupPest] = React.useState('');
  const [librarySearch, setLibrarySearch] = React.useState('');
  const [selectedProduct, setSelectedProduct] = React.useState(null);
  const [editingBuiltin, setEditingBuiltin] = React.useState(null); // product id being edited
  const [builtinOverrides, setBuiltinOverrides] = React.useState(loadBuiltinOverrides);

  const allProducts = React.useMemo(() => [
    ...BUILTIN_SPRAY_LIBRARY.map((p) => builtinOverrides[p.id] ? { ...p, ...builtinOverrides[p.id], _edited: true } : p),
    ...(customProducts || []).map((p) => ({ ...p, _custom: true })),
  ], [customProducts, builtinOverrides]);

  const fieldName = (id) => (fields.find((f) => f.id === id) || {}).name || id;

  // ── Rotation scores per field ──────────────────────────────────────────
  const rotationScores = React.useMemo(() => {
    return fields.map((f) => {
      const fs = sprays.filter((s) => s.fieldId === f.id).sort((a, b) => a.date.localeCompare(b.date));
      return { field: f, ...calcRotationScore(fs, allProducts) };
    });
  }, [fields, sprays, allProducts]);

  // ── Rotation warning for a pending spray ──────────────────────────────
  function getRotationWarning(fieldId, iracGroup) {
    if (!iracGroup || iracGroup.startsWith('FRAC')) return null;
    const fs = sprays
      .filter((s) => s.fieldId === fieldId && s.iracGroup && !s.iracGroup.startsWith('FRAC'))
      .sort((a, b) => a.date.localeCompare(b.date));
    const last3 = fs.slice(-3).map((s) => s.iracGroup);
    if (last3.includes(iracGroup)) {
      const positions = last3.map((g, i) => g === iracGroup ? last3.length - i : null).filter(Boolean);
      return `⚠️ IRAC ${iracGroup} was used ${positions[0] === 1 ? 'last spray' : positions[0] + ' spray(s) ago'} on this field. Rotating reduces resistance risk.`;
    }
    return null;
  }

  // ── Pest lookup ────────────────────────────────────────────────────────
  const pestMatches = React.useMemo(() => {
    if (!lookupPest) return [];
    const q = lookupPest.toLowerCase();
    const matches = allProducts.filter((p) =>
      p.pests && p.pests.some((pest) => pest.toLowerCase().includes(q))
    );
    // Rotation-aware ranking: products not used in last 3 sprays of ANY field first
    const recentIracs = new Set(
      sprays.slice(-9).map((s) => s.iracGroup).filter(Boolean)
    );
    return [...matches].sort((a, b) => {
      const aRecent = recentIracs.has(a.irac) ? 1 : 0;
      const bRecent = recentIracs.has(b.irac) ? 1 : 0;
      return aRecent - bRecent;
    });
  }, [lookupPest, allProducts, sprays]);

  const filteredLibrary = React.useMemo(() => {
    if (!librarySearch) return allProducts;
    const q = librarySearch.toLowerCase();
    return allProducts.filter((p) =>
      p.name.toLowerCase().includes(q) ||
      p.activeIngredient.toLowerCase().includes(q) ||
      p.irac.toLowerCase().includes(q) ||
      (p.pests || []).some((pest) => pest.toLowerCase().includes(q))
    );
  }, [librarySearch, allProducts]);

  const scoreColor = { green: '#4caf50', amber: '#D4A537', red: '#ef5350' };
  const whoColor = { 'I': '#ef5350', 'II': '#ff9800', 'III': '#D4A537', 'IV': '#4caf50' };

  return (
    <div>
      {/* Sub-tab bar */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
        {[['log','📋 Spray Log'],['library','📚 Product Library'],['lookup','🔍 Pest Lookup'],['stock','📊 Rotation Scores'],['tankCalc','🧪 Tank Calculator']].map(([id, label]) => (
          <button key={id}
            className={`tab${view === id ? ' active' : ''}`}
            style={{ fontSize: 13, padding: '5px 12px' }}
            onClick={() => setView(id)}
          >{label}</button>
        ))}
      </div>

      {/* ── SPRAY LOG view ─────────────────────────────────────────────── */}
      {view === 'log' && (
        <div>
          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 16 }}>Spray Log</h3>
            <button className="btn btn-green" style={{ fontSize: 13 }} onClick={() => setShowLogForm(true)}>+ Log spray</button>
          </div>
          <div className="table-wrap">
            <table className="data" style={{ fontSize: 12 }}>
              <thead>
                <tr>
                  <th>Date</th><th>Field</th><th>Product</th><th>IRAC</th>
                  <th>Target pest</th><th>Dose (ml/L)</th><th>PHI (d)</th>
                  <th>Cost (GH₵)</th><th>Wind</th><th>Rain</th><th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {[...sprays].reverse().map((r) => {
                  const p = allProducts.find((x) => x.name === r.product);
                  const irac = r.iracGroup || p?.irac || '—';
                  return (
                    <tr key={r.id}>
                      <td className="mono">{fmtDate(r.date)}</td>
                      <td>{fieldName(r.fieldId)}</td>
                      <td style={{ fontWeight: 600 }}>{r.product || '—'}</td>
                      <td><span style={{ background: 'rgba(212,165,55,0.15)', color: '#D4A537', borderRadius: 4, padding: '1px 6px', fontSize: 11 }}>{irac}</span></td>
                      <td style={{ fontSize: 11 }}>{r.targetPest || '—'}</td>
                      <td className="mono">{r.doseMlPerL != null ? `${r.doseMlPerL} ml/L` : (r.rate || '—')}</td>
                      <td className="mono">{r.phiDays != null ? r.phiDays : '—'}</td>
                      <td className="mono">{r.cost != null ? `GH₵${num(r.cost,2)}` : '—'}</td>
                      <td style={{ fontSize: 11, color: 'var(--text3)' }}>{r.windCondition ? r.windCondition : (r.rainedWithin4h != null ? (r.rainedWithin4h ? '🌧️' : '') : '—')}</td>
                      <td style={{ fontSize: 11, color: r.rainCondition === 'Heavy rain — reapply' ? 'var(--rust)' : 'var(--text3)' }}>{r.rainCondition || '—'}</td>
                      <td className="notes" style={{ fontSize: 11 }}>{r.notes || ''}</td>
                    </tr>
                  );
                })}
                {sprays.length === 0 && <tr><td colSpan={11} className="empty">No sprays logged yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="stat-foot" style={{ marginTop: 10, fontSize: 11 }}>
            Total sprays: <strong>{sprays.length}</strong> ·
            Total cost: <strong>GH₵ {num(sprays.reduce((s, r) => s + (Number(r.cost) || 0), 0), 2)}</strong>
          </p>
        </div>
      )}

      {/* ── PRODUCT LIBRARY view ───────────────────────────────────────── */}
      {view === 'library' && (
        <div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              value={librarySearch}
              onChange={(e) => setLibrarySearch(e.target.value)}
              placeholder="Search product, AI, IRAC, or pest…"
              style={{ flex: 1, minWidth: 200, padding: '7px 12px', borderRadius: 7, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.06)', color: 'var(--text)', fontSize: 13 }}
            />
            <button className="btn btn-green" style={{ fontSize: 13 }} onClick={() => setShowAddProductForm(true)}>+ Add custom product</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredLibrary.map((p) => (
              <div key={p.id}
                style={{
                  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 9, padding: '12px 14px', cursor: 'pointer',
                  borderLeft: `3px solid ${p._custom ? '#D4A537' : 'rgba(255,255,255,0.15)'}`,
                }}
                onClick={() => setSelectedProduct(selectedProduct?.id === p.id ? null : p)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 6 }}>
                  <div>
                    <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>{p.name}</span>
                    {p._custom && <span style={{ marginLeft: 8, fontSize: 10, background: 'rgba(212,165,55,0.2)', color: '#D4A537', borderRadius: 4, padding: '1px 6px' }}>Custom</span>}
                    {p._edited && <span style={{ marginLeft: 8, fontSize: 10, background: 'rgba(100,160,255,0.2)', color: '#80aaff', borderRadius: 4, padding: '1px 6px' }}>Edited</span>}
                    <span style={{ display: 'block', fontSize: 12, color: 'var(--text-faint)', marginTop: 2 }}>{p.activeIngredient}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 11, background: 'rgba(212,165,55,0.15)', color: '#D4A537', borderRadius: 4, padding: '2px 8px' }}>IRAC {p.irac}</span>
                    <span style={{ fontSize: 11, background: `rgba(${p.whoClass==='II'?'255,152,0':'76,175,80'},0.15)`, color: whoColor[p.whoClass] || '#aaa', borderRadius: 4, padding: '2px 8px' }}>WHO {p.whoClass}</span>
                    <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.06)', color: '#aaa', borderRadius: 4, padding: '2px 8px' }}>PHI {p.phi}d</span>
                    <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.06)', color: '#aaa', borderRadius: 4, padding: '2px 8px' }}>{p.mobility}</span>
                  </div>
                </div>
                {selectedProduct?.id === p.id && (
                  <div style={{ marginTop: 12, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 10, fontSize: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div><strong>Mode of action:</strong> {p.moa}</div>
                    <div><strong>Class:</strong> {p.iracClass}</div>
                    <div><strong>Target pests:</strong> {(p.pests || []).join(', ')}</div>
                    <div><strong>Re-entry interval:</strong> {p.reentry} hrs</div>
                    <div><strong>Resistance risk:</strong> <span style={{ color: p.resistanceRisk === 'High' ? '#ef5350' : p.resistanceRisk === 'Low' ? '#4caf50' : '#D4A537' }}>{p.resistanceRisk}</span></div>
                    <div><strong>Default dose:</strong> {p.rateML} ml/L</div>
                    {p.notes && <div style={{ color: '#aaa', fontStyle: 'italic' }}>{p.notes}</div>}
                    <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                      <button className="btn btn-green" style={{ fontSize: 12 }} onClick={(e) => { e.stopPropagation(); setShowLogForm({ prefillProduct: p }); }}>Log spray with this product</button>
                      {!p._custom && (
                        <button className="btn" style={{ fontSize: 12, background: 'rgba(212,165,55,0.12)', color: '#D4A537', border: '1px solid rgba(212,165,55,0.3)' }}
                          onClick={(e) => { e.stopPropagation(); setEditingBuiltin(p.id); }}>✏ Edit</button>
                      )}
                      {!p._custom && p._edited && (
                        <button className="btn" style={{ fontSize: 12, background: 'rgba(100,100,100,0.15)', color: '#888', border: '1px solid rgba(255,255,255,0.1)' }}
                          onClick={(e) => { e.stopPropagation(); const o = { ...builtinOverrides }; delete o[p.id]; setBuiltinOverrides(o); saveBuiltinOverrides(o); }}>↩ Reset to default</button>
                      )}
                      {p._custom && <button className="btn" style={{ fontSize: 12, background: 'rgba(239,83,80,0.15)', color: '#ef5350', border: '1px solid rgba(239,83,80,0.3)' }} onClick={(e) => { e.stopPropagation(); onDeleteCustomProduct(p.id); setSelectedProduct(null); }}>Delete custom</button>}
                    </div>
                  </div>
                )}
              </div>
            ))}
            {filteredLibrary.length === 0 && <p className="empty">No products match "{librarySearch}".</p>}
          </div>
        </div>
      )}

      {/* ── PEST LOOKUP view ───────────────────────────────────────────── */}
      {view === 'lookup' && (
        <div>
          <h3 style={{ fontSize: 15, marginBottom: 10 }}>🔍 Pest-to-Product Lookup</h3>
          <p style={{ fontSize: 12, color: 'var(--text-faint)', marginBottom: 12 }}>
            Products are sorted by rotation priority — products from IRAC groups not recently used appear first.
          </p>
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              {SPRAY_PEST_LIST.map((pest) => (
                <button key={pest}
                  onClick={() => setLookupPest(pest)}
                  style={{
                    fontSize: 11, padding: '4px 10px', borderRadius: 20,
                    background: lookupPest === pest ? '#D4A537' : 'rgba(255,255,255,0.07)',
                    color: lookupPest === pest ? '#000' : 'var(--text)',
                    border: lookupPest === pest ? 'none' : '1px solid rgba(255,255,255,0.1)',
                    cursor: 'pointer',
                  }}
                >{pest}</button>
              ))}
            </div>
            <input
              value={lookupPest}
              onChange={(e) => setLookupPest(e.target.value)}
              placeholder="Or type a pest name…"
              style={{ width: '100%', padding: '7px 12px', borderRadius: 7, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.06)', color: 'var(--text)', fontSize: 13, boxSizing: 'border-box' }}
            />
          </div>
          {lookupPest && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {pestMatches.length === 0 && <p className="empty">No products found for "{lookupPest}"</p>}
              {pestMatches.map((p, i) => {
                const recentIracs = new Set(sprays.slice(-9).map((s) => s.iracGroup).filter(Boolean));
                const isRecent = recentIracs.has(p.irac);
                return (
                  <div key={p.id} style={{
                    background: 'rgba(255,255,255,0.04)', border: `1px solid ${isRecent ? 'rgba(239,83,80,0.3)' : 'rgba(76,175,80,0.3)'}`,
                    borderRadius: 9, padding: '10px 14px',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: 13 }}>{p.name}</span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {!isRecent && <span style={{ fontSize: 10, background: 'rgba(76,175,80,0.2)', color: '#4caf50', borderRadius: 4, padding: '2px 7px' }}>✓ Rotation-ready</span>}
                        {isRecent && <span style={{ fontSize: 10, background: 'rgba(239,83,80,0.15)', color: '#ef5350', borderRadius: 4, padding: '2px 7px' }}>⚠ Used recently</span>}
                        <span style={{ fontSize: 11, background: 'rgba(212,165,55,0.15)', color: '#D4A537', borderRadius: 4, padding: '2px 7px' }}>IRAC {p.irac}</span>
                        <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.06)', color: '#aaa', borderRadius: 4, padding: '2px 7px' }}>PHI {p.phi}d</span>
                      </div>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-faint)', marginTop: 4 }}>{p.activeIngredient} · {p.mobility}</div>
                    {p.notes && <div style={{ fontSize: 11, color: '#888', marginTop: 4, fontStyle: 'italic' }}>{p.notes}</div>}
                  </div>
                );
              })}
            </div>
          )}
          {!lookupPest && <p style={{ fontSize: 13, color: 'var(--text-faint)', textAlign: 'center', marginTop: 24 }}>Select a pest above or type to search.</p>}
        </div>
      )}

      {/* ── ROTATION SCORES view ───────────────────────────────────────── */}
      {view === 'stock' && (
        <div>
          <h3 style={{ fontSize: 15, marginBottom: 6 }}>📊 IRAC Rotation Scores</h3>
          <p style={{ fontSize: 12, color: 'var(--text-faint)', marginBottom: 14 }}>
            Based on last 6 insecticide sprays per field. Repeating the same IRAC group accelerates resistance.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {rotationScores.map(({ field, score, label, detail }) => (
              <div key={field.id} style={{
                background: 'rgba(255,255,255,0.04)', border: `1px solid ${scoreColor[score]}40`,
                borderLeft: `4px solid ${scoreColor[score]}`, borderRadius: 9, padding: '12px 16px',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{field.name}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: scoreColor[score], background: `${scoreColor[score]}20`, borderRadius: 5, padding: '3px 10px' }}>{score === 'green' ? '✓ ' : score === 'amber' ? '⚠ ' : '✗ '}{label}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-faint)', marginTop: 4 }}>{detail}</div>
                {/* Last 3 sprays on this field */}
                {(() => {
                  const fs = sprays.filter((s) => s.fieldId === field.id).sort((a, b) => a.date.localeCompare(b.date)).slice(-3).reverse();
                  if (!fs.length) return <p style={{ fontSize: 11, color: '#666', marginTop: 6 }}>No sprays yet on this field.</p>;
                  return (
                    <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {fs.map((s, i) => {
                        const p = allProducts.find((x) => x.name === s.product);
                        const irac = s.iracGroup || p?.irac || '?';
                        return (
                          <span key={s.id} style={{ fontSize: 11, background: 'rgba(255,255,255,0.07)', borderRadius: 5, padding: '3px 8px', color: '#ccc' }}>
                            {i === 0 ? '🔵 ' : i === 1 ? '⚪ ' : '⚪ '}{s.product || 'Unknown'} <span style={{ color: '#D4A537' }}>IRAC {irac}</span> <span style={{ color: '#666' }}>({fmtDate(s.date)})</span>
                          </span>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>

          {/* Cost summary */}
          <div style={{ marginTop: 20, background: 'rgba(212,165,55,0.07)', border: '1px solid rgba(212,165,55,0.2)', borderRadius: 9, padding: '14px 16px' }}>
            <h4 style={{ fontSize: 13, color: '#D4A537', marginBottom: 10 }}>💰 Spray Cost Summary</h4>
            {fields.map((f) => {
              const fs = sprays.filter((s) => s.fieldId === f.id);
              const totalCost = fs.reduce((s, r) => s + (Number(r.cost) || 0), 0);
              const perSpray = fs.length ? totalCost / fs.length : 0;
              return (
                <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 6, marginBottom: 6 }}>
                  <span style={{ color: 'var(--text)' }}>{f.name}</span>
                  <span style={{ color: '#aaa' }}>{fs.length} sprays · <strong style={{ color: '#D4A537' }}>GH₵ {num(totalCost, 2)}</strong> total · <span style={{ color: '#888' }}>avg GH₵ {num(perSpray, 2)}/spray</span></span>
                </div>
              );
            })}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, paddingTop: 4 }}>
              <span style={{ fontWeight: 700, color: 'var(--text)' }}>All fields total</span>
              <span style={{ fontWeight: 700, color: '#D4A537' }}>GH₵ {num(sprays.reduce((s, r) => s + (Number(r.cost) || 0), 0), 2)}</span>
            </div>
          </div>
        </div>
      )}

      {/* ── TANK CALCULATOR view ─────────────────────────────────────────── */}
      {view === 'tankCalc' && (
        <TankCalculatorView allProducts={allProducts} />
      )}

      {/* ── Built-in product edit modal ───────────────────────────────── */}
      {editingBuiltin && (() => {
        const baseP = BUILTIN_SPRAY_LIBRARY.find((p) => p.id === editingBuiltin);
        const currentP = allProducts.find((p) => p.id === editingBuiltin);
        if (!baseP || !currentP) return null;
        return (
          <BuiltinProductEditModal
            product={currentP}
            defaultProduct={baseP}
            onClose={() => setEditingBuiltin(null)}
            onSave={(edits) => {
              const o = { ...builtinOverrides, [editingBuiltin]: edits };
              setBuiltinOverrides(o);
              saveBuiltinOverrides(o);
              setEditingBuiltin(null);
            }}
          />
        );
      })()}

      {/* ── Log spray form ─────────────────────────────────────────────── */}
      {showLogForm && (
        <SprayLibraryLogForm
          fields={fields}
          allProducts={allProducts}
          sprays={sprays}
          prefillProduct={typeof showLogForm === 'object' ? showLogForm.prefillProduct : null}
          getRotationWarning={getRotationWarning}
          onClose={() => setShowLogForm(false)}
          onSave={(entry) => { onAddSpray(entry); setShowLogForm(false); }}
        />
      )}

      {/* ── Add custom product form ────────────────────────────────────── */}
      {showAddProductForm && (
        <AddCustomProductForm
          onClose={() => setShowAddProductForm(false)}
          onSave={(p) => { onAddCustomProduct(p); setShowAddProductForm(false); }}
        />
      )}
    </div>
  );
}

// ── SprayLibraryLogForm ─────────────────────────────────────────────────────
function SprayLibraryLogForm({ fields, allProducts, sprays, prefillProduct, getRotationWarning, onClose, onSave }) {
  const [f, setF] = React.useState({
    date: todayISO(),
    fieldId: fields[0]?.id || '',
    product: prefillProduct?.name || '',
    iracGroup: prefillProduct?.irac || '',
    activeIngredient: prefillProduct?.activeIngredient || '',
    targetPest: '',
    doseMlPerL: prefillProduct?.rateML || '',
    quantityUsed: '',
    cost: '',
    phiDays: prefillProduct?.phi || '',
    rainedWithin4h: false,
    notes: '',
  });
  const set = (k) => (e) => setF((prev) => ({ ...prev, [k]: e.target.value }));

  // Auto-fill from product library when product changes
  function handleProductSelect(name) {
    const p = allProducts.find((x) => x.name === name);
    // Pre-fill dose with last used dose for this product
    const lastUsed = [...sprays].reverse().find((s) => s.product === name && s.doseMlPerL);
    setF((prev) => ({
      ...prev,
      product: name,
      iracGroup: p?.irac || prev.iracGroup,
      activeIngredient: p?.activeIngredient || prev.activeIngredient,
      phiDays: p?.phi || prev.phiDays,
      doseMlPerL: lastUsed?.doseMlPerL || p?.rateML || prev.doseMlPerL,
    }));
  }

  const rotationWarn = f.fieldId && f.iracGroup ? getRotationWarning(f.fieldId, f.iracGroup) : null;
  const safeDate = f.phiDays && f.date ? addDaysISO(f.date, Number(f.phiDays)) : null;

  function submit() {
    if (!f.date || !f.fieldId || !f.product) return;
    onSave({
      id: newId(),
      date: f.date,
      fieldId: f.fieldId,
      type: 'Insecticide',
      product: f.product,
      iracGroup: f.iracGroup || null,
      activeIngredient: f.activeIngredient || null,
      targetPest: f.targetPest || null,
      doseMlPerL: f.doseMlPerL === '' ? null : Number(f.doseMlPerL),
      rate: f.doseMlPerL ? `${f.doseMlPerL} ml/L` : null,
      quantityUsed: f.quantityUsed === '' ? null : Number(f.quantityUsed),
      cost: f.cost === '' ? null : Number(f.cost),
      phiDays: f.phiDays === '' ? null : Number(f.phiDays),
      rainedWithin4h: f.rainedWithin4h,
      notes: f.notes || null,
    });
  }

  return (
    <Modal title="Log spray — Spray Library" sub={safeDate ? `PHI clears ${fmtDate(safeDate)}.` : 'Fill in product details.'} onClose={onClose}>
      {rotationWarn && (
        <div style={{ background: 'rgba(255,152,0,0.12)', border: '1px solid rgba(255,152,0,0.3)', borderRadius: 7, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: '#ffb74d' }}>
          {rotationWarn}
        </div>
      )}
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>
        <Field label="Product" span2>
          <select value={f.product} onChange={(e) => handleProductSelect(e.target.value)} style={{ marginBottom: 4 }}>
            <option value="">— select from library —</option>
            {allProducts.map((p) => <option key={p.id} value={p.name}>{p.name}{p._custom ? ' ★' : ''}</option>)}
            <option value="__other__">Other (type below)</option>
          </select>
          {(f.product === '__other__' || !allProducts.find((p) => p.name === f.product)) && (
            <input value={f.product === '__other__' ? '' : f.product} onChange={(e) => setF((prev) => ({ ...prev, product: e.target.value }))} placeholder="Product name" />
          )}
        </Field>
        <Field label="IRAC Group"><input value={f.iracGroup} onChange={set('iracGroup')} placeholder="e.g. 4A" /></Field>
        <Field label="Active Ingredient"><input value={f.activeIngredient} onChange={set('activeIngredient')} placeholder="auto-filled from library" /></Field>
        <Field label="Target pest">
          <select value={f.targetPest} onChange={set('targetPest')}>
            <option value="">— select pest —</option>
            {SPRAY_PEST_LIST.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </Field>
        <Field label="Dose (ml/L)"><input type="number" step="0.1" value={f.doseMlPerL} onChange={set('doseMlPerL')} placeholder="pre-fills from last use" /></Field>
        <Field label="Qty used (ml)"><input type="number" step="1" value={f.quantityUsed} onChange={set('quantityUsed')} placeholder="total ml used" /></Field>
        <Field label="Cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} /></Field>
        <Field label="PHI (days)"><input type="number" value={f.phiDays} onChange={set('phiDays')} placeholder="from label" /></Field>
        <Field label="Rained within 4hrs?">
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
            <input type="checkbox" checked={f.rainedWithin4h} onChange={(e) => setF((prev) => ({ ...prev, rainedWithin4h: e.target.checked }))} />
            Yes — may need re-application
          </label>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="observations, conditions, etc." /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit} disabled={!f.product || !f.fieldId || !f.date}>Save</button>
      </div>
    </Modal>
  );
}

// ── AddCustomProductForm ────────────────────────────────────────────────────
function AddCustomProductForm({ onClose, onSave }) {
  const [f, setF] = React.useState({
    name: '', activeIngredient: '', irac: '', iracClass: '', moa: '',
    mobility: 'Contact', pests: '', phi: '', reentry: '', whoClass: 'III',
    resistanceRisk: 'Medium', rateML: '', notes: '',
  });
  const set = (k) => (e) => setF((prev) => ({ ...prev, [k]: e.target.value }));

  function submit() {
    if (!f.name || !f.activeIngredient || !f.irac) return;
    onSave({
      id: `custom_${Date.now()}`,
      name: f.name, activeIngredient: f.activeIngredient, irac: f.irac,
      iracClass: f.iracClass, moa: f.moa,
      mobility: f.mobility,
      pests: f.pests.split(',').map((p) => p.trim()).filter(Boolean),
      phi: f.phi === '' ? null : Number(f.phi),
      reentry: f.reentry === '' ? null : Number(f.reentry),
      whoClass: f.whoClass, resistanceRisk: f.resistanceRisk,
      rateML: f.rateML === '' ? null : Number(f.rateML),
      notes: f.notes,
      _custom: true,
    });
  }

  return (
    <Modal title="Add custom product" sub="Saved to your app — not to the built-in library." onClose={onClose}>
      <div className="form-grid">
        <Field label="Product name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Confidor 200 SL" /></Field>
        <Field label="Active ingredient" span2><input value={f.activeIngredient} onChange={set('activeIngredient')} placeholder="e.g. Imidacloprid 200g/L" /></Field>
        <Field label="IRAC group"><input value={f.irac} onChange={set('irac')} placeholder="e.g. 4A" /></Field>
        <Field label="IRAC class"><input value={f.iracClass} onChange={set('iracClass')} placeholder="e.g. Neonicotinoid" /></Field>
        <Field label="Mode of action" span2><input value={f.moa} onChange={set('moa')} placeholder="e.g. nAChR agonist" /></Field>
        <Field label="Mobility">
          <select value={f.mobility} onChange={set('mobility')}>
            {['Contact','Systemic','Translaminar','Contact + Stomach','Contact + Knockdown'].map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="WHO class">
          <select value={f.whoClass} onChange={set('whoClass')}>
            {['I','II','III','IV'].map((c) => <option key={c} value={c}>WHO {c}</option>)}
          </select>
        </Field>
        <Field label="PHI (days)"><input type="number" value={f.phi} onChange={set('phi')} /></Field>
        <Field label="Re-entry (hrs)"><input type="number" value={f.reentry} onChange={set('reentry')} /></Field>
        <Field label="Default dose (ml/L)"><input type="number" step="0.1" value={f.rateML} onChange={set('rateML')} /></Field>
        <Field label="Resistance risk">
          <select value={f.resistanceRisk} onChange={set('resistanceRisk')}>
            {['Low','Low-Medium','Medium','Medium-High','High','Very Low','N/A'].map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Target pests (comma-separated)" span2><input value={f.pests} onChange={set('pests')} placeholder="e.g. aphids, whitefly, thrips" /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit} disabled={!f.name || !f.activeIngredient || !f.irac}>Add product</button>
      </div>
    </Modal>
  );
}


/* ---------------- Spray & fertigation ---------------- */

export function SprayTab({ rows, fieldName, scopePhi, scopeResistance, onAdd }) {
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Spray &amp; Fertigation</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Log spray / feed</button>
      </div>

      {scopePhi.map((w) => (
        <div className="stale-banner" key={`phi-${w.field.id}`} style={{ marginBottom: 10 }}>
          ⚠ <span><strong>{w.field.name}</strong> — hold harvest {w.daysLeft} more day(s). Pre-harvest interval clears {fmtDate(w.safe)}.</span>
        </div>
      ))}
      {scopeResistance.map((w) => (
        <div className="stale-banner" key={`res-${w.field.id}`} style={{ marginBottom: 10 }}>
          ⚠ <span><strong>{w.field.name}</strong> — last two insecticides both "{w.ai}". Rotate the active ingredient to slow resistance.</span>
        </div>
      ))}

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Field</th><th>Type</th><th>Product</th><th>Active ingredient</th><th>Rate</th><th>Cost (GH₵)</th><th>PHI (d)</th><th>Safe to harvest</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const safe = r.phiDays ? addDaysISO(r.date, r.phiDays) : null;
              const held = safe && daysBetween(todayISO(), safe) > 0;
              return (
                <tr key={r.id}>
                  <td className="mono">{fmtDate(r.date)}</td>
                  <td>{fieldName(r.fieldId)}</td>
                  <td>{r.type}</td>
                  <td>{r.product || '—'}</td>
                  <td>{r.activeIngredient || '—'}</td>
                  <td className="mono">{r.rate || '—'}</td>
                  <td className="mono">{r.cost != null ? num(r.cost, 2) : '—'}</td>
                  <td className="mono">{r.phiDays != null ? r.phiDays : '—'}</td>
                  <td className="mono">{safe ? <span className={held ? 'tag rust' : 'tag green'}>{fmtDate(safe)}</span> : '—'}</td>
                  <td className="notes">{r.notes || ''}</td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={10} className="empty">No sprays or feeds logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">Log the pre-harvest interval (PHI) from the product label — the app then blocks that field from "safe to harvest" until enough days have passed.</p>
    </>
  );
}

export function SprayForm({ fields, inputStock = [], defaultField, prefill, onClose, onSave }) {
  const [f, setF] = useState({
    date: todayISO(), fieldId: defaultField, type: prefill?.type || 'Insecticide',
    product: prefill?.product || '', activeIngredient: '', rate: prefill?.rate || '',
    quantityUsed: '', cost: '', phiDays: '', notes: prefill?.notes || '',
    windCondition: '', rainCondition: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const safePreview = f.phiDays !== '' ? addDaysISO(f.date, f.phiDays) : null;

  // When a stock product is selected, auto-fill active ingredient if available
  function handleProductSelect(e) {
    const name = e.target.value;
    const matched = inputStock.find((i) => i.name === name);
    setF((prev) => ({
      ...prev,
      product: name,
      activeIngredient: matched?.activeIngredient || matched?.notes || prev.activeIngredient,
    }));
  }

  function submit() {
    if (!f.date || !f.fieldId) return;
    onSave({
      id: newId(), date: f.date, fieldId: f.fieldId, type: f.type,
      product: f.product || null, activeIngredient: f.activeIngredient || null, rate: f.rate || null,
      quantityUsed: f.quantityUsed === '' ? null : Number(f.quantityUsed),
      cost: f.cost === '' ? null : Number(f.cost),
      phiDays: f.phiDays === '' ? null : Number(f.phiDays), notes: f.notes || null,
      windCondition: f.windCondition || null,
      rainCondition: f.rainCondition || null,
    });
  }

  const stockNames = inputStock.map((i) => i.name).filter(Boolean);

  return (
    <Modal
      title={prefill ? 'Log spray — from programme' : 'Log spray / feed'}
      sub={prefill
        ? 'Pre-filled from the spray programme — check the rate and add cost before saving.'
        : (safePreview ? `Safe to harvest from ${fmtDate(safePreview)}.` : 'Set a PHI to auto-flag the harvest hold.')}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>
        <Field label="Type">
          <select value={f.type} onChange={set('type')}>
            {SPRAY_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Product">
          {stockNames.length > 0 ? (
            <select value={f.product} onChange={handleProductSelect}>
              <option value="">— choose from stock —</option>
              {stockNames.map((n) => <option key={n} value={n}>{n}</option>)}
              <option value="__other__">Other (type below)</option>
            </select>
          ) : null}
          {(f.product === '__other__' || stockNames.length === 0) && (
            <input
              value={f.product === '__other__' ? '' : f.product}
              onChange={(e) => setF({ ...f, product: e.target.value })}
              placeholder="e.g. Priazox Plus"
              style={{ marginTop: stockNames.length > 0 ? 6 : 0 }}
            />
          )}
          {stockNames.length > 0 && f.product && f.product !== '__other__' && (() => {
            const inp = inputStock.find((i) => i.name === f.product);
            if (!inp) return null;
            const qty = Number(inp.quantityOnHand) || 0;
            return (
              <span style={{ fontSize: 12, color: qty < 50 ? 'var(--rust)' : 'var(--text-faint)', marginTop: 4, display: 'block' }}>
                Stock: {qty} {inp.unit || 'ml'} remaining
              </span>
            );
          })()}
        </Field>
        <Field label="Active ingredient"><input value={f.activeIngredient} onChange={set('activeIngredient')} placeholder="e.g. Imidacloprid" /></Field>
        <Field label="Rate"><input value={f.rate} onChange={set('rate')} placeholder="e.g. 5ml / 15L" /></Field>
        <Field label="Qty used (ml/g)"><input type="number" step="0.01" value={f.quantityUsed} onChange={set('quantityUsed')} placeholder="deducts from input stock" /></Field>
        <Field label="Cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} /></Field>
        <Field label="Pre-harvest interval (days)"><input type="number" value={f.phiDays} onChange={set('phiDays')} placeholder="from label" /></Field>
        <Field label="🌬 Wind conditions">
          <select value={f.windCondition} onChange={set('windCondition')}>
            <option value="">— not recorded —</option>
            <option value="Calm">Calm (ideal)</option>
            <option value="Light breeze">Light breeze (&lt;10 km/h)</option>
            <option value="Moderate wind">Moderate wind (10–20 km/h)</option>
            <option value="Strong wind">Strong wind (&gt;20 km/h, avoid spray)</option>
          </select>
        </Field>
        <Field label="🌧 Rain within 4h?">
          <select value={f.rainCondition} onChange={set('rainCondition')}>
            <option value="">— not recorded —</option>
            <option value="No rain">No rain</option>
            <option value="Light drizzle after">Light drizzle after spray</option>
            <option value="Heavy rain — reapply">Heavy rain — reapply needed</option>
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}
