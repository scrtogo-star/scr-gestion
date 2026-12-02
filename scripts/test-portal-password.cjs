const fs = require('fs'), vm = require('vm'), assert = require('assert/strict'), crypto = require('crypto');
const source = fs.readFileSync(process.env.SERVER_FILE || 'server.js', 'utf8');
const extract = name => {
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf('\nfunction ', start + 1);
  const asyncEnd = source.indexOf('\nasync function ', start + 1);
  return source.slice(source.slice(start - 6, start) === 'async ' ? start - 6 : start, Math.min(...[end, asyncEnd].filter(n => n > start)));
};
(async () => {
  let body, response, blocked = false, writes = 0, failures = 0;
  const sessions = new Map([['old', {userId:'bb'}], ['other', {userId:'bb'}], ['unrelated', {userId:'other'}]]);
  const ctx = vm.createContext({ crypto, Buffer, Date, sessions, SESSION_TTL_MS: 3600000,
    loginBlocked: () => blocked, readBody: async () => body,
    sqliteGet: () => ({ passwordHash: ctx.hashPassword('old-password-123') }),
    sqlValue: v => JSON.stringify(v), sqliteExec: sql => { writes++; assert.match(sql, /passwordChangeRequired = 0/); },
    noteFailedLogin: () => failures++, clearLoginAttempts: () => {}, recordSecurityEvent: () => {},
    sessionCookie: (req, token) => `session=${token}`, send: (req, status, data, headers) => response = {status, data, headers}
  });
  for (const name of ['hashPassword', 'verifyPassword', 'handlePasswordChange']) vm.runInContext(extract(name), ctx);
  const user = {id:'bb', email:'bb@example.test', passwordChangeRequired:true};
  const run = async payload => { body=payload; await ctx.handlePasswordChange({}, {}, user); return response.status; };
  assert.equal(await run({currentPassword:'wrong', newPassword:'new-password-123', confirmPassword:'new-password-123'}),400);
  assert.equal(failures,1); assert.equal(writes,0); assert.equal(sessions.size,3);
  for (const [next, confirm] of [['short','short'], ['new-password-123','different'], ['old-password-123','old-password-123'], [' '.repeat(12),' '.repeat(12)]]) {
    assert.equal(await run({currentPassword:'old-password-123',newPassword:next,confirmPassword:confirm}),400);
  }
  blocked=true; assert.equal(await run({}),429); blocked=false;
  assert.equal(writes,0);
  assert.equal(await run({currentPassword:'old-password-123',newPassword:'new-password-123',confirmPassword:'new-password-123'}),200);
  assert.equal(writes,1); assert.equal(sessions.has('old'),false); assert.equal(sessions.has('other'),false);
  assert.equal(sessions.has('unrelated'),true); assert.equal(sessions.size,2);
  assert.equal(response.data.user.passwordChangeRequired,false); assert.ok(response.headers['Set-Cookie']);
  assert.equal(JSON.stringify(response).includes('passwordHash'),false);
  assert.match(source, /if \(user.passwordChangeRequired\)/);
  assert.ok(source.indexOf('if (user.passwordChangeRequired)') < source.indexOf('await handleClientPortalApi(req'));
  let accountWrites=[];
  const accountCtx=vm.createContext({crypto,Date,sessions:new Map([['client-session',{userId:'new-client'}]]),
    canManagePortal:()=>true, readBody:async()=>({name:'Client',email:'client@example.test',clientId:'c'}),
    normalizePortalRoleId:()=> 'client_admin', sqlValue:v=>JSON.stringify(v),
    sqliteGet:sql=>sql.includes('FROM clients')?{id:'c'}:null,
    temporaryClientPassword:()=> 'temporary-client-test', hashPassword:()=> 'HASH',
    insertUser:target=>target.id='new-client', sqliteExec:sql=>accountWrites.push(sql), sqliteAll:()=>[],
    addDossierEvent:()=>{},send:()=>{},publicUser:u=>({id:u.id})
  });
  vm.runInContext(extract('saveExclusivePortalAccess'),accountCtx);
  vm.runInContext(extract('handleClientPortalApi'),accountCtx);
  await accountCtx.handleClientPortalApi({method:'POST'},{},{},new URL('http://test/api/client-portal/accounts'),'/api/client-portal/accounts');
  assert.ok(accountWrites.some(sql=>sql.includes('passwordChangeRequired = 1')));
  assert.equal(accountCtx.sessions.size,0);
  console.log('PASS password verification, validation, rate limit, session rotation/revocation, mandatory gate');
})();
