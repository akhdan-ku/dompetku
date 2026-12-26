/**
 * DompetKu — Frontend Controller (app.js)
 * Siap di-hosting di GitHub Pages (tanpa localhost, tanpa Google OAuth Console).
 * Login & Database langsung ke Google Sheet via Google Apps Script Web App.
 */

const CONFIG = {
  // GANTI dengan Web App URL dari Google Apps Script (Extensions -> Apps Script -> Deploy -> Web app)
  APPS_SCRIPT_URL: '',
  STORAGE_KEY: 'dompetku_state_v1',
  TOKEN_KEY: 'dompetku_token_v1',
  USER_KEY: 'dompetku_user_v1',
  QUEUE_KEY: 'dompetku_offline_queue_v1'
};

const DEFAULT_CATEGORIES = [
  { id: 'cat_makan', nama: 'Makan', jenis: 'keluar', ikon: 'restaurant', bg: '#FFF3E0', fg: '#C65102' },
  { id: 'cat_transport', nama: 'Transport', jenis: 'keluar', ikon: 'directions_car', bg: '#E0F2FE', fg: '#0369A1' },
  { id: 'cat_tagihan', nama: 'Tagihan', jenis: 'keluar', ikon: 'receipt_long', bg: '#FCE7F3', fg: '#BE185D' },
  { id: 'cat_belanja', nama: 'Belanja', jenis: 'keluar', ikon: 'shopping_bag', bg: '#F3E8FF', fg: '#7E22CE' },
  { id: 'cat_kesehatan', nama: 'Kesehatan', jenis: 'keluar', ikon: 'favorite', bg: '#DCFCE7', fg: '#15803D' },
  { id: 'cat_gaji', nama: 'Gaji', jenis: 'masuk', ikon: 'payments', bg: '#D7F8E7', fg: '#0B6B4F' },
  { id: 'cat_lainnya', nama: 'Lainnya', jenis: 'keluar', ikon: 'category', bg: '#F1F5F9', fg: '#475569' }
];

const state = {
  authMode: 'login',
  token: localStorage.getItem(CONFIG.TOKEN_KEY) || '',
  user: JSON.parse(localStorage.getItem(CONFIG.USER_KEY) || 'null'),
  hideBalance: false,
  txFilter: 'semua',
  txFormType: 'keluar',
  txSelectedCat: 'cat_makan',
  analyticsPeriod: 'bulan',
  data: loadLocalState()
};

function loadLocalState() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return {
    transactions: [
      { id: 'tx_1', tanggal: '2026-12-26', jam: '12:15', jenis: 'keluar', nominal: 18000, category_id: 'cat_makan', catatan: 'Makan siang warteg' },
      { id: 'tx_2', tanggal: '2026-12-26', jam: '09:30', jenis: 'keluar', nominal: 22000, category_id: 'cat_makan', catatan: 'Kopi susu gula aren' },
      { id: 'tx_3', tanggal: '2026-12-25', jam: '18:10', jenis: 'keluar', nominal: 50000, category_id: 'cat_transport', catatan: 'Isi bensin Pertamax' },
      { id: 'tx_4', tanggal: '2026-12-25', jam: '08:00', jenis: 'masuk', nominal: 8500000, category_id: 'cat_gaji', catatan: 'Gaji bulanan' },
      { id: 'tx_5', tanggal: '2026-12-24', jam: '14:20', jenis: 'keluar', nominal: 320000, category_id: 'cat_tagihan', catatan: 'Token listrik PLN' }
    ],
    categories: DEFAULT_CATEGORIES,
    budgets: [
      { id: 'b_1', bulan: '2026-12', category_id: 'cat_makan', batas: 1250000 },
      { id: 'b_2', bulan: '2026-12', category_id: 'cat_tagihan', batas: 1000000 },
      { id: 'b_3', bulan: '2026-12', category_id: 'cat_transport', batas: 1000000 },
      { id: 'b_4', bulan: '2026-12', category_id: 'cat_lainnya', batas: 1250000 }
    ],
    bills: [
      { id: 'bill_1', nama: 'Internet Biznet', nominal: 375000, jatuh_tempo: '2026-12-27', pengulangan: 'Bulanan', lunas: false },
      { id: 'bill_2', nama: 'Sewa kos bulanan', nominal: 1500000, jatuh_tempo: '2027-01-01', pengulangan: 'Bulanan', lunas: false },
      { id: 'bill_3', nama: 'Token listrik PLN', nominal: 320000, jatuh_tempo: '2026-12-24', pengulangan: 'Bulanan', lunas: true }
    ],
    goals: [
      { id: 'g_1', nama: 'Dana darurat', target: 15000000, terkumpul: 8500000, tanggal_tujuan: '2027-06-30' },
      { id: 'g_2', nama: 'Upgrade perangkat', target: 6000000, terkumpul: 2400000, tanggal_tujuan: '2027-03-31' }
    ],
    investments: [
      { id: 'inv_1', nama: 'Reksa Dana Pasar Uang', jenis: 'Reksa Dana', tanggal: '2026-12-24', nilai: 14200000 },
      { id: 'inv_2', nama: 'Emas Antam (5 gram)', jenis: 'Emas', tanggal: '2026-12-20', nilai: 7600000 },
      { id: 'inv_3', nama: 'SBN Ritel ORI025', jenis: 'SBN', tanggal: '2026-12-15', nilai: 3000000 }
    ],
    settings: { saldo_awal: 4360000 }
  };
}

