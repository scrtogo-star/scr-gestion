const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const source=fs.readFileSync('public/terrain/app.js','utf8');
function fn(n){const a=source.indexOf('function '+n+'(');return source.slice(a,source.indexOf('\nfunction ',a+1));}
const inputs={'#terrainEquipmentType':{value:'FM-200'},'#terrainBrand':{value:'  MARQUE TEST  '},'#terrainCapacity':{value:'  87 kg  '}};
const state={asset:{equipmentType:'FM-200',brand:'Ancienne marque',capacity:'80 kg'}};
const ctx=vm.createContext({state,document:{querySelector:s=>inputs[s]},escapeHtml:s=>String(s).replaceAll('"','&quot;')});
vm.runInContext(['terrainEquipmentFields','terrainSelectedType','terrainEquipmentPatch'].map(fn).join('\n'),ctx);
assert(ctx.terrainEquipmentFields(state.asset).includes('id="terrainBrand"'));
let patch=ctx.terrainEquipmentPatch();assert.equal(patch.brand,'MARQUE TEST');assert.equal(patch.capacity,'87 kg');
inputs['#terrainBrand'].value='';assert.equal(ctx.terrainEquipmentPatch().brand,'');
delete inputs['#terrainBrand'];delete inputs['#terrainCapacity'];patch=ctx.terrainEquipmentPatch();assert.equal(patch.brand,'Ancienne marque');assert.equal(patch.capacity,'80 kg');
assert.equal(state.asset.brand,'Ancienne marque');
console.log('PASS editable brand/capacity, trimming, explicit clearing, missing-field preservation; no source asset mutation');
