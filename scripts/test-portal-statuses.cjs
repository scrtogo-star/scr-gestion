const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const src=fs.readFileSync('public/portail-client/app.js','utf8');const ctx=vm.createContext({});
for(const name of ['searchKey','equipmentStatus','equipmentZone','formatDate','reportPeriod']){const i=src.indexOf(`function ${name}(`),j=src.indexOf('\nfunction ',i+1);vm.runInContext(src.slice(i,j),ctx);}
for(const [raw,label] of Object.entries({conforme:'Conforme',Conforme:'Conforme',anomalie:'Non conforme',critique:'Non conforme',surveillance:'À surveiller',manquant:'Non retrouvé','Non retrouvé':'Non retrouvé'}))assert.equal(ctx.equipmentStatus({state:raw}),label);
assert.equal(ctx.equipmentStatus({state:'',status:''}),'Non renseigné');
assert.equal(ctx.equipmentZone({zone:'SECTEURS II'}),'Secteur II');
assert.equal(ctx.equipmentZone({zone:'DIR'}),'DIR');
assert.equal(ctx.reportPeriod({typeDetails:{periode:'2026-08-17 - 2026-09-22'}}),'Du 17/08/2026 au 22/09/2026');
console.log('PASS statuses, sectors, report period; unknown zones preserved');
