// Helpers that find and put back records (objects with an `id`) that
// disappeared between two versions of the farm data. Used for "Undo" after a
// delete: only the deleted records come back, so anything else you did in
// the meantime stays.
const isRec = (x) => x && typeof x === 'object' && !Array.isArray(x) && x.id != null;
const isRecArray = (a) => Array.isArray(a) && a.length > 0 && a.every(isRec);

export function collectIds(v, out = new Set()) {
  if (Array.isArray(v)) v.forEach((x) => collectIds(x, out));
  else if (v && typeof v === 'object') {
    if (v.id != null) out.add(String(v.id));
    Object.keys(v).forEach((k) => collectIds(v[k], out));
  }
  return out;
}

// ids present in `prev` but not in `cur`
export function missingIds(prev, cur) {
  const a = collectIds(prev), b = collectIds(cur);
  const miss = [];
  a.forEach((id) => { if (!b.has(id)) miss.push(id); });
  return miss;
}
export function addedCount(prev, cur) {
  const a = collectIds(prev), b = collectIds(cur);
  let n = 0; b.forEach((id) => { if (!a.has(id)) n += 1; });
  return n;
}

// Put records that exist in `prev` but not in `cur` back into `cur`.
export function reinsertMissing(cur, prev) {
  if (Array.isArray(cur) && Array.isArray(prev)) {
    if (isRecArray(prev) && (isRecArray(cur) || cur.length === 0)) {
      const curIds = new Set(cur.map((r) => String(r.id)));
      const prevById = new Map(prev.map((r) => [String(r.id), r]));
      const merged = cur.map((r) => (prevById.has(String(r.id)) ? reinsertMissing(r, prevById.get(String(r.id))) : r));
      prev.forEach((r, idx) => {
        if (!curIds.has(String(r.id))) merged.splice(Math.min(idx, merged.length), 0, r);
      });
      return merged;
    }
    return cur;
  }
  if (cur && prev && typeof cur === 'object' && typeof prev === 'object' && !Array.isArray(cur) && !Array.isArray(prev)) {
    const out = { ...cur };
    Object.keys(prev).forEach((k) => {
      if (k in cur) out[k] = reinsertMissing(cur[k], prev[k]);
      else if (Array.isArray(prev[k]) && isRecArray(prev[k])) out[k] = prev[k];
    });
    return out;
  }
  return cur;
}
