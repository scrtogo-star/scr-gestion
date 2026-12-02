const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),os=require('os'),path=require('path');
const {spawnSync}=require('child_process');
const source=fs.readFileSync(process.env.SERVER_FILE || 'server.js','utf8');
function fn(name){const a=source.indexOf('function '+name+'(');assert(a>=0,name);return source.slice(a,source.indexOf('\nfunction ',a+1));}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scr-workshop-safety-'));
const ctx=vm.createContext({spawnSync,SQLITE_FILE:path.join(dir,'test.sqlite'),SQLITE_MAX_BUFFER:1048576,canManageDirectionScope:u=>u.role==='manager'});
for(const name of ['sqliteExec','sqliteAll','sqliteGet','sqlValue','workshopWriteTransaction','assertWorkshopCompletion','findOpenWorkshopOrder'])vm.runInContext(fn(name),ctx);
(async()=>{try{
ctx.sqliteExec('CREATE TABLE samples(id TEXT PRIMARY KEY);');
assert.throws(()=>ctx.workshopWriteTransaction(()=>{ctx.sqliteExec("INSERT INTO samples VALUES('one');");ctx.sqliteExec("INSERT INTO samples VALUES('one');");}));
assert.equal(ctx.sqliteAll('SELECT * FROM samples;').length,0,'SQL failure rolls back all rows');
assert.throws(()=>ctx.workshopWriteTransaction(()=>{ctx.sqliteExec("INSERT INTO samples VALUES('one');");throw Error('invalid lot');}));
assert.equal(ctx.sqliteAll('SELECT * FROM samples;').length,0,'Validation failure writes nothing');
ctx.workshopWriteTransaction(()=>{ctx.sqliteExec("INSERT INTO samples VALUES('one');");ctx.sqliteExec("INSERT INTO samples VALUES('two');");});
assert.equal(ctx.sqliteAll('SELECT * FROM samples;').length,2);
const manager={role:'manager'},tech={role:'technician'};
const ready={status:'pret_livraison',testsDone:'Etancheite verifiee',finalControl:'Controle signe'};
assert.throws(()=>ctx.assertWorkshopCompletion({status:'reception'},ready,manager),/qualite/);
assert.throws(()=>ctx.assertWorkshopCompletion({status:'controle_qualite'},ready,tech),/Direction/);
assert.throws(()=>ctx.assertWorkshopCompletion({status:'controle_qualite'},{...ready,finalControl:''},manager),/controle final/);
ctx.assertWorkshopCompletion({status:'controle_qualite'},ready,manager);
ctx.assertWorkshopCompletion(ready,{...ready,status:'restitue'},manager);
assert.throws(()=>ctx.assertWorkshopCompletion({status:'reception'},{...ready,status:'restitue'},manager),/pret a livrer/);
ctx.sqliteExec("CREATE TABLE workshop_orders(id TEXT,orderNumber TEXT,archived INTEGER); CREATE TABLE workshop_order_items(orderId TEXT,equipmentAssetId TEXT,status TEXT,createdAt TEXT); CREATE TABLE workshop_items(equipmentAssetId TEXT,workOrderNumber TEXT,status TEXT,createdAt TEXT); INSERT INTO workshop_orders VALUES('o','AT-DEMO',0); INSERT INTO workshop_order_items VALUES('o','asset','pret_livraison','2026-10-02');");
assert.equal(ctx.findOpenWorkshopOrder('asset').workOrderNumber,'AT-DEMO');
ctx.sqliteExec("UPDATE workshop_order_items SET status='restitue';");assert.equal(ctx.findOpenWorkshopOrder('asset'),null);
const old={id:'item',orderId:'order',assignedUserId:'tech',status:'diagnostic',diagnostic:'A conserver',operations:'Travaux',partsUsed:'Joint',testsDone:'Essai',finalControl:'',history:[]};
let persisted,body={status:'reparation'};
Object.assign(ctx,{pathname:'/api/workshop-order-items/item',req:{method:'PATCH'},res:{},user:{id:'tech',email:'test@example.test',role:'technician'},canUseWorkshop:()=>true,isTechnician:()=>true,
sqliteGet:q=>q.includes('FROM workshop_order_items')?old:{id:'order',orderNumber:'TEST',history:'[]'},normalizeWorkshopOrderItem:x=>x,normalizeWorkshopOrder:x=>x,readBody:async()=>body,workshopStatuses:['diagnostic','reparation','restitue'],insertWorkshopOrderItem:x=>persisted=x,sqliteAll:()=>[persisted],insertWorkshopOrder:()=>{},parseJsonField:()=>[],workshopOrderStatusFromCounts:()=> 'reparation',workshopStatusLabel:s=>s,updateEquipmentAssetHistoryById:()=>{},stripWorkshopOrderFor:(_u,x)=>x,getWorkshopOrdersFor:()=>[],send:()=>{}});
const start=source.indexOf('    const workshopOrderItemMatch ='),end=source.indexOf('    if (pathname === "/api/workshop" && req.method === "GET")',start);
const run=()=>vm.runInContext('(async()=>{'+source.slice(start,end)+'})()',ctx);
await run();assert.equal(persisted.diagnostic,'A conserver');assert.equal(persisted.operations,'Travaux');assert.equal(persisted.testsDone,'Essai');
body={diagnostic:''};await run();assert.equal(persisted.diagnostic,'','Explicit clearing remains possible');
body={status:'restitue'};persisted=null;await assert.rejects(run(),/Direction/);assert.equal(persisted,null);
console.log('PASS: SQL rollback, validation rollback, successful transaction, final-control roles and steps, ready duplicate blocked, partial PATCH preservation, explicit clear and refused technician return.');
}finally{fs.rmSync(dir,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exit(1);});
