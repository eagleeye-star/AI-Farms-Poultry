import React, { useState, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';

// ── helpers ────────────────────────────────────────────────
const emId  = () => `em_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
const emDate = (offset=0) => { const d=new Date(); d.setDate(d.getDate()+offset); return d.toISOString().slice(0,10); };
const fmtD  = (s) => { if(!s) return '—'; const d=new Date(s); return d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}); };
const ghc   = (n) => `GH₵ ${Number(n||0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,',')}`;
const num2  = (n) => Number(n||0).toLocaleString('en-GH',{minimumFractionDigits:0,maximumFractionDigits:1});
const clamp = (v,min,max) => Math.min(Math.max(v,min),max);
const addDays=(s,n)=>{ const d=new Date(s); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10); };
const daysBetween=(a,b)=>Math.round((new Date(b)-new Date(a))/(1000*60*60*24));

import { salePieces, deliveredWithoutSale, lastPriceFor, fmtPieces } from './eggStock';
import { creditInfo, DEFAULT_CREDIT_DAYS } from './creditLogic';
import { eggProductionFromLog, mergeProduction, addDashboardEggOrder, deliverEggOrder, defaultEggMarket, isOpen, reqDateOf } from './eggMarketLogic';
export { eggProductionFromLog, mergeProduction, addDashboardEggOrder, deliverEggOrder, defaultEggMarket };

const ORDER_STATUSES = ['Pending','Partial','Fulfilled','Cancelled'];
const CUSTOMER_CATS  = ['Reseller','Retailer','Wholesaler','Hotel/Restaurant','Individual','Other'];
const PAYMENT_TERMS_OPTS = ['Cash on delivery','Prepaid','Net 7','Net 14','Net 30'];

// ── alert engine ────────────────────────────────────────────
function computeAlerts(orders, production, settings, stockCrates) {
  const alerts = [];
  const today = emDate();

  // stock from recent production
  const last3 = production
    .filter(p => p.date >= addDays(today,-3))
    .reduce((s,p) => s + (p.crates||0), 0);

  const pending = orders.filter(o => o.status==='Pending' || o.status==='Partial');
  const pendingCrates = pending.reduce((s,o)=>s+(o.crates||0),0);
  // Real stock from the Laying & eggs ledger (collected - cracked - sold - delivered).
  // Falls back to the old 3-day estimate only if the app did not pass a stock figure.
  const haveStock = typeof stockCrates === 'number';
  const stock = (haveStock ? stockCrates : last3) - pendingCrates;

  if (stock < (settings.lowStockAlertCrates||5))
    alerts.push({ type:'danger', msg: haveStock
      ? `Low stock: ${num2(clamp(stockCrates,-999,9999))} crates in stock vs ${num2(pendingCrates)} crates on pending orders (${num2(stock)} left after orders)`
      : `Low stock: ~${clamp(stock,0,999)} crates available vs pending orders` });

  pending.forEach(o => {
    if(o.dueDate && o.dueDate < today)
      alerts.push({ type:'warning', msg:`Overdue: Order #${o.ref||o.id.slice(-4)} for ${o.customerName||'unknown'} (due ${fmtD(o.dueDate)})` });
  });

  const demand3 = settings.demand3DayMax || 80;
  const prod3   = last3;
  if (prod3 < demand3 * 0.8)
    alerts.push({ type:'info', msg:`Production (${prod3} crates/3d) may fall short of 3-day demand (~${demand3} crates)` });

  return alerts;
}

// ── stat card ────────────────────────────────────────────────
function EMStatCard({ label, value, sub, color='var(--gold)' }) {
  return (
    <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:'14px 18px',minWidth:120,flex:'1 1 130px'}}>
      <div style={{fontSize:11,color:'var(--text-muted)',marginBottom:4}}>{label}</div>
      <div style={{fontSize:22,fontWeight:700,color}}>{value}</div>
      {sub && <div style={{fontSize:11,color:'var(--text-muted)',marginTop:2}}>{sub}</div>}
    </div>
  );
}

// ── input helper ─────────────────────────────────────────────
function EMInput({ label, type='text', value, onChange, options, required, placeholder, min, step }) {
  const inp = options
    ? <select value={value} onChange={e=>onChange(e.target.value)}
        style={{width:'100%',padding:'7px 10px',borderRadius:6,border:'1px solid var(--border)',
                background:'var(--input-bg)',color:'var(--text)',fontSize:13}}>
        {options.map(o=><option key={o}>{o}</option>)}
      </select>
    : <input type={type} value={value} onChange={e=>onChange(e.target.value)}
        placeholder={placeholder} required={required} min={min} step={step}
        style={{width:'100%',padding:'7px 10px',borderRadius:6,border:'1px solid var(--border)',
                background:'var(--input-bg)',color:'var(--text)',fontSize:13,boxSizing:'border-box'}} />;
  return (
    <label style={{display:'block',marginBottom:10}}>
      <div style={{fontSize:12,color:'var(--text-muted)',marginBottom:3}}>{label}{required&&' *'}</div>
      {inp}
    </label>
  );
}

// ── daily chart builder ────────────────────────────────────────
function buildDailyChart(production, orders, days=14) {
  const today = emDate();
  return Array.from({length:days},(_,i)=>{
    const date = addDays(today, -(days-1-i));
    const prod  = production.filter(p=>p.date===date).reduce((s,p)=>s+(p.crates||0),0);
    const sold  = orders.filter(o=>o.fulfilledDate===date).reduce((s,o)=>s+(o.crates||0),0);
    return { date: date.slice(5), produced: prod, sold };
  });
}

// ══════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ══════════════════════════════════════════════════════════════

// ── Dashboard ─────────────────────────────────────────────────
function EMDashboard({ data, settings, stockCrates }) {
  const { customers=[], orders=[], production=[] } = data;
  const today = emDate();
  const alerts = computeAlerts(orders, production, settings, stockCrates);

  const todayProd   = production.filter(p=>p.date===today).reduce((s,p)=>s+(p.crates||0),0);
  const weekProd    = production.filter(p=>p.date>=addDays(today,-7)).reduce((s,p)=>s+(p.crates||0),0);
  const monthProd   = production.filter(p=>p.date>=addDays(today,-30)).reduce((s,p)=>s+(p.crates||0),0);
  const pendingOrds = orders.filter(o=>o.status==='Pending'||o.status==='Partial').length;
  const monthRev    = orders.filter(o=>o.fulfilledDate>=addDays(today,-30))
                            .reduce((s,o)=>s+(o.total||0),0);

  const chartData = buildDailyChart(production, orders, 14);

  return (
    <div>
      {alerts.length>0 && (
        <div style={{marginBottom:16}}>
          {alerts.map((a,i)=>(
            <div key={i} style={{padding:'9px 14px',borderRadius:7,marginBottom:6,fontSize:13,
              background: a.type==='danger'?'#4a1515':a.type==='warning'?'#3a3010':'#1a2a3a',
              borderLeft:`4px solid ${a.type==='danger'?'#e55':'#D4A537'}`,color:'var(--text)'}}>
              {a.type==='danger'?'🚨':a.type==='warning'?'⚠️':'ℹ️'} {a.msg}
            </div>
          ))}
        </div>
      )}
      <div style={{display:'flex',flexWrap:'wrap',gap:12,marginBottom:20}}>
        <EMStatCard label="Today's Production" value={`${todayProd} crates`} sub={`${todayProd*(settings.crateSize||30)} eggs`} />
        <EMStatCard label="This Week" value={`${weekProd} crates`} sub="production" />
        <EMStatCard label="30-day Revenue" value={ghc(monthRev)} color="#4caf50" />
        <EMStatCard label="Pending Orders" value={pendingOrds} sub="orders" color={pendingOrds>0?'#e55':'var(--gold)'} />
        <EMStatCard label="Customers" value={customers.length} />
        <EMStatCard label="30-day Production" value={`${monthProd} crates`} />
      </div>
      <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:16,marginBottom:20}}>
        <div style={{fontWeight:600,marginBottom:12,color:'var(--gold)'}}>14-Day Production vs Sales</div>
        <ResponsiveContainer width="100%" height={220}>
          <ComposedChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="date" tick={{fontSize:11,fill:'var(--text-muted)'}} />
            <YAxis tick={{fontSize:11,fill:'var(--text-muted)'}} />
            <Tooltip contentStyle={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:6}} />
            <Legend />
            <Bar dataKey="produced" fill="#D4A537" name="Produced (crates)" radius={[3,3,0,0]} />
            <Line type="monotone" dataKey="sold" stroke="#4caf50" strokeWidth={2} name="Sold (crates)" dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ── Orders ────────────────────────────────────────────────────
