import { daysBetween, todayISO } from './storage';
import { addDaysISO } from './cropHelpers';


/* ============================================================= */
/* =================== WHOLE FARM WORKSPACE ==================== */
/* ============================================================= */

export const EXPENSE_CATEGORIES = ['Labour', 'Transport', 'Utilities', 'Repairs & maintenance', 'Equipment', 'Rent', 'Other'];
export const FUEL_TYPES = ['Petrol', 'Diesel', 'Kerosene'];
export const FUEL_EQUIPMENT = ['Generator', 'Water pump', 'Vehicle', 'Tiller / cultivator', 'Motorbike', 'Other'];

export const BSF_SUBSTRATES = ['Poultry manure', 'Goat manure', 'Kitchen / vegetable scraps', 'Mixed', 'Other'];
export const BSF_USES = ['Fed fresh to poultry', 'Dried & stored', 'Sold', 'Other'];
const BSF_CYCLE_DAYS = 42; // typical egg-to-adult cycle; larvae are usually harvest-ready well before this

/** Days a batch has been running, and whether it's likely nearing
    harvest-ready — a loose guide, not a hard rule, since temperature and
    substrate change how fast larvae mature. */
export function bsfBatchStatus(batch, asOf = todayISO()) {
  if (batch.harvestDate) return { daysRunning: daysBetween(batch.startDate, batch.harvestDate), complete: true, nearingHarvest: false };
  const daysRunning = daysBetween(batch.startDate, asOf);
  return { daysRunning, complete: false, nearingHarvest: daysRunning >= 18 && daysRunning <= BSF_CYCLE_DAYS };
}

/* ---------------- Owner loans (owner-as-banker) ---------------- */

/**
 * Simple (not compound) interest, accrued daily on whatever principal is
 * still outstanding. Each repayment is applied interest-first, then
 * principal — the standard convention for a real loan — so a partial
 * repayment always clears what's owed in interest before it touches what
 * was actually borrowed.
 */
export function ownerLoanBalance(loan, repayments, asOf = todayISO()) {
  const repays = repayments
    .filter((r) => r.loanId === loan.id)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  let principal = Number(loan.principal) || 0;
  let interestAccrued = 0;
  let lastDate = loan.date;
  const rate = Number(loan.interestRatePct) || 0;

  const history = [];
  repays.forEach((r) => {
    const days = Math.max(0, daysBetween(lastDate, r.date));
    interestAccrued += principal * (rate / 100) * (days / 365);
    let remaining = Number(r.amount) || 0;
    const interestPaid = Math.min(remaining, interestAccrued);
    interestAccrued -= interestPaid;
    remaining -= interestPaid;
    const principalPaid = Math.min(remaining, principal);
    principal -= principalPaid;
    history.push({ ...r, interestPaid, principalPaid });
    lastDate = r.date;
  });

  const daysToNow = Math.max(0, daysBetween(lastDate, asOf));
  interestAccrued += principal * (rate / 100) * (daysToNow / 365);

  return {
    principalOutstanding: Math.max(0, Math.round(principal * 100) / 100),
    interestAccrued: Math.max(0, Math.round(interestAccrued * 100) / 100),
    totalOwed: Math.max(0, Math.round((principal + interestAccrued) * 100) / 100),
    repaymentHistory: history,
  };
}

/* Farm help / payroll. Payments live in the SAME `expenses` array as other
   costs (tagged with staffId + paymentKind), so they automatically flow
   through the existing cost rollups — per field, per flock, and whole-farm
   P&L — without any separate wiring. */
export const PAY_TYPES = ['Daily', 'Weekly', 'Monthly'];
const PAY_INTERVAL_DAYS = { Daily: 1, Weekly: 7, Monthly: 30 };
export const PAYMENT_METHODS = ['Cash', 'Mobile Money', 'Bank'];
export const PAYMENT_KINDS = ['Wage', 'Advance', 'Repaid in cash', 'Worked off'];

/** How a payment affects farm cost. Advances are real cash out when given;
    working an advance off isn't new cash, so it doesn't touch cost again. */
export function paymentCostImpact(kind, amount) {
  const amt = Number(amount) || 0;
  if (kind === 'Wage' || kind === 'Advance') return amt;
  if (kind === 'Repaid in cash') return -amt;
  return 0; // 'Worked off'
}

/** How a payment affects the advance balance a staff member owes the farm. */
export function paymentBalanceImpact(kind, amount) {
  const amt = Number(amount) || 0;
  if (kind === 'Advance') return amt;
  if (kind === 'Repaid in cash' || kind === 'Worked off') return -amt;
  return 0; // 'Wage'
}

export function staffBalanceOwed(expenses, staffId) {
  return (expenses || [])
    .filter((e) => e.staffId === staffId)
    .reduce((s, e) => s + (Number(e.balanceAmount) || 0), 0);
}

/** The raw amount the farmer typed in, recovered from wherever it's stored —
    'Worked off' has zero cost impact, so its value only lives in
    balanceAmount; everything else stores it (signed) in amount. */
export function paymentRawAmount(p) {
  const source = p.paymentKind === 'Worked off' ? p.balanceAmount : p.amount;
  return Math.abs(Number(source) || 0);
}

/** When this staff member's next payment is expected, based on their pay
    type and the last wage actually logged (or their start date if none yet). */
export function nextPaymentDue(staff, expenses) {
  const wages = (expenses || [])
    .filter((e) => e.staffId === staff.id && e.paymentKind === 'Wage')
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const base = wages.length ? wages[0].date : staff.startDate;
  if (!base) return null;
  const interval = PAY_INTERVAL_DAYS[staff.payType] || 7;
  return addDaysISO(base, interval);
}

/* Capital items — structures and kit that last several seasons. Tracked
   separately from running costs so a GH₵25,000 net house doesn't make the
   season it was built in look like a disaster. */
export const CAPEX_CATEGORIES = [
  'Insect net house', 'Poultry coop / house', 'Irrigation / drip system',
  'Borehole / water', 'Fencing', 'Store / shed', 'Equipment', 'Other structure',
];

/* Typical working lives, used as sensible defaults. Editable per item. */
export const CAPEX_DEFAULT_LIFE = {
  'Insect net house': 4,
  'Poultry coop / house': 10,
  'Irrigation / drip system': 5,
  'Borehole / water': 15,
  'Fencing': 8,
  'Store / shed': 15,
  'Equipment': 5,
  'Other structure': 5,
};

/**
 * Capital cost written off so far, spread evenly over the item's useful life.
 * This is what should hit a season's margin — not the whole purchase price.
 */
export function chargedToDate(item, asOf = todayISO()) {
  const amount = Number(item.amount) || 0;
  const life = Number(item.usefulLifeYears) || 1;
  const days = Math.max(0, daysBetween(item.date, asOf));
  return Math.min(amount, amount * (days / 365) / life);
}

export function bookValue(item, asOf = todayISO()) {
  return Math.max(0, (Number(item.amount) || 0) - chargedToDate(item, asOf));
}

export function annualCharge(item) {
  const life = Number(item.usefulLifeYears) || 1;
  return (Number(item.amount) || 0) / life;
}
