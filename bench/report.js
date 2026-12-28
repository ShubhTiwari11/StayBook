const assert = require('node:assert/strict');
const sum = xs => xs.reduce((a, b) => a + b, 0);
const results = [];
for (const file of process.argv.length > 2 ? process.argv.slice(2) : ['baseline', 'indexed', 'cold', 'warm']) {
  const { mode, rows } = require(`./${file}.json`);
  for (const workload of new Set(rows.map(r => r.workload))) {
    for (const c of [1, 8]) {
      const trials = rows.filter(r => r.workload === workload && r.concurrency === c);
      assert.deepEqual(trials.map(r => r.trial), [0, 1, 2]);
      const times = trials.flatMap(r => r.times).sort((a, b) => a - b);
      const n = times.length;
      const total = field => sum(trials.map(r => r[field]));
      const p = k => times[Math.ceil(n * k / 100) - 1];
      const row = {
        mode, workload, c, n, mean: sum(times) / n, p50: p(50), p95: p(95), p99: p(99),
        rps: n * 1000 / total('elapsed'), errorPct: total('errors') * 100 / n,
        commandsPerReq: total('dbCommands') / n, dbMsPerReq: total('dbMs') / n,
        hits: total('hits'), misses: total('misses'), seconds: total('elapsed') / 1000,
      };
      const base = results.find(r => r.mode === 'baseline' && r.c === c && r.workload === workload);
      if (base) {
        row.meanReductionPct = 100 * (1 - row.mean / base.mean);
        row.rpsGainPct = 100 * (row.rps / base.rps - 1);
      }
      results.push(row);
    }
  }
}
const fields = [...new Set(results.flatMap(Object.keys))];
console.log(fields.join(','));
for (const row of results) {
  console.log(fields.map(k => typeof row[k] === 'number' ? +row[k].toFixed(3) : row[k]).join(','));
}
