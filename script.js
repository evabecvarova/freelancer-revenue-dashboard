// ---------------------------------------------------------------------------
// Freelancer Revenue Dashboard
// ---------------------------------------------------------------------------

// Default (sample) dataset — exactly as specified.
const SAMPLE_DATA = {
  months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
  revenue: [850, 920, 1100, 780, 1300, 1250],
  invoices: [5, 6, 7, 4, 8, 7],
  clients: {
    "Client A": [400, 500, 600, 300, 700, 650],
    "Client B": [300, 200, 300, 280, 400, 350],
    "Client C": [150, 220, 200, 200, 200, 250],
  },
  // Revenue broken down by product/service line. Kept parallel to `clients`
  // so the month-range filter slices it the same way. These sum to the same
  // monthly totals as `revenue`, and feed the Product & ABC-analysis charts.
  products: {
    "Product A": [470, 510, 610, 430, 720, 690],
    "Product B": [230, 250, 300, 210, 350, 340],
    "Product C": [110, 120, 140, 100, 170, 160],
    "Product D": [40, 40, 50, 40, 60, 60],
  },
};

// Chart instances kept here so we can destroy/rebuild them on data change.
let revenueChart, invoicesChart, clientChart, productChart, abcChart;

// Colors used to mark ABC classes consistently across the app.
const ABC_COLORS = { A: "#10b981", B: "#f59e0b", C: "#ef4444" };

// Two visually distinct palettes so the Client and Product charts read as
// different things at a glance: clients = warm (purple/pink/orange),
// products = cool (blue/teal/green).
const CLIENT_COLORS = ["#4f46e5", "#a855f7", "#ec4899", "#f97316", "#f59e0b", "#e11d48"];
const PRODUCT_COLORS = ["#0ea5e9", "#0d9488", "#22c55e", "#3b82f6", "#14b8a6", "#84cc16"];

// currentData = the full, unfiltered dataset currently loaded (sample or upload).
// The month-range filter is applied on top of this before rendering.
let currentData = SAMPLE_DATA;

const euro = (n) =>
  "€" + Number(n).toLocaleString("en-IE", { maximumFractionDigits: 0 });

// --- ABC (Pareto) analysis --------------------------------------------------
// Ranks products by total revenue, then classifies each by its running
// (cumulative) share of the total:
//   Class A  → cumulative share ≤ 80%   (the vital few — most of the money)
//   Class B  → 80% < cumulative ≤ 95%   (useful middle)
//   Class C  → cumulative > 95%         (the trivial many — long tail)
// Returns items sorted high→low, each with { name, revenue, share, cumShare, class }.
function computeABC(products) {
  const items = Object.keys(products).map((name) => ({
    name,
    revenue: products[name].reduce((a, b) => a + b, 0),
  }));

  const total = items.reduce((a, it) => a + it.revenue, 0);
  items.sort((a, b) => b.revenue - a.revenue);

  let running = 0;
  items.forEach((it) => {
    it.share = total ? (it.revenue / total) * 100 : 0;
    running += it.share;
    it.cumShare = running;
    it.class = running <= 80 ? "A" : running <= 95 ? "B" : "C";
  });

  return items;
}

// --- KPI calculations -------------------------------------------------------
function renderKPIs(data) {
  const totalRevenue = data.revenue.reduce((a, b) => a + b, 0);
  const totalInvoices = data.invoices.reduce((a, b) => a + b, 0);
  const avgInvoice = totalInvoices ? totalRevenue / totalInvoices : 0;

  document.getElementById("kpiTotalRevenue").textContent = euro(totalRevenue);
  document.getElementById("kpiAvgInvoice").textContent = euro(avgInvoice);
  document.getElementById("kpiTotalInvoices").textContent = totalInvoices;
}

