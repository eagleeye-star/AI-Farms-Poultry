// Record-level three-way merge for cloud sync.
//
// Before: whichever device saved last replaced the whole farm, so edits made
// on the phone and the laptop between two syncs overwrote each other.
// Now: records (anything with an `id`, inside any list) are compared one by
// one against a small "fingerprint" of the last synced copy:
//   - added on either side           -> kept
//   - changed on only one side       -> that change wins
//   - deleted on one side, untouched on the other -> deleted
//   - deleted on one side, edited on the other     -> kept (edit wins)
//   - the SAME record edited on both sides         -> the newer copy wins
const isRec = (x) => x && typeof x === 'object' && !Array.isArray(x) && x.id != null;
const isRecList = (a) => Array.isArray(a) && a.every(isRec);

function stable(v) {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}
export function hash(v) {
  const str = stable(v);
  let h = 0x811c9dc5, h2 = 5381;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h ^= c; h = Math.imul(h, 0x01000193) >>> 0;
    h2 = ((h2 << 5) + h2 + c) >>> 0;
  }
  return h.toString(36) + h2.toString(36) + str.length.toString(36);
}

// Small summary of a state: one short hash per record, one per other value.
export function fingerprint(v) {
  if (Array.isArray(v) && v.length > 0 && isRecList(v)) {
    const ids = {};
    v.forEach((r) => { ids[String(r.id)] = hash(r); });
    return { t: 'a', ids };
  }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const k = {};
    Object.keys(v).forEach((key) => { k[key] = fingerprint(v[key]); });
    return { t: 'o', k };
  }
  return { t: 'v', h: hash(v) };
}

function pickByTime(l, r, pref) { return pref === 'local' ? l : r; }

// Same record edited on both devices. The newer copy wins, EXCEPT that
// part-payments logged on either device are all kept (two phones can each
// record a payment on the same credit sale and neither may vanish).
function mergeConflict(l, r, pref) {
  const win = pickByTime(l, r, pref);
  const lp = Array.isArray(l.payments) ? l.payments : null;
  const rp = Array.isArray(r.payments) ? r.payments : null;
  if (!lp || !rp || !isRecList(lp.length ? lp : [{ id: 0 }]) || !isRecList(rp.length ? rp : [{ id: 0 }])) return win;
  const seen = new Set();
  const payments = [];
  [...lp, ...rp].forEach((p) => { const k = String(p.id); if (!seen.has(k)) { seen.add(k); payments.push(p); } });
  if (payments.length === (win.payments || []).length) return win;
  const out = { ...win, payments };
  // if the combined payments now clear the credit, the sale is settled
  const amt = Number(out.amount) || 0;
  const orig = (out.cashAmount == null && out.momoAmount == null)
    ? amt : Math.max(0, amt - (Number(out.cashAmount) || 0) - (Number(out.momoAmount) || 0));
  const paid = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  if (out.paymentStatus === 'credit' && orig > 0 && paid >= orig) out.paymentStatus = 'paid';
  return out;
}

function mergeRecs(L, R, B, pref) {
  const baseIds = B && B.t === 'a' ? B.ids : {};
  const hasBase = !!(B && (B.t === 'a' || (B.t === 'v')));
  const rById = new Map(R.map((r) => [String(r.id), r]));
  const lById = new Map(L.map((r) => [String(r.id), r]));
  const out = [];
  L.forEach((l) => {
    const id = String(l.id), r = rById.get(id), hb = baseIds[id];
    if (r === undefined) {
      // only local has it
      if (hasBase && hb !== undefined && hash(l) === hb) return; // remote deleted it, we never touched it
      out.push(l); return;
    }
    const hl = hash(l), hr = hash(r);
    if (hl === hr) { out.push(l); return; }
    if (hb !== undefined) {
      if (hl === hb) { out.push(r); return; }
      if (hr === hb) { out.push(l); return; }
    }
    out.push(mergeConflict(l, r, pref));
  });
  R.forEach((r) => {
    const id = String(r.id);
    if (lById.has(id)) return;
    const hb = baseIds[id];
    if (hasBase && hb !== undefined && hash(r) === hb) return; // we deleted it, remote never touched it
    out.push(r);
  });
  return out;
}

export function mergeValue(L, R, B, pref) {
  if (Array.isArray(L) && Array.isArray(R) && isRecList(L) && isRecList(R) && (L.length > 0 || R.length > 0)) {
    return mergeRecs(L, R, B, pref);
  }
  if (L && R && typeof L === 'object' && typeof R === 'object' && !Array.isArray(L) && !Array.isArray(R)) {
    const out = {};
    const keys = new Set([...Object.keys(L), ...Object.keys(R)]);
    keys.forEach((k) => {
      if (!(k in R)) out[k] = L[k];
      else if (!(k in L)) out[k] = R[k];
      else out[k] = mergeValue(L[k], R[k], B && B.t === 'o' ? B.k[k] : undefined, pref);
    });
    return out;
  }
  const hl = hash(L), hr = hash(R);
  if (hl === hr) return L;
  const hb = B && B.t === 'v' ? B.h : undefined;
  if (hb !== undefined) {
    if (hl === hb) return R;
    if (hr === hb) return L;
  }
  return pickByTime(L, R, pref);
}

// local / remote: full farm objects. base: fingerprint of the last synced copy (or null).
export function mergeFarm(local, remote, base) {
  const lt = local && local.updatedAt ? Date.parse(local.updatedAt) : 0;
  const rt = remote && remote.updatedAt ? Date.parse(remote.updatedAt) : 0;
  const pref = lt >= rt ? 'local' : 'remote';
  const merged = mergeValue(local, remote, base || undefined, pref);
  merged.updatedAt = new Date().toISOString();
  if (local.schemaVersion != null || remote.schemaVersion != null) {
    merged.schemaVersion = Math.max(Number(local.schemaVersion) || 0, Number(remote.schemaVersion) || 0);
  }
  return merged;
}

const key = (profileId) => `aifarms_syncbase_${profileId || 'default'}`;
export function loadSyncBase(profileId) {
  try { return JSON.parse(localStorage.getItem(key(profileId)) || 'null'); } catch { return null; }
}
// l = the local copy's updatedAt right after this sync, r = the cloud copy's updatedAt.
export function saveSyncBase(profileId, l, r, state) {
  try { localStorage.setItem(key(profileId), JSON.stringify({ l, r, fp: fingerprint(state) })); } catch { /* not fatal */ }
}
