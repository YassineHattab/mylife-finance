/**
 * MyLife Finance — Transactions Management, Modal Form, Bulk Actions & Global Search
 */
import { PAYMENT_METHODS } from './translations.js';
import {
  uid, escapeHtml, formatMoney, toDateKey, isWeekendDate,
  getAllCategories, getCategoryMeta, getPaymentLabel, formatDisplayDate,
  openModal, closeModal, confirmDialog, showToast, downloadFile, transactionsToCSV, refreshIcons
} from './utils.js';

export const txFilterState = {
  search: '',
  type: 'all',
  category: 'all',
  payment: 'all',
  from: '',
  to: '',
  sort: 'date_desc',
  selectedIds: new Set()
};

export function renderTxRowCompact(tx, ctx) {
  const { lang, currency, categories } = ctx;
  const meta = getCategoryMeta(tx.type, tx.category, categories, lang);
  const dt = formatDisplayDate(tx.transactionDate, lang);
  return `
    <div class="flex items-center justify-between gap-3 py-3">
      <div class="flex items-center gap-3 min-w-0">
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl" style="background:${meta.color}20; color:${meta.color}">
          <i data-lucide="${meta.icon}" class="h-4 w-4"></i>
        </div>
        <div class="min-w-0">
          <div class="text-sm font-semibold truncate">${escapeHtml(tx.description)}</div>
          <div class="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
            <span>${escapeHtml(meta.label)}</span>
            ${tx.merchant ? `<span>• ${escapeHtml(tx.merchant)}</span>` : ''}
            <span>• ${dt}</span>
            ${tx.isWeekend ? `<span class="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-400">WE</span>` : ''}
          </div>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <span class="font-display text-sm font-bold ${tx.type === 'income' ? 'text-emerald-500' : 'text-rose-500'}">
          ${tx.type === 'income' ? '+' : '-'}${formatMoney(tx.amount, tx.currency || currency, lang)}
        </span>
        <button type="button" data-edit-tx="${escapeHtml(tx.id)}" class="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-500/15 hover:text-indigo-400" title="Edit">
          <i data-lucide="pencil" class="h-3.5 w-3.5"></i>
        </button>
      </div>
    </div>
  `;
}