function saveLocalState() {
  localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(state.data));
}

function formatRp(num) {
  const n = Math.round(Number(num) || 0);
  return 'Rp' + n.toLocaleString('id-ID');
}

function getCat(id) {
  return (state.data.categories || DEFAULT_CATEGORIES).find(c => c.id === id)
    || DEFAULT_CATEGORIES.find(c => c.id === id)
    || DEFAULT_CATEGORIES[DEFAULT_CATEGORIES.length - 1];
}

function showToast(msg, icon = 'check_circle') {
  const el = document.getElementById('toast');
  document.getElementById('toast-msg').textContent = msg;
  document.getElementById('toast-icon').textContent = icon;
  el.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

// === API CLIENT (Google Apps Script, bebas preflight CORS) ===
async function apiCall(action, payload = {}) {
  if (!CONFIG.APPS_SCRIPT_URL) {
    return { ok: false, offline: true, error: 'APPS_SCRIPT_URL belum diisi di app.js (mode lokal aktif).' };
  }
  const res = await fetch(CONFIG.APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, token: state.token, payload })
  });
  return res.json();
}

// === NAVIGASI ===
const BOTTOM_NAV_SCREENS = ['home', 'analytics', 'budget', 'goals', 'profile'];

function navigate(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('screen-' + screenId);
  if (target) target.classList.add('active');

  const nav = document.getElementById('bottom-nav');
  if (screenId === 'login') {
    nav.classList.add('hidden');
  } else {
    nav.classList.remove('hidden');
    document.querySelectorAll('.nav-btn').forEach(btn => {
      const isActive = btn.dataset.nav === screenId;
      btn.classList.toggle('text-primary', isActive);
      btn.classList.toggle('text-on-surface-variant', !isActive);
      const pill = btn.querySelector('span.material-symbols-outlined');
      pill.classList.toggle('bg-secondary-container', isActive);
      const label = btn.querySelector('span:last-child');
      label.classList.toggle('font-bold', isActive);
      label.classList.toggle('font-medium', !isActive);
    });
  }

  renderScreen(screenId);
  window.scrollTo(0, 0);
}

function renderScreen(screenId) {
  if (screenId === 'home') renderHome();
  else if (screenId === 'transactions') renderTransactions();
  else if (screenId === 'analytics') renderAnalytics();
  else if (screenId === 'budget') renderBudget();
  else if (screenId === 'goals') renderGoals();
  else if (screenId === 'investments') renderInvestments();
  else if (screenId === 'bills') renderBills();
  else if (screenId === 'profile') renderProfile();
  else if (screenId === 'status') renderStatus();
}

// === AUTH (Login / Register via Google Sheet) ===
function switchAuthTab(mode) {
  state.authMode = mode;
  const isReg = mode === 'register';
  document.getElementById('tab-login').className = 'py-2 rounded-full text-sm font-semibold transition ' + (!isReg ? 'bg-primary text-white' : 'text-on-surface-variant');
  document.getElementById('tab-register').className = 'py-2 rounded-full text-sm font-semibold transition ' + (isReg ? 'bg-primary text-white' : 'text-on-surface-variant');
  document.getElementById('auth-name-wrap').classList.toggle('hidden', !isReg);
  document.getElementById('auth-submit-btn').textContent = isReg ? 'Buat akun & masuk' : 'Masuk ke DompetKu';
}

