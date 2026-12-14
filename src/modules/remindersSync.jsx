import { useState } from 'react';
import { resetPassword, signUp, signIn } from '../sync';
import { daysBetween, fmtDate, todayISO } from './storage';
import { newId } from './cropHelpers';
import { Field, Modal } from './common';


/* ---------------- Reminders ---------------- */

function reminderStatusTag(d) {
  if (d == null) return <span className="tag">no date</span>;
  if (d < 0) return <span className="tag rust">Overdue {Math.abs(d)}d</span>;
  if (d === 0) return <span className="tag gold">Today</span>;
  if (d <= 5) return <span className="tag gold">In {d}d</span>;
  return <span className="tag green">In {d}d</span>;
}

export function RemindersTab({ reminders, scope, autoItems, onAdd, onToggle, onDelete, accent }) {
  const withDays = (iso) => (iso ? daysBetween(todayISO(), iso) : null);
  const custom = (reminders || []).filter((r) => r.scope === scope || r.scope === 'general');
  const items = [
    ...(autoItems || []).map((a) => ({ ...a, kind: 'auto', done: false, daysLeft: a.daysLeft != null ? a.daysLeft : withDays(a.dueDate) })),
    ...custom.map((c) => ({ ...c, kind: 'custom', daysLeft: withDays(c.dueDate) })),
  ];
  const active = items.filter((i) => !i.done).sort((a, b) => {
    if (a.dueDate && b.dueDate) return new Date(a.dueDate) - new Date(b.dueDate);
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return 0;
  });
  const done = items.filter((i) => i.done);
  const btnClass = accent === 'green' ? 'btn btn-green' : 'btn btn-gold';

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Reminders</h3>
        <button className={btnClass} onClick={onAdd}>+ Add reminder</button>
      </div>

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Status</th><th>Task</th><th>Due</th><th>Source / repeat</th><th></th></tr>
          </thead>
          <tbody>
            {active.map((i) => (
              <tr key={i.id}>
                <td>{reminderStatusTag(i.daysLeft)}</td>
                <td>{i.title}</td>
                <td className="mono">{i.dueDate ? fmtDate(i.dueDate) : '—'}</td>
                <td>{i.kind === 'auto' ? <span className="tag">{i.source || 'auto'}</span> : (i.repeatDays ? `every ${i.repeatDays}d` : (i.source || 'one-off'))}</td>
                <td>
                  {i.kind === 'custom' ? (
                    <span style={{ display: 'flex', gap: 8 }}>
                      <button className="link-btn" onClick={() => onToggle(i.id)}>Done</button>
                      <button className="link-btn rust" onClick={() => onDelete(i.id)}>Delete</button>
                    </span>
                  ) : <span className="stat-foot" style={{ margin: 0 }}>auto</span>}
                </td>
              </tr>
            ))}
            {active.length === 0 && <tr><td colSpan={5} className="empty">Nothing due — add a reminder, or vaccinations and harvest holds will show here automatically.</td></tr>}
          </tbody>
        </table>
      </div>

      {done.length > 0 && (
        <>
          <p className="section-title">Completed</p>
          <div className="table-wrap">
            <table className="data">
              <tbody>
                {done.map((i) => (
                  <tr key={i.id}>
                    <td style={{ width: 90 }}><span className="tag green">Done</span></td>
                    <td style={{ textDecoration: 'line-through', color: 'var(--text-faint)' }}>{i.title}</td>
                    <td className="mono">{i.dueDate ? fmtDate(i.dueDate) : '—'}</td>
                    <td>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button className="link-btn" onClick={() => onToggle(i.id)}>Undo</button>
                        <button className="link-btn rust" onClick={() => onDelete(i.id)}>Delete</button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

export function ReminderForm({ scope, onClose, onSave }) {
  const [f, setF] = useState({ title: '', dueDate: todayISO(), repeatDays: '', scope: scope || 'general', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.title) return;
    onSave({
      id: newId(), title: f.title, dueDate: f.dueDate || null,
      repeatDays: f.repeatDays === '' ? null : Number(f.repeatDays),
      scope: f.scope, notes: f.notes || null, done: false,
    });
  }
  return (
    <Modal title="Add reminder" sub="A one-off or repeating task — it shows up here when due." onClose={onClose}>
      <div className="form-grid">
        <Field label="Task" span2><input value={f.title} onChange={set('title')} placeholder="e.g. Fertigate Field A, deworm layers" /></Field>
        <Field label="Due date"><input type="date" value={f.dueDate} onChange={set('dueDate')} /></Field>
        <Field label="Repeat every (days)"><input type="number" value={f.repeatDays} onChange={set('repeatDays')} placeholder="optional" /></Field>
        <Field label="Applies to">
          <select value={f.scope} onChange={set('scope')}>
            <option value="poultry">Poultry</option>
            <option value="pepper">Bell pepper</option>
            <option value="goats">Goats</option>
            <option value="general">General / whole farm</option>
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save reminder</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ======================== CLOUD SYNC UI ====================== */
/* ============================================================= */

export function SyncBar({ sync, user, cloudReady, profileName, farmName, onSetupCloud, onSync, onPull, onSignOut, onSwitchProfile, onEditProfile }) {
  const configured = cloudReady;
  const when = sync.lastSync ? new Date(sync.lastSync) : null;
  const label = !configured
    ? 'Saved on this device only'
    : sync.status === 'syncing' ? (sync.message || 'Auto-saving…')
    : sync.status === 'error' ? sync.message
    : when ? `${sync.message || 'Auto-saved to cloud'} · ${when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : (user ? 'Auto-sync on — saving shortly' : 'Not synced yet this session');

  const isOffline = !navigator.onLine;
  const pendingSync = configured && (sync.status === 'error' || isOffline);

  return (
    <div className={`sync-bar${sync.status === 'error' ? ' error' : ''}`}>
      <span className={`sync-dot ${configured ? sync.status : 'off'}`} />
      <span className="sync-label">
        {label}
        {profileName && <span className="sync-user"> · 🧑‍🌾 {profileName}</span>}
        {user && !profileName && <span className="sync-user"> · {user.email}</span>}
        {pendingSync && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 10,
            background: 'rgba(251,191,36,0.15)', border: '1px solid rgba(251,191,36,0.3)',
            borderRadius: 20, padding: '1px 8px', fontSize: 11, color: '#fbbf24',
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#fbbf24', display: 'inline-block' }} />
            {isOffline ? 'Offline — sync pending' : 'Sync pending'}
          </span>
        )}
      </span>
      <span className="sync-actions">
        <button className="link-btn" onClick={onEditProfile}>Farm Profile</button>
        {onSwitchProfile && (
          <button className="link-btn" onClick={onSwitchProfile}>Switch profile</button>
        )}
        {!configured && (
          <button className="link-btn" onClick={onSetupCloud}>Set up cloud sync</button>
        )}
        {configured && user && (
          <>
            <button className="link-btn" onClick={onSync} disabled={sync.status === 'syncing'}>Sync now</button>
            <button className="link-btn" onClick={onPull} disabled={sync.status === 'syncing'}>Pull from cloud</button>
            <button className="link-btn" onClick={onSetupCloud}>Settings</button>
            <button className="link-btn" onClick={onSignOut}>Sign out</button>
          </>
        )}
      </span>
    </div>
  );
}

/* ---------------- Login screen ---------------- */

export function AuthScreen({ onSignedIn, onSetupCloud }) {
  const [mode, setMode] = useState('signin');   // 'signin' | 'signup' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(e) {
    if (e) e.preventDefault();
    setError(''); setNotice(''); setBusy(true);
    try {
      if (mode === 'reset') {
        await resetPassword(email.trim());
        setNotice('If that email has an account, a reset link is on its way.');
        setMode('signin');
      } else if (mode === 'signup') {
        const session = await signUp(email.trim(), password);
        if (session) onSignedIn(session);
        else {
          setNotice('Account created. Check your email to confirm, then sign in.');
          setMode('signin');
        }
      } else {
        const session = await signIn(email.trim(), password);
        onSignedIn(session);
      }
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  const title = mode === 'signup' ? 'Create your account'
    : mode === 'reset' ? 'Reset your password'
    : 'Sign in';

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <p className="brand-eyebrow">AI Farms</p>
        <h1 className="brand-title" style={{ fontSize: 26, marginBottom: 4 }}>Farm Tracker</h1>
        <p className="brand-sub" style={{ marginBottom: 22 }}>
          Poultry &amp; bell pepper · Eikwe, Western Region
        </p>

        <h2 className="auth-title">{title}</h2>

        <form onSubmit={submit}>
          <div className="field">
            <label>Email</label>
            <input
              type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              autoComplete="username" placeholder="you@example.com" required
            />
          </div>

          {mode !== 'reset' && (
            <div className="field">
              <label>Password</label>
              <input
                type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                placeholder={mode === 'signup' ? 'at least 6 characters' : ''}
                required minLength={6}
              />
            </div>
          )}

          {error && <p className="auth-error">{error}</p>}
          {notice && <p className="auth-notice">{notice}</p>}

          <button className="btn btn-gold auth-submit" type="submit" disabled={busy}>
            {busy ? 'Please wait…'
              : mode === 'signup' ? 'Create account'
              : mode === 'reset' ? 'Send reset link'
              : 'Sign in'}
          </button>
        </form>

        <div className="auth-links">
          {mode === 'signin' && (
            <>
              <button className="link-btn" onClick={() => { setMode('signup'); setError(''); }}>Create an account</button>
              <button className="link-btn" onClick={() => { setMode('reset'); setError(''); }}>Forgot password?</button>
            </>
          )}
          {mode !== 'signin' && (
            <button className="link-btn" onClick={() => { setMode('signin'); setError(''); }}>← Back to sign in</button>
          )}
        </div>

        <p className="auth-foot">
          Signing in keeps your farm data in step across your phone and PC.
          Your records are private to your account.
          {onSetupCloud && (
            <> <button className="link-btn" onClick={onSetupCloud}>Change cloud connection</button></>
          )}
        </p>
      </div>
    </div>
  );
}
