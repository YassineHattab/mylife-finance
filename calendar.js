/**
 * MyLife Finance — Interactive Financial Calendar (Month & Week Views)
 */
import { escapeHtml, formatMoney, toDateKey, getWeekBounds, openModal, refreshIcons } from './utils.js';
import { renderTxRowCompact, openTransactionModal } from './transactions.js';

const calState = {
  view: 'month', // month | week
  cursor: new Date()
};

export function renderCalendarPage(container, ctx) {
  const { lang, currency, transactions, rerender } = ctx;
  const cur = calState.cursor;

  const byDay = {};
  transactions.filter(t => (t.currency || currency) === currency).forEach(tx => {
    const k = tx.transactionDate.slice(0, 10);
    if (!byDay[k]) byDay[k] = { inc: 0, exp: 0, list: [] };
    if (tx.type === 'income') byDay[k].inc += Number(tx.amount);
    else byDay[k].exp += Number(tx.amount);
    byDay[k].list.push(tx);
  });

  // Average daily spend threshold to highlight high-spending days
  const spendDays = Object.values(byDay).filter(d => d.exp > 0).map(d => d.exp);
  const avgSpend = spendDays.length ? spendDays.reduce((a, b) => a + b, 0) / spendDays.length : 30;
  const highThreshold = Math.max(25, avgSpend * 1.4);

  let gridHtml = '';
  if (calState.view === 'month') {
    const y = cur.getFullYear(), m = cur.getMonth();
    const firstDow = (new Date(y, m, 1).getDay() + 6) % 7; // Mon=0
    const daysCount = new Date(y, m + 1, 0).getDate();
    const headers = lang === 'fr' ? ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    let cells = headers.map(h => `<div class="text-center text-[11px] font-bold text-slate-400 py-1">${h}</div>`).join('');
    for (let i = 0; i < firstDow; i++) cells += `<div></div>`;
    for (let d = 1; d <= daysCount; d++) {
      const dk = toDateKey(new Date(y, m, d));
      const info = byDay[dk] || { inc: 0, exp: 0, list: [] };
      const isToday = dk === toDateKey();
      const highlight = info.exp >= highThreshold
        ? 'border-rose-500/50 bg-rose-500/10'
        : (info.inc > 0 ? 'border-emerald-500/35 bg-emerald-500/5' : 'border-slate-200 dark:border-white/10');
      cells += `
        <button type="button" data-cal-day="${dk}" class="calendar-grid-cell min-h-[78px] rounded-2xl border p-2 text-left transition hover:border-indigo-500 ${highlight} ${isToday ? 'ring-2 ring-indigo-500/50' : ''}">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold">${d}</span>
            ${info.list.length ? `<span class="text-[9px] rounded-full bg-slate-500/20 px-1.5">${info.list.length}</span>` : ''}
          </div>
          ${info.inc > 0 ? `<div class="text-[10px] text-emerald-500 font-semibold truncate mt-1">+${info.inc.toFixed(0)}</div>` : ''}
          ${info.exp > 0 ? `<div class="text-[10px] text-rose-500 font-semibold truncate">-${info.exp.toFixed(0)}</div>` : ''}
        </button>
      `;
    }
    gridHtml = `<div class="grid grid-cols-7 gap-1.5 sm:gap-2">${cells}</div>`;
  } else {
    const { start } = getWeekBounds(cur);
    let cols = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const dk = toDateKey(d);
      const info = byDay[dk] || { inc: 0, exp: 0, list: [] };
      cols += `
        <button type="button" data-cal-day="${dk}" class="rounded-2xl border border-slate-200 dark:border-white/10 p-4 text-left hover:border-indigo-500 transition">
          <div class="text-xs font-bold">${d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { weekday: 'short', day: '2-digit', month: 'short' })}</div>
          <div class="mt-2 text-xs text-emerald-500">+${formatMoney(info.inc, currency, lang)}</div>
          <div class="text-xs text-rose-500">-${formatMoney(info.exp, currency, lang)}</div>
          <div class="mt-1 text-[11px] text-slate-400">${info.list.length} tx</div>
        </button>
      `;
    }
    gridHtml = `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">${cols}</div>`;
  }

  const titleLabel = cur.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { month: 'long', year: 'numeric' });

  container.innerHTML = `
    <div class="glass-card rounded-3xl p-5">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div class="flex items-center gap-2">
          <button id="cal-prev" type="button" class="rounded-xl border border-slate-200 dark:border-white/10 p-2 hover:bg-slate-500/10"><i data-lucide="chevron-left" class="h-4 w-4"></i></button>
          <h3 class="font-display text-base font-bold capitalize min-w-[150px] text-center">${escapeHtml(titleLabel)}</h3>
          <button id="cal-next" type="button" class="rounded-xl border border-slate-200 dark:border-white/10 p-2 hover:bg-slate-500/10"><i data-lucide="chevron-right" class="h-4 w-4"></i></button>
          <button id="cal-today" type="button" class="rounded-xl border border-indigo-500/30 px-3 py-1.5 text-xs font-semibold text-indigo-400 hover:bg-indigo-500/10">${lang === 'fr' ? 'Aujourd'hui' : 'Today'}</button>
        </div>
        <div class="flex gap-1 rounded-xl bg-slate-100 dark:bg-slate-900 p-1 text-xs font-semibold">
          <button id="cal-v-month" type="button" class="rounded-lg px-3 py-1.5 ${calState.view === 'month' ? 'bg-indigo-600 text-white' : 'text-slate-500'}">${lang === 'fr' ? 'Mois' : 'Month'}</button>
          <button id="cal-v-week" type="button" class="rounded-lg px-3 py-1.5 ${calState.view === 'week' ? 'bg-indigo-600 text-white' : 'text-slate-500'}">${lang === 'fr' ? 'Semaine' : 'Week'}</button>
        </div>
      </div>
      ${gridHtml}
    </div>
  `;

  document.getElementById('cal-prev').addEventListener('click', () => {
    const c = new Date(calState.cursor);
    if (calState.view === 'week') c.setDate(c.getDate() - 7);
    else c.setMonth(c.getMonth() - 1);
    calState.cursor = c;
    rerender();
  });
  document.getElementById('cal-next').addEventListener('click', () => {
    const c = new Date(calState.cursor);
    if (calState.view === 'week') c.setDate(c.getDate() + 7);
    else c.setMonth(c.getMonth() + 1);
    calState.cursor = c;
    rerender();
  });
  document.getElementById('cal-today').addEventListener('click', () => { calState.cursor = new Date(); rerender(); });
  document.getElementById('cal-v-month').addEventListener('click', () => { calState.view = 'month'; rerender(); });
  document.getElementById('cal-v-week').addEventListener('click', () => { calState.view = 'week'; rerender(); });

  container.querySelectorAll('[data-cal-day]').forEach(btn => {
    btn.addEventListener('click', () => {
      const dk = btn.getAttribute('data-cal-day');
      const info = byDay[dk] || { inc: 0, exp: 0, list: [] };
      document.getElementById('detail-modal-title').textContent = dk;
      document.getElementById('detail-modal-sub').textContent = `+${formatMoney(info.inc, currency, lang)} | -${formatMoney(info.exp, currency, lang)}`;
      const body = document.getElementById('detail-modal-body');
      body.innerHTML = `
        <div class="mb-3">
          <button type="button" id="cal-add-on-date" class="w-full rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white hover:bg-indigo-500">
            + ${lang === 'fr' ? `Ajouter une transaction le ${dk}` : `Add transaction on ${dk}`}
          </button>
        </div>
        ${info.list.length ? `<div class="divide-y divide-slate-200/60 dark:divide-white/5">${info.list.map(tx => renderTxRowCompact(tx, ctx)).join('')}</div>` : `<p class="text-xs text-slate-400 text-center py-4">${lang === 'fr' ? 'Aucune transaction ce jour.' : 'No transactions on this date.'}</p>`}
      `;
      document.getElementById('cal-add-on-date').addEventListener('click', () => {
        document.getElementById('detail-modal').classList.add('hidden');
        openTransactionModal(ctx, 'expense', null, dk);
      });
      body.querySelectorAll('[data-edit-tx]').forEach(eb => {
        eb.addEventListener('click', () => {
          document.getElementById('detail-modal').classList.add('hidden');
          openTransactionModal(ctx, 'expense', eb.getAttribute('data-edit-tx'));
        });
      });
      openModal('detail-modal');
      refreshIcons();
    });
  });
}
