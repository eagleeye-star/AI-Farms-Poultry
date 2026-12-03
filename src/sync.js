/**
 * sync.js — Cloud sync (Supabase).
 *
 * Contract expected by App.jsx (do not change shapes without updating it):
 *   getCloudConfig()        -> ALWAYS an object: { url, key, source: 'env'|'device'|'none' }
 *   saveCloudConfig({url,key}) / clearCloudConfig() / isCloudConfigured()
 *   testCloudConfig(url, key) -> resolves, or THROWS an Error with a readable message
 *   getUser()               -> SYNCHRONOUS (used as a useState initialiser): user object or null
 *   signIn / signUp         -> session ({ user, ... }); signUp returns null if email confirmation is pending
 *   signOut(), resetPassword(email)
 *   pullRemote()            -> { state, updatedAt } or null; THROWS on failure
 *   pushRemote(state)       -> ISO timestamp that was written; THROWS on failure
 *   Errors that mean "not signed in" must contain the text "sign in" (App.jsx signs the user out on it).
 *
 * Table (Supabase):  farm_state ( user_id uuid primary key, state jsonb, updated_at timestamptz )
 * with row-level security so each user only sees their own row.
 */

import { createClient } from '@supabase/supabase-js';

const DEVICE_KEY = 'ai_farms_cloud_config';
const AUTH_STORAGE_KEY = 'aifarms-auth';
const TABLE = 'farm_state';

const ENV_URL = import.meta.env?.VITE_SUPABASE_URL || '';
const ENV_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';

// ─── Config ──────────────────────────────────────────────────────────────────

export function getCloudConfig() {
  if (ENV_URL && ENV_KEY) return { url: ENV_URL, key: ENV_KEY, source: 'env' };
  try {
    const raw = localStorage.getItem(DEVICE_KEY);
    if (raw) {
      const c = JSON.parse(raw);
      // Accept the key under either name (an earlier build saved it as "anonKey").
      const key = c.key || c.anonKey;
      if (c.url && key) return { url: c.url, key, source: 'device' };
    }
  } catch { /* fall through */ }
  return { url: '', key: '', source: 'none' };
}

export function saveCloudConfig({ url, key }) {
  localStorage.setItem(DEVICE_KEY, JSON.stringify({ url: url.trim(), key: key.trim() }));
  _client = null; // force a fresh client on the new project
}

export function clearCloudConfig() {
  try { localStorage.removeItem(DEVICE_KEY); } catch { /* ignore */ }
  _client = null;
}

export function isCloudConfigured() {
  const c = getCloudConfig();
  return Boolean(c.url && c.key);
}

// ─── Client (lazy) ───────────────────────────────────────────────────────────

let _client = null;

function makeClient(url, key) {
  return createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_STORAGE_KEY },
  });
}

function getClient() {
  if (_client) return _client;
  const c = getCloudConfig();
  if (!c.url || !c.key) return null;
  _client = makeClient(c.url, c.key);
  return _client;
}

function requireClient() {
  const c = getClient();
  if (!c) throw new Error('Cloud sync is not set up on this device.');
  return c;
}

export async function testCloudConfig(url, key) {
  url = (url || '').trim();
  key = (key || '').trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('Project URL must start with https://');
  if (!key) throw new Error('Paste the anon public key.');
  const c = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  // Any request proves the URL + key are valid. RLS may return zero rows while
  // signed out — that is fine. Only a missing table or a bad key is a failure.
  const { error } = await c.from(TABLE).select('user_id').limit(1);
  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      throw new Error(`Connected, but the "${TABLE}" table was not found in this project.`);
    }
    if (/invalid api key|jwt/i.test(error.message || '')) {
      throw new Error('That key was rejected — use the anon public key.');
    }
    throw new Error(error.message || 'Could not connect.');
  }
}

// ─── Auth ────────────────────────────────────────────────────────────────────

/** Synchronous: reads the session supabase-js persisted in localStorage. */
export function getUser() {
  if (!isCloudConfigured()) return null;
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s?.user || null;
  } catch { return null; }
}

export async function signIn(email, password) {
  const { data, error } = await requireClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

export async function signUp(email, password) {
  const { data, error } = await requireClient().auth.signUp({ email, password });
  if (error) throw error;
  return data.session || null;
}

export async function signOut() {
  const c = getClient();
  if (!c) return;
  try { await c.auth.signOut(); } catch { /* ignore */ }
  try { localStorage.removeItem(AUTH_STORAGE_KEY); } catch { /* ignore */ }
}

export async function resetPassword(email) {
  const { error } = await requireClient().auth.resetPasswordForEmail(email);
  if (error) throw error;
}

async function requireSessionUser() {
  const c = requireClient();
  const { data, error } = await c.auth.getSession();
  if (error || !data?.session?.user) throw new Error('Session expired — please sign in again.');
  return { c, user: data.session.user };
}

// ─── Data ────────────────────────────────────────────────────────────────────

export async function pullRemote() {
  const { c, user } = await requireSessionUser();
  const { data, error } = await c
    .from(TABLE)
    .select('state, updated_at')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw new Error(error.message || 'Could not read from cloud');
  if (!data || !data.state) return null;
  const state = typeof data.state === 'string' ? JSON.parse(data.state) : data.state;
  return { state, updatedAt: data.updated_at || state.updatedAt };
}

export async function pushRemote(state) {
  const { c, user } = await requireSessionUser();
  const at = new Date().toISOString();
  const { error } = await c
    .from(TABLE)
    .upsert({ user_id: user.id, state, updated_at: at }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message || 'Could not save to cloud');
  return at;
}