export function renderTransactionsPage(container, ctx) {
  const { lang, currency, transactions, categories, dataService, rerender } = ctx;
  const f = txFilterState;
  const allCats = [
    ...getAllCategories('expense', categories),
    ...getAllCategories('income', categories)
  ];

  const filtered = transactions.filter(tx => {
    if (f.type !== 'all' && tx.type !== f.type) return false;
    if (f.category !== 'all' && tx.category !== f.category) return false;
    if (f.payment !== 'all' && tx.paymentMethod !== f.payment) return false;
    if (f.from && tx.transactionDate < f.from) return false;
    if (f.to && tx.transactionDate > f.to) return false;
    if (f.search) {
      const q = f.search.toLowerCase();
      const meta = getCategoryMeta(tx.type, tx.category, categories, lang);
      const hay = `${tx.description} ${tx.merchant || ''} ${tx.subcategory || ''} ${tx.notes || ''} ${tx.location || ''} ${meta.label} ${(tx.tags || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    if (f.sort === 'date_asc') return a.transactionDate.localeCompare(b.transactionDate);
    if (f.sort === 'amount_desc') return Number(b.amount) - Number(a.amount);
    if (f.sort === 'amount_asc') return Number(a.amount) - Number(b.amount);
    return b.transactionDate.localeCompare(a.transactionDate);
  });

  // Currency-safe totals (only sum transactions matching active currency)
  const sameCurr = filtered.filter(tx => (tx.currency || currency) === currency);
  const sumInc = sameCurr.filter(x => x.type === 'income').reduce((s, x) => s + Number(x.amount), 0);
  const sumExp = sameCurr.filter(x => x.type === 'expense').reduce((s, x) => s + Number(x.amount), 0);

  container.innerHTML = `
    <!-- Summary & Action Strip -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
      <div class="glass-card rounded-2xl p-4 flex items-center justify-between">
        <span class="text-xs text-slate-500 dark:text-slate-400">${lang === 'fr' ? 'Transactions' : 'Transactions'}</span>
        <span class="font-display font-bold text-lg">${filtered.length}</span>
      </div>
      <div class="glass-card rounded-2xl p-4 flex items-center justify-between">
        <span class="text-xs text-slate-500 dark:text-slate-400">${lang === 'fr' ? 'Revenus filtrés' : 'Filtered Income'}</span>
        <span class="font-display font-bold text-lg text-emerald-500">+${formatMoney(sumInc, currency, lang)}</span>
      </div>
      <div class="glass-card rounded-2xl p-4 flex items-center justify-between">
        <span class="text-xs text-slate-500 dark:text-slate-400">${lang === 'fr' ? 'Dépenses filtrées' : 'Filtered Expenses'}</span>
        <span class="font-display font-bold text-lg text-rose-500">-${formatMoney(sumExp, currency, lang)}</span>
      </div>
    </div>

    <!-- Filter Bar -->
    <div class="glass-card rounded-3xl p-4 mb-5 space-y-3">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <input id="txf-search" type="text" value="${escapeHtml(f.search)}" placeholder="${lang === 'fr' ? 'Rechercher description, marchand, tag...' : 'Search description, merchant, tag...'}" class="form-input lg:col-span-2" />
        <select id="txf-type" class="form-input">
          <option value="all" ${f.type === 'all' ? 'selected' : ''}>${lang === 'fr' ? 'Type: Tous' : 'Type: All'}</option>
          <option value="expense" ${f.type === 'expense' ? 'selected' : ''}>${lang === 'fr' ? 'Dépenses' : 'Expenses'}</option>
          <option value="income" ${f.type === 'income' ? 'selected' : ''}>${lang === 'fr' ? 'Revenus' : 'Income'}</option>
        </select>
        <select id="txf-cat" class="form-input">
          <option value="all">${lang === 'fr' ? 'Catégorie: Toutes' : 'Category: All'}</option>
          ${allCats.map(c => `<option value="${escapeHtml(c.id)}" ${f.category === c.id ? 'selected' : ''}>${escapeHtml(c.name || c[lang] || c.fr)}</option>`).join('')}
        </select>
        <select id="txf-pay" class="form-input">
          <option value="all">${lang === 'fr' ? 'Paiement: Tous' : 'Payment: All'}</option>
          ${PAYMENT_METHODS.map(p => `<option value="${p.id}" ${f.payment === p.id ? 'selected' : ''}>${escapeHtml(p[lang])}</option>`).join('')}
        </select>
        <select id="txf-sort" class="form-input">
          <option value="date_desc" ${f.sort === 'date_desc' ? 'selected' : ''}>${lang === 'fr' ? 'Date ↓ (récent)' : 'Date ↓ (newest)'}</option>
          <option value="date_asc" ${f.sort === 'date_asc' ? 'selected' : ''}>${lang === 'fr' ? 'Date ↑ (ancien)' : 'Date ↑ (oldest)'}</option>
          <option value="amount_desc" ${f.sort === 'amount_desc' ? 'selected' : ''}>${lang === 'fr' ? 'Montant ↓' : 'Amount ↓'}</option>
          <option value="amount_asc" ${f.sort === 'amount_asc' ? 'selected' : ''}>${lang === 'fr' ? 'Montant ↑' : 'Amount ↑'}</option>
        </select>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <input id="txf-from" type="date" value="${escapeHtml(f.from)}" class="form-input !w-auto !py-1.5 text-xs" />
          <span class="text-slate-400">→</span>
          <input id="txf-to" type="date" value="${escapeHtml(f.to)}" class="form-input !w-auto !py-1.5 text-xs" />
          <button id="txf-reset" type="button" class="rounded-xl px-3 py-1.5 text-xs font-semibold text-indigo-400 hover:bg-indigo-500/10">${lang === 'fr' ? 'Réinitialiser' : 'Reset'}</button>
        </div>
        <div class="flex items-center gap-2">
          ${f.selectedIds.size > 0 ? `
            <button id="tx-bulk-delete" type="button" class="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500">
              <i data-lucide="trash-2" class="h-3.5 w-3.5"></i>
              ${lang === 'fr' ? `Supprimer (${f.selectedIds.size})` : `Delete (${f.selectedIds.size})`}
            </button>
          ` : ''}
          <button id="tx-export-csv" type="button" class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20">
            <i data-lucide="download" class="h-3.5 w-3.5"></i>
            CSV
          </button>
        </div>
      </div>
    </div>

    <!-- Table -->
    <div class="glass-card rounded-3xl overflow-hidden">
      ${filtered.length ? `
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs sm:text-sm">
            <thead class="border-b border-slate-200/80 dark:border-white/10 text-[11px] uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th class="px-3 py-3 w-8"><input type="checkbox" id="tx-select-all" class="accent-indigo-500" ${filtered.length && filtered.every(t => f.selectedIds.has(t.id)) ? 'checked' : ''} /></th>
                <th class="px-4 py-3">${lang === 'fr' ? 'Description' : 'Description'}</th>
                <th class="px-4 py-3">${lang === 'fr' ? 'Catégorie' : 'Category'}</th>
                <th class="px-4 py-3 hidden md:table-cell">${lang === 'fr' ? 'Date' : 'Date'}</th>
                <th class="px-4 py-3 text-right">${lang === 'fr' ? 'Montant' : 'Amount'}</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200/60 dark:divide-white/5">
              ${filtered.map(tx => {
                const meta = getCategoryMeta(tx.type, tx.category, categories, lang);
                return `
                  <tr class="hover:bg-slate-500/5 transition">
                    <td class="px-3 py-3">
                      <input type="checkbox" data-select-tx="${escapeHtml(tx.id)}" class="accent-indigo-500" ${f.selectedIds.has(tx.id) ? 'checked' : ''} />
                    </td>
                    <td class="px-4 py-3">
                      <div class="font-semibold">${escapeHtml(tx.description)}</div>
                      <div class="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-1.5 mt-0.5">
                        ${tx.merchant ? `<span>🏪 ${escapeHtml(tx.merchant)}</span>` : ''}
                        ${tx.subcategory ? `<span>• ${escapeHtml(tx.subcategory)}</span>` : ''}
                        ${tx.paymentMethod ? `<span>• ${escapeHtml(getPaymentLabel(tx.paymentMethod, lang))}</span>` : ''}
                        ${tx.isWeekend ? `<span class="rounded bg-rose-500/15 px-1.5 text-rose-400">Week-end</span>` : ''}
                        ${(tx.tags || []).map(tg => `<span class="rounded bg-indigo-500/15 px-1.5 text-indigo-400">#${escapeHtml(tg)}</span>`).join('')}
                      </div>
                    </td>
                    <td class="px-4 py-3">
                      <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold" style="background:${meta.color}20; color:${meta.color}">
                        <i data-lucide="${meta.icon}" class="h-3 w-3"></i>
                        ${escapeHtml(meta.label)}
                      </span>
                    </td>
                    <td class="px-4 py-3 hidden md:table-cell text-xs text-slate-500 dark:text-slate-400">${formatDisplayDate(tx.transactionDate, lang)}</td>
                    <td class="px-4 py-3 text-right font-display font-bold whitespace-nowrap ${tx.type === 'income' ? 'text-emerald-500' : 'text-rose-500'}">
                      ${tx.type === 'income' ? '+' : '-'}${formatMoney(tx.amount, tx.currency || currency, lang)}
                    </td>
                    <td class="px-4 py-3 text-right whitespace-nowrap">
                      <button type="button" data-view-tx="${escapeHtml(tx.id)}" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-500/15" title="Details"><i data-lucide="eye" class="h-4 w-4"></i></button>
                      <button type="button" data-edit-tx="${escapeHtml(tx.id)}" class="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-500/15 hover:text-indigo-400" title="Edit"><i data-lucide="pencil" class="h-4 w-4"></i></button>
                      <button type="button" data-del-tx="${escapeHtml(tx.id)}" class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400" title="Delete"><i data-lucide="trash-2" class="h-4 w-4"></i></button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="p-10 text-center space-y-2">
          <p class="text-sm font-semibold text-slate-400">${lang === 'fr' ? 'Aucune transaction trouvée.' : 'No transactions found.'}</p>
          <button type="button" id="tx-empty-add" class="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500">+ ${lang === 'fr' ? 'Ajouter une transaction' : 'Add Transaction'}</button>
        </div>
      `}
    </div>
  `;

  // Bind filter events
  const bind = (id, key, evt = 'change') => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(evt, () => { f[key] = el.value; rerender(); });
  };
  bind('txf-search', 'search', 'input');
  bind('txf-type', 'type');
  bind('txf-cat', 'category');
  bind('txf-pay', 'payment');
  bind('txf-sort', 'sort');
  bind('txf-from', 'from');
  bind('txf-to', 'to');

  document.getElementById('txf-reset')?.addEventListener('click', () => {
    Object.assign(f, { search: '', type: 'all', category: 'all', payment: 'all', from: '', to: '', sort: 'date_desc' });
    f.selectedIds.clear();
    rerender();
  });

  document.getElementById('tx-empty-add')?.addEventListener('click', () => openTransactionModal(ctx, 'expense'));

  document.getElementById('tx-export-csv')?.addEventListener('click', () => {
    if (!filtered.length) return showToast(lang === 'fr' ? 'Aucune donnée à exporter' : 'No data to export', 'warning');
    downloadFile(`mylife-transactions-${toDateKey()}.csv`, transactionsToCSV(filtered), 'text/csv;charset=utf-8;');
    showToast(lang === 'fr' ? 'Export CSV téléchargé !' : 'CSV exported!');
  });

  // Bulk select
  document.getElementById('tx-select-all')?.addEventListener('change', (e) => {
    if (e.target.checked) filtered.forEach(t => f.selectedIds.add(t.id));
    else f.selectedIds.clear();
    rerender();
  });
  container.querySelectorAll('[data-select-tx]').forEach(cb => {
    cb.addEventListener('change', () => {
      const id = cb.getAttribute('data-select-tx');
      if (cb.checked) f.selectedIds.add(id);
      else f.selectedIds.delete(id);
      rerender();
    });
  });

  document.getElementById('tx-bulk-delete')?.addEventListener('click', () => {
    const ids = Array.from(f.selectedIds);
    confirmDialog(
      lang === 'fr' ? `Supprimer ${ids.length} transactions ?` : `Delete ${ids.length} transactions?`,
      lang === 'fr' ? 'Cette action est irréversible.' : 'This action cannot be undone.',
      async () => {
        for (const id of ids) await dataService.deleteDocById('transactions', id);
        f.selectedIds.clear();
        showToast(lang === 'fr' ? 'Transactions supprimées' : 'Transactions deleted', 'info');
        rerender();
      }
    );
  });

  // Row actions
  container.querySelectorAll('[data-view-tx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tx = transactions.find(t => t.id === btn.getAttribute('data-view-tx'));
      if (!tx) return;
      const meta = getCategoryMeta(tx.type, tx.category, categories, lang);
      document.getElementById('detail-modal-title').textContent = tx.description;
      document.getElementById('detail-modal-sub').textContent = `${meta.label} • ${formatDisplayDate(tx.transactionDate, lang)}`;
      document.getElementById('detail-modal-body').innerHTML = `
        <div class="space-y-2 text-xs sm:text-sm">
          <div class="flex justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10"><span class="text-slate-400">Montant</span><strong class="${tx.type === 'income' ? 'text-emerald-500' : 'text-rose-500'}">${formatMoney(tx.amount, tx.currency || currency, lang)}</strong></div>
          <div class="flex justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10"><span class="text-slate-400">Marchand</span><span>${escapeHtml(tx.merchant || '—')}</span></div>
          <div class="flex justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10"><span class="text-slate-400">Sous-catégorie</span><span>${escapeHtml(tx.subcategory || '—')}</span></div>
          <div class="flex justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10"><span class="text-slate-400">Paiement</span><span>${escapeHtml(getPaymentLabel(tx.paymentMethod, lang))}</span></div>
          <div class="flex justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10"><span class="text-slate-400">Lieu</span><span>${escapeHtml(tx.location || '—')}</span></div>
          <div class="flex justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10"><span class="text-slate-400">Tags</span><span>${(tx.tags || []).map(x => '#' + escapeHtml(x)).join(' ') || '—'}</span></div>
          <div class="pt-1"><span class="text-slate-400 block mb-1">Notes</span><p class="rounded-xl bg-slate-500/10 p-3">${escapeHtml(tx.notes || '—')}</p></div>
        </div>
      `;
      openModal('detail-modal');
    });
  });

  container.querySelectorAll('[data-edit-tx]').forEach(btn => {
    btn.addEventListener('click', () => openTransactionModal(ctx, 'expense', btn.getAttribute('data-edit-tx')));
  });

  container.querySelectorAll('[data-del-tx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-del-tx');
      confirmDialog(
        lang === 'fr' ? 'Supprimer cette transaction ?' : 'Delete this transaction?',
        lang === 'fr' ? 'Cette action est définitive.' : 'This action is permanent.',
        async () => {
          await dataService.deleteDocById('transactions', id);
          showToast(lang === 'fr' ? 'Transaction supprimée' : 'Transaction deleted', 'info');
          rerender();
        }
      );
    });
  });
}

