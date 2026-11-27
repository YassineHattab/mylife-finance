/**
 * MyLife Finance — Translations (FR default / EN), Currencies & Categories
 */

export const CURRENCIES = [
  { code: 'TND', symbol: 'DT', name: 'Tunisian Dinar (TND)', decimals: 2, suffix: true },
  { code: 'EUR', symbol: '€', name: 'Euro (EUR)', decimals: 2, suffix: true },
  { code: 'USD', symbol: '$', name: 'US Dollar (USD)', decimals: 2, suffix: false },
  { code: 'GBP', symbol: '£', name: 'British Pound (GBP)', decimals: 2, suffix: false },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar (CAD)', decimals: 2, suffix: false },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc (CHF)', decimals: 2, suffix: true },
  { code: 'MAD', symbol: 'DH', name: 'Moroccan Dirham (MAD)', decimals: 2, suffix: true },
  { code: 'DZD', symbol: 'DA', name: 'Algerian Dinar (DZD)', decimals: 2, suffix: true }
];

export const PAYMENT_METHODS = [
  { id: 'cash', fr: 'Espèces', en: 'Cash' },
  { id: 'card', fr: 'Carte bancaire', en: 'Bank Card' },
  { id: 'mobile', fr: 'Paiement mobile (D17 / Flouci / Apple Pay)', en: 'Mobile Pay (D17 / Flouci / Apple Pay)' },
  { id: 'transfer', fr: 'Virement bancaire', en: 'Bank Transfer' },
  { id: 'other', fr: 'Autre', en: 'Other' }
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  { id: 'food', fr: 'Alimentation', en: 'Food', icon: 'utensils', color: '#F43F5E' },
  { id: 'restaurants', fr: 'Restaurants', en: 'Restaurants', icon: 'soup', color: '#FB7185' },
  { id: 'coffee', fr: 'Café', en: 'Coffee', icon: 'coffee', color: '#F59E0B' },
  { id: 'transportation', fr: 'Transport', en: 'Transportation', icon: 'bus', color: '#3B82F6' },
  { id: 'housing', fr: 'Logement', en: 'Housing', icon: 'home', color: '#8B5CF6' },
  { id: 'electricity', fr: 'Électricité', en: 'Electricity', icon: 'zap', color: '#EAB308' },
  { id: 'water', fr: 'Eau', en: 'Water', icon: 'droplets', color: '#06B6D4' },
  { id: 'internet', fr: 'Internet', en: 'Internet', icon: 'wifi', color: '#0EA5E9' },
  { id: 'phone', fr: 'Téléphone', en: 'Phone', icon: 'smartphone', color: '#14B8A6' },
  { id: 'education', fr: 'Éducation', en: 'Education', icon: 'graduation-cap', color: '#6366F1' },
  { id: 'books', fr: 'Livres', en: 'Books', icon: 'book-open', color: '#4F46E5' },
  { id: 'medical', fr: 'Médical', en: 'Medical', icon: 'heart-pulse', color: '#EF4444' },
  { id: 'clothing', fr: 'Vêtements', en: 'Clothing', icon: 'shirt', color: '#EC4899' },
  { id: 'shopping', fr: 'Shopping', en: 'Shopping', icon: 'shopping-bag', color: '#D946EF' },
  { id: 'entertainment', fr: 'Divertissement', en: 'Entertainment', icon: 'film', color: '#A855F7' },
  { id: 'gaming', fr: 'Gaming', en: 'Gaming', icon: 'gamepad-2', color: '#10B981' },
  { id: 'subscriptions', fr: 'Abonnements', en: 'Subscriptions', icon: 'repeat', color: '#22C55E' },
  { id: 'travel', fr: 'Voyage', en: 'Travel', icon: 'plane', color: '#0284C7' },
  { id: 'family', fr: 'Famille', en: 'Family', icon: 'users', color: '#F97316' },
  { id: 'gifts', fr: 'Cadeaux', en: 'Gifts', icon: 'gift', color: '#FB923C' },
  { id: 'other', fr: 'Autre', en: 'Other', icon: 'more-horizontal', color: '#64748B' }
];

