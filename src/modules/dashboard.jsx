import React, { useState } from 'react';
import { ResponsiveContainer, ComposedChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Bar, Line, Area, BarChart, AreaChart } from 'recharts';
import { CRATE_SIZE, fmtDate, num, todayISO } from './storage';
import { StatCard } from './common';
import { BudgetSetModal, BudgetVsActual, POULTRY_BUDGET_CATS } from './cropFinancials';


/* ---------------- Daily egg orders (feeds the Egg Market module) ---------------- */

function EggOrdersPanel({ openOrders, customers, eggsToday, onAdd, onDeliver }) {
  const today = todayISO();
  const blank = { customerName: '', qty: '', unit: 'crates', requestedDate: today, dueDate: today, pricePerCrate: '' };
  const [f, setF] = useState(blank);
  const [deliverId, setDeliverId] = useState(null);
  const [deliverDate, setDeliverDate] = useState(today);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const toCrates = (o) => Number(o.crates) || 0;
  const pendingCrates = openOrders.reduce((s, o) => s + toCrates(o), 0);
  const sorted = [...openOrders].sort((a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9'));
  const canAdd = f.customerName.trim() && Number(f.qty) > 0;

  const submit = () => {
    if (!canAdd) return;
    onAdd({ ...f, customerName: f.customerName.trim() });
    setF({ ...blank, requestedDate: f.requestedDate, dueDate: f.dueDate });
  };
  const fmt = (s) => (s ? new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '—');

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="card-title">📦 Egg orders to deliver</div>
      <p style={{ margin: '-4px 0 12px', fontSize: 12, color: 'var(--text3, #83786A)' }}>
        Enter each day's requests here. They go straight to the Egg Market module, and stay pending until you tick Delivered. Delivered does not change egg stock. Log the sale in Sales so stock goes down.
        {' '}Pending: <strong style={{ color: 'var(--gold, #D4A537)' }}>{num(pendingCrates, 1)} crates</strong>
        {' '}· Today's eggs: <strong>{num(eggsToday / CRATE_SIZE, 1)} crates</strong>
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, alignItems: 'end' }}>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label>Customer</label>
          <input list="egg-customers" value={f.customerName} onChange={set('customerName')} placeholder="Name" />
          <datalist id="egg-customers">{customers.map((c) => <option key={c.id} value={c.name} />)}</datalist>
        </div>
        <div className="field">
          <label>Quantity</label>
          <input type="number" min="0" step="any" value={f.qty} onChange={set('qty')} placeholder="0" />
        </div>
        <div className="field">
          <label>Unit</label>
          <select value={f.unit} onChange={set('unit')}>
            <option value="crates">crates</option>
            <option value="eggs">eggs</option>
          </select>
        </div>
        <div className="field">
          <label>Date requested</label>
          <input type="date" value={f.requestedDate} onChange={set('requestedDate')} />
        </div>
        <div className="field">
          <label>Date wanted</label>
          <input type="date" value={f.dueDate} onChange={set('dueDate')} />
        </div>
        <div className="field">
          <label>Price / crate (optional)</label>
          <input type="number" min="0" step="any" value={f.pricePerCrate} onChange={set('pricePerCrate')} placeholder="GH₵" />
        </div>
        <button className="btn btn-gold" onClick={submit} disabled={!canAdd}
          style={{ background: '#D4A537', color: '#1a1200', fontWeight: 700, border: 'none', opacity: canAdd ? 1 : 0.5, cursor: canAdd ? 'pointer' : 'not-allowed' }}>+ Add order</button>
      </div>

      <div style={{ marginTop: 14 }}>
        {sorted.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text3, #83786A)', padding: '8px 0' }}>No unfulfilled orders.</div>
        ) : sorted.map((o) => {
          const overdue = o.dueDate && o.dueDate < today;
          return (
            <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap',
              padding: '9px 0', borderTop: '1px solid rgba(212,165,55,0.12)', fontSize: 13 }}>
              <div>
                <strong>{o.customerName || 'Unknown'}</strong>
                {' · '}{o.unit === 'eggs' && o.eggs ? `${num(o.eggs)} eggs (${num(o.crates, 1)} crates)` : `${num(o.crates, 1)} crates`}
                <div style={{ fontSize: 11, color: 'var(--text3, #83786A)' }}>
                  Requested {fmt(o.requestedDate || o.createdDate)} · Wanted{' '}
                  <span style={{ color: overdue ? '#e05252' : undefined }}>{fmt(o.dueDate)}{overdue ? ' (overdue)' : ''}</span>
                </div>
              </div>
              {deliverId === o.id ? (
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input type="date" value={deliverDate} onChange={(e) => setDeliverDate(e.target.value)} style={{ width: 140 }} />
                  <button className="btn btn-green" onClick={() => { onDeliver(o.id, deliverDate); setDeliverId(null); }}>Confirm</button>
                  <button className="btn" onClick={() => setDeliverId(null)}>✕</button>
                </div>
              ) : (
                <button className="btn btn-green" onClick={() => { setDeliverId(o.id); setDeliverDate(todayISO()); }}>✓ Delivered</button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Dashboard ---------------- */

export function DashboardTab({
  currentBirds, totalMortality, survivalRate, totalFeed, feedBalance,
  totalFeedCost, feedCostPerBird, henDayPct, totalEggs, totalCracked, eggsToday, eggsThisWeek,
  eggOpenOrders = [], eggCustomers = [], onAddEggOrder, onDeliverEggOrder,
  weeksToPOL, polWeek, currentFeedPhase, standardWeight, latestSample,
  flockType, fcr, fcrTarget, totalRevenue, flockCost, flockMargin,
  feedDaysLeft, avgDailyFeed, daysSinceLitterChange, litterCondition, litterDue, manureHarvested,
  mortalityByCause, chartData, feedChartData, growthChartData, vaxStatus, vaxPending, revenueChartData, onExport,
  flockBudget, flockCostBreakdown, onSetFlockBudget,
}) {
  const causeEntries = Object.entries(mortalityByCause);
  const isBroiler = flockType === 'broiler';
  // A layer flock racks up 365+ daily entries a year — plotting all of them
  // slows the charts down for no real benefit, since the last few months
  // are what actually matters day to day. Default to a 90-day window with
  // the option to see everything.
  const [chartWindow, setChartWindow] = useState(90);
  const [showFlockBudgetModal, setShowFlockBudgetModal] = React.useState(false);
  const windowedChart = chartWindow === 0 ? chartData : chartData.slice(-chartWindow);
  const windowedFeedChart = chartWindow === 0 ? feedChartData : feedChartData.slice(-chartWindow);
  const feedTone = feedDaysLeft == null ? undefined : feedDaysLeft <= 3 ? 'rust' : feedDaysLeft <= 7 ? 'gold' : 'green';
  const litterTone = litterCondition === 'Wet' || litterCondition === 'Caked' ? 'rust'
    : litterDue ? 'gold' : litterCondition ? 'green' : undefined;
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Overview</h3>
        <button className="btn" onClick={onExport}>⤓ Export weekly report</button>
      </div>

      <div className="grid grid-4">
        <StatCard title="Current Flock" value={num(currentBirds)} tone="gold" foot="birds on hand" />
        <StatCard title="Total Mortality" value={num(totalMortality)} tone="rust" foot={`${num(survivalRate, 1)}% survival`} />
        <StatCard title="Feed Used" value={`${num(totalFeed, 1)} kg`} foot={totalFeedCost ? `GH₵ ${num(totalFeedCost, 2)} spent` : 'cumulative to date'} />
        <StatCard title="Feed Balance" value={feedBalance !== null ? `${num(feedBalance, 1)} kg` : '—'} tone="green" foot="in store" />
      </div>

      <div className="grid grid-4" style={{ marginTop: 16 }}>
        {isBroiler ? (
          <StatCard
            title="FCR (to date)"
            value={fcr != null ? num(fcr, 2) : '—'}
            tone={fcr != null ? (fcr <= fcrTarget ? 'green' : 'rust') : undefined}
            foot={fcr != null ? `target ≤ ${num(fcrTarget, 2)} · kg feed / kg bird` : 'log feed + a weight sample'}
          />
        ) : (
          <StatCard
            title="Hen-Day Egg %"
            value={henDayPct !== null ? `${num(henDayPct, 1)}%` : '—'}
            tone="green"
            foot={totalEggs ? `${num(totalEggs)} eggs total, ${num(totalCracked)} cracked` : 'not laying yet'}
          />
        )}
        {isBroiler ? (
          <StatCard
            title="Avg Weight"
            value={latestSample ? `${num(latestSample.avgWeightG)} g` : '—'}
            tone={latestSample && standardWeight ? (latestSample.avgWeightG >= standardWeight ? 'green' : 'rust') : undefined}
            foot={standardWeight ? `target ${num(standardWeight)} g this week` : 'weigh a sample to compare'}
          />
        ) : (
          <StatCard
            title="Point of Lay"
            value={weeksToPOL > 0 ? `${weeksToPOL} wks away` : 'Reached'}
            tone="gold"
            foot={`standard ~week ${polWeek}`}
          />
        )}
        <StatCard
          title="Feed Phase"
          value={currentFeedPhase || '—'}
          foot="per breed feeding standard"
        />
        {isBroiler ? (
          <StatCard title="Feed Cost" value={totalFeedCost ? `GH₵ ${num(totalFeedCost, 2)}` : '—'} tone="rust" foot="total spent, this flock" />
        ) : (
          <StatCard
            title="Weight vs Standard"
            value={latestSample ? `${num(latestSample.avgWeightG)} g` : '—'}
            tone={latestSample && standardWeight ? (latestSample.avgWeightG >= standardWeight ? 'green' : 'rust') : undefined}
            foot={standardWeight ? `target ${num(standardWeight)} g this week` : 'no standard for this week'}
          />
        )}
      </div>

      {!isBroiler && (
        <div className="grid grid-4" style={{ marginTop: 16 }}>
          <StatCard
            title="Crates Today"
            value={num(eggsToday / CRATE_SIZE, 1)}
            tone="green"
            foot={`${num(eggsToday)} egg${eggsToday === 1 ? '' : 's'} · ${CRATE_SIZE}/crate`}
          />
          <StatCard
            title="Crates This Week"
            value={num(eggsThisWeek / CRATE_SIZE, 1)}
            tone="gold"
            foot={`${num(eggsThisWeek)} eggs, last 7 days`}
          />
        </div>
      )}

      {!isBroiler && onAddEggOrder && (
        <EggOrdersPanel
          openOrders={eggOpenOrders}
          customers={eggCustomers}
          eggsToday={eggsToday}
          onAdd={onAddEggOrder}
          onDeliver={onDeliverEggOrder}
        />
      )}

      <div className="grid grid-4" style={{ marginTop: 16 }}>
        <StatCard title="Revenue" value={`GH₵ ${num(totalRevenue, 2)}`} tone="green" foot="sales logged for this flock" />
        <StatCard title="Spent So Far" value={`GH₵ ${num(flockCost, 2)}`} tone="rust" foot="feed + litter + setup (running total)" />
        <StatCard title="Margin" value={`GH₵ ${num(flockMargin, 2)}`} tone={flockMargin >= 0 ? 'green' : 'rust'} foot={flockMargin >= 0 ? 'in profit' : 'below break-even'} />
        <StatCard title="Break-even" value={totalRevenue >= flockCost ? 'Reached' : `GH₵ ${num(flockCost - totalRevenue, 2)}`} foot={totalRevenue >= flockCost ? 'sales cover costs' : 'more sales to break even'} />
      </div>

      {/* Flock budget vs actual */}
      {onSetFlockBudget && flockCostBreakdown && (() => {
        const hasBudget = flockBudget && Object.keys(flockBudget).length > 0;
        return (
          <div style={{ marginTop: 20, marginBottom: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <p style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)', margin: 0 }}>Budget vs Actual — This Flock</p>
              <button className="btn" style={{ fontSize: 11, padding: '3px 10px' }} onClick={() => setShowFlockBudgetModal(true)}>
                {hasBudget ? '✏️ Edit budget' : '+ Set budget'}
              </button>
            </div>
            {hasBudget
              ? <BudgetVsActual categories={POULTRY_BUDGET_CATS} budget={flockBudget} actuals={flockCostBreakdown} />
              : <p style={{ fontSize: 13, color: 'var(--text3)', margin: '0 0 16px' }}>No budget set yet. Click <strong>+ Set budget</strong> to plan this flock's expenses.</p>
            }
            {showFlockBudgetModal && (
              <BudgetSetModal
                title="Set flock budget"
                categories={POULTRY_BUDGET_CATS}
                currentBudget={flockBudget}
                onClose={() => setShowFlockBudgetModal(false)}
                onSave={(b) => { onSetFlockBudget(b); setShowFlockBudgetModal(false); }}
              />
            )}
          </div>
        );
      })()}

      <div className="grid grid-4" style={{ marginTop: 16 }}>
        <StatCard
          title="Feed Runs Out"
          value={feedDaysLeft != null ? (feedDaysLeft <= 0 ? 'Out of stock' : `${feedDaysLeft} days`) : '—'}
          tone={feedTone}
          foot={avgDailyFeed ? `using ~${num(avgDailyFeed, 1)} kg/day` : 'log feed use to project'}
        />
        <StatCard
          title="Litter Age"
          value={daysSinceLitterChange != null ? `${daysSinceLitterChange} days` : '—'}
          tone={litterTone}
          foot={litterDue ? 'change due' : (litterCondition ? `last logged ${litterCondition.toLowerCase()}` : 'no litter logged')}
        />
        <StatCard
          title="Manure Banked"
          value={manureHarvested ? `${num(manureHarvested, 1)} bags` : '—'}
          tone="green"
          foot="cleared litter sent to fields"
        />
        <StatCard title="Feed / Bird" value={feedCostPerBird ? `GH₵ ${num(feedCostPerBird, 2)}` : '—'} foot="feed cost per bird" />
      </div>

      <div className="panel-head" style={{ marginTop: 8 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Trends</h3>
        <div className="field-seg" style={{ marginBottom: 0 }}>
          {[[30, '30d'], [90, '90d'], [180, '180d'], [0, 'All']].map(([d, label]) => (
            <button key={d} className={chartWindow === d ? 'active' : ''} onClick={() => setChartWindow(d)}>{label}</button>
          ))}
        </div>
      </div>

      {/* ── Production Trend (FIRST chart) ── */}
      {!isBroiler && (
        <div className="panel">
          <div className="panel-head"><h3>Egg production trend — daily eggs &amp; hen-day %</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={windowedChart} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis yAxisId="eggs" tickLine={false} axisLine={false} />
                <YAxis yAxisId="pct" orientation="right" tickLine={false} axisLine={false} unit="%" domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }}
                  formatter={(val, name) => name === 'Hen-day %' ? [`${num(val, 1)}%`, name] : [num(val), name]}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                <Bar yAxisId="eggs" dataKey="eggs" name="Eggs collected" fill="#D4A537" opacity={0.85} barSize={8} radius={[3, 3, 0, 0]} />
                <Line yAxisId="pct" type="monotone" dataKey="henDay" name="Hen-day %" stroke="#7A9A66" strokeWidth={2} dot={false} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
      {isBroiler && (
        <div className="panel">
          <div className="panel-head"><h3>Daily feed intake &amp; flock size trend</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={windowedChart} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis yAxisId="left" tickLine={false} axisLine={false} />
                <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                <Area yAxisId="left" type="monotone" dataKey="feedGiven" name="Feed (kg)" fill="#7A9A6622" stroke="#7A9A66" strokeWidth={2} />
                <Line yAxisId="right" type="monotone" dataKey="closing" name="Birds" stroke="#D4A537" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ── Revenue by section — from first record to today ── */}
      {revenueChartData && revenueChartData.length > 0 && (
        <div className="panel">
          <div className="panel-head">
            <h3>Revenue by farm section</h3>
            <span style={{ fontSize: 11, color: '#83786A' }}>GH₵ · from first recorded sale</span>
          </div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueChartData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#423827' }} tick={{ fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `₵${v >= 1000 ? (v/1000).toFixed(1)+'k' : v}`} />
                <Tooltip
                  contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }}
                  formatter={(val, name) => [`GH₵ ${Number(val).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, name]}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                <Bar dataKey="Poultry"  stackId="rev" fill="#D4A537" radius={[0,0,0,0]} />
                <Bar dataKey="Pepper"   stackId="rev" fill="#7A9A66" radius={[0,0,0,0]} />
                <Bar dataKey="Goats"    stackId="rev" fill="#C15F41" radius={[0,0,0,0]} />
                <Bar dataKey="My Farms" stackId="rev" fill="#7AABBA" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ── Flock population & mortality ── */}
      <div className="panel">
        <div className="panel-head"><h3>Flock population &amp; daily mortality</h3></div>
        <div className="chart-card">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={windowedChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
              <YAxis yAxisId="left" tickLine={false} axisLine={false} />
              <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
              <Area yAxisId="left" type="monotone" dataKey="closing" name="Birds" fill="#D4A53722" stroke="#D4A537" strokeWidth={2} />
              <Bar yAxisId="right" dataKey="mortality" name="Deaths" fill="#C15F41" barSize={10} radius={[3, 3, 0, 0]} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="panel">
          <div className="panel-head"><h3>Feed given per day (kg)</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={windowedChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="feedGiven" name="Feed (kg)" fill="#7A9A6622" stroke="#7A9A66" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><h3>Feed store balance (kg)</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={windowedFeedChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="balance" name="Balance (kg)" fill="#D4A53722" stroke="#D4A537" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="panel">
          <div className="panel-head"><h3>Growth vs. breed standard (g)</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={growthChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="week" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                <Line type="monotone" dataKey="standard" name="Standard" stroke="#83786A" strokeWidth={2} dot={false} strokeDasharray="4 3" />
                <Line type="monotone" dataKey="actual" name="Your sample" stroke="#D4A537" strokeWidth={2} connectNulls dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><h3>Mortality by cause</h3></div>
          {causeEntries.length === 0 ? (
            <p className="empty">No cause-of-death tags recorded yet — add one next time you log a death.</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Cause</th><th>Birds lost</th></tr></thead>
                <tbody>
                  {causeEntries.map(([cause, n]) => (
                    <tr key={cause}><td>{cause}</td><td className="mono">{num(n)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <p className="section-title">Vaccinations</p>
      {vaxPending && vaxPending.length > 0 && (
        <p className="stat-foot" style={{ marginTop: -6, marginBottom: 12 }}>
          <strong style={{ color: 'var(--gold)' }}>{vaxPending.length} scheduled shot(s)</strong> waiting
          for you to confirm whether they were given. Open the Health tab to mark them.
        </p>
      )}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Disease</th><th>Status</th><th>Date</th><th>Method</th></tr>
          </thead>
          <tbody>
            {(vaxPending || []).map((v) => (
              <tr key={`p-${v.id}`}>
                <td>{v.disease || v.vaccine}</td>
                <td><span className="tag gold">To confirm</span></td>
                <td className="mono">{fmtDate(v.dueDate)}</td>
                <td>{v.method || '—'}</td>
              </tr>
            ))}
            {vaxStatus.map((v) => (
              <tr key={`d-${v.id}`}>
                <td>{v.disease || v.vaccine}</td>
                <td><span className="tag green">Done</span></td>
                <td className="mono">{fmtDate(v.date)}</td>
                <td>{v.method || '—'}</td>
              </tr>
            ))}
            {vaxStatus.length === 0 && (!vaxPending || vaxPending.length === 0) && (
              <tr><td colSpan={4} className="empty">No vaccination records yet — load a programme from the Health tab.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------------- Destroyed Eggs quick-log modal ---------------- */

export function DestroyedEggsModal({ dailyLog, onSave, onClose }) {
  const yesterday = todayISO(); // default to today; user can change to yesterday
  const [date, setDate] = useState(() => {
    // default to most recent log date that has eggs
    const last = [...dailyLog].reverse().find((r) => (Number(r.eggs) || 0) > 0);
    return last ? last.date : todayISO();
  });
  const [count, setCount] = useState('');
  const [cause, setCause] = useState('Mouse/rat eaten');

  // find the matching log entry for the chosen date
  const matchEntry = dailyLog.find((r) => r.date === date);
  const existingCracked = matchEntry ? (Number(matchEntry.eggsCracked) || 0) : 0;
  const newTotal = existingCracked + (Number(count) || 0);

  function submit() {
    const n = Number(count);
    if (!n || n < 1) return;
    onSave({ date, count: n, cause, matchEntry });
  }

  const modal = {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
    display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    zIndex: 1200, padding: '0 0 env(safe-area-inset-bottom,0)',
  };
  const sheet = {
    background: '#1e1e1e', borderRadius: '18px 18px 0 0',
    width: '100%', maxWidth: 480, padding: '20px 20px 32px',
    boxShadow: '0 -4px 40px rgba(0,0,0,0.7)',
    border: '1px solid rgba(224,92,92,0.25)',
  };

  return (
    <div style={modal} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={sheet}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 18 }}>
          <span style={{ fontSize: 22, marginRight: 10 }}>🐭</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#fff' }}>Log Destroyed Eggs</div>
            <div style={{ fontSize: 12, color: '#888' }}>Eaten or broken — deducted from stock for that day</div>
          </div>
          <button onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#666', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>✕</button>
        </div>

        {/* Date */}
        <div style={{ marginBottom: 14 }}>
          <label style={{ display: 'block', fontSize: 12, color: '#888', marginBottom: 4 }}>Which day?</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
              color: '#fff', borderRadius: 10, padding: '9px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box' }} />
          {matchEntry
            ? <div style={{ fontSize: 11, color: '#7A9A66', marginTop: 4 }}>✓ Found log entry for this day — {Number(matchEntry.eggs) || 0} eggs collected{existingCracked > 0 ? `, ${existingCracked} already marked destroyed` : ''}</div>
            : <div style={{ fontSize: 11, color: '#D4A537', marginTop: 4 }}>⚠ No log entry found for this day — destruction will be recorded as a note</div>
          }
        </div>

        {/* Count */}
        <div style={{ marginBottom: 14 }}>
          <label style={{ display: 'block', fontSize: 12, color: '#888', marginBottom: 4 }}>How many eggs destroyed?</label>
          <input type="number" min="1" value={count} onChange={(e) => setCount(e.target.value)}
            placeholder="e.g. 3"
            style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
              color: '#fff', borderRadius: 10, padding: '9px 12px', fontSize: 20, fontWeight: 700, outline: 'none', boxSizing: 'border-box' }} />
          {Number(count) > 0 && matchEntry && (
            <div style={{ fontSize: 11, color: '#e05c5c', marginTop: 4 }}>
              Total destroyed for {date}: {newTotal} egg{newTotal !== 1 ? 's' : ''}
              {existingCracked > 0 ? ` (was ${existingCracked}, adding ${count})` : ''}
            </div>
          )}
        </div>

        {/* Cause */}
        <div style={{ marginBottom: 22 }}>
          <label style={{ display: 'block', fontSize: 12, color: '#888', marginBottom: 4 }}>Cause</label>
          <select value={cause} onChange={(e) => setCause(e.target.value)}
            style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
              color: '#fff', borderRadius: 10, padding: '9px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}>
            <option value="Mouse/rat eaten">🐭 Mouse / rat eaten</option>
            <option value="Broken in crate">📦 Broken in crate</option>
            <option value="Broken at collection">🤲 Broken at collection</option>
            <option value="Trampled by birds">🐔 Trampled by birds</option>
            <option value="Thin shell">🥚 Thin shell</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onClose}
            style={{ flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
              color: '#aaa', borderRadius: 10, padding: '11px', cursor: 'pointer', fontSize: 14, fontWeight: 600 }}>
            Cancel
          </button>
          <button onClick={submit} disabled={!count || Number(count) < 1}
            style={{ flex: 2, background: Number(count) >= 1 ? 'rgba(224,92,92,0.2)' : 'rgba(255,255,255,0.04)',
              border: `1px solid ${Number(count) >= 1 ? 'rgba(224,92,92,0.5)' : 'rgba(255,255,255,0.08)'}`,
              color: Number(count) >= 1 ? '#e05c5c' : '#444',
              borderRadius: 10, padding: '11px', cursor: Number(count) >= 1 ? 'pointer' : 'default',
              fontSize: 14, fontWeight: 700 }}>
            🐭 Record {count ? `${count} destroyed` : 'destroyed eggs'}
          </button>
        </div>
      </div>
    </div>
  );
}
