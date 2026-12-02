const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('server.js', 'utf8');
function fn(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0);
  return source.slice(start, source.indexOf('\nfunction ', start + 1));
}
let written = '';
const context = vm.createContext({
  parseJsonField: (s, fallback) => s ? JSON.parse(s) : fallback,
  sqliteGet: () => null,
  sqliteExec: sql => { written = sql; },
  sqlValue: value => `'${String(value).replaceAll("'", "''")}'`
});
vm.runInContext(['normalizeEquipmentFamily', 'normalizeEquipmentAsset', 'insertEquipmentAsset'].map(fn).join('\n'), context);
for (const input of ['Extincteur', 'Extincteurs', ' EXTINCTEUR ', 'extincteurs']) {
  assert.equal(context.normalizeEquipmentFamily(input), 'Extincteurs');
  const asset = { id: 'test', assetCode: 'EXT-TEST-001', equipmentFamily: input, equipmentType: 'Extincteur CO₂', capacity: '5 kg', active: 1 };
  const normalized = context.normalizeEquipmentAsset(asset);
  assert.equal(normalized.equipmentFamily, 'Extincteurs');
  assert.equal(normalized.equipmentType, 'Extincteur CO₂');
  assert.equal(normalized.capacity, '5 kg');
  context.insertEquipmentAsset(asset);
  assert.ok(written.includes("'Extincteurs'"));
  assert.equal(asset.equipmentFamily, input);
}
for (const input of ['RIA', 'PIA', 'Hydrant', 'SSI', 'Extincteur CO₂', '']) {
  assert.equal(context.normalizeEquipmentFamily(input), input);
}
const catalog = vm.createContext({});
vm.runInContext(fs.readFileSync('public/equipment-types.js', 'utf8'), catalog);
assert.equal(catalog.SCR_EQUIPMENT_TYPES.filter(x => x.family === 'Extincteurs').length, 6);
assert.equal(catalog.SCR_EQUIPMENT_TYPES.filter(x => x.family === 'Extincteur').length, 0);
console.log('OK: aliases, legacy reads/writes, unchanged types/capacities, other families and field catalog.');
