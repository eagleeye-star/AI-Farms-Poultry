import { useState } from 'react';
import { PROFILE_DATA_KEY, STORAGE_KEY, loadProfiles, newPinSalt, saveProfiles, setActiveProfileId, strongHashPin, verifyPin } from './storage';


/* ═══════════════════════════════════════════════════════════════
   ProfileGate — shown on app start when no profile is active.
   Screens: 'list' → pick a profile or create new
            'unlock' → enter PIN for chosen profile
            'create' → enter name + farm name + PIN for new profile
   ═══════════════════════════════════════════════════════════════ */
function PinPad({ value, onChange, onSubmit, label, error, length = 4 }) {
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, '⌫'];
  return (
    <div style={{ textAlign: 'center' }}>
      {label && <div style={{ fontSize: 13, color: '#aaa', marginBottom: 10 }}>{label}</div>}
      {/* PIN dots */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: length > 4 ? 11 : 14, marginBottom: 18 }}>
        {Array.from({ length }, (_, i) => i).map((i) => (
          <div key={i} style={{
            width: 16, height: 16, borderRadius: '50%',
            background: value.length > i ? '#D4A537' : 'rgba(255,255,255,0.15)',
            border: '2px solid rgba(255,255,255,0.2)', transition: 'background 0.15s',
          }} />
        ))}
      </div>
      {/* Numpad */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, maxWidth: 220, margin: '0 auto' }}>
        {digits.map((d, i) => {
          if (d === null) return <div key={i} />;
          const isBack = d === '⌫';
          return (
            <button key={i} type="button"
              onClick={() => {
                if (isBack) { onChange(value.slice(0, -1)); return; }
                const next = value.length < length ? value + String(d) : value;
                onChange(next);
                if (next.length === length) setTimeout(() => onSubmit(next), 120);
              }}
              style={{
                height: 52, borderRadius: 12, fontSize: isBack ? 18 : 20, fontWeight: 700,
                background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)',
                color: isBack ? '#888' : '#fff', cursor: 'pointer',
              }}>{d}</button>
          );
        })}
      </div>
      {error && <div style={{ color: '#e05c5c', fontSize: 13, marginTop: 12 }}>{error}</div>}
    </div>
  );
}

