const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('server.js', 'utf8');
const start = source.indexOf('function allowedReportStatusTransition(');
const end = source.indexOf('\nfunction ', start + 1);
let published = false;
const ctx = vm.createContext({
  reportStatuses: ['Valide', 'Correction demandee', 'Brouillon', 'Soumis validation'],
  isTechnician: u => u.role === 'technician',
  canManageDirectionScope: u => u.role === 'manager',
  portalPublicationState: () => published
});
vm.runInContext(source.slice(start, end), ctx);
const r = { id: 'report', status: 'Valide', technicianId: 'tech', typeDetails: {} };
const manager = { role: 'manager' };
assert.equal(ctx.allowedReportStatusTransition(r, manager, 'Correction demandee'), 'Correction demandee');
published = true;
assert.equal(ctx.allowedReportStatusTransition(r, manager, 'Correction demandee'), '');
published = false;
assert.equal(ctx.allowedReportStatusTransition({...r, typeDetails: {_mainReportId: 'main'}}, manager, 'Correction demandee'), '');
assert.equal(ctx.allowedReportStatusTransition(r, {role: 'technician', id: 'tech'}, 'Correction demandee'), '');
assert.equal(ctx.allowedReportStatusTransition(r, {role: 'client'}, 'Correction demandee'), '');
assert.equal(ctx.allowedReportStatusTransition({...r, status: 'Correction demandee'}, manager, 'Soumis validation'), 'Soumis validation');
assert.equal(ctx.allowedReportStatusTransition({...r, status: 'Soumis validation'}, manager, 'Valide'), 'Valide');
assert.equal(ctx.allowedReportStatusTransition({...r, status: 'Correction demandee'}, manager, 'Valide'), '');
const app = fs.readFileSync('public/app.js', 'utf8');
const uiStart = app.indexOf('function reportStatusActions(');
const ui = vm.createContext({roleCanManageDirectionScope: () => true, roleIsTechnician: () => false});
vm.runInContext(app.slice(uiStart, app.indexOf('\nasync function ', uiStart)), ui);
assert.equal(ui.reportStatusActions(r)[0].label, 'Rouvrir pour correction');
assert.equal(ui.reportStatusActions({...r, portalPublished: true}).length, 0);
assert.equal(ui.reportStatusActions({...r, typeDetails: {_mainReportId: 'main'}}).length, 0);
assert.equal(ui.reportStatusActions({...r, status: 'Correction demandee'})[0].status, 'Soumis validation');
console.log('OK: Direction-only reopen, published/linked protection, resubmission and revalidation.');
