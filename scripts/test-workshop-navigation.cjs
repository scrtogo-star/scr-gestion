const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('public/app.js', 'utf8');
function fn(name) {
  const start = source.indexOf(`function ${name}(`);
  const next = /\n(?:async )?function /.exec(source.slice(start + 1));
  return source.slice(start, start + 1 + next.index);
}
const state = { selectedWorkshopOrderId: '', workshopOrders: [{ id: 'lot' }] };
const context = vm.createContext({ state });
vm.runInContext(fn('selectedWorkshopOrder'), context);
assert.equal(context.selectedWorkshopOrder(state.workshopOrders), null);
state.selectedWorkshopOrderId = 'lot';
assert.equal(context.selectedWorkshopOrder(state.workshopOrders).id, 'lot');
assert.equal(context.selectedWorkshopOrder([]), null, 'No fallback outside active filter');
state.selectedWorkshopOrderId = '';
assert.equal(context.selectedWorkshopOrder(state.workshopOrders), null, 'Closing must return to list');
const detail = fn('workshopOrderDetail');
assert(detail.indexOf('workshopOrderItemDetail(order, selectedItem)') < detail.indexOf('Équipements du lot'));
assert.equal(detail.split('workshopOrderItemDetail(order, selectedItem)').length, 2);
assert(!fn('workshopTechnicianFocusPanel').includes('slice(0, 6)'));
assert(fn('renderWorkshop').includes('isTechnician && !selectedOrder'));
console.log('PASS workshop navigation: return to lots, filtered selection, treatment above list, all assigned items visible');
