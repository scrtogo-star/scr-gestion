const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const {sendRequestMail, configured} = require('./client-request-mail.cjs');
const source = fs.readFileSync('server.js','utf8');
const start = source.indexOf('    if (pathname === "/api/client-requests"');
const end = source.indexOf('    if (pathname === "/api/workflow-tasks"',start);
let result, writes=[], body={status:'en_cours'};
const ctx=vm.createContext({Date, decodeURIComponent, requestMail:{configured:()=>false},
  canManagePortal:u=>['sales','manager','admin','super_admin'].includes(u.role),
  send:(res,status,data)=>result={status,data}, sqlValue:v=>`'${String(v).replaceAll("'","''")}'`,
  sqliteAll:()=>[{id:'r1',subject:'Test'}], sqliteGet:()=>({id:'r1',status:'nouvelle'}),
  readBody:async()=>body, sqliteExec:q=>writes.push(q), addDossierEvent:()=>{}
});
vm.runInContext(`async function test(req,user,pathname){const res={};${source.slice(start,end)}}`,ctx);
(async()=>{
 for(const role of ['client_readonly','client_admin','technician']) {
  await ctx.test({method:'GET'},{role},'/api/client-requests'); assert.equal(result.status,403);
 }
 for(const role of ['sales','manager','admin','super_admin']) {
  await ctx.test({method:'GET'},{role},'/api/client-requests'); assert.equal(result.status,200);
 }
 await ctx.test({method:'PATCH'},{role:'manager'},'/api/client-requests/r1');
 assert.equal(result.status,200); assert.match(writes[0],/UPDATE workflow_tasks/);
 body={status:'invalid'}; await ctx.test({method:'PATCH'},{role:'manager'},'/api/client-requests/r1'); assert.equal(result.status,400);
 assert.equal(configured({}),false); assert.equal(await sendRequestMail({},{}),'not_configured');
 const env={SCR_MAIL_TENANT_ID:'tenant',SCR_MAIL_CLIENT_ID:'client',SCR_MAIL_CLIENT_SECRET:'secret',SCR_MAIL_SENDER:'sender@scrtogo.com'};
 let calls=[];const request={requestNumber:'DCL-TEST',clientName:'Test',subject:'Test',priority:'normale',description:'Test'};
 assert.equal(await sendRequestMail(request,env,async(url,options)=>{calls.push({url,options});return calls.length===1?{ok:true,json:async()=>({access_token:'token'})}:{status:202};}),'accepted');
 assert.equal(JSON.parse(calls[1].options.body).message.toRecipients[0].emailAddress.address,'administration@scrtogo.com');
 assert.equal(await sendRequestMail(request,env,async()=>({ok:false})),'failed');
 let count=0;assert.equal(await sendRequestMail(request,env,async()=>{if(++count===1)return{ok:true,json:async()=>({access_token:'token'})};throw Error('timeout');}),'uncertain');
 console.log('PASS inbox roles, status validation, workflow synchronization, mail disabled/accepted/failure/uncertain; no real email sent.');
})().catch(e=>{console.error(e);process.exitCode=1;});
