import { createContext, useState, useCallback, useEffect, useContext, useMemo, useRef } from 'react';
import { daysBetween, fmtDate, todayISO } from './storage';
import { harvestQtyLabel } from './cropHelpers';


/* ---------------- small building blocks ---------------- */

export function DayRing({ pct, size = 52, color = '#D4A537' }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, pct));
  return (
    <svg className="ring" viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#423827" strokeWidth="4" />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={color} strokeWidth="4" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - clamped)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

export function StatCard({ title, value, tone, foot }) {
  return (
    <div className="card">
      <p className="card-title">{title}</p>
      <div className={`stat-value ${tone || ''}`}>{value}</div>
      {foot && <p className="stat-foot">{foot}</p>}
    </div>
  );
}

export function Modal({ title, sub, onClose, children }) {
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <h3>{title}</h3>
        {sub && <p className="modal-sub">{sub}</p>}
        {children}
      </div>
    </div>
  );
}

export function Field({ label, span2, children }) {
  return <div className={`field${span2 ? ' span-2' : ''}`}>{label && <label>{label}</label>}{children}</div>;
}

/* ---------------- toast + confirm (replaces alert()/confirm()) ---------------- */

const ToastConfirmContext = createContext(null);

/** In-app replacement for window.alert/confirm — neither freezes the page
    nor looks foreign on mobile. Mounted once at the root; any component
    calls useToastConfirm() to reach it without prop-threading through
    every intermediate table and tab. */