/* ==================== TRANSACTION ADD / EDIT MODAL ==================== */
export function openTransactionModal(ctx, defaultType = 'expense', editId = null, prefillDate = null) {
  const { lang, currency, categories, transactions } = ctx;
  const form = document.getElementById('tx-form');
  form.reset();

  const existing = editId ? transactions.find(t => t.id === editId) : null;
  const type = existing ? existing.type : defaultType;

  document.getElementById('tx-id').value = existing ? existing.id : '';
  document.getElementById('tx-curr-label').textContent = existing?.currency || currency;
  document.getElementById('tx-modal-title').textContent = existing
    ? (lang === 'fr' ? 'Modifier la transaction' : 'Edit Transaction')
    : (lang === 'fr' ? 'Nouvelle transaction' : 'New Transaction');

  const paymentSel = document.getElementById('tx-payment');
  paymentSel.innerHTML = PAYMENT_METHODS.map(p => `<option value="${p.id}">${escapeHtml(p[lang])}</option>`).join('');

  const applyTypeUI = (t) => {
    document.getElementById('tx-type').value = t;
    document.getElementById('tx-type-expense-btn').className = `rounded-xl py-2 text-xs font-bold transition ${t === 'expense' ? 'bg-rose-600 text-white shadow' : 'text-slate-500'}`;
    document.getElementById('tx-type-income-btn').className = `rounded-xl py-2 text-xs font-bold transition ${t === 'income' ? 'bg-emerald-600 text-white shadow' : 'text-slate-500'}`;
    const cats = getAllCategories(t, categories);
    document.getElementById('tx-category').innerHTML = cats.map(c =>
      `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name || c[lang] || c.fr)}</option>`
    ).join('');
  };

  document.getElementById('tx-type-expense-btn').onclick = () => applyTypeUI('expense');
  document.getElementById('tx-type-income-btn').onclick = () => applyTypeUI('income');
  applyTypeUI(type);

  if (existing) {
    document.getElementById('tx-amount').value = existing.amount;
    document.getElementById('tx-date').value = existing.transactionDate.slice(0, 10);
    document.getElementById('tx-category').value = existing.category;
    document.getElementById('tx-subcategory').value = existing.subcategory || '';
    document.getElementById('tx-description').value = existing.description;
    document.getElementById('tx-merchant').value = existing.merchant || '';
    document.getElementById('tx-payment').value = existing.paymentMethod || 'cash';
    document.getElementById('tx-location').value = existing.location || '';
    document.getElementById('tx-tags').value = (existing.tags || []).join(', ');
    document.getElementById('tx-is-recurring').checked = Boolean(existing.isRecurring);
    document.getElementById('tx-notes').value = existing.notes || '';
  } else {
    document.getElementById('tx-date').value = prefillDate || toDateKey();
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('tx-save-btn');
    if (saveBtn.disabled) return;
    const amount = parseFloat(document.getElementById('tx-amount').value);
    const description = document.getElementById('tx-description').value.trim();
    const transactionDate = document.getElementById('tx-date').value;
    if (!amount || amount <= 0 || !description || !transactionDate) {
      showToast(lang === 'fr' ? 'Veuillez remplir les champs obligatoires.' : 'Please fill all required fields.', 'warning');
      return;
    }

    saveBtn.disabled = true;
    try {
      const tagsRaw = document.getElementById('tx-tags').value;
      const tags = tagsRaw ? tagsRaw.split(',').map(s => s.trim()).filter(Boolean) : [];
      const record = {
        id: document.getElementById('tx-id').value || uid('tx'),
        type: document.getElementById('tx-type').value,
        amount: Math.round(amount * 100) / 100,
        currency: existing?.currency || currency,
        category: document.getElementById('tx-category').value,
        subcategory: document.getElementById('tx-subcategory').value.trim(),
        description,
        merchant: document.getElementById('tx-merchant').value.trim(),
        transactionDate,
        paymentMethod: document.getElementById('tx-payment').value,
        location: document.getElementById('tx-location').value.trim(),
        tags,
        isRecurring: document.getElementById('tx-is-recurring').checked,
        notes: document.getElementById('tx-notes').value.trim(),
        isWeekend: isWeekendDate(transactionDate, ctx.preferences.weekendDays)
      };
      await ctx.dataService.saveDoc('transactions', record);
      closeModal('tx-modal');
      showToast(lang === 'fr' ? 'Transaction enregistrée !' : 'Transaction saved!');
      ctx.rerender();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      saveBtn.disabled = false;
    }
  };

  openModal('tx-modal');
}

