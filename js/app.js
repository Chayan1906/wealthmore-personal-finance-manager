/* ==========================================================================
   WealthMore — Main Application Controller, Navigation, Modals & Settings
   ========================================================================== */

(function () {
  'use strict';

  const Store = window.WealthMoreStore;
  const U = Store.utils;

  const VIEW_META = {
    dashboard: { title: 'Dashboard', subtitle: null }, // dynamic greeting
    sip: { title: 'SIP Calculator', subtitle: 'Estimate systematic mutual fund wealth growth over time' },
    emi: { title: 'EMI Calculator', subtitle: 'Plan loan repayments with a full amortization schedule' },
    savings: { title: 'Savings Goals', subtitle: 'Turn milestones into achievable monthly targets' },
    expenses: { title: 'Expense Tracker', subtitle: 'Log income and expenses with categories and filters' },
    budget: { title: 'Budget Planner', subtitle: 'Set spending limits and track alerts in real time' },
    insights: { title: 'Financial Insights', subtitle: 'Factual observations computed strictly from your recorded data' },
    settings: { title: 'Settings', subtitle: 'Currency, theme, data export, and reset preferences' }
  };

  let currentView = 'dashboard';
  let confirmCallback = null;
  let currentTxType = 'expense';

  // Chart helper registry so theme changes or re-renders destroy stale charts cleanly
  const chartRegistry = {};

  function getChartColors() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      isDark: isDark,
      text: isDark ? '#B4C3BC' : '#58655F',
      grid: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22,59,50,0.08)',
      surface: isDark ? '#15221E' : '#FFFFFF',
      forest: '#163B32',
      emerald: '#2E8B65',
      gold: '#D6B66A',
      mint: isDark ? '#3B6E59' : '#96C9B0',
      danger: isDark ? '#E0706C' : '#B8423E',
      warning: '#D49022'
    };
  }

  function renderChart(key, canvasId, config) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;

    if (chartRegistry[key]) {
      chartRegistry[key].destroy();
      delete chartRegistry[key];
    }

    if (typeof window.Chart === 'undefined') {
      const parent = canvas.parentElement;
      if (parent && !parent.querySelector('.chart-fallback')) {
        canvas.style.display = 'none';
        const fallback = document.createElement('div');
        fallback.className = 'chart-fallback';
        fallback.innerHTML = '<strong>Chart unavailable offline</strong><span>Connect to the internet to load Chart.js visualizations. All calculations remain accurate.</span>';
        parent.appendChild(fallback);
      }
      return null;
    }

    const oldFallback = canvas.parentElement && canvas.parentElement.querySelector('.chart-fallback');
    if (oldFallback) oldFallback.remove();
    canvas.style.display = '';

    const ctx = canvas.getContext('2d');
    chartRegistry[key] = new window.Chart(ctx, config);
    return chartRegistry[key];
  }

  function destroyChart(key) {
    if (chartRegistry[key]) {
      chartRegistry[key].destroy();
      delete chartRegistry[key];
    }
  }

  /* ------------------------------------------------------------------------
     Greeting & Theme
     ------------------------------------------------------------------------ */
  function getGreeting() {
    const hour = new Date().getHours();
    const base = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const name = (Store.getState().settings.displayName || '').trim();
    const dateStr = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
    return (name ? base + ', ' + name : base) + ' · ' + dateStr;
  }

  function applyTheme(theme) {
    const mode = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', mode);
    const sun = document.getElementById('themeIconSun');
    const moon = document.getElementById('themeIconMoon');
    if (sun && moon) {
      sun.classList.toggle('hidden', mode === 'dark');
      moon.classList.toggle('hidden', mode !== 'dark');
    }
  }

  function syncCurrencyLabels() {
    const sym = U.getCurrencySymbol();
    document.querySelectorAll('.currency-symbol-inline').forEach(function (el) {
      el.textContent = sym;
    });
  }

  function syncDemoIndicators() {
    const isDemo = Store.getState().isDemoData;
    const pill = document.getElementById('topbarDemoPill');
    const banner = document.getElementById('demoBanner');
    if (pill) pill.classList.toggle('hidden', !isDemo);
    if (banner) banner.classList.toggle('hidden', !isDemo);
  }

  /* ------------------------------------------------------------------------
     Navigation
     ------------------------------------------------------------------------ */
  function navigateTo(viewId, updateHash) {
    if (!VIEW_META[viewId]) viewId = 'dashboard';
    currentView = viewId;

    document.querySelectorAll('.nav-item').forEach(function (btn) {
      const isMatch = btn.getAttribute('data-nav') === viewId;
      btn.classList.toggle('active', isMatch);
      if (isMatch) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    document.querySelectorAll('.view').forEach(function (sec) {
      sec.classList.toggle('active', sec.getAttribute('data-view') === viewId);
    });

    const meta = VIEW_META[viewId];
    const titleEl = document.getElementById('pageTitle');
    const subEl = document.getElementById('pageSubtitle');
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = viewId === 'dashboard' ? getGreeting() : meta.subtitle;

    if (updateHash !== false && window.location.hash !== '#' + viewId) {
      try {
        history.replaceState(null, '', '#' + viewId);
      } catch (err) {
        window.location.hash = viewId;
      }
    }

    closeMobileSidebar();
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function openMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    const btn = document.getElementById('mobileMenuBtn');
    if (sidebar) sidebar.classList.add('open');
    if (backdrop) backdrop.classList.add('open');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }

  function closeMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    const btn = document.getElementById('mobileMenuBtn');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  /* ------------------------------------------------------------------------
     Toasts
     ------------------------------------------------------------------------ */
  function showToast(message, type) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast ' + (type || 'info');
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(12px)';
      toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 200);
    }, 3200);
  }

  /* ------------------------------------------------------------------------
     Modal Helpers
     ------------------------------------------------------------------------ */
  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('hidden');
    const firstInput = el.querySelector('input:not([type="hidden"]), select, button.btn-primary');
    if (firstInput) setTimeout(function () { firstInput.focus(); }, 40);
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('hidden');
  }

  function showConfirm(opts) {
    document.getElementById('confirmModalTitle').textContent = opts.title || 'Confirm Action';
    document.getElementById('confirmModalMessage').textContent = opts.message || 'Are you sure you want to continue?';
    const okBtn = document.getElementById('confirmOkBtn');
    okBtn.textContent = opts.confirmLabel || 'Confirm';
    okBtn.className = 'btn ' + (opts.confirmClass || 'btn-danger');
    confirmCallback = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;
    openModal('confirmModalBackdrop');
  }

  /* ------------------------------------------------------------------------
     Transaction Modal
     ------------------------------------------------------------------------ */
  function populateTxCategories(type, selected) {
    const select = document.getElementById('txCategory');
    if (!select) return;
    const list = type === 'income' ? Store.INCOME_CATEGORIES : Store.EXPENSE_CATEGORIES;
    select.innerHTML = list.map(function (cat) {
      return '<option value="' + U.escapeHtml(cat) + '"' + (cat === selected ? ' selected' : '') + '>' + U.escapeHtml(cat) + '</option>';
    }).join('');
  }

  function setTxType(type, preferredCategory) {
    currentTxType = type === 'income' ? 'income' : 'expense';
    document.getElementById('txTypeExpense').classList.toggle('active', currentTxType === 'expense');
    document.getElementById('txTypeIncome').classList.toggle('active', currentTxType === 'income');
    populateTxCategories(currentTxType, preferredCategory);
  }

  function openTransactionModal(opts) {
    const options = opts || {};
    const form = document.getElementById('txForm');
    const errorEl = document.getElementById('txFormError');
    errorEl.classList.add('hidden');
    errorEl.textContent = '';
    form.reset();
    syncCurrencyLabels();

    if (options.transaction) {
      const tx = options.transaction;
      document.getElementById('txModalTitle').textContent = 'Edit Transaction';
      document.getElementById('txSubmitBtn').textContent = 'Update Transaction';
      document.getElementById('txId').value = tx.id;
      document.getElementById('txTitle').value = tx.title;
      document.getElementById('txAmount').value = tx.amount;
      document.getElementById('txDate').value = tx.date;
      document.getElementById('txNotes').value = tx.notes || '';
      setTxType(tx.type, tx.category);
    } else {
      document.getElementById('txModalTitle').textContent = options.type === 'income' ? 'Add Income' : 'Add Expense';
      document.getElementById('txSubmitBtn').textContent = 'Save Transaction';
      document.getElementById('txId').value = '';
      document.getElementById('txDate').value = U.todayISO();
      setTxType(options.type || 'expense');
    }
    openModal('txModalBackdrop');
  }

  /* ------------------------------------------------------------------------
     Goal Modals
     ------------------------------------------------------------------------ */
  function openGoalModal(goal) {
    const form = document.getElementById('goalForm');
    const errorEl = document.getElementById('goalFormError');
    errorEl.classList.add('hidden');
    errorEl.textContent = '';
    form.reset();
    syncCurrencyLabels();

    const presetsWrap = document.getElementById('goalPresetsWrap');
    if (goal) {
      document.getElementById('goalModalTitle').textContent = 'Edit Savings Goal';
      document.getElementById('goalSubmitBtn').textContent = 'Update Goal';
      document.getElementById('goalId').value = goal.id;
      document.getElementById('goalName').value = goal.name;
      document.getElementById('goalTarget').value = goal.targetAmount;
      document.getElementById('goalSaved').value = goal.savedAmount;
      document.getElementById('goalDate').value = goal.targetDate;
      if (presetsWrap) presetsWrap.classList.add('hidden');
    } else {
      document.getElementById('goalModalTitle').textContent = 'New Savings Goal';
      document.getElementById('goalSubmitBtn').textContent = 'Create Goal';
      document.getElementById('goalId').value = '';
      document.getElementById('goalSaved').value = '0';
      // Default target date 6 months ahead
      const d = new Date();
      d.setMonth(d.getMonth() + 6);
      document.getElementById('goalDate').value = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (presetsWrap) presetsWrap.classList.remove('hidden');
    }
    openModal('goalModalBackdrop');
  }

  function openContributeModal(goal) {
    if (!goal) return;
    const errorEl = document.getElementById('contributeFormError');
    errorEl.classList.add('hidden');
    errorEl.textContent = '';
    document.getElementById('contributeForm').reset();
    syncCurrencyLabels();

    const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
    document.getElementById('contributeGoalId').value = goal.id;
    document.getElementById('contributeModalTitle').textContent = 'Add Money: ' + goal.name;
    document.getElementById('contributeGoalMeta').textContent =
      'Saved ' + U.formatCurrency(goal.savedAmount) + ' of ' + U.formatCurrency(goal.targetAmount) +
      (remaining > 0 ? ' · ' + U.formatCurrency(remaining) + ' remaining.' : ' · Goal already reached!');
    openModal('contributeModalBackdrop');
  }

  /* ------------------------------------------------------------------------
     Budget Modal
     ------------------------------------------------------------------------ */
  function openBudgetModal(category) {
    const errorEl = document.getElementById('budgetFormError');
    errorEl.classList.add('hidden');
    errorEl.textContent = '';
    syncCurrencyLabels();

    const select = document.getElementById('budgetCategory');
    const hidden = document.getElementById('budgetEditCategory');
    const limitInput = document.getElementById('budgetLimit');
    const existing = Store.getState().budgets.categories;

    select.innerHTML = Store.EXPENSE_CATEGORIES.map(function (cat) {
      return '<option value="' + U.escapeHtml(cat) + '">' + U.escapeHtml(cat) + '</option>';
    }).join('');

    if (category) {
      document.getElementById('budgetModalTitle').textContent = 'Edit ' + category + ' Budget';
      hidden.value = category;
      select.value = category;
      select.disabled = true;
      limitInput.value = existing[category] || '';
    } else {
      document.getElementById('budgetModalTitle').textContent = 'Add Category Budget';
      hidden.value = '';
      select.disabled = false;
      const firstUnset = Store.EXPENSE_CATEGORIES.find(function (c) { return !(c in existing); });
      if (firstUnset) select.value = firstUnset;
      limitInput.value = '';
    }
    openModal('budgetModalBackdrop');
  }

  /* ------------------------------------------------------------------------
     Settings View
     ------------------------------------------------------------------------ */
  function renderSettingsView() {
    const container = document.getElementById('view-settings');
    if (!container) return;
    const state = Store.getState();
    const currencyOptions = Object.keys(Store.CURRENCIES).map(function (code) {
      const meta = Store.CURRENCIES[code];
      return '<option value="' + code + '"' + (state.settings.currency === code ? ' selected' : '') + '>' + U.escapeHtml(meta.label) + '</option>';
    }).join('');

    container.innerHTML =
      '<div class="settings-grid">' +
        '<div class="card">' +
          '<div class="card-header"><div><h2 class="card-title">Display &amp; Preferences</h2><p class="card-subtitle">Customize how WealthMore greets you and formats currency.</p></div></div>' +
          '<div class="setting-row">' +
            '<div style="flex:1; min-width:180px;">' +
              '<div class="setting-title">Display Name</div>' +
              '<div class="setting-desc">Used in your dashboard welcome greeting.</div>' +
            '</div>' +
            '<div class="flex-gap">' +
              '<input type="text" id="settingDisplayName" class="form-control" style="width:180px;" maxlength="40" placeholder="Your name" value="' + U.escapeHtml(state.settings.displayName || '') + '">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="saveNameBtn">Save</button>' +
            '</div>' +
          '</div>' +
          '<div class="setting-row">' +
            '<div>' +
              '<div class="setting-title">Currency Format</div>' +
              '<div class="setting-desc">Changes the symbol and number grouping across all views.</div>' +
            '</div>' +
            '<select id="settingCurrency" class="form-control" style="width:210px;">' + currencyOptions + '</select>' +
          '</div>' +
          '<div class="setting-row">' +
            '<div>' +
              '<div class="setting-title">Appearance Theme</div>' +
              '<div class="setting-desc">Switch between warm light and deep forest dark mode.</div>' +
            '</div>' +
            '<div class="segmented-control inline">' +
              '<button type="button" class="segment-btn ' + (state.settings.theme !== 'dark' ? 'active' : '') + '" data-theme-choice="light">Light</button>' +
              '<button type="button" class="segment-btn ' + (state.settings.theme === 'dark' ? 'active' : '') + '" data-theme-choice="dark">Dark</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="card">' +
          '<div class="card-header"><div><h2 class="card-title">Data &amp; Portability</h2><p class="card-subtitle">All records are stored locally in your browser via LocalStorage.</p></div></div>' +
          '<div class="setting-row">' +
            '<div>' +
              '<div class="setting-title">Export Transactions (CSV)</div>' +
              '<div class="setting-desc">' + state.transactions.length + ' transaction' + (state.transactions.length === 1 ? '' : 's') + ' available to download.</div>' +
            '</div>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="settingExportCsvBtn">Export CSV</button>' +
          '</div>' +
          '<div class="setting-row">' +
            '<div>' +
              '<div class="setting-title">Explore with Demo Data</div>' +
              '<div class="setting-desc">Load sample multi-month transactions, goals, and budgets (clearly labeled).</div>' +
            '</div>' +
            '<button type="button" class="btn btn-outline btn-sm" id="settingLoadDemoBtn">Load Demo Data</button>' +
          '</div>' +
          '<div class="setting-row">' +
            '<div>' +
              '<div class="setting-title">Stored Summary</div>' +
              '<div class="setting-desc">' + state.transactions.length + ' transactions · ' + state.goals.length + ' goals · ' + Object.keys(state.budgets.categories).length + ' category budgets</div>' +
            '</div>' +
            '<span class="badge ' + (state.isDemoData ? 'badge-gold' : 'badge-success') + '">' + (state.isDemoData ? 'Demo Mode' : 'Personal Data') + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="card danger-zone" style="grid-column: 1 / -1;">' +
          '<div class="card-header"><div><h2 class="card-title text-danger">Reset &amp; Clear Data</h2><p class="card-subtitle">Destructive actions always ask for confirmation first.</p></div></div>' +
          '<div class="setting-row">' +
            '<div>' +
              '<div class="setting-title">Clear Financial Data</div>' +
              '<div class="setting-desc">Removes all transactions, savings goals, and budgets while keeping your theme and currency preferences.</div>' +
            '</div>' +
            '<button type="button" class="btn btn-outline btn-sm text-danger" id="settingClearDataBtn">Clear Data</button>' +
          '</div>' +
          '<div class="setting-row">' +
            '<div>' +
              '<div class="setting-title">Reset Entire Application</div>' +
              '<div class="setting-desc">Wipes all WealthMore LocalStorage data and restores factory defaults (INR, Light theme).</div>' +
            '</div>' +
            '<button type="button" class="btn btn-danger btn-sm" id="settingResetAppBtn">Reset Application</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    // Bind Settings controls
    document.getElementById('saveNameBtn').addEventListener('click', function () {
      const name = document.getElementById('settingDisplayName').value.trim();
      Store.updateSettings({ displayName: name });
      showToast('Display name saved.', 'success');
    });

    document.getElementById('settingCurrency').addEventListener('change', function (e) {
      Store.updateSettings({ currency: e.target.value });
      showToast('Currency updated to ' + e.target.value + '.', 'success');
    });

    container.querySelectorAll('[data-theme-choice]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const chosen = btn.getAttribute('data-theme-choice');
        Store.updateSettings({ theme: chosen });
        showToast('Switched to ' + chosen + ' theme.', 'info');
      });
    });

    document.getElementById('settingExportCsvBtn').addEventListener('click', function () {
      if (Store.exportTransactionsCSV()) {
        showToast('Transactions exported as CSV.', 'success');
      } else {
        showToast('No transactions available to export yet.', 'warning');
      }
    });

    document.getElementById('settingLoadDemoBtn').addEventListener('click', function () {
      const hasData = Store.getState().transactions.length > 0 || Store.getState().goals.length > 0;
      const run = function () {
        Store.loadDemoData();
        showToast('Sample demo data loaded. Clearly marked with the Demo badge.', 'success');
      };
      if (hasData) {
        showConfirm({
          title: 'Load Demo Data?',
          message: 'Loading demo data will replace your currently saved transactions, goals, and budgets with sample records.',
          confirmLabel: 'Load Demo Data',
          confirmClass: 'btn-primary',
          onConfirm: run
        });
      } else {
        run();
      }
    });

    document.getElementById('settingClearDataBtn').addEventListener('click', function () {
      showConfirm({
        title: 'Clear All Financial Data?',
        message: 'This permanently deletes all transactions, savings goals, and budgets from your browser. Your currency and theme preferences will be kept.',
        confirmLabel: 'Clear Financial Data',
        confirmClass: 'btn-danger',
        onConfirm: function () {
          Store.clearFinancialData();
          showToast('Financial data cleared.', 'info');
        }
      });
    });

    document.getElementById('settingResetAppBtn').addEventListener('click', function () {
      showConfirm({
        title: 'Reset WealthMore?',
        message: 'This will wipe all stored data and reset WealthMore to its initial defaults (INR ₹, Light theme). This action cannot be undone.',
        confirmLabel: 'Reset Everything',
        confirmClass: 'btn-danger',
        onConfirm: function () {
          Store.resetApplication();
          showToast('WealthMore has been reset to defaults.', 'info');
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Render Dispatcher
     ------------------------------------------------------------------------ */
  function renderCurrentView() {
    switch (currentView) {
      case 'dashboard':
        if (window.WealthMoreDashboard) window.WealthMoreDashboard.render();
        break;
      case 'sip':
        if (window.WealthMoreSIP) window.WealthMoreSIP.render();
        break;
      case 'emi':
        if (window.WealthMoreEMI) window.WealthMoreEMI.render();
        break;
      case 'savings':
        if (window.WealthMoreSavings) window.WealthMoreSavings.render();
        break;
      case 'expenses':
        if (window.WealthMoreExpenses) window.WealthMoreExpenses.render();
        break;
      case 'budget':
        if (window.WealthMoreBudget) window.WealthMoreBudget.render();
        break;
      case 'insights':
        if (window.WealthMoreInsights) window.WealthMoreInsights.render();
        break;
      case 'settings':
        renderSettingsView();
        break;
    }
  }

  /* ------------------------------------------------------------------------
     Global Event Binding & Bootstrap
     ------------------------------------------------------------------------ */
  function bindGlobalEvents() {
    // Sidebar nav & brand link
    document.querySelectorAll('[data-nav]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        navigateTo(el.getAttribute('data-nav'));
      });
    });

    // Mobile drawer
    document.getElementById('mobileMenuBtn').addEventListener('click', openMobileSidebar);
    document.getElementById('sidebarCloseBtn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebarBackdrop').addEventListener('click', closeMobileSidebar);

    // Topbar actions
    document.getElementById('topbarAddTxBtn').addEventListener('click', function () {
      openTransactionModal({ type: 'expense' });
    });

    document.getElementById('quickThemeToggle').addEventListener('click', function () {
      const next = Store.getState().settings.theme === 'dark' ? 'light' : 'dark';
      Store.updateSettings({ theme: next });
    });

    document.getElementById('demoBannerClearBtn').addEventListener('click', function () {
      showConfirm({
        title: 'Clear Demo Data?',
        message: 'Remove all sample demo records so you can start entering your own finances.',
        confirmLabel: 'Clear Demo Data',
        confirmClass: 'btn-danger',
        onConfirm: function () {
          Store.clearFinancialData();
          showToast('Demo data cleared. Ready for your records!', 'success');
        }
      });
    });

    // Close modal buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close-modal'));
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach(function (b) {
          closeModal(b.id);
        });
        closeMobileSidebar();
      }
    });

    // Confirm modal actions
    document.getElementById('confirmCancelBtn').addEventListener('click', function () {
      confirmCallback = null;
      closeModal('confirmModalBackdrop');
    });

    document.getElementById('confirmOkBtn').addEventListener('click', function () {
      const fn = confirmCallback;
      confirmCallback = null;
      closeModal('confirmModalBackdrop');
      if (fn) fn();
    });

    // Transaction Modal Events
    document.getElementById('txTypeExpense').addEventListener('click', function () { setTxType('expense'); });
    document.getElementById('txTypeIncome').addEventListener('click', function () { setTxType('income'); });

    document.getElementById('txForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const errorEl = document.getElementById('txFormError');
      const id = document.getElementById('txId').value;
      const title = document.getElementById('txTitle').value.trim();
      const amount = Number(document.getElementById('txAmount').value);
      const category = document.getElementById('txCategory').value;
      const date = document.getElementById('txDate').value;
      const notes = document.getElementById('txNotes').value.trim();

      if (!title) {
        errorEl.textContent = 'Please enter a transaction title.';
        errorEl.classList.remove('hidden');
        return;
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        errorEl.textContent = 'Please enter a valid positive amount greater than 0.';
        errorEl.classList.remove('hidden');
        return;
      }
      if (!date) {
        errorEl.textContent = 'Please select a transaction date.';
        errorEl.classList.remove('hidden');
        return;
      }

      if (id) {
        Store.updateTransaction(id, { type: currentTxType, title: title, amount: amount, category: category, date: date, notes: notes });
        showToast('Transaction updated.', 'success');
      } else {
        Store.addTransaction({ type: currentTxType, title: title, amount: amount, category: category, date: date, notes: notes });
        showToast((currentTxType === 'income' ? 'Income' : 'Expense') + ' added.', 'success');
      }
      closeModal('txModalBackdrop');
    });

    // Goal Modal Events
    document.querySelectorAll('[data-goal-preset]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        document.getElementById('goalName').value = chip.getAttribute('data-goal-preset');
      });
    });

    document.getElementById('goalForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const errorEl = document.getElementById('goalFormError');
      const id = document.getElementById('goalId').value;
      const name = document.getElementById('goalName').value.trim();
      const targetAmount = Number(document.getElementById('goalTarget').value);
      const savedAmount = Number(document.getElementById('goalSaved').value || 0);
      const targetDate = document.getElementById('goalDate').value;

      if (!name) {
        errorEl.textContent = 'Please enter a goal name.';
        errorEl.classList.remove('hidden');
        return;
      }
      if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
        errorEl.textContent = 'Target amount must be greater than 0.';
        errorEl.classList.remove('hidden');
        return;
      }
      if (!Number.isFinite(savedAmount) || savedAmount < 0) {
        errorEl.textContent = 'Current saved amount cannot be negative.';
        errorEl.classList.remove('hidden');
        return;
      }
      if (!targetDate) {
        errorEl.textContent = 'Please choose a target date.';
        errorEl.classList.remove('hidden');
        return;
      }

      if (id) {
        Store.updateGoal(id, { name: name, targetAmount: targetAmount, savedAmount: savedAmount, targetDate: targetDate });
        showToast('Savings goal updated.', 'success');
      } else {
        Store.addGoal({ name: name, targetAmount: targetAmount, savedAmount: savedAmount, targetDate: targetDate });
        showToast('Savings goal created!', 'success');
      }
      closeModal('goalModalBackdrop');
    });

    // Contribute Modal Events
    document.querySelectorAll('[data-quick-amt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const input = document.getElementById('contributeAmount');
        const current = Number(input.value) || 0;
        input.value = current + Number(btn.getAttribute('data-quick-amt'));
      });
    });

    document.getElementById('contributeForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const errorEl = document.getElementById('contributeFormError');
      const id = document.getElementById('contributeGoalId').value;
      const amount = Number(document.getElementById('contributeAmount').value);

      if (!Number.isFinite(amount) || amount <= 0) {
        errorEl.textContent = 'Please enter a valid positive contribution amount.';
        errorEl.classList.remove('hidden');
        return;
      }

      const result = Store.contributeToGoal(id, amount);
      closeModal('contributeModalBackdrop');
      if (result && result.justCompleted) {
        showToast('Congratulations! You reached "' + result.goal.name + '"!', 'success');
      } else if (result) {
        showToast('Added ' + U.formatCurrency(amount) + ' to "' + result.goal.name + '".', 'success');
      }
    });

    // Budget Modal Events
    document.getElementById('budgetForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const errorEl = document.getElementById('budgetFormError');
      const category = document.getElementById('budgetEditCategory').value || document.getElementById('budgetCategory').value;
      const limit = Number(document.getElementById('budgetLimit').value);

      if (!category) {
        errorEl.textContent = 'Please choose a category.';
        errorEl.classList.remove('hidden');
        return;
      }
      if (!Number.isFinite(limit) || limit <= 0) {
        errorEl.textContent = 'Budget limit must be greater than 0.';
        errorEl.classList.remove('hidden');
        return;
      }

      Store.setCategoryBudget(category, limit);
      closeModal('budgetModalBackdrop');
      showToast(category + ' budget set to ' + U.formatCurrency(limit) + '.', 'success');
    });

    // Browser hash navigation
    window.addEventListener('hashchange', function () {
      const hashView = window.location.hash.replace('#', '');
      if (VIEW_META[hashView] && hashView !== currentView) {
        navigateTo(hashView, false);
      }
    });

    // Store updates automatically keep all UI synchronized
    Store.subscribe(function () {
      applyTheme(Store.getState().settings.theme);
      syncCurrencyLabels();
      syncDemoIndicators();
      if (currentView === 'dashboard') {
        const subEl = document.getElementById('pageSubtitle');
        if (subEl) subEl.textContent = getGreeting();
      }
      renderCurrentView();
    });
  }

  // Public namespace
  window.WealthMore = {
    navigateTo: navigateTo,
    showToast: showToast,
    showConfirm: showConfirm,
    openTransactionModal: openTransactionModal,
    openGoalModal: openGoalModal,
    openContributeModal: openContributeModal,
    openBudgetModal: openBudgetModal,
    renderChart: renderChart,
    destroyChart: destroyChart,
    getChartColors: getChartColors
  };

  // Initialize once DOM & deferred scripts are ready
  document.addEventListener('DOMContentLoaded', function () {
    applyTheme(Store.getState().settings.theme);
    syncCurrencyLabels();
    syncDemoIndicators();
    bindGlobalEvents();

    const initialHash = window.location.hash.replace('#', '');
    navigateTo(VIEW_META[initialHash] ? initialHash : 'dashboard', false);
  });
})();
