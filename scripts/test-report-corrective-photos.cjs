const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const src=fs.readFileSync('server.js','utf8'),ctx=vm.createContext({});
for(const name of ['reportCorrectivePhotoItems','reportPhotoCaption','reportPdfLocation','reportPdfPhotoItems','photoCategoryReportLabel']) {
 const a=src.indexOf(`function ${name}(`),b=src.indexOf('\nfunction ',a+1);
 vm.runInContext(src.slice(a,b),ctx);
}
const photo='data:image/png;base64,YQ==',other='data:image/png;base64,Yg==';
const report={equipmentItems:[{assetCode:'EXT-001',location:'Atelier',photo}],anomalyItems:[{equipmentRef:'EXT-001',description:'Flexible usé',photo:other}],photos:[{src:photo,equipmentRef:'EXT-001',category:'before'}, {src:other,equipmentRef:'EXT-001',category:'after'}]};
const original=JSON.stringify(report),result=ctx.reportCorrectivePhotoItems(report);
assert.equal(result.length,2);
assert(result.every(p=>p.equipmentRef==='EXT-001'));
assert(result[0].caption.includes('Avant intervention'));
assert(result[1].caption.includes('Après intervention'));
assert.equal(JSON.stringify(report),original);
assert.equal(ctx.reportCorrectivePhotoItems({...report,photos:[]}).length,2);
console.log('PASS: all equipment/anomaly photos, exact deduplication, before/after metadata, no report mutation.');
