/* ==========================================================================
   WealthMore — Storage, State Store, Formatting & Utility Layer
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'wealthmore_data_v1';

  const EXPENSE_CATEGORIES = [
    'Food',
    'Shopping',
    'Travel',
    'Education',
    'Entertainment',
    'Bills',
    'Healthcare',
    'Rent',
    'Other'
  ];

  const INCOME_CATEGORIES = [
    'Salary',
    'Freelance',
    'Business',
    'Investment',
    'Other'
  ];

  const CURRENCIES = {
    INR: { symbol: '₹', locale: 'en-IN', label: 'Indian Rupee (INR ₹)' },
    USD: { symbol: '$', locale: 'en-US', label: 'US Dollar (USD $)' },
    EUR: { symbol: '€', locale: 'de-DE', label: 'Euro (EUR €)' },
    GBP: { symbol: '£', locale: 'en-GB', label: 'British Pound (GBP £)' }
  };

  // Consistent color palette for categories (tasteful, brand-aligned)
  const CATEGORY_COLORS = {
    Food: '#2E8B65',
    Shopping: '#D6B66A',
    Travel: '#3B7A8C',
    Education: '#163B32',
    Entertainment: '#B57314',
    Bills: '#5E7C6E',
    Healthcare: '#B8423E',
    Rent: '#2A594B',
    Other: '#8C9B94',
    Salary: '#2E8B65',
    Freelance: '#3B7A8C',
    Business: '#163B32',
    Investment: '#D6B66A'
  };

  function getDefaultState() {
    return {
      version: 1,
      isDemoData: false,
      transactions: [],
      goals: [],
      budgets: {
        monthlyLimit: 0,
        categories: {}
      },
      settings: {
        currency: 'INR',
        theme: 'light',
        displayName: ''
      }
    };
  }

  let state = loadFromStorage();
  const listeners = new Set();

  function loadFromStorage() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return getDefaultState();
      const parsed = JSON.parse(raw);
      const defaults = getDefaultState();
      return {
        ...defaults,
        ...parsed,
        isDemoData: Boolean(parsed.isDemoData),
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        goals: Array.isArray(parsed.goals) ? parsed.goals : [],
        budgets: {
          monthlyLimit: Number(parsed.budgets && parsed.budgets.monthlyLimit) || 0,
          categories:
            parsed.budgets && typeof parsed.budgets.categories === 'object' && parsed.budgets.categories !== null
              ? { ...parsed.budgets.categories }
              : {}
        },
        settings: {
          ...defaults.settings,
          ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {})
        }
      };
    } catch (err) {
      console.warn('WealthMore: Failed to read LocalStorage, using defaults.', err);
      return getDefaultState();
    }
  }

  function persist() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.warn('WealthMore: Failed to save to LocalStorage.', err);
      return false;
    }
  }

  function notify(reason) {
    listeners.forEach(function (fn) {
      try {
        fn(state, reason);
      } catch (err) {
        console.error('WealthMore listener error:', err);
      }
    });
  }

  function generateId(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  /* ------------------------------------------------------------------------
     Date Helpers (always local timezone to avoid UTC off-by-one errors)
     ------------------------------------------------------------------------ */
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toISODate(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function getMonthKey(dateOrISO) {
    if (typeof dateOrISO === 'string' && /^\d{4}-\d{2}/.test(dateOrISO)) {
      return dateOrISO.slice(0, 7);
    }
    const d = dateOrISO instanceof Date ? dateOrISO : new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }

  function shiftMonthKey(monthKey, delta) {
    const parts = monthKey.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1 + delta, 1);
    return getMonthKey(d);
  }

  function formatMonthLabel(monthKey, shortFormat) {
    const parts = monthKey.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, 1);
    return d.toLocaleDateString('en-IN', {
      month: shortFormat ? 'short' : 'long',
      year: shortFormat ? '2-digit' : 'numeric'
    });
  }

  function formatDate(isoDate) {
    if (!isoDate || typeof isoDate !== 'string') return '';
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  function daysFromToday(isoDate) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const parts = String(isoDate || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return 0;
    const target = new Date(parts[0], parts[1] - 1, parts[2]);
    return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }

  function monthsRemaining(isoDate) {
    const now = new Date();
    const parts = String(isoDate || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return 1;
    const diffMonths = (parts[0] - now.getFullYear()) * 12 + (parts[1] - 1 - now.getMonth());
    // Count partial future month as needing at least 1 cycle if target date is ahead
    if (diffMonths < 0) return 0;
    if (diffMonths === 0) return 1;
    const extraDay = parts[2] > now.getDate() ? 0 : -0;
    return Math.max(1, diffMonths + extraDay);
  }

  /* ------------------------------------------------------------------------
     Formatting & Safety Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getCurrencyMeta() {
    return CURRENCIES[state.settings.currency] || CURRENCIES.INR;
  }

  function formatCurrency(amount, options) {
    const num = Number(amount);
    const safe = Number.isFinite(num) ? num : 0;
    const opts = options || {};
    const meta = getCurrencyMeta();
    const maxDecimals = typeof opts.decimals === 'number' ? opts.decimals : (Math.abs(safe % 1) > 0.004 && opts.allowDecimals ? 2 : 0);
    const minDecimals = opts.fixedDecimals ? maxDecimals : 0;
    const sign = safe < 0 ? '-' : (opts.showPlus && safe > 0 ? '+' : '');
    const formatted = Math.abs(safe).toLocaleString(meta.locale, {
      minimumFractionDigits: minDecimals,
      maximumFractionDigits: maxDecimals
    });
    return sign + meta.symbol + formatted;
  }

  function formatCompactCurrency(amount) {
    const num = Number(amount);
    const safe = Number.isFinite(num) ? num : 0;
    const meta = getCurrencyMeta();
    const abs = Math.abs(safe);
    const sign = safe < 0 ? '-' : '';
    if (state.settings.currency === 'INR') {
      if (abs >= 1e7) return sign + meta.symbol + (abs / 1e7).toFixed(2) + 'Cr';
      if (abs >= 1e5) return sign + meta.symbol + (abs / 1e5).toFixed(2) + 'L';
      if (abs >= 1e3) return sign + meta.symbol + (abs / 1e3).toFixed(1) + 'K';
    } else {
      if (abs >= 1e6) return sign + meta.symbol + (abs / 1e6).toFixed(2) + 'M';
      if (abs >= 1e3) return sign + meta.symbol + (abs / 1e3).toFixed(1) + 'K';
    }
    return sign + meta.symbol + Math.round(abs).toString();
  }

  /* ------------------------------------------------------------------------
     Demo Data Generator (clearly flagged as demo data)
     ------------------------------------------------------------------------ */
  function buildDemoData() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth(); // 0-indexed

    function makeDate(monthOffset, day) {
      const target = new Date(y, m + monthOffset, 1);
      const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      const clampedDay = Math.min(Math.max(1, day), maxDay);
      // Avoid future dates inside the current month
      if (monthOffset === 0 && clampedDay > now.getDate()) {
        return toISODate(now);
      }
      return toISODate(new Date(target.getFullYear(), target.getMonth(), clampedDay));
    }

    function futureDate(monthsAhead, day) {
      const target = new Date(y, m + monthsAhead, 1);
      const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      return toISODate(new Date(target.getFullYear(), target.getMonth(), Math.min(day || 15, maxDay)));
    }

    const txs = [
      // Current month (offset 0)
      { type: 'income', title: 'Monthly Salary', amount: 85000, category: 'Salary', date: makeDate(0, 1), notes: 'Sample demo salary credit' },
      { type: 'income', title: 'UI Design Freelance Project', amount: 18500, category: 'Freelance', date: makeDate(0, 8), notes: 'Landing page redesign milestone' },
      { type: 'expense', title: 'Apartment Rent', amount: 22000, category: 'Rent', date: makeDate(0, 3), notes: 'Monthly flat rent' },
      { type: 'expense', title: 'Supermarket Groceries', amount: 6450, category: 'Food', date: makeDate(0, 5), notes: 'Monthly pantry & fresh produce' },
      { type: 'expense', title: 'Electricity & Broadband', amount: 3180, category: 'Bills', date: makeDate(0, 6), notes: 'Power + fiber internet bill' },
      { type: 'expense', title: 'Dining Out with Friends', amount: 2850, category: 'Food', date: makeDate(0, 9), notes: 'Weekend dinner' },
      { type: 'expense', title: 'Running Shoes & Apparel', amount: 4600, category: 'Shopping', date: makeDate(0, 11), notes: 'Seasonal refresh' },
      { type: 'expense', title: 'Metro Pass & Fuel', amount: 2950, category: 'Travel', date: makeDate(0, 12), notes: 'Commute expenses' },
      { type: 'expense', title: 'Streaming & Movie Night', amount: 1490, category: 'Entertainment', date: makeDate(0, 14), notes: 'Monthly OTT subscriptions + tickets' },
      { type: 'expense', title: 'Dental Checkup & Pharmacy', amount: 1800, category: 'Healthcare', date: makeDate(0, 15), notes: 'Routine checkup' },
      { type: 'expense', title: 'Online Finance Course', amount: 2499, category: 'Education', date: makeDate(0, 17), notes: 'Self-paced investing course' },
      { type: 'expense', title: 'Cafe & Weekly Produce', amount: 1950, category: 'Food', date: makeDate(0, 19), notes: 'Coffee and organic vegetables' },
      { type: 'expense', title: 'Home Essentials', amount: 2700, category: 'Shopping', date: makeDate(0, 21), notes: 'Desk lamp and organizer' },

      // Previous month (offset -1)
      { type: 'income', title: 'Monthly Salary', amount: 85000, category: 'Salary', date: makeDate(-1, 1), notes: 'Sample demo salary credit' },
      { type: 'income', title: 'Mutual Fund Dividend', amount: 4200, category: 'Investment', date: makeDate(-1, 18), notes: 'Quarterly distribution' },
      { type: 'expense', title: 'Apartment Rent', amount: 22000, category: 'Rent', date: makeDate(-1, 3), notes: '' },
      { type: 'expense', title: 'Groceries & Dining', amount: 9800, category: 'Food', date: makeDate(-1, 9), notes: '' },
      { type: 'expense', title: 'Utilities & Mobile', amount: 3420, category: 'Bills', date: makeDate(-1, 10), notes: '' },
      { type: 'expense', title: 'Weekend Hill Trip', amount: 7800, category: 'Travel', date: makeDate(-1, 15), notes: 'Hotel and cab split' },
      { type: 'expense', title: 'Workwear Shopping', amount: 3900, category: 'Shopping', date: makeDate(-1, 20), notes: '' },
      { type: 'expense', title: 'Books & Certifications', amount: 1900, category: 'Education', date: makeDate(-1, 22), notes: '' },
      { type: 'expense', title: 'Cinema & Concert', amount: 2600, category: 'Entertainment', date: makeDate(-1, 25), notes: '' },

      // 2 months ago (offset -2)
      { type: 'income', title: 'Monthly Salary', amount: 82000, category: 'Salary', date: makeDate(-2, 1), notes: '' },
      { type: 'income', title: 'Consulting Workshop', amount: 12000, category: 'Freelance', date: makeDate(-2, 14), notes: '' },
      { type: 'expense', title: 'Apartment Rent', amount: 22000, category: 'Rent', date: makeDate(-2, 3), notes: '' },
      { type: 'expense', title: 'Groceries & Takeout', amount: 10400, category: 'Food', date: makeDate(-2, 11), notes: '' },
      { type: 'expense', title: 'Electricity & Internet', amount: 2980, category: 'Bills', date: makeDate(-2, 8), notes: '' },
      { type: 'expense', title: 'Health Insurance Premium', amount: 4500, category: 'Healthcare', date: makeDate(-2, 16), notes: '' },
      { type: 'expense', title: 'Fuel & Local Travel', amount: 3200, category: 'Travel', date: makeDate(-2, 19), notes: '' },
      { type: 'expense', title: 'Gadget Accessories', amount: 3400, category: 'Shopping', date: makeDate(-2, 24), notes: '' },

      // 3 months ago (offset -3)
      { type: 'income', title: 'Monthly Salary', amount: 82000, category: 'Salary', date: makeDate(-3, 1), notes: '' },
      { type: 'expense', title: 'Apartment Rent', amount: 22000, category: 'Rent', date: makeDate(-3, 3), notes: '' },
      { type: 'expense', title: 'Groceries & Cafes', amount: 8900, category: 'Food', date: makeDate(-3, 12), notes: '' },
      { type: 'expense', title: 'Bills & Utilities', amount: 3100, category: 'Bills', date: makeDate(-3, 9), notes: '' },
      { type: 'expense', title: 'Train Tickets', amount: 4100, category: 'Travel', date: makeDate(-3, 18), notes: '' },
      { type: 'expense', title: 'Entertainment & Subscriptions', amount: 2100, category: 'Entertainment', date: makeDate(-3, 21), notes: '' },

      // 4 months ago (offset -4)
      { type: 'income', title: 'Monthly Salary', amount: 82000, category: 'Salary', date: makeDate(-4, 1), notes: '' },
      { type: 'income', title: 'Side Project Revenue', amount: 9500, category: 'Business', date: makeDate(-4, 17), notes: '' },
      { type: 'expense', title: 'Apartment Rent', amount: 22000, category: 'Rent', date: makeDate(-4, 3), notes: '' },
      { type: 'expense', title: 'Food & Household', amount: 9600, category: 'Food', date: makeDate(-4, 10), notes: '' },
      { type: 'expense', title: 'Bills', amount: 3350, category: 'Bills', date: makeDate(-4, 11), notes: '' },
      { type: 'expense', title: 'Clothing & Gifts', amount: 5800, category: 'Shopping', date: makeDate(-4, 22), notes: '' },

      // 5 months ago (offset -5)
      { type: 'income', title: 'Monthly Salary', amount: 80000, category: 'Salary', date: makeDate(-5, 1), notes: '' },
      { type: 'expense', title: 'Apartment Rent', amount: 22000, category: 'Rent', date: makeDate(-5, 3), notes: '' },
      { type: 'expense', title: 'Groceries & Dining', amount: 8400, category: 'Food', date: makeDate(-5, 13), notes: '' },
      { type: 'expense', title: 'Bills & Broadband', amount: 2890, category: 'Bills', date: makeDate(-5, 9), notes: '' },
      { type: 'expense', title: 'Commute & Rides', amount: 2700, category: 'Travel', date: makeDate(-5, 19), notes: '' }
    ].map(function (item) {
      return {
        id: generateId('tx'),
        ...item,
        createdAt: new Date().toISOString()
      };
    });

    const goals = [
      {
        id: generateId('goal'),
        name: 'Emergency Fund',
        targetAmount: 300000,
        savedAmount: 195000,
        targetDate: futureDate(10, 15),
        createdAt: new Date().toISOString()
      },
      {
        id: generateId('goal'),
        name: 'Buy a Laptop',
        targetAmount: 95000,
        savedAmount: 58000,
        targetDate: futureDate(4, 28),
        createdAt: new Date().toISOString()
      },
      {
        id: generateId('goal'),
        name: 'Vacation',
        targetAmount: 65000,
        savedAmount: 24000,
        targetDate: futureDate(7, 10),
        createdAt: new Date().toISOString()
      },
      {
        id: generateId('goal'),
        name: 'New Phone',
        targetAmount: 45000,
        savedAmount: 45000,
        targetDate: futureDate(1, 1),
        createdAt: new Date().toISOString()
      }
    ];

    const budgets = {
      monthlyLimit: 60000,
      categories: {
        Rent: 22000,
        Food: 11000,
        Shopping: 6500, // ~112% exceeded intentionally to showcase alerts
        Bills: 3600,    // ~88% warning intentionally
        Travel: 5000,
        Entertainment: 3000,
        Education: 4000,
        Healthcare: 3000
      }
    };

    return { txs, goals, budgets };
  }

  /* ------------------------------------------------------------------------
     CSV Export
     ------------------------------------------------------------------------ */
  function csvCell(val) {
    const str = String(val == null ? '' : val);
    if (/[",\n\r]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function exportTransactionsCSV() {
    const txs = state.transactions.slice().sort(function (a, b) {
      return b.date.localeCompare(a.date);
    });
    if (txs.length === 0) return false;

    const header = ['Date', 'Type', 'Title', 'Category', 'Amount', 'Currency', 'Notes'];
    const rows = txs.map(function (tx) {
      return [
        csvCell(tx.date),
        csvCell(tx.type),
        csvCell(tx.title),
        csvCell(tx.category),
        csvCell(Number(tx.amount).toFixed(2)),
        csvCell(state.settings.currency),
        csvCell(tx.notes || '')
      ].join(',');
    });

    const csvContent = [header.join(',')].concat(rows).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'wealthmore-transactions-' + todayISO() + '.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 500);
    return true;
  }

  /* ------------------------------------------------------------------------
     Public Store API
     ------------------------------------------------------------------------ */
  const WealthMoreStore = {
    EXPENSE_CATEGORIES: EXPENSE_CATEGORIES,
    INCOME_CATEGORIES: INCOME_CATEGORIES,
    CURRENCIES: CURRENCIES,
    CATEGORY_COLORS: CATEGORY_COLORS,

    getState: function () {
      return state;
    },

    subscribe: function (fn) {
      listeners.add(fn);
      return function () {
        listeners.delete(fn);
      };
    },

    // Utilities exposed cleanly
    utils: {
      generateId: generateId,
      todayISO: todayISO,
      getMonthKey: getMonthKey,
      shiftMonthKey: shiftMonthKey,
      formatMonthLabel: formatMonthLabel,
      formatDate: formatDate,
      daysFromToday: daysFromToday,
      monthsRemaining: monthsRemaining,
      escapeHtml: escapeHtml,
      formatCurrency: formatCurrency,
      formatCompactCurrency: formatCompactCurrency,
      getCurrencySymbol: function () {
        return getCurrencyMeta().symbol;
      },
      getCategoryColor: function (cat) {
        return CATEGORY_COLORS[cat] || '#6D8278';
      }
    },

    // Transactions CRUD
    addTransaction: function (payload) {
      const tx = {
        id: generateId('tx'),
        type: payload.type === 'income' ? 'income' : 'expense',
        title: String(payload.title || '').trim(),
        amount: Math.round(Number(payload.amount) * 100) / 100,
        category: String(payload.category || 'Other'),
        date: payload.date || todayISO(),
        notes: String(payload.notes || '').trim(),
        createdAt: new Date().toISOString()
      };
      state.transactions.unshift(tx);
      persist();
      notify('transactions');
      return tx;
    },

    updateTransaction: function (id, payload) {
      const idx = state.transactions.findIndex(function (t) { return t.id === id; });
      if (idx === -1) return null;
      state.transactions[idx] = {
        ...state.transactions[idx],
        type: payload.type === 'income' ? 'income' : 'expense',
        title: String(payload.title || '').trim(),
        amount: Math.round(Number(payload.amount) * 100) / 100,
        category: String(payload.category || 'Other'),
        date: payload.date || state.transactions[idx].date,
        notes: String(payload.notes || '').trim(),
        updatedAt: new Date().toISOString()
      };
      persist();
      notify('transactions');
      return state.transactions[idx];
    },

    deleteTransaction: function (id) {
      const before = state.transactions.length;
      state.transactions = state.transactions.filter(function (t) { return t.id !== id; });
      if (state.transactions.length === before) return false;
      persist();
      notify('transactions');
      return true;
    },

    // Savings Goals CRUD
    addGoal: function (payload) {
      const goal = {
        id: generateId('goal'),
        name: String(payload.name || '').trim(),
        targetAmount: Math.round(Number(payload.targetAmount) * 100) / 100,
        savedAmount: Math.max(0, Math.round(Number(payload.savedAmount || 0) * 100) / 100),
        targetDate: payload.targetDate || todayISO(),
        createdAt: new Date().toISOString()
      };
      state.goals.unshift(goal);
      persist();
      notify('goals');
      return goal;
    },

    updateGoal: function (id, payload) {
      const idx = state.goals.findIndex(function (g) { return g.id === id; });
      if (idx === -1) return null;
      state.goals[idx] = {
        ...state.goals[idx],
        name: String(payload.name || '').trim(),
        targetAmount: Math.round(Number(payload.targetAmount) * 100) / 100,
        savedAmount: Math.max(0, Math.round(Number(payload.savedAmount || 0) * 100) / 100),
        targetDate: payload.targetDate || state.goals[idx].targetDate,
        updatedAt: new Date().toISOString()
      };
      persist();
      notify('goals');
      return state.goals[idx];
    },

    contributeToGoal: function (id, amount) {
      const goal = state.goals.find(function (g) { return g.id === id; });
      if (!goal) return null;
      const wasComplete = goal.savedAmount >= goal.targetAmount;
      goal.savedAmount = Math.round((Number(goal.savedAmount) + Number(amount)) * 100) / 100;
      goal.updatedAt = new Date().toISOString();
      persist();
      notify('goals');
      return { goal: goal, justCompleted: !wasComplete && goal.savedAmount >= goal.targetAmount };
    },

    deleteGoal: function (id) {
      const before = state.goals.length;
      state.goals = state.goals.filter(function (g) { return g.id !== id; });
      if (state.goals.length === before) return false;
      persist();
      notify('goals');
      return true;
    },

    // Budgets CRUD
    setMonthlyBudgetLimit: function (limit) {
      state.budgets.monthlyLimit = Math.max(0, Math.round(Number(limit || 0) * 100) / 100);
      persist();
      notify('budgets');
    },

    setCategoryBudget: function (category, limit) {
      const cleanLimit = Math.round(Number(limit) * 100) / 100;
      if (cleanLimit <= 0) {
        delete state.budgets.categories[category];
      } else {
        state.budgets.categories[category] = cleanLimit;
      }
      persist();
      notify('budgets');
    },

    deleteCategoryBudget: function (category) {
      if (!(category in state.budgets.categories)) return false;
      delete state.budgets.categories[category];
      persist();
      notify('budgets');
      return true;
    },

    // Settings
    updateSettings: function (partial) {
      state.settings = {
        ...state.settings,
        ...partial
      };
      persist();
      notify('settings');
    },

    // Demo Data & Resets
    loadDemoData: function () {
      const demo = buildDemoData();
      state.transactions = demo.txs;
      state.goals = demo.goals;
      state.budgets = demo.budgets;
      state.isDemoData = true;
      persist();
      notify('demo');
    },

    clearFinancialData: function () {
      state.transactions = [];
      state.goals = [];
      state.budgets = { monthlyLimit: 0, categories: {} };
      state.isDemoData = false;
      persist();
      notify('clear');
    },

    resetApplication: function () {
      state = getDefaultState();
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch (err) {
        console.warn('WealthMore: Failed to remove storage key.', err);
      }
      notify('reset');
    },

    exportTransactionsCSV: exportTransactionsCSV,

    // Aggregation Helpers
    getMonthSummary: function (monthKey) {
      const target = monthKey || getMonthKey();
      let income = 0;
      let expense = 0;
      const byCategory = {};
      const monthTxs = [];

      state.transactions.forEach(function (tx) {
        if (getMonthKey(tx.date) !== target) return;
        monthTxs.push(tx);
        const amt = Number(tx.amount) || 0;
        if (tx.type === 'income') {
          income += amt;
        } else {
          expense += amt;
          byCategory[tx.category] = (byCategory[tx.category] || 0) + amt;
        }
      });

      return {
        monthKey: target,
        income: Math.round(income * 100) / 100,
        expense: Math.round(expense * 100) / 100,
        net: Math.round((income - expense) * 100) / 100,
        byCategory: byCategory,
        transactions: monthTxs
      };
    },

    getTotalSummary: function () {
      let income = 0;
      let expense = 0;
      state.transactions.forEach(function (tx) {
        const amt = Number(tx.amount) || 0;
        if (tx.type === 'income') income += amt;
        else expense += amt;
      });
      const totalSaved = state.goals.reduce(function (sum, g) { return sum + (Number(g.savedAmount) || 0); }, 0);
      const totalGoalTarget = state.goals.reduce(function (sum, g) { return sum + (Number(g.targetAmount) || 0); }, 0);

      return {
        income: Math.round(income * 100) / 100,
        expense: Math.round(expense * 100) / 100,
        balance: Math.round((income - expense) * 100) / 100,
        totalSaved: Math.round(totalSaved * 100) / 100,
        totalGoalTarget: Math.round(totalGoalTarget * 100) / 100
      };
    }
  };

  window.WealthMoreStore = WealthMoreStore;
})();
