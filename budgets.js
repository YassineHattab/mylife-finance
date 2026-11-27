/**
 * MyLife Finance — Budget Management & Automatic In-App Warning Engine
 */
import {
  uid, escapeHtml, formatMoney, toMonthKey, getWeekBounds, toDateKey,
  getAllCategories, getCategoryMeta, confirmDialog, showToast
} from './utils.js';

export function evaluateBudgets(ctx) {
  const { transactions, budgets, currency, categories, lang } = ctx;
  const curMonth = toMonthKey();
  const today = toDateKey();
  const { startKey: wkStart, endKey: wkEnd } = getWeekBounds();

  const expenses = transactions.filter(t => t.type === 'expense' && (t.currency || currency) === currency);
  const monthExpenses = expenses.filter(t => t.transactionDate.slice(0, 7) === curMonth);
  const weekExpenses = expenses.filter(t => t.transactionDate >= wkStart && t.transactionDate <= wkEnd);
  const todayExpenses = expenses.filter(t => t.transactionDate === today);

  const statuses = budgets.map(b => {
    let spent = 0;
    if (b.period === 'daily') spent = todayExpenses.reduce((s, t) => s + Number(t.amount), 0);
    else if (b.period === 'weekly') spent = weekExpenses.reduce((s, t) => s + Number(t.amount), 0);
    else if (b.period === 'monthly') spent = monthExpenses.reduce((s, t) => s + Number(t.amount), 0);
    else if (b.period === 'category') spent = monthExpenses.filter(t => t.category === b.category).reduce((s, t) => s + Number(t.amount), 0);
    else if (b.period === 'custom' && b.startDate && b.endDate) {
      spent = expenses.filter(t => t.transactionDate >= b.startDate && t.transactionDate <= b.endDate).reduce((s, t) => s + Number(t.amount), 0);
    }
    const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0;
    const label = b.period === 'category'
      ? getCategoryMeta('expense', b.category, categories, lang).label
      : (b.label || b.period);
    return { ...b, label, spent, remaining: b.amount - spent, pct };
  });

  const alerts = [];
  statuses.forEach(bs => {
    if (bs.pct >= 100) alerts.push({ level: 'danger', text: `${bs.label}: ${lang === 'fr' ? 'Budget dépassé' : 'Budget exceeded'} (${bs.pct.toFixed(0)}%)` });
    else if (bs.pct >= 90) alerts.push({ level: 'warning', text: `${bs.label}: ${lang === 'fr' ? 'Critique 90%+' : 'Critical 90%+'} (${bs.pct.toFixed(0)}%)` });
    else if (bs.pct >= 75) alerts.push({ level: 'info', text: `${bs.label}: ${lang === 'fr' ? 'Attention 75%+' : 'Approaching limit'} (${bs.pct.toFixed(0)}%)` });
  });

  return { statuses, alerts };
}