function EMOrderForm({ customers, onSave, onCancel, initial }) {
  const [form, setForm] = useState(initial || {
    customerId:'', customerName:'', crates:1, pricePerCrate:40,
    status:'Pending', dueDate: emDate(1), requestedDate: emDate(), fulfilledDate:'', notes:'', paymentTerm:'Cash on delivery'
  });
  const f = (k,v) => setForm(p=>({...p,[k]:v}));
  const total = (form.crates||0) * (form.pricePerCrate||0);

  const handleCustomer = (id) => {
    const c = customers.find(c=>c.id===id);
    f('customerId', id);
    f('customerName', c ? c.name : '');
  };

  return (
    <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:20,marginBottom:16}}>
      <div style={{fontWeight:600,marginBottom:14,color:'var(--gold)'}}>{initial?'Edit':'New'} Order</div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 16px'}}>
        <div>
          <label style={{display:'block',marginBottom:10}}>
            <div style={{fontSize:12,color:'var(--text-muted)',marginBottom:3}}>Customer *</div>
            <select value={form.customerId} onChange={e=>handleCustomer(e.target.value)}
              style={{width:'100%',padding:'7px 10px',borderRadius:6,border:'1px solid var(--border)',
                      background:'var(--input-bg)',color:'var(--text)',fontSize:13}}>
              <option value="">— select customer —</option>
              {customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
        <EMInput label="Date Wanted (due)" type="date" value={form.dueDate||''} onChange={v=>f('dueDate',v)} />
        <EMInput label="Date Requested" type="date" value={form.requestedDate||form.createdDate||''} onChange={v=>f('requestedDate',v)} />
        {form.status==='Fulfilled' && (
          <EMInput label="Date Fulfilled" type="date" value={form.fulfilledDate||emDate()} onChange={v=>f('fulfilledDate',v)} />
        )}
        <EMInput label="Crates" type="number" min="0" step="0.5" value={form.crates} onChange={v=>f('crates',+v)} required />
        <EMInput label="Price per Crate (GH₵)" type="number" min="0" step="0.5" value={form.pricePerCrate} onChange={v=>f('pricePerCrate',+v)} required />
        <EMInput label="Payment Terms" options={PAYMENT_TERMS_OPTS} value={form.paymentTerm} onChange={v=>f('paymentTerm',v)} />
        <EMInput label="Status" options={ORDER_STATUSES} value={form.status} onChange={v=>f('status',v)} />
      </div>
      <EMInput label="Notes" value={form.notes} onChange={v=>f('notes',v)} placeholder="Optional notes..." />
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:8}}>
        <div style={{fontWeight:600,color:'var(--gold)'}}>Total: {ghc(total)}</div>
        <div style={{display:'flex',gap:8}}>
          <button onClick={onCancel} style={{padding:'7px 16px',borderRadius:6,border:'1px solid var(--border)',
            background:'transparent',color:'var(--text)',cursor:'pointer'}}>Cancel</button>
          <button onClick={()=>onSave({...form,total,
            // if crates were edited, the "entered as eggs" note no longer applies
            unit: (form.unit==='eggs' && initial && initial.crates===form.crates) ? 'eggs' : 'crates',
            id: form.id||emId(), ref: form.ref||`ORD-${Date.now().toString().slice(-5)}`,
            requestedDate: form.requestedDate||form.createdDate||emDate(),
            createdDate: form.createdDate||emDate(),
            fulfilledDate: form.status==='Fulfilled'?(form.fulfilledDate||emDate()):form.fulfilledDate||null})}
            style={{padding:'7px 16px',borderRadius:6,border:'none',background:'var(--gold)',
                    color:'#1a1a1a',fontWeight:700,cursor:'pointer'}}>
            {initial?'Update':'Add Order'}
          </button>
        </div>
      </div>
    </div>
  );
}

