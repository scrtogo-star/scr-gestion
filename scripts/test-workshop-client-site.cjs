const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
const names = ['resolveWorkshopClientSite', 'assertWorkshopAssetOwner', 'parseWorkshopEquipmentCodes', 'buildWorkshopOrderBatch'];
const functions = names.map((name) => {
  const start = source.indexOf(`function ${name}(`);
  return source.slice(start, source.indexOf('\nfunction ', start + 1));
}).join('\n');
const client = { id: 'c1', name: 'Client Test' };
let created = 0;
let open = false;
const context = vm.createContext({
  crypto: require('node:crypto'),
  sqlValue: (value) => `'${value}'`,
  sqliteGet(sql) {
    if (sql.includes('FROM clients')) return sql.includes("'c1'") ? client : null;
    if (sql.includes('FROM client_sites')) return { id: 's1', clientId: sql.includes("'wrong'") ? 'c2' : 'c1', name: 'Usine' };
    if (sql.includes('FROM workshop_pickups')) return { clientName: sql.includes("'wrong'") ? 'Autre' : client.name, clientSignature: 'signature', technicianSignature: 'signature' };
    if (sql.includes("'EXT-OTHER'")) return { id: 'other', assetCode: 'EXT-OTHER', clientId: 'c2', clientName: 'Autre' };
    if (sql.includes("'EXT-OWN'")) return { id: 'own', assetCode: 'EXT-OWN', clientId: 'c1', siteId: 's1', clientName: client.name };
    return null;
  },
  normalizeAssetCode: (value) => String(value).trim().toUpperCase(),
  normalizeEquipmentAsset: (value) => value,
  findOpenWorkshopOrder: () => open ? { workOrderNumber: 'AT-TEST' } : null,
  nextWorkshopNumber: () => 'AT-TEST',
  canSeeCommercial: (user) => user.role === 'manager',
  getOrCreateEquipmentAssetFromWorkshop(body) { created++; return { ...body, id: 'new' }; },
});
vm.runInContext(functions, context);
const body = { clientId: 'c1', siteId: 's1', clientName: 'Faux nom', reason: 'Maintenance', equipmentCodesText: 'EXT-OWN', pickupId: 'pickup' };
const technician = { id: 'tech', role: 'technician' };
const resolved = context.resolveWorkshopClientSite(body);
assert.equal(resolved.clientName, client.name);
assert.equal(resolved.siteAddress, 'Usine');
assert.throws(() => context.resolveWorkshopClientSite({ ...body, siteId: 'wrong' }), /site/);
assert.throws(() => context.resolveWorkshopClientSite({ ...body, clientId: 'missing' }), /Client/);
const manual = context.resolveWorkshopClientSite({ clientId: '__other', siteId: '__other', clientName: ' Nouveau ', siteAddress: ' Site ' });
assert.equal(manual.clientId, '');
assert.equal(manual.siteId, '');
assert.equal(manual.clientName, 'Nouveau');
const { order, items } = context.buildWorkshopOrderBatch({ ...body, assignedUserId: 'someone-else' }, technician);
assert.equal(order.clientId, 'c1');
assert.equal(order.siteId, 's1');
assert.equal(order.pickupId, 'pickup');
assert.equal(order.assignedUserId, 'tech');
assert.equal(items.length, 1);
assert.equal(created, 0);
assert.throws(() => context.buildWorkshopOrderBatch({ ...body, equipmentCodesText: 'EXT-NEW\nEXT-OTHER' }, technician), /appartient/);
assert.equal(created, 0, 'An invalid lot must not create preceding new equipment');
assert.throws(() => context.buildWorkshopOrderBatch({ ...body, pickupId: 'wrong' }, technician), /bon de retrait/);
open = true;
assert.throws(() => context.buildWorkshopOrderBatch(body, technician), /deja en atelier/);
assert.equal(created, 0);
console.log('PASS: client/site resolution, manual entry, ownership, signed pickup, assignment and duplicate reception checks. No application data modified.');