export const DEFAULT_INCOME_CATEGORIES = [
  { id: 'allowance', fr: 'Allocation / Parents', en: 'Allowance', icon: 'users', color: '#10B981' },
  { id: 'scholarship', fr: 'Bourse', en: 'Scholarship', icon: 'graduation-cap', color: '#6366F1' },
  { id: 'salary', fr: 'Salaire', en: 'Salary', icon: 'briefcase', color: '#0EA5E9' },
  { id: 'freelance', fr: 'Freelance', en: 'Freelance', icon: 'laptop', color: '#8B5CF6' },
  { id: 'gift_income', fr: 'Cadeau', en: 'Gift', icon: 'gift', color: '#EC4899' },
  { id: 'refund', fr: 'Remboursement', en: 'Refund', icon: 'rotate-ccw', color: '#14B8A6' },
  { id: 'other_income', fr: 'Autre revenu', en: 'Other', icon: 'coins', color: '#64748B' }
];

export const NAV_ITEMS = [
  { id: 'dashboard', icon: 'layout-dashboard', i18n: 'nav_dashboard' },
  { id: 'transactions', icon: 'arrow-left-right', i18n: 'nav_transactions' },
  { id: 'weekend', icon: 'calendar-heart', i18n: 'nav_weekend' },
  { id: 'budgets', icon: 'pie-chart', i18n: 'nav_budgets' },
  { id: 'goals', icon: 'target', i18n: 'nav_goals' },
  { id: 'analytics', icon: 'bar-chart-3', i18n: 'nav_analytics' },
  { id: 'calendar', icon: 'calendar-days', i18n: 'nav_calendar' },
  { id: 'recurring', icon: 'repeat', i18n: 'nav_recurring' },
  { id: 'reports', icon: 'file-text', i18n: 'nav_reports' },
  { id: 'backup', icon: 'database-backup', i18n: 'nav_backup' },
  { id: 'settings', icon: 'settings', i18n: 'nav_settings' }
];

