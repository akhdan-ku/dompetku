/**
 * DompetKu — Frontend PWA Lengkap (app.js)
 * Ganti APPS_SCRIPT_URL di bawah dengan Web App URL dari Google Apps Script Anda.
 */
const CONFIG = {
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/GANTI_DENGAN_DEPLOYMENT_ID/exec',
  TZ: 'Asia/Jakarta'
};

const STORAGE_KEYS = {
  apiUrl: 'dompetku_api_url',
  token: 'dompetku_session_token',
  user: 'dompetku_user',
  cache: 'dompetku_data_cache',
  queue: 'dompetku_offline_queue'
};

const CATEGORIES = [
  { id: 'cat_makan', nama: 'Makan', jenis: 'keluar', ikon: 'restaurant', bg: 'bg-cat-food-bg', fg: 'text-cat-food-fg', hex: '#C65102' },
  { id: 'cat_transport', nama: 'Transportasi', jenis: 'keluar', ikon: 'directions_car', bg: 'bg-cat-transport-bg', fg: 'text-cat-transport-fg', hex: '#0369A1' },
  { id: 'cat_tagihan', nama: 'Tagihan', jenis: 'keluar', ikon: 'receipt_long', bg: 'bg-cat-bill-bg', fg: 'text-cat-bill-fg', hex: '#BE185D' },
  { id: 'cat_belanja', nama: 'Belanja', jenis: 'keluar', ikon: 'shopping_bag', bg: 'bg-cat-shopping-bg', fg: 'text-cat-shopping-fg', hex: '#7E22CE' },
  { id: 'cat_kesehatan', nama: 'Kesehatan', jenis: 'keluar', ikon: 'favorite', bg: 'bg-cat-health-bg', fg: 'text-cat-health-fg', hex: '#15803D' },
  { id: 'cat_lainnya', nama: 'Lainnya', jenis: 'keluar', ikon: 'category', bg: 'bg-cat-other-bg', fg: 'text-cat-other-fg', hex: '#475569' },
  { id: 'cat_gaji', nama: 'Gaji & Masuk', jenis: 'masuk', ikon: 'payments', bg: 'bg-income-container', fg: 'text-income', hex: '#0B6B4F' },
  { id: 'cat_transfer', nama: 'Pindah Dana', jenis: 'transfer', ikon: 'swap_horiz', bg: 'bg-secondary-container', fg: 'text-primary', hex: '#0B6B4F' }
];

const ACCOUNTS = [
  { id: 'rek_gaji', nama: 'Rekening Gaji (Kebutuhan)', pendek: 'Gaji', ikon: 'account_balance' },
  { id: 'rek_tabungan', nama: 'Rekening Tabungan', pendek: 'Tabungan', ikon: 'savings' },
  { id: 'rek_cash', nama: 'Cash (Tunai)', pendek: 'Cash', ikon: 'payments' }
];

function getAccount(id) {
  return ACCOUNTS.find(a => a.id === id) || ACCOUNTS[0];
}

const state = {
  route: 'masuk',
  authMode: 'masuk',
  authError: '',
  authBusy: false,
  user: null,
  token: null,
  hideBalance: false,
  txFilter: 'semua',
  txSearch: '',
  analyticsPeriod: 'bulan',
  investRange: '6B',
  modal: null, // null | { type: 'tx'|'goal'|'bill'|'invest'|'budget'|'backup', data?: any }
  data: {
    transactions: [],
    categories: [],
    budgets: [],
    bills: [],
    goals: [],
    investments: [],
    settings: {
      saldo_awal: 0,
      batas_bulanan: 4500000,
      tanggal_gajian: 25,
      jam_catat_harian: '21:00',
      notif_catat_harian: 'true',
      notif_tagihan: 'true',
      notif_anggaran: 'true',
      notif_target: 'true',
      notif_ringkasan: 'true',
      notif_cadangan: 'false'
    }
  }
};

let activeCharts = [];

function getApiUrl() {
  const saved = localStorage.getItem(STORAGE_KEYS.apiUrl);
  if (saved && saved.startsWith('https://script.google.com/')) return saved;
  return CONFIG.APPS_SCRIPT_URL;
}

function isApiConfigured() {
  const url = getApiUrl();
  return url && !url.includes('GANTI_DENGAN_DEPLOYMENT_ID');
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getAllCategories() {
  const custom = (state.data.categories || []).map(c => ({
    id: c.id,
    nama: c.nama,
    jenis: c.jenis || 'keluar',
    ikon: c.ikon || 'label',
    bg: 'bg-secondary-container',
    fg: 'text-primary',
    hex: c.warna || '#0B6B4F',
    custom: true
  }));
  const map = new Map();
  CATEGORIES.forEach(c => map.set(c.id, c));
  custom.forEach(c => { if (!map.has(c.id)) map.set(c.id, c); });
  return Array.from(map.values());
}

function getCat(id) {
  return getAllCategories().find(c => c.id === id) || CATEGORIES[5];
}

/* ================= FORMAT & TANGGAL WIB ================= */

function formatRp(n) {
  const num = Math.round(Number(n) || 0);
  const abs = Math.abs(num).toLocaleString('id-ID');
  return (num < 0 ? '-Rp' : 'Rp') + abs;
}

function parseRupiahInput(val) {
  const digits = String(val == null ? '' : val).replace(/\D/g, '');
  return digits ? Math.round(Number(digits)) : 0;
}

function formatInputDigits(n) {
  const digits = String(n == null ? '' : n).replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

window.formatRupiahInput = function (el) {
  if (!el) return;
  const raw = el.value;
  const selStart = el.selectionStart || raw.length;
  const digitsBefore = raw.slice(0, selStart).replace(/\D/g, '').length;
  const formatted = formatInputDigits(raw);
  el.value = formatted;
  let pos = 0;
  let seen = 0;
  while (pos < formatted.length && seen < digitsBefore) {
    if (/\d/.test(formatted[pos])) seen++;
    pos++;
  }
  try { el.setSelectionRange(pos, pos); } catch (e) {}
};

function todayWIB(offsetDays = 0) {
  const now = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: CONFIG.TZ }).format(now);
}

function addDaysISO(iso, days) {
  const d = new Date(String(iso).slice(0, 10) + 'T12:00:00+07:00');
  d.setDate(d.getDate() + days);
  return new Intl.DateTimeFormat('en-CA', { timeZone: CONFIG.TZ }).format(d);
}

function diffDaysISO(startIso, endIso) {
  const a = new Date(String(startIso).slice(0, 10) + 'T12:00:00+07:00').getTime();
  const b = new Date(String(endIso).slice(0, 10) + 'T12:00:00+07:00').getTime();
  return Math.round((b - a) / 86400000);
}

function formatDateID(iso) {
  if (!iso) return '';
  const today = todayWIB(0);
  const yesterday = todayWIB(-1);
  const dStr = String(iso).slice(0, 10);
  if (dStr === today) return 'Hari ini';
  if (dStr === yesterday) return 'Kemarin';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: CONFIG.TZ,
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(new Date(dStr + 'T12:00:00+07:00'));
  } catch (e) {
    return dStr;
  }
}

function nowTimeWIB() {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: CONFIG.TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(new Date()).replace(':', '.');
}

/* ================= PARSER INPUT CEPAT ================= */

function parseQuickInput(raw) {
  let text = (raw || '').trim();
  if (!text) return null;

  let jenis = 'keluar';
  if (text.startsWith('+')) {
    jenis = 'masuk';
    text = text.slice(1).trim();
  }

  let tanggal = todayWIB(0);
  if (/^kemarin\b/i.test(text)) {
    tanggal = todayWIB(-1);
    text = text.replace(/^kemarin\b/i, '').trim();
  }

  const match = text.match(/(\d+(?:[.,]\d+)?)\s*(rb|ribu|jt|juta|k)?$/i);
  if (!match) return null;

  let num = parseFloat(match[1].replace(',', '.'));
  const unit = (match[2] || '').toLowerCase();
  if (unit === 'rb' || unit === 'ribu' || unit === 'k') num *= 1000;
  else if (unit === 'jt' || unit === 'juta') num *= 1000000;

  const nominal = Math.round(num);
  const catatan = text.slice(0, match.index).trim() || (jenis === 'masuk' ? 'Pemasukan' : 'Pengeluaran');
  const lower = catatan.toLowerCase();

  let category_id = jenis === 'masuk' ? 'cat_gaji' : 'cat_lainnya';
  if (/makan|minum|kopi|nasi|warteg|bakso|ayam/.test(lower)) category_id = 'cat_makan';
  else if (/bensin|ojek|grab|gojek|parkir|tol|kereta|bus/.test(lower)) category_id = 'cat_transport';
  else if (/listrik|air|internet|wifi|kos|tagihan|pulsa|token/.test(lower)) category_id = 'cat_tagihan';
  else if (/belanja|baju|sepatu|tokopedia|shopee|indomaret|alfamart/.test(lower)) category_id = 'cat_belanja';
  else if (/obat|dokter|klinik|sehat|apotek/.test(lower)) category_id = 'cat_kesehatan';

  return {
    id: crypto.randomUUID ? crypto.randomUUID() : 'tx_' + Date.now(),
    tanggal,
    jam: nowTimeWIB(),
    jenis,
    nominal,
    category_id,
    catatan,
    rekening: 'rek_gaji',
    tujuan_rekening: ''
  };
}

/* ================= KALKULASI METRIK ================= */

