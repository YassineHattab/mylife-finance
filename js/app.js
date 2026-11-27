/**
 * MyLife Finance — Main Application Controller, Dashboard & Router
 */
import { isFirebaseConfigured } from './firebase.js';
import { NAV_ITEMS } from './translations.js';
import {
  escapeHtml, t, formatMoney, toDateKey, toMonthKey, getWeekBounds,
  getCategoryMeta, ChartManager, openModal, closeModal, showToast, refreshIcons
} from './utils.js';
import { dataService } from './database.js';
import {
  subscribeAuthState, loginWithGoogle, loginWithEmail, registerWithEmail,
  requestPasswordReset, evaluatePasswordStrength, mapAuthError
} from './auth.js';
import { renderTransactionsPage, renderTxRowCompact, openTransactionModal, renderGlobalSearchResults } from './transactions.js';
import { renderWeekendPage } from './weekend.js';
import { renderBudgetsPage, evaluateBudgets } from './budgets.js';
import { renderGoalsPage } from './goals.js';
import { renderAnalyticsPage } from './analytics.js';
import { renderCalendarPage } from './calendar.js';
import { renderRecurringPage, processDueRecurring } from './recurring.js';
import { renderReportsPage } from './reports.js';
import { renderBackupPage } from './backup.js';
import { renderSettingsPage } from './settings.js';

const appState = {
  page: 'dashboard',
  user: null,
  isDemo: false,
  lang: localStorage.getItem('mlf_lang') || 'fr',
  theme: localStorage.getItem('mlf_theme') || 'dark',
  currency: localStorage.getItem('mlf_currency') || 'TND',
  authTab: 'login',
  dashFilter: { preset: 'this_month', from: '', to: '' },
  recurringChecked: false
};

/* ==================== THEME & LANGUAGE ==================== */
function applyTheme(theme) {
  appState.theme = theme;
  localStorage.setItem('mlf_theme', theme);
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

function applyLanguage(lang) {
  appState.lang = lang;
  localStorage.setItem('mlf_lang', lang);
  document.documentElement.lang = lang;
  ['auth-lang-btn', 'top-lang-btn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = lang.toUpperCase();
  });
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.getAttribute('data-i18n'), lang);
  });
}

function applyPreferences(prefs) {
  if (!prefs) return;
  if (prefs.theme) applyTheme(prefs.theme);
  if (prefs.language) applyLanguage(prefs.language);
  if (prefs.currency) {
    appState.currency = prefs.currency;
    localStorage.setItem('mlf_currency', prefs.currency);
    const tag = document.getElementById('sidebar-currency-tag');
    if (tag) tag.textContent = `Student • ${prefs.currency}`;
  }
}

/* ==================== CONTEXT BUILDER ==================== */
function getCtx() {
  const preferences = dataService.getPreferences();
  return {
    lang: appState.lang,
    currency: preferences.currency || appState.currency,
    preferences,
    user: appState.user,
    isDemo: appState.isDemo,
    transactions: dataService.state.transactions || [],
    budgets: dataService.state.budgets || [],
    goals: dataService.state.goals || [],
    categories: dataService.state.categories || [],
    recurring: dataService.state.recurring || [],
    dataService,
    applyPreferences,
    rerender: () => renderCurrentPage(),
    onLoggedOut: () => showAuthScreen()
  };
}

/* ==================== SHELL VISIBILITY ==================== */
function hideBootLoader() {
  document.getElementById('boot-loader')?.classList.add('hidden');
}

function showAuthScreen() {
  dataService.stopListeners();
  appState.user = null;
  appState.isDemo = false;
  appState.recurringChecked = false;
  document.getElementById('app-shell').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('firebase-config-warning').classList.toggle('hidden', isFirebaseConfigured());
  hideBootLoader();
  refreshIcons();
}

function showAppShell() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');
  document.getElementById('demo-banner').classList.toggle('hidden', !appState.isDemo);
  updateUserSidebarUI();
  renderSidebar();
  renderCurrentPage();
  hideBootLoader();
  refreshIcons();
}

function updateUserSidebarUI() {
  const avatar = document.getElementById('sidebar-user-avatar');
  const initials = document.getElementById('sidebar-user-initials');
  const nameEl = document.getElementById('sidebar-user-name');
  const emailEl = document.getElementById('sidebar-user-email');

  if (appState.isDemo) {
    avatar.classList.add('hidden');
    initials.classList.remove('hidden');
    initials.textContent = 'DM';
    nameEl.textContent = appState.lang === 'fr' ? 'Visiteur Démo' : 'Demo Visitor';
    emailEl.textContent = 'demo@mylife.local';
  } else if (appState.user) {
    const name = appState.user.displayName || appState.user.email?.split('@')[0] || 'Student';
    nameEl.textContent = name;
    emailEl.textContent = appState.user.email || '';
    if (appState.user.photoURL) {
      avatar.src = appState.user.photoURL;
      avatar.classList.remove('hidden');
      initials.classList.add('hidden');
    } else {
      avatar.classList.add('hidden');
      initials.classList.remove('hidden');
      initials.textContent = name.slice(0, 2).toUpperCase();
    }
  }
}