/* ==================== GLOBAL SEARCH RENDERER ==================== */
export function renderGlobalSearchResults(query, ctx) {
  const resultsEl = document.getElementById('global-search-results');
  const q = query.trim().toLowerCase();
  if (!q) {
    resultsEl.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">${ctx.lang === 'fr' ? 'Tapez pour rechercher dans vos transactions, marchands, notes, tags et catégories...' : 'Type to search transactions, merchants, notes, tags, and categories...'}</p>`;
    return;
  }
  const matches = ctx.transactions.filter(tx => {
    const meta = getCategoryMeta(tx.type, tx.category, ctx.categories, ctx.lang);
    const hay = `${tx.description} ${tx.merchant || ''} ${tx.subcategory || ''} ${tx.notes || ''} ${meta.label} ${(tx.tags || []).join(' ')}`.toLowerCase();
    return hay.includes(q);
  }).slice(0, 20);

  if (!matches.length) {
    resultsEl.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">${ctx.lang === 'fr' ? 'Aucun résultat.' : 'No matching records.'}</p>`;
    return;
  }

  resultsEl.innerHTML = `<div class="divide-y divide-slate-200/60 dark:divide-white/5">${matches.map(tx => renderTxRowCompact(tx, ctx)).join('')}</div>`;
  resultsEl.querySelectorAll('[data-edit-tx]').forEach(btn => {
    btn.addEventListener('click', () => {
      closeModal('search-modal');
      openTransactionModal(ctx, 'expense', btn.getAttribute('data-edit-tx'));
    });
  });
  refreshIcons();
}
