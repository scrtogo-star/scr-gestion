const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(require('node:path').join(__dirname, '../server.js'), 'utf8');
const context = vm.createContext({ parseJsonField: JSON.parse });
for (const name of ['normalizeAssetCode', 'assetLookupCandidates', 'compactAssetCode', 'equipmentAssetMatchesLookup']) {
  const start = source.indexOf(`function ${name}(`);
  vm.runInContext(source.slice(start, source.indexOf('\nfunction ', start + 1)), context);
}
const row = { id: 'asset-1', assetCode: 'EXT-BBLOME-PMOB-015', qrCode: '', qrUrl: '', technicalData: '{"previousCodes":["OLD-015"]}' };
for (const code of ['ext-bblome-pmob-015', 'EXTBBLOMEPMOB015', 'OLD-015', 'https://app.scrtogo.com/terrain/?code=EXT-BBLOME-PMOB-015']) {
  assert(context.equipmentAssetMatchesLookup(row, code), code);
}
assert(!context.equipmentAssetMatchesLookup(row, 'PMOB-015'), 'Do not guess a client from a short code');
const start = source.indexOf('        const lookupRows = sqliteAll(');
const end = source.indexOf('\n      }', start);
let fetched = 0;
context.sqliteAll = sql => {
  assert(!/SELECT \*/.test(sql));
  assert(!/photos|history|photoAfter/.test(sql));
  return [row];
};
context.sqliteGet = sql => { fetched++; assert(sql.includes('asset-1')); return { ...row, photos: ['detail-only'] }; };
context.sqlValue = value => `'${value}'`;
context.code = 'OLD-015';
context.assetRow = null;
vm.runInContext(source.slice(start, end), context);
assert.equal(fetched, 1);
assert.equal(context.assetRow.photos[0], 'detail-only');
console.log('PASS: lightweight lookup, aliases, full detail only for match, no ambiguous suffix match');
