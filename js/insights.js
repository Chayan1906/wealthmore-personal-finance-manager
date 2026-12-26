/* ==========================================================================
   WealthMore — Financial Insights Module
   Strictly factual, rule-based observations calculated from actual user data.
   No artificial intelligence claims or unsupported financial predictions.
   ========================================================================== */

(function () {
  'use strict';

  const Store = window.WealthMoreStore;
  const U = Store.utils;

  function render() {
    const container = document.getElementById('view-insights');
    if (!container) return;

    const state = Store.getState();
    const currentKey = U.getMonthKey();
    const prevKey = U.shiftMonthKey(currentKey, -1);
    const curr = Store.getMonthSummary(currentKey);
    const prev = Store.getMonthSummary(prevKey);

    const hasEnoughData = state.transactions.length > 0;

    if (!hasEnoughData) {
      container.innerHTML =
        '<div class="card">' +
          '<div class="empty-state" style="padding:52px 24px;">' +
            '<div class="empty-state-icon">' +
              '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26A7 7 0 0 0 12 2z"/></svg>' +
            '</div>' +
            '<h3>Not enough data for insights yet</h3>' +
            '<p>Add a few income and expense transactions so WealthMore can calculate your spending patterns, monthly comparisons, and savings pace.</p>' +
            '<div class="flex-gap" style="justify-content:center;">' +
              '<button type="button" class="btn btn-primary" id="insAddTxBtn">Add Transactions</button>' +
              '<button type="button" class="btn btn-outline" id="insLoadDemoBtn">Explore with Demo Data</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      document.getElementById('insAddTxBtn').addEventListener('click', function () {
        window.WealthMore.openTransactionModal({ type: 'expense' });
      });
      document.getElementById('insLoadDemoBtn').addEventListener('click', function () {
        Store.loadDemoData();
        window.WealthMore.showToast('Sample demo data loaded.', 'success');
      });
      return;
    }

    // 1. Highest Spending Category (current month, fallback all-time)
    const expEntries = Object.entries(curr.byCategory).sort(function (a, b) { return b[1] - a[1]; });
    const topCategory = expEntries.length > 0 ? expEntries[0] : null;
    const topShare = topCategory && curr.expense > 0 ? ((topCategory[1] / curr.expense) * 100).toFixed(1) : '0.0';

    // 2. Total Savings This Month & Savings Rate
    const savingsRate = curr.income > 0 ? ((curr.net / curr.income) * 100) : null;

    // 3. Spending comparison with previous month
    const spendDiff = curr.expense - prev.expense;
    const spendDiffPct = prev.expense > 0 ? ((spendDiff / prev.expense) * 100) : null;

    // 4. Budget alerts
    const exceededCats = [];
    const warningCats = [];
    Object.keys(state.budgets.categories).forEach(function (cat) {
      const limit = Number(state.budgets.categories[cat]) || 0;
      const spent = Number(curr.byCategory[cat]) || 0;
      if (limit <= 0) return;
      const pct = (spent / limit) * 100;
      if (pct >= 100) exceededCats.push({ cat: cat, over: spent - limit, pct: Math.round(pct) });
      else if (pct >= 80) warningCats.push({ cat: cat, pct: Math.round(pct) });
    });

    // 5. Monthly savings required for active goals
    const activeGoals = state.goals.filter(function (g) { return Number(g.savedAmount) < Number(g.targetAmount); });
    const requiredMonthly = activeGoals.reduce(function (sum, g) {
      const m = window.WealthMoreSavings ? window.WealthMoreSavings.computeGoalMetrics(g) : null;
      return sum + (m ? m.monthlyRequired : 0);
    }, 0);

    // Build factual insight cards
    const cards = [];

    cards.push({
      tone: curr.net >= 0 ? '' : 'danger',
      kicker: 'Monthly Net Cashflow',
      headline: U.formatCurrency(curr.net, { showPlus: true }) + ' saved in ' + U.formatMonthLabel(currentKey, true),
      body: curr.income > 0
        ? 'You earned ' + U.formatCurrency(curr.income) + ' and spent ' + U.formatCurrency(curr.expense) +
          ' this month, resulting in a ' + savingsRate.toFixed(1) + '% net savings rate.'
        : 'You recorded ' + U.formatCurrency(curr.expense) + ' in expenses and no income yet for ' + U.formatMonthLabel(currentKey, false) + '.'
    });

    if (topCategory) {
      cards.push({
        tone: 'gold',
        kicker: 'Highest Spending Category',
        headline: topCategory[0] + ' (' + U.formatCurrency(topCategory[1]) + ')',
        body: topCategory[0] + ' accounts for ' + topShare + '% of your total expenses in ' + U.formatMonthLabel(currentKey, false) +
          (expEntries.length > 1 ? ', followed by ' + expEntries[1][0] + ' at ' + U.formatCurrency(expEntries[1][1]) + '.' : '.')
      });
    } else {
      cards.push({
        tone: 'neutral',
        kicker: 'Highest Spending Category',
        headline: 'No expenses logged this month',
        body: 'Once you add expenses for ' + U.formatMonthLabel(currentKey, false) + ', your largest spending category will appear here.'
      });
    }

    if (prev.expense > 0) {
      const dir = spendDiff > 0 ? 'higher' : (spendDiff < 0 ? 'lower' : 'unchanged');
      cards.push({
        tone: spendDiff > 0 ? 'warning' : '',
        kicker: 'Month-over-Month Spending',
        headline: spendDiff === 0
          ? 'Same spending as ' + U.formatMonthLabel(prevKey, true)
          : U.formatCurrency(Math.abs(spendDiff)) + ' ' + dir + ' than ' + U.formatMonthLabel(prevKey, true),
        body: 'Current month expenses total ' + U.formatCurrency(curr.expense) + ' versus ' + U.formatCurrency(prev.expense) +
          ' last month (' + (spendDiffPct >= 0 ? '+' : '') + spendDiffPct.toFixed(1) + '%).'
      });
    } else {
      cards.push({
        tone: 'neutral',
        kicker: 'Month-over-Month Spending',
        headline: 'No expenses recorded last month',
        body: 'Once transactions span at least two consecutive months, this card compares your spending delta automatically.'
      });
    }

    if (exceededCats.length > 0 || warningCats.length > 0) {
      const parts = [];
      if (exceededCats.length > 0) {
        parts.push('Exceeded: ' + exceededCats.map(function (c) { return c.cat + ' (+' + U.formatCurrency(c.over) + ')'; }).join(', '));
      }
      if (warningCats.length > 0) {
        parts.push('Near limit (≥80%): ' + warningCats.map(function (c) { return c.cat + ' (' + c.pct + '%)'; }).join(', '));
      }
      cards.push({
        tone: exceededCats.length > 0 ? 'danger' : 'warning',
        kicker: 'Budget Status Check',
        headline: exceededCats.length > 0
          ? exceededCats.length + ' budget' + (exceededCats.length === 1 ? '' : 's') + ' exceeded'
          : warningCats.length + ' budget' + (warningCats.length === 1 ? '' : 's') + ' approaching limit',
        body: parts.join('. ') + '.'
      });
    } else if (Object.keys(state.budgets.categories).length > 0) {
      cards.push({
        tone: '',
        kicker: 'Budget Status Check',
        headline: 'All category budgets are under 80%',
        body: 'None of your ' + Object.keys(state.budgets.categories).length + ' tracked categories have crossed the 80% warning threshold this month.'
      });
    } else {
      cards.push({
        tone: 'neutral',
        kicker: 'Budget Status Check',
        headline: 'No category budgets configured',
        body: 'Set category spending limits in the Budget Planner to monitor overages and 80% threshold warnings here.'
      });
    }

    cards.push({
      tone: requiredMonthly > 0 && curr.net < requiredMonthly ? 'warning' : 'gold',
      kicker: 'Savings Goal Pace',
      headline: activeGoals.length > 0
        ? U.formatCurrency(Math.ceil(requiredMonthly)) + ' / month required'
        : 'No active savings goals',
      body: activeGoals.length > 0
        ? 'Based on your target dates across ' + activeGoals.length + ' active goal' + (activeGoals.length === 1 ? '' : 's') +
          '. Compared to this month’s net surplus of ' + U.formatCurrency(curr.net) + ', ' +
          (curr.net >= requiredMonthly
            ? 'your current surplus covers your required monthly contribution.'
            : 'there is a shortfall of ' + U.formatCurrency(Math.ceil(requiredMonthly - curr.net)) + ' this month.')
        : 'Add a savings goal with a target date to calculate the monthly savings pace needed.'
    });

    cards.push({
      tone: 'neutral',
      kicker: 'Total Recorded Activity',
      headline: state.transactions.length + ' total transactions',
      body: 'Every figure on this page is computed deterministically from your LocalStorage records — no projections, speculation, or external AI processing.'
    });

    const insightCardsHtml =
      '<div class="insights-grid">' +
        cards.map(function (c) {
          return (
            '<div class="insight-card ' + c.tone + '">' +
              '<span class="insight-kicker">' + U.escapeHtml(c.kicker) + '</span>' +
              '<h3 class="insight-headline">' + U.escapeHtml(c.headline) + '</h3>' +
              '<p class="insight-body">' + U.escapeHtml(c.body) + '</p>' +
            '</div>'
          );
        }).join('') +
      '</div>';

    const chartsHtml =
      '<div class="grid-2">' +
        '<div class="card">' +
          '<div class="card-header"><div><h3 class="card-title">This Month vs. Last Month</h3><p class="card-subtitle">Income, expenses, and net savings comparison</p></div></div>' +
          '<div class="chart-wrap"><canvas id="insCompareChart" aria-label="Monthly comparison bar chart"></canvas></div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-header"><div><h3 class="card-title">Category Comparison</h3><p class="card-subtitle">' + U.formatMonthLabel(prevKey, true) + ' vs. ' + U.formatMonthLabel(currentKey, true) + ' spending by category</p></div></div>' +
          '<div class="chart-wrap"><canvas id="insCategoryCompareChart" aria-label="Category spending comparison chart"></canvas></div>' +
        '</div>' +
      '</div>';

    const noticeHtml =
      '<div class="disclaimer-box">' +
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex-shrink:0; margin-top:2px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>' +
        '<span>These observations are simple arithmetic summaries based solely on the transactions, budgets, and goals you entered in WealthMore. They do not constitute financial advice.</span>' +
      '</div>';

    container.innerHTML = insightCardsHtml + chartsHtml + noticeHtml;

    // Render charts
    const colors = window.WealthMore.getChartColors();

    window.WealthMore.renderChart('insCompare', 'insCompareChart', {
      type: 'bar',
      data: {
        labels: ['Income', 'Expenses', 'Net Savings'],
        datasets: [
          {
            label: U.formatMonthLabel(prevKey, true),
            data: [prev.income, prev.expense, prev.net],
            backgroundColor: colors.mint,
            borderRadius: 5,
            maxBarThickness: 38
          },
          {
            label: U.formatMonthLabel(currentKey, true),
            data: [curr.income, curr.expense, curr.net],
            backgroundColor: colors.forest,
            borderRadius: 5,
            maxBarThickness: 38
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: colors.text, boxWidth: 11, usePointStyle: true } },
          tooltip: {
            callbacks: {
              label: function (ctx) { return ctx.dataset.label + ': ' + U.formatCurrency(ctx.parsed.y); }
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: colors.text } },
          y: {
            grid: { color: colors.grid },
            ticks: { color: colors.text, callback: function (v) { return U.formatCompactCurrency(v); } }
          }
        }
      }
    });

    // Top 6 categories across current & previous month
    const allCats = new Set(Object.keys(curr.byCategory).concat(Object.keys(prev.byCategory)));
    const catList = Array.from(allCats).map(function (c) {
      return { cat: c, curr: curr.byCategory[c] || 0, prev: prev.byCategory[c] || 0 };
    }).sort(function (a, b) {
      return (b.curr + b.prev) - (a.curr + a.prev);
    }).slice(0, 6);

    window.WealthMore.renderChart('insCategoryCompare', 'insCategoryCompareChart', {
      type: 'bar',
      data: {
        labels: catList.map(function (c) { return c.cat; }),
        datasets: [
          {
            label: U.formatMonthLabel(prevKey, true),
            data: catList.map(function (c) { return c.prev; }),
            backgroundColor: colors.gold,
            borderRadius: 4
          },
          {
            label: U.formatMonthLabel(currentKey, true),
            data: catList.map(function (c) { return c.curr; }),
            backgroundColor: colors.emerald,
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: colors.text, boxWidth: 11, usePointStyle: true } },
          tooltip: {
            callbacks: {
              label: function (ctx) { return ctx.dataset.label + ': ' + U.formatCurrency(ctx.parsed.y); }
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: colors.text } },
          y: {
            beginAtZero: true,
            grid: { color: colors.grid },
            ticks: { color: colors.text, callback: function (v) { return U.formatCompactCurrency(v); } }
          }
        }
      }
    });
  }

  window.WealthMoreInsights = { render: render };
})();
