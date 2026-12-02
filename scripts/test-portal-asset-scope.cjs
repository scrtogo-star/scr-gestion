const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const source = fs.readFileSync('server.js', 'utf8');
const fn = source.slice(source.indexOf('function portalAssetRows('), source.indexOf('function portalPlanningRows('));
const schema = execFileSync('sqlite3', ['-readonly', 'data/scr.sqlite', "SELECT sql FROM sqlite_master WHERE type='table' AND name='equipment_assets';"], {encoding:'utf8'});
const setup = `${schema};
CREATE TABLE clients(id TEXT,name TEXT);
CREATE TABLE client_sites(id TEXT,name TEXT,siteCode TEXT);
INSERT INTO clients VALUES ('c1','Client'),('c2','Client');
INSERT INTO client_sites VALUES ('s1','Site','S1'),('s2','Site','S2');
INSERT INTO equipment_assets(id,assetCode,clientName,clientId,siteId,siteAddress,equipmentType,createdAt,updatedAt,observations,technicalData)
VALUES ('ok','EXT1','Client','c1','s1','Site','Extincteur','','','SECRET','{"secret":true}'),
('wrong-client','EXT2','Client','c2','s1','Site','Extincteur','','','','{}'),
('wrong-site','EXT3','Client','c1','s2','Site','Extincteur','','','','{}');`;
const q = s => `'${String(s).replaceAll("'","''")}'`;
const ctx = vm.createContext({portalSiteRows: () => [{id:'s1',name:'Site',address:'Adresse'}],sqlValue:q,sqlIn:a=>a.map(q).join(','),
sqliteAll:sql=>JSON.parse(execFileSync('sqlite3',['-json',':memory:'],{input:setup+sql,encoding:'utf8'}) || '[]')});
vm.runInContext(fn,ctx);
const rows = ctx.portalAssetRows({selectedClient:{id:'c1',name:'Client'},restrictedSiteIds:['s1']});
assert.equal(rows.length,1);
assert.equal(rows[0].id,'ok');
assert.equal('observations' in rows[0],false);
assert.equal('technicalData' in rows[0],false);
assert.equal('history' in rows[0],false);
console.log('PASS: explicit client/site IDs take precedence over matching names; internal fields excluded');