export function ProfileGate({ onUnlocked }) {
  const [profiles, setProfiles] = useState(loadProfiles);
  const [screen, setScreen] = useState(() => loadProfiles().length === 0 ? 'create' : 'list'); // 'list' | 'unlock' | 'create'
  const [selectedId, setSelectedId] = useState(null);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  // Create form state
  const [cName, setCName]       = useState('');
  const [cFarm, setCFarm]       = useState('');
  const [cPin, setCPin]         = useState('');
  const [cPin2, setCPin2]       = useState('');
  const [cStep, setCStep]       = useState(1); // 1=details, 2=pin, 3=confirm
  const [cLen, setCLen]         = useState(6); // new PINs: 6 digits by default, 4 allowed
  const [failCount, setFailCount] = useState(0);
  const [busy, setBusy]         = useState(false);
  const [cError, setCError]     = useState('');

  const hasMigrationData = (() => {
    try { return !!localStorage.getItem(STORAGE_KEY); } catch { return false; }
  })();

  async function handleUnlock(enteredPin) {
    const profile = profiles.find((p) => p.id === selectedId);
    if (!profile || busy) return;
    setBusy(true);
    let good = false;
    try { good = await verifyPin(profile, enteredPin); } catch { good = false; }
    setBusy(false);
    if (good) {
      let active = profile;
      // old 4-digit/32-bit PINs are upgraded to the salted hash the first time they are used
      if (!profile.pinSalt) {
        try {
          const salt = newPinSalt();
          active = { ...profile, pinSalt: salt, pinHash2: await strongHashPin(enteredPin, salt), pinLen: enteredPin.length };
          delete active.pinHash;
          const updated = profiles.map((p) => (p.id === profile.id ? active : p));
          saveProfiles(updated); setProfiles(updated);
        } catch { active = profile; }
      }
      setFailCount(0);
      setActiveProfileId(active.id);
      onUnlocked(active);
    } else {
      const n = failCount + 1;
      setFailCount(n);
      setPin('');
      const wait = n >= 5 ? Math.min(30, (n - 4) * 5) : 0;
      setPinError(wait ? `Wrong PIN — wait ${wait}s before trying again` : 'Wrong PIN — try again');
      if (wait) { setBusy(true); setTimeout(() => { setBusy(false); setPinError(''); }, wait * 1000); }
      else setTimeout(() => setPinError(''), 2000);
    }
  }

  function handleCreate() {
    if (!cName.trim() || !cFarm.trim()) { setCError('Please fill in your name and farm name.'); return; }
    setCStep(2); setCError('');
  }

  function handlePinSet(p) {
    setCPin(p);
    if (p.length === cLen) { setCStep(3); setCPin2(''); }
  }

  function handlePinConfirm(p) {
    setCPin2(p);
    if (p.length === cLen) {
      if (p !== cPin) {
        setCError('PINs don\'t match — try again');
        setCPin(''); setCPin2(''); setCStep(2);
        setTimeout(() => setCError(''), 2500);
      } else {
        finalizeCreate(p);
      }
    }
  }

  async function finalizeCreate(confirmedPin) {
    const id = Math.random().toString(36).slice(2, 12);
    const pinSalt = newPinSalt();
    const profile = { id, name: cName.trim(), farmName: cFarm.trim(), pinSalt, pinHash2: await strongHashPin(confirmedPin, pinSalt), pinLen: confirmedPin.length, createdAt: new Date().toISOString() };
    const updated = [...profiles, profile];
    saveProfiles(updated);
    setProfiles(updated);
    setActiveProfileId(id);

    // If there is legacy data in the old key and this is the FIRST profile,
    // migrate it to the new profile key automatically.
    if (hasMigrationData && profiles.length === 0) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) localStorage.setItem(PROFILE_DATA_KEY(id), raw);
        // Keep the legacy key for now (don't delete) so there's a backup.
      } catch {}
    }

    onUnlocked(profile);
  }

  const selectedProfile = profiles.find((p) => p.id === selectedId);

  /* ── Render ── */
  const cardStyle = {
    background: 'rgba(30,30,30,0.98)', borderRadius: 20, padding: '32px 28px',
    boxShadow: '0 24px 60px rgba(0,0,0,0.6)', width: '100%', maxWidth: 360,
    border: '1px solid rgba(255,255,255,0.08)',
  };

  if (screen === 'unlock') {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#111', padding: 20 }}>
        <div style={cardStyle}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ fontSize: 40 }}>🌾</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#D4A537', marginTop: 6 }}>{selectedProfile?.farmName || 'AI Farms'}</div>
            <div style={{ fontSize: 14, color: '#888', marginTop: 2 }}>Welcome back, {selectedProfile?.name}</div>
          </div>
          <PinPad value={pin} onChange={(v) => { setPin(v); setPinError(''); }} onSubmit={handleUnlock} length={selectedProfile?.pinLen || 4} label={`Enter your ${selectedProfile?.pinLen || 4}-digit PIN`} error={pinError} />
          <button type="button" onClick={() => { setScreen('list'); setPin(''); setPinError(''); setSelectedId(null); }}
            style={{ display: 'block', margin: '20px auto 0', background: 'none', border: 'none', color: '#555', cursor: 'pointer', fontSize: 13 }}>
            ← Switch profile
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'create') {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#111', padding: 20 }}>
        <div style={cardStyle}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ fontSize: 36 }}>🌾</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#D4A537', marginTop: 6 }}>AI Farms Tracker</div>
            <div style={{ fontSize: 13, color: '#666', marginTop: 4 }}>
              {profiles.length === 0 ? 'Set up your farm profile to get started' : 'Create a new farm profile'}
            </div>
          </div>

          {cStep === 1 && (
            <div>
              {hasMigrationData && profiles.length === 0 && (
                <div style={{ background: 'rgba(212,165,55,0.1)', border: '1px solid rgba(212,165,55,0.3)', borderRadius: 10, padding: '10px 14px', marginBottom: 16, fontSize: 12, color: '#D4A537', lineHeight: 1.5 }}>
                  ✅ We found your existing farm data. It will be linked to your new profile automatically.
                </div>
              )}
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: '#888', marginBottom: 5, fontWeight: 600, textTransform: 'uppercase' }}>Your Name</div>
                <input value={cName} onChange={(e) => setCName(e.target.value)} placeholder="e.g. Gilbert"
                  style={{ width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', borderRadius: 10, padding: '11px 14px', fontSize: 15, outline: 'none' }} />
              </div>
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 11, color: '#888', marginBottom: 5, fontWeight: 600, textTransform: 'uppercase' }}>Farm Name</div>
                <input value={cFarm} onChange={(e) => setCFarm(e.target.value)} placeholder="e.g. AI Farms"
                  style={{ width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', borderRadius: 10, padding: '11px 14px', fontSize: 15, outline: 'none' }} />
              </div>
              {cError && <div style={{ color: '#e05c5c', fontSize: 13, marginBottom: 10 }}>{cError}</div>}
              <button type="button" onClick={handleCreate}
                style={{ width: '100%', padding: '13px', borderRadius: 12, background: '#D4A537', border: 'none', color: '#000', fontWeight: 800, fontSize: 16, cursor: 'pointer' }}>
                Next →
              </button>
            </div>
          )}

          {cStep === 2 && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 14 }}>
                {[6, 4].map((n) => (
                  <button key={n} type="button" onClick={() => { setCLen(n); setCPin(''); }}
                    style={{ padding: '6px 14px', borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                      border: '1px solid rgba(255,255,255,0.15)', background: cLen === n ? '#D4A537' : 'transparent', color: cLen === n ? '#111' : '#aaa' }}>
                    {n} digits{n === 6 ? ' (safer)' : ''}
                  </button>
                ))}
              </div>
              <PinPad value={cPin} onChange={handlePinSet} onSubmit={() => {}} length={cLen} label={`Choose a ${cLen}-digit PIN`} error={cError} />
            </div>
          )}

          {cStep === 3 && (
            <div>
              <PinPad value={cPin2} onChange={handlePinConfirm} onSubmit={() => {}} length={cLen} label="Confirm your PIN" error={cError} />
            </div>
          )}

          {profiles.length > 0 && (
            <button type="button" onClick={() => { setScreen('list'); setCStep(1); setCName(''); setCFarm(''); setCPin(''); setCPin2(''); setCError(''); }}
              style={{ display: 'block', margin: '18px auto 0', background: 'none', border: 'none', color: '#555', cursor: 'pointer', fontSize: 13 }}>
              ← Back
            </button>
          )}
        </div>
      </div>
    );
  }

  // screen === 'list'
  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#111', padding: 20 }}>
      <div style={cardStyle}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 36 }}>🌾</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#D4A537', marginTop: 6 }}>AI Farms Tracker</div>
          <div style={{ fontSize: 13, color: '#666', marginTop: 4 }}>Select your farm profile</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          {profiles.map((p) => (
            <button key={p.id} type="button"
              onClick={() => { setSelectedId(p.id); setPin(''); setPinError(''); setScreen('unlock'); }}
              style={{
                display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderRadius: 14,
                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                color: '#fff', cursor: 'pointer', textAlign: 'left',
              }}>
              <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(212,165,55,0.2)', border: '2px solid rgba(212,165,55,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>
                🧑‍🌾
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{p.name}</div>
                <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>{p.farmName}</div>
              </div>
              <div style={{ marginLeft: 'auto', color: '#555', fontSize: 18 }}>›</div>
            </button>
          ))}
        </div>

        <button type="button" onClick={() => { setScreen('create'); setCStep(1); setCName(''); setCFarm(''); setCPin(''); setCPin2(''); setCError(''); }}
          style={{ width: '100%', padding: '12px', borderRadius: 12, background: 'rgba(212,165,55,0.12)', border: '1px solid rgba(212,165,55,0.3)', color: '#D4A537', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
          + Add new farm profile
        </button>
      </div>
    </div>
  );
}
