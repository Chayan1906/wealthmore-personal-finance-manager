/* ==========================================================================
   WealthMore — Expense & Income Tracker Module
   ========================================================================== */

(function () {
  'use strict';

  const Store = window.WealthMoreStore;
  const U = Store.utils;

  let filters = {
    search: '',
    type: 'all',      // 'all' | 'income' | 'expense'
    category: 'all',
    fromDate: '',
    toDate: ''
  };

  function getFilteredTransactions() {
    const q = filters.search.trim().toLowerCase();
    return Store.getState().transactions
      .filter(function (tx) {
        if (filters.type !== 'all' && tx.type !== filters.type) return false;
        if (filters.category !== 'all' && tx.category !== filters.category) return false;
        if (filters.fromDate && tx.date < filters.fromDate) return false;
        if (filters.toDate && tx.date > filters.toDate) return false;
        if (q) {
          const hay = (tx.title + ' ' + tx.category + ' ' + (tx.notes || '')).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      })
      .sort(function (a, b) {
        return b.date.localeCompare(a.date);
      });
  }

  function getCategoryFilterOptions() {
    const seen = new Set();
    const list = [];
    const source = filters.type === 'income'
      ? Store.INCOME_CATEGORIES
      : (filters.type === 'expense' ? Store.EXPENSE_CATEGORIES : Store.EXPENSE_CATEGORIES.concat(Store.INCOME_CATEGORIES));
    source.forEach(function (c) {
      if (!seen.has(c)) {
        seen.add(c);
        list.push(c);
      }
    });
    return list;
  }

  function render() {
    const container = document.getElementById('view-expenses');
    if (!container) return;

    const allTotals = Store.getTotalSummary();
    const filtered = getFilteredTransactions();

    let filtIncome = 0;
    let filtExpense = 0;
    const filtExpenseByCat = {};
    filtered.forEach(function (tx) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        filtIncome += amt;
      } else {
        filtExpense += amt;
        filtExpenseByCat[tx.category] = (filtExpenseByCat[tx.category] || 0) + amt;
      }
    });

    const isFiltered = Boolean(filters.search || filters.type !== 'all' || filters.category !== 'all' || filters.fromDate || filters.toDate);
    const catOptions = getCategoryFilterOptions().map(function (c) {
      return '<option value="' + U.escapeHtml(c) + '"' + (filters.category === c ? ' selected' : '') + '>' + U.escapeHtml(c) + '</option>';
    }).join('');

    const summaryHtml =
      '<div class="grid-kpi">' +
        '<div class="kpi-card">' +
          '<span class="kpi-label">' + (isFiltered ? 'Filtered Income' : 'Total Income') + '</span>' +
          '<div class="kpi-value text-success">' + U.formatCurrency(isFiltered ? filtIncome : allTotals.income) + '</div>' +
          '<div class="kpi-meta">' + (isFiltered ? 'All-time: ' + U.formatCurrency(allTotals.income) : 'Across all recorded entries') + '</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<span class="kpi-label">' + (isFiltered ? 'Filtered Expenses' : 'Total Expenses') + '</span>' +
          '<div class="kpi-value text-danger">' + U.formatCurrency(isFiltered ? filtExpense : allTotals.expense) + '</div>' +
          '<div class="kpi-meta">' + (isFiltered ? 'All-time: ' + U.formatCurrency(allTotals.expense) : 'Across all recorded entries') + '</div>' +
        '</div>' +
        '<div class="kpi-card hero">' +
          '<span class="kpi-label">' + (isFiltered ? 'Filtered Net Balance' : 'Current Balance') + '</span>' +
          '<div class="kpi-value">' + U.formatCurrency(isFiltered ? (filtIncome - filtExpense) : allTotals.balance) + '</div>' +
          '<div class="kpi-meta">' + filtered.length + ' transaction' + (filtered.length === 1 ? '' : 's') + ' shown</div>' +
        '</div>' +
      '</div>';

    const headerActions =
      '<div class="section-header">' +
        '<div>' +
          '<h2 class="section-heading">Transaction History</h2>' +
          '<p class="section-desc">Add, edit, filter, or export your income and expense records.</p>' +
        '</div>' +
        '<div class="flex-gap">' +
          '<button type="button" class="btn btn-outline btn-sm" id="expExportCsvBtn">Export CSV</button>' +
          '<button type="button" class="btn btn-emerald btn-sm" id="expAddIncomeBtn">+ Add Income</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="expAddExpenseBtn">+ Add Expense</button>' +
        '</div>' +
      '</div>';

    const filtersHtml =
      '<div class="card mb-20">' +
        '<div class="filter-bar">' +
          '<div class="form-group">' +
            '<label for="expSearch">Search</label>' +
            '<input type="search" id="expSearch" class="form-control" placeholder="Title, category, notes..." value="' + U.escapeHtml(filters.search) + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label for="expTypeFilter">Type</label>' +
            '<select id="expTypeFilter" class="form-control">' +
              '<option value="all"' + (filters.type === 'all' ? ' selected' : '') + '>All Types</option>' +
              '<option value="income"' + (filters.type === 'income' ? ' selected' : '') + '>Income</option>' +
              '<option value="expense"' + (filters.type === 'expense' ? ' selected' : '') + '>Expense</option>' +
            '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label for="expCatFilter">Category</label>' +
            '<select id="expCatFilter" class="form-control"><option value="all">All Categories</option>' + catOptions + '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label for="expFromDate">From Date</label>' +
            '<input type="date" id="expFromDate" class="form-control" value="' + U.escapeHtml(filters.fromDate) + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label for="expToDate">To Date</label>' +
            '<input type="date" id="expToDate" class="form-control" value="' + U.escapeHtml(filters.toDate) + '">' +
          '</div>' +
          '<button type="button" class="btn btn-outline" id="expResetFiltersBtn" style="height:39px;">Reset</button>' +
        '</div>' +
      '</div>';

    const tableRows = filtered.map(function (tx) {
      const isInc = tx.type === 'income';
      return (
        '<tr>' +
          '<td style="white-space:nowrap;">' + U.formatDate(tx.date) + '</td>' +
          '<td>' +
            '<div class="tx-title-cell">' + U.escapeHtml(tx.title) + '</div>' +
            (tx.notes ? '<div class="tx-notes-cell">' + U.escapeHtml(tx.notes) + '</div>' : '') +
          '</td>' +
          '<td><span class="badge badge-neutral">' + U.escapeHtml(tx.category) + '</span></td>' +
          '<td><span class="badge ' + (isInc ? 'badge-success' : 'badge-danger') + '">' + (isInc ? 'Income' : 'Expense') + '</span></td>' +
          '<td class="num ' + (isInc ? 'amount-income' : 'amount-expense') + '">' + (isInc ? '+' : '-') + U.formatCurrency(tx.amount, { allowDecimals: true }) + '</td>' +
          '<td class="num">' +
            '<div class="row-actions">' +
              '<button type="button" class="btn-icon" title="Edit transaction" aria-label="Edit transaction" data-tx-edit="' + U.escapeHtml(tx.id) + '">' +
                '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>' +
              '</button>' +
              '<button type="button" class="btn-icon danger" title="Delete transaction" aria-label="Delete transaction" data-tx-delete="' + U.escapeHtml(tx.id) + '">' +
                '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>' +
              '</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    const contentGrid =
      '<div class="grid-asymmetric">' +
        '<div class="card" style="padding:0; overflow:hidden;">' +
          (filtered.length > 0
            ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Title &amp; Notes</th><th>Category</th><th>Type</th><th class="num">Amount</th><th class="num">Actions</th></tr></thead><tbody>' + tableRows + '</tbody></table></div>'
            : '<div class="empty-state">' +
                '<h3>' + (Store.getState().transactions.length === 0 ? 'No transactions yet' : 'No matching transactions') + '</h3>' +
                '<p>' + (Store.getState().transactions.length === 0 ? 'Start logging your income and expenses to power charts, budgets, and insights.' : 'Try adjusting or resetting your filters.') + '</p>' +
                '<button type="button" class="btn btn-primary btn-sm" id="expEmptyBtn">' + (Store.getState().transactions.length === 0 ? '+ Add First Transaction' : 'Reset Filters') + '</button>' +
              '</div>') +
        '</div>' +

        '<div class="card">' +
          '<div class="card-header"><div><h3 class="card-title">Category-wise Spending</h3><p class="card-subtitle">' + (isFiltered ? 'Based on filtered expenses' : 'Across all recorded expenses') + '</p></div></div>' +
          (Object.keys(filtExpenseByCat).length > 0
            ? '<div class="chart-wrap"><canvas id="expCategoryChart" aria-label="Category-wise spending chart"></canvas></div>'
            : '<div class="empty-state" style="padding:48px 16px;"><p style="margin:0;">No expense entries match the current view.</p></div>') +
        '</div>' +
      '</div>';

    container.innerHTML = summaryHtml + headerActions + filtersHtml + contentGrid;

    // Bind events
    document.getElementById('expAddIncomeBtn').addEventListener('click', function () { window.WealthMore.openTransactionModal({ type: 'income' }); });
    document.getElementById('expAddExpenseBtn').addEventListener('click', function () { window.WealthMore.openTransactionModal({ type: 'expense' }); });
    document.getElementById('expExportCsvBtn').addEventListener('click', function () {
      if (Store.exportTransactionsCSV()) {
        window.WealthMore.showToast('Transactions exported as CSV.', 'success');
      } else {
        window.WealthMore.showToast('Add a transaction before exporting CSV.', 'warning');
      }
    });

    const searchInput = document.getElementById('expSearch');
    searchInput.addEventListener('input', function (e) {
      filters.search = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const restored = document.getElementById('expSearch');
      if (restored) {
        restored.focus();
        try { restored.setSelectionRange(pos, pos); } catch (err) { /* ignore */ }
      }
    });

    document.getElementById('expTypeFilter').addEventListener('change', function (e) {
      filters.type = e.target.value;
      filters.category = 'all';
      render();
    });

    document.getElementById('expCatFilter').addEventListener('change', function (e) {
      filters.category = e.target.value;
      render();
    });

    document.getElementById('expFromDate').addEventListener('change', function (e) {
      filters.fromDate = e.target.value;
      render();
    });

    document.getElementById('expToDate').addEventListener('change', function (e) {
      filters.toDate = e.target.value;
      render();
    });

    document.getElementById('expResetFiltersBtn').addEventListener('click', function () {
      filters = { search: '', type: 'all', category: 'all', fromDate: '', toDate: '' };
      render();
    });

    const emptyBtn = document.getElementById('expEmptyBtn');
    if (emptyBtn) {
      emptyBtn.addEventListener('click', function () {
        if (Store.getState().transactions.length === 0) {
          window.WealthMore.openTransactionModal({ type: 'expense' });
        } else {
          filters = { search: '', type: 'all', category: 'all', fromDate: '', toDate: '' };
          render();
        }
      });
    }

    container.querySelectorAll('[data-tx-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const tx = Store.getState().transactions.find(function (t) { return t.id === btn.getAttribute('data-tx-edit'); });
        if (tx) window.WealthMore.openTransactionModal({ transaction: tx });
      });
    });

    container.querySelectorAll('[data-tx-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-tx-delete');
        const tx = Store.getState().transactions.find(function (t) { return t.id === id; });
        if (!tx) return;
        window.WealthMore.showConfirm({
          title: 'Delete Transaction?',
          message: 'Delete "' + tx.title + '" (' + U.formatCurrency(tx.amount) + ')? Budgets and insights will update automatically.',
          confirmLabel: 'Delete',
          confirmClass: 'btn-danger',
          onConfirm: function () {
            Store.deleteTransaction(id);
            window.WealthMore.showToast('Transaction deleted.', 'info');
          }
        });
      });
    });

    if (Object.keys(filtExpenseByCat).length > 0) {
      renderSpendingChart(filtExpenseByCat);
    } else {
      window.WealthMore.destroyChart('expCategory');
    }
  }

  function renderSpendingChart(byCategory) {
    const colors = window.WealthMore.getChartColors();
    const sorted = Object.entries(byCategory).sort(function (a, b) { return b[1] - a[1]; });
    const labels = sorted.map(function (e) { return e[0]; });
    const data = sorted.map(function (e) { return e[1]; });
    const bgColors = labels.map(function (cat) { return U.getCategoryColor(cat); });

    window.WealthMore.renderChart('expCategory', 'expCategoryChart', {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Spent',
            data: data,
            backgroundColor: bgColors,
            borderRadius: 5,
            maxBarThickness: 28
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) { return U.formatCurrency(ctx.parsed.x); }
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: colors.grid },
            ticks: {
              color: colors.text,
              callback: function (v) { return U.formatCompactCurrency(v); }
            }
          },
          y: {
            grid: { display: false },
            ticks: { color: colors.text }
          }
        }
      }
    });
  }

  window.WealthMoreExpenses = { render: render };
})();
