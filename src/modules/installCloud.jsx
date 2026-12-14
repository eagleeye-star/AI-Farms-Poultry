import { useState, useEffect } from 'react';
import { getCloudConfig, testCloudConfig, saveCloudConfig, clearCloudConfig } from '../sync';


/* ============================================================= */
/* ==================== INSTALL PROMPT (PWA) =================== */
/* ============================================================= */

/**
 * Android/Chrome fire `beforeinstallprompt`, so we can show a real
 * install button. iOS Safari has no such event — there we show the
 * manual Share -> Add to Home Screen instruction instead.
 */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState(null);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem('aifarms_install_dismissed') === '1'
  );

  const standalone = typeof window !== 'undefined' && (
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone
  );
  const isIos = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    function onPrompt(e) {
      e.preventDefault();
      setDeferred(e);
    }
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  function hide() {
    localStorage.setItem('aifarms_install_dismissed', '1');
    setDismissed(true);
  }

  async function install() {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    hide();
  }

  if (standalone || dismissed) return null;
  if (!deferred && !isIos) return null;

  return (
    <div className="install-bar">
      <span className="install-text">
        {showIosHelp
          ? 'In Safari: tap the Share button, then "Add to Home Screen".'
          : 'Install AI Farms on your phone to open it like an app, even offline.'}
      </span>
      <span className="install-actions">
        {deferred
          ? <button className="btn btn-gold" onClick={install}>Install</button>
          : <button className="btn btn-gold" onClick={() => setShowIosHelp(true)}>How?</button>}
        <button className="link-btn" onClick={hide}>Not now</button>
      </span>
    </div>
  );
}

/* ---------------- Cloud connection setup ---------------- */

/**
 * Shown when the app was built without Supabase env vars, or when you want
 * to point a device at a different project. Entering details here saves them
 * on the device, so a deploy that forgot its env vars is still usable.
 */
export function CloudSetupScreen({ onDone, onCancel }) {
  const current = getCloudConfig();
  const [url, setUrl] = useState(current.source === 'device' ? current.url : '');
  const [key, setKey] = useState(current.source === 'device' ? current.key : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const fromEnv = current.source === 'env';

  async function save() {
    setError(''); setBusy(true);
    try {
      await testCloudConfig(url, key);
      saveCloudConfig({ url, key });
      onDone();
    } catch (err) {
      setError(err.message || 'Could not connect.');
    } finally {
      setBusy(false);
    }
  }

  function disconnect() {
    clearCloudConfig();
    onDone();
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <p className="brand-eyebrow">AI Farms</p>
        <h1 className="brand-title" style={{ fontSize: 24, marginBottom: 4 }}>Connect cloud sync</h1>
        <p className="brand-sub" style={{ marginBottom: 20 }}>
          So your phone and PC share the same farm records.
        </p>

        {fromEnv ? (
          <>
            <p className="auth-notice">
              This app was built with cloud details already included — there is nothing to enter.
            </p>
            <button className="btn btn-gold auth-submit" onClick={onCancel}>Back</button>
          </>
        ) : (
          <>
            <p className="stat-foot" style={{ marginTop: 0, marginBottom: 16 }}>
              Paste these from your Supabase project under
              <strong> Project Settings → API</strong>. Use the <strong>anon public</strong> key —
              never the service_role key.
            </p>

            <div className="field">
              <label>Project URL</label>
              <input value={url} onChange={(e) => setUrl(e.target.value)}
                placeholder="https://xxxx.supabase.co" autoComplete="off" />
            </div>
            <div className="field">
              <label>Anon public key</label>
              <input value={key} onChange={(e) => setKey(e.target.value)}
                placeholder="eyJhbGciOi…" autoComplete="off" />
            </div>

            {error && <p className="auth-error">{error}</p>}

            <button className="btn btn-gold auth-submit" onClick={save} disabled={busy}>
              {busy ? 'Checking…' : 'Connect'}
            </button>

            <div className="auth-links">
              <button className="link-btn" onClick={onCancel}>← Back</button>
              {current.source === 'device' && (
                <button className="link-btn rust" onClick={disconnect}>Disconnect this device</button>
              )}
            </div>

            <p className="auth-foot">
              Saved on this device only. Setting <code>VITE_SUPABASE_URL</code> and
              <code> VITE_SUPABASE_ANON_KEY</code> in Vercel means you never have to type them again.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/* ============================================================= */
/* =================== BUYER PHONEBOOK PANEL =================== */
/* ============================================================= */
/* ═══════════════════════════════════════════════════════════════
   DAILY FARM TASKS PANEL
   ─ Tabbed by farm: 🐔 Poultry | 🌶️ Pepper | 🐐 Goats
   ─ Each farm has its own independent task list per day
   ─ Date navigator + progress bar per farm tab
   ═══════════════════════════════════════════════════════════════ */
export const FARM_TABS = [
  { key: 'poultry', label: '🐔 Poultry', color: '#D4A537' },
  { key: 'pepper',  label: '🌶️ Pepper',  color: '#7A9A66' },
  { key: 'goat',    label: '🐐 Goats',   color: '#8fa8c8' },
];
