const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('server.js','utf8');
const extract=name=>source.match(new RegExp('^(?:async )?function '+name+'\\([\\s\\S]*?^\\}','m'))[0];
let target={id:'client',active:1,role:'client_qhse',password:'PRIVATE'},access=[{clientId:'bb'}],response;
const actor={id:'direction',role:'manager'};
const ctx=vm.createContext({URL,
 canManageDirectionScope:u=>['manager','admin','super_admin'].includes(u.role),
 sqliteGet:()=>target?.active?target:null,sqlValue:v=>"'"+v+"'",
 publicUser:u=>({id:u.id,role:u.role,passwordChangeRequired:true}),
 isClientPortalUser:u=>u.role.startsWith('client_'),portalAccessRowsFor:()=>access,
 requestOriginAllowed:()=>true,requireUser:()=>actor,
 send:(_r,status,body)=>response={status,body},
 handleClientPortalApi:async(_q,r,u)=>ctx.send(r,200,{user:u})
});
for(const name of ['clientPortalRouteAllowed','portalPreviewUser','handleApi'])vm.runInContext(extract(name),ctx);
const preview=ctx.portalPreviewUser(actor,'client','/api/client-portal/bootstrap','GET');
assert.equal(preview.role,'client_qhse');assert.equal(preview.portalPreviewReadOnly,true);assert(!('password' in preview));
assert.equal(actor.role,'manager');assert(!actor.portalPreviewReadOnly);
assert.throws(()=>ctx.portalPreviewUser({...actor,passwordChangeRequired:true},'client','/api/client-portal/bootstrap','GET'));
for(const role of ['client_admin','client_qhse','sales','technician'])assert.throws(()=>ctx.portalPreviewUser({role},'client','/api/client-portal/bootstrap','GET'));
for(const method of ['POST','PUT','PATCH','DELETE'])assert.throws(()=>ctx.portalPreviewUser(actor,'client','/api/client-portal/bootstrap',method));
assert.throws(()=>ctx.portalPreviewUser(actor,'client','/api/users','GET'));
target.active=0;assert.throws(()=>ctx.portalPreviewUser(actor,'client','/api/client-portal/bootstrap','GET'));target.active=1;
target.role='manager';assert.throws(()=>ctx.portalPreviewUser(actor,'client','/api/client-portal/bootstrap','GET'));target.role='client_qhse';
access=[];assert.throws(()=>ctx.portalPreviewUser(actor,'client','/api/client-portal/bootstrap','GET'));access=[{clientId:'bb'}];
(async()=>{
 for(const path of ['/api/logout','/api/account/password','/api/client-portal/requests','/api/login']){
  await ctx.handleApi({url:path+'?previewUserId=client',method:'POST',headers:{}},{});assert.equal(response.status,403,path);
 }
 await ctx.handleApi({url:'/api/client-portal/bootstrap?previewUserId=client&clientId=bb',method:'GET',headers:{}},{});
 assert.equal(response.status,200);assert.equal(response.body.user.id,'client');
 console.log('PASS: direction-only preview, client identity, read-only routes, no session impersonation or secret exposure');
})().catch(e=>{console.error(e);process.exit(1)});
