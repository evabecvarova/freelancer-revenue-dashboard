# Freelancer Revenue Dashboard

An interactive dashboard that turns a freelancer's invoicing data into clear, at-a-glance insights — built as a static web app with no backend or build step.

Upload your own Excel/CSV file (or use the built-in sample data) and instantly see your revenue trends, invoice counts, and how income is split across clients and products.

**▶ [Live demo](https://freelancer-revenue-dashboard.onrender.com/)** — try it in your browser, no install needed.

[![Live on Render](https://img.shields.io/badge/live%20demo-Render-46e3b7)](https://freelancer-revenue-dashboard.onrender.com/) ![Static site](https://img.shields.io/badge/type-static%20site-4f46e5) ![No build step](https://img.shields.io/badge/build-none-7c3aed)

## Features

- **KPI cards** — Total Revenue, Average Invoice Value, and Total Invoices, recalculated live.
- **Five charts** (powered by [Chart.js](https://www.chartjs.org/)):
  - Revenue by Month (bar)
  - Invoices per Month (line)
  - Revenue Distribution by Client (pie)
  - Product Distribution (doughnut)
  - **ABC Analysis** — a revenue [Pareto chart](https://en.wikipedia.org/wiki/Pareto_chart) that ranks products by revenue and classifies them into **A / B / C** tiers by cumulative share (80% / 95% thresholds), so you can instantly see which products drive most of the income — the kind of insight normally locked inside a CRM.
- **Upload your own data** — drop in an `.xlsx`, `.xls`, or `.csv` file ([SheetJS](https://sheetjs.com/) parses it in the browser).
- **Multi-sheet support** — pick which sheet to load from a workbook.
- **Month-range filter** — narrow the view to a "From → To" range.
- **Downloadable template** — grab a correctly formatted `.xlsx` to fill in and re-upload.
- **Reset to sample data** anytime.

## Data format

The uploaded sheet's first row must be headers. Expected columns:

| Month | Revenue | Invoices | Client A | Client B | ... | Product A | Product B | ... |
|-------|---------|----------|----------|----------|-----|-----------|-----------|-----|
| Jan   | 850     | 5        | 400      | 300      | ... | 470       | 230       | ... |

- `Month`, `Revenue`, and `Invoices` are required (matched case-insensitively).
- Columns whose header starts with **`Product`** feed the Product Distribution and ABC Analysis charts.
- Any **other** additional column is treated as a **client** and feeds the client pie chart.
- Add as many client and product columns as you like.
- Use the **⬇ Download template** button in the app to get a ready-made file.

## Running it

It's a pure static site — no install, no server-side code.

**Locally:** open `index.html` directly in your browser, or serve the folder:

```bash
# Python 3
python -m http.server 8080
# then visit http://localhost:8080
```

> Tip: opening via a local server (rather than double-clicking the file) avoids occasional browser restrictions on file uploads.

**Live deployment:** the app is hosted on **[Render](https://render.com/)** as a static site and **auto-deploys on every push to `main`** — no build command needed (publish directory: `.`). Live URL: <https://freelancer-revenue-dashboard.onrender.com/>

**On Replit (alternative):** this repo also includes a `.replit` config — import the folder, press **Run**, and use Replit's **Deploy → Static** option (public directory: `.`).

## Tech stack

- Plain HTML, CSS, and vanilla JavaScript — no framework, no bundler.
- [Chart.js 4](https://www.chartjs.org/) and [SheetJS (xlsx) 0.18](https://sheetjs.com/), both loaded from CDN.

## Project structure

```
freelancer-revenue-dashboard/
├── index.html    # markup + CDN script tags
├── style.css     # styling (cards, grid layout, responsive)
├── script.js     # data, KPIs, charts, file parsing, filtering
├── .replit       # Replit run/deploy config
└── README.md
```

---

Built as a portfolio piece by Eva Bečvářová.
