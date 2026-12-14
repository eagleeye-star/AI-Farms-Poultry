import { useState } from 'react';
import { ResponsiveContainer, ComposedChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Line, Bar, ReferenceDot } from 'recharts';
import { Field, Modal, StatCard, useToastConfirm } from './common';
import { CRATE_SIZE, daysBetween, fmtDate, num, todayISO } from './storage';
import { addDaysISO, medCourseStatus, newId } from './cropHelpers';


/* ---------------- Health tab ---------------- */

/* ---------------- Health tab ---------------- */

export function HealthTab({ meds, vax, vaxStatus, vaxPending, flock, onSetVaxStatus, onDeleteVax, onLoadTemplate, onAddMed, onAddVax, onToggleMedDay, onDeleteMed }) {
  const { askConfirm } = useToastConfirm();
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Health</h3>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={onLoadTemplate}>⤓ Load {flock?.type === 'broiler' ? 'Ross 308' : 'Hy-Line'} programme</button>
          <button className="btn" onClick={onAddVax}>+ Vaccination</button>
          <button className="btn btn-gold" onClick={onAddMed}>+ Medication</button>
        </div>
      </div>

      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 14 }}>
        Loading a programme fills in the standard schedule from this flock&apos;s start date. These are typical
        Ghanaian schedules — confirm them with your vet or hatchery, since local disease pressure varies.
      </p>

      {vaxPending && vaxPending.length > 0 && (
        <>
          <p className="section-title" style={{ marginTop: 0 }}>
            To confirm ({vaxPending.length})
          </p>
          <p className="stat-foot" style={{ marginTop: -6, marginBottom: 12 }}>
            These are scheduled, not recorded. Tell the app what actually happened —
            nothing is assumed either way.
          </p>
          <div className="confirm-list">
            {[...vaxPending].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).map((v) => (
              <div className="confirm-row" key={v.id}>
                <div className="confirm-main">
                  <div className="confirm-title">{v.disease || v.vaccine}</div>
                  <div className="confirm-sub">
                    {v.vaccine}{v.method ? ` · ${v.method}` : ''} · scheduled {fmtDate(v.dueDate)}
                    {v.daysLeft != null && (
                      v.daysLeft > 0 ? ` · in ${v.daysLeft}d`
                        : v.daysLeft === 0 ? ' · today'
                        : ` · ${Math.abs(v.daysLeft)}d ago`
                    )}
                  </div>
                </div>
                <div className="confirm-actions">
                  <button className="btn btn-green" onClick={() => onSetVaxStatus(v.id, 'done')}>Done</button>
                  <button className="btn" onClick={() => onSetVaxStatus(v.id, 'skipped')}>Not given</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <p className="section-title">Vaccination schedule</p>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Status</th><th>Date</th><th>Vaccine</th><th>Disease</th><th>Method</th><th>Notes</th><th></th></tr></thead>
          <tbody>
            {vax.map((v) => (
              <tr key={v.id || `${v.disease}-${v.date}`}>
                <td>
                  {v.status === 'done' ? <span className="tag green">Done</span>
                    : v.status === 'skipped' ? <span className="tag rust">Not given</span>
                    : <span className="tag gold">Scheduled</span>}
                </td>
                <td className="mono">{fmtDate(v.status === 'planned' ? v.dueDate : v.date)}</td>
                <td>{v.vaccine}</td>
                <td>{v.disease}</td>
                <td>{v.method || '—'}</td>
                <td className="notes">{v.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    {v.status !== 'planned' && (
                      <button className="link-btn" onClick={() => onSetVaxStatus(v.id, 'planned')}>Undo</button>
                    )}
                    {onDeleteVax && v.id && (
                      <button className="link-btn rust" onClick={() => onDeleteVax(v.id)}>Delete</button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
            {vax.length === 0 && <tr><td colSpan={7} className="empty">No vaccinations logged yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <p className="section-title">Medications</p>
      {(() => {
        const active = meds
          .map((m) => ({ med: m, status: medCourseStatus(m) }))
          .filter(({ status }) => !status.complete && (status.activeToday || status.overdue));
        return active.length > 0 && (
          <>
            <p className="stat-foot" style={{ marginTop: -6, marginBottom: 12 }}>
              <strong style={{ color: 'var(--gold)' }}>{active.length} course(s) in progress</strong> — tap a day
              once it's actually been given.
            </p>
            <div className="confirm-list" style={{ marginBottom: 18 }}>
              {active.map(({ med, status }) => (
                <div className="confirm-row" key={med.id} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <div className="confirm-main">
                      <div className="confirm-title">{med.drug}{med.purpose ? ` — ${med.purpose}` : ''}</div>
                      <div className="confirm-sub">
                        {med.dosage ? `${med.dosage} · ` : ''}{fmtDate(status.dates[0])}–{fmtDate(status.dates[status.dates.length - 1])}
                        {status.overdue && <span style={{ color: 'var(--rust)' }}> · a day was missed</span>}
                      </div>
                    </div>
                    <span className={`tag ${status.overdue ? 'rust' : 'gold'}`}>{status.givenCount}/{status.total} days</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {status.dates.map((d, i) => {
                      const given = (med.daysGiven || []).includes(d);
                      const missed = !given && d < todayISO();
                      return (
                        <button
                          key={d}
                          className={`day-chip${given ? ' given' : ''}${missed ? ' missed' : ''}`}
                          onClick={() => onToggleMedDay(med.id, d)}
                          title={fmtDate(d)}
                        >
                          {given ? '✓' : missed ? '!' : i + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </>
        );
      })()}
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Drug</th><th>Purpose</th><th>Dosage</th><th>Duration</th><th>Progress</th><th>By</th><th>Notes</th><th></th></tr></thead>
          <tbody>
            {meds.map((m) => {
              const status = medCourseStatus(m);
              return (
                <tr key={m.id || m.date}>
                  <td className="mono">{fmtDate(m.date)}</td>
                  <td>{m.drug}</td>
                  <td>{m.purpose || '—'}</td>
                  <td>{m.dosage || '—'}</td>
                  <td className="mono">{m.duration ? `${m.duration}d` : '—'}</td>
                  <td>
                    <span className={`tag ${status.complete ? 'green' : status.overdue ? 'rust' : 'gold'}`}>
                      {status.givenCount}/{status.total}
                    </span>
                  </td>
                  <td>{m.by || '—'}</td>
                  <td className="notes">{m.notes || ''}</td>
                  <td>{m.id && onDeleteMed && <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this medication record?')) onDeleteMed(m.id); }}>Delete</button>}</td>
                </tr>
              );
            })}
            {meds.length === 0 && <tr><td colSpan={9} className="empty">No medications logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function MedForm({ onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), drug: '', purpose: '', dosage: '', duration: '', by: 'Oscar', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const duration = f.duration === '' ? 1 : Math.max(1, Number(f.duration) || 1);
  const end = addDaysISO(f.date, duration - 1);
  function submit() {
    if (!f.date || !f.drug) return;
    onSave({
      id: newId(),
      date: f.date, drug: f.drug, purpose: f.purpose || null, dosage: f.dosage || null,
      duration: f.duration === '' ? null : Number(f.duration), start: f.date, end,
      // Today's dose is being given right now, so Day 1 starts checked —
      // the rest of the course gets confirmed day by day as it happens.
      daysGiven: [f.date],
      by: f.by || null, notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add medication" sub={f.duration !== '' ? `Course runs ${fmtDate(f.date)} through ${fmtDate(end)} (${duration} day${duration > 1 ? 's' : ''}).` : undefined} onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Drug name"><input value={f.drug} onChange={set('drug')} /></Field>
        <Field label="Purpose"><input value={f.purpose} onChange={set('purpose')} /></Field>
        <Field label="Dosage"><input value={f.dosage} onChange={set('dosage')} placeholder="e.g. 3g per 3L water" /></Field>
        <Field label="Duration (days)"><input type="number" min="1" value={f.duration} onChange={set('duration')} placeholder="how many days the course runs" /></Field>
        <Field label="Administered by"><input value={f.by} onChange={set('by')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

export function VaxForm({ flockStartDate, onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), vaccine: '', disease: '', method: 'Water', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const birdAge = flockStartDate && f.date ? daysBetween(flockStartDate, f.date) + 1 : null;
  function submit() {
    if (!f.date || !f.vaccine) return;
    onSave({
      id: newId(),
      date: f.date, vaccine: f.vaccine, disease: f.disease || f.vaccine,
      birdAge, method: f.method || null,
      notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add vaccination" onClose={onClose}>
      <div className="form-grid">
        <Field label="Date given"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Vaccine name"><input value={f.vaccine} onChange={set('vaccine')} /></Field>
        <Field label="Disease"><input value={f.disease} onChange={set('disease')} /></Field>
        <Field label="Bird age (auto)"><input value={birdAge != null ? `${birdAge} days` : 'set flock start date'} disabled /></Field>
        <Field label="Method">
          <select value={f.method} onChange={set('method')}>
            <option>Water</option><option>Injection</option><option>Eye drop</option><option>Spray</option>
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

/* ---------------- Growth tab ---------------- */

export function GrowthTab({ weightSamples, growthChartData, feedStandard, flockType, onAdd }) {
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Growth &amp; Weight Sampling</h3>
        <button className="btn btn-gold" onClick={onAdd}>+ Add weight sample</button>
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Sample average vs. breed standard (g)</h3></div>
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

      <p className="section-title">Weight samples logged</p>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Sample size</th><th>Avg weight (g)</th><th>Notes</th></tr></thead>
          <tbody>
            {weightSamples.map((s) => (
              <tr key={s.id || s.date}>
                <td className="mono">{fmtDate(s.date)}</td>
                <td className="mono">{num(s.sampleSize)}</td>
                <td className="mono">{num(s.avgWeightG)}</td>
                <td className="notes">{s.notes || ''}</td>
              </tr>
            ))}
            {weightSamples.length === 0 && <tr><td colSpan={4} className="empty">No weight samples yet — weigh 10–20 birds and log the average weekly.</td></tr>}
          </tbody>
        </table>
      </div>

      <p className="section-title">Breed feeding &amp; growth standard ({flockType === 'broiler' ? 'Ross 308' : 'Hy-Line'})</p>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Week</th><th>Feed type</th><th>Feed intake (g/bird/day)</th><th>Target weight (g)</th></tr></thead>
          <tbody>
            {feedStandard.map((r) => (
              <tr key={r.week}>
                <td className="mono">W{r.week}</td>
                <td>{r.feedType || '—'}</td>
                <td className="mono">{num(r.feedIntakePerBirdG)}</td>
                <td className="mono">{num(r.estWeightG)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------------- Laying rate, egg cash flow & stock ---------------- */

export function LayingEggsTab({
  actualFirstEggDate, daysSinceFirstEgg, weeksToPOL, polWeek,
  henDayPct, weeklyLayPct, monthlyLayPct, standardLayPct, layTrendData, layPeak,
  eggLedger, eggsInStock, eggTotals, totalEggs, totalCracked,
  eggRevenue, eggRevenueToday, eggRevenueWeek, eggRevenueMonth,
  avgEggPrice, costPerEgg, eggMarginPerEgg, crackedValueLost,
  layDropAlert, growerLayerMismatch, totalGradeA, totalGradeB,
}) {
  const [chartWindow, setChartWindow] = useState(90);
  const windowed = chartWindow === 0 ? layTrendData : layTrendData.slice(-chartWindow);
  const vsStandard = standardLayPct != null && henDayPct != null ? henDayPct - standardLayPct : null;

  // The marker sits on the line at the peak week's own end-date, using that
  // day's actual plotted value — so it lands exactly on the curve rather
  // than floating off it, even though the "peak" figure itself (in the stat
  // card) is a smoothed 7-day average, not that one day's raw number.
  const peakLabel = layPeak ? fmtDate(layPeak.date).slice(0, 6) : null;
  const peakPoint = peakLabel ? windowed.find((d) => d.date === peakLabel) : null;

  return (
    <>
      {!actualFirstEggDate ? (
        <>
          <p className="section-title" style={{ marginTop: 0 }}>Point of lay</p>
          <p className="empty" style={{ padding: '18px 0' }}>
            No eggs logged yet. {weeksToPOL > 0
              ? `The Hy-Line standard puts point of lay around week ${polWeek} — about ${weeksToPOL} week(s) away at the current pace.`
              : `This flock is past the standard week-${polWeek} point of lay with nothing logged yet — worth a closer look if that continues.`}
          </p>
        </>
      ) : (
        <div className="stale-banner" style={{ marginBottom: 18, borderColor: 'rgba(122, 154, 102, 0.5)' }}>
          🥚 <span>
            <strong>First egg: {fmtDate(actualFirstEggDate)}</strong> ({daysSinceFirstEgg} day{daysSinceFirstEgg === 1 ? '' : 's'} ago) —
            this flock's real point of lay, recorded from the day eggs actually started, not a breed-standard guess.
          </span>
        </div>
      )}

      {growerLayerMismatch && (
        <div className="stale-banner" style={{ marginBottom: 18 }}>
          ⚠ <span>
            Eggs have started — make sure the feeder actually has <strong>Layer feed</strong> in it, not
            Grower. Layer feed carries the calcium (3.4–4.2%) a laying hen needs for shell strength —
            grower feed alone runs closer to 1%. This nudge only shows for the first two weeks of lay.
          </span>
        </div>
      )}

      {layDropAlert && (
        <div className="stale-banner" style={{ marginBottom: 18 }}>
          ⚠ <span>
            Laying rate has fallen this week (7-day average now {num(weeklyLayPct, 1)}%) compared to the
            week before — worth checking feed, water, heat, and light hours, and watching for any early
            signs of illness. A real drop like this is often the first sign of a problem, before birds
            look sick.
          </span>
        </div>
      )}

      <p className="section-title" style={{ marginTop: 0 }}>Laying rate</p>
      <div className="grid grid-4">
        <StatCard title="Today" value={henDayPct != null ? `${num(layTrendData[layTrendData.length - 1]?.eggs || 0)} eggs` : '—'} tone="green" foot={henDayPct != null ? `${num(henDayPct, 1)}% hen-day` : 'no data'} />
        <StatCard title="7-Day Average" value={weeklyLayPct != null ? `${num(weeklyLayPct, 1)}%` : '—'} tone="gold" />
        <StatCard title="30-Day Average" value={monthlyLayPct != null ? `${num(monthlyLayPct, 1)}%` : '—'} />
        <StatCard
          title="vs. Hy-Line Standard"
          value={vsStandard != null ? `${vsStandard >= 0 ? '+' : ''}${num(vsStandard, 1)} pts` : '—'}
          tone={vsStandard != null ? (vsStandard >= -3 ? 'green' : 'rust') : undefined}
          foot={standardLayPct != null ? `standard ~${num(standardLayPct, 1)}% this week` : 'outside reference range'}
        />
        <StatCard
          title="Peak So Far"
          value={layPeak ? `${num(layPeak.pct, 1)}%` : '—'}
          tone="gold"
          foot={layPeak ? `best week, ending ${fmtDate(layPeak.date)}` : 'not enough data yet'}
        />
      </div>

      <div className="panel-head" style={{ marginTop: 18, marginBottom: 0 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Trend</h3>
        <div className="field-seg" style={{ marginBottom: 0 }}>
          {[[30, '30d'], [90, '90d'], [180, '180d'], [0, 'All']].map(([d, label]) => (
            <button key={d} className={chartWindow === d ? 'active' : ''} onClick={() => setChartWindow(d)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="panel">
        <div className="panel-head"><h3>Daily eggs collected &amp; hen-day % vs. Hy-Line standard</h3></div>
        <div className="chart-card">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={windowed} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
              <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
              <YAxis yAxisId="eggs" tickLine={false} axisLine={false} />
              <YAxis yAxisId="pct" orientation="right" tickLine={false} axisLine={false} unit="%" domain={[0, 100]} />
              <Tooltip
                contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }}
                formatter={(val, name) => name === 'Actual %' || name === 'Hy-Line standard %' ? [`${num(val, 1)}%`, name] : [num(val), name]}
              />
              <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
              <Bar yAxisId="eggs" dataKey="eggs" name="Eggs collected" fill="#D4A537" opacity={0.75} barSize={8} radius={[3, 3, 0, 0]} />
              <Line yAxisId="pct" type="monotone" dataKey="actual" name="Actual %" stroke="#D4A537" strokeWidth={2} dot={false} connectNulls />
              <Line yAxisId="pct" type="monotone" dataKey="standard" name="Hy-Line standard %" stroke="#7A9A66" strokeWidth={1.5} strokeDasharray="4 3" dot={false} connectNulls />
              {peakPoint && peakPoint.actual != null && (
                <ReferenceDot
                  yAxisId="pct" x={peakPoint.date} y={peakPoint.actual} r={6}
                  fill="#D4A537" stroke="#241F18" strokeWidth={2}
                  label={{ value: `Peak ${num(layPeak.pct, 1)}%`, position: 'top', fill: '#D4A537', fontSize: 11 }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
      {layPeak && !peakPoint && (
        <p className="stat-foot" style={{ marginTop: -8 }}>
          Peak week ({fmtDate(layPeak.date)}) is outside the current {chartWindow === 0 ? 'window' : `${chartWindow}-day window`} — switch to a longer range above to see it marked.
        </p>
      )}

      <p className="section-title">Egg cash flow</p>
      <div className="grid grid-4">
        <StatCard title="Today" value={`GH₵ ${num(eggRevenueToday, 2)}`} tone="green" />
        <StatCard title="This Week" value={`GH₵ ${num(eggRevenueWeek, 2)}`} tone="gold" />
        <StatCard title="This Month" value={`GH₵ ${num(eggRevenueMonth, 2)}`} />
        <StatCard title="All Time" value={`GH₵ ${num(eggRevenue, 2)}`} foot={avgEggPrice != null ? `avg GH₵ ${num(avgEggPrice, 2)}/egg` : ''} />
      </div>

      <p className="section-title">Cost per egg</p>
      <div className="grid grid-4">
        <StatCard title="Feed Cost / Egg" value={costPerEgg != null ? `GH₵ ${num(costPerEgg, 2)}` : '—'} tone="rust" foot="lifetime, this flock" />
        <StatCard title="Avg Sale Price" value={avgEggPrice != null ? `GH₵ ${num(avgEggPrice, 2)}` : '—'} tone="green" />
        <StatCard
          title="Margin / Egg"
          value={eggMarginPerEgg != null ? `GH₵ ${num(eggMarginPerEgg, 2)}` : '—'}
          tone={eggMarginPerEgg != null ? (eggMarginPerEgg >= 0 ? 'green' : 'rust') : undefined}
          foot="feed cost only, not full overhead"
        />
        <StatCard
          title="Lost to Cracked"
          value={crackedValueLost != null ? `GH₵ ${num(crackedValueLost, 2)}` : '—'}
          tone="rust"
          foot={`${num(totalCracked)} cracked, lifetime`}
        />
      </div>

      <p className="section-title">Egg stock — all layer flocks</p>
      <div className="grid grid-4" style={{ marginBottom: 14 }}>
        <StatCard title="In Stock" value={`${num(eggsInStock)} pieces`} tone={eggsInStock < 0 ? 'rust' : 'green'} foot={`≈ ${num(eggsInStock / CRATE_SIZE, 1)} crates`} />
        <StatCard title="Collected" value={num(eggTotals.collected)} tone="gold" foot="lifetime, all layer flocks" />
        <StatCard title="Cracked" value={num(eggTotals.cracked)} tone="rust" />
        <StatCard title="Sold / delivered" value={num(eggTotals.sold + eggTotals.delivered)} foot="pieces, lifetime" />
      </div>
      {eggsInStock < 0 && (
        <p style={{ color: '#e05c5c', fontSize: 13, margin: '0 0 12px' }}>
          ⚠️ Stock is below zero: more eggs are recorded as sold or delivered than collected. Check the Daily Log for missing days and the sales for wrong quantities (crates vs pieces).
        </p>
      )}

      {(totalGradeA > 0 || totalGradeB > 0) && (
        <>
          <p className="section-title">Egg grading</p>
          <div className="grid grid-4" style={{ marginBottom: 14 }}>
            <StatCard title="Grade A" value={num(totalGradeA)} tone="green" foot="large, clean" />
            <StatCard title="Grade B" value={num(totalGradeB)} tone="gold" foot="small or stained" />
            <StatCard
              title="Grade A %"
              value={totalGradeA + totalGradeB > 0 ? `${num((totalGradeA / (totalGradeA + totalGradeB)) * 100, 1)}%` : '—'}
              tone="green"
              foot="of graded eggs"
            />
            <StatCard
              title="Ungraded"
              value={num(Math.max(0, totalEggs - totalGradeA - totalGradeB - totalCracked))}
              foot="no grade recorded"
            />
          </div>
        </>
      )}
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Event</th><th>Change</th><th>Balance after</th></tr></thead>
          <tbody>
            {eggLedger.map((e, i) => (
              <tr key={i}>
                <td className="mono">{fmtDate(e.date)}</td>
                <td>
                  {e.kind === 'collected' && <span className="tag green">Collected</span>}
                  {e.kind === 'cracked' && <span className="tag rust">Cracked</span>}
                  {e.kind === 'sold' && <span className="tag gold">Sold{e.ref.item === 'Eggs (crates)' ? ` (${num(e.ref.quantity)} crate${e.ref.quantity === 1 ? '' : 's'})` : ''}</span>}
                  {e.kind === 'delivered' && <span className="tag gold">Delivered{e.ref.customerName ? ` — ${e.ref.customerName}` : ''}</span>}
                </td>
                <td className="mono">{e.delta > 0 ? '+' : ''}{num(e.delta)}</td>
                <td className="mono"><strong>{num(e.balance)}</strong></td>
              </tr>
            ))}
            {eggLedger.length === 0 && <tr><td colSpan={4} className="empty">Nothing logged yet — the stock balance builds as you log eggs collected in Daily Log and eggs sold in Sales &amp; Profit.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">
        Sold-by-crate assumes {CRATE_SIZE} eggs per crate — adjust in your own head if your crates run a
        different size. The Hy-Line standard line is a typical published curve, not a target: real flocks
        vary with nutrition, heat, and light.
      </p>
    </>
  );
}

export function WeightForm({ onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), sampleSize: '', avgWeightG: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.date || f.avgWeightG === '') return;
    onSave({
      id: newId(),
      date: f.date,
      sampleSize: f.sampleSize === '' ? null : Number(f.sampleSize),
      avgWeightG: Number(f.avgWeightG),
      notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add weight sample" sub="Weigh 10–20 birds and enter the average — the more you sample, the more reliable the trend." onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Sample size (birds weighed)"><input type="number" value={f.sampleSize} onChange={set('sampleSize')} /></Field>
        <Field label="Average weight (g)" span2><input type="number" step="1" value={f.avgWeightG} onChange={set('avgWeightG')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save sample</button>
      </div>
    </Modal>
  );
}
