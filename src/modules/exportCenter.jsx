import { useMemo, useState } from 'react';
import { Field, useToastConfirm } from './common';
import { downloadCSV, fmtDate, nextInvoiceNumber, num, toCSV, todayISO } from './storage';
import { newId } from './cropHelpers';


/* ---------------- Export Center dataset definitions ---------------- */

function buildExportDatasets(data) {
  const p = data.pepper || {};
  const g = data.goats || {};
  const flockName = (id) => (data.flocks || []).find((f) => f.id === id)?.flockName || id || '—';
  const fieldName = (id) => (p.fields || []).find((f) => f.id === id)?.name || id || '—';
  const staffName = (id) => (data.staff || []).find((s) => s.id === id)?.name || '—';
  const goatName = (id) => { const a = (g.animals || []).find((x) => x.id === id); return a ? (a.name || a.tag) : '—'; };

  return [
    {
      key: 'dailyLog', label: 'Poultry — Daily Log', rows: data.dailyLog || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'birdAge', label: 'Bird Age' }, { key: 'opening', label: 'Opening' },
        { key: 'mortality', label: 'Mortality' }, { key: 'mortalityCause', label: 'Cause' },
        { key: 'culls', label: 'Culls' }, { key: 'closing', label: 'Closing' },
        { key: 'feedGiven', label: 'Feed Given (kg)' }, { key: 'waterGiven', label: 'Water (L)' },
        { key: 'lightHours', label: 'Light (h)' }, { key: 'eggs', label: 'Eggs' },
        { key: 'eggsCracked', label: 'Eggs Cracked' }, { key: 'medication', label: 'Medication' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'feed', label: 'Poultry — Feed Purchases', rows: data.feed || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'feedType', label: 'Feed Type' }, { key: 'purchased', label: 'Purchased (kg)' },
        { key: 'adjustment', label: 'Adjustment (kg)' }, { key: 'cost', label: 'Cost (GH₵)' },
        { key: 'supplier', label: 'Supplier' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'meds', label: 'Poultry — Medications', rows: data.meds || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'drug', label: 'Drug' }, { key: 'purpose', label: 'Purpose' }, { key: 'dosage', label: 'Dosage' },
        { key: 'start', label: 'Start' }, { key: 'end', label: 'End' }, { key: 'duration', label: 'Duration (d)' },
        { key: 'daysGiven', label: 'Days Given', get: (r) => (r.daysGiven || []).length },
        { key: 'by', label: 'By' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'vax', label: 'Poultry — Vaccinations', rows: data.vax || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'disease', label: 'Disease' }, { key: 'vaccine', label: 'Vaccine' }, { key: 'method', label: 'Method' },
        { key: 'status', label: 'Status', get: (r) => r.status || 'done' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'weightSamples', label: 'Poultry — Growth Samples', rows: data.weightSamples || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'sampleSize', label: 'Sample Size' }, { key: 'avgWeightG', label: 'Avg Weight (g)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'sales', label: 'Poultry — Sales', rows: data.sales || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'item', label: 'Item' }, { key: 'quantity', label: 'Quantity' }, { key: 'unitPrice', label: 'Unit Price' },
        { key: 'amount', label: 'Amount (GH₵)' }, { key: 'buyer', label: 'Buyer' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'litter', label: 'Poultry — Litter & Manure', rows: data.litter || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'action', label: 'Action' }, { key: 'material', label: 'Material' }, { key: 'quantity', label: 'Qty (bags)' },
        { key: 'condition', label: 'Condition' }, { key: 'cost', label: 'Cost (GH₵)' },
        { key: 'toField', label: 'To Field' }, { key: 'batchLabel', label: 'Batch Label' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'scouting', label: 'Bell Pepper — Scouting', rows: p.scouting || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'fieldId', label: 'Field', get: (r) => fieldName(r.fieldId) },
        { key: 'pest', label: 'Pest / Issue' }, { key: 'severity', label: 'Severity' },
        { key: 'pctAffected', label: '% Affected' }, { key: 'action', label: 'Action' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'sprays', label: 'Bell Pepper — Spray & Fertigation', rows: p.sprays || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'fieldId', label: 'Field', get: (r) => fieldName(r.fieldId) },
        { key: 'type', label: 'Type' }, { key: 'product', label: 'Product' }, { key: 'activeIngredient', label: 'Active Ingredient' },
        { key: 'rate', label: 'Rate' }, { key: 'cost', label: 'Cost (GH₵)' }, { key: 'phiDays', label: 'PHI (d)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'harvests', label: 'Bell Pepper — Harvest & Sales', rows: p.harvests || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'fieldId', label: 'Field', get: (r) => fieldName(r.fieldId) },
        { key: 'weightKg', label: 'Weight (kg)' }, { key: 'grade', label: 'Grade' }, { key: 'pricePerKg', label: 'Price/kg' },
        { key: 'buyer', label: 'Buyer' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'manureReadings', label: 'Bell Pepper — Manure Readings', rows: p.manureReadings || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'location', label: 'Location' }, { key: 'moisture', label: 'Moisture %' },
        { key: 'ec', label: 'EC' }, { key: 'ph', label: 'pH' }, { key: 'n', label: 'N' }, { key: 'p', label: 'P' }, { key: 'k', label: 'K' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'soilReadings', label: 'Bell Pepper — Soil Readings', rows: p.soilReadings || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'fieldId', label: 'Field', get: (r) => fieldName(r.fieldId) },
        { key: 'location', label: 'Location' }, { key: 'moisture', label: 'Moisture %' },
        { key: 'ec', label: 'EC' }, { key: 'ph', label: 'pH' }, { key: 'n', label: 'N' }, { key: 'p', label: 'P' }, { key: 'k', label: 'K' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'batches', label: 'Bell Pepper — Planting Batches', rows: p.batches || [],
      columns: [
        { key: 'fieldId', label: 'Field', get: (r) => fieldName(r.fieldId) }, { key: 'batchLabel', label: 'Batch' },
        { key: 'variety', label: 'Variety' }, { key: 'transplantDate', label: 'Transplanted' },
        { key: 'closedDate', label: 'Closed' }, { key: 'plantCount', label: 'Plants' },
        { key: 'setupCost', label: 'Setup Cost (GH₵)' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'nurseryBatches', label: 'Bell Pepper — Nursery', rows: p.nurseryBatches || [],
      columns: [
        { key: 'batchLabel', label: 'Batch' }, { key: 'variety', label: 'Variety' }, { key: 'seedSowDate', label: 'Sown' },
        { key: 'method', label: 'Method' }, { key: 'quantitySown', label: 'Qty Sown' },
        { key: 'germinationDate', label: 'Germination Date' }, { key: 'germinationPct', label: 'Germination %' },
        { key: 'expectedNurseryDays', label: 'Expected Days' }, { key: 'status', label: 'Status' },
        { key: 'transplantedDate', label: 'Transplanted' },
        { key: 'transplantedToFieldId', label: 'Transplanted To', get: (r) => (r.transplantedToFieldId ? fieldName(r.transplantedToFieldId) : '') },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'inputs', label: 'Bell Pepper — Input Stock', rows: p.inputs || [],
      columns: [
        { key: 'name', label: 'Name' }, { key: 'type', label: 'Type' }, { key: 'activeIngredient', label: 'Active Ingredient' },
        { key: 'quantity', label: 'Quantity' }, { key: 'unit', label: 'Unit' }, { key: 'reorderAt', label: 'Reorder At' },
        { key: 'unitCost', label: 'Unit Cost (GH₵)' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'expenses', label: 'Whole Farm — Expenses, Fuel & Structures', rows: data.expenses || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'category', label: 'Category' }, { key: 'description', label: 'Description' },
        { key: 'amount', label: 'Amount (GH₵)' }, { key: 'capital', label: 'Structure?', get: (r) => (r.capital ? 'Yes' : 'No') },
        { key: 'usefulLifeYears', label: 'Useful Life (yr)' }, { key: 'scope', label: 'Enterprise' }, { key: 'target', label: 'Target' },
        { key: 'staffId', label: 'Staff', get: (r) => (r.staffId ? staffName(r.staffId) : '') },
        { key: 'liters', label: 'Fuel Liters' }, { key: 'pricePerLiter', label: 'Fuel Price/L' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'staff', label: 'Whole Farm — Staff', rows: data.staff || [],
      columns: [
        { key: 'name', label: 'Name' }, { key: 'role', label: 'Role' }, { key: 'phone', label: 'Phone' },
        { key: 'payType', label: 'Pay Type' }, { key: 'rate', label: 'Rate (GH₵)' }, { key: 'startDate', label: 'Started' },
        { key: 'status', label: 'Status' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'invoices', label: 'Whole Farm — Invoices & Receipts', rows: data.invoices || [],
      columns: [
        { key: 'docNumber', label: 'No.' }, { key: 'kind', label: 'Type' }, { key: 'date', label: 'Date' },
        { key: 'buyerName', label: 'Buyer' }, { key: 'buyerPhone', label: 'Phone' }, { key: 'item', label: 'Item' },
        { key: 'quantity', label: 'Qty' }, { key: 'unitPrice', label: 'Unit Price' }, { key: 'amount', label: 'Amount (GH₵)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'bsf', label: 'Whole Farm — BSF Larvae', rows: (data.bsf?.batches || []),
      columns: [
        { key: 'batchLabel', label: 'Batch' }, { key: 'startDate', label: 'Started' },
        { key: 'substrateType', label: 'Substrate' }, { key: 'substrateKg', label: 'Substrate (kg)' },
        { key: 'harvestDate', label: 'Harvested' }, { key: 'larvaeHarvestedKg', label: 'Larvae (kg)' },
        { key: 'driedKg', label: 'Dried (kg)' }, { key: 'usedFor', label: 'Used For' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'ownerLoans', label: 'Whole Farm — Owner Loans', rows: (data.ownerLoans?.loans || []),
      columns: [
        { key: 'label', label: 'Loan' }, { key: 'date', label: 'Date' }, { key: 'principal', label: 'Principal (GH₵)' },
        { key: 'interestRatePct', label: 'Rate (%/yr)' }, { key: 'scope', label: 'Enterprise' }, { key: 'target', label: 'Target' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'loanRepayments', label: 'Whole Farm — Loan Repayments', rows: (data.ownerLoans?.repayments || []),
      columns: [
        { key: 'date', label: 'Date' }, { key: 'loanId', label: 'Loan ID' }, { key: 'amount', label: 'Amount (GH₵)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'customFarms', label: 'My Farms — Registry', rows: (data.customFarms || []),
      columns: [
        { key: 'name', label: 'Farm' }, { key: 'category', label: 'Category' }, { key: 'subtype', label: 'Type' },
        { key: 'startDate', label: 'Started' }, { key: 'location', label: 'Location' }, { key: 'status', label: 'Status' },
        { key: 'headcount', label: 'Headcount' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'customFarmFields', label: 'My Farms — Fields',
      rows: (data.customFarms || []).flatMap((f) => (f.fields || []).map((fl) => ({ ...fl, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'name', label: 'Field' }, { key: 'sizeAcres', label: 'Size (acres)' },
        { key: 'transplantDate', label: 'Planted' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'customFarmScouting', label: 'My Farms — Scouting',
      rows: (data.customFarms || []).flatMap((f) => (f.scouting || []).map((e) => ({ ...e, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'date', label: 'Date' }, { key: 'severity', label: 'Severity' },
        { key: 'notes', label: 'Observation' },
      ],
    },
    {
      key: 'customFarmHarvests', label: 'My Farms — Harvests',
      rows: (data.customFarms || []).flatMap((f) => (f.harvests || []).map((e) => ({ ...e, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'date', label: 'Date' }, { key: 'quantityKg', label: 'Quantity (kg)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'customFarmHealth', label: 'My Farms — Livestock Health',
      rows: (data.customFarms || []).flatMap((f) => (f.healthLog || []).map((e) => ({ ...e, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'date', label: 'Date' }, { key: 'type', label: 'Type' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'customFarmFeed', label: 'My Farms — Livestock Feed',
      rows: (data.customFarms || []).flatMap((f) => (f.feedLog || []).map((e) => ({ ...e, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'date', label: 'Date' }, { key: 'feedType', label: 'Feed' },
        { key: 'quantityKg', label: 'Quantity (kg)' }, { key: 'cost', label: 'Cost (GHS)' },
      ],
    },
    {
      key: 'customFarmSales', label: 'My Farms — Livestock Sales',
      rows: (data.customFarms || []).flatMap((f) => (f.salesLog || []).map((e) => ({ ...e, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'date', label: 'Date' }, { key: 'quantity', label: 'Quantity' },
        { key: 'amount', label: 'Amount (GHS)' }, { key: 'buyer', label: 'Buyer' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatAnimals', label: 'Goats — Herd Registry', rows: g.animals || [],
      columns: [
        { key: 'tag', label: 'Tag' }, { key: 'name', label: 'Name' }, { key: 'sex', label: 'Sex' },
        { key: 'breed', label: 'Breed' }, { key: 'dob', label: 'DOB' }, { key: 'source', label: 'Source' },
        { key: 'acquiredDate', label: 'Acquired' }, { key: 'cost', label: 'Cost (GH₵)' },
        { key: 'sireId', label: 'Sire', get: (r) => (r.sireId ? goatName(r.sireId) : '') },
        { key: 'damId', label: 'Dam', get: (r) => (r.damId ? goatName(r.damId) : '') },
        { key: 'bloodline', label: 'Bloodline' }, { key: 'status', label: 'Status' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatHeats', label: 'Goats — Heat Observations', rows: g.heats || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'doeId', label: 'Doe', get: (r) => goatName(r.doeId) },
        { key: 'intensity', label: 'Intensity' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatMatings', label: 'Goats — Matings', rows: g.matings || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'doeId', label: 'Doe', get: (r) => goatName(r.doeId) },
        { key: 'buckId', label: 'Buck', get: (r) => goatName(r.buckId) },
        { key: 'inbreedingLevel', label: 'Pedigree Check' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatKiddings', label: 'Goats — Kiddings', rows: g.kiddings || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'doeId', label: 'Doe', get: (r) => goatName(r.doeId) },
        { key: 'liveKids', label: 'Live Kids' }, { key: 'stillborn', label: 'Stillborn' },
        { key: 'males', label: 'Males' }, { key: 'females', label: 'Females' },
        { key: 'avgBirthWeightKg', label: 'Avg Birth Weight (kg)' }, { key: 'complications', label: 'Complications' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatKidMortality', label: 'Goats — Kid Mortality', rows: g.kidMortality || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'doeId', label: 'Dam', get: (r) => goatName(r.doeId) },
        { key: 'cause', label: 'Cause' }, { key: 'stage', label: 'Stage' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatHealth', label: 'Goats — Health Log', rows: g.health || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'animalId', label: 'Animal', get: (r) => goatName(r.animalId) },
        { key: 'type', label: 'Type' }, { key: 'product', label: 'Product' }, { key: 'dosage', label: 'Dosage' },
        { key: 'score', label: 'Score' }, { key: 'diagnosis', label: 'Diagnosis' }, { key: 'cost', label: 'Cost (GH₵)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatWeights', label: 'Goats — Weight Samples', rows: g.weights || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'animalId', label: 'Animal', get: (r) => goatName(r.animalId) },
        { key: 'weightKg', label: 'Weight (kg)' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatSales', label: 'Goats — Sales', rows: g.sales || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'animalId', label: 'Animal', get: (r) => goatName(r.animalId) },
        { key: 'buyer', label: 'Buyer' }, { key: 'weightKg', label: 'Weight (kg)' }, { key: 'price', label: 'Price (GH₵)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
  ];
}

export function ExportCenterTab({ data, onNewInvoice, onDeleteInvoice }) {
  const { showToast, askConfirm } = useToastConfirm();
  const datasets = useMemo(() => buildExportDatasets(data), [data]);
  const nonEmpty = datasets.filter((d) => d.rows.length > 0);
  const invoices = [...(data.invoices || [])].sort((a, b) => new Date(b.date) - new Date(a.date));

  function exportOne(ds) {
    const csv = toCSV(ds.rows, ds.columns);
    downloadCSV(`ai-farms-${ds.key}-${todayISO()}.csv`, csv);
  }

  function exportAll() {
    if (!nonEmpty.length) {
      showToast('Nothing to export yet — add some records first.');
      return;
    }
    nonEmpty.forEach((ds, i) => setTimeout(() => exportOne(ds), i * 250));
    showToast(`Downloading ${nonEmpty.length} CSV file(s) — allow multiple downloads if your browser asks.`, 'green');
  }

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Documents</h3>
        <button className="btn btn-green" onClick={onNewInvoice}>+ New Invoice / Receipt</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 14 }}>
        Every sale in Sales &amp; Profit and Harvest &amp; Sales has an <strong>Invoice</strong> button that
        pre-fills one of these from the record — or start a blank one here for anything not logged yet.
      </p>
      {invoices.length > 0 && (
        <div className="table-wrap" style={{ marginBottom: 24 }}>
          <table className="data">
            <thead><tr><th>No.</th><th>Type</th><th>Date</th><th>Buyer</th><th>Item</th><th>Amount</th><th></th></tr></thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id}>
                  <td className="mono">{i.docNumber}</td>
                  <td><span className={`tag ${i.kind === 'receipt' ? 'green' : 'gold'}`}>{i.kind === 'receipt' ? 'Receipt' : 'Invoice'}</span></td>
                  <td className="mono">{fmtDate(i.date)}</td>
                  <td>{i.buyerName}</td>
                  <td>{i.item}</td>
                  <td className="mono">GH₵ {num(i.amount, 2)}</td>
                  <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this record? The buyer keeps any copy already printed.')) onDeleteInvoice(i.id); }}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Export Center</h3>
        <button className="btn btn-gold" onClick={exportAll} disabled={!nonEmpty.length}>⤓ Export everything</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 18 }}>
        Each dataset downloads as its own CSV file — opens straight in Excel, Google Sheets, or any
        spreadsheet app. Useful for your own analysis, or handing records to a bank, buyer, or co-op.
      </p>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Dataset</th><th>Records</th><th></th></tr></thead>
          <tbody>
            {datasets.map((ds) => (
              <tr key={ds.key}>
                <td>{ds.label}</td>
                <td className="mono">{num(ds.rows.length)}</td>
                <td>
                  <button className="link-btn" disabled={!ds.rows.length} onClick={() => exportOne(ds)}>
                    {ds.rows.length ? 'Export CSV' : 'No data'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ============================================================= */
/* ===================== INVOICE / RECEIPT ======================= */
/* ============================================================= */

/**
 * A printable invoice or receipt. The preview IS what prints — a
 * `.invoice-print` wrapper plus a print stylesheet hides everything else on
 * the page, so "Print / Save as PDF" uses the phone's own print dialog
 * (Android's has "Save as PDF" built in) rather than a bundled PDF library.
 */
export function InvoiceModal({ prefill, invoices, farmProfile, onSave, onClose }) {
  const [kind, setKind] = useState(prefill?.kind || 'invoice'); // 'invoice' | 'receipt'
  const [f, setF] = useState({
    date: prefill?.date || todayISO(),
    buyerName: prefill?.buyerName || '',
    buyerPhone: prefill?.buyerPhone || '',
    item: prefill?.item || '',
    quantity: prefill?.quantity ?? '',
    unitPrice: prefill?.unitPrice ?? '',
    amount: prefill?.amount ?? '',
    notes: prefill?.notes || '',
  });
  const [docNumber, setDocNumber] = useState(() => nextInvoiceNumber(invoices, kind, f.date));

  function switchKind(next) {
    setKind(next);
    setDocNumber(nextInvoiceNumber(invoices, next, f.date));
  }

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const autoAmount = (Number(f.quantity) || 0) * (Number(f.unitPrice) || 0);
  const amount = f.amount !== '' ? Number(f.amount) : autoAmount;
  const paid = kind === 'receipt';

  function handlePrint() {
    if (!f.buyerName || !f.item) return;
    onSave({
      id: newId(), kind, docNumber, date: f.date,
      buyerName: f.buyerName, buyerPhone: f.buyerPhone || null,
      item: f.item, quantity: f.quantity === '' ? null : Number(f.quantity),
      unitPrice: f.unitPrice === '' ? null : Number(f.unitPrice),
      amount, notes: f.notes || null,
    });
    // Let the saved state settle before the browser's print dialog opens.
    setTimeout(() => window.print(), 50);
  }

  return (
    <div className="confirm-overlay" onClick={onClose}>
      <div className="invoice-shell" onClick={(e) => e.stopPropagation()}>
        <div className="invoice-editor no-print">
          <div className="panel-head" style={{ marginBottom: 12 }}>
            <h3 style={{ fontSize: 16 }}>New {kind === 'receipt' ? 'Receipt' : 'Invoice'}</h3>
            <button className="link-btn" onClick={onClose}>Close</button>
          </div>
          <div className="kind-toggle">
            <button className={kind === 'invoice' ? 'active' : ''} onClick={() => switchKind('invoice')}>Invoice (payment due)</button>
            <button className={kind === 'receipt' ? 'active' : ''} onClick={() => switchKind('receipt')}>Receipt (paid)</button>
          </div>
          <div className="form-grid">
            <Field label="Doc number"><input value={docNumber} onChange={(e) => setDocNumber(e.target.value)} /></Field>
            <Field label="Date"><input type="date" value={f.date} onChange={(e) => { set('date')(e); setDocNumber(nextInvoiceNumber(invoices, kind, e.target.value)); }} /></Field>
            <Field label="Buyer name"><input value={f.buyerName} onChange={set('buyerName')} /></Field>
            <Field label="Buyer phone"><input value={f.buyerPhone} onChange={set('buyerPhone')} /></Field>
            <Field label="Item"><input value={f.item} onChange={set('item')} /></Field>
            <Field label="Quantity"><input type="number" value={f.quantity} onChange={set('quantity')} /></Field>
            <Field label="Unit price (GH₵)"><input type="number" step="0.01" value={f.unitPrice} onChange={set('unitPrice')} /></Field>
            <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} placeholder={autoAmount ? `auto ${num(autoAmount, 2)}` : 'or type total'} /></Field>
            <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="payment method, delivery details..." /></Field>
          </div>
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-gold" onClick={handlePrint} disabled={!f.buyerName || !f.item}>
              ⤓ Save &amp; Print / Save as PDF
            </button>
          </div>
        </div>

        <div className="invoice-print">
          <div className="invoice-head">
            <div>
              <div className="invoice-biz-name">{(farmProfile.farmName || 'MY FARM').toUpperCase()}</div>
              {farmProfile.location && <div className="invoice-biz-line">{farmProfile.location}</div>}
              {farmProfile.email && <div className="invoice-biz-line">{farmProfile.email}</div>}
              {farmProfile.phone && <div className="invoice-biz-line">WhatsApp: {farmProfile.phone}</div>}
            </div>
            <div className="invoice-title-block">
              <div className="invoice-title">{kind === 'receipt' ? 'RECEIPT' : 'INVOICE'}</div>
              <div className="invoice-meta">No. {docNumber}</div>
              <div className="invoice-meta">Date: {fmtDate(f.date)}</div>
            </div>
          </div>
          <div className="invoice-rule" />
          <div className="invoice-billto">
            <div className="invoice-billto-label">BILLED TO</div>
            <div>{f.buyerName || '—'}</div>
            {f.buyerPhone && <div>{f.buyerPhone}</div>}
          </div>
          <table className="invoice-table">
            <thead><tr><th>Item</th><th>Qty</th><th>Unit Price (GH₵)</th><th>Amount (GH₵)</th></tr></thead>
            <tbody>
              <tr>
                <td>{f.item || '—'}</td>
                <td>{f.quantity !== '' ? num(f.quantity) : '—'}</td>
                <td>{f.unitPrice !== '' ? num(f.unitPrice, 2) : '—'}</td>
                <td>{num(amount, 2)}</td>
              </tr>
            </tbody>
          </table>
          <div className="invoice-total">TOTAL &nbsp; <span>GH₵ {num(amount, 2)}</span></div>
          <div className={`invoice-status ${paid ? 'paid' : 'due'}`}>{paid ? 'PAID IN FULL' : 'PAYMENT DUE'}</div>
          {f.notes && <div className="invoice-notes">{f.notes}</div>}
          <div className="invoice-footer">Thank you for your business — {farmProfile.farmName || 'us'}{farmProfile.location ? `, ${farmProfile.location}` : ''}.</div>
        </div>
      </div>
    </div>
  );
}
