const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const server = fs.readFileSync('server.js', 'utf8');
const app = fs.readFileSync('public/app.js', 'utf8');
const extract = (text, start, end) => text.slice(text.indexOf(start), text.indexOf(end, text.indexOf(start)));
const context = { URL, decodeURIComponent };
vm.createContext(context);
vm.runInContext(extract(server, 'function normalizeAssetCode(', 'function assetLookupCandidates(') + extract(server, 'function parseWorkshopEquipmentCodes(', 'function buildWorkshopOrderBatch('), context);
const parse = value => Array.from(context.parseWorkshopEquipmentCodes({ equipmentCodesText: value }));
assert.deepEqual(parse('ext-a-001\nhttps://app.scrtogo.com/?code=EXT-A-001\nhttps://app.scrtogo.com/#equipment/EXT-A-002'), ['EXT-A-001', 'EXT-A-002']);
assert.throws(() => parse('https://app.scrtogo.com/'), /Lien QR/);
assert.throws(() => parse(Array.from({length: 151}, (_, i) => `EXT-${i}`).join('\n')), /150/);
const fields = {
  '#workshopBatchQr': { value: 'EXT-A-001', isConnected: true, focus() {} },
  "#workshopBatchForm [name='equipmentCodesText']": { value: '', dispatchEvent() {} },
  '#workshopBatchQrMessage': {}, '#addWorkshopBatchQr': { disabled: false },
  '#workshopBatchClientSelect': { value: 'c1' }, '#workshopBatchClientName': { value: 'Client' },
  '#workshopBatchSiteSelect': { value: 's1' }
};
Object.assign(context, { document: { querySelector: key => fields[key] }, Event: class {}, normalizeSearch: s => String(s).toLowerCase(), api: async () => ({asset: {assetCode: 'EXT-A-001', clientId: 'c1', siteId: 's1', clientName: 'Client'}}) });
vm.runInContext(extract(app, 'function normalizeLookupCode(', 'function renderEquipmentBuilder(') + extract(app, 'async function addWorkshopBatchQr(', 'async function saveWorkshopBatch('), context);
(async () => {
  await context.addWorkshopBatchQr();
  assert.equal(fields["#workshopBatchForm [name='equipmentCodesText']"].value, 'EXT-A-001');
  fields['#workshopBatchQr'].value = 'EXT-A-001';
  await context.addWorkshopBatchQr();
  assert.match(fields['#workshopBatchQrMessage'].textContent, /déjà/);
  fields['#workshopBatchClientSelect'].value = 'c2';
  await context.addWorkshopBatchQr();
  assert.match(fields['#workshopBatchQrMessage'].textContent, /autre client/);
  assert.equal(fields['#addWorkshopBatchQr'].disabled, false);
  console.log('PASS: QR URL parsing, deduplication, explicit batch limit, add equipment, duplicate and wrong-client rejection.');
})().catch(error => { console.error(error); process.exitCode = 1; });