function updateSyncIndicator(status) {
  const el = document.getElementById('sync-status-indicator');
  const offlineBanner = document.getElementById('offline-banner');
  if (!el) return;
  offlineBanner.classList.toggle('hidden', navigator.onLine || appState.isDemo);

  const map = {
    live: { color: 'bg-emerald-500', textCls: 'text-emerald-500', label: 'Realtime DB Live' },
    syncing: { color: 'bg-indigo-500 animate-pulse', textCls: 'text-indigo-400', label: 'Syncing...' },
    offline: { color: 'bg-amber-500', textCls: 'text-amber-400', label: 'Offline (IDB)' },
    demo: { color: 'bg-amber-500', textCls: 'text-amber-400', label: 'Demo Local' },
    error: { color: 'bg-rose-500', textCls: 'text-rose-400', label: 'Sync Error' }
  };
  const cfg = map[status] || map.live;
  el.className = `flex items-center gap-1.5 font-medium ${cfg.textCls}`;
  el.innerHTML = `<span class="h-2 w-2 rounded-full ${cfg.color}"></span><span>${cfg.label}</span>`;
}

/* ==================== SIDEBAR & NAVIGATION ==================== */
function toggleMobileSidebar(open) {
  const sb = document.getElementById('sidebar');
  const bd = document.getElementById('mobile-drawer-backdrop');
  sb.classList.toggle('-translate-x-full', !open);
  bd.classList.toggle('hidden', !open);
}

function renderSidebar() {
  const nav = document.getElementById('sidebar-nav');
  nav.innerHTML = NAV_ITEMS.map(item => {
    const active = appState.page === item.id;
    return `
      <button type="button" data-nav="${item.id}" class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition ${
        active
          ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
      }">
        <i data-lucide="${item.icon}" class="h-4 w-4 shrink-0"></i>
        <span class="truncate">${escapeHtml(t(item.i18n, appState.lang))}</span>
      </button>
    `;
  }).join('');

  nav.querySelectorAll('[data-nav]').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.getAttribute('data-nav')));
  });
  refreshIcons();
}

