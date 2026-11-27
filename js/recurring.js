/**
 * MyLife Finance — Recurring Transactions with Idempotent Client-Side Generation
 * Deterministic IDs (rec_{recurringId}_{YYYY-MM-DD}) prevent duplicate transactions across devices.
 */
import {
  uid, escapeHtml, formatMoney, parseLocalDate, toDateKey, isWeekendDate,
  getAllCategories, getCategoryMeta, confirmDialog, showToast
} from './utils.js';

function advanceDate(dateKey, frequency) {
  const d = parseLocalDate(dateKey);
  if (frequency === 'daily') d.setDate(d.getDate() + 1);
  else if (frequency === 'weekly') d.setDate(d.getDate() + 7);
  else if (frequency === 'monthly') d.setMonth(d.getMonth() + 1);
  else if (frequency === 'yearly') d.setFullYear(d.getFullYear() + 1);
  return toDateKey(d);
}

/**
 * Safely generates due recurring transactions up to today using deterministic IDs.
 */
export async function processDueRecurring(ctx) {
  const { recurring, transactions, preferences, dataService } = ctx;
  const today = toDateKey();
  const existingIds = new Set(transactions.map(t => t.id));
  let generatedCount = 0;

  for (const rec of recurring) {
    if (!rec.active) continue;
    let next = rec.nextOccurrence || rec.startDate;
    if (!next) continue;

    let guard = 0;
    let updatedNext = next;
    while (updatedNext <= today && guard < 12) {
      if (rec.endDate && updatedNext > rec.endDate) break;
      const detId = `rec_${rec.id}_${updatedNext}`;
      if (!existingIds.has(detId)) {
        const tx = {
          id: detId,
          type: rec.type,
          amount: Number(rec.amount),
          currency: rec.currency || preferences.currency,
          category: rec.category,
          subcategory: 'Auto-Recurring',
          description: rec.title,
          merchant: rec.merchant || '',
          transactionDate: updatedNext,
          paymentMethod: rec.paymentMethod || 'transfer',
          location: '',
          tags: ['recurring'],
          isRecurring: true,
          recurringSourceId: rec.id,
          isWeekend: isWeekendDate(updatedNext, preferences.weekendDays),
          notes: `Generated from recurring rule: ${rec.title}`
        };
        await dataService.saveDoc('transactions', tx);
        existingIds.add(detId);
        generatedCount++;
      }
      updatedNext = advanceDate(updatedNext, rec.frequency);
      guard++;
    }

    if (updatedNext !== next) {
      await dataService.saveDoc('recurring', { ...rec, nextOccurrence: updatedNext });
    }
  }
  return generatedCount;
}

