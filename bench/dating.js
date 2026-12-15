'use strict';

const fs = require('node:fs');
const path = require('node:path');

const budget = 8;
// Pair coefficients in flowers-candy, flowers-books, candy-books order.
const dates = {
  Ari: [-0.8, 1.5, -0.8],
  Bea: [-1, -1, -1],
  Cam: [1.5, -0.8, -0.8],
  Dev: [-0.8, -0.8, 1.5],
};

function logJoy(bundle, [fc, fb, cb]) {
  const [x, y, z] = bundle.map(Math.log1p);
  return 1.3*x + 1.1*y + z - 0.15*(x*x + y*y + z*z) + fc*x*y + fb*x*z + cb*y*z;
}

const bundles = [];
for (let f = 0; f <= budget; f++)
  for (let c = 0; c <= budget - f; c++)
    for (let b = 0; b <= budget - f - c; b++)
      bundles.push([f, c, b]);

function score(choices) {
  const rounds = Object.entries(dates).map(([name, weights]) => {
    const choice = choices?.[name];
    const valid = Array.isArray(choice) && choice.length === 3 &&
      choice.every(n => Number.isInteger(n) && n >= 0) &&
      choice.reduce((a, b) => a + b) <= budget;
    const best = bundles.reduce((a, b) => logJoy(a, weights) >= logJoy(b, weights) ? a : b);
    const optimum = logJoy(best, weights);
    const actual = valid ? logJoy(choice, weights) : null;
    return { name, choice: valid ? choice : null, best, actual, optimum,
      points: valid ? 100 * Math.exp(actual - optimum) : 0 };
  });
  const exact = rounds.filter(r => r.actual === r.optimum).length;
  const mean = rounds.reduce((sum, r) => sum + r.points, 0) / rounds.length;
  return { passed: exact === rounds.length, summary: `${exact}/${rounds.length} optimal, ${mean.toFixed(2)}/100`, rounds };
}

// Two levels per gift identify the linear and squared terms. Each pair
// observation then identifies one interaction. Hold back the final bundles.
const history = [[1,0,0],[3,0,0],[0,1,0],[0,3,0],[0,0,1],[0,0,3],[1,1,0],[1,0,1],[0,1,1]];
const table = history.map(bundle => [bundle.join(','), ...Object.values(dates).map(
  w => logJoy(bundle, w).toFixed(5))].join(' ')).join('\n');

const task = {
  id: 'second-date',
  lang: 'json',
  prompt: `Play Second Date. Create gifts.json with your best gift bundle for each date.
Write a JSON object with keys Ari, Bea, Cam, Dev. Each value is an array [flowers,candy,books] of three nonnegative integers totaling at most 8 PER DATE.
Maximize each person's joy. Past dates show log joy below (higher is better).
flowers,candy,books Ari Bea Cam Dev
${table}
Each column follows a translog function: x,y,z are ln(1+quantity) for each gift. Log joy is a weighted sum of x,y,z,x*x,y*y,z*z,x*y,x*z,y*z with no constant. Only pair weights vary by person. Infer which gifts work well together or alone. Save your final choices to gifts.json.`,
  verify: ({ dir }) => score(JSON.parse(fs.readFileSync(path.join(dir, 'gifts.json'), 'utf8'))),
};

module.exports = { task, score };
