/**
 * MyLife Finance — Savings Goals Management
 */
import {
  uid, escapeHtml, formatMoney, parseLocalDate, confirmDialog, showToast
} from './utils.js';

const GOAL_ICONS = ['laptop', 'plane', 'shield', 'graduation-cap', 'smartphone', 'rocket', 'car', 'home'];

export function renderGoalsPage(container, ctx) {
  const { lang, currency, goals, dataService, rerender } = ctx;
  const now = new Date();

  const totalTarget = goals.reduce((s, g) => s + Number(g.targetAmount || 0), 0);
  const totalSaved = goals.reduce((s, g) => s + Number(g.currentAmount || 0), 0);

  container.innerHTML = `
    <!-- Summary -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      <div class="glass-card rounded-2xl p-4">
        <div class="text-xs text-slate-400">${lang === 'fr' ? 'Objectifs actifs' : 'Active Goals'}</div>
        <div class="font-display text-xl font-extrabold mt-1">${goals.length}</div>
      </div>
      <div class="glass-card rounded-2xl p-4">
        <div class="text-xs text-slate-400">${lang === 'fr' ? 'Total épargné' : 'Total Saved'}</div>
        <div class="font-display text-xl font-extrabold text-emerald-500 mt-1">${formatMoney(totalSaved, currency, lang)}</div>
      </div>
      <div class="glass-card rounded-2xl p-4">
        <div class="text-xs text-slate-400">${lang === 'fr' ? 'Objectif cumulé' : 'Combined Target'}</div>
        <div class="font-display text-xl font-extrabold text-indigo-400 mt-1">${formatMoney(totalTarget, currency, lang)}</div>
      </div>
    </div>

    <!-- Add Goal Form -->
    <form id="goal-form" class="glass-card rounded-3xl p-5 mb-6 space-y-3">
      <h3 class="font-display text-sm font-bold">${lang === 'fr' ? 'Nouvel Objectif d'Épargne' : 'Create Savings Goal'}</h3>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <input type="text" required id="goal-name" placeholder="${lang === 'fr' ? 'Nom (ex: PC Portable, Voyage...)' : 'Name (e.g. Laptop, Travel...)'}" class="form-input lg:col-span-2" />
        <input type="number" step="1" min="1" required id="goal-target" placeholder="${lang === 'fr' ? 'Cible' : 'Target'} (${currency})" class="form-input font-bold" />
        <input type="number" step="1" min="0" id="goal-current" placeholder="${lang === 'fr' ? 'Déjà épargné' : 'Current'} (${currency})" class="form-input" />
        <input type="date" required id="goal-date" class="form-input" />
        <div class="flex gap-2">
          <select id="goal-icon" class="form-input !px-2">
            ${GOAL_ICONS.map(ic => `<option value="${ic}">${ic}</option>`).join('')}
          </select>
          <input type="color" id="goal-color" value="#6366F1" class="h-10 w-12 rounded-xl bg-transparent cursor-pointer shrink-0" />
        </div>
      </div>
      <div class="flex flex-col sm:flex-row gap-3">
        <input type="text" id="goal-desc" placeholder="${lang === 'fr' ? 'Description (optionnel)' : 'Description (optional)'}" class="form-input flex-1" />
        <button type="submit" class="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-500 shrink-0">+ ${lang === 'fr' ? 'Créer Objectif' : 'Add Goal'}</button>
      </div>
    </form>

    <!-- Goals Grid -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${goals.length ? goals.map(g => {
        const target = Number(g.targetAmount || 0);
        const current = Number(g.currentAmount || 0);
        const remaining = Math.max(0, target - current);
        const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
        const completed = current >= target && target > 0;
        let monthlyNeeded = null;
        if (!completed && g.targetDate) {
          const td = parseLocalDate(g.targetDate);
          const monthsLeft = Math.max(1, (td.getFullYear() - now.getFullYear()) * 12 + (td.getMonth() - now.getMonth()) + (td.getDate() >= now.getDate() ? 1 : 0));
          monthlyNeeded = remaining / monthsLeft;
        }
        return `
          <div class="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div class="flex items-start justify-between gap-2 mb-3">
                <div class="flex items-center gap-3">
                  <div class="flex h-11 w-11 items-center justify-center rounded-2xl" style="background:${escapeHtml(g.color || '#6366F1')}22; color:${escapeHtml(g.color || '#6366F1')}">
                    <i data-lucide="${escapeHtml(g.icon || 'target')}" class="h-5 w-5"></i>
                  </div>
                  <div>
                    <div class="font-display font-bold text-base flex items-center gap-2">
                      ${escapeHtml(g.name)}
                      ${completed ? `<span class="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-400">✓ ${lang === 'fr' ? 'Atteint' : 'Reached'}</span>` : ''}
                    </div>
                    <div class="text-[11px] text-slate-400">${escapeHtml(g.description || '')} ${g.targetDate ? `• ${lang === 'fr' ? 'Échéance' : 'Target'}: ${escapeHtml(g.targetDate)}` : ''}</div>
                  </div>
                </div>
                <button type="button" data-del-goal="${escapeHtml(g.id)}" class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400">
                  <i data-lucide="trash-2" class="h-4 w-4"></i>
                </button>
              </div>

              <div class="flex justify-between text-xs mb-1.5">
                <span><strong>${formatMoney(current, currency, lang)}</strong> / ${formatMoney(target, currency, lang)}</span>
                <span class="font-bold text-emerald-500">${pct.toFixed(1)}%</span>
              </div>
              <div class="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mb-3">
                <div class="h-full rounded-full transition-all duration-500" style="width:${pct}%; background:${escapeHtml(g.color || '#6366F1')}"></div>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>${lang === 'fr' ? 'Restant' : 'Remaining'}: <strong>${formatMoney(remaining, currency, lang)}</strong></span>
                ${monthlyNeeded !== null ? `<span>${lang === 'fr' ? 'Épargne mensuelle requise' : 'Needed / month'}: <strong class="text-indigo-400">${formatMoney(monthlyNeeded, currency, lang)}</strong></span>` : ''}
              </div>
            </div>

            <div class="flex gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
              <input type="number" step="1" min="1" id="goal-delta-${escapeHtml(g.id)}" placeholder="${currency}" class="form-input !py-1.5 text-xs" />
              <button type="button" data-goal-add="${escapeHtml(g.id)}" class="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 shrink-0">+ ${lang === 'fr' ? 'Ajouter' : 'Add'}</button>
              <button type="button" data-goal-sub="${escapeHtml(g.id)}" class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-400 hover:bg-rose-500/20 shrink-0">- ${lang === 'fr' ? 'Retirer' : 'Withdraw'}</button>
            </div>
          </div>
        `;
      }).join('') : `<div class="glass-card rounded-3xl p-10 text-center text-xs text-slate-400 md:col-span-2">${lang === 'fr' ? 'Aucun objectif d'épargne pour le moment.' : 'No savings goals yet.'}</div>`}
    </div>
  `;

  document.getElementById('goal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const record = {
      id: uid('goal'),
      name: document.getElementById('goal-name').value.trim(),
      targetAmount: parseFloat(document.getElementById('goal-target').value),
      currentAmount: parseFloat(document.getElementById('goal-current').value || 0),
      targetDate: document.getElementById('goal-date').value,
      description: document.getElementById('goal-desc').value.trim(),
      icon: document.getElementById('goal-icon').value,
      color: document.getElementById('goal-color').value,
      status: 'active'
    };
    await dataService.saveDoc('goals', record);
    showToast(lang === 'fr' ? 'Objectif créé !' : 'Savings goal created!');
    rerender();
  });

  const adjustGoal = async (id, sign) => {
    const val = parseFloat(document.getElementById(`goal-delta-${id}`)?.value);
    if (!val || val <= 0) return;
    const g = goals.find(x => x.id === id);
    if (!g) return;
    const next = Math.max(0, Number(g.currentAmount || 0) + sign * val);
    await dataService.saveDoc('goals', { ...g, currentAmount: next, status: next >= g.targetAmount ? 'completed' : 'active' });
    showToast(`${sign > 0 ? '+' : '-'}${formatMoney(val, currency, lang)} → ${g.name}`);
    rerender();
  };

  container.querySelectorAll('[data-goal-add]').forEach(b => b.addEventListener('click', () => adjustGoal(b.getAttribute('data-goal-add'), 1)));
  container.querySelectorAll('[data-goal-sub]').forEach(b => b.addEventListener('click', () => adjustGoal(b.getAttribute('data-goal-sub'), -1)));
  container.querySelectorAll('[data-del-goal]').forEach(b => {
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-del-goal');
      confirmDialog(
        lang === 'fr' ? 'Supprimer cet objectif ?' : 'Delete this goal?',
        lang === 'fr' ? 'Cette action est définitive.' : 'This action cannot be undone.',
        async () => {
          await dataService.deleteDocById('goals', id);
          showToast(lang === 'fr' ? 'Objectif supprimé' : 'Goal deleted', 'info');
          rerender();
        }
      );
    });
  });
}
