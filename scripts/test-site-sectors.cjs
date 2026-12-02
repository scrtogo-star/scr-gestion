const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),cp=require('child_process'),os=require('os'),path=require('path'),crypto=require('crypto');
const source=fs.readFileSync(path.join(__dirname,'../server.js'),'utf8');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scr-sectors-'));
const db=path.join(dir,'test.sqlite');
function sql(q){return cp.execFileSync('sqlite3',['-json',db,q],{encoding:'utf8'});}
function extract(name){const rest=source.slice(source.indexOf(`function ${name}(`));return rest.slice(0,rest.slice(1).search(/\n(?:async )?function /)+1);}
const context=vm.createContext({crypto,Date,Set,Array,sqliteAll:q=>JSON.parse(sql(q)||'[]'),sqliteGet:q=>JSON.parse(sql(q)||'[]')[0],sqliteExec:sql,sqlValue:v=>"'"+String(v??'').replaceAll("'","''")+"'",canManageDirectionScope:u=>u.role==='manager',nextSiteCode:()=> 'SITE-DEMO'});
vm.runInContext(['parseJsonField','cleanSiteZones','correctEquipmentIdentification','normalizeAssetCode','assetLookupCandidates','compactAssetCode','equipmentAssetMatchesLookup','buildClientSite'].map(extract).join('\n'),context);
sql("CREATE TABLE clients(id TEXT); INSERT INTO clients VALUES('c1'); CREATE TABLE client_sites(id TEXT,clientId TEXT,name TEXT,sectors TEXT,active INTEGER); CREATE TABLE equipment_assets(id TEXT,assetCode TEXT,siteId TEXT,technicalData TEXT);");
sql(`INSERT INTO client_sites VALUES('s1','c1','Site DEMO','[{"code":"S1","name":"Secteur 1"},{"code":"S2","name":"Secteur 2"}]',1); INSERT INTO client_sites VALUES('s2','c2','Autre client','[]',1);`);
const asset={id:'a1',clientId:'c1',siteId:'s1',assetCode:'EXT-BBLOME-S1-001',qrCode:'QR-ORIGINAL',qrUrl:'/scr-code/#equipment/EXT-BBLOME-S1-001',technicalData:{},history:[],photos:['photo-preservee']};
const user={role:'manager',id:'direction'};
const body={siteId:'s1',zone:'Secteur 1',sectorCode:'S1',prefix:'EXT-BBLOME',clientNumber:'25'};
const updated=context.correctEquipmentIdentification(asset,body,user);
assert.equal(updated.assetCode,'EXT-BBLOME-S1-025');assert.equal(updated.id,asset.id);assert.equal(updated.qrUrl,asset.qrUrl);assert.equal(updated.photos[0],asset.photos[0]);
assert(context.equipmentAssetMatchesLookup(updated,asset.assetCode));
const twice=context.correctEquipmentIdentification(updated,{...body,sectorCode:'S2',clientNumber:'26'},user);
assert(context.equipmentAssetMatchesLookup(twice,asset.assetCode));assert(context.equipmentAssetMatchesLookup({...twice,technicalData:JSON.stringify(twice.technicalData)},updated.assetCode));
assert.throws(()=>context.correctEquipmentIdentification(asset,body,{role:'technician'}),/autoris/);
assert.throws(()=>context.correctEquipmentIdentification(asset,{...body,siteId:'s2'},user),/site du client/);
assert.throws(()=>context.correctEquipmentIdentification(asset,{...body,zone:''},user),/zone/);
assert.throws(()=>context.correctEquipmentIdentification(asset,{...body,sectorCode:'S 9'},user),/zone/);
assert.throws(()=>context.correctEquipmentIdentification(asset,{...body,clientNumber:'XX'},user),/numéro/);
sql(`INSERT INTO equipment_assets VALUES('other','EXT-OTHER','s1','{"previousCodes":["EXT-BBLOME-S1-025"]}');`);
assert.throws(()=>context.correctEquipmentIdentification(asset,body,user),/réservé/);
sql(`UPDATE equipment_assets SET technicalData='{"sectorCode":"S1","clientNumber":"025"}';`);
assert.throws(()=>context.correctEquipmentIdentification(asset,body,user),/déjà utilisé/);
// Exercise additive migration and persistence against the real table schemas.
sql('DROP TABLE equipment_assets; DROP TABLE client_sites;');
for(const table of ['client_sites','equipment_assets']){
  const start=source.indexOf(`CREATE TABLE IF NOT EXISTS ${table} (`);
  sql(source.slice(start,source.indexOf(');',start)+2));
}
vm.runInContext(['ensureEquipmentColumns','insertClientSite','insertEquipmentAsset','equipmentListSqlColumns'].map(extract).join('\n'),context);
context.ensureEquipmentColumns();context.ensureEquipmentColumns();
assert.equal(JSON.stringify(context.cleanSiteZones('Secteur 1\nsecteur 1\n\nAtelier')), '["Secteur 1","Atelier"]');
assert.throws(()=>context.cleanSiteZones([{}]), /zone/);
context.insertClientSite({id:'zones-demo',siteCode:'ZONES-DEMO',clientId:'c1',name:'Zones DEMO',zones:['Secteur 1','Atelier']});
context.insertClientSite({id:'zones-demo',siteCode:'ZONES-DEMO',clientId:'c1',name:'Zones DEMO modifie'});
assert.equal(JSON.parse(sql("SELECT zones FROM client_sites WHERE id='zones-demo'"))[0].zones,'["Secteur 1","Atelier"]');
context.insertClientSite({id:'s1',siteCode:'DEMO',clientId:'c1',name:'Site DEMO',sectors:[{code:'S1',name:'Secteur 1'},{code:'S2',name:'Secteur 2'}]});
assert.equal(JSON.parse(sql("SELECT name FROM client_sites WHERE id='s1'"))[0].name,'Site DEMO');
context.insertEquipmentAsset({...asset,equipmentType:'Extincteur',clientName:'Client DEMO'});
const persisted=context.correctEquipmentIdentification({...asset,equipmentType:'Extincteur',clientName:'Client DEMO'},body,user);
context.insertEquipmentAsset(persisted);
const result=JSON.parse(sql('SELECT * FROM equipment_assets'));
assert.equal(result.length,1);assert.equal(result[0].id,asset.id);assert.equal(result[0].assetCode,'EXT-BBLOME-S1-025');
assert.equal(result[0].zone,'Secteur 1');
assert.equal(JSON.parse(result[0].photos)[0],'photo-preservee');
const listed=JSON.parse(sql('SELECT '+context.equipmentListSqlColumns('a')+' FROM equipment_assets a'))[0];
assert.equal(JSON.parse(listed.technicalData).sectorCode,'S1');
assert.throws(()=>context.insertEquipmentAsset({...asset,id:'new',equipmentType:'Extincteur',clientName:'Client DEMO'}),/réservé/);
console.log('PASS: sectors, role/site isolation, duplicate numbers, reserved aliases, repeated renames, history/photos/QR preserved.');