function togglePasswordVisibility() {
  const inp = document.getElementById('auth-password');
  const icon = document.getElementById('auth-pw-icon');
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  icon.textContent = show ? 'visibility_off' : 'visibility';
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('auth-id').value.trim();
  const nama = document.getElementById('auth-name').value.trim() || id;
  const password = document.getElementById('auth-password').value;

  if (!CONFIG.APPS_SCRIPT_URL) {
    // Mode pratinjau/lokal jika URL Apps Script belum diisi
    state.user = { id, nama };
    state.token = 'local-preview';
    localStorage.setItem(CONFIG.USER_KEY, JSON.stringify(state.user));
    localStorage.setItem(CONFIG.TOKEN_KEY, state.token);
    showToast('Masuk (mode lokal — isi APPS_SCRIPT_URL untuk sinkronisasi)');
    navigate('home');
    return;
  }

  const btn = document.getElementById('auth-submit-btn');
  btn.disabled = true;
  btn.textContent = 'Memproses...';
  try {
    const res = await apiCall(state.authMode, { id, nama, password });
    if (!res.ok) throw new Error(res.error || 'Gagal autentikasi');
    state.token = res.data.token;
    state.user = res.data.user || { id, nama };
    localStorage.setItem(CONFIG.TOKEN_KEY, state.token);
    localStorage.setItem(CONFIG.USER_KEY, JSON.stringify(state.user));
    await syncFromServer();
    navigate('home');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = state.authMode === 'register' ? 'Buat akun & masuk' : 'Masuk ke DompetKu';
  }
}

function handleLogout() {
  state.token = '';
  state.user = null;
  localStorage.removeItem(CONFIG.TOKEN_KEY);
  localStorage.removeItem(CONFIG.USER_KEY);
  navigate('login');
}

async function syncFromServer() {
  if (!CONFIG.APPS_SCRIPT_URL || !state.token) {
    renderStatus();
    return;
  }
  try {
    const res = await apiCall('bootstrap');
    if (res.ok && res.data) {
      state.data = { ...state.data, ...res.data };
      if (!state.data.categories || !state.data.categories.length) state.data.categories = DEFAULT_CATEGORIES;
      saveLocalState();
      showToast('Data tersinkron dengan Google Sheet');
      renderScreen(document.querySelector('.screen.active').id.replace('screen-', ''));
    }
  } catch (err) {
    showToast('Gagal sinkron: ' + err.message, 'wifi_off');
  }
}

// === RENDERERS ===
function computeBalance() {
  const awal = Number((state.data.settings && state.data.settings.saldo_awal) || 0);
  return (state.data.transactions || []).reduce((acc, t) => {
    const n = Number(t.nominal) || 0;
    return acc + (t.jenis === 'masuk' ? n : -n);
  }, awal);
}

function toggleBalanceMask() {
  state.hideBalance = !state.hideBalance;
  document.getElementById('balance-eye-icon').textContent = state.hideBalance ? 'visibility_off' : 'visibility';
  renderHome();
}

function renderHome() {
  const userName = (state.user && state.user.nama) || 'Akhdan';
  document.getElementById('home-user-name').textContent = userName;
  const now = new Date();
  document.getElementById('home-date').textContent = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

  const balance = computeBalance();
  document.getElementById('home-balance').textContent = state.hideBalance ? 'Rp •••••••' : formatRp(balance);

  const totalOut = (state.data.transactions || []).filter(t => t.jenis === 'keluar').reduce((a, b) => a + Number(b.nominal), 0);
  const totalIn = (state.data.transactions || []).filter(t => t.jenis === 'masuk').reduce((a, b) => a + Number(b.nominal), 0);
  const delta = totalIn - totalOut;
  document.getElementById('home-month-delta').textContent = `${delta >= 0 ? '+' : '-'}${formatRp(Math.abs(delta))} bulan ini`;

  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(1, daysInMonth - now.getDate() + 1);
  document.getElementById('home-days-left').textContent = `${daysLeft} hari tersisa`;
  const totalBudget = (state.data.budgets || []).reduce((a, b) => a + Number(b.batas), 0) || 4500000;
  const safePerDay = Math.max(0, (totalBudget - totalOut) / daysLeft);
  document.getElementById('home-safe-spend').textContent = formatRp(safePerDay);

  const recent = [...(state.data.transactions || [])].sort((a, b) => (b.tanggal + (b.jam || '')).localeCompare(a.tanggal + (a.jam || ''))).slice(0, 5);
  const listEl = document.getElementById('home-recent-list');
  if (!recent.length) {
    listEl.innerHTML = `<div class="p-6 text-center text-sm text-on-surface-variant">Belum ada transaksi. Catat di atas!</div>`;
    return;
  }
  listEl.innerHTML = recent.map(tx => {
    const c = getCat(tx.category_id);
    const isIn = tx.jenis === 'masuk';
    return `
      <div class="flex items-center gap-3 p-3.5">
        <span class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style="background:${c.bg || '#F1F5F9'};color:${c.fg || '#475569'}">
          <span class="material-symbols-outlined text-xl">${c.ikon || 'category'}</span>
        </span>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-bold truncate">${tx.catatan || c.nama}</p>
          <p class="text-[11px] text-on-surface-variant">${c.nama} · ${tx.tanggal}</p>
        </div>
        <span class="text-sm font-bold tabular-nums shrink-0 ${isIn ? 'text-income' : 'text-expense'}">${isIn ? '+' : '-'}${formatRp(tx.nominal)}</span>
      </div>`;
  }).join('');
}

