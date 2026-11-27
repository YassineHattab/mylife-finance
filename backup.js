/**
 * MyLife Finance — Browser-Local Backup & Restore (JSON + CSV, No Firebase Storage)
 */
import { COLLECTIONS } from './database.js';
import { toDateKey, downloadFile, transactionsToCSV, showToast } from './utils.js';

export function exportFullBackupJSON(ctx) {
  const { dataService, lang } = ctx;
  const payload = {
    app: 'MyLife Finance',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    data: {
      transactions: dataService.state.transactions,
      budgets: dataService.state.budgets,
      goals: dataService.state.goals,
      categories: dataService.state.categories,
      recurring: dataService.state.recurring,
      settings: dataService.state.settings
    }
  };
  downloadFile(`mylife-finance-backup-${toDateKey()}.json`, JSON.stringify(payload, null, 2), 'application/json');
  showToast(lang === 'fr' ? 'Sauvegarde JSON complète téléchargée !' : 'Full JSON backup downloaded!');
}

export async function importBackupJSON(file, ctx) {
  const { dataService, lang, rerender } = ctx;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !parsed.data || !Array.isArray(parsed.data.transactions)) {
      throw new Error(lang === 'fr' ? 'Structure de fichier JSON invalide.' : 'Invalid backup JSON structure.');
    }

    let restoredCount = 0;
    for (const col of COLLECTIONS) {
      const items = parsed.data[col];
      if (!Array.isArray(items)) continue;
      // Deduplicate by ID before saving
      const uniqueMap = new Map();
      items.forEach(item => {
        if (item && typeof item.id === 'string' && item.id.length > 0) {
          uniqueMap.set(item.id, item);
        }
      });
      const validItems = Array.from(uniqueMap.values());
      if (validItems.length) {
        await dataService.bulkSave(col, validItems);
        restoredCount += validItems.length;
      }
    }
    showToast(
      lang === 'fr' ? `Restauration réussie (${restoredCount} éléments fusionnés sans doublon).` : `Restored successfully (${restoredCount} items merged safely).`,
      'success'
    );
    rerender();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

export function renderBackupPage(container, ctx) {
  const { lang, dataService } = ctx;
  const st = dataService.state;

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="glass-card rounded-3xl p-6 space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="font-display text-base font-bold flex items-center gap-2">
            <i data-lucide="download-cloud" class="h-5 w-5 text-indigo-400"></i>
            ${lang === 'fr' ? 'Exporter vos données' : 'Export Your Data'}
          </h3>
          <span class="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">100% Local</span>
        </div>
        <p class="text-xs text-slate-400">
          ${lang === 'fr'
            ? 'Téléchargez une copie complète de vos transactions, budgets, objectifs, catégories, récurrents et paramètres sans utiliser Firebase Storage.'
            : 'Download a full copy of your transactions, budgets, goals, categories, recurring rules, and settings locally in your browser.'}
        </p>
        <div class="grid grid-cols-3 gap-2 text-center text-xs">
          <div class="rounded-2xl bg-slate-500/10 p-3"><div class="font-bold text-base">${st.transactions.length}</div><div class="text-slate-400 text-[10px]">Transactions</div></div>
          <div class="rounded-2xl bg-slate-500/10 p-3"><div class="font-bold text-base">${st.budgets.length}</div><div class="text-slate-400 text-[10px]">Budgets</div></div>
          <div class="rounded-2xl bg-slate-500/10 p-3"><div class="font-bold text-base">${st.goals.length}</div><div class="text-slate-400 text-[10px]">Goals</div></div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button id="bk-export-json" type="button" class="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-xs font-bold text-white hover:bg-indigo-500">
            <i data-lucide="file-json" class="h-4 w-4"></i>
            ${lang === 'fr' ? 'Backup Complet (JSON)' : 'Full Backup (JSON)'}
          </button>
          <button id="bk-export-csv" type="button" class="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white hover:bg-emerald-500">
            <i data-lucide="file-spreadsheet" class="h-4 w-4"></i>
            ${lang === 'fr' ? 'Transactions (CSV)' : 'Transactions (CSV)'}
          </button>
        </div>
      </div>

      <div class="glass-card rounded-3xl p-6 space-y-4">
        <h3 class="font-display text-base font-bold flex items-center gap-2">
          <i data-lucide="upload-cloud" class="h-5 w-5 text-amber-400"></i>
          ${lang === 'fr' ? 'Restaurer depuis un fichier JSON' : 'Restore from JSON Backup'}
        </h3>
        <p class="text-xs text-slate-400">
          ${lang === 'fr'
            ? 'Le fichier est validé avant importation. Les identifiants existants sont fusionnés pour éviter toute duplication accidentelle.'
            : 'The backup structure is validated before restore. Matching document IDs are merged safely to prevent accidental duplicates.'}
        </p>
        <input id="bk-import-file" type="file" accept=".json" class="block w-full text-xs text-slate-400 file:mr-3 file:rounded-xl file:border-0 file:bg-amber-500/15 file:px-4 file:py-2.5 file:text-xs file:font-bold file:text-amber-400 hover:file:bg-amber-500/25 cursor-pointer" />
      </div>
    </div>
  `;

  document.getElementById('bk-export-json').addEventListener('click', () => exportFullBackupJSON(ctx));
  document.getElementById('bk-export-csv').addEventListener('click', () => {
    if (!st.transactions.length) return showToast(lang === 'fr' ? 'Aucune transaction à exporter' : 'No transactions to export', 'warning');
    downloadFile(`mylife-transactions-${toDateKey()}.csv`, transactionsToCSV(st.transactions), 'text/csv;charset=utf-8;');
    showToast(lang === 'fr' ? 'CSV exporté !' : 'CSV exported!');
  });
  document.getElementById('bk-import-file').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) importBackupJSON(file, ctx);
  });
}