export function renderRecurringPage(container, ctx) {
  const { lang, currency, recurring, categories, dataService, rerender } = ctx;

  container.innerHTML = `
    <!-- Add Recurring Form -->
    <form id="rec-form" class="glass-card rounded-3xl p-5 mb-6 space-y-3">
      <h3 class="font-display text-sm font-bold">${lang === 'fr' ? 'Nouvelle Transaction Récurrente' : 'New Recurring Transaction'}</h3>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <input type="text" required id="rec-title" placeholder="${lang === 'fr' ? 'Titre (Loyer, Internet, Bourse...)' : 'Title (Rent, Internet, Scholarship...)'}" class="form-input lg:col-span-2" />
        <select id="rec-type" class="form-input">
          <option value="expense">${lang === 'fr' ? 'Dépense' : 'Expense'}</option>
          <option value="income">${lang === 'fr' ? 'Revenu' : 'Income'}</option>
        </select>
        <input type="number" step="0.01" min="0.01" required id="rec-amount" placeholder="${currency}" class="form-input font-bold" />
        <select id="rec-cat" class="form-input"></select>
        <select id="rec-freq" class="form-input">
          <option value="monthly">${lang === 'fr' ? 'Mensuel' : 'Monthly'}</option>
          <option value="weekly">${lang === 'fr' ? 'Hebdomadaire' : 'Weekly'}</option>
          <option value="daily">${lang === 'fr' ? 'Quotidien' : 'Daily'}</option>
          <option value="yearly">${lang === 'fr' ? 'Annuel' : 'Yearly'}</option>
        </select>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div>
          <label class="block text-xs text-slate-400 mb-1">${lang === 'fr' ? 'Date de début' : 'Start Date'}</label>
          <input type="date" required id="rec-start" value="${toDateKey()}" class="form-input" />
        </div>
        <div>
          <label class="block text-xs text-slate-400 mb-1">${lang === 'fr' ? 'Date de fin (optionnel)' : 'End Date (optional)'}</label>
          <input type="date" id="rec-end" class="form-input" />
        </div>
        <button type="submit" class="rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white hover:bg-indigo-500">+ ${lang === 'fr' ? 'Planifier' : 'Schedule'}</button>
      </div>
    </form>

    <!-- List -->
    <div class="glass-card rounded-3xl p-5">
      <div class="flex items-center justify-between mb-4">
        <h3 class="font-display text-sm font-bold">${lang === 'fr' ? 'Échéancier Récurrent (planifié vs exécuté)' : 'Scheduled Recurring Rules'}</h3>
        <button id="rec-run-now" type="button" class="rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-400 hover:bg-indigo-500/20">
          ${lang === 'fr' ? 'Vérifier les échéances dues' : 'Check Due Occurrences'}
        </button>
      </div>
      <div class="space-y-2.5">
        ${recurring.length ? recurring.map(r => {
          const meta = getCategoryMeta(r.type, r.category, categories, lang);
          return `
            <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-white/10 p-4 ${r.active ? '' : 'opacity-55'}">
              <div class="flex items-center gap-3">
                <div class="flex h-10 w-10 items-center justify-center rounded-xl" style="background:${meta.color}20; color:${meta.color}">
                  <i data-lucide="${meta.icon}" class="h-4 w-4"></i>
                </div>
                <div>
                  <div class="font-bold text-sm">${escapeHtml(r.title)}</div>
                  <div class="text-[11px] text-slate-400">
                    ${escapeHtml(r.frequency)} • ${lang === 'fr' ? 'Prochaine' : 'Next'}: <strong>${escapeHtml(r.nextOccurrence || r.startDate)}</strong>
                    ${r.endDate ? `• Fin: ${escapeHtml(r.endDate)}` : ''}
                  </div>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <span class="font-display font-bold ${r.type === 'income' ? 'text-emerald-500' : 'text-rose-500'}">
                  ${r.type === 'income' ? '+' : '-'}${formatMoney(r.amount, r.currency || currency, lang)}
                </span>
                <button type="button" data-toggle-rec="${escapeHtml(r.id)}" class="rounded-lg px-2.5 py-1 text-[11px] font-semibold ${r.active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-500/20 text-slate-400'}">
                  ${r.active ? (lang === 'fr' ? 'Actif' : 'Active') : (lang === 'fr' ? 'Pausé' : 'Paused')}
                </button>
                <button type="button" data-del-rec="${escapeHtml(r.id)}" class="rounded-lg p-1.5 text-slate-400 hover:text-rose-400"><i data-lucide="trash-2" class="h-4 w-4"></i></button>
              </div>
            </div>
          `;
        }).join('') : `<p class="text-xs text-slate-400 text-center py-6">${lang === 'fr' ? 'Aucune transaction récurrente planifiée.' : 'No recurring transactions scheduled.'}</p>`}
      </div>
    </div>
  `;

  const typeSel = document.getElementById('rec-type');
  const catSel = document.getElementById('rec-cat');
  const syncCats = () => {
    const list = getAllCategories(typeSel.value, categories);
    catSel.innerHTML = list.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name || c[lang] || c.fr)}</option>`).join('');
  };
  typeSel.addEventListener('change', syncCats);
  syncCats();

  document.getElementById('rec-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const startDate = document.getElementById('rec-start').value;
    const record = {
      id: uid('rec'),
      title: document.getElementById('rec-title').value.trim(),
      type: typeSel.value,
      amount: parseFloat(document.getElementById('rec-amount').value),
      currency,
      category: catSel.value,
      frequency: document.getElementById('rec-freq').value,
      startDate,
      endDate: document.getElementById('rec-end').value || '',
      nextOccurrence: startDate,
      active: true
    };
    await dataService.saveDoc('recurring', record);
    showToast(lang === 'fr' ? 'Récurrence enregistrée !' : 'Recurring rule saved!');
    rerender();
  });

  document.getElementById('rec-run-now').addEventListener('click', async () => {
    const count = await processDueRecurring(ctx);
    showToast(count > 0 ? `${count} transaction(s) générée(s)` : (lang === 'fr' ? 'Aucune échéance en retard' : 'No due occurrences'), 'info');
    rerender();
  });

  container.querySelectorAll('[data-toggle-rec]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const r = recurring.find(x => x.id === btn.getAttribute('data-toggle-rec'));
      if (!r) return;
      await dataService.saveDoc('recurring', { ...r, active: !r.active });
      rerender();
    });
  });

  container.querySelectorAll('[data-del-rec]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-del-rec');
      confirmDialog(
        lang === 'fr' ? 'Supprimer cette récurrence ?' : 'Delete this recurring rule?',
        lang === 'fr' ? 'Les transactions déjà générées resteront dans votre historique.' : 'Previously generated transactions will remain.',
        async () => {
          await dataService.deleteDocById('recurring', id);
          rerender();
        }
      );
    });
  });
}
