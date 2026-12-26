/* ==========================================================================
   WealthMore — SIP (Systematic Investment Plan) Calculator
   Formula: FV = P * [((1 + r)^n - 1) / r] * (1 + r)
   Handles zero interest rate accurately: FV = P * n
   ========================================================================== */

(function () {
  'use strict';

  const Store = window.WealthMoreStore;
  const U = Store.utils;

  const DEFAULTS = {
    monthly: 10000,
    rate: 12,
    years: 10
  };

  let values = { ...DEFAULTS };
  let mounted = false;

  function calculateSIP(monthlyInvestment, annualRatePercent, durationYears) {
    const P = Number(monthlyInvestment);
    const annualRate = Number(annualRatePercent);
    const years = Number(durationYears);

    const n = Math.round(years * 12);
    const r = (annualRate / 100) / 12;
    const totalInvested = P * n;

    let futureValue = 0;
    if (r === 0) {
      futureValue = P * n;
    } else {
      futureValue = P * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
    }

    const estimatedReturns = futureValue - totalInvested;
    const growthSchedule = [];

    for (let yr = 1; yr <= years; yr++) {
      const months = yr * 12;
      const investedYr = P * months;
      const fvYr = r === 0
        ? P * months
        : P * ((Math.pow(1 + r, months) - 1) / r) * (1 + r);
      growthSchedule.push({
        year: yr,
        invested: investedYr,
        returns: fvYr - investedYr,
        totalValue: fvYr
      });
    }

    return {
      monthly: P,
      annualRate: annualRate,
      years: years,
      months: n,
      invested: totalInvested,
      returns: estimatedReturns,
      maturityValue: futureValue,
      wealthMultiple: totalInvested > 0 ? futureValue / totalInvested : 0,
      schedule: growthSchedule
    };
  }

  function render() {
    const container = document.getElementById('view-sip');
    if (!container) return;

    const sym = U.getCurrencySymbol();

    container.innerHTML =
      '<div class="grid-calc">' +
        '<div class="card">' +
          '<div class="card-header">' +
            '<div><h2 class="card-title">Investment Parameters</h2><p class="card-subtitle">Adjust values to project SIP growth</p></div>' +
            '<button type="button" class="btn btn-outline btn-sm" id="sipResetBtn">Reset</button>' +
          '</div>' +

          '<div class="form-group">' +
            '<div class="input-header"><label for="sipMonthlyInput">Monthly Investment</label></div>' +
            '<div class="input-with-unit">' +
              '<span class="input-unit-prefix">' + U.escapeHtml(sym) + '</span>' +
              '<input type="number" id="sipMonthlyInput" class="form-control has-prefix" min="100" max="10000000" step="500" value="' + values.monthly + '">' +
            '</div>' +
            '<input type="range" id="sipMonthlySlider" class="range-slider" min="500" max="100000" step="500" value="' + Math.min(100000, Math.max(500, values.monthly)) + '">' +
            '<div class="range-bounds"><span>' + sym + '500</span><span>' + sym + '1,00,000</span></div>' +
          '</div>' +

          '<div class="form-group">' +
            '<div class="input-header"><label for="sipRateInput">Expected Annual Return</label></div>' +
            '<div class="input-with-unit">' +
              '<input type="number" id="sipRateInput" class="form-control has-suffix" min="0" max="40" step="0.1" value="' + values.rate + '">' +
              '<span class="input-unit-suffix">%</span>' +
            '</div>' +
            '<input type="range" id="sipRateSlider" class="range-slider" min="0" max="30" step="0.5" value="' + Math.min(30, Math.max(0, values.rate)) + '">' +
            '<div class="range-bounds"><span>0%</span><span>30%</span></div>' +
          '</div>' +

          '<div class="form-group">' +
            '<div class="input-header"><label for="sipYearsInput">Investment Duration</label></div>' +
            '<div class="input-with-unit">' +
              '<input type="number" id="sipYearsInput" class="form-control has-suffix" min="1" max="50" step="1" value="' + values.years + '">' +
              '<span class="input-unit-suffix">yrs</span>' +
            '</div>' +
            '<input type="range" id="sipYearsSlider" class="range-slider" min="1" max="40" step="1" value="' + Math.min(40, Math.max(1, values.years)) + '">' +
            '<div class="range-bounds"><span>1 yr</span><span>40 yrs</span></div>' +
          '</div>' +

          '<div class="form-error hidden" id="sipError" role="alert"></div>' +

          '<div class="disclaimer-box">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex-shrink:0; margin-top:2px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>' +
            '<span>Investment returns are estimates based on your assumptions. Actual market returns are not guaranteed.</span>' +
          '</div>' +
        '</div>' +

        '<div>' +
          '<div class="calc-hero-panel">' +
            '<div>' +
              '<div class="calc-hero-label">Estimated Maturity Value</div>' +
              '<div class="calc-hero-value" id="sipOutMaturity">—</div>' +
            '</div>' +
            '<div class="calc-hero-sub-grid">' +
              '<div><div class="calc-sub-label">Total Invested</div><div class="calc-sub-val" id="sipOutInvested">—</div></div>' +
              '<div><div class="calc-sub-label">Estimated Returns</div><div class="calc-sub-val gold" id="sipOutReturns">—</div></div>' +
              '<div><div class="calc-sub-label">Total Months / Gain</div><div class="calc-sub-val" id="sipOutMeta">—</div></div>' +
            '</div>' +
          '</div>' +

          '<div class="grid-2">' +
            '<div class="card">' +
              '<div class="card-header"><div><h3 class="card-title">Investment vs. Returns</h3><p class="card-subtitle">Share of final maturity value</p></div></div>' +
              '<div class="chart-wrap sm"><canvas id="sipDoughnutChart" aria-label="SIP investment versus returns chart"></canvas></div>' +
            '</div>' +
            '<div class="card">' +
              '<div class="card-header"><div><h3 class="card-title">Year-wise Growth</h3><p class="card-subtitle">Compounding trajectory over tenure</p></div></div>' +
              '<div class="chart-wrap sm"><canvas id="sipGrowthChart" aria-label="SIP year-wise growth line chart"></canvas></div>' +
            '</div>' +
          '</div>' +

          '<div class="card">' +
            '<div class="card-header"><div><h3 class="card-title">Year-wise Projection Table</h3><p class="card-subtitle">End-of-year invested principal, estimated gain, and total value</p></div></div>' +
            '<div class="schedule-scroll">' +
              '<table class="data-table">' +
                '<thead><tr><th>Year</th><th class="num">Total Invested</th><th class="num">Estimated Returns</th><th class="num">Total Value</th></tr></thead>' +
                '<tbody id="sipScheduleBody"></tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    bindEvents();
    updateOutput();
    mounted = true;
  }

  function bindEvents() {
    const monthlyInput = document.getElementById('sipMonthlyInput');
    const monthlySlider = document.getElementById('sipMonthlySlider');
    const rateInput = document.getElementById('sipRateInput');
    const rateSlider = document.getElementById('sipRateSlider');
    const yearsInput = document.getElementById('sipYearsInput');
    const yearsSlider = document.getElementById('sipYearsSlider');
    const resetBtn = document.getElementById('sipResetBtn');

    function sync(input, slider, key, minSlider, maxSlider) {
      input.addEventListener('input', function () {
        const val = Number(input.value);
        values[key] = val;
        if (Number.isFinite(val)) slider.value = Math.min(maxSlider, Math.max(minSlider, val));
        updateOutput();
      });
      slider.addEventListener('input', function () {
        const val = Number(slider.value);
        values[key] = val;
        input.value = val;
        updateOutput();
      });
    }

    sync(monthlyInput, monthlySlider, 'monthly', 500, 100000);
    sync(rateInput, rateSlider, 'rate', 0, 30);
    sync(yearsInput, yearsSlider, 'years', 1, 40);

    resetBtn.addEventListener('click', function () {
      values = { ...DEFAULTS };
      monthlyInput.value = values.monthly;
      monthlySlider.value = values.monthly;
      rateInput.value = values.rate;
      rateSlider.value = values.rate;
      yearsInput.value = values.years;
      yearsSlider.value = values.years;
      updateOutput();
      window.WealthMore.showToast('SIP calculator reset to defaults.', 'info');
    });
  }

  function updateOutput() {
    const errorEl = document.getElementById('sipError');
    if (!errorEl) return;

    const P = Number(values.monthly);
    const rate = Number(values.rate);
    const years = Number(values.years);

    if (!Number.isFinite(P) || P <= 0) {
      errorEl.textContent = 'Monthly investment must be greater than 0.';
      errorEl.classList.remove('hidden');
      return;
    }
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      errorEl.textContent = 'Annual return rate must be between 0% and 100%.';
      errorEl.classList.remove('hidden');
      return;
    }
    if (!Number.isFinite(years) || years < 1 || years > 60 || !Number.isInteger(years)) {
      errorEl.textContent = 'Investment duration must be a whole number between 1 and 60 years.';
      errorEl.classList.remove('hidden');
      return;
    }

    errorEl.classList.add('hidden');
    const res = calculateSIP(P, rate, years);

    document.getElementById('sipOutMaturity').textContent = U.formatCurrency(Math.round(res.maturityValue));
    document.getElementById('sipOutInvested').textContent = U.formatCurrency(Math.round(res.invested));
    document.getElementById('sipOutReturns').textContent = U.formatCurrency(Math.round(res.returns));
    document.getElementById('sipOutMeta').textContent = res.months + ' mo · ' + res.wealthMultiple.toFixed(2) + '×';

    // Schedule table
    const tbody = document.getElementById('sipScheduleBody');
    tbody.innerHTML = res.schedule.map(function (row) {
      return (
        '<tr>' +
          '<td>Year ' + row.year + '</td>' +
          '<td class="num">' + U.formatCurrency(Math.round(row.invested)) + '</td>' +
          '<td class="num text-success">' + U.formatCurrency(Math.round(row.returns)) + '</td>' +
          '<td class="num"><strong>' + U.formatCurrency(Math.round(row.totalValue)) + '</strong></td>' +
        '</tr>'
      );
    }).join('');

    const colors = window.WealthMore.getChartColors();

    // Doughnut Chart
    window.WealthMore.renderChart('sipDoughnut', 'sipDoughnutChart', {
      type: 'doughnut',
      data: {
        labels: ['Total Invested', 'Estimated Returns'],
        datasets: [
          {
            data: [Math.round(res.invested), Math.max(0, Math.round(res.returns))],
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

    // Growth Line Chart
    window.WealthMore.renderChart('sipGrowth', 'sipGrowthChart', {
      type: 'line',
      data: {
        labels: res.schedule.map(function (s) { return 'Y' + s.year; }),
        datasets: [
          {
            label: 'Total Value',
            data: res.schedule.map(function (s) { return Math.round(s.totalValue); }),
            borderColor: colors.emerald,
            backgroundColor: 'rgba(46, 139, 101, 0.14)',
            fill: true,
            tension: 0.25,
            borderWidth: 2.2,
            pointRadius: res.schedule.length > 18 ? 0 : 2.5
          },
          {
            label: 'Amount Invested',
            data: res.schedule.map(function (s) { return Math.round(s.invested); }),
            borderColor: colors.gold,
            backgroundColor: 'transparent',
            borderDash: [5, 4],
            tension: 0.1,
            borderWidth: 2,
            pointRadius: 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: colors.text, boxWidth: 11, usePointStyle: true }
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
            ticks: { color: colors.text, maxTicksLimit: 8 }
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

  window.WealthMoreSIP = {
    render: render,
    calculateSIP: calculateSIP,
    isMounted: function () { return mounted; }
  };
})();
