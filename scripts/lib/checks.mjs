// Safety checks (blueprint §7). Any error => build exits 1 and last year's site stays up.
export const FILE_LIMIT = 19500;
export const MIN_ROWS_LATEST = 25000;

export function runChecks(model) {
  const errors = [];
  const { latestYear, firstYear, totals, issues = {} } = model;
  if (!(model.rowsLatest > MIN_ROWS_LATEST)) errors.push(`Latest year ${latestYear} has ${model.rowsLatest} rows (need > ${MIN_ROWS_LATEST}).`);
  const li = latestYear - firstYear;
  if (li < 1) errors.push('Need at least two years of data to compare national totals.');
  else {
    const cur = totals.F[li] + totals.M[li], prev = totals.F[li - 1] + totals.M[li - 1];
    const diff = prev ? Math.abs(cur - prev) / prev : 1;
    if (diff > 0.10) errors.push(`National total ${latestYear} (${cur}) differs ${(diff * 100).toFixed(1)}% from ${latestYear - 1} (${prev}); limit 10%.`);
  }
  if (issues.badNames?.length) errors.push(`Bad names (must be 2+ letters, letters only): ${issues.badNames.join('; ')}`);
  if (issues.testRows?.length) errors.push(`TEST records found in data: ${issues.testRows.join('; ')}`);
  if (model.states && issues.missingStates?.length) errors.push(`State file is missing ${issues.missingStates.length} of 51 states: ${issues.missingStates.join(', ')}`);
  const filter = issues.filter || [];
  if (!filter.length) errors.push('Filter list data/filter.txt is missing or empty.');
  const leaked = filter.filter(f => model.names.has(f));
  if (leaked.length) errors.push(`Filtered names still present: ${leaked.join(', ')}`);
  for (const [slug, rec] of model.names) if (!/^[a-z]{2,}$/.test(slug) || !/^[A-Za-z]{2,}$/.test(rec.name)) { errors.push(`Bad name in model: ${rec.name}`); break; }
  for (const rec of model.names.values()) if (rec.alive && !(rec.alive.n <= rec.total)) { errors.push(`Alive estimate for ${rec.name} (${Math.round(rec.alive.n)}) is more than total babies (${rec.total}).`); break; }
  return errors;
}

export function checkFileCount(n) {
  return n >= FILE_LIMIT ? [`Output has ${n} files; must be under ${FILE_LIMIT} (Cloudflare Pages limit 20,000).`] : [];
}
