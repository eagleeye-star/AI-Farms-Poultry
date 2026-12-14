import { useState } from 'react';
import { fmtDate } from './storage';
import {
  BREEDS, FEED_STAGES, CHART_LAST_DAY, HATCHLINE_LAY_FEED_G, LAY_FEED_G,
  checkId, dateOfDay, dayOfAge, feedForDay, isActionItem, medicationForDay,
  nextFeedChange, upcoming, ITEM_KINDS,
} from '../layerProgramme';

const TONE = { rust: '#e05c5c', gold: '#e0a23c', green: '#5bb58a', '': '#8a8f98' };

function Chip({ kind }) {
  const k = ITEM_KINDS[kind] || ITEM_KINDS.task;
  return <span className={`tag ${k.tone}`}>{k.label}</span>;
}

/* "Today's plan" for a layer flock: what feed, what medication, what is coming. */
export function LayerPlanCard({
  flock, today, currentBirds, hasEggs, sampleG, checks = [], onToggle, onSetBreed,
}) {
  const [showAll, setShowAll] = useState(false);
  if (!flock || flock.type !== 'layer' || !flock.startDate) return null;
  const day = dayOfAge(flock.startDate, today);
  if (day == null) return null;
  const breedKey = BREEDS[flock.layerBreed] ? flock.layerBreed : null;
  const doneIds = new Set(checks.map((c) => c.id));

  if (day < 1) {
    return (
      <div className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head"><h3>Layer programme</h3></div>
        <p className="stat-foot" style={{ margin: 0 }}>This flock starts on {fmtDate(flock.startDate)}. The daily feed and medication plan begins on day 1.</p>
      </div>
    );
  }

  const feed = feedForDay(day, { breed: breedKey, hasEggs, birds: currentBirds, sampleG });
  const change = nextFeedChange(day, { hasEggs });
  const items = medicationForDay(day);
  const next = upcoming(flock.startDate, today, 15, { onlyActions: true }).filter((r) => r.inDays > 0).slice(0, 5);
  const overdue = [];
  for (let d = Math.max(1, day - 3); d < day; d++) {
    medicationForDay(d).filter(isActionItem).forEach((it) => {
      if (!doneIds.has(checkId(flock.id, d, it.key))) overdue.push({ day: d, date: dateOfDay(flock.startDate, d), it });
    });
  }

  const amount = feed.gLo != null
    ? `${feed.gLo}-${feed.gHi} g per bird per day${feed.kgPerDay ? ` (about ${feed.kgPerDay[0]}-${feed.kgPerDay[1]} kg for ${currentBirds} birds)` : ''}`
    : null;

  const row = (d, it, dateStr, showDay) => {
    const id = checkId(flock.id, d, it.key);
    const done = doneIds.has(id);
    return (
      <label key={id} style={{
        display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0',
        borderTop: '1px solid var(--border, #2a2f3a)', opacity: done ? 0.55 : 1, cursor: 'pointer',
      }}>
        <input type="checkbox" checked={done} onChange={() => onToggle && onToggle({ id, day: d, key: it.key, date: dateStr, item: it })} style={{ width: 22, height: 22, minWidth: 22, flex: 'none', padding: 0, margin: '1px 0 0' }} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Chip kind={it.kind} />
            <strong style={{ textDecoration: done ? 'line-through' : 'none' }}>{showDay ? `Day ${d} (${fmtDate(dateStr)}): ` : ''}{it.title}</strong>
            {it.hatchline && <span className="tag gold">Book Hatchline</span>}
          </span>
          <span className="stat-foot" style={{ display: 'block', margin: '2px 0 0' }}>{it.detail}{it.route ? ` Route: ${it.route}.` : ''}</span>
        </span>
      </label>
    );
  };

  return (
    <div className="panel" style={{ marginTop: 16 }}>
      <div className="panel-head">
        <h3>Today&apos;s plan · Day {day} · Week {feed.week}</h3>
        <span className="stat-foot" style={{ margin: 0 }}>{fmtDate(today)}</span>
      </div>

      {/* FEED */}
      <div style={{ background: `${TONE.green}1a`, border: `1px solid ${TONE.green}55`, borderRadius: 8, padding: '10px 12px', marginBottom: 10 }}>
        <div style={{ fontSize: 12, opacity: 0.75 }}>FEED TODAY</div>
        <div style={{ fontSize: 18, fontWeight: 600 }}>{feed.stage.name}</div>
        <div className="stat-foot" style={{ margin: '2px 0 0' }}>{feed.stage.hyline}. {feed.stage.blurb}</div>
        {amount && <div style={{ marginTop: 4 }}>{amount}</div>}
        {feed.wLo != null && <div className="stat-foot" style={{ margin: '2px 0 0' }}>Target body weight this week: {feed.wLo}-{feed.wHi} g ({BREEDS[breedKey].label}).</div>}
        {feed.note && <div className="stat-foot" style={{ margin: '4px 0 0' }}>{feed.note}</div>}
        {feed.weightHint && <div className="stat-foot" style={{ margin: '2px 0 0' }}>{feed.weightHint}</div>}
        {change && (
          <div style={{ marginTop: 6, fontSize: 13, color: change.inDays <= 7 ? TONE.gold : undefined }}>
            {change.inDays <= 0
              ? `Switch to ${change.to.name} now.`
              : `Switch to ${change.to.name} ${change.atLatest ? 'at the first egg, or at the latest ' : ''}in ${change.inDays} day${change.inDays === 1 ? '' : 's'} (day ${change.day}, ${fmtDate(dateOfDay(flock.startDate, change.day))}).`}
            {change.to.key === 'layer' && ' Mix old and new feed over 3 days.'}
          </div>
        )}
        {!breedKey && feed.stage.key !== 'layer' && (
          <div style={{ marginTop: 8, fontSize: 13 }}>
            Which breed is this flock? Pick one to see feed amounts and target weights:{' '}
            {Object.keys(BREEDS).map((k) => (
              <button key={k} className="btn" style={{ marginRight: 6, padding: '2px 8px' }} onClick={() => onSetBreed && onSetBreed(k)}>{BREEDS[k].label}</button>
            ))}
          </div>
        )}
        {breedKey && onSetBreed && (
          <div className="stat-foot" style={{ marginTop: 6 }}>
            Breed: {BREEDS[breedKey].label}{' '}
            <button className="link-btn" onClick={() => onSetBreed(breedKey === 'brown' ? 'w80' : 'brown')}>change to {BREEDS[breedKey === 'brown' ? 'w80' : 'brown'].label}</button>
          </div>
        )}
      </div>

      {/* MEDICATION */}
      <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 2 }}>MEDICATION / WATER TODAY</div>
      <div>{items.map((it) => row(day, it, today))}</div>

      {overdue.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 12, color: TONE.rust }}>NOT TICKED IN THE LAST 3 DAYS</div>
          {overdue.map((o) => row(o.day, o.it, o.date, true))}
        </div>
      )}

      {next.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 2 }}>COMING UP (NEXT 2 WEEKS)</div>
          {next.map((r) => (
            <div key={r.day} style={{ padding: '6px 0', borderTop: '1px solid var(--border, #2a2f3a)', fontSize: 13 }}>
              <strong>{r.inDays === 1 ? 'Tomorrow' : `In ${r.inDays} days`}</strong> · day {r.day} · {fmtDate(r.date)}
              {r.items.map((it) => (
                <div key={it.key} style={{ marginTop: 2 }}><Chip kind={it.kind} /> {it.title}{it.hatchline ? ' (Hatchline does this)' : ''}</div>
              ))}
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: 10 }}>
        <button className="link-btn" onClick={() => setShowAll((v) => !v)}>{showAll ? 'Hide full programme' : 'Show full programme'}</button>
      </div>

      {showAll && <FullProgramme flock={flock} day={day} breedKey={breedKey} />}

      <p className="stat-foot" style={{ marginTop: 10 }}>
        Day 1 is the day the chicks arrived ({fmtDate(flock.startDate)}). Medication and vaccine days follow the Hatchline layer chart.
        Feed stages and amounts follow the Hy-Line management guides. Always confirm with your vet, never vaccinate sick or stressed birds,
        and check the withdrawal period on the pack before giving any drug to hens in lay.
      </p>
    </div>
  );
}

