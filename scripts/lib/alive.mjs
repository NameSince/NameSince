// §13 estimates: babies with a name still alive today, from SSA Actuarial Study 120 Table 7
// (cohort life tables, lx = survivors per 100,000 births, one table per birth decade 1900-2100).
import fs from 'node:fs';

export const LIFE_FILE = 'data/raw/lifetables/as120-table7-lx.csv';
export const ALIVE_NOTE = 'Estimate using SSA baby names and SSA cohort life tables (Actuarial Study 120). Does not count immigration, emigration or name changes.';

// -> { M: Map<decade, Float64Array(120)>, F: ... } or null when the file is absent (feature off)
export function loadLifeTables(file = LIFE_FILE) {
  if (!fs.existsSync(file)) return null;
  const lt = { M: new Map(), F: new Map() };
  for (const line of fs.readFileSync(file, 'utf8').trim().split('\n').slice(1)) {
    const [c, s, a, l] = line.split(',');
    if (!lt[s].has(+c)) lt[s].set(+c, new Float64Array(120));
    lt[s].get(+c)[+a] = +l;
  }
  return lt;
}

// survivors per 1 baby born in birthYear reaching exact age; decades blended linearly, before 1900 uses 1900
export function survival(lt, sex, birthYear, age) {
  if (age < 0 || age > 119) return 0;
  const y = Math.min(Math.max(birthYear, 1900), 2100);
  const c0 = Math.floor(y / 10) * 10;
  const c1 = Math.min(c0 + 10, 2100);
  const w = c1 === c0 ? 0 : (y - c0) / 10;
  const a = lt[sex].get(c0)[age], b = lt[sex].get(c1)[age];
  return (a * (1 - w) + b * w) / 100000;
}

// sets rec.alive = { n, F, M, avg, median } for every name; ages are refYear - birth year
export function addAlive(model, lt, refYear = model.buildYear) {
  const { firstYear, Y } = model;
  const surv = { F: new Float64Array(Y), M: new Float64Array(Y) };
  for (const s of ['F', 'M']) for (let i = 0; i < Y; i++) surv[s][i] = survival(lt, s, firstYear + i, refYear - (firstYear + i));
  for (const rec of model.names.values()) {
    const byAge = new Float64Array(Y);
    const out = { F: 0, M: 0 };
    for (const s of ['F', 'M']) {
      const arr = rec[s]; if (!arr) continue;
      for (let i = 0; i < Y; i++) if (arr[i]) { const v = arr[i] * surv[s][i]; out[s] += v; byAge[i] += v; }
    }
    const n = out.F + out.M;
    let sum = 0;
    for (let i = 0; i < Y; i++) sum += byAge[i] * (refYear - (firstYear + i));
    let median = 0;
    if (n > 0) { let acc = 0; for (let i = Y - 1; i >= 0; i--) { acc += byAge[i]; if (acc >= n / 2) { median = refYear - (firstYear + i); break; } } }
    rec.alive = { n, F: out.F, M: out.M, avg: n > 0 ? sum / n : 0, median };
  }
  model.aliveRef = refYear;
}

// "about" numbers: 4.1 million, 412,000, 3,850, 120; under 10 -> 'fewer than 10'
export function aboutCount(n) {
  if (n < 10) return 'fewer than 10';
  if (n >= 1e6) return `${(Math.round(n / 1e5) / 10).toLocaleString('en-US')} million`;
  const mag = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 2);
  return (Math.round(n / mag) * mag).toLocaleString('en-US');
}