function EMOrders({ data, customers, onSave, unsoldIds=[] }) {
  const { orders=[] } = data;
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('All');

  const saveOrder = (orderIn) => {
    const existing = orders.find(o=>o.id===orderIn.id);
    // Marking an order Fulfilled does NOT change egg stock. Stock only goes down
    // through Sales and the Egg Stock "Eggs out" entries.
    let order = orderIn;
    if (order.status==='Fulfilled' && (!existing || existing.status!=='Fulfilled'))
      order = { ...order, fulfilledDate: order.fulfilledDate || emDate() };
    const updated = existing ? orders.map(o=>o.id===order.id?order:o) : [...orders, order];
    onSave({ eggMarket: { ...data, orders: updated } });
    setShowForm(false); setEditing(null);
  };
  const deleteOrder = (id) => {
    if(window.confirm('Delete this order?'))
      onSave({ eggMarket: { ...data, orders: orders.filter(o=>o.id!==id) } });
  };

  const filtered = filter==='All' ? orders : orders.filter(o=>o.status===filter);
  const sorted = [...filtered].sort((a,b)=>b.createdDate?.localeCompare(a.createdDate)||0);

  return (
    <div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14,flexWrap:'wrap',gap:8}}>
        <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
          {['All',...ORDER_STATUSES].map(s=>(
            <button key={s} onClick={()=>setFilter(s)}
              style={{padding:'5px 12px',borderRadius:20,border:`1px solid ${filter===s?'var(--gold)':'var(--border)'}`,
                      background:filter===s?'var(--gold)':'transparent',
                      color:filter===s?'#1a1a1a':'var(--text)',fontSize:12,cursor:'pointer'}}>
              {s}
            </button>
          ))}
        </div>
        <button onClick={()=>{setShowForm(true);setEditing(null);}}
          style={{padding:'7px 16px',borderRadius:6,border:'none',background:'var(--gold)',
                  color:'#1a1a1a',fontWeight:700,cursor:'pointer'}}>+ New Order</button>
      </div>
      {(showForm && !editing) && (
        <EMOrderForm customers={customers} onSave={saveOrder} onCancel={()=>setShowForm(false)} />
      )}
      {editing && (
        <EMOrderForm customers={customers} initial={editing} onSave={saveOrder} onCancel={()=>setEditing(null)} />
      )}
      {sorted.length===0
        ? <div style={{textAlign:'center',padding:40,color:'var(--text-muted)'}}>No orders yet.</div>
        : sorted.map(o=>(
          <div key={o.id} style={{background:'var(--card-bg)',border:'1px solid var(--border)',
            borderRadius:8,padding:'12px 16px',marginBottom:8,display:'flex',
            justifyContent:'space-between',alignItems:'flex-start',flexWrap:'wrap',gap:8}}>
            <div>
              <div style={{fontWeight:600,marginBottom:2}}>
                <span style={{color:'var(--gold)',marginRight:8}}>{o.ref}</span>
                {o.customerName||'Unknown'}
              </div>
              <div style={{fontSize:12,color:'var(--text-muted)'}}>
                {o.unit==='eggs' && o.eggs ? `${num2(o.eggs)} eggs (${num2(o.crates)} crates)` : `${num2(o.crates)} crates`}
                {o.pricePerCrate>0 && <> × {ghc(o.pricePerCrate)} = <strong style={{color:'var(--text)'}}>{ghc(o.total)}</strong></>}
                &nbsp;·&nbsp;{o.paymentTerm}
              </div>
              <div style={{fontSize:12,color:'var(--text-muted)',marginTop:2}}>
                Requested: {fmtD(reqDateOf(o))}
                &nbsp;·&nbsp;Wanted: {fmtD(o.dueDate)}
                &nbsp;·&nbsp;Fulfilled: {o.fulfilledDate ? <span style={{color:'#4caf50'}}>{fmtD(o.fulfilledDate)}</span> : 'not yet'}
              </div>
              {o.notes && <div style={{fontSize:11,color:'var(--text-muted)',marginTop:3}}>{o.notes}</div>}
              {o.status==='Fulfilled' && unsoldIds.includes(o.id) && (
                <div style={{fontSize:11,color:'#e0a23c',marginTop:3}}>⚠ Delivered, not logged as a sale. Stock has not gone down for this. Log it in Sales.</div>
              )}
            </div>
            <div style={{display:'flex',alignItems:'center',gap:8}}>
              <span style={{padding:'3px 10px',borderRadius:12,fontSize:12,fontWeight:600,
                background: o.status==='Fulfilled'?'#1a3a1a':o.status==='Cancelled'?'#3a1a1a':
                            o.status==='Partial'?'#2a2a0a':'#1a2a3a',
                color: o.status==='Fulfilled'?'#4caf50':o.status==='Cancelled'?'#e55':
                       o.status==='Partial'?'#D4A537':'#64b5f6'}}>
                {o.status}
              </span>
              {isOpen(o) && (
                <button onClick={()=>onSave({ eggMarket: deliverEggOrder(data, o.id, emDate()) })}
                  style={{padding:'4px 10px',borderRadius:5,border:'1px solid #4caf50',background:'transparent',
                          color:'#4caf50',fontSize:12,cursor:'pointer'}}>✓ Delivered</button>
              )}
              <button onClick={()=>setEditing(o)} style={{padding:'4px 10px',borderRadius:5,
                border:'1px solid var(--border)',background:'transparent',color:'var(--text)',
                fontSize:12,cursor:'pointer'}}>Edit</button>
              <button onClick={()=>deleteOrder(o.id)} style={{padding:'4px 10px',borderRadius:5,
                border:'1px solid #e55',background:'transparent',color:'#e55',
                fontSize:12,cursor:'pointer'}}>Del</button>
            </div>
          </div>
        ))
      }
    </div>
  );
}

// ── Production ─────────────────────────────────────────────────
function EMProductionForm({ onSave, onCancel, initial }) {
  const [form, setForm] = useState(initial || { date: emDate(), crates:0, brokenEggs:0, notes:'' });
  const f = (k,v) => setForm(p=>({...p,[k]:v}));
  return (
    <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:20,marginBottom:16}}>
      <div style={{fontWeight:600,marginBottom:14,color:'var(--gold)'}}>{initial?'Edit':'Log'} Production</div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 16px'}}>
        <EMInput label="Date" type="date" value={form.date} onChange={v=>f('date',v)} required />
        <EMInput label="Crates Collected" type="number" min="0" step="0.5" value={form.crates} onChange={v=>f('crates',+v)} required />
        <EMInput label="Broken Eggs" type="number" min="0" step="1" value={form.brokenEggs} onChange={v=>f('brokenEggs',+v)} />
      </div>
      <EMInput label="Notes" value={form.notes} onChange={v=>f('notes',v)} placeholder="e.g. vaccine day, power cut..." />
      <div style={{display:'flex',justifyContent:'flex-end',gap:8}}>
        <button onClick={onCancel} style={{padding:'7px 16px',borderRadius:6,border:'1px solid var(--border)',
          background:'transparent',color:'var(--text)',cursor:'pointer'}}>Cancel</button>
        <button onClick={()=>onSave({...form,id:form.id||emId()})}
          style={{padding:'7px 16px',borderRadius:6,border:'none',background:'var(--gold)',
                  color:'#1a1a1a',fontWeight:700,cursor:'pointer'}}>
          {initial?'Update':'Log'}
        </button>
      </div>
    </div>
  );
}

