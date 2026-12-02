const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('public/app.js','utf8');
const extract=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const calls=[];
// The workshop directory must work without opening user administration.
const state={users:[{id:'tech',name:'Technicien',role:'technician',active:true}],workshopOrders:[{id:'lot',items:[{id:'a'},{id:'b'}]}],selectedWorkshopOrderId:'lot',selectedWorkshopItemIds:['a','foreign'],workshopAssignmentUserId:'tech'};
const context={state,roleCanSeeCommercial:()=>true,userBaseRole:r=>r,escapeHtml:s=>s,document:{querySelector:()=>({value:'tech'}),querySelectorAll:()=>[]},confirm:()=>true,alert:message=>{throw Error(message)},api:async(url,options)=>calls.push(JSON.parse(options.body)),refreshWorkshopData:async()=>{},renderWorkshop:()=>{},showToast:()=>{}};
state.workshopTechnicians = [{id:'tech',name:'Technicien'}];
state.users = [];
vm.createContext(context);
vm.runInContext(extract('function workshopAssignmentControls(', 'function workshopOrderDetail(')+extract('async function applyWorkshopBulkAssignment(', 'async function createWorkshopOpportunity('),context);
(async()=>{
 assert.match(context.workshopAssignmentControls(state.workshopOrders[0]),/Affecter tout le lot \(2\)/);
 await context.applyWorkshopBulkAssignment(false);
 assert.deepEqual(calls[0].itemIds,['a']);
 await context.applyWorkshopBulkAssignment(true);
 assert.deepEqual(calls[1].itemIds,['a','b']);
 context.roleCanSeeCommercial=()=>false;
 assert.equal(context.workshopAssignmentControls(state.workshopOrders[0]),'');
 console.log('PASS: selection limited to current lot, whole-lot assignment, controls hidden without permission.');
})().catch(e=>{console.error(e);process.exitCode=1;});