function navigate(pageId) {
  appState.page = pageId;
  toggleMobileSidebar(false);
  renderSidebar();
  document.querySelectorAll('[data-mob-nav]').forEach(btn => {
    const isAct = btn.getAttribute('data-mob-nav') === pageId;
    btn.classList.toggle('text-indigo-500', isAct);
    btn.classList.toggle('text-slate-500', !isAct);
  });
  renderCurrentPage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ==================== DASHBOARD VIEW ==================== */
function getDashBounds() {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const p = appState.dashFilter.preset;
  if (p === 'today') { const k = toDateKey(now); return { from: k, to: k }; }
  if (p === 'this_week') { const wb = getWeekBounds(now); return { from: wb.startKey, to: wb.endKey }; }
  if (p === 'this_month') return { from: toDateKey(new Date(y, m, 1)), to: toDateKey(new Date(y, m + 1, 0)) };
  if (p === 'prev_month') return { from: toDateKey(new Date(y, m - 1, 1)), to: toDateKey(new Date(y, m, 0)) };
  if (p === 'this_year') return { from: `${y}-01-01`, to: `${y}-12-31` };
  return { from: appState.dashFilter.from || '2000-01-01', to: appState.dashFilter.to || '2099-12-31' };
}

function renderDashboard(container, ctx) {
  const { lang, currency, transactions, goals, recurring, categories } = ctx;
  const sameCurrTx = transactions.filter(tx => (tx.currency || currency) === currency);
  const { from, to } = getDashBounds();
  const periodTx = sameCurrTx.filter(tx => tx.transactionDate >= from && tx.transactionDate <= to);

  // Overall balance across all same-currency transactions
  const allInc = sameCurrTx.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const allExp = sameCurrTx.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
  const balance = allInc - allExp;

  // Period metrics
  const pInc = periodTx.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const pExp = periodTx.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
  const pSavings = pInc - pExp;
  const spendPct = pInc > 0 ? (pExp / pInc) * 100 : 0;

  // Weekly & Weekend spending in period
  const { startKey: wkS, endKey: wkE } = getWeekBounds();
  const weekSpend = sameCurrTx.filter(t => t.type === 'expense' && t.transactionDate >= wkS && t.transactionDate <= wkE).reduce((s, t) => s + Number(t.amount), 0);
  const weekendSpend = periodTx.filter(t => t.type === 'expense' && t.isWeekend).reduce((s, t) => s + Number(t.amount), 0);

  // Previous month comparison
  const now = new Date();
  const curMKey = toMonthKey(now);
  const prevMKey = toMonthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const curMExp = sameCurrTx.filter(t => t.type === 'expense' && t.transactionDate.slice(0, 7) === curMKey).reduce((s, t) => s + Number(t.amount), 0);
  const prevMExp = sameCurrTx.filter(t => t.type === 'expense' && t.transactionDate.slice(0, 7) === prevMKey).reduce((s, t) => s + Number(t.amount), 0);
  const momDelta = prevMExp > 0 ? ((curMExp - prevMExp) / prevMExp) * 100 : null;

  // Budgets & Alerts
  const { statuses: budgetStatuses, alerts } = evaluateBudgets(ctx);
  const monthlyBudget = budgetStatuses.find(b => b.period === 'monthly') || null;
  document.getElementById('notif-dot')?.classList.toggle('hidden', alerts.length === 0);

  // Recent transactions & Upcoming recurring
  const recentTx = sameCurrTx.slice().sort((a, b) => b.transactionDate.localeCompare(a.transactionDate)).slice(0, 6);
  const upcomingRec = recurring.filter(r => r.active).sort((a, b) => (a.nextOccurrence || '').localeCompare(b.nextOccurrence || '')).slice(0, 4);

  // Category distribution for period
  const catTotals = {};
  periodTx.filter(t => t.type === 'expense').forEach(t => { catTotals[t.category] = (catTotals[t.category] || 0) + Number(t.amount); });
  const catEntries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);

  container.innerHTML = `
    <!-- Dashboard Period Filter -->
    <div class="glass-card rounded-3xl p-3.5 mb-6 flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-1.5 text-xs">
        ${[
          ['today', lang === 'fr' ? 'Aujourd'hui' : 'Today'],
          ['this_week', lang === 'fr' ? 'Semaine' : 'This Week'],
          ['this_month', lang === 'fr' ? 'Ce mois' : 'This Month'],
          ['prev_month', lang === 'fr' ? 'Mois dernier' : 'Prev Month'],
          ['this_year', lang === 'fr' ? 'Cette année' : 'This Year'],
          ['custom', lang === 'fr' ? 'Personnalisé' : 'Custom']
        ].map(([k, lbl]) => `
          <button type="button" data-dash-preset="${k}" class="rounded-xl px-3 py-1.5 font-semibold transition ${
            appState.dashFilter.preset === k ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-slate-500/10'
          }">${lbl}</button>
        `).join('')}
      </div>
      ${appState.dashFilter.preset === 'custom' ? `
        <div class="flex items-center gap-2 text-xs">
          <input id="dash-from" type="date" value="${escapeHtml(appState.dashFilter.from)}" class="form-input !w-auto !py-1 text-xs" />
          <span>→</span>
          <input id="dash-to" type="date" value="${escapeHtml(appState.dashFilter.to)}" class="form-input !w-auto !py-1 text-xs" />
        </div>
      ` : `<span class="text-[11px] text-slate-400">${periodTx.length} transactions (${from} → ${to})</span>`}
    </div>

    ${sameCurrTx.length === 0 ? `
      <!-- Helpful Empty State (never fake numbers in authenticated mode) -->
      <div class="glass-card rounded-3xl p-8 mb-6 text-center space-y-3 border-indigo-500/30">
        <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400">
          <i data-lucide="wallet" class="h-7 w-7"></i>
        </div>
        <h3 class="font-display text-lg font-bold">${lang === 'fr' ? 'Bienvenue sur MyLife Finance !' : 'Welcome to MyLife Finance!'}</h3>
        <p class="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
          ${lang === 'fr'
            ? 'Vous n'avez encore aucune transaction enregistrée. Commencez par ajouter un revenu ou une dépense pour voir vos analyses en temps réel.'
            : 'You have no transactions yet. Add your first income or expense to unlock real-time financial insights.'}
        </p>
        <div class="flex justify-center gap-3 pt-2">
          <button type="button" id="empty-add-inc" class="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500">+ ${lang === 'fr' ? 'Ajouter un revenu' : 'Add Income'}</button>
          <button type="button" id="empty-add-exp" class="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500">+ ${lang === 'fr' ? 'Ajouter une dépense' : 'Add Expense'}</button>
        </div>
      </div>
    ` : ''}

    <!-- Primary KPIs -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
      <div class="glass-card rounded-3xl p-5">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold text-slate-400">${lang === 'fr' ? 'Solde actuel' : 'Current Balance'}</span>
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400"><i data-lucide="wallet" class="h-4 w-4"></i></span>
        </div>
        <div class="mt-3 font-display text-2xl font-extrabold ${balance < 0 ? 'text-rose-500' : ''}">${formatMoney(balance, currency, lang)}</div>
        <div class="mt-2 text-[11px] text-slate-400">${lang === 'fr' ? 'Cette semaine' : 'This week'}: <strong>${formatMoney(weekSpend, currency, lang)}</strong></div>
      </div>

      <div class="glass-card rounded-3xl p-5">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold text-slate-400">${lang === 'fr' ? 'Revenus (période)' : 'Income (period)'}</span>
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400"><i data-lucide="arrow-down-left" class="h-4 w-4"></i></span>
        </div>
        <div class="mt-3 font-display text-2xl font-extrabold text-emerald-500">${formatMoney(pInc, currency, lang)}</div>
        <div class="mt-2 text-[11px] text-slate-400">${lang === 'fr' ? 'Ratio dépensé' : 'Spending ratio'}: <strong>${spendPct.toFixed(0)}%</strong></div>
      </div>

      <div class="glass-card rounded-3xl p-5">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold text-slate-400">${lang === 'fr' ? 'Dépenses (période)' : 'Expenses (period)'}</span>
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400"><i data-lucide="arrow-up-right" class="h-4 w-4"></i></span>
        </div>
        <div class="mt-3 font-display text-2xl font-extrabold text-rose-500">${formatMoney(pExp, currency, lang)}</div>
        <div class="mt-2 text-[11px] text-slate-400">
          ${momDelta !== null ? `${lang === 'fr' ? 'vs mois dernier' : 'vs prev month'}: <strong class="${momDelta > 0 ? 'text-rose-400' : 'text-emerald-400'}">${momDelta > 0 ? '+' : ''}${momDelta.toFixed(1)}%</strong>` : `${lang === 'fr' ? 'Week-end' : 'Weekend'}: ${formatMoney(weekendSpend, currency, lang)}`}
        </div>
      </div>

      <div class="glass-card rounded-3xl p-5">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold text-slate-400">${lang === 'fr' ? 'Épargne nette' : 'Net Savings'}</span>
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400"><i data-lucide="piggy-bank" class="h-4 w-4"></i></span>
        </div>
        <div class="mt-3 font-display text-2xl font-extrabold ${pSavings >= 0 ? 'text-indigo-400' : 'text-rose-500'}">${formatMoney(pSavings, currency, lang)}</div>
        <div class="mt-2 text-[11px] text-slate-400">${lang === 'fr' ? 'Week-end' : 'Weekend'}: <strong class="text-rose-400">${formatMoney(weekendSpend, currency, lang)}</strong></div>
      </div>
    </div>

    <!-- Monthly Budget + Alerts -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
      <div class="glass-card rounded-3xl p-5 lg:col-span-2">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-display text-sm font-bold">${lang === 'fr' ? 'Progression du Budget Mensuel' : 'Monthly Budget Progress'}</h3>
          <button type="button" data-goto="budgets" class="text-xs font-semibold text-indigo-400 hover:underline">${lang === 'fr' ? 'Gérer →' : 'Manage →'}</button>
        </div>
        ${monthlyBudget ? `
          <div class="flex justify-between text-xs mb-1.5">
            <span>${formatMoney(monthlyBudget.spent, currency, lang)} / <strong>${formatMoney(monthlyBudget.amount, currency, lang)}</strong></span>
            <span class="font-bold">${monthlyBudget.pct.toFixed(1)}%</span>
          </div>
          <div class="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div class="h-full rounded-full ${monthlyBudget.pct >= 100 ? 'bg-rose-500' : (monthlyBudget.pct >= 75 ? 'bg-amber-500' : 'bg-emerald-500')}" style="width:${Math.min(100, monthlyBudget.pct)}%"></div>
          </div>
        ` : `<p class="text-xs text-slate-400">${lang === 'fr' ? 'Aucun budget mensuel défini.' : 'No monthly budget configured yet.'}</p>`}
      </div>

      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-3">${lang === 'fr' ? 'Alertes Budgétaires' : 'Budget Alerts'}</h3>
        ${alerts.length ? `
          <div class="space-y-2 max-h-24 overflow-y-auto">
            ${alerts.map(a => `<div class="rounded-xl px-3 py-1.5 text-xs font-medium ${a.level === 'danger' ? 'bg-rose-500/15 text-rose-400' : 'bg-amber-500/15 text-amber-400'}">${escapeHtml(a.text)}</div>`).join('')}
          </div>
        ` : `<p class="text-xs text-emerald-500">${lang === 'fr' ? '✓ Tout est sous contrôle.' : '✓ All budgets on track.'}</p>`}
      </div>
    </div>

    <!-- Charts -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
      <div class="glass-card rounded-3xl p-5 lg:col-span-2">
        <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Tendances Financières (6 mois)' : 'Financial Trends (6 Months)'}</h3>
        <div class="h-64"><canvas id="dash-trend-chart"></canvas></div>
      </div>
      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Dépenses par Catégorie' : 'Spending Categories'}</h3>
        <div class="h-64"><canvas id="dash-cat-chart"></canvas></div>
      </div>
    </div>

    <!-- Recent Transactions + Goals & Recurring -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="glass-card rounded-3xl p-5 lg:col-span-2">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-display text-sm font-bold">${lang === 'fr' ? 'Transactions Récentes' : 'Recent Transactions'}</h3>
          <button type="button" data-goto="transactions" class="text-xs font-semibold text-indigo-400 hover:underline">${lang === 'fr' ? 'Voir tout →' : 'View all →'}</button>
        </div>
        ${recentTx.length
          ? `<div class="divide-y divide-slate-200/60 dark:divide-white/5">${recentTx.map(tx => renderTxRowCompact(tx, ctx)).join('')}</div>`
          : `<p class="text-xs text-slate-400 py-6 text-center">${lang === 'fr' ? 'Aucune transaction.' : 'No transactions.'}</p>`}
      </div>

      <div class="space-y-4">
        <div class="glass-card rounded-3xl p-5">
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-display text-sm font-bold">${lang === 'fr' ? 'Prochains Récurrents' : 'Upcoming Recurring'}</h3>
            <button type="button" data-goto="recurring" class="text-xs font-semibold text-indigo-400 hover:underline">→</button>
          </div>
          ${upcomingRec.length ? `
            <div class="space-y-2 text-xs">
              ${upcomingRec.map(r => `
                <div class="flex items-center justify-between py-1 border-b border-slate-200/50 dark:border-white/5">
                  <div><div class="font-semibold">${escapeHtml(r.title)}</div><div class="text-[10px] text-slate-400">${escapeHtml(r.nextOccurrence || r.startDate)}</div></div>
                  <span class="font-bold ${r.type === 'income' ? 'text-emerald-500' : 'text-rose-500'}">${formatMoney(r.amount, r.currency || currency, lang)}</span>
                </div>
              `).join('')}
            </div>
          ` : `<p class="text-xs text-slate-400">${lang === 'fr' ? 'Aucun récurrent actif.' : 'No active recurring items.'}</p>`}
        </div>

        <div class="glass-card rounded-3xl p-5">
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-display text-sm font-bold">${lang === 'fr' ? 'Objectifs d'Épargne' : 'Savings Goals'}</h3>
            <button type="button" data-goto="goals" class="text-xs font-semibold text-indigo-400 hover:underline">→</button>
          </div>
          ${goals.length ? `
            <div class="space-y-3 text-xs">
              ${goals.slice(0, 3).map(g => {
                const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
                return `
                  <div>
                    <div class="flex justify-between mb-1"><span class="font-semibold truncate">${escapeHtml(g.name)}</span><span>${pct.toFixed(0)}%</span></div>
                    <div class="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"><div class="h-full rounded-full bg-emerald-500" style="width:${pct}%"></div></div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `<p class="text-xs text-slate-400">${lang === 'fr' ? 'Aucun objectif.' : 'No goals yet.'}</p>`}
        </div>
      </div>
    </div>
  `;

  // Bindings
  container.querySelectorAll('[data-dash-preset]').forEach(btn => {
    btn.addEventListener('click', () => { appState.dashFilter.preset = btn.getAttribute('data-dash-preset'); renderCurrentPage(); });
  });
  document.getElementById('dash-from')?.addEventListener('change', (e) => { appState.dashFilter.from = e.target.value; renderCurrentPage(); });
  document.getElementById('dash-to')?.addEventListener('change', (e) => { appState.dashFilter.to = e.target.value; renderCurrentPage(); });
  document.getElementById('empty-add-inc')?.addEventListener('click', () => openTransactionModal(ctx, 'income'));
  document.getElementById('empty-add-exp')?.addEventListener('click', () => openTransactionModal(ctx, 'expense'));
  container.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => navigate(b.getAttribute('data-goto'))));
  container.querySelectorAll('[data-edit-tx]').forEach(b => b.addEventListener('click', () => openTransactionModal(ctx, 'expense', b.getAttribute('data-edit-tx'))));

  // Charts
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: toMonthKey(d), label: d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { month: 'short', year: '2-digit' }) });
  }
  ChartManager.render('dash-trend-chart', {
    type: 'bar',
    data: {
      labels: months.map(m => m.label),
      datasets: [
        { label: lang === 'fr' ? 'Revenus' : 'Income', data: months.map(m => sameCurrTx.filter(tx => tx.type === 'income' && tx.transactionDate.slice(0, 7) === m.key).reduce((s, tx) => s + Number(tx.amount), 0)), backgroundColor: '#10B981', borderRadius: 7 },
        { label: lang === 'fr' ? 'Dépenses' : 'Expenses', data: months.map(m => sameCurrTx.filter(tx => tx.type === 'expense' && tx.transactionDate.slice(0, 7) === m.key).reduce((s, tx) => s + Number(tx.amount), 0)), backgroundColor: '#F43F5E', borderRadius: 7 }
      ]
    },
    options: { scales: { y: { beginAtZero: true } } }
  });

  ChartManager.render('dash-cat-chart', {
    type: 'doughnut',
    data: {
      labels: catEntries.length ? catEntries.map(([id]) => getCategoryMeta('expense', id, categories, lang).label) : ['—'],
      datasets: [{
        data: catEntries.length ? catEntries.map(([, v]) => v) : [1],
        backgroundColor: catEntries.length ? catEntries.map(([id]) => getCategoryMeta('expense', id, categories, lang).color) : ['#334155'],
        borderWidth: 0
      }]
    },
    options: { cutout: '66%', plugins: { legend: { position: 'bottom' } } }
  });
}