function EMProduction({ data, logProd=[], settings, onSave }) {
  const { production=[] } = data;
  const crate = settings?.crateSize || 30;
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);

  const saveProd = (rec) => {
    const existing = production.find(p=>p.id===rec.id);
    const updated = existing ? production.map(p=>p.id===rec.id?rec:p) : [...production, rec];
    onSave({ eggMarket: { ...data, production: updated } });
    setShowForm(false); setEditing(null);
  };
  const delProd = (id) => {
    if(window.confirm('Delete this entry?'))
      onSave({ eggMarket: { ...data, production: production.filter(p=>p.id!==id) } });
  };

  const logDates = new Set(logProd.map(p=>p.date));
  const manualRows = production.map(p=>({...p, source:'manual', superseded: logDates.has(p.date)}));
  const rows = [...logProd, ...manualRows].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const counted = rows.filter(p=>!p.superseded);
  const totalCrates = counted.reduce((s,p)=>s+(p.crates||0),0);
  const totalEggs = logProd.reduce((s,p)=>s+(p.eggs||0),0);
  const today = emDate();
  const last7 = counted.filter(p=>p.date>addDays(today,-7)).reduce((s,p)=>s+(p.crates||0),0);

  return (
    <div>
      <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderLeft:'4px solid var(--gold)',
        borderRadius:8,padding:'10px 14px',marginBottom:14,fontSize:13,color:'var(--text-muted)'}}>
        🥚 Production now comes straight from the <strong style={{color:'var(--text)'}}>Daily Log</strong> —
        total eggs collected, all layer flocks added together ({crate} eggs = 1 crate). Nothing to type here.
      </div>
      <div style={{display:'flex',flexWrap:'wrap',gap:12,marginBottom:16}}>
        <EMStatCard label="Total produced" value={`${num2(totalCrates)} crates`} sub={`${num2(totalCrates*crate)} eggs`} />
        <EMStatCard label="Last 7 days" value={`${num2(last7)} crates`} sub={`avg ${num2(last7/7)} crates/day`} />
        <EMStatCard label="From Daily Log" value={`${logProd.length} days`} sub={`${num2(totalEggs)} eggs`} />
      </div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12,gap:8,flexWrap:'wrap'}}>
        <div style={{fontSize:12,color:'var(--text-muted)'}}>Older typed entries below are kept. They only count for dates the Daily Log has no eggs.</div>
        <button onClick={()=>{setShowForm(true);setEditing(null);}}
          style={{padding:'5px 12px',borderRadius:6,border:'1px solid var(--border)',background:'transparent',
                  color:'var(--text-muted)',fontSize:12,cursor:'pointer'}}>+ Add manual entry</button>
      </div>
      {(showForm && !editing) && <EMProductionForm onSave={saveProd} onCancel={()=>setShowForm(false)} />}
      {editing && <EMProductionForm initial={editing} onSave={saveProd} onCancel={()=>setEditing(null)} />}
      {rows.length===0
        ? <div style={{textAlign:'center',padding:40,color:'var(--text-muted)'}}>No eggs in the Daily Log yet. Log eggs collected for a layer flock and they appear here.</div>
        : rows.map(p=>(
          <div key={p.id} style={{background:'var(--card-bg)',border:'1px solid var(--border)',
            borderRadius:8,padding:'11px 16px',marginBottom:7,display:'flex',opacity:p.superseded?0.5:1,
            justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:8}}>
            <div>
              <span style={{fontWeight:600,marginRight:12,color:'var(--gold)'}}>{fmtD(p.date)}</span>
              <span style={{marginRight:12}}>{num2(p.crates)} crates{p.source==='log' ? ` (${num2(p.eggs)} eggs)` : ''}</span>
              {p.brokenEggs>0 && <span style={{color:'#e55',fontSize:12,marginRight:10}}>{p.brokenEggs} broken</span>}
              <span style={{fontSize:11,padding:'2px 8px',borderRadius:10,
                background:p.source==='log'?'#1a3a1a':'#2a2a2a',color:p.source==='log'?'#4caf50':'var(--text-muted)'}}>
                {p.source==='log'?'Daily Log':p.superseded?'typed · not counted (Daily Log has this date)':'typed'}
              </span>
              {p.notes && <div style={{fontSize:11,color:'var(--text-muted)',marginTop:2}}>{p.notes}</div>}
            </div>
            {p.source==='manual' && (
              <div style={{display:'flex',gap:8}}>
                <button onClick={()=>setEditing(production.find(x=>x.id===p.id))} style={{padding:'4px 10px',borderRadius:5,
                  border:'1px solid var(--border)',background:'transparent',color:'var(--text)',fontSize:12,cursor:'pointer'}}>Edit</button>
                <button onClick={()=>delProd(p.id)} style={{padding:'4px 10px',borderRadius:5,
                  border:'1px solid #e55',background:'transparent',color:'#e55',fontSize:12,cursor:'pointer'}}>Del</button>
              </div>
            )}
          </div>
        ))
      }
    </div>
  );
}

// ── Demand vs Supply ───────────────────────────────────────────
function EMDemandSupply({ data, settings }) {
  const { orders=[], production=[] } = data;      // production here = merged (Daily Log + older typed)
  const crate = settings?.crateSize || 30;
  const today = emDate();
  const live = orders.filter(o=>o.status!=='Cancelled');
  const open = orders.filter(isOpen);

  const sumP = (from,to)=>production.filter(p=>p.date>=from&&p.date<=to).reduce((s,p)=>s+(p.crates||0),0);
  const sumReq = (from,to)=>live.filter(o=>reqDateOf(o)>=from&&reqDateOf(o)<=to).reduce((s,o)=>s+(o.crates||0),0);
  const sumDel = (from,to)=>orders.filter(o=>o.status==='Fulfilled'&&o.fulfilledDate>=from&&o.fulfilledDate<=to).reduce((s,o)=>s+(o.crates||0),0);

  const avgProd7   = sumP(addDays(today,-6), today)/7;
  const avgDemand14 = sumReq(addDays(today,-13), today)/14;
  const pendingCrates = open.reduce((s,o)=>s+(o.crates||0),0);
  const overdue = open.filter(o=>o.dueDate && o.dueDate < today);
  const gapPerDay = avgProd7 - avgDemand14;          // + = surplus, − = shortfall
  const daysToClear = avgProd7>0 ? pendingCrates/avgProd7 : null;
  const layers = settings?.currentLayers || 0;
  const eggsPerBird = layers>0 ? (avgProd7*crate)/layers : 0;
  const extraBirds = (gapPerDay<0 && eggsPerBird>0) ? Math.ceil((-gapPerDay*crate)/eggsPerBird) : 0;

  const chart = Array.from({length:14},(_,i)=>{
    const d = addDays(today, -(13-i));
    return { date:d.slice(5), produced:Math.round(sumP(d,d)*10)/10, requested:Math.round(sumReq(d,d)*10)/10, delivered:Math.round(sumDel(d,d)*10)/10 };
  });
  const weeks = Array.from({length:4},(_,i)=>{
    const to = addDays(today, -7*i), from = addDays(to,-6);
    const p=sumP(from,to), r=sumReq(from,to), dl=sumDel(from,to);
    return { label: i===0?'Last 7 days':`${fmtD(from).slice(0,6)} – ${fmtD(to).slice(0,6)}`, p, r, dl, gap:p-r };
  });
  const openSorted = [...open].sort((a,b)=>(a.dueDate||'9').localeCompare(b.dueDate||'9'));

  return (
    <div>
      <div style={{display:'flex',flexWrap:'wrap',gap:12,marginBottom:20}}>
        <EMStatCard label="Supply (7-day avg)" value={`${num2(avgProd7)} crates/day`} sub="from Daily Log" />
        <EMStatCard label="Demand (14-day avg)" value={`${num2(avgDemand14)} crates/day`} sub="orders requested" />
        <EMStatCard label={gapPerDay>=0?'Surplus':'Shortfall'} value={`${num2(Math.abs(gapPerDay))} crates/day`}
          sub={gapPerDay>=0?'supply covers demand':'demand is ahead of supply'} color={gapPerDay>=0?'#4caf50':'#e55'} />
        <EMStatCard label="Pending orders" value={`${num2(pendingCrates)} crates`} sub={`${open.length} order${open.length===1?'':'s'}${overdue.length?` · ${overdue.length} overdue`:''}`}
          color={overdue.length?'#e55':'var(--gold)'} />
        <EMStatCard label="Days to clear pending" value={daysToClear==null?'—':num2(daysToClear)} sub="at current daily supply" />
      </div>

      {gapPerDay<0 && extraBirds>0 && (
        <div style={{padding:'10px 14px',borderRadius:7,marginBottom:16,fontSize:13,background:'#3a3010',borderLeft:'4px solid #D4A537',color:'var(--text)'}}>
          📈 Demand is running about {num2(-gapPerDay)} crates/day above supply. At today's laying rate that is roughly
          <strong> {extraBirds} more layers</strong> to meet it (estimate, based on {layers} layers in Settings).
        </div>
      )}

      <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:16,marginBottom:20}}>
        <div style={{fontWeight:600,marginBottom:12,color:'var(--gold)'}}>14 days: produced vs requested vs delivered (crates)</div>
        <ResponsiveContainer width="100%" height={230}>
          <ComposedChart data={chart}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="date" tick={{fontSize:11,fill:'var(--text-muted)'}} />
            <YAxis tick={{fontSize:11,fill:'var(--text-muted)'}} />
            <Tooltip contentStyle={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:6}} />
            <Legend />
            <Bar dataKey="produced" fill="#D4A537" name="Produced" radius={[3,3,0,0]} />
            <Line type="monotone" dataKey="requested" stroke="#e55" strokeWidth={2} name="Requested" dot={false} />
            <Line type="monotone" dataKey="delivered" stroke="#4caf50" strokeWidth={2} name="Delivered" dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:16,marginBottom:20,overflowX:'auto'}}>
        <div style={{fontWeight:600,marginBottom:10,color:'var(--gold)'}}>Week by week (crates)</div>
        <table style={{width:'100%',fontSize:13,borderCollapse:'collapse'}}>
          <thead><tr style={{color:'var(--text-muted)',textAlign:'left'}}>
            <th style={{padding:'6px 8px'}}>Week</th><th>Produced</th><th>Requested</th><th>Delivered</th><th>Supply − demand</th>
          </tr></thead>
          <tbody>{weeks.map(w=>(
            <tr key={w.label} style={{borderTop:'1px solid var(--border)'}}>
              <td style={{padding:'7px 8px'}}>{w.label}</td>
              <td>{num2(w.p)}</td><td>{num2(w.r)}</td><td>{num2(w.dl)}</td>
              <td style={{color:w.gap>=0?'#4caf50':'#e55',fontWeight:600}}>{w.gap>=0?'+':''}{num2(w.gap)}</td>
            </tr>))}
          </tbody>
        </table>
      </div>

      <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:16}}>
        <div style={{fontWeight:600,marginBottom:10,color:'var(--gold)'}}>Still to deliver</div>
        {openSorted.length===0
          ? <div style={{color:'var(--text-muted)',fontSize:13}}>No pending orders. 🎉</div>
          : openSorted.map(o=>(
            <div key={o.id} style={{display:'flex',justifyContent:'space-between',gap:8,flexWrap:'wrap',
              padding:'8px 0',borderTop:'1px solid var(--border)',fontSize:13}}>
              <div>
                <strong>{o.customerName||'Unknown'}</strong> · {num2(o.crates)} crates
                <div style={{fontSize:11,color:'var(--text-muted)'}}>
                  Requested {fmtD(reqDateOf(o))} · Wanted {fmtD(o.dueDate)}
                </div>
              </div>
              <div style={{color:(o.dueDate&&o.dueDate<today)?'#e55':'var(--text-muted)',fontSize:12,alignSelf:'center'}}>
                {o.dueDate ? (o.dueDate<today ? `${daysBetween(o.dueDate,today)} day(s) overdue` : o.dueDate===today ? 'due today' : `due in ${daysBetween(today,o.dueDate)} day(s)`) : ''}
              </div>
            </div>))}
      </div>
    </div>
  );
}

