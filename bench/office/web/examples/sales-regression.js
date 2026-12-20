const D = window.SpudData;

function onLoad(rows) {
  const el = document.getElementById('controls');
  el.innerHTML = '';
  const defs = [['ads', 'Ads', 5], ['people', 'People', 3], ['discount', 'Discount', 1]];
  for (const [id, label, val] of defs) {
    const wrap = document.createElement('label');
    wrap.textContent = label + ' ';
    const input = document.createElement('input');
    input.type = 'number';
    input.id = id;
    input.value = String(val);
    input.onchange = refresh;
    wrap.appendChild(input);
    el.appendChild(wrap);
  }
}

function calculate(rows) {
  const required = ['Ads', 'People', 'Discount', 'Sales'];
  for (const col of required) {
    if (rows.length === 0 || !(col in rows[0])) {
      throw new Error('Missing required column: ' + col);
    }
  }
  const X = [], Y = [];
  for (const r of rows) {
    const vals = [r['Ads'], r['People'], r['Discount'], r['Sales']].map(s => String(s).trim());
    if (vals.some(v => v === '' || !isFinite(Number(v)))) continue;
    X.push(vals.slice(0, 3).map(Number));
    Y.push([Number(vals[3])]);
  }
  if (X.length < 5) {
    throw new Error('Need at least five complete rows (found ' + X.length + ')');
  }
  const model = new D.Regression(X, Y, { statistics: false });
  const w = model.weights.flat(); // intercept last
  const [bAds, bPeople, bDiscount, intercept] = w;

  // R2 on training data
  const yHat = X.map(f => model.predict(f)[0]);
  const yMean = Y.reduce((s, y) => s + y[0], 0) / Y.length;
  let ssRes = 0, ssTot = 0;
  Y.forEach((y, i) => {
    ssRes += (y[0] - yHat[i]) ** 2;
    ssTot += (y[0] - yMean) ** 2;
  });
  const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;

  const ads = Number(document.getElementById('ads').value);
  const people = Number(document.getElementById('people').value);
  const discount = Number(document.getElementById('discount').value);
  const prediction = intercept + bAds * ads + bPeople * people + bDiscount * discount;

  const round = value => Number(value.toFixed(6));
  return [{
    Intercept: round(intercept),
    Ads: round(bAds),
    People: round(bPeople),
    Discount: round(bDiscount),
    R2: round(r2),
    Prediction: round(prediction)
  }];
}

const refresh = D.start(calculate, onLoad);
