const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('server.js', 'utf8');
const start = source.indexOf('function normalizeEquipmentAsset(');
const context = vm.createContext({parseJsonField: (value, fallback) => value ? JSON.parse(value) : fallback});
vm.runInContext(source.slice(start, source.indexOf('\nfunction ', start + 1)), context);
const asset = {id:'equipment',siteId:'site',siteAddress:'INDUFOODS',linkedSiteName:'USINE DE NOEPÉ AKEPEDO',active:1};
assert.equal(context.normalizeEquipmentAsset(asset).siteAddress, 'USINE DE NOEPÉ AKEPEDO');
assert.equal(asset.siteAddress, 'INDUFOODS');
assert.equal(context.normalizeEquipmentAsset({...asset,linkedSiteName:null}).siteAddress, 'INDUFOODS');
assert.equal(context.normalizeEquipmentAsset(asset).siteId, 'site');
console.log('PASS current linked site name, legacy fallback, identity and source preserved');
const app = fs.readFileSync('public/app.js','utf8');
const ui = vm.createContext({
  state: {equipmentAssets:[{siteId:'site',siteAddress:'old'},{siteId:'other',siteAddress:'untouched'}]},
  document: {querySelector:()=>({})},
  FormData: class { *[Symbol.iterator]() { yield ['id','site']; yield ['name','new']; } },
  api: async (url, options) => options ? {} : {sites:[{id:'site',name:'new'}]},
  renderClients:()=>{}
});
const pos = app.indexOf('async function saveSite(');
vm.runInContext(app.slice(pos,app.indexOf('\nasync function ',pos+1)),ui);
ui.saveSite({preventDefault(){},currentTarget:{}}).then(()=>{
  assert.equal(ui.state.equipmentAssets[0].siteAddress,'new');
  assert.equal(ui.state.equipmentAssets[0].linkedSiteName,'new');
  assert.equal(ui.state.equipmentAssets[1].siteAddress,'untouched');
  console.log('PASS site save immediately refreshes linked equipment only');
}).catch(error=>{console.error(error);process.exitCode=1;});