// ── Customers ─────────────────────────────────────────────────
function EMCustomerForm({ onSave, onCancel, initial }) {
  const [form, setForm] = useState(initial || { name:'', phone:'', category:'Retailer', location:'', notes:'' });
  const f = (k,v) => setForm(p=>({...p,[k]:v}));
  return (
    <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:20,marginBottom:16}}>
      <div style={{fontWeight:600,marginBottom:14,color:'var(--gold)'}}>{initial?'Edit':'New'} Customer</div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 16px'}}>
        <EMInput label="Name *" value={form.name} onChange={v=>f('name',v)} required />
        <EMInput label="Phone" value={form.phone} onChange={v=>f('phone',v)} placeholder="+233..." />
        <EMInput label="Category" options={CUSTOMER_CATS} value={form.category} onChange={v=>f('category',v)} />
        <EMInput label="Location" value={form.location} onChange={v=>f('location',v)} placeholder="Town/area" />
      </div>
      <EMInput label="Notes" value={form.notes} onChange={v=>f('notes',v)} placeholder="Regular order size, preferences..." />
      <div style={{display:'flex',justifyContent:'flex-end',gap:8}}>
        <button onClick={onCancel} style={{padding:'7px 16px',borderRadius:6,border:'1px solid var(--border)',
          background:'transparent',color:'var(--text)',cursor:'pointer'}}>Cancel</button>
        <button onClick={()=>onSave({...form,id:form.id||emId(),createdDate:form.createdDate||emDate()})}
          style={{padding:'7px 16px',borderRadius:6,border:'none',background:'var(--gold)',
                  color:'#1a1a1a',fontWeight:700,cursor:'pointer'}}>
          {initial?'Update':'Add Customer'}
        </button>
      </div>
    </div>
  );
}

function custSales(sales, name) {
  const nm = (name||'').trim().toLowerCase();
  return (sales||[]).filter(s=>(s.buyer||'').trim().toLowerCase()===nm && (s.item==='Eggs (crates)'||s.item==='Eggs (pieces)'));
}

