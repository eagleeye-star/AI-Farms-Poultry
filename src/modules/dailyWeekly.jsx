import { useState, useRef } from 'react';
import { fmtDate, todayISO } from './storage';
import { FARM_TABS } from './installCloud';
import { addDaysISO, harvestRev, newId } from './cropHelpers';


export function DailyTasksPanel({ tasks, pepperFields, onSave, onToggle, onDelete, onUpdate, onPush, onSendToSpray, onClose }) {
  const [viewDate, setViewDate] = useState(todayISO());
  const [activeFarm, setActiveFarm] = useState('poultry');
  const [newText, setNewText] = useState('');
  const [newPriority, setNewPriority] = useState('normal');
  const [newEndDate, setNewEndDate] = useState(''); // for multi-day tasks
  const [isMultiDay, setIsMultiDay] = useState(false);
  // Pepper-specific extra fields on the add form
  const [newFieldId, setNewFieldId] = useState('');
  const [newChemical, setNewChemical] = useState('');
  // Push-to-day state: { taskId, currentDate }
  const [pushState, setPushState] = useState(null); // null or { task, toDate }
  const inputRef = useRef(null);

  const PRIORITY_COLORS = { high: '#e05c5c', normal: '#D4A537', low: '#6abf6a' };
  const PRIORITY_LABELS = { high: '🔴 High', normal: '🟡 Normal', low: '🟢 Low' };

  const activeFarmObj = FARM_TABS.find((f) => f.key === activeFarm) || FARM_TABS[0];
  const isPepper = activeFarm === 'pepper';

  // Tasks for the current farm+date, sorted by priority then creation
  const dayTasks = tasks
    .filter((t) => t.date === viewDate && (t.farm || 'poultry') === activeFarm)
    .sort((a, b) => {
      const po = { high: 0, normal: 1, low: 2 };
      const pd = (po[a.priority] ?? 1) - (po[b.priority] ?? 1);
      return pd !== 0 ? pd : (a.createdAt || '').localeCompare(b.createdAt || '');
    });

  const total = dayTasks.length;
  const done = dayTasks.filter((t) => t.done).length;
  const allDone = total > 0 && done === total;

  // Per-farm pending badge counts for tab indicators
  const todayStr = todayISO();
  const farmBadge = (farmKey) => {
    const ft = tasks.filter((t) => t.date === todayStr && (t.farm || 'poultry') === farmKey);
    const pending = ft.filter((t) => !t.done).length;
    return pending;
  };

  function fieldName(fieldId) {
    const f = (pepperFields || []).find((f) => f.id === fieldId);
    return f ? (f.name || 'Field') : fieldId;
  }

  function addTask(e) {
    e.preventDefault();
    const text = newText.trim();
    if (!text) return;
    const task = {
      id: newId(),
      date: viewDate,
      farm: activeFarm,
      text,
      priority: newPriority,
      done: false,
      createdAt: new Date().toISOString(),
    };
    if (isMultiDay && newEndDate && newEndDate > viewDate) {
      task.endDate = newEndDate;
      task.multiDay = true;
    }
    if (isPepper) {
      if (newFieldId) task.fieldId = newFieldId;
      if (newChemical.trim()) task.chemical = newChemical.trim();
    }
    onSave(task);
    setNewText('');
    setIsMultiDay(false);
    setNewEndDate('');
    if (isPepper) { setNewFieldId(''); setNewChemical(''); }
    setTimeout(() => inputRef.current?.focus(), 30);
  }

  function shiftDay(delta) {
    const d = new Date(viewDate);
    d.setDate(d.getDate() + delta);
    setViewDate(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
  }

  function fmtDayLabel(iso) {
    const today = todayISO();
    const tomorrow = (() => { const d = new Date(today); d.setDate(d.getDate()+1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();
    const yesterday = (() => { const d = new Date(today); d.setDate(d.getDate()-1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();
    if (iso === today) return 'Today';
    if (iso === tomorrow) return 'Tomorrow';
    if (iso === yesterday) return 'Yesterday';
    return fmtDate(iso);
  }

  const modal = {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)',
    display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    zIndex: 1200, padding: '0 0 env(safe-area-inset-bottom,0)',
  };
  const sheet = {
    background: 'var(--bg2,#1e1e1e)', borderRadius: '18px 18px 0 0',
    width: '100%', maxWidth: 560, maxHeight: '90vh', display: 'flex',
    flexDirection: 'column', boxShadow: '0 -4px 40px rgba(0,0,0,0.6)',
    border: '1px solid rgba(212,165,55,0.2)',
  };

  return (
    <div style={modal} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={sheet}>

        {/* ── Header ── */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '16px 18px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
          <span style={{ fontSize: 20, marginRight: 8 }}>✅</span>
          <span style={{ fontWeight: 700, fontSize: 17, flex: 1, color: '#fff' }}>Daily Farm Tasks</span>
          <button onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>✕</button>
        </div>

        {/* ── Farm tabs ── */}
        <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
          {FARM_TABS.map((f) => {
            const badge = farmBadge(f.key);
            const isActive = activeFarm === f.key;
            return (
              <button key={f.key} onClick={() => { setActiveFarm(f.key); setNewText(''); setNewFieldId(''); setNewChemical(''); setIsMultiDay(false); setNewEndDate(''); }}
                style={{
                  flex: 1, padding: '10px 4px', border: 'none', cursor: 'pointer',
                  background: isActive ? 'rgba(255,255,255,0.05)' : 'transparent',
                  borderBottom: isActive ? `2px solid ${f.color}` : '2px solid transparent',
                  color: isActive ? f.color : '#666',
                  fontWeight: isActive ? 700 : 400, fontSize: 13,
                  position: 'relative', transition: 'all 0.15s',
                }}>
                {f.label}
                {badge > 0 && (
                  <span style={{
                    position: 'absolute', top: 5, right: '50%', transform: 'translateX(24px)',
                    background: f.color, color: '#000', borderRadius: '50%',
                    fontSize: 9, fontWeight: 700, width: 14, height: 14,
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  }}>{badge}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* ── Date navigator ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.15)', flexShrink: 0 }}>
          <button onClick={() => shiftDay(-1)}
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#ccc', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 15 }}>‹</button>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: viewDate === todayISO() ? activeFarmObj.color : '#fff' }}>
              {fmtDayLabel(viewDate)}
            </div>
            {viewDate !== todayISO() && (
              <div style={{ fontSize: 11, color: '#888' }}>{fmtDate(viewDate)}</div>
            )}
          </div>
          <button onClick={() => shiftDay(1)}
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#ccc', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 15 }}>›</button>
          {viewDate !== todayISO() && (
            <button onClick={() => setViewDate(todayISO())}
              style={{ background: `${activeFarmObj.color}22`, border: `1px solid ${activeFarmObj.color}55`, color: activeFarmObj.color, borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>
              Today
            </button>
          )}
        </div>

        {/* ── Progress bar ── */}
        {total > 0 && (
          <div style={{ padding: '8px 16px 0', flexShrink: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12, color: '#aaa' }}>
                {allDone ? '🎉 All done!' : `${done} of ${total} completed`}
              </span>
              <span style={{ fontSize: 12, color: allDone ? '#6abf6a' : activeFarmObj.color, fontWeight: 700 }}>
                {Math.round((done/total)*100)}%
              </span>
            </div>
            <div style={{ height: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 4, overflow: 'hidden', marginBottom: 8 }}>
              <div style={{
                height: '100%', borderRadius: 4,
                width: `${(done/total)*100}%`,
                background: allDone ? '#6abf6a' : `linear-gradient(90deg,${activeFarmObj.color},${activeFarmObj.color}cc)`,
                transition: 'width 0.3s ease',
              }} />
            </div>
          </div>
        )}

        {/* ── Task list ── */}
        <div style={{ overflowY: 'auto', flex: 1, padding: '10px 14px 12px' }}>
          {dayTasks.length === 0 && (
            <div style={{ textAlign: 'center', color: '#555', padding: '28px 0', fontSize: 14 }}>
              <div style={{ fontSize: 36, marginBottom: 8 }}>{activeFarmObj.label.split(' ')[0]}</div>
              <div style={{ color: '#666' }}>No {activeFarmObj.label.split(' ').slice(1).join(' ')} tasks for {fmtDayLabel(viewDate).toLowerCase()}.</div>
              <div style={{ fontSize: 12, color: '#444', marginTop: 4 }}>Add tasks below to plan your day.</div>
            </div>
          )}

          {dayTasks.map((t) => {
            const isPushing = pushState?.task?.id === t.id;
            // multi-day progress
            const mdStart = t.date;
            const mdEnd = t.endDate;
            const mdTotal = mdEnd ? Math.max(1, Math.round((new Date(mdEnd) - new Date(mdStart)) / 86400000) + 1) : null;
            const mdElapsed = mdEnd ? Math.max(0, Math.round((new Date(viewDate) - new Date(mdStart)) / 86400000) + 1) : null;
            const mdPct = mdTotal ? Math.min(100, Math.round((mdElapsed / mdTotal) * 100)) : null;

            return (
            <div key={t.id} style={{
              marginBottom: 6, borderRadius: 10,
              background: t.done ? 'rgba(106,191,106,0.06)' : 'rgba(255,255,255,0.04)',
              border: `1px solid ${t.done ? 'rgba(106,191,106,0.2)' : `rgba(${t.priority==='high'?'224,92,92':t.priority==='low'?'106,191,106':'212,165,55'},0.18)`}`,
              transition: 'all 0.2s', overflow: 'hidden',
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px' }}>
                {/* Checkbox */}
                <button
                  onClick={() => onToggle(t.id)}
                  style={{
                    width: 24, height: 24, flexShrink: 0, borderRadius: 6, cursor: 'pointer',
                    border: `2px solid ${t.done ? '#6abf6a' : PRIORITY_COLORS[t.priority] || activeFarmObj.color}`,
                    background: t.done ? '#6abf6a' : 'transparent',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 13, color: '#000', marginTop: 1,
                  }}
                >{t.done ? '✓' : ''}</button>

                {/* Text + badges */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 14, color: t.done ? '#666' : '#e8e8e8',
                    textDecoration: t.done ? 'line-through' : 'none',
                    lineHeight: 1.4, wordBreak: 'break-word',
                  }}>{t.text}</div>

                  {/* Multi-day span label */}
                  {t.multiDay && t.endDate && (
                    <div style={{ fontSize: 11, color: '#8fa8c8', marginTop: 3, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>📅 {fmtDate(t.date)} → {fmtDate(t.endDate)}</span>
                      <span style={{ color: '#555' }}>·</span>
                      <span>{mdTotal} day{mdTotal !== 1 ? 's' : ''}</span>
                      {mdPct !== null && !t.done && (
                        <span style={{ color: mdPct >= 100 ? '#6abf6a' : '#D4A537' }}>Day {Math.min(mdElapsed, mdTotal)}</span>
                      )}
                    </div>
                  )}

                  {/* Pushed-from note */}
                  {t.pushedFrom && (
                    <div style={{ fontSize: 10, color: '#8fa8c8', marginTop: 2 }}>
                      ↩ Pushed from {fmtDate(t.pushedFrom)}
                    </div>
                  )}

                  {/* Pepper meta */}
                  {t.farm === 'pepper' && (t.fieldId || t.chemical) && (
                    <div style={{ fontSize: 11, color: '#7A9A66', marginTop: 3, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {t.fieldId && <span>📍 {fieldName(t.fieldId)}</span>}
                      {t.chemical && <span>🧪 {t.chemical}</span>}
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                    {t.priority && t.priority !== 'normal' && (
                      <span style={{ fontSize: 10, color: PRIORITY_COLORS[t.priority], fontWeight: 700 }}>
                        {PRIORITY_LABELS[t.priority]}
                      </span>
                    )}
                    {t.sentToSpray && (
                      <span style={{ fontSize: 10, color: '#6abf6a', fontWeight: 700 }}>✓ Spray Log</span>
                    )}
                  </div>
                </div>

                {/* Action buttons */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0, alignItems: 'flex-end' }}>
                  {/* → Spray Log */}
                  {t.farm === 'pepper' && !t.sentToSpray && onSendToSpray && (
                    <button onClick={() => onSendToSpray(t)}
                      style={{ background: 'rgba(122,154,102,0.18)', border: '1px solid #7A9A6655', color: '#7A9A66',
                        borderRadius: 7, padding: '3px 7px', cursor: 'pointer', fontSize: 10, fontWeight: 700,
                        lineHeight: 1.4, whiteSpace: 'nowrap' }}>→ Spray</button>
                  )}
                  {/* Push to day */}
                  {!t.done && onPush && (
                    <button
                      onClick={() => setPushState(isPushing ? null : { task: t, toDate: addDaysISO(t.date, 1) })}
                      title="Push to another day"
                      style={{ background: isPushing ? 'rgba(143,168,200,0.2)' : 'rgba(255,255,255,0.06)',
                        border: `1px solid ${isPushing ? 'rgba(143,168,200,0.5)' : 'rgba(255,255,255,0.12)'}`,
                        color: isPushing ? '#8fa8c8' : '#888',
                        borderRadius: 7, padding: '3px 7px', cursor: 'pointer', fontSize: 10, fontWeight: 700,
                        lineHeight: 1.4, whiteSpace: 'nowrap' }}>
                      {isPushing ? '✕ Cancel' : '📅 Push'}
                    </button>
                  )}
                  {/* Delete */}
                  <button onClick={() => onDelete(t.id)}
                    style={{ background: 'none', border: 'none', color: '#444', cursor: 'pointer', fontSize: 15, padding: '0 2px', lineHeight: 1 }}
                    title="Remove task">🗑</button>
                </div>
              </div>

              {/* Multi-day progress bar */}
              {t.multiDay && t.endDate && mdTotal && !t.done && (
                <div style={{ padding: '0 12px 8px' }}>
                  <div style={{ height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${Math.min(100, mdPct)}%`, background: '#8fa8c8', borderRadius: 3, transition: 'width 0.3s' }} />
                  </div>
                </div>
              )}

              {/* Push-to-day picker (inline, expands below card) */}
              {isPushing && (
                <div style={{ padding: '0 12px 12px', borderTop: '1px solid rgba(143,168,200,0.15)' }}>
                  <div style={{ fontSize: 11, color: '#8fa8c8', marginBottom: 6, marginTop: 8, fontWeight: 600 }}>
                    📅 Move this task to:
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    {/* Quick day shortcuts */}
                    {[
                      { label: 'Tomorrow', date: addDaysISO(todayISO(), 1) },
                      { label: 'In 2 days', date: addDaysISO(todayISO(), 2) },
                      { label: 'Next week', date: addDaysISO(todayISO(), 7) },
                    ].map(({ label, date }) => (
                      <button key={label}
                        onClick={() => setPushState((ps) => ({ ...ps, toDate: date }))}
                        style={{
                          background: pushState.toDate === date ? 'rgba(143,168,200,0.25)' : 'rgba(255,255,255,0.06)',
                          border: `1px solid ${pushState.toDate === date ? 'rgba(143,168,200,0.6)' : 'rgba(255,255,255,0.12)'}`,
                          color: pushState.toDate === date ? '#8fa8c8' : '#888',
                          borderRadius: 7, padding: '4px 9px', cursor: 'pointer', fontSize: 11, fontWeight: 700,
                        }}>{label}</button>
                    ))}
                    <input type="date" value={pushState.toDate}
                      min={addDaysISO(todayISO(), 1)}
                      onChange={(e) => setPushState((ps) => ({ ...ps, toDate: e.target.value }))}
                      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
                        color: '#fff', borderRadius: 7, padding: '4px 8px', fontSize: 12, outline: 'none' }} />
                    <button
                      onClick={() => {
                        if (pushState.toDate) {
                          onPush(pushState.task, pushState.toDate);
                          setPushState(null);
                          // navigate to the target date so user sees it land
                          setViewDate(pushState.toDate);
                        }
                      }}
                      disabled={!pushState.toDate}
                      style={{ background: 'rgba(143,168,200,0.2)', border: '1px solid rgba(143,168,200,0.5)',
                        color: '#8fa8c8', borderRadius: 7, padding: '4px 12px', cursor: 'pointer',
                        fontSize: 12, fontWeight: 700 }}>
                      ✓ Move
                    </button>
                  </div>
                </div>
              )}
            </div>
            );
          })}
        </div>

        {/* ── Add task form ── */}
        <form onSubmit={addTask} style={{ padding: '10px 14px 16px', borderTop: '1px solid rgba(255,255,255,0.08)', background: 'rgba(0,0,0,0.2)', flexShrink: 0 }}>
          <div style={{ fontSize: 11, color: activeFarmObj.color, fontWeight: 600, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {activeFarmObj.label} — {fmtDayLabel(viewDate)}
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
            {['high','normal','low'].map((p) => (
              <button key={p} type="button" onClick={() => setNewPriority(p)}
                style={{
                  flex: 1, padding: '5px 4px', borderRadius: 7, cursor: 'pointer', fontSize: 11, fontWeight: 700,
                  border: `1px solid ${newPriority === p ? PRIORITY_COLORS[p] : 'rgba(255,255,255,0.1)'}`,
                  background: newPriority === p ? `${PRIORITY_COLORS[p]}22` : 'transparent',
                  color: newPriority === p ? PRIORITY_COLORS[p] : '#666',
                }}
              >{PRIORITY_LABELS[p]}</button>
            ))}
          </div>
          {/* Multi-day toggle */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
            <button type="button"
              onClick={() => { setIsMultiDay(!isMultiDay); setNewEndDate(''); }}
              style={{
                padding: '5px 10px', borderRadius: 7, cursor: 'pointer', fontSize: 11, fontWeight: 700,
                border: `1px solid ${isMultiDay ? 'rgba(143,168,200,0.6)' : 'rgba(255,255,255,0.1)'}`,
                background: isMultiDay ? 'rgba(143,168,200,0.18)' : 'transparent',
                color: isMultiDay ? '#8fa8c8' : '#555', whiteSpace: 'nowrap',
              }}>
              📅 {isMultiDay ? 'Multi-day ✓' : 'Multi-day'}
            </button>
            {isMultiDay && (
              <>
                <span style={{ fontSize: 11, color: '#666' }}>ends</span>
                <input type="date" value={newEndDate}
                  min={addDaysISO(viewDate, 1)}
                  onChange={(e) => setNewEndDate(e.target.value)}
                  style={{
                    flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(143,168,200,0.4)',
                    color: newEndDate ? '#8fa8c8' : '#666', borderRadius: 7, padding: '5px 8px',
                    fontSize: 12, outline: 'none',
                  }} />
                {newEndDate && (
                  <span style={{ fontSize: 10, color: '#8fa8c8', whiteSpace: 'nowrap' }}>
                    {Math.round((new Date(newEndDate) - new Date(viewDate)) / 86400000) + 1}d
                  </span>
                )}
              </>
            )}
          </div>

          {/* Pepper-only: field selector + chemical input */}
          {isPepper && (
            <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
              <select
                value={newFieldId}
                onChange={(e) => setNewFieldId(e.target.value)}
                style={{
                  flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid #7A9A6644',
                  color: newFieldId ? '#fff' : '#666', borderRadius: 8, padding: '7px 10px', fontSize: 13, outline: 'none',
                }}>
                <option value="">📍 Field (optional)</option>
                {(pepperFields || []).map((f, i) => (
                  <option key={f.id} value={f.id}>{f.name || `Field ${i + 1}`}</option>
                ))}
              </select>
              <input
                value={newChemical}
                onChange={(e) => setNewChemical(e.target.value)}
                placeholder="🧪 Chemical (optional)"
                style={{
                  flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid #7A9A6644',
                  color: '#fff', borderRadius: 8, padding: '7px 10px', fontSize: 13, outline: 'none',
                }}
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              ref={inputRef}
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder={`Add a task for ${activeFarmObj.label.split(' ').slice(1).join(' ')}…`}
              style={{
                flex: 1, background: 'rgba(255,255,255,0.06)', border: `1px solid ${activeFarmObj.color}44`,
                color: '#fff', borderRadius: 8, padding: '8px 12px', fontSize: 14, outline: 'none',
              }}
            />
            <button type="submit" disabled={!newText.trim()}
              style={{
                background: newText.trim() ? activeFarmObj.color : 'rgba(255,255,255,0.07)',
                border: 'none', color: newText.trim() ? '#000' : '#555',
                borderRadius: 8, padding: '8px 14px', fontWeight: 700, cursor: newText.trim() ? 'pointer' : 'default',
                fontSize: 14, flexShrink: 0,
              }}
            >+ Add</button>
          </div>
        </form>

      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   WeeklySummaryPanel — one-tap farm week-in-review report
   Covers poultry eggs + feed, pepper sprays, tasks, petty costs.
   Shareable text ready for YouTube / WhatsApp.
   ═══════════════════════════════════════════════════════════════ */
export function WeeklySummaryPanel({ data, onClose }) {
  const today = todayISO();

  // Week selector — default to current week (Mon–Sun)
  const getWeekStart = (iso) => {
    const d = new Date(iso);
    const day = d.getDay(); // 0=Sun
    const diff = day === 0 ? -6 : 1 - day; // shift to Monday
    d.setDate(d.getDate() + diff);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };
  const addDays = (iso, n) => {
    const d = new Date(iso); d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };

  const [weekStart, setWeekStart] = useState(() => getWeekStart(today));
  const weekEnd = addDays(weekStart, 6);
  const inW = (d) => d >= weekStart && d <= weekEnd;

  function shiftWeek(n) {
    setWeekStart((ws) => addDays(ws, n * 7));
  }

  function fmtWeekLabel() {
    const s = new Date(weekStart + 'T00:00:00');
    const e = new Date(weekEnd + 'T00:00:00');
    const mo = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    if (s.getMonth() === e.getMonth()) return `${s.getDate()}–${e.getDate()} ${s.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`;
    return `${mo(s)} – ${mo(e)} ${e.getFullYear()}`;
  }

  const isCurrentWeek = weekStart === getWeekStart(today);

  // ── Poultry ──
  const dailyLog = [];
  (data.flocks || []).forEach((fl) => {
    (fl.dailyLog || []).forEach((r) => { if (inW(r.date || '')) dailyLog.push(r); });
  });
  const eggsCollected = dailyLog.reduce((s, r) => s + (Number(r.eggs) || 0), 0);
  const eggDays = dailyLog.filter((r) => (Number(r.eggs) || 0) > 0).length;
  const feedPurchases = (data.feed || []).filter((r) => inW(r.date || ''));
  const feedKg = feedPurchases.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  const feedCost = feedPurchases.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const medCost = (data.meds || []).filter((r) => inW(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const poultryRevenue = (data.sales || []).filter((r) => inW(r.date || '')).reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const poultryPettyCost = (data.pettyCosts || []).filter((c) => inW(c.date || '') && c.farm === 'poultry').reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // ── Pepper ──
  const pepperSprays = (data.pepper?.sprays || []).filter((r) => inW(r.date || ''));
  const pepperHarvests = (data.pepper?.harvests || []).filter((h) => inW(h.date || ''));
  const pepperHarvestKg = pepperHarvests.reduce((s, h) => s + (Number(h.weightKg) || 0), 0);
  const pepperRevenue = pepperHarvests.reduce((s, h) => s + harvestRev(h), 0);
  const pepperSprayCost = pepperSprays.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const pepperExpenses = (data.expenses || []).filter((e) => e.scope === 'pepper' && inW(e.date || '')).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const pepperPettyCost = (data.pettyCosts || []).filter((c) => inW(c.date || '') && (c.farm === 'pepper' || (c.farm || '').startsWith('pepper__'))).reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // ── Goats ──
  const goatSales = ((data.goats?.sales) || []).filter((r) => inW(r.date || ''));
  const goatRevenue = goatSales.reduce((s, r) => s + (Number(r.price) || 0), 0);
  const goatHealth = ((data.goats?.health) || []).filter((r) => inW(r.date || ''));
  const goatPettyCost = (data.pettyCosts || []).filter((c) => inW(c.date || '') && c.farm === 'goat').reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // ── Tasks ──
  const weekTasks = (data.dailyTasks || []).filter((t) => inW(t.date || ''));
  const tasksDone = weekTasks.filter((t) => t.done).length;
  const tasksTotal = weekTasks.length;
  const tasksByFarm = {
    poultry: weekTasks.filter((t) => (t.farm || 'poultry') === 'poultry'),
    pepper: weekTasks.filter((t) => t.farm === 'pepper'),
    goat: weekTasks.filter((t) => t.farm === 'goat'),
  };

  // ── Total petty costs ──
  const totalPettyCost = (data.pettyCosts || []).filter((c) => inW(c.date || '')).reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // ── Totals ──
  const totalRevenue = poultryRevenue + pepperRevenue + goatRevenue;
  const totalCosts = feedCost + medCost + pepperSprayCost + pepperExpenses + goatPettyCost + totalPettyCost;

  const gh = (n) => `GH₵ ${Number(n).toFixed(2)}`;
  const num = (n, d = 0) => Number(n).toLocaleString('en-GH', { minimumFractionDigits: d, maximumFractionDigits: d });

  // ── Shareable text generator ──
  function buildShareText() {
    const lines = [
      `📊 AI Farms — Week in Review`,
      `📅 ${fmtWeekLabel()}`,
      ``,
      `🐔 POULTRY`,
      `  🥚 Eggs collected: ${num(eggsCollected)} eggs (${eggDays} day${eggDays !== 1 ? 's' : ''} recorded)`,
      feedKg > 0 ? `  🌾 Feed purchased: ${num(feedKg, 1)} kg — ${gh(feedCost)}` : null,
      medCost > 0 ? `  💊 Meds: ${gh(medCost)}` : null,
      poultryRevenue > 0 ? `  💰 Sales: ${gh(poultryRevenue)}` : null,
      ``,
      `🌶️ PEPPER`,
      pepperSprays.length > 0 ? `  🧪 Sprays done: ${pepperSprays.length}` : `  🧪 No sprays this week`,
      pepperHarvestKg > 0 ? `  🧺 Harvest: ${num(pepperHarvestKg, 1)} kg — ${gh(pepperRevenue)}` : null,
      ``,
      `✅ TASKS`,
      `  ${tasksDone} of ${tasksTotal} tasks completed`,
      tasksTotal > 0 ? `  🐔 Poultry: ${tasksByFarm.poultry.filter(t=>t.done).length}/${tasksByFarm.poultry.length}  🌶️ Pepper: ${tasksByFarm.pepper.filter(t=>t.done).length}/${tasksByFarm.pepper.length}  🐐 Goats: ${tasksByFarm.goat.filter(t=>t.done).length}/${tasksByFarm.goat.length}` : null,
      ``,
      totalPettyCost > 0 ? `🧾 Running costs: ${gh(totalPettyCost)}` : null,
      totalRevenue > 0 ? `💵 Total revenue: ${gh(totalRevenue)}` : null,
      ``,
      `#AIFarms #GhanaFarming #FarmLife`,
    ].filter((l) => l !== null);
    return lines.join('\n');
  }

  const [copied, setCopied] = useState(false);
  function copyText() {
    const txt = buildShareText();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(txt).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
    } else {
      const ta = document.createElement('textarea');
      ta.value = txt; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    }
  }

  const SectionHead = ({ emoji, label, color }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 18, marginBottom: 8 }}>
      <span style={{ fontSize: 18 }}>{emoji}</span>
      <span style={{ fontWeight: 700, fontSize: 14, color: color || '#fff', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</span>
      <div style={{ flex: 1, height: 1, background: `${color || '#444'}44`, marginLeft: 6 }} />
    </div>
  );

  const Row = ({ icon, label, value, sub, tone }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
      {icon && <span style={{ fontSize: 15, width: 22, textAlign: 'center', flexShrink: 0 }}>{icon}</span>}
      <span style={{ flex: 1, fontSize: 13, color: '#ccc' }}>{label}</span>
      <div style={{ textAlign: 'right' }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: tone === 'gold' ? '#D4A537' : tone === 'green' ? '#6abf6a' : tone === 'rust' ? '#e05c5c' : '#fff' }}>{value}</span>
        {sub && <div style={{ fontSize: 11, color: '#666' }}>{sub}</div>}
      </div>
    </div>
  );

  const modal = {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
    display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    zIndex: 1200, padding: '0 0 env(safe-area-inset-bottom,0)',
  };
  const sheet = {
    background: '#1a1a1a', borderRadius: '18px 18px 0 0',
    width: '100%', maxWidth: 580, maxHeight: '92vh',
    display: 'flex', flexDirection: 'column',
    boxShadow: '0 -4px 40px rgba(0,0,0,0.7)',
    border: '1px solid rgba(212,165,55,0.2)',
  };

  return (
    <div style={modal} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={sheet}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '16px 18px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
          <span style={{ fontSize: 20, marginRight: 8 }}>📊</span>
          <span style={{ fontWeight: 700, fontSize: 17, flex: 1, color: '#fff' }}>Week in Review</span>
          <button onClick={copyText} style={{
            background: copied ? 'rgba(106,191,106,0.2)' : 'rgba(212,165,55,0.15)',
            border: `1px solid ${copied ? '#6abf6a55' : '#D4A53755'}`,
            color: copied ? '#6abf6a' : '#D4A537',
            borderRadius: 8, padding: '5px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 700, marginRight: 10,
          }}>{copied ? '✓ Copied!' : '📋 Copy'}</button>
          <button onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>✕</button>
        </div>

        {/* Week navigator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', background: 'rgba(0,0,0,0.2)', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
          <button onClick={() => shiftWeek(-1)}
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#ccc', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 15 }}>‹</button>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: isCurrentWeek ? '#D4A537' : '#fff' }}>{fmtWeekLabel()}</div>
            {!isCurrentWeek && (
              <div style={{ fontSize: 11, color: '#555' }}>Mon – Sun</div>
            )}
          </div>
          <button onClick={() => shiftWeek(1)} disabled={isCurrentWeek}
            style={{ background: isCurrentWeek ? 'transparent' : 'rgba(255,255,255,0.07)', border: `1px solid ${isCurrentWeek ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.12)'}`, color: isCurrentWeek ? '#333' : '#ccc', borderRadius: 8, padding: '5px 10px', cursor: isCurrentWeek ? 'default' : 'pointer', fontSize: 15 }}>›</button>
          {!isCurrentWeek && (
            <button onClick={() => setWeekStart(getWeekStart(today))}
              style={{ background: 'rgba(212,165,55,0.15)', border: '1px solid #D4A53755', color: '#D4A537', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>This week</button>
          )}
        </div>

        {/* Body */}
        <div style={{ overflowY: 'auto', flex: 1, padding: '4px 18px 20px' }}>

          {/* ── Poultry ── */}
          <SectionHead emoji="🐔" label="Poultry" color="#D4A537" />
          <Row icon="🥚" label="Eggs collected" value={`${num(eggsCollected)} eggs`} sub={eggDays > 0 ? `${eggDays} day${eggDays !== 1 ? 's' : ''} of data` : 'no data'} tone="gold" />
          <Row icon="🌾" label="Feed purchased" value={feedKg > 0 ? `${num(feedKg, 1)} kg` : '—'} sub={feedKg > 0 ? gh(feedCost) : null} />
          {medCost > 0 && <Row icon="💊" label="Medications" value={gh(medCost)} tone="rust" />}
          {poultryRevenue > 0 && <Row icon="💰" label="Sales revenue" value={gh(poultryRevenue)} tone="green" />}
          {poultryPettyCost > 0 && <Row icon="🧾" label="Running costs" value={gh(poultryPettyCost)} />}

          {/* ── Pepper ── */}
          <SectionHead emoji="🌶️" label="Pepper" color="#7A9A66" />
          <Row icon="🧪" label="Sprays done" value={pepperSprays.length > 0 ? `${pepperSprays.length} spray${pepperSprays.length !== 1 ? 's' : ''}` : 'None'} sub={pepperSprayCost > 0 ? gh(pepperSprayCost) : null} tone={pepperSprays.length > 0 ? 'green' : null} />
          {pepperHarvestKg > 0
            ? <Row icon="🧺" label="Harvest" value={`${num(pepperHarvestKg, 1)} kg`} sub={gh(pepperRevenue)} tone="green" />
            : <Row icon="🧺" label="Harvest" value="None this week" />}
          {(pepperExpenses + pepperPettyCost) > 0 && <Row icon="🧾" label="Running costs" value={gh(pepperExpenses + pepperPettyCost)} />}

          {/* ── Goats ── */}
          <SectionHead emoji="🐐" label="Goats" color="#8fa8c8" />
          {goatHealth.length > 0
            ? <Row icon="🩺" label="Health events" value={`${goatHealth.length} logged`} />
            : <Row icon="🩺" label="Health events" value="None" />}
          {goatSales.length > 0
            ? <Row icon="💰" label="Sales" value={gh(goatRevenue)} sub={`${goatSales.length} animal${goatSales.length !== 1 ? 's' : ''}`} tone="green" />
            : <Row icon="💰" label="Sales" value="None this week" />}
          {goatPettyCost > 0 && <Row icon="🧾" label="Running costs" value={gh(goatPettyCost)} />}

          {/* ── Tasks ── */}
          <SectionHead emoji="✅" label="Tasks" color="#ccc" />
          {tasksTotal === 0
            ? <Row icon="📋" label="No tasks logged this week" value="" />
            : <>
                <Row icon="📋" label="Tasks completed" value={`${tasksDone} / ${tasksTotal}`}
                  sub={tasksTotal > 0 ? `${Math.round((tasksDone/tasksTotal)*100)}% done` : null}
                  tone={tasksDone === tasksTotal && tasksTotal > 0 ? 'green' : 'gold'} />
                <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                  {[
                    { key: 'poultry', emoji: '🐔', color: '#D4A537' },
                    { key: 'pepper',  emoji: '🌶️', color: '#7A9A66' },
                    { key: 'goat',    emoji: '🐐', color: '#8fa8c8' },
                  ].map(({ key, emoji, color }) => {
                    const ft = tasksByFarm[key];
                    const fd = ft.filter((t) => t.done).length;
                    return (
                      <div key={key} style={{ flex: 1, background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '8px 10px', textAlign: 'center', border: `1px solid ${color}22` }}>
                        <div style={{ fontSize: 16 }}>{emoji}</div>
                        <div style={{ fontSize: 13, fontWeight: 700, color }}>{fd}/{ft.length}</div>
                        <div style={{ fontSize: 10, color: '#666' }}>done</div>
                      </div>
                    );
                  })}
                </div>
              </>
          }

          {/* ── Summary totals ── */}
          <SectionHead emoji="💵" label="Week Totals" color="#D4A537" />
          {totalRevenue > 0 && <Row icon="💵" label="Total revenue" value={gh(totalRevenue)} tone="green" />}
          {totalCosts > 0 && <Row icon="📤" label="Total costs tracked" value={gh(totalCosts)} tone="rust" />}
          {(totalRevenue > 0 || totalCosts > 0) && (
            <div style={{ marginTop: 10, padding: '10px 14px', background: (totalRevenue - totalCosts) >= 0 ? 'rgba(106,191,106,0.08)' : 'rgba(224,92,92,0.08)', borderRadius: 10, border: `1px solid ${(totalRevenue - totalCosts) >= 0 ? 'rgba(106,191,106,0.25)' : 'rgba(224,92,92,0.25)'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: '#aaa' }}>Net this week</span>
              <span style={{ fontSize: 16, fontWeight: 700, color: (totalRevenue - totalCosts) >= 0 ? '#6abf6a' : '#e05c5c' }}>
                {(totalRevenue - totalCosts) >= 0 ? '+' : ''}{gh(totalRevenue - totalCosts)}
              </span>
            </div>
          )}

          {/* Share hint */}
          <div style={{ marginTop: 18, padding: '10px 14px', background: 'rgba(212,165,55,0.07)', borderRadius: 10, border: '1px solid rgba(212,165,55,0.15)' }}>
            <div style={{ fontSize: 12, color: '#888' }}>Tap <strong style={{ color: '#D4A537' }}>📋 Copy</strong> to get a ready-made summary for your YouTube / WhatsApp.</div>
          </div>

        </div>
      </div>
    </div>
  );
}