export function ToastConfirmProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  const showToast = useCallback((message, tone = 'default', action = null) => {
    setToast({ message, tone, action, key: Date.now() });
  }, []);

  const askConfirm = useCallback((message, opts = {}) => {
    return new Promise((resolve) => {
      setConfirmState({ message, resolve, danger: opts.danger !== false, confirmLabel: opts.confirmLabel || 'Delete' });
    });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.action ? 9000 : 3400);
    return () => clearTimeout(t);
  }, [toast]);

  function resolveConfirm(result) {
    confirmState?.resolve(result);
    setConfirmState(null);
  }

  return (
    <ToastConfirmContext.Provider value={{ showToast, askConfirm }}>
      {children}
      {toast && (
        <div className={`toast-pop toast-${toast.tone}`} key={toast.key} role="status">
          {toast.message}
          {toast.action && (
            <button className="btn btn-gold" style={{ marginLeft: 12, padding: '4px 12px' }}
              onClick={() => { toast.action.onClick(); setToast(null); }}>
              {toast.action.label}
            </button>
          )}
        </div>
      )}
      {confirmState && (
        <div className="confirm-overlay" onClick={() => resolveConfirm(false)}>
          <div className="confirm-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <p>{confirmState.message}</p>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => resolveConfirm(false)}>Cancel</button>
              <button className={confirmState.danger ? 'btn btn-rust' : 'btn btn-gold'} onClick={() => resolveConfirm(true)}>
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastConfirmContext.Provider>
  );
}

export function useToastConfirm() {
  const ctx = useContext(ToastConfirmContext);
  if (!ctx) throw new Error('useToastConfirm must be used inside ToastConfirmProvider');
  return ctx;
}

/* ---------------- main app ---------------- */

/* ============================================================
   NOTIFICATIONS — build alert list from live farm data
   ============================================================ */
export function useNotifications({ data, activeFlock, feedDaysLeft, vaxPending,
  litterDue, litterCondition, weeksToPOL, flockMargin, flockCost,
  dailyLog, daysSinceLastEntry }) {

  return useMemo(() => {
    const alerts = [];
    const today = todayISO();

    /* ── 1. Feed running low ── */
    if (feedDaysLeft !== null && feedDaysLeft <= 3) {
      alerts.push({
        id: 'feed-low',
        level: feedDaysLeft <= 1 ? 'critical' : 'warning',
        icon: '🌾',
        title: feedDaysLeft <= 0 ? 'Feed store empty!' : `Feed runs out in ${feedDaysLeft} day${feedDaysLeft === 1 ? '' : 's'}`,
        body: 'Restock now to avoid a gap in feeding.',
        action: { label: 'Go to Feed', workspace: 'poultry', tab: 'feed' },
      });
    }

    /* ── 2. Vaccination overdue / due today ── */
    (vaxPending || []).forEach((v) => {
      const days = v.daysLeft;
      if (days !== null && days <= 0) {
        alerts.push({
          id: `vax-overdue-${v.id}`,
          level: 'critical',
          icon: '💉',
          title: `Vaccination overdue: ${v.disease || v.vaccine}`,
          body: days === 0 ? 'Due today — administer now.' : `${Math.abs(days)} day${Math.abs(days)===1?'':'s'} overdue.`,
          action: { label: 'Go to Vaccination', workspace: 'poultry', tab: 'health' },
        });
      } else if (days !== null && days <= 3) {
        alerts.push({
          id: `vax-soon-${v.id}`,
          level: 'warning',
          icon: '💉',
          title: `Vaccination due in ${days} day${days===1?'':'s'}: ${v.disease || v.vaccine}`,
          body: `Due ${fmtDate(v.dueDate)} — prepare vaccine and equipment.`,
          action: { label: 'Go to Vaccination', workspace: 'poultry', tab: 'health' },
        });
      }
    });

    /* ── 3. Mortality spike ── */
    const todayEntry = dailyLog.find((r) => r.date === today);
    const todayDeaths = todayEntry ? (Number(todayEntry.mortality) || 0) : null;
    if (todayDeaths !== null && dailyLog.length >= 7) {
      const recent = dailyLog.slice(-7);
      const avgDeaths = recent.reduce((s, r) => s + (Number(r.mortality) || 0), 0) / recent.length;
      if (todayDeaths > 0 && todayDeaths >= Math.max(2, avgDeaths * 2)) {
        alerts.push({
          id: 'mortality-spike',
          level: 'critical',
          icon: '⚠️',
          title: `Mortality spike: ${todayDeaths} deaths today`,
          body: `Your 7-day average is ${avgDeaths.toFixed(1)}/day. Inspect the flock immediately.`,
          action: { label: 'View Log', workspace: 'poultry', tab: 'log' },
        });
      }
    }

    /* ── 4. Daily log not filled in ── */
    if (daysSinceLastEntry !== null && daysSinceLastEntry >= 1) {
      alerts.push({
        id: 'log-missing',
        level: daysSinceLastEntry >= 3 ? 'critical' : 'info',
        icon: '📋',
        title: daysSinceLastEntry === 1
          ? "Today's daily log is missing"
          : `Daily log missing for ${daysSinceLastEntry} days`,
        body: 'Log today\'s bird count, feed, eggs and deaths to keep your data accurate.',
        action: { label: 'Log Today', workspace: 'poultry', tab: 'log' },
      });
    }

    /* ── 5. Litter change overdue ── */
    if (litterDue) {
      const tone = litterCondition === 'Wet' || litterCondition === 'Caked' ? 'critical' : 'warning';
      alerts.push({
        id: 'litter-due',
        level: tone,
        icon: '🏠',
        title: `Litter change overdue${litterCondition ? ` — condition: ${litterCondition}` : ''}`,
        body: 'Wet or compacted litter increases ammonia and disease risk. Change or top-dress now.',
        action: { label: 'Go to Litter', workspace: 'poultry', tab: 'house' },
      });
    }

    /* ── 6. Pepper spray due ── */
    const pepperFields = (data.pepper?.fields || []).filter((f) => f.transplantDate);
    pepperFields.forEach((field) => {
      const events = (field.sprayProgramme?.events || []);
      const upcoming = events
        .map((e) => ({ ...e, daysAway: daysBetween(today, e.dueDate || e.date) }))
        .filter((e) => e.daysAway !== null && e.daysAway <= 2 && e.daysAway >= -1 && !e.done)
        .sort((a, b) => a.daysAway - b.daysAway);
      upcoming.forEach((ev) => {
        const when = ev.daysAway < 0 ? `${Math.abs(ev.daysAway)}d overdue` : ev.daysAway === 0 ? 'today' : `in ${ev.daysAway}d`;
        alerts.push({
          id: `spray-${field.id}-${ev.id}`,
          level: ev.daysAway <= 0 ? 'warning' : 'info',
          icon: '🌶',
          title: `Spray due ${when} — ${field.name}`,
          body: `${ev.product || ev.type || 'Scheduled spray'} · ${fmtDate(ev.dueDate || ev.date)}`,
          action: { label: 'Go to Pepper', workspace: 'pepper', tab: 'schedule' },
        });
      });
    });

    /* ── 7. Point of Lay reached ── */
    if (weeksToPOL !== null && weeksToPOL <= 0 && activeFlock.type === 'layer') {
      const eggsLogged = (data.sales || []).filter((s) => (s.item||'').toLowerCase().includes('egg') && s.flockId === activeFlock.id).length;
      if (!eggsLogged) {
        alerts.push({
          id: 'pol-reached',
          level: 'info',
          icon: '🥚',
          title: `${activeFlock.flockName} has reached Point of Lay!`,
          body: 'Your hens should be starting to lay. Log your first egg sales when ready.',
          action: { label: 'Log Sales', workspace: 'poultry', tab: 'sales' },
        });
      }
    }

    /* ── 8. Break-even / revenue milestone ── */
    if (flockCost > 0 && flockMargin !== null) {
      if (flockMargin >= 0 && flockMargin < 500) {
        alerts.push({
          id: 'breakeven',
          level: 'info',
          icon: '🎯',
          title: `Break-even reached on ${activeFlock.flockName}!`,
          body: `Revenue has covered all costs. Every cedi from here is profit.`,
          action: { label: 'View Financials', workspace: 'financials', tab: null },
        });
      }
    }

    /* ── 9. Data backup reminder (every 7 days) ── */
    try {
      const lastBackup = localStorage.getItem('aifarms_last_backup');
      if (!lastBackup || daysBetween(lastBackup, today) >= 7) {
        alerts.push({
          id: 'backup-reminder',
          level: 'info',
          icon: '💾',
          title: lastBackup ? `Backup overdue — ${daysBetween(lastBackup, today)} days since last backup` : 'No backup yet — protect your farm data',
          body: 'Download a backup file so you can restore your data if anything goes wrong.',
          action: { label: 'Backup now', workspace: '__backup__', tab: null },
        });
      }
    } catch {}

    // Sort: critical first, then warning, then info
    const order = { critical: 0, warning: 1, info: 2 };
    return alerts.sort((a, b) => order[a.level] - order[b.level]);
  }, [feedDaysLeft, vaxPending, litterDue, litterCondition, weeksToPOL,
      flockMargin, flockCost, dailyLog, daysSinceLastEntry, data, activeFlock]);
}

/* ── Bell icon + dropdown panel ── */
export function NotificationBell({ alerts, onNavigate }) {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('aifarms_dismissed_alerts') || '[]')); }
    catch { return new Set(); }
  });
  const ref = useRef(null);

  const visible = alerts.filter((a) => !dismissed.has(a.id));
  const critCount = visible.filter((a) => a.level === 'critical').length;
  const badgeCount = visible.length;

  useEffect(() => {
    function handleClick(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  function dismiss(id) {
    const next = new Set([...dismissed, id]);
    setDismissed(next);
    try { localStorage.setItem('aifarms_dismissed_alerts', JSON.stringify([...next])); } catch {}
  }
  function dismissAll() {
    const next = new Set([...dismissed, ...visible.map((a) => a.id)]);
    setDismissed(next);
    try { localStorage.setItem('aifarms_dismissed_alerts', JSON.stringify([...next])); } catch {}
  }
  // Clear dismissals once a day so fresh alerts re-appear
  useEffect(() => {
    const lastReset = localStorage.getItem('aifarms_alert_reset');
    const today = todayISO();
    if (lastReset !== today) {
      setDismissed(new Set());
      localStorage.removeItem('aifarms_dismissed_alerts');
      localStorage.setItem('aifarms_alert_reset', today);
    }
  }, []);

  const levelColor = { critical: '#C15F41', warning: '#D4A537', info: '#7A9A66' };
  const levelBg    = { critical: 'rgba(193,95,65,0.12)', warning: 'rgba(212,165,55,0.10)', info: 'rgba(122,154,102,0.10)' };

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          position: 'relative', background: 'transparent', border: 'none',
          cursor: 'pointer', padding: '6px 8px', borderRadius: 8,
          color: critCount > 0 ? '#C15F41' : badgeCount > 0 ? '#D4A537' : '#83786A',
          fontSize: 20, lineHeight: 1,
          transition: 'color .15s',
        }}
        title="Notifications"
      >
        🔔
        {badgeCount > 0 && (
          <span style={{
            position: 'absolute', top: 2, right: 2,
            background: critCount > 0 ? '#C15F41' : '#D4A537',
            color: '#fff', borderRadius: '50%',
            fontSize: 10, fontWeight: 700, minWidth: 16, height: 16,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            lineHeight: 1, padding: '0 3px',
          }}>{badgeCount > 9 ? '9+' : badgeCount}</span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'fixed',
          top: (() => { const r = ref.current?.getBoundingClientRect(); return r ? r.bottom + 6 : 60; })(),
          right: 8,
          zIndex: 9999,
          background: '#1E1A12', border: '1px solid rgba(212,165,55,0.25)',
          borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          width: 340, maxWidth: 'calc(100vw - 16px)', maxHeight: '70vh', overflowY: 'auto',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '12px 14px 10px', borderBottom: '1px solid rgba(212,165,55,0.12)' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#f5ead8' }}>
              Alerts {badgeCount > 0 && <span style={{ color: '#D4A537' }}>({badgeCount})</span>}
            </span>
            {badgeCount > 0 && (
              <button onClick={dismissAll}
                style={{ fontSize: 11, color: '#83786A', background: 'none', border: 'none', cursor: 'pointer' }}>
                Clear all
              </button>
            )}
          </div>

          {visible.length === 0 && (
            <div style={{ padding: '24px 16px', textAlign: 'center', color: '#83786A', fontSize: 13 }}>
              ✅ All clear — no alerts right now.
            </div>
          )}

          {visible.map((a) => (
            <div key={a.id} style={{
              padding: '12px 14px',
              borderBottom: '1px solid rgba(255,255,255,0.04)',
              background: levelBg[a.level],
            }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <span style={{ fontSize: 18, flexShrink: 0, marginTop: 1 }}>{a.icon}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 13, fontWeight: 700, margin: '0 0 3px',
                    color: levelColor[a.level] }}>{a.title}</p>
                  <p style={{ fontSize: 12, color: '#B9AD9A', margin: '0 0 8px', lineHeight: 1.4 }}>{a.body}</p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {a.action && (
                      <button onClick={() => { onNavigate(a.action); setOpen(false); }}
                        style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 5,
                          border: `1px solid ${levelColor[a.level]}`, background: 'transparent',
                          color: levelColor[a.level], cursor: 'pointer' }}>
                        {a.action.label}
                      </button>
                    )}
                    <button onClick={() => dismiss(a.id)}
                      style={{ fontSize: 11, padding: '3px 8px', borderRadius: 5,
                        border: '1px solid rgba(255,255,255,0.1)', background: 'transparent',
                        color: '#83786A', cursor: 'pointer' }}>
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   GLOBAL SEARCH
   ============================================================ */
export function GlobalSearch({ data, flocks, onNavigate }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    function handleClick(e) { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits = [];

    // Poultry sales
    (data.sales || []).forEach((s) => {
      const flock = flocks.find((f) => f.id === s.flockId);
      const text = `${s.item||''} ${s.buyer||''} ${flock?.flockName||''}`.toLowerCase();
      if (text.includes(q)) hits.push({
        id: `sale-${s.id}`, icon: '🐔',
        title: `${s.item || 'Poultry sale'} — ${flock?.flockName || ''}`,
        sub: `${fmtDate(s.date)} · GH₵ ${Number(s.amount||0).toLocaleString('en-GB',{minimumFractionDigits:2})}${s.buyer?' · '+s.buyer:''}`,
        action: { workspace: 'poultry', tab: 'sales' },
      });
    });

    // Pepper harvests
    (data.pepper?.harvests || []).forEach((h) => {
      const text = `pepper harvest ${h.buyer||''} ${h.fieldName||''} ${h.grade||''}`.toLowerCase();
      if (text.includes(q)) hits.push({
        id: `phv-${h.id}`, icon: '🌶',
        title: `Pepper harvest — ${h.fieldName || 'field'}`,
        sub: `${fmtDate(h.date)} · ${harvestQtyLabel(h)}${h.buyer?' · '+h.buyer:''}`,
        action: { workspace: 'pepper', tab: 'harvests' },
      });
    });

    // Goat sales
    (data.goats?.sales || []).forEach((s) => {
      const text = `goat sale ${s.buyer||''} ${s.notes||''}`.toLowerCase();
      if (text.includes(q)) hits.push({
        id: `goat-${s.id}`, icon: '🐐',
        title: `Goat sale${s.weightKg?' — '+s.weightKg+'kg':''}`,
        sub: `${fmtDate(s.date)} · GH₵ ${Number(s.price||0).toLocaleString('en-GB',{minimumFractionDigits:2})}${s.buyer?' · '+s.buyer:''}`,
        action: { workspace: 'goats', tab: null },
      });
    });

    // Flocks
    flocks.forEach((f) => {
      if (`${f.flockName} ${f.breed} ${f.location}`.toLowerCase().includes(q)) hits.push({
        id: `flock-${f.id}`, icon: '🐣',
        title: f.flockName,
        sub: `${f.breed} · started ${fmtDate(f.startDate)} · ${f.location || 'no location'}`,
        action: { workspace: 'poultry', tab: 'dashboard' },
      });
    });

    // Expenses
    (data.expenses || []).forEach((e) => {
      const text = `${e.category||''} ${e.description||''} ${e.scope||''}`.toLowerCase();
      if (text.includes(q)) hits.push({
        id: `exp-${e.id}`, icon: '📤',
        title: `${e.category || 'Expense'}: ${e.description || ''}`,
        sub: `${fmtDate(e.date)} · GH₵ ${Number(e.amount||0).toLocaleString('en-GB',{minimumFractionDigits:2})} · ${e.scope||'whole farm'}`,
        action: { workspace: 'financials', tab: null },
      });
    });

    // Custom farms
    (data.customFarms || []).forEach((farm) => {
      if (farm.name.toLowerCase().includes(q)) hits.push({
        id: `farm-${farm.id}`, icon: '🌾',
        title: farm.name,
        sub: `${farm.category} · My Farms`,
        action: { workspace: 'custom', tab: null },
      });
      (farm.salesLog || []).forEach((s) => {
        const text = `${farm.name} ${s.notes||''} ${s.buyer||''}`.toLowerCase();
        if (text.includes(q)) hits.push({
          id: `csl-${s.id}`, icon: '🌾',
          title: `${farm.name} sale`,
          sub: `${fmtDate(s.date)} · GH₵ ${Number(s.amount||0).toLocaleString('en-GB',{minimumFractionDigits:2})}`,
          action: { workspace: 'custom', tab: null },
        });
      });
    });

    // Pepper spray events
    (data.pepper?.fields || []).forEach((field) => {
      (field.sprayProgramme?.events || []).forEach((ev) => {
        const text = `spray ${field.name} ${ev.product||''} ${ev.type||''}`.toLowerCase();
        if (text.includes(q)) hits.push({
          id: `spev-${field.id}-${ev.id}`, icon: '🌶',
          title: `${ev.product || ev.type || 'Spray'} — ${field.name}`,
          sub: `Due ${fmtDate(ev.dueDate || ev.date)}${ev.done?' · ✓ done':''}`,
          action: { workspace: 'pepper', tab: 'schedule' },
        });
      });
    });

    return hits.slice(0, 12);
  }, [query, data, flocks]);

  function handleKey(e) {
    if (e.key === 'Escape') { setOpen(false); setQuery(''); }
  }

  return (
    <div ref={wrapRef} style={{ position: 'relative', flex: 1, maxWidth: 380 }}>
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)',
          fontSize: 14, color: '#83786A', pointerEvents: 'none' }}>🔍</span>
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKey}
          placeholder="Search sales, flocks, expenses, sprays…"
          style={{
            width: '100%', boxSizing: 'border-box',
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(212,165,55,0.2)',
            borderRadius: 8, padding: '7px 10px 7px 32px',
            color: '#f5ead8', fontSize: 13, outline: 'none',
          }}
        />
        {query && (
          <button onClick={() => { setQuery(''); setOpen(false); }}
            style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
              background: 'none', border: 'none', color: '#83786A', cursor: 'pointer', fontSize: 14 }}>
            ✕
          </button>
        )}
      </div>

      {open && results.length > 0 && (
        <div style={{
          position: 'absolute', top: '110%', left: 0, right: 0, zIndex: 9999,
          background: '#1E1A12', border: '1px solid rgba(212,165,55,0.25)',
          borderRadius: 10, boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          maxHeight: 380, overflowY: 'auto',
        }}>
          {results.map((r) => (
            <button key={r.id}
              onClick={() => { onNavigate(r.action); setQuery(''); setOpen(false); }}
              style={{
                display: 'flex', gap: 10, alignItems: 'flex-start',
                width: '100%', textAlign: 'left', padding: '10px 14px',
                background: 'transparent', border: 'none', cursor: 'pointer',
                borderBottom: '1px solid rgba(255,255,255,0.04)',
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(212,165,55,0.08)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            >
              <span style={{ fontSize: 16, flexShrink: 0, marginTop: 1 }}>{r.icon}</span>
              <div>
                <p style={{ fontSize: 13, fontWeight: 600, color: '#f5ead8', margin: '0 0 2px' }}>{r.title}</p>
                <p style={{ fontSize: 11, color: '#83786A', margin: 0 }}>{r.sub}</p>
              </div>
            </button>
          ))}
          <div style={{ padding: '6px 14px', fontSize: 11, color: '#83786A', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
            {results.length} result{results.length !== 1 ? 's' : ''}
          </div>
        </div>
      )}
      {open && query.length >= 2 && results.length === 0 && (
        <div style={{
          position: 'absolute', top: '110%', left: 0, right: 0, zIndex: 9999,
          background: '#1E1A12', border: '1px solid rgba(212,165,55,0.25)',
          borderRadius: 10, boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          padding: '16px 14px', color: '#83786A', fontSize: 13, textAlign: 'center',
        }}>
          No results for "<strong style={{color:'#B9AD9A'}}>{query}</strong>"
        </div>
      )}
    </div>
  );
}

/* ── Theme ── */
export const ThemeContext = createContext({ theme: 'dark', toggleTheme: () => {} });
export function useTheme() { return useContext(ThemeContext); }
