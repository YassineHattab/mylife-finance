/**
 * MyLife Finance — Dedicated Weekend Financial Analysis
 * Locale-independent weekday calculation, configurable weekend days (default Fri/Sat/Sun),
 * real insights, merchant & payment breakdown, and Chart.js visualizations.
 */
import {
  escapeHtml, formatMoney, parseLocalDate, toDateKey, toMonthKey,
  getWeekday, getWeekendClusterKey, getCategoryMeta, getPaymentLabel,
  ChartManager, openModal, t
} from './utils.js';
import { renderTxRowCompact } from './transactions.js';

const wkState = {
  range: 'current_month', // current_month | prev_month | last_3m | last_6m | last_12m | custom
  from: '',
  to: ''
};

function getRangeBounds() {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  if (wkState.range === 'current_month') {
    return { from: toDateKey(new Date(y, m, 1)), to: toDateKey(new Date(y, m + 1, 0)) };
  }
  if (wkState.range === 'prev_month') {
    return { from: toDateKey(new Date(y, m - 1, 1)), to: toDateKey(new Date(y, m, 0)) };
  }
  if (wkState.range === 'last_3m') {
    return { from: toDateKey(new Date(y, m - 2, 1)), to: toDateKey(now) };
  }
  if (wkState.range === 'last_6m') {
    return { from: toDateKey(new Date(y, m - 5, 1)), to: toDateKey(now) };
  }
  if (wkState.range === 'last_12m') {
    return { from: toDateKey(new Date(y, m - 11, 1)), to: toDateKey(now) };
  }
  return { from: wkState.from || '2000-01-01', to: wkState.to || '2099-12-31' };
}

