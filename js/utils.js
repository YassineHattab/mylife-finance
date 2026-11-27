/**
 * MyLife Finance — Utilities, Locale-Independent Date Math, Safe Rendering & Chart Manager
 */
import { CURRENCIES, I18N, DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES, PAYMENT_METHODS } from './translations.js';

export function uid(prefix = 'mlf') {
  const rand = (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID().slice(0, 10)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function t(key, lang = 'fr') {
  return (I18N[lang] && I18N[lang][key]) || I18N.fr[key] || key;
}

export function getCurrencyMeta(code = 'TND') {
  return CURRENCIES.find(c => c.code === code) || CURRENCIES[0];
}

export function formatMoney(amount, currencyCode = 'TND', lang = 'fr') {
  const meta = getCurrencyMeta(currencyCode);
  const num = Number(amount || 0);
  const formatted = num.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals
  });
  return meta.suffix ? `${formatted} ${meta.symbol}` : `${meta.symbol}${formatted}`;
}

/**
 * Locale-independent YYYY-MM-DD parser -> returns local Date at midnight without UTC shift bugs.
 */
export function parseLocalDate(dateStr) {
  if (!dateStr) return new Date();
  const s = String(dateStr).slice(0, 10);
  const parts = s.split('-').map(Number);
  if (parts.length === 3 && !parts.some(isNaN)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date(dateStr);
}

export function toDateKey(date = new Date()) {
  const d = (date instanceof Date) ? date : parseLocalDate(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function toMonthKey(date = new Date()) {
  return toDateKey(date).slice(0, 7);
}

/**
 * Locale-independent weekday: 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat
 */
export function getWeekday(dateStr) {
  return parseLocalDate(dateStr).getDay();
}

export function isWeekendDate(dateStr, weekendDays = [5, 6, 0]) {
  return weekendDays.includes(getWeekday(dateStr));
}

/**
 * Groups weekend dates into a consistent weekend cluster key (the first day of that weekend).
 */
export function getWeekendClusterKey(dateStr, weekendDays = [5, 6, 0]) {
  const d = parseLocalDate(dateStr);
  const dow = d.getDay();
  if (!weekendDays.includes(dow)) return null;
  // Walk backwards while previous day is also in weekendDays (up to 6 days)
  const cursor = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  for (let i = 0; i < 6; i++) {
    const prev = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
    if (weekendDays.includes(prev.getDay())) {
      cursor.setTime(prev.getTime());
    } else {
      break;
    }
  }
  return toDateKey(cursor);
}

export function getWeekBounds(date = new Date()) {
  const d = (date instanceof Date) ? new Date(date.getFullYear(), date.getMonth(), date.getDate()) : parseLocalDate(date);
  const dow = d.getDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMon);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  return { startKey: toDateKey(start), endKey: toDateKey(end), start, end };
}

export function getAllCategories(type, customCategories = []) {
  const base = type === 'income' ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
  const custom = customCategories.filter(c => c.type === type);
  return [...base, ...custom];
}

export function getCategoryMeta(type, catId, customCategories = [], lang = 'fr') {
  const list = getAllCategories(type, customCategories);
  const found = list.find(c => c.id === catId) || list[list.length - 1];
  return {
    id: found.id,
    icon: found.icon || 'tag',
    color: found.color || '#6366F1',
    label: found.name || found[lang] || found.fr || found.id
  };
}

export function getPaymentLabel(methodId, lang = 'fr') {
  const p = PAYMENT_METHODS.find(x => x.id === methodId) || PAYMENT_METHODS[0];
  return p[lang] || p.fr;
}

export function formatDisplayDate(dateStr, lang = 'fr') {
  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

/* ==================== UI HELPERS ==================== */

export function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const styles = {
    success: 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100',
    error: 'border-rose-500/40 bg-rose-950/90 text-rose-100',
    warning: 'border-amber-500/40 bg-amber-950/90 text-amber-100',
    info: 'border-indigo-500/40 bg-indigo-950/90 text-indigo-100'
  };
  const icons = { success: 'check-circle-2', error: 'x-circle', warning: 'alert-triangle', info: 'info' };
  const el = document.createElement('div');
  el.className = `pointer-events-auto flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium shadow-xl backdrop-blur-xl fade-in ${styles[type] || styles.info}`;
  el.innerHTML = `<i data-lucide="${icons[type] || 'info'}" class="h-4 w-4 shrink-0"></i><span>${escapeHtml(message)}</span>`;
  container.appendChild(el);
  refreshIcons();
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 3400);
}

export function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('hidden');
  el.classList.add('flex');
  refreshIcons();
}

export function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('hidden');
  el.classList.remove('flex');
}

export function confirmDialog(title, message, onConfirm) {
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-message').textContent = message;
  const okBtn = document.getElementById('confirm-ok-btn');
  okBtn.onclick = async () => {
    closeModal('confirm-modal');
    await onConfirm();
  };
  openModal('confirm-modal');
}

export function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

export function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function transactionsToCSV(transactions) {
  const headers = ['id', 'type', 'transactionDate', 'amount', 'currency', 'category', 'subcategory', 'description', 'merchant', 'paymentMethod', 'location', 'tags', 'isRecurring', 'isWeekend', 'notes'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = transactions.map(tx => [
    esc(tx.id),
    esc(tx.type),
    esc(tx.transactionDate),
    Number(tx.amount || 0),
    esc(tx.currency || 'TND'),
    esc(tx.category),
    esc(tx.subcategory || ''),
    esc(tx.description),
    esc(tx.merchant || ''),
    esc(tx.paymentMethod || ''),
    esc(tx.location || ''),
    esc((tx.tags || []).join(';')),
    tx.isRecurring ? 'true' : 'false',
    tx.isWeekend ? 'true' : 'false',
    esc(tx.notes || '')
  ].join(','));
  return [headers.join(','), ...rows].join('\n');
}

/* ==================== CHART.JS MANAGER ==================== */
export const ChartManager = {
  instances: {},
  destroyAll() {
    Object.values(this.instances).forEach(ch => { try { ch.destroy(); } catch (_) {} });
    this.instances = {};
  },
  render(canvasId, config) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof window.Chart === 'undefined') return null;
    if (this.instances[canvasId]) {
      try { this.instances[canvasId].destroy(); } catch (_) {}
    }
    const isDark = document.documentElement.classList.contains('dark');
    const textColor = isDark ? '#94A3B8' : '#475569';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';

    config.options = config.options || {};
    config.options.responsive = true;
    config.options.maintainAspectRatio = false;
    config.options.plugins = config.options.plugins || {};
    config.options.plugins.legend = config.options.plugins.legend || {};
    config.options.plugins.legend.labels = {
      ...(config.options.plugins.legend.labels || {}),
      color: textColor,
      font: { family: 'Inter', size: 11 }
    };

    if (config.options.scales) {
      for (const axis of Object.keys(config.options.scales)) {
        config.options.scales[axis].ticks = {
          ...(config.options.scales[axis].ticks || {}),
          color: textColor,
          font: { size: 11 }
        };
        config.options.scales[axis].grid = {
          ...(config.options.scales[axis].grid || {}),
          color: gridColor
        };
      }
    }
    this.instances[canvasId] = new window.Chart(canvas.getContext('2d'), config);
    return this.instances[canvasId];
  }
};
