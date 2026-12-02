const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('server.js', 'utf8');
const start = source.indexOf('function qrLabelTechnicalText(');
const context = vm.createContext({});
vm.runInContext(source.slice(start, source.indexOf('\nfunction ', start + 1)), context);
for (const [type, expected] of [['Extincteur poudre ABC 6kg', 'Extincteur poudre ABC'], ['Extincteur eau 9 L', 'Extincteur eau'], ['Extincteur CO₂ 5 kg', 'Extincteur CO₂'], ['RIA DN25', 'RIA DN25']]) {
  const asset = {equipmentType: type, capacity: '6 kg', assetCode: 'EXT-CCTJ-001'};
  const hidden = context.qrLabelTechnicalText(asset, false);
  assert.equal(hidden.capacity, '');
  assert.equal(hidden.equipmentType, expected);
  assert.equal(context.qrLabelTechnicalText(asset, true).equipmentType, type);
  assert.equal(context.qrLabelTechnicalText(asset, true).capacity, '6 kg');
  assert.equal(asset.capacity, '6 kg');
  assert.equal(asset.assetCode, 'EXT-CCTJ-001');
}
assert.ok(source.includes('searchParams.get("showCapacity") === "1"'));
console.log('OK: capacity hidden by default, optional display, embedded capacities removed, source unchanged.');