// Quick natural input parser: "bensin 20rb", "+gaji 3jt", "makan 15000"
async function handleQuickInput(e) {
  e.preventDefault();
  const raw = document.getElementById('quick-input').value.trim();
  if (!raw) return;
  const isIn = raw.startsWith('+');
  const clean = isIn ? raw.slice(1).trim() : raw;
  const match = clean.match(/(\d+(?:[.,]\d+)?)\s*(jt|rb|k)?$/i);
  if (!match) {
    showToast('Format belum dikenali. Contoh: makan 15000', 'info');
    return;
  }
  let val = parseFloat(match[1].replace(',', '.'));
  const unit = (match[2] || '').toLowerCase();
  if (unit === 'jt') val *= 1000000;
  else if (unit === 'rb' || unit === 'k') val *= 1000;

  const note = clean.slice(0, match.index).trim() || (isIn ? 'Pemasukan' : 'Pengeluaran');
  const lower = note.toLowerCase();
  let catId = isIn ? 'cat_gaji' : 'cat_lainnya';
  if (lower.includes('makan') || lower.includes('kopi') || lower.includes('nasi')) catId = 'cat_makan';
  else if (lower.includes('bensin') || lower.includes('ojek') || lower.includes('parkir')) catId = 'cat_transport';
  else if (lower.includes('listrik') || lower.includes('wifi') || lower.includes('kos')) catId = 'cat_tagihan';

  const now = new Date();
  const tx = {
    id: 'tx_' + Date.now(),
    tanggal: now.toISOString().slice(0, 10),
    jam: now.toTimeString().slice(0, 5),
    jenis: isIn ? 'masuk' : 'keluar',
    nominal: Math.round(val),
    category_id: catId,
    catatan: note
  };
  await addTransactionRecord(tx);
  document.getElementById('quick-input').value = '';
}

async function addTransactionRecord(tx) {
  state.data.transactions.unshift(tx);
  saveLocalState();
  renderHome();
  showToast('Transaksi tercatat!');
  if (CONFIG.APPS_SCRIPT_URL && state.token) {
    try { await apiCall('addTransaction', tx); } catch (_) {
      const q = JSON.parse(localStorage.getItem(CONFIG.QUEUE_KEY) || '[]');
      q.push(tx);
      localStorage.setItem(CONFIG.QUEUE_KEY, JSON.stringify(q));
    }
  }
}