function FullProgramme({ flock, day, breedKey }) {
  const days = [];
  for (let d = 1; d <= CHART_LAST_DAY; d++) {
    const act = medicationForDay(d).filter(isActionItem);
    if (act.length) days.push({ d, act });
  }
  return (
    <div style={{ marginTop: 8 }}>
      <p className="section-title">Feed stages</p>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Weeks</th><th>Feed</th><th>Hy-Line stage</th></tr></thead>
          <tbody>
            {FEED_STAGES.map((s) => (
              <tr key={s.key}>
                <td>{s.toWeek ? `${s.fromWeek}-${s.toWeek}` : `${s.fromWeek}+`}</td>
                <td>{s.name}</td>
                <td className="stat-foot">{s.hyline}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">In lay: Hy-Line {LAY_FEED_G[0]}-{LAY_FEED_G[1]} g per bird per day, Hatchline {HATCHLINE_LAY_FEED_G} g.</p>

      {breedKey && (
        <>
          <p className="section-title">{BREEDS[breedKey].label}: weekly target</p>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Week</th><th>Body weight (g)</th><th>Feed (g/bird/day)</th></tr></thead>
              <tbody>
                {Object.keys(BREEDS[breedKey].weekly).map((w) => {
                  const r = BREEDS[breedKey].weekly[w];
                  const cur = Number(w) === Math.ceil(day / 7);
                  return <tr key={w} style={cur ? { background: `${TONE.green}22` } : undefined}><td>{w}</td><td>{r[0]}-{r[1]}</td><td>{r[2]}-{r[3]}</td></tr>;
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="section-title">Vaccines, medication and jobs (day 1-{CHART_LAST_DAY})</p>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Day</th><th>Date</th><th>What</th></tr></thead>
          <tbody>
            {days.map(({ d, act }) => (
              <tr key={d} style={d === day ? { background: `${TONE.gold}22` } : undefined}>
                <td className="mono">{d}</td>
                <td className="mono">{fmtDate(dateOfDay(flock.startDate, d))}</td>
                <td>{act.map((it) => `${it.title}${it.hatchline ? ' (Hatchline)' : ''}`).join(' + ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">Every other day to day {CHART_LAST_DAY} is vitamins or raw water. After day {CHART_LAST_DAY}: raw water + vitamins daily, Lasota every 8 weeks, dewormer and delousing every 3 months.</p>
    </div>
  );
}