export function renderWeekendPage(container, ctx) {
  const { lang, currency, transactions, categories, preferences, rerender } = ctx;
  const weekendDays = preferences.weekendDays || [5, 6, 0];
  const { from, to } = getRangeBounds();

  const periodExpenses = transactions.filter(tx =>
    tx.type === 'expense' &&
    (tx.currency || currency) === currency &&
    tx.transactionDate >= from &&
    tx.transactionDate <= to
  );

  let totalPeriodExpenses = 0;
  let totalWeekendSpend = 0;
  let totalWeekdaySpend = 0;
  const byDay = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const byCategory = {};
  const byMerchant = {};
  const byPayment = {};
  const clusters = {};
  const weekendTxs = [];

  periodExpenses.forEach(tx => {
    const amt = Number(tx.amount || 0);
    totalPeriodExpenses += amt;
    const dow = getWeekday(tx.transactionDate);
    if (weekendDays.includes(dow)) {
      totalWeekendSpend += amt;
      byDay[dow] += amt;
      weekendTxs.push(tx);
      byCategory[tx.category] = (byCategory[tx.category] || 0) + amt;
      const merch = tx.merchant || (lang === 'fr' ? 'Non spécifié' : 'Unspecified');
      byMerchant[merch] = (byMerchant[merch] || 0) + amt;
      const pay = tx.paymentMethod || 'other';
      byPayment[pay] = (byPayment[pay] || 0) + amt;

      const cKey = getWeekendClusterKey(tx.transactionDate, weekendDays);
      if (cKey) {
        if (!clusters[cKey]) {
          const startD = parseLocalDate(cKey);
          const endD = new Date(startD.getFullYear(), startD.getMonth(), startD.getDate() + weekendDays.length - 1);
          clusters[cKey] = {
            key: cKey,
            label: `${startD.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'short' })} - ${endD.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'short' })}`,
            total: 0,
            txs: []
          };
        }
        clusters[cKey].total += amt;
        clusters[cKey].txs.push(tx);
      }
    } else {
      totalWeekdaySpend += amt;
    }
  });

  const weekendList = Object.values(clusters).sort((a, b) => a.key.localeCompare(b.key));
  const avgPerWeekend = weekendList.length ? totalWeekendSpend / weekendList.length : 0;
  const avgPerTx = weekendTxs.length ? totalWeekendSpend / weekendTxs.length : 0;
  const mostExpensive = weekendList.length ? weekendList.reduce((a, b) => (b.total > a.total ? b : a)) : null;
  const cheapest = weekendList.length ? weekendList.reduce((a, b) => (b.total < a.total ? b : a)) : null;
  const wkSharePct = totalPeriodExpenses > 0 ? (totalWeekendSpend / totalPeriodExpenses) * 100 : 0;

  // Dynamic, truthful insights (never shown when data is insufficient)
  const insights = [];
  if (weekendTxs.length >= 2 && totalPeriodExpenses > 0) {
    insights.push(lang === 'fr'
      ? `Vos dépenses de week-end représentent ${wkSharePct.toFixed(1)}% de vos dépenses sur la période.`
      : `Your weekend spending represents ${wkSharePct.toFixed(1)}% of your expenses in this period.`);

    const topDay = weekendDays.reduce((best, d) => (byDay[d] > byDay[best] ? d : best), weekendDays[0]);
    if (byDay[topDay] > 0) {
      insights.push(lang === 'fr'
        ? `${t('day_' + topDay, lang)} est votre jour de week-end le plus coûteux (${formatMoney(byDay[topDay], currency, lang)}).`
        : `${t('day_' + topDay, lang)} is your most expensive weekend day (${formatMoney(byDay[topDay], currency, lang)}).`);
    }

    const topCatEntry = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];
    if (topCatEntry) {
      const meta = getCategoryMeta('expense', topCatEntry[0], categories, lang);
      insights.push(lang === 'fr'
        ? `Votre poste n°1 le week-end est "${meta.label}" avec ${formatMoney(topCatEntry[1], currency, lang)}.`
        : `Your top weekend category is "${meta.label}" at ${formatMoney(topCatEntry[1], currency, lang)}.`);
    }
  }

  const topMerchants = Object.entries(byMerchant).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const paymentEntries = Object.entries(byPayment).sort((a, b) => b[1] - a[1]);

  container.innerHTML = `
    <!-- Filter Bar -->
    <div class="glass-card rounded-3xl p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <select id="wk-range-sel" class="form-input !w-auto text-xs font-semibold">
          <option value="current_month" ${wkState.range === 'current_month' ? 'selected' : ''}>${lang === 'fr' ? 'Mois en cours' : 'Current Month'}</option>
          <option value="prev_month" ${wkState.range === 'prev_month' ? 'selected' : ''}>${lang === 'fr' ? 'Mois précédent' : 'Previous Month'}</option>
          <option value="last_3m" ${wkState.range === 'last_3m' ? 'selected' : ''}>${lang === 'fr' ? '3 derniers mois' : 'Last 3 Months'}</option>
          <option value="last_6m" ${wkState.range === 'last_6m' ? 'selected' : ''}>${lang === 'fr' ? '6 derniers mois' : 'Last 6 Months'}</option>
          <option value="last_12m" ${wkState.range === 'last_12m' ? 'selected' : ''}>${lang === 'fr' ? '12 derniers mois' : 'Last 12 Months'}</option>
          <option value="custom" ${wkState.range === 'custom' ? 'selected' : ''}>${lang === 'fr' ? 'Personnalisé' : 'Custom Range'}</option>
        </select>
        ${wkState.range === 'custom' ? `
          <input id="wk-from" type="date" value="${escapeHtml(wkState.from)}" class="form-input !w-auto text-xs" />
          <span>→</span>
          <input id="wk-to" type="date" value="${escapeHtml(wkState.to)}" class="form-input !w-auto text-xs" />
        ` : ''}
      </div>
      <div class="text-xs text-slate-400">
        ${lang === 'fr' ? 'Jours de week-end configurés' : 'Configured weekend'}:
        <strong class="text-indigo-400">${weekendDays.map(d => t('day_' + d, lang)).join(', ')}</strong>
      </div>
    </div>

    <!-- Primary KPIs -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
      <div class="glass-card rounded-3xl p-5">
        <div class="text-xs text-slate-400">${lang === 'fr' ? 'Total Week-end' : 'Total Weekend Spend'}</div>
        <div class="mt-2 font-display text-2xl font-extrabold text-rose-500">${formatMoney(totalWeekendSpend, currency, lang)}</div>
        <div class="mt-1 text-[11px] text-slate-400">${weekendTxs.length} transactions • ${wkSharePct.toFixed(1)}% ${lang === 'fr' ? 'du total' : 'of total'}</div>
      </div>
      <div class="glass-card rounded-3xl p-5">
        <div class="text-xs text-slate-400">${lang === 'fr' ? 'Moyenne / Week-end' : 'Average / Weekend'}</div>
        <div class="mt-2 font-display text-2xl font-extrabold text-indigo-400">${formatMoney(avgPerWeekend, currency, lang)}</div>
        <div class="mt-1 text-[11px] text-slate-400">${lang === 'fr' ? 'Moy. / transaction' : 'Avg / tx'}: ${formatMoney(avgPerTx, currency, lang)}</div>
      </div>
      <div class="glass-card rounded-3xl p-5">
        <div class="text-xs text-slate-400">${lang === 'fr' ? 'Week-end le plus cher' : 'Most Expensive Weekend'}</div>
        <div class="mt-2 font-display text-2xl font-extrabold text-amber-500">${mostExpensive ? formatMoney(mostExpensive.total, currency, lang) : formatMoney(0, currency, lang)}</div>
        <div class="mt-1 text-[11px] text-slate-400">${mostExpensive ? mostExpensive.label : '—'}</div>
      </div>
      <div class="glass-card rounded-3xl p-5">
        <div class="text-xs text-slate-400">${lang === 'fr' ? 'Week-end le moins cher' : 'Cheapest Weekend'}</div>
        <div class="mt-2 font-display text-2xl font-extrabold text-emerald-500">${cheapest ? formatMoney(cheapest.total, currency, lang) : formatMoney(0, currency, lang)}</div>
        <div class="mt-1 text-[11px] text-slate-400">${cheapest ? cheapest.label : '—'}</div>
      </div>
    </div>

    <!-- Per-Day Breakdown (Fri / Sat / Sun) -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      ${weekendDays.map(d => `
        <div class="glass-card rounded-2xl p-4 flex items-center justify-between">
          <span class="text-xs font-bold">${t('day_' + d, lang)}</span>
          <span class="font-display text-lg font-extrabold">${formatMoney(byDay[d], currency, lang)}</span>
        </div>
      `).join('')}
    </div>

    <!-- Automatic Insights -->
    ${insights.length ? `
      <div class="glass-card rounded-3xl p-5 mb-6">
        <h3 class="font-display text-sm font-bold flex items-center gap-2 mb-3">
          <i data-lucide="sparkles" class="h-4 w-4 text-amber-400"></i>
          ${lang === 'fr' ? 'Insights Automatiques' : 'Automatic Insights'}
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          ${insights.map(msg => `<div class="rounded-2xl border border-indigo-500/20 bg-indigo-500/10 p-3.5 text-xs font-medium">${escapeHtml(msg)}</div>`).join('')}
        </div>
      </div>
    ` : ''}

    <!-- Charts Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Semaine vs Week-end' : 'Weekday vs Weekend'}</h3>
        <div class="h-56"><canvas id="wk-vs-wd-chart"></canvas></div>
      </div>
      <div class="glass-card rounded-3xl p-5 lg:col-span-2">
        <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Évolution & Comparaison des Week-ends' : 'Weekend Trend & Comparison'}</h3>
        <div class="h-56"><canvas id="wk-trend-chart"></canvas></div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Catégories Week-end' : 'Weekend Categories'}</h3>
        <div class="h-56"><canvas id="wk-cat-chart"></canvas></div>
      </div>
      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-3">${lang === 'fr' ? 'Top Marchands (Week-end)' : 'Top Weekend Merchants'}</h3>
        ${topMerchants.length ? `
          <div class="space-y-2.5 text-xs">
            ${topMerchants.map(([name, val]) => `
              <div class="flex items-center justify-between py-1.5 border-b border-slate-200/50 dark:border-white/5">
                <span class="truncate pr-2 font-medium">${escapeHtml(name)}</span>
                <span class="font-bold text-rose-500 shrink-0">${formatMoney(val, currency, lang)}</span>
              </div>
            `).join('')}
          </div>
        ` : `<p class="text-xs text-slate-400">${lang === 'fr' ? 'Aucune donnée.' : 'No data.'}</p>`}
      </div>
      <div class="glass-card rounded-3xl p-5">
        <h3 class="font-display text-sm font-bold mb-3">${lang === 'fr' ? 'Modes de Paiement (Week-end)' : 'Weekend Payment Methods'}</h3>
        ${paymentEntries.length ? `
          <div class="space-y-2.5 text-xs">
            ${paymentEntries.map(([id, val]) => `
              <div class="flex items-center justify-between py-1.5 border-b border-slate-200/50 dark:border-white/5">
                <span>${escapeHtml(getPaymentLabel(id, lang))}</span>
                <span class="font-bold">${formatMoney(val, currency, lang)}</span>
              </div>
            `).join('')}
          </div>
        ` : `<p class="text-xs text-slate-400">${lang === 'fr' ? 'Aucune donnée.' : 'No data.'}</p>`}
      </div>
    </div>

    <!-- Clickable Weekend List -->
    <div class="glass-card rounded-3xl p-5">
      <h3 class="font-display text-sm font-bold mb-4">${lang === 'fr' ? 'Détail par Week-end (cliquez pour voir les transactions)' : 'Weekend History (click to inspect)'}</h3>
      ${weekendList.length ? `
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${weekendList.slice().reverse().map(w => `
            <button type="button" data-wk-key="${escapeHtml(w.key)}" class="text-left rounded-2xl border border-slate-200 dark:border-white/10 p-4 hover:border-indigo-500/50 hover:bg-indigo-500/5 transition">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold">${escapeHtml(w.label)}</span>
                <span class="font-display font-extrabold text-rose-500">${formatMoney(w.total, currency, lang)}</span>
              </div>
              <div class="mt-1 text-[11px] text-slate-400">${w.txs.length} transactions</div>
            </button>
          `).join('')}
        </div>
      ` : `<p class="text-xs text-slate-400 text-center py-6">${lang === 'fr' ? 'Aucune dépense de week-end sur cette période.' : 'No weekend expenses in this period.'}</p>`}
    </div>
  `;

  document.getElementById('wk-range-sel').addEventListener('change', (e) => {
    wkState.range = e.target.value;
    rerender();
  });
  document.getElementById('wk-from')?.addEventListener('change', (e) => { wkState.from = e.target.value; rerender(); });
  document.getElementById('wk-to')?.addEventListener('change', (e) => { wkState.to = e.target.value; rerender(); });

  container.querySelectorAll('[data-wk-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      const wk = clusters[btn.getAttribute('data-wk-key')];
      if (!wk) return;
      document.getElementById('detail-modal-title').textContent = `Week-end: ${wk.label}`;
      document.getElementById('detail-modal-sub').textContent = `${formatMoney(wk.total, currency, lang)} (${wk.txs.length} transactions)`;
      document.getElementById('detail-modal-body').innerHTML = wk.txs.map(tx => renderTxRowCompact(tx, ctx)).join('');
      openModal('detail-modal');
    });
  });

  // Render Charts
  ChartManager.render('wk-vs-wd-chart', {
    type: 'doughnut',
    data: {
      labels: [lang === 'fr' ? 'Semaine' : 'Weekday', lang === 'fr' ? 'Week-end' : 'Weekend'],
      datasets: [{ data: [totalWeekdaySpend, totalWeekendSpend], backgroundColor: ['#3B82F6', '#F43F5E'], borderWidth: 0 }]
    },
    options: { cutout: '65%', plugins: { legend: { position: 'bottom' } } }
  });

  ChartManager.render('wk-trend-chart', {
    type: 'bar',
    data: {
      labels: weekendList.map(w => w.label),
      datasets: [{ label: currency, data: weekendList.map(w => w.total), backgroundColor: '#6366F1', borderRadius: 8 }]
    },
    options: { scales: { y: { beginAtZero: true } } }
  });

  const catEntries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  ChartManager.render('wk-cat-chart', {
    type: 'doughnut',
    data: {
      labels: catEntries.length ? catEntries.map(([id]) => getCategoryMeta('expense', id, categories, lang).label) : ['—'],
      datasets: [{
        data: catEntries.length ? catEntries.map(([, v]) => v) : [1],
        backgroundColor: catEntries.length ? catEntries.map(([id]) => getCategoryMeta('expense', id, categories, lang).color) : ['#334155'],
        borderWidth: 0
      }]
    },
    options: { cutout: '64%', plugins: { legend: { position: 'bottom' } } }
  });
}