export const I18N = {
  fr: {
    nav_dashboard: 'Tableau de bord',
    nav_dashboard_short: 'Accueil',
    nav_transactions: 'Transactions',
    nav_tx_short: 'Flux',
    nav_weekend: 'Analyse Week-end',
    nav_weekend_short: 'Week-end',
    nav_budgets: 'Budgets',
    nav_goals: 'Objectifs d'épargne',
    nav_analytics: 'Statistiques',
    nav_calendar: 'Calendrier',
    nav_recurring: 'Récurrents',
    nav_reports: 'Rapports',
    nav_backup: 'Sauvegarde',
    nav_settings: 'Paramètres',
    more: 'Plus',

    // Auth
    auth_login: 'Connexion',
    auth_register: 'Créer un compte',
    auth_google: 'Continuer avec Google',
    auth_or: 'ou par email',
    auth_fullname: 'Nom complet',
    auth_email: 'Adresse email',
    auth_password: 'Mot de passe',
    auth_confirm_pass: 'Confirmer le mot de passe',
    auth_forgot: 'Mot de passe oublié ?',
    auth_pass_hint: 'Min. 8 car., majuscule, chiffre',
    auth_try_demo: 'Explorer en Mode Démo (données isolées)',
    auth_privacy_note: 'Vos données sont privées et isolées par votre identifiant Firebase UID.',
    fb_not_configured_title: 'Configuration Firebase requise',
    fb_not_configured_desc: 'Insérez vos clés Firebase dans js/firebase.js pour activer la connexion réelle et Realtime Database. En attendant, vous pouvez explorer l'application complète en Mode Démo.',

    // Banners & Topbar
    demo_banner_text: 'MODE DÉMO — Données fictives isolées. Aucune écriture sur Firebase.',
    demo_reset: 'Réinitialiser Démo',
    demo_exit: 'Connexion Réelle',
    offline_banner_text: 'Mode hors ligne — Affichage du cache IndexedDB. Synchronisation auto au retour du réseau.',
    search_short: 'Rechercher...',
    add_transaction: 'Transaction',

    // Common
    income: 'Revenu',
    expense: 'Dépense',
    amount: 'Montant',
    date: 'Date',
    category: 'Catégorie',
    subcategory: 'Sous-catégorie',
    description: 'Description',
    merchant: 'Marchand / Source',
    payment_method: 'Paiement',
    location: 'Lieu (optionnel)',
    tags: 'Tags (virgule)',
    notes: 'Notes',
    mark_recurring: 'Marquer comme récurrent',
    save: 'Enregistrer',
    cancel: 'Annuler',
    confirm: 'Confirmer',
    delete: 'Supprimer',
    edit: 'Modifier',
    all: 'Tous',
    no_data: 'Aucune donnée enregistrée pour cette période.',
    loading: 'Chargement...',

    // Days
    day_0: 'Dimanche', day_1: 'Lundi', day_2: 'Mardi', day_3: 'Mercredi',
    day_4: 'Jeudi', day_5: 'Vendredi', day_6: 'Samedi'
  },
  en: {
    nav_dashboard: 'Dashboard',
    nav_dashboard_short: 'Home',
    nav_transactions: 'Transactions',
    nav_tx_short: 'Flow',
    nav_weekend: 'Weekend Analysis',
    nav_weekend_short: 'Weekend',
    nav_budgets: 'Budgets',
    nav_goals: 'Savings Goals',
    nav_analytics: 'Analytics',
    nav_calendar: 'Calendar',
    nav_recurring: 'Recurring',
    nav_reports: 'Reports',
    nav_backup: 'Backup & Restore',
    nav_settings: 'Settings',
    more: 'More',

    // Auth
    auth_login: 'Sign In',
    auth_register: 'Create Account',
    auth_google: 'Continue with Google',
    auth_or: 'or with email',
    auth_fullname: 'Full Name',
    auth_email: 'Email Address',
    auth_password: 'Password',
    auth_confirm_pass: 'Confirm Password',
    auth_forgot: 'Forgot password?',
    auth_pass_hint: 'Min. 8 chars, uppercase, number',
    auth_try_demo: 'Explore in Demo Mode (isolated data)',
    auth_privacy_note: 'Your data is private and isolated by your Firebase UID.',
    fb_not_configured_title: 'Firebase Configuration Required',
    fb_not_configured_desc: 'Insert your Firebase config in js/firebase.js to enable real authentication and Realtime Database sync. Meanwhile, explore the full app in Demo Mode.',

    // Banners & Topbar
    demo_banner_text: 'DEMO MODE — Isolated sample data. Never writes to Firebase.',
    demo_reset: 'Reset Demo',
    demo_exit: 'Real Sign In',
    offline_banner_text: 'Offline Mode — Showing IndexedDB cache. Changes will sync automatically when back online.',
    search_short: 'Search...',
    add_transaction: 'Transaction',

    // Common
    income: 'Income',
    expense: 'Expense',
    amount: 'Amount',
    date: 'Date',
    category: 'Category',
    subcategory: 'Subcategory',
    description: 'Description',
    merchant: 'Merchant / Source',
    payment_method: 'Payment Method',
    location: 'Location (optional)',
    tags: 'Tags (comma separated)',
    notes: 'Notes',
    mark_recurring: 'Mark as recurring',
    save: 'Save',
    cancel: 'Cancel',
    confirm: 'Confirm',
    delete: 'Delete',
    edit: 'Edit',
    all: 'All',
    no_data: 'No data recorded for this period.',
    loading: 'Loading...',

    // Days
    day_0: 'Sunday', day_1: 'Monday', day_2: 'Tuesday', day_3: 'Wednesday',
    day_4: 'Thursday', day_5: 'Friday', day_6: 'Saturday'
  }
};
