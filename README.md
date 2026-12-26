# WealthMore

> **Your money. Your goals. More possibilities.**

**WealthMore** is a modern, responsive, all-in-one personal finance management web application built with **HTML5, CSS3, Vanilla JavaScript, Chart.js, and LocalStorage**. It brings everyday money tracking, investment planning, loan repayment scheduling, goal setting, budgeting, and factual spending insights together inside a clean fintech-style dashboard—with zero backend setup, zero paid APIs, and full client-side privacy.

**Suggested GitHub repository name:** `wealthmore-personal-finance-manager`

---

## Key Features

- **Dynamic Overview Dashboard** — Live KPI cards (Current Balance, Total Income, Total Expenses, Total Savings, Monthly Budget, Savings Goal Progress), 6-month cashflow bar chart, current-month expense breakdown doughnut chart, recent transactions, active goals, budget progress, and quick action buttons.
- **Optional Demo Data Mode** — First-time visitors can explore every chart and insight immediately with realistic multi-month sample records, clearly labeled with a **Demo Data** badge and banner.
- **SIP Calculator** — Accurate monthly Systematic Investment Plan future value calculator with synced sliders and numeric inputs, **zero-interest handling**, Invested vs. Returns doughnut chart, year-wise compounding growth line chart, projection table, and standard return disclaimer.
- **EMI Calculator** — Loan repayment planner with Principal, Annual Rate, and Tenure (**Years / Months** toggle), **zero-interest handling**, Principal vs. Interest doughnut chart, yearly repayment stacked bar chart, and a full **Yearly / Monthly Amortization Schedule** reconciled cleanly to a `0` closing balance.
- **Savings Goals Planner** — Create, edit, delete, and contribute money to goals (with quick templates such as Emergency Fund, Buy a Laptop, Vacation, Higher Education, New Phone, and House Deposit). Separates **Active** and **Completed** goals, tracks progress percentages, and calculates the **monthly savings required** based on your target date.
- **Expense & Income Tracker** — Full CRUD transaction management with categories, dates, optional notes, live search, filters (type, category, date range), horizontal category-spending chart, and **CSV export**.
- **Monthly Budget Planner** — Overall monthly spending ceiling plus category-specific limits synced automatically with the Expense Tracker. Displays animated progress bars, **warnings at ≥ 80%**, and clear **exceeded alerts at ≥ 100%**, alongside a Budget vs. Actual chart.
- **Financial Insights** — Strictly factual, arithmetic summaries calculated from your actual records: net monthly savings & savings rate, highest spending category, month-over-month spending comparison, budget threshold alerts, and monthly goal-funding pace. No fake AI claims or speculative predictions.
- **Settings & Persistence** — Display name greeting, currency switcher (**INR ₹** default, USD $, EUR €, GBP £), **Light / Dark theme** toggle, CSV export, demo data loader, and confirmation-protected clear/reset controls.

---

## Screenshots

Place your captured application screenshots inside the `screenshots/` directory:

| View | File Path |
|------|-----------|
| Dashboard Overview | `screenshots/dashboard.png` |
| SIP Calculator | `screenshots/sip-calculator.png` |
| EMI Calculator | `screenshots/emi-calculator.png` |
| Budget Planner & Alerts | `screenshots/budget-planner.png` |

*(No static mockup images are bundled—run the app locally to capture live screenshots with your preferred theme and currency.)*

---

## Technology Stack

- **HTML5** — Semantic, accessible document structure
- **CSS3** — Custom properties design system, responsive CSS Grid/Flexbox, Light & Dark themes
- **Vanilla JavaScript (ES6)** — Modular, framework-free application architecture
- **Chart.js (v4)** — Interactive doughnut, bar, stacked bar, and line visualizations
- **LocalStorage** — Persistent browser-side storage (no backend or database required)
- **Typography** — `Plus Jakarta Sans` & `Inter` via Google Fonts

---

## Project Structure

```text
wealthmore-personal-finance-manager/
│
├── index.html          # Main application shell, navigation, modals, and views
├── css/
│   └── style.css       # Design system, light/dark themes, responsive layout
├── js/
│   ├── storage.js      # LocalStorage persistence, pub/sub store, CSV export, demo data
│   ├── app.js          # Routing, sidebar drawer, modals, toasts, Chart.js helper, settings
│   ├── dashboard.js    # Dynamic KPI cards, cashflow & category charts, overview widgets
│   ├── sip.js          # SIP calculator logic, charts, and year-wise schedule
│   ├── emi.js          # EMI calculator logic, charts, and yearly/monthly amortization
│   ├── savings.js      # Savings goals CRUD, contributions, monthly required pace
│   ├── expenses.js     # Income & expense CRUD, filtering, and category bar chart
│   ├── budget.js       # Overall & category budgets, 80%/100% alerts, comparison chart
│   └── insights.js     # Factual rule-based observations and comparison charts
│
├── assets/
│   └── icons/          # SVG brand logo and navigation icons
├── screenshots/        # Application screenshots for repository showcase
├── README.md           # Project documentation
└── .gitignore          # Git ignore rules
```

---

## Getting Started

### Option 1: Open directly
Clone or download the repository and open `index.html` in any modern web browser.

### Option 2: Run with a local server (recommended)
```bash
git clone https://github.com/Chayan1906/wealthmore-personal-finance-manager.git
cd wealthmore-personal-finance-manager

# Using Python 3
python -m http.server 8000
```
Then visit `http://localhost:8000` in your browser.

---

## Financial Formulas Used

### 1. SIP (Systematic Investment Plan)
Assuming investments are made at the beginning of each month (standard monthly SIP compounding):

$$
FV = P \times \left(\frac{(1 + r)^n - 1}{r}\right) \times (1 + r)
$$

- $P$ = Monthly investment amount
- $r$ = Monthly rate of return ($\frac{\text{annual rate}}{12 \times 100}$)
- $n$ = Total number of monthly installments ($\text{years} \times 12$)
- **Zero-interest edge case ($r = 0$):** $FV = P \times n$

### 2. EMI (Equated Monthly Installment)

$$
EMI = \frac{P \times R \times (1 + R)^N}{(1 + R)^N - 1}
$$

- $P$ = Principal loan amount
- $R$ = Monthly interest rate ($\frac{\text{annual rate}}{12 \times 100}$)
- $N$ = Total number of monthly payments
- **Zero-interest edge case ($R = 0$):** $EMI = \frac{P}{N}$

---

## Data Storage & Privacy

- All personal finance data (transactions, savings goals, budgets, and user settings) is persisted in your browser's `localStorage` under the key `wealthmore_data_v1`.
- No data is transmitted to external servers.
- Clearing browser storage deletes saved records; use **Settings → Export Transactions (CSV)** regularly if you want a backup copy.
- Loading **Demo Data** clearly labels sample entries in both the top bar and a dismissible banner.

---

## Future Improvements

- Recurring transaction templates (e.g., monthly salary, rent, SIP debit)
- JSON backup import/export covering goals, budgets, and transactions together
- Optional step-up SIP percentage calculator mode
- Loan prepayment simulator inside the EMI calculator
- Printable monthly financial summary view