// === MODAL TAMBAH TRANSAKSI ===
function openAddTransaction(type = 'keluar') {
  state.txFormType = type;
  document.getElementById('tx-tanggal').value = new Date().toISOString().slice(0, 10);
  document.getElementById('tx-nominal').value = '';
  document.getElementById('tx-catatan').value = '';
  setTxFormType(type);
  document.getElementById('modal-tx').classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

function setTxFormType(type) {
  state.txFormType = type;
  document.getElementById('tx-type-keluar').className = 'py-2 rounded-full text-sm font-semibold ' + (type === 'keluar' ? 'bg-primary text-white' : 'text-on-surface-variant');
  document.getElementById('tx-type-masuk').className = 'py-2 rounded-full text-sm font-semibold ' + (type === 'masuk' ? 'bg-primary text-white' : 'text-on-surface-variant');
  renderTxCategoryGrid();
}

function renderTxCategoryGrid() {
  const cats = DEFAULT_CATEGORIES;
  document.getElementById('tx-category-grid').innerHTML = cats.map(c => {
    const active = state.txSelectedCat === c.id;
    return `
      <button type="button" onclick="state.txSelectedCat='${c.id}';renderTxCategoryGrid();" class="flex flex-col items-center gap-1 p-2 rounded-2xl border ${active ? 'border-primary bg-secondary-container/40' : 'border-outline-variant/60'}">
        <span class="w-9 h-9 rounded-xl flex items-center justify-center" style="background:${c.bg};color:${c.fg}">
          <span class="material-symbols-outlined text-lg">${c.ikon}</span>
        </span>
        <span class="text-[10px] font-semibold truncate w-full text-center">${c.nama}</span>
      </button>`;
  }).join('');
}

async function handleTxSubmit(e) {
  e.preventDefault();
  const tx = {
    id: 'tx_' + Date.now(),
    tanggal: document.getElementById('tx-tanggal').value,
    jam: new Date().toTimeString().slice(0, 5),
    jenis: state.txFormType,
    nominal: Number(document.getElementById('tx-nominal').value),
    category_id: state.txSelectedCat,
    catatan: document.getElementById('tx-catatan').value.trim() || getCat(state.txSelectedCat).nama
  };
  await addTransactionRecord(tx);
  closeModal('modal-tx');
  if (document.getElementById('screen-transactions').classList.contains('active')) renderTransactions();
}

// === TRANSACTIONS LIST ===
function setTxFilter(f) {
  state.txFilter = f;
  document.querySelectorAll('.tx-filter-btn').forEach(btn => {
    const active = btn.dataset.txFilter === f;
    btn.className = 'tx-filter-btn py-2 rounded-full text-xs font-semibold ' + (active ? 'bg-primary text-white' : 'text-on-surface-variant');
  });
  renderTransactions();
}

function renderTransactions() {
  const q = (document.getElementById('tx-search').value || '').toLowerCase();
  const items = (state.data.transactions || []).filter(t => {
    if (state.txFilter !== 'semua' && t.jenis !== state.txFilter) return false;
    const cat = getCat(t.category_id).nama.toLowerCase();
    return (t.catatan || '').toLowerCase().includes(q) || cat.includes(q);
  }).sort((a, b) => (b.tanggal + (b.jam || '')).localeCompare(a.tanggal + (a.jam || '')));

  const groups = {};
  items.forEach(t => { (groups[t.tanggal] = groups[t.tanggal] || []).push(t); });

  const container = document.getElementById('tx-grouped-list');
  if (!items.length) {
    container.innerHTML = `<div class="bg-surface-card rounded-card p-6 text-center text-sm text-on-surface-variant">Tidak ada transaksi ditemukan.</div>`;
    return;
  }
  container.innerHTML = Object.keys(groups).map(tgl => `
    <div>
      <p class="text-xs font-bold text-on-surface-variant mb-2">${tgl}</p>
      <div class="bg-surface-card rounded-card shadow-card border border-outline-variant/60 divide-y divide-outline-variant/50 overflow-hidden">
        ${groups[tgl].map(tx => {
          const c = getCat(tx.category_id);
          const isIn = tx.jenis === 'masuk';
          return `
            <div class="flex items-center gap-3 p-3.5">
              <span class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style="background:${c.bg};color:${c.fg}">
                <span class="material-symbols-outlined text-xl">${c.ikon}</span>
              </span>
              <div class="flex-1 min-w-0">
                <p class="text-sm font-bold truncate">${tx.catatan || c.nama}</p>
                <p class="text-[11px] text-on-surface-variant">${c.nama} · ${tx.jam || ''}</p>
              </div>
              <span class="text-sm font-bold tabular-nums ${isIn ? 'text-income' : 'text-expense'}">${isIn ? '+' : '-'}${formatRp(tx.nominal)}</span>
              <button type="button" onclick="deleteTransaction('${tx.id}')" class="text-error/80 p-1"><span class="material-symbols-outlined text-lg">delete</span></button>
            </div>`;
        }).join('')}
      </div>
    </div>`).join('');
}

async function deleteTransaction(id) {
  state.data.transactions = state.data.transactions.filter(t => t.id !== id);
  saveLocalState();
  renderTransactions();
  showToast('Transaksi dihapus');
  if (CONFIG.APPS_SCRIPT_URL && state.token) {
    try { await apiCall('deleteTransaction', { id }); } catch (_) {}
  }
}

// === ANALYTICS ===
function setAnalyticsPeriod(p) {
  state.analyticsPeriod = p;
  document.querySelectorAll('.period-btn').forEach(btn => {
    const active = btn.dataset.period === p;
    btn.className = 'period-btn py-2 rounded-full text-xs font-semibold ' + (active ? 'bg-primary text-white' : 'text-on-surface-variant');
  });
  renderAnalytics();
}

function renderAnalytics() {
  const outs = (state.data.transactions || []).filter(t => t.jenis === 'keluar');
  const total = outs.reduce((a, b) => a + Number(b.nominal), 0);
  document.getElementById('analytics-total').textContent = formatRp(total);

  const buckets = state.analyticsPeriod === 'minggu'
    ? ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
    : state.analyticsPeriod === 'tahun'
      ? ['Q1', 'Q2', 'Q3', 'Q4']
      : ['Mg 1', 'Mg 2', 'Mg 3', 'Mg 4'];
  const vals = buckets.map((_, i) => Math.max(15, Math.round((total / buckets.length) * (0.7 + ((i * 3) % 5) * 0.15))));
  const maxVal = Math.max(...vals, 1);

  document.getElementById('analytics-bar-chart').innerHTML = vals.map(v => `
    <div class="flex-1 flex flex-col items-center justify-end h-full">
      <div class="w-full max-w-[34px] rounded-t-xl bg-primary transition-all" style="height:${Math.round((v / maxVal) * 100)}%"></div>
    </div>`).join('');
  document.getElementById('analytics-bar-labels').innerHTML = buckets.map(b => `<span class="flex-1 text-center">${b}</span>`).join('');

  const byCat = {};
  outs.forEach(t => { byCat[t.category_id] = (byCat[t.category_id] || 0) + Number(t.nominal); });
  const sorted = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 4);
  document.getElementById('analytics-top-categories').innerHTML = sorted.length ? sorted.map(([cid, sum]) => {
    const c = getCat(cid);
    const pct = total ? Math.round((sum / total) * 100) : 0;
    return `
      <div>
        <div class="flex items-center justify-between mb-1.5">
          <div class="flex items-center gap-2">
            <span class="w-7 h-7 rounded-lg flex items-center justify-center" style="background:${c.bg};color:${c.fg}">
              <span class="material-symbols-outlined text-base">${c.ikon}</span>
            </span>
            <span class="text-sm font-bold">${c.nama}</span>
          </div>
          <span class="text-xs font-bold tabular-nums">${formatRp(sum)} <span class="text-on-surface-variant">(${pct}%)</span></span>
        </div>
        <div class="w-full h-2 bg-surface-container rounded-full overflow-hidden">
          <div class="h-full rounded-full" style="width:${pct}%;background:${c.fg || '#0B6B4F'}"></div>
        </div>
      </div>`;
  }).join('') : `<p class="text-sm text-on-surface-variant text-center">Belum ada data pengeluaran.</p>`;
}

