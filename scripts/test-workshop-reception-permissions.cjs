const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
const permissionStart = source.indexOf('function canManageDirectionScope(');
const permission = source.slice(permissionStart, source.indexOf('\nfunction ', permissionStart + 1));

(async () => {
  for (const route of ['/api/workshop', '/api/workshop-orders']) {
    const start = source.indexOf(`    if (pathname === "${route}" && req.method === "POST")`);
    assert.ok(start >= 0);
    const handler = source.slice(start, source.indexOf('\n    if (pathname', start + 1));
    for (const role of ['technician', 'sales', 'accountant', 'client', 'manager', 'admin', 'super_admin']) {
      let bodyReads = 0;
      let response;
      const context = vm.createContext({
        pathname: route, req: { method: 'POST' }, res: {}, user: { role },
        userBaseRole: (user) => user.role,
        send: (_res, status, body) => { response = { status, body }; },
        readBody: async () => { bodyReads++; return {}; },
        buildWorkshopItem: () => { throw new Error('AUTHORIZED'); },
        buildWorkshopOrderBatch: () => { throw new Error('AUTHORIZED'); },
        workshopWriteTransaction: callback => callback(),
      });
      const run = vm.runInContext(`${permission}\n(async () => {${handler}})()`, context);
      if (['manager', 'admin', 'super_admin'].includes(role)) {
        await assert.rejects(run, /AUTHORIZED/);
        assert.equal(bodyReads, 1);
      } else {
        await run;
        assert.equal(response.status, 403, `${role} must be blocked on ${route}`);
        assert.equal(bodyReads, 0, 'Reject before reading or processing equipment');
      }
    }
  }
  console.log('PASS: both workshop creation endpoints deny technician, sales, accountant and client; allow Direction/admin roles.');
})().catch((error) => { console.error(error); process.exitCode = 1; });