function EMCustomerProfile({ customer, orders, sales=[], creditDays=DEFAULT_CREDIT_DAYS, crate=30, onEdit, onBack }) {
  const custOrders = orders.filter(o=>o.customerId===customer.id);
  const mySales = custSales(sales, customer.name);
  const todayStr = emDate();
  const boughtPcs = mySales.reduce((a,x)=>a+salePieces(x,crate),0);
  const salesSpend = mySales.reduce((a,x)=>a+(Number(x.amount)||0),0);
  const owedNow = mySales.reduce((a,x)=>a+creditInfo(x,todayStr,creditDays).owed,0);
  const lastPrice = lastPriceFor(mySales, customer.name, 'Eggs (crates)');
  const totalSpend = custOrders.reduce((s,o)=>s+(o.total||0),0);
  const totalCrates = custOrders.reduce((s,o)=>s+(o.crates||0),0);
  return (
    <div>
      <button onClick={onBack} style={{marginBottom:14,padding:'6px 14px',borderRadius:6,
        border:'1px solid var(--border)',background:'transparent',color:'var(--gold)',cursor:'pointer'}}>
        ← Back
      </button>
      <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:20,marginBottom:16}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',flexWrap:'wrap',gap:8}}>
          <div>
            <div style={{fontSize:20,fontWeight:700,marginBottom:4}}>{customer.name}</div>
            <div style={{fontSize:13,color:'var(--text-muted)'}}>
              {customer.category} · {customer.phone||'No phone'} · {customer.location||'No location'}
            </div>
            {customer.notes && <div style={{fontSize:12,color:'var(--text-muted)',marginTop:6}}>{customer.notes}</div>}
          </div>
          <button onClick={onEdit} style={{padding:'7px 14px',borderRadius:6,border:'1px solid var(--gold)',
            background:'transparent',color:'var(--gold)',cursor:'pointer'}}>Edit</button>
        </div>
        <div style={{display:'flex',gap:12,marginTop:16,flexWrap:'wrap'}}>
          <EMStatCard label="Total Orders" value={custOrders.length} />
          <EMStatCard label="Total Crates" value={num2(totalCrates)} />
          <EMStatCard label="Total Spend" value={ghc(totalSpend)} color="#4caf50" />
        </div>
        <div style={{display:'flex',gap:12,marginTop:12,flexWrap:'wrap'}}>
          <EMStatCard label="Bought (sales)" value={fmtPieces(boughtPcs, crate)} />
          <EMStatCard label="Paid for (sales)" value={ghc(salesSpend)} color="#4caf50" />
          <EMStatCard label="Owes you" value={ghc(owedNow)} color={owedNow>0?'#e55':'#4caf50'} />
          <EMStatCard label="Last price / crate" value={lastPrice!=null?ghc(lastPrice):'—'} />
        </div>
      </div>
      <div style={{fontWeight:600,marginBottom:10,color:'var(--gold)'}}>Sales history</div>
      {mySales.length===0
        ? <div style={{color:'var(--text-muted)',fontSize:13,marginBottom:16}}>No sales logged for this name yet. Sales match by the buyer name.</div>
        : <div style={{marginBottom:16}}>{[...mySales].sort((a,b)=>(a.date<b.date?1:-1)).slice(0,60).map(x=>{
            const ci = creditInfo(x, todayStr, creditDays);
            return (
              <div key={x.id} style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:7,padding:'8px 14px',marginBottom:6,display:'flex',justifyContent:'space-between',flexWrap:'wrap',gap:6,fontSize:13}}>
                <div>{fmtD(x.date)} · {fmtPieces(salePieces(x,crate), crate)}{x.unitPrice!=null && x.item==='Eggs (crates)' ? <> @ {ghc(x.unitPrice)}</> : null} · <strong>{ghc(x.amount)}</strong></div>
                <div style={{color: ci.owed>0 ? (ci.overdue?'#e55':'#e0a23c') : '#4caf50'}}>
                  {ci.owed>0 ? `Owes ${ghc(ci.owed)} · ${ci.overdue?`${ci.daysOverdue}d overdue`:`due ${fmtD(ci.dueDate)}`}` : 'Paid'}
                </div>
              </div>
            );
          })}</div>}
      <div style={{fontWeight:600,marginBottom:10,color:'var(--gold)'}}>Order History</div>
      {custOrders.length===0
        ? <div style={{color:'var(--text-muted)',fontSize:13}}>No orders yet.</div>
        : [...custOrders].sort((a,b)=>b.createdDate?.localeCompare(a.createdDate)||0).map(o=>(
          <div key={o.id} style={{background:'var(--card-bg)',border:'1px solid var(--border)',
            borderRadius:7,padding:'10px 14px',marginBottom:7,display:'flex',
            justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:6}}>
            <div>
              <span style={{color:'var(--gold)',fontWeight:600,marginRight:10}}>{o.ref}</span>
              {o.crates} crates · {ghc(o.total)} · Due: {fmtD(o.dueDate)}
            </div>
            <span style={{padding:'3px 10px',borderRadius:12,fontSize:12,fontWeight:600,
              background:o.status==='Fulfilled'?'#1a3a1a':o.status==='Cancelled'?'#3a1a1a':'#1a2a3a',
              color:o.status==='Fulfilled'?'#4caf50':o.status==='Cancelled'?'#e55':'#64b5f6'}}>
              {o.status}
            </span>
          </div>
        ))
      }
    </div>
  );
}

function EMCustomers({ data, onSave, sales=[], creditDays=DEFAULT_CREDIT_DAYS, crate=30 }) {
  const { customers=[], orders=[] } = data;
  const [chip, setChip] = useState('all');
  const todayStr = emDate();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [search, setSearch] = useState('');

  const saveCust = (c) => {
    const existing = customers.find(x=>x.id===c.id);
    const updated = existing ? customers.map(x=>x.id===c.id?c:x) : [...customers, c];
    onSave({ eggMarket: { ...data, customers: updated } });
    setShowForm(false); setEditing(null);
  };
  const delCust = (id) => {
    if(window.confirm('Delete this customer?'))
      onSave({ eggMarket: { ...data, customers: customers.filter(c=>c.id!==id) } });
  };

  if(viewing) {
    const c = customers.find(x=>x.id===viewing);
    if(!c) { setViewing(null); return null; }
    return <EMCustomerProfile customer={c} orders={orders} sales={sales} creditDays={creditDays} crate={crate}
      onEdit={()=>{setEditing(c);setViewing(null);}}
      onBack={()=>setViewing(null)} />;
  }

  const owedOf = (c) => custSales(sales, c.name).reduce((a,x)=>a+creditInfo(x,todayStr,creditDays).owed,0);
  const filtered = customers.filter(c =>
    (chip==='all' || (chip==='reseller' && c.category==='Reseller') || (chip==='owing' && owedOf(c)>0)) &&
    (!search || c.name?.toLowerCase().includes(search.toLowerCase()) ||
    c.phone?.includes(search) || c.location?.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14,gap:8,flexWrap:'wrap'}}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search customers..."
          style={{padding:'7px 12px',borderRadius:6,border:'1px solid var(--border)',
                  background:'var(--input-bg)',color:'var(--text)',fontSize:13,flex:'1',minWidth:160}} />
        <button onClick={()=>{setShowForm(true);setEditing(null);}}
          style={{padding:'7px 16px',borderRadius:6,border:'none',background:'var(--gold)',
                  color:'#1a1a1a',fontWeight:700,cursor:'pointer'}}>+ Add Customer</button>
      </div>
      <div style={{display:'flex',gap:6,marginBottom:12,flexWrap:'wrap'}}>
        {[['all','All'],['reseller','Resellers'],['owing','Owing me']].map(([k,l])=>(
          <button key={k} onClick={()=>setChip(k)} style={{padding:'5px 12px',borderRadius:14,fontSize:12,cursor:'pointer',
            border:'1px solid '+(chip===k?'var(--gold)':'var(--border)'),background:chip===k?'rgba(212,165,55,.15)':'transparent',
            color:chip===k?'var(--gold)':'var(--text-muted)'}}>{l}</button>
        ))}
      </div>
      {(showForm && !editing) && <EMCustomerForm onSave={saveCust} onCancel={()=>setShowForm(false)} />}
      {editing && <EMCustomerForm initial={editing} onSave={saveCust} onCancel={()=>setEditing(null)} />}
      {filtered.length===0
        ? <div style={{textAlign:'center',padding:40,color:'var(--text-muted)'}}>No customers yet.</div>
        : filtered.map(c=>{
          const cOrders = orders.filter(o=>o.customerId===c.id);
          const spend = cOrders.reduce((s,o)=>s+(o.total||0),0);
          return (
            <div key={c.id} style={{background:'var(--card-bg)',border:'1px solid var(--border)',
              borderRadius:8,padding:'11px 16px',marginBottom:7,display:'flex',
              justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:8,cursor:'pointer'}}
              onClick={()=>setViewing(c.id)}>
              <div>
                <div style={{fontWeight:600,marginBottom:2}}>{c.name}
                  <span style={{marginLeft:10,fontSize:11,color:'var(--text-muted)',fontWeight:400,
                    padding:'2px 8px',borderRadius:10,border:'1px solid var(--border)'}}>{c.category}</span>
                </div>
                <div style={{fontSize:12,color:'var(--text-muted)'}}>
                  {c.phone||'No phone'} · {c.location||'No location'} · {cOrders.length} orders · {ghc(spend)} total
                  {(()=>{ const cs=custSales(sales,c.name); const p=cs.reduce((a,x)=>a+salePieces(x,crate),0); const ow=owedOf(c);
                    return <>{cs.length>0 && <> · bought {fmtPieces(p,crate)}</>}{ow>0 && <span style={{color:'#e55'}}> · owes {ghc(ow)}</span>}</>; })()}
                </div>
              </div>
              <div style={{display:'flex',gap:8}} onClick={e=>e.stopPropagation()}>
                <button onClick={()=>setEditing(c)} style={{padding:'4px 10px',borderRadius:5,
                  border:'1px solid var(--border)',background:'transparent',color:'var(--text)',fontSize:12,cursor:'pointer'}}>Edit</button>
                <button onClick={()=>delCust(c.id)} style={{padding:'4px 10px',borderRadius:5,
                  border:'1px solid #e55',background:'transparent',color:'#e55',fontSize:12,cursor:'pointer'}}>Del</button>
              </div>
            </div>
          );
        })
      }
    </div>
  );
}