function computeMetrics() {
  const tx = state.data.transactions || [];
  const monthPrefix = todayWIB(0).slice(0, 7);
  const opening = Number(state.data.settings?.saldo_awal || 0);

  let incomeAll = 0;
  let expenseAll = 0;
  let monthIncome = 0;
  let monthExpense = 0;
  const accountBalances = { rek_gaji: opening, rek_tabungan: 0, rek_cash: 0 };

  tx.forEach(t => {
    const val = Math.round(Number(t.nominal) || 0);
    const rek = t.rekening && accountBalances[t.rekening] !== undefined ? t.rekening : 'rek_gaji';
    if (t.jenis === 'masuk') {
      incomeAll += val;
      accountBalances[rek] += val;
      if (String(t.tanggal).startsWith(monthPrefix)) monthIncome += val;
    } else if (t.jenis === 'transfer') {
      const tujuan = t.tujuan_rekening && accountBalances[t.tujuan_rekening] !== undefined ? t.tujuan_rekening : 'rek_tabungan';
      accountBalances[rek] -= val;
      accountBalances[tujuan] += val;
    } else {
      expenseAll += val;
      accountBalances[rek] -= val;
      if (String(t.tanggal).startsWith(monthPrefix)) monthExpense += val;
    }
  });

  const movedToGoals = (state.data.goals || []).reduce((s, g) => s + Number(g.terkumpul || 0), 0);
  const movedToInvest = (state.data.investments || []).reduce((s, i) => s + Number(i.nilai || 0), 0);
  accountBalances.rek_gaji -= movedToGoals;
  const saldo = accountBalances.rek_gaji + accountBalances.rek_tabungan + accountBalances.rek_cash;

  // Hitung perkembangan tabungan per bulan & persentase pertumbuhan
  const monthlySavDelta = {};
  tx.forEach(t => {
    const val = Math.round(Number(t.nominal) || 0);
    const mKey = String(t.tanggal || '').slice(0, 7);
    if (!mKey) return;
    if (!monthlySavDelta[mKey]) monthlySavDelta[mKey] = 0;
    const rek = t.rekening || 'rek_gaji';
    if (t.jenis === 'masuk' && rek === 'rek_tabungan') monthlySavDelta[mKey] += val;
    else if (t.jenis === 'keluar' && rek === 'rek_tabungan') monthlySavDelta[mKey] -= val;
    else if (t.jenis === 'transfer') {
      if (t.tujuan_rekening === 'rek_tabungan') monthlySavDelta[mKey] += val;
      if (rek === 'rek_tabungan') monthlySavDelta[mKey] -= val;
    }
  });
  if (!monthlySavDelta[monthPrefix]) monthlySavDelta[monthPrefix] = 0;

  const sortedMonths = Object.keys(monthlySavDelta).sort();
  let runningSav = 0;
  const savingsHistory = sortedMonths.map((mKey, idx) => {
    const prevBal = runningSav;
    runningSav += monthlySavDelta[mKey];
    let growthPct = 0;
    if (idx > 0 && prevBal > 0) {
      growthPct = Math.round(((runningSav - prevBal) / prevBal) * 1000) / 10;
    } else if (prevBal === 0 && runningSav > 0) {
      growthPct = 100;
    }
    const [y, mo] = mKey.split('-');
    const namaBulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][Number(mo) - 1] || mo;
    return { month: mKey, label: `${namaBulan} ${y.slice(2)}`, balance: runningSav, growthPct };
  });
  const currentSavingsGrowth = savingsHistory.length ? savingsHistory[savingsHistory.length - 1].growthPct : 0;

  const todayIso = todayWIB(0);
  const todayDate = new Date(todayIso + 'T12:00:00+07:00');
  const lastDay = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0).getDate();
  const s = state.data.settings || {};
  const budgetTemplate = s.budget_template || 'bulanan';
  const monthlyBudget = Number(s.batas_periode || s.batas_bulanan || 4500000);

  let activeStart = `${monthPrefix}-01`;
  let activeEnd = `${monthPrefix}-${String(lastDay).padStart(2, '0')}`;
  if (budgetTemplate === 'harian') {
    activeStart = todayIso;
    activeEnd = todayIso;
  } else if (budgetTemplate === 'mingguan' || budgetTemplate === 'kustom') {
    const baseStart = s.budget_mulai ? String(s.budget_mulai).slice(0, 10) : todayIso;
    const baseEnd = s.budget_selesai ? String(s.budget_selesai).slice(0, 10) : addDaysISO(baseStart, budgetTemplate === 'mingguan' ? 6 : 29);
    const dur = Math.max(1, diffDaysISO(baseStart, baseEnd) + 1);
    activeStart = baseStart;
    activeEnd = addDaysISO(activeStart, dur - 1);
    while (todayIso > activeEnd) {
      activeStart = addDaysISO(activeEnd, 1);
      activeEnd = addDaysISO(activeStart, dur - 1);
    }
  } else if (s.budget_mulai && s.budget_selesai) {
    // bulanan default reset tiap tanggal 1, kecuali user set tanggal khusus
    const baseStart = String(s.budget_mulai).slice(0, 10);
    const baseEnd = String(s.budget_selesai).slice(0, 10);
    const dur = Math.max(1, diffDaysISO(baseStart, baseEnd) + 1);
    activeStart = baseStart;
    activeEnd = addDaysISO(activeStart, dur - 1);
    while (todayIso > activeEnd) {
      activeStart = addDaysISO(activeEnd, 1);
      activeEnd = addDaysISO(activeStart, dur - 1);
    }
  }

  const totalDays = Math.max(1, diffDaysISO(activeStart, activeEnd) + 1);
  const daysLeft = Math.max(1, diffDaysISO(todayIso, activeEnd) + 1);

  const sumExpenseInRange = (startIso, endIso) => tx
    .filter(t => t.jenis === 'keluar')
    .filter(t => {
      const d = String(t.tanggal || '').slice(0, 10);
      return d >= startIso && d <= endIso;
    })
    .reduce((acc, t) => acc + Math.round(Number(t.nominal) || 0), 0);

  const periodExpense = sumExpenseInRange(activeStart, activeEnd);
  const remainingBudget = monthlyBudget - periodExpense;
  const budgetPct = monthlyBudget > 0 ? Math.round((periodExpense / monthlyBudget) * 100) : 0;
  const safePerDay = Math.max(0, Math.floor(remainingBudget / daysLeft));
  const dailyTarget = Math.max(1, Math.round(monthlyBudget / totalDays));
  const todayExpense = sumExpenseInRange(todayIso, todayIso);
  const savedToday = Math.max(0, dailyTarget - todayExpense);
  const savedTodayPct = dailyTarget > 0 ? Math.round((savedToday / dailyTarget) * 100) : 0;
  const isSavingToday = todayExpense < dailyTarget;

  // Riwayat periode sebelumnya (maks 5 periode terakhir sebelum activeStart)
  const pastPeriods = [];
  let cursorEnd = addDaysISO(activeStart, -1);
  for (let i = 0; i < 5; i++) {
    const pStart = budgetTemplate === 'bulanan' && !(s.budget_mulai && s.budget_selesai)
      ? (() => {
          const dt = new Date(cursorEnd + 'T12:00:00+07:00');
          return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-01`;
        })()
      : addDaysISO(cursorEnd, -(totalDays - 1));
    const spent = sumExpenseInRange(pStart, cursorEnd);
    const hasTxBefore = tx.some(t => String(t.tanggal || '').slice(0, 10) <= cursorEnd);
    if (spent > 0 || hasTxBefore) {
      pastPeriods.push({
        start: pStart,
        end: cursorEnd,
        spent,
        limit: monthlyBudget,
        pct: monthlyBudget > 0 ? Math.round((spent / monthlyBudget) * 100) : 0,
        saved: Math.max(0, monthlyBudget - spent)
      });
    }
    cursorEnd = addDaysISO(pStart, -1);
  }

  const uniqueDays = new Set(tx.map(t => String(t.tanggal).slice(0, 10))).size;
  let health = { ready: uniqueDays >= 14, days: uniqueDays, score: 0, label: 'Data belum cukup', breakdown: {} };
  if (health.ready) {
    const elapsedDays = Math.max(1, totalDays - daysLeft + 1);
    const dayRatio = elapsedDays / totalDays;
    const expectedSpend = monthlyBudget * dayRatio;
    const budgetScore = expectedSpend > 0 ? Math.min(40, Math.round(40 * Math.min(1, expectedSpend / Math.max(1, periodExpense)))) : 40;
    const savingsRate = monthIncome > 0 ? (monthIncome - monthExpense) / monthIncome : 0;
    const savingsScore = Math.min(30, Math.max(0, Math.round(30 * (savingsRate / 0.2))));
    const emergencyTarget = Math.max(1, monthExpense * 3);
    const emergencyScore = Math.min(20, Math.round(20 * (movedToGoals / emergencyTarget)));
    const loggingScore = Math.min(10, Math.round(10 * (Math.min(uniqueDays, 30) / 30)));
    const total = budgetScore + savingsScore + emergencyScore + loggingScore;
    let label = 'Perlu perhatian';
    if (total >= 80) label = 'Sangat baik';
    else if (total >= 60) label = 'Baik';
    else if (total >= 40) label = 'Waspada';
    health = { ready: true, days: uniqueDays, score: total, label, breakdown: { budgetScore, savingsScore, emergencyScore, loggingScore } };
  }

  return {
    saldo, accountBalances, savingsHistory, currentSavingsGrowth,
    monthIncome, monthExpense,
    monthlyBudget, budgetTemplate, activeStart, activeEnd, totalDays,
    periodExpense, remainingBudget, budgetPct, daysLeft, safePerDay,
    dailyTarget, todayExpense, savedToday, savedTodayPct, isSavingToday,
    pastPeriods, movedToInvest, health
  };
}

/* ================= API & ANTREAN OFFLINE ================= */

async function apiPost(action, extra = {}) {
  const url = getApiUrl();
  if (!url || url.includes('GANTI_DENGAN_DEPLOYMENT_ID')) {
    throw new Error('URL Google Apps Script belum diisi. Buka Pengaturan Server di bawah form atau edit app.js.');
  }
  const payload = JSON.stringify({ token: state.token, action, ...extra });
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: payload
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Terjadi kesalahan server.');
  return json.data;
}

function enqueueOffline(action, extra) {
  const q = JSON.parse(localStorage.getItem(STORAGE_KEYS.queue) || '[]');
  q.push({ action, extra, queuedAt: Date.now() });
  localStorage.setItem(STORAGE_KEYS.queue, JSON.stringify(q));
  updateStatusBanner();
}

async function syncOfflineQueue() {
  if (!navigator.onLine || !state.token) return;
  const q = JSON.parse(localStorage.getItem(STORAGE_KEYS.queue) || '[]');
  if (!q.length) return;
  const remaining = [];
  for (const item of q) {
    try { await apiPost(item.action, item.extra); }
    catch (e) { remaining.push(item); }
  }
  localStorage.setItem(STORAGE_KEYS.queue, JSON.stringify(remaining));
  updateStatusBanner();
  if (remaining.length === 0) await refreshFromServer();
}

async function mutateServer(action, extra) {
  localStorage.setItem(STORAGE_KEYS.cache, JSON.stringify(state.data));
  if (navigator.onLine) {
    try { await apiPost(action, extra); }
    catch (err) { enqueueOffline(action, extra); }
  } else {
    enqueueOffline(action, extra);
  }
}

function updateStatusBanner() {
  const q = JSON.parse(localStorage.getItem(STORAGE_KEYS.queue) || '[]');
  const banner = document.getElementById('status-banner');
  const text = document.getElementById('status-banner-text');
  if (!banner || !text) return;
  if (!navigator.onLine || q.length > 0) {
    banner.hidden = false;
    text.textContent = !navigator.onLine
      ? `Sedang offline · ${q.length} antrean tersimpan`
      : `${q.length} catatan menunggu sinkronisasi`;
  } else {
    banner.hidden = true;
  }
}

/* ================= EKSPOR & IMPOR ================= */

function exportCSV() {
  const rows = [['id', 'tanggal', 'jam', 'jenis', 'nominal', 'category_id', 'catatan']];
  state.data.transactions.forEach(t => rows.push([t.id, t.tanggal, t.jam, t.jenis, t.nominal, t.category_id, `"${String(t.catatan || '').replace(/"/g, '""')}"`]));
  downloadBlob(rows.map(r => r.join(',')).join('\n'), 'dompetku-cadangan.csv', 'text/csv');
}