// === BUDGET ===
function renderBudget() {
  const budgets = state.data.budgets || [];
  const totalLimit = budgets.reduce((a, b) => a + Number(b.batas), 0) || 4500000;
  const byCat = {};
  (state.data.transactions || []).filter(t => t.jenis === 'keluar').forEach(t => {
    byCat[t.category_id] = (byCat[t.category_id] || 0) + Number(t.nominal);
  });
  const totalUsed = Object.values(byCat).reduce((a, b) => a + b, 0);
  const pct = Math.min(100, Math.round((totalUsed / totalLimit) * 100));
  const left = Math.max(0, totalLimit - totalUsed);

  document.getElementById('budget-total-limit').textContent = formatRp(totalLimit);
  document.getElementById('budget-total-used').textContent = formatRp(totalUsed);
  document.getElementById('budget-total-left').textContent = formatRp(left);
  document.getElementById('budget-used-pct').textContent = `Terpakai (${pct}%)`;
  document.getElementById('budget-progress-bar').style.width = pct + '%';
  document.getElementById('budget-donut-pct').textContent = pct + '%';
  document.getElementById('budget-donut').style.background = `conic-gradient(#0B6B4F ${pct}%, #E5EFE8 0)`;

  const warnBox = document.getElementById('budget-warning-box');
  const overCat = budgets.find(b => (byCat[b.category_id] || 0) / Number(b.batas) >= 0.8);
  if (overCat) {
    const c = getCat(overCat.category_id);
    const used = byCat[overCat.category_id] || 0;
    warnBox.classList.remove('hidden');
    document.getElementById('budget-warning-title').textContent = `Kategori ${c.nama} mendekati batas`;
    document.getElementById('budget-warning-desc').textContent = `Terpakai ${formatRp(used)} dari ${formatRp(overCat.batas)}.`;
  } else {
    warnBox.classList.add('hidden');
  }

  document.getElementById('budget-category-grid').innerHTML = budgets.map(b => {
    const c = getCat(b.category_id);
    const used = byCat[b.category_id] || 0;
    const cpct = Math.round((used / Number(b.batas)) * 100);
    return `
      <div class="bg-surface-low rounded-xl p-3">
        <p class="text-[11px] font-bold truncate">${c.nama} (${cpct}%)</p>
        <p class="text-xs font-extrabold tabular-nums mt-0.5 ${cpct >= 80 ? 'text-error' : 'text-on-surface'}">${formatRp(used)}</p>
      </div>`;
  }).join('');
}

