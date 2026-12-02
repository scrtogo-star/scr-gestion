const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
const render = source.slice(source.indexOf('function accountingSparePartsHtml()'), source.indexOf('function accountingDossierEventsHtml()'));
const binding = source.slice(source.indexOf('  const filterStock = () =>'), source.indexOf('  document.querySelector("#exportAccountingCsv")'));
const parts = [
  { reference: 'DEMO-01', designation: 'Extincteur eau avec additif 9 litres', supplier: 'MOBIAK', stockQty: 12 },
  { reference: 'DEMO-02', designation: 'Pièce détachée', stockQty: 0, isLowStock: true },
];
const nodes = {
  '#stockSearch': { value: '', addEventListener() {} },
  '#stockAvailability': { value: 'all', addEventListener() {} },
  '#stockResults': {}, '#stockEmpty': {},
};
const rows = parts.map(p => ({dataset: {stockSearch: [p.reference, p.designation, p.supplier].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), stockQty: String(p.stockQty), stockLow: String(Boolean(p.isLowStock))}}));
const context = vm.createContext({ state: {spareParts: parts}, escapeHtml: s => String(s ?? '').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;'), formatMoney: n => String(n), document: {querySelector: s => nodes[s], querySelectorAll: () => rows} });
vm.runInContext(render + binding, context);
vm.runInContext('filterStock()', context);
assert.equal(nodes['#stockResults'].textContent, '2 article(s)');
nodes['#stockSearch'].value = 'pièce';
vm.runInContext('filterStock()', context);
assert.equal(rows[0].hidden, true); assert.equal(rows[1].hidden, false);
nodes['#stockAvailability'].value = 'available';
vm.runInContext('filterStock()', context);
assert.equal(nodes['#stockEmpty'].hidden, false);
nodes['#stockSearch'].value = ''; nodes['#stockAvailability'].value = 'low';
vm.runInContext('filterStock()', context);
assert.equal(rows[1].hidden, false);
const html = vm.runInContext('accountingSparePartsHtml()', context);
assert(!html.includes('span-8'));
assert(html.includes('data-stock-row'));
assert(html.includes('name="description"'));
vm.runInContext(source.slice(source.indexOf('function receiptLineHtml()'), source.indexOf('function accountingReceiptsHtml()')), context);
const receiptHtml = vm.runInContext('receiptLineHtml()', context);
assert(receiptHtml.includes('name="description"'));
assert(receiptHtml.includes('name="observations"'));
const dest = path.join(__dirname, '../output/stock-preview.html');
fs.mkdirSync(path.dirname(dest), {recursive:true});
fs.writeFileSync(dest, `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="../public/styles.css"><title>Stocks - test local</title><body><main style="padding:24px"><h1>Stocks - DEMO</h1>${html}</main><script>${binding}</script></body></html>`);
console.log('PASS recherche accentuée, disponibilité, état vide et disposition. Aperçu:', dest);