/* ==================== PAGE ROUTER ==================== */
function renderCurrentPage() {
  ChartManager.destroyAll();
  const container = document.getElementById('app-content');
  if (!container) return;
  const ctx = getCtx();
  const navItem = NAV_ITEMS.find(n => n.id === appState.page);
  document.getElementById('page-title').textContent = navItem ? t(navItem.i18n, appState.lang) : 'MyLife Finance';

  const pages = {
    dashboard: renderDashboard,
    transactions: renderTransactionsPage,
    weekend: renderWeekendPage,
    budgets: renderBudgetsPage,
    goals: renderGoalsPage,
    analytics: renderAnalyticsPage,
    calendar: renderCalendarPage,
    recurring: renderRecurringPage,
    reports: renderReportsPage,
    backup: renderBackupPage,
    settings: renderSettingsPage
  };
  (pages[appState.page] || renderDashboard)(container, ctx);
  refreshIcons();
}

/* ==================== AUTH SCREEN EVENTS ==================== */
function bindAuthEvents() {
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const nameWrap = document.getElementById('auth-name-wrap');
  const confirmWrap = document.getElementById('auth-confirm-wrap');
  const strengthWrap = document.getElementById('pass-strength-wrap');
  const submitLabel = document.getElementById('auth-submit-label');
  const errBox = document.getElementById('auth-error');
  const okBox = document.getElementById('auth-success');
  const pwInput = document.getElementById('auth-password');

  const clearAlerts = () => { errBox.classList.add('hidden'); okBox.classList.add('hidden'); };
  const showErr = (msg) => { errBox.textContent = msg; errBox.classList.remove('hidden'); okBox.classList.add('hidden'); };
  const showOk = (msg) => { okBox.textContent = msg; okBox.classList.remove('hidden'); errBox.classList.add('hidden'); };

  const setTab = (mode) => {
    appState.authTab = mode;
    clearAlerts();
    const isReg = mode === 'register';
    tabLogin.className = `rounded-xl py-2 text-xs font-bold transition ${!isReg ? 'bg-indigo-600 text-white shadow' : 'text-slate-500'}`;
    tabRegister.className = `rounded-xl py-2 text-xs font-bold transition ${isReg ? 'bg-indigo-600 text-white shadow' : 'text-slate-500'}`;
    nameWrap.classList.toggle('hidden', !isReg);
    confirmWrap.classList.toggle('hidden', !isReg);
    strengthWrap.classList.toggle('hidden', !isReg);
    submitLabel.textContent = t(isReg ? 'auth_register' : 'auth_login', appState.lang);
  };

  tabLogin.addEventListener('click', () => setTab('login'));
  tabRegister.addEventListener('click', () => setTab('register'));

  // Password visibility toggle
  document.getElementById('toggle-pass-vis').addEventListener('click', () => {
    pwInput.type = pwInput.type === 'password' ? 'text' : 'password';
  });

  // Password strength meter
  pwInput.addEventListener('input', () => {
    const score = evaluatePasswordStrength(pwInput.value);
    const bar = document.getElementById('pass-strength-bar');
    const lbl = document.getElementById('pass-strength-label');
    const widths = ['0%', '25%', '50%', '75%', '100%'];
    const colors = ['bg-rose-500', 'bg-rose-500', 'bg-amber-500', 'bg-indigo-500', 'bg-emerald-500'];
    const labels = appState.lang === 'fr' ? ['—', 'Faible', 'Moyen', 'Bon', 'Fort'] : ['—', 'Weak', 'Fair', 'Good', 'Strong'];
    bar.style.width = widths[score];
    bar.className = `strength-bar ${colors[score]}`;
    lbl.textContent = labels[score];
  });

  // Google Sign-In
  document.getElementById('btn-google-auth').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (btn.disabled) return;
    clearAlerts();
    if (!isFirebaseConfigured()) {
      showErr(t('fb_not_configured_desc', appState.lang));
      return;
    }
    btn.disabled = true;
    try {
      await loginWithGoogle();
    } catch (err) {
      showErr(mapAuthError(err, appState.lang));
    } finally {
      btn.disabled = false;
    }
  });

  // Email / Password Form
  document.getElementById('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlerts();
    const submitBtn = document.getElementById('auth-submit-btn');
    if (submitBtn.disabled) return;
    if (!isFirebaseConfigured()) {
      showErr(t('fb_not_configured_desc', appState.lang));
      return;
    }

    const email = document.getElementById('auth-email').value.trim();
    const password = pwInput.value;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return showErr(appState.lang === 'fr' ? 'Veuillez saisir une adresse email valide.' : 'Please enter a valid email address.');
    }

    if (appState.authTab === 'register') {
      const fullName = document.getElementById('auth-name').value.trim();
      const confirmPw = document.getElementById('auth-confirm').value;
      if (password.length < 8) return showErr(appState.lang === 'fr' ? 'Le mot de passe doit contenir au moins 8 caractères.' : 'Password must be at least 8 characters.');
      if (password !== confirmPw) return showErr(appState.lang === 'fr' ? 'Les mots de passe ne correspondent pas.' : 'Passwords do not match.');
      submitBtn.disabled = true;
      submitLabel.textContent = t('loading', appState.lang);
      try {
        await registerWithEmail(fullName, email, password);
      } catch (err) {
        showErr(mapAuthError(err, appState.lang));
      } finally {
        submitBtn.disabled = false;
        submitLabel.textContent = t('auth_register', appState.lang);
      }
    } else {
      if (!password) return showErr(appState.lang === 'fr' ? 'Veuillez saisir votre mot de passe.' : 'Please enter your password.');
      submitBtn.disabled = true;
      submitLabel.textContent = t('loading', appState.lang);
      try {
        await loginWithEmail(email, password);
      } catch (err) {
        showErr(mapAuthError(err, appState.lang));
      } finally {
        submitBtn.disabled = false;
        submitLabel.textContent = t('auth_login', appState.lang);
      }
    }
  });

  // Forgot Password
  document.getElementById('btn-forgot-password').addEventListener('click', async () => {
    clearAlerts();
    const email = document.getElementById('auth-email').value.trim();
    if (!email) return showErr(appState.lang === 'fr' ? 'Entrez votre email ci-dessus pour recevoir le lien de réinitialisation.' : 'Enter your email above to receive a password reset link.');
    try {
      await requestPasswordReset(email);
      showOk(appState.lang === 'fr' ? 'Email de réinitialisation envoyé ! Vérifiez votre boîte de réception.' : 'Password reset email sent! Check your inbox.');
    } catch (err) {
      showErr(mapAuthError(err, appState.lang));
    }
  });

  // Enter Demo Mode
  document.getElementById('btn-enter-demo').addEventListener('click', () => {
    appState.isDemo = true;
    appState.user = null;
    dataService.startDemoMode();
    applyPreferences(dataService.getPreferences());
    showAppShell();
    showToast(appState.lang === 'fr' ? 'Mode Démo actif (données isolées)' : 'Demo Mode active (isolated data)', 'info');
  });
}