export function renderBudgetsPage(container, ctx) {
  const { lang, currency, categories, dataService, rerender } = ctx;
  const { statuses } = evaluateBudgets(ctx);
  const expCats = getAllCategories('expense', categories);

  container.innerHTML = `
    <!-- Create / Update Budget Form -->
    <form id="budget-form" class="glass-card rounded-3xl p-5 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
      <div>
        <label class="block text-xs font-semibold text-slate-400 mb-1">${lang === 'fr' ? 'Période / Type' : 'Period / Type'}</label>
        <select id="bud-period" class="form-input">
          <option value="monthly">${lang === 'fr' ? 'Mensuel global' : 'Monthly Total'}</option>
          <option value="weekly">${lang === 'fr' ? 'Hebdomadaire' : 'Weekly Total'}</option>
          <option value="category">${lang === 'fr' ? 'Par catégorie (mensuel)' : 'By Category (Monthly)'}</option>
          <option value="custom">${lang === 'fr' ? 'Période personnalisée' : 'Custom Period'}</option>
        </select>
      </div>
      <div id="bud-cat-wrap" class="hidden">
        <label class="block text-xs font-semibold text-slate-400 mb-1">${lang === 'fr' ? 'Catégorie' : 'Category'}</label>
        <select id="bud-category" class="form-input">
          ${expCats.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name || c[lang] || c.fr)}</option>`).join('')}
        </select>
      </div>
      <div id="bud-custom-dates" class="hidden sm:col-span-2 grid grid-cols-2 gap-2">
        <div>
          <label class="block text-xs font-semibold text-slate-400 mb-1">${lang === 'fr' ? 'Début' : 'Start'}</label>
          <input type="date" id="bud-start" class="form-input" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-400 mb-1">${lang === 'fr' ? 'Fin' : 'End'}</label>
          <input type="date" id="bud-end" class="form-input" />
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-400 mb-1">${lang === 'fr' ? 'Limite' : 'Limit'} (${currency})</label>
        <input type="number" step="1" min="1" required id="bud-amount" placeholder="450" class="form-input font-bold" />
      </div>
      <button type="submit" class="rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white hover:bg-indigo-500 transition">
        + ${lang === 'fr' ? 'Enregistrer Budget' : 'Save Budget'}
      </button>
    </form>

    <!-- Budget Progress Cards -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${statuses.length ? statuses.map(b => {
        const barColor = b.pct >= 100 ? 'bg-rose-500' : (b.pct >= 90 ? 'bg-orange-500' : (b.pct >= 75 ? 'bg-amber-500' : 'bg-emerald-500'));
        const badgeText = b.pct >= 100 ? (lang === 'fr' ? 'Dépassé' : 'Exceeded') : (b.pct >= 75 ? (lang === 'fr' ? 'Attention' : 'Warning') : 'OK');
        const badgeCls = b.pct >= 100 ? 'bg-rose-500/20 text-rose-400' : (b.pct >= 75 ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400');
        return `
          <div class="glass-card rounded-3xl p-5">
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center gap-2">
                <span class="font-display font-bold text-base">${escapeHtml(b.label)}</span>
                <span class="rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeCls}">${badgeText}</span>
              </div>
              <button type="button" data-del-bud="${escapeHtml(b.id)}" class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400">
                <i data-lucide="trash-2" class="h-4 w-4"></i>
              </button>
            </div>
            <div class="flex justify-between text-xs mb-1.5">
              <span>${formatMoney(b.spent, currency, lang)} / <strong>${formatMoney(b.amount, currency, lang)}</strong></span>
              <span class="font-bold">${b.pct.toFixed(1)}%</span>
            </div>
            <div class="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div class="h-full rounded-full transition-all duration-500 ${barColor}" style="width:${Math.min(100, b.pct)}%"></div>
            </div>
            <div class="mt-2.5 flex items-center justify-between text-xs text-slate-400">
              <span>${lang === 'fr' ? 'Restant' : 'Remaining'}: <strong class="${b.remaining < 0 ? 'text-rose-500' : 'text-emerald-500'}">${formatMoney(b.remaining, currency, lang)}</strong></span>
              <span class="uppercase text-[10px]">${escapeHtml(b.period)}</span>
            </div>
          </div>
        `;
      }).join('') : `<div class="glass-card rounded-3xl p-10 text-center text-xs text-slate-400 md:col-span-2">${lang === 'fr' ? 'Aucun budget configuré. Créez votre première limite ci-dessus.' : 'No budgets yet. Create your first spending limit above.'}</div>`}
    </div>
  `;

  const periodSel = document.getElementById('bud-period');
  const toggleFields = () => {
    document.getElementById('bud-cat-wrap').classList.toggle('hidden', periodSel.value !== 'category');
    document.getElementById('bud-custom-dates').classList.toggle('hidden', periodSel.value !== 'custom');
  };
  periodSel.addEventListener('change', toggleFields);

  document.getElementById('budget-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const period = periodSel.value;
    const category = period === 'category' ? document.getElementById('bud-category').value : '';
    const amount = parseFloat(document.getElementById('bud-amount').value);
    if (!amount || amount <= 0) return;

    const existing = ctx.budgets.find(b => b.period === period && (b.category || '') === category && period !== 'custom');
    const record = {
      id: existing ? existing.id : uid('bud'),
      period,
      category,
      amount,
      currency,
      startDate: period === 'custom' ? document.getElementById('bud-start').value : '',
      endDate: period === 'custom' ? document.getElementById('bud-end').value : ''
    };
    await dataService.saveDoc('budgets', record);
    showToast(lang === 'fr' ? 'Budget enregistré !' : 'Budget saved!');
    rerender();
  });

  container.querySelectorAll('[data-del-bud]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-del-bud');
      confirmDialog(
        lang === 'fr' ? 'Supprimer ce budget ?' : 'Delete this budget?',
        lang === 'fr' ? 'Cette limite sera retirée.' : 'This limit will be removed.',
        async () => {
          await dataService.deleteDocById('budgets', id);
          showToast(lang === 'fr' ? 'Budget supprimé' : 'Budget deleted', 'info');
          rerender();
        }
      );
    });
  });
}
