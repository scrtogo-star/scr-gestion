const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('public/app.js', 'utf8');
const start = source.indexOf('function employeeBadgeFor(');
const end = source.indexOf('function employeeCompleteness(', start);
const state = {
  users: [{ id: 'u1', name: 'Compte existant', matricule: 'SCR-T-001', active: false }],
  personnelBadges: [
    { id: 'b1', userId: 'u1', matricule: 'SCR-T-001', status: 'actif' },
    { id: 'b4', userId: '', employeeName: 'Employe test 4', matricule: 'SCR-T-004', status: 'actif' },
    { id: 'b9', userId: '', employeeName: 'Employe test 9', matricule: 'SCR-T-009', status: 'actif' }
  ]
};
const original = JSON.stringify(state);
const context = vm.createContext({ state, normalizeSearch: (value) => String(value).toLowerCase() });
vm.runInContext(source.slice(start, end), context);
const directory = context.personnelDirectory();
assert.equal(directory.length, 3);
assert.equal(directory[0].active, false);
for (const matricule of ['SCR-T-004', 'SCR-T-009']) {
  const employee = directory.find((item) => item.matricule === matricule);
  assert.ok(employee);
  assert.equal(context.employeeBadgeFor(employee).matricule, matricule);
  assert.equal(employee.email, '');
}
assert.equal(JSON.stringify(state), original);
state.personnelBadges[0].userId = '';
assert.equal(context.personnelDirectory().length, 3, 'Matricule matching must not duplicate the employee');
console.log('PASS personnel directory: badge-only employees visible, existing accounts preserved, no state mutation or duplicate linked employee');
