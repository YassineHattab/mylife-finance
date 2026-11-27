/**
 * MyLife Finance — Real-Time Firebase Realtime Database (RTDB) Sync + IndexedDB Offline Cache & Queue + Isolated Demo Mode
 *
 * Realtime Database Tree Structure (100% Free Spark Plan, UID-isolated, instant message-like sync):
 *   users/{uid}/profile
 *   users/{uid}/transactions/{transactionId}
 *   users/{uid}/budgets/{budgetId}
 *   users/{uid}/goals/{goalId}
 *   users/{uid}/categories/{categoryId}
 *   users/{uid}/recurring/{recurringId}
 *   users/{uid}/settings/{settingId}
 */
import {
  ref,
  set,
  remove,
  onValue,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';
import { rtdb, isFirebaseConfigured } from './firebase.js';
import { toDateKey, isWeekendDate, showToast } from './utils.js';

export const COLLECTIONS = ['transactions', 'budgets', 'goals', 'categories', 'recurring', 'settings'];
const DEMO_STORAGE_KEY = 'mlf_demo_store_v2';
const IDB_NAME = 'MyLifeFinanceCacheDB';
const IDB_VERSION = 1;

/**
 * Firebase RTDB keys cannot contain ., #, $, [, or ]
 */
function sanitizeKey(id) {
  return String(id).replace(/[.#$\[\]\/]/g, '_');
}

/**
 * Firebase RTDB forbids `undefined` values anywhere in an object.
 */
function cleanForRTDB(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/* ==================== INDEXEDDB LOCAL CACHE & SYNC QUEUE ==================== */
class OfflineIDB {
  constructor() {
    this.db = null;
  }

  async init() {
    if (this.db) return this.db;
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = (e) => {
        const idb = e.target.result;
        if (!idb.objectStoreNames.contains('cache')) {
          idb.createObjectStore('cache', { keyPath: 'key' });
        }
        if (!idb.objectStoreNames.contains('syncQueue')) {
          idb.createObjectStore('syncQueue', { keyPath: 'queueId' });
        }
      };
      req.onsuccess = (e) => { this.db = e.target.result; resolve(this.db); };
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async saveCache(uid, colName, items) {
    try {
      await this.init();
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction('cache', 'readwrite');
        tx.objectStore('cache').put({ key: `${uid}_${colName}`, items, updatedAt: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {}
  }

  async loadCache(uid, colName) {
    try {
      await this.init();
      return new Promise((resolve) => {
        const tx = this.db.transaction('cache', 'readonly');
        const req = tx.objectStore('cache').get(`${uid}_${colName}`);
        req.onsuccess = () => resolve(req.result?.items || []);
        req.onerror = () => resolve([]);
      });
    } catch (_) {
      return [];
    }
  }

  async enqueue(entry) {
    await this.init();
    const queueId = `${entry.uid}_${entry.collection}_${entry.docId}`;
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('syncQueue', 'readwrite');
      tx.objectStore('syncQueue').put({ ...entry, queueId, queuedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getQueue(uid) {
    try {
      await this.init();
      return new Promise((resolve) => {
        const tx = this.db.transaction('syncQueue', 'readonly');
        const req = tx.objectStore('syncQueue').getAll();
        req.onsuccess = () => resolve((req.result || []).filter(q => q.uid === uid));
        req.onerror = () => resolve([]);
      });
    } catch (_) {
      return [];
    }
  }

  async removeQueueItem(queueId) {
    await this.init();
    return new Promise((resolve) => {
      const tx = this.db.transaction('syncQueue', 'readwrite');
      tx.objectStore('syncQueue').delete(queueId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }
}

export const offlineDB = new OfflineIDB();

/* ==================== DEMO MODE ISOLATED SAMPLE DATA ==================== */
export function buildDemoSeed() {
  const now = new Date();
  const daysAgo = (n) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
    return toDateKey(d);
  };

  const sampleTx = [
    { id: 'demo_tx_01', type: 'income', amount: 400, currency: 'TND', category: 'allowance', subcategory: 'Mensuel', description: 'Allocation mensuelle famille', merchant: 'Parents', transactionDate: daysAgo(26), paymentMethod: 'mobile', tags: ['famille'], isRecurring: true, notes: 'Virement D17' },
    { id: 'demo_tx_02', type: 'income', amount: 180, currency: 'TND', category: 'scholarship', subcategory: 'OOUN', description: 'Bourse universitaire', merchant: 'OOUN', transactionDate: daysAgo(20), paymentMethod: 'transfer', tags: ['bourse'], isRecurring: true, notes: '' },
    { id: 'demo_tx_03', type: 'income', amount: 150, currency: 'TND', category: 'freelance', subcategory: 'Web', description: 'Mini-site vitrine étudiant', merchant: 'Client local', transactionDate: daysAgo(9), paymentMethod: 'cash', tags: ['freelance'], isRecurring: false, notes: 'Acompte reçu' },
    { id: 'demo_tx_04', type: 'expense', amount: 160, currency: 'TND', category: 'housing', subcategory: 'Loyer', description: 'Part loyer colocation', merchant: 'Propriétaire', transactionDate: daysAgo(25), paymentMethod: 'cash', location: 'Tunis', tags: ['fixe'], isRecurring: true, notes: '' },
    { id: 'demo_tx_05', type: 'expense', amount: 25, currency: 'TND', category: 'internet', subcategory: '4G', description: 'Forfait Internet 25Go', merchant: 'Ooredoo', transactionDate: daysAgo(22), paymentMethod: 'mobile', tags: ['fixe'], isRecurring: true, notes: '' },
    { id: 'demo_tx_06', type: 'expense', amount: 18.5, currency: 'TND', category: 'food', subcategory: 'Courses', description: 'Courses supermarché semaine', merchant: 'Monoprix', transactionDate: daysAgo(18), paymentMethod: 'card', location: 'Centre-ville', tags: ['courses'], isRecurring: false, notes: '' },
    { id: 'demo_tx_07', type: 'expense', amount: 24, currency: 'TND', category: 'restaurants', subcategory: 'Dîner', description: 'Sortie pizza amis vendredi', merchant: 'Pizzeria La Marsa', transactionDate: daysAgo(14), paymentMethod: 'cash', location: 'La Marsa', tags: ['amis', 'weekend'], isRecurring: false, notes: '' },
    { id: 'demo_tx_08', type: 'expense', amount: 14, currency: 'TND', category: 'coffee', subcategory: 'Café', description: 'Café & crêpe samedi après-midi', merchant: 'Café Corniche', transactionDate: daysAgo(13), paymentMethod: 'cash', location: 'Corniche', tags: ['weekend'], isRecurring: false, notes: '' },
    { id: 'demo_tx_09', type: 'expense', amount: 12, currency: 'TND', category: 'transportation', subcategory: 'Transport', description: 'Abonnement bus & métro', merchant: 'TRANSTU', transactionDate: daysAgo(12), paymentMethod: 'cash', tags: ['campus'], isRecurring: false, notes: '' },
    { id: 'demo_tx_10', type: 'expense', amount: 16, currency: 'TND', category: 'books', subcategory: 'TD', description: 'Polycopiés & photocopies examens', merchant: 'Imprimerie Fac', transactionDate: daysAgo(10), paymentMethod: 'cash', location: 'Faculté', tags: ['études'], isRecurring: false, notes: '' },
    { id: 'demo_tx_11', type: 'expense', amount: 30, currency: 'TND', category: 'entertainment', subcategory: 'Cinéma', description: 'Cinéma + popcorn vendredi soir', merchant: 'Pathé Tunis', transactionDate: daysAgo(7), paymentMethod: 'card', location: 'Tunis City', tags: ['weekend', 'amis'], isRecurring: false, notes: '' },
    { id: 'demo_tx_12', type: 'expense', amount: 21, currency: 'TND', category: 'restaurants', subcategory: 'Fast-food', description: 'Mlawi & makloub samedi', merchant: 'Snack Campus', transactionDate: daysAgo(6), paymentMethod: 'cash', tags: ['weekend'], isRecurring: false, notes: '' },
    { id: 'demo_tx_13', type: 'expense', amount: 15, currency: 'TND', category: 'transportation', subcategory: 'Louage', description: 'Louage retour dimanche', merchant: 'Station Louage', transactionDate: daysAgo(5), paymentMethod: 'cash', tags: ['weekend'], isRecurring: false, notes: '' },
    { id: 'demo_tx_14', type: 'expense', amount: 28, currency: 'TND', category: 'medical', subcategory: 'Pharmacie', description: 'Vitamines & pharmacie', merchant: 'Pharmacie Centrale', transactionDate: daysAgo(3), paymentMethod: 'cash', tags: ['santé'], isRecurring: false, notes: '' },
    { id: 'demo_tx_15', type: 'expense', amount: 9.5, currency: 'TND', category: 'coffee', subcategory: 'Matin', description: 'Capucin + croissant', merchant: 'Boulangerie Fac', transactionDate: daysAgo(1), paymentMethod: 'cash', tags: ['campus'], isRecurring: false, notes: '' },
    { id: 'demo_tx_16', type: 'expense', amount: 13, currency: 'TND', category: 'food', subcategory: 'Déjeuner', description: 'Déjeuner sandwich + jus', merchant: 'Resto U', transactionDate: daysAgo(0), paymentMethod: 'cash', tags: ['campus'], isRecurring: false, notes: '' }
  ].map(tx => ({
    ...tx,
    isWeekend: isWeekendDate(tx.transactionDate, [5, 6, 0]),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }));

  return {
    transactions: sampleTx,
    budgets: [
      { id: 'demo_bud_monthly', period: 'monthly', category: '', amount: 480, currency: 'TND', updatedAt: new Date().toISOString() },
      { id: 'demo_bud_rest', period: 'category', category: 'restaurants', amount: 80, currency: 'TND', updatedAt: new Date().toISOString() },
      { id: 'demo_bud_coffee', period: 'category', category: 'coffee', amount: 45, currency: 'TND', updatedAt: new Date().toISOString() }
    ],
    goals: [
      { id: 'demo_goal_1', name: 'Nouveau PC Portable', targetAmount: 2000, currentAmount: 650, targetDate: '2027-06-30', description: 'Pour les projets et études', icon: 'laptop', color: '#6366F1', status: 'active' },
      { id: 'demo_goal_2', name: 'Fonds d'urgence', targetAmount: 600, currentAmount: 320, targetDate: '2027-03-01', description: 'Sécurité imprévus', icon: 'shield', color: '#10B981', status: 'active' }
    ],
    categories: [],
    recurring: [
      { id: 'demo_rec_1', title: 'Part loyer colocation', type: 'expense', amount: 160, currency: 'TND', category: 'housing', frequency: 'monthly', startDate: daysAgo(25), endDate: '', nextOccurrence: toDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 1)), active: true },
      { id: 'demo_rec_2', title: 'Forfait Internet 25Go', type: 'expense', amount: 25, currency: 'TND', category: 'internet', frequency: 'monthly', startDate: daysAgo(22), endDate: '', nextOccurrence: toDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 5)), active: true },
      { id: 'demo_rec_3', title: 'Bourse universitaire', type: 'income', amount: 180, currency: 'TND', category: 'scholarship', frequency: 'monthly', startDate: daysAgo(20), endDate: '', nextOccurrence: toDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 10)), active: true }
    ],
    settings: [
      { id: 'preferences', currency: 'TND', language: 'fr', theme: 'dark', weekendDays: [5, 6, 0], monthlyBudgetAlertPct: 80 }
    ]
  };
}

/* ==================== UNIFIED DATA SERVICE (REALTIME DATABASE) ==================== */
export class DataService {
  constructor() {
    this.mode = 'none'; // 'firebase' | 'demo' | 'none'
    this.uid = null;
    this.unsubscribers = [];
    this.onDataUpdate = null;
    this.onSyncStatusChange = null;
    this.state = {
      transactions: [],
      budgets: [],
      goals: [],
      categories: [],
      recurring: [],
      settings: []
    };
  }

  getPreferences() {
    const pref = this.state.settings.find(s => s.id === 'preferences');
    return {
      currency: pref?.currency || localStorage.getItem('mlf_currency') || 'TND',
      language: pref?.language || localStorage.getItem('mlf_lang') || 'fr',
      theme: pref?.theme || localStorage.getItem('mlf_theme') || 'dark',
      weekendDays: Array.isArray(pref?.weekendDays) && pref.weekendDays.length ? pref.weekendDays : [5, 6, 0],
      monthlyBudgetAlertPct: pref?.monthlyBudgetAlertPct ?? 80
    };
  }

  stopListeners() {
    this.unsubscribers.forEach(unsub => { try { unsub(); } catch (_) {} });
    this.unsubscribers = [];
  }

  /* ---------- DEMO MODE ---------- */
  startDemoMode() {
    this.stopListeners();
    this.mode = 'demo';
    this.uid = 'demo_local';
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(DEMO_STORAGE_KEY) || 'null');
    } catch (_) {}
    if (!raw || !Array.isArray(raw.transactions)) {
      raw = buildDemoSeed();
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(raw));
    }
    this.state = raw;
    this._notify('demo');
  }

  resetDemoMode() {
    const fresh = buildDemoSeed();
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
    this.state = fresh;
    this._notify('demo');
  }

  _persistDemo() {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(this.state));
  }

  /* ---------- FIREBASE REALTIME DATABASE LIVE MODE ---------- */
  async startFirebaseMode(uid) {
    if (!rtdb || !isFirebaseConfigured()) {
      throw new Error('Firebase Realtime Database is not configured.');
    }
    this.stopListeners();
    this.mode = 'firebase';
    this.uid = uid;

    // 1. Hydrate immediately from IndexedDB cache for instant offline-first load
    await Promise.all(COLLECTIONS.map(async (colName) => {
      this.state[colName] = await offlineDB.loadCache(uid, colName);
    }));
    this._notify(navigator.onLine ? 'syncing' : 'offline');

    // 2. Live WebSocket listeners via onValue (instant real-time updates like a chat stream)
    COLLECTIONS.forEach((colName) => {
      const nodeRef = ref(rtdb, `users/${uid}/${colName}`);
      const unsub = onValue(
        nodeRef,
        async (snapshot) => {
          const val = snapshot.val();
          const items = val ? Object.entries(val).map(([key, obj]) => ({ ...obj, id: obj.id || key })) : [];
          this.state[colName] = items;
          await offlineDB.saveCache(uid, colName, items);
          this._notify(navigator.onLine ? 'live' : 'offline');
        },
        (error) => {
          console.error(`RTDB listener error (${colName}):`, error);
          if (String(error.message || '').toLowerCase().includes('permission')) {
            showToast('Accès refusé : publiez database.rules.json dans Firebase Realtime Database → Rules.', 'error');
          }
          this._notify('error');
        }
      );
      this.unsubscribers.push(unsub);
    });

    // 3. Also monitor Firebase `.info/connected` for true real-time connection state
    const connRef = ref(rtdb, '.info/connected');
    const connUnsub = onValue(connRef, (snap) => {
      const connected = Boolean(snap.val());
      if (connected) {
        this.flushSyncQueue();
        this._notify('live');
      } else if (!navigator.onLine) {
        this._notify('offline');
      }
    });
    this.unsubscribers.push(connUnsub);

    if (navigator.onLine) {
      await this.flushSyncQueue();
    }
  }

  async flushSyncQueue() {
    if (this.mode !== 'firebase' || !this.uid || !rtdb || !navigator.onLine) return;
    const pending = await offlineDB.getQueue(this.uid);
    if (!pending.length) {
      this._updatePendingBadge(0);
      return;
    }
    this._notify('syncing');
    for (const item of pending) {
      try {
        const key = sanitizeKey(item.docId);
        const nodeRef = ref(rtdb, `users/${this.uid}/${item.collection}/${key}`);
        if (item.op === 'set') {
          await set(nodeRef, { ...cleanForRTDB(item.data), updatedAtServer: serverTimestamp() });
        } else if (item.op === 'delete') {
          await remove(nodeRef);
        }
        await offlineDB.removeQueueItem(item.queueId);
      } catch (err) {
        console.warn('Sync queue retry later:', err.message);
      }
    }
    const remaining = await offlineDB.getQueue(this.uid);
    this._updatePendingBadge(remaining.length);
    this._notify(remaining.length ? 'offline' : 'live');
  }

  /* ---------- UNIFIED CRUD OPERATIONS ---------- */
  async saveDoc(colName, item) {
    const safeId = sanitizeKey(item.id);
    const clean = { ...item, id: safeId, updatedAt: new Date().toISOString() };
    if (!clean.createdAt) clean.createdAt = clean.updatedAt;

    // Optimistic local state update
    const arr = this.state[colName] || [];
    const idx = arr.findIndex(x => x.id === safeId);
    if (idx >= 0) arr[idx] = clean;
    else arr.push(clean);
    this.state[colName] = arr;

    if (this.mode === 'demo') {
      this._persistDemo();
      this._notify('demo');
      return clean;
    }

    if (this.mode === 'firebase' && this.uid && rtdb) {
      await offlineDB.saveCache(this.uid, colName, arr);
      if (!navigator.onLine) {
        await offlineDB.enqueue({ uid: this.uid, collection: colName, docId: safeId, op: 'set', data: clean });
        const q = await offlineDB.getQueue(this.uid);
        this._updatePendingBadge(q.length);
        this._notify('offline');
        return clean;
      }
      try {
        const nodeRef = ref(rtdb, `users/${this.uid}/${colName}/${safeId}`);
        await set(nodeRef, { ...cleanForRTDB(clean), updatedAtServer: serverTimestamp() });
      } catch (_) {
        await offlineDB.enqueue({ uid: this.uid, collection: colName, docId: safeId, op: 'set', data: clean });
        const q = await offlineDB.getQueue(this.uid);
        this._updatePendingBadge(q.length);
        this._notify('offline');
      }
    }
    return clean;
  }

  async deleteDocById(colName, docId) {
    const safeId = sanitizeKey(docId);
    this.state[colName] = (this.state[colName] || []).filter(x => x.id !== safeId);

    if (this.mode === 'demo') {
      this._persistDemo();
      this._notify('demo');
      return;
    }

    if (this.mode === 'firebase' && this.uid && rtdb) {
      await offlineDB.saveCache(this.uid, colName, this.state[colName]);
      if (!navigator.onLine) {
        await offlineDB.enqueue({ uid: this.uid, collection: colName, docId: safeId, op: 'delete' });
        const q = await offlineDB.getQueue(this.uid);
        this._updatePendingBadge(q.length);
        this._notify('offline');
        return;
      }
      try {
        await remove(ref(rtdb, `users/${this.uid}/${colName}/${safeId}`));
      } catch (_) {
        await offlineDB.enqueue({ uid: this.uid, collection: colName, docId: safeId, op: 'delete' });
      }
    }
  }

  async bulkSave(colName, items) {
    for (const item of items) {
      await this.saveDoc(colName, item);
    }
  }

  async clearLocalCacheForUser(uid) {
    for (const colName of COLLECTIONS) {
      this.state[colName] = [];
      await offlineDB.saveCache(uid, colName, []);
    }
  }

  async clearAllUserData() {
    if (this.mode === 'demo') {
      COLLECTIONS.forEach(c => { if (c !== 'settings') this.state[c] = []; });
      this._persistDemo();
      this._notify('demo');
      return;
    }

    if (this.mode === 'firebase' && this.uid && rtdb) {
      for (const colName of COLLECTIONS) {
        if (colName === 'settings') continue;
        await remove(ref(rtdb, `users/${this.uid}/${colName}`));
        this.state[colName] = [];
        await offlineDB.saveCache(this.uid, colName, []);
      }
      this._notify('live');
    }
  }

  async _updatePendingBadge(count) {
    const badge = document.getElementById('pending-sync-badge');
    if (!badge) return;
    if (count > 0) {
      badge.textContent = `${count} pending`;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  _notify(status) {
    if (typeof this.onSyncStatusChange === 'function') this.onSyncStatusChange(status);
    if (typeof this.onDataUpdate === 'function') this.onDataUpdate();
  }
}

export const dataService = new DataService();
