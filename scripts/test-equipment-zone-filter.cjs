const fs = require('fs'), vm = require('vm'), assert = require('assert/strict');
const source = fs.readFileSync('public/app.js', 'utf8');
const extract = name => { const rest = source.slice(source.indexOf(`function ${name}(`)); return rest.slice(0, rest.slice(1).search(/\n(?:async )?function /) + 1); };
const state = {equipmentSearch:'',equipmentClientFilter:'BB',equipmentSiteFilter:'Usine',equipmentZoneFilter:'',equipmentFamilyFilter:'',equipmentStatusFilter:'',equipmentQuickFilter:'',equipmentAssets:[
  {assetCode:'BB-1',clientName:'BB',siteAddress:'Usine',zone:'Secteur 1',equipmentFamily:'Extincteurs',state:'Conforme'},
  {assetCode:'BB-2',clientName:'BB',siteAddress:'Usine',zone:'Secteur 2',equipmentFamily:'Extincteurs',state:'À corriger'},
  {assetCode:'BB-3',clientName:'BB',siteAddress:'Depot',zone:'Depot',equipmentFamily:'Extincteurs',state:'Conforme'},
  {assetCode:'AGL-1',clientName:'AGL',siteAddress:'Terminal',zone:'Quai',equipmentFamily:'RIA',state:'Conforme'},
  {assetCode:'BB-4',clientName:'BB',siteAddress:'Usine',zone:'',equipmentFamily:'Extincteurs',state:'Conforme'}
]};
const ctx = vm.createContext({state, assetClientName:a=>a.clientName,assetSiteName:a=>a.siteAddress,equipmentAssetStatusLabel:a=>a.state});
vm.runInContext(['filteredEquipmentAssets','equipmentFilterFieldValue','equipmentMatchesQuickContext','equipmentMatchesCascadeContext','uniqueEquipmentFilterValues','normalizeEquipmentCascadeFilters'].map(extract).join('\n'), ctx);
assert.equal(JSON.stringify(ctx.uniqueEquipmentFilterValues('zone')), '["Secteur 1","Secteur 2"]');
state.equipmentZoneFilter='Secteur 2';
assert.equal(ctx.filteredEquipmentAssets().map(a=>a.assetCode).join(), 'BB-2');
assert.equal(ctx.uniqueEquipmentFilterValues('status').join(), 'À corriger');
state.equipmentSearch='secteur 2';
assert.equal(ctx.filteredEquipmentAssets().length,1);
state.equipmentSearch='';state.equipmentSiteFilter='Depot';ctx.normalizeEquipmentCascadeFilters();
assert.equal(state.equipmentZoneFilter,'');assert.equal(ctx.filteredEquipmentAssets()[0].assetCode,'BB-3');
state.equipmentSiteFilter='Usine';state.equipmentZoneFilter='';
assert.equal(ctx.filteredEquipmentAssets().length,3);
console.log('PASS: zones scoped by client/site, combined status/search, stale zone cleared, unassigned equipment retained');
