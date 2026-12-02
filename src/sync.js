/**
 * sync.js — Cloud sync module (Supabase-backed with localStorage fallback)
 * For the Electron build we export localStorage-based stubs so the app
 * compiles and runs fully offline. Cloud sync can be wired later.
 */

// ─── Config helpers ──────────────────────────────────────────────────────────

const CONFIG_KEY = 'ai_farms_cloud_config';

export function getCloudConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveCloudConfig(cfg) {
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg)); } catch {}
}

export function clearCloudConfig() {
  try { localStorage.removeItem(CONFIG_KEY); } catch {}
}

export function isCloudConfigured() {
  const cfg = getCloudConfig();
  return !!(cfg && cfg.url && cfg.anonKey);
}

// ─── Supabase client (lazy) ───────────────────────────────────────────────────

let _client = null;

function getClient() {
  if (_client) return _client;
  const cfg = getCloudConfig();
  if (!cfg || !cfg.url || !cfg.anonKey) return null;
  try {
    // Supabase is available if installed; gracefully fail if not
    const { createClient } = window.__supabase || {};
    if (createClient) {
      _client = createClient(cfg.url, cfg.anonKey);
    }
  } catch {}
  return _client;
}

export async function testCloudConfig(cfg) {
  try {
    const { createClient } = window.__supabase || {};
    if (!createClient) return { ok: false, error: 'Supabase not loaded' };
    const c = createClient(cfg.url, cfg.anonKey);
    const { error } = await c.from('farm_data').select('id').limit(1);
    return error ? { ok: false, error: error.message } : { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export async function getUser() {
  const client = getClient();
  if (!client) return null;
  try {
    const { data } = await client.auth.getUser();
    return data?.user || null;
  } catch { return null; }
}

export async function signIn(email, password) {
  const client = getClient();
  if (!client) throw new Error('Cloud not configured');
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signUp(email, password) {
  const client = getClient();
  if (!client) throw new Error('Cloud not configured');
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const client = getClient();
  if (!client) return;
  try { await client.auth.signOut(); } catch {}
}

export async function resetPassword(email) {
  const client = getClient();
  if (!client) throw new Error('Cloud not configured');
  const { error } = await client.auth.resetPasswordForEmail(email);
  if (error) throw error;
}

// ─── Data sync ────────────────────────────────────────────────────────────────

export async function pullRemote() {
  const client = getClient();
  if (!client) return null;
  try {
    const user = await getUser();
    if (!user) return null;
    const { data, error } = await client
      .from('farm_data')
      .select('payload')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(1)
      .single();
    if (error || !data) return null;
    return typeof data.payload === 'string' ? JSON.parse(data.payload) : data.payload;
  } catch { return null; }
}

export async function pushRemote(payload) {
  const client = getClient();
  if (!client) return false;
  try {
    const user = await getUser();
    if (!user) return false;
    const { error } = await client
      .from('farm_data')
      .upsert({ user_id: user.id, payload: JSON.stringify(payload), updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    return !error;
  } catch { return false; }
}
