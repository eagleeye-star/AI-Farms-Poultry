import { useState } from 'react';
import { Field, Modal, StatCard, useToastConfirm } from './common';
import { DestroyedEggsModal } from './dashboard';
import { daysBetween, fmtDate, num, todayISO } from './storage';
import { newId } from './cropHelpers';


/* ---------------- Daily Log tab ---------------- */

export function LogTab({ dailyLog, flockStartDate, onAdd, onEdit, onDelete, onLogDestroyed }) {
  const { askConfirm } = useToastConfirm();
  // A layer flock racks up hundreds of rows a year — render a page at a
  // time instead of the whole table, which gets sluggish to scroll well
  // before it gets genuinely large.
  const PAGE_SIZE = 30;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const visible = dailyLog.slice(0, visibleCount);
  const hasMore = dailyLog.length > visibleCount;

  const [showDestroyedModal, setShowDestroyedModal] = useState(false);

  return (
    <>
      {showDestroyedModal && (
        <DestroyedEggsModal
          dailyLog={dailyLog}
          onClose={() => setShowDestroyedModal(false)}
          onSave={(payload) => {
            onLogDestroyed && onLogDestroyed(payload);
            setShowDestroyedModal(false);
          }}
        />
      )}
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Daily Log</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={() => setShowDestroyedModal(true)}
            style={{ background: 'rgba(224,92,92,0.15)', border: '1px solid rgba(224,92,92,0.4)',
              color: '#e05c5c', borderRadius: 8, padding: '6px 12px', cursor: 'pointer',
              fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
            🐭 Destroyed eggs
          </button>
          <button className="btn btn-gold" onClick={onAdd}>+ Log today's entry</button>
        </div>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Date</th><th>Age (d)</th><th>Opening</th><th>Mortality</th><th>Cause</th><th>Culls</th>
              <th>Closing</th><th>Feed (kg)</th><th>Water (L)</th><th>Light (h)</th><th>Eggs</th><th>Cracked</th><th>Meds/Vax</th><th>Notes</th><th></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              // Bird age is always derived from arrival date + this entry's
              // own date — never trusted from storage, so it's correct even
              // for old records or ones logged after the fact. +1 so arrival
              // day is "Day 1", matching the dashboard's Day/Week ring.
              const age = flockStartDate && r.date ? daysBetween(flockStartDate, r.date) + 1 : null;
              return (
              <tr key={r.id || r.date}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td className="mono">{age != null ? age : '—'}</td>
                <td className="mono">{num(r.opening)}</td>
                <td className="mono">{r.mortality ? <span style={{ color: 'var(--rust)' }}>{num(r.mortality)}</span> : num(r.mortality)}</td>
                <td>{r.mortalityCause ? <span className="tag rust">{r.mortalityCause}</span> : '—'}</td>
                <td className="mono">{num(r.culls)}</td>
                <td className="mono">{num(r.closing)}</td>
                <td className="mono">{r.feedGiven != null ? num(r.feedGiven, 2) : '—'}</td>
                <td className="mono">{r.waterGiven != null ? num(r.waterGiven, 1) : '—'}</td>
                <td className="mono">{r.lightHours != null ? num(r.lightHours, 1) : '—'}</td>
                <td className="mono">{num(r.eggs)}</td>
                <td className="mono">
                  {num(r.eggsCracked)}
                  {r.crackedCause && <div style={{ fontSize: 10, color: '#e05c5c', opacity: 0.8, whiteSpace: 'nowrap' }}>{r.crackedCause}</div>}
                </td>
                <td>{r.medication || '—'}</td>
                <td className="notes">{r.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onEdit(r)}>Edit</button>
                    {r.id && onDelete && (
                      <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this entry?')) onDelete(r.id); }}>Delete</button>
                    )}
                  </span>
                </td>
              </tr>
              );
            })}
            {dailyLog.length === 0 && <tr><td colSpan={15} className="empty">No entries yet — log the first day.</td></tr>}
          </tbody>
        </table>
      </div>
      {dailyLog.length > 0 && (
        <p className="stat-foot" style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          Showing {visible.length} of {dailyLog.length} entries
          {hasMore && (
            <>
              <button className="link-btn" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>Show 30 more</button>
              <button className="link-btn" onClick={() => setVisibleCount(dailyLog.length)}>Show all</button>
            </>
          )}
          {!hasMore && visibleCount > PAGE_SIZE && (
            <button className="link-btn" onClick={() => setVisibleCount(PAGE_SIZE)}>Show fewer</button>
          )}
        </p>
      )}
    </>
  );
}

