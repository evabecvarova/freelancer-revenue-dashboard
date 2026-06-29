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
};

// Chart instances kept here so we can destroy/rebuild them on data change.
let revenueChart, invoicesChart, clientChart;

// currentData = the full, unfiltered dataset currently loaded (sample or upload).
// The month-range filter is applied on top of this before rendering.
let currentData = SAMPLE_DATA;

const euro = (n) =>
  "€" + Number(n).toLocaleString("en-IE", { maximumFractionDigits: 0 });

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
  [revenueChart, invoicesChart, clientChart].forEach((c) => c && c.destroy());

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
          backgroundColor: ["#4f46e5", "#7c3aed", "#ec4899", "#f59e0b", "#10b981", "#0ea5e9"],
        },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { position: "bottom" } },
    },
  });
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
  };
  Object.keys(currentData.clients).forEach((name) => {
    sliced.clients[name] = currentData.clients[name].slice(from, to + 1);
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
//   Month | Revenue | Invoices | Client A | Client B | Client C | ...
// Any number of "Client *" columns is supported for the pie chart.
function parseSheet(rows) {
  if (!rows.length) throw new Error("Empty sheet");

  const months = [];
  const revenue = [];
  const invoices = [];
  const clients = {};

  // Identify client columns (anything that isn't a known reserved column).
  const headers = Object.keys(rows[0]);
  const reserved = ["month", "revenue", "invoices", "avg invoice", "avg invoice (€)"];
  const clientCols = headers.filter(
    (h) => !reserved.includes(h.trim().toLowerCase())
  );
  clientCols.forEach((c) => (clients[c] = []));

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
  });

  return { months, revenue, invoices, clients };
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
  const header = ["Month", "Revenue", "Invoices", "Client A", "Client B", "Client C"];
  const rows = SAMPLE_DATA.months.map((m, i) => [
    m,
    SAMPLE_DATA.revenue[i],
    SAMPLE_DATA.invoices[i],
    SAMPLE_DATA.clients["Client A"][i],
    SAMPLE_DATA.clients["Client B"][i],
    SAMPLE_DATA.clients["Client C"][i],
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