// --- Charts -----------------------------------------------------------------
function renderCharts(data) {
  // Destroy existing charts before redrawing (needed for uploads/filtering).
  [revenueChart, invoicesChart, clientChart, productChart, abcChart].forEach(
    (c) => c && c.destroy()
  );

  // Bar chart: Revenue by Month
  revenueChart = new Chart(document.getElementById("revenueChart"), {
    type: "bar",
    data: {
      labels: data.months,
      datasets: [
        {
          label: "Revenue (€)",
          data: data.revenue,
          backgroundColor: "#4f46e5",
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true } },
    },
  });

  // Line chart: Invoices per Month
  invoicesChart = new Chart(document.getElementById("invoicesChart"), {
    type: "line",
    data: {
      labels: data.months,
      datasets: [
        {
          label: "Invoices",
          data: data.invoices,
          borderColor: "#7c3aed",
          backgroundColor: "rgba(124, 58, 237, 0.15)",
          fill: true,
          tension: 0.3,
          pointRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
    },
  });

  // Pie chart: Revenue distribution by client (summed across visible months)
  const clientNames = Object.keys(data.clients);
  const clientTotals = clientNames.map((name) =>
    data.clients[name].reduce((a, b) => a + b, 0)
  );

  clientChart = new Chart(document.getElementById("clientChart"), {
    type: "pie",
    data: {
      labels: clientNames,
      datasets: [
        {
          data: clientTotals,
          backgroundColor: clientNames.map((_, i) => CLIENT_COLORS[i % CLIENT_COLORS.length]),
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" } },
    },
  });

  // Products can be absent (e.g. an older uploaded file) — default to {}.
  const products = data.products || {};

  // Doughnut chart: Revenue distribution by product (summed across visible months)
  const productNames = Object.keys(products);
  const productTotals = productNames.map((name) =>
    products[name].reduce((a, b) => a + b, 0)
  );

  productChart = new Chart(document.getElementById("productChart"), {
    type: "doughnut",
    data: {
      labels: productNames,
      datasets: [
        {
          data: productTotals,
          backgroundColor: productNames.map((_, i) => PRODUCT_COLORS[i % PRODUCT_COLORS.length]),
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" } },
    },
  });

  // ABC analysis: Pareto chart — revenue bars (sorted, colored by class) +
  // cumulative-share line on a second axis.
  const abc = computeABC(products);
  renderAbcSummary(abc);

  abcChart = new Chart(document.getElementById("abcChart"), {
    data: {
      labels: abc.map((it) => it.name),
      datasets: [
        {
          type: "bar",
          label: "Revenue (€)",
          data: abc.map((it) => it.revenue),
          backgroundColor: abc.map((it) => ABC_COLORS[it.class]),
          borderRadius: 6,
          yAxisID: "y",
          order: 2,
        },
        {
          type: "line",
          label: "Cumulative %",
          data: abc.map((it) => Math.round(it.cumShare)),
          borderColor: "#1f2937",
          backgroundColor: "#1f2937",
          tension: 0.2,
          pointRadius: 4,
          yAxisID: "y1",
          order: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "bottom" },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              if (ctx.dataset.type === "line") return `Cumulative: ${ctx.raw}%`;
              const it = abc[ctx.dataIndex];
              return `${euro(it.revenue)}  ·  Class ${it.class}  ·  ${it.share.toFixed(1)}%`;
            },
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          title: { display: true, text: "Revenue (€)" },
        },
        y1: {
          beginAtZero: true,
          max: 100,
          position: "right",
          grid: { drawOnChartArea: false },
          title: { display: true, text: "Cumulative %" },
          ticks: { callback: (v) => v + "%" },
        },
      },
    },
  });

  renderNotes(data, abc);
}

// --- Per-chart insight notes ------------------------------------------------
// A single sharp takeaway under each chart, computed live from the visible
// (filtered) data. Sets innerHTML on the matching #*Note element if present.
function renderNotes(data, abc) {
  const set = (id, html) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  };

  // Highest-revenue month.
  if (data.revenue.length) {
    const peakRev = Math.max(...data.revenue);
    const peakMonth = data.months[data.revenue.indexOf(peakRev)];
    const totalRev = data.revenue.reduce((a, b) => a + b, 0);
    set("revenueNote",
      `Best month <strong>${peakMonth}</strong> at <strong>${euro(peakRev)}</strong> · total <strong>${euro(totalRev)}</strong>.`);
  }

  // Busiest month by invoice count.
  if (data.invoices.length) {
    const peakInv = Math.max(...data.invoices);
    const busiest = data.months[data.invoices.indexOf(peakInv)];
    const totalInv = data.invoices.reduce((a, b) => a + b, 0);
    set("invoicesNote",
      `Busiest month <strong>${busiest}</strong> with <strong>${peakInv}</strong> invoices · <strong>${totalInv}</strong> in total.`);
  }

  // Top client by share of revenue.
  set("clientNote", topShareNote(data.clients, "client"));

  // Top product by share of revenue.
  set("productNote", topShareNote(data.products || {}, "product"));

  // ABC headline: the Class-A "vital few".
  const aItems = abc.filter((it) => it.class === "A");
  if (aItems.length) {
    const aShare = Math.round(aItems.reduce((a, it) => a + it.share, 0));
    const names = aItems.map((it) => it.name).join(", ");
    const total = abc.length;
    set("abcNote",
      `<strong>${aItems.length}</strong> of ${total} products (<strong>${names}</strong>, Class A) drive <strong>${aShare}%</strong> of revenue.`);
  } else if (abc.length) {
    set("abcNote", `No single product yet reaches Class A (top 80% of revenue).`);
  }
}

// Helper: "<top> leads with <x>% of <kind> revenue." for a name→months map.
function topShareNote(map, kind) {
  const names = Object.keys(map);
  if (!names.length) return `No ${kind} data in this range.`;
  const totals = names.map((n) => map[n].reduce((a, b) => a + b, 0));
  const grand = totals.reduce((a, b) => a + b, 0);
  const maxTotal = Math.max(...totals);
  const top = names[totals.indexOf(maxTotal)];
  const share = grand ? Math.round((maxTotal / grand) * 100) : 0;
  return `<strong>${top}</strong> leads with <strong>${share}%</strong> of ${kind} revenue.`;
}

// Render the small A/B/C class summary chips under the ABC chart.
function renderAbcSummary(abc) {
  const el = document.getElementById("abcSummary");
  if (!el) return;

  const classes = ["A", "B", "C"];
  el.innerHTML = classes
    .map((cls) => {
      const items = abc.filter((it) => it.class === cls);
      const rev = items.reduce((a, it) => a + it.revenue, 0);
      const share = items.reduce((a, it) => a + it.share, 0);
      const names = items.map((it) => it.name).join(", ") || "—";
      return `
        <div class="abc-chip" style="border-color:${ABC_COLORS[cls]}">
          <span class="abc-badge" style="background:${ABC_COLORS[cls]}">${cls}</span>
          <div class="abc-chip-body">
            <strong>${euro(rev)}</strong>
            <small>${share.toFixed(0)}% · ${names}</small>
          </div>
        </div>`;
    })
    .join("");
}

// --- Month-range filtering --------------------------------------------------
// Slice currentData down to the selected From..To month indices, then render.
function applyFilterAndRender() {
  const fromSel = document.getElementById("fromSelect");
  const toSel = document.getElementById("toSelect");

  let from = parseInt(fromSel.value, 10);
  let to = parseInt(toSel.value, 10);

  // Guard against an inverted range (From after To) — swap so it still works.
  if (from > to) [from, to] = [to, from];

  const sliced = {
    months: currentData.months.slice(from, to + 1),
    revenue: currentData.revenue.slice(from, to + 1),
    invoices: currentData.invoices.slice(from, to + 1),
    clients: {},
    products: {},
  };
  Object.keys(currentData.clients).forEach((name) => {
    sliced.clients[name] = currentData.clients[name].slice(from, to + 1);
  });
  Object.keys(currentData.products || {}).forEach((name) => {
    sliced.products[name] = currentData.products[name].slice(from, to + 1);
  });

  renderKPIs(sliced);
  renderCharts(sliced);
}

// Rebuild the From/To dropdowns to match currentData's months.
function populateRangeSelectors() {
  const fromSel = document.getElementById("fromSelect");
  const toSel = document.getElementById("toSelect");
  const options = currentData.months
    .map((m, i) => `<option value="${i}">${m}</option>`)
    .join("");
  fromSel.innerHTML = options;
  toSel.innerHTML = options;
  fromSel.value = "0";
  toSel.value = String(currentData.months.length - 1);
}

// Load a fresh dataset: set it as current, rebuild the range, render full view.
function loadData(data) {
  currentData = data;
  populateRangeSelectors();
  applyFilterAndRender();
}

// --- Excel / CSV parsing ----------------------------------------------------
// Expected sheet layout (first row = headers):
//   Month | Revenue | Invoices | Client A | ... | Product A | ...
// Columns whose header starts with "Product" feed the product & ABC charts;
// any other non-reserved column is treated as a client. Both are open-ended.
function parseSheet(rows) {
  if (!rows.length) throw new Error("Empty sheet");

  const months = [];
  const revenue = [];
  const invoices = [];
  const clients = {};
  const products = {};

  // Split the extra columns into products ("Product *") vs clients (the rest).
  const headers = Object.keys(rows[0]);
  const reserved = ["month", "revenue", "invoices", "avg invoice", "avg invoice (€)"];
  const extraCols = headers.filter(
    (h) => !reserved.includes(h.trim().toLowerCase())
  );
  const productCols = extraCols.filter((h) =>
    h.trim().toLowerCase().startsWith("product")
  );
  const clientCols = extraCols.filter((h) => !productCols.includes(h));
  clientCols.forEach((c) => (clients[c] = []));
  productCols.forEach((c) => (products[c] = []));

  rows.forEach((row) => {
    // Match columns case-insensitively.
    const get = (key) => {
      const found = Object.keys(row).find(
        (k) => k.trim().toLowerCase() === key
      );
      return found ? row[found] : undefined;
    };
    months.push(String(get("month") ?? ""));
    revenue.push(Number(get("revenue")) || 0);
    invoices.push(Number(get("invoices")) || 0);
    clientCols.forEach((c) => clients[c].push(Number(row[c]) || 0));
    productCols.forEach((c) => products[c].push(Number(row[c]) || 0));
  });

  return { months, revenue, invoices, clients, products };
}

// --- File upload (with multi-sheet support) --------------------------------
let loadedWorkbook = null; // kept so the sheet picker can re-parse other sheets

function loadSheetByName(name) {
  const status = document.getElementById("uploadStatus");
  try {
    const sheet = loadedWorkbook.Sheets[name];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: 0 });
    loadData(parseSheet(rows));
    status.textContent = `Loaded sheet "${name}" (${currentData.months.length} months)`;
  } catch (err) {
    console.error(err);
    status.textContent = "Could not read that sheet. Check the column format.";
  }
}

function handleFile(file) {
  const status = document.getElementById("uploadStatus");
  const reader = new FileReader();

  reader.onload = (e) => {
    try {
      loadedWorkbook = XLSX.read(e.target.result, { type: "array" });
      const sheetNames = loadedWorkbook.SheetNames;

      // Populate / show the sheet picker only when there's more than one sheet.
      const sheetGroup = document.getElementById("sheetGroup");
      const sheetSelect = document.getElementById("sheetSelect");
      if (sheetNames.length > 1) {
        sheetSelect.innerHTML = sheetNames
          .map((n) => `<option value="${n}">${n}</option>`)
          .join("");
        sheetGroup.hidden = false;
      } else {
        sheetGroup.hidden = true;
      }

      loadSheetByName(sheetNames[0]);
      status.textContent =
        `Loaded "${file.name}" (${currentData.months.length} months` +
        (sheetNames.length > 1 ? `, ${sheetNames.length} sheets` : "") + ")";
    } catch (err) {
      console.error(err);
      status.textContent = "Could not read file. Check the column format.";
    }
  };

  reader.onerror = () => (status.textContent = "Error reading file.");
  reader.readAsArrayBuffer(file);
}

// --- Download sample template ----------------------------------------------
// Builds an .xlsx with the exact column layout the dashboard expects, so a
// client can fill it in and upload it back.
function downloadTemplate() {
  const header = [
    "Month", "Revenue", "Invoices",
    "Client A", "Client B", "Client C",
    "Product A", "Product B", "Product C", "Product D",
  ];
  const rows = SAMPLE_DATA.months.map((m, i) => [
    m,
    SAMPLE_DATA.revenue[i],
    SAMPLE_DATA.invoices[i],
    SAMPLE_DATA.clients["Client A"][i],
    SAMPLE_DATA.clients["Client B"][i],
    SAMPLE_DATA.clients["Client C"][i],
    SAMPLE_DATA.products["Product A"][i],
    SAMPLE_DATA.products["Product B"][i],
    SAMPLE_DATA.products["Product C"][i],
    SAMPLE_DATA.products["Product D"][i],
  ]);

  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Revenue");
  XLSX.writeFile(wb, "freelancer-dashboard-template.xlsx");
}

// --- Wire up events ---------------------------------------------------------
document.getElementById("fileInput").addEventListener("change", (e) => {
  if (e.target.files.length) handleFile(e.target.files[0]);
});

document.getElementById("sheetSelect").addEventListener("change", (e) => {
  loadSheetByName(e.target.value);
});

document.getElementById("templateBtn").addEventListener("click", downloadTemplate);

document.getElementById("fromSelect").addEventListener("change", applyFilterAndRender);
document.getElementById("toSelect").addEventListener("change", applyFilterAndRender);

document.getElementById("resetBtn").addEventListener("click", () => {
  document.getElementById("fileInput").value = "";
  document.getElementById("uploadStatus").textContent = "";
  document.getElementById("sheetGroup").hidden = true;
  loadedWorkbook = null;
  loadData(SAMPLE_DATA);
});

// Initial render — charts load automatically, no interaction needed.
loadData(SAMPLE_DATA);
