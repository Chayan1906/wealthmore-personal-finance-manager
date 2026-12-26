/* ==========================================================================
   WealthMore — Monthly Budget Planner Module
   Automatically updates whenever expenses are added, edited, or deleted.
   Warns at >= 80% utilization and flags exceeded budgets at >= 100%.
   ========================================================================== */

(function () {
  'use strict';

  const Store = window.WealthMoreStore;
  const U = Store.utils;

  let selectedMonth = U.getMonthKey();

  function render() {
    const container = document.getElementById('view-budget');
    if (!container) return;

    const state = Store.getState();
    const monthSummary = Store.getMonthSummary(selectedMonth);
    const categories = state.budgets.categories;
    const catKeys = Object.keys(categories).sort();

    const totalAllocated = catKeys.reduce(function (s, k) { return s + (Number(categories[k]) || 0); }, 0);
    const overallLimit = state.budgets.monthlyLimit > 0 ? state.budgets.monthlyLimit : 0;
    const effectiveLimit = overallLimit > 0 ? overallLimit : totalAllocated;
    const overallSpent = monthSummary.expense;
    const overallRemaining = effectiveLimit - overallSpent;
    const overallPct = effectiveLimit > 0 ? Math.round((overallSpent / effectiveLimit) * 100) : 0;
    const overallFillClass = overallPct >= 100 ? 'danger' : (overallPct >= 80 ? 'warning' : '');

    // Warnings summary
    let warningCount = 0;
    let exceededCount = 0;
    const rows = catKeys.map(function (cat) {
      const limit = Number(categories[cat]) || 0;
      const spent = Number(monthSummary.byCategory[cat]) || 0;
      const remaining = limit - spent;
      const pct = limit > 0 ? (spent / limit) * 100 : 0;
      if (pct >= 100) exceededCount++;
      else if (pct >= 80) warningCount++;
      return { cat: cat, limit: limit, spent: spent, remaining: remaining, pct: pct };
    }).sort(function (a, b) { return b.pct - a.pct; });

    const headerHtml =
      '<div class="section-header">' +
        '<div>' +
          '<h2 class="section-heading">Monthly Budgets · ' + U.formatMonthLabel(selectedMonth, false) + '</h2>' +
          '<p class="section-desc">Set an overall monthly ceiling and category limits. Alerts trigger at 80% and 100% usage.</p>' +
        '</div>' +
        '<div class="flex-gap">' +
          '<input type="month" id="budgetMonthPicker" class="form-control" style="width:170px;" value="' + selectedMonth + '" aria-label="Select budget month">' +
          '<button type="button" class="btn btn-primary" id="budgetAddCategoryBtn">+ Category Budget</button>' +
        '</div>' +
      '</div>';

    const overallCard =
      '<div class="grid-kpi-4">' +
        '<div class="kpi-card hero">' +
          '<span class="kpi-label">Monthly Spending Limit</span>' +
          '<div class="kpi-value">' + (effectiveLimit > 0 ? U.formatCurrency(effectiveLimit) : 'Not set') + '</div>' +
          '<div class="kpi-meta">' + (overallLimit > 0 ? 'Overall limit set' : (totalAllocated > 0 ? 'Sum of category budgets' : 'Set a limit below')) + '</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<span class="kpi-label">Spent in ' + U.formatMonthLabel(selectedMonth, true) + '</span>' +
          '<div class="kpi-value ' + (overallPct >= 100 ? 'text-danger' : '') + '">' + U.formatCurrency(overallSpent) + '</div>' +
          '<div class="kpi-meta">' + (effectiveLimit > 0 ? overallPct + '% of monthly limit' : 'No limit set yet') + '</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<span class="kpi-label">Remaining Budget</span>' +
          '<div class="kpi-value ' + (overallRemaining < 0 ? 'text-danger' : 'text-success') + '">' + (effectiveLimit > 0 ? U.formatCurrency(overallRemaining) : '—') + '</div>' +
          '<div class="kpi-meta">' + (effectiveLimit > 0 ? (overallRemaining >= 0 ? 'Available to spend' : 'Over monthly limit') : 'Set limit to track remaining') + '</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<span class="kpi-label">Budget Alerts</span>' +
          '<div class="kpi-value ' + (exceededCount > 0 ? 'text-danger' : (warningCount > 0 ? 'text-warning' : 'text-success')) + '">' + (exceededCount + warningCount) + '</div>' +
          '<div class="kpi-meta">' + exceededCount + ' exceeded · ' + warningCount + ' near limit (≥80%)</div>' +
        '</div>' +
      '</div>';

    const monthlyLimitEditor =
      '<div class="card mb-20">' +
        '<div class="flex-between">' +
          '<div style="flex:1; min-width:240px;">' +
            '<h3 class="card-title">Overall Monthly Spending Limit</h3>' +
            '<p class="card-subtitle">Track total monthly expenses across all categories against one cap.</p>' +
          '</div>' +
          '<form id="overallLimitForm" class="flex-gap">' +
            '<div class="input-with-unit" style="width:190px;">' +
              '<span class="input-unit-prefix">' + U.escapeHtml(U.getCurrencySymbol()) + '</span>' +
              '<input type="number" id="overallLimitInput" class="form-control has-prefix" min="0" step="500" placeholder="e.g., 50000" value="' + (overallLimit > 0 ? overallLimit : '') + '">' +
            '</div>' +
            '<button type="submit" class="btn btn-secondary btn-sm">Save Limit</button>' +
          '</form>' +
        '</div>' +
        (effectiveLimit > 0
          ? '<div class="mt-16">' +
              '<div class="mini-progress-head">' +
                '<span class="name">' + U.formatCurrency(overallSpent) + ' spent of ' + U.formatCurrency(effectiveLimit) + '</span>' +
                '<span class="val">' + overallPct + '%' + (overallPct >= 100 ? ' · Limit Exceeded' : (overallPct >= 80 ? ' · Approaching Limit' : '')) + '</span>' +
              '</div>' +
              '<div class="progress-track lg"><div class="progress-fill ' + overallFillClass + '" style="width:' + Math.min(100, overallPct) + '%"></div></div>' +
            '</div>'
          : '') +
      '</div>';

    const listHtml = rows.length > 0
      ? '<div class="budget-list">' +
          rows.map(function (r) {
            const pctRounded = Math.round(r.pct);
            const status = r.pct >= 100 ? 'danger' : (r.pct >= 80 ? 'warning' : 'healthy');
            let badgeHtml = '<span class="badge badge-success">On Track</span>';
            if (status === 'danger') {
              badgeHtml = '<span class="badge badge-danger">Exceeded by ' + U.formatCurrency(Math.abs(r.remaining)) + '</span>';
            } else if (status === 'warning') {
              badgeHtml = '<span class="badge badge-warning">Warning · ' + pctRounded + '% Used</span>';
            }

            return (
              '<div class="budget-item status-' + status + '">' +
                '<div class="budget-item-top">' +
                  '<div class="budget-cat-name">' +
                    '<span>' + U.escapeHtml(r.cat) + '</span>' +
                    badgeHtml +
                  '</div>' +
                  '<div class="flex-gap">' +
                    '<span class="budget-numbers"><strong>' + U.formatCurrency(r.spent) + '</strong> / ' + U.formatCurrency(r.limit) + '</span>' +
                    '<div class="row-actions">' +
                      '<button type="button" class="btn-icon" title="Edit budget" aria-label="Edit ' + U.escapeHtml(r.cat) + ' budget" data-budget-edit="' + U.escapeHtml(r.cat) + '">' +
                        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>' +
                      '</button>' +
                      '<button type="button" class="btn-icon danger" title="Delete budget" aria-label="Delete ' + U.escapeHtml(r.cat) + ' budget" data-budget-delete="' + U.escapeHtml(r.cat) + '">' +
                        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>' +
                      '</button>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
                '<div class="progress-track"><div class="progress-fill ' + (status === 'danger' ? 'danger' : (status === 'warning' ? 'warning' : '')) + '" style="width:' + Math.min(100, r.pct).toFixed(1) + '%"></div></div>' +
                '<div class="flex-between" style="font-size:0.78rem; color:var(--text-muted);">' +
                  '<span>' + pctRounded + '% of budget used</span>' +
                  '<span>' + (r.remaining >= 0 ? U.formatCurrency(r.remaining) + ' remaining' : 'Over budget by ' + U.formatCurrency(Math.abs(r.remaining))) + '</span>' +
                '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>'
      : '<div class="empty-state"><h3>No category budgets set</h3><p>Create limits for categories like Food, Rent, Shopping, or Travel to get automatic 80% and 100% alerts.</p><button type="button" class="btn btn-primary btn-sm" id="budgetEmptyAddBtn">+ Add First Category Budget</button></div>';

    const mainGrid =
      '<div class="grid-asymmetric">' +
        '<div class="card">' +
          '<div class="card-header"><div><h3 class="card-title">Category Budgets</h3><p class="card-subtitle">Live spending synced from Expense Tracker</p></div></div>' +
          listHtml +
        '</div>' +
        '<div class="card">' +
          '<div class="card-header"><div><h3 class="card-title">Budget vs. Actual</h3><p class="card-subtitle">' + U.formatMonthLabel(selectedMonth, false) + ' comparison</p></div></div>' +
          (rows.length > 0
            ? '<div class="chart-wrap lg"><canvas id="budgetCompareChart" aria-label="Budget versus actual spending chart"></canvas></div>'
            : '<div class="empty-state" style="padding:48px 16px;"><p style="margin:0;">Add category budgets to compare planned limits vs. actual spending.</p></div>') +
        '</div>' +
      '</div>';

    container.innerHTML = headerHtml + overallCard + monthlyLimitEditor + mainGrid;

    // Bind events
    document.getElementById('budgetMonthPicker').addEventListener('change', function (e) {
      if (e.target.value) {
        selectedMonth = e.target.value;
        render();
      }
    });

    document.getElementById('budgetAddCategoryBtn').addEventListener('click', function () {
      window.WealthMore.openBudgetModal();
    });

    const emptyAdd = document.getElementById('budgetEmptyAddBtn');
    if (emptyAdd) emptyAdd.addEventListener('click', function () { window.WealthMore.openBudgetModal(); });

    document.getElementById('overallLimitForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const val = Number(document.getElementById('overallLimitInput').value || 0);
      if (!Number.isFinite(val) || val < 0) {
        window.WealthMore.showToast('Please enter a valid non-negative spending limit.', 'error');
        return;
      }
      Store.setMonthlyBudgetLimit(val);
      window.WealthMore.showToast(val > 0 ? 'Overall monthly budget saved.' : 'Overall monthly limit cleared.', 'success');
    });

    container.querySelectorAll('[data-budget-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.WealthMore.openBudgetModal(btn.getAttribute('data-budget-edit'));
      });
    });

    container.querySelectorAll('[data-budget-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const cat = btn.getAttribute('data-budget-delete');
        window.WealthMore.showConfirm({
          title: 'Delete Category Budget?',
          message: 'Remove the monthly budget limit for "' + cat + '"?',
          confirmLabel: 'Delete Budget',
          confirmClass: 'btn-danger',
          onConfirm: function () {
            Store.deleteCategoryBudget(cat);
            window.WealthMore.showToast(cat + ' budget removed.', 'info');
          }
        });
      });
    });

    if (rows.length > 0) {
      renderBudgetChart(rows);
    } else {
      window.WealthMore.destroyChart('budgetCompare');
    }
  }

  function renderBudgetChart(rows) {
    const colors = window.WealthMore.getChartColors();
    window.WealthMore.renderChart('budgetCompare', 'budgetCompareChart', {
      type: 'bar',
      data: {
        labels: rows.map(function (r) { return r.cat; }),
        datasets: [
          {
            label: 'Budget Limit',
            data: rows.map(function (r) { return r.limit; }),
            backgroundColor: colors.mint,
            borderRadius: 4
          },
          {
            label: 'Actual Spent',
            data: rows.map(function (r) { return r.spent; }),
            backgroundColor: rows.map(function (r) {
              return r.pct >= 100 ? colors.danger : (r.pct >= 80 ? colors.warning : colors.emerald);
            }),
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: colors.text, boxWidth: 11, usePointStyle: true }
          },
          tooltip: {
            callbacks: {
              label: function (ctx) { return ctx.dataset.label + ': ' + U.formatCurrency(ctx.parsed.y); }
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

  window.WealthMoreBudget = { render: render };
})();