/* ==================== GLOBAL UI EVENTS ==================== */
function bindGlobalUIEvents() {
  // Theme & Language buttons
  const toggleTheme = () => {
    applyTheme(appState.theme === 'dark' ? 'light' : 'dark');
    if (!document.getElementById('app-shell').classList.contains('hidden')) renderCurrentPage();
  };
  const toggleLang = () => {
    applyLanguage(appState.lang === 'fr' ? 'en' : 'fr');
    if (!document.getElementById('app-shell').classList.contains('hidden')) {
      renderSidebar();
      renderCurrentPage();
    }
  };
  document.getElementById('auth-theme-btn').addEventListener('click', toggleTheme);
  document.getElementById('top-theme-btn').addEventListener('click', toggleTheme);
  document.getElementById('auth-lang-btn').addEventListener('click', toggleLang);
  document.getElementById('top-lang-btn').addEventListener('click', toggleLang);

  // Mobile sidebar
  document.getElementById('btn-open-sidebar').addEventListener('click', () => toggleMobileSidebar(true));
  document.getElementById('btn-close-sidebar').addEventListener('click', () => toggleMobileSidebar(false));
  document.getElementById('mobile-drawer-backdrop').addEventListener('click', () => toggleMobileSidebar(false));
  document.getElementById('mob-more-btn').addEventListener('click', () => toggleMobileSidebar(true));
  document.querySelectorAll('[data-mob-nav]').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.getAttribute('data-mob-nav')));
  });

  // Quick add transaction buttons
  document.getElementById('btn-quick-add').addEventListener('click', () => openTransactionModal(getCtx(), 'expense'));
  document.getElementById('mob-fab-add').addEventListener('click', () => openTransactionModal(getCtx(), 'expense'));

  // Close modal triggers
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close-modal')));
  });

  // Global Search (Button + Ctrl+K)
  const openSearch = () => {
    openModal('search-modal');
    const inp = document.getElementById('global-search-input');
    inp.value = '';
    renderGlobalSearchResults('', getCtx());
    setTimeout(() => inp.focus(), 50);
  };
  document.getElementById('btn-global-search').addEventListener('click', openSearch);
  document.getElementById('global-search-input').addEventListener('input', (e) => renderGlobalSearchResults(e.target.value, getCtx()));
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (!document.getElementById('app-shell').classList.contains('hidden')) openSearch();
    }
    if (e.key === 'Escape') {
      ['tx-modal', 'search-modal', 'detail-modal', 'confirm-modal'].forEach(closeModal);
    }
  });

  // Notifications bell
  document.getElementById('btn-notifications').addEventListener('click', () => {
    const ctx = getCtx();
    const { alerts } = evaluateBudgets(ctx);
    document.getElementById('detail-modal-title').textContent = appState.lang === 'fr' ? 'Notifications & Alertes' : 'Notifications & Alerts';
    document.getElementById('detail-modal-sub').textContent = `${alerts.length} ${appState.lang === 'fr' ? 'alerte(s) active(s)' : 'active alert(s)'}`;
    document.getElementById('detail-modal-body').innerHTML = alerts.length
      ? alerts.map(a => `<div class="rounded-2xl p-3 text-xs font-semibold ${a.level === 'danger' ? 'bg-rose-500/15 text-rose-400' : 'bg-amber-500/15 text-amber-400'}">${escapeHtml(a.text)}</div>`).join('')
      : `<p class="text-xs text-emerald-500 py-4 text-center">${appState.lang === 'fr' ? 'Aucune alerte budgétaire pour le moment.' : 'No budget alerts at this time.'}</p>`;
    openModal('detail-modal');
  });

  // Demo Banner Controls
  document.getElementById('btn-reset-demo').addEventListener('click', () => {
    dataService.resetDemoMode();
    showToast(appState.lang === 'fr' ? 'Données démo réinitialisées !' : 'Demo data reset!', 'info');
    renderCurrentPage();
  });
  document.getElementById('btn-exit-demo').addEventListener('click', () => showAuthScreen());

  // Online / Offline listeners
  window.addEventListener('online', async () => {
    updateSyncIndicator('syncing');
    await dataService.flushSyncQueue();
    showToast(appState.lang === 'fr' ? 'Connexion rétablie — synchronisation effectuée.' : 'Back online — synced.', 'info');
  });
  window.addEventListener('offline', () => {
    updateSyncIndicator('offline');
    showToast(appState.lang === 'fr' ? 'Mode hors ligne actif.' : 'You are offline.', 'warning');
  });
}

/* ==================== BOOTSTRAP ==================== */
function init() {
  applyTheme(appState.theme);
  applyLanguage(appState.lang);
  bindAuthEvents();
  bindGlobalUIEvents();

  dataService.onSyncStatusChange = (status) => updateSyncIndicator(status);
  dataService.onDataUpdate = async () => {
    applyPreferences(dataService.getPreferences());
    if (!appState.recurringChecked && dataService.state.recurring.length > 0) {
      appState.recurringChecked = true;
      const generated = await processDueRecurring(getCtx());
      if (generated > 0) {
        showToast(`${generated} recurring transaction(s) auto-logged.`, 'info');
      }
    }
    if (!document.getElementById('app-shell').classList.contains('hidden')) {
      renderCurrentPage();
    }
  };

  subscribeAuthState(async (user) => {
    if (user) {
      appState.user = user;
      appState.isDemo = false;
      try {
        await dataService.startFirebaseMode(user.uid);
        showAppShell();
      } catch (err) {
        console.error(err);
        showToast(err.message, 'error');
        showAuthScreen();
      }
    } else if (!appState.isDemo) {
      showAuthScreen();
    }
  });
}

window.addEventListener('DOMContentLoaded', init);
