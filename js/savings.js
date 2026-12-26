/* ==========================================================================
   WealthMore — Savings Goals Planner Module
   ========================================================================== */

(function () {
  'use strict';

  const Store = window.WealthMoreStore;
  const U = Store.utils;

  function computeGoalMetrics(goal) {
    const target = Math.max(0, Number(goal.targetAmount) || 0);
    const saved = Math.max(0, Number(goal.savedAmount) || 0);
    const remaining = Math.max(0, target - saved);
    const pct = target > 0 ? Math.min(100, (saved / target) * 100) : 0;
    const isCompleted = target > 0 && saved >= target;
    const daysLeft = U.daysFromToday(goal.targetDate);
    const monthsLeft = U.monthsRemaining(goal.targetDate);

    let monthlyRequired = 0;
    if (!isCompleted && remaining > 0) {
      monthlyRequired = monthsLeft > 0 ? remaining / monthsLeft : remaining;
    }

    return {
      target: target,
      saved: saved,
      remaining: remaining,
      pct: pct,
      isCompleted: isCompleted,
      daysLeft: daysLeft,
      monthsLeft: monthsLeft,
      monthlyRequired: monthlyRequired,
      isOverdue: !isCompleted && daysLeft < 0
    };
  }

  function renderGoalCard(goal) {
    const m = computeGoalMetrics(goal);
    const pctLabel = Math.round(m.pct);

    let statusBadge = '';
    if (m.isCompleted) {
      statusBadge = '<span class="badge badge-success">Completed</span>';
    } else if (m.isOverdue) {
      statusBadge = '<span class="badge badge-danger">Past Target Date</span>';
    } else if (m.daysLeft <= 30) {
      statusBadge = '<span class="badge badge-warning">' + Math.max(0, m.daysLeft) + ' days left</span>';
    } else {
      statusBadge = '<span class="badge badge-neutral">' + m.monthsLeft + ' mo left</span>';
    }

    const monthlyInfo = m.isCompleted
      ? '<span class="text-success"><strong>Target reached!</strong></span>'
      : 'Need <strong>' + U.formatCurrency(Math.ceil(m.monthlyRequired)) + '/mo</strong>' + (m.isOverdue ? ' (overdue)' : '');

    return (
      '<article class="goal-card ' + (m.isCompleted ? 'completed' : '') + '">' +
        '<div class="goal-header">' +
          '<div>' +
            '<h3 class="goal-name">' + U.escapeHtml(goal.name) + '</h3>' +
            '<div class="goal-date">Target date: ' + U.formatDate(goal.targetDate) + '</div>' +
          '</div>' +
          statusBadge +
        '</div>' +

        '<div class="goal-amounts">' +
          '<span class="goal-saved">' + U.formatCurrency(m.saved) + '</span>' +
          '<span class="goal-target">of ' + U.formatCurrency(m.target) + ' (' + pctLabel + '%)</span>' +
        '</div>' +

        '<div class="progress-track lg">' +
          '<div class="progress-fill ' + (m.isCompleted ? 'complete' : 'gold') + '" style="width:' + m.pct.toFixed(1) + '%"></div>' +
        '</div>' +

        '<div class="goal-stats">' +
          '<span>Remaining: <strong>' + U.formatCurrency(m.remaining) + '</strong></span>' +
          '<span>' + monthlyInfo + '</span>' +
        '</div>' +

        '<div class="goal-footer">' +
          (!m.isCompleted
            ? '<button type="button" class="btn btn-emerald btn-sm" data-goal-add="' + U.escapeHtml(goal.id) + '">+ Add Money</button>'
            : '<span class="badge badge-gold">Goal Achieved</span>') +
          '<div class="row-actions">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-goal-edit="' + U.escapeHtml(goal.id) + '">Edit</button>' +
            '<button type="button" class="btn btn-ghost btn-sm text-danger" data-goal-delete="' + U.escapeHtml(goal.id) + '">Delete</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function render() {
    const container = document.getElementById('view-savings');
    if (!container) return;

    const goals = Store.getState().goals;
    const activeGoals = [];
    const completedGoals = [];
    let totalSaved = 0;
    let totalTarget = 0;
    let totalMonthlyRequired = 0;

    goals.forEach(function (g) {
      const m = computeGoalMetrics(g);
      totalSaved += m.saved;
      totalTarget += m.target;
      if (m.isCompleted) {
        completedGoals.push(g);
      } else {
        activeGoals.push(g);
        totalMonthlyRequired += m.monthlyRequired;
      }
    });

    const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

    const summaryHtml =
      '<div class="grid-kpi-4">' +
        '<div class="kpi-card hero">' +
          '<span class="kpi-label">Total Saved</span>' +
          '<div class="kpi-value">' + U.formatCurrency(totalSaved) + '</div>' +
          '<div class="kpi-meta">' + overallPct + '% of ' + U.formatCurrency(totalTarget) + '</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<span class="kpi-label">Active Goals</span>' +
          '<div class="kpi-value">' + activeGoals.length + '</div>' +
          '<div class="kpi-meta">In progress</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<span class="kpi-label">Completed Goals</span>' +
          '<div class="kpi-value text-success">' + completedGoals.length + '</div>' +
          '<div class="kpi-meta">Milestones achieved</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<span class="kpi-label">Monthly Savings Needed</span>' +
          '<div class="kpi-value">' + U.formatCurrency(Math.ceil(totalMonthlyRequired)) + '</div>' +
          '<div class="kpi-meta">Combined across active goals</div>' +
        '</div>' +
      '</div>';

    const headerHtml =
      '<div class="section-header">' +
        '<div>' +
          '<h2 class="section-heading">Your Savings Roadmap</h2>' +
          '<p class="section-desc">Track contributions, monitor progress, and calculate the monthly pace required for each goal.</p>' +
        '</div>' +
        '<button type="button" class="btn btn-primary" id="savingsNewGoalBtn">+ Create New Goal</button>' +
      '</div>';

    let bodyHtml = '';
    if (goals.length === 0) {
      bodyHtml =
        '<div class="card">' +
          '<div class="empty-state">' +
            '<div class="empty-state-icon"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg></div>' +
            '<h3>No savings goals yet</h3>' +
            '<p>Create goals like Emergency Fund, Buy a Laptop, Vacation, or House Deposit and stay on track.</p>' +
            '<div class="chip-row" style="justify-content:center; margin-bottom:16px;">' +
              ['Emergency Fund', 'Buy a Laptop', 'Vacation', 'Higher Education', 'New Phone', 'House Deposit'].map(function (preset) {
                return '<button type="button" class="chip-btn" data-empty-preset="' + preset + '">+ ' + preset + '</button>';
              }).join('') +
            '</div>' +
            '<button type="button" class="btn btn-primary" id="savingsEmptyCreateBtn">Create Your First Goal</button>' +
          '</div>' +
        '</div>';
    } else {
      bodyHtml +=
        '<div class="mb-20">' +
          '<div class="flex-between mb-12"><h3 style="font-size:1rem;">Active Goals (' + activeGoals.length + ')</h3></div>' +
          (activeGoals.length > 0
            ? '<div class="goals-grid">' + activeGoals.map(renderGoalCard).join('') + '</div>'
            : '<div class="card"><div class="empty-state" style="padding:24px;"><p style="margin:0;">Every current goal is completed! Ready to set your next milestone?</p></div></div>') +
        '</div>';

      if (completedGoals.length > 0) {
        bodyHtml +=
          '<div>' +
            '<div class="flex-between mb-12"><h3 style="font-size:1rem;">Completed Goals (' + completedGoals.length + ')</h3></div>' +
            '<div class="goals-grid">' + completedGoals.map(renderGoalCard).join('') + '</div>' +
          '</div>';
      }
    }

    container.innerHTML = summaryHtml + headerHtml + bodyHtml;

    // Bind events
    document.getElementById('savingsNewGoalBtn').addEventListener('click', function () {
      window.WealthMore.openGoalModal();
    });
    const emptyBtn = document.getElementById('savingsEmptyCreateBtn');
    if (emptyBtn) emptyBtn.addEventListener('click', function () { window.WealthMore.openGoalModal(); });

    container.querySelectorAll('[data-empty-preset]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        window.WealthMore.openGoalModal();
        document.getElementById('goalName').value = chip.getAttribute('data-empty-preset');
      });
    });

    container.querySelectorAll('[data-goal-add]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const g = Store.getState().goals.find(function (x) { return x.id === btn.getAttribute('data-goal-add'); });
        window.WealthMore.openContributeModal(g);
      });
    });

    container.querySelectorAll('[data-goal-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const g = Store.getState().goals.find(function (x) { return x.id === btn.getAttribute('data-goal-edit'); });
        window.WealthMore.openGoalModal(g);
      });
    });

    container.querySelectorAll('[data-goal-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-goal-delete');
        const g = Store.getState().goals.find(function (x) { return x.id === id; });
        if (!g) return;
        window.WealthMore.showConfirm({
          title: 'Delete Savings Goal?',
          message: 'Remove "' + g.name + '" (' + U.formatCurrency(g.savedAmount) + ' saved) from your goals list?',
          confirmLabel: 'Delete Goal',
          confirmClass: 'btn-danger',
          onConfirm: function () {
            Store.deleteGoal(id);
            window.WealthMore.showToast('Savings goal deleted.', 'info');
          }
        });
      });
    });
  }

  window.WealthMoreSavings = {
    render: render,
    computeGoalMetrics: computeGoalMetrics
  };
})();
