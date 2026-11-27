/**
 * MyLife Finance — Financial Reports Generator & CSV/Print Exporter
 */
import {
  escapeHtml, formatMoney, toDateKey, toMonthKey, getWeekBounds,
  getCategoryMeta, ChartManager, downloadFile, transactionsToCSV, showToast
} from './utils.js';
import { evaluateBudgets } from './budgets.js';

const repState = {
  type: 'monthly', // monthly | weekly | yearly | custom | expense | income | weekend | budget
  month: toMonthKey(),
  year: String(new Date().getFullYear()),
  from: '',
  to: ''
};

export function renderReportsPage(container, ctx) {
  const { lang, currency, transactions, categories, preferences, rerender } = ctx;

  let txs = transactions.filter(t => (t.currency || currency) === currency);
  let periodLabel = '';

  if (repState.type === 'monthly') {
    txs = txs.filter(t => t.transactionDate.slice(0, 7) === repState.month);
    periodLabel = repState.month;
  } else if (repState.type === 'weekly') {
    const { startKey, endKey } = getWeekBounds();
    txs = txs.filter(t => t.transactionDate >= startKey && t.transactionDate <= endKey);
    periodLabel = `${startKey} → ${endKey}`;
  } else if (repState.type === 'yearly') {
    txs = txs.filter(t => t.transactionDate.slice(0, 4) === repState.year);
    periodLabel = repState.year;
  } else if (repState.type === 'custom') {
    if (repState.from) txs = txs.filter(t => t.transactionDate >= repState.from);
    if (repState.to) txs = txs.filter(t => t.transactionDate <= repState.to);
    periodLabel = `${repState.from || '...'} → ${repState.to || '...'}`;
  } else if (repState.type === 'expense') {
    txs = txs.filter(t => t.type === 'expense');
    periodLabel = lang === 'fr' ? 'Toutes les dépenses' : 'All Expenses';
  } else if (repState.type === 'income') {
    txs = txs.filter(t => t.type === 'income');
    periodLabel = lang === 'fr' ? 'Tous les revenus' : 'All Income';
  } else if (repState.type === 'weekend') {
    txs = txs.filter(t => t.isWeekend);
    periodLabel = lang === 'fr' ? 'Transactions de Week-end' : 'Weekend Transactions';
  } else if (repState.type === 'budget') {
    txs = txs.filter(t => t.transactionDate.slice(0, 7) === toMonthKey());
    periodLabel = `${lang === 'fr' ? 'Rapport Budgets' : 'Budget Report'} (${toMonthKey()})`;
  }

  const totalInc = txs.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const totalExp = txs.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
  const net = totalInc - totalExp;

  const catTotals = {};
  txs.filter(t => t.type === 'expense').forEach(t => {
    catTotals[t.category] = (catTotals[t.category] || 0) + Number(t.amount);
  });
  const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
  const { statuses: budgetStatuses } = evaluateBudgets(ctx);

  container.innerHTML = `
    <!-- Controls -->
    <div class="glass-card rounded-3xl p-4 mb-6 flex flex-wrap items-center justify-between gap-3 no-print">
      <div class="flex flex-wrap items-center gap-2">
        <select id="rep-type" class="form-input !w-auto text-xs font-semibold">
          <option value="monthly" ${repState.type === 'monthly' ? 'selected' : ''}>${lang === 'fr' ? 'Rapport Mensuel' : 'Monthly Report'}</option>
          <option value="weekly" ${repState.type === 'weekly' ? 'selected' : ''}>${lang === 'fr' ? 'Rapport Hebdomadaire' : 'Weekly Report'}</option>
          <option value="yearly" ${repState.type === 'yearly' ? 'selected' : ''}>${lang === 'fr' ? 'Rapport Annuel' : 'Yearly Report'}</option>
          <option value="custom" ${repState.type === 'custom' ? 'selected' : ''}>${lang === 'fr' ? 'Période Personnalisée' : 'Custom Period'}</option>
          <option value="expense" ${repState.type === 'expense' ? 'selected' : ''}>${lang === 'fr' ? 'Rapport Dépenses' : 'Expense Report'}</option>
          <option value="income" ${repState.type === 'income' ? 'selected' : ''}>${lang === 'fr' ? 'Rapport Revenus' : 'Income Report'}</option>
          <option value="weekend" ${repState.type === 'weekend' ? 'selected' : ''}>${lang === 'fr' ? 'Rapport Week-end' : 'Weekend Report'}</option>
          <option value="budget" ${repState.type === 'budget' ? 'selected' : ''}>${lang === 'fr' ? 'Rapport Budgets' : 'Budget Report'}</option>
        </select>
        ${repState.type === 'monthly' ? `<input id="rep-month" type="month" value="${escapeHtml(repState.month)}" class="form-input !w-auto text-xs" />` : ''}
        ${repState.type === 'yearly' ? `<input id="rep-year" type="number" min="2000" max="2100" value="${escapeHtml(repState.year)}" class="form-input !w-24 text-xs" />` : ''}
        ${repState.type === 'custom' ? `
          <input id="rep-from" type="date" value="${escapeHtml(repState.from)}" class="form-input !w-auto text-xs" />
          <span>→</span>
          <input id="rep-to" type="date" value="${escapeHtml(repState.to)}" class="form-input !w-auto text-xs" />
        ` : ''}
      </div>
      <div class="flex items-center gap-2">
        <button id="rep-csv-btn" type="button" class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500">
          <i data-lucide="download" class="h-4 w-4"></i> CSV
        </button>
        <button id="rep-print-btn" type="button" class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-500">
          <i data-lucide="printer" class="h-4 w-4"></i> ${lang === 'fr' ? 'Imprimer / PDF' : 'Print / PDF'}
        </button>
      </div>
    </div>

    <!-- Printable Report Body -->
    <div class="glass-card rounded-3xl p-6 space-y-6">
      <div class="flex flex-wrap items-center justify-between border-b border-slate-200 dark:border-white/10 pb-4 gap-2">
        <div>
          <h2 class="font-display text-xl font-extrabold">MyLife Finance — ${escapeHtml(periodLabel)}</h2>
          <p class="text-xs text-slate-400">${txs.length} transactions • ${currency}</p>
        </div>
        <div class="text-xs text-slate-400">${toDateKey()}</div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-4">
          <div class="text-xs text-slate-400">${lang === 'fr' ? 'Total Revenus' : 'Total Income'}</div>
          <div class="font-display text-xl font-extrabold text-emerald-500 mt-1">${formatMoney(totalInc, currency, lang)}</div>
        </div>
        <div class="rounded-2xl bg-rose-500/10 border border-rose-500/20 p-4">
          <div class="text-xs text-slate-400">${lang === 'fr' ? 'Total Dépenses' : 'Total Expenses'}</div>
          <div class="font-display text-xl font-extrabold text-rose-500 mt-1">${formatMoney(totalExp, currency, lang)}</div>
        </div>
        <div class="rounded-2xl bg-indigo-500/10 border border-indigo-500/20 p-4">
          <div class="text-xs text-slate-400">${lang === 'fr' ? 'Épargne Nette' : 'Net Savings'}</div>
          <div class="font-display text-xl font-extrabold ${net >= 0 ? 'text-indigo-400' : 'text-rose-500'} mt-1">${formatMoney(net, currency, lang)}</div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h3 class="font-display text-sm font-bold mb-3">${lang === 'fr' ? 'Dépenses par Catégorie' : 'Expenses by Category'}</h3>
          <div class="space-y-2 text-xs">
            ${sortedCats.length ? sortedCats.map(([id, amt]) => `
              <div class="flex justify-between py-1.5 border-b border-slate-200/50 dark:border-white/5">
                <span>${escapeHtml(getCategoryMeta('expense', id, categories, lang).label)}</span>
                <span class="font-bold">${formatMoney(amt, currency, lang)} (${totalExp > 0 ? ((amt / totalExp) * 100).toFixed(1) : 0}%)</span>
              </div>
            `).join('') : `<p class="text-slate-400">${lang === 'fr' ? 'Aucune dépense.' : 'No expenses.'}</p>`}
          </div>
        </div>
        <div>
          <h3 class="font-display text-sm font-bold mb-3">${lang === 'fr' ? 'Visualisation' : 'Visual Breakdown'}</h3>
          <div class="h-56"><canvas id="rep-chart"></canvas></div>
        </div>
      </div>

      ${repState.type === 'budget' && budgetStatuses.length ? `
        <div class="border-t border-slate-200 dark:border-white/10 pt-5">
          <h3 class="font-display text-sm font-bold mb-3">${lang === 'fr' ? 'État des Budgets' : 'Budget Compliance'}</h3>
          <div class="space-y-2 text-xs">
            ${budgetStatuses.map(b => `
              <div class="flex justify-between py-1.5 border-b border-slate-200/50 dark:border-white/5">
                <span>${escapeHtml(b.label)} (${escapeHtml(b.period)})</span>
                <span class="font-bold ${b.pct >= 100 ? 'text-rose-500' : 'text-emerald-500'}">${formatMoney(b.spent, currency, lang)} / ${formatMoney(b.amount, currency, lang)} (${b.pct.toFixed(0)}%)</span>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `;

  document.getElementById('rep-type').addEventListener('change', (e) => { repState.type = e.target.value; rerender(); });
  document.getElementById('rep-month')?.addEventListener('change', (e) => { repState.month = e.target.value; rerender(); });
  document.getElementById('rep-year')?.addEventListener('change', (e) => { repState.year = e.target.value; rerender(); });
  document.getElementById('rep-from')?.addEventListener('change', (e) => { repState.from = e.target.value; rerender(); });
  document.getElementById('rep-to')?.addEventListener('change', (e) => { repState.to = e.target.value; rerender(); });

  document.getElementById('rep-print-btn').addEventListener('click', () => window.print());
  document.getElementById('rep-csv-btn').addEventListener('click', () => {
    if (!txs.length) return showToast(lang === 'fr' ? 'Aucune donnée à exporter' : 'No data to export', 'warning');
    downloadFile(`mylife-report-${repState.type}-${toDateKey()}.csv`, transactionsToCSV(txs), 'text/csv;charset=utf-8;');
    showToast(lang === 'fr' ? 'Rapport CSV téléchargé !' : 'Report CSV downloaded!');
  });

  ChartManager.render('rep-chart', {
    type: 'bar',
    data: {
      labels: sortedCats.slice(0, 8).map(([id]) => getCategoryMeta('expense', id, categories, lang).label),
      datasets: [{
        label: currency,
        data: sortedCats.slice(0, 8).map(([, v]) => v),
        backgroundColor: sortedCats.slice(0, 8).map(([id]) => getCategoryMeta('expense', id, categories, lang).color),
        borderRadius: 6
      }]
    },
    options: { scales: { y: { beginAtZero: true } } }
  });
}