function exportJSON() {
  downloadBlob(JSON.stringify(state.data, null, 2), 'dompetku-cadangan.json', 'application/json');
}

function downloadBlob(content, filename, type) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

window.handleImportFile = async function (input) {
  const file = input.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (parsed.tx && parsed.budget) {
      await apiPost('importOldBackup', { payload: parsed });
    } else {
      await apiPost('restoreJson', { payload: parsed });
    }
    state.modal = null;
    await refreshFromServer();
    alert('Data cadangan berhasil dipulihkan!');
  } catch (err) {
    alert('Gagal mengimpor file: ' + (err.message || err));
  }
};

/* ================= AUTH & NAVIGASI ================= */

window.setAuthMode = function (mode) {
  state.authMode = mode;
  state.authError = '';
  render();
};

window.saveCustomApiUrl = function () {
  const val = (document.getElementById('custom-api-url')?.value || '').trim();
  if (!val.startsWith('https://script.google.com/')) {
    state.authError = 'URL harus diawali https://script.google.com/...';
    render();
    return;
  }
  localStorage.setItem(STORAGE_KEYS.apiUrl, val);
  state.authError = '';
  render();
};

window.submitAuthForm = async function (e) {
  e.preventDefault();
  const id = (document.getElementById('auth-id')?.value || '').trim();
  const password = document.getElementById('auth-password')?.value || '';
  const nama = (document.getElementById('auth-nama')?.value || '').trim();
  if (!id || !password) {
    state.authError = 'Masukkan ID dan password.';
    render();
    return;
  }
  state.authBusy = true;
  state.authError = '';
  render();
  try {
    const action = state.authMode === 'daftar' ? 'register' : 'login';
    const data = await apiPost(action, { payload: { id, nama, password } });
    state.token = data.token;
    state.user = { id: data.user.id, name: data.user.nama || data.user.id };
    localStorage.setItem(STORAGE_KEYS.token, state.token);
    localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(state.user));
    state.authBusy = false;
    await refreshFromServer();
    navigate('beranda');
  } catch (err) {
    state.authBusy = false;
    state.authError = err.message || 'Gagal masuk. Periksa ID dan password.';
    render();
  }
};

window.logoutApp = function () {
  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.user);
  state.token = null;
  state.user = null;
  state.route = 'masuk';
  render();
};

async function refreshFromServer() {
  try {
    const data = await apiPost('bootstrap');
    state.data = data;
    localStorage.setItem(STORAGE_KEYS.cache, JSON.stringify(data));
  } catch (e) {
    const cached = localStorage.getItem(STORAGE_KEYS.cache);
    if (cached) state.data = JSON.parse(cached);
  }
  render();
}

window.navigate = function (route) {
  state.route = route;
  state.modal = null;
  render();
  window.scrollTo(0, 0);
};

function updateBottomNav() {
  const nav = document.getElementById('bottom-nav');
  if (!nav) return;
  const mainTabs = ['beranda', 'analitik', 'anggaran', 'target', 'profil'];
  const activeTab = mainTabs.includes(state.route) ? state.route : (state.route === 'transaksi' ? 'beranda' : 'profil');
  nav.querySelectorAll('[data-nav]').forEach(btn => {
    const key = btn.getAttribute('data-nav');
    const pill = btn.querySelector('span:first-child');
    if (key === activeTab) {
      btn.classList.add('text-primary');
      btn.classList.remove('text-on-surface-variant');
      pill.classList.add('bg-secondary-container');
    } else {
      btn.classList.remove('text-primary');
      btn.classList.add('text-on-surface-variant');
      pill.classList.remove('bg-secondary-container');
    }
  });
}

/* ================= AKSI TRANSAKSI, TARGET, TAGIHAN, INVESTASI ================= */

window.toggleHideBalance = function () {
  state.hideBalance = !state.hideBalance;
  render();
};

window.submitQuick = async function (e) {
  e.preventDefault();
  const input = document.getElementById('q-in');
  const tx = parseQuickInput(input?.value);
  if (!tx) {
    alert('Format belum dikenali. Contoh: "makan 15000" atau "+gaji 3jt"');
    return;
  }
  input.value = '';
  state.data.transactions.push(tx);
  render();
  await mutateServer('addTransaction', { payload: tx });
};

window.openModal = function (type, data = null) {
  state.modal = { type, data };
  render();
};

window.closeModal = function () {
  state.modal = null;
  render();
};

window.saveTxModal = async function (e) {
  e.preventDefault();
  const f = e.target;
  const existingId = f.tx_id.value;
  const tx = {
    id: existingId || (crypto.randomUUID ? crypto.randomUUID() : 'tx_' + Date.now()),
    jenis: f.jenis.value,
    nominal: parseRupiahInput(f.nominal.value),
    category_id: f.category_id.value,
    rekening: f.rekening ? f.rekening.value : 'rek_gaji',
    tujuan_rekening: '',
    tanggal: f.tanggal.value || todayWIB(0),
    jam: f.jam.value || nowTimeWIB(),
    catatan: f.catatan.value.trim() || getCat(f.category_id.value).nama
  };
  if (tx.nominal <= 0) return alert('Nominal harus lebih dari 0.');
  if (existingId) {
    const idx = state.data.transactions.findIndex(t => String(t.id) === String(existingId));
    if (idx !== -1) state.data.transactions[idx] = tx;
  } else {
    state.data.transactions.push(tx);
  }
  state.modal = null;
  render();
  await mutateServer(existingId ? 'updateTransaction' : 'addTransaction', { payload: tx });
};

window.saveTransferModal = async function (e) {
  e.preventDefault();
  const f = e.target;
  const dari = f.dari.value;
  const ke = f.ke.value;
  const nominal = parseRupiahInput(f.nominal.value);
  if (dari === ke) return alert('Rekening asal dan tujuan tidak boleh sama.');
  if (nominal <= 0) return alert('Nominal harus lebih dari 0.');
  const tx = {
    id: crypto.randomUUID ? crypto.randomUUID() : 'trf_' + Date.now(),
    jenis: 'transfer',
    nominal,
    category_id: 'cat_transfer',
    rekening: dari,
    tujuan_rekening: ke,
    tanggal: f.tanggal.value || todayWIB(0),
    jam: nowTimeWIB(),
    catatan: f.catatan.value.trim() || `${getAccount(dari).pendek} → ${getAccount(ke).pendek}`
  };
  state.data.transactions.push(tx);
  state.modal = null;
  render();
  await mutateServer('addTransaction', { payload: tx });
};

window.deleteTx = async function (id) {
  if (!confirm('Hapus transaksi ini?')) return;
  state.data.transactions = state.data.transactions.filter(t => String(t.id) !== String(id));
  render();
  await mutateServer('deleteTransaction', { id });
};

window.saveCategoryModal = async function (e) {
  e.preventDefault();
  const f = e.target;
  const nama = f.nama.value.trim();
  if (!nama) return;
  const cat = {
    id: 'cat_custom_' + Date.now(),
    nama,
    jenis: f.jenis.value === 'masuk' ? 'masuk' : 'keluar',
    ikon: f.ikon.value || 'label',
    warna: '#0B6B4F'
  };
  if (!Array.isArray(state.data.categories)) state.data.categories = [];
  state.data.categories.push(cat);
  state.modal = state.modal?.data?.returnToTx ? { type: 'tx', data: { jenis: cat.jenis, category_id: cat.id } } : null;
  render();
  await mutateServer('addCategory', { payload: cat });
};

window.applyBudgetTemplate = function (tpl) {
  const form = document.getElementById('budget-form');
  if (!form) return;
  form.budget_template.value = tpl;
  const today = todayWIB(0);
  const dt = new Date(today + 'T12:00:00+07:00');
  const lastDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
  if (tpl === 'harian') {
    form.budget_mulai.value = today;
    form.budget_selesai.value = today;
  } else if (tpl === 'mingguan') {
    form.budget_mulai.value = today;
    form.budget_selesai.value = addDaysISO(today, 6);
  } else if (tpl === 'bulanan') {
    const ym = today.slice(0, 7);
    form.budget_mulai.value = `${ym}-01`;
    form.budget_selesai.value = `${ym}-${String(lastDay).padStart(2, '0')}`;
  }
  document.querySelectorAll('[data-budget-tpl]').forEach(btn => {
    const active = btn.getAttribute('data-budget-tpl') === tpl;
    btn.className = `py-gutter-xs rounded-md font-label text-label-sm border ${active ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container-low text-on-surface-variant border-outline-variant'}`;
  });
};

window.saveBudgetModal = async function (e) {
  e.preventDefault();
  const f = e.target;
  const batas = parseRupiahInput(f.batas_periode.value);
  if (batas <= 0) return alert('Batas anggaran harus lebih dari 0.');
  const tpl = f.budget_template.value || 'bulanan';
  let mulai = f.budget_mulai.value || todayWIB(0);
  let selesai = f.budget_selesai.value || mulai;
  if (selesai < mulai) selesai = mulai;
  const updates = {
    budget_template: tpl,
    batas_periode: batas,
    batas_bulanan: batas,
    budget_mulai: tpl === 'bulanan' && mulai.endsWith('-01') ? '' : mulai,
    budget_selesai: tpl === 'bulanan' && mulai.endsWith('-01') ? '' : selesai
  };
  Object.assign(state.data.settings, updates);
  state.modal = null;
  render();
  await mutateServer('saveSettings', { payload: updates });
};

window.saveGoalModal = async function (e) {
  e.preventDefault();
  const f = e.target;
  const existingId = f.goal_id ? f.goal_id.value : '';
  const goal = {
    id: existingId || ('goal_' + Date.now()),
    nama: f.nama.value.trim(),
    target: parseRupiahInput(f.target.value),
    terkumpul: parseRupiahInput(f.terkumpul.value),
    tanggal_tujuan: f.tanggal_tujuan.value
  };
  if (!goal.nama || goal.target <= 0) return alert('Nama dan nominal target harus diisi.');
  if (existingId) {
    const idx = state.data.goals.findIndex(x => String(x.id) === String(existingId));
    if (idx !== -1) state.data.goals[idx] = goal;
  } else {
    state.data.goals.push(goal);
  }
  state.modal = null;
  render();
  await mutateServer(existingId ? 'updateGoal' : 'addGoal', { payload: goal });
};

