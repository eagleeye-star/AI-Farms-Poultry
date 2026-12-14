import React, { useState, useEffect, useRef, useMemo } from 'react';
import { getUser, isCloudConfigured, pullRemote, pushRemote, signOut } from './sync';
import { hasSnapshotToday, saveSnapshot } from './backupStore';
import { missingIds, addedCount, reinsertMissing } from './recordDiff';
import { shrinkStoredPhotos } from './photoUtil';
import { buildFarmEggLedger, deliveredWithoutSale, DEFAULT_MAX_EGG_AGE } from './eggStock';
import { overdueSummary, DEFAULT_CREDIT_DAYS } from './creditLogic';
import { EggAlerts } from './modules/eggAlerts';
import { addDashboardEggOrder, deliverEggOrder, ensureEggCustomer } from './eggMarketLogic';
import { loadSyncBase, mergeFarm, fingerprint, saveSyncBase } from './syncMerge';
import './App.css';
import { CRATE_SIZE, EggStockContext, FEED_STANDARD, LAY_DROP_ALERT_PTS, LAY_DROP_MIN_BASELINE, NEARLY_FULL_CHARS, SCHEMA_VERSION, STANDARDS, dataRichness, daysBetween, feedPhaseForWeek, fieldSoilDefaults, fmtDate, getActiveProfile, isFromNewerSchema, loadData, migrate, num, polWeek, saveData, setActiveProfileId, standardWeightForWeek, todayISO } from './modules/storage';
import { DayRing, GlobalSearch, NotificationBell, ThemeContext, ToastConfirmProvider, useNotifications, useTheme, useToastConfirm } from './modules/common';
import { ProfileGate } from './modules/profileGate';
import { addDaysISO, harvestRev, medCourseStatus, newId } from './modules/cropHelpers';
import { LITTER_CHANGE_DAYS, VAX_TEMPLATES, firstEggDate, hylineLayStandardForWeek, layPeakSoFar, weightedLayPct } from './modules/eggLedger';
import { chargedToDate } from './modules/financeHelpers';
import { CloudSetupScreen, InstallPrompt } from './modules/installCloud';
import { AuthScreen, ReminderForm, RemindersTab, SyncBar } from './modules/remindersSync';
import { AdvisorPanel, runAdvisor } from './modules/advisor';
import { BuyerPhonebook, DrugStockPanel, PettyCostPanel, RevenueGoalTracker } from './modules/panels';
import { DailyTasksPanel, WeeklySummaryPanel } from './modules/dailyWeekly';
import { DashboardTab } from './modules/dashboard';
import { FeedForm, FeedTab, LogForm, LogTab } from './modules/dailyLog';
import { FeedMixTab, LitterForm, LitterTab } from './modules/litterFeed';
import { GrowthTab, HealthTab, LayingEggsTab, MedForm, VaxForm, WeightForm } from './modules/health';
import { AutoBackupsModal, BuyerAdvancesTab, SaleForm, SalesTab } from './modules/sales';
import { BroodingTab } from './modules/brooding';
import { FarmProfileForm, FlockForm } from './modules/harvest';
import { LayerPlanCard } from './modules/layerPlan';
import { diseaseForKey, reminderItems, vaccineTemplate } from './layerProgramme';
import { PepperWorkspace } from './modules/pepperWorkspace';
import { GoatWorkspace } from './modules/goats';
import { FarmWorkspace, FarmsWorkspace } from './modules/farms';
import { InvoiceModal } from './modules/exportCenter';

// Heavy screens load only when opened, so the app starts faster.
const FinancialsModule = React.lazy(() => import('./FinancialsModule'));
const EggMarketModule = React.lazy(() => import('./EggMarketModule'));
const EggStockModule = React.lazy(() => import('./EggStockModule'));

// If one screen ever crashes, show what happened instead of a blank page.
class AppErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (!this.state.err) return this.props.children;
    const msg = String((this.state.err && (this.state.err.stack || this.state.err.message)) || this.state.err).slice(0, 1500);
    return (
      <div style={{ padding: 20, color: '#F0E6D0', background: '#16120C', minHeight: '100vh', fontFamily: 'sans-serif' }}>
        <h2 style={{ color: '#D4A537' }}>Something went wrong on this screen</h2>
        <p style={{ fontSize: 14 }}>Your data is safe. Nothing was deleted. Reload to try again, and send this message so it can be fixed.</p>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11, background: '#26211A', padding: 10, borderRadius: 8 }}>{msg}</pre>
        <button style={{ padding: '10px 16px', borderRadius: 8, border: 'none', background: '#D4A537', fontWeight: 700 }} onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}

export default function AppRoot() {
  const [activeProfile, setActiveProfile] = useState(getActiveProfile);
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('aifarms_theme') || 'dark'; } catch { return 'dark'; }
  });
  const toggleTheme = () => setTheme((t) => {
    const next = t === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('aifarms_theme', next); } catch {}
    return next;
  });
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  if (!activeProfile) {
    return (
      <ThemeContext.Provider value={{ theme, toggleTheme }}>
        <ProfileGate onUnlocked={(profile) => setActiveProfile(profile)} />
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <ToastConfirmProvider>
        <AppErrorBoundary>
        <AppInner
          profileId={activeProfile.id}
          profileName={activeProfile.name}
          farmName={activeProfile.farmName}
          onSwitchProfile={() => {
            setActiveProfileId(null);
            setActiveProfile(null);
          }}
        />
        </AppErrorBoundary>
      </ToastConfirmProvider>
    </ThemeContext.Provider>
  );
}

