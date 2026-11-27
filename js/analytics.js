/**
 * MyLife Finance — Statistics & Deep Financial Analytics
 */
import {
  escapeHtml, formatMoney, toDateKey, toMonthKey, getCategoryMeta, getPaymentLabel, ChartManager
} from './utils.js';

const analyticsFilter = { from: '', to: '' };

export function renderAnalyticsPage(container, ctx) {
  const { lang, currency, transactions, categories, rerender } = ctx;

  let txs = transactions.filter(t => (t.currency || currency) === currency);
  if (analyticsFilter.from) txs = txs.filter(t => t.transactionDate >= analyticsFilter.from);
  if (analyticsFilter.to) txs = txs.filter(t => t.transactionDate <= analyticsFilter.to);

  const expenses = txs.filter(t => t.type === 'expense');
  const incomes = txs.filter(t => t.type === 'income');

  const totalInc = incomes.reduce((s, t) => s + Number(t.amount), 0);
  const totalExp = expenses.reduce((s, t) => s + Number(t.amount), 0);
  const avgExp = expenses.length ? totalExp / expenses.length : 0;

  // Aggregations
  const expByCat = {}, incByCat = {}, byMerchant = {}, byPayment = {}, byMonth = {};
  expenses.forEach(t => {
    const a = Number(t.amount);
    expByCat[t.category] = (expByCat[t.category] || 0) + a;
    const m = t.merchant || (lang === 'fr' ? 'Non spécifié' : 'Unspecified');
    byMerchant[m] = (byMerchant[m] || 0) + a;
    const p = t.paymentMethod || 'other';
    byPayment[p] = (byPayment[p] || 0) + a;
    const mk = t.transactionDate.slice(0, 7);
    byMonth[mk] = byMonth[mk] || { inc: 0, exp: 0 };
    byMonth[mk].exp += a;
  });
  incomes.forEach(t => {
    const a = Number(t.amount);
    incByCat[t.category] = (incByCat[t.category] || 0) + a;
    const mk = t.transactionDate.slice(0, 7);
    byMonth[mk] = byMonth[mk] || { inc: 0, exp: 0 };
    byMonth[mk].inc += a;
  });

  const sortedCats = Object.entries(expByCat).sort((a, b) => b[1] - a[1]);
  const highestCat = sortedCats[0] || null;
  const lowestCat = sortedCats.length > 1 ? sortedCats[sortedCats.length - 1] : null;
  const monthKeys = Object.keys(byMonth).sort();
  const topMerchants = Object.entries(byMerchant).sort((a, b) => b[1] - a[1]).slice(0, 7);
  const payEntries = Object.entries(byPayment).sort((a, b) => b[1] - a[1]);

  container.innerHTML = `
    <!-- Date Filter -->
    <div class="glass-card rounded-3xl p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2 text-xs">
        <span class="font-semibold">${lang === 'fr' ? 'Période' : 'Date Range'}:</span>
        <input id="an-from" type="date" value="${escapeHtml(analyticsFilter.from)}" class="form-input !w-auto text-xs" />
        <span>→</span>
        <input id="an-to" type="date" value="${escapeHtml(analyticsFilter.to)}" class="form-input !w-auto text-xs" />
        <button id="an-reset" type="button" class="rounded-xl px-3 py-1.5 text-xs font-semibold text-indigo-400 hover:bg-indigo-500/10">${lang === 'fr' ? 'Tout' : 'All Time'}</button>
      </div>
      <div class="text-xs text-slate-400">${txs.length} transactions (${currency})</div>
    </div>

    <!-- KPIs -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div class="glass-card rounded-2xl p-4">
        <div class="text-xs text-slate-400">${lang === 'fr' ? 'Dépense moyenne / tx' : 'Avg Expense / Tx'}</div>
        <div class="font-display text-xl font-extrabold mt-1">${formatMoney(avgExp, currency, lang)}</div>
      </div>
      <div class="glass-card rounded-2xl p-4">
        <div class="text-xs text-slate-400">${lang === 'fr' ? 'Taux d'épargne' : 'Savings Rate'}</div>
        <div class="font-display text-xl font-extrabold text-emerald-500 mt-1">${totalInc > 0 ? (((totalInc - totalExp) / totalInc) * 100).toFixed(1) : '0.0'}%</div>
      </div>
      <div class="glass-card rounded-2xl p-4">
        <div class="text-xs text-slate-400">${lang === 'fr' ? 'Catégorie la plus élevée' : 'Highest Category'}</div>
        <div class="font-display text-base font-bold text-rose-500 mt-1 truncate">${highestCat ? escapeHtml(getCategoryMeta('expense', highestCat[0], categories, lang).label) : '—'}</div>
        <div class="text-[11px] text-slate-400">${highestCat ? formatMoney(highestCat[1], currency, lang) : ''}</div>
      </div>
      <div class="glass-card rounded-2xl p-4">
        <div class="text-xs text-slate-400">${lang === 'fr' ? 'Catégorie la plus basse' : 'Lowest Category'}</div>
        <div class="font-display text-base font-bold text-indigo-400 mt-1 truncate">${lowestCat ? escapeHtml(getCategoryMeta('expense', lowestCat[0], categories, lang).label) : '—'}</div>
        <div class="text-[11px] text-slate-400">${lowestCat ? formatMoney(lowestCat[1], currency, lang) : ''}</div>
      </div>
    </div>

    <!-- Charts Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Revenus vs Dépenses par Mois' : 'Income vs Expenses by Month'}</h3>
        <div class="h-64"><canvas id="an-monthly-chart"></canvas></div>
      </div>
      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Évolution du Solde Cumulé' : 'Cumulative Balance Trend'}</h3>
        <div class="h-64"><canvas id="an-balance-chart"></canvas></div>
      </div>
      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Répartition des Dépenses' : 'Expense Distribution'}</h3>
        <div class="h-64"><canvas id="an-exp-cat-chart"></canvas></div>
      </div>
      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Répartition des Revenus' : 'Income Distribution'}</h3>
        <div class="h-64"><canvas id="an-inc-cat-chart"></canvas></div>
      </div>
    </div>

    <!-- Merchants & Payment Methods -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Dépenses par Marchand' : 'Spending by Merchant'}</h3>
        <div class="h-56"><canvas id="an-merchant-chart"></canvas></div>
      </div>
      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Dépenses par Mode de Paiement' : 'Spending by Payment Method'}</h3>
        <div class="h-56"><canvas id="an-payment-chart"></canvas></div>
      </div>
    </div>
  `;

  document.getElementById('an-from').addEventListener('change', (e) => { analyticsFilter.from = e.target.value; rerender(); });
  document.getElementById('an-to').addEventListener('change', (e) => { analyticsFilter.to = e.target.value; rerender(); });
  document.getElementById('an-reset').addEventListener('click', () => { analyticsFilter.from = ''; analyticsFilter.to = ''; rerender(); });

  ChartManager.render('an-monthly-chart', {
    type: 'bar',
    data: {
      labels: monthKeys,
      datasets: [
        { label: lang === 'fr' ? 'Revenus' : 'Income', data: monthKeys.map(k => byMonth[k].inc), backgroundColor: '#10B981', borderRadius: 6 },
        { label: lang === 'fr' ? 'Dépenses' : 'Expenses', data: monthKeys.map(k => byMonth[k].exp), backgroundColor: '#F43F5E', borderRadius: 6 }
      ]
    },
    options: { scales: { y: { beginAtZero: true } } }
  });

  let running = 0;
  const balSeries = monthKeys.map(k => { running += (byMonth[k].inc - byMonth[k].exp); return running; });
  ChartManager.render('an-balance-chart', {
    type: 'line',
    data: {
      labels: monthKeys,
      datasets: [{ label: currency, data: balSeries, borderColor: '#6366F1', backgroundColor: 'rgba(99,102,241,0.16)', fill: true, tension: 0.35 }]
    }
  });

  ChartManager.render('an-exp-cat-chart', {
    type: 'doughnut',
    data: {
      labels: sortedCats.length ? sortedCats.map(([id]) => getCategoryMeta('expense', id, categories, lang).label) : ['—'],
      datasets: [{
        data: sortedCats.length ? sortedCats.map(([, v]) => v) : [1],
        backgroundColor: sortedCats.length ? sortedCats.map(([id]) => getCategoryMeta('expense', id, categories, lang).color) : ['#334155'],
        borderWidth: 0
      }]
    },
    options: { cutout: '62%', plugins: { legend: { position: 'bottom' } } }
  });

  const incEntries = Object.entries(incByCat).sort((a, b) => b[1] - a[1]);
  ChartManager.render('an-inc-cat-chart', {
    type: 'pie',
    data: {
      labels: incEntries.length ? incEntries.map(([id]) => getCategoryMeta('income', id, categories, lang).label) : ['—'],
      datasets: [{
        data: incEntries.length ? incEntries.map(([, v]) => v) : [1],
        backgroundColor: incEntries.length ? incEntries.map(([id]) => getCategoryMeta('income', id, categories, lang).color) : ['#334155'],
        borderWidth: 0
      }]
    },
    options: { plugins: { legend: { position: 'bottom' } } }
  });

  ChartManager.render('an-merchant-chart', {
    type: 'bar',
    data: {
      labels: topMerchants.map(([m]) => m),
      datasets: [{ label: currency, data: topMerchants.map(([, v]) => v), backgroundColor: '#F59E0B', borderRadius: 6 }]
    },
    options: { indexAxis: 'y', scales: { x: { beginAtZero: true } } }
  });

  ChartManager.render('an-payment-chart', {
    type: 'doughnut',
    data: {
      labels: payEntries.length ? payEntries.map(([id]) => getPaymentLabel(id, lang)) : ['—'],
      datasets: [{
        data: payEntries.length ? payEntries.map(([, v]) => v) : [1],
        backgroundColor: ['#6366F1', '#10B981', '#F59E0B', '#EC4899', '#64748B'],
        borderWidth: 0
      }]
    },
    options: { cutout: '62%', plugins: { legend: { position: 'bottom' } } }
  });
}
