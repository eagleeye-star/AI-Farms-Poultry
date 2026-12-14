import React from 'react';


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

export function runAdvisor(data) {
  _advUID = 0;
  const rank = { critical: 0, warning: 1, info: 2 };
  return [
    ..._advPoultryAlerts(data),
    ..._advCropAlerts(data),
  ].sort((a, b) => rank[a.severity] - rank[b.severity]);
}

// ── AdvisorPanel component ────────────────────────────────────
export function AdvisorPanel({ data, onClose, onNavigate }) {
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
