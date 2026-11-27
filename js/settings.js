/**
 * MyLife Finance — Settings, Preferences, Custom Categories & Account Management
 */
import { CURRENCIES } from './translations.js';
import {
  uid, escapeHtml, t, confirmDialog, showToast
} from './utils.js';
import {
  logoutUser, changeUserPassword, requestPasswordReset, deleteAccountCompletely, mapAuthError
} from './auth.js';
import { exportFullBackupJSON } from './backup.js';

export function renderSettingsPage(container, ctx) {
  const { lang, currency, preferences, user, isDemo, categories, dataService, applyPreferences, rerender, onLoggedOut } = ctx;
  const isEmailPasswordUser = Boolean(user && user.providerData?.some(p => p.providerId === 'password'));

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">

      <!-- Profile Card -->
      <div class="glass-card rounded-3xl p-6 space-y-4">
        <h3 class="font-display text-base font-bold flex items-center gap-2">
          <i data-lucide="user-circle" class="h-5 w-5 text-indigo-400"></i>
          ${lang === 'fr' ? 'Profil & Compte' : 'Profile & Account'}
        </h3>
        <div class="flex items-center gap-4">
          ${user?.photoURL
            ? `<img src="${escapeHtml(user.photoURL)}" class="h-14 w-14 rounded-2xl object-cover border border-white/15" alt="Profile" />`
            : `<div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-400 font-bold text-lg">${escapeHtml((user?.displayName || (isDemo ? 'D' : 'U')).slice(0, 1).toUpperCase())}</div>`
          }
          <div class="min-w-0">
            <div class="font-display font-bold text-base truncate">${escapeHtml(user?.displayName || (isDemo ? 'Mode Démo' : 'Utilisateur'))}</div>
            <div class="text-xs text-slate-400 truncate">${escapeHtml(user?.email || (isDemo ? 'demo@mylife.local' : '—'))}</div>
            <div class="text-[10px] text-emerald-500 mt-0.5">${isDemo ? 'Local Demo Session' : `UID: ${escapeHtml(user?.uid || '—')}`}</div>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 pt-2">
          <button id="set-logout-btn" type="button" class="rounded-xl border border-slate-300 dark:border-white/15 px-4 py-2 text-xs font-bold hover:bg-slate-500/10">
            ${lang === 'fr' ? 'Se déconnecter' : 'Log Out'}
          </button>
          <button id="set-export-btn" type="button" class="rounded-xl bg-indigo-500/15 px-4 py-2 text-xs font-bold text-indigo-400 hover:bg-indigo-500/25">
            ${lang === 'fr' ? 'Exporter mes données' : 'Export My Data'}
          </button>
        </div>
      </div>

      <!-- Language, Currency & Theme -->
      <div class="glass-card rounded-3xl p-6 space-y-4">
        <h3 class="font-display text-base font-bold flex items-center gap-2">
          <i data-lucide="sliders" class="h-5 w-5 text-emerald-400"></i>
          ${lang === 'fr' ? 'Préférences d'Affichage & Devise' : 'Display & Currency Preferences'}
        </h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs text-slate-400 mb-1">${lang === 'fr' ? 'Devise principale' : 'Preferred Currency'}</label>
            <select id="set-currency" class="form-input">
              ${CURRENCIES.map(c => `<option value="${c.code}" ${currency === c.code ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs text-slate-400 mb-1">${lang === 'fr' ? 'Langue' : 'Language'}</label>
            <select id="set-lang" class="form-input">
              <option value="fr" ${lang === 'fr' ? 'selected' : ''}>Français</option>
              <option value="en" ${lang === 'en' ? 'selected' : ''}>English</option>
            </select>
          </div>
          <div>
            <label class="block text-xs text-slate-400 mb-1">${lang === 'fr' ? 'Thème' : 'Theme'}</label>
            <select id="set-theme" class="form-input">
              <option value="dark" ${preferences.theme === 'dark' ? 'selected' : ''}>Dark Mode</option>
              <option value="light" ${preferences.theme === 'light' ? 'selected' : ''}>Light Mode</option>
            </select>
          </div>
        </div>
        <p class="text-[11px] text-slate-400">
          ${lang === 'fr'
            ? 'Note : Changer de devise ne convertit pas automatiquement les anciens montants afin de préserver la précision comptable.'
            : 'Note: Changing currency does not auto-convert past amounts to avoid inaccurate currency mixing.'}
        </p>
      </div>

      <!-- Weekend Configuration -->
      <div class="glass-card rounded-3xl p-6 space-y-4">
        <h3 class="font-display text-base font-bold flex items-center gap-2">
          <i data-lucide="calendar-heart" class="h-5 w-5 text-rose-400"></i>
          ${lang === 'fr' ? 'Configuration des Jours de Week-end' : 'Weekend Days Configuration'}
        </h3>
        <p class="text-xs text-slate-400">${lang === 'fr' ? 'Par défaut : Vendredi, Samedi, Dimanche.' : 'Default: Friday, Saturday, Sunday.'}</p>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${[1, 2, 3, 4, 5, 6, 0].map(dow => `
            <label class="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 px-3 py-2 text-xs cursor-pointer">
              <input type="checkbox" data-wk-day="${dow}" class="accent-indigo-500" ${preferences.weekendDays.includes(dow) ? 'checked' : ''} />
              <span>${t('day_' + dow, lang)}</span>
            </label>
          `).join('')}
        </div>
        <button id="set-save-wk" type="button" class="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500">
          ${lang === 'fr' ? 'Enregistrer les jours de week-end' : 'Save Weekend Days'}
        </button>
      </div>

      <!-- Custom Categories -->
      <div class="glass-card rounded-3xl p-6 space-y-4">
        <h3 class="font-display text-base font-bold flex items-center gap-2">
          <i data-lucide="tags" class="h-5 w-5 text-amber-400"></i>
          ${lang === 'fr' ? 'Catégories Personnalisées' : 'Custom Categories'}
        </h3>
        <form id="set-cat-form" class="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input type="text" required id="set-cat-name" placeholder="${lang === 'fr' ? 'Ex: Sport, Club...' : 'Ex: Gym, Club...'}" class="form-input sm:col-span-5" />
          <select id="set-cat-type" class="form-input sm:col-span-3">
            <option value="expense">${lang === 'fr' ? 'Dépense' : 'Expense'}</option>
            <option value="income">${lang === 'fr' ? 'Revenu' : 'Income'}</option>
          </select>
          <input type="color" id="set-cat-color" value="#6366F1" class="h-10 w-full sm:col-span-2 rounded-xl bg-transparent cursor-pointer" />
          <button type="submit" class="rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white sm:col-span-2">+</button>
        </form>
        <div class="flex flex-wrap gap-2">
          ${categories.length ? categories.map(c => `
            <span class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold" style="background:${escapeHtml(c.color)}22; color:${escapeHtml(c.color)}">
              ${escapeHtml(c.name)} (${c.type})
              <button type="button" data-del-cat="${escapeHtml(c.id)}" class="hover:opacity-70 font-bold">×</button>
            </span>
          `).join('') : `<span class="text-xs text-slate-400">${lang === 'fr' ? 'Aucune catégorie personnalisée.' : 'No custom categories.'}</span>`}
        </div>
      </div>

      <!-- Security & Danger Zone -->
      <div class="glass-card rounded-3xl p-6 space-y-4 lg:col-span-2">
        <h3 class="font-display text-base font-bold flex items-center gap-2">
          <i data-lucide="shield-alert" class="h-5 w-5 text-rose-400"></i>
          ${lang === 'fr' ? 'Sécurité & Gestion du Compte' : 'Security & Account Management'}
        </h3>

        ${!isDemo && isEmailPasswordUser ? `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
            <form id="set-pw-form" class="flex gap-2">
              <input type="password" id="set-new-pw" minlength="8" required placeholder="${lang === 'fr' ? 'Nouveau mot de passe (min 8 car.)' : 'New password (min 8 chars)'}" class="form-input text-xs" />
              <button type="submit" class="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shrink-0">${lang === 'fr' ? 'Changer' : 'Update'}</button>
            </form>
            <div class="flex items-center">
              <button id="set-reset-pw-email" type="button" class="rounded-xl border border-indigo-500/35 px-4 py-2 text-xs font-semibold text-indigo-400 hover:bg-indigo-500/10">
                ${lang === 'fr' ? 'Envoyer un email de réinitialisation' : 'Send Password Reset Email'}
              </button>
            </div>
          </div>
        ` : ''}

        <div class="flex flex-wrap gap-3">
          <button id="set-reset-data" type="button" class="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-400 hover:bg-amber-500/20">
            ${lang === 'fr' ? 'Réinitialiser mes données financières' : 'Reset Financial Data'}
          </button>
          ${!isDemo ? `
            <button id="set-delete-account" type="button" class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-400 hover:bg-rose-500/20">
              ${lang === 'fr' ? 'Supprimer définitivement mon compte' : 'Permanently Delete Account'}
            </button>
          ` : ''}
        </div>
        ${!isDemo ? `
          <p class="text-[11px] text-slate-400">
            ${lang === 'fr'
              ? 'La suppression du compte efface vos collections Realtime Database puis votre compte Firebase Auth. Si Firebase demande une ré-authentification récente, reconnectez-vous puis relancez la suppression.'
              : 'Account deletion removes your Realtime Database collections and Firebase Auth account. If Firebase requires recent login verification, sign out and sign back in first.'}
          </p>
        ` : ''}
      </div>

    </div>
  `;

  // Handlers
  const savePref = async (patch) => {
    const next = { ...preferences, ...patch, id: 'preferences' };
    await dataService.saveDoc('settings', next);
    applyPreferences(next);
    showToast(lang === 'fr' ? 'Préférence enregistrée' : 'Preference saved');
    rerender();
  };

  document.getElementById('set-currency').addEventListener('change', (e) => savePref({ currency: e.target.value }));
  document.getElementById('set-lang').addEventListener('change', (e) => savePref({ language: e.target.value }));
  document.getElementById('set-theme').addEventListener('change', (e) => savePref({ theme: e.target.value }));

  document.getElementById('set-save-wk').addEventListener('click', () => {
    const checked = Array.from(container.querySelectorAll('[data-wk-day]:checked')).map(el => Number(el.getAttribute('data-wk-day')));
    if (!checked.length) return showToast(lang === 'fr' ? 'Sélectionnez au moins 1 jour.' : 'Select at least 1 day.', 'warning');
    savePref({ weekendDays: checked });
  });

  document.getElementById('set-cat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const record = {
      id: uid('cat'),
      name: document.getElementById('set-cat-name').value.trim(),
      type: document.getElementById('set-cat-type').value,
      color: document.getElementById('set-cat-color').value,
      icon: 'tag'
    };
    await dataService.saveDoc('categories', record);
    showToast(lang === 'fr' ? 'Catégorie ajoutée' : 'Category added');
    rerender();
  });

  container.querySelectorAll('[data-del-cat]').forEach(btn => {
    btn.addEventListener('click', async () => {
      await dataService.deleteDocById('categories', btn.getAttribute('data-del-cat'));
      rerender();
    });
  });

  document.getElementById('set-export-btn').addEventListener('click', () => exportFullBackupJSON(ctx));
  document.getElementById('set-logout-btn').addEventListener('click', async () => {
    await logoutUser();
    onLoggedOut();
  });

  document.getElementById('set-pw-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = document.getElementById('set-new-pw').value;
    try {
      await changeUserPassword(pw);
      document.getElementById('set-new-pw').value = '';
      showToast(lang === 'fr' ? 'Mot de passe mis à jour !' : 'Password updated!');
    } catch (err) {
      showToast(mapAuthError(err, lang), 'error');
    }
  });

  document.getElementById('set-reset-pw-email')?.addEventListener('click', async () => {
    try {
      await requestPasswordReset(user.email);
      showToast(lang === 'fr' ? 'Email de réinitialisation envoyé.' : 'Password reset email sent.');
    } catch (err) {
      showToast(mapAuthError(err, lang), 'error');
    }
  });

  document.getElementById('set-reset-data').addEventListener('click', () => {
    confirmDialog(
      lang === 'fr' ? 'Réinitialiser toutes vos données ?' : 'Reset all financial data?',
      lang === 'fr' ? 'Toutes vos transactions, budgets, objectifs et récurrents seront supprimés.' : 'All transactions, budgets, goals, and recurring items will be deleted.',
      async () => {
        await dataService.clearAllUserData();
        showToast(lang === 'fr' ? 'Données réinitialisées' : 'Data reset complete', 'info');
        rerender();
      }
    );
  });

  document.getElementById('set-delete-account')?.addEventListener('click', () => {
    confirmDialog(
      lang === 'fr' ? 'Supprimer définitivement votre compte ?' : 'Permanently delete your account?',
      lang === 'fr' ? 'Vos données Realtime Database et votre compte Firebase Auth seront définitivement effacés.' : 'Your Realtime Database data and Firebase Auth account will be permanently deleted.',
      async () => {
        try {
          await deleteAccountCompletely(dataService);
          onLoggedOut();
        } catch (err) {
          showToast(mapAuthError(err, lang), 'error');
        }
      }
    );
  });
}