export function LogForm({ entry, lastClosing, flockStartDate, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    date: entry?.date || todayISO(),
    opening: entry?.opening ?? (lastClosing ?? ''),
    mortality: entry?.mortality ?? 0,
    mortalityCause: entry?.mortalityCause || '',
    culls: entry?.culls ?? 0,
    feedGiven: entry?.feedGiven ?? '',
    waterGiven: entry?.waterGiven ?? '',
    lightHours: entry?.lightHours ?? '',
    eggs: entry?.eggs ?? '',
    eggsCracked: entry?.eggsCracked ?? '',
    crackedCause: entry?.crackedCause || '',
    medication: entry?.medication || '',
    notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const closing = (Number(f.opening) || 0) - (Number(f.mortality) || 0) - (Number(f.culls) || 0);
  // A flock can't have a negative bird count — mortality + culls exceeding
  // opening is always a typo, not a real farm event, so this blocks the
  // save instead of quietly producing a number that poisons every other
  // calculation downstream (survival %, current flock, cost per bird).
  const closingError = closing < 0
    ? `Mortality + culls (${(Number(f.mortality) || 0) + (Number(f.culls) || 0)}) is more than the opening count (${Number(f.opening) || 0}) — closing can't go below 0.`
    : null;
  // Bird age always comes from arrival date + whatever date this entry is
  // for — so a backdated entry gets the right age automatically, and
  // there's nothing to type or get wrong. +1 so arrival day is "Day 1",
  // matching the dashboard's Day/Week ring.
  const birdAge = flockStartDate && f.date ? daysBetween(flockStartDate, f.date) + 1 : null;

  function submit() {
    if (!f.date || f.opening === '' || closingError) return;
    onSave({
      id: entry?.id || newId(),
      date: f.date,
      birdAge,
      opening: Number(f.opening),
      mortality: Number(f.mortality) || 0,
      mortalityCause: Number(f.mortality) > 0 ? (f.mortalityCause || null) : null,
      culls: Number(f.culls) || 0,
      closing,
      feedGiven: f.feedGiven === '' ? null : Number(f.feedGiven),
      waterGiven: f.waterGiven === '' ? null : Number(f.waterGiven),
      lightHours: f.lightHours === '' ? null : Number(f.lightHours),
      eggs: f.eggs === '' ? null : Number(f.eggs),
      eggsCracked: f.eggsCracked === '' ? null : Number(f.eggsCracked),
      crackedCause: (f.eggsCracked && Number(f.eggsCracked) > 0 && f.crackedCause) ? f.crackedCause : null,
      medication: f.medication || null,
      notes: f.notes || null,
    });
  }

  return (
    <Modal
      title={isEdit ? `Edit entry — ${fmtDate(f.date)}` : "Log today's entry"}
      sub={isEdit ? 'Editing an existing day does not change any other day\'s opening count.' : "Opening count defaults to yesterday's closing."}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Bird age (auto)"><input value={birdAge != null ? `${birdAge} days` : 'set flock start date'} disabled /></Field>
        <Field label="Opening birds"><input type="number" value={f.opening} onChange={set('opening')} /></Field>
        <Field label="Mortality"><input type="number" value={f.mortality} onChange={set('mortality')} /></Field>
        <Field label="Cause of death">
          <select value={f.mortalityCause} onChange={set('mortalityCause')} disabled={!Number(f.mortality)}>
            <option value="">—</option>
            <option>Disease</option>
            <option>Predator</option>
            <option>Heat/cold stress</option>
            <option>Injury</option>
            <option>Unknown</option>
            <option>Other</option>
          </select>
        </Field>
        <Field label="Culls"><input type="number" value={f.culls} onChange={set('culls')} /></Field>
        <Field label="Closing (auto)">
          <input value={closing} disabled style={closingError ? { color: 'var(--rust)', borderColor: 'var(--rust)' } : undefined} />
        </Field>
        {closingError && (
          <div className="field span-2">
            <p className="stat-foot" style={{ margin: 0, color: 'var(--rust)' }}>⚠ {closingError}</p>
          </div>
        )}
        <Field label="Feed given (kg)"><input type="number" step="0.01" value={f.feedGiven} onChange={set('feedGiven')} /></Field>
        <Field label="Water given (L)"><input type="number" step="0.1" value={f.waterGiven} onChange={set('waterGiven')} /></Field>
        <Field label="Light hours"><input type="number" step="0.5" value={f.lightHours} onChange={set('lightHours')} /></Field>
        <Field label="Eggs collected (total)"><input type="number" value={f.eggs} onChange={set('eggs')} /></Field>
        <Field label="🐭 Destroyed / lost eggs" span2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="number" min="0" value={f.eggsCracked} onChange={set('eggsCracked')}
              placeholder="0"
              style={{ flex: '0 0 90px' }} />
            <select value={f.crackedCause || ''} onChange={set('crackedCause')}
              style={{ flex: 1, opacity: Number(f.eggsCracked) > 0 ? 1 : 0.45 }}
              disabled={!Number(f.eggsCracked)}>
              <option value="">— cause (optional) —</option>
              <option value="Mouse/rat eaten">🐭 Mouse / rat eaten</option>
              <option value="Broken in crate">📦 Broken in crate</option>
              <option value="Broken at collection">🤲 Broken at collection</option>
              <option value="Trampled by birds">🐔 Trampled by birds</option>
              <option value="Thin shell">🥚 Thin shell</option>
              <option value="Other">Other</option>
            </select>
          </div>
          {Number(f.eggsCracked) > 0 && (
            <p style={{ margin: '4px 0 0', fontSize: 11, color: 'var(--rust)', opacity: 0.8 }}>
              ⚠ {f.eggsCracked} egg{Number(f.eggsCracked) !== 1 ? 's' : ''} will be deducted from your stock
            </p>
          )}
        </Field>
        <Field label="Grade A eggs"><input type="number" value={f.gradeA ?? ''} onChange={set('gradeA')} placeholder="Large, clean" /></Field>
        <Field label="Grade B eggs"><input type="number" value={f.gradeB ?? ''} onChange={set('gradeB')} placeholder="Small or stained" /></Field>
        <Field label="Medication / vaccine given" span2><input value={f.medication} onChange={set('medication')} /></Field>
        <Field label="Notes / observations" span2><textarea rows={3} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit} disabled={Boolean(closingError)}>{isEdit ? 'Save changes' : 'Save entry'}</button>
      </div>
    </Modal>
  );
}

