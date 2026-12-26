/* ==========================================================================
   WealthMore — Main Dashboard Module
   All metrics dynamically computed from WealthMoreStore (zero hardcoded data)
   ========================================================================== */

(function () {
  'use strict';

  const Store = window.WealthMoreStore;
  const U = Store.utils;

  function render() {
    const container = document.getElementById('view-dashboard');
    if (!container) return;

    const state = Store.getState();
    const totals = Store.getTotalSummary();
    const currentMonthKey = U.getMonthKey();
    const currentMonth = Store.getMonthSummary(currentMonthKey);
    const hasAnyData =
      state.transactions.length > 0 ||
      state.goals.length > 0 ||
      state.budgets.monthlyLimit > 0 ||
      Object.keys(state.budgets.categories).length > 0;

    // Monthly budget figures
    const catBudgetSum = Object.values(state.budgets.categories).reduce(function (s, v) { return s + (Number(v) || 0); }, 0);
    const effectiveMonthlyBudget = state.budgets.monthlyLimit > 0 ? state.budgets.monthlyLimit : catBudgetSum;
    const budgetPct = effectiveMonthlyBudget > 0 ? Math.round((currentMonth.expense / effectiveMonthlyBudget) * 100) : 0;

    // Savings goal overall progress
    const goalProgressPct = totals.totalGoalTarget > 0
      ? Math.min(100, Math.round((totals.totalSaved / totals.totalGoalTarget) * 100))
      : 0;
    const activeGoals = state.goals.filter(function (g) { return Number(g.savedAmount) < Number(g.targetAmount); });

    // Empty Welcome Banner for first-time visitors
    const welcomeHtml = !hasAnyData
      ? '<div class="welcome-empty-card">' +
          '<div class="welcome-empty-copy">' +
            '<h2>Welcome to WealthMore</h2>' +
            '<p>Start managing your income, expenses, budgets, and savings goals in one place — or load clearly labeled sample demo data to explore every chart and insight immediately.</p>' +
          '</div>' +
          '<div class="welcome-empty-actions">' +
            '<button type="button" class="btn btn-primary" id="dashLoadDemoBtn">Explore with Demo Data</button>' +
            '<button type="button" class="btn btn-outline" id="dashFirstTxBtn">Add First Transaction</button>' +
          '</div>' +
        '</div>'
      : '';

    // Quick Action Buttons
    const quickActionsHtml =
      '<div class="quick-actions">' +
        '<button type="button" class="btn btn-emerald btn-sm" id="qaAddIncome">' +
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
          'Add Income' +
        '</button>' +
        '<button type="button" class="btn btn-outline btn-sm" id="qaAddExpense">' +
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
          'Add Expense' +
        '</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="qaNewGoal">New Savings Goal</button>' +
        '<button type="button" class="btn btn-outline btn-sm" id="qaSipCalc">SIP Calculator</button>' +
        '<button type="button" class="btn btn-outline btn-sm" id="qaEmiCalc">EMI Calculator</button>' +
      '</div>';

    // 6 Dynamic KPI Cards
    const budgetStatusClass = budgetPct >= 100 ? 'text-danger' : (budgetPct >= 80 ? 'text-warning' : '');
    const kpiHtml =
      '<div class="grid-kpi">' +
        '<div class="kpi-card hero">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Current Balance</span>' +
            '<span class="kpi-icon"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-1"/><path d="M16 12h5v4h-5a2 2 0 0 1 0-4z"/></svg></span>' +
          '</div>' +
          '<div class="kpi-value">' + U.formatCurrency(totals.balance) + '</div>' +
          '<div class="kpi-meta">' + U.formatMonthLabel(currentMonthKey, false) + ' net: ' + U.formatCurrency(currentMonth.net, { showPlus: true }) + '</div>' +
        '</div>' +

        '<div class="kpi-card">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Total Income</span>' +
            '<span class="kpi-icon income"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg></span>' +
          '</div>' +
          '<div class="kpi-value text-success">' + U.formatCurrency(totals.income) + '</div>' +
          '<div class="kpi-meta">This month: ' + U.formatCurrency(currentMonth.income) + '</div>' +
        '</div>' +

        '<div class="kpi-card">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Total Expenses</span>' +
            '<span class="kpi-icon expense"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/></svg></span>' +
          '</div>' +
          '<div class="kpi-value text-danger">' + U.formatCurrency(totals.expense) + '</div>' +
          '<div class="kpi-meta">This month: ' + U.formatCurrency(currentMonth.expense) + '</div>' +
        '</div>' +

        '<div class="kpi-card">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Total Savings</span>' +
            '<span class="kpi-icon gold"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></span>' +
          '</div>' +
          '<div class="kpi-value">' + U.formatCurrency(totals.totalSaved) + '</div>' +
          '<div class="kpi-meta">Across ' + state.goals.length + ' savings goal' + (state.goals.length === 1 ? '' : 's') + '</div>' +
        '</div>' +

        '<div class="kpi-card">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Monthly Budget</span>' +
            '<span class="kpi-icon ' + (budgetPct >= 80 ? 'warning' : '') + '"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg></span>' +
          '</div>' +
          '<div class="kpi-value">' + (effectiveMonthlyBudget > 0 ? U.formatCurrency(effectiveMonthlyBudget) : 'Not set') + '</div>' +
          '<div class="kpi-meta">' +
            (effectiveMonthlyBudget > 0
              ? '<span class="' + budgetStatusClass + '">' + budgetPct + '% used</span> · ' + (currentMonth.expense <= effectiveMonthlyBudget ? U.formatCurrency(effectiveMonthlyBudget - currentMonth.expense) + ' left' : U.formatCurrency(currentMonth.expense - effectiveMonthlyBudget) + ' over')
              : 'Configure limits in Budget Planner') +
          '</div>' +
        '</div>' +

        '<div class="kpi-card">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Savings Goal Progress</span>' +
            '<span class="kpi-icon"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg></span>' +
          '</div>' +
          '<div class="kpi-value">' + goalProgressPct + '%</div>' +
          '<div class="progress-track" style="margin-top:2px;"><div class="progress-fill gold" style="width:' + goalProgressPct + '%"></div></div>' +
          '<div class="kpi-meta">' + activeGoals.length + ' active · ' + (state.goals.length - activeGoals.length) + ' completed</div>' +
        '</div>' +
      '</div>';

    // Charts Row
    const chartsHtml =
      '<div class="grid-asymmetric">' +
        '<div class="card">' +
          '<div class="card-header">' +
            '<div><h2 class="card-title">Monthly Income vs. Expenses</h2><p class="card-subtitle">Last 6 months cashflow comparison</p></div>' +
          '</div>' +
          '<div class="chart-wrap"><canvas id="dashCashflowChart" aria-label="Monthly income versus expenses chart"></canvas></div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-header">' +
            '<div><h2 class="card-title">Expense Breakdown</h2><p class="card-subtitle">' + U.formatMonthLabel(currentMonthKey, false) + ' spending by category</p></div>' +
          '</div>' +
          (Object.keys(currentMonth.byCategory).length > 0
            ? '<div class="chart-wrap"><canvas id="dashCategoryChart" aria-label="Expense category breakdown chart"></canvas></div>'
            : '<div class="empty-state" style="padding:52px 16px;"><h3>No expenses this month</h3><p>Add an expense to see your category spending breakdown here.</p></div>') +
        '</div>' +
      '</div>';

    // Recent Transactions HTML
    const recentTxs = state.transactions.slice().sort(function (a, b) {
      return b.date.localeCompare(a.date);
    }).slice(0, 6);

    const recentHtml = recentTxs.length > 0
      ? '<div class="activity-list">' +
          recentTxs.map(function (tx) {
            const isInc = tx.type === 'income';
            return (
              '<div class="activity-item">' +
                '<div class="activity-left">' +
                  '<span class="activity-dot-icon ' + (isInc ? 'income' : 'expense') + '">' + (isInc ? '↗' : '↙') + '</span>' +
                  '<div class="activity-info">' +
                    '<div class="activity-name">' + U.escapeHtml(tx.title) + '</div>' +
                    '<div class="activity-meta">' + U.escapeHtml(tx.category) + ' · ' + U.formatDate(tx.date) + '</div>' +
                  '</div>' +
                '</div>' +
                '<div class="activity-amount ' + (isInc ? 'text-success' : 'text-danger') + '">' +
                  (isInc ? '+' : '-') + U.formatCurrency(tx.amount) +
                '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>'
      : '<div class="empty-state"><p>No transactions recorded yet.</p><button type="button" class="btn btn-secondary btn-sm" id="dashEmptyAddTx">Add Transaction</button></div>';

    // Active Goals Overview
    const goalsPreview = activeGoals.slice(0, 4);
    const goalsHtml = goalsPreview.length > 0
      ? '<div class="mini-progress-list">' +
          goalsPreview.map(function (g) {
            const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100)) : 0;
            return (
              '<div>' +
                '<div class="mini-progress-head">' +
                  '<span class="name">' + U.escapeHtml(g.name) + '</span>' +
                  '<span class="val">' + U.formatCurrency(g.savedAmount) + ' / ' + U.formatCurrency(g.targetAmount) + ' (' + pct + '%)</span>' +
                '</div>' +
                '<div class="progress-track"><div class="progress-fill gold" style="width:' + pct + '%"></div></div>' +
              '</div>'
            );
          }).join('') +
        '</div>'
      : '<div class="empty-state"><p>' + (state.goals.length > 0 ? 'All your savings goals are complete!' : 'No active savings goals yet.') + '</p><button type="button" class="btn btn-secondary btn-sm" id="dashEmptyAddGoal">Create Goal</button></div>';

    // Budget Overview
    const budgetEntries = Object.keys(state.budgets.categories).map(function (cat) {
      const limit = Number(state.budgets.categories[cat]) || 0;
      const spent = Number(currentMonth.byCategory[cat]) || 0;
      const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      return { cat: cat, limit: limit, spent: spent, pct: pct };
    }).sort(function (a, b) { return b.pct - a.pct; }).slice(0, 4);

    const budgetsHtml = budgetEntries.length > 0
      ? '<div class="mini-progress-list">' +
          budgetEntries.map(function (b) {
            const fillClass = b.pct >= 100 ? 'danger' : (b.pct >= 80 ? 'warning' : '');
            const badge = b.pct >= 100
              ? '<span class="badge badge-danger">Exceeded</span>'
              : (b.pct >= 80 ? '<span class="badge badge-warning">Near limit</span>' : '');
            return (
              '<div>' +
                '<div class="mini-progress-head">' +
                  '<span class="name">' + U.escapeHtml(b.cat) + ' ' + badge + '</span>' +
                  '<span class="val">' + U.formatCurrency(b.spent) + ' / ' + U.formatCurrency(b.limit) + '</span>' +
                '</div>' +
                '<div class="progress-track"><div class="progress-fill ' + fillClass + '" style="width:' + Math.min(100, b.pct) + '%"></div></div>' +
              '</div>'
            );
          }).join('') +
        '</div>'
      : '<div class="empty-state"><p>No category budgets configured yet.</p><button type="button" class="btn btn-secondary btn-sm" id="dashEmptyAddBudget">Set Budgets</button></div>';

    const bottomGridHtml =
      '<div class="grid-2">' +
        '<div class="card">' +
          '<div class="card-header">' +
            '<div><h2 class="card-title">Recent Transactions</h2><p class="card-subtitle">Latest income and expense activity</p></div>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-goto="expenses">View all →</button>' +
          '</div>' +
          recentHtml +
        '</div>' +

        '<div style="display:flex; flex-direction:column; gap:18px;">' +
          '<div class="card">' +
            '<div class="card-header">' +
              '<div><h2 class="card-title">Active Savings Goals</h2><p class="card-subtitle">Track progress toward your milestones</p></div>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-goto="savings">Manage →</button>' +
            '</div>' +
            goalsHtml +
          '</div>' +

          '<div class="card">' +
            '<div class="card-header">' +
              '<div><h2 class="card-title">Budget Usage Overview</h2><p class="card-subtitle">' + U.formatMonthLabel(currentMonthKey, false) + ' category limits</p></div>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-goto="budget">Plan →</button>' +
            '</div>' +
            budgetsHtml +
          '</div>' +
        '</div>' +
      '</div>';

    container.innerHTML = welcomeHtml + quickActionsHtml + kpiHtml + chartsHtml + bottomGridHtml;

    // Bind events
    const loadDemoBtn = document.getElementById('dashLoadDemoBtn');
    if (loadDemoBtn) {
      loadDemoBtn.addEventListener('click', function () {
        Store.loadDemoData();
        window.WealthMore.showToast('Sample demo data loaded for exploration.', 'success');
      });
    }
    const firstTxBtn = document.getElementById('dashFirstTxBtn');
    if (firstTxBtn) firstTxBtn.addEventListener('click', function () { window.WealthMore.openTransactionModal({ type: 'income' }); });

    document.getElementById('qaAddIncome').addEventListener('click', function () { window.WealthMore.openTransactionModal({ type: 'income' }); });
    document.getElementById('qaAddExpense').addEventListener('click', function () { window.WealthMore.openTransactionModal({ type: 'expense' }); });
    document.getElementById('qaNewGoal').addEventListener('click', function () { window.WealthMore.openGoalModal(); });
    document.getElementById('qaSipCalc').addEventListener('click', function () { window.WealthMore.navigateTo('sip'); });
    document.getElementById('qaEmiCalc').addEventListener('click', function () { window.WealthMore.navigateTo('emi'); });

    container.querySelectorAll('[data-goto]').forEach(function (btn) {
      btn.addEventListener('click', function () { window.WealthMore.navigateTo(btn.getAttribute('data-goto')); });
    });

    const emptyAddTx = document.getElementById('dashEmptyAddTx');
    if (emptyAddTx) emptyAddTx.addEventListener('click', function () { window.WealthMore.openTransactionModal({ type: 'expense' }); });
    const emptyAddGoal = document.getElementById('dashEmptyAddGoal');
    if (emptyAddGoal) emptyAddGoal.addEventListener('click', function () { window.WealthMore.openGoalModal(); });
    const emptyAddBudget = document.getElementById('dashEmptyAddBudget');
    if (emptyAddBudget) emptyAddBudget.addEventListener('click', function () { window.WealthMore.navigateTo('budget'); });

    // Render charts
    renderCashflowChart(currentMonthKey);
    if (Object.keys(currentMonth.byCategory).length > 0) {
      renderCategoryChart(currentMonth.byCategory);
    } else {
      window.WealthMore.destroyChart('dashCategory');
    }
  }

  function renderCashflowChart(currentMonthKey) {
    const colors = window.WealthMore.getChartColors();
    const labels = [];
    const incomeSeries = [];
    const expenseSeries = [];

    for (let i = -5; i <= 0; i++) {
      const mk = U.shiftMonthKey(currentMonthKey, i);
      const summary = Store.getMonthSummary(mk);
      labels.push(U.formatMonthLabel(mk, true));
      incomeSeries.push(summary.income);
      expenseSeries.push(summary.expense);
    }

    window.WealthMore.renderChart('dashCashflow', 'dashCashflowChart', {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Income',
            data: incomeSeries,
            backgroundColor: colors.emerald,
            borderRadius: 5,
            maxBarThickness: 28
          },
          {
            label: 'Expenses',
            data: expenseSeries,
            backgroundColor: colors.gold,
            borderRadius: 5,
            maxBarThickness: 28
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: { color: colors.text, boxWidth: 11, boxHeight: 11, usePointStyle: true, pointStyle: 'rectRounded' }
          },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                return ctx.dataset.label + ': ' + U.formatCurrency(ctx.parsed.y);
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: colors.text }
          },
          y: {
            beginAtZero: true,
            grid: { color: colors.grid },
            ticks: {
              color: colors.text,
              callback: function (v) { return U.formatCompactCurrency(v); }
            }
          }
        }
      }
    });
  }

  function renderCategoryChart(byCategory) {
    const colors = window.WealthMore.getChartColors();
    const entries = Object.entries(byCategory).sort(function (a, b) { return b[1] - a[1]; });
    const labels = entries.map(function (e) { return e[0]; });
    const values = entries.map(function (e) { return e[1]; });
    const bgColors = labels.map(function (cat) { return U.getCategoryColor(cat); });

    window.WealthMore.renderChart('dashCategory', 'dashCategoryChart', {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [
          {
            data: values,
            backgroundColor: bgColors,
            borderColor: colors.surface,
            borderWidth: 2,
            hoverOffset: 5
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: colors.text, boxWidth: 10, boxHeight: 10, padding: 12, usePointStyle: true }
          },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                const total = ctx.dataset.data.reduce(function (s, n) { return s + n; }, 0);
                const pct = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : '0.0';
                return ctx.label + ': ' + U.formatCurrency(ctx.parsed) + ' (' + pct + '%)';
              }
            }
          }
        }
      }
    });
  }

  window.WealthMoreDashboard = { render: render };
})();
