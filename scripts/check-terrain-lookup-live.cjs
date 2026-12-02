// Read-only verification of the deployed fallback against the live database.
const fs = require('node:fs');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const source = fs.readFileSync('/app/server.js', 'utf8');
let bytes = 0;
const query = sql => {
  const result = spawnSync('sqlite3', ['-readonly', '-json', '/app/data/scr.sqlite', sql], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr);
  bytes = Buffer.byteLength(result.stdout);
  return JSON.parse(result.stdout || '[]');
};
const context = vm.createContext({ parseJsonField: JSON.parse, sqliteAll: query,
  sqliteGet: sql => query(sql)[0], sqlValue: s => "'" + s.replaceAll("'", "''") + "'" });
for (const name of ['normalizeAssetCode', 'assetLookupCandidates', 'compactAssetCode', 'equipmentAssetMatchesLookup']) {
  const start = source.indexOf(`function ${name}(`);
  vm.runInContext(source.slice(start, source.indexOf('\nfunction ', start + 1)), context);
}
const start = source.indexOf('        const lookupRows = sqliteAll(');
assert(start > 0, 'Fix not deployed');
const block = source.slice(start, source.indexOf('\n      }', start));
for (const code of ['PMOB-015', 'EXTBBLOMEPMOB015']) {
  const scope = vm.createContext({ ...context, code, assetRow: null });
  vm.runInContext(block, scope);
  if (code === 'PMOB-015') assert.equal(scope.assetRow, null);
  else assert.equal(scope.assetRow.assetCode, 'EXT-BBLOME-PMOB-015');
  console.log(JSON.stringify({ code, matched: scope.assetRow?.assetCode || null, lastQueryBytes: bytes, bufferLimit: 1048576 }));
}
