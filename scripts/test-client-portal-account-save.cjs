const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('public/app.js', 'utf8');
const fn = source.match(/^async function saveClientPortalAccount\([^]*?^\}/m)[0];

async function test(failure) {
  const message = { setAttribute() {} };
  const button = { disabled: false };
  let resets = 0, renders = 0, calls = 0, alerts = 0;
  const form = {
    dataset: {},
    elements: {
      resetPassword: { checked: false },
      clientId: { selectedOptions: [{ textContent: 'Client DEMO' }] },
      siteId: { selectedOptions: [] }
    },
    querySelector: () => button,
    reset: () => resets++
  };
  const state = { users: [], clientPortalAccess: [] };
  const context = vm.createContext({
    state, document: { querySelector: () => message },
    FormData: class { *[Symbol.iterator]() { yield ['email', 'demo@example.test']; } },
    window: { alert: () => alerts++ }, renderUsers: () => renders++,
    api: async (url, options) => {
      calls++;
      assert.equal(url, '/api/client-portal/accounts');
      assert.equal(options.method, 'POST');
      await new Promise(resolve => setImmediate(resolve));
      if (failure) throw new Error('Load failed');
      return { user: { id: 'demo-user', email: 'demo@example.test' }, access: { id: 'demo-access' }, created: true, temporaryPassword: 'DEMO-only' };
    }
  });
  vm.runInContext(fn, context);
  const event = { preventDefault() {}, currentTarget: form };
  await Promise.all([context.saveClientPortalAccount(event), context.saveClientPortalAccount(event)]);
  assert.equal(calls, 1, 'double submission blocked; no follow-up GET');
  assert.equal(button.disabled, false);
  assert.equal(resets, failure ? 0 : 1);
  assert.equal(renders, failure ? 0 : 1);
  assert.equal(alerts, failure ? 0 : 1);
  assert.equal(state.users.length, failure ? 0 : 1);
  assert.equal(state.clientPortalAccess.length, failure ? 0 : 1);
  assert.match(message.textContent, failure ? /n'a pas pu être confirmé/ : /Accès client enregistré/);
}

(async () => {
  await test(false);
  await test(true);
  console.log('PASS portal account confirmation, no refresh dependency, double-submit guard, network error preserves form');
})().catch(error => { console.error(error); process.exitCode = 1; });
