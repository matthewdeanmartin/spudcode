const D = window.SpudData;
const REQUIRED = ['Year', 'Month', 'Department', 'Amount'];

function onLoad(rows) {
  // Reset controls once per upload.
  const c = document.getElementById('controls');
  c.innerHTML = '';

  const years = [...new Set(
    rows.map(r => String(r.Year == null ? '' : r.Year).trim())
      .filter(v => /^\d+$/.test(v))
  )].sort((a, b) => Number(b) - Number(a));

  const yl = document.createElement('label');
  yl.textContent = 'Year ';
  const sel = document.createElement('select');
  sel.id = 'year';
  years.forEach(y => {
    const o = document.createElement('option');
    o.value = y; o.textContent = y;
    sel.appendChild(o);
  });
  if (years.length) sel.value = years[0]; // latest year
  sel.onchange = refresh;
  yl.appendChild(sel);
  c.appendChild(yl);

  const ml = document.createElement('label');
  ml.textContent = ' Month (1-3) ';
  const mi = document.createElement('input');
  mi.id = 'month';
  mi.type = 'number';
  mi.min = '1';
  mi.max = '3';
  mi.value = '3';
  mi.onchange = refresh;
  ml.appendChild(mi);
  c.appendChild(ml);
}

function calculate(rows) {
  if (!rows || !rows.length) return [];

  const missing = REQUIRED.filter(col => !(col in rows[0]));
  if (missing.length) {
    throw new Error('Missing required column(s): ' + missing.join(', '));
  }

  const yearSel = document.getElementById('year');
  const monthIn = document.getElementById('month');
  const year = yearSel ? yearSel.value : '';
  let month = monthIn ? parseInt(monthIn.value, 10) : 3;
  if (!(month >= 1 && month <= 3)) month = 3;

  const issues = [];
  const data = Object.create(null); // dept -> [jan, feb, mar]
  let ignored = 0;

  rows.forEach((r, i) => {
    const amtRaw = String(r.Amount == null ? '' : r.Amount).trim();
    const amt = Number(amtRaw);
    if (amtRaw === '' || !isFinite(amt)) {
      ignored++;
      return;
    }
    const y = String(r.Year == null ? '' : r.Year).trim();
    if (y !== year) return;
    const m = parseInt(String(r.Month == null ? '' : r.Month).trim(), 10);
    if (!(m >= 1 && m <= 3) || m > month) return;
    const dept = String(r.Department == null ? '' : r.Department).trim();
    if (!dept) { ignored++; return; }
    if (!data[dept]) data[dept] = [0, 0, 0];
    data[dept][m - 1] += amt;
  });

  if (ignored) {
    document.getElementById('issues').textContent =
      'Ignored ' + ignored + ' row(s) with blank or nonnumeric amounts.';
  }

  const depts = Object.keys(data).sort((a, b) => a.localeCompare(b));
  const out = [];
  const tot = [0, 0, 0];
  depts.forEach(d => {
    const v = data[d];
    v.forEach((x, i) => { tot[i] += x; });
    out.push({
      Department: d,
      Jan: v[0],
      Feb: v[1],
      Mar: v[2],
      Total: v[0] + v[1] + v[2]
    });
  });
  out.push({
    Department: 'Total',
    Jan: tot[0],
    Feb: tot[1],
    Mar: tot[2],
    Total: tot[0] + tot[1] + tot[2]
  });

  const grand = tot[0] + tot[1] + tot[2];
  document.getElementById('summary').textContent =
    'Total Q1 spending (' + year + '): ' + grand;

  return out;
}

const refresh = D.start(calculate, onLoad);