/* ---------------- Feed tab ---------------- */

export function FeedTab({ feed, ledger, feedDaysLeft, avgDailyFeed, feedBalance, onAdd, onEdit, onDelete }) {
  const { askConfirm } = useToastConfirm();
  const totalCost = feed.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const totalPurchased = feed.reduce((s, r) => s + (Number(r.purchased) || 0), 0);
  return (
    <>
      {feedDaysLeft != null && feedDaysLeft <= 7 && (
        <div className="stale-banner" style={{ marginBottom: 12 }}>
          ⚠ <span>
            Feed store down to <strong>{num(feedBalance, 1)} kg</strong> — about <strong>{feedDaysLeft} day(s)</strong> left
            at ~{num(avgDailyFeed, 1)} kg/day. Reorder now so you don&apos;t run out.
          </span>
        </div>
      )}
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Feed &amp; Inventory</h3>
        <button className="btn btn-gold" onClick={onAdd}>+ Add purchase / adjustment</button>
      </div>

      <div className="grid grid-4">
        <StatCard
          title="In Store"
          value={feedBalance != null ? `${num(feedBalance, 1)} kg` : '—'}
          tone={feedBalance != null && feedBalance < 0 ? 'rust' : 'green'}
          foot={feedBalance != null && feedBalance < 0 ? 'more used than purchased — check entries' : 'live running balance'}
        />
        <StatCard title="Purchased" value={`${num(totalPurchased, 1)} kg`} tone="gold" foot="all-time" />
        <StatCard title="Spent" value={`GH₵ ${num(totalCost, 2)}`} tone="rust" foot="feed purchases" />
        <StatCard title="Used" value={feed.length || ledger.length ? `${num(ledger.reduce((s, e) => s + (e.kind === 'usage' ? -e.delta : 0), 0), 1)} kg` : '—'} foot="from Daily Log entries" />
      </div>

      <p className="stat-foot" style={{ margin: '14px 0' }}>
        The balance below updates automatically from two things: a <strong>purchase</strong> you log
        here, and the <strong>feed given</strong> you log each day in Daily Log. You don&apos;t need to
        enter usage twice — just keep Daily Log up to date and the store balance follows it.
      </p>

      <p className="section-title" style={{ marginTop: 0 }}>Purchases &amp; adjustments</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Feed type</th><th>Purchased (kg)</th><th>Adjustment</th><th>Cost (GH₵)</th><th>Supplier</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {feed.map((r) => (
              <tr key={r.id || r.date}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td>{r.feedType || '—'}</td>
                <td className="mono">{r.purchased != null ? num(r.purchased, 1) : '—'}</td>
                <td className="mono">
                  {r.adjustment ? (
                    <span className={`tag ${r.adjustment < 0 ? 'rust' : 'green'}`}>
                      {r.adjustment > 0 ? '+' : ''}{num(r.adjustment, 1)}
                    </span>
                  ) : '—'}
                </td>
                <td className="mono">{r.cost != null ? num(r.cost, 2) : '—'}</td>
                <td>{r.supplier || '—'}</td>
                <td className="notes">{r.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onEdit(r)}>Edit</button>
                    {onDelete && r.id && (
                      <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this feed record?')) onDelete(r.id); }}>Delete</button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
            {feed.length === 0 && <tr><td colSpan={8} className="empty">No purchases logged yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <p className="section-title">Running balance (purchases &amp; daily usage combined)</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Event</th><th>Change (kg)</th><th>Balance after (kg)</th></tr>
          </thead>
          <tbody>
            {ledger.map((e, i) => (
              <tr key={i}>
                <td className="mono">{fmtDate(e.date)}</td>
                <td>
                  {e.kind === 'purchase'
                    ? <span className="tag green">Purchase{e.ref.feedType ? ` — ${e.ref.feedType}` : ''}</span>
                    : <span className="tag gold">Daily usage</span>}
                </td>
                <td className="mono">{e.delta > 0 ? '+' : ''}{num(e.delta, 1)}</td>
                <td className="mono"><strong>{num(e.balance, 1)}</strong></td>
              </tr>
            ))}
            {ledger.length === 0 && <tr><td colSpan={4} className="empty">Balance will build up here once you log a purchase or a day's feed given.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function FeedForm({ entry, lastBalance, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    date: entry?.date || todayISO(),
    feedType: entry?.feedType || '',
    purchased: entry?.purchased ?? '',
    cost: entry?.cost ?? '',
    adjustment: entry?.adjustment ?? '',
    supplier: entry?.supplier || '',
    notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  // When editing, the current store balance already includes this record's
  // OLD numbers — back those out first so the preview reflects the correction,
  // not the correction stacked on top of the mistake.
  const oldContribution = isEdit ? (Number(entry.purchased) || 0) + (Number(entry.adjustment) || 0) : 0;
  const baseline = (Number(lastBalance) || 0) - oldContribution;
  const projected = baseline + (Number(f.purchased) || 0) + (Number(f.adjustment) || 0);

  function submit() {
    if (!f.date) return;
    onSave({
      id: entry?.id || newId(),
      date: f.date,
      feedType: f.feedType || null,
      purchased: f.purchased === '' ? null : Number(f.purchased),
      cost: f.cost === '' ? null : Number(f.cost),
      adjustment: f.adjustment === '' ? null : Number(f.adjustment),
      supplier: f.supplier || null,
      notes: f.notes || null,
    });
  }

  return (
    <Modal
      title={isEdit ? `Edit purchase — ${fmtDate(f.date)}` : 'Add purchase / adjustment'}
      sub={isEdit
        ? 'Fix the amount or cost — the store balance recalculates from the correction, not on top of the mistake.'
        : `Current store balance: ${lastBalance != null ? num(lastBalance, 1) : 0} kg. Daily usage is pulled in automatically from Daily Log — no need to enter it here.`}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Feed type"><input value={f.feedType} onChange={set('feedType')} placeholder="e.g. Grower Mash" /></Field>
        <Field label="Purchased (kg)"><input type="number" step="0.1" value={f.purchased} onChange={set('purchased')} /></Field>
        <Field label="Cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} placeholder="if purchased today" /></Field>
        <Field label="Adjustment (kg)">
          <input type="number" step="0.1" value={f.adjustment} onChange={set('adjustment')} placeholder="e.g. -3 spillage, +5 recount" />
        </Field>
        <Field label="Supplier"><input value={f.supplier} onChange={set('supplier')} /></Field>
        <Field label="Balance after (auto)"><input value={num(projected, 1)} disabled /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : 'Save record'}</button>
      </div>
    </Modal>
  );
}