function AppInner({ profileId, profileName, farmName, onSwitchProfile }) {
  const { showToast, askConfirm } = useToastConfirm();
  const [data, setData] = useState(() => loadData(profileId));
  const [saveIssue, setSaveIssue] = useState(null); // null | 'failed' | 'nearly-full'
  const [showAutoBackups, setShowAutoBackups] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const prevDataRef = useRef(data);
  const skipUndoRef = useRef(false);
  const lastSnapDateRef = useRef('');
  // Data that arrives from the cloud or a restore must not trigger the delete "Undo".
  const setDataExternal = (d) => { skipUndoRef.current = true; setData(d); };
  const [workspace, setWorkspace] = useState('poultry');
  const [tab, setTab] = useState('dashboard');
  const [modal, setModal] = useState(null); // 'log' | 'feed' | 'med' | 'vax' | 'flock' | 'sale' | 'reminder' | null
  const [editingLog, setEditingLog] = useState(null); // the Daily Log entry being edited, if any
  const [invoicePrefill, setInvoicePrefill] = useState(null); // opens InvoiceModal when set
  const [showCompletedFlocks, setShowCompletedFlocks] = useState(false);
  const [editingLitter, setEditingLitter] = useState(null); // the litter record being edited, if any
  const [editingFeed, setEditingFeed] = useState(null); // the feed purchase record being edited, if any
  const [activeFlockId, setActiveFlockId] = useState(data.flocks[0].id);
  const restoreInputRef = useRef(null);
  const [sync, setSync] = useState({ status: 'idle', message: '', lastSync: null });
  const [user, setUser] = useState(getUser);
  const [cloudReady, setCloudReady] = useState(isCloudConfigured);
  const [showCloudSetup, setShowCloudSetup] = useState(false);
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [showBuyerBook, setShowBuyerBook] = useState(false);
  const [showDrugStock, setShowDrugStock] = useState(false);
  const [showGoalTracker, setShowGoalTracker] = useState(false);
  const [showDailyTasks, setShowDailyTasks] = useState(false);
  const [showPettyCosts, setShowPettyCosts] = useState(false);
  const [showWeeklySummary, setShowWeeklySummary] = useState(false);
  const [showAdvisor, setShowAdvisor] = useState(false);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    // Kept synchronous and un-debounced on purpose: this app's core promise
    // (see the auto-sync safety net) is not losing farm data, and a debounce
    // window is exactly where an edit could vanish if the tab closes before
    // it fires. Only real gap was the missing guard against Safari private
    // mode / storage quota throwing here.
    saveData(profileId, data);
  }, [data, profileId]);

  // Tell the person when saving to this device fails or is nearly full.
  useEffect(() => {
    function onSave(e) {
      const d = e.detail || {};
      if (d.ok === false) setSaveIssue('failed');
      else if (d.chars > NEARLY_FULL_CHARS) setSaveIssue('nearly-full');
      else setSaveIssue(null);
    }
    window.addEventListener('aifarms:save', onSave);
    return () => window.removeEventListener('aifarms:save', onSave);
  }, []);

  // One automatic backup per day, kept on this device (newest 7).
  useEffect(() => {
    const t = setTimeout(async () => {
      const today = todayISO();
      if (lastSnapDateRef.current === today) return;
      if (await hasSnapshotToday(profileId || 'default')) { lastSnapDateRef.current = today; return; }
      try { await saveSnapshot(profileId || 'default', data, 'daily'); lastSnapDateRef.current = today; } catch { /* storage unavailable */ }
    }, 4000);
    return () => clearTimeout(t);
  }, [data, profileId]);

  // Deleting anything shows an Undo for a few seconds.
  useEffect(() => {
    const prev = prevDataRef.current;
    prevDataRef.current = data;
    if (prev === data) return;
    if (skipUndoRef.current) { skipUndoRef.current = false; return; }
    const gone = missingIds(prev, data).length;
    if (gone > 0 && gone <= 40 && addedCount(prev, data) === 0) {
      showToast(gone === 1 ? 'Item deleted.' : `${gone} items deleted.`, 'default', {
        label: 'Undo',
        onClick: () => { skipUndoRef.current = true; setData((cur) => touch(reinsertMissing(cur, prev))); },
      });
    }
  }, [data]);

  async function shrinkPhotos() {
    setPhotoBusy(true);
    try {
      const out = await shrinkStoredPhotos(data);
      if (out.count > 0) {
        skipUndoRef.current = true;
        setData(touch(out.data));
        showToast(`Shrunk ${out.count} photo(s), freed about ${num((out.savedChars * 2) / 1048576, 1)} MB.`, 'green');
      } else {
        showToast('No large photos to shrink.', 'default');
      }
    } finally { setPhotoBusy(false); }
  }

  // Migration removed — was causing data loss on refresh across all devices.

  const activeFlock = data.flocks.find((f) => f.id === activeFlockId) || data.flocks[0];
  const flockStandard = STANDARDS[activeFlock.standardKey] || FEED_STANDARD;
  // A farm's own birds can consistently start laying earlier or later than
  // the generic breed-standard week — once you've seen that a few times,
  // your own figure (set per flock) is worth more than the textbook one.
  const POL_WEEK = activeFlock.polWeekOverride || polWeek(flockStandard);

  const dailyLog = useMemo(
    () => data.dailyLog.filter((r) => r.flockId === activeFlock.id).sort((a, b) => new Date(a.date) - new Date(b.date)),
    [data.dailyLog, activeFlock.id]
  );
  const feed = useMemo(
    () => data.feed.filter((r) => r.flockId === activeFlock.id).sort((a, b) => new Date(a.date) - new Date(b.date)),
    [data.feed, activeFlock.id]
  );
  const meds = useMemo(
    () => data.meds.filter((r) => r.flockId === activeFlock.id).sort((a, b) => new Date(b.date) - new Date(a.date)),
    [data.meds, activeFlock.id]
  );
  const vax = useMemo(
    () => data.vax.filter((r) => r.flockId === activeFlock.id).sort((a, b) => new Date(a.date) - new Date(b.date)),
    [data.vax, activeFlock.id]
  );
  const weightSamples = useMemo(
    () => (data.weightSamples || []).filter((r) => r.flockId === activeFlock.id).sort((a, b) => new Date(a.date) - new Date(b.date)),
    [data.weightSamples, activeFlock.id]
  );
  const sales = useMemo(
    () => (data.sales || []).filter((r) => r.flockId === activeFlock.id).sort((a, b) => new Date(a.date) - new Date(b.date)),
    [data.sales, activeFlock.id]
  );
  const litter = useMemo(
    () => (data.litter || []).filter((r) => r.flockId === activeFlock.id).sort((a, b) => new Date(a.date) - new Date(b.date)),
    [data.litter, activeFlock.id]
  );

  const latest = dailyLog[dailyLog.length - 1];
  const currentBirds = latest ? latest.closing : activeFlock.initialBirds;
  const totalMortality = dailyLog.reduce((s, r) => s + (Number(r.mortality) || 0), 0);
  const survivalRate = activeFlock.initialBirds
    ? (currentBirds / activeFlock.initialBirds) * 100
    : null;
  const totalFeed = dailyLog.reduce((s, r) => s + (Number(r.feedGiven) || 0), 0);
  const dayNumber = daysBetween(activeFlock.startDate, todayISO()) + 1;
  const weekNumber = Math.ceil(dayNumber / 7);
  const daysSinceLastEntry = latest ? daysBetween(latest.date, todayISO()) : null;
  const isStale = daysSinceLastEntry !== null && daysSinceLastEntry > 3;

  /* Feed balance as a real running ledger, not a number frozen on each
     record at entry time. It merges every purchase/adjustment with every
     day's "feed given" from the Daily Log, in date order, and carries a
     cumulative total — so entering a purchase always moves stock up, and
     logging the day's usage always moves it down, however the entries were
     typed in. */
  const feedLedger = useMemo(() => {
    const events = [
      ...feed.map((r) => ({
        date: r.date,
        delta: (Number(r.purchased) || 0) - (Number(r.used) || 0) + (Number(r.adjustment) || 0),
        kind: 'purchase', ref: r,
      })),
      ...dailyLog.filter((r) => r.feedGiven != null && r.feedGiven !== '').map((r) => ({
        date: r.date,
        delta: -(Number(r.feedGiven) || 0),
        kind: 'usage', ref: r,
      })),
    ].sort((a, b) => {
      const dateDiff = new Date(a.date) - new Date(b.date);
      if (dateDiff !== 0) return dateDiff;
      if (a.kind === b.kind) return 0; // same date, same kind — order doesn't affect the running total
      return a.kind === 'purchase' ? -1 : 1; // a same-day purchase should still land before that day's usage
    });

    let running = 0;
    return events.map((e) => { running += e.delta; return { ...e, balance: running }; });
  }, [feed, dailyLog]);

  const feedBalance = feedLedger.length ? feedLedger[feedLedger.length - 1].balance : (feed.length || dailyLog.length ? 0 : null);
  const totalFeedCost = feed.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const feedCostPerBird = currentBirds ? totalFeedCost / currentBirds : null;

  const totalEggs = dailyLog.reduce((s, r) => s + (Number(r.eggs) || 0), 0);
  const totalCracked = dailyLog.reduce((s, r) => s + (Number(r.eggsCracked) || 0), 0);
  // Raw egg counts (not the %) for the crates-today/this-week dashboard
  // cards — Ghana packs eggs 30 to a crate, so this is what a farmer
  // actually walks out to the market with.
  const eggsToday = dailyLog.filter((r) => r.date === todayISO()).reduce((s, r) => s + (Number(r.eggs) || 0), 0);
  const eggsThisWeek = dailyLog.filter((r) => r.date >= addDaysISO(todayISO(), -6)).reduce((s, r) => s + (Number(r.eggs) || 0), 0);
  const henDayPct = latest && latest.closing
    ? ((Number(latest.eggs) || 0) / latest.closing) * 100
    : null;
  const weeksToPOL = POL_WEEK - weekNumber;
  // Once real eggs are on record, the feed recommendation should follow
  // what's actually happening, not a generic breed-standard week that may
  // not match this flock — some lines and conditions start laying earlier
  // (or later) than the textbook figure, and the app shouldn't keep
  // recommending Grower feed to a flock that's already laying.
  const standardFeedPhase = feedPhaseForWeek(weekNumber, flockStandard);
  const layerPhaseName = (flockStandard.find((r) => (r.feedType || '').toLowerCase().includes('layer')) || {}).feedType;
  const currentFeedPhase = (activeFlock.type === 'layer' && totalEggs > 0 && layerPhaseName)
    ? layerPhaseName
    : standardFeedPhase;
  const standardWeight = standardWeightForWeek(weekNumber, flockStandard);
  const latestSample = weightSamples[weightSamples.length - 1];

  /* ---- Laying rate, egg cash flow, and egg stock (layer flocks) ---- */
  const actualFirstEggDate = useMemo(() => firstEggDate(dailyLog), [dailyLog]);
  const layPeak = useMemo(() => layPeakSoFar(dailyLog), [dailyLog]);
  const daysSinceFirstEgg = actualFirstEggDate ? daysBetween(actualFirstEggDate, todayISO()) : null;
  const weeklyLayPct = weightedLayPct(dailyLog, addDaysISO(todayISO(), -6), todayISO());
  const monthlyLayPct = weightedLayPct(dailyLog, addDaysISO(todayISO(), -29), todayISO());
  const standardLayPct = hylineLayStandardForWeek(weekNumber);

  // Stock is farm-wide: every layer flock's eggs, every egg sale (whichever
  // flock was selected when it was saved), and orders marked Delivered.
  const eggSettings = (data.eggMarket && data.eggMarket.settings) || {};
  const eggMaxAge = Number(eggSettings.maxEggAgeDays) > 0 ? Number(eggSettings.maxEggAgeDays) : DEFAULT_MAX_EGG_AGE;
  const creditDays = Number(eggSettings.creditDueDays) > 0 ? Number(eggSettings.creditDueDays) : DEFAULT_CREDIT_DAYS;
  const todayStr = todayISO();
  const farmEgg = useMemo(
    () => buildFarmEggLedger({ flocks: data.flocks, dailyLog: data.dailyLog, sales: data.sales, eggOutflows: data.eggOutflows, eggCounts: data.eggCounts, eggMarket: data.eggMarket }, CRATE_SIZE, { today: todayStr, maxAge: eggMaxAge }),
    [data.flocks, data.dailyLog, data.sales, data.eggOutflows, data.eggCounts, data.eggMarket, todayStr, eggMaxAge]
  );
  const buyerNames = useMemo(() => {
    const seen = new Map();
    ((data.eggMarket && data.eggMarket.customers) || []).forEach((c) => { const n = (c.name || '').trim(); if (n) seen.set(n.toLowerCase(), n); });
    (data.sales || []).forEach((s) => { const n = (s.buyer || '').trim(); if (n && !seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n); });
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
  }, [data.eggMarket, data.sales]);
  const eggStockCtx = useMemo(() => ({ stock: farmEgg.stock, sales: data.sales || [], customers: buyerNames, creditDays }), [farmEgg.stock, data.sales, buyerNames, creditDays]);
  const eggAlertsNode = (
    <EggAlerts
      aging={farmEgg.aging}
      overdue={overdueSummary(data.sales || [], todayStr, creditDays)}
      unsoldCount={deliveredWithoutSale({ sales: data.sales, eggMarket: data.eggMarket }, CRATE_SIZE).length}
      crateSize={CRATE_SIZE}
      onOpen={() => { setWorkspace('egg_stock'); setModal(null); }}
    />
  );
  const eggLedger = farmEgg.ledger;
  const eggsInStock = farmEgg.stock;
  // Birds currently in lay across all active layer flocks (feeds Egg Market).
  const layerBirdCount = useMemo(() => {
    let total = 0;
    (data.flocks || []).filter((f) => f.type === 'layer' && f.status !== 'completed').forEach((f) => {
      const rows = (data.dailyLog || []).filter((r) => r.flockId === f.id).sort((a, b) => new Date(a.date) - new Date(b.date));
      const last = rows[rows.length - 1];
      total += last && last.closing != null && last.closing !== '' ? (Number(last.closing) || 0) : (Number(f.initialBirds) || 0);
    });
    return total;
  }, [data.flocks, data.dailyLog]);

  const eggSales = sales.filter((s) => s.item === 'Eggs (crates)' || s.item === 'Eggs (pieces)');
  const eggRevenue = eggSales.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const eggsSoldPieces = eggSales.reduce((s, r) => s + ((r.item === 'Eggs (crates)' ? (Number(r.quantity) || 0) * CRATE_SIZE : (Number(r.quantity) || 0))), 0);
  const avgEggPrice = eggsSoldPieces ? eggRevenue / eggsSoldPieces : null;
  const eggRevenueToday = eggSales.filter((r) => r.date === todayISO()).reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const eggRevenueWeek = eggSales.filter((r) => r.date >= addDaysISO(todayISO(), -6)).reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const eggRevenueMonth = eggSales.filter((r) => r.date >= addDaysISO(todayISO(), -29)).reduce((s, r) => s + (Number(r.amount) || 0), 0);

  const costPerEgg = totalEggs ? totalFeedCost / totalEggs : null;
  const eggMarginPerEgg = costPerEgg != null && avgEggPrice != null ? avgEggPrice - costPerEgg : null;
  const crackedValueLost = avgEggPrice != null ? totalCracked * avgEggPrice : null;

  // A meaningful week-over-week fall, once the rate has actually established
  // itself past the noisy early ramp-up — not during it.
  const layPrevWeekPct = weightedLayPct(dailyLog, addDaysISO(todayISO(), -13), addDaysISO(todayISO(), -7));
  const layDropAlert = (
    daysSinceFirstEgg != null && daysSinceFirstEgg >= 21 &&
    layPrevWeekPct != null && layPrevWeekPct >= LAY_DROP_MIN_BASELINE &&
    weeklyLayPct != null && (layPrevWeekPct - weeklyLayPct) >= LAY_DROP_ALERT_PTS
  );

  // The app's own feed-phase recommendation now follows real eggs, not the
  // breed-standard week — but that doesn't mean the trough has actually
  // been switched to Layer feed yet. Nudge for the first couple of weeks
  // after laying starts, when it matters most (shell calcium) and is most
  // likely to still be genuinely unresolved.
  const growerLayerMismatch = activeFlock.type === 'layer'
    && daysSinceFirstEgg != null && daysSinceFirstEgg <= 14;

  const layTrendData = useMemo(() => dailyLog.map((r) => {
    const wk = Math.ceil((daysBetween(activeFlock.startDate, r.date) + 1) / 7);
    return {
      date: fmtDate(r.date).slice(0, 6),
      actual: r.closing ? Math.round(((Number(r.eggs) || 0) / r.closing) * 1000) / 10 : null,
      standard: hylineLayStandardForWeek(wk),
      eggs: Number(r.eggs) || 0,
    };
  }), [dailyLog, activeFlock.startDate]);

  // Feed conversion ratio — meaningful for broilers: kg feed per kg liveweight to date.
  const fcr = (activeFlock.type === 'broiler' && latestSample && latestSample.avgWeightG && currentBirds && totalFeed)
    ? totalFeed / (currentBirds * (latestSample.avgWeightG / 1000))
    : null;
  const fcrTarget = activeFlock.type === 'broiler' ? 1.6 : null;

  // Sales & simple profit for this flock.
  const totalRevenue = sales.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const litterCost = litter.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  // Coops and other structures charged over their working life, plus running
  // expenses booked against this flock in the Whole Farm view.
  const flockExpenses = (data.expenses || []).filter(
    (e) => e.scope === 'poultry' && (e.target === activeFlock.id || e.target === 'shared')
  );
  const coopCharge = flockExpenses.filter((e) => e.capital).reduce((s, e) => s + chargedToDate(e), 0);
  const coopInvested = flockExpenses.filter((e) => e.capital).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const flockRunning = flockExpenses.filter((e) => !e.capital).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  // Petty / running costs logged in the Petty Costs panel for 'poultry'
  const flockPettyCost = (data.pettyCosts || []).filter((c) => c.farm === 'poultry').reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const flockCost = totalFeedCost + litterCost + coopCharge + flockRunning + flockPettyCost + (Number(activeFlock.setupCost) || 0);
  const flockMargin = totalRevenue - flockCost;

  // Feed run-out projection: average daily use over the last 7 logged days.
  const recentLog = dailyLog.slice(-7);
  const avgDailyFeed = recentLog.length
    ? recentLog.reduce((s, r) => s + (Number(r.feedGiven) || 0), 0) / recentLog.length
    : null;
  const feedDaysLeft = (feedBalance != null && avgDailyFeed > 0)
    ? Math.floor(feedBalance / avgDailyFeed)
    : null;

  // Litter: how long since the house was last laid or fully changed.
  const lastChange = [...litter].reverse().find((r) => r.action === 'Laid fresh' || r.action === 'Full change');
  const daysSinceLitterChange = lastChange ? daysBetween(lastChange.date, todayISO()) : null;
  const litterCondition = litter.length ? litter[litter.length - 1].condition : null;
  const litterDue = daysSinceLitterChange != null && daysSinceLitterChange >= LITTER_CHANGE_DAYS;
  // Manure banked from cleared litter — the reason the poultry exists.
  const manureHarvested = litter
    .filter((r) => r.action === 'Removed to field')
    .reduce((s, r) => s + (Number(r.quantity) || 0), 0);

  const mortalityByCause = useMemo(() => {
    const m = {};
    dailyLog.forEach((r) => {
      if (Number(r.mortality) > 0 && r.mortalityCause) {
        m[r.mortalityCause] = (m[r.mortalityCause] || 0) + Number(r.mortality);
      }
    });
    return m;
  }, [dailyLog]);

  const growthChartData = useMemo(() => {
    const sampleByWeek = {};
    weightSamples.forEach((s) => {
      const wk = Math.ceil((daysBetween(activeFlock.startDate, s.date) + 1) / 7);
      sampleByWeek[wk] = s.avgWeightG;
    });
    return flockStandard.filter((r) => r.week <= Math.max(weekNumber, POL_WEEK)).map((r) => ({
      week: `W${r.week}`,
      standard: r.estWeightG,
      actual: sampleByWeek[r.week] ?? null,
    }));
  }, [weightSamples, weekNumber, activeFlock.startDate, flockStandard, POL_WEEK]);

  // vaccine status: latest occurrence of each vaccine family + its next-due date
  /* Every scheduled shot, with how many days until it's due. `status` is
     what the farmer confirms: 'planned' until they say otherwise, then
     'done' or 'skipped'. Entries logged manually count as done. */
  const vaxSchedule = useMemo(() => vax.map((v) => {
    const status = v.status || (v.planned ? 'planned' : 'done');
    const dueDate = v.dueDate || v.date;
    return { ...v, status, dueDate, daysLeft: dueDate ? daysBetween(todayISO(), dueDate) : null };
  }), [vax]);

  const vaxPending = useMemo(
    () => vaxSchedule.filter((v) => v.status === 'planned'),
    [vaxSchedule]
  );

  // Latest confirmed shot per disease — used in the weekly report and dashboard.
  const vaxStatus = useMemo(() => {
    const map = {};
    vaxSchedule.filter((v) => v.status === 'done').forEach((v) => {
      const key = v.disease || v.vaccine;
      if (!map[key] || new Date(v.date) > new Date(map[key].date)) map[key] = v;
    });
    return Object.values(map);
  }, [vaxSchedule]);

  const chartData = useMemo(() => dailyLog.map((r) => ({
    date: fmtDate(r.date).slice(0, 6),
    closing: r.closing,
    mortality: Number(r.mortality) || 0,
    feedGiven: r.feedGiven ?? null,
    eggs: r.eggs ?? null,
    water: r.waterGiven ?? null,
    henDay: r.closing ? Math.round(((Number(r.eggs) || 0) / r.closing) * 1000) / 10 : null,
  })), [dailyLog]);

  const feedChartData = useMemo(() => feedLedger.map((e) => ({
    date: fmtDate(e.date).slice(0, 6),
    balance: e.balance,
    purchased: e.kind === 'purchase' ? e.ref.purchased : null,
    used: e.kind === 'usage' ? e.ref.feedGiven : e.ref.used,
  })), [feedLedger]);

  // ── Revenue chart: monthly breakdown by section, from earliest record to today ──
  const revenueChartData = useMemo(() => {
    // Gather all dated revenue events across every section
    const allEvents = [];
    // Poultry sales
    (data.sales || []).forEach((s) => { if (s.date && Number(s.amount)) allEvents.push({ date: s.date, section: 'Poultry', amount: Number(s.amount) }); });
    // Pepper harvests
    (data.pepper?.harvests || []).forEach((h) => {
      const amt = harvestRev(h);
      if (h.date && amt) allEvents.push({ date: h.date, section: 'Pepper', amount: amt });
    });
    // Goat sales (revenue field is `price`)
    (data.goats?.sales || []).forEach((s) => { if (s.date && Number(s.price)) allEvents.push({ date: s.date, section: 'Goats', amount: Number(s.price) }); });
    // Custom farms (livestock salesLog only — crop harvests have no price)
    (data.customFarms || []).forEach((farm) => {
      if (farm.category === 'livestock') {
        (farm.salesLog || []).forEach((s) => { if (s.date && Number(s.amount)) allEvents.push({ date: s.date, section: 'My Farms', amount: Number(s.amount) }); });
      }
    });
    if (allEvents.length === 0) return [];
    // Find the earliest date across all events
    const dates = allEvents.map((e) => new Date(e.date)).filter((d) => !isNaN(d));
    const earliest = new Date(Math.min(...dates));
    const today = new Date();
    // Build ordered list of YYYY-MM keys from earliest month to current month
    const months = [];
    const cur = new Date(earliest.getFullYear(), earliest.getMonth(), 1);
    while (cur <= today) {
      months.push(`${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}`);
      cur.setMonth(cur.getMonth() + 1);
    }
    // Aggregate events into monthly buckets
    const buckets = {};
    months.forEach((m) => { buckets[m] = { month: m, Poultry: 0, Pepper: 0, Goats: 0, 'My Farms': 0 }; });
    allEvents.forEach((e) => {
      const m = e.date.slice(0, 7);
      if (buckets[m]) buckets[m][e.section] = (buckets[m][e.section] || 0) + e.amount;
    });
    return months.map((m) => ({
      ...buckets[m],
      label: new Date(m + '-01').toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
    }));
  }, [data.sales, data.pepper?.harvests, data.goats?.sales, data.customFarms]);

  // ── Notification alerts ──
  const notifications = useNotifications({
    data, activeFlock, feedDaysLeft, vaxPending, litterDue, litterCondition,
    weeksToPOL, flockMargin, flockCost, dailyLog, daysSinceLastEntry,
  });

  // ── Navigation handler for notifications & search results ──
  function handleNavigate({ workspace: ws, tab }) {
    if (ws === '__backup__') { backupData(); return; }
    setWorkspace(ws);
    setModal(null);
    // Tabs inside workspaces can't be set from here directly,
    // but switching workspace is enough to orient the user.
  }

  /** Stamp any local edit with "now", so sync always knows this device has
      the freshest copy — without this, a local edit could be silently
      overwritten by an older remote copy on the next sync. */
  function touch(obj) {
    return { ...obj, updatedAt: new Date().toISOString() };
  }

  // Daily egg orders entered on the dashboard are stored in the Egg Market module's data.
  function addEggOrder(entry) {
    setData((d) => touch({ ...d, eggMarket: addDashboardEggOrder(d.eggMarket, entry, CRATE_SIZE) }));
  }
  function markEggOrderDelivered(id, date) {
    setData((d) => touch({ ...d, eggMarket: deliverEggOrder(d.eggMarket, id, date) }));
  }

  function addDailyLog(entry) {
    setData((d) => touch({ ...d, dailyLog: [...d.dailyLog, { ...entry, flockId: activeFlock.id }] }));
  }
  function updateDailyLog(id, patch) {
    setData((d) => touch({ ...d, dailyLog: d.dailyLog.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  }
  function deleteDailyLog(id) {
    setData((d) => touch({ ...d, dailyLog: d.dailyLog.filter((r) => r.id !== id) }));
  }
  function addFeed(entry) {
    setData((d) => touch({ ...d, feed: [...d.feed, { ...entry, flockId: activeFlock.id }] }));
  }
  function updateFeed(id, patch) {
    setData((d) => touch({ ...d, feed: d.feed.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  }
  function deleteFeed(id) {
    setData((d) => touch({ ...d, feed: d.feed.filter((r) => r.id !== id) }));
  }
  function addMed(entry) {
    setData((d) => touch({ ...d, meds: [...d.meds, { ...entry, flockId: activeFlock.id }] }));
  }
  /** Confirm or un-confirm a single day of a medication course. */
  function toggleMedDay(medId, dateISO) {
    setData((d) => touch({
      ...d,
      meds: d.meds.map((m) => {
        if (m.id !== medId) return m;
        const given = new Set(m.daysGiven || []);
        if (given.has(dateISO)) given.delete(dateISO); else given.add(dateISO);
        return { ...m, daysGiven: [...given] };
      }),
    }));
  }
  function deleteMed(id) {
    setData((d) => touch({ ...d, meds: d.meds.filter((m) => m.id !== id) }));
  }
  function addVax(entry) {
    setData((d) => touch({ ...d, vax: [...d.vax, { ...entry, flockId: activeFlock.id, status: 'done' }] }));
  }
  /** Farmer confirms a scheduled shot: 'done', 'skipped', or back to 'planned'. */
  function setVaxStatus(id, status) {
    setData((d) => touch({
      ...d,
      vax: d.vax.map((v) => (v.id === id
        ? { ...v, status, date: status === 'done' ? todayISO() : v.date }
        : v)),
    }));
  }
  /** Tick (or untick) a layer-programme job. A ticked vaccine also confirms the matching planned shot in Health. */
  function togglePlanCheck({ id, day, key, date, item }) {
    setData((d) => {
      const list = d.planChecks || [];
      if (list.some((c) => c.id === id)) return touch({ ...d, planChecks: list.filter((c) => c.id !== id) });
      let vax = d.vax;
      if (item && item.kind === 'vaccine') {
        const disease = diseaseForKey(key);
        vax = d.vax.map((v) => (v.flockId === activeFlock.id && v.status === 'planned' && (v.dueDate || v.date) === date && v.disease === disease
          ? { ...v, status: 'done', date: todayISO() } : v));
      }
      return touch({ ...d, vax, planChecks: [...list, { id, flockId: activeFlock.id, day, key, date, doneAt: todayISO() }] });
    });
  }
  function setLayerBreed(breed) {
    setData((d) => touch({ ...d, flocks: d.flocks.map((f) => (f.id === activeFlock.id ? { ...f, layerBreed: breed } : f)) }));
  }
  function deleteVax(id) {
    setData((d) => touch({ ...d, vax: d.vax.filter((v) => v.id !== id) }));
  }
  function addWeightSample(entry) {
    setData((d) => touch({ ...d, weightSamples: [...(d.weightSamples || []), { ...entry, flockId: activeFlock.id }] }));
  }
  function addSale(entry) {
    setData((d) => touch({ ...d, eggMarket: (entry.item === 'Eggs (crates)' || entry.item === 'Eggs (pieces)') ? ensureEggCustomer(d.eggMarket, entry.buyer) : d.eggMarket, sales: [...(d.sales || []), { ...entry, flockId: activeFlock.id, paymentStatus: entry.paymentStatus || 'paid', payments: entry.payments || [] }] }));
  }
  function updateSale(id, patch) {
    setData((d) => touch({ ...d, sales: (d.sales || []).map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  }
  function addSalePayment(saleId, payment) {
    setData((d) => touch({
      ...d,
      sales: (d.sales || []).map((r) => {
        if (r.id !== saleId) return r;
        // Append payment to the ledger; creditAmount stays immutable (original credit at sale time).
        // calcOwed derives outstanding = creditAmount - sum(payments).
        return { ...r, payments: [...(r.payments || []), payment] };
      }),
    }));
  }
  /* ── Buyer advances (egg deposits) ── */
  function addBuyerAdvance(entry) {
    setData((d) => touch({ ...d, buyerAdvances: [...(d.buyerAdvances || []), entry] }));
  }
  function updateBuyerAdvance(id, patch) {
    setData((d) => touch({ ...d, buyerAdvances: (d.buyerAdvances || []).map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  }
  function deleteBuyerAdvance(id) {
    setData((d) => touch({ ...d, buyerAdvances: (d.buyerAdvances || []).filter((r) => r.id !== id) }));
  }

  function addLitter(entry) {
    setData((d) => touch({ ...d, litter: [...(d.litter || []), { ...entry, flockId: activeFlock.id }] }));
  }
  function updateLitter(id, patch) {
    setData((d) => touch({ ...d, litter: (d.litter || []).map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  }
  function deleteLitter(id) {
    setData((d) => touch({ ...d, litter: (d.litter || []).filter((r) => r.id !== id) }));
  }
  function addExpense(entry) {
    setData((d) => touch({ ...d, expenses: [...(d.expenses || []), entry] }));
  }
  function updateExpense(id, patch) {
    setData((d) => touch({ ...d, expenses: (d.expenses || []).map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  }
  function deleteExpense(id) {
    setData((d) => touch({ ...d, expenses: (d.expenses || []).filter((r) => r.id !== id) }));
  }
  function saveStaff(person) {
    setData((d) => {
      const exists = (d.staff || []).some((s) => s.id === person.id);
      const staff = exists
        ? d.staff.map((s) => (s.id === person.id ? person : s))
        : [...(d.staff || []), person];
      return touch({ ...d, staff });
    });
  }
  function deleteStaff(id) {
    setData((d) => touch({ ...d, staff: (d.staff || []).filter((s) => s.id !== id) }));
  }
  function addInvoice(entry) {
    setData((d) => touch({ ...d, invoices: [...(d.invoices || []), entry] }));
  }
  function deleteInvoice(id) {
    setData((d) => touch({ ...d, invoices: (d.invoices || []).filter((i) => i.id !== id) }));
  }
  function addBsfBatch(entry) {
    setData((d) => touch({ ...d, bsf: { ...d.bsf, batches: [...(d.bsf?.batches || []), entry] } }));
  }
  function updateBsfBatch(id, patch) {
    setData((d) => touch({
      ...d,
      bsf: { ...d.bsf, batches: (d.bsf?.batches || []).map((b) => (b.id === id ? { ...b, ...patch } : b)) },
    }));
  }
  function deleteBsfBatch(id) {
    setData((d) => touch({ ...d, bsf: { ...d.bsf, batches: (d.bsf?.batches || []).filter((b) => b.id !== id) } }));
  }
  function addOwnerLoan(entry) {
    setData((d) => touch({ ...d, ownerLoans: { ...d.ownerLoans, loans: [...(d.ownerLoans?.loans || []), entry] } }));
  }
  function updateOwnerLoan(id, patch) {
    setData((d) => touch({
      ...d,
      ownerLoans: { ...d.ownerLoans, loans: (d.ownerLoans?.loans || []).map((l) => (l.id === id ? { ...l, ...patch } : l)) },
    }));
  }
  function deleteOwnerLoan(id) {
    setData((d) => touch({
      ...d,
      ownerLoans: {
        loans: (d.ownerLoans?.loans || []).filter((l) => l.id !== id),
        repayments: (d.ownerLoans?.repayments || []).filter((r) => r.loanId !== id), // its repayments go with it
      },
    }));
  }
  function addLoanRepayment(entry) {
    setData((d) => touch({ ...d, ownerLoans: { ...d.ownerLoans, repayments: [...(d.ownerLoans?.repayments || []), entry] } }));
  }
  function deleteLoanRepayment(id) {
    setData((d) => touch({
      ...d,
      ownerLoans: { ...d.ownerLoans, repayments: (d.ownerLoans?.repayments || []).filter((r) => r.id !== id) },
    }));
  }

  // ---- Generic custom farms (any crop or livestock type Gilbert adds) ----
  function patchCustomFarm(farmId, updater) {
    setData((d) => touch({
      ...d,
      customFarms: (d.customFarms || []).map((f) => (f.id === farmId ? updater(f) : f)),
    }));
  }
  function addCustomFarm(farm) {
    setData((d) => touch({ ...d, customFarms: [...(d.customFarms || []), farm] }));
  }
  function updateCustomFarm(farmId, patch) {
    patchCustomFarm(farmId, (f) => ({ ...f, ...patch }));
  }
  function deleteCustomFarm(farmId) {
    setData((d) => touch({ ...d, customFarms: (d.customFarms || []).filter((f) => f.id !== farmId) }));
  }
  function addCustomFarmField(farmId, field) {
    patchCustomFarm(farmId, (f) => ({ ...f, fields: [...(f.fields || []), field] }));
  }
  function updateCustomFarmField(farmId, fieldId, patch) {
    patchCustomFarm(farmId, (f) => ({
      ...f, fields: (f.fields || []).map((fl) => (fl.id === fieldId ? { ...fl, ...patch } : fl)),
    }));
  }
  function deleteCustomFarmField(farmId, fieldId) {
    patchCustomFarm(farmId, (f) => ({ ...f, fields: (f.fields || []).filter((fl) => fl.id !== fieldId) }));
  }
  // One factory for the simple list-of-records sub-collections shared by
  // crop farms (scouting, harvests) and livestock farms (healthLog,
  // feedLog, salesLog) — same add/delete shape for all five, so this
  // avoids five nearly-identical handler pairs.
  function customFarmListHandlers(key) {
    return {
      add: (farmId, entry) => patchCustomFarm(farmId, (f) => ({ ...f, [key]: [...(f[key] || []), entry] })),
      delete: (farmId, entryId) => patchCustomFarm(farmId, (f) => ({ ...f, [key]: (f[key] || []).filter((e) => e.id !== entryId) })),
    };
  }
  const customScoutingH = customFarmListHandlers('scouting');
  const customHarvestH = customFarmListHandlers('harvests');
  const customHealthH = customFarmListHandlers('healthLog');
  const customFeedH = customFarmListHandlers('feedLog');
  const customSalesH = customFarmListHandlers('salesLog');

  function updateCustomSale(farmId, saleId, patch) {
    patchCustomFarm(farmId, (f) => ({ ...f, salesLog: (f.salesLog || []).map((s) => s.id === saleId ? { ...s, ...patch } : s) }));
  }
  function addCustomSalePayment(farmId, saleId, payment) {
    patchCustomFarm(farmId, (f) => ({ ...f, salesLog: (f.salesLog || []).map((s) => s.id === saleId ? { ...s, payments: [...(s.payments || []), payment] } : s) }));
  }

  function openInvoiceFromSale(sale) {
    setInvoicePrefill({
      kind: 'invoice', date: sale.date, buyerName: sale.buyer || '',
      item: sale.item || 'Poultry sale', quantity: sale.quantity, unitPrice: sale.unitPrice, amount: sale.amount,
    });
  }
  function openInvoiceFromHarvest(harvest, fieldLabel) {
    setInvoicePrefill({
      kind: 'invoice', date: harvest.date, buyerName: harvest.buyer || '',
      item: `Bell peppers${fieldLabel ? ` — ${fieldLabel}` : ''}${harvest.grade ? ` (${harvest.grade})` : ''}`,
      quantity: (harvest.unit && harvest.unit !== 'kg') ? harvest.quantity : harvest.weightKg,
      unitPrice: (harvest.unit && harvest.unit !== 'kg') ? harvest.pricePerUnit : harvest.pricePerKg,
      amount: harvestRev(harvest),
    });
  }
  function openInvoiceFromGoatSale(sale, goatLabel) {
    setInvoicePrefill({
      kind: 'invoice', date: sale.date, buyerName: sale.buyer || '',
      item: `Goat sale${goatLabel ? ` — ${goatLabel}` : ''}`,
      quantity: sale.weightKg || 1, unitPrice: sale.weightKg ? sale.price / (sale.weightKg || 1) : sale.price,
      amount: Number(sale.price) || 0,
    });
  }
  function saveRecipe(entry) {
    setData((d) => touch({ ...d, recipes: [...(d.recipes || []), entry] }));
  }
  function deleteRecipe(id) {
    setData((d) => touch({ ...d, recipes: (d.recipes || []).filter((r) => r.id !== id) }));
  }
  function addInput(entry) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, inputs: [...(d.pepper.inputs || []), entry] } }));
  }
  function updateInput(id, patch) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, inputs: (d.pepper.inputs || []).map((i) => (i.id === id ? { ...i, ...patch } : i)) } }));
  }
  function deleteInput(id) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, inputs: (d.pepper.inputs || []).filter((i) => i.id !== id) } }));
  }

  // ── Crop expenses (per-field cash expense log) ───────────────────────────
  function addCropExpense(entry) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, cropExpenses: [...(d.pepper.cropExpenses || []), entry] } }));
  }
  function updateCropExpense(id, patch) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, cropExpenses: (d.pepper.cropExpenses || []).map((e) => (e.id === id ? { ...e, ...patch } : e)) } }));
  }
  function deleteCropExpense(id) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, cropExpenses: (d.pepper.cropExpenses || []).filter((e) => e.id !== id) } }));
  }

  /** Load a breed vaccination programme, skipping any shot already recorded. */
  function applyVaxTemplate() {
    const isHylineLayer = activeFlock.type === 'layer' && activeFlock.standardKey === 'hyline_layer';
    const tpl = isHylineLayer ? vaccineTemplate() : (VAX_TEMPLATES[activeFlock.standardKey] || []);
    // The Hatchline chart replaces the older generic layer dates: planned
    // (not yet done) dates that came from the old template are swapped out.
    const oldPlanned = isHylineLayer
      ? data.vax.filter((v) => v.flockId === activeFlock.id && v.status === 'planned' && /from layer programme$/.test(v.notes || '') && !/Hatchline/.test(v.notes || ''))
      : [];
    const oldIds = new Set(oldPlanned.map((v) => v.id));
    // Dedupe on dueDate, not date — confirming a shot as "done" rewrites
    // date to the confirmation day, so date is not stable, but dueDate is
    // never touched after the entry is created.
    const existing = new Set(
      data.vax.filter((v) => v.flockId === activeFlock.id && !oldIds.has(v.id))
        .map((v) => `${v.disease}|${v.dueDate || v.date}`)
    );
    const rows = tpl.map((t) => {
      const date = addDaysISO(activeFlock.startDate, t.day);
      return {
        id: newId(), flockId: activeFlock.id, date, dueDate: date,
        disease: t.disease, vaccine: t.vaccine, method: t.route,
        notes: isHylineLayer ? `Day ${t.day} — Hatchline chart, from layer programme` : `Day ${t.day} — from ${activeFlock.type} programme`,
        status: 'planned',
      };
    }).filter((r) => !existing.has(`${r.disease}|${r.date}`));
    if (!rows.length) {
      showToast('This programme is already loaded for this flock.');
      return;
    }
    setData((d) => touch({ ...d, vax: [...d.vax.filter((v) => !oldIds.has(v.id)), ...rows] }));
    showToast(`Loaded ${rows.length} vaccination dates for ${activeFlock.flockName}${oldIds.size ? ` (replaced ${oldIds.size} older planned dates)` : ''} — check them against your vet's advice.`, 'green');
  }

  function saveFlock(flock) {
    setData((d) => {
      const exists = d.flocks.some((f) => f.id === flock.id);
      return touch({ ...d, flocks: exists ? d.flocks.map((f) => (f.id === flock.id ? flock : f)) : [...d.flocks, flock] });
    });
    setActiveFlockId(flock.id);
  }
  function updateFarmProfile(profile) {
    setData((d) => touch({ ...d, farmProfile: profile }));
  }
  function addReminder(entry) {
    setData((d) => touch({ ...d, reminders: [...(d.reminders || []), entry] }));
  }
  function toggleReminder(id) {
    setData((d) => touch({ ...d, reminders: (d.reminders || []).map((r) => (r.id === id ? { ...r, done: !r.done } : r)) }));
  }
  function deleteReminder(id) {
    setData((d) => touch({ ...d, reminders: (d.reminders || []).filter((r) => r.id !== id) }));
  }

  /* ---- buyer phonebook ---- */
  function saveBuyer(buyer) {
    setData((d) => {
      const exists = (d.buyers || []).some((b) => b.id === buyer.id);
      const buyers = exists
        ? (d.buyers || []).map((b) => (b.id === buyer.id ? buyer : b))
        : [...(d.buyers || []), buyer];
      return touch({ ...d, buyers });
    });
  }
  function deleteBuyer(id) {
    setData((d) => touch({ ...d, buyers: (d.buyers || []).filter((b) => b.id !== id) }));
  }

  /* ---- drug / medicine stock ---- */
  function saveDrugStock(item) {
    setData((d) => {
      const exists = (d.drugStock || []).some((x) => x.id === item.id);
      const drugStock = exists
        ? (d.drugStock || []).map((x) => (x.id === item.id ? item : x))
        : [...(d.drugStock || []), item];
      return touch({ ...d, drugStock });
    });
  }
  function adjustDrugStock(id, delta, note) {
    setData((d) => {
      const drugStock = (d.drugStock || []).map((x) => {
        if (x.id !== id) return x;
        const newQty = Math.max(0, (Number(x.quantityOnHand) || 0) + delta);
        const adj = { id: newId(), date: todayISO(), delta, note: note || '', balanceAfter: newQty };
        return { ...x, quantityOnHand: newQty, adjustments: [...(x.adjustments || []), adj] };
      });
      return touch({ ...d, drugStock });
    });
  }
  function deleteDrugStock(id) {
    setData((d) => touch({ ...d, drugStock: (d.drugStock || []).filter((x) => x.id !== id) }));
  }

  /* ---- expense templates ---- */
  function saveExpenseTemplate(tpl) {
    setData((d) => {
      const exists = (d.expenseTemplates || []).some((t) => t.id === tpl.id);
      const expenseTemplates = exists
        ? (d.expenseTemplates || []).map((t) => (t.id === tpl.id ? tpl : t))
        : [...(d.expenseTemplates || []), tpl];
      return touch({ ...d, expenseTemplates });
    });
  }
  function deleteExpenseTemplate(id) {
    setData((d) => touch({ ...d, expenseTemplates: (d.expenseTemplates || []).filter((t) => t.id !== id) }));
  }
  function applyExpenseTemplate(tplId) {
    const tpl = (data.expenseTemplates || []).find((t) => t.id === tplId);
    if (!tpl) return;
    const entry = { id: newId(), date: todayISO(), category: tpl.category, description: tpl.description, amount: tpl.amount, scope: tpl.scope || 'whole farm', notes: `From template: ${tpl.name}` };
    setData((d) => touch({ ...d, expenses: [...(d.expenses || []), entry] }));
    showToast(`Expense logged: ${tpl.name} — GH₵ ${num(tpl.amount, 2)}`, 'green');
  }

  /* ---- revenue goals ---- */
  function saveRevenueGoal(goal) {
    setData((d) => {
      const exists = (d.revenueGoals || []).some((g) => g.id === goal.id);
      const revenueGoals = exists
        ? (d.revenueGoals || []).map((g) => (g.id === goal.id ? goal : g))
        : [...(d.revenueGoals || []), goal];
      return touch({ ...d, revenueGoals });
    });
  }
  function deleteRevenueGoal(id) {
    setData((d) => touch({ ...d, revenueGoals: (d.revenueGoals || []).filter((g) => g.id !== id) }));
  }

  /* ---- daily farm tasks ---- */
  function saveDailyTask(task) {
    setData((d) => {
      const exists = (d.dailyTasks || []).some((t) => t.id === task.id);
      const dailyTasks = exists
        ? (d.dailyTasks || []).map((t) => (t.id === task.id ? task : t))
        : [...(d.dailyTasks || []), task];
      return touch({ ...d, dailyTasks });
    });
  }
  function toggleDailyTask(id) {
    setData((d) => {
      const dailyTasks = (d.dailyTasks || []).map((t) =>
        t.id === id ? { ...t, done: !t.done } : t
      );
      return touch({ ...d, dailyTasks });
    });
  }
  function deleteDailyTask(id) {
    setData((d) => touch({ ...d, dailyTasks: (d.dailyTasks || []).filter((t) => t.id !== id) }));
  }
  function updateDailyTask(id, patch) {
    setData((d) => {
      const dailyTasks = (d.dailyTasks || []).map((t) => t.id === id ? { ...t, ...patch } : t);
      return touch({ ...d, dailyTasks });
    });
  }
  function pushDailyTask(task, toDate) {
    // Push: update the task's date (move it) and mark not done
    setData((d) => {
      const dailyTasks = (d.dailyTasks || []).map((t) =>
        t.id === task.id ? { ...t, date: toDate, done: false, pushedFrom: task.date } : t
      );
      return touch({ ...d, dailyTasks });
    });
  }
  function sendSprayEventToTask(ev) {
    // Build a daily task from a spray programme event
    const taskText = ev.rate
      ? `${ev.title} — ${ev.rate}`
      : ev.title;
    const task = {
      id: newId(),
      date: ev.date,           // the event's resolved date
      farm: 'pepper',
      text: taskText,
      priority: 'normal',
      done: false,
      createdAt: new Date().toISOString(),
      fieldId: ev.fieldId || null,
      chemical: ev.title || null,
    };
    saveDailyTask(task);
  }

  function sendTaskToSpray(task) {
    // Build a spray record from the task's saved data
    const spray = {
      id: newId(),
      date: task.date || todayISO(),
      fieldId: task.fieldId || null,
      type: 'spray',
      product: task.chemical || task.text || null,
      activeIngredient: null,
      rate: null,
      quantityUsed: null,
      cost: null,
      phiDays: null,
      notes: task.text || null,
    };
    addSpray(spray);
    // Mark the task as sent so the button turns into a badge
    setData((d) => {
      const dailyTasks = (d.dailyTasks || []).map((t) =>
        t.id === task.id ? { ...t, sentToSpray: true } : t
      );
      return touch({ ...d, dailyTasks });
    });
  }

  /* ---- petty / running costs ---- */
  function addPettyCost(entry) {
    setData((d) => touch({ ...d, pettyCosts: [...(d.pettyCosts || []), { ...entry, id: newId() }] }));
  }
  function deletePettyCost(id) {
    setData((d) => touch({ ...d, pettyCosts: (d.pettyCosts || []).filter((c) => c.id !== id) }));
  }

  /* ---- cloud sync ---- */

  const lastSyncedAtRef = useRef(null);   // updatedAt value we last confirmed synced — stops auto-sync looping on its own writes
  const firstSyncRef = useRef(true);      // sync sooner right after the app opens, for faster recovery
  const syncNowRef = useRef(null);        // always holds the latest syncNow closure, for stable event listeners
  const syncInFlightRef = useRef(false);  // blocks overlapping syncs — auto-sync now fires from several independent triggers

  async function syncNow(mode = 'auto') {
    if (!user) return;
    if (syncInFlightRef.current) return; // a sync is already running — let it finish rather than overlap
    syncInFlightRef.current = true;
    setSync({ status: 'syncing', message: 'Syncing…', lastSync: sync.lastSync });
    try {
      const remote = await pullRemote();
      const localTime = data.updatedAt ? new Date(data.updatedAt).getTime() : 0;
      const remoteTime = remote ? new Date(remote.updatedAt).getTime() : 0;
      const localCount = dataRichness(data);
      const remoteCount = remote ? dataRichness(remote.state) : 0;

      // If the cloud copy was written by a newer version of the app, this
      // build doesn't fully understand its shape — don't pull it in (could
      // drop fields on the next save) and don't push over it either (could
      // discard whatever the newer version added). Surface it and stop.
      if (remote && isFromNewerSchema(remote.state)) {
        setSync({
          status: 'error',
          message: `Cloud data is from a newer app version (v${remote.state.schemaVersion}) — update the app to keep syncing`,
          lastSync: sync.lastSync,
        });
        return;
      }

      // Safety net: local storage getting wiped or reinstalled still produces
      // a fresh "now" timestamp, which would otherwise look newer than the
      // cloud and push an empty farm over a real one. If local is far
      // emptier than a meaningfully-sized cloud copy, always recover from
      // the cloud instead — never push, whatever the timestamps say.
      const looksLikeLocalWipe = mode !== 'pull' && remoteCount >= 5 && localCount < remoteCount * 0.2;

      const base = loadSyncBase(profileId);
      const localChanged = !base || data.updatedAt !== base.l;
      const remoteChanged = !!remote && (!base || remote.updatedAt !== base.r);

      // Both devices changed since the last sync: merge record by record
      // instead of letting one side overwrite the other.
      if (mode === 'auto' && remote && !looksLikeLocalWipe && localChanged && remoteChanged) {
        const snapshot = data;
        const merged = migrate(mergeFarm(snapshot, migrate(remote.state), base ? base.fp : null));
        const at = await pushRemote(merged);
        lastSyncedAtRef.current = at;
        const finalState = { ...merged, updatedAt: at };
        skipUndoRef.current = true;
        // if something was typed while syncing, fold it in rather than losing it
        setData((cur) => (cur === snapshot ? finalState : { ...mergeFarm(cur, finalState, fingerprint(snapshot)), updatedAt: new Date().toISOString() }));
        saveSyncBase(profileId, at, at, finalState);
        setSync({ status: 'ok', message: 'Merged changes from another device and saved to cloud', lastSync: at });
        return;
      }

      if (mode === 'pull' || looksLikeLocalWipe || (mode === 'auto' && remote && remoteChanged && !localChanged)) {
        const merged = migrate(remote.state);
        setDataExternal(merged);
        setActiveFlockId(merged.flocks[0].id);
        lastSyncedAtRef.current = merged.updatedAt;
        saveSyncBase(profileId, merged.updatedAt, remote.updatedAt, merged);
        setSync({
          status: 'ok',
          message: looksLikeLocalWipe
            ? 'This device had far less data than your cloud copy — restored automatically'
            : 'Pulled latest from cloud',
          lastSync: new Date().toISOString(),
        });
        return;
      }
      const at = await pushRemote(data);
      lastSyncedAtRef.current = at;
      setData((d) => ({ ...d, updatedAt: at }));
      saveSyncBase(profileId, at, at, data);
      setSync({ status: 'ok', message: 'Saved to cloud', lastSync: at });
    } catch (err) {
      const msg = err.message || 'Sync failed';
      setSync({ status: 'error', message: msg, lastSync: sync.lastSync });
      if (msg.includes('sign in')) setUser(null);
    } finally {
      syncInFlightRef.current = false;
    }
  }

  syncNowRef.current = syncNow;

  // Auto-save: a few seconds after any local change settles, push it to the
  // cloud without needing a button press. Skips changes that were caused by
  // sync itself, so this can't loop.
  useEffect(() => {
    if (!user || !isCloudConfigured()) return;
    if (data.updatedAt === lastSyncedAtRef.current) return;
    const delay = firstSyncRef.current ? 800 : 4000;
    const t = setTimeout(() => { firstSyncRef.current = false; syncNowRef.current('auto'); }, delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.updatedAt, user]);

  // Also sync whenever the app comes back to the foreground — the common
  // case on a phone is backgrounding the app rather than closing it, and a
  // debounce timer doesn't run while the tab is suspended.
  useEffect(() => {
    if (!user || !isCloudConfigured()) return;
    function onVisible() {
      if (document.visibilityState === 'visible') syncNowRef.current('auto');
    }
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user]);

  // On sign-in, pull whatever is already in the cloud so a new device
  // starts from the real data rather than the seeded defaults.
  async function handleSignedIn(session) {
    setUser(session.user);
    setSync({ status: 'syncing', message: 'Loading your farm…', lastSync: null });
    try {
      const remote = await pullRemote();
      if (remote && isFromNewerSchema(remote.state)) {
        setSync({
          status: 'error',
          message: `Cloud data is from a newer app version (v${remote.state.schemaVersion}) — update the app to keep syncing`,
          lastSync: null,
        });
        return;
      }
      if (remote) {
        const merged = migrate(remote.state);
        setDataExternal(merged);
        setActiveFlockId(merged.flocks[0].id);
        lastSyncedAtRef.current = merged.updatedAt;
        saveSyncBase(profileId, merged.updatedAt, remote.updatedAt, merged);
        setSync({ status: 'ok', message: 'Loaded from cloud', lastSync: new Date().toISOString() });
      } else {
        const at = await pushRemote(data);
        lastSyncedAtRef.current = at;
        setData((d) => ({ ...d, updatedAt: at }));
        saveSyncBase(profileId, at, at, data);
        setSync({ status: 'ok', message: 'Farm saved to cloud', lastSync: at });
      }
    } catch (err) {
      setSync({ status: 'error', message: err.message || 'Could not load from cloud', lastSync: null });
    }
  }

  function handleSignOut() {
    signOut();
    setUser(null);
    setSync({ status: 'idle', message: '', lastSync: null });
    lastSyncedAtRef.current = null;
    firstSyncRef.current = true;
  }

  function backupData() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-farms-backup-v${SCHEMA_VERSION}-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    try { localStorage.setItem('aifarms_last_backup', todayISO()); } catch {}
  }
  function restoreData(file) {
    const reader = new FileReader();
    reader.onload = async () => {
      let parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch (err) {
        showToast('Could not read that file — it doesn\'t look like valid JSON.', 'rust');
        return;
      }
      // Loose but real shape check — catches "wrong file entirely" before
      // migrate()'s defensive fallbacks turn it into a silently near-empty
      // farm that LOOKS like a successful restore.
      const looksLikeBackup = parsed && typeof parsed === 'object'
        && ['flocks', 'dailyLog', 'pepper', 'expenses'].some((k) => k in parsed);
      if (!looksLikeBackup) {
        showToast('That doesn\'t look like an AI Farms backup file — nothing was changed.', 'rust');
        return;
      }
      if (isFromNewerSchema(parsed)) {
        const proceed = await askConfirm(
          `This backup was saved by a newer version of the app (format v${parsed.schemaVersion} vs this app's v${SCHEMA_VERSION}). ` +
          'Restoring it here may not understand everything in it, or could lose something on the next save. ' +
          'Update the app first if you can. Restore anyway?',
          { confirmLabel: 'Restore anyway' }
        );
        if (!proceed) return;
      }
      const merged = migrate(parsed);
      const recordCount = dataRichness(merged);
      setDataExternal(merged);
      setActiveFlockId(merged.flocks[0].id);
      showToast(`Backup restored — ${recordCount} record(s) loaded across the farm.`, 'green');
    };
    reader.onerror = () => showToast('Could not read that file from your device — please try again.', 'rust');
    reader.readAsText(file);
  }

  function exportWeeklyReport() {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    const recent = dailyLog.filter((r) => new Date(r.date) >= cutoff).sort((a, b) => new Date(a.date) - new Date(b.date));
    const weekMortality = recent.reduce((s, r) => s + (Number(r.mortality) || 0), 0);
    const weekFeed = recent.reduce((s, r) => s + (Number(r.feedGiven) || 0), 0);
    const weekEggs = recent.reduce((s, r) => s + (Number(r.eggs) || 0), 0);
    const farmName = data.farmProfile.farmName || 'AI Farms';
    const phone = data.farmProfile.phone || '';
    const location = data.farmProfile.location || activeFlock.location || '';
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${farmName} — Weekly Report</title>
<style>
  body { font-family: Arial, sans-serif; color: #1a1a1a; max-width: 720px; margin: 0 auto; padding: 32px 24px; font-size: 13px; }
  h1 { font-size: 22px; margin: 0 0 2px; color: #B8860B; }
  .sub { color: #555; font-size: 12px; margin: 0 0 18px; }
  .section { margin: 18px 0 8px; font-size: 14px; font-weight: 700; color: #333; border-bottom: 1px solid #D4A537; padding-bottom: 4px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 14px; }
  .card { background: #fdf6e3; border: 1px solid #e8d9a0; border-radius: 8px; padding: 10px 14px; }
  .card-val { font-size: 20px; font-weight: 700; color: #B8860B; }
  .card-lbl { font-size: 10px; color: #888; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 12px; }
  th { background: #f9f0d3; color: #6b5120; text-align: left; padding: 6px 8px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.4px; }
  td { padding: 5px 8px; border-bottom: 1px solid #f0e8cc; }
  tr:last-child td { border-bottom: none; }
  .footer { margin-top: 28px; font-size: 11px; color: #aaa; border-top: 1px solid #eee; padding-top: 10px; }
  @media print { body { padding: 12px; } }
</style>
</head>
<body>
<h1>${farmName} — ${activeFlock.flockName}</h1>
<p class="sub">Weekly Report · Generated ${fmtDate(todayISO())} · Day ${dayNumber} · Week ${weekNumber}${location ? ' · ' + location : ''}${phone ? ' · ' + phone : ''}</p>

<div class="section">Flock Summary</div>
<div class="grid">
  <div class="card"><div class="card-val">${num(currentBirds)}</div><div class="card-lbl">Birds on hand</div></div>
  <div class="card"><div class="card-val">${num(survivalRate, 1)}%</div><div class="card-lbl">Survival rate</div></div>
  <div class="card"><div class="card-val">${num(weekMortality)}</div><div class="card-lbl">Deaths this week</div></div>
  <div class="card"><div class="card-val">${num(weekFeed, 1)} kg</div><div class="card-lbl">Feed used (7d)</div></div>
  <div class="card"><div class="card-val">${feedBalance != null ? num(feedBalance, 1) + ' kg' : '—'}</div><div class="card-lbl">Feed in store</div></div>
  <div class="card"><div class="card-val">${num(weekEggs)}</div><div class="card-lbl">Eggs collected (7d)</div></div>
  <div class="card"><div class="card-val">${currentFeedPhase || '—'}</div><div class="card-lbl">Feed phase</div></div>
  <div class="card"><div class="card-val">GH₵ ${totalFeedCost ? num(totalFeedCost, 2) : '—'}</div><div class="card-lbl">Total feed cost</div></div>
  <div class="card"><div class="card-val">${weeksToPOL > 0 ? weeksToPOL + ' wks' : 'Reached'}</div><div class="card-lbl">Weeks to POL</div></div>
</div>

<div class="section">Financials</div>
<div class="grid">
  <div class="card"><div class="card-val">GH₵ ${num(totalRevenue, 2)}</div><div class="card-lbl">Total revenue</div></div>
  <div class="card"><div class="card-val">GH₵ ${num(flockCost, 2)}</div><div class="card-lbl">Total cost</div></div>
  <div class="card"><div class="card-val" style="color:${flockMargin >= 0 ? '#2e7d32' : '#c62828'}">GH₵ ${num(flockMargin, 2)}</div><div class="card-lbl">Margin</div></div>
</div>

<div class="section">Vaccination Status</div>
<table>
  <thead><tr><th>Vaccine / Disease</th><th>Last Given</th></tr></thead>
  <tbody>
    ${vaxStatus.length ? vaxStatus.map((v) => `<tr><td>${v.disease || v.vaccine || '—'}</td><td>${fmtDate(v.date)}</td></tr>`).join('') : '<tr><td colspan="2" style="color:#aaa">No vaccinations logged</td></tr>'}
  </tbody>
</table>

<div class="section">Daily Log — Last 7 Days</div>
<table>
  <thead><tr><th>Date</th><th>Closing</th><th>Deaths</th><th>Feed (kg)</th><th>Eggs</th><th>Notes</th></tr></thead>
  <tbody>
    ${recent.length ? recent.map((r) => `<tr>
      <td>${fmtDate(r.date)}</td>
      <td>${num(r.closing)}</td>
      <td style="color:${Number(r.mortality) > 0 ? '#c62828' : 'inherit'}">${num(r.mortality)}</td>
      <td>${r.feedGiven != null ? num(r.feedGiven, 1) : '—'}</td>
      <td>${r.eggs != null ? num(r.eggs) : '—'}</td>
      <td style="color:#666">${r.notes || ''}</td>
    </tr>`).join('') : '<tr><td colspan="6" style="color:#aaa">No entries in last 7 days</td></tr>'}
  </tbody>
</table>

<div class="footer">${farmName} · AI Farms Tracker · ${fmtDate(todayISO())} · Use File → Print / Save as PDF to save this report.</div>
</body>
</html>`;
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
      win.document.close();
      setTimeout(() => win.print(), 400);
    }
  }

  function updateField(id, patch) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, fields: d.pepper.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)) } }));
  }
  /** Adds a new bell pepper field with its own crop cycle, spray programme and soil targets. */
  function addPepperField(name) {
    const id = newId();
    setData((d) => {
      const n = d.pepper.fields.length + 1;
      const field = {
        id, name: (name || '').trim() || `Field ${n}`,
        variety: '', transplantDate: '', plantCount: null, spacing: '', expectedHarvestDAT: 70,
        setupCost: null, notes: '', sprayProgramme: { events: [] }, ...fieldSoilDefaults(),
      };
      return touch({ ...d, pepper: { ...d.pepper, fields: [...d.pepper.fields, field] } });
    });
    return id;
  }
  /** Removes a field. The UI only offers this for fields with no records and never the last field. */
  function deletePepperField(id) {
    setData((d) => {
      if (d.pepper.fields.length <= 1) return d;
      return touch({ ...d, pepper: { ...d.pepper, fields: d.pepper.fields.filter((f) => f.id !== id) } });
    });
  }
  function updatePepperEnterpriseName(name) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, enterpriseName: name || 'Crops' } }));
  }
  function addManureReading(entry) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, manureReadings: [...(d.pepper.manureReadings || []), entry] } }));
  }
  function deleteManureReading(id) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, manureReadings: (d.pepper.manureReadings || []).filter((r) => r.id !== id) } }));
  }
  function addSoilReading(entry) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, soilReadings: [...(d.pepper.soilReadings || []), entry] } }));
  }
  function deleteSoilReading(id) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, soilReadings: (d.pepper.soilReadings || []).filter((r) => r.id !== id) } }));
  }
  /** Closes out the field's current planting as a historical batch, then
      starts the new one as the field's live crop-cycle state. */
  function startNewBatch(fieldId, newBatch) {
    setData((d) => {
      const field = d.pepper.fields.find((f) => f.id === fieldId);
      const closedBatches = [...(d.pepper.batches || [])];
      if (field && field.transplantDate) {
        closedBatches.push({
          id: newId(), fieldId,
          batchLabel: field.currentBatchLabel || 'Batch 1',
          variety: field.variety, transplantDate: field.transplantDate,
          plantCount: field.plantCount, spacing: field.spacing,
          expectedHarvestDAT: field.expectedHarvestDAT, setupCost: field.setupCost,
          manureAppliedDate: field.manureAppliedDate, notes: field.notes,
          status: 'closed', closedDate: newBatch.transplantDate,
        });
      }
      const fields = d.pepper.fields.map((f) => (f.id === fieldId ? { ...f, ...newBatch } : f));
      return touch({ ...d, pepper: { ...d.pepper, fields, batches: closedBatches } });
    });
  }
  function deleteBatch(id) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, batches: (d.pepper.batches || []).filter((b) => b.id !== id) } }));
  }
  function addNurseryBatch(entry) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, nurseryBatches: [...(d.pepper.nurseryBatches || []), entry] } }));
  }
  function updateNurseryBatch(id, patch) {
    setData((d) => touch({
      ...d,
      pepper: { ...d.pepper, nurseryBatches: (d.pepper.nurseryBatches || []).map((b) => (b.id === id ? { ...b, ...patch } : b)) },
    }));
  }
  function deleteNurseryBatch(id) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, nurseryBatches: (d.pepper.nurseryBatches || []).filter((b) => b.id !== id) } }));
  }
  /** Moves a nursery batch into the field it's ready for — closes out any
      current planting on that field the same way "+ New Batch" does, and
      marks the nursery batch transplanted so it drops off the active list. */
  function transplantNurseryBatch(nurseryBatchId, fieldId, newBatch) {
    startNewBatch(fieldId, newBatch);
    updateNurseryBatch(nurseryBatchId, {
      status: 'transplanted', transplantedDate: newBatch.transplantDate, transplantedToFieldId: fieldId,
    });
  }
  function addScouting(entry) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, scouting: [...d.pepper.scouting, entry] } }));
  }
  function addSpray(entry) {
    setData((d) => {
      // Auto-deduct from pepper input stock if product name matches
      let inputs = d.pepper?.inputs || [];
      if (entry.product) {
        const matchIdx = inputs.findIndex(
          (inp) => inp.name?.toLowerCase().trim() === entry.product?.toLowerCase().trim()
        );
        if (matchIdx !== -1) {
          const matched = inputs[matchIdx];
          const used = Number(entry.quantityUsed) || 0;
          if (used > 0) {
            const newQty = Math.max(0, (Number(matched.quantityOnHand) || 0) - used);
            inputs = inputs.map((inp, i) => i === matchIdx ? { ...inp, quantityOnHand: newQty } : inp);
          }
        }
      }
      return touch({ ...d, pepper: { ...d.pepper, sprays: [...d.pepper.sprays, entry], inputs } });
    });
  }
  function addCustomSprayProduct(product) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, customSprayProducts: [...(d.pepper.customSprayProducts || []), product] } }));
  }
  function deleteCustomSprayProduct(id) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, customSprayProducts: (d.pepper.customSprayProducts || []).filter((p) => p.id !== id) } }));
  }
  function addHarvest(entry) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, harvests: [...d.pepper.harvests, { ...entry, paymentStatus: entry.paymentStatus || 'paid', payments: entry.payments || [] }] } }));
  }
  function updateHarvest(id, patch) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, harvests: (d.pepper.harvests || []).map((h) => (h.id === id ? { ...h, ...patch } : h)) } }));
  }
  function addHarvestPayment(harvestId, payment) {
    setData((d) => touch({ ...d, pepper: { ...d.pepper, harvests: (d.pepper.harvests || []).map((h) => h.id === harvestId ? { ...h, payments: [...(h.payments || []), payment] } : h) } }));
  }

  /* ---- Goats ---- */
  function addGoat(entry) {
    setData((d) => touch({ ...d, goats: { ...d.goats, animals: [...(d.goats.animals || []), entry] } }));
  }
  function updateGoat(id, patch) {
    setData((d) => touch({ ...d, goats: { ...d.goats, animals: (d.goats.animals || []).map((a) => (a.id === id ? { ...a, ...patch } : a)) } }));
  }
  function deleteGoat(id) {
    setData((d) => touch({ ...d, goats: { ...d.goats, animals: (d.goats.animals || []).filter((a) => a.id !== id) } }));
  }
  function addHeat(entry) {
    setData((d) => touch({ ...d, goats: { ...d.goats, heats: [...(d.goats.heats || []), entry] } }));
  }
  function deleteHeat(id) {
    setData((d) => touch({ ...d, goats: { ...d.goats, heats: (d.goats.heats || []).filter((r) => r.id !== id) } }));
  }
  function addMating(entry) {
    setData((d) => touch({ ...d, goats: { ...d.goats, matings: [...(d.goats.matings || []), entry] } }));
  }
  function deleteMating(id) {
    setData((d) => touch({ ...d, goats: { ...d.goats, matings: (d.goats.matings || []).filter((r) => r.id !== id) } }));
  }
  function addKidding(entry) {
    setData((d) => touch({ ...d, goats: { ...d.goats, kiddings: [...(d.goats.kiddings || []), entry] } }));
  }
  function deleteKidding(id) {
    setData((d) => touch({ ...d, goats: { ...d.goats, kiddings: (d.goats.kiddings || []).filter((r) => r.id !== id) } }));
  }
  function addKidMortality(entry) {
    setData((d) => touch({ ...d, goats: { ...d.goats, kidMortality: [...(d.goats.kidMortality || []), entry] } }));
  }
  function deleteKidMortality(id) {
    setData((d) => touch({ ...d, goats: { ...d.goats, kidMortality: (d.goats.kidMortality || []).filter((r) => r.id !== id) } }));
  }
  function addGoatHealth(entry) {
    setData((d) => touch({ ...d, goats: { ...d.goats, health: [...(d.goats.health || []), entry] } }));
  }
  function deleteGoatHealth(id) {
    setData((d) => touch({ ...d, goats: { ...d.goats, health: (d.goats.health || []).filter((r) => r.id !== id) } }));
  }
  function addGoatWeight(entry) {
    setData((d) => touch({ ...d, goats: { ...d.goats, weights: [...(d.goats.weights || []), entry] } }));
  }
  function deleteGoatWeight(id) {
    setData((d) => touch({ ...d, goats: { ...d.goats, weights: (d.goats.weights || []).filter((r) => r.id !== id) } }));
  }
  function addGoatSale(entry) {
    setData((d) => touch({ ...d, goats: { ...d.goats, sales: [...(d.goats.sales || []), { ...entry, paymentStatus: entry.paymentStatus || 'paid', payments: entry.payments || [] }] } }));
    if (entry.animalId) updateGoat(entry.animalId, { status: 'sold' });
  }
  function updateGoatSale(id, patch) {
    setData((d) => touch({ ...d, goats: { ...d.goats, sales: (d.goats.sales || []).map((r) => (r.id === id ? { ...r, ...patch } : r)) } }));
  }
  function addGoatSalePayment(saleId, payment) {
    setData((d) => touch({ ...d, goats: { ...d.goats, sales: (d.goats.sales || []).map((r) => r.id === saleId ? { ...r, payments: [...(r.payments || []), payment] } : r) } }));
  }
  function deleteGoatSale(id) {
    setData((d) => touch({ ...d, goats: { ...d.goats, sales: (d.goats.sales || []).filter((r) => r.id !== id) } }));
  }

  if (showCloudSetup) {
    return (
      <CloudSetupScreen
        onDone={() => { setCloudReady(isCloudConfigured()); setShowCloudSetup(false); }}
        onCancel={() => setShowCloudSetup(false)}
      />
    );
  }

  // Cloud is configured but nobody is signed in — show the login screen.
  if (cloudReady && !user) {
    return <AuthScreen onSignedIn={handleSignedIn} onSetupCloud={() => setShowCloudSetup(true)} />;
  }

  return (
    <EggStockContext.Provider value={eggStockCtx}>
    <div className="app">
      <InstallPrompt />
      <div className="workspace-switch">
        <button
          className={`ws-btn${workspace === 'poultry' ? ' active' : ''}`}
          onClick={() => { setWorkspace('poultry'); setModal(null); }}
        >Poultry</button>
        <button
          className={`ws-btn${workspace === 'pepper' ? ' active pepper' : ''}`}
          onClick={() => { setWorkspace('pepper'); setModal(null); }}
        >{(data.pepper?.enterpriseName) || 'Bell Pepper Fields'}</button>
        <button
          className={`ws-btn${workspace === 'goats' ? ' active goats' : ''}`}
          onClick={() => { setWorkspace('goats'); setModal(null); }}
        >Goats</button>
        <button
          className={`ws-btn${workspace === 'custom' ? ' active' : ''}`}
          onClick={() => { setWorkspace('custom'); setModal(null); }}
        >My Farms</button>
        <button
          className={`ws-btn${workspace === 'farm' ? ' active' : ''}`}
          onClick={() => { setWorkspace('farm'); setModal(null); }}
        >Whole Farm</button>
        <button
          className={`ws-btn${workspace === 'financials' ? ' active' : ''}`}
          onClick={() => { setWorkspace('financials'); setModal(null); }}
        >💰 Financials</button>
        <button
          className={`ws-btn${workspace === 'egg_market' ? ' active' : ''}`}
          onClick={() => { setWorkspace('egg_market'); setModal(null); }}
        >🥚 Egg Market</button>
        <button
          className={`ws-btn${workspace === 'egg_stock' ? ' active' : ''}`}
          onClick={() => { setWorkspace('egg_stock'); setModal(null); }}
        >📦 Egg Stock</button>
      </div>

      {/* ── Global search + notification bell + tools ── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '8px 14px', background: 'rgba(0,0,0,0.25)',
        borderBottom: '1px solid rgba(212,165,55,0.12)',
      }}>
        <GlobalSearch data={data} flocks={data.flocks || []} onNavigate={handleNavigate} />
        <NotificationBell alerts={notifications} onNavigate={handleNavigate} />
        {/* WhatsApp quick-share */}
        <button
          title="Share farm summary via WhatsApp"
          onClick={() => {
            const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 7);
            const recent7 = data.dailyLog.filter((r) => new Date(r.date) >= cutoff);
            const w7 = recent7.reduce((s, r) => s + (Number(r.mortality) || 0), 0);
            const f7 = recent7.reduce((s, r) => s + (Number(r.feedGiven) || 0), 0);
            const e7 = recent7.reduce((s, r) => s + (Number(r.eggs) || 0), 0);
            const msg = [
              `🌾 *${data.farmProfile.farmName || 'AI Farms'} — Weekly Summary*`,
              `📅 ${fmtDate(todayISO())} · ${activeFlock.flockName}`,
              ``,
              `🐔 Birds: ${num(currentBirds)} (${num(survivalRate, 1)}% survival)`,
              `💀 Deaths (7d): ${num(w7)}`,
              `🌾 Feed used (7d): ${num(f7, 1)} kg`,
              `🥚 Eggs (7d): ${num(e7)}`,
              `📦 Feed in store: ${feedBalance != null ? num(feedBalance, 1) + ' kg' : '—'}`,
              `💰 Revenue: GH₵ ${num(totalRevenue, 2)}`,
              `📈 Margin: GH₵ ${num(flockMargin, 2)}`,
            ].join('\n');
            window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
          }}
          style={{ background: '#25D366', border: 'none', color: '#fff', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontSize: 16, flexShrink: 0, lineHeight: 1 }}
        >💬</button>
        {/* Theme toggle */}
        <button
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          onClick={toggleTheme}
          style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)', color: '#D4A537', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontSize: 16, flexShrink: 0, lineHeight: 1 }}
        >{theme === 'dark' ? '☀️' : '🌙'}</button>
        {/* Tool shortcuts */}
        <button title="Buyer Phonebook" onClick={() => setShowBuyerBook(true)}
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#ccc', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontSize: 15, flexShrink: 0 }}>📒</button>
        <button title="Medicine / Drug Stock" onClick={() => setShowDrugStock(true)}
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#ccc', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontSize: 15, flexShrink: 0 }}>💊</button>
        <button title="Revenue Goals" onClick={() => setShowGoalTracker(true)}
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#ccc', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontSize: 15, flexShrink: 0 }}>🎯</button>
        {/* Daily Farm Tasks */}
        {(() => {
          const today = todayISO();
          const todayTasks = (data.dailyTasks || []).filter((t) => t.date === today);
          const doneCnt = todayTasks.filter((t) => t.done).length;
          const hasPending = todayTasks.length > 0 && doneCnt < todayTasks.length;
          return (
            <button
              title={`Daily Farm Tasks${todayTasks.length > 0 ? ` — ${doneCnt}/${todayTasks.length} done today` : ''}`}
              onClick={() => setShowDailyTasks(true)}
              style={{
                background: hasPending ? 'rgba(212,165,55,0.18)' : 'rgba(255,255,255,0.06)',
                border: `1px solid ${hasPending ? 'rgba(212,165,55,0.5)' : 'rgba(255,255,255,0.1)'}`,
                color: hasPending ? '#D4A537' : '#ccc',
                borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontSize: 15, flexShrink: 0,
                position: 'relative',
              }}
            >
              ✅
              {hasPending && (
                <span style={{
                  position: 'absolute', top: -4, right: -4,
                  background: '#D4A537', color: '#000', borderRadius: '50%',
                  fontSize: 10, fontWeight: 700, width: 16, height: 16,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1,
                }}>{todayTasks.length - doneCnt}</span>
              )}
            </button>
          );
        })()}
        {/* Running / Petty Costs */}
        <button
          title="Running Costs — petty expenses per farm"
          onClick={() => setShowPettyCosts(true)}
          style={{
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
            color: '#ccc', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontSize: 15, flexShrink: 0,
          }}
        >🧾</button>
        {/* Weekly Farm Summary */}
        <button
          title="Week in Review — farm summary report"
          onClick={() => setShowWeeklySummary(true)}
          style={{
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
            color: '#ccc', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontSize: 15, flexShrink: 0,
          }}
        >📊</button>
      </div>

      {/* ── Farm Advisor floating button ── */}
      {(() => {
        const advAlerts = runAdvisor(data);
        const critCount = advAlerts.filter((a) => a.severity === 'critical').length;
        const warnCount = advAlerts.filter((a) => a.severity === 'warning').length;
        const badgeCount = critCount + warnCount;
        const badgeColor = critCount > 0 ? '#ff5252' : '#D4A537';
        return (
          <button
            title="Farm Advisor — monitoring alerts and recommendations"
            onClick={() => setShowAdvisor(true)}
            style={{
              position: 'fixed', bottom: 24, right: 18, zIndex: 9000,
              width: 54, height: 54, borderRadius: '50%',
              background: critCount > 0 ? 'rgba(198,40,40,0.9)' : warnCount > 0 ? 'rgba(212,165,55,0.9)' : 'rgba(30,30,30,0.95)',
              border: `2px solid ${critCount > 0 ? '#ff5252' : warnCount > 0 ? '#D4A537' : 'rgba(212,165,55,0.4)'}`,
              boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
              cursor: 'pointer', fontSize: 22, display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'transform 0.15s',
            }}
          >
            🌱
            {badgeCount > 0 && (
              <span style={{
                position: 'absolute', top: -4, right: -4,
                background: badgeColor, color: '#000',
                borderRadius: '50%', width: 20, height: 20,
                fontSize: 11, fontWeight: 800,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>{badgeCount > 9 ? '9+' : badgeCount}</span>
            )}
          </button>
        );
      })()}

      {showAdvisor && (
        <AdvisorPanel
          data={data}
          onClose={() => setShowAdvisor(false)}
          onNavigate={(action) => {
            if (action?.workspace) { setWorkspace(action.workspace); setModal(null); }
            if (action?.tab) setTab(action.tab);
          }}
        />
      )}

      {showBuyerBook && (
        <BuyerPhonebook
          buyers={data.buyers || []}
          onSave={saveBuyer}
          onDelete={deleteBuyer}
          onClose={() => setShowBuyerBook(false)}
        />
      )}
      {showDrugStock && (
        <DrugStockPanel
          items={data.drugStock || []}
          onSave={saveDrugStock}
          onAdjust={adjustDrugStock}
          onDelete={deleteDrugStock}
          onClose={() => setShowDrugStock(false)}
        />
      )}
      {showGoalTracker && (
        <RevenueGoalTracker
          goals={data.revenueGoals || []}
          data={data}
          onSave={saveRevenueGoal}
          onDelete={deleteRevenueGoal}
          onClose={() => setShowGoalTracker(false)}
        />
      )}
      {showDailyTasks && (
        <DailyTasksPanel
          tasks={data.dailyTasks || []}
          pepperFields={data.pepper?.fields || []}
          onSave={saveDailyTask}
          onToggle={toggleDailyTask}
          onDelete={deleteDailyTask}
          onUpdate={updateDailyTask}
          onPush={pushDailyTask}
          onSendToSpray={sendTaskToSpray}
          onClose={() => setShowDailyTasks(false)}
        />
      )}
      {showPettyCosts && (
        <PettyCostPanel
          costs={data.pettyCosts || []}
          fuelExpenses={(data.expenses || []).filter((e) => e.category === 'Fuel')}
          pepperFields={data.pepper?.fields || []}
          onAdd={addPettyCost}
          onDelete={deletePettyCost}
          onClose={() => setShowPettyCosts(false)}
        />
      )}
      {showWeeklySummary && (
        <WeeklySummaryPanel
          data={data}
          onClose={() => setShowWeeklySummary(false)}
        />
      )}

      <SyncBar
        sync={sync}
        user={user}
        cloudReady={cloudReady}
        profileName={profileName}
        farmName={farmName}
        onSetupCloud={() => setShowCloudSetup(true)}
        onSync={() => syncNow('auto')}
        onPull={() => syncNow('pull')}
        onSignOut={handleSignOut}
        onSwitchProfile={onSwitchProfile}
        onEditProfile={() => setShowProfileForm(true)}
      />

      {sync.message && sync.message.includes('restored automatically') && (
        <div className="stale-banner" style={{ marginBottom: 18, borderColor: 'rgba(122, 154, 102, 0.5)' }}>
          🌱 <span>
            This device had far less data than your cloud account, so the app pulled your real data back
            down automatically instead of overwriting it. If anything looks missing, check{' '}
            <strong>Backup</strong> or your Supabase <code>farm_state_history</code> table for older versions.
          </span>
        </div>
      )}

      {workspace === 'poultry' && (<>
      <header className="header">
        <div>
          <p className="brand-eyebrow">{data.farmProfile.farmName || 'My Farm'} · Poultry Operations</p>
          <h1 className="brand-title">{activeFlock.flockName}</h1>
          <p className="brand-sub">
            {activeFlock.breed} · started {fmtDate(activeFlock.startDate)} · {activeFlock.location}
            {' '}<button className="link-btn" onClick={() => setModal(`flock:${activeFlock.id}`)}>Edit flock</button>
          </p>
        </div>
        <div className="day-stamp">
          <DayRing pct={survivalRate ? survivalRate / 100 : 1} />
          <div>
            <div className="num">Day {dayNumber} <span className="week-chip">Wk {weekNumber}</span></div>
            <div className="label">{num(survivalRate, 1)}% survival</div>
          </div>
        </div>
      </header>

      {currentBirds === 0 && activeFlock.status !== 'completed' && (
        <div className="stale-banner" style={{ marginBottom: 18, borderColor: 'rgba(122, 154, 102, 0.5)' }}>
          ✓ <span>
            <strong>{activeFlock.flockName}</strong> shows 0 birds — fully sold, culled, or moved on?
            Its Daily Log, Sales &amp; Profit, and every record stay exactly as they are either way; marking
            it Completed just clears it from your everyday flock switcher.
          </span>
          <button className="btn btn-green" style={{ marginLeft: 12 }} onClick={() => saveFlock({ ...activeFlock, status: 'completed' })}>
            Mark Completed
          </button>
        </div>
      )}

      <div className="seg-row">
        <div className="flock-seg">
          {data.flocks
            .filter((f) => f.status !== 'completed' || showCompletedFlocks || f.id === activeFlockId)
            .map((f) => (
              <button key={f.id} className={activeFlockId === f.id ? 'active' : ''} onClick={() => { setActiveFlockId(f.id); setModal(null); }}>
                {f.flockName}{f.status === 'completed' ? ' ✓' : ''}
              </button>
            ))}
          <button className="seg-add" onClick={() => setModal('flock:new')} title="Add a flock / new batch">+ Flock</button>
          {data.flocks.some((f) => f.status === 'completed') && (
            <button className="seg-add" onClick={() => setShowCompletedFlocks((v) => !v)}>
              {showCompletedFlocks ? 'Hide completed' : 'Show completed'}
            </button>
          )}
        </div>
        <div className="data-tools">
          <button className="btn" onClick={backupData} title="Download all data as a backup file">⤓ Backup</button>
          <button className="btn" onClick={() => restoreInputRef.current && restoreInputRef.current.click()} title="Restore from a backup file">⤒ Restore</button>
          <button className="btn" onClick={() => setShowAutoBackups(true)} title="Automatic daily backups kept on this device">🕒 Auto backups</button>
          <input
            ref={restoreInputRef} type="file" accept="application/json,.json" style={{ display: 'none' }}
            onChange={(e) => { if (e.target.files[0]) restoreData(e.target.files[0]); e.target.value = ''; }}
          />
        </div>
      </div>

      {saveIssue && (
        <div className="stale-banner" style={{ borderColor: '#e05c5c' }}>
          {saveIssue === 'failed'
            ? '⚠ This device could not save your latest changes (storage is full or blocked). A safety copy was kept, but act now:'
            : '⚠ Storage on this device is almost full (usually from photos). Saving will start failing soon:'}
          {' '}
          <button className="link-btn" onClick={backupData}>Download backup</button>
          {' · '}
          <button className="link-btn" onClick={shrinkPhotos} disabled={photoBusy}>{photoBusy ? 'Shrinking…' : 'Shrink photos'}</button>
          {' · '}
          <button className="link-btn" onClick={() => setShowAutoBackups(true)}>Automatic backups</button>
        </div>
      )}
      {isStale && (
        <div className="stale-banner">
          ⚠ <span>No daily log entries in <strong>{daysSinceLastEntry} days</strong> (last entry {fmtDate(latest.date)}). Numbers below may be out of date — log today's count to catch up.</span>
        </div>
      )}

      <nav className="tabs">
        {[
          ['dashboard', 'Dashboard'],
          ['log', 'Daily Log'],
          ['feed', 'Feed & Inventory'],
          ['mix', 'Feed Mix'],
          ['litter', 'Litter & Manure'],
          ['growth', 'Growth'],
          ...(activeFlock.type === 'layer' ? [['laying', 'Laying & Eggs']] : []),
          ['sales', 'Sales & Profit'],
          ['advances', 'Buyer Advances'],
          ['brooding', '🐣 Brooding'],
          ['health', 'Health'],
          ['reminders', 'Reminders'],
        ].map(([id, label]) => (
          <button key={id} className={`tab${tab === id ? ' active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>

      {tab === 'dashboard' && eggAlertsNode}
      {tab === 'dashboard' && activeFlock.type === 'layer' && (
        <LayerPlanCard
          flock={activeFlock}
          today={todayStr}
          currentBirds={currentBirds}
          hasEggs={totalEggs > 0}
          sampleG={latestSample && latestSample.avgWeightG}
          checks={(data.planChecks || []).filter((c) => c.flockId === activeFlock.id)}
          onToggle={togglePlanCheck}
          onSetBreed={setLayerBreed}
        />
      )}
      {tab === 'dashboard' && (
        <DashboardTab
          currentBirds={currentBirds}
          totalMortality={totalMortality}
          survivalRate={survivalRate}
          totalFeed={totalFeed}
          feedBalance={feedBalance}
          totalFeedCost={totalFeedCost}
          feedCostPerBird={feedCostPerBird}
          henDayPct={henDayPct}
          totalEggs={totalEggs}
          totalCracked={totalCracked}
          eggsToday={eggsToday}
          eggsThisWeek={eggsThisWeek}
          eggOpenOrders={((data.eggMarket && data.eggMarket.orders) || []).filter((o) => o.status === 'Pending' || o.status === 'Partial')}
          eggCustomers={(data.eggMarket && data.eggMarket.customers) || []}
          onAddEggOrder={addEggOrder}
          onDeliverEggOrder={markEggOrderDelivered}
          weeksToPOL={weeksToPOL}
          polWeek={POL_WEEK}
          currentFeedPhase={currentFeedPhase}
          standardWeight={standardWeight}
          latestSample={latestSample}
          flockType={activeFlock.type}
          fcr={fcr}
          fcrTarget={fcrTarget}
          totalRevenue={totalRevenue}
          flockCost={flockCost}
          flockMargin={flockMargin}
          feedDaysLeft={feedDaysLeft}
          avgDailyFeed={avgDailyFeed}
          daysSinceLitterChange={daysSinceLitterChange}
          litterCondition={litterCondition}
          litterDue={litterDue}
          manureHarvested={manureHarvested}
          mortalityByCause={mortalityByCause}
          chartData={chartData}
          feedChartData={feedChartData}
          growthChartData={growthChartData}
          vaxStatus={vaxStatus}
          vaxPending={vaxPending}
          revenueChartData={revenueChartData}
          onExport={exportWeeklyReport}
          flockBudget={activeFlock.budget || {}}
          flockCostBreakdown={{
            chicks: Number(activeFlock.setupCost) || 0,
            feed: totalFeedCost,
            meds: (data.meds || []).filter((m) => m.flockId === activeFlock.id).reduce((s, m) => s + (Number(m.cost) || 0), 0),
            litter: litterCost,
            labour: flockRunning + flockPettyCost + (activeFlock.broodingFuelCosts || []).reduce((s, f) => s + (Number(f.cost) || 0), 0),
          }}
          onSetFlockBudget={(budget) => saveFlock({ ...activeFlock, budget })}
        />
      )}

      {tab === 'log' && (
        <LogTab
          dailyLog={[...dailyLog].reverse()}
          flockStartDate={activeFlock.startDate}
          onAdd={() => { setEditingLog(null); setModal('log'); }}
          onEdit={(entry) => { setEditingLog(entry); setModal('log'); }}
          onDelete={deleteDailyLog}
          onLogDestroyed={({ date, count, cause, matchEntry }) => {
            if (matchEntry) {
              // patch the existing entry — add to any existing cracked count
              const prev = Number(matchEntry.eggsCracked) || 0;
              updateDailyLog(matchEntry.id, {
                eggsCracked: prev + count,
                crackedCause: cause,
              });
            } else {
              // no log entry for that date — store as a standalone destroyed-eggs note
              addDailyLog({
                id: newId(),
                date,
                flockId: activeFlock.id,
                opening: latest ? latest.closing : activeFlock.initialBirds,
                mortality: 0,
                culls: 0,
                closing: latest ? latest.closing : activeFlock.initialBirds,
                eggs: null,
                eggsCracked: count,
                crackedCause: cause,
                notes: `Destroyed eggs logged: ${cause}`,
              });
            }
          }}
        />
      )}

      {tab === 'feed' && (
        <FeedTab
          feed={[...feed].reverse()}
          ledger={[...feedLedger].reverse()}
          feedDaysLeft={feedDaysLeft}
          avgDailyFeed={avgDailyFeed}
          feedBalance={feedBalance}
          onAdd={() => { setEditingFeed(null); setModal('feed'); }}
          onEdit={(entry) => { setEditingFeed(entry); setModal('feed'); }}
          onDelete={deleteFeed}
        />
      )}

      {tab === 'mix' && (
        <FeedMixTab
          recipes={data.recipes || []}
          flock={activeFlock}
          onSave={saveRecipe}
          onDelete={deleteRecipe}
        />
      )}

      {tab === 'litter' && (
        <LitterTab
          rows={[...litter].reverse()}
          daysSinceChange={daysSinceLitterChange}
          condition={litterCondition}
          due={litterDue}
          manureHarvested={manureHarvested}
          litterCost={litterCost}
          onAdd={() => { setEditingLitter(null); setModal('litter'); }}
          onEdit={(entry) => { setEditingLitter(entry); setModal('litter'); }}
          onDelete={deleteLitter}
        />
      )}

      {tab === 'growth' && (
        <GrowthTab
          weightSamples={[...weightSamples].reverse()}
          growthChartData={growthChartData}
          feedStandard={flockStandard}
          flockType={activeFlock.type}
          onAdd={() => setModal('weight')}
        />
      )}

      {tab === 'laying' && (
        <LayingEggsTab
          actualFirstEggDate={actualFirstEggDate}
          daysSinceFirstEgg={daysSinceFirstEgg}
          weeksToPOL={weeksToPOL}
          polWeek={POL_WEEK}
          henDayPct={henDayPct}
          weeklyLayPct={weeklyLayPct}
          monthlyLayPct={monthlyLayPct}
          standardLayPct={standardLayPct}
          layTrendData={layTrendData}
          layPeak={layPeak}
          eggLedger={[...eggLedger].reverse()}
          eggsInStock={eggsInStock}
          eggTotals={farmEgg.totals}
          totalEggs={totalEggs}
          totalCracked={totalCracked}
          eggRevenue={eggRevenue}
          eggRevenueToday={eggRevenueToday}
          eggRevenueWeek={eggRevenueWeek}
          eggRevenueMonth={eggRevenueMonth}
          avgEggPrice={avgEggPrice}
          costPerEgg={costPerEgg}
          eggMarginPerEgg={eggMarginPerEgg}
          crackedValueLost={crackedValueLost}
          layDropAlert={layDropAlert}
          growerLayerMismatch={growerLayerMismatch}
          totalGradeA={dailyLog.reduce((s, r) => s + (Number(r.gradeA) || 0), 0)}
          totalGradeB={dailyLog.reduce((s, r) => s + (Number(r.gradeB) || 0), 0)}
        />
      )}

      {tab === 'sales' && (
        <SalesTab
          sales={[...sales].reverse()}
          flock={activeFlock}
          totalRevenue={totalRevenue}
          flockCost={flockCost}
          flockMargin={flockMargin}
          totalFeedCost={totalFeedCost}
          litterCost={litterCost}
          coopCharge={coopCharge}
          coopInvested={coopInvested}
          flockRunning={flockRunning}
          flockPettyCost={flockPettyCost}
          feedRecords={feed}
          litterRecords={litter}
          allPettyCosts={data.pettyCosts || []}
          allFlockExpenses={flockExpenses}
          onAdd={() => setModal('sale')}
          onEditFlock={() => setModal(`flock:${activeFlock.id}`)}
          onInvoice={openInvoiceFromSale}
          onUpdateSale={updateSale}
          onLogPayment={addSalePayment}
        />
      )}

      {tab === 'advances' && (
        <BuyerAdvancesTab
          advances={data.buyerAdvances || []}
          onAdd={addBuyerAdvance}
          onUpdate={updateBuyerAdvance}
          onDelete={deleteBuyerAdvance}
          onAddSale={addSale}
        />
      )}

      {tab === 'reminders' && (
        <RemindersTab
          reminders={data.reminders || []}
          scope="poultry"
          autoItems={[
            ...reminderItems(activeFlock, todayStr, data.planChecks || []),
            ...vaxPending.map((v) => ({
              id: `vax-${v.id}`,
              title: `${v.disease || v.vaccine} vaccination — confirm in Health`,
              dueDate: v.dueDate,
              daysLeft: v.daysLeft,
              source: activeFlock.flockName,
            })),
            ...(feedDaysLeft != null && feedDaysLeft <= 7 ? [{
              id: 'feed-runout',
              title: `Reorder feed — about ${feedDaysLeft} day(s) left in store`,
              dueDate: addDaysISO(todayISO(), Math.max(feedDaysLeft - 2, 0)),
              source: activeFlock.flockName,
            }] : []),
            ...(litterDue ? [{
              id: 'litter-due',
              title: `Litter change due (${daysSinceLitterChange} days since last)`,
              dueDate: todayISO(),
              source: activeFlock.flockName,
            }] : []),
            ...(litterCondition === 'Wet' || litterCondition === 'Caked' ? [{
              id: 'litter-condition',
              title: `Litter logged as ${litterCondition.toLowerCase()} — turn or top up to avoid ammonia`,
              dueDate: todayISO(),
              source: activeFlock.flockName,
            }] : []),
            ...meds
              .map((m) => ({ med: m, status: medCourseStatus(m) }))
              .filter(({ med, status }) => status.activeToday && !(med.daysGiven || []).includes(todayISO()) && !status.complete)
              .map(({ med, status }) => ({
                id: `med-${med.id}-${todayISO()}`,
                title: `Give ${med.drug} — day ${status.givenCount + 1} of ${status.total}`,
                dueDate: todayISO(),
                source: activeFlock.flockName,
              })),
            ...(layDropAlert ? [{
              id: 'lay-drop',
              title: `Laying rate has dropped this week — now averaging ${num(weeklyLayPct, 1)}%`,
              dueDate: todayISO(),
              source: activeFlock.flockName,
            }] : []),
            ...(growerLayerMismatch ? [{
              id: 'grower-layer-mismatch',
              title: 'Eggs have started — confirm the feeder actually has Layer feed in it',
              dueDate: todayISO(),
              source: activeFlock.flockName,
            }] : []),
          ]}
          onAdd={() => setModal('reminder')}
          onToggle={toggleReminder}
          onDelete={deleteReminder}
        />
      )}

      {tab === 'brooding' && (
        <BroodingTab
          flock={activeFlock}
          onSaveFlock={saveFlock}
        />
      )}

      {tab === 'health' && (
        <HealthTab
          meds={meds}
          vax={[...vaxSchedule].reverse()}
          vaxStatus={vaxStatus}
          vaxPending={vaxPending}
          flock={activeFlock}
          onSetVaxStatus={setVaxStatus}
          onDeleteVax={deleteVax}
          onLoadTemplate={applyVaxTemplate}
          onAddMed={() => setModal('med')}
          onAddVax={() => setModal('vax')}
          onToggleMedDay={toggleMedDay}
          onDeleteMed={deleteMed}
        />
      )}

      {modal === 'log' && (
        <LogForm
          entry={editingLog}
          lastClosing={latest ? latest.closing : activeFlock.initialBirds}
          flockStartDate={activeFlock.startDate}
          onClose={() => { setModal(null); setEditingLog(null); }}
          onSave={(e) => {
            if (editingLog) updateDailyLog(editingLog.id, e);
            else addDailyLog(e);
            setModal(null);
            setEditingLog(null);
          }}
        />
      )}
      {modal === 'feed' && (
        <FeedForm
          entry={editingFeed}
          lastBalance={feedBalance}
          onClose={() => { setModal(null); setEditingFeed(null); }}
          onSave={(e) => {
            if (editingFeed) updateFeed(editingFeed.id, e);
            else addFeed(e);
            setModal(null);
            setEditingFeed(null);
          }}
        />
      )}
      {modal === 'med' && (
        <MedForm onClose={() => setModal(null)} onSave={(e) => { addMed(e); setModal(null); }} />
      )}
      {modal === 'vax' && (
        <VaxForm flockStartDate={activeFlock.startDate} onClose={() => setModal(null)} onSave={(e) => { addVax(e); setModal(null); }} />
      )}
      {modal === 'weight' && (
        <WeightForm onClose={() => setModal(null)} onSave={(e) => { addWeightSample(e); setModal(null); }} />
      )}
      {modal === 'sale' && (
        <SaleForm flock={activeFlock} onClose={() => setModal(null)} onSave={(e) => { addSale(e); setModal(null); }} />
      )}
      {modal === 'litter' && (
        <LitterForm
          entry={editingLitter}
          fields={data.pepper.fields}
          onClose={() => { setModal(null); setEditingLitter(null); }}
          onSave={(e) => {
            if (editingLitter) updateLitter(editingLitter.id, e);
            else addLitter(e);
            setModal(null);
            setEditingLitter(null);
          }}
        />
      )}
      {modal === 'reminder' && (
        <ReminderForm scope="poultry" onClose={() => setModal(null)} onSave={(e) => { addReminder(e); setModal(null); }} />
      )}
      {modal && modal.startsWith('flock:') && (
        <FlockForm
          flock={modal === 'flock:new' ? null : data.flocks.find((f) => f.id === modal.split(':')[1])}
          existingIds={data.flocks.map((f) => f.id)}
          onClose={() => setModal(null)}
          onSave={(f) => { saveFlock(f); setModal(null); }}
        />
      )}
      </>)}

      {workspace === 'pepper' && (
        <PepperWorkspace
          pepper={data.pepper}
          farmProfile={data.farmProfile}
          reminders={data.reminders || []}
          expenses={data.expenses || []}
          onUpdateField={updateField}
          onRenameField={(id, name) => updateField(id, { name })}
          onRenameEnterprise={updatePepperEnterpriseName}
          onAddField={addPepperField}
          onDeleteField={deletePepperField}
          onAddScouting={addScouting}
          onAddSpray={addSpray}
          onAddHarvest={addHarvest}
          onAddInput={addInput}
          onUpdateInput={updateInput}
          onDeleteInput={deleteInput}
          onAddReminder={addReminder}
          onToggleReminder={toggleReminder}
          onDeleteReminder={deleteReminder}
          onAddManureReading={addManureReading}
          onDeleteManureReading={deleteManureReading}
          onAddSoilReading={addSoilReading}
          onDeleteSoilReading={deleteSoilReading}
          onStartNewBatch={startNewBatch}
          onDeleteBatch={deleteBatch}
          onAddNurseryBatch={addNurseryBatch}
          onUpdateNurseryBatch={updateNurseryBatch}
          onDeleteNurseryBatch={deleteNurseryBatch}
          onTransplantNurseryBatch={transplantNurseryBatch}
          onInvoiceHarvest={openInvoiceFromHarvest}
          onUpdateHarvest={updateHarvest}
          onHarvestPayment={addHarvestPayment}
          onSendEventToTask={sendSprayEventToTask}
          onAddCropExpense={addCropExpense}
          onUpdateCropExpense={updateCropExpense}
          onDeleteCropExpense={deleteCropExpense}
          onAddCustomProduct={addCustomSprayProduct}
          onDeleteCustomProduct={deleteCustomSprayProduct}
        />
      )}

      {workspace === 'goats' && (
        <GoatWorkspace
          goats={data.goats}
          farmProfile={data.farmProfile}
          reminders={data.reminders || []}
          expenses={data.expenses || []}
          onAddGoat={addGoat}
          onUpdateGoat={updateGoat}
          onDeleteGoat={deleteGoat}
          onAddHeat={addHeat}
          onDeleteHeat={deleteHeat}
          onAddMating={addMating}
          onDeleteMating={deleteMating}
          onAddKidding={addKidding}
          onDeleteKidding={deleteKidding}
          onAddKidMortality={addKidMortality}
          onDeleteKidMortality={deleteKidMortality}
          onAddHealth={addGoatHealth}
          onDeleteHealth={deleteGoatHealth}
          onAddWeight={addGoatWeight}
          onDeleteWeight={deleteGoatWeight}
          onAddSale={addGoatSale}
          onDeleteSale={deleteGoatSale}
          onUpdateSale={updateGoatSale}
          onLogPayment={addGoatSalePayment}
          onAddReminder={addReminder}
          onToggleReminder={toggleReminder}
          onDeleteReminder={deleteReminder}
          onInvoiceSale={openInvoiceFromGoatSale}
        />
      )}

      {workspace === 'custom' && (
        <FarmsWorkspace
          farms={data.customFarms || []}
          reminders={data.reminders || []}
          onAddFarm={addCustomFarm}
          onUpdateFarm={updateCustomFarm}
          onDeleteFarm={deleteCustomFarm}
          onAddField={addCustomFarmField}
          onUpdateField={updateCustomFarmField}
          onDeleteField={deleteCustomFarmField}
          onAddReminder={addReminder}
          onAddScouting={customScoutingH.add}
          onDeleteScouting={customScoutingH.delete}
          onAddHarvest={customHarvestH.add}
          onDeleteHarvest={customHarvestH.delete}
          onAddHealthLog={customHealthH.add}
          onDeleteHealthLog={customHealthH.delete}
          onAddFeedLog={customFeedH.add}
          onDeleteFeedLog={customFeedH.delete}
          onAddSale={customSalesH.add}
          onDeleteSale={customSalesH.delete}
          onUpdateCustomSale={updateCustomSale}
          onAddCustomSalePayment={addCustomSalePayment}
        />
      )}

      {workspace === 'farm' && (
        <FarmWorkspace
          data={data}
          onAddExpense={addExpense}
          onUpdateExpense={updateExpense}
          onDeleteExpense={deleteExpense}
          onSaveStaff={saveStaff}
          onDeleteStaff={deleteStaff}
          onNewInvoice={() => setInvoicePrefill({ kind: 'invoice', date: todayISO(), buyerName: '', item: '', quantity: '', unitPrice: '', amount: '' })}
          onDeleteInvoice={deleteInvoice}
          onAddBsfBatch={addBsfBatch}
          onUpdateBsfBatch={updateBsfBatch}
          onDeleteBsfBatch={deleteBsfBatch}
          onAddOwnerLoan={addOwnerLoan}
          onUpdateOwnerLoan={updateOwnerLoan}
          onDeleteOwnerLoan={deleteOwnerLoan}
          onAddLoanRepayment={addLoanRepayment}
          onDeleteLoanRepayment={deleteLoanRepayment}
          onSaveExpenseTemplate={saveExpenseTemplate}
          onDeleteExpenseTemplate={deleteExpenseTemplate}
          onApplyExpenseTemplate={applyExpenseTemplate}
        />
      )}

      {workspace === 'financials' && (
        <React.Suspense fallback={<p className="stat-foot" style={{ padding: 16 }}>Loading Financials…</p>}>
        <FinancialsModule
          data={data}
          sales={data.sales || []}
          expenses={data.expenses || []}
          pepperHarvests={data.pepper?.harvests || []}
          goatSales={data.goats?.sales || []}
          customFarms={data.customFarms || []}
          flocks={data.flocks || []}
          farmProfile={data.farmProfile}
        />
        </React.Suspense>
      )}

      {workspace === 'egg_stock' && (
        <React.Suspense fallback={<p className="stat-foot" style={{ padding: 16 }}>Loading Egg Stock…</p>}>
          <EggStockModule
            data={data}
            crateSize={CRATE_SIZE}
            settings={eggSettings}
            onUpdate={(fn) => setData((d) => touch(fn(d)))}
          />
        </React.Suspense>
      )}

      {workspace === 'egg_market' && (
        <React.Suspense fallback={<p className="stat-foot" style={{ padding: 16 }}>Loading Egg Market…</p>}>
          <EggMarketModule
            alerts={eggAlertsNode}
            data={data}
            flocks={data.flocks || []}
            stockPieces={eggsInStock}
            layerBirds={layerBirdCount}
            onSave={(patch) => setData((d) => touch({ ...d, ...patch }))}
          />
        </React.Suspense>
      )}

      {modal === 'sync' && null}
      {showAutoBackups && (
        <AutoBackupsModal
          profileId={profileId || 'default'}
          onClose={() => setShowAutoBackups(false)}
          onRestore={async (snap) => {
            const ok = await askConfirm(`Replace what is on screen with the backup from ${fmtDate(snap.date)}? Anything entered since then will be lost, unless you download a backup first.`, { confirmLabel: 'Restore', danger: false });
            if (!ok) return;
            const merged = migrate(snap.data);
            setDataExternal(touch(merged));
            setActiveFlockId(merged.flocks[0].id);
            setShowAutoBackups(false);
            showToast(`Restored the backup from ${fmtDate(snap.date)}.`, 'green');
          }}
        />
      )}

      {invoicePrefill && (
        <InvoiceModal
          prefill={invoicePrefill}
          invoices={data.invoices || []}
          farmProfile={data.farmProfile}
          onSave={addInvoice}
          onClose={() => setInvoicePrefill(null)}
        />
      )}

      {showProfileForm && (
        <FarmProfileForm
          profile={data.farmProfile}
          onSave={(p) => { updateFarmProfile(p); setShowProfileForm(false); }}
          onClose={() => setShowProfileForm(false)}
        />
      )}
    </div>
    </EggStockContext.Provider>
  );
}
