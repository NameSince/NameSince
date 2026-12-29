// Extract SSA Actuarial Study 120, Table 7 (cohort life tables) lx values into a CSV.
// Run by hand once: pdftotext -layout data/raw/lifetables/as120.pdf /tmp/as120.txt && node scripts/extract-lifetables.mjs /tmp/as120.txt data/raw/lifetables/as120-table7-lx.csv
import fs from 'node:fs';
const lines = fs.readFileSync(process.argv[2], 'utf8').split('\n');
let cohort = null, started = false; const out = new Map();
const num = String.raw`([\d.,]+)`;
const row = new RegExp(String.raw`^\s*(\d+)\s+([\d.]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d.]+)\s+(\d+)\s+([\d.]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d.]+)\s*$`);
for (const l of lines) {
  const m = l.match(/^Year of Birth (\d{4})/);
  if (m) { cohort = +m[1]; started = true; continue; }
  if (started && /Table 8/.test(l)) break;
  if (!cohort) continue;
  const t = l.trim().split(/\s+/);
  if (!/^\d+$/.test(t[0]) || !/^0\.\d+$|^1\.0+$/.test(t[1] || '')) continue;
  const j = t.findIndex((v, i) => i >= 4 && v === t[0] && /^0\.\d+$|^1\.0+$/.test(t[i + 1] || ''));
  if (j < 0) throw new Error(`no female part: ${l}`);
  const n = (s) => +s.replace(/,/g, '');
  if (!out.has(cohort)) out.set(cohort, { M: [], F: [] });
  const c = out.get(cohort);
  c.M[+t[0]] = n(t[2]); c.F[+t[0]] = n(t[j + 2]);
}
let csv = 'cohort,sex,age,lx\n';
for (const [k, c] of [...out].sort((a, b) => a[0] - b[0])) for (const s of ['M', 'F']) {
  const a = c[s];
  for (let x = 0; x < a.length; x++) { if (a[x] == null) throw new Error(`gap ${k}${s}${x}`); csv += `${k},${s},${x},${a[x]}\n`; }
  for (let x = 1; x < a.length; x++) if (!(a[x] <= a[x - 1])) throw new Error(`not decreasing ${k}${s}${x}`);
  console.error(k, s, 'ages 0-' + (a.length - 1), 'l0', a[0], 'l80', a[80]);
}
fs.writeFileSync(process.argv[3], csv);
