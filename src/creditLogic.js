// Pure helpers for credit sales: deadline, overdue, who owes what.
// A credit sale is due `creditDays` after the sale date (default 5).
const num = (v) => Number(v) || 0;
const DAY_MS = 86400000;
export const DEFAULT_CREDIT_DAYS = 5;

const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY_MS).toISOString().slice(0, 10);
const diffDays = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);

// The credit portion fixed at the time of sale (never changes when payments come in).
export function saleOrigCredit(r) {
  const amt = num(r.amount);
  if (r.cashAmount == null && r.momoAmount == null) {
    return (r.paymentStatus === 'credit' || (r.payments || []).length > 0) ? amt : 0;
  }
  return Math.max(0, amt - num(r.cashAmount) - num(r.momoAmount));
}

export const collected = (r) => (r.payments || []).reduce((s, p) => s + num(p.amount), 0);

// -> { owed, orig, dueDate, daysOverdue, overdue, state }  state: 'paid' | 'due' | 'overdue'
export function creditInfo(r, today, creditDays = DEFAULT_CREDIT_DAYS) {
  const orig = saleOrigCredit(r);
  const isCredit = (r.paymentStatus || 'paid') === 'credit' && orig > 0;
  const owed = isCredit ? Math.max(0, orig - collected(r)) : 0;
  const dueDate = r.date ? addDays(r.date, creditDays) : null;
  const daysOverdue = owed > 0 && dueDate && today ? Math.max(0, diffDays(dueDate, today)) : 0;
  const state = owed <= 0 ? 'paid' : (daysOverdue > 0 ? 'overdue' : 'due');
  return { owed, orig, dueDate, daysOverdue, overdue: daysOverdue > 0, state, daysLeft: dueDate && today ? diffDays(today, dueDate) : null };
}

// Who owes me: one row per buyer, oldest unpaid sale first.
export function owedByBuyer(sales, today, creditDays = DEFAULT_CREDIT_DAYS, phoneOf = () => '') {
  const map = new Map();
  (sales || []).forEach((r) => {
    const info = creditInfo(r, today, creditDays);
    if (info.owed <= 0) return;
    const name = (r.buyer || '').trim() || 'Unknown buyer';
    const key = name.toLowerCase();
    if (!map.has(key)) map.set(key, { buyer: name, owed: 0, overdueAmount: 0, maxDaysOverdue: 0, oldestDate: r.date, sales: [] });
    const row = map.get(key);
    row.owed += info.owed;
    if (info.overdue) { row.overdueAmount += info.owed; row.maxDaysOverdue = Math.max(row.maxDaysOverdue, info.daysOverdue); }
    if (r.date < row.oldestDate) row.oldestDate = r.date;
    row.sales.push({ sale: r, ...info });
  });
  const rows = [...map.values()].map((row) => ({ ...row, phone: phoneOf(row.buyer) || '' }));
  rows.sort((a, b) => (b.maxDaysOverdue - a.maxDaysOverdue) || (b.owed - a.owed));
  return rows;
}

export function overdueSummary(sales, today, creditDays = DEFAULT_CREDIT_DAYS) {
  let count = 0, amount = 0, buyers = new Set(), totalOwed = 0;
  (sales || []).forEach((r) => {
    const i = creditInfo(r, today, creditDays);
    totalOwed += i.owed;
    if (i.overdue) { count += 1; amount += i.owed; buyers.add((r.buyer || '').trim().toLowerCase()); }
  });
  return { count, amount, buyerCount: buyers.size, totalOwed };
}