window.saveGoalAdjustModal = async function (e) {
  e.preventDefault();
  const f = e.target;
  const id = f.goal_id.value;
  const mode = f.mode.value;
  const nominal = parseRupiahInput(f.nominal.value);
  if (nominal <= 0) return alert('Nominal harus lebih dari 0.');
  const g = state.data.goals.find(x => String(x.id) === String(id));
  if (g) {
    const cur = Number(g.terkumpul || 0);
    g.terkumpul = mode === 'withdraw' ? Math.max(0, cur - nominal) : cur + nominal;
  }
  state.modal = null;
  render();
  await mutateServer(mode === 'withdraw' ? 'withdrawGoal' : 'depositGoal', { id, nominal });
};

window.deleteGoal = async function (id, nama) {
  if (!confirm(`Hapus target "${nama}"?`)) return;
  state.data.goals = (state.data.goals || []).filter(g => String(g.id) !== String(id));
  render();
  await mutateServer('deleteGoal', { id });
};

window.toggleBill = async function (id, nextLunas) {
  const b = state.data.bills.find(x => String(x.id) === String(id));
  if (b) b.lunas = nextLunas;
  render();
  await mutateServer('toggleBill', { id, lunas: nextLunas });
};

window.saveBillModal = async function (e) {
  e.preventDefault();
  const f = e.target;
  const bill = {
    id: 'bill_' + Date.now(),
    nama: f.nama.value.trim(),
    nominal: parseRupiahInput(f.nominal.value),
    jatuh_tempo: f.jatuh_tempo.value,
    pengulangan: 'bulanan',
    lunas: false
  };
  if (!bill.nama || bill.nominal <= 0) return alert('Nama dan nominal tagihan harus diisi.');
  state.data.bills.push(bill);
  state.modal = null;
  render();
  await mutateServer('addBill', { payload: bill });
};

window.saveInvestModal = async function (e) {
  e.preventDefault();
  const f = e.target;
  const inv = {
    id: 'inv_' + Date.now(),
    nama: f.nama.value.trim(),
    jenis: f.jenis.value,
    tanggal: todayWIB(0),
    nilai: parseRupiahInput(f.nilai.value)
  };
  if (!inv.nama || inv.nilai < 0) return alert('Nama aset harus diisi.');
  state.data.investments.push(inv);
  state.modal = null;
  render();
  await mutateServer('updateInvestment', { payload: inv });
};

window.toggleSetting = async function (key, val) {
  state.data.settings[key] = String(val);
  render();
  await mutateServer('saveSettings', { payload: { [key]: String(val) } });
};

/* ================= RENDER VIEWS ================= */

function destroyCharts() {
  activeCharts.forEach(c => { try { c.destroy(); } catch (e) {} });
  activeCharts = [];
}

function renderTxRow(t, showActions = false) {
  const isTransfer = t.jenis === 'transfer';
  const cat = isTransfer ? getCat('cat_transfer') : getCat(t.category_id);
  const isMasuk = t.jenis === 'masuk';
  const rekLabel = isTransfer
    ? `${getAccount(t.rekening).pendek} → ${getAccount(t.tujuan_rekening).pendek}`
    : getAccount(t.rekening).pendek;
  const amountColor = isTransfer ? 'text-primary' : (isMasuk ? 'text-income' : 'text-expense');
  const amountPrefix = isTransfer ? '' : (isMasuk ? '+' : '-');
  return `
    <div class="p-gutter-lg flex items-center justify-between gap-gutter-md">
      <div class="flex items-center gap-gutter-md min-w-0">
        <div class="w-10 h-10 rounded-lg ${cat.bg} ${cat.fg} flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-[20px]">${cat.ikon}</span>
        </div>
        <div class="min-w-0">
          <div class="font-title text-title-md text-on-surface truncate">${esc(t.catatan || cat.nama)}</div>
          <div class="text-label-sm text-on-surface-variant">${esc(cat.nama)} · <span class="text-primary font-label">${esc(rekLabel)}</span> · ${esc(t.jam || '')}</div>
        </div>
      </div>
      <div class="flex items-center gap-gutter-sm shrink-0">
        <span class="font-title text-title-md tabular-nums ${amountColor}">${amountPrefix}${formatRp(t.nominal)}</span>
        ${showActions ? `
          ${!isTransfer ? `<button type="button" onclick='openModal("tx", ${JSON.stringify(t).replace(/'/g, "&apos;")})' aria-label="Edit" class="w-8 h-8 rounded-full hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant"><span class="material-symbols-outlined text-[18px]">edit</span></button>` : ''}
          <button type="button" onclick="deleteTx('${esc(t.id)}')" aria-label="Hapus" class="w-8 h-8 rounded-full hover:bg-error-container flex items-center justify-center text-error"><span class="material-symbols-outlined text-[18px]">delete</span></button>
        ` : ''}
      </div>
    </div>`;
}