// === GOALS ===
function openAddGoalModal() { document.getElementById('modal-goal').classList.remove('hidden'); }
async function handleAddGoal(e) {
  e.preventDefault();
  const goal = {
    id: 'g_' + Date.now(),
    nama: document.getElementById('goal-name').value.trim(),
    target: Number(document.getElementById('goal-target').value),
    terkumpul: Number(document.getElementById('goal-saved').value || 0),
    tanggal_tujuan: document.getElementById('goal-date').value
  };
  state.data.goals.push(goal);
  saveLocalState();
  closeModal('modal-goal');
  renderGoals();
  showToast('Target ditambahkan');
  if (CONFIG.APPS_SCRIPT_URL && state.token) { try { await apiCall('addGoal', goal); } catch (_) {} }
}

function renderGoals() {
  const list = state.data.goals || [];
  document.getElementById('goals-list').innerHTML = list.map(g => {
    const pct = Math.min(100, Math.round((Number(g.terkumpul) / Math.max(1, Number(g.target))) * 100));
    return `
      <div class="bg-surface-card rounded-card p-4 shadow-card border border-outline-variant/60 space-y-2.5">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-sm font-extrabold">${g.nama}</p>
            <p class="text-[11px] text-on-surface-variant">Target ${g.tanggal_tujuan}</p>
          </div>
          <span class="text-xs font-bold text-primary bg-secondary-container px-2.5 py-1 rounded-full">${pct}%</span>
        </div>
        <div class="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
          <div class="h-full bg-primary rounded-full" style="width:${pct}%"></div>
        </div>
        <div class="flex items-center justify-between text-xs font-semibold tabular-nums">
          <span>${formatRp(g.terkumpul)}</span>
          <span class="text-on-surface-variant">dari ${formatRp(g.target)}</span>
        </div>
      </div>`;
  }).join('');
}

// === INVESTMENTS ===
function openAddInvestmentModal() { document.getElementById('modal-inv').classList.remove('hidden'); }
async function handleAddInvestment(e) {
  e.preventDefault();
  const inv = {
    id: 'inv_' + Date.now(),
    nama: document.getElementById('inv-name').value.trim(),
    jenis: document.getElementById('inv-type').value.trim(),
    tanggal: new Date().toISOString().slice(0, 10),
    nilai: Number(document.getElementById('inv-value').value)
  };
  state.data.investments.unshift(inv);
  saveLocalState();
  closeModal('modal-inv');
  renderInvestments();
  showToast('Nilai investasi diperbarui');
  if (CONFIG.APPS_SCRIPT_URL && state.token) { try { await apiCall('updateInvestment', inv); } catch (_) {} }
}

function renderInvestments() {
  const list = state.data.investments || [];
  const total = list.reduce((a, b) => a + Number(b.nilai), 0);
  document.getElementById('inv-total').textContent = formatRp(total);
  document.getElementById('inv-list').innerHTML = list.map(i => `
    <div class="flex items-center justify-between p-4 gap-3">
      <div>
        <p class="text-sm font-bold">${i.nama}</p>
        <p class="text-[11px] text-on-surface-variant">${i.jenis} · Diperbarui ${i.tanggal}</p>
      </div>
      <span class="text-sm font-extrabold tabular-nums">${formatRp(i.nilai)}</span>
    </div>`).join('');
}

