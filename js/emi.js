/* ==========================================================================
   WealthMore — EMI (Equated Monthly Installment) Calculator
   Formula: EMI = P * R * (1 + R)^N / ((1 + R)^N - 1)
   Handles zero interest rate accurately: EMI = P / N
   ========================================================================== */

(function () {
  'use strict';

  const Store = window.WealthMoreStore;
  const U = Store.utils;

  const DEFAULTS = {
    principal: 1000000,
    rate: 8.5,
    tenureValue: 10,
    tenureUnit: 'years' // 'years' | 'months'
  };

  let values = { ...DEFAULTS };
  let scheduleMode = 'yearly'; // 'yearly' | 'monthly'

  function calculateEMI(principal, annualRatePercent, totalMonths) {
    const P = Number(principal);
    const annualRate = Number(annualRatePercent);
    const N = Math.round(Number(totalMonths));
    const R = (annualRate / 100) / 12;

    let emi = 0;
    if (R === 0) {
      emi = P / N;
    } else {
      const factor = Math.pow(1 + R, N);
      emi = (P * R * factor) / (factor - 1);
    }

    const monthlySchedule = [];
    const yearlySchedule = [];
    let balance = P;
    let totalInterest = 0;

    let yearInterest = 0;
    let yearPrincipal = 0;
    let yearPayment = 0;

    for (let month = 1; month <= N; month++) {
      const interestPaid = R === 0 ? 0 : balance * R;
      let principalPaid = emi - interestPaid;
      let payment = emi;

      // Reconcile rounding remainder on the final payment so closing balance is cleanly 0
      if (month === N || principalPaid > balance) {
        principalPaid = balance;
        payment = principalPaid + interestPaid;
        balance = 0;
      } else {
        balance = Math.max(0, balance - principalPaid);
      }

      totalInterest += interestPaid;
      yearInterest += interestPaid;
      yearPrincipal += principalPaid;
      yearPayment += payment;

      monthlySchedule.push({
        month: month,
        payment: payment,
        principal: principalPaid,
        interest: interestPaid,
        balance: balance
      });

      if (month % 12 === 0 || month === N) {
        yearlySchedule.push({
          year: Math.ceil(month / 12),
          payment: yearPayment,
          principal: yearPrincipal,
          interest: yearInterest,
          balance: balance
        });
        yearInterest = 0;
        yearPrincipal = 0;
        yearPayment = 0;
      }
    }

    const totalRepayment = P + totalInterest;

    return {
      principal: P,
      annualRate: annualRate,
      months: N,
      emi: emi,
      totalInterest: totalInterest,
      totalRepayment: totalRepayment,
      monthlySchedule: monthlySchedule,
      yearlySchedule: yearlySchedule
    };
  }

  function render() {
    const container = document.getElementById('view-emi');
    if (!container) return;

    const sym = U.getCurrencySymbol();
    const isYears = values.tenureUnit === 'years';

    container.innerHTML =
      '<div class="grid-calc">' +
        '<div class="card">' +
          '<div class="card-header">' +
            '<div><h2 class="card-title">Loan Details</h2><p class="card-subtitle">Enter loan amount, rate, and tenure</p></div>' +
            '<button type="button" class="btn btn-outline btn-sm" id="emiResetBtn">Reset</button>' +
          '</div>' +

          '<div class="form-group">' +
            '<label for="emiPrincipalInput">Loan Amount</label>' +
            '<div class="input-with-unit">' +
              '<span class="input-unit-prefix">' + U.escapeHtml(sym) + '</span>' +
              '<input type="number" id="emiPrincipalInput" class="form-control has-prefix" min="1000" max="500000000" step="10000" value="' + values.principal + '">' +
            '</div>' +
            '<input type="range" id="emiPrincipalSlider" class="range-slider" min="50000" max="10000000" step="50000" value="' + Math.min(10000000, Math.max(50000, values.principal)) + '">' +
            '<div class="range-bounds"><span>' + sym + '50K</span><span>' + sym + '1Cr</span></div>' +
          '</div>' +

          '<div class="form-group">' +
            '<label for="emiRateInput">Annual Interest Rate</label>' +
            '<div class="input-with-unit">' +
              '<input type="number" id="emiRateInput" class="form-control has-suffix" min="0" max="40" step="0.05" value="' + values.rate + '">' +
              '<span class="input-unit-suffix">%</span>' +
            '</div>' +
            '<input type="range" id="emiRateSlider" class="range-slider" min="0" max="24" step="0.25" value="' + Math.min(24, Math.max(0, values.rate)) + '">' +
            '<div class="range-bounds"><span>0%</span><span>24%</span></div>' +
          '</div>' +

          '<div class="form-group">' +
            '<div class="input-header">' +
              '<label for="emiTenureInput">Loan Tenure</label>' +
              '<div class="segmented-control inline" style="min-width:136px;">' +
                '<button type="button" class="segment-btn ' + (isYears ? 'active' : '') + '" id="emiUnitYears">Years</button>' +
                '<button type="button" class="segment-btn ' + (!isYears ? 'active' : '') + '" id="emiUnitMonths">Months</button>' +
              '</div>' +
            '</div>' +
            '<div class="input-with-unit">' +
              '<input type="number" id="emiTenureInput" class="form-control has-suffix" min="1" max="' + (isYears ? 40 : 480) + '" step="1" value="' + values.tenureValue + '">' +
              '<span class="input-unit-suffix" id="emiTenureSuffix">' + (isYears ? 'yr' : 'mo') + '</span>' +
            '</div>' +
            '<input type="range" id="emiTenureSlider" class="range-slider" min="1" max="' + (isYears ? 30 : 360) + '" step="1" value="' + Math.min(isYears ? 30 : 360, Math.max(1, values.tenureValue)) + '">' +
            '<div class="range-bounds" id="emiTenureBounds"><span>1 ' + (isYears ? 'yr' : 'mo') + '</span><span>' + (isYears ? '30 yrs' : '360 mo') + '</span></div>' +
          '</div>' +

          '<div class="form-error hidden" id="emiError" role="alert"></div>' +

          '<div class="disclaimer-box">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex-shrink:0; margin-top:2px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>' +
            '<span>Calculated EMI excludes processing fees, insurance, or floating-rate revisions charged by lenders.</span>' +
          '</div>' +
        '</div>' +

        '<div>' +
          '<div class="calc-hero-panel">' +
            '<div>' +
              '<div class="calc-hero-label">Monthly EMI</div>' +
              '<div class="calc-hero-value" id="emiOutMonthly">—</div>' +
            '</div>' +
            '<div class="calc-hero-sub-grid">' +
              '<div><div class="calc-sub-label">Principal Amount</div><div class="calc-sub-val" id="emiOutPrincipal">—</div></div>' +
              '<div><div class="calc-sub-label">Total Interest Payable</div><div class="calc-sub-val gold" id="emiOutInterest">—</div></div>' +
              '<div><div class="calc-sub-label">Total Repayment</div><div class="calc-sub-val" id="emiOutTotal">—</div></div>' +
            '</div>' +
          '</div>' +

          '<div class="grid-2">' +
            '<div class="card">' +
              '<div class="card-header"><div><h3 class="card-title">Principal vs. Interest</h3><p class="card-subtitle">Total cost composition</p></div></div>' +
              '<div class="chart-wrap sm"><canvas id="emiDoughnutChart" aria-label="Principal versus interest doughnut chart"></canvas></div>' +
            '</div>' +
            '<div class="card">' +
              '<div class="card-header"><div><h3 class="card-title">Yearly Repayment Breakdown</h3><p class="card-subtitle">Principal paid vs. interest paid per year</p></div></div>' +
              '<div class="chart-wrap sm"><canvas id="emiBarChart" aria-label="Yearly principal and interest breakdown chart"></canvas></div>' +
            '</div>' +
          '</div>' +

          '<div class="card">' +
            '<div class="card-header">' +
              '<div><h3 class="card-title">Amortization Schedule</h3><p class="card-subtitle">How each payment reduces your remaining loan balance</p></div>' +
              '<div class="segmented-control inline">' +
                '<button type="button" class="segment-btn ' + (scheduleMode === 'yearly' ? 'active' : '') + '" id="emiSchedYearly">Yearly</button>' +
                '<button type="button" class="segment-btn ' + (scheduleMode === 'monthly' ? 'active' : '') + '" id="emiSchedMonthly">Monthly</button>' +
              '</div>' +
            '</div>' +
            '<div class="schedule-scroll">' +
              '<table class="data-table">' +
                '<thead><tr><th id="emiSchedPeriodHeader">Year</th><th class="num">Principal</th><th class="num">Interest</th><th class="num">Total Payment</th><th class="num">Balance</th></tr></thead>' +
                '<tbody id="emiScheduleBody"></tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    bindEvents();
    updateOutput();
  }

  function bindEvents() {
    const pInput = document.getElementById('emiPrincipalInput');
    const pSlider = document.getElementById('emiPrincipalSlider');
    const rInput = document.getElementById('emiRateInput');
    const rSlider = document.getElementById('emiRateSlider');
    const tInput = document.getElementById('emiTenureInput');
    const tSlider = document.getElementById('emiTenureSlider');

    pInput.addEventListener('input', function () {
      values.principal = Number(pInput.value);
      if (Number.isFinite(values.principal)) pSlider.value = Math.min(10000000, Math.max(50000, values.principal));
      updateOutput();
    });
    pSlider.addEventListener('input', function () {
      values.principal = Number(pSlider.value);
      pInput.value = values.principal;
      updateOutput();
    });

    rInput.addEventListener('input', function () {
      values.rate = Number(rInput.value);
      if (Number.isFinite(values.rate)) rSlider.value = Math.min(24, Math.max(0, values.rate));
      updateOutput();
    });
    rSlider.addEventListener('input', function () {
      values.rate = Number(rSlider.value);
      rInput.value = values.rate;
      updateOutput();
    });

    tInput.addEventListener('input', function () {
      values.tenureValue = Number(tInput.value);
      const maxS = values.tenureUnit === 'years' ? 30 : 360;
      if (Number.isFinite(values.tenureValue)) tSlider.value = Math.min(maxS, Math.max(1, values.tenureValue));
      updateOutput();
    });
    tSlider.addEventListener('input', function () {
      values.tenureValue = Number(tSlider.value);
      tInput.value = values.tenureValue;
      updateOutput();
    });

    document.getElementById('emiUnitYears').addEventListener('click', function () {
      if (values.tenureUnit === 'years') return;
      values.tenureUnit = 'years';
      values.tenureValue = Math.max(1, Math.round(values.tenureValue / 12));
      render();
    });

    document.getElementById('emiUnitMonths').addEventListener('click', function () {
      if (values.tenureUnit === 'months') return;
      values.tenureUnit = 'months';
      values.tenureValue = Math.max(1, Math.round(values.tenureValue * 12));
      render();
    });

    document.getElementById('emiSchedYearly').addEventListener('click', function () {
      scheduleMode = 'yearly';
      document.getElementById('emiSchedYearly').classList.add('active');
      document.getElementById('emiSchedMonthly').classList.remove('active');
      updateOutput();
    });

    document.getElementById('emiSchedMonthly').addEventListener('click', function () {
      scheduleMode = 'monthly';
      document.getElementById('emiSchedMonthly').classList.add('active');
      document.getElementById('emiSchedYearly').classList.remove('active');
      updateOutput();
    });

    document.getElementById('emiResetBtn').addEventListener('click', function () {
      values = { ...DEFAULTS };
      scheduleMode = 'yearly';
      render();
      window.WealthMore.showToast('EMI calculator reset to defaults.', 'info');
    });
  }

  function updateOutput() {
    const errorEl = document.getElementById('emiError');
    if (!errorEl) return;

    const P = Number(values.principal);
    const rate = Number(values.rate);
    const rawTenure = Number(values.tenureValue);
    const totalMonths = values.tenureUnit === 'years' ? Math.round(rawTenure * 12) : Math.round(rawTenure);

    if (!Number.isFinite(P) || P <= 0) {
      errorEl.textContent = 'Loan amount must be greater than 0.';
      errorEl.classList.remove('hidden');
      return;
    }
    if (!Number.isFinite(rate) || rate < 0 || rate > 60) {
      errorEl.textContent = 'Annual interest rate must be between 0% and 60%.';
      errorEl.classList.remove('hidden');
      return;
    }
    if (!Number.isFinite(rawTenure) || rawTenure < 1 || totalMonths > 600) {
      errorEl.textContent = 'Tenure must be at least 1 month and at most 50 years (600 months).';
      errorEl.classList.remove('hidden');
      return;
    }

    errorEl.classList.add('hidden');
    const res = calculateEMI(P, rate, totalMonths);

    document.getElementById('emiOutMonthly').textContent = U.formatCurrency(Math.round(res.emi));
    document.getElementById('emiOutPrincipal').textContent = U.formatCurrency(Math.round(res.principal));
    document.getElementById('emiOutInterest').textContent = U.formatCurrency(Math.round(res.totalInterest));
    document.getElementById('emiOutTotal').textContent = U.formatCurrency(Math.round(res.totalRepayment));

    document.getElementById('emiSchedPeriodHeader').textContent = scheduleMode === 'yearly' ? 'Year' : 'Month';
    const rows = scheduleMode === 'yearly' ? res.yearlySchedule : res.monthlySchedule;
    document.getElementById('emiScheduleBody').innerHTML = rows.map(function (r) {
      const label = scheduleMode === 'yearly' ? 'Year ' + r.year : 'Month ' + r.month;
      return (
        '<tr>' +
          '<td>' + label + '</td>' +
          '<td class="num">' + U.formatCurrency(Math.round(r.principal)) + '</td>' +
          '<td class="num text-warning">' + U.formatCurrency(Math.round(r.interest)) + '</td>' +
          '<td class="num">' + U.formatCurrency(Math.round(r.payment)) + '</td>' +
          '<td class="num"><strong>' + U.formatCurrency(Math.round(r.balance)) + '</strong></td>' +
        '</tr>'
      );
    }).join('');

    const colors = window.WealthMore.getChartColors();

    // Principal vs Interest Doughnut
    window.WealthMore.renderChart('emiDoughnut', 'emiDoughnutChart', {
      type: 'doughnut',
      data: {
        labels: ['Principal', 'Total Interest'],
        datasets: [
          {
            data: [Math.round(res.principal), Math.max(0, Math.round(res.totalInterest))],
            backgroundColor: [colors.forest, colors.gold],
            borderColor: colors.surface,
            borderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: colors.text, boxWidth: 11, usePointStyle: true }
          },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                return ctx.label + ': ' + U.formatCurrency(ctx.parsed);
              }
            }
          }
        }
      }
    });

    // Yearly Principal vs Interest Stacked Bar
    window.WealthMore.renderChart('emiBar', 'emiBarChart', {
      type: 'bar',
      data: {
        labels: res.yearlySchedule.map(function (y) { return 'Y' + y.year; }),
        datasets: [
          {
            label: 'Principal',
            data: res.yearlySchedule.map(function (y) { return Math.round(y.principal); }),
            backgroundColor: colors.emerald,
            borderRadius: 3
          },
          {
            label: 'Interest',
            data: res.yearlySchedule.map(function (y) { return Math.round(y.interest); }),
            backgroundColor: colors.gold,
            borderRadius: 3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: colors.text, boxWidth: 10, usePointStyle: true }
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
            stacked: true,
            grid: { display: false },
            ticks: { color: colors.text, maxTicksLimit: 10 }
          },
          y: {
            stacked: true,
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

  window.WealthMoreEMI = {
    render: render,
    calculateEMI: calculateEMI
  };
})();
