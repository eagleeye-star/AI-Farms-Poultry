import React, { useState, useEffect, useMemo, useRef, useCallback, createContext, useContext, Component } from 'react';
import {
  ResponsiveContainer, ComposedChart, BarChart, Line, Bar, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, AreaChart, ReferenceDot,
} from 'recharts';
import { SEED } from './data/seed';
import Papa from 'papaparse';
import ROSS308 from './data/ross308_standard.json';
import {
  pullRemote, pushRemote, isCloudConfigured, getCloudConfig,
  saveCloudConfig, clearCloudConfig, testCloudConfig,
  getUser, signIn, signUp, signOut, resetPassword,
} from './sync';
import './App.css';
import FinancialsModule from './FinancialsModule';
import EggMarketModule, { addDashboardEggOrder, deliverEggOrder } from './EggMarketModule';

// ============================================================
// FARM ADVISOR — KNOWLEDGE BASE + ENGINE
// Pre-programmed agronomic and poultry best practices.
// No API calls. Runs fully offline.
// ============================================================

const ADVISOR_AI_LIBRARY = [
  { id: 'spirotetramat', name: 'Spirotetramat', group: '23', type: 'insecticide', controls: ['mealybugs','aphids','whitefly','thrips','scale insects'], phi: 14, rateRange: '7–10 ml per 16L', notes: 'Double systemic — moves up and down plant. Slow acting (5–7 days). Rotate with group 4A or 1A.' },
  { id: 'acetamiprid', name: 'Acetamiprid', group: '4A (neonicotinoid)', type: 'insecticide', controls: ['aphids','whitefly','thrips','mealybugs','leafhoppers'], phi: 7, rateRange: '10–15 ml per 16L', notes: 'Systemic, translaminar. Fast knockdown for sucking pests. Bee risk — do not spray open flowers.' },
  { id: 'lambda-cyhalothrin', name: 'Lambda-cyhalothrin', group: '3A (pyrethroid)', type: 'insecticide', controls: ['aphids','whitefly','thrips','caterpillars','beetles'], phi: 7, rateRange: '5–8 ml per 16L', notes: 'Contact + stomach action. Avoid when mite pressure is high — may cause mite flares.' },
  { id: 'spinosad', name: 'Spinosad', group: '5 (spinosyn)', type: 'insecticide', controls: ['thrips','caterpillars','leafminers','spider mites'], phi: 3, rateRange: '12–15 ml per 16L', notes: 'Biological origin. Excellent for thrips. Apply early morning or evening — UV degrades it fast.' },
  { id: 'emamectin', name: 'Emamectin benzoate', group: '6 (avermectin)', type: 'insecticide', controls: ['caterpillars','thrips','leafminers','spider mites'], phi: 3, rateRange: '5–8 ml per 16L', notes: 'Translaminar systemic. Short PHI — good before harvest.' },
  { id: 'abamectin', name: 'Abamectin', group: '6 (avermectin)', type: 'acaricide', controls: ['spider mites','thrips','leafminers'], phi: 3, rateRange: '5 ml per 15L', notes: 'Primary acaricide. Rotate with group 23 or 25.' },
  { id: 'imidacloprid', name: 'Imidacloprid', group: '4A (neonicotinoid)', type: 'insecticide', controls: ['aphids','whitefly','thrips','mealybugs','leafhoppers'], phi: 7, rateRange: '5–10 ml per 16L', notes: 'Systemic. High bee toxicity — avoid flowering. Resistance common in whitefly — rotate.' },
  { id: 'chlorpyrifos', name: 'Chlorpyrifos', group: '1B (organophosphate)', type: 'insecticide', controls: ['caterpillars','beetles','aphids','thrips','soil pests'], phi: 14, rateRange: '20–25 ml per 16L', notes: 'Broad spectrum contact. Long PHI.' },
  { id: 'cypermethrin', name: 'Cypermethrin', group: '3A (pyrethroid)', type: 'insecticide', controls: ['caterpillars','aphids','beetles','whitefly'], phi: 7, rateRange: '10–15 ml per 16L', notes: 'Contact knockdown.' },
  { id: 'thiamethoxam', name: 'Thiamethoxam', group: '4A (neonicotinoid)', type: 'insecticide', controls: ['aphids','whitefly','thrips','mealybugs'], phi: 7, rateRange: '5–10 ml per 16L', notes: 'Systemic neonicotinoid.' },
  { id: 'bifenazate', name: 'Bifenazate', group: '25 (acaricide)', type: 'acaricide', controls: ['spider mites'], phi: 3, rateRange: '20–25 ml per 16L', notes: 'Selective miticide — does not harm predatory mites.' },
  { id: 'mancozeb', name: 'Mancozeb', group: 'M3 (multi-site)', type: 'fungicide', controls: ['cercospora','early blight','late blight','downy mildew','anthracnose','botrytis'], phi: 7, rateRange: '25–30 g per 16L', notes: 'Broad spectrum protectant. Weekly preventive spray. No resistance risk (multi-site).' },
  { id: 'copper-hydroxide', name: 'Copper hydroxide', group: 'M1 (inorganic)', type: 'fungicide', controls: ['bacterial leaf spot','cercospora','anthracnose','downy mildew','angular leaf spot'], phi: 0, rateRange: '25–35 g per 16L', notes: 'Broad protectant + bactericide. Standard for Xanthomonas.' },
  { id: 'copper-oxychloride', name: 'Copper oxychloride', group: 'M1 (inorganic)', type: 'fungicide', controls: ['bacterial leaf spot','cercospora','anthracnose','downy mildew'], phi: 0, rateRange: '30–40 g per 16L', notes: 'Good tank-mix partner with mancozeb.' },
  { id: 'metalaxyl', name: 'Metalaxyl / Metalaxyl-M', group: '4 (phenylamide)', type: 'fungicide', controls: ['damping off','pythium','phytophthora','downy mildew'], phi: 7, rateRange: '15–25 g per 16L', notes: 'Systemic oomycide. Rotate with multi-site fungicides. High resistance risk.' },
  { id: 'azoxystrobin', name: 'Azoxystrobin', group: '11 (QoI/strobilurin)', type: 'fungicide', controls: ['powdery mildew','cercospora','early blight','botrytis','anthracnose'], phi: 3, rateRange: '10–15 ml per 16L', notes: 'Systemic. Good curative + preventive.' },
  { id: 'difenoconazole', name: 'Difenoconazole', group: '3 (DMI/triazole)', type: 'fungicide', controls: ['powdery mildew','cercospora','anthracnose','early blight','rust'], phi: 7, rateRange: '10 ml per 16L', notes: 'Systemic DMI fungicide. Good curative activity.' },
  { id: 'chlorothalonil', name: 'Chlorothalonil', group: 'M5 (multi-site)', type: 'fungicide', controls: ['cercospora','early blight','botrytis','anthracnose','downy mildew'], phi: 7, rateRange: '20–25 ml per 16L', notes: 'Broad protectant. No resistance risk.' },
  { id: 'yaravita', name: 'YaraVita Croplift Bio', group: 'foliar fertiliser', type: 'fertiliser', controls: [], phi: 0, rateRange: '200–400 ml per 16L', notes: 'Foliar NPK + micronutrient boost. Can tank-mix with most fungicides.' },
  { id: 'calcium-boron', name: 'Calcium + Boron foliar', group: 'fertiliser', type: 'fertiliser', controls: [], phi: 0, rateRange: '10–15 ml per 16L', notes: 'Critical at flower set and fruit fill. Prevents blossom end rot.' },
];

const ADVISOR_PEST_LIBRARY = [
  { id: 'thrips', name: 'Thrips', crops: ['bell pepper','habanero','cucumber','tomato'],
    symptoms: 'Silver scarring on leaves and fruit, curled/distorted new growth, black faecal specks on undersides. Flowers fail to set.',
    threshold: 'Act at first adults visible on leaves.',
    controls: ['spinosad','emamectin','abamectin','acetamiprid'],
    notes: 'Prune heavily before spraying. Best sprayed early morning. Rotate groups 5 → 6 → 4A.' },
  { id: 'aphids', name: 'Aphids', crops: ['bell pepper','habanero','cucumber','tomato','cabbage','garden eggs'],
    symptoms: 'Clustered on growing tips and undersides. Sticky honeydew + sooty mould. Yellowing, curled leaves. Major CMV vector.',
    threshold: 'Act at first colony (even 5–10 insects) — primary CMV risk.',
    controls: ['acetamiprid','imidacloprid','lambda-cyhalothrin','thiamethoxam','spinosad'],
    notes: 'CMV from aphids is irreversible — act immediately. Yellow sticky traps for monitoring.' },
  { id: 'whitefly', name: 'Whitefly', crops: ['bell pepper','habanero','cucumber','tomato','garden eggs','beans'],
    symptoms: 'White cloud of small flies when disturbed. Honeydew, sooty mould. Yellowing.',
    threshold: 'Act at >5 adults per leaf on 20% of sampled plants.',
    controls: ['imidacloprid','thiamethoxam','acetamiprid','spirotetramat'],
    notes: 'Very prone to insecticide resistance. Rotate mode of action every application.' },
  { id: 'mealybugs', name: 'Mealybugs', crops: ['bell pepper','habanero','cucumber','tomato','garden eggs'],
    symptoms: 'White waxy cottony masses in leaf axils, stem joints. Yellowing, stunting, honeydew + sooty mould.',
    threshold: 'Act at first infestation — spreads rapidly in protected crops.',
    controls: ['spirotetramat','acetamiprid','imidacloprid','chlorpyrifos'],
    notes: 'Spirotetramat is best — systemic reaches hidden colonies. 2 applications 7–10 days apart.' },
  { id: 'spider mites', name: 'Spider mites', crops: ['bell pepper','habanero','cucumber','tomato','beans'],
    symptoms: 'Fine webbing on undersides, tiny yellow-white stippling on upper surface. Leaves go bronze then drop.',
    threshold: 'Act at >5 mites per leaf or first visible webbing.',
    controls: ['abamectin','bifenazate','spirotetramat'],
    notes: 'Hot dry conditions promote explosions. Pyrethroid sprays often make mite problems worse.' },
  { id: 'caterpillars', name: 'Caterpillars / Armyworm', crops: ['bell pepper','habanero','cucumber','tomato','cabbage','cowpea'],
    symptoms: 'Irregular holes in leaves and fruit. Frass visible. Fruit bored from inside.',
    threshold: 'Act at >1 larva per 10 plants for fruiting crops.',
    controls: ['emamectin','spinosad','chlorpyrifos','cypermethrin'],
    notes: 'Scout undersides of leaves for egg masses.' },
  { id: 'leafminers', name: 'Leafminers', crops: ['bell pepper','tomato','cucumber','beans'],
    symptoms: 'Winding white/silver tunnels in leaf tissue.',
    threshold: 'Act at >5 mines per plant.',
    controls: ['spinosad','emamectin','abamectin'],
    notes: 'Spray when larvae inside mines are small (narrow mines).' },
];

const ADVISOR_DISEASE_LIBRARY = [
  { id: 'cercospora', name: 'Cercospora Leaf Spot', crops: ['bell pepper','habanero'], type: 'fungal',
    symptoms: 'Circular spots with tan/grey centre and dark brown border, yellow halo. Defoliation in severe cases.',
    conditions: 'High humidity, prolonged leaf wetness.',
    treatment: ['mancozeb','chlorothalonil','azoxystrobin','difenoconazole'] },
  { id: 'bacterial-leaf-spot', name: 'Bacterial Leaf Spot (Xanthomonas)', crops: ['bell pepper','habanero','tomato'], type: 'bacterial',
    symptoms: 'Water-soaked spots turning brown/black with yellow halo. Irregular margins. Fruit lesions are raised and scabby.',
    conditions: 'Warm, wet weather. Spreads via water splash.',
    treatment: ['copper-hydroxide','copper-oxychloride'] },
  { id: 'powdery-mildew', name: 'Powdery Mildew', crops: ['cucumber','tomato','garden eggs','bell pepper'], type: 'fungal',
    symptoms: 'White powdery coating on upper leaf surface. Starts on older leaves, spreads upward.',
    conditions: 'Dry weather with high relative humidity at night.',
    treatment: ['azoxystrobin','difenoconazole'] },
  { id: 'downy-mildew', name: 'Downy Mildew', crops: ['cucumber','tomato','cabbage'], type: 'oomycete',
    symptoms: 'Yellow patches on upper leaf, grey-purple downy growth on underside.',
    conditions: 'Cool nights, >90% humidity, leaf wetness.',
    treatment: ['metalaxyl','mancozeb','copper-hydroxide'] },
  { id: 'pythium', name: 'Pythium / Damping Off', crops: ['bell pepper','cucumber','tomato','cabbage'], type: 'oomycete',
    symptoms: 'Seedlings collapse at soil level. Stem base turns brown, water-soaked. Root rot.',
    conditions: 'Overwatering, poor drainage.',
    treatment: ['metalaxyl'] },
  { id: 'anthracnose', name: 'Anthracnose', crops: ['bell pepper','habanero','tomato','cucumber','beans'], type: 'fungal',
    symptoms: 'Dark sunken lesions on fruit. Pink spore masses in wet conditions.',
    conditions: 'High humidity, warm temperatures.',
    treatment: ['mancozeb','copper-hydroxide','azoxystrobin','difenoconazole'] },
  { id: 'newcastle', name: 'Newcastle Disease (ND)', crops: ['poultry'], type: 'viral',
    symptoms: 'Sudden drop in egg production. Respiratory distress (gasping, rattling). Nervous signs (twisted neck). High mortality.',
    conditions: 'Highly contagious. Spreads via air, droppings, contaminated equipment.',
    treatment: [] },
  { id: 'gumboro', name: 'Gumboro (IBD)', crops: ['poultry'], type: 'viral',
    symptoms: 'Sudden onset depression, whitish diarrhoea, ruffled feathers. Affects 2–6 week old birds.',
    conditions: 'Very stable virus — survives in houses for months.',
    treatment: [] },
  { id: 'coccidiosis', name: 'Coccidiosis', crops: ['poultry'], type: 'parasitic',
    symptoms: 'Bloody diarrhoea, lethargy, pale birds. High mortality if untreated. Most common in 3–8 week chicks.',
    conditions: 'Wet litter, high humidity, overcrowding.',
    treatment: ['Amprolium (Amprol)','Toltrazuril (vet prescribed)'] },
  { id: 'fowl-typhoid', name: 'Fowl Typhoid / Salmonella', crops: ['poultry'], type: 'bacterial',
    symptoms: 'Greenish-yellow diarrhoea, lethargy, sudden deaths. Affects all ages.',
    conditions: 'Contaminated feed, water or equipment.',
    treatment: ['Enrofloxacin (vet prescribed)'] },
];

const ADVISOR_CROP_GUIDES = {
  'bell pepper': {
    crop: 'Bell Pepper', sprayIntervalDays: 7,
    preventiveSprayRotation: ['Mancozeb + Copper hydroxide','Azoxystrobin','Mancozeb + Copper hydroxide','Difenoconazole'],
    stagesFromTransplant: [
      { name: 'Establishment', days: [0, 20], focus: 'Root development. Keep consistent moisture. No waterlogging.' },
      { name: 'Vegetative', days: [21, 50], focus: 'Vigorous canopy growth. Apply YaraVita foliar every 2 weeks. Scout weekly.' },
      { name: 'First flower', days: [51, 70], focus: 'Reduce nitrogen, increase potassium + calcium. Manage thrips and aphids at flower — critical for fruit set.' },
      { name: 'Fruiting', days: [71, 110], focus: 'Fruit fill. Apply Calcium + Boron foliar weekly. Maintain strict PHI discipline.' },
      { name: 'Harvest', days: [111, 180], focus: 'Harvest at mature green stage. Grade and cool quickly.' },
    ],
    scoutingFrequency: 'Twice per week. Focus: new growth (thrips), undersides (mites, whitefly), lower canopy (Cercospora).',
    harvestWindow: 'Green stage 70–90 days after transplant. Harvest every 5–7 days.',
    foliarIntervalDays: 14,
  },
  'habanero': {
    crop: 'Habanero Pepper', sprayIntervalDays: 7,
    preventiveSprayRotation: ['Mancozeb + Copper hydroxide','Azoxystrobin','Mancozeb + Copper hydroxide','Difenoconazole'],
    stagesFromTransplant: [
      { name: 'Establishment', days: [0, 25], focus: 'Slow early growth. Consistent moisture.' },
      { name: 'Vegetative', days: [26, 60], focus: 'Weekly scouting. Same spray programme as bell pepper.' },
      { name: 'Flowering', days: [61, 85], focus: 'Manage thrips and aphids at flower — critical for fruit set.' },
      { name: 'Fruiting', days: [86, 150], focus: 'Long fruiting window. Continue PHI records.' },
    ],
    scoutingFrequency: 'Twice per week.',
    harvestWindow: 'Green stage 90–100 days. Orange/red 110–130 days.',
    foliarIntervalDays: 14,
  },
  'cucumber': {
    crop: 'Cucumber', sprayIntervalDays: 5,
    preventiveSprayRotation: ['Mancozeb','Azoxystrobin (powdery mildew primary)','Chlorothalonil','Difenoconazole'],
    stagesFromTransplant: [
      { name: 'Establishment', days: [0, 10], focus: 'Rapid early growth. Avoid waterlogging.' },
      { name: 'Vegetative', days: [11, 25], focus: 'Train vines. Weekly scouting. Powdery mildew first target.' },
      { name: 'Flowering', days: [26, 40], focus: 'Bee access important unless parthenocarpic variety.' },
      { name: 'Harvest', days: [41, 90], focus: 'Harvest every 2–3 days at correct size. Over-ripe fruit reduces yield.' },
    ],
    scoutingFrequency: 'Every 2–3 days. Powdery mildew and spider mites are primary threats.',
    harvestWindow: 'First harvest 40–50 days after transplant. Harvest every 2–3 days.',
    foliarIntervalDays: 14,
  },
  'tomato': {
    crop: 'Tomato', sprayIntervalDays: 7,
    preventiveSprayRotation: ['Mancozeb + Copper hydroxide','Azoxystrobin','Chlorothalonil','Difenoconazole'],
    stagesFromTransplant: [
      { name: 'Establishment', days: [0, 20], focus: 'Root establishment.' },
      { name: 'Vegetative', days: [21, 45], focus: 'Canopy growth. Begin weekly scouting.' },
      { name: 'Flowering', days: [46, 65], focus: 'Manage whitefly — TYLCV vector.' },
      { name: 'Fruiting', days: [66, 100], focus: 'Fruit fill. Calcium + Boron foliar.' },
      { name: 'Harvest', days: [101, 150], focus: 'First harvest 70–90 days after transplant.' },
    ],
    scoutingFrequency: 'Twice per week.',
    harvestWindow: 'First harvest 70–90 days after transplant.',
    foliarIntervalDays: 14,
  },
  'garden eggs': {
    crop: 'Garden Eggs (Eggplant)', sprayIntervalDays: 7,
    preventiveSprayRotation: ['Mancozeb','Azoxystrobin','Chlorothalonil'],
    stagesFromTransplant: [
      { name: 'Establishment', days: [0, 21] },
      { name: 'Vegetative', days: [22, 55], focus: 'Weekly scouting. Very prone to spider mites.' },
      { name: 'Flowering', days: [56, 75] },
      { name: 'Harvest', days: [76, 150], focus: 'First harvest 60–80 days after transplant.' },
    ],
    scoutingFrequency: 'Twice per week. Spider mites and mealybugs primary threats.',
    harvestWindow: 'First harvest 60–80 days after transplant.',
    foliarIntervalDays: 14,
  },
  'okra': {
    crop: 'Okra', sprayIntervalDays: 10,
    preventiveSprayRotation: ['Mancozeb','Copper hydroxide'],
    stagesFromTransplant: [
      { name: 'Establishment', days: [0, 20] },
      { name: 'Vegetative', days: [21, 40] },
      { name: 'Harvest', days: [41, 100], focus: 'Harvest every 2–3 days.' },
    ],
    scoutingFrequency: 'Weekly.',
    harvestWindow: 'First harvest 50–60 days after sowing. Harvest every 2–3 days.',
    foliarIntervalDays: 21,
  },
  'cabbage': {
    crop: 'Cabbage', sprayIntervalDays: 7,
    preventiveSprayRotation: ['Mancozeb','Chlorothalonil'],
    stagesFromTransplant: [
      { name: 'Establishment', days: [0, 20] },
      { name: 'Head formation', days: [21, 60], focus: 'Caterpillars (diamondback moth, armyworm) primary threat. Spinosad or emamectin.' },
      { name: 'Harvest', days: [61, 90] },
    ],
    scoutingFrequency: 'Weekly. Diamondback moth is primary threat.',
    harvestWindow: 'Head harvest 60–90 days after transplant.',
    foliarIntervalDays: 21,
  },
  'cowpea': {
    crop: 'Cowpea / Beans', sprayIntervalDays: 10,
    preventiveSprayRotation: ['Mancozeb','Copper hydroxide'],
    stagesFromTransplant: [
      { name: 'Vegetative', days: [0, 30] },
      { name: 'Flowering', days: [31, 50] },
      { name: 'Pod fill', days: [51, 70] },
    ],
    scoutingFrequency: 'Weekly.',
    harvestWindow: 'Green pod 50–60 days. Dry 70–80 days.',
    foliarIntervalDays: 21,
  },
};

const ADVISOR_POULTRY_BENCHMARKS = {
  henDay: { peak: 90, acceptable: 75, critical: 60, dropAlertPct: 5, dropAlertDays: 3 },
  mortality: { dailyWarnPct: 0.5, dailyCriticalPct: 1, weeklyWarnPct: 2 },
  feedPerBird: { layerGramsPerDay: 115, tolerancePct: 20 },
  scoutingOverdueDays: 3,
  vaccinationLeadDays: 3,
  feedStockWarnDays: 7,
};

// ── Advisor engine helpers ──
function _advDaysBetween(isoA, isoB) {
  return Math.round((new Date(isoB) - new Date(isoA)) / 86400000);
}
function _advAddDays(iso, n) {
  const d = new Date(iso); d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
function _advTail(arr, n) { return arr.slice(-n); }

let _advUID = 0;
function _advMakeAlert({ severity, category, source, title, body, action, canEscalate, escalatePrompt }) {
  return { id: `adv-${++_advUID}`, severity, category, source, title, body, action: action || null, canEscalate: !!canEscalate, escalatePrompt: escalatePrompt || null, ts: Date.now() };
}

function _advPoultryAlerts(data) {
  const alerts = [];
  const bm = ADVISOR_POULTRY_BENCHMARKS;
  const today = new Date().toISOString().slice(0, 10);

  (data.flocks || []).forEach((flock) => {
    if (flock.status === 'closed') return;
    const log = (data.dailyLog || []).filter((r) => r.flockId === flock.id).sort((a, b) => new Date(a.date) - new Date(b.date));
    const recent7 = _advTail(log, 7);
    const flockName = flock.flockName || flock.name || 'Flock';

    // 1. Missing daily log
    const lastEntry = log[log.length - 1];
    const daysAgo = lastEntry ? _advDaysBetween(lastEntry.date, today) : null;
    if (!lastEntry || daysAgo > bm.scoutingOverdueDays) {
      alerts.push(_advMakeAlert({ severity: 'warning', category: 'poultry', source: flockName,
        title: `${flockName}: daily log overdue`,
        body: daysAgo ? `Last entry was ${daysAgo} day(s) ago. Log today's data to keep hen-day % and mortality tracking accurate.` : `No daily log entries yet for this flock. Start logging to enable monitoring.`,
        action: { workspace: 'poultry', tab: 'log' } }));
    }

    // 2. Mortality spike
    const todayEntry = log.find((r) => r.date === today);
    if (todayEntry) {
      const deaths = Number(todayEntry.mortality) || 0;
      const closing = Number(todayEntry.closing) || Number(flock.initialBirds) || 1;
      const pct = (deaths / closing) * 100;
      if (pct >= bm.mortality.dailyCriticalPct) {
        const ageWeeks = flock.hatchDate ? Math.floor(_advDaysBetween(flock.hatchDate, today) / 7) : '?';
        const vaxDone = (data.vax || []).filter((v) => v.flockId === flock.id).map((v) => v.disease || v.vaccine).join(', ') || 'none recorded';
        alerts.push(_advMakeAlert({ severity: 'critical', category: 'poultry', source: flockName,
          title: `${flockName}: critical mortality — ${deaths} birds today (${pct.toFixed(1)}%)`,
          body: `${deaths} deaths today exceeds critical threshold (${bm.mortality.dailyCriticalPct}% per day). Inspect birds immediately — look for Newcastle, Gumboro, or Coccidiosis signs. Isolate sick birds. Contact your vet.`,
          action: { workspace: 'poultry', tab: 'health' },
          canEscalate: true,
          escalatePrompt: `My poultry flock (${closing} birds, ${ageWeeks} weeks old) had ${deaths} deaths in one day (${pct.toFixed(1)}% mortality). Vaccination history: ${vaxDone}. What could be causing this sudden mortality spike and what should I do immediately?` }));
      } else if (pct >= bm.mortality.dailyWarnPct) {
        alerts.push(_advMakeAlert({ severity: 'warning', category: 'poultry', source: flockName,
          title: `${flockName}: elevated mortality — ${deaths} birds today`,
          body: `${pct.toFixed(1)}% daily mortality. Normal is below ${bm.mortality.dailyWarnPct}%. Monitor closely over the next 24 hours. Check feed, water, ventilation and signs of respiratory or intestinal disease.`,
          action: { workspace: 'poultry', tab: 'log' } }));
      }
    }

    // 3. 7-day mortality
    const week7Deaths = recent7.reduce((s, r) => s + (Number(r.mortality) || 0), 0);
    const avgClosing = recent7.length ? recent7.reduce((s, r) => s + (Number(r.closing) || 0), 0) / recent7.length : (Number(flock.initialBirds) || 1);
    const weekMortPct = (week7Deaths / avgClosing) * 100;
    if (weekMortPct >= bm.mortality.weeklyWarnPct && recent7.length >= 5) {
      alerts.push(_advMakeAlert({ severity: 'warning', category: 'poultry', source: flockName,
        title: `${flockName}: 7-day mortality ${weekMortPct.toFixed(1)}%`,
        body: `${week7Deaths} birds died in the last 7 days (${weekMortPct.toFixed(1)}% of flock). Above the ${bm.mortality.weeklyWarnPct}% weekly threshold. Review disease history, ventilation and biosecurity.`,
        action: { workspace: 'poultry', tab: 'health' } }));
    }

    // 4. Hen-day % trend
    const withEggs = recent7.filter((r) => r.closing && r.eggs != null);
    if (withEggs.length >= 3) {
      const hd = (r) => (Number(r.eggs) / Number(r.closing)) * 100;
      const vals = withEggs.map(hd);
      const latestHD = vals[vals.length - 1];
      const earliestHD = vals[0];
      const drop = earliestHD - latestHD;
      if (latestHD < bm.henDay.critical) {
        const ageWeeks = flock.hatchDate ? Math.floor(_advDaysBetween(flock.hatchDate, today) / 7) : '?';
        const lastMeds = (data.meds || []).filter((m) => m.flockId === flock.id).slice(-3).map((m) => m.medicine).join(', ') || 'none';
        alerts.push(_advMakeAlert({ severity: 'critical', category: 'poultry', source: flockName,
          title: `${flockName}: hen-day % critically low — ${latestHD.toFixed(1)}%`,
          body: `Hen-day % is ${latestHD.toFixed(1)}% — well below the ${bm.henDay.critical}% critical threshold. Check: adequate feed supply and quality, water availability, disease pressure, lighting programme, and stress factors.`,
          action: { workspace: 'poultry', tab: 'dashboard' },
          canEscalate: true,
          escalatePrompt: `My layer flock hen-day percentage dropped from ${earliestHD.toFixed(1)}% to ${latestHD.toFixed(1)}% over ${withEggs.length} days. Flock size: ${Math.round(avgClosing)} birds, age: ${ageWeeks} weeks. Recent medications: ${lastMeds}. What could be causing this drop?` }));
      } else if (latestHD < bm.henDay.acceptable) {
        alerts.push(_advMakeAlert({ severity: 'warning', category: 'poultry', source: flockName,
          title: `${flockName}: hen-day % below target — ${latestHD.toFixed(1)}%`,
          body: `Hen-day % is ${latestHD.toFixed(1)}%, below the ${bm.henDay.acceptable}% target. Review feed quantity (${bm.feedPerBird.layerGramsPerDay}g/bird/day target), water supply, lighting and bird health.`,
          action: { workspace: 'poultry', tab: 'dashboard' } }));
      } else if (drop >= bm.henDay.dropAlertPct) {
        alerts.push(_advMakeAlert({ severity: 'warning', category: 'poultry', source: flockName,
          title: `${flockName}: hen-day % dropped ${drop.toFixed(1)}% in ${withEggs.length} days`,
          body: `Hen-day fell from ${earliestHD.toFixed(1)}% to ${latestHD.toFixed(1)}%. Investigate feed, water, temperature stress or early disease signs before it falls further.`,
          action: { workspace: 'poultry', tab: 'dashboard' } }));
      }
    }

    // 5. Feed per bird
    if (recent7.length >= 3) {
      const totalBirdDays = recent7.reduce((s, r) => s + (Number(r.closing) || 0), 0);
      const totalFeedKg = recent7.reduce((s, r) => s + (Number(r.feedGiven) || 0), 0);
      if (totalBirdDays > 0 && totalFeedKg > 0) {
        const gPerBird = (totalFeedKg * 1000) / totalBirdDays;
        const target = bm.feedPerBird.layerGramsPerDay;
        const tol = bm.feedPerBird.tolerancePct / 100;
        if (gPerBird < target * (1 - tol)) {
          alerts.push(_advMakeAlert({ severity: 'warning', category: 'poultry', source: flockName,
            title: `${flockName}: feed per bird low — ${gPerBird.toFixed(0)}g/bird/day`,
            body: `Average feed over last 7 logged days is ${gPerBird.toFixed(0)}g per bird per day. Target is ${target}g. Under-feeding directly reduces egg production. Check feed stock and ensure feeders are always accessible.`,
            action: { workspace: 'poultry', tab: 'feed' } }));
        } else if (gPerBird > target * (1 + tol)) {
          alerts.push(_advMakeAlert({ severity: 'info', category: 'poultry', source: flockName,
            title: `${flockName}: feed per bird high — ${gPerBird.toFixed(0)}g/bird/day`,
            body: `Average feed is ${gPerBird.toFixed(0)}g per bird per day — above the ${target}g target. Check for feed wastage, spillage, or rodent access.`,
            action: { workspace: 'poultry', tab: 'feed' } }));
        }
      }
    }

    // 6. Vaccination schedule
    (data.vax || []).filter((v) => v.flockId === flock.id && v.date && !v.done).forEach((v) => {
      const daysToVax = _advDaysBetween(today, v.date);
      if (daysToVax >= 0 && daysToVax <= bm.vaccinationLeadDays) {
        alerts.push(_advMakeAlert({ severity: daysToVax === 0 ? 'critical' : 'warning', category: 'poultry', source: flockName,
          title: `${flockName}: vaccination ${daysToVax === 0 ? 'DUE TODAY' : `in ${daysToVax} day(s)`} — ${v.disease || v.vaccine}`,
          body: `${v.disease || v.vaccine} vaccination is scheduled for ${v.date}. ${daysToVax === 0 ? 'Administer today.' : 'Prepare your vaccine and equipment.'}`,
          action: { workspace: 'poultry', tab: 'health' } }));
      } else if (daysToVax < 0 && _advDaysBetween(v.date, today) <= 7) {
        alerts.push(_advMakeAlert({ severity: 'warning', category: 'poultry', source: flockName,
          title: `${flockName}: overdue vaccination — ${v.disease || v.vaccine}`,
          body: `${v.disease || v.vaccine} was scheduled ${Math.abs(daysToVax)} day(s) ago and has not been marked done. Administer as soon as possible and update the health log.`,
          action: { workspace: 'poultry', tab: 'health' } }));
      }
    });
  });
  return alerts;
}

function _advCropAlerts(data) {
  const alerts = [];
  const today = new Date().toISOString().slice(0, 10);
  const pepper = data.pepper || {};
  const fields = (pepper.fields || []).filter((f) => f.transplantDate);
  const sprays = pepper.inputs || [];
  const scouting = pepper.scouting || [];
  const harvests = pepper.harvests || [];
  const soilReadings = pepper.soilReadings || [];

  // 0. Low input stock alerts (global — not per field)
  const inputStock = pepper.inputs || [];
  inputStock.forEach((inp) => {
    if (inp.reorderAt != null && Number(inp.quantity) <= Number(inp.reorderAt)) {
      const isCritical = Number(inp.quantity) <= 0;
      alerts.push(_advMakeAlert({
        severity: isCritical ? 'critical' : 'warning',
        category: 'crop',
        source: 'Input Stock',
        title: `Low stock: ${inp.name} — ${inp.quantity} ${inp.unit || ''} remaining`,
        body: `${inp.name}${inp.type ? ` (${inp.type})` : ''} has fallen to ${inp.quantity} ${inp.unit || 'units'}, at or below your reorder level of ${inp.reorderAt} ${inp.unit || 'units'}.${isCritical ? ' Stock is exhausted — reorder immediately.' : ' Time to reorder before you run out.'}`,
        action: { workspace: 'pepper', tab: 'inputs' },
      }));
    }
  });

  fields.forEach((field) => {
    const fieldName = field.name || 'Field';
    const daysFromTransplant = _advDaysBetween(field.transplantDate, today);
    const cropKey = (field.cropType || 'bell pepper').toLowerCase();
    const guide = ADVISOR_CROP_GUIDES[cropKey] || ADVISOR_CROP_GUIDES['bell pepper'];

    // 1. PHI status
    const fieldSprays = sprays.filter((s) => s.fieldId === field.id && s.phiDays);
    let maxSafe = null, maxProduct = null, maxDaysLeft = 0;
    fieldSprays.forEach((s) => {
      const safe = _advAddDays(s.date, s.phiDays);
      const dl = _advDaysBetween(today, safe);
      if (dl > 0 && (!maxSafe || safe > maxSafe)) { maxSafe = safe; maxDaysLeft = dl; maxProduct = s.product; }
    });
    if (maxSafe) {
      alerts.push(_advMakeAlert({ severity: maxDaysLeft <= 3 ? 'warning' : 'info', category: 'crop', source: fieldName,
        title: `${fieldName}: harvest hold — ${maxDaysLeft} day(s) remaining (${maxProduct || 'spray'})`,
        body: `The longest active PHI expires on ${maxSafe} (${maxDaysLeft} more day(s)). Do not harvest until this date. This accounts for all sprays with active PHI countdowns.`,
        action: { workspace: 'pepper', tab: 'sprays' } }));
    }

    // 2. Spray interval
    if (guide.sprayIntervalDays) {
      const lastSpray = fieldSprays.length ? fieldSprays[fieldSprays.length - 1] : null;
      if (lastSpray) {
        const daysSince = _advDaysBetween(lastSpray.date, today);
        if (daysSince > guide.sprayIntervalDays + 2) {
          alerts.push(_advMakeAlert({ severity: daysSince > guide.sprayIntervalDays + 7 ? 'warning' : 'info', category: 'crop', source: fieldName,
            title: `${fieldName}: spray overdue — ${daysSince} days since last spray`,
            body: `Recommended interval for ${guide.crop} is every ${guide.sprayIntervalDays} days. Last spray: ${lastSpray.product || lastSpray.type || 'unknown'} on ${lastSpray.date}.\nNext rotation: ${guide.preventiveSprayRotation.join(' → ')}.`,
            action: { workspace: 'pepper', tab: 'sprays' } }));
        }
      } else if (daysFromTransplant > 14) {
        alerts.push(_advMakeAlert({ severity: 'warning', category: 'crop', source: fieldName,
          title: `${fieldName}: no sprays recorded — plant is ${daysFromTransplant} days old`,
          body: `${guide.crop} should follow a preventive spray programme from early vegetative stage. Recommended rotation: ${guide.preventiveSprayRotation.join(' → ')}.`,
          action: { workspace: 'pepper', tab: 'sprays' } }));
      }
    }

    // 3. Scouting frequency
    const fieldScout = scouting.filter((s) => s.fieldId === field.id).sort((a, b) => new Date(b.date) - new Date(a.date));
    const lastScout = fieldScout[0];
    const scoutDays = lastScout ? _advDaysBetween(lastScout.date, today) : null;
    if (!lastScout || scoutDays > 4) {
      alerts.push(_advMakeAlert({ severity: 'info', category: 'crop', source: fieldName,
        title: `${fieldName}: scouting overdue${scoutDays ? ` (${scoutDays} days ago)` : ''}`,
        body: `${guide.crop} should be scouted at least twice per week. ${scoutDays ? `Last scout was ${scoutDays} days ago.` : 'No scouts recorded yet.'} ${guide.scoutingFrequency || ''}`,
        action: { workspace: 'pepper', tab: 'scouting' } }));
    } else if (lastScout && lastScout.severity === 'High') {
      const pestEntry = ADVISOR_PEST_LIBRARY.find((p) => p.name.toLowerCase() === (lastScout.pest || '').toLowerCase());
      const ais = pestEntry ? pestEntry.controls.slice(0, 3).join(', ') : 'consult advisor';
      alerts.push(_advMakeAlert({ severity: 'critical', category: 'crop', source: fieldName,
        title: `${fieldName}: HIGH pest pressure — ${lastScout.pest} (${lastScout.date})`,
        body: `High ${lastScout.pest} pressure recorded. Act before it spreads.\nRecommended active ingredients: ${ais}.\n${pestEntry?.notes || ''}`,
        action: { workspace: 'pepper', tab: 'sprays' },
        canEscalate: !pestEntry,
        escalatePrompt: !pestEntry ? `I am growing ${guide.crop} in a net house. I am seeing high ${lastScout.pest} pressure. Recent sprays: ${fieldSprays.slice(-3).map((s) => `${s.product} (${s.date})`).join(', ')}. What is this and how do I treat it?` : null }));
    } else if (lastScout && lastScout.severity === 'Medium') {
      alerts.push(_advMakeAlert({ severity: 'warning', category: 'crop', source: fieldName,
        title: `${fieldName}: medium pest pressure — ${lastScout.pest}`,
        body: `Medium ${lastScout.pest} pressure on ${lastScout.date}. Monitor closely over the next 2 days. If pressure rises or doesn't respond, escalate to treatment.`,
        action: { workspace: 'pepper', tab: 'scouting' } }));
    }

    // 4. Crop stage advisory
    const currentStage = (guide.stagesFromTransplant || []).find(
      (s) => daysFromTransplant >= s.days[0] && daysFromTransplant <= s.days[1]
    );
    if (currentStage) {
      alerts.push(_advMakeAlert({ severity: 'info', category: 'crop', source: fieldName,
        title: `${fieldName}: "${currentStage.name}" stage (day ${daysFromTransplant} from transplant)`,
        body: currentStage.focus || `Follow the standard crop programme for ${guide.crop}.`,
        action: { workspace: 'pepper', tab: 'schedule' } }));
    }

    // 5. Harvest trend drop
    const fieldHarvests = harvests.filter((h) => h.fieldId === field.id).sort((a, b) => new Date(a.date) - new Date(b.date));
    if (fieldHarvests.length >= 4) {
      const r = fieldHarvests.slice(-4);
      const prev2 = (Number(r[0].weightKg || 0) + Number(r[1].weightKg || 0)) / 2;
      const last2 = (Number(r[2].weightKg || 0) + Number(r[3].weightKg || 0)) / 2;
      const dropPct = prev2 > 0 ? ((prev2 - last2) / prev2) * 100 : 0;
      if (dropPct >= 20) {
        alerts.push(_advMakeAlert({ severity: 'warning', category: 'crop', source: fieldName,
          title: `${fieldName}: harvest yield dropped ${dropPct.toFixed(0)}%`,
          body: `Average recent harvest (${last2.toFixed(1)}kg) is ${dropPct.toFixed(0)}% lower than the two before that (${prev2.toFixed(1)}kg). Possible causes: PHI restriction, pest/disease damage, water stress, or over-maturity.`,
          action: { workspace: 'pepper', tab: 'harvests' },
          canEscalate: true,
          escalatePrompt: `My ${guide.crop} harvest in field "${fieldName}" dropped from ${prev2.toFixed(1)}kg to ${last2.toFixed(1)}kg over the last 2 picks (${daysFromTransplant} days from transplant). Recent sprays: ${fieldSprays.slice(-3).map((s) => `${s.product} (${s.date})`).join(', ')}. What could be causing this yield drop?` }));
      }
    }

    // 6. Soil retest
    if (field.manureAppliedDate) {
      const latestSoil = soilReadings.filter((r) => r.fieldId === field.id).sort((a, b) => new Date(b.date) - new Date(a.date))[0];
      const lastTestDate = latestSoil?.date || field.manureAppliedDate;
      const daysSinceSoil = _advDaysBetween(lastTestDate, today);
      if (daysSinceSoil > 14) {
        alerts.push(_advMakeAlert({ severity: 'info', category: 'crop', source: fieldName,
          title: `${fieldName}: soil retest due (${daysSinceSoil} days since last reading)`,
          body: `Soil was last tested ${daysSinceSoil} days ago. Retest to confirm nutrient status and adjust your fertilisation programme.`,
          action: { workspace: 'pepper', tab: 'soil' } }));
      }
    }

    // 7. Foliar fertiliser
    const foliarSprays = sprays.filter((s) => s.fieldId === field.id && s.type === 'Fertiliser');
    const lastFoliar = foliarSprays[foliarSprays.length - 1];
    if (daysFromTransplant > 21) {
      if (!lastFoliar) {
        alerts.push(_advMakeAlert({ severity: 'info', category: 'crop', source: fieldName,
          title: `${fieldName}: no foliar fertiliser recorded`,
          body: `${guide.crop} from day 21 onwards benefits from regular foliar nutrition. Consider YaraVita Croplift Bio (200–400ml per 16L) every 2 weeks, or Calcium+Boron at flowering.`,
          action: { workspace: 'pepper', tab: 'sprays' } }));
      } else {
        const daysSinceFoliar = _advDaysBetween(lastFoliar.date, today);
        if (daysSinceFoliar > (guide.foliarIntervalDays || 21)) {
          alerts.push(_advMakeAlert({ severity: 'info', category: 'crop', source: fieldName,
            title: `${fieldName}: foliar fertiliser overdue — ${daysSinceFoliar} days since last`,
            body: `Last foliar feed was ${daysSinceFoliar} days ago (${lastFoliar.product || 'unknown product'}). Apply YaraVita or Calcium+Boron to maintain plant nutrition${currentStage ? ` during ${currentStage.name} stage` : ''}.`,
            action: { workspace: 'pepper', tab: 'sprays' } }));
        }
      }
    }
  });
  return alerts;
}

function runAdvisor(data) {
  _advUID = 0;
  const rank = { critical: 0, warning: 1, info: 2 };
  return [
    ..._advPoultryAlerts(data),
    ..._advCropAlerts(data),
  ].sort((a, b) => rank[a.severity] - rank[b.severity]);
}

// ── AdvisorPanel component ────────────────────────────────────
function AdvisorPanel({ data, onClose, onNavigate }) {
  const [copied, setCopied] = React.useState(null);
  const [expanded, setExpanded] = React.useState({});
  const [pasteTarget, setPasteTarget] = React.useState(null);
  const [pasteValue, setPasteValue] = React.useState('');
  const [savedResponses, setSavedResponses] = React.useState(() => {
    try { return JSON.parse(localStorage.getItem('advisor_saved_responses') || '{}'); } catch { return {}; }
  });

  const alerts = React.useMemo(() => runAdvisor(data), [data]);

  const severityStyle = {
    critical: { border: '1px solid #c62828', background: 'rgba(198,40,40,0.08)', icon: '🚨', color: '#ff5252' },
    warning:  { border: '1px solid #D4A537', background: 'rgba(212,165,55,0.08)', icon: '⚠️', color: '#D4A537' },
    info:     { border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.03)', icon: '💡', color: '#7eb8d4' },
  };

  const critCount = alerts.filter((a) => a.severity === 'critical').length;
  const warnCount = alerts.filter((a) => a.severity === 'warning').length;

  function copyPrompt(alert) {
    navigator.clipboard.writeText(alert.escalatePrompt || '').then(
      () => { setCopied(alert.id); setTimeout(() => setCopied(null), 3000); },
      () => { setCopied(alert.id); setTimeout(() => setCopied(null), 3000); }
    );
    setPasteTarget(alert.id);
    setPasteValue(savedResponses[alert.id] || '');
  }

  function saveResponse(alertId) {
    const updated = { ...savedResponses, [alertId]: pasteValue };
    setSavedResponses(updated);
    try { localStorage.setItem('advisor_saved_responses', JSON.stringify(updated)); } catch {}
    setPasteTarget(null);
    setPasteValue('');
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      display: 'flex', flexDirection: 'column',
      background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
    }} onClick={onClose}>
      <div style={{
        marginTop: 'auto', maxHeight: '90vh',
        background: '#1a1a1a', borderTop: '2px solid #D4A537',
        borderRadius: '16px 16px 0 0', display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
      }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 20 }}>🌱</span>
              <span style={{ fontWeight: 700, fontSize: 17, color: '#D4A537' }}>Farm Advisor</span>
            </div>
            <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>✕</button>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            {critCount > 0 && <span style={{ background: 'rgba(198,40,40,0.15)', color: '#ff5252', border: '1px solid #c62828', borderRadius: 20, padding: '2px 10px', fontSize: 12, fontWeight: 700 }}>🚨 {critCount} Critical</span>}
            {warnCount > 0 && <span style={{ background: 'rgba(212,165,55,0.12)', color: '#D4A537', border: '1px solid rgba(212,165,55,0.4)', borderRadius: 20, padding: '2px 10px', fontSize: 12, fontWeight: 700 }}>⚠️ {warnCount} Warning</span>}
            {critCount === 0 && warnCount === 0 && <span style={{ color: '#4caf50', fontSize: 13 }}>✓ All systems looking good</span>}
            <span style={{ marginLeft: 'auto', color: '#555', fontSize: 12 }}>{alerts.length} alert{alerts.length !== 1 ? 's' : ''}</span>
          </div>
        </div>

        {/* Alert list */}
        <div style={{ overflowY: 'auto', flex: 1, padding: '10px 12px 24px' }}>
          {alerts.length === 0 && (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#555' }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
              <p style={{ margin: 0, fontSize: 15 }}>No issues detected right now. Keep logging daily data to get the most out of the advisor.</p>
            </div>
          )}
          {alerts.map((alert) => {
            const st = severityStyle[alert.severity];
            const isExpanded = expanded[alert.id];
            const savedResp = savedResponses[alert.id];
            return (
              <div key={alert.id} style={{ borderRadius: 10, border: st.border, background: st.background, marginBottom: 10, overflow: 'hidden' }}>
                <div style={{ padding: '10px 12px', cursor: 'pointer', display: 'flex', alignItems: 'flex-start', gap: 8 }}
                  onClick={() => setExpanded((e) => ({ ...e, [alert.id]: !e[alert.id] }))}>
                  <span style={{ fontSize: 16, flexShrink: 0, marginTop: 1 }}>{st.icon}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 13, color: st.color, lineHeight: 1.3 }}>{alert.title}</p>
                    <p style={{ margin: '2px 0 0', fontSize: 11, color: '#666' }}>{alert.source} · {alert.category}</p>
                  </div>
                  <span style={{ color: '#555', fontSize: 14, flexShrink: 0, marginTop: 2 }}>{isExpanded ? '▲' : '▼'}</span>
                </div>
                {isExpanded && (
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '10px 12px 12px' }}>
                    <p style={{ margin: '0 0 10px', fontSize: 13, color: '#ccc', lineHeight: 1.6, whiteSpace: 'pre-line' }}>{alert.body}</p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {alert.action && (
                        <button onClick={() => { onNavigate(alert.action); onClose(); }}
                          style={{ background: 'rgba(212,165,55,0.15)', border: '1px solid rgba(212,165,55,0.4)', color: '#D4A537', borderRadius: 8, padding: '5px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
                          Go to {alert.action.tab}
                        </button>
                      )}
                      {alert.canEscalate && (
                        <button onClick={() => copyPrompt(alert)}
                          style={{ background: 'rgba(126,184,212,0.1)', border: '1px solid rgba(126,184,212,0.3)', color: '#7eb8d4', borderRadius: 8, padding: '5px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
                          {copied === alert.id ? '✓ Copied!' : '📋 Copy AI prompt'}
                        </button>
                      )}
                    </div>
                    {savedResp && (
                      <div style={{ marginTop: 10, background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '8px 10px' }}>
                        <p style={{ margin: '0 0 4px', fontSize: 11, color: '#888', fontWeight: 700 }}>SAVED AI RESPONSE:</p>
                        <p style={{ margin: 0, fontSize: 12, color: '#bbb', whiteSpace: 'pre-line' }}>{savedResp}</p>
                        <button onClick={() => { setPasteTarget(alert.id); setPasteValue(savedResp); }}
                          style={{ marginTop: 6, background: 'none', border: 'none', color: '#D4A537', fontSize: 11, cursor: 'pointer', padding: 0 }}>✏️ Edit response</button>
                      </div>
                    )}
                    {pasteTarget === alert.id && (
                      <div style={{ marginTop: 10 }}>
                        <p style={{ margin: '0 0 6px', fontSize: 12, color: '#888' }}>Paste the AI response here and save it against this alert:</p>
                        <textarea value={pasteValue} onChange={(e) => setPasteValue(e.target.value)}
                          rows={5} placeholder="Paste AI response here..."
                          style={{ width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 8, color: '#fff', fontSize: 12, padding: '8px 10px', resize: 'vertical' }} />
                        <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                          <button onClick={() => saveResponse(alert.id)}
                            style={{ background: '#D4A537', color: '#000', border: 'none', borderRadius: 8, padding: '5px 14px', cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>Save</button>
                          <button onClick={() => { setPasteTarget(null); setPasteValue(''); }}
                            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#ccc', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 12 }}>Cancel</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Knowledge base quick reference */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '10px 16px', flexShrink: 0 }}>
          <p style={{ margin: 0, fontSize: 11, color: '#444', textAlign: 'center' }}>AI Farms Advisor · Rule-based · Offline · Tap any alert to expand</p>
        </div>
      </div>
    </div>
  );
}

const STORAGE_KEY = 'aifarms_poultry_tracker_v1'; // legacy key — used only during migration

/* ─── Multi-user profile system ───────────────────────────────────────────
   Each profile gets its own localStorage key and Supabase row.
   The user never needs an email/password — just a name + 4-digit PIN.
   ─────────────────────────────────────────────────────────────────────── */
const PROFILES_KEY      = 'aifarms_profiles_v1';      // array of { id, name, farmName, pinHash }
const ACTIVE_PROFILE_KEY = 'aifarms_active_profile';  // id of the currently unlocked profile
const PROFILE_DATA_KEY  = (uid) => `aifarms_data_${uid}`; // per-profile data key

/** Simple non-cryptographic PIN hash — good enough for local farm data. */
function hashPin(pin) {
  let h = 0x811c9dc5;
  for (let i = 0; i < pin.length; i++) {
    h ^= pin.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return h.toString(16);
}

function loadProfiles() {
  try { return JSON.parse(localStorage.getItem(PROFILES_KEY) || '[]'); } catch { return []; }
}
function saveProfiles(profiles) {
  try { localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles)); } catch {}
}
function getActiveProfileId() {
  try { return localStorage.getItem(ACTIVE_PROFILE_KEY) || null; } catch { return null; }
}
function setActiveProfileId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_PROFILE_KEY, id);
    else localStorage.removeItem(ACTIVE_PROFILE_KEY);
  } catch {}
}
function getActiveProfile() {
  const id = getActiveProfileId();
  if (!id) return null;
  return loadProfiles().find((p) => p.id === id) || null;
}

/**
 * Bump this whenever the shape of `data` changes in a way old code
 * couldn't safely read (a field renamed, a record type restructured — not
 * just a new optional field, since migrate() already defaults those). Every
 * backup file and cloud save carries the version it was written with, so a
 * restore or sync can tell "this is from a future version of the app" from
 * "this is just old and needs the usual defaults filled in" instead of
 * guessing from a timestamp alone.
 */
const SCHEMA_VERSION = 1;

const STANDARDS = {
  hyline_layer: SEED.feedStandard,
  ross308_broiler: ROSS308,
};

/* ---------------- utils ---------------- */

function todayISO() {
  // Local Y/M/D, not toISOString() (which is always UTC) — otherwise "today"
  // can read as tomorrow or yesterday for anyone west/east of UTC in the
  // evening/early morning. daysBetween() itself doesn't need this fix: ISO
  // date-only strings always parse as UTC regardless of device timezone, so
  // a difference between two of them is timezone-invariant already.
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysBetween(a, b) {
  const d1 = new Date(a);
  const d2 = new Date(b);
  return Math.round((d2 - d1) / 86400000);
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  // Force UTC when reading the date back out — the ISO string was parsed as
  // UTC midnight, so rendering in the viewer's *local* zone can silently
  // shift the displayed day by one for anyone west of UTC.
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function num(v, digits = 0) {
  if (v === null || v === undefined || v === '' || isNaN(v)) return '—';
  return Number(v).toLocaleString('en-GB', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

function feedPhaseForWeek(week, standard) {
  const list = standard || FEED_STANDARD;
  let phase = null;
  for (const r of list) {
    if (r.week > week) break;
    if (r.feedType) phase = r.feedType;
  }
  return phase;
}

function standardWeightForWeek(week, standard) {
  const list = standard || FEED_STANDARD;
  const exact = list.find((r) => r.week === week);
  if (exact) return exact.estWeightG;
  if (week < list[0].week) return null;
  if (week > list[list.length - 1].week) return list[list.length - 1].estWeightG;
  return null;
}

function polWeek(standard) {
  const list = standard || FEED_STANDARD;
  const layer = list.find((r) => (r.feedType || '').toLowerCase().includes('layer'));
  return layer ? layer.week : 21;
}

function fieldSoilDefaults() {
  // From the soil monitoring workbook — sensible bell-pepper defaults,
  // editable per field since soil and crop needs vary by plot.
  return {
    manureAppliedDate: null, currentBatchLabel: 'Batch 1',
    targetECMin: 1000, targetECMax: 2500,
    targetPHMin: 6.0, targetPHMax: 6.8,
    targetNMin: 150, targetNMax: 200,
    targetPMin: 40, targetPMax: 80,
    targetKMin: 150, targetKMax: 250,
  };
}

function defaultPepper() {
  return {
    enterpriseName: 'Bell Pepper Fields', // user-editable enterprise label
    fields: [
      { id: 'A', name: 'Field A', variety: '', transplantDate: '', plantCount: null, spacing: '', expectedHarvestDAT: 70, setupCost: null, notes: '', sprayProgramme: { events: [] }, ...fieldSoilDefaults() },
      { id: 'B', name: 'Field B', variety: '', transplantDate: '', plantCount: null, spacing: '', expectedHarvestDAT: 70, setupCost: null, notes: '', sprayProgramme: { events: [] }, ...fieldSoilDefaults() },
    ],
    scouting: [],
    sprays: [],
    harvests: [],
    inputs: [],          // agrochemical / fertiliser stock
    manureReadings: [],  // raw manure pile samples before mixing into soil
    soilReadings: [],    // per-field soil tests after manure mix, over time
    batches: [],         // closed planting cycles per field (history)
    nurseryBatches: [],  // seed-sowing through germination, before transplant
    cropExpenses: [],    // per-field cash expense log (labour, irrigation, misc)
  };
}

function defaultGoats() {
  return {
    animals: [],        // herd registry — does, bucks, wethers, kids once tagged
    heats: [],           // heat/estrus observations per doe
    matings: [],         // buck x doe pairings, with inbreeding check result
    kiddings: [],        // birth records linked to a mating
    kidMortality: [],    // deaths of kids, pre/post weaning, with cause
    health: [],          // dewormings, vaccinations, FAMACHA, BCS, treatments — one shared log, filtered by `type`
    weights: [],         // periodic weight samples per animal
    sales: [],           // goat sales
  };
}

function tagEntries(arr, flockId) {
  // Every record needs BOTH a flock link and a stable id — older entries
  // (and a few record types before this fix) may be missing either, so
  // this repairs both without disturbing anything else about the record.
  return (arr || []).map((e) => {
    const withFlock = e.flockId ? e : { ...e, flockId };
    return withFlock.id ? withFlock : { ...withFlock, id: newId() };
  });
}

function makeLayerFlock(meta) {
  return { type: 'layer', standardKey: 'hyline_layer', setupCost: null, ...(meta || SEED.flock), id: 'layers' };
}

function makeBroilerFlock() {
  return {
    id: 'broilers', flockName: 'Broiler Batch — Ross 308', breed: 'Ross 308 (+ cockerels)', type: 'broiler',
    startDate: '2026-06-15', initialBirds: 69, location: 'Eikwe, Western Region',
    standardKey: 'ross308_broiler', setupCost: null,
  };
}

/** The farm identity shown in headers, invoices, and backups. This is the
    MIGRATION fallback only — it fills in the field for an account that
    already has real farm data saved from before this field existed. A
    brand-new account never hits this default; see freshData() below. */
function defaultFarmProfile() {
  return {
    farmName: 'AI Farms',
    location: 'Eikwe, Western Region',
    email: 'aifarms101@gmail.com',
    phone: '0597147460',
  };
}

/** Genuinely empty starter flocks for a brand-new account — no name, no
    history, no borrowed dates or bird counts. Distinct from makeLayerFlock()
    /makeBroilerFlock() above, which intentionally keep their real defaults
    since those two are also used to recover an existing pre-multi-flock
    save's actual data during migration. */
function starterFlocks() {
  return [
    { id: 'layers', flockName: 'Layer Flock', type: 'layer', standardKey: 'hyline_layer', breed: 'Hy-Line', startDate: todayISO(), initialBirds: 0, location: '', setupCost: null },
    { id: 'broilers', flockName: 'Broiler Batch', type: 'broiler', standardKey: 'ross308_broiler', breed: 'Ross 308', startDate: todayISO(), initialBirds: 0, location: '', setupCost: null },
  ];
}

function freshData() {
  return {
    flocks: starterFlocks(),
    dailyLog: [], meds: [], vax: [], feed: [], weightSamples: [],
    sales: [],
    reminders: [],
    litter: [],       // litter laid / topped up / changed / harvested as manure
    expenses: [],     // whole-farm general costs (labour, transport, utilities) + staff payments
    staff: [],        // farm help roster
    recipes: [],      // saved home-mix feed formulations
    invoices: [],     // invoices/receipts issued to buyers
    bsf: { batches: [] }, // black soldier fly larvae production — manure/waste to poultry protein
    ownerLoans: { loans: [], repayments: [] }, // owner-as-banker: real loans to the business, with interest
    customFarms: [], // user-defined farms beyond poultry/pepper/goats — any crop or livestock type
    buyers: [],           // buyer phonebook — name, phone, what they buy
    buyerAdvances: [],    // advance payments from egg buyers — name, amount, date, fulfilled status
    drugStock: [],        // medicine / vaccine inventory — doses on hand, expiry
    expenseTemplates: [], // recurring expense templates
    revenueGoals: [],     // profit / revenue targets per section + period
    dailyTasks: [],       // farm day-plan tasks — date, text, done flag
    pettyCosts: [],       // petty / running costs per farm — date, farm, item, amount
    pepper: defaultPepper(),
    goats: defaultGoats(),
    farmProfile: { farmName: '', location: '', email: '', phone: '' },
    eggMarket: { customers: [], orders: [], production: [], settings: { farmName: 'AI Farms', crateSize: 30, currentLayers: 437, avgCratesPerDay: 14, priceMin: 40, priceMax: 45, demand3DayMin: 60, demand3DayMax: 80, lowStockAlertCrates: 5, overdueOrderDays: 2 } },
    updatedAt: new Date().toISOString(),
    schemaVersion: SCHEMA_VERSION,
  };
}

/**
 * Rough count of "real" records across the farm, used to sanity-check sync
 * direction. A device whose local storage was wiped or reinstalled still
 * gets a fresh, later `updatedAt` the moment the app loads — so timestamp
 * comparison ALONE can't tell a genuine edit from a wipe. If local looks
 * dramatically emptier than the cloud, that's the wipe, not real editing,
 * and sync should recover from the cloud rather than overwrite it.
 */
function dataRichness(d) {
  if (!d) return 0;
  const p = d.pepper || {};
  const g = d.goats || {};
  return (
    (d.dailyLog || []).length + (d.feed || []).length + (d.meds || []).length +
    (d.vax || []).length + (d.weightSamples || []).length + (d.sales || []).length +
    (d.litter || []).length + (d.expenses || []).length + (d.staff || []).length +
    (d.reminders || []).length + (d.recipes || []).length + (d.invoices || []).length +
    (d.buyers || []).length + (d.buyerAdvances || []).length + (d.drugStock || []).length + (d.dailyTasks || []).length + (d.pettyCosts || []).length +
    (d.bsf?.batches || []).length +
    (d.ownerLoans?.loans || []).length + (d.ownerLoans?.repayments || []).length +
    (d.customFarms || []).reduce((s, f) => s + 1 + (f.fields || []).length + (f.scouting || []).length +
      (f.harvests || []).length + (f.healthLog || []).length + (f.feedLog || []).length + (f.salesLog || []).length, 0) +
    (p.scouting || []).length + (p.sprays || []).length + (p.harvests || []).length +
    (p.manureReadings || []).length + (p.soilReadings || []).length + (p.batches || []).length +
    (p.nurseryBatches || []).length +
    (p.inputs || []).length +
    (g.animals || []).length + (g.heats || []).length + (g.matings || []).length +
    (g.kiddings || []).length + (g.kidMortality || []).length + (g.health || []).length +
    (g.weights || []).length + (g.sales || []).length
  );
}

/* ---------------- CSV export ---------------- */

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  // RFC4180: quote a field whenever it contains a comma, quote, or newline,
  // and double up any quotes inside it. A reader (Excel, Sheets) treats an
  // embedded newline inside quotes as part of the cell, not a new row.
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function toCSV(rows, columns) {
  const header = columns.map((c) => csvCell(c.label)).join(',');
  const body = rows
    .map((r) => columns.map((c) => csvCell(typeof c.get === 'function' ? c.get(r) : r[c.key])).join(','))
    .join('\n');
  return rows.length ? `${header}\n${body}` : header;
}

function downloadCSV(filename, csv) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------------- Invoices & receipts ---------------- */

/** Next sequential number for this year and doc type, e.g. INV-2026-004.
    Counts existing invoices rather than storing a running counter, so it
    stays correct even after a restore or a sync from another device. */
function nextInvoiceNumber(invoices, kind, date) {
  const prefix = kind === 'receipt' ? 'RCT' : 'INV';
  const year = (date || todayISO()).slice(0, 4);
  const countThisYear = (invoices || []).filter(
    (i) => i.kind === kind && (i.docNumber || '').startsWith(`${prefix}-${year}-`)
  ).length;
  return `${prefix}-${year}-${String(countThisYear + 1).padStart(3, '0')}`;
}

/** True if a saved payload was written by a newer app version than this
    build understands. Never guess at upgrading it — just flag it so the
    caller (restore, sync) can decide whether to proceed. */
function isFromNewerSchema(saved) {
  return Boolean(saved) && Number(saved.schemaVersion) > SCHEMA_VERSION;
}

function migrate(saved) {
  let flocks = saved.flocks;
  if (!flocks || !flocks.length) {
    // Old single-flock save: the existing flock becomes the layer flock.
    flocks = [makeLayerFlock(saved.flock), makeBroilerFlock()];
  }
  flocks = flocks.map((f) => ({ status: 'active', ...f }));
  const pepper = saved.pepper || defaultPepper();
  // Existing fields from before the unified spray programme system predate
  // stored events entirely — their programme used to be computed live from
  // the hardcoded template. Backfill it once here so an in-use field (one
  // with a transplant date already set) doesn't suddenly look empty; a
  // field nobody has started yet just gets a clean, empty programme.
  pepper.fields = (pepper.fields || []).map((f) => {
    if (f.sprayProgramme && f.sprayProgramme.events) return f;
    return { ...f, sprayProgramme: { events: f.transplantDate ? loadBellPepperTemplate() : [] } };
  });
  return {
    flocks,
    dailyLog: tagEntries(saved.dailyLog || SEED.dailyLog, 'layers'),
    meds: tagEntries(saved.meds || SEED.meds, 'layers'),
    vax: tagEntries(saved.vax || SEED.vax, 'layers'),
    feed: tagEntries(saved.feed || SEED.feed, 'layers'),
    weightSamples: tagEntries(saved.weightSamples || [], 'layers'),
    sales: saved.sales || [],
    reminders: saved.reminders || [],
    litter: saved.litter || [],
    expenses: saved.expenses || [],
    staff: (saved.staff || []).map((s) => (s.id ? s : { ...s, id: newId() })),
    recipes: saved.recipes || [],
    invoices: saved.invoices || [],
    buyers: saved.buyers || [],
    buyerAdvances: saved.buyerAdvances || [],
    drugStock: saved.drugStock || [],
    expenseTemplates: saved.expenseTemplates || [],
    revenueGoals: saved.revenueGoals || [],
    dailyTasks: saved.dailyTasks || [],
    pettyCosts: saved.pettyCosts || [],
    bsf: { batches: (saved.bsf && saved.bsf.batches) || [] },
    ownerLoans: {
      loans: (saved.ownerLoans && saved.ownerLoans.loans) || [],
      repayments: (saved.ownerLoans && saved.ownerLoans.repayments) || [],
    },
    customFarms: (saved.customFarms || []).map((f) => ({
      ...f,
      fields: (f.fields || []).map((fl) => ({
        ...fl,
        sprayProgramme: (fl.sprayProgramme && fl.sprayProgramme.events) ? fl.sprayProgramme : { events: [] },
      })),
    })),
    farmProfile: saved.farmProfile || defaultFarmProfile(),
    pepper: {
      ...defaultPepper(),
      ...pepper,
      fields: (pepper.fields && pepper.fields.length ? pepper.fields : defaultPepper().fields)
        .map((f) => ({ ...fieldSoilDefaults(), ...f })),
      inputs: pepper.inputs || [],
      manureReadings: pepper.manureReadings || [],
      soilReadings: pepper.soilReadings || [],
      batches: pepper.batches || [],
      nurseryBatches: pepper.nurseryBatches || [],
      cropExpenses: pepper.cropExpenses || [],
    },
    goats: { ...defaultGoats(), ...(saved.goats || {}) },
    eggMarket: saved.eggMarket || { customers: [], orders: [], production: [], settings: { farmName: 'AI Farms', crateSize: 30, currentLayers: 437, avgCratesPerDay: 14, priceMin: 40, priceMax: 45, demand3DayMin: 60, demand3DayMax: 80, lowStockAlertCrates: 5, overdueOrderDays: 2 } },
    updatedAt: saved.updatedAt || new Date().toISOString(),
    // Always stamped with what THIS build produced, not what was read in —
    // once migrate() has run, the in-memory shape matches the current
    // schema regardless of how old the source file or cloud record was.
    schemaVersion: SCHEMA_VERSION,
  };
}

function loadData(profileId) {
  try {
    // Try profile-specific key first
    const key = profileId ? PROFILE_DATA_KEY(profileId) : null;
    if (key) {
      const raw = localStorage.getItem(key);
      if (raw) return migrate(JSON.parse(raw));
    }
    // Fall back to legacy key (migration path — owner claims existing data)
    const legacy = localStorage.getItem(STORAGE_KEY);
    if (legacy) return migrate(JSON.parse(legacy));
  } catch (e) { /* ignore corrupt storage */ }
  return freshData();
}

function saveData(profileId, dataObj) {
  try {
    const key = profileId ? PROFILE_DATA_KEY(profileId) : STORAGE_KEY;
    localStorage.setItem(key, JSON.stringify(dataObj));
  } catch (e) {
    console.warn('Local save failed:', e);
  }
}

const FEED_STANDARD = SEED.feedStandard;

/* ---------------- Laying rate & egg tracking ---------------- */

const CRATE_SIZE = 30; // eggs per crate — the common Ghanaian standard; adjust your own count if yours differs
const LAY_DROP_ALERT_PTS = 10; // a week-over-week fall of this many percentage points is worth flagging
const LAY_DROP_MIN_BASELINE = 15; // don't fire the alert during the noisy early ramp-up before a real rate is established

/* A typical commercial Hy-Line Brown production curve, week of age -> hen-day
   %. Published husbandry figures, not a guarantee — every flock's actual
   curve depends on nutrition, health, heat, and light programme. Used only
   as a reference line to compare against, the same way broiler weight is
   already compared to the Ross 308 standard. */
const HYLINE_LAY_STANDARD = [
  { week: 18, layPct: 5 }, { week: 19, layPct: 20 }, { week: 20, layPct: 45 },
  { week: 21, layPct: 65 }, { week: 22, layPct: 78 }, { week: 23, layPct: 85 },
  { week: 24, layPct: 89 }, { week: 25, layPct: 91 }, { week: 26, layPct: 92 },
  { week: 30, layPct: 93 }, { week: 40, layPct: 92 }, { week: 50, layPct: 90 },
  { week: 60, layPct: 87 }, { week: 70, layPct: 83 }, { week: 80, layPct: 78 },
  { week: 90, layPct: 72 },
];

function hylineLayStandardForWeek(week) {
  const rows = HYLINE_LAY_STANDARD;
  if (week < rows[0].week) return null;
  if (week >= rows[rows.length - 1].week) return rows[rows.length - 1].layPct;
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1];
    if (week >= a.week && week < b.week) {
      // straight-line interpolation between the two nearest reference points
      const t = (week - a.week) / (b.week - a.week);
      return Math.round((a.layPct + t * (b.layPct - a.layPct)) * 10) / 10;
    }
  }
  return null;
}

/** The date of the earliest daily-log entry with any eggs recorded — the
    flock's real point-of-lay, not a breed-standard guess. Derived from the
    log itself so it can never drift out of sync with what was actually
    recorded. */
function firstEggDate(dailyLog) {
  const withEggs = dailyLog.filter((r) => (Number(r.eggs) || 0) > 0).sort((a, b) => new Date(a.date) - new Date(b.date));
  return withEggs.length ? withEggs[0].date : null;
}

/** Hen-day % over a date range, weighted by actual eggs and bird-days rather
    than averaging each day's percentage — robust to gaps in logging, where
    a simple average of daily percentages would be skewed by missing days. */
function weightedLayPct(dailyLog, fromDate, toDate) {
  const rows = dailyLog.filter((r) => r.date >= fromDate && r.date <= toDate && r.closing);
  if (!rows.length) return null;
  const eggs = rows.reduce((s, r) => s + (Number(r.eggs) || 0), 0);
  const birdDays = rows.reduce((s, r) => s + r.closing, 0);
  return birdDays ? (eggs / birdDays) * 100 : null;
}

/** The best 7-day-average laying rate the flock has hit so far, and the
    date it ended on — a rolling week rather than a single day, so one
    unusually good (or under-logged) day doesn't get crowned "peak" on its
    own. Matches how peak production is normally talked about in the
    industry: a peak week, not a peak day. */
function layPeakSoFar(dailyLog) {
  let best = null;
  dailyLog.forEach((r) => {
    const rate = weightedLayPct(dailyLog, addDaysISO(r.date, -6), r.date);
    if (rate != null && (!best || rate > best.pct)) best = { pct: rate, date: r.date };
  });
  return best;
}

/** Eggs collected (+), cracked (-), and sold (-) merged chronologically into
    one running stock balance — same "ledger" approach already used for feed,
    just for eggs. Sales logged by the crate are converted to pieces using
    CRATE_SIZE so the balance is always in a single, comparable unit. */
function buildEggLedger(dailyLog, sales) {
  const events = [
    ...dailyLog.filter((r) => (Number(r.eggs) || 0) > 0).map((r) => ({ date: r.date, delta: Number(r.eggs), kind: 'collected', ref: r })),
    ...dailyLog.filter((r) => (Number(r.eggsCracked) || 0) > 0).map((r) => ({ date: r.date, delta: -Number(r.eggsCracked), kind: 'cracked', ref: r })),
    ...sales.filter((s) => s.item === 'Eggs (crates)' || s.item === 'Eggs (pieces)').map((s) => {
      const pieces = s.item === 'Eggs (crates)' ? (Number(s.quantity) || 0) * CRATE_SIZE : (Number(s.quantity) || 0);
      return { date: s.date, delta: -pieces, kind: 'sold', ref: s };
    }),
  ].sort((a, b) => {
    const d = new Date(a.date) - new Date(b.date);
    if (d !== 0) return d;
    // same day: eggs collected before any leave as cracked/sold, so the
    // balance never dips negative purely from same-day ordering
    return a.kind === 'collected' ? -1 : (b.kind === 'collected' ? 1 : 0);
  });
  let running = 0;
  return events.map((e) => { running += e.delta; return { ...e, balance: running }; });
}

const LITTER_CHANGE_DAYS = 42;      // typical deep-litter interval before a full change
const LITTER_MATERIALS = ['Sawdust', 'Wood shavings', 'Rice husk', 'Groundnut shell', 'Other'];
const LITTER_ACTIONS = ['Laid fresh', 'Top-up', 'Turned / stirred', 'Full change', 'Removed to field'];
const LITTER_CONDITIONS = ['Dry', 'Damp', 'Caked', 'Wet'];

/* Standard vaccination programmes. Dates are calculated from the flock start
   date. These are typical Ghanaian schedules — always confirm against your
   hatchery's advice and your vet, since local disease pressure varies. */
const VAX_TEMPLATES = {
  hyline_layer: [
    { day: 7, disease: 'Newcastle + IB', vaccine: 'NDV/IB (Ma5 + Clone30)', route: 'Eye drop' },
    { day: 14, disease: 'Gumboro (IBD)', vaccine: 'IBD intermediate', route: 'Drinking water' },
    { day: 21, disease: 'Gumboro (IBD)', vaccine: 'IBD booster', route: 'Drinking water' },
    { day: 28, disease: 'Newcastle', vaccine: 'Lasota', route: 'Drinking water' },
    { day: 42, disease: 'Fowl Pox', vaccine: 'Fowl pox', route: 'Wing web' },
    { day: 56, disease: 'Newcastle', vaccine: 'Lasota booster', route: 'Drinking water' },
    { day: 70, disease: 'Fowl Typhoid', vaccine: 'Fowl typhoid 9R', route: 'Injection' },
    { day: 112, disease: 'Newcastle', vaccine: 'ND killed (pre-lay)', route: 'Injection' },
  ],
  ross308_broiler: [
    { day: 7, disease: 'Newcastle + IB', vaccine: 'NDV/IB (Ma5 + Clone30)', route: 'Eye drop' },
    { day: 14, disease: 'Gumboro (IBD)', vaccine: 'IBD intermediate', route: 'Drinking water' },
    { day: 21, disease: 'Gumboro (IBD)', vaccine: 'IBD booster', route: 'Drinking water' },
    { day: 28, disease: 'Newcastle', vaccine: 'Lasota booster', route: 'Drinking water' },
  ],
};

/* Feed-mix ingredients. Nutrient values are typical book figures for Ghanaian
   inputs — good enough to compare blends and catch a bad ratio, but the
   concentrate bag's own label always wins. */
const INGREDIENTS = [
  { id: 'maize', name: 'Maize', protein: 8.5, calcium: 0.02, energy: 3350, defaultPrice: 5.5 },
  { id: 'bran', name: 'Wheat bran', protein: 15.0, calcium: 0.14, energy: 1300, defaultPrice: 3.5 },
  { id: 'layerconc', name: 'Layer concentrate', protein: 38.0, calcium: 9.0, energy: 2000, defaultPrice: 14.0 },
  { id: 'broilerconc', name: 'Broiler concentrate', protein: 40.0, calcium: 3.0, energy: 2100, defaultPrice: 15.0 },
  { id: 'soya', name: 'Soya meal', protein: 44.0, calcium: 0.3, energy: 2230, defaultPrice: 9.0 },
  { id: 'fishmeal', name: 'Fish meal', protein: 60.0, calcium: 5.0, energy: 2800, defaultPrice: 18.0 },
  { id: 'oil', name: 'Palm / vegetable oil', protein: 0, calcium: 0, energy: 8800, defaultPrice: 16.0 },
  { id: 'oyster', name: 'Oyster shell / limestone', protein: 0, calcium: 38.0, energy: 0, defaultPrice: 2.0 },
  { id: 'salt', name: 'Salt / premix', protein: 0, calcium: 0, energy: 0, defaultPrice: 6.0 },
];

const RATION_TARGETS = {
  layer: { label: 'Layer (in lay)', protein: [16, 18], calcium: [3.4, 4.2], energy: [2600, 2800] },
  grower: { label: 'Grower / pullet', protein: [14.5, 16.5], calcium: [0.9, 1.3], energy: [2500, 2750] },
  broiler_starter: { label: 'Broiler starter', protein: [21, 23], calcium: [0.8, 1.2], energy: [2800, 3050] },
  broiler_finisher: { label: 'Broiler finisher', protein: [18, 20], calcium: [0.8, 1.2], energy: [2900, 3200] },
};

/* ---------------- small building blocks ---------------- */

function DayRing({ pct, size = 52, color = '#D4A537' }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, pct));
  return (
    <svg className="ring" viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#423827" strokeWidth="4" />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={color} strokeWidth="4" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - clamped)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

function StatCard({ title, value, tone, foot }) {
  return (
    <div className="card">
      <p className="card-title">{title}</p>
      <div className={`stat-value ${tone || ''}`}>{value}</div>
      {foot && <p className="stat-foot">{foot}</p>}
    </div>
  );
}

function Modal({ title, sub, onClose, children }) {
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <h3>{title}</h3>
        {sub && <p className="modal-sub">{sub}</p>}
        {children}
      </div>
    </div>
  );
}

function Field({ label, span2, children }) {
  return <div className={`field${span2 ? ' span-2' : ''}`}>{label && <label>{label}</label>}{children}</div>;
}

/* ---------------- toast + confirm (replaces alert()/confirm()) ---------------- */

const ToastConfirmContext = createContext(null);

/** In-app replacement for window.alert/confirm — neither freezes the page
    nor looks foreign on mobile. Mounted once at the root; any component
    calls useToastConfirm() to reach it without prop-threading through
    every intermediate table and tab. */
function ToastConfirmProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  const showToast = useCallback((message, tone = 'default') => {
    setToast({ message, tone, key: Date.now() });
  }, []);

  const askConfirm = useCallback((message, opts = {}) => {
    return new Promise((resolve) => {
      setConfirmState({ message, resolve, danger: opts.danger !== false, confirmLabel: opts.confirmLabel || 'Delete' });
    });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  function resolveConfirm(result) {
    confirmState?.resolve(result);
    setConfirmState(null);
  }

  return (
    <ToastConfirmContext.Provider value={{ showToast, askConfirm }}>
      {children}
      {toast && (
        <div className={`toast-pop toast-${toast.tone}`} key={toast.key} role="status">
          {toast.message}
        </div>
      )}
      {confirmState && (
        <div className="confirm-overlay" onClick={() => resolveConfirm(false)}>
          <div className="confirm-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <p>{confirmState.message}</p>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => resolveConfirm(false)}>Cancel</button>
              <button className={confirmState.danger ? 'btn btn-rust' : 'btn btn-gold'} onClick={() => resolveConfirm(true)}>
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastConfirmContext.Provider>
  );
}

function useToastConfirm() {
  const ctx = useContext(ToastConfirmContext);
  if (!ctx) throw new Error('useToastConfirm must be used inside ToastConfirmProvider');
  return ctx;
}

/* ---------------- main app ---------------- */

/* ============================================================
   NOTIFICATIONS — build alert list from live farm data
   ============================================================ */
function useNotifications({ data, activeFlock, feedDaysLeft, vaxPending,
  litterDue, litterCondition, weeksToPOL, flockMargin, flockCost,
  dailyLog, daysSinceLastEntry }) {

  return useMemo(() => {
    const alerts = [];
    const today = todayISO();

    /* ── 1. Feed running low ── */
    if (feedDaysLeft !== null && feedDaysLeft <= 3) {
      alerts.push({
        id: 'feed-low',
        level: feedDaysLeft <= 1 ? 'critical' : 'warning',
        icon: '🌾',
        title: feedDaysLeft <= 0 ? 'Feed store empty!' : `Feed runs out in ${feedDaysLeft} day${feedDaysLeft === 1 ? '' : 's'}`,
        body: 'Restock now to avoid a gap in feeding.',
        action: { label: 'Go to Feed', workspace: 'poultry', tab: 'feed' },
      });
    }

    /* ── 2. Vaccination overdue / due today ── */
    (vaxPending || []).forEach((v) => {
      const days = v.daysLeft;
      if (days !== null && days <= 0) {
        alerts.push({
          id: `vax-overdue-${v.id}`,
          level: 'critical',
          icon: '💉',
          title: `Vaccination overdue: ${v.disease || v.vaccine}`,
          body: days === 0 ? 'Due today — administer now.' : `${Math.abs(days)} day${Math.abs(days)===1?'':'s'} overdue.`,
          action: { label: 'Go to Vaccination', workspace: 'poultry', tab: 'health' },
        });
      } else if (days !== null && days <= 3) {
        alerts.push({
          id: `vax-soon-${v.id}`,
          level: 'warning',
          icon: '💉',
          title: `Vaccination due in ${days} day${days===1?'':'s'}: ${v.disease || v.vaccine}`,
          body: `Due ${fmtDate(v.dueDate)} — prepare vaccine and equipment.`,
          action: { label: 'Go to Vaccination', workspace: 'poultry', tab: 'health' },
        });
      }
    });

    /* ── 3. Mortality spike ── */
    const todayEntry = dailyLog.find((r) => r.date === today);
    const todayDeaths = todayEntry ? (Number(todayEntry.mortality) || 0) : null;
    if (todayDeaths !== null && dailyLog.length >= 7) {
      const recent = dailyLog.slice(-7);
      const avgDeaths = recent.reduce((s, r) => s + (Number(r.mortality) || 0), 0) / recent.length;
      if (todayDeaths > 0 && todayDeaths >= Math.max(2, avgDeaths * 2)) {
        alerts.push({
          id: 'mortality-spike',
          level: 'critical',
          icon: '⚠️',
          title: `Mortality spike: ${todayDeaths} deaths today`,
          body: `Your 7-day average is ${avgDeaths.toFixed(1)}/day. Inspect the flock immediately.`,
          action: { label: 'View Log', workspace: 'poultry', tab: 'log' },
        });
      }
    }

    /* ── 4. Daily log not filled in ── */
    if (daysSinceLastEntry !== null && daysSinceLastEntry >= 1) {
      alerts.push({
        id: 'log-missing',
        level: daysSinceLastEntry >= 3 ? 'critical' : 'info',
        icon: '📋',
        title: daysSinceLastEntry === 1
          ? "Today's daily log is missing"
          : `Daily log missing for ${daysSinceLastEntry} days`,
        body: 'Log today\'s bird count, feed, eggs and deaths to keep your data accurate.',
        action: { label: 'Log Today', workspace: 'poultry', tab: 'log' },
      });
    }

    /* ── 5. Litter change overdue ── */
    if (litterDue) {
      const tone = litterCondition === 'Wet' || litterCondition === 'Caked' ? 'critical' : 'warning';
      alerts.push({
        id: 'litter-due',
        level: tone,
        icon: '🏠',
        title: `Litter change overdue${litterCondition ? ` — condition: ${litterCondition}` : ''}`,
        body: 'Wet or compacted litter increases ammonia and disease risk. Change or top-dress now.',
        action: { label: 'Go to Litter', workspace: 'poultry', tab: 'house' },
      });
    }

    /* ── 6. Pepper spray due ── */
    const pepperFields = (data.pepper?.fields || []).filter((f) => f.transplantDate);
    pepperFields.forEach((field) => {
      const events = (field.sprayProgramme?.events || []);
      const upcoming = events
        .map((e) => ({ ...e, daysAway: daysBetween(today, e.dueDate || e.date) }))
        .filter((e) => e.daysAway !== null && e.daysAway <= 2 && e.daysAway >= -1 && !e.done)
        .sort((a, b) => a.daysAway - b.daysAway);
      upcoming.forEach((ev) => {
        const when = ev.daysAway < 0 ? `${Math.abs(ev.daysAway)}d overdue` : ev.daysAway === 0 ? 'today' : `in ${ev.daysAway}d`;
        alerts.push({
          id: `spray-${field.id}-${ev.id}`,
          level: ev.daysAway <= 0 ? 'warning' : 'info',
          icon: '🌶',
          title: `Spray due ${when} — ${field.name}`,
          body: `${ev.product || ev.type || 'Scheduled spray'} · ${fmtDate(ev.dueDate || ev.date)}`,
          action: { label: 'Go to Pepper', workspace: 'pepper', tab: 'schedule' },
        });
      });
    });

    /* ── 7. Point of Lay reached ── */
    if (weeksToPOL !== null && weeksToPOL <= 0 && activeFlock.type === 'layer') {
      const eggsLogged = (data.sales || []).filter((s) => (s.item||'').toLowerCase().includes('egg') && s.flockId === activeFlock.id).length;
      if (!eggsLogged) {
        alerts.push({
          id: 'pol-reached',
          level: 'info',
          icon: '🥚',
          title: `${activeFlock.flockName} has reached Point of Lay!`,
          body: 'Your hens should be starting to lay. Log your first egg sales when ready.',
          action: { label: 'Log Sales', workspace: 'poultry', tab: 'sales' },
        });
      }
    }

    /* ── 8. Break-even / revenue milestone ── */
    if (flockCost > 0 && flockMargin !== null) {
      if (flockMargin >= 0 && flockMargin < 500) {
        alerts.push({
          id: 'breakeven',
          level: 'info',
          icon: '🎯',
          title: `Break-even reached on ${activeFlock.flockName}!`,
          body: `Revenue has covered all costs. Every cedi from here is profit.`,
          action: { label: 'View Financials', workspace: 'financials', tab: null },
        });
      }
    }

    /* ── 9. Data backup reminder (every 30 days) ── */
    try {
      const lastBackup = localStorage.getItem('aifarms_last_backup');
      if (!lastBackup || daysBetween(lastBackup, today) >= 30) {
        alerts.push({
          id: 'backup-reminder',
          level: 'info',
          icon: '💾',
          title: lastBackup ? `Backup overdue — ${daysBetween(lastBackup, today)} days since last backup` : 'No backup yet — protect your farm data',
          body: 'Download a backup file so you can restore your data if anything goes wrong.',
          action: { label: 'Backup now', workspace: '__backup__', tab: null },
        });
      }
    } catch {}

    // Sort: critical first, then warning, then info
    const order = { critical: 0, warning: 1, info: 2 };
    return alerts.sort((a, b) => order[a.level] - order[b.level]);
  }, [feedDaysLeft, vaxPending, litterDue, litterCondition, weeksToPOL,
      flockMargin, flockCost, dailyLog, daysSinceLastEntry, data, activeFlock]);
}

/* ── Bell icon + dropdown panel ── */
function NotificationBell({ alerts, onNavigate }) {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('aifarms_dismissed_alerts') || '[]')); }
    catch { return new Set(); }
  });
  const ref = useRef(null);

  const visible = alerts.filter((a) => !dismissed.has(a.id));
  const critCount = visible.filter((a) => a.level === 'critical').length;
  const badgeCount = visible.length;

  useEffect(() => {
    function handleClick(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  function dismiss(id) {
    const next = new Set([...dismissed, id]);
    setDismissed(next);
    try { localStorage.setItem('aifarms_dismissed_alerts', JSON.stringify([...next])); } catch {}
  }
  function dismissAll() {
    const next = new Set([...dismissed, ...visible.map((a) => a.id)]);
    setDismissed(next);
    try { localStorage.setItem('aifarms_dismissed_alerts', JSON.stringify([...next])); } catch {}
  }
  // Clear dismissals once a day so fresh alerts re-appear
  useEffect(() => {
    const lastReset = localStorage.getItem('aifarms_alert_reset');
    const today = todayISO();
    if (lastReset !== today) {
      setDismissed(new Set());
      localStorage.removeItem('aifarms_dismissed_alerts');
      localStorage.setItem('aifarms_alert_reset', today);
    }
  }, []);

  const levelColor = { critical: '#C15F41', warning: '#D4A537', info: '#7A9A66' };
  const levelBg    = { critical: 'rgba(193,95,65,0.12)', warning: 'rgba(212,165,55,0.10)', info: 'rgba(122,154,102,0.10)' };

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          position: 'relative', background: 'transparent', border: 'none',
          cursor: 'pointer', padding: '6px 8px', borderRadius: 8,
          color: critCount > 0 ? '#C15F41' : badgeCount > 0 ? '#D4A537' : '#83786A',
          fontSize: 20, lineHeight: 1,
          transition: 'color .15s',
        }}
        title="Notifications"
      >
        🔔
        {badgeCount > 0 && (
          <span style={{
            position: 'absolute', top: 2, right: 2,
            background: critCount > 0 ? '#C15F41' : '#D4A537',
            color: '#fff', borderRadius: '50%',
            fontSize: 10, fontWeight: 700, minWidth: 16, height: 16,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            lineHeight: 1, padding: '0 3px',
          }}>{badgeCount > 9 ? '9+' : badgeCount}</span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'fixed',
          top: (() => { const r = ref.current?.getBoundingClientRect(); return r ? r.bottom + 6 : 60; })(),
          right: 8,
          zIndex: 9999,
          background: '#1E1A12', border: '1px solid rgba(212,165,55,0.25)',
          borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          width: 340, maxWidth: 'calc(100vw - 16px)', maxHeight: '70vh', overflowY: 'auto',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '12px 14px 10px', borderBottom: '1px solid rgba(212,165,55,0.12)' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#f5ead8' }}>
              Alerts {badgeCount > 0 && <span style={{ color: '#D4A537' }}>({badgeCount})</span>}
            </span>
            {badgeCount > 0 && (
              <button onClick={dismissAll}
                style={{ fontSize: 11, color: '#83786A', background: 'none', border: 'none', cursor: 'pointer' }}>
                Clear all
              </button>
            )}
          </div>

          {visible.length === 0 && (
            <div style={{ padding: '24px 16px', textAlign: 'center', color: '#83786A', fontSize: 13 }}>
              ✅ All clear — no alerts right now.
            </div>
          )}

          {visible.map((a) => (
            <div key={a.id} style={{
              padding: '12px 14px',
              borderBottom: '1px solid rgba(255,255,255,0.04)',
              background: levelBg[a.level],
            }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <span style={{ fontSize: 18, flexShrink: 0, marginTop: 1 }}>{a.icon}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 13, fontWeight: 700, margin: '0 0 3px',
                    color: levelColor[a.level] }}>{a.title}</p>
                  <p style={{ fontSize: 12, color: '#B9AD9A', margin: '0 0 8px', lineHeight: 1.4 }}>{a.body}</p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {a.action && (
                      <button onClick={() => { onNavigate(a.action); setOpen(false); }}
                        style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 5,
                          border: `1px solid ${levelColor[a.level]}`, background: 'transparent',
                          color: levelColor[a.level], cursor: 'pointer' }}>
                        {a.action.label}
                      </button>
                    )}
                    <button onClick={() => dismiss(a.id)}
                      style={{ fontSize: 11, padding: '3px 8px', borderRadius: 5,
                        border: '1px solid rgba(255,255,255,0.1)', background: 'transparent',
                        color: '#83786A', cursor: 'pointer' }}>
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   GLOBAL SEARCH
   ============================================================ */
function GlobalSearch({ data, flocks, onNavigate }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    function handleClick(e) { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits = [];

    // Poultry sales
    (data.sales || []).forEach((s) => {
      const flock = flocks.find((f) => f.id === s.flockId);
      const text = `${s.item||''} ${s.buyer||''} ${flock?.flockName||''}`.toLowerCase();
      if (text.includes(q)) hits.push({
        id: `sale-${s.id}`, icon: '🐔',
        title: `${s.item || 'Poultry sale'} — ${flock?.flockName || ''}`,
        sub: `${fmtDate(s.date)} · GH₵ ${Number(s.amount||0).toLocaleString('en-GB',{minimumFractionDigits:2})}${s.buyer?' · '+s.buyer:''}`,
        action: { workspace: 'poultry', tab: 'sales' },
      });
    });

    // Pepper harvests
    (data.pepper?.harvests || []).forEach((h) => {
      const text = `pepper harvest ${h.buyer||''} ${h.fieldName||''} ${h.grade||''}`.toLowerCase();
      if (text.includes(q)) hits.push({
        id: `phv-${h.id}`, icon: '🌶',
        title: `Pepper harvest — ${h.fieldName || 'field'}`,
        sub: `${fmtDate(h.date)} · ${harvestQtyLabel(h)}${h.buyer?' · '+h.buyer:''}`,
        action: { workspace: 'pepper', tab: 'harvests' },
      });
    });

    // Goat sales
    (data.goats?.sales || []).forEach((s) => {
      const text = `goat sale ${s.buyer||''} ${s.notes||''}`.toLowerCase();
      if (text.includes(q)) hits.push({
        id: `goat-${s.id}`, icon: '🐐',
        title: `Goat sale${s.weightKg?' — '+s.weightKg+'kg':''}`,
        sub: `${fmtDate(s.date)} · GH₵ ${Number(s.price||0).toLocaleString('en-GB',{minimumFractionDigits:2})}${s.buyer?' · '+s.buyer:''}`,
        action: { workspace: 'goats', tab: null },
      });
    });

    // Flocks
    flocks.forEach((f) => {
      if (`${f.flockName} ${f.breed} ${f.location}`.toLowerCase().includes(q)) hits.push({
        id: `flock-${f.id}`, icon: '🐣',
        title: f.flockName,
        sub: `${f.breed} · started ${fmtDate(f.startDate)} · ${f.location || 'no location'}`,
        action: { workspace: 'poultry', tab: 'dashboard' },
      });
    });

    // Expenses
    (data.expenses || []).forEach((e) => {
      const text = `${e.category||''} ${e.description||''} ${e.scope||''}`.toLowerCase();
      if (text.includes(q)) hits.push({
        id: `exp-${e.id}`, icon: '📤',
        title: `${e.category || 'Expense'}: ${e.description || ''}`,
        sub: `${fmtDate(e.date)} · GH₵ ${Number(e.amount||0).toLocaleString('en-GB',{minimumFractionDigits:2})} · ${e.scope||'whole farm'}`,
        action: { workspace: 'financials', tab: null },
      });
    });

    // Custom farms
    (data.customFarms || []).forEach((farm) => {
      if (farm.name.toLowerCase().includes(q)) hits.push({
        id: `farm-${farm.id}`, icon: '🌾',
        title: farm.name,
        sub: `${farm.category} · My Farms`,
        action: { workspace: 'custom', tab: null },
      });
      (farm.salesLog || []).forEach((s) => {
        const text = `${farm.name} ${s.notes||''} ${s.buyer||''}`.toLowerCase();
        if (text.includes(q)) hits.push({
          id: `csl-${s.id}`, icon: '🌾',
          title: `${farm.name} sale`,
          sub: `${fmtDate(s.date)} · GH₵ ${Number(s.amount||0).toLocaleString('en-GB',{minimumFractionDigits:2})}`,
          action: { workspace: 'custom', tab: null },
        });
      });
    });

    // Pepper spray events
    (data.pepper?.fields || []).forEach((field) => {
      (field.sprayProgramme?.events || []).forEach((ev) => {
        const text = `spray ${field.name} ${ev.product||''} ${ev.type||''}`.toLowerCase();
        if (text.includes(q)) hits.push({
          id: `spev-${field.id}-${ev.id}`, icon: '🌶',
          title: `${ev.product || ev.type || 'Spray'} — ${field.name}`,
          sub: `Due ${fmtDate(ev.dueDate || ev.date)}${ev.done?' · ✓ done':''}`,
          action: { workspace: 'pepper', tab: 'schedule' },
        });
      });
    });

    return hits.slice(0, 12);
  }, [query, data, flocks]);

  function handleKey(e) {
    if (e.key === 'Escape') { setOpen(false); setQuery(''); }
  }

  return (
    <div ref={wrapRef} style={{ position: 'relative', flex: 1, maxWidth: 380 }}>
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)',
          fontSize: 14, color: '#83786A', pointerEvents: 'none' }}>🔍</span>
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKey}
          placeholder="Search sales, flocks, expenses, sprays…"
          style={{
            width: '100%', boxSizing: 'border-box',
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(212,165,55,0.2)',
            borderRadius: 8, padding: '7px 10px 7px 32px',
            color: '#f5ead8', fontSize: 13, outline: 'none',
          }}
        />
        {query && (
          <button onClick={() => { setQuery(''); setOpen(false); }}
            style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
              background: 'none', border: 'none', color: '#83786A', cursor: 'pointer', fontSize: 14 }}>
            ✕
          </button>
        )}
      </div>

      {open && results.length > 0 && (
        <div style={{
          position: 'absolute', top: '110%', left: 0, right: 0, zIndex: 9999,
          background: '#1E1A12', border: '1px solid rgba(212,165,55,0.25)',
          borderRadius: 10, boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          maxHeight: 380, overflowY: 'auto',
        }}>
          {results.map((r) => (
            <button key={r.id}
              onClick={() => { onNavigate(r.action); setQuery(''); setOpen(false); }}
              style={{
                display: 'flex', gap: 10, alignItems: 'flex-start',
                width: '100%', textAlign: 'left', padding: '10px 14px',
                background: 'transparent', border: 'none', cursor: 'pointer',
                borderBottom: '1px solid rgba(255,255,255,0.04)',
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(212,165,55,0.08)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            >
              <span style={{ fontSize: 16, flexShrink: 0, marginTop: 1 }}>{r.icon}</span>
              <div>
                <p style={{ fontSize: 13, fontWeight: 600, color: '#f5ead8', margin: '0 0 2px' }}>{r.title}</p>
                <p style={{ fontSize: 11, color: '#83786A', margin: 0 }}>{r.sub}</p>
              </div>
            </button>
          ))}
          <div style={{ padding: '6px 14px', fontSize: 11, color: '#83786A', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
            {results.length} result{results.length !== 1 ? 's' : ''}
          </div>
        </div>
      )}
      {open && query.length >= 2 && results.length === 0 && (
        <div style={{
          position: 'absolute', top: '110%', left: 0, right: 0, zIndex: 9999,
          background: '#1E1A12', border: '1px solid rgba(212,165,55,0.25)',
          borderRadius: 10, boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          padding: '16px 14px', color: '#83786A', fontSize: 13, textAlign: 'center',
        }}>
          No results for "<strong style={{color:'#B9AD9A'}}>{query}</strong>"
        </div>
      )}
    </div>
  );
}

/* ── Theme ── */
const ThemeContext = createContext({ theme: 'dark', toggleTheme: () => {} });
function useTheme() { return useContext(ThemeContext); }

/* ═══════════════════════════════════════════════════════════════
   ProfileGate — shown on app start when no profile is active.
   Screens: 'list' → pick a profile or create new
            'unlock' → enter PIN for chosen profile
            'create' → enter name + farm name + PIN for new profile
   ═══════════════════════════════════════════════════════════════ */
function PinPad({ value, onChange, onSubmit, label, error }) {
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, '⌫'];
  return (
    <div style={{ textAlign: 'center' }}>
      {label && <div style={{ fontSize: 13, color: '#aaa', marginBottom: 10 }}>{label}</div>}
      {/* PIN dots */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginBottom: 18 }}>
        {[0, 1, 2, 3].map((i) => (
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
                const next = value.length < 4 ? value + String(d) : value;
                onChange(next);
                if (next.length === 4) setTimeout(() => onSubmit(next), 120);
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

function ProfileGate({ onUnlocked }) {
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
  const [cError, setCError]     = useState('');

  const hasMigrationData = (() => {
    try { return !!localStorage.getItem(STORAGE_KEY); } catch { return false; }
  })();

  function handleUnlock(enteredPin) {
    const profile = profiles.find((p) => p.id === selectedId);
    if (!profile) return;
    if (hashPin(enteredPin) === profile.pinHash) {
      setActiveProfileId(profile.id);
      onUnlocked(profile);
    } else {
      setPin('');
      setPinError('Wrong PIN — try again');
      setTimeout(() => setPinError(''), 2000);
    }
  }

  function handleCreate() {
    if (!cName.trim() || !cFarm.trim()) { setCError('Please fill in your name and farm name.'); return; }
    setCStep(2); setCError('');
  }

  function handlePinSet(p) {
    setCPin(p);
    if (p.length === 4) { setCStep(3); setCPin2(''); }
  }

  function handlePinConfirm(p) {
    setCPin2(p);
    if (p.length === 4) {
      if (p !== cPin) {
        setCError('PINs don\'t match — try again');
        setCPin(''); setCPin2(''); setCStep(2);
        setTimeout(() => setCError(''), 2500);
      } else {
        finalizeCreate(p);
      }
    }
  }

  function finalizeCreate(confirmedPin) {
    const id = Math.random().toString(36).slice(2, 12);
    const profile = { id, name: cName.trim(), farmName: cFarm.trim(), pinHash: hashPin(confirmedPin), createdAt: new Date().toISOString() };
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
          <PinPad value={pin} onChange={(v) => { setPin(v); setPinError(''); }} onSubmit={handleUnlock} label="Enter your 4-digit PIN" error={pinError} />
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
              <PinPad value={cPin} onChange={handlePinSet} onSubmit={() => {}} label="Choose a 4-digit PIN" error={cError} />
            </div>
          )}

          {cStep === 3 && (
            <div>
              <PinPad value={cPin2} onChange={handlePinConfirm} onSubmit={() => {}} label="Confirm your PIN" error={cError} />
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
        <AppInner
          profileId={activeProfile.id}
          profileName={activeProfile.name}
          farmName={activeProfile.farmName}
          onSwitchProfile={() => {
            setActiveProfileId(null);
            setActiveProfile(null);
          }}
        />
      </ToastConfirmProvider>
    </ThemeContext.Provider>
  );
}

function AppInner({ profileId, profileName, farmName, onSwitchProfile }) {
  const { showToast, askConfirm } = useToastConfirm();
  const [data, setData] = useState(() => loadData(profileId));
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

  const eggLedger = useMemo(() => buildEggLedger(dailyLog, sales), [dailyLog, sales]);
  const eggsInStock = eggLedger.length ? eggLedger[eggLedger.length - 1].balance : 0;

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
  function deleteVax(id) {
    setData((d) => touch({ ...d, vax: d.vax.filter((v) => v.id !== id) }));
  }
  function addWeightSample(entry) {
    setData((d) => touch({ ...d, weightSamples: [...(d.weightSamples || []), { ...entry, flockId: activeFlock.id }] }));
  }
  function addSale(entry) {
    setData((d) => touch({ ...d, sales: [...(d.sales || []), { ...entry, flockId: activeFlock.id, paymentStatus: entry.paymentStatus || 'paid', payments: entry.payments || [] }] }));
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
    const tpl = VAX_TEMPLATES[activeFlock.standardKey] || [];
    // Dedupe on dueDate, not date — confirming a shot as "done" rewrites
    // date to the confirmation day, so date is not stable, but dueDate is
    // never touched after the entry is created.
    const existing = new Set(
      data.vax.filter((v) => v.flockId === activeFlock.id)
        .map((v) => `${v.disease}|${v.dueDate || v.date}`)
    );
    const rows = tpl.map((t) => {
      const date = addDaysISO(activeFlock.startDate, t.day);
      return {
        id: newId(), flockId: activeFlock.id, date, dueDate: date,
        disease: t.disease, vaccine: t.vaccine, method: t.route,
        notes: `Day ${t.day} — from ${activeFlock.type} programme`,
        status: 'planned',
      };
    }).filter((r) => !existing.has(`${r.disease}|${r.date}`));
    if (!rows.length) {
      showToast('This programme is already loaded for this flock.');
      return;
    }
    setData((d) => touch({ ...d, vax: [...d.vax, ...rows] }));
    showToast(`Loaded ${rows.length} vaccination dates for ${activeFlock.flockName} — check them against your vet's advice.`, 'green');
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

      if (mode === 'pull' || looksLikeLocalWipe || (mode === 'auto' && remote && remoteTime > localTime)) {
        const merged = migrate(remote.state);
        setData(merged);
        setActiveFlockId(merged.flocks[0].id);
        lastSyncedAtRef.current = merged.updatedAt;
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
        setData(merged);
        setActiveFlockId(merged.flocks[0].id);
        lastSyncedAtRef.current = merged.updatedAt;
        setSync({ status: 'ok', message: 'Loaded from cloud', lastSync: new Date().toISOString() });
      } else {
        const at = await pushRemote(data);
        lastSyncedAtRef.current = at;
        setData((d) => ({ ...d, updatedAt: at }));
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
      setData(merged);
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
          <input
            ref={restoreInputRef} type="file" accept="application/json,.json" style={{ display: 'none' }}
            onChange={(e) => { if (e.target.files[0]) restoreData(e.target.files[0]); e.target.value = ''; }}
          />
        </div>
      </div>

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
      )}

      {workspace === 'egg_market' && (
        <EggMarketModule
          data={data}
          flocks={data.flocks || []}
          onSave={(patch) => setData((d) => touch({ ...d, ...patch }))}
        />
      )}

      {modal === 'sync' && null}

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
  );
}

/* ---------------- Daily egg orders (feeds the Egg Market module) ---------------- */

function EggOrdersPanel({ openOrders, customers, eggsToday, onAdd, onDeliver }) {
  const today = todayISO();
  const blank = { customerName: '', qty: '', unit: 'crates', requestedDate: today, dueDate: today, pricePerCrate: '' };
  const [f, setF] = useState(blank);
  const [deliverId, setDeliverId] = useState(null);
  const [deliverDate, setDeliverDate] = useState(today);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const toCrates = (o) => Number(o.crates) || 0;
  const pendingCrates = openOrders.reduce((s, o) => s + toCrates(o), 0);
  const sorted = [...openOrders].sort((a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9'));
  const canAdd = f.customerName.trim() && Number(f.qty) > 0;

  const submit = () => {
    if (!canAdd) return;
    onAdd({ ...f, customerName: f.customerName.trim() });
    setF({ ...blank, requestedDate: f.requestedDate, dueDate: f.dueDate });
  };
  const fmt = (s) => (s ? new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '—');

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="card-title">📦 Egg orders to deliver</div>
      <p style={{ margin: '-4px 0 12px', fontSize: 12, color: 'var(--text3, #83786A)' }}>
        Enter each day's requests here. They go straight to the Egg Market module, and stay pending until you tick Delivered.
        {' '}Pending: <strong style={{ color: 'var(--gold, #D4A537)' }}>{num(pendingCrates, 1)} crates</strong>
        {' '}· Today's eggs: <strong>{num(eggsToday / CRATE_SIZE, 1)} crates</strong>
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, alignItems: 'end' }}>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label>Customer</label>
          <input list="egg-customers" value={f.customerName} onChange={set('customerName')} placeholder="Name" />
          <datalist id="egg-customers">{customers.map((c) => <option key={c.id} value={c.name} />)}</datalist>
        </div>
        <div className="field">
          <label>Quantity</label>
          <input type="number" min="0" step="any" value={f.qty} onChange={set('qty')} placeholder="0" />
        </div>
        <div className="field">
          <label>Unit</label>
          <select value={f.unit} onChange={set('unit')}>
            <option value="crates">crates</option>
            <option value="eggs">eggs</option>
          </select>
        </div>
        <div className="field">
          <label>Date requested</label>
          <input type="date" value={f.requestedDate} onChange={set('requestedDate')} />
        </div>
        <div className="field">
          <label>Date wanted</label>
          <input type="date" value={f.dueDate} onChange={set('dueDate')} />
        </div>
        <div className="field">
          <label>Price / crate (optional)</label>
          <input type="number" min="0" step="any" value={f.pricePerCrate} onChange={set('pricePerCrate')} placeholder="GH₵" />
        </div>
        <button className="btn btn-gold" onClick={submit} disabled={!canAdd}
          style={{ background: '#D4A537', color: '#1a1200', fontWeight: 700, border: 'none', opacity: canAdd ? 1 : 0.5, cursor: canAdd ? 'pointer' : 'not-allowed' }}>+ Add order</button>
      </div>

      <div style={{ marginTop: 14 }}>
        {sorted.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text3, #83786A)', padding: '8px 0' }}>No unfulfilled orders.</div>
        ) : sorted.map((o) => {
          const overdue = o.dueDate && o.dueDate < today;
          return (
            <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap',
              padding: '9px 0', borderTop: '1px solid rgba(212,165,55,0.12)', fontSize: 13 }}>
              <div>
                <strong>{o.customerName || 'Unknown'}</strong>
                {' · '}{o.unit === 'eggs' && o.eggs ? `${num(o.eggs)} eggs (${num(o.crates, 1)} crates)` : `${num(o.crates, 1)} crates`}
                <div style={{ fontSize: 11, color: 'var(--text3, #83786A)' }}>
                  Requested {fmt(o.requestedDate || o.createdDate)} · Wanted{' '}
                  <span style={{ color: overdue ? '#e05252' : undefined }}>{fmt(o.dueDate)}{overdue ? ' (overdue)' : ''}</span>
                </div>
              </div>
              {deliverId === o.id ? (
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input type="date" value={deliverDate} onChange={(e) => setDeliverDate(e.target.value)} style={{ width: 140 }} />
                  <button className="btn btn-green" onClick={() => { onDeliver(o.id, deliverDate); setDeliverId(null); }}>Confirm</button>
                  <button className="btn" onClick={() => setDeliverId(null)}>✕</button>
                </div>
              ) : (
                <button className="btn btn-green" onClick={() => { setDeliverId(o.id); setDeliverDate(todayISO()); }}>✓ Delivered</button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Dashboard ---------------- */

function DashboardTab({
  currentBirds, totalMortality, survivalRate, totalFeed, feedBalance,
  totalFeedCost, feedCostPerBird, henDayPct, totalEggs, totalCracked, eggsToday, eggsThisWeek,
  eggOpenOrders = [], eggCustomers = [], onAddEggOrder, onDeliverEggOrder,
  weeksToPOL, polWeek, currentFeedPhase, standardWeight, latestSample,
  flockType, fcr, fcrTarget, totalRevenue, flockCost, flockMargin,
  feedDaysLeft, avgDailyFeed, daysSinceLitterChange, litterCondition, litterDue, manureHarvested,
  mortalityByCause, chartData, feedChartData, growthChartData, vaxStatus, vaxPending, revenueChartData, onExport,
  flockBudget, flockCostBreakdown, onSetFlockBudget,
}) {
  const causeEntries = Object.entries(mortalityByCause);
  const isBroiler = flockType === 'broiler';
  // A layer flock racks up 365+ daily entries a year — plotting all of them
  // slows the charts down for no real benefit, since the last few months
  // are what actually matters day to day. Default to a 90-day window with
  // the option to see everything.
  const [chartWindow, setChartWindow] = useState(90);
  const [showFlockBudgetModal, setShowFlockBudgetModal] = React.useState(false);
  const windowedChart = chartWindow === 0 ? chartData : chartData.slice(-chartWindow);
  const windowedFeedChart = chartWindow === 0 ? feedChartData : feedChartData.slice(-chartWindow);
  const feedTone = feedDaysLeft == null ? undefined : feedDaysLeft <= 3 ? 'rust' : feedDaysLeft <= 7 ? 'gold' : 'green';
  const litterTone = litterCondition === 'Wet' || litterCondition === 'Caked' ? 'rust'
    : litterDue ? 'gold' : litterCondition ? 'green' : undefined;
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Overview</h3>
        <button className="btn" onClick={onExport}>⤓ Export weekly report</button>
      </div>

      <div className="grid grid-4">
        <StatCard title="Current Flock" value={num(currentBirds)} tone="gold" foot="birds on hand" />
        <StatCard title="Total Mortality" value={num(totalMortality)} tone="rust" foot={`${num(survivalRate, 1)}% survival`} />
        <StatCard title="Feed Used" value={`${num(totalFeed, 1)} kg`} foot={totalFeedCost ? `GH₵ ${num(totalFeedCost, 2)} spent` : 'cumulative to date'} />
        <StatCard title="Feed Balance" value={feedBalance !== null ? `${num(feedBalance, 1)} kg` : '—'} tone="green" foot="in store" />
      </div>

      <div className="grid grid-4" style={{ marginTop: 16 }}>
        {isBroiler ? (
          <StatCard
            title="FCR (to date)"
            value={fcr != null ? num(fcr, 2) : '—'}
            tone={fcr != null ? (fcr <= fcrTarget ? 'green' : 'rust') : undefined}
            foot={fcr != null ? `target ≤ ${num(fcrTarget, 2)} · kg feed / kg bird` : 'log feed + a weight sample'}
          />
        ) : (
          <StatCard
            title="Hen-Day Egg %"
            value={henDayPct !== null ? `${num(henDayPct, 1)}%` : '—'}
            tone="green"
            foot={totalEggs ? `${num(totalEggs)} eggs total, ${num(totalCracked)} cracked` : 'not laying yet'}
          />
        )}
        {isBroiler ? (
          <StatCard
            title="Avg Weight"
            value={latestSample ? `${num(latestSample.avgWeightG)} g` : '—'}
            tone={latestSample && standardWeight ? (latestSample.avgWeightG >= standardWeight ? 'green' : 'rust') : undefined}
            foot={standardWeight ? `target ${num(standardWeight)} g this week` : 'weigh a sample to compare'}
          />
        ) : (
          <StatCard
            title="Point of Lay"
            value={weeksToPOL > 0 ? `${weeksToPOL} wks away` : 'Reached'}
            tone="gold"
            foot={`standard ~week ${polWeek}`}
          />
        )}
        <StatCard
          title="Feed Phase"
          value={currentFeedPhase || '—'}
          foot="per breed feeding standard"
        />
        {isBroiler ? (
          <StatCard title="Feed Cost" value={totalFeedCost ? `GH₵ ${num(totalFeedCost, 2)}` : '—'} tone="rust" foot="total spent, this flock" />
        ) : (
          <StatCard
            title="Weight vs Standard"
            value={latestSample ? `${num(latestSample.avgWeightG)} g` : '—'}
            tone={latestSample && standardWeight ? (latestSample.avgWeightG >= standardWeight ? 'green' : 'rust') : undefined}
            foot={standardWeight ? `target ${num(standardWeight)} g this week` : 'no standard for this week'}
          />
        )}
      </div>

      {!isBroiler && (
        <div className="grid grid-4" style={{ marginTop: 16 }}>
          <StatCard
            title="Crates Today"
            value={num(eggsToday / CRATE_SIZE, 1)}
            tone="green"
            foot={`${num(eggsToday)} egg${eggsToday === 1 ? '' : 's'} · ${CRATE_SIZE}/crate`}
          />
          <StatCard
            title="Crates This Week"
            value={num(eggsThisWeek / CRATE_SIZE, 1)}
            tone="gold"
            foot={`${num(eggsThisWeek)} eggs, last 7 days`}
          />
        </div>
      )}

      {!isBroiler && onAddEggOrder && (
        <EggOrdersPanel
          openOrders={eggOpenOrders}
          customers={eggCustomers}
          eggsToday={eggsToday}
          onAdd={onAddEggOrder}
          onDeliver={onDeliverEggOrder}
        />
      )}

      <div className="grid grid-4" style={{ marginTop: 16 }}>
        <StatCard title="Revenue" value={`GH₵ ${num(totalRevenue, 2)}`} tone="green" foot="sales logged for this flock" />
        <StatCard title="Spent So Far" value={`GH₵ ${num(flockCost, 2)}`} tone="rust" foot="feed + litter + setup (running total)" />
        <StatCard title="Margin" value={`GH₵ ${num(flockMargin, 2)}`} tone={flockMargin >= 0 ? 'green' : 'rust'} foot={flockMargin >= 0 ? 'in profit' : 'below break-even'} />
        <StatCard title="Break-even" value={totalRevenue >= flockCost ? 'Reached' : `GH₵ ${num(flockCost - totalRevenue, 2)}`} foot={totalRevenue >= flockCost ? 'sales cover costs' : 'more sales to break even'} />
      </div>

      {/* Flock budget vs actual */}
      {onSetFlockBudget && flockCostBreakdown && (() => {
        const hasBudget = flockBudget && Object.keys(flockBudget).length > 0;
        return (
          <div style={{ marginTop: 20, marginBottom: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <p style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)', margin: 0 }}>Budget vs Actual — This Flock</p>
              <button className="btn" style={{ fontSize: 11, padding: '3px 10px' }} onClick={() => setShowFlockBudgetModal(true)}>
                {hasBudget ? '✏️ Edit budget' : '+ Set budget'}
              </button>
            </div>
            {hasBudget
              ? <BudgetVsActual categories={POULTRY_BUDGET_CATS} budget={flockBudget} actuals={flockCostBreakdown} />
              : <p style={{ fontSize: 13, color: 'var(--text3)', margin: '0 0 16px' }}>No budget set yet. Click <strong>+ Set budget</strong> to plan this flock's expenses.</p>
            }
            {showFlockBudgetModal && (
              <BudgetSetModal
                title="Set flock budget"
                categories={POULTRY_BUDGET_CATS}
                currentBudget={flockBudget}
                onClose={() => setShowFlockBudgetModal(false)}
                onSave={(b) => { onSetFlockBudget(b); setShowFlockBudgetModal(false); }}
              />
            )}
          </div>
        );
      })()}

      <div className="grid grid-4" style={{ marginTop: 16 }}>
        <StatCard
          title="Feed Runs Out"
          value={feedDaysLeft != null ? (feedDaysLeft <= 0 ? 'Out of stock' : `${feedDaysLeft} days`) : '—'}
          tone={feedTone}
          foot={avgDailyFeed ? `using ~${num(avgDailyFeed, 1)} kg/day` : 'log feed use to project'}
        />
        <StatCard
          title="Litter Age"
          value={daysSinceLitterChange != null ? `${daysSinceLitterChange} days` : '—'}
          tone={litterTone}
          foot={litterDue ? 'change due' : (litterCondition ? `last logged ${litterCondition.toLowerCase()}` : 'no litter logged')}
        />
        <StatCard
          title="Manure Banked"
          value={manureHarvested ? `${num(manureHarvested, 1)} bags` : '—'}
          tone="green"
          foot="cleared litter sent to fields"
        />
        <StatCard title="Feed / Bird" value={feedCostPerBird ? `GH₵ ${num(feedCostPerBird, 2)}` : '—'} foot="feed cost per bird" />
      </div>

      <div className="panel-head" style={{ marginTop: 8 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Trends</h3>
        <div className="field-seg" style={{ marginBottom: 0 }}>
          {[[30, '30d'], [90, '90d'], [180, '180d'], [0, 'All']].map(([d, label]) => (
            <button key={d} className={chartWindow === d ? 'active' : ''} onClick={() => setChartWindow(d)}>{label}</button>
          ))}
        </div>
      </div>

      {/* ── Production Trend (FIRST chart) ── */}
      {!isBroiler && (
        <div className="panel">
          <div className="panel-head"><h3>Egg production trend — daily eggs &amp; hen-day %</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={windowedChart} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis yAxisId="eggs" tickLine={false} axisLine={false} />
                <YAxis yAxisId="pct" orientation="right" tickLine={false} axisLine={false} unit="%" domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }}
                  formatter={(val, name) => name === 'Hen-day %' ? [`${num(val, 1)}%`, name] : [num(val), name]}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                <Bar yAxisId="eggs" dataKey="eggs" name="Eggs collected" fill="#D4A537" opacity={0.85} barSize={8} radius={[3, 3, 0, 0]} />
                <Line yAxisId="pct" type="monotone" dataKey="henDay" name="Hen-day %" stroke="#7A9A66" strokeWidth={2} dot={false} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
      {isBroiler && (
        <div className="panel">
          <div className="panel-head"><h3>Daily feed intake &amp; flock size trend</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={windowedChart} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis yAxisId="left" tickLine={false} axisLine={false} />
                <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                <Area yAxisId="left" type="monotone" dataKey="feedGiven" name="Feed (kg)" fill="#7A9A6622" stroke="#7A9A66" strokeWidth={2} />
                <Line yAxisId="right" type="monotone" dataKey="closing" name="Birds" stroke="#D4A537" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ── Revenue by section — from first record to today ── */}
      {revenueChartData && revenueChartData.length > 0 && (
        <div className="panel">
          <div className="panel-head">
            <h3>Revenue by farm section</h3>
            <span style={{ fontSize: 11, color: '#83786A' }}>GH₵ · from first recorded sale</span>
          </div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueChartData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#423827' }} tick={{ fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `₵${v >= 1000 ? (v/1000).toFixed(1)+'k' : v}`} />
                <Tooltip
                  contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }}
                  formatter={(val, name) => [`GH₵ ${Number(val).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, name]}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                <Bar dataKey="Poultry"  stackId="rev" fill="#D4A537" radius={[0,0,0,0]} />
                <Bar dataKey="Pepper"   stackId="rev" fill="#7A9A66" radius={[0,0,0,0]} />
                <Bar dataKey="Goats"    stackId="rev" fill="#C15F41" radius={[0,0,0,0]} />
                <Bar dataKey="My Farms" stackId="rev" fill="#7AABBA" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ── Flock population & mortality ── */}
      <div className="panel">
        <div className="panel-head"><h3>Flock population &amp; daily mortality</h3></div>
        <div className="chart-card">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={windowedChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
              <YAxis yAxisId="left" tickLine={false} axisLine={false} />
              <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
              <Area yAxisId="left" type="monotone" dataKey="closing" name="Birds" fill="#D4A53722" stroke="#D4A537" strokeWidth={2} />
              <Bar yAxisId="right" dataKey="mortality" name="Deaths" fill="#C15F41" barSize={10} radius={[3, 3, 0, 0]} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="panel">
          <div className="panel-head"><h3>Feed given per day (kg)</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={windowedChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="feedGiven" name="Feed (kg)" fill="#7A9A6622" stroke="#7A9A66" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><h3>Feed store balance (kg)</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={windowedFeedChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="balance" name="Balance (kg)" fill="#D4A53722" stroke="#D4A537" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="panel">
          <div className="panel-head"><h3>Growth vs. breed standard (g)</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={growthChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="week" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                <Line type="monotone" dataKey="standard" name="Standard" stroke="#83786A" strokeWidth={2} dot={false} strokeDasharray="4 3" />
                <Line type="monotone" dataKey="actual" name="Your sample" stroke="#D4A537" strokeWidth={2} connectNulls dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><h3>Mortality by cause</h3></div>
          {causeEntries.length === 0 ? (
            <p className="empty">No cause-of-death tags recorded yet — add one next time you log a death.</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Cause</th><th>Birds lost</th></tr></thead>
                <tbody>
                  {causeEntries.map(([cause, n]) => (
                    <tr key={cause}><td>{cause}</td><td className="mono">{num(n)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <p className="section-title">Vaccinations</p>
      {vaxPending && vaxPending.length > 0 && (
        <p className="stat-foot" style={{ marginTop: -6, marginBottom: 12 }}>
          <strong style={{ color: 'var(--gold)' }}>{vaxPending.length} scheduled shot(s)</strong> waiting
          for you to confirm whether they were given. Open the Health tab to mark them.
        </p>
      )}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Disease</th><th>Status</th><th>Date</th><th>Method</th></tr>
          </thead>
          <tbody>
            {(vaxPending || []).map((v) => (
              <tr key={`p-${v.id}`}>
                <td>{v.disease || v.vaccine}</td>
                <td><span className="tag gold">To confirm</span></td>
                <td className="mono">{fmtDate(v.dueDate)}</td>
                <td>{v.method || '—'}</td>
              </tr>
            ))}
            {vaxStatus.map((v) => (
              <tr key={`d-${v.id}`}>
                <td>{v.disease || v.vaccine}</td>
                <td><span className="tag green">Done</span></td>
                <td className="mono">{fmtDate(v.date)}</td>
                <td>{v.method || '—'}</td>
              </tr>
            ))}
            {vaxStatus.length === 0 && (!vaxPending || vaxPending.length === 0) && (
              <tr><td colSpan={4} className="empty">No vaccination records yet — load a programme from the Health tab.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------------- Destroyed Eggs quick-log modal ---------------- */

function DestroyedEggsModal({ dailyLog, onSave, onClose }) {
  const yesterday = todayISO(); // default to today; user can change to yesterday
  const [date, setDate] = useState(() => {
    // default to most recent log date that has eggs
    const last = [...dailyLog].reverse().find((r) => (Number(r.eggs) || 0) > 0);
    return last ? last.date : todayISO();
  });
  const [count, setCount] = useState('');
  const [cause, setCause] = useState('Mouse/rat eaten');

  // find the matching log entry for the chosen date
  const matchEntry = dailyLog.find((r) => r.date === date);
  const existingCracked = matchEntry ? (Number(matchEntry.eggsCracked) || 0) : 0;
  const newTotal = existingCracked + (Number(count) || 0);

  function submit() {
    const n = Number(count);
    if (!n || n < 1) return;
    onSave({ date, count: n, cause, matchEntry });
  }

  const modal = {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
    display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    zIndex: 1200, padding: '0 0 env(safe-area-inset-bottom,0)',
  };
  const sheet = {
    background: '#1e1e1e', borderRadius: '18px 18px 0 0',
    width: '100%', maxWidth: 480, padding: '20px 20px 32px',
    boxShadow: '0 -4px 40px rgba(0,0,0,0.7)',
    border: '1px solid rgba(224,92,92,0.25)',
  };

  return (
    <div style={modal} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={sheet}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 18 }}>
          <span style={{ fontSize: 22, marginRight: 10 }}>🐭</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#fff' }}>Log Destroyed Eggs</div>
            <div style={{ fontSize: 12, color: '#888' }}>Eaten or broken — deducted from stock for that day</div>
          </div>
          <button onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#666', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>✕</button>
        </div>

        {/* Date */}
        <div style={{ marginBottom: 14 }}>
          <label style={{ display: 'block', fontSize: 12, color: '#888', marginBottom: 4 }}>Which day?</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
              color: '#fff', borderRadius: 10, padding: '9px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box' }} />
          {matchEntry
            ? <div style={{ fontSize: 11, color: '#7A9A66', marginTop: 4 }}>✓ Found log entry for this day — {Number(matchEntry.eggs) || 0} eggs collected{existingCracked > 0 ? `, ${existingCracked} already marked destroyed` : ''}</div>
            : <div style={{ fontSize: 11, color: '#D4A537', marginTop: 4 }}>⚠ No log entry found for this day — destruction will be recorded as a note</div>
          }
        </div>

        {/* Count */}
        <div style={{ marginBottom: 14 }}>
          <label style={{ display: 'block', fontSize: 12, color: '#888', marginBottom: 4 }}>How many eggs destroyed?</label>
          <input type="number" min="1" value={count} onChange={(e) => setCount(e.target.value)}
            placeholder="e.g. 3"
            style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
              color: '#fff', borderRadius: 10, padding: '9px 12px', fontSize: 20, fontWeight: 700, outline: 'none', boxSizing: 'border-box' }} />
          {Number(count) > 0 && matchEntry && (
            <div style={{ fontSize: 11, color: '#e05c5c', marginTop: 4 }}>
              Total destroyed for {date}: {newTotal} egg{newTotal !== 1 ? 's' : ''}
              {existingCracked > 0 ? ` (was ${existingCracked}, adding ${count})` : ''}
            </div>
          )}
        </div>

        {/* Cause */}
        <div style={{ marginBottom: 22 }}>
          <label style={{ display: 'block', fontSize: 12, color: '#888', marginBottom: 4 }}>Cause</label>
          <select value={cause} onChange={(e) => setCause(e.target.value)}
            style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
              color: '#fff', borderRadius: 10, padding: '9px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}>
            <option value="Mouse/rat eaten">🐭 Mouse / rat eaten</option>
            <option value="Broken in crate">📦 Broken in crate</option>
            <option value="Broken at collection">🤲 Broken at collection</option>
            <option value="Trampled by birds">🐔 Trampled by birds</option>
            <option value="Thin shell">🥚 Thin shell</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onClose}
            style={{ flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
              color: '#aaa', borderRadius: 10, padding: '11px', cursor: 'pointer', fontSize: 14, fontWeight: 600 }}>
            Cancel
          </button>
          <button onClick={submit} disabled={!count || Number(count) < 1}
            style={{ flex: 2, background: Number(count) >= 1 ? 'rgba(224,92,92,0.2)' : 'rgba(255,255,255,0.04)',
              border: `1px solid ${Number(count) >= 1 ? 'rgba(224,92,92,0.5)' : 'rgba(255,255,255,0.08)'}`,
              color: Number(count) >= 1 ? '#e05c5c' : '#444',
              borderRadius: 10, padding: '11px', cursor: Number(count) >= 1 ? 'pointer' : 'default',
              fontSize: 14, fontWeight: 700 }}>
            🐭 Record {count ? `${count} destroyed` : 'destroyed eggs'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Daily Log tab ---------------- */

function LogTab({ dailyLog, flockStartDate, onAdd, onEdit, onDelete, onLogDestroyed }) {
  const { askConfirm } = useToastConfirm();
  // A layer flock racks up hundreds of rows a year — render a page at a
  // time instead of the whole table, which gets sluggish to scroll well
  // before it gets genuinely large.
  const PAGE_SIZE = 30;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const visible = dailyLog.slice(0, visibleCount);
  const hasMore = dailyLog.length > visibleCount;

  const [showDestroyedModal, setShowDestroyedModal] = useState(false);

  return (
    <>
      {showDestroyedModal && (
        <DestroyedEggsModal
          dailyLog={dailyLog}
          onClose={() => setShowDestroyedModal(false)}
          onSave={(payload) => {
            onLogDestroyed && onLogDestroyed(payload);
            setShowDestroyedModal(false);
          }}
        />
      )}
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Daily Log</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={() => setShowDestroyedModal(true)}
            style={{ background: 'rgba(224,92,92,0.15)', border: '1px solid rgba(224,92,92,0.4)',
              color: '#e05c5c', borderRadius: 8, padding: '6px 12px', cursor: 'pointer',
              fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
            🐭 Destroyed eggs
          </button>
          <button className="btn btn-gold" onClick={onAdd}>+ Log today's entry</button>
        </div>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Date</th><th>Age (d)</th><th>Opening</th><th>Mortality</th><th>Cause</th><th>Culls</th>
              <th>Closing</th><th>Feed (kg)</th><th>Water (L)</th><th>Light (h)</th><th>Eggs</th><th>Cracked</th><th>Meds/Vax</th><th>Notes</th><th></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              // Bird age is always derived from arrival date + this entry's
              // own date — never trusted from storage, so it's correct even
              // for old records or ones logged after the fact. +1 so arrival
              // day is "Day 1", matching the dashboard's Day/Week ring.
              const age = flockStartDate && r.date ? daysBetween(flockStartDate, r.date) + 1 : null;
              return (
              <tr key={r.id || r.date}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td className="mono">{age != null ? age : '—'}</td>
                <td className="mono">{num(r.opening)}</td>
                <td className="mono">{r.mortality ? <span style={{ color: 'var(--rust)' }}>{num(r.mortality)}</span> : num(r.mortality)}</td>
                <td>{r.mortalityCause ? <span className="tag rust">{r.mortalityCause}</span> : '—'}</td>
                <td className="mono">{num(r.culls)}</td>
                <td className="mono">{num(r.closing)}</td>
                <td className="mono">{r.feedGiven != null ? num(r.feedGiven, 2) : '—'}</td>
                <td className="mono">{r.waterGiven != null ? num(r.waterGiven, 1) : '—'}</td>
                <td className="mono">{r.lightHours != null ? num(r.lightHours, 1) : '—'}</td>
                <td className="mono">{num(r.eggs)}</td>
                <td className="mono">
                  {num(r.eggsCracked)}
                  {r.crackedCause && <div style={{ fontSize: 10, color: '#e05c5c', opacity: 0.8, whiteSpace: 'nowrap' }}>{r.crackedCause}</div>}
                </td>
                <td>{r.medication || '—'}</td>
                <td className="notes">{r.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onEdit(r)}>Edit</button>
                    {r.id && onDelete && (
                      <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this entry?')) onDelete(r.id); }}>Delete</button>
                    )}
                  </span>
                </td>
              </tr>
              );
            })}
            {dailyLog.length === 0 && <tr><td colSpan={15} className="empty">No entries yet — log the first day.</td></tr>}
          </tbody>
        </table>
      </div>
      {dailyLog.length > 0 && (
        <p className="stat-foot" style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          Showing {visible.length} of {dailyLog.length} entries
          {hasMore && (
            <>
              <button className="link-btn" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>Show 30 more</button>
              <button className="link-btn" onClick={() => setVisibleCount(dailyLog.length)}>Show all</button>
            </>
          )}
          {!hasMore && visibleCount > PAGE_SIZE && (
            <button className="link-btn" onClick={() => setVisibleCount(PAGE_SIZE)}>Show fewer</button>
          )}
        </p>
      )}
    </>
  );
}

function LogForm({ entry, lastClosing, flockStartDate, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    date: entry?.date || todayISO(),
    opening: entry?.opening ?? (lastClosing ?? ''),
    mortality: entry?.mortality ?? 0,
    mortalityCause: entry?.mortalityCause || '',
    culls: entry?.culls ?? 0,
    feedGiven: entry?.feedGiven ?? '',
    waterGiven: entry?.waterGiven ?? '',
    lightHours: entry?.lightHours ?? '',
    eggs: entry?.eggs ?? '',
    eggsCracked: entry?.eggsCracked ?? '',
    crackedCause: entry?.crackedCause || '',
    medication: entry?.medication || '',
    notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const closing = (Number(f.opening) || 0) - (Number(f.mortality) || 0) - (Number(f.culls) || 0);
  // A flock can't have a negative bird count — mortality + culls exceeding
  // opening is always a typo, not a real farm event, so this blocks the
  // save instead of quietly producing a number that poisons every other
  // calculation downstream (survival %, current flock, cost per bird).
  const closingError = closing < 0
    ? `Mortality + culls (${(Number(f.mortality) || 0) + (Number(f.culls) || 0)}) is more than the opening count (${Number(f.opening) || 0}) — closing can't go below 0.`
    : null;
  // Bird age always comes from arrival date + whatever date this entry is
  // for — so a backdated entry gets the right age automatically, and
  // there's nothing to type or get wrong. +1 so arrival day is "Day 1",
  // matching the dashboard's Day/Week ring.
  const birdAge = flockStartDate && f.date ? daysBetween(flockStartDate, f.date) + 1 : null;

  function submit() {
    if (!f.date || f.opening === '' || closingError) return;
    onSave({
      id: entry?.id || newId(),
      date: f.date,
      birdAge,
      opening: Number(f.opening),
      mortality: Number(f.mortality) || 0,
      mortalityCause: Number(f.mortality) > 0 ? (f.mortalityCause || null) : null,
      culls: Number(f.culls) || 0,
      closing,
      feedGiven: f.feedGiven === '' ? null : Number(f.feedGiven),
      waterGiven: f.waterGiven === '' ? null : Number(f.waterGiven),
      lightHours: f.lightHours === '' ? null : Number(f.lightHours),
      eggs: f.eggs === '' ? null : Number(f.eggs),
      eggsCracked: f.eggsCracked === '' ? null : Number(f.eggsCracked),
      crackedCause: (f.eggsCracked && Number(f.eggsCracked) > 0 && f.crackedCause) ? f.crackedCause : null,
      medication: f.medication || null,
      notes: f.notes || null,
    });
  }

  return (
    <Modal
      title={isEdit ? `Edit entry — ${fmtDate(f.date)}` : "Log today's entry"}
      sub={isEdit ? 'Editing an existing day does not change any other day\'s opening count.' : "Opening count defaults to yesterday's closing."}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Bird age (auto)"><input value={birdAge != null ? `${birdAge} days` : 'set flock start date'} disabled /></Field>
        <Field label="Opening birds"><input type="number" value={f.opening} onChange={set('opening')} /></Field>
        <Field label="Mortality"><input type="number" value={f.mortality} onChange={set('mortality')} /></Field>
        <Field label="Cause of death">
          <select value={f.mortalityCause} onChange={set('mortalityCause')} disabled={!Number(f.mortality)}>
            <option value="">—</option>
            <option>Disease</option>
            <option>Predator</option>
            <option>Heat/cold stress</option>
            <option>Injury</option>
            <option>Unknown</option>
            <option>Other</option>
          </select>
        </Field>
        <Field label="Culls"><input type="number" value={f.culls} onChange={set('culls')} /></Field>
        <Field label="Closing (auto)">
          <input value={closing} disabled style={closingError ? { color: 'var(--rust)', borderColor: 'var(--rust)' } : undefined} />
        </Field>
        {closingError && (
          <div className="field span-2">
            <p className="stat-foot" style={{ margin: 0, color: 'var(--rust)' }}>⚠ {closingError}</p>
          </div>
        )}
        <Field label="Feed given (kg)"><input type="number" step="0.01" value={f.feedGiven} onChange={set('feedGiven')} /></Field>
        <Field label="Water given (L)"><input type="number" step="0.1" value={f.waterGiven} onChange={set('waterGiven')} /></Field>
        <Field label="Light hours"><input type="number" step="0.5" value={f.lightHours} onChange={set('lightHours')} /></Field>
        <Field label="Eggs collected (total)"><input type="number" value={f.eggs} onChange={set('eggs')} /></Field>
        <Field label="🐭 Destroyed / lost eggs" span2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="number" min="0" value={f.eggsCracked} onChange={set('eggsCracked')}
              placeholder="0"
              style={{ flex: '0 0 90px' }} />
            <select value={f.crackedCause || ''} onChange={set('crackedCause')}
              style={{ flex: 1, opacity: Number(f.eggsCracked) > 0 ? 1 : 0.45 }}
              disabled={!Number(f.eggsCracked)}>
              <option value="">— cause (optional) —</option>
              <option value="Mouse/rat eaten">🐭 Mouse / rat eaten</option>
              <option value="Broken in crate">📦 Broken in crate</option>
              <option value="Broken at collection">🤲 Broken at collection</option>
              <option value="Trampled by birds">🐔 Trampled by birds</option>
              <option value="Thin shell">🥚 Thin shell</option>
              <option value="Other">Other</option>
            </select>
          </div>
          {Number(f.eggsCracked) > 0 && (
            <p style={{ margin: '4px 0 0', fontSize: 11, color: 'var(--rust)', opacity: 0.8 }}>
              ⚠ {f.eggsCracked} egg{Number(f.eggsCracked) !== 1 ? 's' : ''} will be deducted from your stock
            </p>
          )}
        </Field>
        <Field label="Grade A eggs"><input type="number" value={f.gradeA ?? ''} onChange={set('gradeA')} placeholder="Large, clean" /></Field>
        <Field label="Grade B eggs"><input type="number" value={f.gradeB ?? ''} onChange={set('gradeB')} placeholder="Small or stained" /></Field>
        <Field label="Medication / vaccine given" span2><input value={f.medication} onChange={set('medication')} /></Field>
        <Field label="Notes / observations" span2><textarea rows={3} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit} disabled={Boolean(closingError)}>{isEdit ? 'Save changes' : 'Save entry'}</button>
      </div>
    </Modal>
  );
}

/* ---------------- Feed tab ---------------- */

function FeedTab({ feed, ledger, feedDaysLeft, avgDailyFeed, feedBalance, onAdd, onEdit, onDelete }) {
  const { askConfirm } = useToastConfirm();
  const totalCost = feed.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const totalPurchased = feed.reduce((s, r) => s + (Number(r.purchased) || 0), 0);
  return (
    <>
      {feedDaysLeft != null && feedDaysLeft <= 7 && (
        <div className="stale-banner" style={{ marginBottom: 12 }}>
          ⚠ <span>
            Feed store down to <strong>{num(feedBalance, 1)} kg</strong> — about <strong>{feedDaysLeft} day(s)</strong> left
            at ~{num(avgDailyFeed, 1)} kg/day. Reorder now so you don&apos;t run out.
          </span>
        </div>
      )}
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Feed &amp; Inventory</h3>
        <button className="btn btn-gold" onClick={onAdd}>+ Add purchase / adjustment</button>
      </div>

      <div className="grid grid-4">
        <StatCard
          title="In Store"
          value={feedBalance != null ? `${num(feedBalance, 1)} kg` : '—'}
          tone={feedBalance != null && feedBalance < 0 ? 'rust' : 'green'}
          foot={feedBalance != null && feedBalance < 0 ? 'more used than purchased — check entries' : 'live running balance'}
        />
        <StatCard title="Purchased" value={`${num(totalPurchased, 1)} kg`} tone="gold" foot="all-time" />
        <StatCard title="Spent" value={`GH₵ ${num(totalCost, 2)}`} tone="rust" foot="feed purchases" />
        <StatCard title="Used" value={feed.length || ledger.length ? `${num(ledger.reduce((s, e) => s + (e.kind === 'usage' ? -e.delta : 0), 0), 1)} kg` : '—'} foot="from Daily Log entries" />
      </div>

      <p className="stat-foot" style={{ margin: '14px 0' }}>
        The balance below updates automatically from two things: a <strong>purchase</strong> you log
        here, and the <strong>feed given</strong> you log each day in Daily Log. You don&apos;t need to
        enter usage twice — just keep Daily Log up to date and the store balance follows it.
      </p>

      <p className="section-title" style={{ marginTop: 0 }}>Purchases &amp; adjustments</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Feed type</th><th>Purchased (kg)</th><th>Adjustment</th><th>Cost (GH₵)</th><th>Supplier</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {feed.map((r) => (
              <tr key={r.id || r.date}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td>{r.feedType || '—'}</td>
                <td className="mono">{r.purchased != null ? num(r.purchased, 1) : '—'}</td>
                <td className="mono">
                  {r.adjustment ? (
                    <span className={`tag ${r.adjustment < 0 ? 'rust' : 'green'}`}>
                      {r.adjustment > 0 ? '+' : ''}{num(r.adjustment, 1)}
                    </span>
                  ) : '—'}
                </td>
                <td className="mono">{r.cost != null ? num(r.cost, 2) : '—'}</td>
                <td>{r.supplier || '—'}</td>
                <td className="notes">{r.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onEdit(r)}>Edit</button>
                    {onDelete && r.id && (
                      <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this feed record?')) onDelete(r.id); }}>Delete</button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
            {feed.length === 0 && <tr><td colSpan={8} className="empty">No purchases logged yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <p className="section-title">Running balance (purchases &amp; daily usage combined)</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Event</th><th>Change (kg)</th><th>Balance after (kg)</th></tr>
          </thead>
          <tbody>
            {ledger.map((e, i) => (
              <tr key={i}>
                <td className="mono">{fmtDate(e.date)}</td>
                <td>
                  {e.kind === 'purchase'
                    ? <span className="tag green">Purchase{e.ref.feedType ? ` — ${e.ref.feedType}` : ''}</span>
                    : <span className="tag gold">Daily usage</span>}
                </td>
                <td className="mono">{e.delta > 0 ? '+' : ''}{num(e.delta, 1)}</td>
                <td className="mono"><strong>{num(e.balance, 1)}</strong></td>
              </tr>
            ))}
            {ledger.length === 0 && <tr><td colSpan={4} className="empty">Balance will build up here once you log a purchase or a day's feed given.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

function FeedForm({ entry, lastBalance, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    date: entry?.date || todayISO(),
    feedType: entry?.feedType || '',
    purchased: entry?.purchased ?? '',
    cost: entry?.cost ?? '',
    adjustment: entry?.adjustment ?? '',
    supplier: entry?.supplier || '',
    notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  // When editing, the current store balance already includes this record's
  // OLD numbers — back those out first so the preview reflects the correction,
  // not the correction stacked on top of the mistake.
  const oldContribution = isEdit ? (Number(entry.purchased) || 0) + (Number(entry.adjustment) || 0) : 0;
  const baseline = (Number(lastBalance) || 0) - oldContribution;
  const projected = baseline + (Number(f.purchased) || 0) + (Number(f.adjustment) || 0);

  function submit() {
    if (!f.date) return;
    onSave({
      id: entry?.id || newId(),
      date: f.date,
      feedType: f.feedType || null,
      purchased: f.purchased === '' ? null : Number(f.purchased),
      cost: f.cost === '' ? null : Number(f.cost),
      adjustment: f.adjustment === '' ? null : Number(f.adjustment),
      supplier: f.supplier || null,
      notes: f.notes || null,
    });
  }

  return (
    <Modal
      title={isEdit ? `Edit purchase — ${fmtDate(f.date)}` : 'Add purchase / adjustment'}
      sub={isEdit
        ? 'Fix the amount or cost — the store balance recalculates from the correction, not on top of the mistake.'
        : `Current store balance: ${lastBalance != null ? num(lastBalance, 1) : 0} kg. Daily usage is pulled in automatically from Daily Log — no need to enter it here.`}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Feed type"><input value={f.feedType} onChange={set('feedType')} placeholder="e.g. Grower Mash" /></Field>
        <Field label="Purchased (kg)"><input type="number" step="0.1" value={f.purchased} onChange={set('purchased')} /></Field>
        <Field label="Cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} placeholder="if purchased today" /></Field>
        <Field label="Adjustment (kg)">
          <input type="number" step="0.1" value={f.adjustment} onChange={set('adjustment')} placeholder="e.g. -3 spillage, +5 recount" />
        </Field>
        <Field label="Supplier"><input value={f.supplier} onChange={set('supplier')} /></Field>
        <Field label="Balance after (auto)"><input value={num(projected, 1)} disabled /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : 'Save record'}</button>
      </div>
    </Modal>
  );
}

/* ---------------- Brooding tab ---------------- */

// Standard temperature targets (°C) by week of age — Hy-Line / Ross 308 combined reference
const BROODING_TEMP_TARGETS = [
  { week: 1, floorC: 32, airC: 30, label: 'Week 1 (Day 1–7)' },
  { week: 2, floorC: 29, airC: 27, label: 'Week 2 (Day 8–14)' },
  { week: 3, floorC: 26, airC: 24, label: 'Week 3 (Day 15–21)' },
  { week: 4, floorC: 23, airC: 21, label: 'Week 4 (Day 22–28)' },
  { week: 5, floorC: 21, airC: 19, label: 'Week 5 (Day 29–35)' },
  { week: 6, floorC: 20, airC: 18, label: 'Week 6 (Day 36–42)' },
];

function BroodingTab({ flock, onSaveFlock }) {
  const [view, setView] = React.useState('summary'); // 'summary' | 'log' | 'fuel'
  const [showLogForm, setShowLogForm] = React.useState(false);
  const [showFuelForm, setShowFuelForm] = React.useState(false);
  const [editingEntry, setEditingEntry] = React.useState(null);
  const [editingFuel, setEditingFuel] = React.useState(null);

  const logs = flock.broodingLogs || [];
  const fuelCosts = flock.broodingFuelCosts || [];

  // Compute flock age in weeks from startDate
  const flockAgeWeeks = flock.startDate
    ? Math.floor(daysBetween(flock.startDate, todayISO()) / 7) + 1
    : null;
  const currentTarget = flockAgeWeeks != null
    ? BROODING_TEMP_TARGETS.find((t) => t.week === Math.min(flockAgeWeeks, 6))
    : null;

  // Latest log entry
  const sortedLogs = [...logs].sort((a, b) => (a.date > b.date ? -1 : 1));
  const latestLog = sortedLogs[0] || null;

  // Brooder mortality total (separate from main flock mortality)
  const totalBrooderMortality = logs.reduce((s, l) => s + (Number(l.mortality) || 0), 0);

  // Total fuel cost
  const totalFuelCost = fuelCosts.reduce((s, f) => s + (Number(f.cost) || 0), 0);

  function saveLog(entry) {
    const updated = editingEntry
      ? logs.map((l) => (l.id === editingEntry.id ? { ...entry, id: editingEntry.id } : l))
      : [...logs, { ...entry, id: newId() }];
    onSaveFlock({ ...flock, broodingLogs: updated });
    setShowLogForm(false);
    setEditingEntry(null);
  }

  function deleteLog(id) {
    onSaveFlock({ ...flock, broodingLogs: logs.filter((l) => l.id !== id) });
  }

  function saveFuel(entry) {
    const updated = editingFuel
      ? fuelCosts.map((f) => (f.id === editingFuel.id ? { ...entry, id: editingFuel.id } : f))
      : [...fuelCosts, { ...entry, id: newId() }];
    onSaveFlock({ ...flock, broodingFuelCosts: updated });
    setShowFuelForm(false);
    setEditingFuel(null);
  }

  function deleteFuel(id) {
    onSaveFlock({ ...flock, broodingFuelCosts: fuelCosts.filter((f) => f.id !== id) });
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, color: 'var(--gold)', fontSize: 16 }}>🐣 Chick Brooding</h3>
        {flockAgeWeeks != null && (
          <span style={{ fontSize: 12, background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, padding: '3px 10px', color: 'var(--text2)' }}>
            Week {Math.min(flockAgeWeeks, 6)}+ of age
          </span>
        )}
      </div>

      {/* Current temp target card */}
      {currentTarget && (
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px', marginBottom: 18 }}>
          <p style={{ margin: '0 0 10px', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)' }}>
            Hy-Line / Ross 308 — {currentTarget.label}
          </p>
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <div>
              <p style={{ margin: 0, fontSize: 11, color: 'var(--text3)' }}>Floor / brooder</p>
              <p style={{ margin: 0, fontSize: 24, fontWeight: 800, color: 'var(--gold)' }}>{currentTarget.floorC}°C</p>
            </div>
            <div>
              <p style={{ margin: 0, fontSize: 11, color: 'var(--text3)' }}>Air temp</p>
              <p style={{ margin: 0, fontSize: 24, fontWeight: 800, color: 'var(--text1)' }}>{currentTarget.airC}°C</p>
            </div>
            {latestLog && latestLog.tempC != null && (
              <div>
                <p style={{ margin: 0, fontSize: 11, color: 'var(--text3)' }}>Last recorded</p>
                <p style={{ margin: 0, fontSize: 24, fontWeight: 800, color: Number(latestLog.tempC) < currentTarget.airC - 2 || Number(latestLog.tempC) > currentTarget.floorC + 2 ? 'var(--rust)' : 'var(--green)' }}>
                  {latestLog.tempC}°C
                </p>
              </div>
            )}
          </div>
          {flockAgeWeeks > 6 && (
            <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text3)' }}>Chicks are past brooding phase (6+ weeks). Ambient housing temperature should suffice.</p>
          )}
        </div>
      )}

      {/* Full week-by-week reference table */}
      <details style={{ marginBottom: 18 }}>
        <summary style={{ cursor: 'pointer', fontSize: 13, color: 'var(--text2)', fontWeight: 600, padding: '6px 0' }}>
          Full temperature reference (all 6 weeks)
        </summary>
        <div className="table-wrap" style={{ marginTop: 10 }}>
          <table className="data">
            <thead>
              <tr>
                <th>Week</th>
                <th>Floor / brooder</th>
                <th>Air temp</th>
                <th>Standard</th>
              </tr>
            </thead>
            <tbody>
              {BROODING_TEMP_TARGETS.map((t) => (
                <tr key={t.week} style={flockAgeWeeks != null && t.week === Math.min(flockAgeWeeks, 6) ? { background: 'rgba(212,165,55,.12)' } : {}}>
                  <td style={{ fontWeight: flockAgeWeeks != null && t.week === Math.min(flockAgeWeeks, 6) ? 700 : undefined }}>{t.label}</td>
                  <td className="mono">{t.floorC}°C</td>
                  <td className="mono">{t.airC}°C</td>
                  <td style={{ fontSize: 11, color: 'var(--text3)' }}>Hy-Line / Ross 308</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {/* Sub-nav */}
      <nav className="tabs" style={{ marginBottom: 16 }}>
        {[['summary', 'Summary'], ['log', 'Daily Brooding Log'], ['fuel', 'Heat / Fuel Costs']].map(([id, label]) => (
          <button key={id} className={`tab${view === id ? ' active' : ''}`} onClick={() => setView(id)}>{label}</button>
        ))}
      </nav>

      {view === 'summary' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginBottom: 20 }}>
            <div className="stat-card">
              <span className="stat-label">Brooder mortality</span>
              <span className="stat-value" style={{ color: totalBrooderMortality > 0 ? 'var(--rust)' : undefined }}>{totalBrooderMortality}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Log entries</span>
              <span className="stat-value">{logs.length}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Total fuel cost</span>
              <span className="stat-value" style={{ fontSize: 15 }}>GH₵ {num(totalFuelCost, 2)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Fuel entries</span>
              <span className="stat-value">{fuelCosts.length}</span>
            </div>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 0 }}>
            Use the <strong>Daily Brooding Log</strong> tab to record actual temperatures and brooder mortality each day.
            Use <strong>Heat / Fuel Costs</strong> to track charcoal, gas, or electricity spend on heating.
          </p>
        </div>
      )}

      {view === 'log' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
            <button className="btn btn-green" onClick={() => { setEditingEntry(null); setShowLogForm(true); }}>+ Add entry</button>
          </div>
          {showLogForm && (
            <BroodingLogForm
              entry={editingEntry}
              onClose={() => { setShowLogForm(false); setEditingEntry(null); }}
              onSave={saveLog}
            />
          )}
          {sortedLogs.length === 0 ? (
            <p style={{ color: 'var(--text3)', fontSize: 14 }}>No brooding log entries yet. Click <strong>+ Add entry</strong> to record today's temperature and mortality.</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Temp (°C)</th>
                    <th>Target</th>
                    <th>Status</th>
                    <th>Mortality</th>
                    <th>Notes</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {sortedLogs.map((l) => {
                    const ageWeeks = flock.startDate ? Math.floor(daysBetween(flock.startDate, l.date) / 7) + 1 : null;
                    const target = ageWeeks != null ? BROODING_TEMP_TARGETS.find((t) => t.week === Math.min(ageWeeks, 6)) : null;
                    const tempVal = l.tempC != null ? Number(l.tempC) : null;
                    let tempStatus = null;
                    if (target && tempVal != null) {
                      if (tempVal < target.airC - 2) tempStatus = 'low';
                      else if (tempVal > target.floorC + 2) tempStatus = 'high';
                      else tempStatus = 'ok';
                    }
                    return (
                      <tr key={l.id}>
                        <td>{l.date}</td>
                        <td className="mono">{l.tempC != null ? `${l.tempC}°C` : '—'}</td>
                        <td className="mono" style={{ color: 'var(--text3)', fontSize: 12 }}>{target ? `${target.airC}–${target.floorC}°C` : '—'}</td>
                        <td>
                          {tempStatus === 'ok' && <span style={{ color: 'var(--green)', fontWeight: 600 }}>✓ OK</span>}
                          {tempStatus === 'low' && <span style={{ color: '#5bc0de', fontWeight: 600 }}>↓ Low</span>}
                          {tempStatus === 'high' && <span style={{ color: 'var(--rust)', fontWeight: 600 }}>↑ High</span>}
                          {tempStatus == null && '—'}
                        </td>
                        <td className="mono" style={{ color: (Number(l.mortality) || 0) > 0 ? 'var(--rust)' : undefined }}>
                          {Number(l.mortality) || 0}
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--text3)', maxWidth: 160 }}>{l.notes || '—'}</td>
                        <td>
                          <button className="btn" style={{ fontSize: 11, padding: '2px 8px', marginRight: 4 }} onClick={() => { setEditingEntry(l); setShowLogForm(true); }}>Edit</button>
                          <button className="btn btn-danger" style={{ fontSize: 11, padding: '2px 8px' }} onClick={() => deleteLog(l.id)}>Del</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {view === 'fuel' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
            <button className="btn btn-green" onClick={() => { setEditingFuel(null); setShowFuelForm(true); }}>+ Add cost</button>
          </div>
          {showFuelForm && (
            <BroodingFuelForm
              entry={editingFuel}
              onClose={() => { setShowFuelForm(false); setEditingFuel(null); }}
              onSave={saveFuel}
            />
          )}
          <div className="stat-card" style={{ display: 'inline-block', marginBottom: 16 }}>
            <span className="stat-label">Total heat / fuel spend</span>
            <span className="stat-value" style={{ fontSize: 16 }}>GH₵ {num(totalFuelCost, 2)}</span>
          </div>
          {fuelCosts.length === 0 ? (
            <p style={{ color: 'var(--text3)', fontSize: 14 }}>No fuel costs recorded yet. Click <strong>+ Add cost</strong> to log charcoal, gas, or electricity spend.</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Fuel type</th>
                    <th>Qty / description</th>
                    <th>Cost (GH₵)</th>
                    <th>Notes</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {[...fuelCosts].sort((a, b) => (a.date > b.date ? -1 : 1)).map((f) => (
                    <tr key={f.id}>
                      <td>{f.date}</td>
                      <td>{f.fuelType || '—'}</td>
                      <td style={{ fontSize: 13 }}>{f.qty || '—'}</td>
                      <td className="mono">GH₵ {num(Number(f.cost) || 0, 2)}</td>
                      <td style={{ fontSize: 12, color: 'var(--text3)' }}>{f.notes || '—'}</td>
                      <td>
                        <button className="btn" style={{ fontSize: 11, padding: '2px 8px', marginRight: 4 }} onClick={() => { setEditingFuel(f); setShowFuelForm(true); }}>Edit</button>
                        <button className="btn btn-danger" style={{ fontSize: 11, padding: '2px 8px' }} onClick={() => deleteFuel(f.id)}>Del</button>
                      </td>
                    </tr>
                  ))}
                  <tr style={{ fontWeight: 700, borderTop: '2px solid var(--border)' }}>
                    <td colSpan={3}>Total</td>
                    <td className="mono">GH₵ {num(totalFuelCost, 2)}</td>
                    <td colSpan={2}></td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BroodingLogForm({ entry, onClose, onSave }) {
  const [date, setDate] = React.useState(entry?.date || todayISO());
  const [tempC, setTempC] = React.useState(entry?.tempC != null ? String(entry.tempC) : '');
  const [mortality, setMortality] = React.useState(entry?.mortality != null ? String(entry.mortality) : '0');
  const [notes, setNotes] = React.useState(entry?.notes || '');

  function submit(e) {
    e.preventDefault();
    onSave({ date, tempC: tempC !== '' ? Number(tempC) : null, mortality: Number(mortality) || 0, notes });
  }

  return (
    <Modal title={entry ? 'Edit brooding log entry' : 'Add brooding log entry'} sub="Record actual temperature and brooder mortality for the day." onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-grid">
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Brooder temp (°C)" hint="Measured at chick level">
            <input type="number" step="0.1" value={tempC} onChange={(e) => setTempC(e.target.value)} placeholder="e.g. 30" />
          </Field>
          <Field label="Brooder mortality (birds)" hint="Deaths in the brooder today only">
            <input type="number" min="0" step="1" value={mortality} onChange={(e) => setMortality(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Notes" hint="Behaviour, huddling, panting, etc.">
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
          </Field>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-green">Save</button>
        </div>
      </form>
    </Modal>
  );
}

function BroodingFuelForm({ entry, onClose, onSave }) {
  const [date, setDate] = React.useState(entry?.date || todayISO());
  const [fuelType, setFuelType] = React.useState(entry?.fuelType || 'Charcoal');
  const [qty, setQty] = React.useState(entry?.qty || '');
  const [cost, setCost] = React.useState(entry?.cost != null ? String(entry.cost) : '');
  const [notes, setNotes] = React.useState(entry?.notes || '');

  function submit(e) {
    e.preventDefault();
    if (!cost) return;
    onSave({ date, fuelType, qty, cost: Number(cost), notes });
  }

  return (
    <Modal title={entry ? 'Edit fuel cost' : 'Add heat / fuel cost'} sub="Log charcoal, gas, or electricity spend for brooding heat." onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-grid">
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Fuel type">
            <select value={fuelType} onChange={(e) => setFuelType(e.target.value)}>
              <option>Charcoal</option>
              <option>Firewood</option>
              <option>Gas (LPG)</option>
              <option>Electricity</option>
              <option>Kerosene</option>
              <option>Other</option>
            </select>
          </Field>
          <Field label="Quantity / description" hint="e.g. 2 bags, 5 kg, 10 kWh">
            <input type="text" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Optional" />
          </Field>
          <Field label="Cost (GH₵)" hint="Total amount paid">
            <input type="number" step="0.01" min="0" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0.00" required />
          </Field>
          <Field label="Notes">
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
          </Field>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-green">Save</button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- Health tab ---------------- */

/* ---------------- Health tab ---------------- */

function HealthTab({ meds, vax, vaxStatus, vaxPending, flock, onSetVaxStatus, onDeleteVax, onLoadTemplate, onAddMed, onAddVax, onToggleMedDay, onDeleteMed }) {
  const { askConfirm } = useToastConfirm();
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Health</h3>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={onLoadTemplate}>⤓ Load {flock?.type === 'broiler' ? 'Ross 308' : 'Hy-Line'} programme</button>
          <button className="btn" onClick={onAddVax}>+ Vaccination</button>
          <button className="btn btn-gold" onClick={onAddMed}>+ Medication</button>
        </div>
      </div>

      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 14 }}>
        Loading a programme fills in the standard schedule from this flock&apos;s start date. These are typical
        Ghanaian schedules — confirm them with your vet or hatchery, since local disease pressure varies.
      </p>

      {vaxPending && vaxPending.length > 0 && (
        <>
          <p className="section-title" style={{ marginTop: 0 }}>
            To confirm ({vaxPending.length})
          </p>
          <p className="stat-foot" style={{ marginTop: -6, marginBottom: 12 }}>
            These are scheduled, not recorded. Tell the app what actually happened —
            nothing is assumed either way.
          </p>
          <div className="confirm-list">
            {[...vaxPending].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).map((v) => (
              <div className="confirm-row" key={v.id}>
                <div className="confirm-main">
                  <div className="confirm-title">{v.disease || v.vaccine}</div>
                  <div className="confirm-sub">
                    {v.vaccine}{v.method ? ` · ${v.method}` : ''} · scheduled {fmtDate(v.dueDate)}
                    {v.daysLeft != null && (
                      v.daysLeft > 0 ? ` · in ${v.daysLeft}d`
                        : v.daysLeft === 0 ? ' · today'
                        : ` · ${Math.abs(v.daysLeft)}d ago`
                    )}
                  </div>
                </div>
                <div className="confirm-actions">
                  <button className="btn btn-green" onClick={() => onSetVaxStatus(v.id, 'done')}>Done</button>
                  <button className="btn" onClick={() => onSetVaxStatus(v.id, 'skipped')}>Not given</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <p className="section-title">Vaccination schedule</p>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Status</th><th>Date</th><th>Vaccine</th><th>Disease</th><th>Method</th><th>Notes</th><th></th></tr></thead>
          <tbody>
            {vax.map((v) => (
              <tr key={v.id || `${v.disease}-${v.date}`}>
                <td>
                  {v.status === 'done' ? <span className="tag green">Done</span>
                    : v.status === 'skipped' ? <span className="tag rust">Not given</span>
                    : <span className="tag gold">Scheduled</span>}
                </td>
                <td className="mono">{fmtDate(v.status === 'planned' ? v.dueDate : v.date)}</td>
                <td>{v.vaccine}</td>
                <td>{v.disease}</td>
                <td>{v.method || '—'}</td>
                <td className="notes">{v.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    {v.status !== 'planned' && (
                      <button className="link-btn" onClick={() => onSetVaxStatus(v.id, 'planned')}>Undo</button>
                    )}
                    {onDeleteVax && v.id && (
                      <button className="link-btn rust" onClick={() => onDeleteVax(v.id)}>Delete</button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
            {vax.length === 0 && <tr><td colSpan={7} className="empty">No vaccinations logged yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <p className="section-title">Medications</p>
      {(() => {
        const active = meds
          .map((m) => ({ med: m, status: medCourseStatus(m) }))
          .filter(({ status }) => !status.complete && (status.activeToday || status.overdue));
        return active.length > 0 && (
          <>
            <p className="stat-foot" style={{ marginTop: -6, marginBottom: 12 }}>
              <strong style={{ color: 'var(--gold)' }}>{active.length} course(s) in progress</strong> — tap a day
              once it's actually been given.
            </p>
            <div className="confirm-list" style={{ marginBottom: 18 }}>
              {active.map(({ med, status }) => (
                <div className="confirm-row" key={med.id} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <div className="confirm-main">
                      <div className="confirm-title">{med.drug}{med.purpose ? ` — ${med.purpose}` : ''}</div>
                      <div className="confirm-sub">
                        {med.dosage ? `${med.dosage} · ` : ''}{fmtDate(status.dates[0])}–{fmtDate(status.dates[status.dates.length - 1])}
                        {status.overdue && <span style={{ color: 'var(--rust)' }}> · a day was missed</span>}
                      </div>
                    </div>
                    <span className={`tag ${status.overdue ? 'rust' : 'gold'}`}>{status.givenCount}/{status.total} days</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {status.dates.map((d, i) => {
                      const given = (med.daysGiven || []).includes(d);
                      const missed = !given && d < todayISO();
                      return (
                        <button
                          key={d}
                          className={`day-chip${given ? ' given' : ''}${missed ? ' missed' : ''}`}
                          onClick={() => onToggleMedDay(med.id, d)}
                          title={fmtDate(d)}
                        >
                          {given ? '✓' : missed ? '!' : i + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </>
        );
      })()}
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Drug</th><th>Purpose</th><th>Dosage</th><th>Duration</th><th>Progress</th><th>By</th><th>Notes</th><th></th></tr></thead>
          <tbody>
            {meds.map((m) => {
              const status = medCourseStatus(m);
              return (
                <tr key={m.id || m.date}>
                  <td className="mono">{fmtDate(m.date)}</td>
                  <td>{m.drug}</td>
                  <td>{m.purpose || '—'}</td>
                  <td>{m.dosage || '—'}</td>
                  <td className="mono">{m.duration ? `${m.duration}d` : '—'}</td>
                  <td>
                    <span className={`tag ${status.complete ? 'green' : status.overdue ? 'rust' : 'gold'}`}>
                      {status.givenCount}/{status.total}
                    </span>
                  </td>
                  <td>{m.by || '—'}</td>
                  <td className="notes">{m.notes || ''}</td>
                  <td>{m.id && onDeleteMed && <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this medication record?')) onDeleteMed(m.id); }}>Delete</button>}</td>
                </tr>
              );
            })}
            {meds.length === 0 && <tr><td colSpan={9} className="empty">No medications logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

function MedForm({ onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), drug: '', purpose: '', dosage: '', duration: '', by: 'Oscar', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const duration = f.duration === '' ? 1 : Math.max(1, Number(f.duration) || 1);
  const end = addDaysISO(f.date, duration - 1);
  function submit() {
    if (!f.date || !f.drug) return;
    onSave({
      id: newId(),
      date: f.date, drug: f.drug, purpose: f.purpose || null, dosage: f.dosage || null,
      duration: f.duration === '' ? null : Number(f.duration), start: f.date, end,
      // Today's dose is being given right now, so Day 1 starts checked —
      // the rest of the course gets confirmed day by day as it happens.
      daysGiven: [f.date],
      by: f.by || null, notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add medication" sub={f.duration !== '' ? `Course runs ${fmtDate(f.date)} through ${fmtDate(end)} (${duration} day${duration > 1 ? 's' : ''}).` : undefined} onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Drug name"><input value={f.drug} onChange={set('drug')} /></Field>
        <Field label="Purpose"><input value={f.purpose} onChange={set('purpose')} /></Field>
        <Field label="Dosage"><input value={f.dosage} onChange={set('dosage')} placeholder="e.g. 3g per 3L water" /></Field>
        <Field label="Duration (days)"><input type="number" min="1" value={f.duration} onChange={set('duration')} placeholder="how many days the course runs" /></Field>
        <Field label="Administered by"><input value={f.by} onChange={set('by')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

function VaxForm({ flockStartDate, onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), vaccine: '', disease: '', method: 'Water', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const birdAge = flockStartDate && f.date ? daysBetween(flockStartDate, f.date) + 1 : null;
  function submit() {
    if (!f.date || !f.vaccine) return;
    onSave({
      id: newId(),
      date: f.date, vaccine: f.vaccine, disease: f.disease || f.vaccine,
      birdAge, method: f.method || null,
      notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add vaccination" onClose={onClose}>
      <div className="form-grid">
        <Field label="Date given"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Vaccine name"><input value={f.vaccine} onChange={set('vaccine')} /></Field>
        <Field label="Disease"><input value={f.disease} onChange={set('disease')} /></Field>
        <Field label="Bird age (auto)"><input value={birdAge != null ? `${birdAge} days` : 'set flock start date'} disabled /></Field>
        <Field label="Method">
          <select value={f.method} onChange={set('method')}>
            <option>Water</option><option>Injection</option><option>Eye drop</option><option>Spray</option>
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

/* ---------------- Growth tab ---------------- */

function GrowthTab({ weightSamples, growthChartData, feedStandard, flockType, onAdd }) {
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Growth &amp; Weight Sampling</h3>
        <button className="btn btn-gold" onClick={onAdd}>+ Add weight sample</button>
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Sample average vs. breed standard (g)</h3></div>
        <div className="chart-card">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={growthChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="week" tickLine={false} axisLine={{ stroke: '#423827' }} />
              <YAxis tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
              <Line type="monotone" dataKey="standard" name="Standard" stroke="#83786A" strokeWidth={2} dot={false} strokeDasharray="4 3" />
              <Line type="monotone" dataKey="actual" name="Your sample" stroke="#D4A537" strokeWidth={2} connectNulls dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <p className="section-title">Weight samples logged</p>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Sample size</th><th>Avg weight (g)</th><th>Notes</th></tr></thead>
          <tbody>
            {weightSamples.map((s) => (
              <tr key={s.id || s.date}>
                <td className="mono">{fmtDate(s.date)}</td>
                <td className="mono">{num(s.sampleSize)}</td>
                <td className="mono">{num(s.avgWeightG)}</td>
                <td className="notes">{s.notes || ''}</td>
              </tr>
            ))}
            {weightSamples.length === 0 && <tr><td colSpan={4} className="empty">No weight samples yet — weigh 10–20 birds and log the average weekly.</td></tr>}
          </tbody>
        </table>
      </div>

      <p className="section-title">Breed feeding &amp; growth standard ({flockType === 'broiler' ? 'Ross 308' : 'Hy-Line'})</p>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Week</th><th>Feed type</th><th>Feed intake (g/bird/day)</th><th>Target weight (g)</th></tr></thead>
          <tbody>
            {feedStandard.map((r) => (
              <tr key={r.week}>
                <td className="mono">W{r.week}</td>
                <td>{r.feedType || '—'}</td>
                <td className="mono">{num(r.feedIntakePerBirdG)}</td>
                <td className="mono">{num(r.estWeightG)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------------- Laying rate, egg cash flow & stock ---------------- */

function LayingEggsTab({
  actualFirstEggDate, daysSinceFirstEgg, weeksToPOL, polWeek,
  henDayPct, weeklyLayPct, monthlyLayPct, standardLayPct, layTrendData, layPeak,
  eggLedger, eggsInStock, totalEggs, totalCracked,
  eggRevenue, eggRevenueToday, eggRevenueWeek, eggRevenueMonth,
  avgEggPrice, costPerEgg, eggMarginPerEgg, crackedValueLost,
  layDropAlert, growerLayerMismatch, totalGradeA, totalGradeB,
}) {
  const [chartWindow, setChartWindow] = useState(90);
  const windowed = chartWindow === 0 ? layTrendData : layTrendData.slice(-chartWindow);
  const vsStandard = standardLayPct != null && henDayPct != null ? henDayPct - standardLayPct : null;

  // The marker sits on the line at the peak week's own end-date, using that
  // day's actual plotted value — so it lands exactly on the curve rather
  // than floating off it, even though the "peak" figure itself (in the stat
  // card) is a smoothed 7-day average, not that one day's raw number.
  const peakLabel = layPeak ? fmtDate(layPeak.date).slice(0, 6) : null;
  const peakPoint = peakLabel ? windowed.find((d) => d.date === peakLabel) : null;

  return (
    <>
      {!actualFirstEggDate ? (
        <>
          <p className="section-title" style={{ marginTop: 0 }}>Point of lay</p>
          <p className="empty" style={{ padding: '18px 0' }}>
            No eggs logged yet. {weeksToPOL > 0
              ? `The Hy-Line standard puts point of lay around week ${polWeek} — about ${weeksToPOL} week(s) away at the current pace.`
              : `This flock is past the standard week-${polWeek} point of lay with nothing logged yet — worth a closer look if that continues.`}
          </p>
        </>
      ) : (
        <div className="stale-banner" style={{ marginBottom: 18, borderColor: 'rgba(122, 154, 102, 0.5)' }}>
          🥚 <span>
            <strong>First egg: {fmtDate(actualFirstEggDate)}</strong> ({daysSinceFirstEgg} day{daysSinceFirstEgg === 1 ? '' : 's'} ago) —
            this flock's real point of lay, recorded from the day eggs actually started, not a breed-standard guess.
          </span>
        </div>
      )}

      {growerLayerMismatch && (
        <div className="stale-banner" style={{ marginBottom: 18 }}>
          ⚠ <span>
            Eggs have started — make sure the feeder actually has <strong>Layer feed</strong> in it, not
            Grower. Layer feed carries the calcium (3.4–4.2%) a laying hen needs for shell strength —
            grower feed alone runs closer to 1%. This nudge only shows for the first two weeks of lay.
          </span>
        </div>
      )}

      {layDropAlert && (
        <div className="stale-banner" style={{ marginBottom: 18 }}>
          ⚠ <span>
            Laying rate has fallen this week (7-day average now {num(weeklyLayPct, 1)}%) compared to the
            week before — worth checking feed, water, heat, and light hours, and watching for any early
            signs of illness. A real drop like this is often the first sign of a problem, before birds
            look sick.
          </span>
        </div>
      )}

      <p className="section-title" style={{ marginTop: 0 }}>Laying rate</p>
      <div className="grid grid-4">
        <StatCard title="Today" value={henDayPct != null ? `${num(layTrendData[layTrendData.length - 1]?.eggs || 0)} eggs` : '—'} tone="green" foot={henDayPct != null ? `${num(henDayPct, 1)}% hen-day` : 'no data'} />
        <StatCard title="7-Day Average" value={weeklyLayPct != null ? `${num(weeklyLayPct, 1)}%` : '—'} tone="gold" />
        <StatCard title="30-Day Average" value={monthlyLayPct != null ? `${num(monthlyLayPct, 1)}%` : '—'} />
        <StatCard
          title="vs. Hy-Line Standard"
          value={vsStandard != null ? `${vsStandard >= 0 ? '+' : ''}${num(vsStandard, 1)} pts` : '—'}
          tone={vsStandard != null ? (vsStandard >= -3 ? 'green' : 'rust') : undefined}
          foot={standardLayPct != null ? `standard ~${num(standardLayPct, 1)}% this week` : 'outside reference range'}
        />
        <StatCard
          title="Peak So Far"
          value={layPeak ? `${num(layPeak.pct, 1)}%` : '—'}
          tone="gold"
          foot={layPeak ? `best week, ending ${fmtDate(layPeak.date)}` : 'not enough data yet'}
        />
      </div>

      <div className="panel-head" style={{ marginTop: 18, marginBottom: 0 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Trend</h3>
        <div className="field-seg" style={{ marginBottom: 0 }}>
          {[[30, '30d'], [90, '90d'], [180, '180d'], [0, 'All']].map(([d, label]) => (
            <button key={d} className={chartWindow === d ? 'active' : ''} onClick={() => setChartWindow(d)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="panel">
        <div className="panel-head"><h3>Daily eggs collected &amp; hen-day % vs. Hy-Line standard</h3></div>
        <div className="chart-card">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={windowed} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
              <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
              <YAxis yAxisId="eggs" tickLine={false} axisLine={false} />
              <YAxis yAxisId="pct" orientation="right" tickLine={false} axisLine={false} unit="%" domain={[0, 100]} />
              <Tooltip
                contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }}
                formatter={(val, name) => name === 'Actual %' || name === 'Hy-Line standard %' ? [`${num(val, 1)}%`, name] : [num(val), name]}
              />
              <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
              <Bar yAxisId="eggs" dataKey="eggs" name="Eggs collected" fill="#D4A537" opacity={0.75} barSize={8} radius={[3, 3, 0, 0]} />
              <Line yAxisId="pct" type="monotone" dataKey="actual" name="Actual %" stroke="#D4A537" strokeWidth={2} dot={false} connectNulls />
              <Line yAxisId="pct" type="monotone" dataKey="standard" name="Hy-Line standard %" stroke="#7A9A66" strokeWidth={1.5} strokeDasharray="4 3" dot={false} connectNulls />
              {peakPoint && peakPoint.actual != null && (
                <ReferenceDot
                  yAxisId="pct" x={peakPoint.date} y={peakPoint.actual} r={6}
                  fill="#D4A537" stroke="#241F18" strokeWidth={2}
                  label={{ value: `Peak ${num(layPeak.pct, 1)}%`, position: 'top', fill: '#D4A537', fontSize: 11 }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
      {layPeak && !peakPoint && (
        <p className="stat-foot" style={{ marginTop: -8 }}>
          Peak week ({fmtDate(layPeak.date)}) is outside the current {chartWindow === 0 ? 'window' : `${chartWindow}-day window`} — switch to a longer range above to see it marked.
        </p>
      )}

      <p className="section-title">Egg cash flow</p>
      <div className="grid grid-4">
        <StatCard title="Today" value={`GH₵ ${num(eggRevenueToday, 2)}`} tone="green" />
        <StatCard title="This Week" value={`GH₵ ${num(eggRevenueWeek, 2)}`} tone="gold" />
        <StatCard title="This Month" value={`GH₵ ${num(eggRevenueMonth, 2)}`} />
        <StatCard title="All Time" value={`GH₵ ${num(eggRevenue, 2)}`} foot={avgEggPrice != null ? `avg GH₵ ${num(avgEggPrice, 2)}/egg` : ''} />
      </div>

      <p className="section-title">Cost per egg</p>
      <div className="grid grid-4">
        <StatCard title="Feed Cost / Egg" value={costPerEgg != null ? `GH₵ ${num(costPerEgg, 2)}` : '—'} tone="rust" foot="lifetime, this flock" />
        <StatCard title="Avg Sale Price" value={avgEggPrice != null ? `GH₵ ${num(avgEggPrice, 2)}` : '—'} tone="green" />
        <StatCard
          title="Margin / Egg"
          value={eggMarginPerEgg != null ? `GH₵ ${num(eggMarginPerEgg, 2)}` : '—'}
          tone={eggMarginPerEgg != null ? (eggMarginPerEgg >= 0 ? 'green' : 'rust') : undefined}
          foot="feed cost only, not full overhead"
        />
        <StatCard
          title="Lost to Cracked"
          value={crackedValueLost != null ? `GH₵ ${num(crackedValueLost, 2)}` : '—'}
          tone="rust"
          foot={`${num(totalCracked)} cracked, lifetime`}
        />
      </div>

      <p className="section-title">Egg stock</p>
      <div className="grid grid-4" style={{ marginBottom: 14 }}>
        <StatCard title="In Stock" value={`${num(eggsInStock)} pieces`} tone={eggsInStock < 0 ? 'rust' : 'green'} foot={`≈ ${num(eggsInStock / CRATE_SIZE, 1)} crates`} />
        <StatCard title="Collected" value={num(totalEggs)} tone="gold" foot="lifetime" />
        <StatCard title="Cracked" value={num(totalCracked)} tone="rust" />
        <StatCard title="Sold" value={num(totalEggs - totalCracked - eggsInStock)} foot="pieces, lifetime" />
      </div>

      {(totalGradeA > 0 || totalGradeB > 0) && (
        <>
          <p className="section-title">Egg grading</p>
          <div className="grid grid-4" style={{ marginBottom: 14 }}>
            <StatCard title="Grade A" value={num(totalGradeA)} tone="green" foot="large, clean" />
            <StatCard title="Grade B" value={num(totalGradeB)} tone="gold" foot="small or stained" />
            <StatCard
              title="Grade A %"
              value={totalGradeA + totalGradeB > 0 ? `${num((totalGradeA / (totalGradeA + totalGradeB)) * 100, 1)}%` : '—'}
              tone="green"
              foot="of graded eggs"
            />
            <StatCard
              title="Ungraded"
              value={num(Math.max(0, totalEggs - totalGradeA - totalGradeB - totalCracked))}
              foot="no grade recorded"
            />
          </div>
        </>
      )}
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Event</th><th>Change</th><th>Balance after</th></tr></thead>
          <tbody>
            {eggLedger.map((e, i) => (
              <tr key={i}>
                <td className="mono">{fmtDate(e.date)}</td>
                <td>
                  {e.kind === 'collected' && <span className="tag green">Collected</span>}
                  {e.kind === 'cracked' && <span className="tag rust">Cracked</span>}
                  {e.kind === 'sold' && <span className="tag gold">Sold{e.ref.item === 'Eggs (crates)' ? ` (${num(e.ref.quantity)} crate${e.ref.quantity === 1 ? '' : 's'})` : ''}</span>}
                </td>
                <td className="mono">{e.delta > 0 ? '+' : ''}{num(e.delta)}</td>
                <td className="mono"><strong>{num(e.balance)}</strong></td>
              </tr>
            ))}
            {eggLedger.length === 0 && <tr><td colSpan={4} className="empty">Nothing logged yet — the stock balance builds as you log eggs collected in Daily Log and eggs sold in Sales &amp; Profit.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">
        Sold-by-crate assumes {CRATE_SIZE} eggs per crate — adjust in your own head if your crates run a
        different size. The Hy-Line standard line is a typical published curve, not a target: real flocks
        vary with nutrition, heat, and light.
      </p>
    </>
  );
}

function WeightForm({ onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), sampleSize: '', avgWeightG: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.date || f.avgWeightG === '') return;
    onSave({
      id: newId(),
      date: f.date,
      sampleSize: f.sampleSize === '' ? null : Number(f.sampleSize),
      avgWeightG: Number(f.avgWeightG),
      notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add weight sample" sub="Weigh 10–20 birds and enter the average — the more you sample, the more reliable the trend." onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Sample size (birds weighed)"><input type="number" value={f.sampleSize} onChange={set('sampleSize')} /></Field>
        <Field label="Average weight (g)" span2><input type="number" step="1" value={f.avgWeightG} onChange={set('avgWeightG')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save sample</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ==================== PEPPER FIELDS WORKSPACE ================= */
/* ============================================================= */

const PEST_OPTIONS = [
  'Aphids', 'Whitefly', 'CMV symptoms', 'Thrips', 'Spider mites',
  'Fruit / blossom rot', 'Bacterial spot', 'Leaf miner', 'Caterpillars', 'Healthy check', 'Other',
];
const SEVERITY = ['Low', 'Medium', 'High'];
const SPRAY_TYPES = ['Insecticide', 'Fungicide', 'Foliar feed', 'Fertigation', 'Other'];
const GRADES = ['Grade A', 'Grade B', 'Reject / off-grade'];
const HARVEST_UNITS = ['kg', 'sack', 'crate'];

/** Calculates pepper harvest revenue regardless of unit type.
 *  For kg:    weightKg × pricePerKg
 *  For sack/crate: quantity × pricePerUnit
 *  Falls back gracefully for old records that only have weightKg/pricePerKg. */
function harvestRev(h) {
  const unit = h.unit || 'kg';
  if (unit === 'kg') {
    return (Number(h.weightKg) || 0) * (Number(h.pricePerKg) || 0);
  }
  return (Number(h.quantity) || 0) * (Number(h.pricePerUnit) || 0);
}

/** Returns a short display string for harvest quantity e.g. "50 kg", "12 sacks", "5 crates" */
function harvestQtyLabel(h) {
  const unit = h.unit || 'kg';
  if (unit === 'kg') return `${num(h.weightKg, 1)} kg`;
  const qty = Number(h.quantity) || 0;
  if (unit === 'sack') {
    const s5 = sackToSize5(h);
    return `${num(qty, 0)} sack${qty !== 1 ? 's' : ''} (${num(s5, 2)} Size 5)`;
  }
  return `${num(qty, 0)} ${unit}${qty !== 1 ? 's' : ''}`;
}

/** Converts farm 50 kg sacks to market Size 5 sacks.
 *  Size 5 = 2.5 × 50 kg sacks, so Size 5 count = quantity ÷ 2.5.
 *  sackWeightKg defaults to 50 for old records. */
function sackToSize5(h) {
  const sackKg = Number(h.sackWeightKg) || 50;
  const size5Kg = 125; // 2.5 × 50 kg = 125 kg per Size 5
  const totalKg = (Number(h.quantity) || 0) * sackKg;
  return totalKg / size5Kg;
}

function sev2num(s) { return s === 'High' ? 3 : s === 'Medium' ? 2 : s === 'Low' ? 1 : 0; }
function addDaysISO(iso, days) {
  const d = new Date(iso);
  d.setDate(d.getDate() + (Number(days) || 0));
  return d.toISOString().slice(0, 10);
}
function newId() { return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

/* ---------------- Medication course helpers ---------------- */

/** Every calendar day a medication course covers, from its start date for
    `duration` days. A course with no duration set is treated as one day. */
function medCourseDates(med) {
  const start = med.start || med.date;
  const duration = Math.max(1, Number(med.duration) || 1);
  const days = [];
  for (let i = 0; i < duration; i++) days.push(addDaysISO(start, i));
  return days;
}

/** Where a course stands today: which days are confirmed given, which are
    still open, and whether it's finished, on track, or has a missed day. */
function medCourseStatus(med, asOf = todayISO()) {
  const dates = medCourseDates(med);
  const given = new Set(med.daysGiven || []);
  const givenCount = dates.filter((d) => given.has(d)).length;
  const complete = givenCount >= dates.length;
  const overdue = !complete && dates.some((d) => d < asOf && !given.has(d));
  const activeToday = dates.includes(asOf);
  return { dates, givenCount, total: dates.length, complete, overdue, activeToday };
}

/* ---------------- Soil monitoring helpers ---------------- */

const SOIL_FIELDS = ['moisture', 'ec', 'ph', 'n', 'p', 'k'];
const MANURE_LOCATIONS = ['Wet section', 'Drier section', 'Centre of pile', 'Edge of pile', 'Other'];

/** N+P+K, matching the workbook's "Fertility (mg/kg)" column. */
function fertility(r) {
  return (Number(r.n) || 0) + (Number(r.p) || 0) + (Number(r.k) || 0);
}

/** Plain average of moisture/EC/pH/N/P/K across a set of readings. */
function averageReading(rows) {
  if (!rows.length) return null;
  const avg = {};
  SOIL_FIELDS.forEach((k) => {
    const vals = rows.map((r) => Number(r[k])).filter((v) => !isNaN(v));
    avg[k] = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
  });
  return avg;
}

/** Only the most recent test round for a field — same idea as the workbook's
    "test every spot on the same day, then average" approach. */
function latestFieldRound(soilReadings, fieldId) {
  const rows = soilReadings.filter((r) => r.fieldId === fieldId);
  if (!rows.length) return { date: null, rows: [], avg: null };
  const latestDate = rows.reduce((max, r) => (r.date > max ? r.date : max), rows[0].date);
  const round = rows.filter((r) => r.date === latestDate);
  return { date: latestDate, rows: round, avg: averageReading(round) };
}

/** Where a value sits against a min/max target: 'below' | 'ok' | 'above'. */
function bandStatus(value, min, max) {
  if (value == null || min == null || max == null) return null;
  if (min > max) [min, max] = [max, min]; // guards against a mistyped/swapped target range
  if (value < min) return 'below';
  if (value > max) return 'above';
  return 'ok';
}

/**
 * Transplant readiness verdict, following the workbook's own decision guide:
 * EC and pH are the actual gate ("Target transplant: after EC drops below
 * 2,500 and pH reaches 6.0–6.8"); N/P/K are shown for information since the
 * sheet never gates the transplant decision on them.
 */
function readinessVerdict(avg, field) {
  if (!avg) return { overall: 'No data', ec: null, ph: null, n: null, p: null, k: null };
  const ec = bandStatus(avg.ec, field.targetECMin, field.targetECMax);
  const ph = bandStatus(avg.ph, field.targetPHMin, field.targetPHMax);
  const n = bandStatus(avg.n, field.targetNMin, field.targetNMax);
  const p = bandStatus(avg.p, field.targetPMin, field.targetPMax);
  const k = bandStatus(avg.k, field.targetKMin, field.targetKMax);

  let overall = 'Safe';
  if (avg.ec != null && avg.ec > 3500) overall = 'Not safe';
  else if (avg.ph != null && (avg.ph > 7.4 || avg.ph < 5.5)) overall = 'Not safe';
  else if (ec === 'above' || ec === 'below' || ph === 'above' || ph === 'below') overall = 'Caution';

  return { overall, ec, ph, n, p, k };
}

/** The closest soil test (any field) to a given date, within a tolerance —
    used to pair a batch's transplant with the reading that informed it. */
function nearestSoilRound(soilReadings, fieldId, date, toleranceDays = 10) {
  const byDate = {};
  soilReadings.filter((r) => r.fieldId === fieldId).forEach((r) => {
    (byDate[r.date] = byDate[r.date] || []).push(r);
  });
  let best = null, bestDiff = Infinity;
  Object.entries(byDate).forEach(([d, rows]) => {
    const diff = Math.abs(daysBetween(d, date));
    if (diff < bestDiff) { bestDiff = diff; best = { date: d, rows, avg: averageReading(rows) }; }
  });
  return best && bestDiff <= toleranceDays ? best : null;
}

/* ---------------- Nursery helpers ---------------- */

const NURSERY_METHODS = ['Seed trays', 'Seedbed', 'Poly bags', 'Other'];
const NURSERY_DEFAULT_DAYS = 30; // typical bell pepper nursery duration before transplant-ready
const NURSERY_STATUSES = { active: 'Active', transplanted: 'Transplanted', failed: 'Failed / discarded' };

/** Where a nursery batch stands: days since sowing, days until it's expected
    to be transplant-ready, and whether that expected date has passed
    without a germination check ever being logged (worth a nudge). */
function nurseryStatus(batch, asOf = todayISO()) {
  const daysSinceSow = daysBetween(batch.seedSowDate, asOf);
  const expectedReady = addDaysISO(batch.seedSowDate, batch.expectedNurseryDays || NURSERY_DEFAULT_DAYS);
  const daysToReady = daysBetween(asOf, expectedReady);
  const needsGerminationCheck = !batch.germinationDate && daysSinceSow >= 7;
  return { daysSinceSow, expectedReady, daysToReady, needsGerminationCheck };
}

function PepperWorkspace({
  pepper, farmProfile, reminders, expenses, onUpdateField, onRenameField, onRenameEnterprise, onAddField, onDeleteField, onAddScouting, onAddSpray, onAddHarvest,
  onAddInput, onUpdateInput, onDeleteInput, onAddReminder, onToggleReminder, onDeleteReminder,
  onAddManureReading, onDeleteManureReading, onAddSoilReading, onDeleteSoilReading,
  onStartNewBatch, onDeleteBatch,
  onAddNurseryBatch, onUpdateNurseryBatch, onDeleteNurseryBatch, onTransplantNurseryBatch,
  onInvoiceHarvest, onUpdateHarvest, onHarvestPayment,
  onSendEventToTask,
  onAddCropExpense, onUpdateCropExpense, onDeleteCropExpense,
  onAddCustomProduct, onDeleteCustomProduct,
}) {
  const [ptab, setPtab] = useState('dashboard');
  const [soilView, setSoilView] = useState('soil'); // 'soil' | 'batches'
  const [scope, setScope] = useState('all');   // 'all' | any field id
  const [modal, setModal] = useState(null);      // 'field:A' | 'scout' | 'spray' | 'harvest' | 'manure' | 'soil' | 'batch:A'
  const [sprayPrefill, setSprayPrefill] = useState(null); // pre-fill data when opening SprayForm from the programme
  const [editingEnterpriseName, setEditingEnterpriseName] = useState(false);
  const [enterpriseNameDraft, setEnterpriseDraft] = useState('');
  const [editingFieldId, setEditingFieldId] = useState(null); // which field name is being renamed inline
  const [fieldNameDraft, setFieldNameDraft] = useState('');

  const fields = pepper.fields;
  const enterpriseName = pepper.enterpriseName || 'Bell Pepper Fields';
  const inScope = (fieldId) => scope === 'all' || fieldId === scope;
  const fieldName = (id) => (fields.find((f) => f.id === id) || {}).name || id;

  const scouting = useMemo(() => [...pepper.scouting].sort((a, b) => new Date(a.date) - new Date(b.date)), [pepper.scouting]);
  const sprays = useMemo(() => [...pepper.sprays].sort((a, b) => new Date(a.date) - new Date(b.date)), [pepper.sprays]);
  const harvests = useMemo(() => [...pepper.harvests].sort((a, b) => new Date(a.date) - new Date(b.date)), [pepper.harvests]);

  const scoutScoped = scouting.filter((s) => inScope(s.fieldId));
  const sprayScoped = sprays.filter((s) => inScope(s.fieldId));
  const harvestScoped = harvests.filter((s) => inScope(s.fieldId));
  const fieldsScoped = fields.filter((f) => inScope(f.id));

  const activeField = scope === 'all' ? null : fields.find((f) => f.id === scope);
  const datOf = (f) => (f && f.transplantDate ? daysBetween(f.transplantDate, todayISO()) : null);
  const headerDat = datOf(activeField);
  const headerRingPct = activeField && headerDat != null && activeField.expectedHarvestDAT
    ? headerDat / activeField.expectedHarvestDAT : 1;

  const totalPlants = fieldsScoped.reduce((s, f) => s + (Number(f.plantCount) || 0), 0);
  const totalKg = harvestScoped.reduce((s, h) => s + (Number(h.weightKg) || 0), 0);
  const revenue = harvestScoped.reduce((s, h) => s + harvestRev(h), 0);
  const inputCost = sprayScoped.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const setupCost = fieldsScoped.reduce((s, f) => s + (Number(f.setupCost) || 0), 0);
  // Structures (net houses, drip) charged over their life, plus running
  // expenses booked against these fields in the Whole Farm view.
  const scopedExpenses = (expenses || []).filter(
    (e) => e.scope === 'pepper' && (scope === 'all' || e.target === scope || e.target === 'shared')
  );
  const structureCost = scopedExpenses.filter((e) => e.capital).reduce((s, e) => s + chargedToDate(e), 0);
  const structureInvested = scopedExpenses.filter((e) => e.capital).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const otherRunning = scopedExpenses.filter((e) => !e.capital).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalCost = inputCost + setupCost + structureCost + otherRunning;
  const margin = revenue - totalCost;
  const avgPrice = totalKg ? revenue / totalKg : null;

  const latestScout = scoutScoped[scoutScoped.length - 1];
  const pressureTone = latestScout
    ? (latestScout.severity === 'High' ? 'rust' : latestScout.severity === 'Medium' ? 'gold' : 'green')
    : undefined;

  // Pre-harvest interval: track ALL active PHI countdowns simultaneously.
  // Safe harvest date = the LATEST expiry across every spray still inside its window.
  const phiWindows = fields.map((f) => {
    const fs = sprays.filter((s) => s.fieldId === f.id && s.phiDays);
    if (!fs.length) return null;
    // Build an expiry entry for every spray with a PHI, then pick the one
    // with the furthest-out safe date (i.e. the one still blocking harvest longest).
    let maxSafe = null;
    let maxProduct = null;
    let maxDaysLeft = 0;
    fs.forEach((s) => {
      const safe = addDaysISO(s.date, s.phiDays);
      const daysLeft = daysBetween(todayISO(), safe);
      if (daysLeft > 0 && (!maxSafe || safe > maxSafe)) {
        maxSafe = safe;
        maxDaysLeft = daysLeft;
        maxProduct = s.product;
      }
    });
    return maxSafe ? { field: f, safe: maxSafe, daysLeft: maxDaysLeft, product: maxProduct } : null;
  }).filter(Boolean);
  const scopePhi = phiWindows.filter((w) => inScope(w.field.id));
  const soonestClear = scopePhi.length ? Math.min(...scopePhi.map((w) => w.daysLeft)) : null;

  // Resistance nudge: last two insecticides on a field sharing the same active ingredient.
  const resistanceFlags = fields.map((f) => {
    const ins = sprays.filter((s) => s.fieldId === f.id && s.type === 'Insecticide' && s.activeIngredient);
    if (ins.length < 2) return null;
    const a = ins[ins.length - 1], b = ins[ins.length - 2];
    if (a.activeIngredient.trim().toLowerCase() === b.activeIngredient.trim().toLowerCase()) {
      return { field: f, ai: a.activeIngredient };
    }
    return null;
  }).filter(Boolean);
  const scopeResistance = resistanceFlags.filter((w) => inScope(w.field.id));

  // Auto reminders for the pepper side: active harvest holds + scouting overdue.
  const lastScoutByField = {};
  scouting.forEach((s) => { lastScoutByField[s.fieldId] = s.date; });
  const soilReadings = pepper.soilReadings || [];
  const manureReadings = pepper.manureReadings || [];
  const soilRetestReminders = fields.map((f) => {
    if (!f.manureAppliedDate) return null;
    const round = latestFieldRound(soilReadings, f.id);
    const verdict = readinessVerdict(round.avg, f);
    if (verdict.overall === 'Safe') return null; // no need to keep nudging once it's ready
    const lastTest = round.date || f.manureAppliedDate;
    const days = daysBetween(lastTest, todayISO());
    if (days < 7) return null;
    return {
      id: `soil-${f.id}`,
      title: `Retest soil — ${f.name} (${days}d since last check, not yet ready)`,
      dueDate: todayISO(),
      source: f.name,
    };
  }).filter(Boolean);
  const nurseryBatches = (pepper.nurseryBatches || []).filter((b) => b.status === 'active');
  const nurseryReminders = nurseryBatches.map((b) => {
    const ns = nurseryStatus(b);
    if (ns.needsGerminationCheck) {
      return { id: `nursery-germ-${b.id}`, title: `Check germination — ${b.batchLabel} (${ns.daysSinceSow}d since sowing)`, dueDate: todayISO(), source: 'Nursery' };
    }
    if (ns.daysToReady <= 3) {
      return { id: `nursery-ready-${b.id}`, title: `${b.batchLabel} nearing transplant-ready (${ns.daysToReady <= 0 ? 'due now' : `in ${ns.daysToReady}d`})`, dueDate: ns.expectedReady, source: 'Nursery' };
    }
    return null;
  }).filter(Boolean);
  const pepperAuto = [
    ...phiWindows.map((w) => ({ id: `phi-${w.field.id}`, title: `${w.field.name}: harvest hold (${w.product || 'spray'})`, dueDate: w.safe, source: w.field.name })),
    ...fields.map((f) => {
      const last = lastScoutByField[f.id];
      const days = last ? daysBetween(last, todayISO()) : null;
      if (last && days <= 4) return null;
      return { id: `scout-${f.id}`, title: `Scout ${f.name}${last ? ` (last ${days}d ago)` : ' (not scouted yet)'}`, dueDate: todayISO(), source: f.name };
    }).filter(Boolean),
    ...soilRetestReminders,
    ...nurseryReminders,
  ];

  const harvestChart = harvestScoped.map((h) => ({
    date: fmtDate(h.date).slice(0, 6),
    kg: Number(h.weightKg) || 0,
    revenue: Math.round(harvestRev(h)),
  }));
  const pressureChart = scoutScoped.map((s) => ({
    date: fmtDate(s.date).slice(0, 6),
    pressure: sev2num(s.severity),
    pest: s.pest,
  }));

  const scopeOptions = [['all', fields.length > 1 ? 'All fields' : 'Whole farm'], ...fields.map((f) => [f.id, f.name])];

  return (
    <>
      <header className="header">
        <div>
          <p className="brand-eyebrow pepper">{farmProfile.farmName || 'My Farm'} · Crops</p>
          {editingEnterpriseName ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
              <input
                autoFocus
                value={enterpriseNameDraft}
                onChange={(e) => setEnterpriseDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { onRenameEnterprise && onRenameEnterprise(enterpriseNameDraft.trim() || enterpriseName); setEditingEnterpriseName(false); }
                  if (e.key === 'Escape') setEditingEnterpriseName(false);
                }}
                style={{ fontSize: 20, fontWeight: 700, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(212,165,55,0.5)', borderRadius: 6, padding: '4px 8px', color: '#fff', width: 220 }}
              />
              <button className="btn btn-gold" style={{ padding: '4px 12px', fontSize: 13 }}
                onClick={() => { onRenameEnterprise && onRenameEnterprise(enterpriseNameDraft.trim() || enterpriseName); setEditingEnterpriseName(false); }}>
                Save
              </button>
              <button className="btn" style={{ padding: '4px 10px', fontSize: 13 }}
                onClick={() => setEditingEnterpriseName(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <h1 className="brand-title" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
              title="Tap to rename"
              onClick={() => { setEnterpriseDraft(enterpriseName); setEditingEnterpriseName(true); }}>
              {enterpriseName}
              <span style={{ fontSize: 13, fontWeight: 400, color: '#7A9A66', opacity: 0.7 }}>✏️</span>
            </h1>
          )}
          <p className="brand-sub">
            {farmProfile.location || 'Location not set'} · {fields.length} fields
            {activeField ? ` · viewing ${activeField.name}` : ' · all fields combined'}
          </p>
        </div>
        <div className="day-stamp">
          <DayRing pct={headerRingPct} color="#7A9A66" />
          <div>
            <div className="num pepper">
              {activeField
                ? (headerDat != null ? `DAT ${headerDat}` : '—')
                : num(totalPlants)}
              <span className="week-chip">
                {activeField
                  ? (headerDat != null ? `Wk ${Math.ceil((headerDat + 1) / 7)}` : 'set date')
                  : 'plants'}
              </span>
            </div>
            <div className="label">
              {activeField
                ? (activeField.variety || 'no variety set')
                : 'total in ground'}
            </div>
          </div>
        </div>
      </header>

      <div className="field-seg">
        {scopeOptions.map(([id, label]) => {
          // 'all' pill — not editable
          if (id === 'all') return (
            <button key={id} className={scope === id ? 'active' : ''} onClick={() => setScope(id)}>{label}</button>
          );
          // Individual field pill — double-tap or long-press to rename
          const isEditing = editingFieldId === id;
          if (isEditing) {
            return (
              <span key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <input
                  autoFocus
                  value={fieldNameDraft}
                  onChange={(e) => setFieldNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const n = fieldNameDraft.trim();
                      if (n && onRenameField) onRenameField(id, n);
                      setEditingFieldId(null);
                    }
                    if (e.key === 'Escape') setEditingFieldId(null);
                  }}
                  style={{ width: 110, fontSize: 13, padding: '3px 7px', borderRadius: 6, border: '1px solid #7A9A66', background: '#1e1e1e', color: '#fff' }}
                />
                <button style={{ background: '#7A9A66', border: 'none', borderRadius: 5, color: '#000', fontWeight: 700, fontSize: 12, padding: '3px 8px', cursor: 'pointer' }}
                  onClick={() => { const n = fieldNameDraft.trim(); if (n && onRenameField) onRenameField(id, n); setEditingFieldId(null); }}>
                  ✓
                </button>
                <button style={{ background: 'none', border: 'none', color: '#888', fontSize: 13, cursor: 'pointer', padding: '3px 4px' }}
                  onClick={() => setEditingFieldId(null)}>×</button>
              </span>
            );
          }
          return (
            <button key={id}
              className={scope === id ? 'active' : ''}
              onClick={() => setScope(id)}
              onDoubleClick={() => { setFieldNameDraft(label); setEditingFieldId(id); }}
              title="Double-tap to rename"
            >
              {label} <span style={{ fontSize: 10, opacity: 0.45, marginLeft: 2 }}>✏️</span>
            </button>
          );
        })}
        <button onClick={() => setModal('add-field')} title="Add another field">+ Add field</button>
      </div>

      <nav className="tabs pepper">
        {[
          ['dashboard', 'Dashboard'],
          ['nursery', 'Nursery'],
          ['cycle', 'Crop Cycle'],
          ['programme', 'Spray Programme'],
          ['soil', 'Soil & Batches'],
          ['scout', 'Scouting'],
          ['spray', 'Spray & Fertigation'],
          ['library', '🌿 Spray Library'],
          ['inputs', 'Input Stock'],
          ['harvest', 'Harvest & Sales'],
          ['financials', '💰 Financials'],
          ['reminders', 'Reminders'],
        ].map(([id, label]) => (
          <button key={id} className={`tab${ptab === id ? ' active' : ''}`} onClick={() => setPtab(id)}>{label}</button>
        ))}
      </nav>

      {ptab === 'dashboard' && (
        <PepperDashboard
          scope={scope} fieldsScoped={fieldsScoped} totalPlants={totalPlants} totalKg={totalKg}
          revenue={revenue} totalCost={totalCost} inputCost={inputCost} setupCost={setupCost}
          structureCost={structureCost} structureInvested={structureInvested} otherRunning={otherRunning}
          expenses={expenses}
          margin={margin} avgPrice={avgPrice} latestScout={latestScout} pressureTone={pressureTone}
          scopePhi={scopePhi} soonestClear={soonestClear} scopeResistance={scopeResistance}
          harvestChart={harvestChart} pressureChart={pressureChart} harvestScoped={harvestScoped}
          datOf={datOf}
          onAddHarvest={() => setModal('harvest')}
        />
      )}

      {ptab === 'nursery' && (
        <NurseryTab
          batches={pepper.nurseryBatches || []}
          fields={fields}
          onAdd={() => setModal('nursery')}
          onEdit={(b) => setModal(`nursery:${b.id}`)}
          onDelete={onDeleteNurseryBatch}
          onTransplant={(b) => setModal(`transplant-nursery:${b.id}`)}
        />
      )}

      {ptab === 'cycle' && (
        <CropCycleTab
          fields={fieldsScoped} datOf={datOf}
          onEdit={(id) => setModal(`field:${id}`)}
          onNewBatch={(id) => setModal(`batch:${id}`)}
        />
      )}

      {ptab === 'programme' && (
        <SprayProgrammeTab
          field={activeField || fields[0]}
          reminders={reminders}
          onAddReminder={onAddReminder}
          onLogNow={(prefill) => { setSprayPrefill(prefill); setModal('spray'); }}
          showPepperRules
          onAddEvent={(ev) => {
            const fld = activeField || fields[0];
            onUpdateField(fld.id, { sprayProgramme: { events: [...((fld.sprayProgramme && fld.sprayProgramme.events) || []), ev] } });
          }}
          onAddPattern={(events) => {
            const fld = activeField || fields[0];
            onUpdateField(fld.id, { sprayProgramme: { events: [...((fld.sprayProgramme && fld.sprayProgramme.events) || []), ...events] } });
          }}
          onLoadTemplate={() => {
            const fld = activeField || fields[0];
            onUpdateField(fld.id, { sprayProgramme: { events: loadBellPepperTemplate() } });
          }}
          onUploadCsv={(events) => {
            const fld = activeField || fields[0];
            onUpdateField(fld.id, { sprayProgramme: { events: [...((fld.sprayProgramme && fld.sprayProgramme.events) || []), ...events] } });
          }}
          onDeleteEvent={(eventId) => {
            const fld = activeField || fields[0];
            onUpdateField(fld.id, { sprayProgramme: { events: ((fld.sprayProgramme && fld.sprayProgramme.events) || []).filter((e) => e.id !== eventId) } });
          }}
          onSendEventToTask={onSendEventToTask}
        />
      )}

      {ptab === 'soil' && (
        <SoilBatchesTab
          view={soilView} setView={setSoilView}
          scope={scope} fields={fields} fieldsScoped={fieldsScoped}
          manureReadings={manureReadings} soilReadings={soilReadings}
          batches={pepper.batches || []} harvests={harvests} scouting={scouting} sprays={sprays}
          onAddManure={() => setModal('manure')}
          onDeleteManure={onDeleteManureReading}
          onAddSoil={() => setModal('soil')}
          onDeleteSoil={onDeleteSoilReading}
          onDeleteBatch={onDeleteBatch}
        />
      )}

      {ptab === 'scout' && (
        <ScoutingTab rows={[...scoutScoped].reverse()} fieldName={fieldName} onAdd={() => setModal('scout')} />
      )}

      {ptab === 'spray' && (
        <SprayTab
          rows={[...sprayScoped].reverse()} fieldName={fieldName}
          scopePhi={scopePhi} scopeResistance={scopeResistance} onAdd={() => setModal('spray')}
        />
      )}

      {ptab === 'library' && (
        <SprayLibraryTab
          fields={fields}
          sprays={pepper.sprays || []}
          customProducts={pepper.customSprayProducts || []}
          onAddCustomProduct={onAddCustomProduct}
          onDeleteCustomProduct={onDeleteCustomProduct}
          onAddSpray={onAddSpray}
        />
      )}

      {ptab === 'harvest' && (
        <HarvestTab
          rows={[...harvestScoped].reverse()} fieldName={fieldName} totalKg={totalKg} revenue={revenue}
          onAdd={() => setModal('harvest')}
          onInvoice={(h) => onInvoiceHarvest(h, fieldName(h.fieldId))}
          onUpdateHarvest={onUpdateHarvest}
          onHarvestPayment={onHarvestPayment}
        />
      )}

      {ptab === 'inputs' && (
        <InputsTab
          inputs={pepper.inputs || []}
          onAdd={() => setModal('input')}
          onUpdate={onUpdateInput}
          onDelete={onDeleteInput}
        />
      )}

      {ptab === 'reminders' && (
        <RemindersTab
          reminders={reminders}
          scope="pepper"
          accent="green"
          autoItems={[
            ...pepperAuto,
            ...(pepper.inputs || [])
              .filter((i) => i.reorderAt != null && Number(i.quantity) <= Number(i.reorderAt))
              .map((i) => ({
                id: `input-${i.id}`,
                title: `Restock ${i.name} — ${num(i.quantity, 1)} ${i.unit} left`,
                dueDate: todayISO(),
                source: 'Input stock',
              })),
          ]}
          onAdd={() => setModal('reminder')}
          onToggle={onToggleReminder}
          onDelete={onDeleteReminder}
        />
      )}

      {ptab === 'financials' && (
        <CropsFinancialsErrorBoundary>
          <CropsFinancialsTab
            fields={fields}
            harvests={pepper.harvests || []}
            sprays={pepper.sprays || []}
            cropExpenses={pepper.cropExpenses || []}
            onAddExpense={() => setModal('crop-expense')}
            onDeleteExpense={onDeleteCropExpense}
            onUpdateField={onUpdateField}
          />
        </CropsFinancialsErrorBoundary>
      )}

      {modal === 'add-field' && (
        <AddFieldForm
          defaultName={`Field ${fields.length + 1}`}
          existingNames={fields.map((f) => f.name)}
          onClose={() => setModal(null)}
          onSave={(name) => { const id = onAddField(name); setScope(id); setModal(`field:${id}`); }}
        />
      )}
      {modal && modal.startsWith('field:') && fields.find((f) => f.id === modal.split(':')[1]) && (
        <FieldForm
          field={fields.find((f) => f.id === modal.split(':')[1])}
          onClose={() => setModal(null)}
          onSave={(patch) => { onUpdateField(modal.split(':')[1], patch); setModal(null); }}
          canDelete={fields.length > 1 && !fieldHasRecords(pepper, modal.split(':')[1])}
          deleteBlockedReason={fields.length <= 1 ? 'A farm needs at least one field.' : (fieldHasRecords(pepper, modal.split(':')[1]) ? 'This field has scouting, spray, harvest, soil or batch records, so it cannot be deleted.' : '')}
          onDelete={() => { const id = modal.split(':')[1]; if (scope === id) setScope('all'); onDeleteField(id); setModal(null); }}
        />
      )}
      {modal === 'scout' && (
        <ScoutForm fields={fields} defaultField={scope === 'all' ? fields[0].id : scope}
          onClose={() => setModal(null)} onSave={(e) => { onAddScouting(e); setModal(null); }} />
      )}
      {modal === 'spray' && (
        <SprayForm
          fields={fields}
          inputStock={pepper.inputs || []}
          defaultField={sprayPrefill?.fieldId || (scope === 'all' ? fields[0].id : scope)}
          prefill={sprayPrefill}
          onClose={() => { setModal(null); setSprayPrefill(null); }}
          onSave={(e) => { onAddSpray(e); setModal(null); setSprayPrefill(null); }}
        />
      )}
      {modal === 'harvest' && (
        <HarvestForm fields={fields} defaultField={scope === 'all' ? fields[0].id : scope}
          onClose={() => setModal(null)} onSave={(e) => { onAddHarvest(e); setModal(null); }} />
      )}
      {modal === 'reminder' && (
        <ReminderForm scope="pepper" onClose={() => setModal(null)} onSave={(e) => { onAddReminder(e); setModal(null); }} />
      )}
      {modal === 'input' && (
        <InputForm onClose={() => setModal(null)} onSave={(e) => { onAddInput(e); setModal(null); }} />
      )}
      {modal === 'crop-expense' && (
        <AddCropExpenseForm
          fields={fields}
          defaultField={scope === 'all' ? fields[0].id : scope}
          onClose={() => setModal(null)}
          onSave={(e) => { onAddCropExpense(e); setModal(null); }}
        />
      )}
      {modal === 'manure' && (
        <ManureReadingForm onClose={() => setModal(null)} onSave={(e) => { onAddManureReading(e); setModal(null); }} />
      )}
      {modal === 'soil' && (
        <SoilReadingForm fields={fields} defaultField={scope === 'all' ? fields[0].id : scope}
          onClose={() => setModal(null)} onSave={(e) => { onAddSoilReading(e); setModal(null); }} />
      )}
      {modal && modal.startsWith('batch:') && (
        <NewBatchForm
          field={fields.find((f) => f.id === modal.split(':')[1])}
          onClose={() => setModal(null)}
          onSave={(patch) => { onStartNewBatch(modal.split(':')[1], patch); setModal(null); }}
        />
      )}
      {(modal === 'nursery' || (typeof modal === 'string' && modal.startsWith('nursery:'))) && (
        <NurseryBatchForm
          entry={modal.startsWith('nursery:') ? (pepper.nurseryBatches || []).find((b) => b.id === modal.split(':')[1]) : null}
          onClose={() => setModal(null)}
          onSave={(e) => {
            if (modal.startsWith('nursery:')) onUpdateNurseryBatch(e.id, e);
            else onAddNurseryBatch(e);
            setModal(null);
          }}
        />
      )}
      {modal && modal.startsWith('transplant-nursery:') && (
        <TransplantNurseryForm
          batch={(pepper.nurseryBatches || []).find((b) => b.id === modal.split(':')[1])}
          fields={fields}
          onClose={() => setModal(null)}
          onSave={(fieldId, patch) => {
            onTransplantNurseryBatch(modal.split(':')[1], fieldId, patch);
            setModal(null);
          }}
        />
      )}
    </>
  );
}

/* ---------------- Pepper dashboard ---------------- */

function PepperDashboard({
  fieldsScoped, totalPlants, totalKg, revenue, totalCost, inputCost, setupCost,
  structureCost, structureInvested, otherRunning, expenses, scope,
  margin, avgPrice, latestScout, pressureTone, scopePhi, soonestClear, scopeResistance,
  harvestChart, pressureChart, harvestScoped, datOf, onAddHarvest,
}) {
  // Structures assigned to one field, so Field A and Field B compare fairly.
  const fieldCapex = (id) => {
    const rows = (expenses || []).filter((e) => e.capital && e.scope === 'pepper' && e.target === id);
    return {
      invested: rows.reduce((s, e) => s + (Number(e.amount) || 0), 0),
      charged: rows.reduce((s, e) => s + chargedToDate(e), 0),
    };
  };
  const alerts = [];
  scopePhi.forEach((w) => alerts.push({ tone: 'rust', text: `${w.field.name}: don't harvest for ${w.daysLeft} more day(s) — pre-harvest interval after ${w.product || 'last spray'} clears ${fmtDate(w.safe)}.` }));
  scopeResistance.forEach((w) => alerts.push({ tone: 'gold', text: `${w.field.name}: last two insecticides both used "${w.ai}". Rotate to a different active ingredient to slow resistance.` }));
  if (latestScout && latestScout.severity === 'High') {
    alerts.push({ tone: 'rust', text: `High pest pressure last logged (${latestScout.pest}) on ${fmtDate(latestScout.date)}. Act before it spreads — aphids/whitefly drive CMV.` });
  }

  return (
    <>
      {/* Quick harvest entry button */}
      {onAddHarvest && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
          <button
            onClick={onAddHarvest}
            style={{
              background: 'var(--gold)', color: '#111', border: 'none', borderRadius: 8,
              padding: '9px 20px', fontWeight: 700, fontSize: 14, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 7,
              boxShadow: '0 2px 8px rgba(0,0,0,.35)',
            }}
          >
            🌶 + Log Harvest
          </button>
        </div>
      )}

      <div className="grid grid-4">
        <StatCard title="Plant Stand" value={num(totalPlants)} tone="green" foot={scope === 'all' ? 'all fields' : 'in this field'} />
        <StatCard
          title="Pest Pressure"
          value={latestScout ? latestScout.severity : 'None yet'}
          tone={pressureTone}
          foot={latestScout ? `${latestScout.pest} · ${fmtDate(latestScout.date)}` : 'log a scouting round'}
        />
        <StatCard
          title="Harvest Hold"
          value={soonestClear != null ? `${soonestClear}d` : 'Clear'}
          tone={soonestClear != null ? 'rust' : 'green'}
          foot={soonestClear != null ? 'within pre-harvest interval' : 'safe to pick'}
        />
        <StatCard title="Harvested" value={`${num(totalKg, 1)} kg`} tone="gold" foot={`${harvestScoped.length} pick(s) logged`} />
      </div>

      <div className="grid grid-4" style={{ marginTop: 16 }}>
        <StatCard title="Revenue" value={`GH₵ ${num(revenue, 2)}`} tone="green" foot="from harvest sales" />
        <StatCard title="Cost" value={`GH₵ ${num(totalCost, 2)}`} tone="rust" foot={`inputs ${num(inputCost, 0)} + structures ${num(structureCost, 0)}`} />
        <StatCard title="Margin" value={`GH₵ ${num(margin, 2)}`} tone={margin >= 0 ? 'green' : 'rust'} foot={margin >= 0 ? 'in profit' : 'below break-even'} />
        <StatCard title="Avg Price" value={avgPrice != null ? `GH₵ ${num(avgPrice, 2)}` : '—'} foot="per kg sold" />
      </div>

      {/* Input cost per kg / per sack metrics */}
      {(() => {
        const totalKgAll = harvestScoped.reduce((s, h) => s + (Number(h.weightKg) || 0), 0);
        const totalSacks = harvestScoped.filter((h) => (h.unit || 'kg') === 'sack').reduce((s, h) => s + (Number(h.quantity) || 0), 0);
        const avgSackKg = totalSacks > 0
          ? harvestScoped.filter((h) => (h.unit || 'kg') === 'sack').reduce((s, h) => s + (Number(h.sackWeightKg) || 50) * (Number(h.quantity) || 0), 0) / totalSacks
          : 50;
        const costPerKg = totalKgAll > 0 ? inputCost / totalKgAll : null;
        const kgEquivFromSacks = totalSacks * avgSackKg;
        const totalKgEquiv = totalKgAll + kgEquivFromSacks;
        const costPerKgEquiv = totalKgEquiv > 0 ? inputCost / totalKgEquiv : null;
        const costPerSack = totalSacks > 0 ? inputCost / totalSacks : null;
        if (inputCost <= 0) return null;
        return (
          <div className="grid grid-4" style={{ marginTop: 16 }}>
            {costPerKg != null && <StatCard title="Input Cost / kg" value={`GH₵ ${num(costPerKg, 2)}`} tone="rust" foot="spray & input cost per kg sold" />}
            {costPerKgEquiv != null && totalSacks > 0 && <StatCard title="Input Cost / kg (all)" value={`GH₵ ${num(costPerKgEquiv, 2)}`} tone="rust" foot={`incl. sack weight (avg ${num(avgSackKg,0)} kg/sack)`} />}
            {costPerSack != null && <StatCard title="Input Cost / sack" value={`GH₵ ${num(costPerSack, 2)}`} tone="rust" foot={`${num(totalSacks, 0)} sack${totalSacks !== 1 ? 's' : ''} sold`} />}
          </div>
        );
      })()}

      {/* Payment mode breakdown — pepper */}
      {(() => {
        const pm = calcPayModeTotals(harvestScoped, (h) => harvestRev(h));
        return <PayModeBreakdown cash={pm.cash} momo={pm.momo} credit={pm.credit} />;
      })()}

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head"><h3>Alerts &amp; actions</h3></div>
        {alerts.length === 0 ? (
          <p className="empty" style={{ padding: '18px 0' }}>All clear — no active harvest holds, resistance nudges, or high-pressure flags in this view.</p>
        ) : (
          <div style={{ paddingBottom: 10 }}>
            {alerts.map((a, i) => (
              <div className="alert-row" key={i}>
                <span className={`tag ${a.tone}`}>{a.tone === 'rust' ? '!' : '•'}</span>
                <span>{a.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-2">
        <div className="panel">
          <div className="panel-head"><h3>Harvest (kg) &amp; revenue (GH₵)</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={harvestChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis yAxisId="left" tickLine={false} axisLine={false} />
                <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                <Bar yAxisId="left" dataKey="kg" name="Harvest (kg)" fill="#7A9A66" barSize={12} radius={[3, 3, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="revenue" name="Revenue (GH₵)" stroke="#D4A537" strokeWidth={2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><h3>Pest pressure trend</h3></div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={pressureChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: '#423827' }} />
                <YAxis domain={[0, 3]} ticks={[0, 1, 2, 3]} tickFormatter={(v) => ['–', 'Low', 'Med', 'High'][v]} tickLine={false} axisLine={false} width={44} />
                <Tooltip
                  contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }}
                  formatter={(v, n, p) => [['–', 'Low', 'Medium', 'High'][v], p.payload.pest]}
                />
                <Area type="monotone" dataKey="pressure" name="Pressure" fill="#C15F4122" stroke="#C15F41" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <p className="section-title">Field snapshot</p>
      {structureInvested > 0 && (
        <p className="stat-foot" style={{ marginTop: -6, marginBottom: 12 }}>
          Structures on {scope === 'all' ? 'these fields' : 'this field'}: <strong>GH₵ {num(structureInvested, 2)}</strong> invested,
          of which <strong>GH₵ {num(structureCost, 2)}</strong> is charged to the crop so far
          (the rest sits as remaining value). Running expenses booked here: GH₵ {num(otherRunning, 2)}.
        </p>
      )}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Field</th><th>Variety</th><th>DAT</th><th>Plants</th><th>Structures</th><th>Charged so far</th><th>Expected 1st harvest</th></tr>
          </thead>
          <tbody>
            {fieldsScoped.map((f) => {
              const dat = datOf(f);
              const firstHarvest = f.transplantDate && f.expectedHarvestDAT ? addDaysISO(f.transplantDate, f.expectedHarvestDAT) : null;
              return (
                <tr key={f.id}>
                  <td>{f.name}</td>
                  <td>{f.variety || '—'}</td>
                  <td className="mono">{dat != null ? dat : '—'}</td>
                  <td className="mono">{num(f.plantCount)}</td>
                  <td className="mono">{fieldCapex(f.id).invested ? `GH₵ ${num(fieldCapex(f.id).invested, 2)}` : '—'}</td>
                  <td className="mono">{fieldCapex(f.id).charged ? `GH₵ ${num(fieldCapex(f.id).charged, 2)}` : '—'}</td>
                  <td className="mono">{firstHarvest ? fmtDate(firstHarvest) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------------- Crop cycle ---------------- */

function CropCycleTab({ fields, datOf, onEdit, onNewBatch }) {
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Crop Cycle</h3>
      </div>
      <div className="field-card-grid">
        {fields.map((f) => {
          const dat = datOf(f);
          const week = dat != null ? Math.ceil((dat + 1) / 7) : null;
          const firstHarvest = f.transplantDate && f.expectedHarvestDAT ? addDaysISO(f.transplantDate, f.expectedHarvestDAT) : null;
          const toHarvest = firstHarvest ? daysBetween(todayISO(), firstHarvest) : null;
          return (
            <div className="panel" key={f.id} style={{ marginBottom: 0 }}>
              <div className="panel-head">
                <h3>{f.name}{f.currentBatchLabel ? <span className="tag gold" style={{ marginLeft: 8 }}>{f.currentBatchLabel}</span> : null}</h3>
                <span style={{ display: 'flex', gap: 8 }}>
                  <button className="btn" onClick={() => onEdit(f.id)}>Edit</button>
                  <button className="btn btn-green" onClick={() => onNewBatch(f.id)}>+ New Batch</button>
                </span>
              </div>
              <div style={{ padding: '4px 0 10px' }}>
                <div className="kv"><span className="k">Variety</span><span className="v">{f.variety || '—'}</span></div>
                <div className="kv"><span className="k">Transplanted</span><span className="v">{f.transplantDate ? fmtDate(f.transplantDate) : '—'}</span></div>
                <div className="kv"><span className="k">Days after transplant</span><span className="v">{dat != null ? `${dat} (Wk ${week})` : '—'}</span></div>
                <div className="kv"><span className="k">Plants in ground</span><span className="v">{num(f.plantCount)}</span></div>
                <div className="kv"><span className="k">Spacing</span><span className="v">{f.spacing || '—'}</span></div>
                <div className="kv"><span className="k">Expected 1st harvest</span><span className="v">{firstHarvest ? `${fmtDate(firstHarvest)}${toHarvest != null ? (toHarvest > 0 ? ` (${toHarvest}d)` : ' (due)') : ''}` : '—'}</span></div>
                <div className="kv"><span className="k">Setup cost</span><span className="v">{f.setupCost != null ? `GH₵ ${num(f.setupCost, 2)}` : '—'}</span></div>
                <div className="kv"><span className="k">Manure applied</span><span className="v">{f.manureAppliedDate ? fmtDate(f.manureAppliedDate) : '—'}</span></div>
                {f.notes && <div className="kv"><span className="k">Notes</span><span className="v" style={{ textAlign: 'right' }}>{f.notes}</span></div>}
              </div>
            </div>
          );
        })}
      </div>
      <p className="stat-foot" style={{ marginTop: 14 }}>
        Bell peppers usually reach first harvest around 60–90 days after transplant; the default is set to 70. Adjust per field once you see how your crop runs.
        Starting a <strong>New Batch</strong> archives the current planting to Soil &amp; Batches → Batch Performance and begins the next one.
      </p>
    </>
  );
}

/* ============================================================= */
/* =================== BELL PEPPER SPRAY PROGRAMME =============== */
/* ============================================================= */

/* Day offsets are relative to transplant (Day 0). Dates shown in the app are
   computed live from each field's own transplant date — this is the same
   14-week nutrition/pest/disease regimen, just not locked to one calendar. */
const PEPPER_PROGRAMME = [
  { day: 0, week: 1, title: 'Transplant Day — Imidacloprid Drench + Vital 05 + Algua', cat: 'transplant', time: '6am' },
  { day: 4, week: 1, title: 'Omex Starter + Algua + Vital 05 + OFA', cat: 'nutrition', time: '6am' },
  { day: 7, week: 1, title: 'Omex Starter + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 8, week: 2, title: 'Omex Starter + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 11, week: 2, title: 'Omex Starter + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 14, week: 2, title: 'Neem Oil (EVENING ONLY)', cat: 'neem', time: '5pm' },
  { day: 15, week: 3, title: 'Omex Starter + Vital 05 + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 18, week: 3, title: 'Konmidor (systemic insecticide)', cat: 'pesticide', time: '6am' },
  { day: 21, week: 3, title: 'CYDIM SUPER (preventive fungicide)', cat: 'fungicide', time: '6am' },
  { day: 22, week: 4, title: 'Urea Foliar + Omex Starter + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 25, week: 4, title: 'Emamectin Benzoate + CYDIM SUPER', cat: 'pesticide', time: '6am' },
  { day: 28, week: 4, title: 'Omex Starter + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 29, week: 5, title: 'Alt Sulfur (MORNING — check temp <30°C)', cat: 'fungicide', time: '6am' },
  { day: 32, week: 5, title: 'Omex Starter + Algua + OFA + Vital 05', cat: 'nutrition', time: '6am' },
  { day: 35, week: 5, title: 'Neem Oil (EVENING ONLY)', cat: 'neem', time: '5pm' },
  { day: 36, week: 6, title: 'FINAL UREA + Algua + OFA', cat: 'nutrition', time: '6am' },
  { day: 39, week: 6, title: 'Konmidor (2nd rotation)', cat: 'pesticide', time: '6am' },
  { day: 42, week: 6, title: 'SWITCH: Boom Boost begins + Algua + OFA', cat: 'transition', time: '6am' },
  { day: 43, week: 7, title: 'Boom Boost + CalMag + Algua + Vital 05 + BORON', cat: 'flowering', time: '6am' },
  { day: 46, week: 7, title: 'Emamectin + CYDIM SUPER + CalMag', cat: 'pesticide', time: '6am' },
  { day: 49, week: 7, title: 'Boom Boost + CalMag + Algua + Boron (2nd & final)', cat: 'flowering', time: '6am' },
  { day: 50, week: 8, title: 'Boom Boost + CalMag + Algua + OFA', cat: 'flowering', time: '6am' },
  { day: 53, week: 8, title: 'Neem Oil (EVENING ONLY)', cat: 'neem', time: '5pm' },
  { day: 56, week: 8, title: 'Boom Boost + CalMag + OFA', cat: 'flowering', time: '6am' },
  { day: 57, week: 9, title: 'Alt Sulfur (MORNING — check temp <30°C)', cat: 'fungicide', time: '6am' },
  { day: 60, week: 9, title: 'Boom Boost + CalMag 3ml + Vital 05 + Algua', cat: 'flowering', time: '6am' },
  { day: 63, week: 9, title: 'Konmidor + Boom Boost + CalMag 3ml', cat: 'pesticide', time: '6am' },
  { day: 64, week: 10, title: 'Boom Boost + Finisher Pro (BEGINS) + CalMag', cat: 'fruiting', time: '6am' },
  { day: 67, week: 10, title: 'Emamectin + CalMag + Algua', cat: 'pesticide', time: '6am' },
  { day: 70, week: 10, title: 'CYDIM SUPER + Finisher Pro + CalMag', cat: 'fungicide', time: '6am' },
  { day: 71, week: 11, title: 'Finisher Pro + CalMag + Algua + OFA', cat: 'fruiting', time: '6am' },
  { day: 74, week: 11, title: 'Neem Oil (EVENING ONLY)', cat: 'neem', time: '5pm' },
  { day: 77, week: 11, title: 'Alt Sulfur MORNING — 48hrs after Neem', cat: 'fungicide', time: '6am' },
  { day: 78, week: 12, title: 'Finisher Pro + CalMag + Vital 05 + Algua', cat: 'fruiting', time: '6am' },
  { day: 81, week: 12, title: 'Konmidor + Finisher Pro + CalMag (PHI 7d)', cat: 'pesticide', time: '6am' },
  { day: 84, week: 12, title: 'CYDIM SUPER + Finisher Pro + CalMag (PHI 7d)', cat: 'fungicide', time: '6am' },
  { day: 85, week: 13, title: 'Finisher Pro + CalMag 2ml + OFA', cat: 'fruiting', time: '6am' },
  { day: 88, week: 13, title: 'Emamectin IF needed (PHI 3d)', cat: 'pesticide', time: '6am' },
  { day: 91, week: 13, title: 'FINAL FOLIAR SPRAY — Finisher Pro + CalMag + OFA', cat: 'fruiting', time: '6am' },
  { day: 92, week: 14, title: 'OFA DRIP ONLY', cat: 'harvest', time: '6am' },
  { day: 95, week: 14, title: 'OFA DRIP ONLY — Monitor harvest readiness', cat: 'harvest', time: '6am' },
  { day: 98, week: 14, title: 'HARVEST — Inspect and begin picking', cat: 'harvest', time: '6am' },
];

const PEPPER_STAGES = [
  { weeks: [1, 2], label: 'Establishment' },
  { weeks: [3, 4, 5], label: 'Vegetative' },
  { weeks: [6], label: 'Pre-flower Transition' },
  { weeks: [7, 8, 9], label: 'Flowering' },
  { weeks: [10, 11, 12], label: 'Fruiting' },
  { weeks: [13, 14], label: 'Harvest Approach' },
];

function pepperStageForWeek(week) {
  return (PEPPER_STAGES.find((s) => s.weeks.includes(week)) || PEPPER_STAGES[0]).label;
}

const PEPPER_CAT_LABEL = {
  transplant: 'Transplant', nutrition: 'Nutrition', pesticide: 'Pesticide', fungicide: 'Fungicide',
  neem: 'Neem Oil (5pm)', transition: 'Transition', flowering: 'Flowering', fruiting: 'Fruiting', harvest: 'Harvest',
};

// What each category becomes in the Spray & Fertigation log's own Type field.
const PEPPER_CAT_SPRAY_TYPE = {
  transplant: 'Insecticide', nutrition: 'Foliar feed', pesticide: 'Insecticide', fungicide: 'Fungicide',
  neem: 'Insecticide', transition: 'Foliar feed', flowering: 'Foliar feed', fruiting: 'Foliar feed', harvest: 'Other',
};

const PEPPER_RATES = {
  transplant: 'Imidacloprid 70WG: 1g/1000L drip (ONE TIME ONLY) · Vital 05: 10ml/15L · Algua: 10ml/15L · OFA drip: 60ml/1000L',
  nutrition: 'Omex Starter: 4–5ml/15L · Algua: 10ml/15L · OFA: 10ml/15L · Urea (if applicable): 5g/15L dissolved first · OFA drip: 60ml/1000L',
  pesticide: 'Konmidor: 5ml/15L OR Emamectin: 5ml/15L · Algua: 10ml/15L · OFA: 10ml/15L · Rotate between the two every 2–3 weeks',
  fungicide: 'CYDIM SUPER: 25–30g/15L OR Alt Sulfur: 30–35g/15L (spray alone, temp <30°C) · Apply before rain as preventive',
  neem: 'Neem Oil: 25ml/15L + 2ml dish soap · SPRAY ALONE — mix with nothing · APPLY AFTER 5PM ONLY · Never on same day as Sulfur',
  transition: 'Omex Boom Boost: 5ml/15L · Algua: 10ml/15L · OFA: 10ml/15L · STOP Omex Starter from today',
  flowering: 'Boom Boost: 5ml/15L · CalMag: 2–3ml/15L (never stop once started) · Algua: 10ml/15L · Boron (Solubor): 1–2g/15L (Wk7 only)',
  fruiting: 'Finisher Pro: 5ml/15L · CalMag: 2–3ml/15L · Algua: 10ml/15L · OFA: 10ml/15L · Check PHI for any pesticides',
  harvest: 'OFA drip only: 30ml/1000L · NO foliar spray · Monitor fruit colour — harvest at 70–80% colour change · Early morning 5–8am',
};

/* ============================================================= */
/* =================== CUCUMBER PROGRAMME ======================= */
/* 10-week open-field hybrid cucumber programme (65–70 DAP).      */
/* Day offsets are from SOWING DATE (day 0 = day seeds go in).   */
/* ============================================================= */

const CUCUMBER_PROGRAMME = [
  // ── WEEK 1 — Soil prep & germination ──
  { day: 0,  week: 1, title: 'Sowing Day — Basal fertilizer (NPK 15-15-15) + Mulch beds', cat: 'nutrition', time: '7am' },
  { day: 2,  week: 1, title: 'First irrigation check — keep soil moist, check germination spots', cat: 'scouting', time: '7am' },
  { day: 5,  week: 1, title: 'Scout for damping-off; apply Metalaxyl+Mancozeb (Ridomil Gold) if soil wet', cat: 'fungicide', time: '7am' },

  // ── WEEK 2 — Establishment ──
  { day: 8,  week: 2, title: 'Seedling emergence check — thin to 1 plant/hole if double germination', cat: 'scouting', time: '7am' },
  { day: 10, week: 2, title: 'First foliar: Nitrogen boost — Urea 5g/15L + Seaweed extract (Algua) 10ml/15L', cat: 'nutrition', time: '6am' },
  { day: 12, week: 2, title: 'Neem Oil spray (EVENING) — aphid & whitefly prevention', cat: 'neem', time: '5pm' },
  { day: 14, week: 2, title: 'Preventive fungicide: Mancozeb 30g/15L — downy mildew & damping-off', cat: 'fungicide', time: '6am' },

  // ── WEEK 3 — Vegetative push ──
  { day: 17, week: 3, title: 'Begin vine training / trellising — tie main stem, remove side shoots below 4th node', cat: 'cultural', time: '8am' },
  { day: 18, week: 3, title: 'Top-dress: NPK 20-10-10 @ 50g/plant — vegetative push', cat: 'nutrition', time: '7am' },
  { day: 19, week: 3, title: 'Insecticide: Abamectin 1.8EC 5ml/15L — spider mites & thrips', cat: 'pesticide', time: '6am' },
  { day: 21, week: 3, title: 'Foliar: NPK 20-10-10 dissolved 20g/15L + Algua 10ml/15L', cat: 'nutrition', time: '6am' },

  // ── WEEK 4 — Vegetative / pre-flower ──
  { day: 24, week: 4, title: 'Fungicide rotation: Copper Hydroxide 35g/15L — alternaria & anthracnose', cat: 'fungicide', time: '6am' },
  { day: 25, week: 4, title: 'Vine training — continue tying, remove tendrils from main stem', cat: 'cultural', time: '8am' },
  { day: 26, week: 4, title: 'Foliar: Urea 5g/15L + Algua 10ml/15L + Boron 1g/15L (flower initiation)', cat: 'nutrition', time: '6am' },
  { day: 28, week: 4, title: 'Scout: check for powdery mildew on undersides of leaves', cat: 'scouting', time: '7am' },

  // ── WEEK 5 — Flower initiation ──
  { day: 31, week: 5, title: 'Switch fertilizer: NPK 12-24-12 @ 50g/plant (root-zone top-dress) — flower support', cat: 'nutrition', time: '7am' },
  { day: 32, week: 5, title: 'Neem Oil spray (EVENING) — repeat whitefly & mite buffer', cat: 'neem', time: '5pm' },
  { day: 33, week: 5, title: 'Insecticide: Lambda-cyhalothrin 2.5EC 5ml/15L — cucumber beetles & aphids', cat: 'pesticide', time: '6am' },
  { day: 35, week: 5, title: 'Fungicide: Metalaxyl+Mancozeb (Ridomil Gold) 30g/15L — prevent downy mildew before heavy flowering', cat: 'fungicide', time: '6am' },

  // ── WEEK 6 — Full flowering (⚠️ protect pollinators) ──
  { day: 38, week: 6, title: '⚠️ POLLINATOR WINDOW BEGINS — NO systemic insecticides until fruit set. Scout only.', cat: 'scouting', time: '7am' },
  { day: 39, week: 6, title: 'Foliar: Calcium Nitrate 15g/15L + Potassium Sulphate 10g/15L (prevent blossom issues)', cat: 'nutrition', time: '6am' },
  { day: 42, week: 6, title: 'Foliar: NPK 12-24-12 dissolved 20g/15L + Algua 10ml/15L — flower retention', cat: 'nutrition', time: '6am' },

  // ── WEEK 7 — Fruit set ──
  { day: 44, week: 7, title: 'Fruit set confirmed — resume insecticide: Abamectin 5ml/15L (mites, safe at fruit set)', cat: 'pesticide', time: '6am' },
  { day: 45, week: 7, title: 'Foliar: Potassium Sulphate 20g/15L — fruit swell support', cat: 'nutrition', time: '6am' },
  { day: 46, week: 7, title: 'Fungicide: Mancozeb 30g/15L — Anthracnose & powdery mildew prevention', cat: 'fungicide', time: '6am' },
  { day: 49, week: 7, title: 'Calcium foliar: Calcium Nitrate 15g/15L — prevent blossom end rot', cat: 'nutrition', time: '6am' },

  // ── WEEK 8 — Rapid fruit development ──
  { day: 51, week: 8, title: 'Top-dress: Potassium Sulphate 50g/plant (root zone) — fruit quality', cat: 'nutrition', time: '7am' },
  { day: 52, week: 8, title: 'Insecticide: Lambda-cyhalothrin 5ml/15L — beetles; rotate from Abamectin', cat: 'pesticide', time: '6am' },
  { day: 53, week: 8, title: 'Neem Oil spray (EVENING) — continue mite & whitefly suppression', cat: 'neem', time: '5pm' },
  { day: 55, week: 8, title: 'Fungicide: Copper Hydroxide 35g/15L — maintain fruit clean, prevent late blight', cat: 'fungicide', time: '6am' },
  { day: 56, week: 8, title: 'Scout for angular leaf spot, gummosis on stems — record severity', cat: 'scouting', time: '7am' },

  // ── WEEK 9 — First harvest window ──
  { day: 59, week: 9, title: '🥒 FIRST HARVEST CHECK — inspect oldest fruits (check Day 65 target). Harvest when 15–20cm, firm & dark green.', cat: 'harvest', time: '6am' },
  { day: 60, week: 9, title: 'Foliar: Potassium Sulphate 20g/15L + Calcium Nitrate 10g/15L — maintain fruit quality during harvest', cat: 'nutrition', time: '6am' },
  { day: 62, week: 9, title: 'Fungicide: Metalaxyl+Mancozeb 30g/15L (PHI 7d) — last preventive before peak harvest', cat: 'fungicide', time: '6am' },
  { day: 63, week: 9, title: 'Insecticide: Abamectin 5ml/15L (PHI 3d) — final pest control before continuous harvest', cat: 'pesticide', time: '6am' },

  // ── WEEK 10 — Peak harvest ──
  { day: 65, week: 10, title: '🥒 PEAK HARVEST BEGINS — pick every 2–3 days. Overripe fruits reduce vine productivity.', cat: 'harvest', time: '6am' },
  { day: 67, week: 10, title: 'Harvest & inspect — remove yellowing / diseased fruits. Keep vine clean.', cat: 'harvest', time: '6am' },
  { day: 70, week: 10, title: 'Final foliar: Potassium Sulphate 20g/15L — maintain sugar & crispness to end of crop', cat: 'nutrition', time: '6am' },
  { day: 72, week: 10, title: '🥒 Last scheduled harvest — assess crop continuation vs. replant decision', cat: 'harvest', time: '6am' },
];

const CUCUMBER_CAT_LABEL = {
  nutrition: 'Nutrition / Fertilizer', pesticide: 'Pesticide', fungicide: 'Fungicide',
  neem: 'Neem Oil (5pm)', cultural: 'Farm Practice', scouting: 'Scouting', harvest: 'Harvest',
};

const CUCUMBER_RATES = {
  nutrition: 'NPK 15-15-15 basal: 100–150g/plant preplant · NPK 20-10-10 veg: 50g/plant top-dress · NPK 12-24-12 flower: 50g/plant · Potassium Sulphate fruiting: 50g/plant root-zone or 20g/15L foliar · Calcium Nitrate foliar: 15g/15L · Urea foliar: 5g/15L · Algua: 10ml/15L',
  pesticide: 'Abamectin 1.8EC: 5ml/15L (mites & thrips, PHI 3d) · Lambda-cyhalothrin 2.5EC: 5ml/15L (beetles & aphids, PHI 7d) · Rotate these two on alternate applications',
  fungicide: 'Mancozeb 80WP: 30g/15L (preventive, weekly) · Metalaxyl+Mancozeb (Ridomil Gold 68WP): 30g/15L (downy mildew, PHI 7d) · Copper Hydroxide: 35g/15L (anthracnose, alternaria)',
  neem: 'Neem Oil: 25ml/15L + 2ml dish soap · SPRAY ALONE — EVENING ONLY (after 5pm) · Never on same day as fungicide · Every 10–14 days',
  cultural: 'Trellising: twine or bamboo poles at 1.5–2m · Tie main stem every 20–25cm · Remove all side shoots below the 4th node · 1 plant per hole, 60×90cm spacing recommended',
  scouting: 'Check undersides of leaves for whitefly, mites, thrips. Look for yellowing (N deficiency), water-soaked lesions (downy mildew), white powder (powdery mildew). Record pest pressure 1–5 scale.',
  harvest: 'Harvest at 15–20cm length, firm and dark green — do NOT wait for yellowing. Pick every 2–3 days. Harvest early morning (5–8am). Use clean sharp knife. Pack in shade.',
};

/** Converts the Cucumber 10-week template into the unified spray-programme
    event format, with the anchor date shifted to sowing day (day 0).
    Bakes dosage/rate text onto each event for self-contained records. */
function loadCucumberTemplate(sowingDate) {
  return CUCUMBER_PROGRAMME.map((ev) => ({
    id: newId(),
    dayOffset: ev.day,
    // If a sowing date is supplied, resolve to absolute dates so they show
    // without needing a separate anchor set on the field.
    date: sowingDate ? addDaysISO(sowingDate, ev.day) : null,
    title: ev.title,
    cat: ev.cat,
    rate: CUCUMBER_RATES[ev.cat] || null,
    phi: null,
    notes: `Week ${ev.week} · ${CUCUMBER_CAT_LABEL[ev.cat] || ev.cat}`,
    week: ev.week,
  }));
}

/* ============================================================= */
/* ================= UNIFIED SPRAY PROGRAMME ENGINE ============= */
/* Works identically whether the field is Bell Pepper or a custom */
/* crop farm — one stored events array, three ways to populate it */
/* (manual, repeating pattern, CSV) plus the Bell Pepper template. */
/* ============================================================= */

const SPRAY_CAT_TONE = {
  transplant: 'gold', nutrition: 'green', pesticide: 'rust', fungicide: 'gold',
  neem: 'green', transition: 'gold', flowering: 'gold', fruiting: 'rust', harvest: 'green',
};

/** Turns stored events (each carrying either a dayOffset from an anchor, or
    its own absolute date) into a chronologically sorted list with real
    dates resolved. Absolute-date events pass straight through, so manual
    and CSV entries never need an anchor at all. */
function materializeSprayEvents(events, anchorDate) {
  return (events || [])
    .map((ev) => ({
      ...ev,
      resolvedDate: (ev.dayOffset != null && anchorDate) ? addDaysISO(anchorDate, ev.dayOffset) : ev.date,
    }))
    .filter((ev) => ev.resolvedDate)
    .sort((a, b) => new Date(a.resolvedDate) - new Date(b.resolvedDate));
}

/** Repeating-pattern generator: "every N days, do X, repeated Y times." */
function generateSprayPattern({ startOffset, intervalDays, repeatCount, title, cat, rate, phi, notes }) {
  const events = [];
  for (let i = 0; i < repeatCount; i++) {
    events.push({
      id: newId(), dayOffset: Number(startOffset) + i * Number(intervalDays),
      title, cat: cat || 'other', rate: rate || null, phi: phi === '' || phi == null ? null : Number(phi),
      notes: notes || null,
    });
  }
  return events;
}

/** Converts the built-in Bell Pepper 14-week template into the unified
    event format, baking each event's dosage/rate text directly onto it —
    so the loaded events are fully self-contained, same as any manual or
    CSV entry, with no separate category-keyed lookup table required. */
function loadBellPepperTemplate() {
  return PEPPER_PROGRAMME.map((ev) => ({
    id: newId(), dayOffset: ev.day, title: ev.title, cat: ev.cat,
    rate: PEPPER_RATES[ev.cat] || null, phi: null, notes: null,
  }));
}

/** Parses an uploaded CSV into spray events. Expected columns (header row
    required, case-insensitive): day_offset OR date, title, category, rate,
    phi, notes. Exactly one of day_offset/date must be present per row. */
function parseSprayCsv(rows) {
  const errors = [];
  const events = [];
  rows.forEach((row, i) => {
    const get = (key) => {
      const k = Object.keys(row).find((rk) => rk.trim().toLowerCase() === key);
      return k ? String(row[k]).trim() : '';
    };
    const rowNum = i + 2; // header is row 1
    const dayOffsetRaw = get('day_offset') || get('dayoffset') || get('day');
    const dateRaw = get('date');
    const title = get('title') || get('event') || get('task');
    if (!title) { errors.push(`Row ${rowNum}: missing title`); return; }
    if (!dayOffsetRaw && !dateRaw) { errors.push(`Row ${rowNum}: needs either day_offset or date`); return; }
    let dayOffset = null, date = null;
    if (dayOffsetRaw) {
      const n = Number(dayOffsetRaw);
      if (Number.isNaN(n)) { errors.push(`Row ${rowNum}: day_offset "${dayOffsetRaw}" isn't a number`); return; }
      dayOffset = n;
    } else {
      if (Number.isNaN(new Date(dateRaw).getTime())) { errors.push(`Row ${rowNum}: date "${dateRaw}" isn't valid — use YYYY-MM-DD`); return; }
      date = dateRaw;
    }
    const phiRaw = get('phi');
    events.push({
      id: newId(), dayOffset, date, title,
      cat: get('category') || get('cat') || 'other',
      rate: get('rate') || get('dosage') || null,
      phi: phiRaw ? Number(phiRaw) : null,
      notes: get('notes') || null,
    });
  });
  return { events, errors };
}

function SprayProgrammeTab({
  field, reminders, onAddReminder, onLogNow, showPepperRules,
  onAddEvent, onAddPattern, onLoadTemplate, onUploadCsv, onDeleteEvent,
  onSendEventToTask,
}) {
  const { showToast, askConfirm } = useToastConfirm();
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState(null);
  const [modal, setModal] = useState(null); // 'event' | 'pattern' | 'cucumber-load' | null
  const [cucumberSowingDate, setCucumberSowingDate] = useState(todayISO());
  const fileRef = useRef(null);

  if (!field) {
    return <p className="empty" style={{ padding: '18px 0' }}>Add a field first to plan its spray programme.</p>;
  }

  const anchor = field.transplantDate || null;
  const rawEvents = (field.sprayProgramme && field.sprayProgramme.events) || [];
  const resolved = materializeSprayEvents(rawEvents, anchor).map((ev) => ({
    ...ev,
    daysLeft: daysBetween(todayISO(), ev.resolvedDate),
    week: ev.dayOffset != null ? Math.ceil((ev.dayOffset + 1) / 7) : null,
  }));

  const cats = [...new Set(resolved.map((e) => e.cat || 'other'))];
  const filtered = filter === 'all' ? resolved : resolved.filter((e) => (e.cat || 'other') === filter);
  const weeks = [...new Set(resolved.map((e) => e.week).filter((w) => w != null))];
  const undated = filtered.filter((e) => e.week == null);

  const counts = {};
  resolved.forEach((e) => { const c = e.cat || 'other'; counts[c] = (counts[c] || 0) + 1; });
  const topCats = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);

  function generateReminders() {
    if (!anchor) { showToast('Set a start/transplant date for this field first.', 'rust'); return; }
    const existingIds = new Set((reminders || []).map((r) => r.id));
    let added = 0;
    resolved.forEach((ev) => {
      if (ev.daysLeft < 0) return;
      const id = `prog-${field.id}-${ev.id}`;
      if (existingIds.has(id)) return;
      onAddReminder({
        id, title: `${field.name}: ${ev.title}`, dueDate: ev.resolvedDate,
        repeatDays: null, scope: 'pepper', notes: ev.rate || null, done: false,
      });
      added += 1;
    });
    showToast(added ? `Added ${added} reminder(s) for ${field.name}'s remaining programme.` : 'All upcoming events already have reminders.', added ? 'green' : 'default');
  }

  function handleCsvFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: (results) => {
        const { events, errors } = parseSprayCsv(results.data);
        if (events.length) onUploadCsv(events);
        if (errors.length) {
          showToast(`Imported ${events.length} event(s), skipped ${errors.length}: ${errors.slice(0, 2).join('; ')}${errors.length > 2 ? '…' : ''}`, events.length ? 'gold' : 'rust');
        } else {
          showToast(`Imported ${events.length} event(s) from CSV.`, 'green');
        }
      },
      error: () => showToast('Could not read that CSV file.', 'rust'),
    });
    e.target.value = '';
  }

  const renderEvent = (ev) => {
    const isOpen = openId === ev.id;
    const overdue = ev.daysLeft != null && ev.daysLeft < 0;
    return (
      <div className="panel" key={ev.id} style={{ marginBottom: 0, cursor: 'pointer' }} onClick={() => setOpenId(isOpen ? null : ev.id)}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <span className={`tag ${SPRAY_CAT_TONE[ev.cat] || ''}`} style={{ flexShrink: 0 }}>
            {PEPPER_CAT_LABEL[ev.cat] || ev.cat || 'Event'}
          </span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{ev.title}</div>
            <div className="stat-foot" style={{ margin: '3px 0 0' }}>
              {ev.week != null && `Week ${ev.week} · `}
              {ev.resolvedDate && fmtDate(ev.resolvedDate)}
              {ev.daysLeft != null && (
                overdue ? ` · ${Math.abs(ev.daysLeft)}d ago` : ev.daysLeft === 0 ? ' · today' : ` · in ${ev.daysLeft}d`
              )}
              {ev.phi != null && ` · PHI ${ev.phi}d`}
            </div>
            {isOpen && (
              <>
                <div className="stat-foot" style={{ marginTop: 8, padding: '8px 10px', background: 'var(--bg-alt)', borderRadius: 6, borderLeft: '3px solid var(--gold-dim)' }}>
                  {ev.rate || ev.notes || 'No rate/notes recorded for this event.'}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-green"
                    onClick={(e) => {
                      e.stopPropagation();
                      onLogNow({
                        fieldId: field.id, product: ev.title, rate: ev.rate || '',
                        type: PEPPER_CAT_SPRAY_TYPE[ev.cat] || 'Other',
                        notes: `From spray programme${ev.week != null ? ` — Week ${ev.week}` : ''}`,
                      });
                    }}
                  >
                    ⤓ Log this spray now
                  </button>
                  {onSendEventToTask && ev.resolvedDate && (
                    <button
                      className="btn"
                      style={{ background: 'rgba(122,154,102,0.18)', border: '1px solid #7A9A6655', color: '#7A9A66', fontWeight: 700 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSendEventToTask({
                          date: ev.resolvedDate,
                          fieldId: field.id,
                          fieldName: field.name,
                          title: ev.title,
                          cat: ev.cat,
                          rate: ev.rate || null,
                          week: ev.week,
                        });
                      }}
                    >
                      → Task List
                    </button>
                  )}
                  <button
                    className="link-btn rust"
                    onClick={async (e) => { e.stopPropagation(); if (await askConfirm('Remove this event from the programme?')) onDeleteEvent(ev.id); }}
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 6 }}>
        <h3 style={{ fontSize: 18 }}>{field.name} — Spray Programme</h3>
        <button className="btn btn-green" onClick={generateReminders}>⤓ Generate reminders</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 14 }}>
        {anchor
          ? <>Anchored to {fmtDate(anchor)} — day-offset events below are computed from this date.</>
          : <>No start/transplant date set for {field.name} yet — day-offset events will show once you set one; events with their own fixed date still work regardless.</>}
        {' '}This is a plan, not a log — record what you actually spray in <strong>Spray &amp; Fertigation</strong> as you go.
      </p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <button className="btn" onClick={() => setModal('event')}>+ Add event</button>
        <button className="btn" onClick={() => setModal('pattern')}>+ Repeating pattern</button>
        <button className="btn" onClick={() => fileRef.current && fileRef.current.click()}>⤒ Upload CSV</button>
        <button className="btn btn-gold" onClick={() => { onLoadTemplate(); showToast('Loaded the standard Bell Pepper 14-week programme.', 'green'); }}>
          Load Bell Pepper template
        </button>
        <button className="btn" style={{ background: 'rgba(122,154,102,0.18)', border: '1px solid #7A9A6655', color: '#7A9A66', fontWeight: 700 }}
          onClick={() => setModal('cucumber-load')}>
          🥒 Load Cucumber template
        </button>
        <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={handleCsvFile} />
      </div>

      {resolved.length === 0 ? (
        <p className="empty" style={{ padding: '18px 0' }}>
          No spray programme yet for {field.name} — add events by hand, generate a repeating pattern,
          upload a CSV, or load the Bell Pepper or Cucumber standard template as a starting point to edit from.
        </p>
      ) : (
        <>
          <div className="field-seg" style={{ marginBottom: 18 }}>
            <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All events</button>
            {cats.map((c) => (
              <button key={c} className={filter === c ? 'active' : ''} onClick={() => setFilter(c)}>{PEPPER_CAT_LABEL[c] || c}</button>
            ))}
          </div>

          {weeks.sort((a, b) => a - b).map((wk) => {
            const wkEvents = filtered.filter((e) => e.week === wk);
            if (!wkEvents.length) return null;
            return (
              <div key={wk} style={{ marginBottom: 16 }}>
                <div className="panel-head" style={{ marginBottom: 8 }}>
                  <h3 style={{ fontSize: 14 }}>Week {wk}{showPepperRules ? ` · ${pepperStageForWeek(wk)}` : ''}</h3>
                  <span className="stat-foot" style={{ margin: 0 }}>{wkEvents.length} event{wkEvents.length > 1 ? 's' : ''}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {wkEvents.map(renderEvent)}
                </div>
              </div>
            );
          })}

          {undated.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <p className="section-title" style={{ marginTop: 0 }}>Fixed-date events</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {undated.map(renderEvent)}
              </div>
            </div>
          )}

          <p className="section-title">Programme summary</p>
          <div className="grid grid-4">
            <StatCard title="Total Events" value={String(resolved.length)} tone="gold" />
            {topCats.map(([cat, n]) => (
              <StatCard key={cat} title={PEPPER_CAT_LABEL[cat] || cat} value={String(n)} tone={SPRAY_CAT_TONE[cat] || undefined} />
            ))}
          </div>

          {showPepperRules && (
            <div className="stale-banner" style={{ marginTop: 18 }}>
              ⚠ <span>
                Key rules: never mix Neem with Sulfur · stop Urea after Day 36 (the final Urea foliar) ·
                CalMag joins every spray from Day 42 onward · check temperature is under 30°C before any
                Alt Sulfur application.
              </span>
            </div>
          )}
        </>
      )}

      {modal === 'cucumber-load' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 900, display: 'flex', alignItems: 'flex-end' }}
          onClick={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
          <div style={{ background: '#1e1e1e', borderRadius: '18px 18px 0 0', padding: '28px 20px 36px', width: '100%', maxWidth: 480, margin: '0 auto', boxSizing: 'border-box' }}>
            <h3 style={{ margin: '0 0 4px', fontSize: 18, color: '#7A9A66' }}>🥒 Load Cucumber Template</h3>
            <p style={{ margin: '0 0 18px', fontSize: 13, color: '#aaa', lineHeight: 1.5 }}>
              Loads a <strong style={{ color: '#fff' }}>40-event, 10-week open-field cucumber programme</strong> covering fungicides, pesticides, fertilizers, vine training, pollinator windows, and harvest checks.
              Enter your sowing date and all task dates shift automatically.
            </p>

            {field.sprayProgramme?.events?.length > 0 && (
              <div style={{ background: 'rgba(212,165,55,0.12)', border: '1px solid rgba(212,165,55,0.35)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 13, color: '#D4A537' }}>
                ⚠️ <strong>{field.sprayProgramme.events.length} existing event{field.sprayProgramme.events.length !== 1 ? 's' : ''}</strong> on {field.name} will be kept — cucumber tasks are added on top. Remove them manually if you want a clean slate.
              </div>
            )}

            <label style={{ display: 'block', fontSize: 13, color: '#ccc', marginBottom: 6 }}>Sowing date</label>
            <input
              type="date"
              value={cucumberSowingDate}
              onChange={(e) => setCucumberSowingDate(e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 8, border: '1px solid rgba(122,154,102,0.5)', background: '#111', color: '#fff', fontSize: 15, marginBottom: 20 }}
            />

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="btn btn-gold"
                style={{ flex: 1, padding: '12px 0', fontSize: 15, fontWeight: 700 }}
                onClick={() => {
                  const events = loadCucumberTemplate(cucumberSowingDate);
                  onAddPattern(events);
                  setModal(null);
                  showToast(`Loaded 40 cucumber programme tasks from ${fmtDate(cucumberSowingDate)}.`, 'green');
                }}
              >
                Load 40 tasks
              </button>
              <button className="btn" style={{ padding: '12px 18px' }} onClick={() => setModal(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {modal === 'event' && (
        <SprayEventForm
          onClose={() => setModal(null)}
          onSave={(ev) => { onAddEvent(ev); setModal(null); }}
        />
      )}
      {modal === 'pattern' && (
        <SprayPatternForm
          onClose={() => setModal(null)}
          onSave={(events) => { onAddPattern(events); setModal(null); }}
        />
      )}
    </>
  );
}

function SprayEventForm({ onClose, onSave }) {
  const [f, setF] = useState({
    dateMode: 'offset', dayOffset: '', date: todayISO(),
    title: '', cat: 'other', rate: '', phi: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.title) return;
    if (f.dateMode === 'offset' && f.dayOffset === '') return;
    onSave({
      id: newId(),
      dayOffset: f.dateMode === 'offset' ? Number(f.dayOffset) : null,
      date: f.dateMode === 'date' ? f.date : null,
      title: f.title, cat: f.cat || 'other',
      rate: f.rate || null, phi: f.phi === '' ? null : Number(f.phi), notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add spray event" sub="One event in this field's programme." onClose={onClose}>
      <div className="form-grid">
        <Field label="Timing" span2>
          <select value={f.dateMode} onChange={set('dateMode')}>
            <option value="offset">Days from start/transplant date</option>
            <option value="date">Fixed calendar date</option>
          </select>
        </Field>
        {f.dateMode === 'offset'
          ? <Field label="Day offset"><input type="number" value={f.dayOffset} onChange={set('dayOffset')} placeholder="e.g. 14" /></Field>
          : <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>}
        <Field label="Title" span2><input value={f.title} onChange={set('title')} placeholder="e.g. Fungicide spray" /></Field>
        <Field label="Category"><input value={f.cat} onChange={set('cat')} placeholder="e.g. fungicide, nutrition" /></Field>
        <Field label="PHI (days)"><input type="number" value={f.phi} onChange={set('phi')} placeholder="pre-harvest interval" /></Field>
        <Field label="Rate / dosage" span2><input value={f.rate} onChange={set('rate')} placeholder="e.g. 30g/15L" /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Add event</button>
      </div>
    </Modal>
  );
}

function SprayPatternForm({ onClose, onSave }) {
  const [f, setF] = useState({
    startOffset: '0', intervalDays: '14', repeatCount: '3',
    title: '', cat: 'other', rate: '', phi: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const preview = (() => {
    const n = Number(f.repeatCount) || 0, start = Number(f.startOffset) || 0, interval = Number(f.intervalDays) || 0;
    const days = [];
    for (let i = 0; i < Math.min(n, 8); i++) days.push(start + i * interval);
    return days;
  })();
  function submit() {
    if (!f.title || f.repeatCount === '' || f.intervalDays === '') return;
    onSave(generateSprayPattern({
      startOffset: f.startOffset || 0, intervalDays: f.intervalDays, repeatCount: f.repeatCount,
      title: f.title, cat: f.cat || 'other', rate: f.rate, phi: f.phi, notes: f.notes,
    }));
  }
  return (
    <Modal
      title="Generate a repeating pattern"
      sub="E.g. 'every 14 days, spray fungicide, 5 times' — generates the individual dated events for you."
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Starts on day"><input type="number" value={f.startOffset} onChange={set('startOffset')} /></Field>
        <Field label="Repeat every (days)"><input type="number" value={f.intervalDays} onChange={set('intervalDays')} /></Field>
        <Field label="Number of repeats"><input type="number" value={f.repeatCount} onChange={set('repeatCount')} /></Field>
        <Field label="Category"><input value={f.cat} onChange={set('cat')} placeholder="e.g. fungicide" /></Field>
        <Field label="Title" span2><input value={f.title} onChange={set('title')} placeholder="e.g. Fungicide rotation" /></Field>
        <Field label="PHI (days)"><input type="number" value={f.phi} onChange={set('phi')} /></Field>
        <Field label="Rate / dosage" span2><input value={f.rate} onChange={set('rate')} placeholder="e.g. 30g/15L" /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {preview.length > 0 && (
        <p className="stat-foot">
          Will create events on day{preview.length > 1 ? 's' : ''}: {preview.join(', ')}{Number(f.repeatCount) > 8 ? '…' : ''}
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Generate {f.repeatCount || 0} event(s)</button>
      </div>
    </Modal>
  );
}


function FieldForm({ field, onClose, onSave, onDelete, canDelete, deleteBlockedReason }) {
  const [section, setSection] = useState('crop'); // 'crop' | 'soil'
  const [f, setF] = useState({
    name: field.name || '',
    variety: field.variety || '', transplantDate: field.transplantDate || '',
    plantCount: field.plantCount ?? '', spacing: field.spacing || '',
    expectedHarvestDAT: field.expectedHarvestDAT ?? 70, setupCost: field.setupCost ?? '', notes: field.notes || '',
    manureAppliedDate: field.manureAppliedDate || '',
    targetECMin: field.targetECMin ?? '', targetECMax: field.targetECMax ?? '',
    targetPHMin: field.targetPHMin ?? '', targetPHMax: field.targetPHMax ?? '',
    targetNMin: field.targetNMin ?? '', targetNMax: field.targetNMax ?? '',
    targetPMin: field.targetPMin ?? '', targetPMax: field.targetPMax ?? '',
    targetKMin: field.targetKMin ?? '', targetKMax: field.targetKMax ?? '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const num2 = (v) => (v === '' ? null : Number(v));
  function submit() {
    onSave({
      name: (f.name || '').trim() || field.name,
      variety: f.variety || '', transplantDate: f.transplantDate || '',
      plantCount: f.plantCount === '' ? null : Number(f.plantCount),
      spacing: f.spacing || '',
      expectedHarvestDAT: f.expectedHarvestDAT === '' ? null : Number(f.expectedHarvestDAT),
      setupCost: f.setupCost === '' ? null : Number(f.setupCost),
      notes: f.notes || '',
      manureAppliedDate: f.manureAppliedDate || null,
      targetECMin: num2(f.targetECMin), targetECMax: num2(f.targetECMax),
      targetPHMin: num2(f.targetPHMin), targetPHMax: num2(f.targetPHMax),
      targetNMin: num2(f.targetNMin), targetNMax: num2(f.targetNMax),
      targetPMin: num2(f.targetPMin), targetPMax: num2(f.targetPMax),
      targetKMin: num2(f.targetKMin), targetKMax: num2(f.targetKMax),
    });
  }
  return (
    <Modal title={`Edit ${field.name}`} sub="Crop cycle details and soil targets for this field." onClose={onClose}>
      <div className="kind-toggle">
        <button className={section === 'crop' ? 'active' : ''} onClick={() => setSection('crop')}>Crop cycle</button>
        <button className={section === 'soil' ? 'active' : ''} onClick={() => setSection('soil')}>Soil targets</button>
      </div>

      {section === 'crop' ? (
        <div className="form-grid">
          <Field label="Field name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Field C, North plot" /></Field>
          <Field label="Variety"><input value={f.variety} onChange={set('variety')} placeholder="e.g. California Wonder" /></Field>
          <Field label="Transplant date"><input type="date" value={f.transplantDate} onChange={set('transplantDate')} /></Field>
          <Field label="Plants in ground"><input type="number" value={f.plantCount} onChange={set('plantCount')} /></Field>
          <Field label="Spacing"><input value={f.spacing} onChange={set('spacing')} placeholder="e.g. 45cm × 60cm" /></Field>
          <Field label="Expected 1st harvest (DAT)"><input type="number" value={f.expectedHarvestDAT} onChange={set('expectedHarvestDAT')} /></Field>
          <Field label="Setup cost (GH₵)"><input type="number" step="0.01" value={f.setupCost} onChange={set('setupCost')} placeholder="seedlings, land prep, drip, labour" /></Field>
          <Field label="Manure applied date"><input type="date" value={f.manureAppliedDate} onChange={set('manureAppliedDate')} /></Field>
          <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
        </div>
      ) : (
        <>
          <p className="stat-foot" style={{ marginTop: 0 }}>
            What Soil &amp; Batches checks readings against for this field. Defaults come from typical
            bell pepper ranges — adjust to whatever your agronomy calls for.
          </p>
          <div className="form-grid">
            <Field label="EC min (µs/cm)"><input type="number" value={f.targetECMin} onChange={set('targetECMin')} /></Field>
            <Field label="EC max (µs/cm)"><input type="number" value={f.targetECMax} onChange={set('targetECMax')} /></Field>
            <Field label="pH min"><input type="number" step="0.1" value={f.targetPHMin} onChange={set('targetPHMin')} /></Field>
            <Field label="pH max"><input type="number" step="0.1" value={f.targetPHMax} onChange={set('targetPHMax')} /></Field>
            <Field label="Nitrogen min (mg/kg)"><input type="number" value={f.targetNMin} onChange={set('targetNMin')} /></Field>
            <Field label="Nitrogen max (mg/kg)"><input type="number" value={f.targetNMax} onChange={set('targetNMax')} /></Field>
            <Field label="Phosphorus min (mg/kg)"><input type="number" value={f.targetPMin} onChange={set('targetPMin')} /></Field>
            <Field label="Phosphorus max (mg/kg)"><input type="number" value={f.targetPMax} onChange={set('targetPMax')} /></Field>
            <Field label="Potassium min (mg/kg)"><input type="number" value={f.targetKMin} onChange={set('targetKMin')} /></Field>
            <Field label="Potassium max (mg/kg)"><input type="number" value={f.targetKMax} onChange={set('targetKMax')} /></Field>
          </div>
        </>
      )}

      {onDelete && (
        <p className="stat-foot" style={{ marginTop: 12 }}>
          {canDelete
            ? <button className="btn" onClick={() => { if (window.confirm(`Delete ${field.name}? This cannot be undone.`)) onDelete(); }}>Delete this field</button>
            : deleteBlockedReason}
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save field</button>
      </div>
    </Modal>
  );
}

/** True when any record still points at this field, so deleting it would orphan data. */
function fieldHasRecords(pepper, fieldId) {
  const hit = (arr) => (arr || []).some((r) => r.fieldId === fieldId || r.transplantedToFieldId === fieldId);
  return hit(pepper.scouting) || hit(pepper.sprays) || hit(pepper.harvests) || hit(pepper.soilReadings)
    || hit(pepper.batches) || hit(pepper.nurseryBatches);
}

function AddFieldForm({ defaultName, existingNames, onClose, onSave }) {
  const [name, setName] = useState(defaultName);
  const clash = existingNames.some((n) => n.trim().toLowerCase() === name.trim().toLowerCase());
  return (
    <Modal title="Add field" sub="A new field gets its own crop cycle, spray programme, soil targets and records." onClose={onClose}>
      <div className="form-grid">
        <Field label="Field name" span2><input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
      </div>
      {clash && <p className="stat-foot">Another field already uses that name.</p>}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" disabled={!name.trim() || clash} onClick={() => onSave(name)}>Add field</button>
      </div>
    </Modal>
  );
}

/* ---------------- Scouting ---------------- */

function ScoutingTab({ rows, fieldName, onAdd }) {
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Scouting — Pest &amp; Disease</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Log scouting round</button>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Field</th><th>Pest / issue</th><th>Severity</th><th>% affected</th><th>Action taken</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td>{fieldName(r.fieldId)}</td>
                <td>{r.pest}</td>
                <td>
                  <span className={`tag ${r.severity === 'High' ? 'rust' : r.severity === 'Medium' ? 'gold' : 'green'}`}>{r.severity}</span>
                </td>
                <td className="mono">{r.pctAffected != null ? `${num(r.pctAffected)}%` : '—'}</td>
                <td>{r.action || '—'}</td>
                <td className="notes">{r.notes || ''}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="empty">No scouting logged yet — walk the rows and record what you see, even a clean check.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">Scout at least twice a week. Catching aphids and whitefly early is your best defence against CMV — the trend chart on the dashboard shows whether pressure is building.</p>
    </>
  );
}

function ScoutForm({ fields, defaultField, onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), fieldId: defaultField, pest: PEST_OPTIONS[0], severity: 'Low', pctAffected: '', action: '', notes: '' });
  const [photoDataUrl, setPhotoDataUrl] = useState(null);
  const [photoName, setPhotoName] = useState('');
  const fileRef = React.useRef(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function handlePhotoChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    setPhotoName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => setPhotoDataUrl(ev.target.result);
    reader.readAsDataURL(file);
  }

  function submit() {
    if (!f.date || !f.fieldId) return;
    onSave({
      id: newId(), date: f.date, fieldId: f.fieldId, pest: f.pest, severity: f.severity,
      pctAffected: f.pctAffected === '' ? null : Number(f.pctAffected),
      action: f.action || null, notes: f.notes || null,
      photo: photoDataUrl || null,
      photoName: photoName || null,
    });
  }
  return (
    <Modal title="Log scouting round" sub="What you saw walking the field today." onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>
        <Field label="Pest / issue">
          <select value={f.pest} onChange={set('pest')}>
            {PEST_OPTIONS.map((p) => <option key={p}>{p}</option>)}
          </select>
        </Field>
        <Field label="Severity">
          <select value={f.severity} onChange={set('severity')}>
            {SEVERITY.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="% plants affected"><input type="number" value={f.pctAffected} onChange={set('pctAffected')} /></Field>
        <Field label="Action taken"><input value={f.action} onChange={set('action')} placeholder="e.g. sprayed, rogued plants" /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
        <Field label="📷 Photo (optional)" span2>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={handlePhotoChange} />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => fileRef.current?.click()}>
              {photoDataUrl ? '📷 Change photo' : '📷 Attach photo'}
            </button>
            {photoName && <span style={{ fontSize: 12, color: 'var(--text3)' }}>{photoName}</span>}
          </div>
          {photoDataUrl && (
            <div style={{ marginTop: 8, position: 'relative', display: 'inline-block' }}>
              <img src={photoDataUrl} alt="Scouting photo" style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 6, border: '1px solid var(--border)' }} />
              <button type="button" onClick={() => { setPhotoDataUrl(null); setPhotoName(''); }}
                style={{ position: 'absolute', top: 4, right: 4, background: 'rgba(0,0,0,0.6)', color: '#fff', border: 'none', borderRadius: 4, padding: '2px 7px', cursor: 'pointer', fontSize: 12 }}>✕</button>
            </div>
          )}
        </Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// SPRAY LIBRARY MODULE
// Injected before SprayTab function in App.jsx
// ═══════════════════════════════════════════════════════════════════════════

// ── Built-in West African / Ghanaian product library (read-only) ────────────
const BUILTIN_SPRAY_LIBRARY = [
  // ── Gilbert's 13 products ──────────────────────────────────────────────
  { id: 'sl_emacare', name: 'Emacare Plus', activeIngredient: 'Emamectin Benzoate 1.9% EC', irac: '6', iracClass: 'Avermectin', moa: 'Glutamate-gated Cl⁻ channel activator', mobility: 'Translaminar', pests: ['thrips','leafminers','armyworms','caterpillars','bollworms'], phi: 3, reentry: 12, whoClass: 'IV', resistanceRisk: 'Medium', rateML: 10, notes: 'Excellent for thrips under net house. Rotate with IRAC 5 or 4A.' },
  { id: 'sl_klopar', name: 'Klopar 24 SC', activeIngredient: 'Chlorpyrifos 24% SC', irac: '1B', iracClass: 'Organophosphate', moa: 'AChE inhibitor', mobility: 'Contact + Stomach', pests: ['aphids','whitefly','thrips','caterpillars','stem borers','soil pests'], phi: 14, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 20, notes: 'Broad spectrum. Resistance documented in whitefly — rotate frequently.' },
  { id: 'sl_abamet', name: 'Abamet', activeIngredient: 'Abamectin 1.8% EC', irac: '6', iracClass: 'Avermectin', moa: 'Glutamate-gated Cl⁻ channel activator', mobility: 'Translaminar', pests: ['spider mites','broad mites','thrips','leafminers','whitefly'], phi: 3, reentry: 12, whoClass: 'III', resistanceRisk: 'Medium', rateML: 10, notes: 'Rotate with IRAC 13 or 25 for mites.' },
  { id: 'sl_ataka', name: 'Ataka Super', activeIngredient: 'Cypermethrin + Chlorpyrifos', irac: '3A+1B', iracClass: 'Pyrethroid + Organophosphate', moa: 'Na⁺ channel disruptor + AChE inhibitor', mobility: 'Contact + Knockdown', pests: ['aphids','whitefly','caterpillars','thrips','beetles','armyworms'], phi: 14, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 20, notes: 'Fast knockdown. Use max once per season.' },
  { id: 'sl_spenoda', name: 'Spenoda', activeIngredient: 'Spinetoram (Spinosyn)', irac: '5', iracClass: 'Spinosyn', moa: 'nAChR allosteric activator', mobility: 'Contact + Ingestion', pests: ['thrips','leafminers','armyworms','caterpillars','fruit borers'], phi: 3, reentry: 4, whoClass: 'IV', resistanceRisk: 'Low-Medium', rateML: 10, notes: 'IPM-friendly. Low impact on beneficials.' },
  { id: 'sl_viper', name: 'Viper 46 EC', activeIngredient: 'Chlorpyrifos + Cypermethrin 46% EC', irac: '1B+3A', iracClass: 'Organophosphate + Pyrethroid', moa: 'AChE inhibitor + Na⁺ channel disruptor', mobility: 'Contact + Stomach', pests: ['aphids','caterpillars','whitefly','beetles','stem borers'], phi: 14, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 20, notes: 'Reserve for heavy pressure. Max 1x/season.' },
  { id: 'sl_away', name: 'Away', activeIngredient: 'Acetamiprid (Neonicotinoid)', irac: '4A', iracClass: 'Neonicotinoid', moa: 'nAChR agonist', mobility: 'Systemic', pests: ['whitefly','aphids','thrips','leafhoppers','mealybugs'], phi: 7, reentry: 12, whoClass: 'III', resistanceRisk: 'Medium-High', rateML: 10, notes: 'Systemic — good for pests in growing tips.' },
  { id: 'sl_agrotimal', name: 'Agrotimal', activeIngredient: 'Thiamethoxam (Neonicotinoid)', irac: '4A', iracClass: 'Neonicotinoid', moa: 'nAChR agonist', mobility: 'Systemic', pests: ['whitefly','aphids','thrips','leafhoppers','soil pests'], phi: 3, reentry: 8, whoClass: 'III', resistanceRisk: 'High', rateML: 10, notes: 'Cross-resistance with imidacloprid. Consider drench application.' },
  { id: 'sl_cydim', name: 'Cydim Super', activeIngredient: 'Cymoxanil + Dimethomorph', irac: 'FRAC 27+40', iracClass: 'Fungicide (Oomycide)', moa: 'Oomycete cell wall synthesis inhibitor', mobility: 'Systemic (fungicide)', pests: ['downy mildew','late blight','pythium'], phi: 3, reentry: 4, whoClass: 'III', resistanceRisk: 'N/A', rateML: 15, notes: '⚠️ FUNGICIDE — not an insecticide. Use in fungicide rotation only.' },
  { id: 'sl_sunpyrifos', name: 'Sunpyrifos', activeIngredient: 'Chlorpyrifos (generic)', irac: '1B', iracClass: 'Organophosphate', moa: 'AChE inhibitor', mobility: 'Contact + Stomach', pests: ['aphids','caterpillars','whitefly','soil pests','beetles'], phi: 14, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 20, notes: 'Same class as Klopar — do not use in same rotation slot.' },
  { id: 'sl_imida', name: 'Imida Super', activeIngredient: 'Imidacloprid (Neonicotinoid)', irac: '4A', iracClass: 'Neonicotinoid', moa: 'nAChR agonist', mobility: 'Systemic', pests: ['whitefly','aphids','thrips','leafhoppers','soil insects'], phi: 21, reentry: 12, whoClass: 'II', resistanceRisk: 'High', rateML: 10, notes: 'Longest PHI (21d) among your neonics — plan harvest timing carefully.' },
  { id: 'sl_emastar', name: 'Ema Star 112 EC', activeIngredient: 'Emamectin Benzoate 1.12% EC', irac: '6', iracClass: 'Avermectin', moa: 'Glutamate-gated Cl⁻ channel activator', mobility: 'Translaminar', pests: ['thrips','leafminers','armyworms','caterpillars','bollworms'], phi: 3, reentry: 12, whoClass: 'IV', resistanceRisk: 'Medium', rateML: 10, notes: 'Same IRAC 6 as Emacare Plus — do not use consecutively.' },
  { id: 'sl_priazox', name: 'Priazox Plus', activeIngredient: 'Fenpyroximate 6.24% + Hexythiazox 3.12% SC', irac: '21A+10A', iracClass: 'METI acaricide + Mite growth inhibitor', moa: 'Mitochondrial Complex I inhibitor + Chitin synthesis inhibitor', mobility: 'Contact + Translaminar', pests: ['spider mites','broad mites','rust mites'], phi: 7, reentry: 12, whoClass: 'III', resistanceRisk: 'Low-Medium', rateML: 10, notes: 'Hits all mite life stages (adult + egg + larva). Excellent when mite pressure peaks.' },

  // ── Broader West African / common products ─────────────────────────────
  { id: 'sl_lambda', name: 'Lambda-cyhalothrin', activeIngredient: 'Lambda-cyhalothrin 25g/L EC', irac: '3A', iracClass: 'Pyrethroid', moa: 'Na⁺ channel modulator', mobility: 'Contact + Knockdown', pests: ['aphids','whitefly','caterpillars','beetles','stink bugs'], phi: 7, reentry: 12, whoClass: 'II', resistanceRisk: 'High', rateML: 10, notes: 'Common pyrethroid. Fast knockdown. High resistance in many pests — rotate.' },
  { id: 'sl_cypermethrin', name: 'Cypermethrin 10 EC', activeIngredient: 'Cypermethrin 10% EC', irac: '3A', iracClass: 'Pyrethroid', moa: 'Na⁺ channel modulator', mobility: 'Contact', pests: ['aphids','caterpillars','beetles','whitefly'], phi: 7, reentry: 12, whoClass: 'II', resistanceRisk: 'High', rateML: 15, notes: 'Broad pyrethroid. Can worsen spider mite outbreaks — avoid during mite pressure.' },
  { id: 'sl_dimethoate', name: 'Dimethoate 40 EC', activeIngredient: 'Dimethoate 400g/L EC', irac: '1B', iracClass: 'Organophosphate', moa: 'AChE inhibitor', mobility: 'Systemic + Contact', pests: ['aphids','whitefly','thrips','mites','leafhoppers'], phi: 7, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 10, notes: 'Systemic OP. Phytotoxic on some crops at high temps — use with caution.' },
  { id: 'sl_profenofos', name: 'Profenofos 50 EC', activeIngredient: 'Profenofos 500g/L EC', irac: '1B', iracClass: 'Organophosphate', moa: 'AChE inhibitor', mobility: 'Contact + Stomach', pests: ['thrips','armyworms','caterpillars','aphids','mites'], phi: 7, reentry: 24, whoClass: 'II', resistanceRisk: 'High', rateML: 20, notes: 'Commonly used in Ghana for Spodoptera (armyworms). Rotate with non-OP.' },
  { id: 'sl_indoxacarb', name: 'Indoxacarb 15 SC', activeIngredient: 'Indoxacarb 150g/L SC', irac: '22A', iracClass: 'Oxadiazine', moa: 'Na⁺ channel blocker (voltage-dependent)', mobility: 'Contact + Ingestion', pests: ['caterpillars','armyworms','fruit borers','diamondback moth'], phi: 3, reentry: 12, whoClass: 'III', resistanceRisk: 'Low-Medium', rateML: 10, notes: 'Excellent for Lepidoptera (moths/butterflies). No cross-resistance with pyrethroids or OPs.' },
  { id: 'sl_chlorfenapyr', name: 'Chlorfenapyr 36 SC', activeIngredient: 'Chlorfenapyr 360g/L SC', irac: '13', iracClass: 'Pyrrole (uncoupler)', moa: 'Mitochondrial oxidative phosphorylation uncoupler', mobility: 'Translaminar', pests: ['spider mites','thrips','whitefly','armyworms','caterpillars','aphids'], phi: 7, reentry: 12, whoClass: 'III', resistanceRisk: 'Low', rateML: 15, notes: 'Broad spectrum — works on both insects AND mites. Unique MoA, no cross-resistance with OPs/pyrethroids/neonics.' },
  { id: 'sl_spiromesifen', name: 'Spiromesifen (Oberon)', activeIngredient: 'Spiromesifen 240 SC', irac: '23', iracClass: 'Tetronic acid derivative', moa: 'Acetyl-CoA carboxylase inhibitor (lipid biosynthesis)', mobility: 'Translaminar', pests: ['spider mites','whitefly','broad mites'], phi: 3, reentry: 4, whoClass: 'IV', resistanceRisk: 'Low', rateML: 10, notes: 'Very safe profile. Excellent for mite and whitefly resistance management.' },
  { id: 'sl_thiocyclam', name: 'Cartap / Thiocyclam', activeIngredient: 'Thiocyclam hydrogen oxalate', irac: '14', iracClass: 'Nereistoxin analogue', moa: 'nAChR channel blocker', mobility: 'Systemic + Contact', pests: ['caterpillars','stem borers','rice bugs','thrips'], phi: 7, reentry: 12, whoClass: 'III', resistanceRisk: 'Low-Medium', rateML: 20, notes: 'Useful for stem borers. Different MoA from neonicotinoids despite targeting nAChR.' },
  { id: 'sl_bifenazate', name: 'Bifenazate (Floramite)', activeIngredient: 'Bifenazate 24% SC', irac: '25', iracClass: 'Carbazate', moa: 'Mitochondrial electron transport inhibitor (Complex III)', mobility: 'Contact', pests: ['spider mites','broad mites'], phi: 3, reentry: 4, whoClass: 'IV', resistanceRisk: 'Low', rateML: 10, notes: 'Mite-specific. Excellent rotation partner with IRAC 6 (Abamectin/Avermectins).' },
  { id: 'sl_mancozeb', name: 'Mancozeb 80 WP', activeIngredient: 'Mancozeb 800g/kg WP', irac: 'FRAC M3', iracClass: 'Fungicide (multi-site)', moa: 'Multi-site contact fungicide', mobility: 'Contact (fungicide)', pests: ['early blight','late blight','cercospora','downy mildew','anthracnose'], phi: 7, reentry: 24, whoClass: 'III', resistanceRisk: 'Very Low', rateML: 25, notes: 'FUNGICIDE. Broad spectrum protectant. Weekly preventive spray. No resistance risk (multi-site).' },
  { id: 'sl_metalaxyl', name: 'Metalaxyl + Mancozeb', activeIngredient: 'Metalaxyl 8% + Mancozeb 64% WP', irac: 'FRAC 4+M3', iracClass: 'Fungicide (systemic + multi-site)', moa: 'RNA polymerase inhibitor + multi-site contact', mobility: 'Systemic (fungicide)', pests: ['late blight','downy mildew','pythium','phytophthora'], phi: 7, reentry: 4, whoClass: 'III', resistanceRisk: 'Medium', rateML: 25, notes: 'FUNGICIDE. Systemic + protectant. Metalaxyl resistance documented — rotate with FRAC 40 (Cydim).' },
];

// ── Pest master list (for pest-to-product lookup) ──────────────────────────
const SPRAY_PEST_LIST = [
  'aphids','whitefly','thrips','spider mites','broad mites','rust mites',
  'armyworms','caterpillars','leafminers','fruit borers','stem borers',
  'beetles','leafhoppers','mealybugs','soil pests','stink bugs',
  'downy mildew','late blight','early blight','cercospora','anthracnose','pythium',
];

// ── IRAC rotation score for a field ────────────────────────────────────────
function calcRotationScore(fieldSprays, allProducts) {
  const insect = fieldSprays.filter((s) => {
    const p = allProducts.find((x) => x.name === s.product);
    return p && p.irac && !p.irac.startsWith('FRAC');
  }).slice(-6); // last 6 insecticide sprays
  if (insect.length < 2) return { score: 'green', label: 'Good', detail: 'Not enough data yet' };
  const groups = insect.map((s) => {
    const p = allProducts.find((x) => x.name === s.product);
    return p ? p.irac : null;
  }).filter(Boolean);
  // Check consecutive repeats in last 3
  const last3 = groups.slice(-3);
  const uniqueLast3 = new Set(last3).size;
  const consecutivePairs = last3.filter((g, i) => i > 0 && g === last3[i - 1]).length;
  if (consecutivePairs >= 1) return { score: 'red', label: 'Poor — IRAC repeated consecutively', detail: `Same group used back-to-back in last 3 sprays` };
  if (uniqueLast3 < 2) return { score: 'amber', label: 'Moderate', detail: 'Limited rotation in last 3 sprays' };
  return { score: 'green', label: 'Good', detail: `${new Set(groups).size} different IRAC groups in last ${groups.length} sprays` };
}

// ── Built-in product edit modal ─────────────────────────────────────────────
function BuiltinProductEditModal({ product, defaultProduct, onClose, onSave }) {
  const [f, setF] = React.useState({
    rateML: String(product.rateML ?? ''),
    phi: String(product.phi ?? ''),
    reentry: String(product.reentry ?? ''),
    notes: product.notes || '',
    pests: (product.pests || []).join(', '),
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    onSave({
      rateML: f.rateML === '' ? defaultProduct.rateML : Number(f.rateML),
      phi: f.phi === '' ? defaultProduct.phi : Number(f.phi),
      reentry: f.reentry === '' ? defaultProduct.reentry : Number(f.reentry),
      notes: f.notes || defaultProduct.notes,
      pests: f.pests ? f.pests.split(',').map((s) => s.trim()).filter(Boolean) : defaultProduct.pests,
    });
  }
  return (
    <Modal title={`Edit: ${product.name}`} sub="Edits are saved locally to your device. Reset to default restores the original." onClose={onClose}>
      <div className="form-grid">
        <Field label={`Default rate (ml/L) — default: ${defaultProduct.rateML}`}>
          <input type="number" step="0.5" value={f.rateML} onChange={set('rateML')} placeholder={String(defaultProduct.rateML)} />
        </Field>
        <Field label={`PHI (days) — default: ${defaultProduct.phi}`}>
          <input type="number" step="1" value={f.phi} onChange={set('phi')} placeholder={String(defaultProduct.phi)} />
        </Field>
        <Field label={`Re-entry interval (hrs) — default: ${defaultProduct.reentry}`}>
          <input type="number" step="1" value={f.reentry} onChange={set('reentry')} placeholder={String(defaultProduct.reentry)} />
        </Field>
        <Field label="Target pests (comma-separated)" span2>
          <input value={f.pests} onChange={set('pests')} placeholder="e.g. aphids, whitefly, thrips" />
        </Field>
        <Field label="Notes / tips" span2>
          <textarea rows={3} value={f.notes} onChange={set('notes')} placeholder={defaultProduct.notes} />
        </Field>
      </div>
      <p style={{ fontSize: 11, color: 'var(--text3)', margin: '6px 0 10px' }}>
        ⚠ Only rate, PHI, re-entry, pests and notes can be edited. Product name, IRAC group and active ingredient are fixed.
      </p>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save edits</button>
      </div>
    </Modal>
  );
}

// ── Tank Calculator (Spray volume → ml per product) ─────────────────────────
function TankCalculatorView({ allProducts }) {
  const [tankL, setTankL] = React.useState('16');
  const [selectedProduct, setSelectedProduct] = React.useState('');
  const [customRate, setCustomRate] = React.useState('');

  const product = allProducts.find((p) => p.name === selectedProduct);
  const rateML = customRate !== '' ? Number(customRate) : (product?.rateML ?? null);
  const tankSize = Number(tankL) || 0;
  const totalML = rateML != null && tankSize > 0 ? rateML * tankSize : null;

  return (
    <div>
      <h3 style={{ fontSize: 15, marginBottom: 6 }}>🧪 Spray Tank Calculator</h3>
      <p style={{ fontSize: 12, color: 'var(--text-faint)', marginBottom: 14 }}>
        Enter your tank size and select a product to get the exact amount to mix.
      </p>
      <div className="panel" style={{ padding: 16, maxWidth: 460 }}>
        <div className="form-grid">
          <Field label="Tank size (litres)">
            <input type="number" step="1" min="1" value={tankL} onChange={(e) => setTankL(e.target.value)} placeholder="e.g. 16" />
          </Field>
          <Field label="Product">
            <select value={selectedProduct} onChange={(e) => { setSelectedProduct(e.target.value); setCustomRate(''); }}>
              <option value="">— choose from library —</option>
              {allProducts.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
          </Field>
          <Field label={`Rate (ml per litre)${product?.rateML != null ? ` — library: ${product.rateML} ml/L` : ''}`}>
            <input type="number" step="0.1" min="0"
              value={customRate !== '' ? customRate : (product?.rateML ?? '')}
              onChange={(e) => setCustomRate(e.target.value)}
              placeholder="ml per litre of water" />
          </Field>
        </div>

        {totalML != null ? (
          <div style={{ marginTop: 16, background: 'rgba(212,165,55,0.1)', border: '1px solid rgba(212,165,55,0.3)', borderRadius: 8, padding: '14px 18px' }}>
            <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 4 }}>
              {product?.name || 'Product'} · {rateML} ml/L · {tankSize} L tank
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#D4A537' }}>
              {num(totalML, 1)} ml
            </div>
            <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 4 }}>
              = {num(totalML / 1000, 3)} litres of product per full tank
            </div>
            {totalML >= 1000 && (
              <div style={{ fontSize: 12, color: '#e07070', marginTop: 6 }}>
                ⚠️ That's over 1 litre of product — double-check your rate.
              </div>
            )}
          </div>
        ) : (
          <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 12 }}>
            Select a product and enter tank size to calculate.
          </p>
        )}

        {product && (
          <div style={{ marginTop: 14, fontSize: 12, color: 'var(--text3)', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
            <strong style={{ color: 'var(--text2)' }}>{product.name}:</strong> {product.notes || 'No notes.'}<br />
            {product.phi != null && <span>PHI: {product.phi} days · </span>}
            {product.whoClass && <span>WHO class: {product.whoClass}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

// ── SprayLibraryTab component ───────────────────────────────────────────────
const BUILTIN_SPRAY_OVERRIDES_KEY = 'aifarms_builtin_spray_overrides';
function loadBuiltinOverrides() {
  try { return JSON.parse(localStorage.getItem(BUILTIN_SPRAY_OVERRIDES_KEY) || '{}'); } catch { return {}; }
}
function saveBuiltinOverrides(overrides) {
  try { localStorage.setItem(BUILTIN_SPRAY_OVERRIDES_KEY, JSON.stringify(overrides)); } catch {}
}

function SprayLibraryTab({ fields, sprays, customProducts, onAddCustomProduct, onDeleteCustomProduct, onAddSpray }) {
  const [view, setView] = React.useState('log'); // 'log' | 'library' | 'lookup' | 'stock' | 'tankCalc'
  const [showAddProductForm, setShowAddProductForm] = React.useState(false);
  const [showLogForm, setShowLogForm] = React.useState(false);
  const [lookupPest, setLookupPest] = React.useState('');
  const [librarySearch, setLibrarySearch] = React.useState('');
  const [selectedProduct, setSelectedProduct] = React.useState(null);
  const [editingBuiltin, setEditingBuiltin] = React.useState(null); // product id being edited
  const [builtinOverrides, setBuiltinOverrides] = React.useState(loadBuiltinOverrides);

  const allProducts = React.useMemo(() => [
    ...BUILTIN_SPRAY_LIBRARY.map((p) => builtinOverrides[p.id] ? { ...p, ...builtinOverrides[p.id], _edited: true } : p),
    ...(customProducts || []).map((p) => ({ ...p, _custom: true })),
  ], [customProducts, builtinOverrides]);

  const fieldName = (id) => (fields.find((f) => f.id === id) || {}).name || id;

  // ── Rotation scores per field ──────────────────────────────────────────
  const rotationScores = React.useMemo(() => {
    return fields.map((f) => {
      const fs = sprays.filter((s) => s.fieldId === f.id).sort((a, b) => a.date.localeCompare(b.date));
      return { field: f, ...calcRotationScore(fs, allProducts) };
    });
  }, [fields, sprays, allProducts]);

  // ── Rotation warning for a pending spray ──────────────────────────────
  function getRotationWarning(fieldId, iracGroup) {
    if (!iracGroup || iracGroup.startsWith('FRAC')) return null;
    const fs = sprays
      .filter((s) => s.fieldId === fieldId && s.iracGroup && !s.iracGroup.startsWith('FRAC'))
      .sort((a, b) => a.date.localeCompare(b.date));
    const last3 = fs.slice(-3).map((s) => s.iracGroup);
    if (last3.includes(iracGroup)) {
      const positions = last3.map((g, i) => g === iracGroup ? last3.length - i : null).filter(Boolean);
      return `⚠️ IRAC ${iracGroup} was used ${positions[0] === 1 ? 'last spray' : positions[0] + ' spray(s) ago'} on this field. Rotating reduces resistance risk.`;
    }
    return null;
  }

  // ── Pest lookup ────────────────────────────────────────────────────────
  const pestMatches = React.useMemo(() => {
    if (!lookupPest) return [];
    const q = lookupPest.toLowerCase();
    const matches = allProducts.filter((p) =>
      p.pests && p.pests.some((pest) => pest.toLowerCase().includes(q))
    );
    // Rotation-aware ranking: products not used in last 3 sprays of ANY field first
    const recentIracs = new Set(
      sprays.slice(-9).map((s) => s.iracGroup).filter(Boolean)
    );
    return [...matches].sort((a, b) => {
      const aRecent = recentIracs.has(a.irac) ? 1 : 0;
      const bRecent = recentIracs.has(b.irac) ? 1 : 0;
      return aRecent - bRecent;
    });
  }, [lookupPest, allProducts, sprays]);

  const filteredLibrary = React.useMemo(() => {
    if (!librarySearch) return allProducts;
    const q = librarySearch.toLowerCase();
    return allProducts.filter((p) =>
      p.name.toLowerCase().includes(q) ||
      p.activeIngredient.toLowerCase().includes(q) ||
      p.irac.toLowerCase().includes(q) ||
      (p.pests || []).some((pest) => pest.toLowerCase().includes(q))
    );
  }, [librarySearch, allProducts]);

  const scoreColor = { green: '#4caf50', amber: '#D4A537', red: '#ef5350' };
  const whoColor = { 'I': '#ef5350', 'II': '#ff9800', 'III': '#D4A537', 'IV': '#4caf50' };

  return (
    <div>
      {/* Sub-tab bar */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
        {[['log','📋 Spray Log'],['library','📚 Product Library'],['lookup','🔍 Pest Lookup'],['stock','📊 Rotation Scores'],['tankCalc','🧪 Tank Calculator']].map(([id, label]) => (
          <button key={id}
            className={`tab${view === id ? ' active' : ''}`}
            style={{ fontSize: 13, padding: '5px 12px' }}
            onClick={() => setView(id)}
          >{label}</button>
        ))}
      </div>

      {/* ── SPRAY LOG view ─────────────────────────────────────────────── */}
      {view === 'log' && (
        <div>
          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 16 }}>Spray Log</h3>
            <button className="btn btn-green" style={{ fontSize: 13 }} onClick={() => setShowLogForm(true)}>+ Log spray</button>
          </div>
          <div className="table-wrap">
            <table className="data" style={{ fontSize: 12 }}>
              <thead>
                <tr>
                  <th>Date</th><th>Field</th><th>Product</th><th>IRAC</th>
                  <th>Target pest</th><th>Dose (ml/L)</th><th>PHI (d)</th>
                  <th>Cost (GH₵)</th><th>Wind</th><th>Rain</th><th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {[...sprays].reverse().map((r) => {
                  const p = allProducts.find((x) => x.name === r.product);
                  const irac = r.iracGroup || p?.irac || '—';
                  return (
                    <tr key={r.id}>
                      <td className="mono">{fmtDate(r.date)}</td>
                      <td>{fieldName(r.fieldId)}</td>
                      <td style={{ fontWeight: 600 }}>{r.product || '—'}</td>
                      <td><span style={{ background: 'rgba(212,165,55,0.15)', color: '#D4A537', borderRadius: 4, padding: '1px 6px', fontSize: 11 }}>{irac}</span></td>
                      <td style={{ fontSize: 11 }}>{r.targetPest || '—'}</td>
                      <td className="mono">{r.doseMlPerL != null ? `${r.doseMlPerL} ml/L` : (r.rate || '—')}</td>
                      <td className="mono">{r.phiDays != null ? r.phiDays : '—'}</td>
                      <td className="mono">{r.cost != null ? `GH₵${num(r.cost,2)}` : '—'}</td>
                      <td style={{ fontSize: 11, color: 'var(--text3)' }}>{r.windCondition ? r.windCondition : (r.rainedWithin4h != null ? (r.rainedWithin4h ? '🌧️' : '') : '—')}</td>
                      <td style={{ fontSize: 11, color: r.rainCondition === 'Heavy rain — reapply' ? 'var(--rust)' : 'var(--text3)' }}>{r.rainCondition || '—'}</td>
                      <td className="notes" style={{ fontSize: 11 }}>{r.notes || ''}</td>
                    </tr>
                  );
                })}
                {sprays.length === 0 && <tr><td colSpan={11} className="empty">No sprays logged yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="stat-foot" style={{ marginTop: 10, fontSize: 11 }}>
            Total sprays: <strong>{sprays.length}</strong> ·
            Total cost: <strong>GH₵ {num(sprays.reduce((s, r) => s + (Number(r.cost) || 0), 0), 2)}</strong>
          </p>
        </div>
      )}

      {/* ── PRODUCT LIBRARY view ───────────────────────────────────────── */}
      {view === 'library' && (
        <div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              value={librarySearch}
              onChange={(e) => setLibrarySearch(e.target.value)}
              placeholder="Search product, AI, IRAC, or pest…"
              style={{ flex: 1, minWidth: 200, padding: '7px 12px', borderRadius: 7, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.06)', color: 'var(--text)', fontSize: 13 }}
            />
            <button className="btn btn-green" style={{ fontSize: 13 }} onClick={() => setShowAddProductForm(true)}>+ Add custom product</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredLibrary.map((p) => (
              <div key={p.id}
                style={{
                  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 9, padding: '12px 14px', cursor: 'pointer',
                  borderLeft: `3px solid ${p._custom ? '#D4A537' : 'rgba(255,255,255,0.15)'}`,
                }}
                onClick={() => setSelectedProduct(selectedProduct?.id === p.id ? null : p)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 6 }}>
                  <div>
                    <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>{p.name}</span>
                    {p._custom && <span style={{ marginLeft: 8, fontSize: 10, background: 'rgba(212,165,55,0.2)', color: '#D4A537', borderRadius: 4, padding: '1px 6px' }}>Custom</span>}
                    {p._edited && <span style={{ marginLeft: 8, fontSize: 10, background: 'rgba(100,160,255,0.2)', color: '#80aaff', borderRadius: 4, padding: '1px 6px' }}>Edited</span>}
                    <span style={{ display: 'block', fontSize: 12, color: 'var(--text-faint)', marginTop: 2 }}>{p.activeIngredient}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 11, background: 'rgba(212,165,55,0.15)', color: '#D4A537', borderRadius: 4, padding: '2px 8px' }}>IRAC {p.irac}</span>
                    <span style={{ fontSize: 11, background: `rgba(${p.whoClass==='II'?'255,152,0':'76,175,80'},0.15)`, color: whoColor[p.whoClass] || '#aaa', borderRadius: 4, padding: '2px 8px' }}>WHO {p.whoClass}</span>
                    <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.06)', color: '#aaa', borderRadius: 4, padding: '2px 8px' }}>PHI {p.phi}d</span>
                    <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.06)', color: '#aaa', borderRadius: 4, padding: '2px 8px' }}>{p.mobility}</span>
                  </div>
                </div>
                {selectedProduct?.id === p.id && (
                  <div style={{ marginTop: 12, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 10, fontSize: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div><strong>Mode of action:</strong> {p.moa}</div>
                    <div><strong>Class:</strong> {p.iracClass}</div>
                    <div><strong>Target pests:</strong> {(p.pests || []).join(', ')}</div>
                    <div><strong>Re-entry interval:</strong> {p.reentry} hrs</div>
                    <div><strong>Resistance risk:</strong> <span style={{ color: p.resistanceRisk === 'High' ? '#ef5350' : p.resistanceRisk === 'Low' ? '#4caf50' : '#D4A537' }}>{p.resistanceRisk}</span></div>
                    <div><strong>Default dose:</strong> {p.rateML} ml/L</div>
                    {p.notes && <div style={{ color: '#aaa', fontStyle: 'italic' }}>{p.notes}</div>}
                    <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                      <button className="btn btn-green" style={{ fontSize: 12 }} onClick={(e) => { e.stopPropagation(); setShowLogForm({ prefillProduct: p }); }}>Log spray with this product</button>
                      {!p._custom && (
                        <button className="btn" style={{ fontSize: 12, background: 'rgba(212,165,55,0.12)', color: '#D4A537', border: '1px solid rgba(212,165,55,0.3)' }}
                          onClick={(e) => { e.stopPropagation(); setEditingBuiltin(p.id); }}>✏ Edit</button>
                      )}
                      {!p._custom && p._edited && (
                        <button className="btn" style={{ fontSize: 12, background: 'rgba(100,100,100,0.15)', color: '#888', border: '1px solid rgba(255,255,255,0.1)' }}
                          onClick={(e) => { e.stopPropagation(); const o = { ...builtinOverrides }; delete o[p.id]; setBuiltinOverrides(o); saveBuiltinOverrides(o); }}>↩ Reset to default</button>
                      )}
                      {p._custom && <button className="btn" style={{ fontSize: 12, background: 'rgba(239,83,80,0.15)', color: '#ef5350', border: '1px solid rgba(239,83,80,0.3)' }} onClick={(e) => { e.stopPropagation(); onDeleteCustomProduct(p.id); setSelectedProduct(null); }}>Delete custom</button>}
                    </div>
                  </div>
                )}
              </div>
            ))}
            {filteredLibrary.length === 0 && <p className="empty">No products match "{librarySearch}".</p>}
          </div>
        </div>
      )}

      {/* ── PEST LOOKUP view ───────────────────────────────────────────── */}
      {view === 'lookup' && (
        <div>
          <h3 style={{ fontSize: 15, marginBottom: 10 }}>🔍 Pest-to-Product Lookup</h3>
          <p style={{ fontSize: 12, color: 'var(--text-faint)', marginBottom: 12 }}>
            Products are sorted by rotation priority — products from IRAC groups not recently used appear first.
          </p>
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              {SPRAY_PEST_LIST.map((pest) => (
                <button key={pest}
                  onClick={() => setLookupPest(pest)}
                  style={{
                    fontSize: 11, padding: '4px 10px', borderRadius: 20,
                    background: lookupPest === pest ? '#D4A537' : 'rgba(255,255,255,0.07)',
                    color: lookupPest === pest ? '#000' : 'var(--text)',
                    border: lookupPest === pest ? 'none' : '1px solid rgba(255,255,255,0.1)',
                    cursor: 'pointer',
                  }}
                >{pest}</button>
              ))}
            </div>
            <input
              value={lookupPest}
              onChange={(e) => setLookupPest(e.target.value)}
              placeholder="Or type a pest name…"
              style={{ width: '100%', padding: '7px 12px', borderRadius: 7, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.06)', color: 'var(--text)', fontSize: 13, boxSizing: 'border-box' }}
            />
          </div>
          {lookupPest && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {pestMatches.length === 0 && <p className="empty">No products found for "{lookupPest}"</p>}
              {pestMatches.map((p, i) => {
                const recentIracs = new Set(sprays.slice(-9).map((s) => s.iracGroup).filter(Boolean));
                const isRecent = recentIracs.has(p.irac);
                return (
                  <div key={p.id} style={{
                    background: 'rgba(255,255,255,0.04)', border: `1px solid ${isRecent ? 'rgba(239,83,80,0.3)' : 'rgba(76,175,80,0.3)'}`,
                    borderRadius: 9, padding: '10px 14px',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: 13 }}>{p.name}</span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {!isRecent && <span style={{ fontSize: 10, background: 'rgba(76,175,80,0.2)', color: '#4caf50', borderRadius: 4, padding: '2px 7px' }}>✓ Rotation-ready</span>}
                        {isRecent && <span style={{ fontSize: 10, background: 'rgba(239,83,80,0.15)', color: '#ef5350', borderRadius: 4, padding: '2px 7px' }}>⚠ Used recently</span>}
                        <span style={{ fontSize: 11, background: 'rgba(212,165,55,0.15)', color: '#D4A537', borderRadius: 4, padding: '2px 7px' }}>IRAC {p.irac}</span>
                        <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.06)', color: '#aaa', borderRadius: 4, padding: '2px 7px' }}>PHI {p.phi}d</span>
                      </div>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-faint)', marginTop: 4 }}>{p.activeIngredient} · {p.mobility}</div>
                    {p.notes && <div style={{ fontSize: 11, color: '#888', marginTop: 4, fontStyle: 'italic' }}>{p.notes}</div>}
                  </div>
                );
              })}
            </div>
          )}
          {!lookupPest && <p style={{ fontSize: 13, color: 'var(--text-faint)', textAlign: 'center', marginTop: 24 }}>Select a pest above or type to search.</p>}
        </div>
      )}

      {/* ── ROTATION SCORES view ───────────────────────────────────────── */}
      {view === 'stock' && (
        <div>
          <h3 style={{ fontSize: 15, marginBottom: 6 }}>📊 IRAC Rotation Scores</h3>
          <p style={{ fontSize: 12, color: 'var(--text-faint)', marginBottom: 14 }}>
            Based on last 6 insecticide sprays per field. Repeating the same IRAC group accelerates resistance.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {rotationScores.map(({ field, score, label, detail }) => (
              <div key={field.id} style={{
                background: 'rgba(255,255,255,0.04)', border: `1px solid ${scoreColor[score]}40`,
                borderLeft: `4px solid ${scoreColor[score]}`, borderRadius: 9, padding: '12px 16px',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{field.name}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: scoreColor[score], background: `${scoreColor[score]}20`, borderRadius: 5, padding: '3px 10px' }}>{score === 'green' ? '✓ ' : score === 'amber' ? '⚠ ' : '✗ '}{label}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-faint)', marginTop: 4 }}>{detail}</div>
                {/* Last 3 sprays on this field */}
                {(() => {
                  const fs = sprays.filter((s) => s.fieldId === field.id).sort((a, b) => a.date.localeCompare(b.date)).slice(-3).reverse();
                  if (!fs.length) return <p style={{ fontSize: 11, color: '#666', marginTop: 6 }}>No sprays yet on this field.</p>;
                  return (
                    <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {fs.map((s, i) => {
                        const p = allProducts.find((x) => x.name === s.product);
                        const irac = s.iracGroup || p?.irac || '?';
                        return (
                          <span key={s.id} style={{ fontSize: 11, background: 'rgba(255,255,255,0.07)', borderRadius: 5, padding: '3px 8px', color: '#ccc' }}>
                            {i === 0 ? '🔵 ' : i === 1 ? '⚪ ' : '⚪ '}{s.product || 'Unknown'} <span style={{ color: '#D4A537' }}>IRAC {irac}</span> <span style={{ color: '#666' }}>({fmtDate(s.date)})</span>
                          </span>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>

          {/* Cost summary */}
          <div style={{ marginTop: 20, background: 'rgba(212,165,55,0.07)', border: '1px solid rgba(212,165,55,0.2)', borderRadius: 9, padding: '14px 16px' }}>
            <h4 style={{ fontSize: 13, color: '#D4A537', marginBottom: 10 }}>💰 Spray Cost Summary</h4>
            {fields.map((f) => {
              const fs = sprays.filter((s) => s.fieldId === f.id);
              const totalCost = fs.reduce((s, r) => s + (Number(r.cost) || 0), 0);
              const perSpray = fs.length ? totalCost / fs.length : 0;
              return (
                <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 6, marginBottom: 6 }}>
                  <span style={{ color: 'var(--text)' }}>{f.name}</span>
                  <span style={{ color: '#aaa' }}>{fs.length} sprays · <strong style={{ color: '#D4A537' }}>GH₵ {num(totalCost, 2)}</strong> total · <span style={{ color: '#888' }}>avg GH₵ {num(perSpray, 2)}/spray</span></span>
                </div>
              );
            })}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, paddingTop: 4 }}>
              <span style={{ fontWeight: 700, color: 'var(--text)' }}>All fields total</span>
              <span style={{ fontWeight: 700, color: '#D4A537' }}>GH₵ {num(sprays.reduce((s, r) => s + (Number(r.cost) || 0), 0), 2)}</span>
            </div>
          </div>
        </div>
      )}

      {/* ── TANK CALCULATOR view ─────────────────────────────────────────── */}
      {view === 'tankCalc' && (
        <TankCalculatorView allProducts={allProducts} />
      )}

      {/* ── Built-in product edit modal ───────────────────────────────── */}
      {editingBuiltin && (() => {
        const baseP = BUILTIN_SPRAY_LIBRARY.find((p) => p.id === editingBuiltin);
        const currentP = allProducts.find((p) => p.id === editingBuiltin);
        if (!baseP || !currentP) return null;
        return (
          <BuiltinProductEditModal
            product={currentP}
            defaultProduct={baseP}
            onClose={() => setEditingBuiltin(null)}
            onSave={(edits) => {
              const o = { ...builtinOverrides, [editingBuiltin]: edits };
              setBuiltinOverrides(o);
              saveBuiltinOverrides(o);
              setEditingBuiltin(null);
            }}
          />
        );
      })()}

      {/* ── Log spray form ─────────────────────────────────────────────── */}
      {showLogForm && (
        <SprayLibraryLogForm
          fields={fields}
          allProducts={allProducts}
          sprays={sprays}
          prefillProduct={typeof showLogForm === 'object' ? showLogForm.prefillProduct : null}
          getRotationWarning={getRotationWarning}
          onClose={() => setShowLogForm(false)}
          onSave={(entry) => { onAddSpray(entry); setShowLogForm(false); }}
        />
      )}

      {/* ── Add custom product form ────────────────────────────────────── */}
      {showAddProductForm && (
        <AddCustomProductForm
          onClose={() => setShowAddProductForm(false)}
          onSave={(p) => { onAddCustomProduct(p); setShowAddProductForm(false); }}
        />
      )}
    </div>
  );
}

// ── SprayLibraryLogForm ─────────────────────────────────────────────────────
function SprayLibraryLogForm({ fields, allProducts, sprays, prefillProduct, getRotationWarning, onClose, onSave }) {
  const [f, setF] = React.useState({
    date: todayISO(),
    fieldId: fields[0]?.id || '',
    product: prefillProduct?.name || '',
    iracGroup: prefillProduct?.irac || '',
    activeIngredient: prefillProduct?.activeIngredient || '',
    targetPest: '',
    doseMlPerL: prefillProduct?.rateML || '',
    quantityUsed: '',
    cost: '',
    phiDays: prefillProduct?.phi || '',
    rainedWithin4h: false,
    notes: '',
  });
  const set = (k) => (e) => setF((prev) => ({ ...prev, [k]: e.target.value }));

  // Auto-fill from product library when product changes
  function handleProductSelect(name) {
    const p = allProducts.find((x) => x.name === name);
    // Pre-fill dose with last used dose for this product
    const lastUsed = [...sprays].reverse().find((s) => s.product === name && s.doseMlPerL);
    setF((prev) => ({
      ...prev,
      product: name,
      iracGroup: p?.irac || prev.iracGroup,
      activeIngredient: p?.activeIngredient || prev.activeIngredient,
      phiDays: p?.phi || prev.phiDays,
      doseMlPerL: lastUsed?.doseMlPerL || p?.rateML || prev.doseMlPerL,
    }));
  }

  const rotationWarn = f.fieldId && f.iracGroup ? getRotationWarning(f.fieldId, f.iracGroup) : null;
  const safeDate = f.phiDays && f.date ? addDaysISO(f.date, Number(f.phiDays)) : null;

  function submit() {
    if (!f.date || !f.fieldId || !f.product) return;
    onSave({
      id: newId(),
      date: f.date,
      fieldId: f.fieldId,
      type: 'Insecticide',
      product: f.product,
      iracGroup: f.iracGroup || null,
      activeIngredient: f.activeIngredient || null,
      targetPest: f.targetPest || null,
      doseMlPerL: f.doseMlPerL === '' ? null : Number(f.doseMlPerL),
      rate: f.doseMlPerL ? `${f.doseMlPerL} ml/L` : null,
      quantityUsed: f.quantityUsed === '' ? null : Number(f.quantityUsed),
      cost: f.cost === '' ? null : Number(f.cost),
      phiDays: f.phiDays === '' ? null : Number(f.phiDays),
      rainedWithin4h: f.rainedWithin4h,
      notes: f.notes || null,
    });
  }

  return (
    <Modal title="Log spray — Spray Library" sub={safeDate ? `PHI clears ${fmtDate(safeDate)}.` : 'Fill in product details.'} onClose={onClose}>
      {rotationWarn && (
        <div style={{ background: 'rgba(255,152,0,0.12)', border: '1px solid rgba(255,152,0,0.3)', borderRadius: 7, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: '#ffb74d' }}>
          {rotationWarn}
        </div>
      )}
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>
        <Field label="Product" span2>
          <select value={f.product} onChange={(e) => handleProductSelect(e.target.value)} style={{ marginBottom: 4 }}>
            <option value="">— select from library —</option>
            {allProducts.map((p) => <option key={p.id} value={p.name}>{p.name}{p._custom ? ' ★' : ''}</option>)}
            <option value="__other__">Other (type below)</option>
          </select>
          {(f.product === '__other__' || !allProducts.find((p) => p.name === f.product)) && (
            <input value={f.product === '__other__' ? '' : f.product} onChange={(e) => setF((prev) => ({ ...prev, product: e.target.value }))} placeholder="Product name" />
          )}
        </Field>
        <Field label="IRAC Group"><input value={f.iracGroup} onChange={set('iracGroup')} placeholder="e.g. 4A" /></Field>
        <Field label="Active Ingredient"><input value={f.activeIngredient} onChange={set('activeIngredient')} placeholder="auto-filled from library" /></Field>
        <Field label="Target pest">
          <select value={f.targetPest} onChange={set('targetPest')}>
            <option value="">— select pest —</option>
            {SPRAY_PEST_LIST.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </Field>
        <Field label="Dose (ml/L)"><input type="number" step="0.1" value={f.doseMlPerL} onChange={set('doseMlPerL')} placeholder="pre-fills from last use" /></Field>
        <Field label="Qty used (ml)"><input type="number" step="1" value={f.quantityUsed} onChange={set('quantityUsed')} placeholder="total ml used" /></Field>
        <Field label="Cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} /></Field>
        <Field label="PHI (days)"><input type="number" value={f.phiDays} onChange={set('phiDays')} placeholder="from label" /></Field>
        <Field label="Rained within 4hrs?">
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
            <input type="checkbox" checked={f.rainedWithin4h} onChange={(e) => setF((prev) => ({ ...prev, rainedWithin4h: e.target.checked }))} />
            Yes — may need re-application
          </label>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="observations, conditions, etc." /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit} disabled={!f.product || !f.fieldId || !f.date}>Save</button>
      </div>
    </Modal>
  );
}

// ── AddCustomProductForm ────────────────────────────────────────────────────
function AddCustomProductForm({ onClose, onSave }) {
  const [f, setF] = React.useState({
    name: '', activeIngredient: '', irac: '', iracClass: '', moa: '',
    mobility: 'Contact', pests: '', phi: '', reentry: '', whoClass: 'III',
    resistanceRisk: 'Medium', rateML: '', notes: '',
  });
  const set = (k) => (e) => setF((prev) => ({ ...prev, [k]: e.target.value }));

  function submit() {
    if (!f.name || !f.activeIngredient || !f.irac) return;
    onSave({
      id: `custom_${Date.now()}`,
      name: f.name, activeIngredient: f.activeIngredient, irac: f.irac,
      iracClass: f.iracClass, moa: f.moa,
      mobility: f.mobility,
      pests: f.pests.split(',').map((p) => p.trim()).filter(Boolean),
      phi: f.phi === '' ? null : Number(f.phi),
      reentry: f.reentry === '' ? null : Number(f.reentry),
      whoClass: f.whoClass, resistanceRisk: f.resistanceRisk,
      rateML: f.rateML === '' ? null : Number(f.rateML),
      notes: f.notes,
      _custom: true,
    });
  }

  return (
    <Modal title="Add custom product" sub="Saved to your app — not to the built-in library." onClose={onClose}>
      <div className="form-grid">
        <Field label="Product name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Confidor 200 SL" /></Field>
        <Field label="Active ingredient" span2><input value={f.activeIngredient} onChange={set('activeIngredient')} placeholder="e.g. Imidacloprid 200g/L" /></Field>
        <Field label="IRAC group"><input value={f.irac} onChange={set('irac')} placeholder="e.g. 4A" /></Field>
        <Field label="IRAC class"><input value={f.iracClass} onChange={set('iracClass')} placeholder="e.g. Neonicotinoid" /></Field>
        <Field label="Mode of action" span2><input value={f.moa} onChange={set('moa')} placeholder="e.g. nAChR agonist" /></Field>
        <Field label="Mobility">
          <select value={f.mobility} onChange={set('mobility')}>
            {['Contact','Systemic','Translaminar','Contact + Stomach','Contact + Knockdown'].map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="WHO class">
          <select value={f.whoClass} onChange={set('whoClass')}>
            {['I','II','III','IV'].map((c) => <option key={c} value={c}>WHO {c}</option>)}
          </select>
        </Field>
        <Field label="PHI (days)"><input type="number" value={f.phi} onChange={set('phi')} /></Field>
        <Field label="Re-entry (hrs)"><input type="number" value={f.reentry} onChange={set('reentry')} /></Field>
        <Field label="Default dose (ml/L)"><input type="number" step="0.1" value={f.rateML} onChange={set('rateML')} /></Field>
        <Field label="Resistance risk">
          <select value={f.resistanceRisk} onChange={set('resistanceRisk')}>
            {['Low','Low-Medium','Medium','Medium-High','High','Very Low','N/A'].map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Target pests (comma-separated)" span2><input value={f.pests} onChange={set('pests')} placeholder="e.g. aphids, whitefly, thrips" /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit} disabled={!f.name || !f.activeIngredient || !f.irac}>Add product</button>
      </div>
    </Modal>
  );
}


/* ---------------- Spray & fertigation ---------------- */

function SprayTab({ rows, fieldName, scopePhi, scopeResistance, onAdd }) {
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Spray &amp; Fertigation</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Log spray / feed</button>
      </div>

      {scopePhi.map((w) => (
        <div className="stale-banner" key={`phi-${w.field.id}`} style={{ marginBottom: 10 }}>
          ⚠ <span><strong>{w.field.name}</strong> — hold harvest {w.daysLeft} more day(s). Pre-harvest interval clears {fmtDate(w.safe)}.</span>
        </div>
      ))}
      {scopeResistance.map((w) => (
        <div className="stale-banner" key={`res-${w.field.id}`} style={{ marginBottom: 10 }}>
          ⚠ <span><strong>{w.field.name}</strong> — last two insecticides both "{w.ai}". Rotate the active ingredient to slow resistance.</span>
        </div>
      ))}

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Field</th><th>Type</th><th>Product</th><th>Active ingredient</th><th>Rate</th><th>Cost (GH₵)</th><th>PHI (d)</th><th>Safe to harvest</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const safe = r.phiDays ? addDaysISO(r.date, r.phiDays) : null;
              const held = safe && daysBetween(todayISO(), safe) > 0;
              return (
                <tr key={r.id}>
                  <td className="mono">{fmtDate(r.date)}</td>
                  <td>{fieldName(r.fieldId)}</td>
                  <td>{r.type}</td>
                  <td>{r.product || '—'}</td>
                  <td>{r.activeIngredient || '—'}</td>
                  <td className="mono">{r.rate || '—'}</td>
                  <td className="mono">{r.cost != null ? num(r.cost, 2) : '—'}</td>
                  <td className="mono">{r.phiDays != null ? r.phiDays : '—'}</td>
                  <td className="mono">{safe ? <span className={held ? 'tag rust' : 'tag green'}>{fmtDate(safe)}</span> : '—'}</td>
                  <td className="notes">{r.notes || ''}</td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={10} className="empty">No sprays or feeds logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">Log the pre-harvest interval (PHI) from the product label — the app then blocks that field from "safe to harvest" until enough days have passed.</p>
    </>
  );
}

function SprayForm({ fields, inputStock = [], defaultField, prefill, onClose, onSave }) {
  const [f, setF] = useState({
    date: todayISO(), fieldId: defaultField, type: prefill?.type || 'Insecticide',
    product: prefill?.product || '', activeIngredient: '', rate: prefill?.rate || '',
    quantityUsed: '', cost: '', phiDays: '', notes: prefill?.notes || '',
    windCondition: '', rainCondition: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const safePreview = f.phiDays !== '' ? addDaysISO(f.date, f.phiDays) : null;

  // When a stock product is selected, auto-fill active ingredient if available
  function handleProductSelect(e) {
    const name = e.target.value;
    const matched = inputStock.find((i) => i.name === name);
    setF((prev) => ({
      ...prev,
      product: name,
      activeIngredient: matched?.activeIngredient || matched?.notes || prev.activeIngredient,
    }));
  }

  function submit() {
    if (!f.date || !f.fieldId) return;
    onSave({
      id: newId(), date: f.date, fieldId: f.fieldId, type: f.type,
      product: f.product || null, activeIngredient: f.activeIngredient || null, rate: f.rate || null,
      quantityUsed: f.quantityUsed === '' ? null : Number(f.quantityUsed),
      cost: f.cost === '' ? null : Number(f.cost),
      phiDays: f.phiDays === '' ? null : Number(f.phiDays), notes: f.notes || null,
      windCondition: f.windCondition || null,
      rainCondition: f.rainCondition || null,
    });
  }

  const stockNames = inputStock.map((i) => i.name).filter(Boolean);

  return (
    <Modal
      title={prefill ? 'Log spray — from programme' : 'Log spray / feed'}
      sub={prefill
        ? 'Pre-filled from the spray programme — check the rate and add cost before saving.'
        : (safePreview ? `Safe to harvest from ${fmtDate(safePreview)}.` : 'Set a PHI to auto-flag the harvest hold.')}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>
        <Field label="Type">
          <select value={f.type} onChange={set('type')}>
            {SPRAY_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Product">
          {stockNames.length > 0 ? (
            <select value={f.product} onChange={handleProductSelect}>
              <option value="">— choose from stock —</option>
              {stockNames.map((n) => <option key={n} value={n}>{n}</option>)}
              <option value="__other__">Other (type below)</option>
            </select>
          ) : null}
          {(f.product === '__other__' || stockNames.length === 0) && (
            <input
              value={f.product === '__other__' ? '' : f.product}
              onChange={(e) => setF({ ...f, product: e.target.value })}
              placeholder="e.g. Priazox Plus"
              style={{ marginTop: stockNames.length > 0 ? 6 : 0 }}
            />
          )}
          {stockNames.length > 0 && f.product && f.product !== '__other__' && (() => {
            const inp = inputStock.find((i) => i.name === f.product);
            if (!inp) return null;
            const qty = Number(inp.quantityOnHand) || 0;
            return (
              <span style={{ fontSize: 12, color: qty < 50 ? 'var(--rust)' : 'var(--text-faint)', marginTop: 4, display: 'block' }}>
                Stock: {qty} {inp.unit || 'ml'} remaining
              </span>
            );
          })()}
        </Field>
        <Field label="Active ingredient"><input value={f.activeIngredient} onChange={set('activeIngredient')} placeholder="e.g. Imidacloprid" /></Field>
        <Field label="Rate"><input value={f.rate} onChange={set('rate')} placeholder="e.g. 5ml / 15L" /></Field>
        <Field label="Qty used (ml/g)"><input type="number" step="0.01" value={f.quantityUsed} onChange={set('quantityUsed')} placeholder="deducts from input stock" /></Field>
        <Field label="Cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} /></Field>
        <Field label="Pre-harvest interval (days)"><input type="number" value={f.phiDays} onChange={set('phiDays')} placeholder="from label" /></Field>
        <Field label="🌬 Wind conditions">
          <select value={f.windCondition} onChange={set('windCondition')}>
            <option value="">— not recorded —</option>
            <option value="Calm">Calm (ideal)</option>
            <option value="Light breeze">Light breeze (&lt;10 km/h)</option>
            <option value="Moderate wind">Moderate wind (10–20 km/h)</option>
            <option value="Strong wind">Strong wind (&gt;20 km/h, avoid spray)</option>
          </select>
        </Field>
        <Field label="🌧 Rain within 4h?">
          <select value={f.rainCondition} onChange={set('rainCondition')}>
            <option value="">— not recorded —</option>
            <option value="No rain">No rain</option>
            <option value="Light drizzle after">Light drizzle after spray</option>
            <option value="Heavy rain — reapply">Heavy rain — reapply needed</option>
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

/* ---------------- Harvest & sales ---------------- */

// Derive the 4-category payment status for a harvest row
function harvestPayCat(r) {
  const status = r.paymentStatus || 'paid';
  const owed = calcOwed(r, harvestRev(r));
  const hasPart = status === 'credit' && owed > 0 && (r.payments || []).length > 0;
  if (status === 'paid' && (r.payments || []).length === 0) return 'cash';
  if (status === 'paid' && (r.payments || []).length > 0) return 'settled';
  if (hasPart) return 'partial';
  return 'unpaid';
}

function HarvestTab({ rows, fieldName, totalKg, revenue, onAdd, onInvoice, onUpdateHarvest, onHarvestPayment }) {
  const [payModal, setPayModal] = useState(null);
  const [period, setPeriod] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [payFilter, setPayFilter] = useState('all');
  const [sortBy, setSortBy] = useState('date');

  const totalOwed = rows.reduce((s, r) => {
    if ((r.paymentStatus || 'paid') === 'credit') {
      s += calcOwed(r, harvestRev(r));
    }
    return s;
  }, 0);

  // Count per category for filter buttons
  const catCounts = { all: rows.length, cash: 0, unpaid: 0, partial: 0, settled: 0 };
  rows.forEach((r) => { catCounts[harvestPayCat(r)] = (catCounts[harvestPayCat(r)] || 0) + 1; });

  let visibleRows = filterByPeriod(rows, period, customStart, customEnd);
  if (payFilter !== 'all') visibleRows = visibleRows.filter((r) => harvestPayCat(r) === payFilter);
  // Sort
  visibleRows = [...visibleRows].sort((a, b) => {
    if (sortBy === 'status') {
      const order = { unpaid: 0, partial: 1, settled: 2, cash: 3 };
      return (order[harvestPayCat(a)] ?? 9) - (order[harvestPayCat(b)] ?? 9);
    }
    if (sortBy === 'revenue') return harvestRev(b) - harvestRev(a);
    // default: date desc
    return a.date > b.date ? -1 : 1;
  });
  const periodKg = visibleRows.reduce((s, r) => s + (Number(r.weightKg) || 0), 0);
  const periodRev = visibleRows.reduce((s, r) => s + harvestRev(r), 0);
  const periodSacks = visibleRows.filter((r) => (r.unit || 'kg') === 'sack').reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  const periodSize5 = visibleRows.filter((r) => (r.unit || 'kg') === 'sack').reduce((s, r) => s + sackToSize5(r), 0);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Harvest &amp; Sales</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Log harvest</button>
      </div>
      {rows.length > 0 && (() => {
        const allSacks = rows.filter((r) => (r.unit || 'kg') === 'sack').reduce((s, r) => s + (Number(r.quantity) || 0), 0);
        const allSize5 = rows.filter((r) => (r.unit || 'kg') === 'sack').reduce((s, r) => s + sackToSize5(r), 0);
        return (
          <p className="stat-foot" style={{ marginBottom: 10 }}>
            All time:
            {totalKg > 0 && <> <strong style={{ color: 'var(--green)' }}>{num(totalKg, 1)} kg</strong></>}
            {allSacks > 0 && <> · <strong style={{ color: '#D4A537' }}>{num(allSacks, 0)} sacks</strong> ({num(allSize5, 2)} Size 5)</>}
            {' '}· revenue <strong style={{ color: 'var(--gold)' }}>GH₵ {num(revenue, 2)}</strong>
          </p>
        );
      })()}
      {totalOwed > 0 && (
        <div className="alert-banner" style={{ background: 'rgba(192,57,43,0.12)', border: '1px solid rgba(192,57,43,0.3)', borderRadius: 7, padding: '9px 14px', marginBottom: 14, fontSize: 13, color: '#e07070' }}>
          ⚠️ Outstanding credit: <strong>GH₵ {num(totalOwed, 2)}</strong> still owed from pepper harvests.
        </div>
      )}
      <PeriodFilter
        period={period} onPeriod={setPeriod}
        customStart={customStart} customEnd={customEnd}
        onCustomStart={setCustomStart} onCustomEnd={setCustomEnd}
      />

      {/* Payment status filter + sort */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Filter:</span>
        {[
          { key: 'all',     label: `All (${catCounts.all})` },
          { key: 'cash',    label: `✓ Cash (${catCounts.cash || 0})` },
          { key: 'unpaid',  label: `○ Owing (${catCounts.unpaid || 0})` },
          { key: 'partial', label: `⬤ Part-paid (${catCounts.partial || 0})` },
          { key: 'settled', label: `✓ Settled (${catCounts.settled || 0})` },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setPayFilter(key)}
            style={{
              fontSize: 12, padding: '4px 11px', borderRadius: 20, border: '1px solid var(--border)', cursor: 'pointer',
              background: payFilter === key ? 'var(--gold)' : 'var(--card)',
              color: payFilter === key ? '#111' : 'var(--text2)',
              fontWeight: payFilter === key ? 700 : 400,
            }}>
            {label}
          </button>
        ))}
        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', marginLeft: 8 }}>Sort:</span>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}
          style={{ fontSize: 12, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--card)', color: 'var(--text1)', cursor: 'pointer' }}>
          <option value="date">Date (newest first)</option>
          <option value="status">Status (owing first)</option>
          <option value="revenue">Revenue (highest first)</option>
        </select>
      </div>

      {period !== 'all' && visibleRows.length > 0 && (
        <p style={{ fontSize: 12, color: '#aaa', marginBottom: 10 }}>
          {visibleRows.length} harvest(s)
          {periodKg > 0 && <> · <strong style={{ color: 'var(--green)' }}>{num(periodKg, 1)} kg</strong></>}
          {periodSacks > 0 && <> · <strong style={{ color: '#D4A537' }}>{num(periodSacks, 0)} sacks</strong> (<strong style={{ color: '#D4A537' }}>{num(periodSize5, 2)} Size 5</strong>)</>}
          {' '}· Revenue: <strong style={{ color: 'var(--gold)' }}>GH₵ {num(periodRev, 2)}</strong>
        </p>
      )}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Field</th><th>Qty / Weight</th><th>Unit</th><th>Size 5 equiv.</th><th>Grade</th><th>Price/unit</th><th>Revenue</th><th>Buyer</th><th>Status</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {visibleRows.map((r) => {
              const rev = harvestRev(r);
              const unit = r.unit || 'kg';
              const priceLabel = unit === 'kg' ? (r.pricePerKg != null ? `GH₵ ${num(r.pricePerKg, 2)}/kg` : '—')
                : (r.pricePerUnit != null ? `GH₵ ${num(r.pricePerUnit, 2)}/${unit}` : '—');
              return (
                <tr key={r.id}>
                  <td className="mono">{fmtDate(r.date)}</td>
                  <td>{fieldName(r.fieldId)}</td>
                  <td className="mono">{unit === 'sack' ? `${num(r.quantity, 0)} sack${Number(r.quantity) !== 1 ? 's' : ''}` : harvestQtyLabel(r)}</td>
                  <td><span className={`tag ${unit === 'kg' ? '' : unit === 'sack' ? 'gold' : 'green'}`}>{unit}</span></td>
                  <td className="mono" style={{ color: unit === 'sack' ? '#D4A537' : '#666' }}>
                    {unit === 'sack' ? `${num(sackToSize5(r), 2)}` : '—'}
                  </td>
                  <td>{r.grade ? <span className={`tag ${r.grade.startsWith('Grade A') ? 'green' : r.grade.startsWith('Grade B') ? 'gold' : 'rust'}`}>{r.grade}</span> : '—'}</td>
                  <td className="mono">{priceLabel}</td>
                  <td className="mono">{rev ? `GH₵ ${num(rev, 2)}` : '—'}</td>
                  <td>{r.buyer || '—'}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <CreditBadge sale={r} saleAmount={rev} />
                      {(r.paymentStatus || 'paid') === 'paid' && onUpdateHarvest && (
                        <button className="link-btn" style={{ fontSize: 11, color: '#888' }}
                          onClick={() => onUpdateHarvest(r.id, { paymentStatus: 'credit' })}>→ Credit</button>
                      )}
                      {(r.paymentStatus || 'paid') === 'credit' && onHarvestPayment && (
                        <button className="link-btn" style={{ fontSize: 11 }} onClick={() => setPayModal({ ...r, _rev: harvestRev(r) })}>Log payment</button>
                      )}
                    </div>
                  </td>
                  <td className="notes">{r.notes || ''}</td>
                  <td><button className="link-btn" onClick={() => onInvoice(r)}>Invoice</button></td>
                </tr>
              );
            })}
            {visibleRows.length === 0 && <tr><td colSpan={12} className="empty">{rows.length === 0 ? 'No harvest logged yet — record each pick to build your yield and revenue picture.' : 'No harvests in this period.'}</td></tr>}
          </tbody>
        </table>
      </div>
      {payModal && (
        <LogPaymentModal
          sale={payModal}
          saleAmount={payModal._rev}
          buyerName={payModal.buyer}
          onClose={() => setPayModal(null)}
          onLogPayment={(payment, fullyPaid) => {
            onHarvestPayment(payModal.id, payment);
            if (fullyPaid) onUpdateHarvest(payModal.id, { paymentStatus: 'paid' });
          }}
          onMarkPaid={() => onUpdateHarvest(payModal.id, { paymentStatus: 'paid' })}
        />
      )}
    </>
  );
}

function HarvestForm({ fields, defaultField, onClose, onSave }) {
  const [f, setF] = useState({
    date: todayISO(), fieldId: defaultField,
    unit: 'kg',
    weightKg: '',      // used when unit === 'kg'
    quantity: '',      // used when unit === 'sack' or 'crate'
    sackWeightKg: '50', // weight of each farm sack (default 50 kg)
    grade: GRADES[0],
    pricePerKg: '',    // used when unit === 'kg'
    pricePerUnit: '',  // used when unit === 'sack' or 'crate'
    buyer: '', notes: '', cashAmount: '', momoAmount: '', creditAmount: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const isByWeight = f.unit === 'kg';
  const isSack = f.unit === 'sack';
  const rev = isByWeight
    ? (Number(f.weightKg) || 0) * (Number(f.pricePerKg) || 0)
    : (Number(f.quantity) || 0) * (Number(f.pricePerUnit) || 0);

  // Size 5 equivalent — only meaningful for sacks
  const previewSize5 = isSack
    ? ((Number(f.quantity) || 0) * (Number(f.sackWeightKg) || 50)) / 125
    : null;

  const splitTotal = (Number(f.cashAmount) || 0) + (Number(f.momoAmount) || 0) + (Number(f.creditAmount) || 0);
  const splitOk = splitTotal === 0 || Math.abs(splitTotal - rev) < 0.01;
  const hasCreditSplit = (Number(f.creditAmount) || 0) > 0;

  const canSave = f.date && f.fieldId && (isByWeight ? f.weightKg !== '' : f.quantity !== '');

  function submit() {
    if (!canSave) return;
    const cash = Number(f.cashAmount) || 0;
    const momo = Number(f.momoAmount) || 0;
    const credit = Number(f.creditAmount) || 0;
    const hasAnySplit = cash + momo + credit > 0;
    const base = {
      id: newId(), date: f.date, fieldId: f.fieldId,
      unit: f.unit,
      grade: f.grade || null,
      buyer: f.buyer || null, notes: f.notes || null,
      cashAmount: hasAnySplit ? cash : rev,
      momoAmount: hasAnySplit ? momo : 0,
      creditAmount: hasAnySplit ? credit : 0,
      paymentStatus: hasCreditSplit ? 'credit' : 'paid',
      payments: [],
    };
    if (isByWeight) {
      onSave({ ...base, weightKg: Number(f.weightKg), pricePerKg: f.pricePerKg === '' ? null : Number(f.pricePerKg) });
    } else if (f.unit === 'sack') {
      const sackKg = Number(f.sackWeightKg) || 50;
      const size5Sacks = ((Number(f.quantity) || 0) * sackKg) / 125;
      onSave({ ...base, quantity: Number(f.quantity), sackWeightKg: sackKg, size5Sacks, pricePerUnit: f.pricePerUnit === '' ? null : Number(f.pricePerUnit) });
    } else {
      onSave({ ...base, quantity: Number(f.quantity), pricePerUnit: f.pricePerUnit === '' ? null : Number(f.pricePerUnit) });
    }
  }

  const unitLabel = f.unit === 'sack' ? 'sack' : f.unit === 'crate' ? 'crate' : 'kg';

  return (
    <Modal title="Log harvest" sub={rev ? `Revenue: GH₵ ${num(rev, 2)}.` : 'Enter quantity and price to see revenue.'} onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>

        {/* Unit selector */}
        <Field label="Sell by">
          <select value={f.unit} onChange={set('unit')}>
            <option value="kg">Weight (kg)</option>
            <option value="sack">Sacks</option>
            <option value="crate">Crates</option>
          </select>
        </Field>

        {/* Quantity field — label changes with unit */}
        {isByWeight
          ? <Field label="Weight (kg)"><input type="number" step="0.1" min="0" value={f.weightKg} onChange={set('weightKg')} placeholder="e.g. 50" /></Field>
          : <Field label={`No. of ${unitLabel}s`}><input type="number" step="1" min="0" value={f.quantity} onChange={set('quantity')} placeholder={`how many ${unitLabel}s`} /></Field>
        }

        {/* Sack weight + Size 5 conversion — only shown when unit = sack */}
        {isSack && (
          <Field label="Each sack weighs (kg)">
            <input type="number" step="1" min="1" value={f.sackWeightKg} onChange={set('sackWeightKg')} placeholder="50" />
          </Field>
        )}
        {isSack && previewSize5 != null && Number(f.quantity) > 0 && (
          <Field label="= Size 5 sacks (market)">
            <input value={`${num(previewSize5, 2)} Size 5 sack${previewSize5 !== 1 ? 's' : ''}`} disabled style={{ color: '#D4A537', fontWeight: 600 }} />
          </Field>
        )}

        <Field label="Grade">
          <select value={f.grade} onChange={set('grade')}>
            {GRADES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </Field>

        {/* Price field — label changes with unit */}
        {isByWeight
          ? <Field label="Price per kg (GH₵)"><input type="number" step="0.01" min="0" value={f.pricePerKg} onChange={set('pricePerKg')} placeholder="per kg" /></Field>
          : <Field label={`Price per ${unitLabel} (GH₵)`}><input type="number" step="0.01" min="0" value={f.pricePerUnit} onChange={set('pricePerUnit')} placeholder={`per ${unitLabel}`} /></Field>
        }

        <Field label="Buyer"><input value={f.buyer} onChange={set('buyer')} placeholder="market, aggregator, trader…" /></Field>
        <Field label="Revenue (auto)"><input value={rev ? `GH₵ ${num(rev, 2)}` : '—'} disabled /></Field>
      </div>

      {/* Payment mode split */}
      <div style={{ margin: '10px 0 4px', fontSize: 12, color: '#aaa', fontWeight: 600 }}>
        💰 How was it paid? <span style={{ color: '#666', fontWeight: 400 }}>(split across modes — leave blank if all cash)</span>
      </div>
      <div className="form-grid">
        <Field label="💵 Cash (GH₵)"><input type="number" step="0.01" min="0" value={f.cashAmount} onChange={set('cashAmount')} placeholder="0.00" /></Field>
        <Field label="📱 MoMo (GH₵)"><input type="number" step="0.01" min="0" value={f.momoAmount} onChange={set('momoAmount')} placeholder="0.00" /></Field>
        <Field label="📋 Credit (GH₵)"><input type="number" step="0.01" min="0" value={f.creditAmount} onChange={set('creditAmount')} placeholder="0.00" /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {splitTotal > 0 && !splitOk && (
        <p style={{ color: '#e05c5c', fontSize: 12, margin: '4px 0 8px' }}>
          ⚠️ Split total GH₵ {num(splitTotal, 2)} ≠ revenue GH₵ {num(rev, 2)}
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit} disabled={!canSave || (splitTotal > 0 && !splitOk)}>Save harvest</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ============= FLOCK / SALES / REMINDERS COMPONENTS ========== */
/* ============================================================= */

const SALE_ITEMS = ['Eggs (crates)', 'Eggs (pieces)', 'Spent hens', 'Broilers', 'Cockerels', 'Other'];

function FarmProfileForm({ profile, onClose, onSave }) {
  const [f, setF] = useState({
    farmName: profile?.farmName || '', location: profile?.location || '',
    email: profile?.email || '', phone: profile?.phone || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.farmName) return;
    onSave({ farmName: f.farmName, location: f.location || '', email: f.email || '', phone: f.phone || '' });
  }
  return (
    <Modal
      title="Farm Profile"
      sub="Shown across the app's headers, invoices, and backups — this is what makes it your farm, not a copy of someone else's."
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Farm name" span2><input value={f.farmName} onChange={set('farmName')} placeholder="e.g. Green Valley Farms" /></Field>
        <Field label="Location"><input value={f.location} onChange={set('location')} placeholder="e.g. Kasoa, Central Region" /></Field>
        <Field label="Contact email"><input type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Contact phone / WhatsApp" span2><input value={f.phone} onChange={set('phone')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit} disabled={!f.farmName}>Save profile</button>
      </div>
    </Modal>
  );
}

function FlockForm({ flock, onClose, onSave }) {
  const isNew = !flock;
  const [f, setF] = useState({
    flockName: flock?.flockName || '', type: flock?.type || 'broiler',
    breed: flock?.breed || '', startDate: flock?.startDate || todayISO(),
    initialBirds: flock?.initialBirds ?? '', location: flock?.location || 'Eikwe, Western Region',
    setupCost: flock?.setupCost ?? '', notes: flock?.notes || '',
    polWeekOverride: flock?.polWeekOverride ?? '', status: flock?.status || 'active',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.flockName || f.initialBirds === '') return;
    onSave({
      id: flock?.id || newId(),
      flockName: f.flockName,
      type: f.type,
      breed: f.breed || (f.type === 'broiler' ? 'Ross 308' : 'Layers'),
      startDate: f.startDate,
      initialBirds: Number(f.initialBirds),
      location: f.location || '',
      standardKey: f.type === 'broiler' ? 'ross308_broiler' : 'hyline_layer',
      setupCost: f.setupCost === '' ? null : Number(f.setupCost),
      notes: f.notes || '',
      polWeekOverride: f.polWeekOverride === '' ? null : Number(f.polWeekOverride),
      status: isNew ? 'active' : f.status,
    });
  }
  return (
    <Modal title={isNew ? 'Add flock / new batch' : `Edit ${flock.flockName}`} sub={isNew ? 'Start a new broiler batch or layer flock — each keeps its own log and standard.' : 'Flock details and setup cost.'} onClose={onClose}>
      <div className="form-grid">
        <Field label="Flock name" span2><input value={f.flockName} onChange={set('flockName')} placeholder="e.g. Broilers — Aug batch" /></Field>
        <Field label="Type">
          <select value={f.type} onChange={set('type')}>
            <option value="broiler">Broiler (Ross 308 standard)</option>
            <option value="layer">Layer (Hy-Line standard)</option>
          </select>
        </Field>
        <Field label="Breed"><input value={f.breed} onChange={set('breed')} placeholder={f.type === 'broiler' ? 'Ross 308' : 'Hy-Line'} /></Field>
        <Field label="Start / arrival date"><input type="date" value={f.startDate} onChange={set('startDate')} /></Field>
        <Field label="Birds placed"><input type="number" value={f.initialBirds} onChange={set('initialBirds')} /></Field>
        <Field label="Location"><input value={f.location} onChange={set('location')} /></Field>
        <Field label="Setup cost (GH₵)"><input type="number" step="0.01" value={f.setupCost} onChange={set('setupCost')} placeholder="chicks, brooding, etc." /></Field>
        {f.type === 'layer' && (
          <Field label="Expected point of lay (week)">
            <input type="number" value={f.polWeekOverride} onChange={set('polWeekOverride')} placeholder="21 (Hy-Line standard) — set your own if different" />
          </Field>
        )}
        {!isNew && (
          <Field label="Status">
            <select value={f.status} onChange={set('status')}>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
            </select>
          </Field>
        )}
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {!isNew && f.status === 'completed' && (
        <p className="stat-foot" style={{ marginTop: 0 }}>
          Marking this flock Completed just moves it out of the everyday flock switcher — nothing is
          deleted, and its full Daily Log, Sales &amp; Profit, and history stay exactly as they are.
          You can switch it back to Active anytime, or find it under "Show completed" in the switcher.
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isNew ? 'Create flock' : 'Save flock'}</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   CREDIT SALES — shared utilities for all 4 sections
   ============================================================ */

/* ── Period filter helpers ─────────────────────────────────────── */

/**
 * Returns { start, end } ISO strings for a given period preset relative to today.
 * 'custom' returns null (caller must supply dates).
 */
function getPeriodRange(period, today) {
  const d = today ? new Date(today) : new Date();
  const iso = (dt) => dt.toISOString().slice(0, 10);
  const startOfDay = (dt) => { const x = new Date(dt); x.setHours(0,0,0,0); return x; };
  switch (period) {
    case 'today': {
      const s = startOfDay(d);
      return { start: iso(s), end: iso(s) };
    }
    case 'week': {
      const day = d.getDay(); // 0=Sun
      const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Mon
      const s = startOfDay(new Date(d.setDate(diff)));
      return { start: iso(s), end: iso(new Date()) };
    }
    case 'month': {
      const s = new Date(d.getFullYear(), d.getMonth(), 1);
      return { start: iso(s), end: iso(new Date()) };
    }
    case 'year': {
      const s = new Date(d.getFullYear(), 0, 1);
      return { start: iso(s), end: iso(new Date()) };
    }
    default: return null;
  }
}

function filterByPeriod(records, period, customStart, customEnd, dateField = 'date') {
  if (period === 'all') return records;
  let start, end;
  if (period === 'custom') {
    start = customStart || '';
    end = customEnd || '';
  } else {
    const r = getPeriodRange(period);
    if (!r) return records;
    start = r.start; end = r.end;
  }
  return records.filter((rec) => {
    const d = (rec[dateField] || '').slice(0, 10);
    if (start && d < start) return false;
    if (end && d > end) return false;
    return true;
  });
}

const PERIOD_OPTS = [
  { value: 'all', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
];

function PeriodFilter({ period, onPeriod, customStart, customEnd, onCustomStart, onCustomEnd }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 14 }}>
      <span style={{ fontSize: 12, color: '#aaa', marginRight: 2 }}>Period:</span>
      {PERIOD_OPTS.map((o) => (
        <button
          key={o.value}
          onClick={() => onPeriod(o.value)}
          style={{
            padding: '4px 12px', borderRadius: 20, fontSize: 12, border: 'none', cursor: 'pointer',
            background: period === o.value ? 'var(--gold)' : 'rgba(255,255,255,0.07)',
            color: period === o.value ? '#111' : '#ccc', fontWeight: period === o.value ? 700 : 400,
          }}
        >{o.label}</button>
      ))}
      {period === 'custom' && (
        <>
          <input type="date" value={customStart} onChange={(e) => onCustomStart(e.target.value)}
            style={{ background: '#2a2a2a', border: '1px solid #444', borderRadius: 6, color: '#fff', padding: '3px 8px', fontSize: 12 }} />
          <span style={{ color: '#888', fontSize: 12 }}>to</span>
          <input type="date" value={customEnd} onChange={(e) => onCustomEnd(e.target.value)}
            style={{ background: '#2a2a2a', border: '1px solid #444', borderRadius: 6, color: '#fff', padding: '3px 8px', fontSize: 12 }} />
        </>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────── */

/** Compute how much of a sale has been paid and what's still owed */
function calcOwed(sale, saleAmount) {
  const paid = (sale.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  return Math.max(0, (saleAmount || 0) - paid);
}

/**
 * Sum cash / momo / credit across an array of sale or harvest records.
 * Works for both old records (paymentStatus 'paid'/'credit') and new ones
 * with explicit cashAmount / momoAmount / creditAmount fields.
 * `getTotal(r)` extracts the total sale value from one record.
 */
function calcPayModeTotals(records, getTotal) {
  let cash = 0, momo = 0, credit = 0;
  records.forEach((r) => {
    const total = Number(getTotal(r)) || 0;
    if (r.cashAmount != null || r.momoAmount != null || r.creditAmount != null) {
      // New-style: explicit split
      cash   += Number(r.cashAmount)   || 0;
      momo   += Number(r.momoAmount)   || 0;
      credit += Number(r.creditAmount) || 0;
    } else {
      // Old-style: paymentStatus binary
      if ((r.paymentStatus || 'paid') === 'credit') credit += total;
      else cash += total; // treat old "paid" as cash
    }
  });
  return { cash, momo, credit };
}

/** A row of Cash / MoMo / Credit breakdown tiles */
function PayModeBreakdown({ cash, momo, credit }) {
  const total = cash + momo + credit;
  if (total === 0) return null;
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
      {[
        { label: '💵 Cash', val: cash, color: '#6abf6a' },
        { label: '📱 MoMo', color: '#D4A537', val: momo },
        { label: '📋 Credit', val: credit, color: credit > 0 ? '#e05c5c' : '#6abf6a' },
      ].map(({ label, val, color }) => (
        <div key={label} style={{
          flex: 1, minWidth: 110, background: 'rgba(255,255,255,0.04)',
          border: `1px solid ${color}44`, borderRadius: 8, padding: '8px 12px',
        }}>
          <div style={{ fontSize: 11, color: '#888', marginBottom: 2 }}>{label}</div>
          <div style={{ fontWeight: 700, fontSize: 15, color }}>{`GH₵ ${num(val, 2)}`}</div>
          {total > 0 && <div style={{ fontSize: 10, color: '#555' }}>{Math.round((val/total)*100)}% of revenue</div>}
        </div>
      ))}
    </div>
  );
}

/** Small badge: Paid / Credit / Part-paid */
function CreditBadge({ sale, saleAmount }) {
  const status = sale.paymentStatus || 'paid';
  const owed = calcOwed(sale, saleAmount);
  const hasPart = status === 'credit' && owed > 0 && (sale.payments || []).length > 0;
  const label = status === 'paid' ? '✓ Paid' : hasPart ? '⬤ Part-paid' : '○ Credit';
  const cls = status === 'paid' ? 'tag green' : hasPart ? 'tag gold' : 'tag rust';
  return <span className={cls} style={{ fontSize: 11 }}>{label}</span>;
}

/** Modal to log a payment toward a credit sale */
function LogPaymentModal({ sale, saleAmount, buyerName, onClose, onLogPayment, onMarkPaid }) {
  const owed = calcOwed(sale, saleAmount);
  const [date, setDate] = useState(todayISO());
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const num2 = (v) => (isNaN(Number(v)) ? '—' : Number(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

  function submit() {
    const amt = Number(amount);
    if (!date || !amt || amt <= 0) return;
    const payment = { id: Math.random().toString(36).slice(2, 10), date, amount: amt, note: note || null };
    onLogPayment(payment, amt >= owed);
    onClose();
  }
  function markFullyPaid() {
    // Create a synthetic payment covering the remaining owed balance so the
    // payments ledger is complete. This keeps calcOwed and buildCreditSummary
    // accurate — outstanding drops to zero and collected reflects reality.
    if (owed > 0) {
      const payment = { id: Math.random().toString(36).slice(2, 10), date, amount: owed, note: 'Marked as fully paid' };
      onLogPayment(payment, true);
    } else {
      onMarkPaid();
    }
    onClose();
  }

  return (
    <Modal title="Log payment" sub={`${buyerName || 'Customer'} owes GH₵ ${num2(owed)}`} onClose={onClose}>
      <div className="form-grid">
        <Field label="Payment date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label={`Amount (GH₵) — still owed: ${num2(owed)}`}>
          <input type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`max ${num2(owed)}`} />
        </Field>
        <Field label="Note (optional)" className="span-2"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. bank transfer" /></Field>
      </div>
      {(sale.payments || []).length > 0 && (
        <div style={{ margin: '10px 0', fontSize: 12, color: '#888' }}>
          <strong style={{ color: '#b9ad9a' }}>Payment history:</strong>
          {[...(sale.payments || [])].sort((a, b) => a.date.localeCompare(b.date)).map((p) => (
            <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <span>{p.date}</span>
              <span style={{ color: '#D4A537' }}>GH₵ {num2(p.amount)}</span>
              <span>{p.note || ''}</span>
            </div>
          ))}
        </div>
      )}
      <div className="modal-actions" style={{ flexWrap: 'wrap', gap: 8 }}>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        {owed > 0 && <button className="btn btn-ghost" onClick={markFullyPaid} style={{ borderColor: '#7a9a66', color: '#7a9a66' }}>Mark fully paid</button>}
        <button className="btn btn-gold" onClick={submit} disabled={!amount || Number(amount) <= 0}>Log payment</button>
      </div>
    </Modal>
  );
}

/* ---------------- Sales & profit ---------------- */

/* ─────────────────────────────────────────────
   Buyer Advances Tab
   Track advance payments from egg buyers.
   Each record: id, date, buyer, amount, notes,
   status ('pending'|'fulfilled'|'partial'),
   fulfilledAmount (eggs supplied so far value)
   ───────────────────────────────────────────── */
function BuyerAdvancesTab({ advances, onAdd, onUpdate, onDelete, onAddSale }) {
  const [modal, setModal] = useState(null); // null | 'add' | advance record (for edit)
  const [period, setPeriod] = useState('all');
  const [customStart, setCS] = useState('');
  const [customEnd,   setCE] = useState('');
  const [fulfillModal, setFulfillModal] = useState(null); // advance record to mark partial/full
  const { askConfirm } = useToastConfirm();

  const [advFilter, setAdvFilter] = useState('all');
  const [advSort, setAdvSort] = useState('date');

  const sorted = [...advances].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  let visible = filterByPeriod(sorted, period, customStart, customEnd);

  const totalReceived  = advances.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const totalFulfilled = advances.reduce((s, r) => s + (Number(r.fulfilledAmount) || 0), 0);
  const totalOwed      = totalReceived - totalFulfilled; // eggs still owed to buyers

  const pending    = advances.filter((r) => (r.status || 'pending') === 'pending');
  const partial    = advances.filter((r) => (r.status || 'pending') === 'partial');
  const fulfilled  = advances.filter((r) => (r.status || 'pending') === 'fulfilled');

  // Count per category
  const advCatCounts = {
    all: advances.length,
    pending: pending.length,
    partial: partial.length,
    fulfilled: fulfilled.length,
  };

  if (advFilter !== 'all') visible = visible.filter((r) => (r.status || 'pending') === advFilter);
  visible = [...visible].sort((a, b) => {
    if (advSort === 'status') {
      const order = { pending: 0, partial: 1, fulfilled: 2 };
      return (order[a.status || 'pending'] ?? 9) - (order[b.status || 'pending'] ?? 9);
    }
    if (advSort === 'amount') return (Number(b.amount) || 0) - (Number(a.amount) || 0);
    return (b.date || '').localeCompare(a.date || '');
  });

  function statusColor(s) {
    if (s === 'fulfilled') return '#7A9A66';
    if (s === 'partial')   return '#D4A537';
    return '#e07070';
  }
  function statusLabel(r) {
    const s = r.status || 'pending';
    if (s === 'fulfilled') return '✓ Fulfilled';
    if (s === 'partial') {
      const left = (Number(r.amount) || 0) - (Number(r.fulfilledAmount) || 0);
      return `⏳ Partial — GH₵ ${num(left, 2)} left`;
    }
    return `⚠️ Pending — GH₵ ${num(r.amount || 0, 2)} owed`;
  }

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 10 }}>
        <h3 style={{ fontSize: 18 }}>Buyer Advances</h3>
        <button className="btn btn-gold" onClick={() => setModal('add')}>+ Record advance</button>
      </div>

      {/* Summary stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 10, marginBottom: 14 }}>
        <StatCard title="Total Received" value={`GH₵ ${num(totalReceived, 2)}`} tone="gold" foot={`${advances.length} advance(s)`} />
        <StatCard title="Eggs Supplied" value={`GH₵ ${num(totalFulfilled, 2)}`} tone="green" foot="value delivered" />
        <StatCard title="Still Owed" value={`GH₵ ${num(Math.max(0, totalOwed), 2)}`} tone={totalOwed > 0 ? 'rust' : 'green'} foot="eggs still to supply" />
        <StatCard title="Pending" value={pending.length + partial.length} foot={`${fulfilled.length} fulfilled`} />
      </div>

      {(pending.length > 0 || partial.length > 0) && (
        <div className="alert-banner" style={{ background: 'rgba(212,165,55,0.12)', border: '1px solid rgba(212,165,55,0.35)', borderRadius: 7, padding: '9px 14px', marginBottom: 14, fontSize: 13, color: '#D4A537' }}>
          🥚 You owe eggs worth <strong>GH₵ {num(Math.max(0, totalOwed), 2)}</strong> to {pending.length + partial.length} buyer(s) who paid in advance.
        </div>
      )}

      <PeriodFilter
        period={period} onPeriod={setPeriod}
        customStart={customStart} customEnd={customEnd}
        onCustomStart={setCS} onCustomEnd={setCE}
      />

      {/* Filter + sort */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Filter:</span>
        {[
          { key: 'all',       label: `All (${advCatCounts.all})` },
          { key: 'pending',   label: `⚠️ Pending (${advCatCounts.pending})` },
          { key: 'partial',   label: `⏳ Partial (${advCatCounts.partial})` },
          { key: 'fulfilled', label: `✓ Fulfilled (${advCatCounts.fulfilled})` },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setAdvFilter(key)}
            style={{
              fontSize: 12, padding: '4px 11px', borderRadius: 20, border: '1px solid var(--border)', cursor: 'pointer',
              background: advFilter === key ? 'var(--gold)' : 'var(--card)',
              color: advFilter === key ? '#111' : 'var(--text2)',
              fontWeight: advFilter === key ? 700 : 400,
            }}>
            {label}
          </button>
        ))}
        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', marginLeft: 8 }}>Sort:</span>
        <select value={advSort} onChange={(e) => setAdvSort(e.target.value)}
          style={{ fontSize: 12, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--card)', color: 'var(--text1)', cursor: 'pointer' }}>
          <option value="date">Date (newest first)</option>
          <option value="status">Status (pending first)</option>
          <option value="amount">Amount (highest first)</option>
        </select>
      </div>

      {visible.length === 0 ? (
        <p className="empty" style={{ padding: '18px 0' }}>
          {advances.length === 0
            ? 'No advances recorded yet. When a buyer pays upfront for eggs, record it here to track what you owe them.'
            : 'No advances in this period.'}
        </p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Date</th>
                <th>Buyer</th>
                <th>Amount Paid (GH₵)</th>
                <th>Value Supplied (GH₵)</th>
                <th>Status</th>
                <th>Notes</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const status = r.status || 'pending';
                return (
                  <tr key={r.id}>
                    <td className="mono">{fmtDate(r.date)}</td>
                    <td><strong>{r.buyer || '—'}</strong></td>
                    <td className="mono">GH₵ {num(r.amount, 2)}</td>
                    <td className="mono">{r.fulfilledAmount > 0 ? `GH₵ ${num(r.fulfilledAmount, 2)}` : '—'}</td>
                    <td>
                      <span style={{ fontSize: 12, fontWeight: 600, color: statusColor(status) }}>
                        {statusLabel(r)}
                      </span>
                    </td>
                    <td className="notes">{r.notes || ''}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {status !== 'fulfilled' && (
                        <button className="link-btn gold" style={{ marginRight: 8 }}
                          onClick={() => setFulfillModal(r)}>
                          Supply eggs
                        </button>
                      )}
                      {status === 'fulfilled' && (
                        <button className="link-btn" style={{ marginRight: 8, fontSize: 11, color: '#888' }}
                          onClick={() => onUpdate(r.id, { status: 'pending', fulfilledAmount: 0 })}>
                          Reopen
                        </button>
                      )}
                      <button className="link-btn rust" onClick={async () => {
                        if (await askConfirm('Delete this advance record?')) onDelete(r.id);
                      }}>Delete</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add advance modal */}
      {modal === 'add' && (
        <BuyerAdvanceForm
          onClose={() => setModal(null)}
          onSave={(entry) => { onAdd(entry); setModal(null); }}
        />
      )}

      {/* Supply eggs (fulfil) modal */}
      {fulfillModal && (
        <FulfilAdvanceModal
          advance={fulfillModal}
          onClose={() => setFulfillModal(null)}
          onSave={({ deliveryDate, item, quantity, unitPrice, amount: deliveredAmount, notes }) => {
            // 1. Update the advance record
            const total = Number(fulfillModal.amount) || 0;
            const newFulfilled = (Number(fulfillModal.fulfilledAmount) || 0) + deliveredAmount;
            const newStatus = newFulfilled >= total - 0.01 ? 'fulfilled' : 'partial';
            onUpdate(fulfillModal.id, { fulfilledAmount: newFulfilled, status: newStatus });
            // 2. Auto-create a matching sale entry (paid via advance — already cash in hand)
            if (onAddSale) {
              onAddSale({
                id: newId(),
                date: deliveryDate,
                item,
                quantity: quantity || null,
                unitPrice: unitPrice || null,
                amount: deliveredAmount,
                buyer: fulfillModal.buyer,
                notes: notes || `Advance delivery — ref: ${fmtDate(fulfillModal.date)}`,
                cashAmount: deliveredAmount,
                momoAmount: 0,
                creditAmount: 0,
                paymentStatus: 'paid',
                payments: [],
                fromAdvance: fulfillModal.id,
              });
            }
            setFulfillModal(null);
          }}
        />
      )}
    </>
  );
}

function BuyerAdvanceForm({ onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), buyer: '', amount: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.date || !f.amount || !f.buyer) return;
    onSave({
      id: newId(),
      date: f.date,
      buyer: f.buyer,
      amount: Number(f.amount),
      notes: f.notes || null,
      status: 'pending',
      fulfilledAmount: 0,
    });
  }
  return (
    <Modal title="Record buyer advance" sub="Money paid upfront before eggs are delivered." onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Buyer name"><input value={f.buyer} onChange={set('buyer')} placeholder="e.g. Madam Ama" /></Field>
        <Field label="Amount paid (GH₵)"><input type="number" step="0.01" min="0" value={f.amount} onChange={set('amount')} placeholder="0.00" /></Field>
        <Field label="Notes"><textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="e.g. 10 crates at GH₵ 30, delivery next week" /></Field>
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 12, justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit} disabled={!f.date || !f.amount || !f.buyer}>Save advance</button>
      </div>
    </Modal>
  );
}

function FulfilAdvanceModal({ advance, onClose, onSave }) {
  const remaining = (Number(advance.amount) || 0) - (Number(advance.fulfilledAmount) || 0);
  const [f, setF] = useState({
    deliveryDate: todayISO(),
    item: 'Eggs (crates)',
    quantity: '',
    unitPrice: '',
    amount: '',
    notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const autoAmount = (Number(f.quantity) || 0) * (Number(f.unitPrice) || 0);
  const deliveredAmount = f.amount !== '' ? Number(f.amount) : autoAmount;
  const overLimit = deliveredAmount > remaining + 0.01;
  const canSave = deliveredAmount > 0 && !overLimit && f.deliveryDate;

  return (
    <Modal
      title="Supply eggs against advance"
      sub={`${advance.buyer} · GH₵ ${num(remaining, 2)} still to be covered`}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Delivery date">
          <input type="date" value={f.deliveryDate} onChange={set('deliveryDate')} />
        </Field>
        <Field label="Item">
          <select value={f.item} onChange={set('item')}>
            <option>Eggs (crates)</option>
            <option>Eggs (pieces)</option>
          </select>
        </Field>
        <Field label="Quantity">
          <input type="number" step="0.01" min="0" value={f.quantity} onChange={set('quantity')} placeholder={f.item === 'Eggs (crates)' ? 'crates' : 'pieces'} />
        </Field>
        <Field label="Unit price (GH₵)">
          <input type="number" step="0.01" min="0" value={f.unitPrice} onChange={set('unitPrice')} placeholder="per crate / piece" />
        </Field>
        <Field label="Total value delivered (GH₵)">
          <input type="number" step="0.01" min="0" value={f.amount} onChange={set('amount')}
            placeholder={autoAmount ? `auto ${num(autoAmount, 2)}` : `up to ${num(remaining, 2)}`} />
        </Field>
        <Field label="Notes (optional)">
          <input value={f.notes} onChange={set('notes')} placeholder="e.g. partial delivery" />
        </Field>
      </div>
      {deliveredAmount > 0 && (
        <p style={{ fontSize: 12, color: overLimit ? '#e05c5c' : '#aaa', margin: '4px 0 10px' }}>
          {overLimit
            ? `⚠️ GH₵ ${num(deliveredAmount, 2)} exceeds the remaining balance of GH₵ ${num(remaining, 2)}.`
            : `Delivering GH₵ ${num(deliveredAmount, 2)} — ${num(remaining - deliveredAmount, 2) <= 0.01 ? 'this clears the advance ✓' : `GH₵ ${num(remaining - deliveredAmount, 2)} will remain outstanding`}.`}
        </p>
      )}
      <p style={{ fontSize: 11, color: '#888', margin: '0 0 12px' }}>
        A matching sale record will be created automatically in Sales &amp; Profit.
      </p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={() => canSave && onSave({ ...f, amount: deliveredAmount })} disabled={!canSave}>
          Record delivery
        </button>
      </div>
    </Modal>
  );
}

/* ── Credit Summary helpers ── */
/**
 * Derive the original credit portion at time of sale.
 * r.amount, r.cashAmount, r.momoAmount are immutable after save — they give the true split.
 * r.creditAmount was historically mutated when payments came in (a bug now fixed), so we
 * use derivedCredit = amount − cash − momo as the source of truth for origCredit.
 * For very old records that predate split amounts (cashAmount == null), derivedCredit falls
 * back to r.amount (all-credit sale).
 */
function saleOrigCredit(r) {
  const amt = Number(r.amount) || 0;
  if (r.cashAmount == null && r.momoAmount == null) {
    // Pre-split record: paymentStatus 'credit' means the whole sale was on credit
    return (r.paymentStatus === 'credit' || (r.payments || []).length > 0) ? amt : 0;
  }
  const derived = amt - (Number(r.cashAmount) || 0) - (Number(r.momoAmount) || 0);
  return Math.max(0, derived);
}

function buildCreditSummary(sales) {
  let totalCash = 0, totalMomo = 0, totalCreditGiven = 0, totalCreditCollected = 0;
  (sales || []).forEach((r) => {
    totalCash  += Number(r.cashAmount)  || 0;
    totalMomo  += Number(r.momoAmount)  || 0;
    const origCredit = saleOrigCredit(r);
    if (origCredit > 0 && (r.paymentStatus === 'credit' || (r.payments || []).length > 0)) {
      totalCreditGiven += origCredit;
      // collected = sum of all payments logged against this sale
      const collected = (r.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
      totalCreditCollected += Math.min(collected, origCredit);
    }
  });
  const totalCreditOutstanding = Math.max(0, totalCreditGiven - totalCreditCollected);
  return { totalCash, totalMomo, totalCreditGiven, totalCreditCollected, totalCreditOutstanding };
}

/** Quick-glance card shown at top of Sales & Profit */
function CreditSummaryCard({ sales }) {
  const { totalCash, totalMomo, totalCreditGiven, totalCreditCollected, totalCreditOutstanding } = buildCreditSummary(sales);
  if (totalCash + totalMomo + totalCreditGiven === 0) return null;
  const tiles = [
    { label: '💵 Cash', val: totalCash, color: '#6abf6a' },
    { label: '📱 MoMo', val: totalMomo, color: '#D4A537' },
    { label: '📋 Credit Given', val: totalCreditGiven, color: '#9b8ec4' },
    { label: '✅ Collected', val: totalCreditCollected, color: '#6abf6a' },
    { label: '⚠️ Outstanding', val: totalCreditOutstanding, color: totalCreditOutstanding > 0 ? '#e05c5c' : '#6abf6a' },
  ];
  return (
    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #333', borderRadius: 10, padding: '12px 14px', marginBottom: 14 }}>
      <div style={{ fontSize: 11, color: '#888', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>Payment Summary</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {tiles.map(({ label, val, color }) => (
          <div key={label} style={{ flex: 1, minWidth: 100, background: 'rgba(255,255,255,0.03)', border: `1px solid ${color}33`, borderRadius: 8, padding: '8px 10px' }}>
            <div style={{ fontSize: 10, color: '#777', marginBottom: 2 }}>{label}</div>
            <div style={{ fontWeight: 700, fontSize: 13, color }}>{`GH₵ ${num(val, 2)}`}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Full credit summary sub-tab with period filter and per-buyer breakdown */
function CreditSummarySubTab({ sales }) {
  const [period, setPeriod] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const filtered = filterByPeriod(sales || [], period, customStart, customEnd);
  const { totalCash, totalMomo, totalCreditGiven, totalCreditCollected, totalCreditOutstanding } = buildCreditSummary(filtered);

  // Per-buyer credit breakdown — same origCredit logic as buildCreditSummary
  const buyerMap = {};
  filtered.forEach((r) => {
    const origCredit = saleOrigCredit(r);
    if (origCredit <= 0) return;
    if (r.paymentStatus !== 'credit' && (r.payments || []).length === 0) return;
    const buyer = r.buyer || 'Unknown buyer';
    if (!buyerMap[buyer]) buyerMap[buyer] = { given: 0, collected: 0 };
    buyerMap[buyer].given += origCredit;
    const collected = (r.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    buyerMap[buyer].collected += Math.min(collected, origCredit);
  });
  const buyerRows = Object.entries(buyerMap).sort((a, b) => (b[1].given - b[1].collected) - (a[1].given - a[1].collected));

  const statTile = (label, val, color, sub) => (
    <div style={{ flex: 1, minWidth: 130, background: 'rgba(255,255,255,0.04)', border: `1px solid ${color}44`, borderRadius: 10, padding: '12px 14px' }}>
      <div style={{ fontSize: 11, color: '#888', marginBottom: 4 }}>{label}</div>
      <div style={{ fontWeight: 700, fontSize: 18, color }}>{`GH₵ ${num(val, 2)}`}</div>
      {sub && <div style={{ fontSize: 10, color: '#555', marginTop: 2 }}>{sub}</div>}
    </div>
  );

  return (
    <div>
      <PeriodFilter period={period} onPeriod={setPeriod} customStart={customStart} customEnd={customEnd} onCustomStart={setCustomStart} onCustomEnd={setCustomEnd} />

      {/* Top stats */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
        {statTile('💵 Cash Received', totalCash, '#6abf6a')}
        {statTile('📱 MoMo Received', totalMomo, '#D4A537')}
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
        {statTile('📋 Total Credit Given', totalCreditGiven, '#9b8ec4', 'All credit ever extended (paid + unpaid)')}
        {statTile('✅ Credit Collected', totalCreditCollected, '#6abf6a', 'Payments received on credit sales')}
        {statTile('⚠️ Credit Outstanding', totalCreditOutstanding, totalCreditOutstanding > 0 ? '#e05c5c' : '#6abf6a', 'Still owed to you')}
      </div>

      {/* Per-buyer credit breakdown */}
      {buyerRows.length > 0 && (
        <>
          <div style={{ fontSize: 12, color: '#888', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Credit by Buyer</div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Buyer</th>
                  <th>Credit Given</th>
                  <th>Collected</th>
                  <th>Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {buyerRows.map(([buyer, { given, collected }]) => {
                  const outstanding = Math.max(0, given - collected);
                  return (
                    <tr key={buyer}>
                      <td>{buyer}</td>
                      <td>GH₵ {num(given, 2)}</td>
                      <td style={{ color: '#6abf6a' }}>GH₵ {num(collected, 2)}</td>
                      <td style={{ color: outstanding > 0 ? '#e05c5c' : '#6abf6a', fontWeight: outstanding > 0 ? 700 : 400 }}>
                        {outstanding > 0 ? `GH₵ ${num(outstanding, 2)}` : '✓ Cleared'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {buyerRows.length === 0 && (
        <p style={{ color: '#555', fontSize: 13, textAlign: 'center', marginTop: 24 }}>No credit sales in this period.</p>
      )}
    </div>
  );
}

function SalesTab({ sales, flock, totalRevenue, flockMargin, totalFeedCost, litterCost, coopCharge, coopInvested, flockRunning, flockPettyCost, feedRecords, litterRecords, allPettyCosts, allFlockExpenses, onAdd, onEditFlock, onInvoice, onUpdateSale, onLogPayment }) {
  const setup = Number(flock.setupCost) || 0;
  const [payModal, setPayModal] = useState(null);
  const [editSale, setEditSale] = useState(null);
  const [period, setPeriod] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [salesSubTab, setSalesSubTab] = useState('list');
  const [payFilter, setPayFilter] = useState('all');
  const [sortBy, setSortBy] = useState('date');

  // Period-filtered sales
  let visibleSales = filterByPeriod(sales, period, customStart, customEnd);

  // Payment category helper for poultry sales
  function salePayCat(r) {
    const status = r.paymentStatus || 'paid';
    const owed = calcOwed(r, saleOrigCredit(r));
    if (status === 'paid' && (r.payments || []).length === 0) return 'cash';
    if (status === 'paid' && (r.payments || []).length > 0) return 'settled';
    if (status === 'credit' && owed > 0 && (r.payments || []).length > 0) return 'partial';
    if (status === 'credit') return 'unpaid';
    return 'cash';
  }

  // Count per category
  const saleCatCounts = { all: sales.length, cash: 0, unpaid: 0, partial: 0, settled: 0 };
  sales.forEach((r) => { const c = salePayCat(r); saleCatCounts[c] = (saleCatCounts[c] || 0) + 1; });

  if (payFilter !== 'all') visibleSales = visibleSales.filter((r) => salePayCat(r) === payFilter);
  visibleSales = [...visibleSales].sort((a, b) => {
    if (sortBy === 'status') {
      const order = { unpaid: 0, partial: 1, settled: 2, cash: 3 };
      return (order[salePayCat(a)] ?? 9) - (order[salePayCat(b)] ?? 9);
    }
    if (sortBy === 'revenue') return (Number(b.amount) || 0) - (Number(a.amount) || 0);
    return a.date > b.date ? -1 : 1;
  });

  // Period-filtered cost components — each source has a date field
  const periodFeedCost  = filterByPeriod(feedRecords || [], period, customStart, customEnd)
    .reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const periodLitterCost = filterByPeriod(litterRecords || [], period, customStart, customEnd)
    .reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const periodPettyCost = filterByPeriod(
    (allPettyCosts || []).filter((c) => c.farm === 'poultry'), period, customStart, customEnd
  ).reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const periodRunning = filterByPeriod(
    (allFlockExpenses || []).filter((e) => !e.capital), period, customStart, customEnd
  ).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  // Setup cost and coop depreciation are one-off charges — only include in 'all time' view
  const periodSetup  = period === 'all' ? setup : 0;
  const periodCoop   = period === 'all' ? (coopCharge || 0) : 0;

  const periodRevenue  = visibleSales.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const periodTotalCost = periodFeedCost + periodLitterCost + periodPettyCost + periodRunning + periodSetup + periodCoop;
  const periodProfit   = periodRevenue - periodTotalCost;

  const isFiltered = period !== 'all';
  const periodLabel = isFiltered ? PERIOD_OPTS.find((o) => o.value === period)?.label || period : 'All time';

  // saleOrigCredit gives the true credit portion at time of sale (immutable).
  // calcOwed subtracts sum(payments) to get the remaining balance.
  const totalOwed = sales.reduce((s, r) => {
    if ((r.paymentStatus || 'paid') === 'credit') s += calcOwed(r, saleOrigCredit(r));
    return s;
  }, 0);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 10 }}>
        <h3 style={{ fontSize: 18 }}>Sales &amp; Profit — {flock.flockName}</h3>
        <button className="btn btn-gold" onClick={onAdd}>+ Log sale</button>
      </div>

      {/* ── Credit quick-glance card — always visible ── */}
      <CreditSummaryCard sales={sales} />

      {/* ── Sub-tab switcher ── */}
      <div style={{ display: 'flex', gap: 6, margin: '10px 0 4px' }}>
        {['list', 'summary'].map((t) => (
          <button
            key={t}
            onClick={() => setSalesSubTab(t)}
            style={{
              padding: '5px 16px', borderRadius: 6, fontSize: 13, fontWeight: 600,
              border: '1px solid',
              borderColor: salesSubTab === t ? '#D4A537' : 'rgba(255,255,255,0.12)',
              background: salesSubTab === t ? 'rgba(212,165,55,0.15)' : 'transparent',
              color: salesSubTab === t ? '#D4A537' : '#aaa',
              cursor: 'pointer', transition: 'all .15s',
            }}
          >
            {t === 'list' ? 'Sales List' : 'Credit Summary'}
          </button>
        ))}
      </div>

      {/* ── Credit Summary sub-tab ── */}
      {salesSubTab === 'summary' && <CreditSummarySubTab sales={sales} />}

      {salesSubTab === 'list' && <>
      {/* ── Period selector at the top so KPIs respond to it ── */}
      <PeriodFilter
        period={period} onPeriod={setPeriod}
        customStart={customStart} customEnd={customEnd}
        onCustomStart={setCustomStart} onCustomEnd={setCustomEnd}
      />

      {/* ── Payment status filter + sort ── */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Filter:</span>
        {[
          { key: 'all',     label: `All (${saleCatCounts.all})` },
          { key: 'cash',    label: `✓ Cash (${saleCatCounts.cash || 0})` },
          { key: 'unpaid',  label: `○ Owing (${saleCatCounts.unpaid || 0})` },
          { key: 'partial', label: `⬤ Part-paid (${saleCatCounts.partial || 0})` },
          { key: 'settled', label: `✓ Settled (${saleCatCounts.settled || 0})` },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setPayFilter(key)}
            style={{
              fontSize: 12, padding: '4px 11px', borderRadius: 20, border: '1px solid var(--border)', cursor: 'pointer',
              background: payFilter === key ? 'var(--gold)' : 'var(--card)',
              color: payFilter === key ? '#111' : 'var(--text2)',
              fontWeight: payFilter === key ? 700 : 400,
            }}>
            {label}
          </button>
        ))}
        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', marginLeft: 8 }}>Sort:</span>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}
          style={{ fontSize: 12, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--card)', color: 'var(--text1)', cursor: 'pointer' }}>
          <option value="date">Date (newest first)</option>
          <option value="status">Status (owing first)</option>
          <option value="revenue">Amount (highest first)</option>
        </select>
      </div>

      {/* ── Hero P&L row — updates with period ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, margin: '14px 0 10px' }}>
        <div style={{ background: 'rgba(122,154,102,0.10)', border: '1px solid rgba(122,154,102,0.25)', borderRadius: 8, padding: '12px 14px' }}>
          <p style={{ margin: '0 0 4px', fontSize: 10, textTransform: 'uppercase', letterSpacing: '.08em', color: '#7A9A66', fontWeight: 700 }}>Revenue</p>
          <p style={{ margin: 0, fontSize: 20, fontWeight: 700, fontFamily: 'monospace', color: '#7A9A66' }}>GH₵ {num(periodRevenue, 2)}</p>
          <p style={{ margin: '3px 0 0', fontSize: 11, color: '#666' }}>{visibleSales.length} sale(s) · {periodLabel}</p>
        </div>
        <div style={{ background: 'rgba(192,57,43,0.10)', border: '1px solid rgba(192,57,43,0.22)', borderRadius: 8, padding: '12px 14px' }}>
          <p style={{ margin: '0 0 4px', fontSize: 10, textTransform: 'uppercase', letterSpacing: '.08em', color: '#e07070', fontWeight: 700 }}>Total Cost</p>
          <p style={{ margin: 0, fontSize: 20, fontWeight: 700, fontFamily: 'monospace', color: '#e07070' }}>GH₵ {num(periodTotalCost, 2)}</p>
          <p style={{ margin: '3px 0 0', fontSize: 11, color: '#666' }}>feed + litter + running{period === 'all' ? ' + setup' : ''}</p>
        </div>
        <div style={{ background: periodProfit >= 0 ? 'rgba(122,154,102,0.08)' : 'rgba(192,57,43,0.08)', border: `1px solid ${periodProfit >= 0 ? 'rgba(122,154,102,0.3)' : 'rgba(192,57,43,0.3)'}`, borderRadius: 8, padding: '12px 14px' }}>
          <p style={{ margin: '0 0 4px', fontSize: 10, textTransform: 'uppercase', letterSpacing: '.08em', color: periodProfit >= 0 ? '#7A9A66' : '#e07070', fontWeight: 700 }}>Net Profit</p>
          <p style={{ margin: 0, fontSize: 20, fontWeight: 700, fontFamily: 'monospace', color: periodProfit >= 0 ? '#7A9A66' : '#e07070' }}>{periodProfit >= 0 ? '+' : ''}GH₵ {num(periodProfit, 2)}</p>
          <p style={{ margin: '3px 0 0', fontSize: 11, color: '#666' }}>{periodRevenue > 0 ? `${num((periodProfit / periodRevenue) * 100, 1)}% margin` : 'no sales yet'}</p>
        </div>
      </div>

      {/* ── Cost breakdown row ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 8, marginBottom: 14 }}>
        <StatCard title="Feed Cost" value={`GH₵ ${num(periodFeedCost, 2)}`} tone="rust" foot={isFiltered ? periodLabel : 'from feed records'} />
        <StatCard title="Litter" value={`GH₵ ${num(periodLitterCost, 2)}`} foot={isFiltered ? periodLabel : 'litter purchases'} />
        <StatCard title="Running / Petty" value={`GH₵ ${num(periodPettyCost + periodRunning, 2)}`} tone="rust" foot="meds, labour, sundries" />
        {period === 'all' && <StatCard title="Setup + Coop" value={`GH₵ ${num(periodSetup + periodCoop, 2)}`} foot="one-off charges" />}
      </div>

      {/* Payment mode breakdown */}
      {(() => { const pm = calcPayModeTotals(visibleSales, (r) => r.amount); return <PayModeBreakdown cash={pm.cash} momo={pm.momo} credit={pm.credit} />; })()}

      {totalOwed > 0 && (
        <div className="alert-banner" style={{ background: 'rgba(192,57,43,0.12)', border: '1px solid rgba(192,57,43,0.3)', borderRadius: 7, padding: '9px 14px', marginBottom: 14, fontSize: 13, color: '#e07070' }}>
          ⚠️ Outstanding credit: <strong>GH₵ {num(totalOwed, 2)}</strong> still owed across {sales.filter((r) => (r.paymentStatus || 'paid') === 'credit' && calcOwed(r, saleOrigCredit(r)) > 0).length} sale(s).
        </div>
      )}

      <p className="stat-foot" style={{ margin: '4px 0 14px' }}>
        <button className="link-btn" onClick={onEditFlock}>Edit setup cost</button> to update chick &amp; brooding cost.
        {coopInvested > 0 && <> Coop investment GH₵ {num(coopInvested, 2)} is spread over its working life.</>}
        {!isFiltered && <> Setup &amp; coop charges are included in all-time cost but excluded from period views.</>}
      </p>

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th><th>Buyer</th><th>Status</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {visibleSales.map((r) => (
              <tr key={r.id}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td>{r.item}</td>
                <td className="mono">{num(r.quantity)}</td>
                <td className="mono">{r.unitPrice != null ? num(r.unitPrice, 2) : '—'}</td>
                <td className="mono">GH₵ {num(r.amount, 2)}</td>
                <td>{r.buyer || '—'}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <CreditBadge sale={r} saleAmount={saleOrigCredit(r)} />
                    {(r.paymentStatus || 'paid') === 'paid' && onUpdateSale && (
                      <button className="link-btn" style={{ fontSize: 11, color: '#888' }}
                        onClick={() => onUpdateSale(r.id, { paymentStatus: 'credit' })}>→ Credit</button>
                    )}
                    {(r.paymentStatus || 'paid') === 'credit' && onLogPayment && (
                      <button className="link-btn" style={{ fontSize: 11 }} onClick={() => setPayModal(r)}>Log payment</button>
                    )}
                  </div>
                </td>
                <td className="notes">{r.notes || ''}</td>
                <td style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button className="link-btn" onClick={() => setEditSale(r)}>Edit</button>
                  <button className="link-btn" onClick={() => onInvoice(r)}>Invoice</button>
                </td>
              </tr>
            ))}
            {visibleSales.length === 0 && <tr><td colSpan={9} className="empty">{sales.length === 0 ? 'No sales logged yet — record egg or bird sales to build your profit picture.' : 'No sales in this period.'}</td></tr>}
          </tbody>
        </table>
      </div>
      </>}

      {payModal && (
        <LogPaymentModal
          sale={payModal}
          saleAmount={saleOrigCredit(payModal)}
          buyerName={payModal.buyer}
          onClose={() => setPayModal(null)}
          onLogPayment={(payment, fullyPaid) => {
            onLogPayment(payModal.id, payment);
            if (fullyPaid) onUpdateSale(payModal.id, { paymentStatus: 'paid' });
          }}
          onMarkPaid={() => onUpdateSale(payModal.id, { paymentStatus: 'paid' })}
        />
      )}
      {editSale && (
        <SaleForm
          flock={flock}
          prefill={editSale}
          onClose={() => setEditSale(null)}
          onSave={(updated) => { onUpdateSale(editSale.id, updated); setEditSale(null); }}
        />
      )}
    </>
  );
}

function SaleForm({ flock, onClose, onSave, prefill }) {
  const layer = flock.type === 'layer';
  const isEdit = !!prefill;
  const [f, setF] = useState(() => {
    if (prefill) {
      return {
        date: prefill.date || todayISO(),
        item: prefill.item || (layer ? 'Eggs (crates)' : 'Broilers'),
        quantity: prefill.quantity != null ? String(prefill.quantity) : '',
        unitPrice: prefill.unitPrice != null ? String(prefill.unitPrice) : '',
        amount: prefill.amount != null ? String(prefill.amount) : '',
        buyer: prefill.buyer || '',
        notes: prefill.notes || '',
        cashAmount: prefill.cashAmount != null ? String(prefill.cashAmount) : '',
        momoAmount: prefill.momoAmount != null ? String(prefill.momoAmount) : '',
        creditAmount: prefill.creditAmount != null ? String(prefill.creditAmount) : '',
      };
    }
    return { date: todayISO(), item: layer ? 'Eggs (crates)' : 'Broilers', quantity: '', unitPrice: '', amount: '', buyer: '', notes: '', cashAmount: '', momoAmount: '', creditAmount: '' };
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const autoAmount = (Number(f.quantity) || 0) * (Number(f.unitPrice) || 0);
  const amount = f.amount !== '' ? Number(f.amount) : autoAmount;
  const splitTotal = (Number(f.cashAmount) || 0) + (Number(f.momoAmount) || 0) + (Number(f.creditAmount) || 0);
  const splitOk = splitTotal === 0 || Math.abs(splitTotal - amount) < 0.01;
  const hasCreditSplit = (Number(f.creditAmount) || 0) > 0;
  function submit() {
    if (!f.date || (f.quantity === '' && f.amount === '')) return;
    const cash = Number(f.cashAmount) || 0;
    const momo = Number(f.momoAmount) || 0;
    const credit = Number(f.creditAmount) || 0;
    const hasAnySplit = cash + momo + credit > 0;
    onSave({
      date: f.date, item: f.item,
      quantity: f.quantity === '' ? null : Number(f.quantity),
      unitPrice: f.unitPrice === '' ? null : Number(f.unitPrice),
      amount, buyer: f.buyer || null, notes: f.notes || null,
      cashAmount: hasAnySplit ? cash : amount,
      momoAmount: hasAnySplit ? momo : 0,
      creditAmount: hasAnySplit ? credit : 0,
      paymentStatus: hasCreditSplit ? 'credit' : 'paid',
      ...(isEdit ? {} : { id: newId(), payments: [] }),
    });
  }
  return (
    <Modal title={isEdit ? 'Edit sale' : 'Log sale'} sub={amount ? `Amount: GH₵ ${num(amount, 2)}.` : 'Enter quantity × unit price, or type the amount directly.'} onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Item">
          <select value={f.item} onChange={set('item')}>
            {SALE_ITEMS.map((i) => <option key={i}>{i}</option>)}
          </select>
        </Field>
        <Field label="Quantity"><input type="number" step="0.01" value={f.quantity} onChange={set('quantity')} /></Field>
        <Field label="Unit price (GH₵)"><input type="number" step="0.01" value={f.unitPrice} onChange={set('unitPrice')} /></Field>
        <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} placeholder={autoAmount ? `auto ${num(autoAmount, 2)}` : 'or type total'} /></Field>
        <Field label="Buyer"><input value={f.buyer} onChange={set('buyer')} /></Field>
      </div>
      {/* Payment mode split */}
      <div style={{ margin: '10px 0 4px', fontSize: 12, color: '#aaa', fontWeight: 600 }}>
        💰 How was it paid? <span style={{ color: '#666', fontWeight: 400 }}>(split the total across modes — leave blank if all cash)</span>
      </div>
      <div className="form-grid">
        <Field label="💵 Cash (GH₵)"><input type="number" step="0.01" min="0" value={f.cashAmount} onChange={set('cashAmount')} placeholder="0.00" /></Field>
        <Field label="📱 MoMo (GH₵)"><input type="number" step="0.01" min="0" value={f.momoAmount} onChange={set('momoAmount')} placeholder="0.00" /></Field>
        <Field label="📋 Credit (GH₵)"><input type="number" step="0.01" min="0" value={f.creditAmount} onChange={set('creditAmount')} placeholder="0.00" /></Field>
        <Field label="Notes"><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {splitTotal > 0 && !splitOk && (
        <p style={{ color: '#e05c5c', fontSize: 12, margin: '4px 0 8px' }}>
          ⚠️ Split total GH₵ {num(splitTotal, 2)} ≠ sale amount GH₵ {num(amount, 2)}
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit} disabled={splitTotal > 0 && !splitOk}>{isEdit ? 'Update sale' : 'Save sale'}</button>
      </div>
    </Modal>
  );
}

/* ---------------- Reminders ---------------- */

function reminderStatusTag(d) {
  if (d == null) return <span className="tag">no date</span>;
  if (d < 0) return <span className="tag rust">Overdue {Math.abs(d)}d</span>;
  if (d === 0) return <span className="tag gold">Today</span>;
  if (d <= 5) return <span className="tag gold">In {d}d</span>;
  return <span className="tag green">In {d}d</span>;
}

function RemindersTab({ reminders, scope, autoItems, onAdd, onToggle, onDelete, accent }) {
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

function ReminderForm({ scope, onClose, onSave }) {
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

function SyncBar({ sync, user, cloudReady, profileName, farmName, onSetupCloud, onSync, onPull, onSignOut, onSwitchProfile, onEditProfile }) {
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

function AuthScreen({ onSignedIn, onSetupCloud }) {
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

/* ============================================================= */
/* ==================== LITTER & MANURE ======================== */
/* ============================================================= */

function LitterTab({ rows, daysSinceChange, condition, due, manureHarvested, litterCost, onAdd, onEdit, onDelete }) {
  const { askConfirm } = useToastConfirm();
  const conditionTone = condition === 'Wet' || condition === 'Caked' ? 'rust' : condition === 'Damp' ? 'gold' : 'green';
  const toManure = rows.filter((r) => r.action === 'Removed to field');
  const byField = {};
  toManure.forEach((r) => {
    const key = r.toField || 'Unassigned';
    byField[key] = (byField[key] || 0) + (Number(r.quantity) || 0);
  });
  // Batches marked "Stored / composting" haven't gone to a field yet —
  // surface them so it's obvious there's manure waiting to be assigned.
  const awaitingField = toManure.filter((r) => r.toField === 'Stored / composting' || !r.toField);
  const awaitingBags = awaitingField.reduce((s, r) => s + (Number(r.quantity) || 0), 0);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Litter &amp; Manure</h3>
        <button className="btn btn-gold" onClick={onAdd}>+ Log litter</button>
      </div>

      <div className="grid grid-4">
        <StatCard
          title="Litter Age"
          value={daysSinceChange != null ? `${daysSinceChange} days` : '—'}
          tone={due ? 'rust' : daysSinceChange != null ? 'green' : undefined}
          foot={due ? `change overdue (${LITTER_CHANGE_DAYS}d guide)` : `guide: change by ${LITTER_CHANGE_DAYS} days`}
        />
        <StatCard
          title="Condition"
          value={condition || '—'}
          tone={condition ? conditionTone : undefined}
          foot={condition === 'Wet' || condition === 'Caked' ? 'ammonia / footpad risk' : 'last logged condition'}
        />
        <StatCard title="Manure to Fields" value={manureHarvested ? `${num(manureHarvested, 1)} bags` : '—'} tone="green" foot="cleared litter used as manure" />
        <StatCard title="Litter Cost" value={`GH₵ ${num(litterCost, 2)}`} tone="rust" foot="counts toward flock cost" />
      </div>

      {(condition === 'Wet' || condition === 'Caked') && (
        <div className="stale-banner" style={{ marginTop: 16 }}>
          ⚠ <span>
            Litter last logged as <strong>{condition.toLowerCase()}</strong>. Wet or caked litter drives ammonia,
            footpad burn and coccidiosis — turn it, top up with dry material, and check for leaking drinkers.
          </span>
        </div>
      )}

      {awaitingBags > 0 && (
        <div className="stale-banner" style={{ marginTop: 16, borderColor: 'rgba(122, 154, 102, 0.4)' }}>
          🌱 <span>
            <strong>{num(awaitingBags, 1)} bag(s)</strong> across {awaitingField.length} batch{awaitingField.length === 1 ? '' : 'es'} of
            cleared litter {awaitingField.length === 1 ? 'is' : 'are'} not yet assigned to a field:
            {' '}{awaitingField.map((r, i) => (
              <span key={r.id}>
                {i > 0 ? ', ' : ' '}
                <strong>{r.batchLabel || `${num(r.quantity, 1)} bags, ${fmtDate(r.date)}`}</strong>
              </span>
            ))}. Find one below and hit <strong>Edit</strong> to set its field.
          </span>
        </div>
      )}

      {Object.keys(byField).length > 0 && (
        <>
          <p className="section-title">Manure sent to fields</p>
          <div className="grid grid-4">
            {Object.entries(byField).map(([field, qty]) => (
              <StatCard key={field} title={field} value={`${num(qty, 1)} bags`} tone="green" foot="manure applied" />
            ))}
          </div>
        </>
      )}

      <p className="section-title">Litter records</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Action</th><th>Batch</th><th>Material</th><th>Qty (bags)</th><th>Condition</th><th>Cost</th><th>To field</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td>{r.action === 'Removed to field'
                  ? <span className="tag green">{r.action}</span>
                  : r.action}
                </td>
                <td>{r.batchLabel || '—'}</td>
                <td>{r.material || '—'}</td>
                <td className="mono">{r.quantity != null ? num(r.quantity, 1) : '—'}</td>
                <td>{r.condition ? <span className={`tag ${r.condition === 'Wet' || r.condition === 'Caked' ? 'rust' : r.condition === 'Damp' ? 'gold' : 'green'}`}>{r.condition}</span> : '—'}</td>
                <td className="mono">{r.cost != null ? `GH₵ ${num(r.cost, 2)}` : '—'}</td>
                <td>
                  {r.action === 'Removed to field' && (r.toField === 'Stored / composting' || !r.toField)
                    ? <span className="tag gold">Awaiting field</span>
                    : (r.toField || '—')}
                </td>
                <td className="notes">{r.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onEdit(r)}>Edit</button>
                    {onDelete && (
                      <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this litter record?')) onDelete(r.id); }}>Delete</button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={10} className="empty">No litter logged yet — record the material laid, top-ups, condition checks, and manure cleared to your fields.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">
        Log a condition check whenever you walk the house. Dry litter keeps ammonia down and coccidiosis
        pressure low; caked or wet litter is the early warning that something needs fixing.
      </p>
    </>
  );
}

function LitterForm({ entry, fields, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    date: entry?.date || todayISO(),
    action: entry?.action || 'Top-up',
    material: entry?.material || 'Sawdust',
    quantity: entry?.quantity ?? '',
    condition: entry?.condition || 'Dry',
    cost: entry?.cost ?? '',
    toField: entry?.toField || '',
    batchLabel: entry?.batchLabel || '',
    notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const isManure = f.action === 'Removed to field';
  function submit() {
    if (!f.date) return;
    onSave({
      id: entry?.id || newId(), date: f.date, action: f.action,
      material: isManure ? (f.material || null) : f.material,
      quantity: f.quantity === '' ? null : Number(f.quantity),
      condition: isManure ? null : f.condition,
      cost: f.cost === '' ? null : Number(f.cost),
      toField: isManure ? (f.toField || null) : null,
      batchLabel: isManure ? (f.batchLabel || null) : null,
      notes: f.notes || null,
    });
  }
  return (
    <Modal
      title={isEdit ? 'Edit litter record' : 'Log litter'}
      sub={isEdit && isManure
        ? 'Assign this batch to a field now that you know where it\'s going, or update anything else.'
        : (isManure ? 'Cleared litter going to the fields as manure.' : 'Litter laid, topped up, turned, or checked.')}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Action">
          <select value={f.action} onChange={set('action')}>
            {LITTER_ACTIONS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </Field>
        <Field label="Material">
          <select value={f.material} onChange={set('material')}>
            {LITTER_MATERIALS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Quantity (bags)"><input type="number" step="0.5" value={f.quantity} onChange={set('quantity')} /></Field>
        {isManure ? (
          <>
            <Field label="Batch label">
              <input
                value={f.batchLabel} onChange={set('batchLabel')}
                placeholder="e.g. Broiler coop, 1 Aug clean-out"
              />
            </Field>
            <Field label="To field">
              <select value={f.toField} onChange={set('toField')}>
                <option value="">— choose field —</option>
                {fields.map((fl) => <option key={fl.id} value={fl.name}>{fl.name}</option>)}
                <option value="Stored / composting">Stored / composting</option>
              </select>
            </Field>
          </>
        ) : (
          <Field label="Condition">
            <select value={f.condition} onChange={set('condition')}>
              {LITTER_CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        )}
        <Field label="Cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} placeholder={isManure ? 'cartage, optional' : 'sawdust purchase'} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {isManure && (
        <p className="stat-foot" style={{ marginTop: 4 }}>
          Compost or age poultry manure before applying near young plants — fresh litter is high in
          ammonia and can scorch roots.
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : 'Save'}</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ================= FEED MIX / RATION CALCULATOR ============== */
/* ============================================================= */

function starterMix(flockType) {
  // Sensible opening blend per 100 kg — the farmer tunes from here.
  // Both land inside their target protein/calcium/energy bands.
  if (flockType === 'broiler') {
    return { maize: 63, bran: 1, broilerconc: 28, soya: 5, oil: 2, salt: 1 };
  }
  return { maize: 58, bran: 8, layerconc: 30, oyster: 3, salt: 1 };
}

function FeedMixTab({ recipes, flock, onSave, onDelete }) {
  const [target, setTarget] = useState(flock.type === 'broiler' ? 'broiler_finisher' : 'layer');
  const [batchKg, setBatchKg] = useState(100);
  const [parts, setParts] = useState(() => starterMix(flock.type));
  const [prices, setPrices] = useState(() => {
    const p = {};
    INGREDIENTS.forEach((i) => { p[i.id] = i.defaultPrice; });
    return p;
  });
  const [bagPrice, setBagPrice] = useState(400);   // what a 50kg bag of compound feed costs
  const [recipeName, setRecipeName] = useState('');

  const used = INGREDIENTS.filter((i) => Number(parts[i.id]) > 0);
  const totalParts = used.reduce((s, i) => s + Number(parts[i.id] || 0), 0);

  // Weighted nutrient values across the blend.
  const calc = useMemo(() => {
    if (!totalParts) return null;
    let protein = 0, calcium = 0, energy = 0, cost = 0;
    used.forEach((i) => {
      const share = Number(parts[i.id]) / totalParts;
      protein += i.protein * share;
      calcium += i.calcium * share;
      energy += i.energy * share;
      cost += (Number(prices[i.id]) || 0) * share;
    });
    return { protein, calcium, energy, costPerKg: cost };
  }, [parts, prices, totalParts, used]);

  const t = RATION_TARGETS[target];
  const inRange = (v, [lo, hi]) => v >= lo && v <= hi;
  const tone = (v, range) => (inRange(v, range) ? 'green' : 'rust');

  const bagCostPerKg = Number(bagPrice) / 50;
  const savingPerKg = calc ? bagCostPerKg - calc.costPerKg : null;
  const batchCost = calc ? calc.costPerKg * Number(batchKg || 0) : null;
  const batchSaving = savingPerKg != null ? savingPerKg * Number(batchKg || 0) : null;

  const scale = totalParts ? Number(batchKg || 0) / totalParts : 0;

  function setPart(id, v) { setParts({ ...parts, [id]: v }); }
  function setPrice(id, v) { setPrices({ ...prices, [id]: v }); }

  function saveThis() {
    if (!recipeName.trim() || !calc) return;
    onSave({
      id: newId(), name: recipeName.trim(), target, batchKg: Number(batchKg),
      parts: { ...parts }, prices: { ...prices },
      protein: calc.protein, calcium: calc.calcium, energy: calc.energy,
      costPerKg: calc.costPerKg, savedOn: todayISO(), flockId: flock.id,
    });
    setRecipeName('');
  }

  function loadRecipe(r) {
    setTarget(r.target); setBatchKg(r.batchKg); setParts(r.parts); setPrices(r.prices);
  }

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Feed Mix Calculator</h3>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select value={target} onChange={(e) => setTarget(e.target.value)} className="inline-select">
            {Object.entries(RATION_TARGETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <button className="btn" onClick={() => setParts(starterMix(flock.type))}>Reset blend</button>
        </div>
      </div>

      <div className="grid grid-4">
        <StatCard
          title="Protein"
          value={calc ? `${num(calc.protein, 1)}%` : '—'}
          tone={calc ? tone(calc.protein, t.protein) : undefined}
          foot={`target ${t.protein[0]}–${t.protein[1]}%`}
        />
        <StatCard
          title="Calcium"
          value={calc ? `${num(calc.calcium, 2)}%` : '—'}
          tone={calc ? tone(calc.calcium, t.calcium) : undefined}
          foot={`target ${t.calcium[0]}–${t.calcium[1]}%`}
        />
        <StatCard
          title="Energy (ME)"
          value={calc ? `${num(calc.energy)} Kcal` : '—'}
          tone={calc ? tone(calc.energy, t.energy) : undefined}
          foot={`target ${t.energy[0]}–${t.energy[1]}`}
        />
        <StatCard
          title="Your Cost / kg"
          value={calc ? `GH₵ ${num(calc.costPerKg, 2)}` : '—'}
          tone={savingPerKg > 0 ? 'green' : 'rust'}
          foot={savingPerKg != null ? `bagged feed: GH₵ ${num(bagCostPerKg, 2)}/kg` : ''}
        />
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <div className="panel-head"><h3>What you save</h3></div>
        <div className="mix-compare">
          <div className="field" style={{ maxWidth: 220 }}>
            <label>Bagged feed price (GH₵ / 50kg bag)</label>
            <input type="number" value={bagPrice} onChange={(e) => setBagPrice(e.target.value)} />
          </div>
          <div className="field" style={{ maxWidth: 180 }}>
            <label>Batch size (kg)</label>
            <input type="number" value={batchKg} onChange={(e) => setBatchKg(e.target.value)} />
          </div>
          <div className="mix-saving">
            {savingPerKg != null && (
              savingPerKg > 0 ? (
                <>
                  <div className="stat-value green">GH₵ {num(batchSaving, 2)}</div>
                  <p className="stat-foot">
                    saved on a {num(batchKg)} kg batch (GH₵ {num(savingPerKg, 2)}/kg cheaper).
                    Batch costs you GH₵ {num(batchCost, 2)}.
                  </p>
                </>
              ) : (
                <>
                  <div className="stat-value rust">GH₵ {num(Math.abs(batchSaving), 2)} more</div>
                  <p className="stat-foot">
                    Mixing is costing more than bagged feed right now — usually means maize prices are high.
                  </p>
                </>
              )
            )}
          </div>
        </div>
      </div>

      <p className="section-title">Blend &amp; ingredient prices</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Ingredient</th><th>Parts (per 100)</th><th>Price GH₵/kg</th><th>Weigh out</th><th>Protein %</th><th>Calcium %</th><th>Cost in batch</th></tr>
          </thead>
          <tbody>
            {INGREDIENTS.map((i) => {
              const p = Number(parts[i.id]) || 0;
              const kg = p * scale;
              return (
                <tr key={i.id}>
                  <td>{i.name}</td>
                  <td>
                    <input
                      className="mini-input" type="number" step="0.5" value={parts[i.id] ?? ''}
                      onChange={(e) => setPart(i.id, e.target.value)} placeholder="0"
                    />
                  </td>
                  <td>
                    <input
                      className="mini-input" type="number" step="0.1" value={prices[i.id] ?? ''}
                      onChange={(e) => setPrice(i.id, e.target.value)}
                    />
                  </td>
                  <td className="mono">{p > 0 ? `${num(kg, 1)} kg` : '—'}</td>
                  <td className="mono">{num(i.protein, 1)}</td>
                  <td className="mono">{num(i.calcium, 2)}</td>
                  <td className="mono">{p > 0 ? `GH₵ ${num(kg * (Number(prices[i.id]) || 0), 2)}` : '—'}</td>
                </tr>
              );
            })}
            <tr>
              <td><strong>Total</strong></td>
              <td className="mono"><strong>{num(totalParts, 1)}</strong></td>
              <td></td>
              <td className="mono"><strong>{num(Number(batchKg) || 0, 1)} kg</strong></td>
              <td colSpan={2}></td>
              <td className="mono"><strong>{batchCost != null ? `GH₵ ${num(batchCost, 2)}` : '—'}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <div className="panel-head"><h3>Save this recipe</h3></div>
        <div className="mix-compare">
          <div className="field" style={{ maxWidth: 300 }}>
            <label>Recipe name</label>
            <input value={recipeName} onChange={(e) => setRecipeName(e.target.value)} placeholder="e.g. Layer mix — Aug maize price" />
          </div>
          <button className="btn btn-gold" onClick={saveThis} style={{ alignSelf: 'flex-end' }}>Save recipe</button>
        </div>
        {recipes.length > 0 && (
          <div className="table-wrap" style={{ marginTop: 14 }}>
            <table className="data">
              <thead>
                <tr><th>Recipe</th><th>Target</th><th>Protein</th><th>Calcium</th><th>Cost/kg</th><th>Saved</th><th></th></tr>
              </thead>
              <tbody>
                {recipes.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{RATION_TARGETS[r.target]?.label || r.target}</td>
                    <td className="mono">{num(r.protein, 1)}%</td>
                    <td className="mono">{num(r.calcium, 2)}%</td>
                    <td className="mono">GH₵ {num(r.costPerKg, 2)}</td>
                    <td className="mono">{fmtDate(r.savedOn)}</td>
                    <td>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button className="link-btn" onClick={() => loadRecipe(r)}>Load</button>
                        <button className="link-btn rust" onClick={() => onDelete(r.id)}>Delete</button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="stale-banner" style={{ marginTop: 18 }}>
        ⚠ <span>
          Nutrient figures here are typical book values used to compare blends and catch a bad ratio —
          they are not a lab analysis. <strong>Always follow the inclusion rate printed on your concentrate bag</strong>,
          since brands differ. And check your maize: mouldy maize carries aflatoxin, which quietly cuts
          laying, weakens shells, and can kill birds — no calculator can see that.
        </span>
      </div>
    </>
  );
}

/* ============================================================= */
/* =================== WHOLE FARM WORKSPACE ==================== */
/* ============================================================= */

const EXPENSE_CATEGORIES = ['Labour', 'Transport', 'Utilities', 'Repairs & maintenance', 'Equipment', 'Rent', 'Other'];
const FUEL_TYPES = ['Petrol', 'Diesel', 'Kerosene'];
const FUEL_EQUIPMENT = ['Generator', 'Water pump', 'Vehicle', 'Tiller / cultivator', 'Motorbike', 'Other'];

const BSF_SUBSTRATES = ['Poultry manure', 'Goat manure', 'Kitchen / vegetable scraps', 'Mixed', 'Other'];
const BSF_USES = ['Fed fresh to poultry', 'Dried & stored', 'Sold', 'Other'];
const BSF_CYCLE_DAYS = 42; // typical egg-to-adult cycle; larvae are usually harvest-ready well before this

/** Days a batch has been running, and whether it's likely nearing
    harvest-ready — a loose guide, not a hard rule, since temperature and
    substrate change how fast larvae mature. */
function bsfBatchStatus(batch, asOf = todayISO()) {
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
function ownerLoanBalance(loan, repayments, asOf = todayISO()) {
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
const PAY_TYPES = ['Daily', 'Weekly', 'Monthly'];
const PAY_INTERVAL_DAYS = { Daily: 1, Weekly: 7, Monthly: 30 };
const PAYMENT_METHODS = ['Cash', 'Mobile Money', 'Bank'];
const PAYMENT_KINDS = ['Wage', 'Advance', 'Repaid in cash', 'Worked off'];

/** How a payment affects farm cost. Advances are real cash out when given;
    working an advance off isn't new cash, so it doesn't touch cost again. */
function paymentCostImpact(kind, amount) {
  const amt = Number(amount) || 0;
  if (kind === 'Wage' || kind === 'Advance') return amt;
  if (kind === 'Repaid in cash') return -amt;
  return 0; // 'Worked off'
}

/** How a payment affects the advance balance a staff member owes the farm. */
function paymentBalanceImpact(kind, amount) {
  const amt = Number(amount) || 0;
  if (kind === 'Advance') return amt;
  if (kind === 'Repaid in cash' || kind === 'Worked off') return -amt;
  return 0; // 'Wage'
}

function staffBalanceOwed(expenses, staffId) {
  return (expenses || [])
    .filter((e) => e.staffId === staffId)
    .reduce((s, e) => s + (Number(e.balanceAmount) || 0), 0);
}

/** The raw amount the farmer typed in, recovered from wherever it's stored —
    'Worked off' has zero cost impact, so its value only lives in
    balanceAmount; everything else stores it (signed) in amount. */
function paymentRawAmount(p) {
  const source = p.paymentKind === 'Worked off' ? p.balanceAmount : p.amount;
  return Math.abs(Number(source) || 0);
}

/** When this staff member's next payment is expected, based on their pay
    type and the last wage actually logged (or their start date if none yet). */
function nextPaymentDue(staff, expenses) {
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
const CAPEX_CATEGORIES = [
  'Insect net house', 'Poultry coop / house', 'Irrigation / drip system',
  'Borehole / water', 'Fencing', 'Store / shed', 'Equipment', 'Other structure',
];

/* Typical working lives, used as sensible defaults. Editable per item. */
const CAPEX_DEFAULT_LIFE = {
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
function chargedToDate(item, asOf = todayISO()) {
  const amount = Number(item.amount) || 0;
  const life = Number(item.usefulLifeYears) || 1;
  const days = Math.max(0, daysBetween(item.date, asOf));
  return Math.min(amount, amount * (days / 365) / life);
}

function bookValue(item, asOf = todayISO()) {
  return Math.max(0, (Number(item.amount) || 0) - chargedToDate(item, asOf));
}

function annualCharge(item) {
  const life = Number(item.usefulLifeYears) || 1;
  return (Number(item.amount) || 0) / life;
}

/* ---------------- Export Center dataset definitions ---------------- */

function buildExportDatasets(data) {
  const p = data.pepper || {};
  const g = data.goats || {};
  const flockName = (id) => (data.flocks || []).find((f) => f.id === id)?.flockName || id || '—';
  const fieldName = (id) => (p.fields || []).find((f) => f.id === id)?.name || id || '—';
  const staffName = (id) => (data.staff || []).find((s) => s.id === id)?.name || '—';
  const goatName = (id) => { const a = (g.animals || []).find((x) => x.id === id); return a ? (a.name || a.tag) : '—'; };

  return [
    {
      key: 'dailyLog', label: 'Poultry — Daily Log', rows: data.dailyLog || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'birdAge', label: 'Bird Age' }, { key: 'opening', label: 'Opening' },
        { key: 'mortality', label: 'Mortality' }, { key: 'mortalityCause', label: 'Cause' },
        { key: 'culls', label: 'Culls' }, { key: 'closing', label: 'Closing' },
        { key: 'feedGiven', label: 'Feed Given (kg)' }, { key: 'waterGiven', label: 'Water (L)' },
        { key: 'lightHours', label: 'Light (h)' }, { key: 'eggs', label: 'Eggs' },
        { key: 'eggsCracked', label: 'Eggs Cracked' }, { key: 'medication', label: 'Medication' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'feed', label: 'Poultry — Feed Purchases', rows: data.feed || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'feedType', label: 'Feed Type' }, { key: 'purchased', label: 'Purchased (kg)' },
        { key: 'adjustment', label: 'Adjustment (kg)' }, { key: 'cost', label: 'Cost (GH₵)' },
        { key: 'supplier', label: 'Supplier' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'meds', label: 'Poultry — Medications', rows: data.meds || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'drug', label: 'Drug' }, { key: 'purpose', label: 'Purpose' }, { key: 'dosage', label: 'Dosage' },
        { key: 'start', label: 'Start' }, { key: 'end', label: 'End' }, { key: 'duration', label: 'Duration (d)' },
        { key: 'daysGiven', label: 'Days Given', get: (r) => (r.daysGiven || []).length },
        { key: 'by', label: 'By' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'vax', label: 'Poultry — Vaccinations', rows: data.vax || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'disease', label: 'Disease' }, { key: 'vaccine', label: 'Vaccine' }, { key: 'method', label: 'Method' },
        { key: 'status', label: 'Status', get: (r) => r.status || 'done' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'weightSamples', label: 'Poultry — Growth Samples', rows: data.weightSamples || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'sampleSize', label: 'Sample Size' }, { key: 'avgWeightG', label: 'Avg Weight (g)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'sales', label: 'Poultry — Sales', rows: data.sales || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'item', label: 'Item' }, { key: 'quantity', label: 'Quantity' }, { key: 'unitPrice', label: 'Unit Price' },
        { key: 'amount', label: 'Amount (GH₵)' }, { key: 'buyer', label: 'Buyer' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'litter', label: 'Poultry — Litter & Manure', rows: data.litter || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'flockId', label: 'Flock', get: (r) => flockName(r.flockId) },
        { key: 'action', label: 'Action' }, { key: 'material', label: 'Material' }, { key: 'quantity', label: 'Qty (bags)' },
        { key: 'condition', label: 'Condition' }, { key: 'cost', label: 'Cost (GH₵)' },
        { key: 'toField', label: 'To Field' }, { key: 'batchLabel', label: 'Batch Label' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'scouting', label: 'Bell Pepper — Scouting', rows: p.scouting || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'fieldId', label: 'Field', get: (r) => fieldName(r.fieldId) },
        { key: 'pest', label: 'Pest / Issue' }, { key: 'severity', label: 'Severity' },
        { key: 'pctAffected', label: '% Affected' }, { key: 'action', label: 'Action' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'sprays', label: 'Bell Pepper — Spray & Fertigation', rows: p.sprays || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'fieldId', label: 'Field', get: (r) => fieldName(r.fieldId) },
        { key: 'type', label: 'Type' }, { key: 'product', label: 'Product' }, { key: 'activeIngredient', label: 'Active Ingredient' },
        { key: 'rate', label: 'Rate' }, { key: 'cost', label: 'Cost (GH₵)' }, { key: 'phiDays', label: 'PHI (d)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'harvests', label: 'Bell Pepper — Harvest & Sales', rows: p.harvests || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'fieldId', label: 'Field', get: (r) => fieldName(r.fieldId) },
        { key: 'weightKg', label: 'Weight (kg)' }, { key: 'grade', label: 'Grade' }, { key: 'pricePerKg', label: 'Price/kg' },
        { key: 'buyer', label: 'Buyer' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'manureReadings', label: 'Bell Pepper — Manure Readings', rows: p.manureReadings || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'location', label: 'Location' }, { key: 'moisture', label: 'Moisture %' },
        { key: 'ec', label: 'EC' }, { key: 'ph', label: 'pH' }, { key: 'n', label: 'N' }, { key: 'p', label: 'P' }, { key: 'k', label: 'K' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'soilReadings', label: 'Bell Pepper — Soil Readings', rows: p.soilReadings || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'fieldId', label: 'Field', get: (r) => fieldName(r.fieldId) },
        { key: 'location', label: 'Location' }, { key: 'moisture', label: 'Moisture %' },
        { key: 'ec', label: 'EC' }, { key: 'ph', label: 'pH' }, { key: 'n', label: 'N' }, { key: 'p', label: 'P' }, { key: 'k', label: 'K' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'batches', label: 'Bell Pepper — Planting Batches', rows: p.batches || [],
      columns: [
        { key: 'fieldId', label: 'Field', get: (r) => fieldName(r.fieldId) }, { key: 'batchLabel', label: 'Batch' },
        { key: 'variety', label: 'Variety' }, { key: 'transplantDate', label: 'Transplanted' },
        { key: 'closedDate', label: 'Closed' }, { key: 'plantCount', label: 'Plants' },
        { key: 'setupCost', label: 'Setup Cost (GH₵)' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'nurseryBatches', label: 'Bell Pepper — Nursery', rows: p.nurseryBatches || [],
      columns: [
        { key: 'batchLabel', label: 'Batch' }, { key: 'variety', label: 'Variety' }, { key: 'seedSowDate', label: 'Sown' },
        { key: 'method', label: 'Method' }, { key: 'quantitySown', label: 'Qty Sown' },
        { key: 'germinationDate', label: 'Germination Date' }, { key: 'germinationPct', label: 'Germination %' },
        { key: 'expectedNurseryDays', label: 'Expected Days' }, { key: 'status', label: 'Status' },
        { key: 'transplantedDate', label: 'Transplanted' },
        { key: 'transplantedToFieldId', label: 'Transplanted To', get: (r) => (r.transplantedToFieldId ? fieldName(r.transplantedToFieldId) : '') },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'inputs', label: 'Bell Pepper — Input Stock', rows: p.inputs || [],
      columns: [
        { key: 'name', label: 'Name' }, { key: 'type', label: 'Type' }, { key: 'activeIngredient', label: 'Active Ingredient' },
        { key: 'quantity', label: 'Quantity' }, { key: 'unit', label: 'Unit' }, { key: 'reorderAt', label: 'Reorder At' },
        { key: 'unitCost', label: 'Unit Cost (GH₵)' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'expenses', label: 'Whole Farm — Expenses, Fuel & Structures', rows: data.expenses || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'category', label: 'Category' }, { key: 'description', label: 'Description' },
        { key: 'amount', label: 'Amount (GH₵)' }, { key: 'capital', label: 'Structure?', get: (r) => (r.capital ? 'Yes' : 'No') },
        { key: 'usefulLifeYears', label: 'Useful Life (yr)' }, { key: 'scope', label: 'Enterprise' }, { key: 'target', label: 'Target' },
        { key: 'staffId', label: 'Staff', get: (r) => (r.staffId ? staffName(r.staffId) : '') },
        { key: 'liters', label: 'Fuel Liters' }, { key: 'pricePerLiter', label: 'Fuel Price/L' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'staff', label: 'Whole Farm — Staff', rows: data.staff || [],
      columns: [
        { key: 'name', label: 'Name' }, { key: 'role', label: 'Role' }, { key: 'phone', label: 'Phone' },
        { key: 'payType', label: 'Pay Type' }, { key: 'rate', label: 'Rate (GH₵)' }, { key: 'startDate', label: 'Started' },
        { key: 'status', label: 'Status' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'invoices', label: 'Whole Farm — Invoices & Receipts', rows: data.invoices || [],
      columns: [
        { key: 'docNumber', label: 'No.' }, { key: 'kind', label: 'Type' }, { key: 'date', label: 'Date' },
        { key: 'buyerName', label: 'Buyer' }, { key: 'buyerPhone', label: 'Phone' }, { key: 'item', label: 'Item' },
        { key: 'quantity', label: 'Qty' }, { key: 'unitPrice', label: 'Unit Price' }, { key: 'amount', label: 'Amount (GH₵)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'bsf', label: 'Whole Farm — BSF Larvae', rows: (data.bsf?.batches || []),
      columns: [
        { key: 'batchLabel', label: 'Batch' }, { key: 'startDate', label: 'Started' },
        { key: 'substrateType', label: 'Substrate' }, { key: 'substrateKg', label: 'Substrate (kg)' },
        { key: 'harvestDate', label: 'Harvested' }, { key: 'larvaeHarvestedKg', label: 'Larvae (kg)' },
        { key: 'driedKg', label: 'Dried (kg)' }, { key: 'usedFor', label: 'Used For' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'ownerLoans', label: 'Whole Farm — Owner Loans', rows: (data.ownerLoans?.loans || []),
      columns: [
        { key: 'label', label: 'Loan' }, { key: 'date', label: 'Date' }, { key: 'principal', label: 'Principal (GH₵)' },
        { key: 'interestRatePct', label: 'Rate (%/yr)' }, { key: 'scope', label: 'Enterprise' }, { key: 'target', label: 'Target' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'loanRepayments', label: 'Whole Farm — Loan Repayments', rows: (data.ownerLoans?.repayments || []),
      columns: [
        { key: 'date', label: 'Date' }, { key: 'loanId', label: 'Loan ID' }, { key: 'amount', label: 'Amount (GH₵)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'customFarms', label: 'My Farms — Registry', rows: (data.customFarms || []),
      columns: [
        { key: 'name', label: 'Farm' }, { key: 'category', label: 'Category' }, { key: 'subtype', label: 'Type' },
        { key: 'startDate', label: 'Started' }, { key: 'location', label: 'Location' }, { key: 'status', label: 'Status' },
        { key: 'headcount', label: 'Headcount' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'customFarmFields', label: 'My Farms — Fields',
      rows: (data.customFarms || []).flatMap((f) => (f.fields || []).map((fl) => ({ ...fl, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'name', label: 'Field' }, { key: 'sizeAcres', label: 'Size (acres)' },
        { key: 'transplantDate', label: 'Planted' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'customFarmScouting', label: 'My Farms — Scouting',
      rows: (data.customFarms || []).flatMap((f) => (f.scouting || []).map((e) => ({ ...e, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'date', label: 'Date' }, { key: 'severity', label: 'Severity' },
        { key: 'notes', label: 'Observation' },
      ],
    },
    {
      key: 'customFarmHarvests', label: 'My Farms — Harvests',
      rows: (data.customFarms || []).flatMap((f) => (f.harvests || []).map((e) => ({ ...e, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'date', label: 'Date' }, { key: 'quantityKg', label: 'Quantity (kg)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'customFarmHealth', label: 'My Farms — Livestock Health',
      rows: (data.customFarms || []).flatMap((f) => (f.healthLog || []).map((e) => ({ ...e, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'date', label: 'Date' }, { key: 'type', label: 'Type' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'customFarmFeed', label: 'My Farms — Livestock Feed',
      rows: (data.customFarms || []).flatMap((f) => (f.feedLog || []).map((e) => ({ ...e, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'date', label: 'Date' }, { key: 'feedType', label: 'Feed' },
        { key: 'quantityKg', label: 'Quantity (kg)' }, { key: 'cost', label: 'Cost (GHS)' },
      ],
    },
    {
      key: 'customFarmSales', label: 'My Farms — Livestock Sales',
      rows: (data.customFarms || []).flatMap((f) => (f.salesLog || []).map((e) => ({ ...e, farmName: f.name }))),
      columns: [
        { key: 'farmName', label: 'Farm' }, { key: 'date', label: 'Date' }, { key: 'quantity', label: 'Quantity' },
        { key: 'amount', label: 'Amount (GHS)' }, { key: 'buyer', label: 'Buyer' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatAnimals', label: 'Goats — Herd Registry', rows: g.animals || [],
      columns: [
        { key: 'tag', label: 'Tag' }, { key: 'name', label: 'Name' }, { key: 'sex', label: 'Sex' },
        { key: 'breed', label: 'Breed' }, { key: 'dob', label: 'DOB' }, { key: 'source', label: 'Source' },
        { key: 'acquiredDate', label: 'Acquired' }, { key: 'cost', label: 'Cost (GH₵)' },
        { key: 'sireId', label: 'Sire', get: (r) => (r.sireId ? goatName(r.sireId) : '') },
        { key: 'damId', label: 'Dam', get: (r) => (r.damId ? goatName(r.damId) : '') },
        { key: 'bloodline', label: 'Bloodline' }, { key: 'status', label: 'Status' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatHeats', label: 'Goats — Heat Observations', rows: g.heats || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'doeId', label: 'Doe', get: (r) => goatName(r.doeId) },
        { key: 'intensity', label: 'Intensity' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatMatings', label: 'Goats — Matings', rows: g.matings || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'doeId', label: 'Doe', get: (r) => goatName(r.doeId) },
        { key: 'buckId', label: 'Buck', get: (r) => goatName(r.buckId) },
        { key: 'inbreedingLevel', label: 'Pedigree Check' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatKiddings', label: 'Goats — Kiddings', rows: g.kiddings || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'doeId', label: 'Doe', get: (r) => goatName(r.doeId) },
        { key: 'liveKids', label: 'Live Kids' }, { key: 'stillborn', label: 'Stillborn' },
        { key: 'males', label: 'Males' }, { key: 'females', label: 'Females' },
        { key: 'avgBirthWeightKg', label: 'Avg Birth Weight (kg)' }, { key: 'complications', label: 'Complications' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatKidMortality', label: 'Goats — Kid Mortality', rows: g.kidMortality || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'doeId', label: 'Dam', get: (r) => goatName(r.doeId) },
        { key: 'cause', label: 'Cause' }, { key: 'stage', label: 'Stage' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatHealth', label: 'Goats — Health Log', rows: g.health || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'animalId', label: 'Animal', get: (r) => goatName(r.animalId) },
        { key: 'type', label: 'Type' }, { key: 'product', label: 'Product' }, { key: 'dosage', label: 'Dosage' },
        { key: 'score', label: 'Score' }, { key: 'diagnosis', label: 'Diagnosis' }, { key: 'cost', label: 'Cost (GH₵)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatWeights', label: 'Goats — Weight Samples', rows: g.weights || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'animalId', label: 'Animal', get: (r) => goatName(r.animalId) },
        { key: 'weightKg', label: 'Weight (kg)' }, { key: 'notes', label: 'Notes' },
      ],
    },
    {
      key: 'goatSales', label: 'Goats — Sales', rows: g.sales || [],
      columns: [
        { key: 'date', label: 'Date' }, { key: 'animalId', label: 'Animal', get: (r) => goatName(r.animalId) },
        { key: 'buyer', label: 'Buyer' }, { key: 'weightKg', label: 'Weight (kg)' }, { key: 'price', label: 'Price (GH₵)' },
        { key: 'notes', label: 'Notes' },
      ],
    },
  ];
}

function ExportCenterTab({ data, onNewInvoice, onDeleteInvoice }) {
  const { showToast, askConfirm } = useToastConfirm();
  const datasets = useMemo(() => buildExportDatasets(data), [data]);
  const nonEmpty = datasets.filter((d) => d.rows.length > 0);
  const invoices = [...(data.invoices || [])].sort((a, b) => new Date(b.date) - new Date(a.date));

  function exportOne(ds) {
    const csv = toCSV(ds.rows, ds.columns);
    downloadCSV(`ai-farms-${ds.key}-${todayISO()}.csv`, csv);
  }

  function exportAll() {
    if (!nonEmpty.length) {
      showToast('Nothing to export yet — add some records first.');
      return;
    }
    nonEmpty.forEach((ds, i) => setTimeout(() => exportOne(ds), i * 250));
    showToast(`Downloading ${nonEmpty.length} CSV file(s) — allow multiple downloads if your browser asks.`, 'green');
  }

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Documents</h3>
        <button className="btn btn-green" onClick={onNewInvoice}>+ New Invoice / Receipt</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 14 }}>
        Every sale in Sales &amp; Profit and Harvest &amp; Sales has an <strong>Invoice</strong> button that
        pre-fills one of these from the record — or start a blank one here for anything not logged yet.
      </p>
      {invoices.length > 0 && (
        <div className="table-wrap" style={{ marginBottom: 24 }}>
          <table className="data">
            <thead><tr><th>No.</th><th>Type</th><th>Date</th><th>Buyer</th><th>Item</th><th>Amount</th><th></th></tr></thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id}>
                  <td className="mono">{i.docNumber}</td>
                  <td><span className={`tag ${i.kind === 'receipt' ? 'green' : 'gold'}`}>{i.kind === 'receipt' ? 'Receipt' : 'Invoice'}</span></td>
                  <td className="mono">{fmtDate(i.date)}</td>
                  <td>{i.buyerName}</td>
                  <td>{i.item}</td>
                  <td className="mono">GH₵ {num(i.amount, 2)}</td>
                  <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this record? The buyer keeps any copy already printed.')) onDeleteInvoice(i.id); }}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Export Center</h3>
        <button className="btn btn-gold" onClick={exportAll} disabled={!nonEmpty.length}>⤓ Export everything</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 18 }}>
        Each dataset downloads as its own CSV file — opens straight in Excel, Google Sheets, or any
        spreadsheet app. Useful for your own analysis, or handing records to a bank, buyer, or co-op.
      </p>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Dataset</th><th>Records</th><th></th></tr></thead>
          <tbody>
            {datasets.map((ds) => (
              <tr key={ds.key}>
                <td>{ds.label}</td>
                <td className="mono">{num(ds.rows.length)}</td>
                <td>
                  <button className="link-btn" disabled={!ds.rows.length} onClick={() => exportOne(ds)}>
                    {ds.rows.length ? 'Export CSV' : 'No data'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ============================================================= */
/* ===================== INVOICE / RECEIPT ======================= */
/* ============================================================= */

/**
 * A printable invoice or receipt. The preview IS what prints — a
 * `.invoice-print` wrapper plus a print stylesheet hides everything else on
 * the page, so "Print / Save as PDF" uses the phone's own print dialog
 * (Android's has "Save as PDF" built in) rather than a bundled PDF library.
 */
function InvoiceModal({ prefill, invoices, farmProfile, onSave, onClose }) {
  const [kind, setKind] = useState(prefill?.kind || 'invoice'); // 'invoice' | 'receipt'
  const [f, setF] = useState({
    date: prefill?.date || todayISO(),
    buyerName: prefill?.buyerName || '',
    buyerPhone: prefill?.buyerPhone || '',
    item: prefill?.item || '',
    quantity: prefill?.quantity ?? '',
    unitPrice: prefill?.unitPrice ?? '',
    amount: prefill?.amount ?? '',
    notes: prefill?.notes || '',
  });
  const [docNumber, setDocNumber] = useState(() => nextInvoiceNumber(invoices, kind, f.date));

  function switchKind(next) {
    setKind(next);
    setDocNumber(nextInvoiceNumber(invoices, next, f.date));
  }

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const autoAmount = (Number(f.quantity) || 0) * (Number(f.unitPrice) || 0);
  const amount = f.amount !== '' ? Number(f.amount) : autoAmount;
  const paid = kind === 'receipt';

  function handlePrint() {
    if (!f.buyerName || !f.item) return;
    onSave({
      id: newId(), kind, docNumber, date: f.date,
      buyerName: f.buyerName, buyerPhone: f.buyerPhone || null,
      item: f.item, quantity: f.quantity === '' ? null : Number(f.quantity),
      unitPrice: f.unitPrice === '' ? null : Number(f.unitPrice),
      amount, notes: f.notes || null,
    });
    // Let the saved state settle before the browser's print dialog opens.
    setTimeout(() => window.print(), 50);
  }

  return (
    <div className="confirm-overlay" onClick={onClose}>
      <div className="invoice-shell" onClick={(e) => e.stopPropagation()}>
        <div className="invoice-editor no-print">
          <div className="panel-head" style={{ marginBottom: 12 }}>
            <h3 style={{ fontSize: 16 }}>New {kind === 'receipt' ? 'Receipt' : 'Invoice'}</h3>
            <button className="link-btn" onClick={onClose}>Close</button>
          </div>
          <div className="kind-toggle">
            <button className={kind === 'invoice' ? 'active' : ''} onClick={() => switchKind('invoice')}>Invoice (payment due)</button>
            <button className={kind === 'receipt' ? 'active' : ''} onClick={() => switchKind('receipt')}>Receipt (paid)</button>
          </div>
          <div className="form-grid">
            <Field label="Doc number"><input value={docNumber} onChange={(e) => setDocNumber(e.target.value)} /></Field>
            <Field label="Date"><input type="date" value={f.date} onChange={(e) => { set('date')(e); setDocNumber(nextInvoiceNumber(invoices, kind, e.target.value)); }} /></Field>
            <Field label="Buyer name"><input value={f.buyerName} onChange={set('buyerName')} /></Field>
            <Field label="Buyer phone"><input value={f.buyerPhone} onChange={set('buyerPhone')} /></Field>
            <Field label="Item"><input value={f.item} onChange={set('item')} /></Field>
            <Field label="Quantity"><input type="number" value={f.quantity} onChange={set('quantity')} /></Field>
            <Field label="Unit price (GH₵)"><input type="number" step="0.01" value={f.unitPrice} onChange={set('unitPrice')} /></Field>
            <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} placeholder={autoAmount ? `auto ${num(autoAmount, 2)}` : 'or type total'} /></Field>
            <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="payment method, delivery details..." /></Field>
          </div>
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-gold" onClick={handlePrint} disabled={!f.buyerName || !f.item}>
              ⤓ Save &amp; Print / Save as PDF
            </button>
          </div>
        </div>

        <div className="invoice-print">
          <div className="invoice-head">
            <div>
              <div className="invoice-biz-name">{(farmProfile.farmName || 'MY FARM').toUpperCase()}</div>
              {farmProfile.location && <div className="invoice-biz-line">{farmProfile.location}</div>}
              {farmProfile.email && <div className="invoice-biz-line">{farmProfile.email}</div>}
              {farmProfile.phone && <div className="invoice-biz-line">WhatsApp: {farmProfile.phone}</div>}
            </div>
            <div className="invoice-title-block">
              <div className="invoice-title">{kind === 'receipt' ? 'RECEIPT' : 'INVOICE'}</div>
              <div className="invoice-meta">No. {docNumber}</div>
              <div className="invoice-meta">Date: {fmtDate(f.date)}</div>
            </div>
          </div>
          <div className="invoice-rule" />
          <div className="invoice-billto">
            <div className="invoice-billto-label">BILLED TO</div>
            <div>{f.buyerName || '—'}</div>
            {f.buyerPhone && <div>{f.buyerPhone}</div>}
          </div>
          <table className="invoice-table">
            <thead><tr><th>Item</th><th>Qty</th><th>Unit Price (GH₵)</th><th>Amount (GH₵)</th></tr></thead>
            <tbody>
              <tr>
                <td>{f.item || '—'}</td>
                <td>{f.quantity !== '' ? num(f.quantity) : '—'}</td>
                <td>{f.unitPrice !== '' ? num(f.unitPrice, 2) : '—'}</td>
                <td>{num(amount, 2)}</td>
              </tr>
            </tbody>
          </table>
          <div className="invoice-total">TOTAL &nbsp; <span>GH₵ {num(amount, 2)}</span></div>
          <div className={`invoice-status ${paid ? 'paid' : 'due'}`}>{paid ? 'PAID IN FULL' : 'PAYMENT DUE'}</div>
          {f.notes && <div className="invoice-notes">{f.notes}</div>}
          <div className="invoice-footer">Thank you for your business — {farmProfile.farmName || 'us'}{farmProfile.location ? `, ${farmProfile.location}` : ''}.</div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================= */
/* ============================ GOATS ============================ */
/* ============================================================= */

const GOAT_BREEDS = ['West African Dwarf', 'Sahel / Sudan', 'Boer cross', 'Nubian cross', 'Mixed / local', 'Other'];
const GOAT_STATUSES = ['active', 'quarantine', 'sold', 'deceased', 'culled'];
const HEALTH_TYPES = ['Deworming', 'Vaccination', 'FAMACHA', 'BCS', 'Treatment'];
const KID_MORT_CAUSES = ['Stillbirth', 'Crushed by dam', 'Disease', 'Weak birth / chill', 'Predator', 'Unknown', 'Other'];

function ageLabel(dob) {
  if (!dob) return '—';
  const days = daysBetween(dob, todayISO());
  if (days < 0) return '—';
  if (days < 60) return `${days}d`;
  const months = Math.floor(days / 30.44);
  if (months < 24) return `${months}mo`;
  return `${(days / 365.25).toFixed(1)}yr`;
}

function goatAncestors(animals, id, depth, maxDepth, acc) {
  if (!id || depth > maxDepth) return;
  const a = animals.find((x) => x.id === id);
  if (!a) return;
  if (!acc.has(id) || acc.get(id) > depth) acc.set(id, depth);
  if (a.sireId) goatAncestors(animals, a.sireId, depth + 1, maxDepth, acc);
  if (a.damId) goatAncestors(animals, a.damId, depth + 1, maxDepth, acc);
}

/** Traces both pedigrees up to 3 generations and flags shared ancestry.
    'block' = direct parent/offspring or full siblings; 'caution' = half
    siblings or a shared ancestor further back; 'clear' = nothing found in
    the recorded pedigree (which may simply mean the pedigree isn't known). */
function checkInbreeding(animals, doeId, buckId) {
  const doe = animals.find((a) => a.id === doeId);
  const buck = animals.find((a) => a.id === buckId);
  if (!doe || !buck || doeId === buckId) return { level: 'block', reason: 'Same animal or missing record' };
  if (doe.sireId === buckId || doe.damId === buckId || buck.sireId === doeId || buck.damId === doeId) {
    return { level: 'block', reason: 'Direct parent / offspring pair' };
  }
  const sameSire = doe.sireId && buck.sireId && doe.sireId === buck.sireId;
  const sameDam = doe.damId && buck.damId && doe.damId === buck.damId;
  if (sameSire && sameDam) return { level: 'block', reason: 'Full siblings — same sire and dam' };
  if (sameSire || sameDam) return { level: 'caution', reason: 'Half-siblings — share one parent' };
  const doeAnc = new Map();
  goatAncestors(animals, doe.sireId, 1, 3, doeAnc);
  goatAncestors(animals, doe.damId, 1, 3, doeAnc);
  const buckAnc = new Map();
  goatAncestors(animals, buck.sireId, 1, 3, buckAnc);
  goatAncestors(animals, buck.damId, 1, 3, buckAnc);
  for (const [id] of doeAnc) {
    if (buckAnc.has(id)) return { level: 'caution', reason: 'Shared ancestor within 3 generations' };
  }
  if (!doe.sireId && !doe.damId && !buck.sireId && !buck.damId) {
    return { level: 'clear', reason: 'No pedigree on file for either animal yet' };
  }
  return { level: 'clear', reason: 'No shared ancestry found in recorded pedigree' };
}

function inbreedingBadge(level) {
  if (level === 'block') return <span className="tag rust">🔴 Blocked — close relatives</span>;
  if (level === 'caution') return <span className="tag gold">🟡 Caution — related line</span>;
  return <span className="tag green">🟢 Clear</span>;
}

function GoatFinancialsPanel({ sales, revenue, purchaseCost, healthCost, margin, activeAnimals, goatLabel, onAddSale, onDeleteSale, onUpdateSale, onLogPayment, onInvoiceSale }) {
  const [payModal, setPayModal] = useState(null);
  const [period, setPeriod] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const totalOwed = sales.reduce((s, r) => {
    if ((r.paymentStatus || 'paid') === 'credit') s += calcOwed(r, Number(r.price) || 0);
    return s;
  }, 0);

  const sorted = [...sales].sort((a, b) => new Date(b.date) - new Date(a.date));
  const visibleSales = filterByPeriod(sorted, period, customStart, customEnd);
  const periodRevenue = visibleSales.reduce((s, r) => s + (Number(r.price) || 0), 0);

  return (
    <>
      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <StatCard title="Revenue" value={`GH₵ ${num(revenue, 2)}`} tone="green" foot="all time goat sales" />
        <StatCard title="Purchase Cost" value={`GH₵ ${num(purchaseCost, 2)}`} tone="rust" foot="animals bought in" />
        <StatCard title="Health Cost" value={`GH₵ ${num(healthCost, 2)}`} tone="rust" foot="deworm, vax, treatment" />
        <StatCard title="Margin" value={`GH₵ ${num(margin, 2)}`} tone={margin >= 0 ? 'green' : 'rust'} foot="revenue − all cost" />
      </div>

      {/* Payment mode breakdown */}
      {(() => { const pm = calcPayModeTotals(sales, (r) => r.price); return <PayModeBreakdown cash={pm.cash} momo={pm.momo} credit={pm.credit} />; })()}

      {totalOwed > 0 && (
        <div className="alert-banner" style={{ background: 'rgba(192,57,43,0.12)', border: '1px solid rgba(192,57,43,0.3)', borderRadius: 7, padding: '9px 14px', marginBottom: 14, fontSize: 13, color: '#e07070' }}>
          ⚠️ Outstanding credit: <strong>GH₵ {num(totalOwed, 2)}</strong> still owed from goat sales.
        </div>
      )}
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Sales</h3>
        <button className="btn btn-green" onClick={onAddSale} disabled={!activeAnimals.length}>+ Record sale</button>
      </div>
      <PeriodFilter
        period={period} onPeriod={setPeriod}
        customStart={customStart} customEnd={customEnd}
        onCustomStart={setCustomStart} onCustomEnd={setCustomEnd}
      />
      {period !== 'all' && (
        <p style={{ fontSize: 12, color: '#aaa', marginBottom: 10 }}>
          {visibleSales.length} sale(s) · Revenue: <strong style={{ color: 'var(--gold)' }}>GH₵ {num(periodRevenue, 2)}</strong>
        </p>
      )}
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Date</th><th>Animal</th><th>Buyer</th><th>Weight (kg)</th><th>Price</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {visibleSales.map((s) => (
              <tr key={s.id}>
                <td className="mono">{fmtDate(s.date)}</td>
                <td>{goatLabel(s.animalId)}</td>
                <td>{s.buyer || '—'}</td>
                <td className="mono">{s.weightKg ? num(s.weightKg, 1) : '—'}</td>
                <td className="mono">GH₵ {num(s.price, 2)}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <CreditBadge sale={s} saleAmount={Number(s.price) || 0} />
                    {(s.paymentStatus || 'paid') === 'paid' && onUpdateSale && (
                      <button className="link-btn" style={{ fontSize: 11, color: '#888' }}
                        onClick={() => onUpdateSale(s.id, { paymentStatus: 'credit' })}>→ Credit</button>
                    )}
                    {(s.paymentStatus || 'paid') === 'credit' && onLogPayment && (
                      <button className="link-btn" style={{ fontSize: 11 }} onClick={() => setPayModal(s)}>Log payment</button>
                    )}
                  </div>
                </td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onInvoiceSale(s, goatLabel(s.animalId))}>Invoice</button>
                    <button className="link-btn rust" onClick={() => onDeleteSale(s.id)}>Delete</button>
                  </span>
                </td>
              </tr>
            ))}
            {visibleSales.length === 0 && <tr><td colSpan={7} className="empty">{sales.length === 0 ? 'No goat sales yet.' : 'No sales in this period.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot" style={{ marginTop: 14 }}>
        Running goat costs (housing, mineral licks, general vet visits) are logged as expenses in
        <strong> Whole Farm → Profit &amp; loss</strong> with enterprise set to "Goats" — they flow into this
        margin automatically. Full CSV export for every goat dataset is in <strong>Whole Farm → Export</strong>.
      </p>
      {payModal && (
        <LogPaymentModal
          sale={payModal}
          saleAmount={Number(payModal.price) || 0}
          buyerName={payModal.buyer}
          onClose={() => setPayModal(null)}
          onLogPayment={(payment, fullyPaid) => {
            onLogPayment(payModal.id, payment);
            if (fullyPaid) onUpdateSale(payModal.id, { paymentStatus: 'paid' });
          }}
          onMarkPaid={() => onUpdateSale(payModal.id, { paymentStatus: 'paid' })}
        />
      )}
    </>
  );
}

function GoatWorkspace({
  goats, farmProfile, reminders, expenses,
  onAddGoat, onUpdateGoat, onDeleteGoat,
  onAddHeat, onDeleteHeat,
  onAddMating, onDeleteMating,
  onAddKidding, onDeleteKidding,
  onAddKidMortality, onDeleteKidMortality,
  onAddHealth, onDeleteHealth,
  onAddWeight, onDeleteWeight,
  onAddSale, onDeleteSale, onUpdateSale, onLogPayment,
  onAddReminder, onToggleReminder, onDeleteReminder,
  onInvoiceSale,
}) {
  const { showToast, askConfirm } = useToastConfirm();
  const [gtab, setGtab] = useState('dashboard');
  const [modal, setModal] = useState(null);
  const [editingGoat, setEditingGoat] = useState(null);
  const [matingPrefillDoe, setMatingPrefillDoe] = useState(null);
  const [kiddingPrefill, setKiddingPrefill] = useState(null);
  const [mortalityPrefill, setMortalityPrefill] = useState(null);

  // Memoized (not just `|| []`) so hooks further down that depend on these
  // — the reminders list, the explorer's scenario calcs — actually get to
  // skip recomputation instead of seeing a "new" array every render.
  const animals = useMemo(() => goats.animals || [], [goats.animals]);
  const heats = useMemo(() => goats.heats || [], [goats.heats]);
  const matings = useMemo(() => goats.matings || [], [goats.matings]);
  const kiddings = useMemo(() => goats.kiddings || [], [goats.kiddings]);
  const kidMortality = useMemo(() => goats.kidMortality || [], [goats.kidMortality]);
  const health = useMemo(() => goats.health || [], [goats.health]);
  const weights = useMemo(() => goats.weights || [], [goats.weights]);
  const sales = useMemo(() => goats.sales || [], [goats.sales]);

  const activeAnimals = animals.filter((a) => a.status === 'active' || a.status === 'quarantine');
  const does = activeAnimals.filter((a) => a.sex === 'doe');
  const bucks = activeAnimals.filter((a) => a.sex === 'buck');
  const goatLabel = useCallback((id) => { const a = animals.find((x) => x.id === id); return a ? `${a.name || a.tag}${a.tag && a.name ? ` (${a.tag})` : ''}` : '—'; }, [animals]);

  const now = todayISO();

  /* ---- auto reminders: deworm cycle, expected heat, expected kidding ---- */
  const autoItems = useMemo(() => {
    const items = [];
    activeAnimals.forEach((a) => {
      const lastDeworm = [...health].filter((h) => h.animalId === a.id && h.type === 'Deworming')
        .sort((x, y) => new Date(y.date) - new Date(x.date))[0];
      const base = lastDeworm ? lastDeworm.date : (a.acquiredDate || a.dob);
      if (base) {
        const due = addDaysISO(base, 90);
        const daysLeft = daysBetween(now, due);
        if (daysLeft <= 14) items.push({ id: `deworm-${a.id}`, title: `Deworm — ${a.name || a.tag}`, dueDate: due, daysLeft, source: 'goats · deworm cycle' });
      }
      if (a.sex === 'doe') {
        const pregnant = matings.some((m) => m.doeId === a.id && !kiddings.some((k) => k.matingId === m.id) && daysBetween(m.date, now) < 155);
        if (!pregnant) {
          const lastHeat = [...heats].filter((h) => h.doeId === a.id).sort((x, y) => new Date(y.date) - new Date(x.date))[0];
          if (lastHeat) {
            const due = addDaysISO(lastHeat.date, 20);
            const daysLeft = daysBetween(now, due);
            if (daysLeft <= 5) items.push({ id: `heat-${a.id}`, title: `Expect heat — ${a.name || a.tag}`, dueDate: due, daysLeft, source: 'goats · heat cycle (~20d)' });
          }
        }
      }
    });
    matings.forEach((m) => {
      if (!kiddings.some((k) => k.matingId === m.id)) {
        const due = addDaysISO(m.date, 150);
        const daysLeft = daysBetween(now, due);
        if (daysLeft <= 14) items.push({ id: `kid-${m.id}`, title: `Expect kidding — ${goatLabel(m.doeId)}`, dueDate: due, daysLeft, source: 'goats · gestation (~150d)' });
      }
    });
    return items;
  }, [activeAnimals, health, heats, matings, kiddings, now, goatLabel]);

  /* ---- dashboard stats ---- */
  const totalHerd = activeAnimals.length;
  const soldCount = animals.filter((a) => a.status === 'sold').length;
  const deceasedCount = animals.filter((a) => a.status === 'deceased' || a.status === 'culled').length;
  const totalBornLive = kiddings.reduce((s, k) => s + (Number(k.liveKids) || 0), 0);
  const totalStillborn = kiddings.reduce((s, k) => s + (Number(k.stillborn) || 0), 0);
  const kidDeaths = kidMortality.length;
  const kidSurvivalRate = totalBornLive ? Math.round(((totalBornLive - kidDeaths) / totalBornLive) * 1000) / 10 : null;
  const avgKidsPerKidding = kiddings.length ? Math.round((totalBornLive / kiddings.length) * 10) / 10 : null;
  const revenue = sales.reduce((s, r) => s + (Number(r.price) || 0), 0);
  const purchaseCost = animals.filter((a) => a.source === 'Purchased').reduce((s, a) => s + (Number(a.cost) || 0), 0);
  const healthCost = health.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const goatExpenses = (expenses || []).filter((e) => e.scope === 'goats').reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalCost = purchaseCost + healthCost + goatExpenses;
  const margin = revenue - totalCost;
  const blockedCount = matings.filter((m) => m.inbreedingLevel === 'block').length;
  const overdueDeworm = autoItems.filter((i) => i.id.startsWith('deworm-') && i.daysLeft < 0).length;
  const preWeaningDeaths = kidMortality.filter((k) => k.stage === 'pre-weaning').length;
  const postWeaningDeaths = kidMortality.filter((k) => k.stage === 'post-weaning').length;
  const mortByCause = {};
  kidMortality.forEach((k) => { mortByCause[k.cause] = (mortByCause[k.cause] || 0) + 1; });

  const weightChart = useMemo(() => {
    const byMonth = {};
    weights.forEach((w) => {
      const key = (w.date || '').slice(0, 7);
      if (!key) return;
      if (!byMonth[key]) byMonth[key] = { total: 0, n: 0 };
      byMonth[key].total += Number(w.weightKg) || 0;
      byMonth[key].n += 1;
    });
    return Object.entries(byMonth).sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, v]) => ({ month, avgKg: Math.round((v.total / v.n) * 10) / 10 }));
  }, [weights]);

  function submitGoat(entry) {
    if (editingGoat) onUpdateGoat(editingGoat.id, entry); else onAddGoat({ ...entry, id: newId() });
    setModal(null); setEditingGoat(null);
  }

  async function submitMating(entry) {
    const check = checkInbreeding(animals, entry.doeId, entry.buckId);
    if (check.level === 'block' && !(await askConfirm(
      `🔴 ${check.reason}. This pairing is flagged as inbreeding. Proceed anyway? It will be logged as an overridden mating.`
    ))) return;
    if (check.level === 'caution' && !(await askConfirm(
      `🟡 ${check.reason}. Proceed with this pairing?`
    ))) return;
    onAddMating({ ...entry, id: newId(), inbreedingLevel: check.level, overridden: check.level !== 'clear' });
    setModal(null); setMatingPrefillDoe(null);
    showToast(check.level === 'clear' ? 'Mating logged.' : 'Mating logged with a flagged pairing.', check.level === 'block' ? 'rust' : 'green');
  }

  return (
    <>
      <header className="header">
        <div>
          <p className="brand-eyebrow">{farmProfile.farmName || 'My Farm'} · Goats</p>
          <h1 className="brand-title">Goat Herd</h1>
          <p className="brand-sub">{totalHerd} active · {does.length} does · {bucks.length} bucks · {farmProfile.location || 'location not set'}</p>
        </div>
        <div className="day-stamp">
          <DayRing pct={margin >= 0 ? 1 : 0} color={margin >= 0 ? '#7A9A66' : '#C15F41'} />
          <div>
            <div className={`num ${margin >= 0 ? 'pepper' : ''}`}>GH₵ {num(margin, 2)}</div>
            <div className="label">goat margin to date</div>
          </div>
        </div>
      </header>

      <div className="field-seg" style={{ marginBottom: 20 }}>
        <button className={gtab === 'dashboard' ? 'active' : ''} onClick={() => setGtab('dashboard')}>Dashboard</button>
        <button className={gtab === 'herd' ? 'active' : ''} onClick={() => setGtab('herd')}>Herd</button>
        <button className={gtab === 'breeding' ? 'active' : ''} onClick={() => setGtab('breeding')}>Breeding</button>
        <button className={gtab === 'health' ? 'active' : ''} onClick={() => setGtab('health')}>Health</button>
        <button className={gtab === 'growth' ? 'active' : ''} onClick={() => setGtab('growth')}>Growth</button>
        <button className={gtab === 'financials' ? 'active' : ''} onClick={() => setGtab('financials')}>Sales &amp; P&amp;L</button>
        <button className={gtab === 'reminders' ? 'active' : ''} onClick={() => setGtab('reminders')}>Reminders</button>
        <button className={gtab === 'explore' ? 'active' : ''} onClick={() => setGtab('explore')}>Explore Scenarios</button>
      </div>

      {gtab === 'dashboard' && (
        <>
          <div className="grid grid-4">
            <StatCard title="Active Herd" value={num(totalHerd)} tone="green" foot={`${does.length} does · ${bucks.length} bucks`} />
            <StatCard title="Kid Survival Rate" value={kidSurvivalRate != null ? `${kidSurvivalRate}%` : '—'} tone={kidSurvivalRate == null ? undefined : kidSurvivalRate >= 85 ? 'green' : 'gold'} foot={`${kidDeaths} death(s) of ${totalBornLive} born live · ${totalStillborn} stillborn`} />
            <StatCard title="Avg Kids / Kidding" value={avgKidsPerKidding != null ? num(avgKidsPerKidding, 1) : '—'} tone="gold" foot={`${kiddings.length} kidding(s) recorded`} />
            <StatCard title="Sold / Culled" value={`${soldCount} / ${deceasedCount}`} tone="rust" foot="lifetime herd movement" />
          </div>
          <div className="grid grid-4" style={{ marginTop: 14 }}>
            <StatCard title="Revenue" value={`GH₵ ${num(revenue, 2)}`} tone="green" foot="goat sales" />
            <StatCard title="Cost" value={`GH₵ ${num(totalCost, 2)}`} tone="rust" foot="purchase + health + running" />
            <StatCard title="Margin" value={`GH₵ ${num(margin, 2)}`} tone={margin >= 0 ? 'green' : 'rust'} foot={margin >= 0 ? 'in profit' : 'below break-even'} />
            <StatCard title="Matings Flagged" value={num(blockedCount)} tone={blockedCount ? 'rust' : 'green'} foot="blocked for inbreeding risk" />
          </div>

          {(overdueDeworm > 0 || preWeaningDeaths + postWeaningDeaths > 0) && (
            <div className="stale-banner" style={{ marginTop: 18 }}>
              ⚠️ <span>
                {overdueDeworm > 0 && <>{overdueDeworm} animal(s) overdue for deworming. </>}
                {preWeaningDeaths + postWeaningDeaths > 0 && <>{preWeaningDeaths} pre-weaning and {postWeaningDeaths} post-weaning kid death(s) logged — check the Breeding tab for cause patterns.</>}
              </span>
            </div>
          )}

          {Object.keys(mortByCause).length > 0 && (
            <div className="panel" style={{ marginTop: 18 }}>
              <div className="panel-head"><h3>Kid mortality by cause</h3></div>
              <div style={{ padding: '4px 0 10px' }}>
                {Object.entries(mortByCause).sort((a, b) => b[1] - a[1]).map(([cause, n]) => (
                  <div className="kv" key={cause}><span className="k">{cause}</span><span className="v">{n}</span></div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {gtab === 'herd' && (
        <>
          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Herd Registry</h3>
            <button className="btn btn-green" onClick={() => { setEditingGoat(null); setModal('goat'); }}>+ Add goat</button>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Tag / Name</th><th>Sex</th><th>Breed</th><th>Age</th><th>Sire / Dam</th><th>Bloodline</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {animals.map((a) => (
                  <tr key={a.id}>
                    <td>{a.name || a.tag}{a.name && a.tag ? <span className="stat-foot" style={{ margin: 0 }}> {a.tag}</span> : null}</td>
                    <td style={{ textTransform: 'capitalize' }}>{a.sex}</td>
                    <td>{a.breed || '—'}</td>
                    <td className="mono">{ageLabel(a.dob)}</td>
                    <td>{goatLabel(a.sireId)} / {goatLabel(a.damId)}</td>
                    <td>{a.bloodline || '—'}</td>
                    <td><span className={`tag ${a.status === 'active' ? 'green' : a.status === 'quarantine' ? 'gold' : 'rust'}`}>{a.status}</span></td>
                    <td>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button className="link-btn" onClick={() => { setEditingGoat(a); setModal('goat'); }}>Edit</button>
                        <button className="link-btn rust" onClick={async () => { if (await askConfirm(`Delete ${a.name || a.tag}? This does not delete linked breeding/health records.`)) onDeleteGoat(a.id); }}>Delete</button>
                      </span>
                    </td>
                  </tr>
                ))}
                {animals.length === 0 && <tr><td colSpan={8} className="empty">No goats yet — add your first doe or buck.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {gtab === 'breeding' && (
        <>
          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Heat Observations</h3>
            <button className="btn btn-gold" onClick={() => setModal('heat')} disabled={!does.length}>+ Log heat</button>
          </div>
          <div className="table-wrap" style={{ marginBottom: 24 }}>
            <table className="data">
              <thead><tr><th>Date</th><th>Doe</th><th>Intensity</th><th>Next expected</th><th>Notes</th><th></th></tr></thead>
              <tbody>
                {[...heats].sort((a, b) => new Date(b.date) - new Date(a.date)).map((h) => (
                  <tr key={h.id}>
                    <td className="mono">{fmtDate(h.date)}</td>
                    <td>{goatLabel(h.doeId)}</td>
                    <td>{h.intensity || '—'}</td>
                    <td className="mono">{fmtDate(addDaysISO(h.date, 20))}</td>
                    <td>{h.notes || '—'}</td>
                    <td>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button className="link-btn" onClick={() => { setMatingPrefillDoe(h.doeId); setModal('mating'); }}>Log mating</button>
                        <button className="link-btn rust" onClick={() => onDeleteHeat(h.id)}>Delete</button>
                      </span>
                    </td>
                  </tr>
                ))}
                {heats.length === 0 && <tr><td colSpan={6} className="empty">No heat observations logged yet.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Matings</h3>
            <button className="btn btn-gold" onClick={() => setModal('mating')} disabled={!does.length || !bucks.length}>+ Log mating</button>
          </div>
          <div className="table-wrap" style={{ marginBottom: 24 }}>
            <table className="data">
              <thead><tr><th>Date</th><th>Doe × Buck</th><th>Pedigree check</th><th>Expected kidding</th><th></th></tr></thead>
              <tbody>
                {[...matings].sort((a, b) => new Date(b.date) - new Date(a.date)).map((m) => {
                  const kidded = kiddings.find((k) => k.matingId === m.id);
                  const returnedToHeat = heats.some((h) => h.doeId === m.doeId && !kidded && daysBetween(m.date, h.date) >= 16 && daysBetween(m.date, h.date) <= 26);
                  return (
                    <tr key={m.id}>
                      <td className="mono">{fmtDate(m.date)}</td>
                      <td>{goatLabel(m.doeId)} × {goatLabel(m.buckId)}</td>
                      <td>{inbreedingBadge(m.inbreedingLevel || 'clear')}</td>
                      <td className="mono">
                        {fmtDate(addDaysISO(m.date, 150))}
                        {kidded && <span className="tag green" style={{ marginLeft: 6 }}>Kidded</span>}
                        {!kidded && returnedToHeat && <span className="tag rust" style={{ marginLeft: 6 }}>⚠ Returned to heat</span>}
                      </td>
                      <td>
                        <span style={{ display: 'flex', gap: 8 }}>
                          {!kidded && (
                            <button className="link-btn" onClick={() => { setKiddingPrefill({ matingId: m.id, doeId: m.doeId }); setModal('kidding'); }}>Record kidding</button>
                          )}
                          <button className="link-btn rust" onClick={() => onDeleteMating(m.id)}>Delete</button>
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {matings.length === 0 && <tr><td colSpan={5} className="empty">No matings logged yet.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Kiddings</h3>
            <button className="btn btn-green" onClick={() => { setKiddingPrefill(null); setModal('kidding'); }} disabled={!does.length}>+ Record kidding</button>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Date</th><th>Doe</th><th>Live / Stillborn</th><th>Complications</th><th></th></tr></thead>
              <tbody>
                {[...kiddings].sort((a, b) => new Date(b.date) - new Date(a.date)).map((k) => (
                  <tr key={k.id}>
                    <td className="mono">{fmtDate(k.date)}</td>
                    <td>{goatLabel(k.doeId)}</td>
                    <td className="mono">{k.liveKids || 0} / {k.stillborn || 0}</td>
                    <td>{k.complications || '—'}</td>
                    <td>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button className="link-btn rust" onClick={() => { setMortalityPrefill({ kiddingId: k.id, doeId: k.doeId }); setModal('kidmort'); }}>+ Kid death</button>
                        <button className="link-btn rust" onClick={() => onDeleteKidding(k.id)}>Delete</button>
                      </span>
                    </td>
                  </tr>
                ))}
                {kiddings.length === 0 && <tr><td colSpan={5} className="empty">No kiddings recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>

          {kidMortality.length > 0 && (
            <>
              <p className="section-title" style={{ marginTop: 22 }}>Kid Mortality Log</p>
              <div className="table-wrap">
                <table className="data">
                  <thead><tr><th>Date</th><th>Dam</th><th>Cause</th><th>Stage</th><th>Notes</th><th></th></tr></thead>
                  <tbody>
                    {[...kidMortality].sort((a, b) => new Date(b.date) - new Date(a.date)).map((k) => (
                      <tr key={k.id}>
                        <td className="mono">{fmtDate(k.date)}</td>
                        <td>{goatLabel(k.doeId)}</td>
                        <td>{k.cause}</td>
                        <td style={{ textTransform: 'capitalize' }}>{k.stage}</td>
                        <td>{k.notes || '—'}</td>
                        <td><button className="link-btn rust" onClick={() => onDeleteKidMortality(k.id)}>Delete</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {gtab === 'health' && (
        <>
          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Health Log</h3>
            <button className="btn btn-gold" onClick={() => setModal('health')} disabled={!animals.length}>+ Add record</button>
          </div>
          <p className="stat-foot" style={{ marginTop: 0 }}>
            Deworm every ~3 months (parasites, especially barber-pole worm, are the top killer of goats in humid
            climates) and check FAMACHA (eyelid colour) between full dewormings to avoid over-treating and
            building resistance. Vaccinate against PPR annually.
          </p>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Date</th><th>Animal</th><th>Type</th><th>Detail</th><th>Cost</th><th></th></tr></thead>
              <tbody>
                {[...health].sort((a, b) => new Date(b.date) - new Date(a.date)).map((h) => (
                  <tr key={h.id}>
                    <td className="mono">{fmtDate(h.date)}</td>
                    <td>{goatLabel(h.animalId)}</td>
                    <td><span className="tag gold">{h.type}</span></td>
                    <td>
                      {h.type === 'Deworming' && `${h.product || ''} ${h.dosage || ''}`}
                      {h.type === 'Vaccination' && (h.product || 'PPR')}
                      {h.type === 'FAMACHA' && `Score ${h.score}/5`}
                      {h.type === 'BCS' && `Score ${h.score}/5`}
                      {h.type === 'Treatment' && (h.diagnosis || h.notes || '—')}
                    </td>
                    <td className="mono">{h.cost ? `GH₵ ${num(h.cost, 2)}` : '—'}</td>
                    <td><button className="link-btn rust" onClick={() => onDeleteHealth(h.id)}>Delete</button></td>
                  </tr>
                ))}
                {health.length === 0 && <tr><td colSpan={6} className="empty">No health records yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {gtab === 'growth' && (
        <>
          <div className="panel-head" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 18 }}>Weight Tracking</h3>
            <button className="btn btn-gold" onClick={() => setModal('weight')} disabled={!animals.length}>+ Log weight</button>
          </div>
          {weightChart.length > 1 && (
            <div className="panel" style={{ marginBottom: 18 }}>
              <div className="panel-head"><h3>Average herd weight by month</h3></div>
              <div className="chart-card">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={weightChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: '#423827' }} />
                    <YAxis tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                    <Line type="monotone" dataKey="avgKg" name="Avg weight (kg)" stroke="#7A9A66" strokeWidth={2} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Date</th><th>Animal</th><th>Weight (kg)</th><th>Notes</th><th></th></tr></thead>
              <tbody>
                {[...weights].sort((a, b) => new Date(b.date) - new Date(a.date)).map((w) => (
                  <tr key={w.id}>
                    <td className="mono">{fmtDate(w.date)}</td>
                    <td>{goatLabel(w.animalId)}</td>
                    <td className="mono">{num(w.weightKg, 1)}</td>
                    <td>{w.notes || '—'}</td>
                    <td><button className="link-btn rust" onClick={() => onDeleteWeight(w.id)}>Delete</button></td>
                  </tr>
                ))}
                {weights.length === 0 && <tr><td colSpan={5} className="empty">No weight samples yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {gtab === 'financials' && (
        <GoatFinancialsPanel
          sales={sales} revenue={revenue} purchaseCost={purchaseCost} healthCost={healthCost} margin={margin}
          activeAnimals={activeAnimals} goatLabel={goatLabel}
          onAddSale={() => setModal('sale')}
          onDeleteSale={onDeleteSale}
          onUpdateSale={onUpdateSale}
          onLogPayment={onLogPayment}
          onInvoiceSale={onInvoiceSale}
        />
      )}

      {gtab === 'reminders' && (
        <RemindersTab
          reminders={reminders}
          scope="goats"
          autoItems={autoItems}
          onAdd={() => setModal('reminder')}
          onToggle={onToggleReminder}
          onDelete={onDeleteReminder}
          accent="green"
        />
      )}

      {gtab === 'explore' && <GoatExplorer />}

      {modal === 'goat' && (
        <GoatForm
          goat={editingGoat}
          animals={animals}
          onClose={() => { setModal(null); setEditingGoat(null); }}
          onSave={submitGoat}
        />
      )}
      {modal === 'heat' && (
        <HeatForm does={does} onClose={() => setModal(null)} onSave={(e) => { onAddHeat({ ...e, id: newId() }); setModal(null); }} />
      )}
      {modal === 'mating' && (
        <MatingForm does={does} bucks={bucks} defaultDoe={matingPrefillDoe} onClose={() => { setModal(null); setMatingPrefillDoe(null); }} onSave={submitMating} />
      )}
      {modal === 'kidding' && (
        <KiddingForm does={does} prefill={kiddingPrefill} onClose={() => { setModal(null); setKiddingPrefill(null); }}
          onSave={(e) => { onAddKidding({ ...e, id: newId() }); setModal(null); setKiddingPrefill(null); }} />
      )}
      {modal === 'kidmort' && (
        <KidMortalityForm does={does} prefill={mortalityPrefill} onClose={() => { setModal(null); setMortalityPrefill(null); }}
          onSave={(e) => { onAddKidMortality({ ...e, id: newId() }); setModal(null); setMortalityPrefill(null); }} />
      )}
      {modal === 'health' && (
        <GoatHealthForm animals={animals} onClose={() => setModal(null)} onSave={(e) => { onAddHealth({ ...e, id: newId() }); setModal(null); }} />
      )}
      {modal === 'weight' && (
        <GoatWeightForm animals={animals} onClose={() => setModal(null)} onSave={(e) => { onAddWeight({ ...e, id: newId() }); setModal(null); }} />
      )}
      {modal === 'sale' && (
        <GoatSaleForm animals={activeAnimals} onClose={() => setModal(null)} onSave={(e) => { onAddSale({ ...e, id: newId() }); setModal(null); }} />
      )}
      {modal === 'reminder' && (
        <ReminderForm scope="goats" onClose={() => setModal(null)} onSave={(e) => { onAddReminder(e); setModal(null); }} />
      )}
    </>
  );
}

/* ============================================================= */
/* =============== GOAT PROFITABILITY EXPLORER =================== */
/* ============================================================= */

function GoatSlider({ label, value, min, max, step, onChange, suffix = '', hint }) {
  return (
    <div className="field span-2" style={{ marginBottom: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <label>{label}</label>
        <span className="mono" style={{ color: 'var(--gold)', fontWeight: 600, fontSize: 13 }}>{value}{suffix}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} className="goat-range" />
      {hint && <p className="stat-foot" style={{ margin: '2px 0 0' }}>{hint}</p>}
    </div>
  );
}

function GoatToggle({ label, checked, onChange, onLabel = 'ON', offLabel = 'OFF', hint }) {
  return (
    <div className="field span-2" style={{ marginBottom: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label style={{ margin: 0 }}>{label}</label>
        <button type="button" onClick={() => onChange(!checked)}
          className={`goat-toggle-btn${checked ? ' on' : ''}`}>
          {checked ? onLabel : offLabel}
        </button>
      </div>
      {hint && <p className="stat-foot" style={{ margin: '2px 0 0' }}>{hint}</p>}
    </div>
  );
}

function GoatEditableCell({ value, computedValue, overridden, onChange, onReset }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {overridden && (
        <button type="button" onClick={onReset} title={`Reset to modeled value (${computedValue.toFixed(1)})`}
          className="link-btn" style={{ padding: 0, fontSize: 12 }}>↺</button>
      )}
      <input
        type="number" step="0.1" value={Number(value.toFixed(2))}
        onChange={(e) => onChange(e.target.value === '' ? computedValue : Number(e.target.value))}
        className={`goat-edit-cell${overridden ? ' overridden' : ''}`}
      />
    </span>
  );
}

function GoatExplorer() {
  const [initialFemales, setInitialFemales] = useState(5);
  const [initialMales, setInitialMales] = useState(1);

  const [keepAllFemales, setKeepAllFemales] = useState(false);
  const [femaleRetentionPct, setFemaleRetentionPct] = useState(30);
  const [keepAllMales, setKeepAllMales] = useState(false);
  const [maleRetentionPct, setMaleRetentionPct] = useState(0);

  const [kidsPerDoeYear, setKidsPerDoeYear] = useState(1.9);
  const [mortalityPct, setMortalityPct] = useState(6);

  const [doePrice, setDoePrice] = useState(450);
  const [buckPrice, setBuckPrice] = useState(550);
  const [salePrice, setSalePrice] = useState(400);
  const [housingCost, setHousingCost] = useState(4500);

  const [feedAdultMonthly, setFeedAdultMonthly] = useState(15);
  const [feedKidMonthly, setFeedKidMonthly] = useState(6);
  const [healthAdultYearly, setHealthAdultYearly] = useState(70);
  const [healthKidYearly, setHealthKidYearly] = useState(35);

  const [years, setYears] = useState(10);
  const [buckRotationYear, setBuckRotationYear] = useState(3);
  const [rotateBuck, setRotateBuck] = useState(true);

  const [herdOverrides, setHerdOverrides] = useState({});
  const setDoesOverride = (year, value) =>
    setHerdOverrides((prev) => ({ ...prev, [year]: { ...prev[year], does: value } }));
  const setBucksOverride = (year, value) =>
    setHerdOverrides((prev) => ({ ...prev, [year]: { ...prev[year], bucks: value } }));
  const clearOverride = (year, field) =>
    setHerdOverrides((prev) => {
      const next = { ...prev, [year]: { ...prev[year] } };
      delete next[year][field];
      if (Object.keys(next[year]).length === 0) delete next[year];
      return next;
    });

  const [viewYear, setViewYear] = useState(10);

  const femaleRetention = keepAllFemales ? 1 : femaleRetentionPct / 100;
  const maleRetention = keepAllMales ? 1 : maleRetentionPct / 100;
  const mortality = mortalityPct / 100;

  const projection = useMemo(() => {
    const setupCost = doePrice * initialFemales + buckPrice * initialMales + housingCost;
    const rows = [{
      year: 0, label: 'Setup', does: initialFemales, bucks: initialMales,
      kids: 0, sold: 0, revenue: 0, feedCost: 0, healthCost: 0, buckReplaceCost: setupCost,
      totalCost: setupCost, netCashFlow: -setupCost, cumulative: -setupCost,
    }];

    let does = initialFemales;
    let bucks = initialMales;
    let cumulative = -setupCost;

    for (let y = 1; y <= years; y++) {
      const kids = does * kidsPerDoeYear;
      const femaleKids = kids * 0.5;
      const maleKids = kids * 0.5;

      const retainedDoes = femaleKids * femaleRetention;
      const soldDoelings = femaleKids - retainedDoes;
      const retainedBucks = maleKids * maleRetention;
      const soldBucklings = maleKids - retainedBucks;

      const totalSold = soldDoelings + soldBucklings;
      const revenue = totalSold * salePrice;

      const feedCost = feedAdultMonthly * 12 * (does + bucks) + feedKidMonthly * 6 * kids;
      const healthCost = healthAdultYearly * (does + bucks) + healthKidYearly * 0.5 * kids;
      const buckReplaceCost = (rotateBuck && buckRotationYear > 0 && y % buckRotationYear === 0) ? buckPrice : 0;
      const totalCost = feedCost + healthCost + buckReplaceCost;

      const netCashFlow = revenue - totalCost;
      cumulative += netCashFlow;

      const doesEndComputed = does * (1 - mortality) + retainedDoes;
      // A bought replacement buck should actually join the herd count, not
      // just show up as a cost while the buck population keeps decaying —
      // otherwise the model charges you for a buck it never adds back.
      const bucksEndComputed = bucks * (1 - mortality) + retainedBucks + (buckReplaceCost > 0 ? 1 : 0);
      const override = herdOverrides[y] || {};
      const doesEnd = override.does != null ? override.does : doesEndComputed;
      const bucksEnd = override.bucks != null ? override.bucks : bucksEndComputed;

      rows.push({
        year: y, label: `Yr ${y}`, does: doesEnd, bucks: bucksEnd,
        doesComputed: doesEndComputed, bucksComputed: bucksEndComputed,
        doesOverridden: override.does != null, bucksOverridden: override.bucks != null,
        kids, soldDoelings, soldBucklings, sold: totalSold, revenue, feedCost, healthCost, buckReplaceCost,
        totalCost, netCashFlow, cumulative, marginPerGoat: totalSold ? netCashFlow / totalSold : null,
      });

      does = doesEnd;
      bucks = bucksEnd;
    }
    return { rows, setupCost };
  }, [
    initialFemales, initialMales, femaleRetention, maleRetention, kidsPerDoeYear,
    mortality, doePrice, buckPrice, salePrice, housingCost, feedAdultMonthly,
    feedKidMonthly, healthAdultYearly, healthKidYearly, years, rotateBuck, buckRotationYear,
    herdOverrides,
  ]);

  const last = projection.rows[projection.rows.length - 1];
  const breakEvenRow = projection.rows.find((r) => r.year > 0 && r.cumulative >= 0);
  const totalRevenue = projection.rows.reduce((s, r) => s + r.revenue, 0);
  const totalCost = projection.rows.reduce((s, r) => s + r.totalCost, 0);
  const totalSold = projection.rows.reduce((s, r) => s + (r.sold || 0), 0);

  const clampedViewYear = Math.min(Math.max(viewYear, 0), years);
  const viewRow = projection.rows.find((r) => r.year === clampedViewYear) || last;
  const rowsThroughView = projection.rows.filter((r) => r.year <= clampedViewYear);
  const soldThroughView = rowsThroughView.reduce((s, r) => s + (r.sold || 0), 0);
  const revenueThroughView = rowsThroughView.reduce((s, r) => s + r.revenue, 0);
  const costThroughView = rowsThroughView.reduce((s, r) => s + r.totalCost, 0);

  const resetDefaults = () => {
    setInitialFemales(5); setInitialMales(1);
    setKeepAllFemales(false); setFemaleRetentionPct(30);
    setKeepAllMales(false); setMaleRetentionPct(0);
    setKidsPerDoeYear(1.9); setMortalityPct(6);
    setDoePrice(450); setBuckPrice(550); setSalePrice(400); setHousingCost(4500);
    setFeedAdultMonthly(15); setFeedKidMonthly(6); setHealthAdultYearly(70); setHealthKidYearly(35);
    setYears(10); setBuckRotationYear(3); setRotateBuck(true);
    setHerdOverrides({}); setViewYear(10);
  };

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Goat Profitability Explorer</h3>
        <button className="link-btn" onClick={resetDefaults}>Reset to defaults</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 18 }}>
        Every number below is an assumption you can change — herd size, sex mix, what you keep vs sell,
        reproduction, mortality, prices and running costs. The projection recalculates as you move it.
      </p>

      <div className="goat-explorer-grid">
        {/* ---------------- Controls ---------------- */}
        <div className="panel">
          <div className="form-grid">
            <p className="section-title">1 · Starting herd</p>
            <Field label="Females (does) to start with">
              <input type="number" min={1} value={initialFemales} onChange={(e) => setInitialFemales(Number(e.target.value))} />
            </Field>
            <Field label="Males (bucks) to start with">
              <input type="number" min={1} value={initialMales} onChange={(e) => setInitialMales(Number(e.target.value))} />
            </Field>

            <p className="section-title">2 · Keep or sell strategy</p>
            <GoatToggle label="Keep all female kids" checked={keepAllFemales} onChange={setKeepAllFemales}
              onLabel="KEEP ALL" offLabel="PARTIAL"
              hint="On = maximise herd growth, nothing female is sold." />
            {!keepAllFemales && (
              <GoatSlider label="Female kids retained" value={femaleRetentionPct} min={0} max={100} step={5}
                onChange={setFemaleRetentionPct} suffix="%" hint="Rest are sold as young does." />
            )}
            <GoatToggle label="Keep all male kids" checked={keepAllMales} onChange={setKeepAllMales}
              onLabel="KEEP ALL" offLabel="PARTIAL" hint="Off = sell every buckling as meat, the usual approach." />
            {!keepAllMales && (
              <GoatSlider label="Male kids retained" value={maleRetentionPct} min={0} max={100} step={5}
                onChange={setMaleRetentionPct} suffix="%" />
            )}

            <p className="section-title">3 · Reproduction &amp; survival</p>
            <GoatSlider label="Kids weaned per doe / year" value={kidsPerDoeYear} min={0.8} max={3} step={0.1}
              onChange={setKidsPerDoeYear} hint="Kiddings/yr × litter size × survival to weaning, combined." />
            <GoatSlider label="Annual mortality / culling" value={mortalityPct} min={0} max={25} step={1}
              onChange={setMortalityPct} suffix="%" />

            <p className="section-title">4 · Prices (GH₵)</p>
            <Field label="Price per breeding doe"><input type="number" step={10} value={doePrice} onChange={(e) => setDoePrice(Number(e.target.value))} /></Field>
            <Field label="Price per buck"><input type="number" step={10} value={buckPrice} onChange={(e) => setBuckPrice(Number(e.target.value))} /></Field>
            <Field label="Average sale price per goat"><input type="number" step={10} value={salePrice} onChange={(e) => setSalePrice(Number(e.target.value))} /></Field>
            <Field label="Housing / pen setup"><input type="number" step={100} value={housingCost} onChange={(e) => setHousingCost(Number(e.target.value))} /></Field>

            <p className="section-title">5 · Running costs (GH₵)</p>
            <Field label="Feed/mineral — per adult / month"><input type="number" value={feedAdultMonthly} onChange={(e) => setFeedAdultMonthly(Number(e.target.value))} /></Field>
            <Field label="Feed/mineral — per kid / month"><input type="number" value={feedKidMonthly} onChange={(e) => setFeedKidMonthly(Number(e.target.value))} /></Field>
            <Field label="Health — per adult / year"><input type="number" step={5} value={healthAdultYearly} onChange={(e) => setHealthAdultYearly(Number(e.target.value))} /></Field>
            <Field label="Health — per kid / year"><input type="number" step={5} value={healthKidYearly} onChange={(e) => setHealthKidYearly(Number(e.target.value))} /></Field>

            <p className="section-title">6 · Time horizon</p>
            <GoatSlider label="Years to project" value={years} min={1} max={20} step={1} onChange={setYears}
              hint="No cap — push this out as far as you want to see the herd compound." />
            <GoatToggle label="Buck rotation (new bloodline)" checked={rotateBuck} onChange={setRotateBuck}
              hint="Recommended every 2-3 years on a small herd to avoid inbreeding." />
            {rotateBuck && (
              <GoatSlider label="Rotate buck every N years" value={buckRotationYear} min={1} max={10} step={1}
                onChange={setBuckRotationYear} hint="Recurring for the whole projection." />
            )}
          </div>
        </div>

        {/* ---------------- Results ---------------- */}
        <div>
          <div className="grid grid-4" style={{ marginBottom: 18 }}>
            <StatCard title="Setup cost" value={`GH₵ ${num(projection.setupCost, 0)}`} tone="rust" foot="does + bucks + housing" />
            <StatCard title={`Herd after Yr ${years}`} value={`${num(last.does, 1)} does`} tone="gold" foot={`${num(last.bucks, 1)} bucks`} />
            <StatCard title="Total sold" value={num(totalSold, 1)} foot="goats, all years" />
            <StatCard title="Total revenue" value={`GH₵ ${num(totalRevenue, 0)}`} tone="green" />
            <StatCard title="Total cost" value={`GH₵ ${num(totalCost, 0)}`} tone="rust" foot="setup + running" />
            <StatCard title={`Cumulative profit — Yr ${years}`} value={`GH₵ ${num(last.cumulative, 0)}`} tone={last.cumulative >= 0 ? 'green' : 'rust'} />
            <StatCard title="Break-even year" value={breakEvenRow ? `Year ${breakEvenRow.year}` : `> Yr ${years}`} tone={breakEvenRow ? 'green' : 'rust'} />
            <StatCard title={`Yearly profit — Yr ${years}`} value={`GH₵ ${num(last.netCashFlow, 0)}`} tone={last.netCashFlow >= 0 ? 'green' : 'rust'} foot="that year alone" />
          </div>

          {/* ---- Jump-to-year snapshot ---- */}
          <div className="panel" style={{ marginBottom: 18 }}>
            <div className="panel-head" style={{ marginBottom: 12 }}>
              <h3>Snapshot for a specific year</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input type="number" min={0} max={years} value={clampedViewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  style={{ width: 60, textAlign: 'center' }} />
                <input type="range" min={0} max={years} step={1} value={clampedViewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))} className="goat-range" style={{ width: 140 }} />
              </div>
            </div>
            <div className="grid grid-2">
              <div>
                <p className="section-title">Year {clampedViewYear} only {clampedViewYear === 0 && '(setup)'}</p>
                <div className="kv"><span className="k">Kids weaned</span><span className="v">{viewRow.kids ? num(viewRow.kids, 1) : '—'}</span></div>
                <div className="kv"><span className="k">Goats sold</span><span className="v">{viewRow.sold ? num(viewRow.sold, 1) : '—'}</span></div>
                <div className="kv"><span className="k">Revenue</span><span className="v">GH₵ {num(viewRow.revenue, 0)}</span></div>
                <div className="kv"><span className="k">Total cost</span><span className="v">GH₵ {num(viewRow.totalCost, 0)}</span></div>
                <div className="kv"><span className="k">Net cash flow</span>
                  <span className="v" style={{ color: viewRow.netCashFlow >= 0 ? 'var(--green)' : 'var(--rust)', fontWeight: 600 }}>GH₵ {num(viewRow.netCashFlow, 0)}</span>
                </div>
              </div>
              <div>
                <p className="section-title">Cumulative through Year {clampedViewYear}</p>
                <div className="kv"><span className="k">Herd on hand</span><span className="v">{num(viewRow.does, 1)} does · {num(viewRow.bucks, 1)} bucks</span></div>
                <div className="kv"><span className="k">Total goats sold</span><span className="v">{num(soldThroughView, 1)}</span></div>
                <div className="kv"><span className="k">Total revenue</span><span className="v">GH₵ {num(revenueThroughView, 0)}</span></div>
                <div className="kv"><span className="k">Total cost</span><span className="v">GH₵ {num(costThroughView, 0)}</span></div>
                <div className="kv"><span className="k">Cumulative profit</span>
                  <span className="v" style={{ color: viewRow.cumulative >= 0 ? 'var(--green)' : 'var(--rust)', fontWeight: 600 }}>GH₵ {num(viewRow.cumulative, 0)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ---- Chart ---- */}
          <div className="panel" style={{ marginBottom: 18 }}>
            <div className="panel-head"><h3>Yearly profit vs cumulative profit</h3></div>
            <p className="stat-foot" style={{ marginTop: 0 }}>
              Bars = that year's revenue and cost. Gold line = cumulative profit. Blue line = that year's
              net profit alone — watch it climb as the herd compounds past break-even.
            </p>
            <div className="chart-card">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={projection.rows} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#423827' }} />
                  <YAxis tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }}
                    formatter={(v, name) => [`GH₵ ${num(v, 0)}`, name]} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                  <Bar dataKey="revenue" name="Revenue" fill="#7A9A66" barSize={14} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="totalCost" name="Cost" fill="#C15F41" barSize={14} radius={[3, 3, 0, 0]} />
                  <Line dataKey="netCashFlow" name="Yearly net profit" stroke="#5B9BD9" strokeWidth={2} dot={{ r: 2.5 }} />
                  <Line dataKey="cumulative" name="Cumulative profit" stroke="#D4A537" strokeWidth={2.5} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ---- Table ---- */}
          <div className="table-wrap">
            <p className="stat-foot" style={{ margin: '0 0 8px' }}>
              <strong style={{ color: 'var(--gold)' }}>Does and Bucks are editable</strong> — type your actual
              headcount for any year and every later year recalculates from that real number instead of the model.
            </p>
            <table className="data">
              <thead>
                <tr>
                  <th>Year</th><th>Does</th><th>Bucks</th><th>Kids</th><th>Sold</th>
                  <th>Revenue</th><th>Cost</th><th>Net cash flow</th><th>Cumulative</th>
                </tr>
              </thead>
              <tbody>
                {projection.rows.map((r) => (
                  <tr key={r.year}>
                    <td>{r.label}</td>
                    <td className="mono">
                      {r.year === 0 ? num(r.does, 1) : (
                        <GoatEditableCell value={r.does} computedValue={r.doesComputed} overridden={r.doesOverridden}
                          onChange={(v) => setDoesOverride(r.year, v)} onReset={() => clearOverride(r.year, 'does')} />
                      )}
                    </td>
                    <td className="mono">
                      {r.year === 0 ? num(r.bucks, 1) : (
                        <GoatEditableCell value={r.bucks} computedValue={r.bucksComputed} overridden={r.bucksOverridden}
                          onChange={(v) => setBucksOverride(r.year, v)} onReset={() => clearOverride(r.year, 'bucks')} />
                      )}
                    </td>
                    <td className="mono">{r.kids ? num(r.kids, 1) : '—'}</td>
                    <td className="mono">{r.sold ? num(r.sold, 1) : '—'}</td>
                    <td className="mono">GH₵ {num(r.revenue, 0)}</td>
                    <td className="mono">GH₵ {num(r.totalCost, 0)}</td>
                    <td className="mono" style={{ color: r.netCashFlow >= 0 ? 'var(--green)' : 'var(--rust)' }}>GH₵ {num(r.netCashFlow, 0)}</td>
                    <td className="mono" style={{ color: r.cumulative >= 0 ? 'var(--green)' : 'var(--rust)', fontWeight: 600 }}>GH₵ {num(r.cumulative, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="stat-foot" style={{ marginTop: 14 }}>
            Modeled averages — actual births and sales land on whole animals. Feed assumes browse is
            mostly free; the feed figures cover mineral licks and dry-season supplement only.
          </p>
        </div>
      </div>
    </>
  );
}

function GoatForm({ goat, animals, onClose, onSave }) {
  const [f, setF] = useState({
    tag: goat?.tag || '', name: goat?.name || '', sex: goat?.sex || 'doe', breed: goat?.breed || GOAT_BREEDS[0],
    dob: goat?.dob || '', source: goat?.source || 'Born on farm', acquiredDate: goat?.acquiredDate || todayISO(),
    cost: goat?.cost ?? '', sireId: goat?.sireId || '', damId: goat?.damId || '',
    bloodline: goat?.bloodline || '', status: goat?.status || 'active', notes: goat?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const possibleSires = animals.filter((a) => a.sex === 'buck' && a.id !== goat?.id);
  const possibleDams = animals.filter((a) => a.sex === 'doe' && a.id !== goat?.id);
  function submit() {
    if (!f.tag && !f.name) return;
    onSave({
      ...f, cost: f.cost === '' ? null : Number(f.cost),
      sireId: f.sireId || null, damId: f.damId || null,
    });
  }
  return (
    <Modal title={goat ? 'Edit goat' : 'Add goat'} sub="Tag or name, sex, and pedigree — pedigree powers the inbreeding check." onClose={onClose}>
      <div className="form-grid">
        <Field label="Tag / ID"><input value={f.tag} onChange={set('tag')} placeholder="e.g. G-014" /></Field>
        <Field label="Name"><input value={f.name} onChange={set('name')} /></Field>
        <Field label="Sex">
          <select value={f.sex} onChange={set('sex')}><option value="doe">Doe (female)</option><option value="buck">Buck (male)</option><option value="wether">Wether (castrated)</option></select>
        </Field>
        <Field label="Breed">
          <select value={f.breed} onChange={set('breed')}>{GOAT_BREEDS.map((b) => <option key={b}>{b}</option>)}</select>
        </Field>
        <Field label="Date of birth"><input type="date" value={f.dob} onChange={set('dob')} /></Field>
        <Field label="Source">
          <select value={f.source} onChange={set('source')}><option>Born on farm</option><option>Purchased</option></select>
        </Field>
        <Field label="Acquired / born date"><input type="date" value={f.acquiredDate} onChange={set('acquiredDate')} /></Field>
        {f.source === 'Purchased' && <Field label="Purchase cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} /></Field>}
        <Field label="Sire (buck)">
          <select value={f.sireId} onChange={set('sireId')}>
            <option value="">Unknown / none</option>
            {possibleSires.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}
          </select>
        </Field>
        <Field label="Dam (doe)">
          <select value={f.damId} onChange={set('damId')}>
            <option value="">Unknown / none</option>
            {possibleDams.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}
          </select>
        </Field>
        <Field label="Bloodline / group"><input value={f.bloodline} onChange={set('bloodline')} placeholder="e.g. Founding stock A" /></Field>
        <Field label="Status">
          <select value={f.status} onChange={set('status')}>{GOAT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save goat</button>
      </div>
    </Modal>
  );
}

function HeatForm({ does, onClose, onSave }) {
  const [f, setF] = useState({ doeId: does[0]?.id || '', date: todayISO(), intensity: 'Normal', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() { if (!f.doeId) return; onSave(f); }
  return (
    <Modal title="Log heat observation" sub="Tail wagging, mounting behaviour, swelling/reddening, bleating, reduced appetite." onClose={onClose}>
      <div className="form-grid">
        <Field label="Doe"><select value={f.doeId} onChange={set('doeId')}>{does.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Intensity">
          <select value={f.intensity} onChange={set('intensity')}><option>Low</option><option>Normal</option><option>Strong</option></select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

function MatingForm({ does, bucks, defaultDoe, onClose, onSave }) {
  const [f, setF] = useState({ doeId: defaultDoe || does[0]?.id || '', buckId: bucks[0]?.id || '', date: todayISO(), notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() { if (!f.doeId || !f.buckId) return; onSave(f); }
  return (
    <Modal title="Log mating" sub="Checked against recorded pedigree for inbreeding risk before it saves." onClose={onClose}>
      <div className="form-grid">
        <Field label="Doe"><select value={f.doeId} onChange={set('doeId')}>{does.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Buck"><select value={f.buckId} onChange={set('buckId')}>{bucks.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save mating</button>
      </div>
    </Modal>
  );
}

function KiddingForm({ does, prefill, onClose, onSave }) {
  const [f, setF] = useState({
    matingId: prefill?.matingId || null, doeId: prefill?.doeId || does[0]?.id || '', date: todayISO(),
    liveKids: '', stillborn: '', males: '', females: '', avgBirthWeightKg: '', complications: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.doeId) return;
    onSave({
      ...f, liveKids: Number(f.liveKids) || 0, stillborn: Number(f.stillborn) || 0,
      males: Number(f.males) || 0, females: Number(f.females) || 0,
      avgBirthWeightKg: f.avgBirthWeightKg === '' ? null : Number(f.avgBirthWeightKg),
    });
  }
  return (
    <Modal title="Record kidding" sub="Gestation is ~150 days from mating." onClose={onClose}>
      <div className="form-grid">
        <Field label="Doe"><select value={f.doeId} onChange={set('doeId')}>{does.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Live kids"><input type="number" value={f.liveKids} onChange={set('liveKids')} /></Field>
        <Field label="Stillborn"><input type="number" value={f.stillborn} onChange={set('stillborn')} /></Field>
        <Field label="Males"><input type="number" value={f.males} onChange={set('males')} /></Field>
        <Field label="Females"><input type="number" value={f.females} onChange={set('females')} /></Field>
        <Field label="Avg birth weight (kg)"><input type="number" step="0.1" value={f.avgBirthWeightKg} onChange={set('avgBirthWeightKg')} /></Field>
        <Field label="Complications"><input value={f.complications} onChange={set('complications')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save kidding</button>
      </div>
    </Modal>
  );
}

function KidMortalityForm({ does, prefill, onClose, onSave }) {
  const [f, setF] = useState({
    kiddingId: prefill?.kiddingId || null, doeId: prefill?.doeId || does[0]?.id || '',
    date: todayISO(), cause: KID_MORT_CAUSES[0], stage: 'pre-weaning', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() { if (!f.doeId) return; onSave(f); }
  return (
    <Modal title="Log kid death" sub="Cause and stage help you see where to intervene — bedding, supervision, or the dam herself." onClose={onClose}>
      <div className="form-grid">
        <Field label="Dam"><select value={f.doeId} onChange={set('doeId')}>{does.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Cause"><select value={f.cause} onChange={set('cause')}>{KID_MORT_CAUSES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Stage">
          <select value={f.stage} onChange={set('stage')}><option value="pre-weaning">Pre-weaning</option><option value="post-weaning">Post-weaning</option></select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

function GoatHealthForm({ animals, onClose, onSave }) {
  const [f, setF] = useState({
    animalId: animals[0]?.id || '', date: todayISO(), type: 'Deworming', product: '', dosage: '',
    score: '3', diagnosis: '', cost: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.animalId) return;
    onSave({ ...f, cost: f.cost === '' ? null : Number(f.cost), score: (f.type === 'FAMACHA' || f.type === 'BCS') ? Number(f.score) : null });
  }
  return (
    <Modal title="Add health record" onClose={onClose}>
      <div className="form-grid">
        <Field label="Animal"><select value={f.animalId} onChange={set('animalId')}>{animals.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Type"><select value={f.type} onChange={set('type')}>{HEALTH_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        {(f.type === 'Deworming' || f.type === 'Vaccination') && (
          <>
            <Field label={f.type === 'Deworming' ? 'Dewormer product' : 'Vaccine (e.g. PPR)'}><input value={f.product} onChange={set('product')} /></Field>
            {f.type === 'Deworming' && <Field label="Dosage"><input value={f.dosage} onChange={set('dosage')} /></Field>}
          </>
        )}
        {(f.type === 'FAMACHA' || f.type === 'BCS') && (
          <Field label={f.type === 'FAMACHA' ? 'FAMACHA score (1 red = healthy, 5 white = severe anaemia)' : 'Body Condition Score (1 thin – 5 fat, 3 ideal)'}>
            <select value={f.score} onChange={set('score')}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </Field>
        )}
        {f.type === 'Treatment' && <Field label="Diagnosis / treatment" span2><input value={f.diagnosis} onChange={set('diagnosis')} /></Field>}
        <Field label="Cost (GH₵)"><input type="number" step="0.01" value={f.cost} onChange={set('cost')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save record</button>
      </div>
    </Modal>
  );
}

function GoatWeightForm({ animals, onClose, onSave }) {
  const [f, setF] = useState({ animalId: animals[0]?.id || '', date: todayISO(), weightKg: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() { if (!f.animalId || f.weightKg === '') return; onSave({ ...f, weightKg: Number(f.weightKg) }); }
  return (
    <Modal title="Log weight" onClose={onClose}>
      <div className="form-grid">
        <Field label="Animal"><select value={f.animalId} onChange={set('animalId')}>{animals.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Weight (kg)"><input type="number" step="0.1" value={f.weightKg} onChange={set('weightKg')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

function GoatSaleForm({ animals, onClose, onSave }) {
  const [f, setF] = useState({ animalId: animals[0]?.id || '', date: todayISO(), buyer: '', weightKg: '', price: '', notes: '', cashAmount: '', momoAmount: '', creditAmount: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const price = Number(f.price) || 0;
  const splitTotal = (Number(f.cashAmount) || 0) + (Number(f.momoAmount) || 0) + (Number(f.creditAmount) || 0);
  const splitOk = splitTotal === 0 || Math.abs(splitTotal - price) < 0.01;
  const hasCreditSplit = (Number(f.creditAmount) || 0) > 0;
  function submit() {
    if (!f.animalId || f.price === '') return;
    const cash = Number(f.cashAmount) || 0;
    const momo = Number(f.momoAmount) || 0;
    const credit = Number(f.creditAmount) || 0;
    const hasAnySplit = cash + momo + credit > 0;
    onSave({
      ...f, weightKg: f.weightKg === '' ? null : Number(f.weightKg), price,
      cashAmount: hasAnySplit ? cash : price,
      momoAmount: hasAnySplit ? momo : 0,
      creditAmount: hasAnySplit ? credit : 0,
      paymentStatus: hasCreditSplit ? 'credit' : 'paid',
      payments: [],
    });
  }
  return (
    <Modal title="Record goat sale" sub="Ghana goat prices spike around Christmas, Easter, funerals, and Eid — this builds your own seasonal price history." onClose={onClose}>
      <div className="form-grid">
        <Field label="Animal"><select value={f.animalId} onChange={set('animalId')}>{animals.map((a) => <option key={a.id} value={a.id}>{a.name || a.tag}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Buyer"><input value={f.buyer} onChange={set('buyer')} /></Field>
        <Field label="Weight (kg)"><input type="number" step="0.1" value={f.weightKg} onChange={set('weightKg')} /></Field>
        <Field label="Price (GH₵)"><input type="number" step="0.01" value={f.price} onChange={set('price')} /></Field>
      </div>
      {/* Payment mode split */}
      <div style={{ margin: '10px 0 4px', fontSize: 12, color: '#aaa', fontWeight: 600 }}>
        💰 How was it paid? <span style={{ color: '#666', fontWeight: 400 }}>(split across modes — leave blank if all cash)</span>
      </div>
      <div className="form-grid">
        <Field label="💵 Cash (GH₵)"><input type="number" step="0.01" min="0" value={f.cashAmount} onChange={set('cashAmount')} placeholder="0.00" /></Field>
        <Field label="📱 MoMo (GH₵)"><input type="number" step="0.01" min="0" value={f.momoAmount} onChange={set('momoAmount')} placeholder="0.00" /></Field>
        <Field label="📋 Credit (GH₵)"><input type="number" step="0.01" min="0" value={f.creditAmount} onChange={set('creditAmount')} placeholder="0.00" /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {splitTotal > 0 && !splitOk && (
        <p style={{ color: '#e05c5c', fontSize: 12, margin: '4px 0 8px' }}>
          ⚠️ Split total GH₵ {num(splitTotal, 2)} ≠ price GH₵ {num(price, 2)}
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit} disabled={splitTotal > 0 && !splitOk}>Save sale</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ===================== GENERIC "MY FARMS" ======================= */
/* Any crop or livestock type Gilbert adds beyond the built-in     */
/* Poultry / Bell Pepper / Goats modules. Crop farms reuse the same */
/* SprayProgrammeTab as Bell Pepper — same engine, same UI, any crop. */
/* ============================================================= */

const FARM_CATEGORIES = [['crop', 'Crop'], ['livestock', 'Livestock']];

function FarmsWorkspace({
  farms, reminders, onAddFarm, onUpdateFarm, onDeleteFarm,
  onAddField, onUpdateField, onDeleteField,
  onAddReminder, onAddScouting, onDeleteScouting, onAddHarvest, onDeleteHarvest,
  onAddHealthLog, onDeleteHealthLog, onAddFeedLog, onDeleteFeedLog, onAddSale, onDeleteSale,
  onUpdateCustomSale, onAddCustomSalePayment,
}) {
  const { askConfirm } = useToastConfirm();
  const [activeFarmId, setActiveFarmId] = useState(farms[0]?.id || null);
  const [modal, setModal] = useState(null);
  const [editingFarm, setEditingFarm] = useState(null);
  const [showCompleted, setShowCompleted] = useState(false);

  const activeFarm = farms.find((f) => f.id === activeFarmId) || farms.find((f) => f.status !== 'completed') || farms[0];

  return (
    <>
      <header className="header">
        <div>
          <p className="brand-eyebrow">My Farms</p>
          <h1 className="brand-title">{activeFarm ? activeFarm.name : 'Add your first farm'}</h1>
          <p className="brand-sub">
            {activeFarm ? `${activeFarm.category === 'crop' ? 'Crop' : 'Livestock'} · ${activeFarm.subtype || 'unspecified type'}` : 'Any crop or livestock type not already covered by Poultry, Bell Pepper, or Goats'}
            {activeFarm && <>{' '}<button className="link-btn" onClick={() => { setEditingFarm(activeFarm); setModal('farm'); }}>Edit farm</button></>}
          </p>
        </div>
      </header>

      <div className="seg-row">
        <div className="flock-seg">
          {farms
            .filter((f) => f.status !== 'completed' || showCompleted || f.id === activeFarmId)
            .map((f) => (
              <button key={f.id} className={activeFarmId === f.id || (!activeFarmId && f.id === activeFarm?.id) ? 'active' : ''} onClick={() => setActiveFarmId(f.id)}>
                {f.name}{f.status === 'completed' ? ' ✓' : ''}
              </button>
            ))}
          <button className="seg-add" onClick={() => { setEditingFarm(null); setModal('farm'); }}>+ Add farm</button>
          {farms.some((f) => f.status === 'completed') && (
            <button className="seg-add" onClick={() => setShowCompleted((v) => !v)}>{showCompleted ? 'Hide completed' : 'Show completed'}</button>
          )}
        </div>
      </div>

      {!activeFarm ? (
        <p className="empty" style={{ padding: '18px 0' }}>
          No farms added yet — tap <strong>+ Add farm</strong> to set up any crop or livestock type
          not already covered by Poultry, Bell Pepper, or Goats. Each crop farm gets its own fields
          and spray programme (manual entry, a repeating pattern, CSV upload, or the Bell Pepper
          template as a starting point) — livestock farms get a headcount, health log, feed log,
          and sales log.
        </p>
      ) : activeFarm.category === 'crop' ? (
        <CropFarmDetail
          farm={activeFarm} reminders={reminders}
          onAddField={(field) => onAddField(activeFarm.id, field)}
          onUpdateField={(fieldId, patch) => onUpdateField(activeFarm.id, fieldId, patch)}
          onDeleteField={(fieldId) => onDeleteField(activeFarm.id, fieldId)}
          onAddReminder={onAddReminder}
          onAddScouting={(entry) => onAddScouting(activeFarm.id, entry)}
          onDeleteScouting={(id) => onDeleteScouting(activeFarm.id, id)}
          onAddHarvest={(entry) => onAddHarvest(activeFarm.id, entry)}
          onDeleteHarvest={(id) => onDeleteHarvest(activeFarm.id, id)}
        />
      ) : (
        <LivestockFarmDetail
          farm={activeFarm}
          onAddHealthLog={(entry) => onAddHealthLog(activeFarm.id, entry)}
          onDeleteHealthLog={(id) => onDeleteHealthLog(activeFarm.id, id)}
          onAddFeedLog={(entry) => onAddFeedLog(activeFarm.id, entry)}
          onDeleteFeedLog={(id) => onDeleteFeedLog(activeFarm.id, id)}
          onAddSale={(entry) => onAddSale(activeFarm.id, entry)}
          onDeleteSale={(id) => onDeleteSale(activeFarm.id, id)}
          onUpdateSale={onUpdateCustomSale}
          onLogPayment={onAddCustomSalePayment}
        />
      )}

      {modal === 'farm' && (
        <FarmForm
          farm={editingFarm}
          onClose={() => { setModal(null); setEditingFarm(null); }}
          onSave={(f) => {
            if (editingFarm) onUpdateFarm(f.id, f);
            else { onAddFarm(f); setActiveFarmId(f.id); }
            setModal(null); setEditingFarm(null);
          }}
          onDelete={editingFarm ? async () => {
            if (await askConfirm(`Delete ${editingFarm.name} and everything logged under it? This can't be undone.`)) {
              onDeleteFarm(editingFarm.id);
              setModal(null); setEditingFarm(null);
              setActiveFarmId(null);
            }
          } : null}
        />
      )}
    </>
  );
}

function FarmForm({ farm, onClose, onSave, onDelete }) {
  const isEdit = Boolean(farm);
  const [f, setF] = useState({
    name: farm?.name || '', category: farm?.category || 'crop', subtype: farm?.subtype || '',
    startDate: farm?.startDate || todayISO(), location: farm?.location || '',
    status: farm?.status || 'active', notes: farm?.notes || '',
    headcount: farm?.headcount ?? '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.name || !f.subtype) return;
    onSave({
      id: farm?.id || newId(), name: f.name, category: f.category, subtype: f.subtype,
      startDate: f.startDate, location: f.location || '', status: f.status, notes: f.notes || '',
      fields: farm?.fields || [], scouting: farm?.scouting || [], harvests: farm?.harvests || [],
      headcount: f.headcount === '' ? null : Number(f.headcount),
      healthLog: farm?.healthLog || [], feedLog: farm?.feedLog || [], salesLog: farm?.salesLog || [],
    });
  }
  return (
    <Modal
      title={isEdit ? `Edit ${farm.name}` : 'Add a new farm'}
      sub="Any crop or livestock type not already covered by Poultry, Bell Pepper, or Goats."
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Farm name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Maize Plot, Rabbit Hutch" /></Field>
        <Field label="Category">
          <select value={f.category} onChange={set('category')}>
            {FARM_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field label={f.category === 'crop' ? 'Crop type' : 'Species / type'}>
          <input value={f.subtype} onChange={set('subtype')} placeholder={f.category === 'crop' ? 'e.g. Maize, Tomatoes' : 'e.g. Rabbits, Cattle'} />
        </Field>
        <Field label="Start date"><input type="date" value={f.startDate} onChange={set('startDate')} /></Field>
        <Field label="Location"><input value={f.location} onChange={set('location')} /></Field>
        {f.category === 'livestock' && (
          <Field label="Headcount"><input type="number" value={f.headcount} onChange={set('headcount')} /></Field>
        )}
        {isEdit && (
          <Field label="Status">
            <select value={f.status} onChange={set('status')}>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
            </select>
          </Field>
        )}
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions" style={{ justifyContent: onDelete ? 'space-between' : 'flex-end' }}>
        {onDelete && <button className="link-btn rust" onClick={onDelete}>Delete farm</button>}
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-green" onClick={submit}>{isEdit ? 'Save changes' : 'Add farm'}</button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------------- Crop farm detail (generic — any crop) ---------------- */

function CropFarmDetail({
  farm, reminders, onAddField, onUpdateField, onDeleteField, onAddReminder,
  onAddScouting, onDeleteScouting, onAddHarvest, onDeleteHarvest,
}) {
  const { askConfirm } = useToastConfirm();
  const [view, setView] = useState('fields'); // 'fields' | 'programme' | 'scouting' | 'harvest'
  const [modal, setModal] = useState(null);
  const [activeFieldId, setActiveFieldId] = useState(farm.fields?.[0]?.id || null);
  const fields = farm.fields || [];
  const activeField = fields.find((fl) => fl.id === activeFieldId) || fields[0];

  return (
    <>
      <div className="field-seg" style={{ marginBottom: 18 }}>
        <button className={view === 'fields' ? 'active' : ''} onClick={() => setView('fields')}>Fields</button>
        <button className={view === 'programme' ? 'active' : ''} onClick={() => setView('programme')}>Spray Programme</button>
        <button className={view === 'scouting' ? 'active' : ''} onClick={() => setView('scouting')}>Scouting</button>
        <button className={view === 'harvest' ? 'active' : ''} onClick={() => setView('harvest')}>Harvest</button>
      </div>

      {view === 'fields' && (
        <>
          <div className="panel-head" style={{ marginBottom: 6 }}>
            <h3 style={{ fontSize: 18 }}>Fields</h3>
            <button className="btn btn-green" onClick={() => setModal('field')}>+ Add field</button>
          </div>
          {fields.length === 0 ? (
            <p className="empty" style={{ padding: '18px 0' }}>No fields yet for {farm.name} — add one to start tracking planting dates and a spray programme.</p>
          ) : (
            <div className="field-card-grid">
              {fields.map((fl) => (
                <div className="panel" key={fl.id} style={{ marginBottom: 0 }}>
                  <div className="panel-head"><h3>{fl.name}</h3></div>
                  <div style={{ padding: '4px 0 10px' }}>
                    <div className="kv"><span className="k">Planted</span><span className="v">{fl.transplantDate ? fmtDate(fl.transplantDate) : 'not set'}</span></div>
                    {fl.sizeAcres != null && <div className="kv"><span className="k">Size</span><span className="v">{num(fl.sizeAcres, 2)} acres</span></div>}
                    {fl.notes && <div className="kv"><span className="k">Notes</span><span className="v" style={{ textAlign: 'right' }}>{fl.notes}</span></div>}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="btn" onClick={() => { setActiveFieldId(fl.id); setModal('field:' + fl.id); }}>Edit</button>
                    <button className="btn" onClick={() => { setActiveFieldId(fl.id); setView('programme'); }}>Spray programme</button>
                    <button className="link-btn rust" onClick={async () => { if (await askConfirm(`Delete ${fl.name}? Its spray programme and history go with it.`)) onDeleteField(fl.id); }}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {view === 'programme' && (
        fields.length === 0 ? (
          <p className="empty" style={{ padding: '18px 0' }}>Add a field first to plan its spray programme.</p>
        ) : (
          <>
            {fields.length > 1 && (
              <div className="field-seg" style={{ marginBottom: 14 }}>
                {fields.map((fl) => (
                  <button key={fl.id} className={activeField?.id === fl.id ? 'active' : ''} onClick={() => setActiveFieldId(fl.id)}>{fl.name}</button>
                ))}
              </div>
            )}
            <SprayProgrammeTab
              field={activeField}
              reminders={reminders}
              onAddReminder={onAddReminder}
              onLogNow={() => {}}
              showPepperRules={false}
              onAddEvent={(ev) => onUpdateField(activeField.id, { sprayProgramme: { events: [...((activeField.sprayProgramme && activeField.sprayProgramme.events) || []), ev] } })}
              onAddPattern={(events) => onUpdateField(activeField.id, { sprayProgramme: { events: [...((activeField.sprayProgramme && activeField.sprayProgramme.events) || []), ...events] } })}
              onLoadTemplate={() => onUpdateField(activeField.id, { sprayProgramme: { events: loadBellPepperTemplate() } })}
              onUploadCsv={(events) => onUpdateField(activeField.id, { sprayProgramme: { events: [...((activeField.sprayProgramme && activeField.sprayProgramme.events) || []), ...events] } })}
              onDeleteEvent={(eventId) => onUpdateField(activeField.id, { sprayProgramme: { events: ((activeField.sprayProgramme && activeField.sprayProgramme.events) || []).filter((e) => e.id !== eventId) } })}
            />
          </>
        )
      )}

      {view === 'scouting' && (
        <GenericLogView
          title="Scouting" farm={farm} entries={farm.scouting || []}
          onAdd={() => setModal('scouting')} onDelete={onDeleteScouting}
          columns={[['date', 'Date'], ['notes', 'Observation'], ['severity', 'Severity']]}
        />
      )}

      {view === 'harvest' && (
        <GenericLogView
          title="Harvest" farm={farm} entries={farm.harvests || []}
          onAdd={() => setModal('harvest')} onDelete={onDeleteHarvest}
          columns={[['date', 'Date'], ['quantityKg', 'Qty (kg)'], ['notes', 'Notes']]}
        />
      )}

      {(modal === 'field' || (typeof modal === 'string' && modal.startsWith('field:'))) && (
        <CustomFieldForm
          field={typeof modal === 'string' && modal.startsWith('field:') ? fields.find((fl) => fl.id === modal.split(':')[1]) : null}
          onClose={() => setModal(null)}
          onSave={(fl) => {
            if (fl.id && fields.some((x) => x.id === fl.id)) onUpdateField(fl.id, fl);
            else onAddField(fl);
            setModal(null);
          }}
        />
      )}
      {modal === 'scouting' && (
        <SimpleLogForm
          title="Add scouting observation"
          fields={[['date', 'Date', 'date'], ['severity', 'Severity', 'text'], ['notes', 'Observation', 'textarea']]}
          onClose={() => setModal(null)}
          onSave={(entry) => { onAddScouting(entry); setModal(null); }}
        />
      )}
      {modal === 'harvest' && (
        <SimpleLogForm
          title="Log a harvest"
          fields={[['date', 'Date', 'date'], ['quantityKg', 'Quantity (kg)', 'number'], ['notes', 'Notes', 'textarea']]}
          onClose={() => setModal(null)}
          onSave={(entry) => { onAddHarvest(entry); setModal(null); }}
        />
      )}
    </>
  );
}

function CustomFieldForm({ field, onClose, onSave }) {
  const isEdit = Boolean(field);
  const [f, setF] = useState({
    name: field?.name || '', sizeAcres: field?.sizeAcres ?? '',
    transplantDate: field?.transplantDate || '', notes: field?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.name) return;
    onSave({
      id: field?.id || newId(), name: f.name,
      sizeAcres: f.sizeAcres === '' ? null : Number(f.sizeAcres),
      transplantDate: f.transplantDate || '', notes: f.notes || '',
      sprayProgramme: field?.sprayProgramme || { events: [] },
    });
  }
  return (
    <Modal title={isEdit ? `Edit ${field.name}` : 'Add a field'} onClose={onClose}>
      <div className="form-grid">
        <Field label="Field name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Plot 1" /></Field>
        <Field label="Size (acres)"><input type="number" step="0.1" value={f.sizeAcres} onChange={set('sizeAcres')} /></Field>
        <Field label="Planting / start date"><input type="date" value={f.transplantDate} onChange={set('transplantDate')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>{isEdit ? 'Save changes' : 'Add field'}</button>
      </div>
    </Modal>
  );
}

/* ---------------- Livestock farm detail (generic — any species) ---------------- */

function LivestockFarmDetail({ farm, onAddHealthLog, onDeleteHealthLog, onAddFeedLog, onDeleteFeedLog, onAddSale, onDeleteSale, onUpdateSale, onLogPayment }) {
  const [view, setView] = useState('overview');
  const [modal, setModal] = useState(null);
  const [payModal, setPayModal] = useState(null); // { sale, saleAmount }
  const [period, setPeriod] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const { askConfirm } = useToastConfirm();
  const totalFeedCost = (farm.feedLog || []).reduce((s, e) => s + (Number(e.cost) || 0), 0);
  const totalSalesRevenue = (farm.salesLog || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalOwed = (farm.salesLog || []).reduce((s, e) => s + calcOwed(e, Number(e.amount) || 0), 0);

  const sortedSales = [...(farm.salesLog || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
  const visibleSales = filterByPeriod(sortedSales, period, customStart, customEnd);
  const periodRevenue = visibleSales.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  return (
    <>
      <div className="field-seg" style={{ marginBottom: 18 }}>
        <button className={view === 'overview' ? 'active' : ''} onClick={() => setView('overview')}>Overview</button>
        <button className={view === 'health' ? 'active' : ''} onClick={() => setView('health')}>Health</button>
        <button className={view === 'feed' ? 'active' : ''} onClick={() => setView('feed')}>Feed</button>
        <button className={view === 'sales' ? 'active' : ''} onClick={() => setView('sales')}>Sales</button>
      </div>

      {view === 'overview' && (
        <>
          <p className="stat-foot" style={{ marginTop: 0 }}>
            A general-purpose tracker for {farm.subtype} — headcount, health, feed, and sales. This is
            deliberately simpler than the Poultry or Goats modules, which are built around the specific
            biology of those animals; for a new species this covers the basics without assuming details
            that don't apply.
          </p>
          <div className="grid grid-4">
            <StatCard title="Headcount" value={farm.headcount != null ? num(farm.headcount) : '—'} tone="gold" />
            <StatCard title="Feed Cost" value={`GH₵ ${num(totalFeedCost, 2)}`} />
            <StatCard title="Sales Revenue" value={`GH₵ ${num(totalSalesRevenue, 2)}`} tone="green" />
            <StatCard title="Health Entries" value={num((farm.healthLog || []).length)} />
          </div>
          {totalOwed > 0 && (
            <div className="alert-banner" style={{ marginTop: 14 }}>
              ⚠ GH₵ {num(totalOwed, 2)} outstanding in credit sales —{' '}
              <button className="link-btn" onClick={() => setView('sales')}>view sales</button>
            </div>
          )}
        </>
      )}

      {view === 'health' && (
        <GenericLogView
          title="Health" farm={farm} entries={farm.healthLog || []}
          onAdd={() => setModal('health')} onDelete={onDeleteHealthLog}
          columns={[['date', 'Date'], ['type', 'Type'], ['notes', 'Notes']]}
        />
      )}
      {view === 'feed' && (
        <GenericLogView
          title="Feed" farm={farm} entries={farm.feedLog || []}
          onAdd={() => setModal('feed')} onDelete={onDeleteFeedLog}
          columns={[['date', 'Date'], ['feedType', 'Feed'], ['quantityKg', 'Qty (kg)'], ['cost', 'Cost (GHS)']]}
        />
      )}

      {view === 'sales' && (
        <>
          <div className="panel-head" style={{ marginBottom: 6 }}>
            <h3 style={{ fontSize: 18 }}>Sales</h3>
            <button className="btn btn-green" onClick={() => setModal('sale')}>+ Log sale</button>
          </div>
          {totalOwed > 0 && (
            <div className="alert-banner" style={{ marginBottom: 10 }}>
              ⚠ GH₵ {num(totalOwed, 2)} outstanding across credit sales
            </div>
          )}
          <PeriodFilter
            period={period} onPeriod={setPeriod}
            customStart={customStart} customEnd={customEnd}
            onCustomStart={setCustomStart} onCustomEnd={setCustomEnd}
          />
          {period !== 'all' && (
            <p style={{ fontSize: 12, color: '#aaa', marginBottom: 10 }}>
              {visibleSales.length} sale(s) · Revenue: <strong style={{ color: 'var(--gold)' }}>GH₵ {num(periodRevenue, 2)}</strong>
            </p>
          )}
          {sortedSales.length === 0 ? (
            <p className="empty" style={{ padding: '18px 0' }}>No sales logged yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th><th>Buyer</th><th>Qty</th><th>Amount (GH₵)</th><th>Status</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {visibleSales.length === 0 ? (
                    <tr><td colSpan={6} className="empty">No sales in this period.</td></tr>
                  ) : visibleSales.map((s) => {
                    const saleAmount = Number(s.amount) || 0;
                    const owed = calcOwed(s, saleAmount);
                    return (
                      <tr key={s.id}>
                        <td className="mono">{fmtDate(s.date)}</td>
                        <td>{s.buyer || '—'}</td>
                        <td>{s.quantity || '—'}</td>
                        <td>GH₵ {num(saleAmount, 2)}</td>
                        <td><CreditBadge sale={s} saleAmount={saleAmount} /></td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {s.paymentStatus === 'credit' && owed > 0 && onLogPayment && (
                            <button className="link-btn gold" style={{ marginRight: 8 }}
                              onClick={() => setPayModal({ sale: s, saleAmount })}>
                              Log payment
                            </button>
                          )}
                          <button className="link-btn rust" onClick={async () => {
                            if (await askConfirm('Delete this sale record?')) onDeleteSale(s.id);
                          }}>Delete</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {modal === 'health' && (
        <SimpleLogForm
          title="Add health record"
          fields={[['date', 'Date', 'date'], ['type', 'Type (vaccination, treatment, etc.)', 'text'], ['notes', 'Notes', 'textarea']]}
          onClose={() => setModal(null)}
          onSave={(entry) => { onAddHealthLog(entry); setModal(null); }}
        />
      )}
      {modal === 'feed' && (
        <SimpleLogForm
          title="Log feed"
          fields={[['date', 'Date', 'date'], ['feedType', 'Feed type', 'text'], ['quantityKg', 'Quantity (kg)', 'number'], ['cost', 'Cost (GHS)', 'number']]}
          onClose={() => setModal(null)}
          onSave={(entry) => { onAddFeedLog(entry); setModal(null); }}
        />
      )}
      {modal === 'sale' && (
        <CustomSaleForm
          onClose={() => setModal(null)}
          onSave={(entry) => { onAddSale(entry); setModal(null); }}
        />
      )}

      {payModal && (
        <LogPaymentModal
          sale={payModal.sale}
          saleAmount={payModal.saleAmount}
          buyerName={payModal.sale.buyer}
          onClose={() => setPayModal(null)}
          onLogPayment={(payment, fullyPaid) => {
            if (onLogPayment) onLogPayment(farm.id, payModal.sale.id, payment);
            if (fullyPaid && onUpdateSale) onUpdateSale(farm.id, payModal.sale.id, { paymentStatus: 'paid' });
            setPayModal(null);
          }}
          onMarkPaid={() => {
            if (onUpdateSale) onUpdateSale(farm.id, payModal.sale.id, { paymentStatus: 'paid' });
            setPayModal(null);
          }}
        />
      )}
    </>
  );
}

function CustomSaleForm({ onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), buyer: '', quantity: '', amount: '', notes: '', paymentStatus: 'paid' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (f.amount === '') return;
    onSave({ ...f, quantity: f.quantity === '' ? null : Number(f.quantity), amount: Number(f.amount), paymentStatus: f.paymentStatus, payments: [] });
  }
  return (
    <Modal title="Log a sale" onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Buyer"><input value={f.buyer} onChange={set('buyer')} /></Field>
        <Field label="Quantity"><input type="number" step="1" value={f.quantity} onChange={set('quantity')} /></Field>
        <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Payment">
          <select value={f.paymentStatus} onChange={set('paymentStatus')}>
            <option value="paid">Paid (cash / transfer)</option>
            <option value="credit">Credit (pay later)</option>
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Save sale</button>
      </div>
    </Modal>
  );
}

/* ---------------- Shared small pieces ---------------- */

function GenericLogView({ title, entries, onAdd, onDelete, columns }) {
  const { askConfirm } = useToastConfirm();
  const sorted = [...entries].sort((a, b) => new Date(b.date) - new Date(a.date));
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 6 }}>
        <h3 style={{ fontSize: 18 }}>{title}</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Add</button>
      </div>
      {sorted.length === 0 ? (
        <p className="empty" style={{ padding: '18px 0' }}>Nothing logged yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead><tr>{columns.map(([k, label]) => <th key={k}>{label}</th>)}<th></th></tr></thead>
            <tbody>
              {sorted.map((e) => (
                <tr key={e.id}>
                  {columns.map(([k]) => (
                    <td key={k} className={k === 'date' ? 'mono' : undefined}>
                      {k === 'date' ? fmtDate(e[k]) : (e[k] ?? '—')}
                    </td>
                  ))}
                  <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this entry?')) onDelete(e.id); }}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** A small generic add-entry form driven by a field spec, used for every
    simple log (scouting, harvest, health, feed, sales) so those five don't
    each need their own bespoke form component. */
function SimpleLogForm({ title, fields, onClose, onSave }) {
  const initial = { date: todayISO() };
  fields.forEach(([key]) => { if (!(key in initial)) initial[key] = ''; });
  const [f, setF] = useState(initial);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    const out = { id: newId() };
    fields.forEach(([key, , type]) => {
      const v = f[key];
      out[key] = type === 'number' ? (v === '' ? null : Number(v)) : (v || null);
    });
    onSave(out);
  }
  return (
    <Modal title={title} onClose={onClose}>
      <div className="form-grid">
        {fields.map(([key, label, type]) => (
          <Field key={key} label={label} span2={type === 'textarea'}>
            {type === 'textarea'
              ? <textarea rows={2} value={f[key]} onChange={set(key)} />
              : <input type={type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'} value={f[key]} onChange={set(key)} />}
          </Field>
        ))}
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}

function FarmWorkspace({ data, onAddExpense, onUpdateExpense, onDeleteExpense, onSaveStaff, onDeleteStaff, onNewInvoice, onDeleteInvoice, onAddBsfBatch, onUpdateBsfBatch, onDeleteBsfBatch, onAddOwnerLoan, onUpdateOwnerLoan, onDeleteOwnerLoan, onAddLoanRepayment, onDeleteLoanRepayment, onSaveExpenseTemplate, onDeleteExpenseTemplate, onApplyExpenseTemplate }) {
  const [modal, setModal] = useState(null);
  const [view, setView] = useState('pl');   // 'pl' | 'assets' | 'staff' | 'fuel' | 'bsf' | 'loans' | 'templates'
  const [editingPayment, setEditingPayment] = useState(null);
  const [editingStaff, setEditingStaff] = useState(null);
  const [editingFuel, setEditingFuel] = useState(null);
  const [editingBsfBatch, setEditingBsfBatch] = useState(null);
  const [editingOwnerLoan, setEditingOwnerLoan] = useState(null);
  const [repayingLoanId, setRepayingLoanId] = useState(null);

  const allExpenses = data.expenses || [];
  const capital = allExpenses.filter((e) => e.capital);
  const running = allExpenses.filter((e) => !e.capital);
  const staff = data.staff || [];
  const payments = allExpenses.filter((e) => e.staffId);
  const fuel = allExpenses.filter((e) => e.category === 'Fuel');

  const fields = (data.pepper && data.pepper.fields) || [];
  const flocks = data.flocks || [];
  const labelFor = (e) => {
    if (e.target === 'shared' || !e.target) {
      return e.scope === 'pepper' ? 'All fields' : e.scope === 'poultry' ? 'All flocks' : e.scope === 'goats' ? 'Whole herd' : 'Whole farm';
    }
    const f = fields.find((x) => x.id === e.target);
    if (f) return f.name;
    const fl = flocks.find((x) => x.id === e.target);
    return fl ? fl.flockName : 'Whole farm';
  };

  // Capital is charged over its life, so only the written-off share hits margin.
  const capexCharge = (scope) => capital
    .filter((e) => e.scope === scope)
    .reduce((s, e) => s + chargedToDate(e), 0);
  const runningCost = (scope) => running
    .filter((e) => e.scope === scope)
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);

  // ---- Poultry ----
  const poultryRevenue = (data.sales || []).reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const feedCost = (data.feed || []).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const litterCost = (data.litter || []).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const flockSetup = flocks.reduce((s, f) => s + (Number(f.setupCost) || 0), 0);
  const medCost = (data.meds || []).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const poultryCost = feedCost + litterCost + flockSetup + medCost + runningCost('poultry') + capexCharge('poultry');
  const poultryMargin = poultryRevenue - poultryCost;

  // ---- Pepper ----
  const p = data.pepper || {};
  const pepperRevenue = (p.harvests || []).reduce((s, h) => s + harvestRev(h), 0);
  const sprayCost = (p.sprays || []).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const fieldSetup = fields.reduce((s, f) => s + (Number(f.setupCost) || 0), 0);
  const pepperCost = sprayCost + fieldSetup + runningCost('pepper') + capexCharge('pepper');
  const pepperMargin = pepperRevenue - pepperCost;

  // ---- Goats ----
  const g = data.goats || {};
  const goatAnimals = g.animals || [];
  const goatRevenue = (g.sales || []).reduce((s, r) => s + (Number(r.price) || 0), 0);
  const goatPurchaseCost = goatAnimals.filter((a) => a.source === 'Purchased').reduce((s, a) => s + (Number(a.cost) || 0), 0);
  const goatHealthCost = (g.health || []).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const goatCost = goatPurchaseCost + goatHealthCost + runningCost('goats') + capexCharge('goats');
  const goatMargin = goatRevenue - goatCost;

  // ---- General ----
  const generalCost = runningCost('general') + capexCharge('general');

  const totalRevenue = poultryRevenue + pepperRevenue + goatRevenue;
  const totalCost = poultryCost + pepperCost + goatCost + generalCost;
  const netProfit = totalRevenue - totalCost;

  const totalInvested = capital.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalBookValue = capital.reduce((s, e) => s + bookValue(e), 0);

  const manureBags = (data.litter || [])
    .filter((r) => r.action === 'Removed to field')
    .reduce((s, r) => s + (Number(r.quantity) || 0), 0);

  const enterpriseChart = [
    { name: 'Poultry', revenue: Math.round(poultryRevenue), cost: Math.round(poultryCost) },
    { name: 'Bell pepper', revenue: Math.round(pepperRevenue), cost: Math.round(pepperCost) },
    { name: 'Goats', revenue: Math.round(goatRevenue), cost: Math.round(goatCost) },
    { name: 'General', revenue: 0, cost: Math.round(generalCost) },
  ];

  const sortedRunning = [...running].sort((a, b) => new Date(b.date) - new Date(a.date));
  const byCategory = {};
  sortedRunning.forEach((e) => { byCategory[e.category] = (byCategory[e.category] || 0) + (Number(e.amount) || 0); });

  return (
    <>
      <header className="header">
        <div>
          <p className="brand-eyebrow">{data.farmProfile.farmName || 'My Farm'} · Whole Farm</p>
          <h1 className="brand-title">Farm Profit &amp; Loss</h1>
          <p className="brand-sub">{data.farmProfile.location || 'Location not set'} · poultry + bell pepper combined</p>
        </div>
        <div className="day-stamp">
          <DayRing pct={totalRevenue ? Math.max(0, Math.min(1, netProfit / Math.max(totalRevenue, 1))) : 0} color={netProfit >= 0 ? '#7A9A66' : '#C15F41'} />
          <div>
            <div className={`num ${netProfit >= 0 ? 'pepper' : ''}`}>GH₵ {num(netProfit, 2)}</div>
            <div className="label">net {netProfit >= 0 ? 'profit' : 'loss'} to date</div>
          </div>
        </div>
      </header>

      <div className="field-seg" style={{ marginBottom: 20 }}>
        <button className={view === 'pl' ? 'active' : ''} onClick={() => setView('pl')}>Profit &amp; loss</button>
        <button className={view === 'assets' ? 'active' : ''} onClick={() => setView('assets')}>Structures &amp; assets</button>
        <button className={view === 'staff' ? 'active' : ''} onClick={() => setView('staff')}>Farm Team</button>
        <button className={view === 'fuel' ? 'active' : ''} onClick={() => setView('fuel')}>Fuel</button>
        <button className={view === 'bsf' ? 'active' : ''} onClick={() => setView('bsf')}>BSF Larvae</button>
        <button className={view === 'loans' ? 'active' : ''} onClick={() => setView('loans')}>Owner Loans</button>
        <button className={view === 'templates' ? 'active' : ''} onClick={() => setView('templates')}>Quick expenses</button>
        <button className={view === 'export' ? 'active' : ''} onClick={() => setView('export')}>Export</button>
      </div>

      {view === 'pl' && (<>
        <div className="grid grid-4">
          <StatCard title="Total Revenue" value={`GH₵ ${num(totalRevenue, 2)}`} tone="green" foot="poultry + pepper sales" />
          <StatCard title="Total Cost" value={`GH₵ ${num(totalCost, 2)}`} tone="rust" foot="inputs + running + structure share" />
          <StatCard title="Net Profit" value={`GH₵ ${num(netProfit, 2)}`} tone={netProfit >= 0 ? 'green' : 'rust'} foot={netProfit >= 0 ? 'farm is in profit' : 'farm below break-even'} />
          <StatCard title="Manure Recycled" value={manureBags ? `${num(manureBags, 1)} bags` : '—'} tone="green" foot="poultry litter to fields" />
        </div>

        <div className="grid grid-2" style={{ marginTop: 18 }}>
          <div className="panel">
            <div className="panel-head"><h3>Revenue vs cost by enterprise</h3></div>
            <div className="chart-card">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={enterpriseChart} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="#423827" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: '#423827' }} />
                  <YAxis tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: '#241F18', border: '1px solid #423827', borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#B9AD9A' }} />
                  <Bar dataKey="revenue" name="Revenue (GH₵)" fill="#7A9A66" barSize={18} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="cost" name="Cost (GH₵)" fill="#C15F41" barSize={18} radius={[3, 3, 0, 0]} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head"><h3>Enterprise breakdown</h3></div>
            <div style={{ padding: '4px 0 10px' }}>
              <div className="kv"><span className="k">Poultry revenue</span><span className="v">GH₵ {num(poultryRevenue, 2)}</span></div>
              <div className="kv"><span className="k">Poultry cost</span><span className="v">GH₵ {num(poultryCost, 2)}</span></div>
              <div className="kv">
                <span className="k">Poultry margin</span>
                <span className="v" style={{ color: poultryMargin >= 0 ? 'var(--green)' : 'var(--rust)' }}>GH₵ {num(poultryMargin, 2)}</span>
              </div>
              <div className="kv"><span className="k">Pepper revenue</span><span className="v">GH₵ {num(pepperRevenue, 2)}</span></div>
              <div className="kv"><span className="k">Pepper cost</span><span className="v">GH₵ {num(pepperCost, 2)}</span></div>
              <div className="kv">
                <span className="k">Pepper margin</span>
                <span className="v" style={{ color: pepperMargin >= 0 ? 'var(--green)' : 'var(--rust)' }}>GH₵ {num(pepperMargin, 2)}</span>
              </div>
              <div className="kv"><span className="k">Goat revenue</span><span className="v">GH₵ {num(goatRevenue, 2)}</span></div>
              <div className="kv"><span className="k">Goat cost</span><span className="v">GH₵ {num(goatCost, 2)}</span></div>
              <div className="kv">
                <span className="k">Goat margin</span>
                <span className="v" style={{ color: goatMargin >= 0 ? 'var(--green)' : 'var(--rust)' }}>GH₵ {num(goatMargin, 2)}</span>
              </div>
              <div className="kv"><span className="k">General costs</span><span className="v">GH₵ {num(generalCost, 2)}</span></div>
              <div className="kv">
                <span className="k">Net profit</span>
                <span className="v" style={{ color: netProfit >= 0 ? 'var(--green)' : 'var(--rust)', fontWeight: 600 }}>GH₵ {num(netProfit, 2)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="panel-head" style={{ margin: '22px 0 14px' }}>
          <h3 style={{ fontSize: 18 }}>Running expenses</h3>
          <button className="btn btn-gold" onClick={() => setModal('expense')}>+ Add expense</button>
        </div>

        {Object.keys(byCategory).length > 0 && (
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            {Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([cat, amt]) => (
              <StatCard key={cat} title={cat} value={`GH₵ ${num(amt, 2)}`} tone="rust" foot="spent to date" />
            ))}
          </div>
        )}

        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>Date</th><th>Category</th><th>Description</th><th>Assigned to</th><th>Amount</th><th></th></tr>
            </thead>
            <tbody>
              {sortedRunning.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{fmtDate(r.date)}</td>
                  <td>{r.category}</td>
                  <td>{r.description || '—'}</td>
                  <td>{labelFor(r)}</td>
                  <td className="mono">GH₵ {num(r.amount, 2)}</td>
                  <td>
                    <span style={{ display: 'flex', gap: 8 }}>
                      {!r.staffId && r.category !== 'Fuel' && (
                        <button className="link-btn" onClick={() => setModal(`expense:${r.id}`)}>Edit</button>
                      )}
                      {r.category === 'Fuel' && <span className="stat-foot" style={{ margin: 0 }}>edit in Fuel tab</span>}
                      <button className="link-btn rust" onClick={() => onDeleteExpense(r.id)}>Delete</button>
                    </span>
                  </td>
                </tr>
              ))}
              {sortedRunning.length === 0 && <tr><td colSpan={6} className="empty">No running expenses yet — add labour, transport, utilities and repairs for a true farm P&amp;L.</td></tr>}
            </tbody>
          </table>
        </div>

        <p className="stat-foot">
          Feed, litter, sprays and flock setup costs are pulled automatically from the poultry and
          pepper workspaces. Add here only what those don&apos;t already capture.
        </p>
      </>)}

      {view === 'assets' && (<>
        <div className="grid grid-4">
          <StatCard title="Total Invested" value={`GH₵ ${num(totalInvested, 2)}`} tone="gold" foot={`${capital.length} structure(s)`} />
          <StatCard title="Remaining Value" value={`GH₵ ${num(totalBookValue, 2)}`} tone="green" foot="life still left in them" />
          <StatCard title="Charged to Date" value={`GH₵ ${num(totalInvested - totalBookValue, 2)}`} tone="rust" foot="written off into margins" />
          <StatCard
            title="Yearly Charge"
            value={`GH₵ ${num(capital.reduce((s, e) => s + annualCharge(e), 0), 2)}`}
            foot="what structures cost per year"
          />
        </div>

        <div className="panel-head" style={{ margin: '22px 0 14px' }}>
          <h3 style={{ fontSize: 18 }}>Structures &amp; equipment</h3>
          <button className="btn btn-gold" onClick={() => setModal('expense')}>+ Add structure</button>
        </div>

        <AssetsTable capital={capital} labelFor={labelFor} onDelete={onDeleteExpense} />

        <p className="stat-foot">
          A net house or coop serves many seasons, so its cost is spread across its useful life rather
          than charged entirely to the season it was built. That keeps one big build from making an
          otherwise good season look like a loss.
        </p>
      </>)}

      {view === 'staff' && (
        <StaffPayrollTab
          staff={staff}
          payments={payments}
          labelFor={labelFor}
          onAddStaff={() => { setEditingStaff(null); setModal('staff'); }}
          onEditStaff={(s) => { setEditingStaff(s); setModal('staff'); }}
          onDeleteStaff={onDeleteStaff}
          onAddPayment={() => { setEditingPayment(null); setModal('payment'); }}
          onEditPayment={(p) => { setEditingPayment(p); setModal('payment'); }}
          onDeletePayment={onDeleteExpense}
        />
      )}

      {view === 'fuel' && (
        <FuelTab
          fuel={fuel}
          labelFor={labelFor}
          onAdd={() => { setEditingFuel(null); setModal('fuel'); }}
          onEdit={(f) => { setEditingFuel(f); setModal('fuel'); }}
          onDelete={onDeleteExpense}
        />
      )}

      {view === 'bsf' && (
        <BsfTab
          batches={data.bsf?.batches || []}
          onAdd={() => { setEditingBsfBatch(null); setModal('bsf'); }}
          onEdit={(b) => { setEditingBsfBatch(b); setModal('bsf'); }}
          onDelete={onDeleteBsfBatch}
        />
      )}

      {view === 'loans' && (
        <OwnerLoansTab
          loans={data.ownerLoans?.loans || []}
          repayments={data.ownerLoans?.repayments || []}
          labelFor={labelFor}
          onAdd={() => { setEditingOwnerLoan(null); setModal('loan'); }}
          onEdit={(l) => { setEditingOwnerLoan(l); setModal('loan'); }}
          onDelete={onDeleteOwnerLoan}
          onRepay={(loanId) => { setRepayingLoanId(loanId); setModal('repayment'); }}
          onDeleteRepayment={onDeleteLoanRepayment}
        />
      )}

      {view === 'templates' && (
        <ExpenseTemplatesView
          templates={data.expenseTemplates || []}
          onSave={onSaveExpenseTemplate}
          onDelete={onDeleteExpenseTemplate}
          onApply={onApplyExpenseTemplate}
        />
      )}

      {view === 'export' && <ExportCenterTab data={data} onNewInvoice={onNewInvoice} onDeleteInvoice={onDeleteInvoice} />}

      {(modal === 'expense' || (typeof modal === 'string' && modal.startsWith('expense:'))) && (
        <ExpenseForm
          entry={modal.startsWith('expense:') ? running.concat(capital).find((r) => r.id === modal.split(':')[1]) : null}
          fields={fields}
          flocks={flocks}
          onClose={() => setModal(null)}
          onSave={(e) => {
            if (modal.startsWith('expense:')) onUpdateExpense(e.id, e);
            else onAddExpense(e);
            setModal(null);
          }}
        />
      )}

      {modal === 'staff' && (
        <StaffForm
          entry={editingStaff}
          onClose={() => { setModal(null); setEditingStaff(null); }}
          onSave={(s) => { onSaveStaff(s); setModal(null); setEditingStaff(null); }}
        />
      )}

      {modal === 'payment' && (
        <PaymentForm
          entry={editingPayment}
          staff={staff}
          fields={fields}
          flocks={flocks}
          payments={payments}
          onClose={() => { setModal(null); setEditingPayment(null); }}
          onSave={(e) => {
            if (editingPayment) onUpdateExpense(e.id, e);
            else onAddExpense(e);
            setModal(null);
            setEditingPayment(null);
          }}
        />
      )}

      {modal === 'fuel' && (
        <FuelForm
          entry={editingFuel}
          fields={fields}
          flocks={flocks}
          onClose={() => { setModal(null); setEditingFuel(null); }}
          onSave={(e) => {
            if (editingFuel) onUpdateExpense(e.id, e);
            else onAddExpense(e);
            setModal(null);
            setEditingFuel(null);
          }}
        />
      )}
      {modal === 'bsf' && (
        <BsfBatchForm
          entry={editingBsfBatch}
          onClose={() => { setModal(null); setEditingBsfBatch(null); }}
          onSave={(e) => {
            if (editingBsfBatch) onUpdateBsfBatch(e.id, e);
            else onAddBsfBatch(e);
            setModal(null);
            setEditingBsfBatch(null);
          }}
        />
      )}
      {modal === 'loan' && (
        <OwnerLoanForm
          entry={editingOwnerLoan}
          fields={fields}
          flocks={flocks}
          onClose={() => { setModal(null); setEditingOwnerLoan(null); }}
          onSave={(e) => {
            if (editingOwnerLoan) onUpdateOwnerLoan(e.id, e);
            else onAddOwnerLoan(e);
            setModal(null);
            setEditingOwnerLoan(null);
          }}
        />
      )}
      {modal === 'repayment' && (
        <LoanRepaymentForm
          loan={(data.ownerLoans?.loans || []).find((l) => l.id === repayingLoanId)}
          repayments={data.ownerLoans?.repayments || []}
          onClose={() => { setModal(null); setRepayingLoanId(null); }}
          onSave={(e) => {
            onAddLoanRepayment(e);
            setModal(null);
            setRepayingLoanId(null);
          }}
        />
      )}
    </>
  );
}

function ExpenseForm({ entry, fields, flocks, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    date: entry?.date || todayISO(),
    kind: entry?.capital ? 'capital' : 'running',
    category: (!entry?.capital && entry?.category) || 'Labour',
    capexCategory: (entry?.capital && entry?.category) || 'Insect net house',
    description: entry?.description || '',
    amount: entry?.amount ?? '',
    scope: entry?.scope || 'general',
    target: entry?.target || 'shared',
    usefulLifeYears: entry?.usefulLifeYears ?? 4,
    notes: entry?.notes || '',
  });
  const isCapital = f.kind === 'capital';

  function set(k) {
    return (e) => {
      const v = e.target.value;
      // Picking a capital category pulls in its typical working life.
      if (k === 'capexCategory') {
        setF({ ...f, capexCategory: v, usefulLifeYears: CAPEX_DEFAULT_LIFE[v] ?? 5 });
        return;
      }
      // Changing enterprise resets the target, since the options differ.
      if (k === 'scope') {
        setF({ ...f, scope: v, target: 'shared' });
        return;
      }
      setF({ ...f, [k]: v });
    };
  }

  const targetOptions = f.scope === 'pepper'
    ? [...fields.map((fl) => [fl.id, fl.name]), ['shared', 'All fields / shared']]
    : f.scope === 'poultry'
      ? [...flocks.map((fl) => [fl.id, fl.flockName]), ['shared', 'All flocks / shared']]
      : f.scope === 'goats'
        ? [['shared', 'Whole herd']]
        : [['shared', 'Whole farm']];

  const amount = Number(f.amount) || 0;
  const life = Number(f.usefulLifeYears) || 1;
  const perYear = isCapital && amount ? amount / life : null;

  function submit() {
    if (!f.date || f.amount === '') return;
    onSave({
      id: entry?.id || newId(), date: f.date,
      capital: isCapital,
      category: isCapital ? f.capexCategory : f.category,
      description: f.description || null,
      amount, scope: f.scope, target: f.target,
      usefulLifeYears: isCapital ? life : null,
      notes: f.notes || null,
    });
  }

  return (
    <Modal
      title={isEdit ? 'Edit entry' : (isCapital ? 'Add structure or equipment' : 'Add farm expense')}
      sub={isCapital
        ? 'Something that lasts several seasons — a net house, coop, or borehole.'
        : "Running costs the poultry, pepper, and goat logs don't already capture."}
      onClose={onClose}
    >
      <div className="kind-toggle">
        <button
          className={!isCapital ? 'active' : ''}
          onClick={() => setF({ ...f, kind: 'running' })}
        >Running cost</button>
        <button
          className={isCapital ? 'active' : ''}
          onClick={() => setF({ ...f, kind: 'capital' })}
        >Structure / equipment</button>
      </div>

      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>

        {isCapital ? (
          <Field label="What is it?">
            <select value={f.capexCategory} onChange={set('capexCategory')}>
              {CAPEX_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        ) : (
          <Field label="Category">
            <select value={f.category} onChange={set('category')}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        )}

        <Field label="Enterprise">
          <select value={f.scope} onChange={set('scope')}>
            <option value="general">Whole farm</option>
            <option value="poultry">Poultry</option>
            <option value="pepper">Bell pepper</option>
            <option value="goats">Goats</option>
          </select>
        </Field>

        <Field label={f.scope === 'pepper' ? 'Which field?' : f.scope === 'poultry' ? 'Which flock / house?' : 'Applies to'}>
          <select value={f.target} onChange={set('target')}>
            {targetOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </Field>

        <Field label="Description" span2>
          <input value={f.description} onChange={set('description')}
            placeholder={isCapital ? 'e.g. 50-mesh net house, 25m x 20m' : 'e.g. casual labour, 3 days'} />
        </Field>

        <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} /></Field>

        {isCapital && (
          <Field label="Useful life (years)">
            <input type="number" step="1" min="1" value={f.usefulLifeYears} onChange={set('usefulLifeYears')} />
          </Field>
        )}

        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>

      {isCapital && perYear != null && (
        <p className="stat-foot" style={{ marginTop: 4 }}>
          Spread over {life} year(s), this charges about <strong>GH₵ {num(perYear, 2)} per year</strong> to
          {f.scope === 'pepper' ? ' this field' : f.scope === 'poultry' ? ' this flock' : ' the farm'} instead of
          the full GH₵ {num(amount, 2)} landing on one season.
        </p>
      )}

      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : (isCapital ? 'Save structure' : 'Save expense')}</button>
      </div>
    </Modal>
  );
}

/* ---------------- Assets & structures table ---------------- */

function AssetsTable({ capital, labelFor, onDelete }) {
  if (!capital.length) {
    return (
      <p className="empty" style={{ padding: '18px 0' }}>
        No structures logged yet — add your net house, coops, drip system or borehole so their cost
        is spread across the seasons they actually serve.
      </p>
    );
  }
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th>Built</th><th>Structure</th><th>Description</th><th>Assigned to</th>
            <th>Cost</th><th>Life</th><th>Per year</th><th>Written off</th><th>Book value</th><th></th>
          </tr>
        </thead>
        <tbody>
          {capital.map((r) => (
            <tr key={r.id}>
              <td className="mono">{fmtDate(r.date)}</td>
              <td>{r.category}</td>
              <td>{r.description || '—'}</td>
              <td>{labelFor(r)}</td>
              <td className="mono">GH₵ {num(r.amount, 2)}</td>
              <td className="mono">{r.usefulLifeYears}y</td>
              <td className="mono">GH₵ {num(annualCharge(r), 2)}</td>
              <td className="mono">GH₵ {num(chargedToDate(r), 2)}</td>
              <td className="mono"><span className="tag green">GH₵ {num(bookValue(r), 2)}</span></td>
              <td><button className="link-btn rust" onClick={() => onDelete(r.id)}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ============================================================= */
/* =================== FARM TEAM & PAYROLL ====================== */
/* ============================================================= */

function StaffPayrollTab({ staff, payments, labelFor, onAddStaff, onEditStaff, onDeleteStaff, onAddPayment, onEditPayment, onDeletePayment }) {
  const { askConfirm } = useToastConfirm();
  const active = staff.filter((s) => s.status !== 'inactive');
  const inactive = staff.filter((s) => s.status === 'inactive');

  // Who's due or overdue for their next expected payment.
  const dueSoon = active
    .map((s) => {
      const due = nextPaymentDue(s, payments);
      const daysLeft = due ? daysBetween(todayISO(), due) : null;
      return { staff: s, due, daysLeft };
    })
    .filter((x) => x.daysLeft !== null && x.daysLeft <= 2)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  const withBalance = active
    .map((s) => ({ staff: s, balance: staffBalanceOwed(payments, s.id) }))
    .filter((x) => x.balance > 0);

  const totalPaidToDate = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const sortedPayments = [...payments].sort((a, b) => new Date(b.date) - new Date(a.date));
  const nameFor = (id) => (staff.find((s) => s.id === id) || {}).name || 'Former staff';

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Farm Team</h3>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={onAddStaff}>+ Add staff</button>
          <button className="btn btn-gold" onClick={onAddPayment} disabled={!active.length}>+ Log payment</button>
        </div>
      </div>

      <div className="grid grid-4">
        <StatCard title="Active Staff" value={num(active.length)} tone="gold" foot={`${staff.length} total on record`} />
        <StatCard title="Paid to Date" value={`GH₵ ${num(totalPaidToDate, 2)}`} tone="rust" foot="all wages & advances" />
        <StatCard
          title="Payments Due"
          value={dueSoon.length ? String(dueSoon.length) : 'None'}
          tone={dueSoon.some((x) => x.daysLeft < 0) ? 'rust' : dueSoon.length ? 'gold' : 'green'}
          foot={dueSoon.length ? 'within 2 days or overdue' : 'nothing due soon'}
        />
        <StatCard
          title="Advances Outstanding"
          value={withBalance.length ? `GH₵ ${num(withBalance.reduce((s, x) => s + x.balance, 0), 2)}` : '—'}
          tone={withBalance.length ? 'gold' : 'green'}
          foot={withBalance.length ? `owed by ${withBalance.length} staff` : 'all settled'}
        />
      </div>

      {dueSoon.length > 0 && (
        <div style={{ marginTop: 16 }}>
          {dueSoon.map(({ staff: s, due, daysLeft }) => (
            <div className="stale-banner" key={s.id} style={{ marginBottom: 8 }}>
              ⚠ <span>
                <strong>{s.name}</strong> ({s.payType.toLowerCase()}) —{' '}
                {daysLeft < 0 ? `payment overdue by ${Math.abs(daysLeft)}d` : daysLeft === 0 ? 'payment due today' : `payment due in ${daysLeft}d`}
                {' '}(expected {fmtDate(due)}).
              </span>
            </div>
          ))}
        </div>
      )}

      <p className="section-title">Staff</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Name</th><th>Role</th><th>Pay</th><th>Phone</th><th>Started</th><th>Balance owed</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {[...active, ...inactive].map((s) => {
              const balance = staffBalanceOwed(payments, s.id);
              return (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.role || '—'}</td>
                  <td className="mono">{s.payType} · GH₵ {num(s.rate, 2)}</td>
                  <td>{s.phone || '—'}</td>
                  <td className="mono">{s.startDate ? fmtDate(s.startDate) : '—'}</td>
                  <td className="mono">{balance > 0 ? <span className="tag gold">GH₵ {num(balance, 2)}</span> : '—'}</td>
                  <td>{s.status === 'inactive' ? <span className="tag">Inactive</span> : <span className="tag green">Active</span>}</td>
                  <td>
                    <span style={{ display: 'flex', gap: 8 }}>
                      <button className="link-btn" onClick={() => onEditStaff(s)}>Edit</button>
                      {payments.some((p) => p.staffId === s.id) ? (
                        <span className="stat-foot" style={{ margin: 0 }} title="Has payment history — mark Inactive instead">has history</span>
                      ) : (
                        <button className="link-btn rust" onClick={async () => { if (await askConfirm(`Remove ${s.name} from the team?`)) onDeleteStaff(s.id); }}>Delete</button>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
            {staff.length === 0 && <tr><td colSpan={8} className="empty">No farm help on record yet — add your first team member to start tracking payments.</td></tr>}
          </tbody>
        </table>
      </div>

      <p className="section-title">Payments</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Staff</th><th>Type</th><th>Amount</th><th>Method</th><th>Assigned to</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {sortedPayments.map((p) => (
              <tr key={p.id}>
                <td className="mono">{fmtDate(p.date)}</td>
                <td>{nameFor(p.staffId)}</td>
                <td>
                  <span className={`tag ${p.paymentKind === 'Advance' ? 'gold' : p.paymentKind === 'Wage' ? 'green' : ''}`}>
                    {p.paymentKind}
                  </span>
                </td>
                <td className="mono">
                  {p.paymentKind === 'Repaid in cash' ? '−' : ''}GH₵ {num(paymentRawAmount(p), 2)}
                </td>
                <td>{p.method || '—'}</td>
                <td>{labelFor(p)}</td>
                <td className="notes">{p.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onEditPayment(p)}>Edit</button>
                    <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this payment record?')) onDeletePayment(p.id); }}>Delete</button>
                  </span>
                </td>
              </tr>
            ))}
            {payments.length === 0 && <tr><td colSpan={8} className="empty">No payments logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">
        Advances count as cost the day they're paid out — real cash left the farm. "Worked off" clears
        the balance without adding new cost, since no fresh cash moved. "Repaid in cash" refunds the
        cost when the money actually comes back.
      </p>
    </>
  );
}

function StaffForm({ entry, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    name: entry?.name || '', role: entry?.role || '', phone: entry?.phone || '',
    payType: entry?.payType || 'Weekly', rate: entry?.rate ?? '',
    startDate: entry?.startDate || todayISO(), status: entry?.status || 'active', notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.name) return;
    onSave({
      id: entry?.id || newId(), name: f.name, role: f.role || null, phone: f.phone || null,
      payType: f.payType, rate: f.rate === '' ? null : Number(f.rate),
      startDate: f.startDate || null, status: f.status, notes: f.notes || null,
    });
  }
  return (
    <Modal title={isEdit ? `Edit ${entry.name}` : 'Add staff'} sub="Farm help — a family member, casual worker, or hired hand." onClose={onClose}>
      <div className="form-grid">
        <Field label="Name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Comfort" /></Field>
        <Field label="Role"><input value={f.role} onChange={set('role')} placeholder="e.g. General farm hand" /></Field>
        <Field label="Phone"><input value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Pay type">
          <select value={f.payType} onChange={set('payType')}>
            {PAY_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Rate (GH₵)"><input type="number" step="0.01" value={f.rate} onChange={set('rate')} placeholder="usual amount per period" /></Field>
        <Field label="Start date"><input type="date" value={f.startDate} onChange={set('startDate')} /></Field>
        {isEdit && (
          <Field label="Status">
            <select value={f.status} onChange={set('status')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
        )}
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : 'Add staff'}</button>
      </div>
    </Modal>
  );
}

function PaymentForm({ entry, staff, fields, flocks, payments, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const activeStaff = staff.filter((s) => s.status !== 'inactive' || (entry && entry.staffId === s.id));
  const [f, setF] = useState({
    staffId: entry?.staffId || (activeStaff[0] && activeStaff[0].id) || '',
    date: entry?.date || todayISO(),
    kind: entry?.paymentKind || 'Wage',
    amount: entry ? (paymentRawAmount(entry) || '') : '',
    method: entry?.method || 'Cash',
    scope: entry?.scope || 'general',
    target: entry?.target || 'shared',
    notes: entry?.notes || '',
  });

  function set(k) {
    return (e) => {
      const v = e.target.value;
      if (k === 'scope') { setF({ ...f, scope: v, target: 'shared' }); return; }
      if (k === 'staffId') {
        // Suggest the person's usual rate when switching to them, for Wage payments.
        const person = staff.find((s) => s.id === v);
        const suggest = f.kind === 'Wage' && person && person.rate != null && f.amount === '';
        setF({ ...f, staffId: v, amount: suggest ? String(person.rate) : f.amount });
        return;
      }
      setF({ ...f, [k]: v });
    };
  }

  const selectedStaff = staff.find((s) => s.id === f.staffId);
  const currentBalance = selectedStaff ? staffBalanceOwed(payments.filter((p) => p.id !== entry?.id), selectedStaff.id) : 0;

  const targetOptions = f.scope === 'pepper'
    ? [...fields.map((fl) => [fl.id, fl.name]), ['shared', 'All fields / shared']]
    : f.scope === 'poultry'
      ? [...flocks.map((fl) => [fl.id, fl.flockName]), ['shared', 'All flocks / shared']]
      : f.scope === 'goats'
        ? [['shared', 'Whole herd']]
        : [['shared', 'Whole farm']];

  function submit() {
    if (!f.staffId || !f.date || f.amount === '') return;
    const person = staff.find((s) => s.id === f.staffId);
    const amount = Number(f.amount) || 0;
    onSave({
      id: entry?.id || newId(),
      date: f.date,
      capital: false,
      category: 'Labour',
      staffId: f.staffId,
      paymentKind: f.kind,
      description: `${f.kind} — ${person ? person.name : ''}`,
      amount: paymentCostImpact(f.kind, amount),
      balanceAmount: paymentBalanceImpact(f.kind, amount),
      method: f.method,
      scope: f.scope,
      target: f.target,
      notes: f.notes || null,
    });
  }

  return (
    <Modal
      title={isEdit ? 'Edit payment' : 'Log payment'}
      sub={
        f.kind === 'Advance' ? "Cash given ahead of work — counts as cost now, and adds to their balance owed."
        : f.kind === 'Worked off' ? 'Clears balance owed through work done — no new cash cost.'
        : f.kind === 'Repaid in cash' ? 'They paid cash back — reduces cost and their balance owed.'
        : 'Normal payment for work completed.'
      }
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Staff member" span2>
          <select value={f.staffId} onChange={set('staffId')}>
            {activeStaff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Type">
          <select value={f.kind} onChange={set('kind')}>
            {PAYMENT_KINDS.map((k) => <option key={k}>{k}</option>)}
          </select>
        </Field>
        <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Method">
          <select value={f.method} onChange={set('method')}>
            {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Enterprise">
          <select value={f.scope} onChange={set('scope')}>
            <option value="general">Whole farm</option>
            <option value="poultry">Poultry</option>
            <option value="pepper">Bell pepper</option>
            <option value="goats">Goats</option>
          </select>
        </Field>
        <Field label={f.scope === 'pepper' ? 'Which field?' : f.scope === 'poultry' ? 'Which flock?' : 'Applies to'}>
          <select value={f.target} onChange={set('target')}>
            {targetOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      {selectedStaff && currentBalance > 0 && (
        <p className="stat-foot" style={{ marginTop: 4 }}>
          {selectedStaff.name} currently owes the farm <strong>GH₵ {num(currentBalance, 2)}</strong> from a past advance.
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : 'Save payment'}</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ========================= FUEL TRACKER ======================= */
/* ============================================================= */

function FuelTab({ fuel, labelFor, onAdd, onEdit, onDelete }) {
  const { askConfirm } = useToastConfirm();
  const sorted = [...fuel].sort((a, b) => new Date(b.date) - new Date(a.date));
  const totalSpent = fuel.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const totalLiters = fuel.reduce((s, r) => s + (Number(r.liters) || 0), 0);
  const avgPrice = totalLiters ? totalSpent / totalLiters : null;

  const byEquipment = {};
  fuel.forEach((r) => {
    const key = r.equipment || 'Unspecified';
    byEquipment[key] = (byEquipment[key] || 0) + (Number(r.amount) || 0);
  });
  const topEquipment = Object.entries(byEquipment).sort((a, b) => b[1] - a[1]).slice(0, 4);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Fuel</h3>
        <button className="btn btn-gold" onClick={onAdd}>+ Log purchase</button>
      </div>

      <div className="grid grid-4">
        <StatCard title="Total Spent" value={`GH₵ ${num(totalSpent, 2)}`} tone="rust" foot={`${fuel.length} purchase(s)`} />
        <StatCard title="Total Liters" value={`${num(totalLiters, 1)} L`} tone="gold" />
        <StatCard title="Avg Price / Liter" value={avgPrice != null ? `GH₵ ${num(avgPrice, 2)}` : '—'} foot="across all purchases" />
        <StatCard title="Last Purchase" value={sorted.length ? fmtDate(sorted[0].date) : '—'} tone="green" foot={sorted.length ? (sorted[0].equipment || '—') : ''} />
      </div>

      {topEquipment.length > 0 && (
        <>
          <p className="section-title">Spend by equipment</p>
          <div className="grid grid-4" style={{ marginBottom: 6 }}>
            {topEquipment.map(([eq, amt]) => (
              <StatCard key={eq} title={eq} value={`GH₵ ${num(amt, 2)}`} foot="spent to date" />
            ))}
          </div>
        </>
      )}

      <p className="section-title">Purchases</p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Date</th><th>Type</th><th>Equipment</th><th>Liters</th><th>Price/L</th><th>Cost</th><th>Assigned to</th><th>Supplier</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.id}>
                <td className="mono">{fmtDate(r.date)}</td>
                <td>{r.fuelType || '—'}</td>
                <td>{r.equipment || '—'}</td>
                <td className="mono">{r.liters != null ? num(r.liters, 1) : '—'}</td>
                <td className="mono">{r.pricePerLiter != null ? num(r.pricePerLiter, 2) : '—'}</td>
                <td className="mono">GH₵ {num(r.amount, 2)}</td>
                <td>{labelFor(r)}</td>
                <td>{r.supplier || '—'}</td>
                <td className="notes">{r.notes || ''}</td>
                <td>
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button className="link-btn" onClick={() => onEdit(r)}>Edit</button>
                    <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this fuel record?')) onDelete(r.id); }}>Delete</button>
                  </span>
                </td>
              </tr>
            ))}
            {sorted.length === 0 && <tr><td colSpan={10} className="empty">No fuel purchases logged yet — track what the generator, pump, or vehicle actually costs to run.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">
        Fuel counts as a running cost the same as labour or feed — assigning a purchase to a field or
        flock (rather than "Whole farm") means it shows up in that field's or flock's own margin too.
      </p>
    </>
  );
}

function FuelForm({ entry, fields, flocks, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    date: entry?.date || todayISO(),
    fuelType: entry?.fuelType || FUEL_TYPES[1], // Diesel default — most common for generators/tillers
    equipment: entry?.equipment || FUEL_EQUIPMENT[0],
    liters: entry?.liters ?? '',
    pricePerLiter: entry?.pricePerLiter ?? '',
    amount: entry?.amount ?? '',
    supplier: entry?.supplier || '',
    scope: entry?.scope || 'general',
    target: entry?.target || 'shared',
    notes: entry?.notes || '',
  });

  function set(k) {
    return (e) => {
      const v = e.target.value;
      if (k === 'scope') { setF({ ...f, scope: v, target: 'shared' }); return; }
      setF({ ...f, [k]: v });
    };
  }

  const autoAmount = (Number(f.liters) || 0) * (Number(f.pricePerLiter) || 0);
  const amount = f.amount !== '' ? Number(f.amount) : autoAmount;

  const targetOptions = f.scope === 'pepper'
    ? [...fields.map((fl) => [fl.id, fl.name]), ['shared', 'All fields / shared']]
    : f.scope === 'poultry'
      ? [...flocks.map((fl) => [fl.id, fl.flockName]), ['shared', 'All flocks / shared']]
      : f.scope === 'goats'
        ? [['shared', 'Whole herd']]
        : [['shared', 'Whole farm']];

  function submit() {
    if (!f.date || (f.liters === '' && f.amount === '')) return;
    onSave({
      id: entry?.id || newId(), date: f.date, capital: false, category: 'Fuel',
      fuelType: f.fuelType, equipment: f.equipment,
      liters: f.liters === '' ? null : Number(f.liters),
      pricePerLiter: f.pricePerLiter === '' ? null : Number(f.pricePerLiter),
      description: `${f.fuelType} — ${f.equipment}`,
      amount, supplier: f.supplier || null,
      scope: f.scope, target: f.target,
      notes: f.notes || null,
    });
  }

  return (
    <Modal
      title={isEdit ? 'Edit fuel purchase' : 'Log fuel purchase'}
      sub={autoAmount ? `Cost: GH₵ ${num(autoAmount, 2)}.` : 'Enter liters × price, or type the total directly.'}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Fuel type">
          <select value={f.fuelType} onChange={set('fuelType')}>
            {FUEL_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Equipment / purpose">
          <select value={f.equipment} onChange={set('equipment')}>
            {FUEL_EQUIPMENT.map((eq) => <option key={eq}>{eq}</option>)}
          </select>
        </Field>
        <Field label="Liters"><input type="number" step="0.1" value={f.liters} onChange={set('liters')} /></Field>
        <Field label="Price per liter (GH₵)"><input type="number" step="0.01" value={f.pricePerLiter} onChange={set('pricePerLiter')} /></Field>
        <Field label="Total cost (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} placeholder={autoAmount ? `auto ${num(autoAmount, 2)}` : 'or type total'} /></Field>
        <Field label="Supplier"><input value={f.supplier} onChange={set('supplier')} /></Field>
        <Field label="Enterprise">
          <select value={f.scope} onChange={set('scope')}>
            <option value="general">Whole farm</option>
            <option value="poultry">Poultry</option>
            <option value="pepper">Bell pepper</option>
            <option value="goats">Goats</option>
          </select>
        </Field>
        <Field label={f.scope === 'pepper' ? 'Which field?' : f.scope === 'poultry' ? 'Which flock?' : 'Applies to'}>
          <select value={f.target} onChange={set('target')}>
            {targetOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>{isEdit ? 'Save changes' : 'Save purchase'}</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ================== BLACK SOLDIER FLY LARVAE =================== */
/* ============================================================= */

function bsfStatusTag(batch) {
  const s = bsfBatchStatus(batch);
  if (s.complete) return <span className="tag green">Harvested</span>;
  if (s.nearingHarvest) return <span className="tag gold">Nearing harvest</span>;
  return <span className="tag">Growing</span>;
}

function BsfTab({ batches, onAdd, onEdit, onDelete }) {
  const { askConfirm } = useToastConfirm();
  const active = batches.filter((b) => !b.harvestDate);
  const harvested = [...batches.filter((b) => b.harvestDate)].sort((a, b) => new Date(b.harvestDate) - new Date(a.harvestDate));
  const totalLarvaeKg = harvested.reduce((s, b) => s + (Number(b.larvaeHarvestedKg) || 0), 0);
  const totalDriedKg = harvested.reduce((s, b) => s + (Number(b.driedKg) || 0), 0);
  const totalSubstrateKg = batches.reduce((s, b) => s + (Number(b.substrateKg) || 0), 0);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 6 }}>
        <h3 style={{ fontSize: 18 }}>Black Soldier Fly Larvae</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Start batch</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 18 }}>
        Turning manure and farm waste into protein-rich larvae for poultry feed. A batch is usually
        harvest-ready within about 3–6 weeks of starting, though heat and substrate change the pace.
      </p>

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <StatCard title="Larvae Harvested" value={`${num(totalLarvaeKg, 1)} kg`} tone="green" foot="lifetime, fresh weight" />
        <StatCard title="Dried & Stored" value={`${num(totalDriedKg, 1)} kg`} tone="gold" />
        <StatCard title="Substrate Used" value={`${num(totalSubstrateKg, 1)} kg`} foot="manure/scraps fed to larvae" />
        <StatCard title="Active Batches" value={num(active.length)} tone={active.length ? 'gold' : undefined} />
      </div>

      {active.length > 0 && (
        <div className="field-card-grid" style={{ marginBottom: 20 }}>
          {active.map((b) => {
            const s = bsfBatchStatus(b);
            return (
              <div className="panel" key={b.id} style={{ marginBottom: 0 }}>
                <div className="panel-head">
                  <h3>{b.batchLabel || `Started ${fmtDate(b.startDate)}`}</h3>
                  {bsfStatusTag(b)}
                </div>
                <div style={{ padding: '4px 0 10px' }}>
                  <div className="kv"><span className="k">Started</span><span className="v">{fmtDate(b.startDate)} ({s.daysRunning}d ago)</span></div>
                  <div className="kv"><span className="k">Substrate</span><span className="v">{b.substrateType}{b.substrateKg ? ` — ${num(b.substrateKg, 1)} kg` : ''}</span></div>
                  {b.notes && <div className="kv"><span className="k">Notes</span><span className="v" style={{ textAlign: 'right' }}>{b.notes}</span></div>}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn" onClick={() => onEdit(b)}>Edit / log harvest</button>
                  <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this batch?')) onDelete(b.id); }}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {harvested.length > 0 && (
        <>
          <p className="section-title">Harvest history</p>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Batch</th><th>Substrate</th><th>Started</th><th>Harvested</th><th>Larvae (kg)</th><th>Dried (kg)</th><th>Used for</th><th></th></tr></thead>
              <tbody>
                {harvested.map((b) => (
                  <tr key={b.id}>
                    <td>{b.batchLabel || '—'}</td>
                    <td>{b.substrateType}</td>
                    <td className="mono">{fmtDate(b.startDate)}</td>
                    <td className="mono">{fmtDate(b.harvestDate)}</td>
                    <td className="mono">{num(b.larvaeHarvestedKg, 1)}</td>
                    <td className="mono">{b.driedKg ? num(b.driedKg, 1) : '—'}</td>
                    <td>{b.usedFor || '—'}</td>
                    <td>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button className="link-btn" onClick={() => onEdit(b)}>Edit</button>
                        <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this batch?')) onDelete(b.id); }}>Delete</button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {active.length === 0 && harvested.length === 0 && (
        <p className="empty" style={{ padding: '18px 0' }}>
          No batches yet — start one when you set up a bin. Wild BSF already visiting the farm will find it
          on their own; no need to buy starter larvae.
        </p>
      )}
    </>
  );
}

function BsfBatchForm({ entry, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    batchLabel: entry?.batchLabel || '', startDate: entry?.startDate || todayISO(),
    substrateType: entry?.substrateType || BSF_SUBSTRATES[0], substrateKg: entry?.substrateKg ?? '',
    harvestDate: entry?.harvestDate || '', larvaeHarvestedKg: entry?.larvaeHarvestedKg ?? '',
    driedKg: entry?.driedKg ?? '', usedFor: entry?.usedFor || BSF_USES[0],
    notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.startDate) return;
    onSave({
      id: entry?.id || newId(),
      batchLabel: f.batchLabel || null, startDate: f.startDate,
      substrateType: f.substrateType, substrateKg: f.substrateKg === '' ? null : Number(f.substrateKg),
      harvestDate: f.harvestDate || null,
      larvaeHarvestedKg: f.larvaeHarvestedKg === '' ? null : Number(f.larvaeHarvestedKg),
      driedKg: f.driedKg === '' ? null : Number(f.driedKg),
      usedFor: f.harvestDate ? f.usedFor : null,
      notes: f.notes || null,
    });
  }
  return (
    <Modal
      title={isEdit ? 'Edit BSF batch' : 'Start new BSF batch'}
      sub="Log the harvest once larvae are ready — leave harvest fields blank while it's still growing."
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Batch label"><input value={f.batchLabel} onChange={set('batchLabel')} placeholder="e.g. Bin 1 — Sept batch" /></Field>
        <Field label="Start date"><input type="date" value={f.startDate} onChange={set('startDate')} /></Field>
        <Field label="Substrate">
          <select value={f.substrateType} onChange={set('substrateType')}>
            {BSF_SUBSTRATES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Substrate fed (kg)"><input type="number" step="0.1" value={f.substrateKg} onChange={set('substrateKg')} /></Field>
        <Field label="Harvest date"><input type="date" value={f.harvestDate} onChange={set('harvestDate')} /></Field>
        <Field label="Larvae harvested (kg, fresh)"><input type="number" step="0.1" value={f.larvaeHarvestedKg} onChange={set('larvaeHarvestedKg')} /></Field>
        <Field label="Dried weight (kg)"><input type="number" step="0.1" value={f.driedKg} onChange={set('driedKg')} placeholder="if dried for storage" /></Field>
        {f.harvestDate && (
          <Field label="Used for">
            <select value={f.usedFor} onChange={set('usedFor')}>
              {BSF_USES.map((u) => <option key={u}>{u}</option>)}
            </select>
          </Field>
        )}
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>{isEdit ? 'Save changes' : 'Start batch'}</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ==================== OWNER LOANS (OWNER-AS-BANKER) ============ */
/* ============================================================= */

function OwnerLoansTab({ loans, repayments, labelFor, onAdd, onEdit, onDelete, onRepay, onDeleteRepayment }) {
  const { askConfirm } = useToastConfirm();

  const withBalances = loans.map((loan) => ({ loan, balance: ownerLoanBalance(loan, repayments) }));
  const active = withBalances.filter((x) => x.balance.totalOwed > 0.01);
  const closed = withBalances.filter((x) => x.balance.totalOwed <= 0.01);

  const totalLent = loans.reduce((s, l) => s + (Number(l.principal) || 0), 0);
  const totalOutstanding = active.reduce((s, x) => s + x.balance.totalOwed, 0);
  const totalInterestAccrued = withBalances.reduce((s, x) => s + x.balance.interestAccrued, 0);
  const allRepayments = [...repayments].sort((a, b) => new Date(b.date) - new Date(a.date));
  const totalRepaid = repayments.reduce((s, r) => s + (Number(r.amount) || 0), 0);

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 6 }}>
        <h3 style={{ fontSize: 18 }}>Owner Loans</h3>
        <button className="btn btn-green" onClick={onAdd}>+ New loan</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 18 }}>
        Lending your own money to the business as a real, interest-bearing loan rather than an informal
        top-up — principal, rate, and repayments tracked like any other lender would.
      </p>

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <StatCard title="Total Lent" value={`GH₵ ${num(totalLent, 2)}`} tone="gold" foot="lifetime, all loans" />
        <StatCard title="Total Repaid" value={`GH₵ ${num(totalRepaid, 2)}`} tone="green" />
        <StatCard title="Outstanding" value={`GH₵ ${num(totalOutstanding, 2)}`} tone={totalOutstanding > 0 ? 'rust' : 'green'} foot="principal + interest owed" />
        <StatCard title="Interest Accrued" value={`GH₵ ${num(totalInterestAccrued, 2)}`} foot="across all loans, to date" />
      </div>

      {active.length > 0 && (
        <div className="field-card-grid" style={{ marginBottom: 20 }}>
          {active.map(({ loan, balance }) => {
            const daysActive = daysBetween(loan.date, todayISO());
            return (
              <div className="panel" key={loan.id} style={{ marginBottom: 0 }}>
                <div className="panel-head">
                  <h3>{loan.label || `Loan — ${fmtDate(loan.date)}`}</h3>
                  <span className="tag gold">{num(loan.interestRatePct, 1)}% / yr</span>
                </div>
                <div style={{ padding: '4px 0 10px' }}>
                  <div className="kv"><span className="k">Lent</span><span className="v">GH₵ {num(loan.principal, 2)} on {fmtDate(loan.date)} ({daysActive}d ago)</span></div>
                  <div className="kv"><span className="k">To</span><span className="v">{labelFor(loan)}</span></div>
                  <div className="kv"><span className="k">Principal outstanding</span><span className="v">GH₵ {num(balance.principalOutstanding, 2)}</span></div>
                  <div className="kv"><span className="k">Interest accrued</span><span className="v">GH₵ {num(balance.interestAccrued, 2)}</span></div>
                  <div className="kv"><span className="k"><strong>Total owed</strong></span><span className="v"><strong>GH₵ {num(balance.totalOwed, 2)}</strong></span></div>
                  {loan.notes && <div className="kv"><span className="k">Notes</span><span className="v" style={{ textAlign: 'right' }}>{loan.notes}</span></div>}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn btn-gold" onClick={() => onRepay(loan.id)}>+ Log repayment</button>
                  <button className="btn" onClick={() => onEdit(loan)}>Edit</button>
                  <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this loan? Its repayment history goes with it.')) onDelete(loan.id); }}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {closed.length > 0 && (
        <>
          <p className="section-title">Repaid in full</p>
          <div className="table-wrap" style={{ marginBottom: 20 }}>
            <table className="data">
              <thead><tr><th>Loan</th><th>Lent</th><th>Rate</th><th>To</th><th>Principal</th><th></th></tr></thead>
              <tbody>
                {closed.map(({ loan }) => (
                  <tr key={loan.id}>
                    <td>{loan.label || '—'}</td>
                    <td className="mono">{fmtDate(loan.date)}</td>
                    <td className="mono">{num(loan.interestRatePct, 1)}%</td>
                    <td>{labelFor(loan)}</td>
                    <td className="mono">GH₵ {num(loan.principal, 2)}</td>
                    <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this loan? Its repayment history goes with it.')) onDelete(loan.id); }}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {loans.length === 0 && (
        <p className="empty" style={{ padding: '18px 0' }}>
          No loans logged yet — record one whenever you put your own money into the business, with a
          real rate attached.
        </p>
      )}

      {allRepayments.length > 0 && (
        <>
          <p className="section-title">Repayment history</p>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Date</th><th>Loan</th><th>Amount</th><th>Notes</th><th></th></tr></thead>
              <tbody>
                {allRepayments.map((r) => {
                  const loan = loans.find((l) => l.id === r.loanId);
                  return (
                    <tr key={r.id}>
                      <td className="mono">{fmtDate(r.date)}</td>
                      <td>{loan ? (loan.label || fmtDate(loan.date)) : '—'}</td>
                      <td className="mono">GH₵ {num(r.amount, 2)}</td>
                      <td className="notes">{r.notes || ''}</td>
                      <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this repayment record?')) onDeleteRepayment(r.id); }}>Delete</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="stat-foot">
        Interest accrues daily (simple interest) on whatever principal is still outstanding. Each
        repayment clears accrued interest first, then whatever's left reduces the principal — the same
        order a real lender would apply it.
      </p>
    </>
  );
}

function OwnerLoanForm({ entry, fields, flocks, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    label: entry?.label || '', date: entry?.date || todayISO(),
    principal: entry?.principal ?? '', interestRatePct: entry?.interestRatePct ?? 15,
    scope: entry?.scope || 'general', target: entry?.target || 'shared',
    notes: entry?.notes || '',
  });
  function set(k) {
    return (e) => {
      const v = e.target.value;
      if (k === 'scope') { setF({ ...f, scope: v, target: 'shared' }); return; }
      setF({ ...f, [k]: v });
    };
  }
  const targetOptions = f.scope === 'pepper'
    ? [...fields.map((fl) => [fl.id, fl.name]), ['shared', 'All fields / shared']]
    : f.scope === 'poultry'
      ? [...flocks.map((fl) => [fl.id, fl.flockName]), ['shared', 'All flocks / shared']]
      : [['shared', 'Whole farm']];

  function submit() {
    if (!f.date || f.principal === '') return;
    onSave({
      id: entry?.id || newId(),
      label: f.label || null, date: f.date,
      principal: Number(f.principal), interestRatePct: f.interestRatePct === '' ? 0 : Number(f.interestRatePct),
      scope: f.scope, target: f.target, notes: f.notes || null,
    });
  }
  return (
    <Modal
      title={isEdit ? 'Edit loan' : 'New owner loan'}
      sub="A real loan from you to the business — principal, an actual rate, tracked like any other lender would."
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Label" span2><input value={f.label} onChange={set('label')} placeholder="e.g. Layer house expansion" /></Field>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Principal (GH₵)"><input type="number" step="0.01" value={f.principal} onChange={set('principal')} /></Field>
        <Field label="Interest rate (% per year)"><input type="number" step="0.1" value={f.interestRatePct} onChange={set('interestRatePct')} placeholder="0 for interest-free" /></Field>
        <Field label="Enterprise">
          <select value={f.scope} onChange={set('scope')}>
            <option value="general">Whole farm</option>
            <option value="poultry">Poultry</option>
            <option value="pepper">Bell pepper</option>
          </select>
        </Field>
        <Field label={f.scope === 'pepper' ? 'Which field?' : f.scope === 'poultry' ? 'Which flock?' : 'Applies to'}>
          <select value={f.target} onChange={set('target')}>
            {targetOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>{isEdit ? 'Save changes' : 'Log loan'}</button>
      </div>
    </Modal>
  );
}

function LoanRepaymentForm({ loan, repayments, onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), amount: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const preview = loan ? ownerLoanBalance(loan, repayments, f.date) : null;
  function submit() {
    if (!loan || !f.date || f.amount === '') return;
    onSave({ id: newId(), loanId: loan.id, date: f.date, amount: Number(f.amount), notes: f.notes || null });
  }
  if (!loan) return null;
  return (
    <Modal
      title={`Log repayment — ${loan.label || fmtDate(loan.date)}`}
      sub={preview ? `Currently owed: GH₵ ${num(preview.totalOwed, 2)} (GH₵ ${num(preview.interestAccrued, 2)} interest, GH₵ ${num(preview.principalOutstanding, 2)} principal).` : undefined}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Amount (GH₵)"><input type="number" step="0.01" value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <p className="stat-foot" style={{ marginTop: 4 }}>
        Applied to interest owed first, then whatever's left reduces the principal.
      </p>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={submit}>Log repayment</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ==================== SOIL & BATCHES (PEPPER) ================= */
/* ============================================================= */

function verdictTag(overall) {
  if (overall === 'Safe') return <span className="tag green">Safe to transplant</span>;
  if (overall === 'Caution') return <span className="tag gold">Caution</span>;
  if (overall === 'Not safe') return <span className="tag rust">Not safe yet</span>;
  return <span className="tag">No data</span>;
}

function bandTag(status) {
  if (status === 'ok') return <span className="tag green">OK</span>;
  if (status === 'below') return <span className="tag gold">Low</span>;
  if (status === 'above') return <span className="tag rust">High</span>;
  return <span className="tag">—</span>;
}

function SoilBatchesTab({
  view, setView, scope, fields, fieldsScoped, manureReadings, soilReadings, batches,
  harvests, scouting, sprays, onAddManure, onDeleteManure, onAddSoil, onDeleteSoil, onDeleteBatch,
}) {
  const { askConfirm } = useToastConfirm();
  const manureAvg = averageReading(manureReadings);
  const sortedManure = [...manureReadings].sort((a, b) => new Date(b.date) - new Date(a.date));
  const sortedSoil = [...soilReadings]
    .filter((r) => scope === 'all' || r.fieldId === scope)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  const readinessCards = fieldsScoped.map((f) => {
    const round = latestFieldRound(soilReadings, f.id);
    const verdict = readinessVerdict(round.avg, f);
    const daysSinceMix = f.manureAppliedDate ? daysBetween(f.manureAppliedDate, todayISO()) : null;
    return { field: f, round, verdict, daysSinceMix };
  });

  return (
    <>
      <div className="field-seg" style={{ marginBottom: 20 }}>
        <button className={view === 'soil' ? 'active' : ''} onClick={() => setView('soil')}>Soil Monitoring</button>
        <button className={view === 'batches' ? 'active' : ''} onClick={() => setView('batches')}>Batch Performance</button>
      </div>

      {view === 'soil' && (<>
        <p className="section-title" style={{ marginTop: 0 }}>Transplant readiness</p>
        <div className="grid grid-2">
          {readinessCards.map(({ field, round, verdict, daysSinceMix }) => (
            <div className="panel" key={field.id}>
              <div className="panel-head">
                <h3>{field.name}</h3>
                {verdictTag(verdict.overall)}
              </div>
              <p className="stat-foot" style={{ marginTop: 0 }}>
                {field.manureAppliedDate
                  ? `Manure applied ${fmtDate(field.manureAppliedDate)} (${daysSinceMix}d ago)`
                  : 'No manure-applied date set — add one in Crop Cycle → Edit.'}
                {round.date && ` · last tested ${fmtDate(round.date)}`}
              </p>
              {round.avg ? (
                <div style={{ padding: '4px 0 6px' }}>
                  <div className="kv"><span className="k">EC</span><span className="v">{num(round.avg.ec)} µs/cm ({field.targetECMin}–{field.targetECMax}) {bandTag(verdict.ec)}</span></div>
                  <div className="kv"><span className="k">pH</span><span className="v">{num(round.avg.ph, 1)} ({field.targetPHMin}–{field.targetPHMax}) {bandTag(verdict.ph)}</span></div>
                  <div className="kv"><span className="k">Nitrogen</span><span className="v">{num(round.avg.n)} mg/kg ({field.targetNMin}–{field.targetNMax}) {bandTag(verdict.n)}</span></div>
                  <div className="kv"><span className="k">Phosphorus</span><span className="v">{num(round.avg.p)} mg/kg ({field.targetPMin}–{field.targetPMax}) {bandTag(verdict.p)}</span></div>
                  <div className="kv"><span className="k">Potassium</span><span className="v">{num(round.avg.k)} mg/kg ({field.targetKMin}–{field.targetKMax}) {bandTag(verdict.k)}</span></div>
                </div>
              ) : (
                <p className="empty" style={{ padding: '10px 0' }}>No soil tests logged for this field yet.</p>
              )}
            </div>
          ))}
        </div>
        <p className="stat-foot">
          The Safe/Caution/Not safe verdict follows EC and pH — the actual gate for transplanting.
          Nitrogen, Phosphorus and Potassium are shown for information against this field's own targets
          (set in Crop Cycle → Edit → Soil targets).
        </p>

        <div className="panel-head" style={{ margin: '22px 0 14px' }}>
          <h3 style={{ fontSize: 18 }}>Manure pile readings</h3>
          <button className="btn btn-green" onClick={onAddManure}>+ Add sample</button>
        </div>
        {manureAvg && (
          <div className="grid grid-4" style={{ marginBottom: 14 }}>
            <StatCard title="Avg EC" value={`${num(manureAvg.ec)} µs/cm`} foot="raw manure, before mixing" />
            <StatCard title="Avg pH" value={num(manureAvg.ph, 1)} foot={`${manureReadings.length} sample(s)`} />
            <StatCard title="Avg N-P-K" value={`${num(manureAvg.n)}-${num(manureAvg.p)}-${num(manureAvg.k)}`} foot="mg/kg" />
            <StatCard title="Fertility" value={num(fertility(manureAvg))} foot="N+P+K, mg/kg" />
          </div>
        )}
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>Date</th><th>Location</th><th>Moisture %</th><th>EC</th><th>pH</th><th>N</th><th>P</th><th>K</th><th>Fertility</th><th></th></tr>
            </thead>
            <tbody>
              {sortedManure.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{fmtDate(r.date)}</td>
                  <td>{r.location || '—'}</td>
                  <td className="mono">{r.moisture != null ? num(r.moisture, 1) : '—'}</td>
                  <td className="mono">{r.ec != null ? num(r.ec) : '—'}</td>
                  <td className="mono">{r.ph != null ? num(r.ph, 1) : '—'}</td>
                  <td className="mono">{r.n != null ? num(r.n) : '—'}</td>
                  <td className="mono">{r.p != null ? num(r.p) : '—'}</td>
                  <td className="mono">{r.k != null ? num(r.k) : '—'}</td>
                  <td className="mono">{fertility(r)}</td>
                  <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this sample?')) onDeleteManure(r.id); }}>Delete</button></td>
                </tr>
              ))}
              {sortedManure.length === 0 && <tr><td colSpan={10} className="empty">No manure samples logged yet — test a few spots in the pile before mixing.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="panel-head" style={{ margin: '22px 0 14px' }}>
          <h3 style={{ fontSize: 18 }}>Field soil readings</h3>
          <button className="btn btn-green" onClick={onAddSoil}>+ Add soil test</button>
        </div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>Date</th><th>Field</th><th>Days since mix</th><th>Location</th><th>Moisture %</th><th>EC</th><th>pH</th><th>N</th><th>P</th><th>K</th><th></th></tr>
            </thead>
            <tbody>
              {sortedSoil.map((r) => {
                const field = fields.find((f) => f.id === r.fieldId);
                const days = field && field.manureAppliedDate ? daysBetween(field.manureAppliedDate, r.date) : null;
                return (
                  <tr key={r.id}>
                    <td className="mono">{fmtDate(r.date)}</td>
                    <td>{field ? field.name : r.fieldId}</td>
                    <td className="mono">{days != null ? `Day ${days}` : '—'}</td>
                    <td>{r.location || '—'}</td>
                    <td className="mono">{r.moisture != null ? num(r.moisture, 1) : '—'}</td>
                    <td className="mono">{r.ec != null ? num(r.ec) : '—'}</td>
                    <td className="mono">{r.ph != null ? num(r.ph, 1) : '—'}</td>
                    <td className="mono">{r.n != null ? num(r.n) : '—'}</td>
                    <td className="mono">{r.p != null ? num(r.p) : '—'}</td>
                    <td className="mono">{r.k != null ? num(r.k) : '—'}</td>
                    <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this test?')) onDeleteSoil(r.id); }}>Delete</button></td>
                  </tr>
                );
              })}
              {sortedSoil.length === 0 && <tr><td colSpan={11} className="empty">No soil tests logged yet — test several spots on the same day, then average, same as the manure log.</td></tr>}
            </tbody>
          </table>
        </div>
      </>)}

      {view === 'batches' && (
        <BatchPerformanceView
          fields={fieldsScoped} batches={batches} soilReadings={soilReadings}
          harvests={harvests} scouting={scouting} sprays={sprays}
          onDeleteBatch={onDeleteBatch}
        />
      )}
    </>
  );
}

function BatchPerformanceView({ fields, batches, soilReadings, harvests, scouting, sprays, onDeleteBatch }) {
  const { askConfirm } = useToastConfirm();
  // Every batch to show per field: its closed history, plus the current
  // live planting synthesized from the field's own state.
  const entries = [];
  fields.forEach((field) => {
    const closed = batches
      .filter((b) => b.fieldId === field.id)
      .sort((a, b) => new Date(a.transplantDate) - new Date(b.transplantDate));
    closed.forEach((b) => entries.push({ ...b, field, isCurrent: false }));
    if (field.transplantDate) {
      entries.push({
        id: `current-${field.id}`, fieldId: field.id, field,
        batchLabel: field.currentBatchLabel || 'Current planting',
        variety: field.variety, transplantDate: field.transplantDate,
        plantCount: field.plantCount, expectedHarvestDAT: field.expectedHarvestDAT,
        setupCost: field.setupCost, closedDate: null, isCurrent: true,
      });
    }
  });
  entries.sort((a, b) => new Date(b.transplantDate) - new Date(a.transplantDate));

  return (
    <>
      <p className="section-title" style={{ marginTop: 0 }}>Batch performance</p>
      {entries.length === 0 ? (
        <p className="empty" style={{ padding: '18px 0' }}>
          No plantings recorded yet — set a transplant date in Crop Cycle to start your first batch.
        </p>
      ) : entries.map((b) => {
        const windowEnd = b.closedDate || todayISO();
        const inWindow = (r) => r.fieldId === b.fieldId && r.date >= b.transplantDate && r.date <= windowEnd;
        const batchHarvests = harvests.filter(inWindow);
        const batchScouting = scouting.filter(inWindow);
        const batchSprays = sprays.filter(inWindow);
        const kg = batchHarvests.reduce((s, h) => s + (Number(h.weightKg) || 0), 0);
        const revenue = batchHarvests.reduce((s, h) => s + harvestRev(h), 0);
        const sprayCost = batchSprays.reduce((s, r) => s + (Number(r.cost) || 0), 0);
        const cost = (Number(b.setupCost) || 0) + sprayCost;
        const margin = revenue - cost;
        const highPressureDays = batchScouting.filter((s) => s.severity === 'High').length;
        const soilAtTransplant = nearestSoilRound(soilReadings, b.fieldId, b.transplantDate, 14);
        const daysGrown = b.closedDate ? daysBetween(b.transplantDate, b.closedDate) : daysBetween(b.transplantDate, todayISO());

        return (
          <div className="panel" key={b.id}>
            <div className="panel-head">
              <h3>{b.field.name} — {b.batchLabel}{b.isCurrent && <span className="tag gold" style={{ marginLeft: 8 }}>Ongoing</span>}</h3>
              {!b.isCurrent && <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this batch record? Harvest/scouting history is not affected.')) onDeleteBatch(b.id); }}>Delete</button>}
            </div>
            <p className="stat-foot" style={{ marginTop: 0 }}>
              {b.variety || 'no variety set'} · transplanted {fmtDate(b.transplantDate)} ·{' '}
              {b.closedDate ? `closed ${fmtDate(b.closedDate)}` : 'still growing'} · {daysGrown} days
            </p>

            <div className="grid grid-4">
              <StatCard title="Yield" value={kg ? `${num(kg, 1)} kg` : '—'} tone="gold" foot={`${batchHarvests.length} pick(s)`} />
              <StatCard title="Revenue" value={`GH₵ ${num(revenue, 2)}`} tone="green" />
              <StatCard title="Cost" value={`GH₵ ${num(cost, 2)}`} tone="rust" foot="setup + sprays in this window" />
              <StatCard title="Margin" value={`GH₵ ${num(margin, 2)}`} tone={margin >= 0 ? 'green' : 'rust'} />
            </div>

            <div style={{ padding: '10px 0 4px' }}>
              <div className="kv">
                <span className="k">Soil at transplant</span>
                <span className="v">
                  {soilAtTransplant
                    ? `EC ${num(soilAtTransplant.avg.ec)} · pH ${num(soilAtTransplant.avg.ph, 1)} · N ${num(soilAtTransplant.avg.n)} (tested ${fmtDate(soilAtTransplant.date)})`
                    : 'no soil test within 14 days of transplant'}
                </span>
              </div>
              <div className="kv"><span className="k">Pest pressure</span><span className="v">{batchScouting.length ? `${batchScouting.length} check(s), ${highPressureDays} high` : 'not scouted'}</span></div>
            </div>
          </div>
        );
      })}
      <p className="stat-foot">
        Cost here is this batch's own setup cost plus sprays logged in its date window — it doesn&apos;t
        include the field's shared structures or general expenses, which stay at the field level in
        the Dashboard and Whole Farm views.
      </p>
    </>
  );
}

function ManureReadingForm({ onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), location: MANURE_LOCATIONS[0], moisture: '', ec: '', ph: '', n: '', p: '', k: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.date) return;
    onSave({
      id: newId(), date: f.date, location: f.location,
      moisture: f.moisture === '' ? null : Number(f.moisture),
      ec: f.ec === '' ? null : Number(f.ec), ph: f.ph === '' ? null : Number(f.ph),
      n: f.n === '' ? null : Number(f.n), p: f.p === '' ? null : Number(f.p), k: f.k === '' ? null : Number(f.k),
      notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add manure sample" sub="Test a few spots in the pile before mixing into soil." onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Location in pile">
          <select value={f.location} onChange={set('location')}>
            {MANURE_LOCATIONS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </Field>
        <Field label="Moisture (%)"><input type="number" step="0.1" value={f.moisture} onChange={set('moisture')} /></Field>
        <Field label="EC (µs/cm)"><input type="number" value={f.ec} onChange={set('ec')} /></Field>
        <Field label="pH"><input type="number" step="0.1" value={f.ph} onChange={set('ph')} /></Field>
        <Field label="Nitrogen (mg/kg)"><input type="number" value={f.n} onChange={set('n')} /></Field>
        <Field label="Phosphorus (mg/kg)"><input type="number" value={f.p} onChange={set('p')} /></Field>
        <Field label="Potassium (mg/kg)"><input type="number" value={f.k} onChange={set('k')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save sample</button>
      </div>
    </Modal>
  );
}

function SoilReadingForm({ fields, defaultField, onClose, onSave }) {
  const [f, setF] = useState({ date: todayISO(), fieldId: defaultField, location: '', moisture: '', ec: '', ph: '', n: '', p: '', k: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.date || !f.fieldId) return;
    onSave({
      id: newId(), date: f.date, fieldId: f.fieldId, location: f.location || null,
      moisture: f.moisture === '' ? null : Number(f.moisture),
      ec: f.ec === '' ? null : Number(f.ec), ph: f.ph === '' ? null : Number(f.ph),
      n: f.n === '' ? null : Number(f.n), p: f.p === '' ? null : Number(f.p), k: f.k === '' ? null : Number(f.k),
      notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add soil test" sub="Test several spots in the field on the same day — the app averages them for you." onClose={onClose}>
      <div className="form-grid">
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>
        <Field label="Location in field"><input value={f.location} onChange={set('location')} placeholder="e.g. North corner" /></Field>
        <Field label="Moisture (%)"><input type="number" step="0.1" value={f.moisture} onChange={set('moisture')} /></Field>
        <Field label="EC (µs/cm)"><input type="number" value={f.ec} onChange={set('ec')} /></Field>
        <Field label="pH"><input type="number" step="0.1" value={f.ph} onChange={set('ph')} /></Field>
        <Field label="Nitrogen (mg/kg)"><input type="number" value={f.n} onChange={set('n')} /></Field>
        <Field label="Phosphorus (mg/kg)"><input type="number" value={f.p} onChange={set('p')} /></Field>
        <Field label="Potassium (mg/kg)"><input type="number" value={f.k} onChange={set('k')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save test</button>
      </div>
    </Modal>
  );
}

function NewBatchForm({ field, onClose, onSave }) {
  const [f, setF] = useState({
    batchLabel: '', variety: '', transplantDate: todayISO(), plantCount: '', spacing: field?.spacing || '',
    expectedHarvestDAT: field?.expectedHarvestDAT ?? 70, setupCost: '', manureAppliedDate: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const hadPrior = Boolean(field?.transplantDate);
  function submit() {
    if (!f.transplantDate) return;
    onSave({
      currentBatchLabel: f.batchLabel || 'New batch',
      variety: f.variety || '', transplantDate: f.transplantDate,
      plantCount: f.plantCount === '' ? null : Number(f.plantCount),
      spacing: f.spacing || '',
      expectedHarvestDAT: f.expectedHarvestDAT === '' ? null : Number(f.expectedHarvestDAT),
      setupCost: f.setupCost === '' ? null : Number(f.setupCost),
      manureAppliedDate: f.manureAppliedDate || null,
      notes: f.notes || '',
    });
  }
  return (
    <Modal
      title={`Start new batch — ${field ? field.name : ''}`}
      sub={hadPrior
        ? "This archives the current planting to Batch Performance and starts fresh with these details."
        : 'This becomes the first recorded batch for this field.'}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Batch label" span2><input value={f.batchLabel} onChange={set('batchLabel')} placeholder="e.g. Batch 2 — dry season" /></Field>
        <Field label="Variety"><input value={f.variety} onChange={set('variety')} /></Field>
        <Field label="Transplant date"><input type="date" value={f.transplantDate} onChange={set('transplantDate')} /></Field>
        <Field label="Plants in ground"><input type="number" value={f.plantCount} onChange={set('plantCount')} /></Field>
        <Field label="Spacing"><input value={f.spacing} onChange={set('spacing')} /></Field>
        <Field label="Expected 1st harvest (DAT)"><input type="number" value={f.expectedHarvestDAT} onChange={set('expectedHarvestDAT')} /></Field>
        <Field label="Setup cost (GH₵)"><input type="number" step="0.01" value={f.setupCost} onChange={set('setupCost')} placeholder="seedlings for this batch" /></Field>
        <Field label="Manure applied date"><input type="date" value={f.manureAppliedDate} onChange={set('manureAppliedDate')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Start batch</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ========================= NURSERY ============================ */
/* ============================================================= */

function nurseryStatusTag(batch) {
  if (batch.status === 'transplanted') return <span className="tag green">Transplanted</span>;
  if (batch.status === 'failed') return <span className="tag rust">Failed / discarded</span>;
  return <span className="tag gold">Active</span>;
}

function NurseryTab({ batches, fields, onAdd, onEdit, onDelete, onTransplant }) {
  const { askConfirm } = useToastConfirm();
  const active = batches.filter((b) => b.status !== 'transplanted' && b.status !== 'failed');
  const past = batches.filter((b) => b.status === 'transplanted' || b.status === 'failed');

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 6 }}>
        <h3 style={{ fontSize: 18 }}>Nursery</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Sow new batch</button>
      </div>
      <p className="stat-foot" style={{ marginTop: 0, marginBottom: 18 }}>
        Track seedlings from sowing through germination to transplant-ready, before they ever reach
        one of your fields. Typical bell pepper nursery duration is around 30 days, but every batch can set
        its own.
      </p>

      {active.length === 0 && past.length === 0 ? (
        <p className="empty" style={{ padding: '18px 0' }}>
          No nursery batches yet — log one when you sow seeds, and this tracks it through to transplant.
        </p>
      ) : (
        <div className="field-card-grid">
          {active.map((b) => {
            const ns = nurseryStatus(b);
            return (
              <div className="panel" key={b.id} style={{ marginBottom: 0 }}>
                <div className="panel-head">
                  <h3>{b.batchLabel}</h3>
                  {nurseryStatusTag(b)}
                </div>
                <div style={{ padding: '4px 0 10px' }}>
                  <div className="kv"><span className="k">Variety</span><span className="v">{b.variety || '—'}</span></div>
                  <div className="kv"><span className="k">Sown</span><span className="v">{fmtDate(b.seedSowDate)} ({ns.daysSinceSow}d ago)</span></div>
                  <div className="kv"><span className="k">Method</span><span className="v">{b.method || '—'}</span></div>
                  <div className="kv"><span className="k">Quantity sown</span><span className="v">{num(b.quantitySown)}</span></div>
                  <div className="kv">
                    <span className="k">Germination</span>
                    <span className="v">{b.germinationDate ? `${num(b.germinationPct)}% on ${fmtDate(b.germinationDate)}` : 'not checked yet'}</span>
                  </div>
                  <div className="kv">
                    <span className="k">Expected ready</span>
                    <span className="v">{fmtDate(ns.expectedReady)}{ns.daysToReady > 0 ? ` (${ns.daysToReady}d)` : ' (due)'}</span>
                  </div>
                  {b.notes && <div className="kv"><span className="k">Notes</span><span className="v" style={{ textAlign: 'right' }}>{b.notes}</span></div>}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn" onClick={() => onEdit(b)}>Edit / log germination</button>
                  <button className="btn btn-green" onClick={() => onTransplant(b)}>Transplant to field</button>
                  <button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this nursery batch?')) onDelete(b.id); }}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {past.length > 0 && (
        <>
          <p className="section-title">Past batches</p>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Batch</th><th>Variety</th><th>Sown</th><th>Status</th><th>Transplanted</th><th></th></tr></thead>
              <tbody>
                {past.map((b) => (
                  <tr key={b.id}>
                    <td>{b.batchLabel}</td>
                    <td>{b.variety || '—'}</td>
                    <td className="mono">{fmtDate(b.seedSowDate)}</td>
                    <td>{nurseryStatusTag(b)}</td>
                    <td className="mono">
                      {b.transplantedDate
                        ? `${fmtDate(b.transplantedDate)} → ${(fields.find((f) => f.id === b.transplantedToFieldId) || {}).name || '—'}`
                        : '—'}
                    </td>
                    <td><button className="link-btn rust" onClick={async () => { if (await askConfirm('Delete this nursery batch?')) onDelete(b.id); }}>Delete</button></td>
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

function NurseryBatchForm({ entry, onClose, onSave }) {
  const isEdit = Boolean(entry);
  const [f, setF] = useState({
    batchLabel: entry?.batchLabel || '', variety: entry?.variety || '',
    seedSowDate: entry?.seedSowDate || todayISO(), seedSource: entry?.seedSource || '',
    method: entry?.method || NURSERY_METHODS[0], quantitySown: entry?.quantitySown ?? '',
    expectedNurseryDays: entry?.expectedNurseryDays ?? NURSERY_DEFAULT_DAYS,
    germinationDate: entry?.germinationDate || '', germinationPct: entry?.germinationPct ?? '',
    status: entry?.status || 'active', notes: entry?.notes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.batchLabel || !f.seedSowDate) return;
    onSave({
      id: entry?.id || newId(),
      batchLabel: f.batchLabel, variety: f.variety || null, seedSowDate: f.seedSowDate,
      seedSource: f.seedSource || null, method: f.method,
      quantitySown: f.quantitySown === '' ? null : Number(f.quantitySown),
      expectedNurseryDays: f.expectedNurseryDays === '' ? NURSERY_DEFAULT_DAYS : Number(f.expectedNurseryDays),
      germinationDate: f.germinationDate || null,
      germinationPct: f.germinationPct === '' ? null : Number(f.germinationPct),
      status: f.status, notes: f.notes || null,
    });
  }
  return (
    <Modal title={isEdit ? `Edit ${entry.batchLabel}` : 'Sow new nursery batch'} sub="Seeds sown, method, and germination progress." onClose={onClose}>
      <div className="form-grid">
        <Field label="Batch label"><input value={f.batchLabel} onChange={set('batchLabel')} placeholder="e.g. June sowing" /></Field>
        <Field label="Variety"><input value={f.variety} onChange={set('variety')} placeholder="e.g. California Wonder" /></Field>
        <Field label="Seed sowing date"><input type="date" value={f.seedSowDate} onChange={set('seedSowDate')} /></Field>
        <Field label="Seed source"><input value={f.seedSource} onChange={set('seedSource')} placeholder="supplier / variety batch" /></Field>
        <Field label="Method">
          <select value={f.method} onChange={set('method')}>
            {NURSERY_METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Quantity sown"><input type="number" value={f.quantitySown} onChange={set('quantitySown')} placeholder="seeds or trays" /></Field>
        <Field label="Expected nursery days"><input type="number" value={f.expectedNurseryDays} onChange={set('expectedNurseryDays')} placeholder={String(NURSERY_DEFAULT_DAYS)} /></Field>
        <Field label="Germination check date"><input type="date" value={f.germinationDate} onChange={set('germinationDate')} /></Field>
        <Field label="Germination rate (%)"><input type="number" value={f.germinationPct} onChange={set('germinationPct')} /></Field>
        {isEdit && (
          <Field label="Status">
            <select value={f.status} onChange={set('status')}>
              {Object.entries(NURSERY_STATUSES).filter(([k]) => k !== 'transplanted').map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        )}
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="damping-off watch, shading, hardening off..." /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>{isEdit ? 'Save changes' : 'Sow batch'}</button>
      </div>
    </Modal>
  );
}

function TransplantNurseryForm({ batch, fields, onClose, onSave }) {
  const [f, setF] = useState({
    fieldId: fields[0]?.id || '', transplantDate: todayISO(), plantCount: batch?.quantitySown ?? '',
    spacing: '', expectedHarvestDAT: 70, setupCost: '', manureAppliedDate: '', notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ns = batch ? nurseryStatus(batch, f.transplantDate) : null;
  function submit() {
    if (!f.fieldId || !f.transplantDate) return;
    onSave(f.fieldId, {
      currentBatchLabel: `From nursery: ${batch.batchLabel}`,
      variety: batch.variety || '', transplantDate: f.transplantDate,
      plantCount: f.plantCount === '' ? null : Number(f.plantCount),
      spacing: f.spacing || '',
      expectedHarvestDAT: f.expectedHarvestDAT === '' ? null : Number(f.expectedHarvestDAT),
      setupCost: f.setupCost === '' ? null : Number(f.setupCost),
      manureAppliedDate: f.manureAppliedDate || null,
      notes: f.notes || `Transplanted from nursery batch "${batch.batchLabel}" (sown ${fmtDate(batch.seedSowDate)}).`,
    });
  }
  if (!batch) return null;
  return (
    <Modal
      title={`Transplant ${batch.batchLabel}`}
      sub={ns ? `${ns.daysSinceSow} days in the nursery by this transplant date.` : undefined}
      onClose={onClose}
    >
      <div className="form-grid">
        <Field label="Field">
          <select value={f.fieldId} onChange={set('fieldId')}>
            {fields.map((fl) => <option key={fl.id} value={fl.id}>{fl.name}</option>)}
          </select>
        </Field>
        <Field label="Transplant date"><input type="date" value={f.transplantDate} onChange={set('transplantDate')} /></Field>
        <Field label="Plants transplanted"><input type="number" value={f.plantCount} onChange={set('plantCount')} /></Field>
        <Field label="Spacing"><input value={f.spacing} onChange={set('spacing')} placeholder="e.g. 45cm × 60cm" /></Field>
        <Field label="Expected 1st harvest (DAT)"><input type="number" value={f.expectedHarvestDAT} onChange={set('expectedHarvestDAT')} /></Field>
        <Field label="Setup cost (GH₵)"><input type="number" step="0.01" value={f.setupCost} onChange={set('setupCost')} placeholder="land prep, drip, labour" /></Field>
        <Field label="Manure applied date"><input type="date" value={f.manureAppliedDate} onChange={set('manureAppliedDate')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <p className="stat-foot" style={{ marginTop: 4 }}>
        This closes out whatever's currently planted on that field (archived to Batch Performance) and
        starts this batch as the new planting, carrying the variety across from the nursery record.
      </p>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Transplant</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ============= AGROCHEMICAL / INPUT STOCK (PEPPER) =========== */
/* ============================================================= */

// ── Crops Financials ──────────────────────────────────────────────────────────

class CropsFinancialsErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(e) { return { error: e }; }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, background: 'var(--card-bg)', borderRadius: 10, border: '1px solid var(--border)' }}>
          <p style={{ color: '#c0392b', fontWeight: 700, marginBottom: 8 }}>⚠️ Financials failed to load</p>
          <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 12 }}>Error: {this.state.error.message}</p>
          <button className="btn btn-ghost" onClick={() => this.setState({ error: null })}>Retry</button>
        </div>
      );
    }
    return this.props.children;
  }
}

const CROP_EXP_CATS = ['Labour', 'Irrigation', 'Fertiliser', 'Fungicide', 'Insecticide', 'Seeds / Seedlings', 'Transport', 'Other'];
const PERIOD_OPTS_CROP = [
  { value: 'all',   label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: 'week',  label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'year',  label: 'This year' },
  { value: 'custom',label: 'Custom' },
];

/* ── Budget set modal (shared for pepper fields and poultry flocks) ── */
function BudgetSetModal({ title, categories, currentBudget, onClose, onSave }) {
  const [vals, setVals] = React.useState(() => {
    const b = currentBudget || {};
    const out = {};
    categories.forEach((c) => { out[c.key] = b[c.key] != null ? String(b[c.key]) : ''; });
    return out;
  });
  function submit() {
    const budget = {};
    categories.forEach((c) => { if (vals[c.key] !== '') budget[c.key] = Number(vals[c.key]); });
    onSave(budget);
  }
  return (
    <Modal title={title || 'Set Budget'} sub="Enter planned spend per category for this cycle." onClose={onClose}>
      <div className="form-grid">
        {categories.map((c) => (
          <Field key={c.key} label={`${c.label} (GH₵)`}>
            <input
              type="number" step="0.01" min="0"
              value={vals[c.key]}
              onChange={(e) => setVals({ ...vals, [c.key]: e.target.value })}
              placeholder="0.00"
            />
          </Field>
        ))}
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save budget</button>
      </div>
    </Modal>
  );
}

/* Helper: render a budget vs actual comparison table */
function BudgetVsActual({ categories, budget, actuals, title }) {
  if (!budget || Object.keys(budget).length === 0) return null;
  const totalBudget = categories.reduce((s, c) => s + (Number(budget[c.key]) || 0), 0);
  const totalActual = categories.reduce((s, c) => s + (Number(actuals[c.key]) || 0), 0);
  const totalVar = totalActual - totalBudget;
  return (
    <div style={{ marginBottom: 20 }}>
      {title && <p style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)', margin: '0 0 8px' }}>{title}</p>}
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Category</th><th>Budget</th><th>Actual</th><th>Variance</th><th>%</th></tr></thead>
          <tbody>
            {categories.map((c) => {
              const bud = Number(budget[c.key]) || 0;
              const act = Number(actuals[c.key]) || 0;
              const v = act - bud;
              const pct = bud > 0 ? ((v / bud) * 100).toFixed(0) : null;
              if (bud === 0 && act === 0) return null;
              return (
                <tr key={c.key}>
                  <td>{c.label}</td>
                  <td className="mono">{bud > 0 ? `GH₵ ${num(bud, 2)}` : '—'}</td>
                  <td className="mono">{act > 0 ? `GH₵ ${num(act, 2)}` : '—'}</td>
                  <td className="mono" style={{ color: v > 0 ? 'var(--rust)' : v < 0 ? 'var(--green)' : undefined }}>
                    {bud > 0 ? `${v >= 0 ? '+' : ''}GH₵ ${num(v, 2)}` : '—'}
                  </td>
                  <td className="mono" style={{ color: v > 0 ? 'var(--rust)' : v < 0 ? 'var(--green)' : undefined }}>
                    {pct != null ? `${v >= 0 ? '+' : ''}${pct}%` : '—'}
                  </td>
                </tr>
              );
            })}
            <tr style={{ fontWeight: 700, borderTop: '2px solid var(--border)' }}>
              <td>Total</td>
              <td className="mono">{totalBudget > 0 ? `GH₵ ${num(totalBudget, 2)}` : '—'}</td>
              <td className="mono">{totalActual > 0 ? `GH₵ ${num(totalActual, 2)}` : '—'}</td>
              <td className="mono" style={{ color: totalVar > 0 ? 'var(--rust)' : totalVar < 0 ? 'var(--green)' : undefined }}>
                {totalBudget > 0 ? `${totalVar >= 0 ? '+' : ''}GH₵ ${num(totalVar, 2)}` : '—'}
              </td>
              <td className="mono" style={{ color: totalVar > 0 ? 'var(--rust)' : totalVar < 0 ? 'var(--green)' : undefined }}>
                {totalBudget > 0 ? `${totalVar >= 0 ? '+' : ''}${((totalVar / totalBudget) * 100).toFixed(0)}%` : '—'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

const PEPPER_BUDGET_CATS = [
  { key: 'sprays',  label: 'Sprays & Inputs' },
  { key: 'labour',  label: 'Labour & Misc' },
  { key: 'setup',   label: 'Setup / Land prep' },
  { key: 'other',   label: 'Other expenses' },
];

const POULTRY_BUDGET_CATS = [
  { key: 'chicks',  label: 'Day-old chicks' },
  { key: 'feed',    label: 'Feed' },
  { key: 'meds',    label: 'Meds & vaccines' },
  { key: 'litter',  label: 'Litter' },
  { key: 'labour',  label: 'Labour & other' },
];

function CropsFinancialsTab({ fields, harvests, sprays, cropExpenses, onAddExpense, onDeleteExpense, onUpdateField }) {
  const ghc = (v) => `GH₵ ${num(v, 2)}`;
  const [fieldTab, setFieldTab] = useState('all');   // 'all' | field.id
  const [period, setPeriod]     = useState('all');
  const [customStart, setCS]    = useState('');
  const [customEnd,   setCE]    = useState('');
  const [subTab, setSubTab]     = useState('summary'); // 'summary' | 'income' | 'expenses'
  const [showBudgetModal, setShowBudgetModal] = useState(false);

  // ── defensive: guard against missing dates or fieldIds in old records ──
  const safeHarvests     = (harvests     || []).filter((h) => h && h.date);
  const safeSprays       = (sprays       || []).filter((s) => s && s.date);
  const safeCropExpenses = (cropExpenses || []).filter((e) => e && e.date);

  // ── period filter (delegates to the shared filterByPeriod utility) ──
  function filterByP(arr, dateField = 'date') {
    return filterByPeriod(arr, period, customStart, customEnd, dateField);
  }

  // ── field filter ──
  const inField = (r) => fieldTab === 'all' || r.fieldId === fieldTab;
  const fieldName = (id) => (fields.find((f) => f.id === id) || {}).name || id;
  const activeFields = fieldTab === 'all' ? fields : fields.filter((f) => f.id === fieldTab);

  // ── per-field summary for "all" view ──
  function fieldSummary(fid) {
    const fHarvests = filterByP(safeHarvests.filter((h) => h.fieldId === fid));
    const fSprays   = filterByP(safeSprays.filter((s) => s.fieldId === fid));
    const fExp      = filterByP(safeCropExpenses.filter((e) => e.fieldId === fid));
    const setupCost = (fields.find((f) => f.id === fid) || {}).setupCost || 0;
    const rev  = fHarvests.reduce((s, h) => s + harvestRev(h), 0);
    const cost = fSprays.reduce((s, r) => s + (Number(r.cost) || 0), 0)
               + fExp.reduce((s, e) => s + (Number(e.amount) || 0), 0)
               + (period === 'all' ? Number(setupCost) : 0);
    return { rev, cost, profit: rev - cost, harvests: fHarvests, sprays: fSprays, expenses: fExp };
  }

  // ── combined totals for currently selected field/period ──
  const visHarvests = filterByP(safeHarvests.filter(inField));
  const visSprays   = filterByP(safeSprays.filter(inField));
  const visExp      = filterByP(safeCropExpenses.filter(inField));
  const visSetup    = period === 'all'
    ? activeFields.reduce((s, f) => s + (Number(f.setupCost) || 0), 0)
    : 0;

  const totalRev    = visHarvests.reduce((s, h) => s + harvestRev(h), 0);
  const sprayCost   = visSprays.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const expCost     = visExp.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalCost   = sprayCost + expCost + visSetup;
  const profit      = totalRev - totalCost;

  const periodLabel = period === 'custom'
    ? (customStart && customEnd ? `${customStart} → ${customEnd}` : 'Custom')
    : (PERIOD_OPTS_CROP.find((o) => o.value === period)?.label || 'All time');

  if (!fields || fields.length === 0) {
    return <p className="empty" style={{ padding: 24 }}>No fields found. Add a field under the Dashboard tab first.</p>;
  }

  return (
    <div>
      {/* Period filter */}
      <div className="panel-head" style={{ marginBottom: 12 }}>
        <h3 style={{ fontSize: 18 }}>💰 Crops Financials</h3>
        <button className="btn btn-green" onClick={onAddExpense}>+ Log Expense</button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14, alignItems: 'center' }}>
        <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)', marginRight: 4 }}>Period:</span>
        {PERIOD_OPTS_CROP.map((o) => (
          <button
            key={o.value}
            className={`tag${period === o.value ? ' green' : ''}`}
            style={{ cursor: 'pointer', border: '1px solid var(--border)', background: period === o.value ? undefined : 'transparent' }}
            onClick={() => setPeriod(o.value)}
          >{o.label}</button>
        ))}
      </div>
      {period === 'custom' && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
          <input type="date" value={customStart} onChange={(e) => setCS(e.target.value)}
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 6, padding: '4px 8px', fontSize: 13 }} />
          <span style={{ color: 'var(--text3)' }}>→</span>
          <input type="date" value={customEnd} onChange={(e) => setCE(e.target.value)}
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 6, padding: '4px 8px', fontSize: 13 }} />
        </div>
      )}

      {/* Field sub-tabs */}
      <nav className="tab-row" style={{ marginBottom: 14 }}>
        <button className={`tab${fieldTab === 'all' ? ' active' : ''}`} onClick={() => setFieldTab('all')}>🌾 All Fields</button>
        {fields.map((f) => (
          <button key={f.id} className={`tab${fieldTab === f.id ? ' active' : ''}`} onClick={() => setFieldTab(f.id)}>
            🌶 {f.name}
          </button>
        ))}
      </nav>

      {/* Hero KPI tiles */}
      <div className="stat-grid" style={{ marginBottom: 14 }}>
        <div className="stat-card">
          <span className="stat-label">Revenue</span>
          <span className="stat-value gold">{ghc(totalRev)}</span>
          <span className="stat-foot">{periodLabel} · {fieldTab === 'all' ? 'all fields' : fieldName(fieldTab)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Cost</span>
          <span className="stat-value rust">{ghc(totalCost)}</span>
          <span className="stat-foot">sprays + expenses{period === 'all' ? ' + setup' : ''}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Net Profit</span>
          <span className={`stat-value ${profit >= 0 ? 'green' : 'rust'}`}>{profit >= 0 ? '+' : ''}{ghc(profit)}</span>
          <span className="stat-foot">{totalRev > 0 ? `${num((profit / totalRev) * 100, 1)}% margin` : 'no sales yet'}</span>
        </div>
      </div>

      {/* Cost breakdown row */}
      <div className="stat-grid" style={{ marginBottom: 16 }}>
        <div className="stat-card">
          <span className="stat-label">Spray / Input Costs</span>
          <span className="stat-value rust">{ghc(sprayCost)}</span>
          <span className="stat-foot">from spray log</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Labour &amp; Other</span>
          <span className="stat-value rust">{ghc(expCost)}</span>
          <span className="stat-foot">from expense log</span>
        </div>
        {period === 'all' && visSetup > 0 && (
          <div className="stat-card">
            <span className="stat-label">Setup Cost</span>
            <span className="stat-value rust">{ghc(visSetup)}</span>
            <span className="stat-foot">field preparation</span>
          </div>
        )}
      </div>

      {/* Input cost per kg / per sack metrics */}
      {(() => {
        const totalKgSold = visHarvests.reduce((s, h) => (h.unit || 'kg') === 'kg' ? s + (Number(h.weightKg) || 0) : s, 0);
        const totalSacks = visHarvests.filter((h) => (h.unit || 'kg') === 'sack').reduce((s, h) => s + (Number(h.quantity) || 0), 0);
        const sackKgTotal = visHarvests.filter((h) => (h.unit || 'kg') === 'sack').reduce((s, h) => s + (Number(h.sackWeightKg) || 50) * (Number(h.quantity) || 0), 0);
        const totalKgEquiv = totalKgSold + sackKgTotal;
        const sprayInputCost = sprayCost;
        if (sprayInputCost <= 0 || (totalKgSold === 0 && totalSacks === 0)) return null;
        const costPerKg = totalKgSold > 0 ? sprayInputCost / totalKgSold : null;
        const costPerKgEquiv = totalKgEquiv > 0 ? sprayInputCost / totalKgEquiv : null;
        const costPerSack = totalSacks > 0 ? sprayInputCost / totalSacks : null;
        return (
          <div className="stat-grid" style={{ marginBottom: 16 }}>
            {costPerKg != null && (
              <div className="stat-card">
                <span className="stat-label">Input Cost / kg</span>
                <span className="stat-value rust">{ghc(costPerKg)}</span>
                <span className="stat-foot">spray costs ÷ kg sold</span>
              </div>
            )}
            {costPerKgEquiv != null && totalSacks > 0 && (
              <div className="stat-card">
                <span className="stat-label">Input Cost / kg (all)</span>
                <span className="stat-value rust">{ghc(costPerKgEquiv)}</span>
                <span className="stat-foot">incl. sack kg equivalent</span>
              </div>
            )}
            {costPerSack != null && (
              <div className="stat-card">
                <span className="stat-label">Input Cost / sack</span>
                <span className="stat-value rust">{ghc(costPerSack)}</span>
                <span className="stat-foot">{num(totalSacks, 0)} sack{totalSacks !== 1 ? 's' : ''} in period</span>
              </div>
            )}
          </div>
        );
      })()}

      {/* Budget vs Actual — shown only when a single field is selected */}
      {fieldTab !== 'all' && onUpdateField && (() => {
        const selField = fields.find((f) => f.id === fieldTab);
        if (!selField) return null;
        const budget = selField.budget || {};
        const actuals = {
          sprays: sprayCost,
          labour: visExp.filter((e) => !e.capital).reduce((s, e) => s + (Number(e.amount) || 0), 0),
          setup: visSetup,
          other: visExp.filter((e) => e.capital).reduce((s, e) => s + (Number(e.amount) || 0), 0),
        };
        const hasBudget = Object.keys(budget).length > 0;
        return (
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <p style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)', margin: 0 }}>Budget vs Actual — {selField.name}</p>
              <button className="btn" style={{ fontSize: 11, padding: '3px 10px' }} onClick={() => setShowBudgetModal(true)}>
                {hasBudget ? '✏️ Edit budget' : '+ Set budget'}
              </button>
            </div>
            {hasBudget
              ? <BudgetVsActual categories={PEPPER_BUDGET_CATS} budget={budget} actuals={actuals} />
              : <p style={{ fontSize: 13, color: 'var(--text3)', margin: 0 }}>No budget set for this field yet. Click <strong>+ Set budget</strong> to plan your spend.</p>
            }
            {showBudgetModal && (
              <BudgetSetModal
                title={`Set budget — ${selField.name}`}
                categories={PEPPER_BUDGET_CATS}
                currentBudget={budget}
                onClose={() => setShowBudgetModal(false)}
                onSave={(b) => { onUpdateField(fieldTab, { budget: b }); setShowBudgetModal(false); }}
              />
            )}
          </div>
        );
      })()}

      {/* Per-field breakdown only when viewing all fields */}
      {fieldTab === 'all' && fields.length > 1 && (
        <div style={{ marginBottom: 18 }}>
          <p style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--text3)', margin: '0 0 8px' }}>Field-by-Field</p>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Field</th><th>Revenue</th><th>Total Cost</th><th>Net Profit</th><th>Margin</th></tr></thead>
              <tbody>
                {fields.map((f) => {
                  const s = fieldSummary(f.id);
                  return (
                    <tr key={f.id} style={{ cursor: 'pointer' }} onClick={() => setFieldTab(f.id)}>
                      <td><strong>{f.name}</strong>{f.variety ? <span style={{ color: 'var(--text3)', fontSize: 11, marginLeft: 6 }}>{f.variety}</span> : null}</td>
                      <td className="mono" style={{ color: 'var(--gold)' }}>{ghc(s.rev)}</td>
                      <td className="mono rust">{ghc(s.cost)}</td>
                      <td className={`mono ${s.profit >= 0 ? 'green' : 'rust'}`}>{s.profit >= 0 ? '+' : ''}{ghc(s.profit)}</td>
                      <td className="mono">{s.rev > 0 ? `${num((s.profit / s.rev) * 100, 1)}%` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 11, color: 'var(--text3)', margin: '6px 0 0' }}>Click a row to drill into that field's detail.</p>
        </div>
      )}

      {/* Sub-tabs: Summary / Harvests / Expenses */}
      <nav className="tab-row" style={{ marginBottom: 12 }}>
        <button className={`tab${subTab === 'summary' ? ' active' : ''}`}  onClick={() => setSubTab('summary')}>📊 Summary</button>
        <button className={`tab${subTab === 'income' ? ' active' : ''}`}   onClick={() => setSubTab('income')}>📥 Harvests</button>
        <button className={`tab${subTab === 'expenses' ? ' active' : ''}`} onClick={() => setSubTab('expenses')}>📤 Expenses</button>
      </nav>

      {subTab === 'summary' && (
        <div>
          {visHarvests.length === 0 && visExp.length === 0 ? (
            <p className="empty">No records for this period{fieldTab !== 'all' ? ` on ${fieldName(fieldTab)}` : ''}. Log a harvest or an expense to start tracking.</p>
          ) : (
            <>
              <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 10 }}>
                <strong style={{ color: 'var(--text)' }}>{visHarvests.length}</strong> harvest(s) ·{' '}
                <strong style={{ color: 'var(--text)' }}>{visSprays.length + visExp.length}</strong> expense record(s) ·{' '}
                period: <strong style={{ color: 'var(--gold)' }}>{periodLabel}</strong>
              </p>
            </>
          )}
        </div>
      )}

      {subTab === 'income' && (
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Date</th><th>Field</th><th>Buyer</th><th>Grade</th><th>Qty</th><th>Unit</th><th>Price</th><th>Amount</th></tr></thead>
            <tbody>
              {[...visHarvests].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((h) => {
                const amt = harvestRev(h);
                const unit = h.unit || 'kg';
                return (
                  <tr key={h.id}>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--text3)' }}>{fmtDate(h.date)}</td>
                    <td>{fieldName(h.fieldId)}</td>
                    <td>{h.buyer || '—'}</td>
                    <td>{h.grade ? <span className="tag green">{h.grade}</span> : '—'}</td>
                    <td className="mono">{harvestQtyLabel(h)}</td>
                    <td><span className={`tag ${unit === 'kg' ? '' : unit === 'sack' ? 'gold' : 'green'}`}>{unit}</span></td>
                    <td className="mono">{unit === 'kg' ? (h.pricePerKg ? `GH₵ ${num(h.pricePerKg,2)}/kg` : '—') : (h.pricePerUnit ? `GH₵ ${num(h.pricePerUnit,2)}/${unit}` : '—')}</td>
                    <td className="mono gold">{ghc(amt)}</td>
                  </tr>
                );
              })}
              {visHarvests.length === 0 && <tr><td colSpan={7} className="empty">No harvests in this period.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'expenses' && (
        <>
          <div style={{ marginBottom: 12 }}>
            <button className="btn btn-green" onClick={onAddExpense}>+ Log Expense</button>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Date</th><th>Field</th><th>Description</th><th>Category</th><th>Amount</th><th></th></tr></thead>
              <tbody>
                {/* Spray records (from spray log) */}
                {[...visSprays].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((r) => (
                  <tr key={`spray-${r.id}`}>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--text3)' }}>{fmtDate(r.date)}</td>
                    <td>{fieldName(r.fieldId)}</td>
                    <td>{r.product || r.type || 'Spray'}</td>
                    <td><span className="tag gold">Spray</span></td>
                    <td className="mono rust">{r.cost ? ghc(r.cost) : '—'}</td>
                    <td style={{ color: 'var(--text3)', fontSize: 11 }}>spray log</td>
                  </tr>
                ))}
                {/* Manual crop expenses */}
                {[...visExp].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((e) => (
                  <tr key={e.id}>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--text3)' }}>{fmtDate(e.date)}</td>
                    <td>{fieldName(e.fieldId)}</td>
                    <td>{e.description}</td>
                    <td><span className="tag">{e.category}</span></td>
                    <td className="mono rust">{ghc(e.amount)}</td>
                    <td><button className="link-btn rust" onClick={() => onDeleteExpense(e.id)}>Delete</button></td>
                  </tr>
                ))}
                {visSprays.length === 0 && visExp.length === 0 && (
                  <tr><td colSpan={6} className="empty">No expenses in this period.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function AddCropExpenseForm({ fields, defaultField, onClose, onSave }) {
  const [f, setF] = useState({
    date: todayISO(),
    fieldId: defaultField || (fields[0] && fields[0].id) || '',
    description: '',
    category: 'Labour',
    amount: '',
    notes: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit(ev) {
    ev.preventDefault();
    if (!f.description || !f.amount || !f.fieldId) return;
    onSave({ id: newId(), ...f, amount: Number(f.amount) });
  }
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Log Crop Expense</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit}>
          <div className="form-grid">
            <Field label="Date"><input type="date" required value={f.date} onChange={set('date')} /></Field>
            <Field label="Field">
              <select value={f.fieldId} onChange={set('fieldId')}>
                {fields.map((fi) => <option key={fi.id} value={fi.id}>{fi.name}</option>)}
              </select>
            </Field>
            <Field label="Description"><input required value={f.description} onChange={set('description')} placeholder="e.g. Casual labour — weeding" /></Field>
            <Field label="Category">
              <select value={f.category} onChange={set('category')}>
                {CROP_EXP_CATS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Amount (GH₵)"><input required type="number" step="0.01" min="0" value={f.amount} onChange={set('amount')} placeholder="0.00" /></Field>
            <Field label="Notes (optional)"><input value={f.notes} onChange={set('notes')} placeholder="optional" /></Field>
          </div>
          <div className="modal-foot">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-green">Save Expense</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Input stock ───────────────────────────────────────────────────────────────

const INPUT_UNITS = ['ml', 'L', 'g', 'kg', 'sachets', 'bags'];
const INPUT_TYPES = ['Insecticide', 'Fungicide', 'Fertiliser', 'Foliar feed', 'Herbicide', 'Other'];

function InputsTab({ inputs, onAdd, onUpdate, onDelete }) {
  const low = inputs.filter((i) => i.reorderAt != null && Number(i.quantity) <= Number(i.reorderAt));
  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 18 }}>Agrochemical &amp; Input Stock</h3>
        <button className="btn btn-green" onClick={onAdd}>+ Add input</button>
      </div>

      {low.map((i) => (
        <div className="stale-banner" key={i.id} style={{ marginBottom: 10 }}>
          ⚠ <span><strong>{i.name}</strong> is low — {num(i.quantity, 1)} {i.unit} left (reorder at {num(i.reorderAt, 1)}). Restock before you need it mid-outbreak.</span>
        </div>
      ))}

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Input</th><th>Type</th><th>Active ingredient</th><th>In stock</th><th>Reorder at</th><th>Unit cost</th><th>Adjust</th><th></th></tr>
          </thead>
          <tbody>
            {inputs.map((i) => {
              const isLow = i.reorderAt != null && Number(i.quantity) <= Number(i.reorderAt);
              return (
                <tr key={i.id}>
                  <td>{i.name}</td>
                  <td>{i.type}</td>
                  <td>{i.activeIngredient || '—'}</td>
                  <td className="mono">
                    <span className={isLow ? 'tag rust' : 'tag green'}>{num(i.quantity, 1)} {i.unit}</span>
                  </td>
                  <td className="mono">{i.reorderAt != null ? `${num(i.reorderAt, 1)} ${i.unit}` : '—'}</td>
                  <td className="mono">{i.unitCost != null ? `GH₵ ${num(i.unitCost, 2)}` : '—'}</td>
                  <td>
                    <span style={{ display: 'flex', gap: 6 }}>
                      <button className="link-btn" onClick={() => onUpdate(i.id, { quantity: Math.max(0, Number(i.quantity) - 1) })}>−1</button>
                      <button className="link-btn" onClick={() => onUpdate(i.id, { quantity: Number(i.quantity) + 1 })}>+1</button>
                    </span>
                  </td>
                  <td><button className="link-btn rust" onClick={() => onDelete(i.id)}>Delete</button></td>
                </tr>
              );
            })}
            {inputs.length === 0 && <tr><td colSpan={8} className="empty">No inputs tracked yet — add your sprays and fertilisers with a reorder level so you never run dry mid-season.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="stat-foot">
        Set a reorder level a little above what one full spray round uses, so a warning gives you time
        to buy before the next application is due.
      </p>
    </>
  );
}

function InputForm({ onClose, onSave }) {
  const [f, setF] = useState({ name: '', type: 'Insecticide', activeIngredient: '', quantity: '', unit: 'L', reorderAt: '', unitCost: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit() {
    if (!f.name || f.quantity === '') return;
    onSave({
      id: newId(), name: f.name, type: f.type, activeIngredient: f.activeIngredient || null,
      quantity: Number(f.quantity), unit: f.unit,
      reorderAt: f.reorderAt === '' ? null : Number(f.reorderAt),
      unitCost: f.unitCost === '' ? null : Number(f.unitCost),
      notes: f.notes || null,
    });
  }
  return (
    <Modal title="Add input to stock" sub="Sprays, fertilisers and foliar feeds you keep on hand." onClose={onClose}>
      <div className="form-grid">
        <Field label="Name" span2><input value={f.name} onChange={set('name')} placeholder="e.g. Imida Super" /></Field>
        <Field label="Type">
          <select value={f.type} onChange={set('type')}>
            {INPUT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Active ingredient"><input value={f.activeIngredient} onChange={set('activeIngredient')} placeholder="e.g. Imidacloprid" /></Field>
        <Field label="Quantity in stock"><input type="number" step="0.1" value={f.quantity} onChange={set('quantity')} /></Field>
        <Field label="Unit">
          <select value={f.unit} onChange={set('unit')}>
            {INPUT_UNITS.map((u) => <option key={u}>{u}</option>)}
          </select>
        </Field>
        <Field label="Warn me at"><input type="number" step="0.1" value={f.reorderAt} onChange={set('reorderAt')} placeholder="reorder level" /></Field>
        <Field label="Unit cost (GH₵)"><input type="number" step="0.01" value={f.unitCost} onChange={set('unitCost')} /></Field>
        <Field label="Notes" span2><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-green" onClick={submit}>Save input</button>
      </div>
    </Modal>
  );
}

/* ============================================================= */
/* ==================== INSTALL PROMPT (PWA) =================== */
/* ============================================================= */

/**
 * Android/Chrome fire `beforeinstallprompt`, so we can show a real
 * install button. iOS Safari has no such event — there we show the
 * manual Share -> Add to Home Screen instruction instead.
 */
function InstallPrompt() {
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
function CloudSetupScreen({ onDone, onCancel }) {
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
const FARM_TABS = [
  { key: 'poultry', label: '🐔 Poultry', color: '#D4A537' },
  { key: 'pepper',  label: '🌶️ Pepper',  color: '#7A9A66' },
  { key: 'goat',    label: '🐐 Goats',   color: '#8fa8c8' },
];

function DailyTasksPanel({ tasks, pepperFields, onSave, onToggle, onDelete, onUpdate, onPush, onSendToSpray, onClose }) {
  const [viewDate, setViewDate] = useState(todayISO());
  const [activeFarm, setActiveFarm] = useState('poultry');
  const [newText, setNewText] = useState('');
  const [newPriority, setNewPriority] = useState('normal');
  const [newEndDate, setNewEndDate] = useState(''); // for multi-day tasks
  const [isMultiDay, setIsMultiDay] = useState(false);
  // Pepper-specific extra fields on the add form
  const [newFieldId, setNewFieldId] = useState('');
  const [newChemical, setNewChemical] = useState('');
  // Push-to-day state: { taskId, currentDate }
  const [pushState, setPushState] = useState(null); // null or { task, toDate }
  const inputRef = useRef(null);

  const PRIORITY_COLORS = { high: '#e05c5c', normal: '#D4A537', low: '#6abf6a' };
  const PRIORITY_LABELS = { high: '🔴 High', normal: '🟡 Normal', low: '🟢 Low' };

  const activeFarmObj = FARM_TABS.find((f) => f.key === activeFarm) || FARM_TABS[0];
  const isPepper = activeFarm === 'pepper';

  // Tasks for the current farm+date, sorted by priority then creation
  const dayTasks = tasks
    .filter((t) => t.date === viewDate && (t.farm || 'poultry') === activeFarm)
    .sort((a, b) => {
      const po = { high: 0, normal: 1, low: 2 };
      const pd = (po[a.priority] ?? 1) - (po[b.priority] ?? 1);
      return pd !== 0 ? pd : (a.createdAt || '').localeCompare(b.createdAt || '');
    });

  const total = dayTasks.length;
  const done = dayTasks.filter((t) => t.done).length;
  const allDone = total > 0 && done === total;

  // Per-farm pending badge counts for tab indicators
  const todayStr = todayISO();
  const farmBadge = (farmKey) => {
    const ft = tasks.filter((t) => t.date === todayStr && (t.farm || 'poultry') === farmKey);
    const pending = ft.filter((t) => !t.done).length;
    return pending;
  };

  function fieldName(fieldId) {
    const f = (pepperFields || []).find((f) => f.id === fieldId);
    return f ? (f.name || 'Field') : fieldId;
  }

  function addTask(e) {
    e.preventDefault();
    const text = newText.trim();
    if (!text) return;
    const task = {
      id: newId(),
      date: viewDate,
      farm: activeFarm,
      text,
      priority: newPriority,
      done: false,
      createdAt: new Date().toISOString(),
    };
    if (isMultiDay && newEndDate && newEndDate > viewDate) {
      task.endDate = newEndDate;
      task.multiDay = true;
    }
    if (isPepper) {
      if (newFieldId) task.fieldId = newFieldId;
      if (newChemical.trim()) task.chemical = newChemical.trim();
    }
    onSave(task);
    setNewText('');
    setIsMultiDay(false);
    setNewEndDate('');
    if (isPepper) { setNewFieldId(''); setNewChemical(''); }
    setTimeout(() => inputRef.current?.focus(), 30);
  }

  function shiftDay(delta) {
    const d = new Date(viewDate);
    d.setDate(d.getDate() + delta);
    setViewDate(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
  }

  function fmtDayLabel(iso) {
    const today = todayISO();
    const tomorrow = (() => { const d = new Date(today); d.setDate(d.getDate()+1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();
    const yesterday = (() => { const d = new Date(today); d.setDate(d.getDate()-1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();
    if (iso === today) return 'Today';
    if (iso === tomorrow) return 'Tomorrow';
    if (iso === yesterday) return 'Yesterday';
    return fmtDate(iso);
  }

  const modal = {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)',
    display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    zIndex: 1200, padding: '0 0 env(safe-area-inset-bottom,0)',
  };
  const sheet = {
    background: 'var(--bg2,#1e1e1e)', borderRadius: '18px 18px 0 0',
    width: '100%', maxWidth: 560, maxHeight: '90vh', display: 'flex',
    flexDirection: 'column', boxShadow: '0 -4px 40px rgba(0,0,0,0.6)',
    border: '1px solid rgba(212,165,55,0.2)',
  };

  return (
    <div style={modal} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={sheet}>

        {/* ── Header ── */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '16px 18px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
          <span style={{ fontSize: 20, marginRight: 8 }}>✅</span>
          <span style={{ fontWeight: 700, fontSize: 17, flex: 1, color: '#fff' }}>Daily Farm Tasks</span>
          <button onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>✕</button>
        </div>

        {/* ── Farm tabs ── */}
        <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
          {FARM_TABS.map((f) => {
            const badge = farmBadge(f.key);
            const isActive = activeFarm === f.key;
            return (
              <button key={f.key} onClick={() => { setActiveFarm(f.key); setNewText(''); setNewFieldId(''); setNewChemical(''); setIsMultiDay(false); setNewEndDate(''); }}
                style={{
                  flex: 1, padding: '10px 4px', border: 'none', cursor: 'pointer',
                  background: isActive ? 'rgba(255,255,255,0.05)' : 'transparent',
                  borderBottom: isActive ? `2px solid ${f.color}` : '2px solid transparent',
                  color: isActive ? f.color : '#666',
                  fontWeight: isActive ? 700 : 400, fontSize: 13,
                  position: 'relative', transition: 'all 0.15s',
                }}>
                {f.label}
                {badge > 0 && (
                  <span style={{
                    position: 'absolute', top: 5, right: '50%', transform: 'translateX(24px)',
                    background: f.color, color: '#000', borderRadius: '50%',
                    fontSize: 9, fontWeight: 700, width: 14, height: 14,
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  }}>{badge}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* ── Date navigator ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.15)', flexShrink: 0 }}>
          <button onClick={() => shiftDay(-1)}
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#ccc', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 15 }}>‹</button>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: viewDate === todayISO() ? activeFarmObj.color : '#fff' }}>
              {fmtDayLabel(viewDate)}
            </div>
            {viewDate !== todayISO() && (
              <div style={{ fontSize: 11, color: '#888' }}>{fmtDate(viewDate)}</div>
            )}
          </div>
          <button onClick={() => shiftDay(1)}
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#ccc', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 15 }}>›</button>
          {viewDate !== todayISO() && (
            <button onClick={() => setViewDate(todayISO())}
              style={{ background: `${activeFarmObj.color}22`, border: `1px solid ${activeFarmObj.color}55`, color: activeFarmObj.color, borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>
              Today
            </button>
          )}
        </div>

        {/* ── Progress bar ── */}
        {total > 0 && (
          <div style={{ padding: '8px 16px 0', flexShrink: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12, color: '#aaa' }}>
                {allDone ? '🎉 All done!' : `${done} of ${total} completed`}
              </span>
              <span style={{ fontSize: 12, color: allDone ? '#6abf6a' : activeFarmObj.color, fontWeight: 700 }}>
                {Math.round((done/total)*100)}%
              </span>
            </div>
            <div style={{ height: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 4, overflow: 'hidden', marginBottom: 8 }}>
              <div style={{
                height: '100%', borderRadius: 4,
                width: `${(done/total)*100}%`,
                background: allDone ? '#6abf6a' : `linear-gradient(90deg,${activeFarmObj.color},${activeFarmObj.color}cc)`,
                transition: 'width 0.3s ease',
              }} />
            </div>
          </div>
        )}

        {/* ── Task list ── */}
        <div style={{ overflowY: 'auto', flex: 1, padding: '10px 14px 12px' }}>
          {dayTasks.length === 0 && (
            <div style={{ textAlign: 'center', color: '#555', padding: '28px 0', fontSize: 14 }}>
              <div style={{ fontSize: 36, marginBottom: 8 }}>{activeFarmObj.label.split(' ')[0]}</div>
              <div style={{ color: '#666' }}>No {activeFarmObj.label.split(' ').slice(1).join(' ')} tasks for {fmtDayLabel(viewDate).toLowerCase()}.</div>
              <div style={{ fontSize: 12, color: '#444', marginTop: 4 }}>Add tasks below to plan your day.</div>
            </div>
          )}

          {dayTasks.map((t) => {
            const isPushing = pushState?.task?.id === t.id;
            // multi-day progress
            const mdStart = t.date;
            const mdEnd = t.endDate;
            const mdTotal = mdEnd ? Math.max(1, Math.round((new Date(mdEnd) - new Date(mdStart)) / 86400000) + 1) : null;
            const mdElapsed = mdEnd ? Math.max(0, Math.round((new Date(viewDate) - new Date(mdStart)) / 86400000) + 1) : null;
            const mdPct = mdTotal ? Math.min(100, Math.round((mdElapsed / mdTotal) * 100)) : null;

            return (
            <div key={t.id} style={{
              marginBottom: 6, borderRadius: 10,
              background: t.done ? 'rgba(106,191,106,0.06)' : 'rgba(255,255,255,0.04)',
              border: `1px solid ${t.done ? 'rgba(106,191,106,0.2)' : `rgba(${t.priority==='high'?'224,92,92':t.priority==='low'?'106,191,106':'212,165,55'},0.18)`}`,
              transition: 'all 0.2s', overflow: 'hidden',
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px' }}>
                {/* Checkbox */}
                <button
                  onClick={() => onToggle(t.id)}
                  style={{
                    width: 24, height: 24, flexShrink: 0, borderRadius: 6, cursor: 'pointer',
                    border: `2px solid ${t.done ? '#6abf6a' : PRIORITY_COLORS[t.priority] || activeFarmObj.color}`,
                    background: t.done ? '#6abf6a' : 'transparent',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 13, color: '#000', marginTop: 1,
                  }}
                >{t.done ? '✓' : ''}</button>

                {/* Text + badges */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 14, color: t.done ? '#666' : '#e8e8e8',
                    textDecoration: t.done ? 'line-through' : 'none',
                    lineHeight: 1.4, wordBreak: 'break-word',
                  }}>{t.text}</div>

                  {/* Multi-day span label */}
                  {t.multiDay && t.endDate && (
                    <div style={{ fontSize: 11, color: '#8fa8c8', marginTop: 3, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>📅 {fmtDate(t.date)} → {fmtDate(t.endDate)}</span>
                      <span style={{ color: '#555' }}>·</span>
                      <span>{mdTotal} day{mdTotal !== 1 ? 's' : ''}</span>
                      {mdPct !== null && !t.done && (
                        <span style={{ color: mdPct >= 100 ? '#6abf6a' : '#D4A537' }}>Day {Math.min(mdElapsed, mdTotal)}</span>
                      )}
                    </div>
                  )}

                  {/* Pushed-from note */}
                  {t.pushedFrom && (
                    <div style={{ fontSize: 10, color: '#8fa8c8', marginTop: 2 }}>
                      ↩ Pushed from {fmtDate(t.pushedFrom)}
                    </div>
                  )}

                  {/* Pepper meta */}
                  {t.farm === 'pepper' && (t.fieldId || t.chemical) && (
                    <div style={{ fontSize: 11, color: '#7A9A66', marginTop: 3, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {t.fieldId && <span>📍 {fieldName(t.fieldId)}</span>}
                      {t.chemical && <span>🧪 {t.chemical}</span>}
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                    {t.priority && t.priority !== 'normal' && (
                      <span style={{ fontSize: 10, color: PRIORITY_COLORS[t.priority], fontWeight: 700 }}>
                        {PRIORITY_LABELS[t.priority]}
                      </span>
                    )}
                    {t.sentToSpray && (
                      <span style={{ fontSize: 10, color: '#6abf6a', fontWeight: 700 }}>✓ Spray Log</span>
                    )}
                  </div>
                </div>

                {/* Action buttons */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0, alignItems: 'flex-end' }}>
                  {/* → Spray Log */}
                  {t.farm === 'pepper' && !t.sentToSpray && onSendToSpray && (
                    <button onClick={() => onSendToSpray(t)}
                      style={{ background: 'rgba(122,154,102,0.18)', border: '1px solid #7A9A6655', color: '#7A9A66',
                        borderRadius: 7, padding: '3px 7px', cursor: 'pointer', fontSize: 10, fontWeight: 700,
                        lineHeight: 1.4, whiteSpace: 'nowrap' }}>→ Spray</button>
                  )}
                  {/* Push to day */}
                  {!t.done && onPush && (
                    <button
                      onClick={() => setPushState(isPushing ? null : { task: t, toDate: addDaysISO(t.date, 1) })}
                      title="Push to another day"
                      style={{ background: isPushing ? 'rgba(143,168,200,0.2)' : 'rgba(255,255,255,0.06)',
                        border: `1px solid ${isPushing ? 'rgba(143,168,200,0.5)' : 'rgba(255,255,255,0.12)'}`,
                        color: isPushing ? '#8fa8c8' : '#888',
                        borderRadius: 7, padding: '3px 7px', cursor: 'pointer', fontSize: 10, fontWeight: 700,
                        lineHeight: 1.4, whiteSpace: 'nowrap' }}>
                      {isPushing ? '✕ Cancel' : '📅 Push'}
                    </button>
                  )}
                  {/* Delete */}
                  <button onClick={() => onDelete(t.id)}
                    style={{ background: 'none', border: 'none', color: '#444', cursor: 'pointer', fontSize: 15, padding: '0 2px', lineHeight: 1 }}
                    title="Remove task">🗑</button>
                </div>
              </div>

              {/* Multi-day progress bar */}
              {t.multiDay && t.endDate && mdTotal && !t.done && (
                <div style={{ padding: '0 12px 8px' }}>
                  <div style={{ height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${Math.min(100, mdPct)}%`, background: '#8fa8c8', borderRadius: 3, transition: 'width 0.3s' }} />
                  </div>
                </div>
              )}

              {/* Push-to-day picker (inline, expands below card) */}
              {isPushing && (
                <div style={{ padding: '0 12px 12px', borderTop: '1px solid rgba(143,168,200,0.15)' }}>
                  <div style={{ fontSize: 11, color: '#8fa8c8', marginBottom: 6, marginTop: 8, fontWeight: 600 }}>
                    📅 Move this task to:
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    {/* Quick day shortcuts */}
                    {[
                      { label: 'Tomorrow', date: addDaysISO(todayISO(), 1) },
                      { label: 'In 2 days', date: addDaysISO(todayISO(), 2) },
                      { label: 'Next week', date: addDaysISO(todayISO(), 7) },
                    ].map(({ label, date }) => (
                      <button key={label}
                        onClick={() => setPushState((ps) => ({ ...ps, toDate: date }))}
                        style={{
                          background: pushState.toDate === date ? 'rgba(143,168,200,0.25)' : 'rgba(255,255,255,0.06)',
                          border: `1px solid ${pushState.toDate === date ? 'rgba(143,168,200,0.6)' : 'rgba(255,255,255,0.12)'}`,
                          color: pushState.toDate === date ? '#8fa8c8' : '#888',
                          borderRadius: 7, padding: '4px 9px', cursor: 'pointer', fontSize: 11, fontWeight: 700,
                        }}>{label}</button>
                    ))}
                    <input type="date" value={pushState.toDate}
                      min={addDaysISO(todayISO(), 1)}
                      onChange={(e) => setPushState((ps) => ({ ...ps, toDate: e.target.value }))}
                      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
                        color: '#fff', borderRadius: 7, padding: '4px 8px', fontSize: 12, outline: 'none' }} />
                    <button
                      onClick={() => {
                        if (pushState.toDate) {
                          onPush(pushState.task, pushState.toDate);
                          setPushState(null);
                          // navigate to the target date so user sees it land
                          setViewDate(pushState.toDate);
                        }
                      }}
                      disabled={!pushState.toDate}
                      style={{ background: 'rgba(143,168,200,0.2)', border: '1px solid rgba(143,168,200,0.5)',
                        color: '#8fa8c8', borderRadius: 7, padding: '4px 12px', cursor: 'pointer',
                        fontSize: 12, fontWeight: 700 }}>
                      ✓ Move
                    </button>
                  </div>
                </div>
              )}
            </div>
            );
          })}
        </div>

        {/* ── Add task form ── */}
        <form onSubmit={addTask} style={{ padding: '10px 14px 16px', borderTop: '1px solid rgba(255,255,255,0.08)', background: 'rgba(0,0,0,0.2)', flexShrink: 0 }}>
          <div style={{ fontSize: 11, color: activeFarmObj.color, fontWeight: 600, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {activeFarmObj.label} — {fmtDayLabel(viewDate)}
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
            {['high','normal','low'].map((p) => (
              <button key={p} type="button" onClick={() => setNewPriority(p)}
                style={{
                  flex: 1, padding: '5px 4px', borderRadius: 7, cursor: 'pointer', fontSize: 11, fontWeight: 700,
                  border: `1px solid ${newPriority === p ? PRIORITY_COLORS[p] : 'rgba(255,255,255,0.1)'}`,
                  background: newPriority === p ? `${PRIORITY_COLORS[p]}22` : 'transparent',
                  color: newPriority === p ? PRIORITY_COLORS[p] : '#666',
                }}
              >{PRIORITY_LABELS[p]}</button>
            ))}
          </div>
          {/* Multi-day toggle */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
            <button type="button"
              onClick={() => { setIsMultiDay(!isMultiDay); setNewEndDate(''); }}
              style={{
                padding: '5px 10px', borderRadius: 7, cursor: 'pointer', fontSize: 11, fontWeight: 700,
                border: `1px solid ${isMultiDay ? 'rgba(143,168,200,0.6)' : 'rgba(255,255,255,0.1)'}`,
                background: isMultiDay ? 'rgba(143,168,200,0.18)' : 'transparent',
                color: isMultiDay ? '#8fa8c8' : '#555', whiteSpace: 'nowrap',
              }}>
              📅 {isMultiDay ? 'Multi-day ✓' : 'Multi-day'}
            </button>
            {isMultiDay && (
              <>
                <span style={{ fontSize: 11, color: '#666' }}>ends</span>
                <input type="date" value={newEndDate}
                  min={addDaysISO(viewDate, 1)}
                  onChange={(e) => setNewEndDate(e.target.value)}
                  style={{
                    flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(143,168,200,0.4)',
                    color: newEndDate ? '#8fa8c8' : '#666', borderRadius: 7, padding: '5px 8px',
                    fontSize: 12, outline: 'none',
                  }} />
                {newEndDate && (
                  <span style={{ fontSize: 10, color: '#8fa8c8', whiteSpace: 'nowrap' }}>
                    {Math.round((new Date(newEndDate) - new Date(viewDate)) / 86400000) + 1}d
                  </span>
                )}
              </>
            )}
          </div>

          {/* Pepper-only: field selector + chemical input */}
          {isPepper && (
            <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
              <select
                value={newFieldId}
                onChange={(e) => setNewFieldId(e.target.value)}
                style={{
                  flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid #7A9A6644',
                  color: newFieldId ? '#fff' : '#666', borderRadius: 8, padding: '7px 10px', fontSize: 13, outline: 'none',
                }}>
                <option value="">📍 Field (optional)</option>
                {(pepperFields || []).map((f, i) => (
                  <option key={f.id} value={f.id}>{f.name || `Field ${i + 1}`}</option>
                ))}
              </select>
              <input
                value={newChemical}
                onChange={(e) => setNewChemical(e.target.value)}
                placeholder="🧪 Chemical (optional)"
                style={{
                  flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid #7A9A6644',
                  color: '#fff', borderRadius: 8, padding: '7px 10px', fontSize: 13, outline: 'none',
                }}
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              ref={inputRef}
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder={`Add a task for ${activeFarmObj.label.split(' ').slice(1).join(' ')}…`}
              style={{
                flex: 1, background: 'rgba(255,255,255,0.06)', border: `1px solid ${activeFarmObj.color}44`,
                color: '#fff', borderRadius: 8, padding: '8px 12px', fontSize: 14, outline: 'none',
              }}
            />
            <button type="submit" disabled={!newText.trim()}
              style={{
                background: newText.trim() ? activeFarmObj.color : 'rgba(255,255,255,0.07)',
                border: 'none', color: newText.trim() ? '#000' : '#555',
                borderRadius: 8, padding: '8px 14px', fontWeight: 700, cursor: newText.trim() ? 'pointer' : 'default',
                fontSize: 14, flexShrink: 0,
              }}
            >+ Add</button>
          </div>
        </form>

      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   WeeklySummaryPanel — one-tap farm week-in-review report
   Covers poultry eggs + feed, pepper sprays, tasks, petty costs.
   Shareable text ready for YouTube / WhatsApp.
   ═══════════════════════════════════════════════════════════════ */
function WeeklySummaryPanel({ data, onClose }) {
  const today = todayISO();

  // Week selector — default to current week (Mon–Sun)
  const getWeekStart = (iso) => {
    const d = new Date(iso);
    const day = d.getDay(); // 0=Sun
    const diff = day === 0 ? -6 : 1 - day; // shift to Monday
    d.setDate(d.getDate() + diff);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };
  const addDays = (iso, n) => {
    const d = new Date(iso); d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };

  const [weekStart, setWeekStart] = useState(() => getWeekStart(today));
  const weekEnd = addDays(weekStart, 6);
  const inW = (d) => d >= weekStart && d <= weekEnd;

  function shiftWeek(n) {
    setWeekStart((ws) => addDays(ws, n * 7));
  }

  function fmtWeekLabel() {
    const s = new Date(weekStart + 'T00:00:00');
    const e = new Date(weekEnd + 'T00:00:00');
    const mo = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    if (s.getMonth() === e.getMonth()) return `${s.getDate()}–${e.getDate()} ${s.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`;
    return `${mo(s)} – ${mo(e)} ${e.getFullYear()}`;
  }

  const isCurrentWeek = weekStart === getWeekStart(today);

  // ── Poultry ──
  const dailyLog = [];
  (data.flocks || []).forEach((fl) => {
    (fl.dailyLog || []).forEach((r) => { if (inW(r.date || '')) dailyLog.push(r); });
  });
  const eggsCollected = dailyLog.reduce((s, r) => s + (Number(r.eggs) || 0), 0);
  const eggDays = dailyLog.filter((r) => (Number(r.eggs) || 0) > 0).length;
  const feedPurchases = (data.feed || []).filter((r) => inW(r.date || ''));
  const feedKg = feedPurchases.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  const feedCost = feedPurchases.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const medCost = (data.meds || []).filter((r) => inW(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const poultryRevenue = (data.sales || []).filter((r) => inW(r.date || '')).reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const poultryPettyCost = (data.pettyCosts || []).filter((c) => inW(c.date || '') && c.farm === 'poultry').reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // ── Pepper ──
  const pepperSprays = (data.pepper?.sprays || []).filter((r) => inW(r.date || ''));
  const pepperHarvests = (data.pepper?.harvests || []).filter((h) => inW(h.date || ''));
  const pepperHarvestKg = pepperHarvests.reduce((s, h) => s + (Number(h.weightKg) || 0), 0);
  const pepperRevenue = pepperHarvests.reduce((s, h) => s + harvestRev(h), 0);
  const pepperSprayCost = pepperSprays.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const pepperExpenses = (data.expenses || []).filter((e) => e.scope === 'pepper' && inW(e.date || '')).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const pepperPettyCost = (data.pettyCosts || []).filter((c) => inW(c.date || '') && (c.farm === 'pepper' || (c.farm || '').startsWith('pepper__'))).reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // ── Goats ──
  const goatSales = ((data.goats?.sales) || []).filter((r) => inW(r.date || ''));
  const goatRevenue = goatSales.reduce((s, r) => s + (Number(r.price) || 0), 0);
  const goatHealth = ((data.goats?.health) || []).filter((r) => inW(r.date || ''));
  const goatPettyCost = (data.pettyCosts || []).filter((c) => inW(c.date || '') && c.farm === 'goat').reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // ── Tasks ──
  const weekTasks = (data.dailyTasks || []).filter((t) => inW(t.date || ''));
  const tasksDone = weekTasks.filter((t) => t.done).length;
  const tasksTotal = weekTasks.length;
  const tasksByFarm = {
    poultry: weekTasks.filter((t) => (t.farm || 'poultry') === 'poultry'),
    pepper: weekTasks.filter((t) => t.farm === 'pepper'),
    goat: weekTasks.filter((t) => t.farm === 'goat'),
  };

  // ── Total petty costs ──
  const totalPettyCost = (data.pettyCosts || []).filter((c) => inW(c.date || '')).reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // ── Totals ──
  const totalRevenue = poultryRevenue + pepperRevenue + goatRevenue;
  const totalCosts = feedCost + medCost + pepperSprayCost + pepperExpenses + goatPettyCost + totalPettyCost;

  const gh = (n) => `GH₵ ${Number(n).toFixed(2)}`;
  const num = (n, d = 0) => Number(n).toLocaleString('en-GH', { minimumFractionDigits: d, maximumFractionDigits: d });

  // ── Shareable text generator ──
  function buildShareText() {
    const lines = [
      `📊 AI Farms — Week in Review`,
      `📅 ${fmtWeekLabel()}`,
      ``,
      `🐔 POULTRY`,
      `  🥚 Eggs collected: ${num(eggsCollected)} eggs (${eggDays} day${eggDays !== 1 ? 's' : ''} recorded)`,
      feedKg > 0 ? `  🌾 Feed purchased: ${num(feedKg, 1)} kg — ${gh(feedCost)}` : null,
      medCost > 0 ? `  💊 Meds: ${gh(medCost)}` : null,
      poultryRevenue > 0 ? `  💰 Sales: ${gh(poultryRevenue)}` : null,
      ``,
      `🌶️ PEPPER`,
      pepperSprays.length > 0 ? `  🧪 Sprays done: ${pepperSprays.length}` : `  🧪 No sprays this week`,
      pepperHarvestKg > 0 ? `  🧺 Harvest: ${num(pepperHarvestKg, 1)} kg — ${gh(pepperRevenue)}` : null,
      ``,
      `✅ TASKS`,
      `  ${tasksDone} of ${tasksTotal} tasks completed`,
      tasksTotal > 0 ? `  🐔 Poultry: ${tasksByFarm.poultry.filter(t=>t.done).length}/${tasksByFarm.poultry.length}  🌶️ Pepper: ${tasksByFarm.pepper.filter(t=>t.done).length}/${tasksByFarm.pepper.length}  🐐 Goats: ${tasksByFarm.goat.filter(t=>t.done).length}/${tasksByFarm.goat.length}` : null,
      ``,
      totalPettyCost > 0 ? `🧾 Running costs: ${gh(totalPettyCost)}` : null,
      totalRevenue > 0 ? `💵 Total revenue: ${gh(totalRevenue)}` : null,
      ``,
      `#AIFarms #GhanaFarming #FarmLife`,
    ].filter((l) => l !== null);
    return lines.join('\n');
  }

  const [copied, setCopied] = useState(false);
  function copyText() {
    const txt = buildShareText();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(txt).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
    } else {
      const ta = document.createElement('textarea');
      ta.value = txt; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    }
  }

  const SectionHead = ({ emoji, label, color }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 18, marginBottom: 8 }}>
      <span style={{ fontSize: 18 }}>{emoji}</span>
      <span style={{ fontWeight: 700, fontSize: 14, color: color || '#fff', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</span>
      <div style={{ flex: 1, height: 1, background: `${color || '#444'}44`, marginLeft: 6 }} />
    </div>
  );

  const Row = ({ icon, label, value, sub, tone }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
      {icon && <span style={{ fontSize: 15, width: 22, textAlign: 'center', flexShrink: 0 }}>{icon}</span>}
      <span style={{ flex: 1, fontSize: 13, color: '#ccc' }}>{label}</span>
      <div style={{ textAlign: 'right' }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: tone === 'gold' ? '#D4A537' : tone === 'green' ? '#6abf6a' : tone === 'rust' ? '#e05c5c' : '#fff' }}>{value}</span>
        {sub && <div style={{ fontSize: 11, color: '#666' }}>{sub}</div>}
      </div>
    </div>
  );

  const modal = {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
    display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    zIndex: 1200, padding: '0 0 env(safe-area-inset-bottom,0)',
  };
  const sheet = {
    background: '#1a1a1a', borderRadius: '18px 18px 0 0',
    width: '100%', maxWidth: 580, maxHeight: '92vh',
    display: 'flex', flexDirection: 'column',
    boxShadow: '0 -4px 40px rgba(0,0,0,0.7)',
    border: '1px solid rgba(212,165,55,0.2)',
  };

  return (
    <div style={modal} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={sheet}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '16px 18px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
          <span style={{ fontSize: 20, marginRight: 8 }}>📊</span>
          <span style={{ fontWeight: 700, fontSize: 17, flex: 1, color: '#fff' }}>Week in Review</span>
          <button onClick={copyText} style={{
            background: copied ? 'rgba(106,191,106,0.2)' : 'rgba(212,165,55,0.15)',
            border: `1px solid ${copied ? '#6abf6a55' : '#D4A53755'}`,
            color: copied ? '#6abf6a' : '#D4A537',
            borderRadius: 8, padding: '5px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 700, marginRight: 10,
          }}>{copied ? '✓ Copied!' : '📋 Copy'}</button>
          <button onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>✕</button>
        </div>

        {/* Week navigator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', background: 'rgba(0,0,0,0.2)', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
          <button onClick={() => shiftWeek(-1)}
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#ccc', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 15 }}>‹</button>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: isCurrentWeek ? '#D4A537' : '#fff' }}>{fmtWeekLabel()}</div>
            {!isCurrentWeek && (
              <div style={{ fontSize: 11, color: '#555' }}>Mon – Sun</div>
            )}
          </div>
          <button onClick={() => shiftWeek(1)} disabled={isCurrentWeek}
            style={{ background: isCurrentWeek ? 'transparent' : 'rgba(255,255,255,0.07)', border: `1px solid ${isCurrentWeek ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.12)'}`, color: isCurrentWeek ? '#333' : '#ccc', borderRadius: 8, padding: '5px 10px', cursor: isCurrentWeek ? 'default' : 'pointer', fontSize: 15 }}>›</button>
          {!isCurrentWeek && (
            <button onClick={() => setWeekStart(getWeekStart(today))}
              style={{ background: 'rgba(212,165,55,0.15)', border: '1px solid #D4A53755', color: '#D4A537', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>This week</button>
          )}
        </div>

        {/* Body */}
        <div style={{ overflowY: 'auto', flex: 1, padding: '4px 18px 20px' }}>

          {/* ── Poultry ── */}
          <SectionHead emoji="🐔" label="Poultry" color="#D4A537" />
          <Row icon="🥚" label="Eggs collected" value={`${num(eggsCollected)} eggs`} sub={eggDays > 0 ? `${eggDays} day${eggDays !== 1 ? 's' : ''} of data` : 'no data'} tone="gold" />
          <Row icon="🌾" label="Feed purchased" value={feedKg > 0 ? `${num(feedKg, 1)} kg` : '—'} sub={feedKg > 0 ? gh(feedCost) : null} />
          {medCost > 0 && <Row icon="💊" label="Medications" value={gh(medCost)} tone="rust" />}
          {poultryRevenue > 0 && <Row icon="💰" label="Sales revenue" value={gh(poultryRevenue)} tone="green" />}
          {poultryPettyCost > 0 && <Row icon="🧾" label="Running costs" value={gh(poultryPettyCost)} />}

          {/* ── Pepper ── */}
          <SectionHead emoji="🌶️" label="Pepper" color="#7A9A66" />
          <Row icon="🧪" label="Sprays done" value={pepperSprays.length > 0 ? `${pepperSprays.length} spray${pepperSprays.length !== 1 ? 's' : ''}` : 'None'} sub={pepperSprayCost > 0 ? gh(pepperSprayCost) : null} tone={pepperSprays.length > 0 ? 'green' : null} />
          {pepperHarvestKg > 0
            ? <Row icon="🧺" label="Harvest" value={`${num(pepperHarvestKg, 1)} kg`} sub={gh(pepperRevenue)} tone="green" />
            : <Row icon="🧺" label="Harvest" value="None this week" />}
          {(pepperExpenses + pepperPettyCost) > 0 && <Row icon="🧾" label="Running costs" value={gh(pepperExpenses + pepperPettyCost)} />}

          {/* ── Goats ── */}
          <SectionHead emoji="🐐" label="Goats" color="#8fa8c8" />
          {goatHealth.length > 0
            ? <Row icon="🩺" label="Health events" value={`${goatHealth.length} logged`} />
            : <Row icon="🩺" label="Health events" value="None" />}
          {goatSales.length > 0
            ? <Row icon="💰" label="Sales" value={gh(goatRevenue)} sub={`${goatSales.length} animal${goatSales.length !== 1 ? 's' : ''}`} tone="green" />
            : <Row icon="💰" label="Sales" value="None this week" />}
          {goatPettyCost > 0 && <Row icon="🧾" label="Running costs" value={gh(goatPettyCost)} />}

          {/* ── Tasks ── */}
          <SectionHead emoji="✅" label="Tasks" color="#ccc" />
          {tasksTotal === 0
            ? <Row icon="📋" label="No tasks logged this week" value="" />
            : <>
                <Row icon="📋" label="Tasks completed" value={`${tasksDone} / ${tasksTotal}`}
                  sub={tasksTotal > 0 ? `${Math.round((tasksDone/tasksTotal)*100)}% done` : null}
                  tone={tasksDone === tasksTotal && tasksTotal > 0 ? 'green' : 'gold'} />
                <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                  {[
                    { key: 'poultry', emoji: '🐔', color: '#D4A537' },
                    { key: 'pepper',  emoji: '🌶️', color: '#7A9A66' },
                    { key: 'goat',    emoji: '🐐', color: '#8fa8c8' },
                  ].map(({ key, emoji, color }) => {
                    const ft = tasksByFarm[key];
                    const fd = ft.filter((t) => t.done).length;
                    return (
                      <div key={key} style={{ flex: 1, background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '8px 10px', textAlign: 'center', border: `1px solid ${color}22` }}>
                        <div style={{ fontSize: 16 }}>{emoji}</div>
                        <div style={{ fontSize: 13, fontWeight: 700, color }}>{fd}/{ft.length}</div>
                        <div style={{ fontSize: 10, color: '#666' }}>done</div>
                      </div>
                    );
                  })}
                </div>
              </>
          }

          {/* ── Summary totals ── */}
          <SectionHead emoji="💵" label="Week Totals" color="#D4A537" />
          {totalRevenue > 0 && <Row icon="💵" label="Total revenue" value={gh(totalRevenue)} tone="green" />}
          {totalCosts > 0 && <Row icon="📤" label="Total costs tracked" value={gh(totalCosts)} tone="rust" />}
          {(totalRevenue > 0 || totalCosts > 0) && (
            <div style={{ marginTop: 10, padding: '10px 14px', background: (totalRevenue - totalCosts) >= 0 ? 'rgba(106,191,106,0.08)' : 'rgba(224,92,92,0.08)', borderRadius: 10, border: `1px solid ${(totalRevenue - totalCosts) >= 0 ? 'rgba(106,191,106,0.25)' : 'rgba(224,92,92,0.25)'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: '#aaa' }}>Net this week</span>
              <span style={{ fontSize: 16, fontWeight: 700, color: (totalRevenue - totalCosts) >= 0 ? '#6abf6a' : '#e05c5c' }}>
                {(totalRevenue - totalCosts) >= 0 ? '+' : ''}{gh(totalRevenue - totalCosts)}
              </span>
            </div>
          )}

          {/* Share hint */}
          <div style={{ marginTop: 18, padding: '10px 14px', background: 'rgba(212,165,55,0.07)', borderRadius: 10, border: '1px solid rgba(212,165,55,0.15)' }}>
            <div style={{ fontSize: 12, color: '#888' }}>Tap <strong style={{ color: '#D4A537' }}>📋 Copy</strong> to get a ready-made summary for your YouTube / WhatsApp.</div>
          </div>

        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PettyCostPanel — quick running / petty costs per farm section
   ─ Poultry and Goats are single buckets
   ─ Pepper is broken into individual fields — new fields auto-appear
   ─ pepperFields prop: array of { id, name } from data.pepper.fields
   ═══════════════════════════════════════════════════════════════ */
function PettyCostPanel({ costs, fuelExpenses, pepperFields, onAdd, onDelete, onClose }) {
  // Build the dynamic FARMS list:
  // 🐔 Poultry | one entry per pepper field | 🐐 Goats
  const pepperEntries = (pepperFields || []).map((f, i) => ({
    key: `pepper__${f.id}`,
    label: `🌶️ ${f.name || `Field ${i + 1}`}`,
    color: '#7A9A66',
    isField: true,
    fieldId: f.id,
  }));
  const noPepperFields = pepperEntries.length === 0;
  const FARMS = [
    { key: 'poultry', label: '🐔 Poultry', color: '#D4A537' },
    ...(noPepperFields
      ? [{ key: 'pepper', label: '🌶️ Pepper', color: '#7A9A66' }]  // fallback if no fields yet
      : pepperEntries),
    { key: 'goat', label: '🐐 Goats', color: '#8fa8c8' },
  ];

  const [farm, setFarm] = useState('poultry');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [filterFarm, setFilterFarm] = useState('all');
  const inputRef = useRef(null);

  // If selected farm no longer exists (e.g. field deleted), reset to poultry
  const farmObj = FARMS.find((f) => f.key === farm) || FARMS[0];
  const safeFarm = farmObj.key;

  function handleAdd() {
    const amt = parseFloat(amount);
    if (!desc.trim() || isNaN(amt) || amt <= 0) return;
    onAdd({ farm: safeFarm, desc: desc.trim(), amount: amt, date });
    setDesc('');
    setAmount('');
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  // For filter: "all pepper fields" grouping
  const isPepperKey = (key) => key === 'pepper' || key.startsWith('pepper__');

  // Map fuel scope → panel farm key
  function fuelScopeToFarm(scope) {
    if (scope === 'poultry') return 'poultry';
    if (scope === 'pepper')  return noPepperFields ? 'pepper' : 'pepper'; // stays 'pepper' (matches isPepperKey)
    if (scope === 'goats')   return 'goat';
    return 'general'; // 'general' = whole-farm fuel
  }

  // Build normalised fuel rows for display (read-only)
  const fuelRows = (fuelExpenses || []).map((e) => ({
    id: e.id,
    farm: fuelScopeToFarm(e.scope),
    desc: `${e.fuelType || 'Fuel'} — ${e.equipment || ''}`.trim().replace(/—\s*$/, '').trim(),
    amount: Number(e.amount) || 0,
    date: e.date,
    _isFuel: true,   // flag: read-only, no delete, fuel badge
    liters: e.liters,
  }));

  // Merged list for totals (manual costs + fuel rows)
  const allCosts = [...(costs || []), ...fuelRows];

  const visible = allCosts
    .filter((c) => {
      if (filterFarm === 'all') return true;
      if (filterFarm === 'pepper_group') return isPepperKey(c.farm);
      if (filterFarm === 'general') return c.farm === 'general';
      return c.farm === filterFarm;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalAll    = allCosts.reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const pepperTotal = allCosts.filter((c) => isPepperKey(c.farm)).reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // Summary tiles: Poultry, Pepper (combined), Goats, Total
  const summaryTiles = [
    { key: 'poultry', label: '🐔 Poultry', color: '#D4A537',
      total: allCosts.filter((c) => c.farm === 'poultry').reduce((s, c) => s + (Number(c.amount) || 0), 0) },
    { key: 'pepper_group', label: '🌶️ Pepper', color: '#7A9A66', total: pepperTotal },
    { key: 'goat', label: '🐐 Goats', color: '#8fa8c8',
      total: allCosts.filter((c) => c.farm === 'goat').reduce((s, c) => s + (Number(c.amount) || 0), 0) },
    { key: 'all', label: '📊 Total', color: '#ccc', total: totalAll },
  ];

  // Resolve display label for a cost row (handles both old 'pepper' key and new 'pepper__fieldId')
  function costFarmLabel(c) {
    if (c.farm === 'general') return { label: '🏚️ General', color: '#aaa' };
    const f = FARMS.find((x) => x.key === c.farm);
    if (f) return { label: f.label, color: f.color };
    if (isPepperKey(c.farm)) return { label: '🌶️ Pepper', color: '#7A9A66' };
    return { label: c.farm, color: '#888' };
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1200,
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{
        background: '#1e1e1e', borderRadius: '16px 16px 0 0', width: '100%', maxWidth: 680,
        maxHeight: '92vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        boxShadow: '0 -8px 32px rgba(0,0,0,0.6)',
      }}>
        {/* Header */}
        <div style={{ padding: '16px 20px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#D4A537' }}>🧾 Running Costs</h2>
            <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', lineHeight: 1, padding: '2px 6px' }}>×</button>
          </div>
          <div style={{ fontSize: 12, color: '#777' }}>Petty / day-to-day expenses · Pepper costs are per field</div>
        </div>

        {/* Summary tiles */}
        <div style={{ display: 'flex', gap: 8, padding: '12px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0, overflowX: 'auto' }}>
          {summaryTiles.map((t) => (
            <div key={t.key} style={{
              flex: '1 1 110px', minWidth: 100, background: 'rgba(255,255,255,0.04)',
              border: `1px solid ${t.color}33`, borderRadius: 8, padding: '8px 12px', cursor: 'pointer',
              outline: filterFarm === t.key ? `1px solid ${t.color}88` : 'none',
            }} onClick={() => setFilterFarm(filterFarm === t.key ? 'all' : t.key)}>
              <div style={{ fontSize: 11, color: '#777', marginBottom: 2 }}>{t.label}</div>
              <div style={{ fontWeight: 700, fontSize: 15, color: t.color }}>GH₵ {num(t.total, 2)}</div>
            </div>
          ))}
        </div>

        {/* Scrollable body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>

          {/* Quick-add form */}
          <div style={{ background: 'rgba(212,165,55,0.07)', border: '1px solid rgba(212,165,55,0.2)', borderRadius: 10, padding: '14px 16px', marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#D4A537', marginBottom: 10 }}>+ Add expense</div>

            {/* Section picker — wrapping pill buttons */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
              {FARMS.map((f) => (
                <button key={f.key} onClick={() => setFarm(f.key)} style={{
                  padding: '5px 12px', borderRadius: 20,
                  border: `1px solid ${farm === f.key ? f.color : 'rgba(255,255,255,0.12)'}`,
                  background: farm === f.key ? `${f.color}22` : 'rgba(255,255,255,0.04)',
                  color: farm === f.key ? f.color : '#888', fontSize: 12, cursor: 'pointer',
                  fontWeight: farm === f.key ? 600 : 400,
                }}>{f.label}</button>
              ))}
            </div>

            {/* Date */}
            <div style={{ marginBottom: 10 }}>
              <label style={{ fontSize: 11, color: '#888', display: 'block', marginBottom: 4 }}>Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
                style={{ width: '100%', background: '#2a2a2a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 7, padding: '7px 10px', color: '#fff', fontSize: 13, boxSizing: 'border-box' }} />
            </div>

            {/* Description + Amount */}
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, color: '#888', display: 'block', marginBottom: 4 }}>What was bought / reason</label>
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="e.g. bought rope, fuel for pump…"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
                  style={{ width: '100%', background: '#2a2a2a', border: `1px solid ${farmObj.color}44`, borderRadius: 7, padding: '7px 10px', color: '#fff', fontSize: 13, boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ width: 120 }}>
                <label style={{ fontSize: 11, color: '#888', display: 'block', marginBottom: 4 }}>GH₵ Amount</label>
                <input
                  type="number" min="0" step="0.01" placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
                  style={{ width: '100%', background: '#2a2a2a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 7, padding: '7px 10px', color: '#fff', fontSize: 13, boxSizing: 'border-box' }}
                />
              </div>
              <button
                onClick={handleAdd}
                disabled={!desc.trim() || !(parseFloat(amount) > 0)}
                style={{
                  padding: '8px 18px', borderRadius: 7, border: 'none',
                  background: (!desc.trim() || !(parseFloat(amount) > 0)) ? '#333' : farmObj.color,
                  color: (!desc.trim() || !(parseFloat(amount) > 0)) ? '#555' : '#000',
                  fontWeight: 700, fontSize: 13, cursor: (!desc.trim() || !(parseFloat(amount) > 0)) ? 'default' : 'pointer',
                  whiteSpace: 'nowrap', height: 36,
                }}
              >Add</button>
            </div>
          </div>

          {/* Per-pepper-field breakdown (shown when any pepper costs exist) */}
          {pepperEntries.length > 1 && pepperTotal > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: '#7A9A66', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>🌶️ Pepper — by field</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {pepperEntries.map((f) => {
                  const fieldTotal = allCosts.filter((c) => c.farm === f.key).reduce((s, c) => s + (Number(c.amount) || 0), 0);
                  return (
                    <div key={f.key} style={{
                      background: 'rgba(122,154,102,0.08)', border: '1px solid rgba(122,154,102,0.2)',
                      borderRadius: 7, padding: '6px 12px', minWidth: 120,
                    }}>
                      <div style={{ fontSize: 11, color: '#7A9A66', marginBottom: 2 }}>{f.label}</div>
                      <div style={{ fontWeight: 700, color: '#a8c87a', fontSize: 14 }}>GH₵ {num(fieldTotal, 2)}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Fuel note — shown when fuel rows are present */}
          {fuelRows.length > 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              background: 'rgba(212,165,55,0.06)', border: '1px solid rgba(212,165,55,0.18)',
              borderRadius: 8, padding: '8px 12px', marginBottom: 14, fontSize: 12, color: '#aaa',
            }}>
              <span style={{ fontSize: 16 }}>⛽</span>
              <span>
                <strong style={{ color: '#D4A537' }}>{fuelRows.length} fuel {fuelRows.length === 1 ? 'entry' : 'entries'}</strong>
                {' '}pulled automatically from Fuel Tracker · GH₵ {num(fuelRows.reduce((s, r) => s + r.amount, 0), 2)} total
              </span>
            </div>
          )}

          {/* Cost list */}
          {visible.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#555', padding: '28px 0', fontSize: 14 }}>
              No expenses logged yet. Use the form above to add your first entry.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {visible.map((c) => {
                const { label, color } = costFarmLabel(c);
                return (
                  <div key={c.id} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    background: c._isFuel ? 'rgba(212,165,55,0.04)' : 'rgba(255,255,255,0.03)',
                    border: c._isFuel ? '1px solid rgba(212,165,55,0.18)' : '1px solid rgba(255,255,255,0.07)',
                    borderRadius: 8, padding: '9px 12px',
                  }}>
                    {/* Farm badge */}
                    <div style={{
                      fontSize: 10, fontWeight: 600, color,
                      background: `${color}18`, border: `1px solid ${color}33`,
                      borderRadius: 4, padding: '2px 6px', whiteSpace: 'nowrap', flexShrink: 0,
                    }}>{label}</div>
                    {/* Fuel badge */}
                    {c._isFuel && (
                      <div style={{
                        fontSize: 10, fontWeight: 600, color: '#D4A537',
                        background: 'rgba(212,165,55,0.12)', border: '1px solid rgba(212,165,55,0.3)',
                        borderRadius: 4, padding: '2px 6px', whiteSpace: 'nowrap', flexShrink: 0,
                      }}>⛽ Fuel</div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, color: c._isFuel ? '#c9a84c' : '#ddd', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.desc}
                        {c._isFuel && c.liters ? <span style={{ color: '#888', marginLeft: 6 }}>({c.liters}L)</span> : null}
                      </div>
                      <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>
                        {fmtDate(c.date)}
                        {c._isFuel && <span style={{ marginLeft: 6, color: '#555' }}>· from Fuel Tracker</span>}
                      </div>
                    </div>
                    <div style={{ fontWeight: 700, color: '#e07070', fontSize: 14, flexShrink: 0 }}>
                      − GH₵ {num(Number(c.amount), 2)}
                    </div>
                    {c._isFuel ? (
                      <div style={{ width: 28, flexShrink: 0 }} title="Edit in Fuel Tracker tab" />
                    ) : (
                      <button onClick={() => onDelete(c.id)} style={{
                        background: 'none', border: 'none', color: '#555', fontSize: 16, cursor: 'pointer', padding: '2px 4px', flexShrink: 0,
                      }} title="Delete">🗑</button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function BuyerPhonebook({ buyers, onSave, onDelete, onClose }) {
  const [editing, setEditing] = useState(null); // null | {} | existing buyer
  const CATS = ['Poultry', 'Pepper', 'Eggs', 'Goats', 'Other'];

  function blank() {
    return { id: newId(), name: '', phone: '', category: 'Poultry', notes: '' };
  }

  function submit(e) {
    e.preventDefault();
    if (!editing.name.trim()) return;
    onSave({ ...editing, name: editing.name.trim(), phone: editing.phone.trim() });
    setEditing(null);
  }

  const modal = {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
    display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    zIndex: 1200, padding: '0 0 env(safe-area-inset-bottom,0)',
  };
  const sheet = {
    background: 'var(--bg2,#1e1e1e)', borderRadius: '18px 18px 0 0',
    width: '100%', maxWidth: 520, maxHeight: '85vh', display: 'flex',
    flexDirection: 'column', boxShadow: '0 -4px 40px rgba(0,0,0,0.6)',
    border: '1px solid rgba(212,165,55,0.2)',
  };

  return (
    <div style={modal} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={sheet}>
        {/* header */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '16px 18px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <span style={{ fontSize: 20, marginRight: 8 }}>📒</span>
          <span style={{ fontWeight: 700, fontSize: 17, flex: 1, color: '#fff' }}>Buyer Phonebook</span>
          {!editing && (
            <button onClick={() => setEditing(blank())}
              style={{ background: 'var(--gold,#D4A537)', border: 'none', color: '#000', borderRadius: 8, padding: '6px 14px', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>
              + Add
            </button>
          )}
          <button onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', marginLeft: 10, lineHeight: 1 }}>✕</button>
        </div>

        <div style={{ overflowY: 'auto', flex: 1, padding: '12px 16px 20px' }}>
          {/* Add / Edit form */}
          {editing && (
            <form onSubmit={submit} style={{ background: 'rgba(212,165,55,0.06)', border: '1px solid rgba(212,165,55,0.2)', borderRadius: 12, padding: 14, marginBottom: 14 }}>
              <p style={{ margin: '0 0 10px', fontWeight: 700, color: '#D4A537', fontSize: 13 }}>
                {editing.id && buyers.find((b) => b.id === editing.id) ? 'Edit Buyer' : 'New Buyer'}
              </p>
              <div className="field">
                <label>Name *</label>
                <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Buyer's name" />
              </div>
              <div className="field">
                <label>Phone</label>
                <input value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} placeholder="0244 000 000" type="tel" />
              </div>
              <div className="field">
                <label>Buys</label>
                <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                  {CATS.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Notes</label>
                <input value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} placeholder="e.g. Prefers live birds, pays cash" />
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="submit" className="btn btn-gold" style={{ flex: 1 }}>Save</button>
                <button type="button" className="btn" onClick={() => setEditing(null)} style={{ flex: 1 }}>Cancel</button>
              </div>
            </form>
          )}

          {/* Buyer list */}
          {buyers.length === 0 && !editing ? (
            <p style={{ color: '#666', textAlign: 'center', padding: '32px 0', fontSize: 14 }}>
              No buyers saved yet. Tap + Add to record your first buyer.
            </p>
          ) : (
            buyers.map((b) => (
              <div key={b.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'rgba(212,165,55,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>👤</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: 700, color: '#fff', fontSize: 14 }}>{b.name}</p>
                  {b.phone && (
                    <a href={`tel:${b.phone}`} style={{ color: '#D4A537', fontSize: 12, textDecoration: 'none' }}>{b.phone}</a>
                  )}
                  <p style={{ margin: '2px 0 0', color: '#888', fontSize: 12 }}>
                    {b.category}{b.notes ? ` · ${b.notes}` : ''}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {b.phone && (
                    <a href={`https://wa.me/${b.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"
                      style={{ background: '#25D366', color: '#fff', border: 'none', borderRadius: 7, padding: '5px 9px', fontSize: 14, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>💬</a>
                  )}
                  <button onClick={() => setEditing({ ...b })}
                    style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#ccc', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', fontSize: 13 }}>✏️</button>
                  <button onClick={() => onDelete(b.id)}
                    style={{ background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', color: '#f87171', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', fontSize: 13 }}>🗑</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================= */
/* =================== DRUG / VACCINE STOCK ==================== */
/* ============================================================= */
function DrugStockPanel({ items, onSave, onAdjust, onDelete, onClose }) {
  const [editing, setEditing] = useState(null);
  const [adjusting, setAdjusting] = useState(null); // { item, delta:'', note:'' }

  function blankItem() {
    return { id: newId(), name: '', category: 'Vaccine', quantityOnHand: '', unit: 'doses', reorderLevel: 5, expiryDate: '', notes: '', adjustments: [] };
  }

  function submitItem(e) {
    e.preventDefault();
    if (!editing.name.trim()) return;
    onSave({ ...editing, quantityOnHand: Number(editing.quantityOnHand) || 0, reorderLevel: Number(editing.reorderLevel) || 5 });
    setEditing(null);
  }

  function submitAdjust(e) {
    e.preventDefault();
    const delta = Number(adjusting.delta);
    if (!delta) return;
    onAdjust(adjusting.item.id, delta, adjusting.note);
    setAdjusting(null);
  }

  function expiryColor(date) {
    if (!date) return '#666';
    const days = Math.ceil((new Date(date) - new Date()) / 86400000);
    if (days < 0) return '#f87171';
    if (days <= 30) return '#fbbf24';
    return '#4ade80';
  }

  const CATS = ['Vaccine', 'Antibiotic', 'Vitamin', 'Dewormer', 'Disinfectant', 'Other'];
  const UNITS = ['doses', 'ml', 'tablets', 'g', 'kg', 'sachets', 'bottles'];

  const modal = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 1200 };
  const sheet = { background: 'var(--bg2,#1e1e1e)', borderRadius: '18px 18px 0 0', width: '100%', maxWidth: 520, maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 -4px 40px rgba(0,0,0,0.6)', border: '1px solid rgba(212,165,55,0.2)' };

  return (
    <div style={modal} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={sheet}>
        <div style={{ display: 'flex', alignItems: 'center', padding: '16px 18px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <span style={{ fontSize: 20, marginRight: 8 }}>💊</span>
          <span style={{ fontWeight: 700, fontSize: 17, flex: 1, color: '#fff' }}>Medicine & Vaccine Stock</span>
          {!editing && !adjusting && (
            <button onClick={() => setEditing(blankItem())}
              style={{ background: 'var(--gold,#D4A537)', border: 'none', color: '#000', borderRadius: 8, padding: '6px 14px', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>+ Add</button>
          )}
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', marginLeft: 10 }}>✕</button>
        </div>

        <div style={{ overflowY: 'auto', flex: 1, padding: '12px 16px 20px' }}>
          {/* Adjust form */}
          {adjusting && (
            <form onSubmit={submitAdjust} style={{ background: 'rgba(212,165,55,0.06)', border: '1px solid rgba(212,165,55,0.25)', borderRadius: 12, padding: 14, marginBottom: 14 }}>
              <p style={{ margin: '0 0 8px', fontWeight: 700, color: '#D4A537', fontSize: 13 }}>Adjust: {adjusting.item.name}</p>
              <p style={{ margin: '0 0 10px', color: '#aaa', fontSize: 12 }}>Current: {adjusting.item.quantityOnHand} {adjusting.item.unit}</p>
              <div className="field">
                <label>Amount (+ to add, - to use)</label>
                <input required type="number" value={adjusting.delta}
                  onChange={(e) => setAdjusting({ ...adjusting, delta: e.target.value })}
                  placeholder="e.g. -10 or +50" />
              </div>
              <div className="field">
                <label>Note</label>
                <input value={adjusting.note} onChange={(e) => setAdjusting({ ...adjusting, note: e.target.value })}
                  placeholder="e.g. Vaccinated batch A" />
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="submit" className="btn btn-gold" style={{ flex: 1 }}>Apply</button>
                <button type="button" className="btn" onClick={() => setAdjusting(null)} style={{ flex: 1 }}>Cancel</button>
              </div>
            </form>
          )}

          {/* Add/Edit form */}
          {editing && (
            <form onSubmit={submitItem} style={{ background: 'rgba(212,165,55,0.06)', border: '1px solid rgba(212,165,55,0.25)', borderRadius: 12, padding: 14, marginBottom: 14 }}>
              <p style={{ margin: '0 0 10px', fontWeight: 700, color: '#D4A537', fontSize: 13 }}>
                {items.find((x) => x.id === editing.id) ? 'Edit Item' : 'New Item'}
              </p>
              <div className="field"><label>Name *</label><input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Newcastle Vaccine" /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="field">
                  <label>Category</label>
                  <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                    {CATS.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Unit</label>
                  <select value={editing.unit} onChange={(e) => setEditing({ ...editing, unit: e.target.value })}>
                    {UNITS.map((u) => <option key={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="field"><label>Qty on hand</label><input type="number" min="0" value={editing.quantityOnHand} onChange={(e) => setEditing({ ...editing, quantityOnHand: e.target.value })} /></div>
                <div className="field"><label>Reorder at</label><input type="number" min="0" value={editing.reorderLevel} onChange={(e) => setEditing({ ...editing, reorderLevel: e.target.value })} /></div>
              </div>
              <div className="field"><label>Expiry date</label><input type="date" value={editing.expiryDate} onChange={(e) => setEditing({ ...editing, expiryDate: e.target.value })} /></div>
              <div className="field"><label>Notes</label><input value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} placeholder="Storage instructions, supplier…" /></div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="submit" className="btn btn-gold" style={{ flex: 1 }}>Save</button>
                <button type="button" className="btn" onClick={() => setEditing(null)} style={{ flex: 1 }}>Cancel</button>
              </div>
            </form>
          )}

          {/* Stock list */}
          {items.length === 0 && !editing ? (
            <p style={{ color: '#666', textAlign: 'center', padding: '32px 0', fontSize: 14 }}>No medicines or vaccines tracked yet.</p>
          ) : (
            items.map((item) => {
              const low = Number(item.quantityOnHand) <= Number(item.reorderLevel);
              const expired = item.expiryDate && new Date(item.expiryDate) < new Date();
              return (
                <div key={item.id} style={{ padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, color: '#fff', fontSize: 14 }}>{item.name}</span>
                        <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.08)', color: '#aaa', borderRadius: 4, padding: '1px 6px' }}>{item.category}</span>
                        {low && <span style={{ fontSize: 11, background: 'rgba(251,191,36,0.15)', color: '#fbbf24', borderRadius: 4, padding: '1px 6px' }}>⚠ Low stock</span>}
                        {expired && <span style={{ fontSize: 11, background: 'rgba(248,113,113,0.15)', color: '#f87171', borderRadius: 4, padding: '1px 6px' }}>Expired</span>}
                      </div>
                      <p style={{ margin: '3px 0 0', color: '#D4A537', fontWeight: 700, fontSize: 16 }}>
                        {num(item.quantityOnHand)} <span style={{ fontSize: 12, color: '#888', fontWeight: 400 }}>{item.unit}</span>
                      </p>
                      {item.expiryDate && (
                        <p style={{ margin: '2px 0 0', fontSize: 12, color: expiryColor(item.expiryDate) }}>
                          Expires: {fmtDate(item.expiryDate)}
                        </p>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button onClick={() => setAdjusting({ item, delta: '', note: '' })}
                        style={{ background: 'rgba(74,222,128,0.12)', border: '1px solid rgba(74,222,128,0.25)', color: '#4ade80', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', fontSize: 13 }}>±</button>
                      <button onClick={() => setEditing({ ...item })}
                        style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#ccc', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', fontSize: 13 }}>✏️</button>
                      <button onClick={() => onDelete(item.id)}
                        style={{ background: 'rgba(220,38,38,0.12)', border: '1px solid rgba(220,38,38,0.25)', color: '#f87171', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', fontSize: 13 }}>🗑</button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================= */
/* ═══════════════════════════════════════════════════════════════
   ProfitGoalTracker  —  per-farm × per-period profit targets
   ─ Period toggle: Month | Quarter | Year
   ─ Per-farm cards: Poultry / Pepper / Goats
   ─ Combined card at top aggregates all farms
   ─ Costs include feed, meds, spray, purchases + petty costs
   ─ Goals stored as { id, farm, period, target, notes }
   ═══════════════════════════════════════════════════════════════ */
function RevenueGoalTracker({ goals, data, onSave, onDelete, onClose }) {
  const now = new Date();

  // ── Period helpers ────────────────────────────────────────────
  const PERIODS = [
    { key: 'month',   label: 'Month' },
    { key: 'quarter', label: 'Quarter' },
    { key: 'year',    label: 'Year' },
  ];
  const [period, setPeriod] = useState('month');
  const [editingFarm, setEditingFarm] = useState(null); // 'poultry'|'pepper'|'goat'|'combined'
  const [editingPeriod, setEditingPeriod] = useState('month');
  const [editTarget, setEditTarget] = useState('');
  const [editNotes, setEditNotes] = useState('');

  function periodRange(p) {
    const y = now.getFullYear();
    const m = now.getMonth(); // 0-based
    const q = Math.floor(m / 3); // 0-based quarter
    if (p === 'month') {
      const start = new Date(y, m, 1).toISOString().slice(0, 10);
      const end   = new Date(y, m + 1, 0).toISOString().slice(0, 10);
      return { start, end };
    }
    if (p === 'quarter') {
      const start = new Date(y, q * 3, 1).toISOString().slice(0, 10);
      const end   = new Date(y, q * 3 + 3, 0).toISOString().slice(0, 10);
      return { start, end };
    }
    // year
    return { start: `${y}-01-01`, end: `${y}-12-31` };
  }

  function periodLabel(p) {
    const y = now.getFullYear();
    const m = now.getMonth();
    const q = Math.floor(m / 3) + 1;
    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    if (p === 'month') return `${monthNames[m]} ${y}`;
    if (p === 'quarter') return `Q${q} ${y}`;
    return `${y}`;
  }

  const inRange = (date, p) => {
    const { start, end } = periodRange(p);
    return date >= start && date <= end;
  };

  // ── Petty cost helper ─────────────────────────────────────────
  // pettyCosts use keys: 'poultry', 'goat', 'pepper__<fieldId>'
  const pettyCostForFarm = (farmKey, p) => {
    const { start, end } = periodRange(p);
    return (data.pettyCosts || [])
      .filter((c) => {
        const d = c.date || '';
        if (d < start || d > end) return false;
        if (farmKey === 'poultry') return c.farm === 'poultry';
        if (farmKey === 'goat')    return c.farm === 'goat';
        if (farmKey === 'pepper')  return c.farm === 'pepper' || (c.farm || '').startsWith('pepper__');
        return false;
      })
      .reduce((s, c) => s + (Number(c.amount) || 0), 0);
  };

  // ── Actual figures per farm ───────────────────────────────────
  function poultryFigures(p) {
    const { start, end } = periodRange(p);
    const inP = (d) => d >= start && d <= end;
    const revenue = (data.sales || []).filter((s) => inP(s.date || '')).reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const feedCost = (data.feed || []).filter((r) => inP(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const medCost  = (data.meds || []).filter((r) => inP(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const litterCost = (data.litter || []).filter((r) => inP(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const expCost  = (data.expenses || []).filter((e) => e.scope === 'poultry' && inP(e.date || '')).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const pettyCost = pettyCostForFarm('poultry', p);
    const cost = feedCost + medCost + litterCost + expCost + pettyCost;
    return { revenue, cost, profit: revenue - cost, feedCost, medCost, pettyCost };
  }

  function pepperFigures(p) {
    const { start, end } = periodRange(p);
    const inP = (d) => d >= start && d <= end;
    const pp = data.pepper || {};
    const revenue = (pp.harvests || []).filter((h) => inP(h.date || '')).reduce((s, h) => s + harvestRev(h), 0);
    const sprayCost = (pp.sprays || []).filter((r) => inP(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const expCost   = (data.expenses || []).filter((e) => e.scope === 'pepper' && inP(e.date || '')).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const pettyCost = pettyCostForFarm('pepper', p);
    const cost = sprayCost + expCost + pettyCost;
    return { revenue, cost, profit: revenue - cost, sprayCost, pettyCost };
  }

  function goatFigures(p) {
    const { start, end } = periodRange(p);
    const inP = (d) => d >= start && d <= end;
    const g = data.goats || {};
    const revenue = (g.sales || []).filter((s) => inP(s.date || '')).reduce((s, r) => s + (Number(r.price) || 0), 0);
    const healthCost = (g.health || []).filter((r) => inP(r.date || '')).reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const purchaseCost = (g.animals || []).filter((a) => a.source === 'Purchased' && inP(a.dateIn || '')).reduce((s, a) => s + (Number(a.cost) || 0), 0);
    const expCost   = (data.expenses || []).filter((e) => e.scope === 'goats' && inP(e.date || '')).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const pettyCost = pettyCostForFarm('goat', p);
    const cost = healthCost + purchaseCost + expCost + pettyCost;
    return { revenue, cost, profit: revenue - cost, healthCost, purchaseCost, pettyCost };
  }

  // ── Goals lookup helpers ──────────────────────────────────────
  function getGoal(farm, p) {
    return (goals || []).find((g) => g.farm === farm && g.period === p) || null;
  }
  function goalTarget(farm, p) {
    return getGoal(farm, p)?.target || 0;
  }

  // ── Progress helpers ──────────────────────────────────────────
  function pct(profit, target) {
    if (!target) return null;
    return Math.min(150, Math.round((profit / target) * 100));
  }
  function barColor(p) {
    if (p === null) return '#444';
    if (p >= 100) return '#4ade80';
    if (p >= 60)  return '#D4A537';
    return '#f87171';
  }

  // ── Save / delete ─────────────────────────────────────────────
  function saveGoal(farm, p) {
    const amt = parseFloat(editTarget);
    if (isNaN(amt) || amt < 0) return;
    const existing = getGoal(farm, p);
    onSave({
      id: existing?.id || newId(),
      farm, period: p,
      target: amt,
      notes: editNotes.trim(),
    });
    setEditingFarm(null);
  }

  function openEdit(farm, p) {
    const g = getGoal(farm, p);
    setEditingFarm(farm);
    setEditingPeriod(p);
    setEditTarget(g?.target != null ? String(g.target) : '');
    setEditNotes(g?.notes || '');
  }

  // ── Farm config ───────────────────────────────────────────────
  const FARMS = [
    { key: 'poultry', label: '🐔 Poultry', color: '#D4A537', getFigs: poultryFigures },
    { key: 'pepper',  label: '🌶️ Pepper',  color: '#7A9A66', getFigs: pepperFigures },
    { key: 'goat',    label: '🐐 Goats',   color: '#8fa8c8', getFigs: goatFigures },
  ];

  // Current period figures for all farms
  const figures = {};
  FARMS.forEach((f) => { figures[f.key] = f.getFigs(period); });
  const combinedRevenue = FARMS.reduce((s, f) => s + figures[f.key].revenue, 0);
  const combinedCost    = FARMS.reduce((s, f) => s + figures[f.key].cost, 0);
  const combinedProfit  = combinedRevenue - combinedCost;
  const combinedTarget  = goalTarget('combined', period);
  const combinedPct     = pct(combinedProfit, combinedTarget);

  // ── Sub-component: progress bar ───────────────────────────────
  function ProgressBar({ profit, target, color }) {
    const p = pct(profit, target);
    const c = barColor(p);
    return (
      <div>
        <div style={{ background: 'rgba(255,255,255,0.07)', borderRadius: 6, height: 7, overflow: 'hidden', marginBottom: 4 }}>
          <div style={{ width: `${Math.max(0, Math.min(100, p ?? 0))}%`, height: '100%', background: c, borderRadius: 6, transition: 'width 0.4s' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
          <span style={{ color: c }}>{p !== null ? `${p}% of target` : 'No target set'}</span>
          {target > 0 && <span style={{ color: '#777' }}>GH₵ {num(profit, 2)} / {num(target, 2)}</span>}
        </div>
      </div>
    );
  }

  // ── Edit modal ────────────────────────────────────────────────
  function EditModal() {
    if (!editingFarm) return null;
    const farmObj = editingFarm === 'combined' ? { label: '🎯 Combined', color: '#D4A537' } : FARMS.find((f) => f.key === editingFarm);
    const existing = getGoal(editingFarm, editingPeriod);
    return (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 1300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
        onClick={(e) => { if (e.target === e.currentTarget) setEditingFarm(null); }}>
        <div style={{ background: '#222', borderRadius: 14, padding: 20, width: '100%', maxWidth: 360, border: `1px solid ${farmObj?.color || '#D4A537'}44` }}>
          <div style={{ fontWeight: 700, color: farmObj?.color || '#D4A537', fontSize: 15, marginBottom: 4 }}>
            {farmObj?.label} — {PERIODS.find((p) => p.key === editingPeriod)?.label} Target
          </div>
          <div style={{ fontSize: 12, color: '#666', marginBottom: 14 }}>{periodLabel(editingPeriod)}</div>

          <div className="field" style={{ marginBottom: 10 }}>
            <label>Profit target (GH₵)</label>
            <input type="number" min="0" step="0.01" placeholder="e.g. 5000"
              value={editTarget} onChange={(e) => setEditTarget(e.target.value)}
              autoFocus
              style={{ width: '100%', background: '#2a2a2a', border: `1px solid ${farmObj?.color || '#D4A537'}44`, borderRadius: 7, padding: '8px 10px', color: '#fff', fontSize: 14, boxSizing: 'border-box' }}
            />
          </div>
          <div className="field" style={{ marginBottom: 16 }}>
            <label>Notes (optional)</label>
            <input type="text" placeholder="e.g. After feed deductions"
              value={editNotes} onChange={(e) => setEditNotes(e.target.value)}
              style={{ width: '100%', background: '#2a2a2a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 7, padding: '8px 10px', color: '#fff', fontSize: 13, boxSizing: 'border-box' }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => saveGoal(editingFarm, editingPeriod)}
              disabled={!(parseFloat(editTarget) >= 0)}
              style={{ flex: 1, padding: '9px 0', borderRadius: 8, border: 'none', background: farmObj?.color || '#D4A537', color: '#000', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
              Save target
            </button>
            {existing && (
              <button onClick={() => { onDelete(existing.id); setEditingFarm(null); }}
                style={{ padding: '9px 14px', borderRadius: 8, border: '1px solid rgba(220,38,38,0.3)', background: 'rgba(220,38,38,0.1)', color: '#f87171', fontSize: 13, cursor: 'pointer' }}>
                Remove
              </button>
            )}
            <button onClick={() => setEditingFarm(null)}
              style={{ padding: '9px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', color: '#aaa', fontSize: 13, cursor: 'pointer' }}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <EditModal />
      <div style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1200,
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div style={{
          background: '#1e1e1e', borderRadius: '16px 16px 0 0', width: '100%', maxWidth: 680,
          maxHeight: '93vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
          boxShadow: '0 -8px 32px rgba(0,0,0,0.6)',
        }}>
          {/* ── Header ── */}
          <div style={{ padding: '16px 20px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#D4A537' }}>🎯 Profit Goals</h2>
              <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 22, cursor: 'pointer', padding: '2px 6px' }}>×</button>
            </div>
            <div style={{ fontSize: 12, color: '#777', marginTop: 2 }}>
              Revenue − costs (feed · meds · spray · running expenses)
            </div>
          </div>

          {/* ── Period toggle ── */}
          <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
            {PERIODS.map((p) => (
              <button key={p.key} onClick={() => setPeriod(p.key)} style={{
                flex: 1, padding: '10px 4px', border: 'none', cursor: 'pointer',
                background: period === p.key ? 'rgba(212,165,55,0.1)' : 'transparent',
                borderBottom: period === p.key ? '2px solid #D4A537' : '2px solid transparent',
                color: period === p.key ? '#D4A537' : '#666',
                fontWeight: period === p.key ? 700 : 400, fontSize: 13,
              }}>
                {p.label}
                <span style={{ display: 'block', fontSize: 10, color: period === p.key ? '#D4A537aa' : '#444', fontWeight: 400, marginTop: 1 }}>
                  {periodLabel(p.key)}
                </span>
              </button>
            ))}
          </div>

          {/* ── Scrollable body ── */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 24px' }}>

            {/* ── Combined card ── */}
            <div style={{
              background: 'rgba(212,165,55,0.07)', border: '1px solid rgba(212,165,55,0.25)',
              borderRadius: 12, padding: '14px 16px', marginBottom: 14,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div>
                  <div style={{ fontWeight: 700, color: '#D4A537', fontSize: 15 }}>🎯 All Farms Combined</div>
                  <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>{periodLabel(period)}</div>
                </div>
                <button onClick={() => openEdit('combined', period)} style={{
                  background: 'rgba(212,165,55,0.15)', border: '1px solid rgba(212,165,55,0.3)',
                  color: '#D4A537', borderRadius: 7, padding: '5px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 600,
                }}>
                  {combinedTarget > 0 ? '✏️ Edit target' : '+ Set target'}
                </button>
              </div>

              {/* 3-column stat row */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
                {[
                  { label: 'Revenue', value: combinedRevenue, color: '#4ade80' },
                  { label: 'Total Costs', value: combinedCost, color: '#f87171' },
                  { label: 'Profit', value: combinedProfit, color: combinedProfit >= 0 ? '#4ade80' : '#f87171' },
                ].map((s) => (
                  <div key={s.label} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '8px 10px', textAlign: 'center' }}>
                    <div style={{ fontSize: 10, color: '#777', marginBottom: 3 }}>{s.label}</div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: s.color }}>GH₵ {num(s.value, 2)}</div>
                  </div>
                ))}
              </div>

              <ProgressBar profit={combinedProfit} target={combinedTarget} />
              {combinedTarget > 0 && (
                <div style={{ fontSize: 11, color: '#666', marginTop: 6 }}>
                  Target: GH₵ {num(combinedTarget, 2)} · Remaining: GH₵ {num(Math.max(0, combinedTarget - combinedProfit), 2)}
                </div>
              )}
            </div>

            {/* ── Per-farm cards ── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {FARMS.map((farm) => {
                const figs = figures[farm.key];
                const target = goalTarget(farm.key, period);
                const p = pct(figs.profit, target);
                return (
                  <div key={farm.key} style={{
                    background: 'rgba(255,255,255,0.03)', border: `1px solid ${farm.color}22`,
                    borderRadius: 12, padding: '14px 16px',
                    borderLeft: `3px solid ${farm.color}`,
                  }}>
                    {/* Farm header */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                      <div>
                        <div style={{ fontWeight: 700, color: farm.color, fontSize: 14 }}>{farm.label}</div>
                        <div style={{ fontSize: 11, color: '#555', marginTop: 1 }}>{periodLabel(period)}</div>
                      </div>
                      <button onClick={() => openEdit(farm.key, period)} style={{
                        background: `${farm.color}18`, border: `1px solid ${farm.color}33`,
                        color: farm.color, borderRadius: 7, padding: '5px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 600,
                      }}>
                        {target > 0 ? '✏️ Edit' : '+ Target'}
                      </button>
                    </div>

                    {/* Stat row */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 10 }}>
                      {[
                        { label: 'Revenue', value: figs.revenue, color: '#4ade80' },
                        { label: 'Costs', value: figs.cost, color: '#f87171' },
                        { label: 'Profit', value: figs.profit, color: figs.profit >= 0 ? '#4ade80' : '#f87171' },
                      ].map((s) => (
                        <div key={s.label} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 7, padding: '7px 8px', textAlign: 'center' }}>
                          <div style={{ fontSize: 10, color: '#666', marginBottom: 2 }}>{s.label}</div>
                          <div style={{ fontWeight: 700, fontSize: 13, color: s.color }}>GH₵ {num(s.value, 2)}</div>
                        </div>
                      ))}
                    </div>

                    {/* Cost breakdown (collapsible via hover — just show inline small) */}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                      {farm.key === 'poultry' && [
                        { label: 'Feed', val: figs.feedCost },
                        { label: 'Meds', val: figs.medCost },
                        { label: 'Running', val: figs.pettyCost },
                      ].filter((x) => x.val > 0).map((x) => (
                        <span key={x.label} style={{ fontSize: 10, color: '#888', background: 'rgba(255,255,255,0.05)', borderRadius: 4, padding: '2px 7px' }}>
                          {x.label}: GH₵ {num(x.val, 2)}
                        </span>
                      ))}
                      {farm.key === 'pepper' && [
                        { label: 'Spray', val: figs.sprayCost },
                        { label: 'Running', val: figs.pettyCost },
                      ].filter((x) => x.val > 0).map((x) => (
                        <span key={x.label} style={{ fontSize: 10, color: '#888', background: 'rgba(255,255,255,0.05)', borderRadius: 4, padding: '2px 7px' }}>
                          {x.label}: GH₵ {num(x.val, 2)}
                        </span>
                      ))}
                      {farm.key === 'goat' && [
                        { label: 'Purchases', val: figs.purchaseCost },
                        { label: 'Health', val: figs.healthCost },
                        { label: 'Running', val: figs.pettyCost },
                      ].filter((x) => x.val > 0).map((x) => (
                        <span key={x.label} style={{ fontSize: 10, color: '#888', background: 'rgba(255,255,255,0.05)', borderRadius: 4, padding: '2px 7px' }}>
                          {x.label}: GH₵ {num(x.val, 2)}
                        </span>
                      ))}
                    </div>

                    {/* Progress bar */}
                    <ProgressBar profit={figs.profit} target={target} />

                    {/* Notes */}
                    {getGoal(farm.key, period)?.notes && (
                      <div style={{ fontSize: 11, color: '#666', marginTop: 6 }}>📝 {getGoal(farm.key, period).notes}</div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* ── All-period targets summary ── */}
            <div style={{ marginTop: 20, padding: '14px 16px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12 }}>
              <div style={{ fontSize: 12, color: '#777', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>All targets at a glance</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                <div style={{ fontSize: 10, color: '#555', padding: '4px 6px', fontWeight: 700 }}></div>
                {PERIODS.map((p) => <div key={p.key} style={{ fontSize: 10, color: '#D4A537', padding: '4px 6px', fontWeight: 700, textAlign: 'center' }}>{p.label}</div>)}
              </div>
              {[{ key: 'combined', label: '🎯 Combined' }, ...FARMS.map((f) => ({ key: f.key, label: f.label }))].map((row, i) => (
                <div key={row.key} style={{
                  display: 'grid', gridTemplateColumns: '1fr repeat(3, 1fr)',
                  background: i % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'transparent',
                  borderRadius: 6,
                }}>
                  <div style={{ fontSize: 12, color: '#aaa', padding: '6px 6px', fontWeight: 600 }}>{row.label}</div>
                  {PERIODS.map((p) => {
                    const t = goalTarget(row.key, p.key);
                    return (
                      <div key={p.key} onClick={() => openEdit(row.key, p.key)}
                        style={{ fontSize: 11, color: t > 0 ? '#D4A537' : '#444', padding: '6px 4px', textAlign: 'center', cursor: 'pointer', borderRadius: 4 }}
                        title={`Edit ${row.label} ${p.label} target`}>
                        {t > 0 ? `GH₵ ${num(t, 0)}` : '—'}
                      </div>
                    );
                  })}
                </div>
              ))}
              <div style={{ fontSize: 10, color: '#555', marginTop: 8 }}>Tap any cell to set or edit that target.</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ============================================================= */
/* ================ EXPENSE TEMPLATES VIEW ==================== */
/* ============================================================= */
function ExpenseTemplatesView({ templates, onSave, onDelete, onApply }) {
  const [editing, setEditing] = useState(null);
  const CATS = ['Feed', 'Medicine', 'Fuel', 'Labour', 'Utilities', 'Maintenance', 'Supplies', 'Other'];
  const SCOPES = ['whole farm', 'poultry', 'pepper', 'goats'];

  function blank() {
    return { id: newId(), name: '', category: 'Feed', description: '', amount: '', scope: 'whole farm', notes: '' };
  }

  function submit(e) {
    e.preventDefault();
    if (!editing.name.trim() || !editing.amount) return;
    onSave({ ...editing, amount: Number(editing.amount) });
    setEditing(null);
  }

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div>
          <p className="section-title" style={{ margin: 0 }}>Quick Expense Templates</p>
          <p className="stat-foot" style={{ margin: '4px 0 0' }}>Save recurring expenses so you can log them in one tap — no need to re-enter the details each time.</p>
        </div>
        {!editing && (
          <button className="btn btn-gold" onClick={() => setEditing(blank())} style={{ flexShrink: 0 }}>+ Template</button>
        )}
      </div>

      {editing && (
        <form onSubmit={submit} className="panel" style={{ padding: 16, marginBottom: 18 }}>
          <p style={{ margin: '0 0 12px', fontWeight: 700, color: '#D4A537', fontSize: 14 }}>
            {templates.find((t) => t.id === editing.id) ? 'Edit Template' : 'New Template'}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field" style={{ gridColumn: '1/-1' }}>
              <label>Template name *</label>
              <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Weekly feed top-up" />
            </div>
            <div className="field">
              <label>Category</label>
              <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                {CATS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Charge to</label>
              <select value={editing.scope} onChange={(e) => setEditing({ ...editing, scope: e.target.value })}>
                {SCOPES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="field" style={{ gridColumn: '1/-1' }}>
              <label>Description</label>
              <input value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="What it covers" />
            </div>
            <div className="field">
              <label>Amount (GH₵) *</label>
              <input required type="number" min="0" step="0.01" value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: e.target.value })} />
            </div>
            <div className="field">
              <label>Notes</label>
              <input value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} placeholder="Optional" />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button type="submit" className="btn btn-gold" style={{ flex: 1 }}>Save template</button>
            <button type="button" className="btn" onClick={() => setEditing(null)} style={{ flex: 1 }}>Cancel</button>
          </div>
        </form>
      )}

      {templates.length === 0 && !editing ? (
        <div className="panel" style={{ padding: '32px 20px', textAlign: 'center' }}>
          <p style={{ color: '#666', margin: 0, fontSize: 14 }}>No templates yet. Create one for any expense you log regularly.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {templates.map((tpl) => (
            <div key={tpl.id} className="panel" style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 700, color: '#fff', fontSize: 14 }}>{tpl.name}</p>
                <p style={{ margin: '2px 0 0', color: '#888', fontSize: 12 }}>
                  {tpl.category} · {tpl.scope} · GH₵ {num(tpl.amount, 2)}
                  {tpl.description ? ` — ${tpl.description}` : ''}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button
                  onClick={() => onApply(tpl.id)}
                  style={{ background: 'rgba(74,222,128,0.12)', border: '1px solid rgba(74,222,128,0.3)', color: '#4ade80', borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>
                  + Log
                </button>
                <button onClick={() => setEditing({ ...tpl })}
                  style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#ccc', borderRadius: 7, padding: '6px 10px', cursor: 'pointer', fontSize: 13 }}>✏️</button>
                <button onClick={() => onDelete(tpl.id)}
                  style={{ background: 'rgba(220,38,38,0.12)', border: '1px solid rgba(220,38,38,0.25)', color: '#f87171', borderRadius: 7, padding: '6px 10px', cursor: 'pointer', fontSize: 13 }}>🗑</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