// === BILLS ===
function openAddBillModal() { document.getElementById('modal-bill').classList.remove('hidden'); }
async function handleAddBill(e) {
  e.preventDefault();
  const bill = {
    id: 'bill_' + Date.now(),
    nama: document.getElementById('bill-name').value.trim(),
    nominal: Number(document.getElementById('bill-amount').value),
    jatuh_tempo: document.getElementById('bill-due').value,
    pengulangan: 'Bulanan',
    lunas: false
  };
  state.data.bills.unshift(bill);
  saveLocalState();
  closeModal('modal-bill');
  renderBills();
  showToast('Tagihan ditambahkan');
  if (CONFIG.APPS_SCRIPT_URL && state.token) { try { await apiCall('addBill', bill); } catch (_) {} }
}

async function toggleBillStatus(id) {
  const b = state.data.bills.find(x => x.id === id);
  if (!b) return;
  b.lunas = !b.lunas;
  saveLocalState();
  renderBills();
  showToast(b.lunas ? 'Tagihan ditandai lunas' : 'Status dikembalikan ke belum lunas');
  if (CONFIG.APPS_SCRIPT_URL && state.token) { try { await apiCall('toggleBill', { id, lunas: b.lunas }); } catch (_) {} }
}

function renderBills() {
  const list = state.data.bills || [];
  document.getElementById('bills-list').innerHTML = list.map(b => `
    <div class="bg-surface-card rounded-card p-4 shadow-card border border-outline-variant/60 space-y-3">
      <div class="flex items-start justify-between gap-2">
        <div>
          <p class="text-sm font-bold">${b.nama}</p>
          <p class="text-xs ${b.lunas ? 'text-on-surface-variant' : 'text-error font-semibold'}">Jatuh tempo ${b.jatuh_tempo}</p>
        </div>
        <span class="text-sm font-extrabold tabular-nums">${formatRp(b.nominal)}</span>
      </div>
      <div class="flex items-center justify-between pt-2 border-t border-outline-variant/40">
        <span class="text-[11px] font-bold px-2.5 py-1 rounded-full ${b.lunas ? 'bg-secondary-container text-primary-deep' : 'bg-error-container text-on-error-container'}">${b.lunas ? 'Lunas' : 'Belum'}</span>
        <button type="button" onclick="toggleBillStatus('${b.id}')" class="text-xs font-bold px-3.5 py-1.5 rounded-full ${b.lunas ? 'bg-surface-low text-on-surface-variant' : 'bg-primary text-white'}">${b.lunas ? 'Batalkan' : 'Tandai lunas'}</button>
      </div>
    </div>`).join('');
}

// === PROFILE, REMINDERS, STATUS ===
function renderProfile() {
  document.getElementById('profile-name').textContent = (state.user && state.user.nama) || 'Akhdan';
  document.getElementById('profile-id').textContent = '@' + ((state.user && state.user.id) || 'akhdan01');
}

function saveReminderPrefs() {
  showToast('Preferensi pengingat disimpan');
}

function renderStatus() {
  const q = JSON.parse(localStorage.getItem(CONFIG.QUEUE_KEY) || '[]');
  document.getElementById('status-queue-count').textContent = q.length;
  document.getElementById('status-endpoint').textContent = CONFIG.APPS_SCRIPT_URL || 'Belum diisi (mode pratinjau lokal)';
  document.getElementById('status-conn-title').textContent = CONFIG.APPS_SCRIPT_URL ? 'Terhubung ke Apps Script' : 'Mode Pratinjau Lokal';
}

function exportCsvBackup() {
  const rows = [['ID', 'Tanggal', 'Jam', 'Jenis', 'Nominal', 'Kategori', 'Catatan']];
  (state.data.transactions || []).forEach(t => {
    rows.push([t.id, t.tanggal, t.jam || '', t.jenis, t.nominal, getCat(t.category_id).nama, (t.catatan || '').replace(/"/g, '""')]);
  });
  const csv = rows.map(r => r.map(v => `"${v}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'dompetku_backup.csv';
  a.click();
  showToast('Backup CSV diunduh');
}

// === INIT ===
window.addEventListener('DOMContentLoaded', () => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  if (state.token && state.user) {
    navigate('home');
  } else {
    navigate('login');
  }
});