function render() {
  destroyCharts();
  const root = document.getElementById('view-root');
  const nav = document.getElementById('bottom-nav');

  if (!state.token || state.route === 'masuk') {
    nav.hidden = true;
    const isDaftar = state.authMode === 'daftar';
    const configured = isApiConfigured();
    root.innerHTML = `
      <div class="px-page-margin py-section flex-1 flex flex-col justify-between gap-gutter-lg">
        <header class="flex items-center justify-center gap-gutter-md pt-gutter-sm">
          <div class="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-on-primary shadow-sm">
            <span class="material-symbols-outlined text-[22px]">account_balance_wallet</span>
          </div>
          <span class="font-headline text-headline-lg text-on-surface">DompetKu</span>
        </header>

        <div class="flex flex-col items-center text-center gap-gutter-md">
          <div class="w-full rounded-xl overflow-hidden bg-surface-card border border-outline-variant p-gutter-xs">
            <img src="./images/illustration_masuk.jpg" onerror="this.style.display='none'" alt="Ilustrasi DompetKu" class="w-full h-36 object-cover rounded-lg">
          </div>
          <div>
            <h1 class="font-display text-display-lg-mobile">Atur keuanganmu</h1>
            <p class="text-body-md text-on-surface-variant mt-gutter-xs">Masuk atau buat akun manual yang terhubung ke Google Sheet milikmu.</p>
          </div>
        </div>

        <div class="bg-surface-card border border-outline-variant rounded-xl p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <div class="grid grid-cols-2 bg-surface-container-low p-gutter-xs rounded-full border border-outline-variant">
            <button type="button" onclick="setAuthMode('masuk')" class="py-gutter-sm rounded-full font-label text-label-lg ${!isDaftar ? 'bg-primary text-on-primary' : 'text-on-surface-variant'}">Masuk</button>
            <button type="button" onclick="setAuthMode('daftar')" class="py-gutter-sm rounded-full font-label text-label-lg ${isDaftar ? 'bg-primary text-on-primary' : 'text-on-surface-variant'}">Buat akun</button>
          </div>

          ${!configured ? `
            <div class="p-gutter-md rounded-md bg-warning-container text-on-warning-container text-label-sm flex flex-col gap-gutter-sm">
              <span><strong>Server belum terhubung:</strong> Tempel Web App URL Apps Script Anda di bawah ini.</span>
              <div class="flex gap-gutter-xs">
                <input id="custom-api-url" type="url" placeholder="https://script.google.com/macros/s/.../exec" class="flex-1 rounded-md border-outline-variant bg-surface text-body-md text-on-surface px-gutter-sm py-gutter-xs">
                <button type="button" onclick="saveCustomApiUrl()" class="bg-primary text-on-primary px-gutter-md py-gutter-xs rounded-md font-label">Simpan</button>
              </div>
            </div>` : ''}

          ${state.authError ? `<div class="p-gutter-md rounded-md bg-error-container text-on-error-container text-label-sm">${esc(state.authError)}</div>` : ''}

          <form onsubmit="submitAuthForm(event)" class="flex flex-col gap-gutter-md">
            <label class="flex flex-col gap-gutter-xs">
              <span class="font-label text-label-lg">ID Pengguna</span>
              <input id="auth-id" type="text" autocomplete="username" placeholder="Contoh: akhdan01" class="w-full rounded-md border-outline-variant bg-surface text-body-md" required>
            </label>
            ${isDaftar ? `<label class="flex flex-col gap-gutter-xs">
              <span class="font-label text-label-lg">Nama Tampilan</span>
              <input id="auth-nama" type="text" autocomplete="name" placeholder="Contoh: Akhdan" class="w-full rounded-md border-outline-variant bg-surface text-body-md">
            </label>` : ''}
            <label class="flex flex-col gap-gutter-xs">
              <span class="font-label text-label-lg">Password</span>
              <input id="auth-password" type="password" autocomplete="current-password" placeholder="Minimal 6 karakter" class="w-full rounded-md border-outline-variant bg-surface text-body-md" required>
            </label>
            <button type="submit" ${state.authBusy ? 'disabled' : ''} class="w-full bg-primary text-on-primary py-gutter-lg rounded-md font-label text-label-lg hover:bg-primary-deep">
              ${state.authBusy ? 'Memproses...' : (isDaftar ? 'Buat akun & masuk' : 'Masuk ke DompetKu')}
            </button>
          </form>
        </div>

        <span class="text-center text-label-sm text-on-surface-variant">Akun disimpan di Google Sheet · Zona waktu WIB</span>
      </div>`;
    return;
  }

  nav.hidden = false;
  updateBottomNav();
  const m = computeMetrics();

  if (state.route === 'beranda') {
    const recent = [...state.data.transactions].slice(-5).reverse();
    root.innerHTML = `
      <header class="px-page-margin pt-gutter-xl pb-gutter-md flex items-center justify-between">
        <div>
          <span class="text-label-sm text-on-surface-variant">${formatDateID(todayWIB(0))} · WIB</span>
          <h1 class="font-headline text-headline-md">Halo, ${esc(state.user?.name || 'Pengguna')}</h1>
        </div>
        <button type="button" onclick="navigate('profil')" aria-label="Profil">
          <img src="./images/avatar_akhdan.jpg" alt="Avatar" class="w-10 h-10 rounded-full object-cover border border-outline-variant">
        </button>
      </header>

      <div class="px-page-margin flex flex-col gap-gutter-lg">
        <section class="rounded-xl bg-gradient-to-br from-primary to-primary-deep text-on-primary p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
          <div class="flex items-center justify-between">
            <span class="text-label-lg text-primary-container">Total saldo</span>
            <button type="button" onclick="toggleHideBalance()" aria-label="Sembunyikan saldo" class="w-8 h-8 rounded-full bg-on-primary/10 flex items-center justify-center">
              <span class="material-symbols-outlined text-[18px]">${state.hideBalance ? 'visibility_off' : 'visibility'}</span>
            </button>
          </div>
          <p class="font-display text-display-lg-mobile tabular-nums">${state.hideBalance ? 'Rp••••••••' : formatRp(m.saldo)}</p>
          <div class="grid grid-cols-2 gap-gutter-md pt-gutter-sm border-t border-on-primary/20 text-label-sm">
            <div><span class="text-primary-container block">Masuk bulan ini</span><strong class="tabular-nums">+${formatRp(m.monthIncome)}</strong></div>
            <div><span class="text-primary-container block">Keluar bulan ini</span><strong class="tabular-nums">-${formatRp(m.monthExpense)}</strong></div>
          </div>
        </section>

        <section class="grid grid-cols-3 gap-gutter-sm">
          ${ACCOUNTS.map(a => `
            <div class="bg-surface-card border border-outline-variant rounded-xl p-gutter-md flex flex-col gap-gutter-xs">
              <div class="flex items-center gap-gutter-xs text-primary">
                <span class="material-symbols-outlined text-[16px]">${a.ikon}</span>
                <span class="font-label text-label-sm truncate">${a.pendek}</span>
              </div>
              <strong class="font-title text-title-md tabular-nums truncate">${state.hideBalance ? '••••' : formatRp(m.accountBalances[a.id])}</strong>
            </div>
          `).join('')}
        </section>

        <section class="bg-secondary-container text-on-secondary-container rounded-xl p-gutter-lg flex flex-col gap-gutter-sm">
          <div class="flex items-center justify-between">
            <div>
              <span class="text-label-sm block">Aman belanja hari ini · <span class="capitalize">${esc(m.budgetTemplate)}</span></span>
              <strong class="font-headline text-headline-md tabular-nums">${formatRp(m.safePerDay)}</strong>
            </div>
            <span class="text-label-sm bg-surface-card px-gutter-md py-gutter-xs rounded-full text-primary">${m.daysLeft} hari tersisa</span>
          </div>
          ${m.isSavingToday ? `
            <div class="pt-gutter-xs border-t border-primary/15 text-label-sm text-primary flex items-center gap-gutter-xs">
              <span class="material-symbols-outlined text-[16px]">celebration</span>
              <span>Hemat <strong>${formatRp(m.savedToday)} (${m.savedTodayPct}%)</strong> hari ini dari target ${formatRp(m.dailyTarget)}/hari. Pertahankan!</span>
            </div>
          ` : `
            <div class="pt-gutter-xs border-t border-primary/15 text-label-sm text-on-surface-variant">
              <span>Pengeluaran hari ini ${formatRp(m.todayExpense)} dari target ${formatRp(m.dailyTarget)}/hari.</span>
            </div>
          `}
        </section>

        <section class="grid grid-cols-4 gap-gutter-sm text-center">
          <button type="button" onclick='openModal("tx", {jenis:"keluar"})' class="bg-surface-card border border-outline-variant rounded-xl p-gutter-md flex flex-col items-center gap-gutter-xs">
            <span class="w-10 h-10 rounded-lg bg-error-container text-error flex items-center justify-center"><span class="material-symbols-outlined">arrow_upward</span></span>
            <span class="font-label text-label-sm">Keluar</span>
          </button>
          <button type="button" onclick='openModal("tx", {jenis:"masuk"})' class="bg-surface-card border border-outline-variant rounded-xl p-gutter-md flex flex-col items-center gap-gutter-xs">
            <span class="w-10 h-10 rounded-lg bg-income-container text-income flex items-center justify-center"><span class="material-symbols-outlined">arrow_downward</span></span>
            <span class="font-label text-label-sm">Masuk</span>
          </button>
          <button type="button" onclick='openModal("transfer")' class="bg-surface-card border border-outline-variant rounded-xl p-gutter-md flex flex-col items-center gap-gutter-xs">
            <span class="w-10 h-10 rounded-lg bg-secondary-container text-primary flex items-center justify-center"><span class="material-symbols-outlined">swap_horiz</span></span>
            <span class="font-label text-label-sm">Pindah</span>
          </button>
          <button type="button" onclick="navigate('tagihan')" class="bg-surface-card border border-outline-variant rounded-xl p-gutter-md flex flex-col items-center gap-gutter-xs">
            <span class="w-10 h-10 rounded-lg bg-cat-bill-bg text-cat-bill-fg flex items-center justify-center"><span class="material-symbols-outlined">receipt_long</span></span>
            <span class="font-label text-label-sm">Tagihan</span>
          </button>
        </section>

        <form onsubmit="submitQuick(event)" class="bg-surface-card rounded-xl p-gutter-md border border-outline-variant flex gap-gutter-sm items-center">
          <span class="material-symbols-outlined text-primary text-[20px] pl-gutter-xs">bolt</span>
          <input id="q-in" type="text" placeholder="makan 15000" class="flex-1 border-0 bg-transparent text-body-md focus:ring-0 p-0">
          <button type="submit" class="bg-primary text-on-primary px-gutter-lg py-gutter-sm rounded-md font-label text-label-lg">Catat</button>
        </form>

        <section class="flex flex-col gap-gutter-sm">
          <div class="flex items-center justify-between">
            <h2 class="font-headline text-headline-md">Transaksi terbaru</h2>
            <button type="button" onclick="navigate('transaksi')" class="font-label text-label-sm text-primary">Lihat semua</button>
          </div>
          <div class="bg-surface-card rounded-xl border border-outline-variant divide-y divide-outline-variant">
            ${recent.map(t => renderTxRow(t, false)).join('') || '<p class="p-gutter-xl text-center text-body-md text-on-surface-variant">Belum ada transaksi. Coba ketik "makan 15000" di atas.</p>'}
          </div>
        </section>
      </div>`;
  } else if (state.route === 'transaksi') {
    const q = state.txSearch.toLowerCase();
    const list = [...state.data.transactions]
      .reverse()
      .filter(t => state.txFilter === 'semua' || t.jenis === state.txFilter)
      .filter(t => !q || String(t.catatan || '').toLowerCase().includes(q) || getCat(t.category_id).nama.toLowerCase().includes(q));

    const groups = {};
    list.forEach(t => {
      const k = String(t.tanggal).slice(0, 10);
      if (!groups[k]) groups[k] = [];
      groups[k].push(t);
    });

    root.innerHTML = `
      <header class="px-page-margin pt-gutter-xl pb-gutter-md flex items-center justify-between">
        <div class="flex items-center gap-gutter-sm">
          <button type="button" onclick="navigate('beranda')" class="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center"><span class="material-symbols-outlined">arrow_back</span></button>
          <h1 class="font-headline text-headline-lg">Transaksi</h1>
        </div>
        <button type="button" onclick='openModal("tx", {jenis:"keluar"})' class="bg-primary text-on-primary px-gutter-md py-gutter-sm rounded-md font-label text-label-sm">+ Tambah</button>
      </header>
      <div class="px-page-margin flex flex-col gap-gutter-md">
        <div class="grid grid-cols-4 bg-surface-container-low p-gutter-xs rounded-full border border-outline-variant">
          ${['semua', 'masuk', 'keluar', 'transfer'].map(tab => `
            <button type="button" onclick="state.txFilter='${tab}';render()" class="py-gutter-sm rounded-full font-label text-label-sm capitalize ${state.txFilter === tab ? 'bg-primary text-on-primary' : 'text-on-surface-variant'}">${tab}</button>
          `).join('')}
        </div>
        <input type="search" value="${esc(state.txSearch)}" oninput="state.txSearch=this.value;render()" placeholder="Cari catatan atau kategori..." class="w-full rounded-md border-outline-variant bg-surface-card text-body-md">
        ${Object.keys(groups).sort().reverse().map(dateKey => `
          <div class="flex flex-col gap-gutter-xs">
            <span class="font-label text-label-sm text-on-surface-variant px-gutter-xs">${formatDateID(dateKey)}</span>
            <div class="bg-surface-card rounded-xl border border-outline-variant divide-y divide-outline-variant">
              ${groups[dateKey].map(t => renderTxRow(t, true)).join('')}
            </div>
          </div>
        `).join('') || '<div class="bg-surface-card rounded-xl border border-outline-variant p-gutter-xl text-center text-on-surface-variant">Tidak ada transaksi yang cocok.</div>'}
      </div>`;
  } else if (state.route === 'analitik') {
    const outTx = state.data.transactions.filter(t => t.jenis === 'keluar');
    const byCat = {};
    let totalOut = 0;
    outTx.forEach(t => {
      const v = Number(t.nominal) || 0;
      totalOut += v;
      byCat[t.category_id] = (byCat[t.category_id] || 0) + v;
    });
    const topCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const savGrowth = m.currentSavingsGrowth;
    const savSign = savGrowth > 0 ? '+' : '';

    root.innerHTML = `
      <header class="px-page-margin pt-gutter-xl pb-gutter-md">
        <h1 class="font-headline text-headline-lg">Analitik</h1>
      </header>
      <div class="px-page-margin flex flex-col gap-gutter-lg">
        <section class="bg-surface-card rounded-xl border border-outline-variant p-gutter-xl flex flex-col gap-gutter-sm">
          <div class="flex items-center justify-between">
            <span class="text-label-sm text-on-surface-variant">Perkembangan Rekening Tabungan</span>
            <span class="px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${savGrowth >= 0 ? 'bg-income-container text-income' : 'bg-error-container text-error'}">${savSign}${savGrowth}% bulan ini</span>
          </div>
          <p class="font-display text-display-lg-mobile tabular-nums">${formatRp(m.accountBalances.rek_tabungan)}</p>
          <div class="mt-gutter-md h-44"><canvas id="chart-tabungan"></canvas></div>
        </section>

        <div class="grid grid-cols-3 bg-surface-container-low p-gutter-xs rounded-full border border-outline-variant">
          ${['minggu', 'bulan', 'tahun'].map(p => `
            <button type="button" onclick="state.analyticsPeriod='${p}';render()" class="py-gutter-sm rounded-full font-label text-label-lg capitalize ${state.analyticsPeriod === p ? 'bg-primary text-on-primary' : 'text-on-surface-variant'}">${p}</button>
          `).join('')}
        </div>
        <section class="bg-surface-card rounded-xl border border-outline-variant p-gutter-xl">
          <span class="text-label-sm text-on-surface-variant">Total pengeluaran (${state.analyticsPeriod} ini)</span>
          <p class="font-display text-display-lg-mobile tabular-nums mt-gutter-xs">${formatRp(totalOut)}</p>
          <div class="mt-gutter-lg h-48"><canvas id="chart-analitik"></canvas></div>
        </section>
        <section class="bg-surface-card rounded-xl border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 class="font-headline text-headline-md">Kategori terbesar</h2>
          ${topCats.map(([cid, val]) => {
            const c = getCat(cid);
            const pct = totalOut > 0 ? Math.round((val / totalOut) * 100) : 0;
            return `
              <div class="flex items-center justify-between gap-gutter-md">
                <div class="flex items-center gap-gutter-md">
                  <div class="w-9 h-9 rounded-lg ${c.bg} ${c.fg} flex items-center justify-center"><span class="material-symbols-outlined text-[18px]">${c.ikon}</span></div>
                  <div><div class="font-title text-title-md">${c.nama}</div><div class="text-label-sm text-on-surface-variant">${pct}% dari total</div></div>
                </div>
                <span class="font-title text-title-md tabular-nums">${formatRp(val)}</span>
              </div>`;
          }).join('') || '<p class="text-body-md text-on-surface-variant">Belum ada data pengeluaran.</p>'}
        </section>
      </div>`;

    const ctxSav = document.getElementById('chart-tabungan');
    if (ctxSav && window.Chart) {
      activeCharts.push(new Chart(ctxSav, {
        type: 'line',
        data: {
          labels: m.savingsHistory.map(h => h.label),
          datasets: [{
            label: 'Saldo Tabungan',
            data: m.savingsHistory.map(h => h.balance),
            borderColor: '#0B6B4F',
            backgroundColor: 'rgba(11, 107, 79, 0.12)',
            fill: true,
            tension: 0.35
          }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
      }));
    }

    const ctx = document.getElementById('chart-analitik');
    if (ctx && window.Chart) {
      activeCharts.push(new Chart(ctx, {
        type: 'bar',
        data: {
          labels: topCats.map(([cid]) => getCat(cid).nama),
          datasets: [{ data: topCats.map(([, v]) => v), backgroundColor: '#0B6B4F', borderRadius: 8 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
      }));
    }
  } else if (state.route === 'anggaran') {
    const outPeriod = state.data.transactions.filter(t => {
      const d = String(t.tanggal || '').slice(0, 10);
      return t.jenis === 'keluar' && d >= m.activeStart && d <= m.activeEnd;
    });
    const byCat = {};
    outPeriod.forEach(t => { byCat[t.category_id] = (byCat[t.category_id] || 0) + Number(t.nominal || 0); });
    const entries = Object.entries(byCat);

    root.innerHTML = `
      <header class="px-page-margin pt-gutter-xl pb-gutter-md flex items-center justify-between">
        <div>
          <h1 class="font-headline text-headline-lg">Anggaran</h1>
          <span class="text-label-sm text-on-surface-variant capitalize">${esc(m.budgetTemplate)} · ${formatDateID(m.activeStart)} – ${formatDateID(m.activeEnd)}</span>
        </div>
        <button type="button" onclick='openModal("budget")' class="bg-secondary-container text-on-secondary-container px-gutter-md py-gutter-sm rounded-md font-label text-label-sm">Atur batas</button>
      </header>
      <div class="px-page-margin flex flex-col gap-gutter-lg">
        ${m.isSavingToday ? `
          <div class="p-gutter-lg rounded-xl bg-income-container text-income flex items-center gap-gutter-md">
            <span class="material-symbols-outlined">celebration</span>
            <span class="text-label-md">Keren! Hari ini kamu hemat <strong>${formatRp(m.savedToday)} (${m.savedTodayPct}%)</strong> dari target harian ${formatRp(m.dailyTarget)}.</span>
          </div>` : ''}
        ${m.budgetPct >= 80 ? `
          <div class="p-gutter-lg rounded-xl ${m.budgetPct >= 100 ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container'} flex items-center gap-gutter-md">
            <span class="material-symbols-outlined">warning</span>
            <span class="text-label-md">${m.budgetPct >= 100 ? 'Anggaran periode ini sudah terlampaui!' : 'Pemakaian anggaran sudah mencapai ' + m.budgetPct + '%.'}</span>
          </div>` : ''}
        <section class="bg-surface-card rounded-xl border border-outline-variant p-gutter-xl flex flex-col gap-gutter-md">
          <div class="flex justify-between items-baseline">
            <span class="text-label-lg text-on-surface-variant">Batas periode aktif</span>
            <span class="font-headline text-headline-md tabular-nums">${formatRp(m.monthlyBudget)}</span>
          </div>
          <div class="w-full h-3 rounded-full bg-surface-container-low overflow-hidden">
            <div class="h-full rounded-full ${m.budgetPct >= 100 ? 'bg-error' : (m.budgetPct >= 80 ? 'bg-warning' : 'bg-primary')}" style="width:${Math.min(100, m.budgetPct)}%"></div>
          </div>
          <div class="flex justify-between text-label-sm text-on-surface-variant">
            <span>Terpakai: <strong class="text-on-surface">${formatRp(m.periodExpense)}</strong></span>
            <span>Sisa: <strong class="text-primary">${formatRp(m.remainingBudget)}</strong></span>
          </div>
          <div class="pt-gutter-xs border-t border-outline-variant flex justify-between text-label-sm text-on-surface-variant">
            <span>Aman belanja hari ini: <strong class="text-primary">${formatRp(m.safePerDay)}</strong></span>
            <span>${m.daysLeft} hari tersisa</span>
          </div>
        </section>
        <section class="bg-surface-card rounded-xl border border-outline-variant p-gutter-xl">
          <h2 class="font-headline text-headline-md mb-gutter-md">Sebaran kategori</h2>
          ${entries.length ? `<div class="h-52"><canvas id="chart-anggaran"></canvas></div>` : `<p class="text-body-md text-on-surface-variant text-center py-gutter-lg">Belum ada pengeluaran di periode ini.</p>`}
        </section>
        ${m.pastPeriods.length ? `
          <section class="bg-surface-card rounded-xl border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 class="font-headline text-headline-md">Riwayat periode sebelumnya</h2>
            <div class="divide-y divide-outline-variant">
              ${m.pastPeriods.map(p => `
                <div class="py-gutter-sm flex items-center justify-between gap-gutter-md">
                  <div>
                    <div class="font-title text-title-sm">${formatDateID(p.start)} – ${formatDateID(p.end)}</div>
                    <div class="text-label-sm text-on-surface-variant">Terpakai ${formatRp(p.spent)} (${p.pct}%)</div>
                  </div>
                  <span class="px-gutter-sm py-gutter-xs rounded-full text-label-sm font-label ${p.spent <= p.limit ? 'bg-income-container text-income' : 'bg-error-container text-error'}">
                    ${p.spent <= p.limit ? `Hemat ${formatRp(p.saved)}` : `Lebih ${formatRp(p.spent - p.limit)}`}
                  </span>
                </div>
              `).join('')}
            </div>
          </section>` : ''}
      </div>`;

    const ctx = document.getElementById('chart-anggaran');
    if (ctx && window.Chart && entries.length) {
      activeCharts.push(new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: entries.map(([cid]) => getCat(cid).nama),
          datasets: [{ data: entries.map(([, v]) => v), backgroundColor: entries.map(([cid]) => getCat(cid).hex) }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }));
    }
  } else if (state.route === 'target') {
    root.innerHTML = `
      <header class="px-page-margin pt-gutter-xl pb-gutter-md flex items-center justify-between">
        <h1 class="font-headline text-headline-lg">Target</h1>
        <button type="button" onclick='openModal("goal")' class="bg-primary text-on-primary px-gutter-md py-gutter-sm rounded-md font-label text-label-sm">+ Target</button>
      </header>
      <div class="px-page-margin flex flex-col gap-gutter-lg">
        <div class="rounded-xl overflow-hidden border border-outline-variant bg-surface-card">
          <img src="./images/banner_target_mountain.jpg" onerror="this.style.display='none'" alt="Target Tabungan" class="w-full h-36 object-cover">
        </div>
        ${(state.data.goals || []).map(g => {
          const pct = g.target > 0 ? Math.min(100, Math.round((Number(g.terkumpul || 0) / Number(g.target)) * 100)) : 0;
          const gJson = JSON.stringify(g).replace(/'/g, '&apos;');
          return `
            <div class="bg-surface-card rounded-xl border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <div class="flex justify-between items-start gap-gutter-sm">
                <div class="min-w-0">
                  <h2 class="font-title text-title-md truncate">${esc(g.nama)}</h2>
                  <span class="text-label-sm text-on-surface-variant">Target: ${esc(g.tanggal_tujuan || '-')}</span>
                </div>
                <div class="flex items-center gap-gutter-xs shrink-0">
                  <button type="button" onclick='openModal("goal", ${gJson})' aria-label="Sunting" class="w-8 h-8 rounded-full hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant"><span class="material-symbols-outlined text-[18px]">edit</span></button>
                  <button type="button" onclick="deleteGoal('${esc(g.id)}','${esc(g.nama)}')" aria-label="Hapus" class="w-8 h-8 rounded-full hover:bg-error-container flex items-center justify-center text-error"><span class="material-symbols-outlined text-[18px]">delete</span></button>
                </div>
              </div>
              <div class="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden"><div class="h-full bg-primary rounded-full" style="width:${pct}%"></div></div>
              <div class="flex justify-between text-label-sm"><span class="text-primary font-label">${formatRp(g.terkumpul)} (${pct}%)</span><span class="text-on-surface-variant">${formatRp(g.target)}</span></div>
              <div class="grid grid-cols-2 gap-gutter-sm pt-gutter-xs border-t border-outline-variant">
                <button type="button" onclick='openModal("goalAdjust", {id:"${esc(g.id)}", nama:"${esc(g.nama)}", mode:"deposit"})' class="bg-secondary-container text-on-secondary-container py-gutter-xs rounded-md font-label text-label-sm">+ Setor</button>
                <button type="button" onclick='openModal("goalAdjust", {id:"${esc(g.id)}", nama:"${esc(g.nama)}", mode:"withdraw"})' class="bg-surface-container-low text-on-surface py-gutter-xs rounded-md font-label text-label-sm border border-outline-variant">- Pakai Dana</button>
              </div>
            </div>`;
        }).join('') || '<div class="bg-surface-card rounded-xl border border-outline-variant p-gutter-xl text-center text-on-surface-variant">Belum ada target tabungan. Tekan "+ Target" untuk membuat.</div>'}
      </div>`;
  } else if (state.route === 'tagihan') {
    root.innerHTML = `
      <header class="px-page-margin pt-gutter-xl pb-gutter-md flex items-center justify-between">
        <div class="flex items-center gap-gutter-sm">
          <button type="button" onclick="navigate('beranda')" class="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center"><span class="material-symbols-outlined">arrow_back</span></button>
          <h1 class="font-headline text-headline-lg">Tagihan</h1>
        </div>
        <button type="button" onclick='openModal("bill")' class="bg-primary text-on-primary px-gutter-md py-gutter-sm rounded-md font-label text-label-sm">+ Tagihan</button>
      </header>
      <div class="px-page-margin flex flex-col gap-gutter-md">
        ${(state.data.bills || []).map(b => {
          const lunas = Boolean(b.lunas === true || b.lunas === 'true');
          return `
            <div class="bg-surface-card rounded-xl border border-outline-variant p-gutter-lg flex items-center justify-between">
              <div>
                <h2 class="font-title text-title-md">${esc(b.nama)}</h2>
                <span class="text-label-sm text-on-surface-variant">Jatuh tempo: ${esc(b.jatuh_tempo)} · ${formatRp(b.nominal)}</span>
              </div>
              <button type="button" onclick="toggleBill('${esc(b.id)}', ${!lunas})" class="px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${lunas ? 'bg-income-container text-income' : 'bg-warning-container text-on-warning-container'}">
                ${lunas ? 'Lunas' : 'Belum'}
              </button>
            </div>`;
        }).join('') || '<div class="bg-surface-card rounded-xl border border-outline-variant p-gutter-xl text-center text-on-surface-variant">Belum ada tagihan rutin.</div>'}
      </div>`;
  } else if (state.route === 'investasi') {
    const invs = state.data.investments || [];
    root.innerHTML = `
      <header class="px-page-margin pt-gutter-xl pb-gutter-md flex items-center justify-between">
        <div class="flex items-center gap-gutter-sm">
          <button type="button" onclick="navigate('profil')" class="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center"><span class="material-symbols-outlined">arrow_back</span></button>
          <h1 class="font-headline text-headline-lg">Investasi</h1>
        </div>
        <button type="button" onclick='openModal("invest")' class="bg-primary text-on-primary px-gutter-md py-gutter-sm rounded-md font-label text-label-sm">Perbarui nilai</button>
      </header>
      <div class="px-page-margin flex flex-col gap-gutter-lg">
        <section class="rounded-xl bg-gradient-to-br from-primary to-primary-deep text-on-primary p-gutter-xl">
          <span class="text-label-lg text-primary-container">Total nilai aset</span>
          <p class="font-display text-display-lg-mobile tabular-nums mt-gutter-xs">${formatRp(m.movedToInvest)}</p>
        </section>
        <div class="bg-surface-card rounded-xl border border-outline-variant divide-y divide-outline-variant">
          ${invs.map(i => `
            <div class="p-gutter-lg flex justify-between items-center">
              <div><div class="font-title text-title-md">${esc(i.nama)}</div><div class="text-label-sm text-on-surface-variant">${esc(i.jenis)} · ${esc(i.tanggal)}</div></div>
              <span class="font-title text-title-md tabular-nums">${formatRp(i.nilai)}</span>
            </div>`).join('') || '<p class="p-gutter-xl text-center text-on-surface-variant">Belum ada catatan aset investasi.</p>'}
        </div>
      </div>`;
  } else if (state.route === 'pengingat') {
    const items = [
      { key: 'notif_catat_harian', title: 'Catat harian (21.00 WIB)', desc: 'Ingatkan jika belum ada catatan hari ini' },
      { key: 'notif_tagihan', title: 'Pengingat tagihan (H-3 & H-1)', desc: 'Kirim pengingat sebelum jatuh tempo' },
      { key: 'notif_anggaran', title: 'Peringatan anggaran (80% & 100%)', desc: 'Tampilkan tanda batas anggaran bulanan' },
      { key: 'notif_target', title: 'Setoran target saat gajian', desc: 'Ingatkan tiap tanggal gajian' },
      { key: 'notif_ringkasan', title: 'Ringkasan mingguan & bulanan', desc: 'Laporan tiap Minggu malam & tanggal 1' },
      { key: 'notif_cadangan', title: 'Pengingat cadangan data', desc: 'Ingatkan ekspor cadangan berkala' }
    ];
    root.innerHTML = `
      <header class="px-page-margin pt-gutter-xl pb-gutter-md flex items-center gap-gutter-sm">
        <button type="button" onclick="navigate('profil')" class="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center"><span class="material-symbols-outlined">arrow_back</span></button>
        <h1 class="font-headline text-headline-lg">Pengingat</h1>
      </header>
      <div class="px-page-margin flex flex-col gap-gutter-sm">
        <div class="bg-surface-card rounded-xl border border-outline-variant divide-y divide-outline-variant">
          ${items.map(it => {
            const on = String(state.data.settings?.[it.key]) === 'true';
            return `
              <div class="p-gutter-lg flex items-center justify-between gap-gutter-md">
                <div><div class="font-title text-title-md">${it.title}</div><div class="text-label-sm text-on-surface-variant">${it.desc}</div></div>
                <button type="button" onclick="toggleSetting('${it.key}', ${!on})" class="w-12 h-7 rounded-full p-1 transition-colors ${on ? 'bg-primary' : 'bg-surface-container-high'}">
                  <span class="block w-5 h-5 rounded-full bg-surface-card transition-transform ${on ? 'translate-x-5' : ''}"></span>
                </button>
              </div>`;
          }).join('')}
        </div>
      </div>`;
  } else if (state.route === 'profil') {
    root.innerHTML = `
      <header class="px-page-margin pt-gutter-xl pb-gutter-md">
        <h1 class="font-headline text-headline-lg">Profil</h1>
      </header>
      <div class="px-page-margin flex flex-col gap-gutter-lg">
        <section class="bg-surface-card rounded-xl border border-outline-variant p-gutter-xl flex items-center gap-gutter-lg">
          <img src="./images/avatar_akhdan.jpg" alt="Avatar" class="w-14 h-14 rounded-full object-cover border border-outline-variant">
          <div>
            <h2 class="font-headline text-headline-md">${esc(state.user?.name || 'Pengguna')}</h2>
            <span class="text-label-sm text-on-surface-variant">ID: ${esc(state.user?.id || '-')}</span>
          </div>
        </section>

        <section class="bg-surface-card rounded-xl border border-outline-variant p-gutter-xl flex items-center justify-between">
          <div>
            <span class="text-label-sm text-on-surface-variant">Skor kesehatan keuangan</span>
            <h2 class="font-headline text-headline-md mt-gutter-xs">${m.health.ready ? `${m.health.score}/100 · ${m.health.label}` : 'Data belum cukup'}</h2>
            <span class="text-label-sm text-on-surface-variant">${m.health.ready ? 'Berdasarkan 4 pilar keuangan' : `Catat ${m.health.days}/14 hari untuk membuka skor`}</span>
          </div>
          <div class="w-14 h-14 rounded-full border-4 border-primary flex items-center justify-center font-headline text-headline-md text-primary">
            ${m.health.ready ? m.health.score : '—'}
          </div>
        </section>

        <div class="bg-surface-card rounded-xl border border-outline-variant divide-y divide-outline-variant">
          <button type="button" onclick="navigate('pengingat')" class="w-full p-gutter-lg flex items-center justify-between text-left">
            <span class="flex items-center gap-gutter-md font-title text-title-md"><span class="material-symbols-outlined text-primary">notifications</span>Pengingat</span>
            <span class="material-symbols-outlined text-on-surface-variant">chevron_right</span>
          </button>
          <button type="button" onclick="navigate('investasi')" class="w-full p-gutter-lg flex items-center justify-between text-left">
            <span class="flex items-center gap-gutter-md font-title text-title-md"><span class="material-symbols-outlined text-primary">trending_up</span>Investasi</span>
            <span class="material-symbols-outlined text-on-surface-variant">chevron_right</span>
          </button>
          <button type="button" onclick='openModal("backup")' class="w-full p-gutter-lg flex items-center justify-between text-left">
            <span class="flex items-center gap-gutter-md font-title text-title-md"><span class="material-symbols-outlined text-primary">cloud_download</span>Cadangan data</span>
            <span class="material-symbols-outlined text-on-surface-variant">chevron_right</span>
          </button>
        </div>

        <button type="button" onclick="logoutApp()" class="w-full bg-error-container text-on-error-container py-gutter-md rounded-md font-label text-label-lg">Keluar</button>
      </div>`;
  }

  // Render Modal Overlay if open
  if (state.modal) {
    const mDiv = document.createElement('div');
    mDiv.className = 'fixed inset-0 z-50 bg-on-surface/40 flex items-end justify-center';
    mDiv.innerHTML = renderModalContent(state.modal, m);
    root.appendChild(mDiv);
  }
}

function renderModalContent(modal, metrics) {
  const wrapStart = `<div class="w-full max-w-[430px] bg-surface-card rounded-t-xl p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto">`;
  const header = (title) => `<div class="flex items-center justify-between"><h2 class="font-headline text-headline-md">${title}</h2><button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center"><span class="material-symbols-outlined text-[18px]">close</span></button></div>`;

  if (modal.type === 'tx') {
    const d = modal.data || {};
    const jenis = d.jenis || 'keluar';
    const rek = d.rekening || 'rek_gaji';
    const cats = getAllCategories().filter(c => c.id !== 'cat_transfer');
    return `${wrapStart}${header(d.id ? 'Edit transaksi' : 'Tambah transaksi')}
      <form onsubmit="saveTxModal(event)" class="flex flex-col gap-gutter-md">
        <input type="hidden" name="tx_id" value="${esc(d.id || '')}">
        <input type="hidden" name="jam" value="${esc(d.jam || '')}">
        <div class="grid grid-cols-2 gap-gutter-sm">
          <label class="flex items-center gap-gutter-xs p-gutter-md rounded-md border border-outline-variant"><input type="radio" name="jenis" value="keluar" ${jenis === 'keluar' ? 'checked' : ''}><span>Keluar</span></label>
          <label class="flex items-center gap-gutter-xs p-gutter-md rounded-md border border-outline-variant"><input type="radio" name="jenis" value="masuk" ${jenis === 'masuk' ? 'checked' : ''}><span>Masuk</span></label>
        </div>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Rekening</span>
          <select name="rekening" class="rounded-md border-outline-variant">
            ${ACCOUNTS.map(a => `<option value="${a.id}" ${rek === a.id ? 'selected' : ''}>${a.nama}</option>`).join('')}
          </select>
        </label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Nominal (Rp)</span><input name="nominal" type="text" inputmode="numeric" oninput="formatRupiahInput(this)" required value="${esc(formatInputDigits(d.nominal || ''))}" placeholder="15.000" class="rounded-md border-outline-variant"></label>
        <div class="flex flex-col gap-gutter-xs">
          <div class="flex items-center justify-between">
            <span class="font-label text-label-sm">Kategori</span>
            <button type="button" onclick='openModal("category", {returnToTx:true})' class="text-label-sm font-label text-primary">+ Kategori baru</button>
          </div>
          <select name="category_id" class="rounded-md border-outline-variant">
            ${cats.map(c => `<option value="${c.id}" ${d.category_id === c.id ? 'selected' : ''}>${esc(c.nama)} (${c.jenis === 'masuk' ? 'Masuk' : 'Keluar'})</option>`).join('')}
          </select>
        </div>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Tanggal</span><input name="tanggal" type="date" value="${esc(String(d.tanggal || todayWIB(0)).slice(0, 10))}" class="rounded-md border-outline-variant"></label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Catatan</span><input name="catatan" type="text" value="${esc(d.catatan || '')}" placeholder="Makan siang" class="rounded-md border-outline-variant"></label>
        <button type="submit" class="w-full bg-primary text-on-primary py-gutter-md rounded-md font-label text-label-lg">Simpan</button>
      </form></div>`;
  }
  if (modal.type === 'category') {
    const iconOpts = [
      { id: 'label', label: 'Umum' },
      { id: 'coffee', label: 'Kopi / Jajan' },
      { id: 'school', label: 'Pendidikan' },
      { id: 'home', label: 'Rumah' },
      { id: 'pets', label: 'Peliharaan' },
      { id: 'sports_esports', label: 'Hiburan' },
      { id: 'redeem', label: 'Hadiah' },
      { id: 'work', label: 'Kerja / Bisnis' }
    ];
    return `${wrapStart}${header('Tambah kategori baru')}
      <form onsubmit="saveCategoryModal(event)" class="flex flex-col gap-gutter-md">
        <div class="grid grid-cols-2 gap-gutter-sm">
          <label class="flex items-center gap-gutter-xs p-gutter-md rounded-md border border-outline-variant"><input type="radio" name="jenis" value="keluar" checked><span>Pengeluaran</span></label>
          <label class="flex items-center gap-gutter-xs p-gutter-md rounded-md border border-outline-variant"><input type="radio" name="jenis" value="masuk"><span>Pemasukan</span></label>
        </div>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Nama kategori</span><input name="nama" type="text" required placeholder="Contoh: Kopi, Cicilan, Freelance" class="rounded-md border-outline-variant"></label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Ikon</span>
          <select name="ikon" class="rounded-md border-outline-variant">
            ${iconOpts.map(o => `<option value="${o.id}">${o.label}</option>`).join('')}
          </select>
        </label>
        <button type="submit" class="w-full bg-primary text-on-primary py-gutter-md rounded-md font-label text-label-lg">Simpan kategori</button>
      </form></div>`;
  }
  if (modal.type === 'transfer') {
    return `${wrapStart}${header('Pindah Dana Antar Rekening')}
      <form onsubmit="saveTransferModal(event)" class="flex flex-col gap-gutter-md">
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Dari Rekening</span>
          <select name="dari" class="rounded-md border-outline-variant">
            ${ACCOUNTS.map(a => `<option value="${a.id}" ${a.id === 'rek_gaji' ? 'selected' : ''}>${a.nama}</option>`).join('')}
          </select>
        </label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Ke Rekening</span>
          <select name="ke" class="rounded-md border-outline-variant">
            ${ACCOUNTS.map(a => `<option value="${a.id}" ${a.id === 'rek_tabungan' ? 'selected' : ''}>${a.nama}</option>`).join('')}
          </select>
        </label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Nominal (Rp)</span><input name="nominal" type="text" inputmode="numeric" oninput="formatRupiahInput(this)" required placeholder="500.000" class="rounded-md border-outline-variant"></label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Tanggal</span><input name="tanggal" type="date" value="${todayWIB(0)}" class="rounded-md border-outline-variant"></label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Catatan (opsional)</span><input name="catatan" type="text" placeholder="Sisihkan tabungan bulan ini" class="rounded-md border-outline-variant"></label>
        <button type="submit" class="w-full bg-primary text-on-primary py-gutter-md rounded-md font-label text-label-lg">Pindahkan Dana</button>
      </form></div>`;
  }
  if (modal.type === 'budget') {
    const tpl = metrics.budgetTemplate || 'bulanan';
    return `${wrapStart}${header('Atur batas & periode anggaran')}
      <form id="budget-form" onsubmit="saveBudgetModal(event)" class="flex flex-col gap-gutter-md">
        <input type="hidden" name="budget_template" value="${esc(tpl)}">
        <div class="flex flex-col gap-gutter-xs">
          <span class="font-label text-label-sm">Template periode</span>
          <div class="grid grid-cols-4 gap-gutter-xs">
            ${['harian', 'mingguan', 'bulanan', 'kustom'].map(t => `
              <button type="button" data-budget-tpl="${t}" onclick="applyBudgetTemplate('${t}')" class="py-gutter-xs rounded-md font-label text-label-sm border capitalize ${tpl === t ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container-low text-on-surface-variant border-outline-variant'}">${t}</button>
            `).join('')}
          </div>
        </div>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Batas pengeluaran periode ini (Rp)</span><input name="batas_periode" type="text" inputmode="numeric" oninput="formatRupiahInput(this)" required value="${esc(formatInputDigits(metrics.monthlyBudget))}" placeholder="1.000.000" class="rounded-md border-outline-variant"></label>
        <div class="grid grid-cols-2 gap-gutter-sm">
          <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Dari tanggal</span><input name="budget_mulai" type="date" value="${esc(metrics.activeStart)}" class="rounded-md border-outline-variant"></label>
          <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Sampai tanggal</span><input name="budget_selesai" type="date" value="${esc(metrics.activeEnd)}" class="rounded-md border-outline-variant"></label>
        </div>
        <p class="text-label-sm text-on-surface-variant">Saat periode berakhir, riwayat otomatis turun ke bawah dan periode baru dimulai dengan batas yang sama kecuali Anda ubah.</p>
        <button type="submit" class="w-full bg-primary text-on-primary py-gutter-md rounded-md font-label text-label-lg">Simpan batas</button>
      </form></div>`;
  }
  if (modal.type === 'goal') {
    const g = modal.data || {};
    return `${wrapStart}${header(g.id ? 'Sunting target tabungan' : 'Tambah target tabungan')}
      <form onsubmit="saveGoalModal(event)" class="flex flex-col gap-gutter-md">
        <input type="hidden" name="goal_id" value="${esc(g.id || '')}">
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Nama target</span><input name="nama" type="text" required value="${esc(g.nama || '')}" placeholder="Dana Darurat" class="rounded-md border-outline-variant"></label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Nominal target (Rp)</span><input name="target" type="text" inputmode="numeric" oninput="formatRupiahInput(this)" required value="${esc(formatInputDigits(g.target || ''))}" placeholder="10.000.000" class="rounded-md border-outline-variant"></label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Sudah terkumpul (Rp)</span><input name="terkumpul" type="text" inputmode="numeric" oninput="formatRupiahInput(this)" value="${esc(formatInputDigits(g.terkumpul != null ? g.terkumpul : 0))}" placeholder="0" class="rounded-md border-outline-variant"></label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Tanggal tujuan</span><input name="tanggal_tujuan" type="date" value="${esc(String(g.tanggal_tujuan || '').slice(0, 10))}" class="rounded-md border-outline-variant"></label>
        <button type="submit" class="w-full bg-primary text-on-primary py-gutter-md rounded-md font-label text-label-lg">${g.id ? 'Simpan perubahan' : 'Simpan target'}</button>
      </form></div>`;
  }
  if (modal.type === 'goalAdjust') {
    const d = modal.data || {};
    const isWithdraw = d.mode === 'withdraw';
    return `${wrapStart}${header(isWithdraw ? `Pakai dana: ${esc(d.nama)}` : `Setor ke: ${esc(d.nama)}`)}
      <form onsubmit="saveGoalAdjustModal(event)" class="flex flex-col gap-gutter-md">
        <input type="hidden" name="goal_id" value="${esc(d.id || '')}">
        <input type="hidden" name="mode" value="${esc(d.mode || 'deposit')}">
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">${isWithdraw ? 'Nominal dana terpakai / ditarik (Rp)' : 'Nominal setoran (Rp)'}</span><input name="nominal" type="text" inputmode="numeric" oninput="formatRupiahInput(this)" required placeholder="250.000" class="rounded-md border-outline-variant"></label>
        <button type="submit" class="w-full ${isWithdraw ? 'bg-error text-on-error' : 'bg-primary text-on-primary'} py-gutter-md rounded-md font-label text-label-lg">${isWithdraw ? 'Kurangi dana target' : 'Tambah setoran'}</button>
      </form></div>`;
  }
  if (modal.type === 'bill') {
    return `${wrapStart}${header('Tambah tagihan')}
      <form onsubmit="saveBillModal(event)" class="flex flex-col gap-gutter-md">
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Nama tagihan</span><input name="nama" type="text" required placeholder="Internet & WiFi" class="rounded-md border-outline-variant"></label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Nominal (Rp)</span><input name="nominal" type="text" inputmode="numeric" oninput="formatRupiahInput(this)" required placeholder="350.000" class="rounded-md border-outline-variant"></label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Tanggal jatuh tempo</span><input name="jatuh_tempo" type="date" required value="${todayWIB(3)}" class="rounded-md border-outline-variant"></label>
        <button type="submit" class="w-full bg-primary text-on-primary py-gutter-md rounded-md font-label text-label-lg">Simpan tagihan</button>
      </form></div>`;
  }
  if (modal.type === 'invest') {
    return `${wrapStart}${header('Perbarui nilai investasi')}
      <form onsubmit="saveInvestModal(event)" class="flex flex-col gap-gutter-md">
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Nama aset</span><input name="nama" type="text" required placeholder="Reksa Dana Pasar Uang" class="rounded-md border-outline-variant"></label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Jenis</span><input name="jenis" type="text" required placeholder="Reksa Dana / Emas / Saham" class="rounded-md border-outline-variant"></label>
        <label class="flex flex-col gap-gutter-xs"><span class="font-label text-label-sm">Nilai saat ini (Rp)</span><input name="nilai" type="text" inputmode="numeric" oninput="formatRupiahInput(this)" required placeholder="5.000.000" class="rounded-md border-outline-variant"></label>
        <button type="submit" class="w-full bg-primary text-on-primary py-gutter-md rounded-md font-label text-label-lg">Simpan nilai</button>
      </form></div>`;
  }
  if (modal.type === 'backup') {
    return `${wrapStart}${header('Cadangan & Impor Data')}
      <div class="flex flex-col gap-gutter-md">
        <button type="button" onclick="exportCSV()" class="w-full bg-secondary-container text-on-secondary-container py-gutter-md rounded-md font-label text-label-lg">Unduh CSV</button>
        <button type="button" onclick="exportJSON()" class="w-full bg-secondary-container text-on-secondary-container py-gutter-md rounded-md font-label text-label-lg">Unduh JSON</button>
        <label class="w-full border border-dashed border-outline rounded-md p-gutter-lg text-center cursor-pointer">
          <span class="font-label text-label-md text-primary block">Impor JSON / Cadangan Buku Kas</span>
          <input type="file" accept=".json" onchange="handleImportFile(this)" class="hidden">
        </label>
      </div></div>`;
  }
  return '';
}

window.addEventListener('online', syncOfflineQueue);
window.addEventListener('offline', updateStatusBanner);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
(function init() {
  state.token = localStorage.getItem(STORAGE_KEYS.token);
  const u = localStorage.getItem(STORAGE_KEYS.user);
  if (u) state.user = JSON.parse(u);
  const c = localStorage.getItem(STORAGE_KEYS.cache);
  if (c) state.data = JSON.parse(c);
  if (state.token) {
    state.route = 'beranda';
    refreshFromServer();
  }
  updateStatusBanner();
  render();
})();