// ── Reports ───────────────────────────────────────────────────
function EMReports({ data, settings }) {
  const { customers=[], orders=[], production=[] } = data;
  const today = emDate();

  const totalRev = orders.filter(o=>o.status==='Fulfilled').reduce((s,o)=>s+(o.total||0),0);
  const totalCrates = production.reduce((s,p)=>s+(p.crates||0),0);
  const monthRev = orders.filter(o=>o.fulfilledDate>=addDays(today,-30) && o.status==='Fulfilled').reduce((s,o)=>s+(o.total||0),0);

  const custRevenue = customers.map(c=>{
    const cOrds = orders.filter(o=>o.customerId===c.id && o.status==='Fulfilled');
    return { name:c.name, revenue:cOrds.reduce((s,o)=>s+(o.total||0),0), crates:cOrds.reduce((s,o)=>s+(o.crates||0),0) };
  }).filter(c=>c.revenue>0).sort((a,b)=>b.revenue-a.revenue);

  const exportPDF = () => {
    const doc2 = new jsPDF();
    doc2.setFontSize(18);
    doc2.setTextColor(212,165,55);
    doc2.text(`${settings.farmName} — Egg Market Report`, 15, 20);
    doc2.setFontSize(10);
    doc2.setTextColor(100,100,100);
    doc2.text(`Generated: ${new Date().toLocaleDateString()}`, 15, 28);

    doc2.setFontSize(12);
    doc2.setTextColor(0,0,0);
    doc2.text('Summary', 15, 42);
    doc2.setFontSize(10);
    doc2.text(`Total Revenue (fulfilled): ${ghc(totalRev)}`, 15, 50);
    doc2.text(`30-day Revenue: ${ghc(monthRev)}`, 15, 57);
    doc2.text(`Total Crates Produced: ${num2(totalCrates)}`, 15, 64);
    doc2.text(`Total Customers: ${customers.length}`, 15, 71);
    doc2.text(`Total Orders: ${orders.length}`, 15, 78);

    if(custRevenue.length>0){
      doc2.setFontSize(12);
      doc2.text('Top Customers by Revenue', 15, 92);
      doc2.setFontSize(9);
      custRevenue.slice(0,15).forEach((c,i)=>{
        doc2.text(`${i+1}. ${c.name} — ${ghc(c.revenue)} (${c.crates} crates)`, 18, 100+(i*7));
      });
    }
    doc2.save(`${settings.farmName}_Egg_Market_Report_${today}.pdf`);
  };

  return (
    <div>
      <div style={{display:'flex',justifyContent:'flex-end',marginBottom:16}}>
        <button onClick={exportPDF}
          style={{padding:'8px 18px',borderRadius:6,border:'none',background:'var(--gold)',
                  color:'#1a1a1a',fontWeight:700,cursor:'pointer'}}>⬇ Export PDF</button>
      </div>
      <div style={{display:'flex',flexWrap:'wrap',gap:12,marginBottom:20}}>
        <EMStatCard label="Total Revenue" value={ghc(totalRev)} color="#4caf50" />
        <EMStatCard label="30-day Revenue" value={ghc(monthRev)} />
        <EMStatCard label="Total Crates" value={num2(totalCrates)} />
        <EMStatCard label="Total Orders" value={orders.length} />
      </div>
      {custRevenue.length>0 && (
        <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:16,marginBottom:20}}>
          <div style={{fontWeight:600,marginBottom:12,color:'var(--gold)'}}>Revenue by Customer</div>
          <ResponsiveContainer width="100%" height={Math.max(180, custRevenue.length*30)}>
            <BarChart data={custRevenue} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis type="number" tick={{fontSize:10,fill:'var(--text-muted)'}} />
              <YAxis type="category" dataKey="name" width={110} tick={{fontSize:10,fill:'var(--text)'}} />
              <Tooltip contentStyle={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:6}}
                formatter={(v)=>[ghc(v),'Revenue']} />
              <Bar dataKey="revenue" fill="#D4A537" radius={[0,4,4,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

// ── Capacity Planner ──────────────────────────────────────────
function EMPlanner({ settings }) {
  const [layers, setLayers] = useState(settings.currentLayers||437);
  const [layRate, setLayRate] = useState(80);
  const [price, setPrice] = useState((settings.priceMin+settings.priceMax)/2||42.5);
  const [crateSize, setCrateSize] = useState(settings.crateSize||30);
  const [target, setTarget] = useState(100000);

  const eggsPerDay   = Math.round(layers * layRate/100);
  const cratesPerDay = eggsPerDay / crateSize;
  const revPerDay    = cratesPerDay * price;
  const revPerMonth  = revPerDay * 30;
  const daysToTarget = target / revPerDay;
  const extraForTarget = Math.max(0, Math.ceil((target/30 - revPerMonth) / (price * 30 / crateSize)));

  return (
    <div>
      <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:20,marginBottom:16}}>
        <div style={{fontWeight:600,marginBottom:14,color:'var(--gold)'}}>Capacity Settings</div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 16px'}}>
          <EMInput label="Number of Layers" type="number" min="1" value={layers} onChange={v=>setLayers(+v)} />
          <EMInput label="Laying Rate (%)" type="number" min="1" max="100" value={layRate} onChange={v=>setLayRate(+v)} />
          <EMInput label="Price per Crate (GH₵)" type="number" min="1" step="0.5" value={price} onChange={v=>setPrice(+v)} />
          <EMInput label="Eggs per Crate" type="number" min="1" value={crateSize} onChange={v=>setCrateSize(+v)} />
          <EMInput label="Revenue Target (GH₵)" type="number" min="1" value={target} onChange={v=>setTarget(+v)} />
        </div>
      </div>
      <div style={{display:'flex',flexWrap:'wrap',gap:12,marginBottom:16}}>
        <EMStatCard label="Eggs / day" value={num2(eggsPerDay)} />
        <EMStatCard label="Crates / day" value={num2(cratesPerDay)} />
        <EMStatCard label="Revenue / day" value={ghc(revPerDay)} />
        <EMStatCard label="Revenue / month" value={ghc(revPerMonth)} color="#4caf50" />
        <EMStatCard label="Days to target" value={isFinite(daysToTarget)?`${Math.ceil(daysToTarget)}d`:'∞'} />
      </div>
      {extraForTarget>0 && (
        <div style={{background:'#1a2a3a',border:'1px solid var(--border)',borderRadius:8,padding:14,fontSize:13}}>
          ℹ️ To hit your monthly target of {ghc(target/30)}, you need{' '}
          <strong style={{color:'var(--gold)'}}>{num2(extraForTarget)} more birds</strong>{' '}
          at the current laying rate and price.
        </div>
      )}
    </div>
  );
}

// ── Settings ──────────────────────────────────────────────────
function EMSettings({ settings, onSave }) {
  const [form, setForm] = useState({...settings});
  const f = (k,v) => setForm(p=>({...p,[k]:v}));
  return (
    <div style={{background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:8,padding:20}}>
      <div style={{fontWeight:600,marginBottom:14,color:'var(--gold)'}}>Egg Market Settings</div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 16px'}}>
        <EMInput label="Farm Name" value={form.farmName} onChange={v=>f('farmName',v)} />
        <EMInput label="Eggs per Crate" type="number" min="1" value={form.crateSize} onChange={v=>f('crateSize',+v)} />
        <EMInput label={form.layersAuto ? 'Current Layers (automatic from your flocks)' : 'Current Layers'} type="number" min="0" value={form.currentLayers} onChange={v=>{ if(!form.layersAuto) f('currentLayers',+v); }} />
        <EMInput label="Avg Crates/Day" type="number" min="0" step="0.5" value={form.avgCratesPerDay} onChange={v=>f('avgCratesPerDay',+v)} />
        <EMInput label="Min Price/Crate (GH₵)" type="number" min="0" step="0.5" value={form.priceMin} onChange={v=>f('priceMin',+v)} />
        <EMInput label="Max Price/Crate (GH₵)" type="number" min="0" step="0.5" value={form.priceMax} onChange={v=>f('priceMax',+v)} />
        <EMInput label="Low Stock Alert (crates)" type="number" min="0" value={form.lowStockAlertCrates} onChange={v=>f('lowStockAlertCrates',+v)} />
        <EMInput label="Overdue Order (days)" type="number" min="1" value={form.overdueOrderDays} onChange={v=>f('overdueOrderDays',+v)} />
        <EMInput label="Max egg age in store (days)" type="number" min="1" value={form.maxEggAgeDays ?? 5} onChange={v=>f('maxEggAgeDays',+v)} />
        <EMInput label="Credit payment deadline (days)" type="number" min="1" value={form.creditDueDays ?? DEFAULT_CREDIT_DAYS} onChange={v=>f('creditDueDays',+v)} />
      </div>
      <div style={{display:'flex',justifyContent:'flex-end',marginTop:8}}>
        <button onClick={()=>onSave(form)}
          style={{padding:'8px 20px',borderRadius:6,border:'none',background:'var(--gold)',
                  color:'#1a1a1a',fontWeight:700,cursor:'pointer'}}>Save Settings</button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// MAIN MODULE
// ══════════════════════════════════════════════════════════════
export default function EggMarketModule({ data, flocks, onSave, stockPieces, layerBirds, alerts=null }) {
  const [tab, setTab] = useState('dashboard');

  const em = data?.eggMarket || defaultEggMarket();
  const baseSettings = em.settings || defaultEggMarket().settings;
  // Layer count follows the real flocks when there is one; the typed value is only a fallback.
  const layersAuto = Number(layerBirds) > 0;
  const settings = layersAuto ? { ...baseSettings, currentLayers: Number(layerBirds), layersAuto: true } : baseSettings;
  const crate = settings.crateSize || 30;
  const stockCrates = typeof stockPieces === 'number' ? Math.round((stockPieces / crate) * 10) / 10 : undefined;

  // Production = Daily Log (layer flocks only) + older typed rows for dates the log lacks
  const logProd = useMemo(()=>eggProductionFromLog(data?.dailyLog, flocks, crate), [data?.dailyLog, flocks, crate]);
  const emView  = useMemo(()=>({ ...em, production: mergeProduction(logProd, em.production) }), [em, logProd]);

  const saveSettings = (newSettings) => {
    const { layersAuto: _a, ...clean } = newSettings;
    onSave({ eggMarket: { ...em, settings: layersAuto ? { ...clean, currentLayers: baseSettings.currentLayers } : clean } });
  };

  const unsoldIds = useMemo(()=>deliveredWithoutSale({ sales: data?.sales, eggMarket: em }, crate).map(o=>o.id), [data?.sales, em, crate]);
  const creditDays = Number(settings.creditDueDays)>0 ? Number(settings.creditDueDays) : DEFAULT_CREDIT_DAYS;

  const TABS = [
    { id:'dashboard',  label:'📊 Dashboard' },
    { id:'orders',     label:'📦 Orders' },
    { id:'production', label:'🥚 Production' },
    { id:'demand',     label:'📈 Demand vs Supply' },
    { id:'customers',  label:'👥 Customers' },
    { id:'reports',    label:'📄 Reports' },
    { id:'planner',    label:'🔢 Planner' },
    { id:'settings',   label:'⚙️ Settings' },
  ];

  return (
    <div style={{padding:'0 0 32px'}}>
      <div style={{marginBottom:18}}>
        <div style={{fontSize:22,fontWeight:800,color:'var(--gold)',marginBottom:2}}>🥚 Egg Market</div>
        <div style={{fontSize:13,color:'var(--text-muted)'}}>Sales, production, customers & capacity planner</div>
        {alerts}
      </div>

      {/* Tab bar */}
      <div style={{display:'flex',gap:4,flexWrap:'wrap',marginBottom:20,
        borderBottom:'1px solid var(--border)',paddingBottom:0}}>
        {TABS.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)}
            style={{padding:'8px 14px',borderRadius:'6px 6px 0 0',border:'1px solid var(--border)',
                    borderBottom: tab===t.id?'1px solid var(--card-bg)':'1px solid var(--border)',
                    background: tab===t.id?'var(--card-bg)':'transparent',
                    color: tab===t.id?'var(--gold)':'var(--text-muted)',
                    fontWeight: tab===t.id?700:400,
                    fontSize:13,cursor:'pointer',marginBottom:-1,transition:'all .15s'}}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab==='dashboard'  && <EMDashboard data={emView} settings={settings} stockCrates={stockCrates} />}
      {tab==='orders'     && <EMOrders data={em} customers={em.customers||[]} onSave={onSave} unsoldIds={unsoldIds} />}
      {tab==='production' && <EMProduction data={em} logProd={logProd} settings={settings} onSave={onSave} />}
      {tab==='demand'     && <EMDemandSupply data={emView} settings={settings} />}
      {tab==='customers'  && <EMCustomers data={em} onSave={onSave} sales={data?.sales||[]} creditDays={creditDays} crate={crate} />}
      {tab==='reports'    && <EMReports data={emView} settings={settings} />}
      {tab==='planner'    && <EMPlanner settings={settings} />}
      {tab==='settings'   && <EMSettings settings={settings} onSave={saveSettings} />}
    </div>
  );
}
