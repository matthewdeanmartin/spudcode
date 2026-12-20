const D = window.SpudData;

function onLoad(rows) {
  const box = document.getElementById('controls');
  box.innerHTML = '';
  const label = document.createElement('label');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.id = 'refunds';
  cb.checked = false;
  cb.onchange = refresh;
  label.appendChild(cb);
  label.appendChild(document.createTextNode(' Include refunds (negative amounts)'));
  box.appendChild(label);
}

function calculate(rows) {
  const issues = document.getElementById('issues');
  const summary = document.getElementById('summary');

  const required = ['ID', 'Date', 'Department', 'Amount'];
  if (rows.length) {
    const missing = required.filter(c => !(c in rows[0]));
    if (missing.length) {
      throw new Error('Missing required column(s): ' + missing.join(', '));
    }
  }

  const allowRefunds = document.getElementById('refunds') && document.getElementById('refunds').checked;
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;

  let rejected = 0;
  const seen = new Set();
  const out = [];

  for (const row of rows) {
    const id = String(row.ID == null ? '' : row.ID).trim();
    const dept = String(row.Department == null ? '' : row.Department).trim();
    const date = String(row.Date == null ? '' : row.Date).trim();
    const rawAmt = String(row.Amount == null ? '' : row.Amount).trim();

    if (!id || !dept) { rejected++; continue; }

    if (!dateRe.test(date)) { rejected++; continue; }
    const [y, m, d] = date.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
      rejected++; continue;
    }

    if (rawAmt === '') { rejected++; continue; }
    const cleaned = rawAmt.replace(/[$,]/g, '').trim();
    if (cleaned === '' || !/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) { rejected++; continue; }
    const amount = Number(cleaned);
    if (!isFinite(amount)) { rejected++; continue; }
    if (amount < 0 && !allowRefunds) { rejected++; continue; }

    if (seen.has(id)) { rejected++; continue; }
    seen.add(id);

    out.push({ ID: id, Date: date, Department: dept, Amount: amount });
  }

  issues.textContent = 'Rejected rows: ' + rejected;
  summary.textContent = 'Valid rows: ' + out.length +
    ' | Total amount: ' + out.reduce((s, r) => s + r.Amount, 0).toFixed(2);

  return out;
}

const refresh = D.start(calculate, onLoad);
