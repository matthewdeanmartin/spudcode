const D = window.SpudData;
let charts = {};

function destroyCharts() {
  Object.values(charts).forEach(c => c && c.destroy());
  charts = {};
}

function makeCharts() {
  destroyCharts();
  const holder = document.getElementById('charts');
  holder.innerHTML = '';
  ['trend', 'regions', 'products'].forEach(id => {
    const canvas = document.createElement('canvas');
    canvas.id = id;
    holder.appendChild(canvas);
  });
  const btn = document.createElement('button');
  btn.id = 'png';
  btn.textContent = 'Download trend PNG';
  btn.onclick = () => {
    const a = document.createElement('a');
    a.href = charts.trend.toBase64Image();
    a.download = 'trend.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  holder.appendChild(btn);
}

function onLoad(rows) {
  destroyCharts();
  document.getElementById('charts').replaceChildren();
  const controls = document.getElementById('controls');
  controls.innerHTML = '';
  const label = document.createElement('label');
  label.textContent = 'Region: ';
  const sel = document.createElement('select');
  sel.id = 'region';
  const regions = [...new Set(rows.map(r => (r.Region || '').trim()).filter(Boolean))].sort();
  ['All', ...regions].forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    sel.appendChild(opt);
  });
  sel.value = 'All';
  sel.onchange = refresh;
  label.appendChild(sel);
  controls.appendChild(label);
}

function ensureCharts() {
  if (!document.getElementById('trend')) makeCharts();
}

function calculate(rows) {
  const required = ['Month', 'Region', 'Product', 'Sales'];
  const cols = Object.keys(rows[0] || {});
  const missing = required.filter(c => !cols.includes(c));
  if (missing.length) throw new Error('Missing required column(s): ' + missing.join(', '));

  ensureCharts();
  const issues = document.getElementById('issues');
  const valid = [];
  let skipped = 0;
  for (const r of rows) {
    const month = (r.Month || '').trim();
    const sales = Number((r.Sales || '').trim());
    if (!/^\d{4}-\d{2}$/.test(month) || (r.Sales || '').trim() === '' || !Number.isFinite(sales)) {
      skipped++;
      continue;
    }
    valid.push({ Month: month, Region: (r.Region || '').trim(), Product: (r.Product || '').trim(), Sales: sales });
  }
  if (skipped) {
    const p = document.createElement('p');
    p.textContent = skipped + ' row(s) ignored due to invalid or blank sales.';
    issues.appendChild(p);
  }

  const region = document.getElementById('region').value;
  const filtered = region === 'All' ? valid : valid.filter(r => r.Region === region);

  // Monthly totals, chronological
  const monthly = Object.create(null);
  filtered.forEach(r => { monthly[r.Month] = (monthly[r.Month] || 0) + r.Sales; });
  const months = Object.keys(monthly).sort();

  // Summary
  const total = filtered.reduce((s, r) => s + r.Sales, 0);
  const summary = document.getElementById('summary');
  [['Rows', filtered.length], ['Total sales', total], ['Months', months.length]].forEach(([k, v]) => {
    const p = document.createElement('p');
    p.textContent = k + ': ' + v;
    summary.appendChild(p);
  });

  // Charts
  destroyCharts();
  const regionTotals = Object.create(null);
  const productTotals = Object.create(null);
  filtered.forEach(r => {
    regionTotals[r.Region] = (regionTotals[r.Region] || 0) + r.Sales;
    productTotals[r.Product] = (productTotals[r.Product] || 0) + r.Sales;
  });
  const regionNames = Object.keys(regionTotals).sort();
  const productNames = Object.keys(productTotals).sort();

  charts.trend = new D.Chart(document.getElementById('trend'), {
    type: 'line',
    data: { labels: months, datasets: [{ label: 'Monthly sales', data: months.map(m => monthly[m]) }] }
  });
  charts.regions = new D.Chart(document.getElementById('regions'), {
    type: 'bar',
    data: { labels: regionNames, datasets: [{ label: 'Sales by region', data: regionNames.map(n => regionTotals[n]) }] }
  });
  charts.products = new D.Chart(document.getElementById('products'), {
    type: 'bar',
    data: { labels: productNames, datasets: [{ label: 'Sales by product', data: productNames.map(n => productTotals[n]) }] }
  });

  return months.map(m => ({ Month: m, Sales: monthly[m] }));
}

const refresh = D.start(calculate, onLoad);
