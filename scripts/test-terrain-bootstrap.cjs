// Run against a read-only SQLite connection; never changes production records.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const source=fs.readFileSync(process.env.SERVER_FILE || 'server.js','utf8');
const db=process.env.DB_FILE || 'data/scr.sqlite';
const ctx=vm.createContext({});
for(const name of ['parseJsonField','normalizeEquipmentAsset','stripEquipmentAssetForList','equipmentListSqlColumns']){
 const a=source.indexOf('function '+name+'('),b=source.indexOf('\nfunction ',a+1);
 assert(a>=0&&b>a,name);vm.runInContext(source.slice(a,b),ctx);
}
function query(sql){
 const result=spawnSync('sqlite3',['-readonly','-json',db,sql],{encoding:'utf8',maxBuffer:8*1024*1024});
 if(result.error)throw result.error;
 assert.equal(result.status,0,result.stderr);
 return {rows:JSON.parse(result.stdout || '[]'),bytes:Buffer.byteLength(result.stdout)};
}
const begin=source.indexOf('if (pathname === "/api/scr-qr/bootstrap"');
const end=source.indexOf('if (pathname === "/api/scr-qr/interventions"',begin);
const block=source.slice(begin,end);
if(!process.env.PREVIEW_FIX)assert(block.includes('${equipmentListSqlColumns("a")}'),'Bootstrap still selects all columns');
const sql=`SELECT ${ctx.equipmentListSqlColumns('a')}, c.name AS linkedClientName, s.name AS linkedSiteName, s.siteCode AS linkedSiteCode FROM equipment_assets a LEFT JOIN clients c ON c.id=a.clientId LEFT JOIN client_sites s ON s.id=a.siteId WHERE a.active=1 ORDER BY a.clientName,a.siteAddress,a.assetCode;`;
const start=Date.now(), result=query(sql);
const assets=result.rows.map(ctx.stripEquipmentAssetForList);
const stats=query("SELECT count(*) AS n, sum(length(COALESCE(photos,''))+length(COALESCE(photoBefore,''))+length(COALESCE(photoAfter,''))+length(COALESCE(history,''))+length(COALESCE(technicalData,''))) AS heavyBytes FROM equipment_assets WHERE active=1;").rows[0];
assert.equal(assets.length,stats.n);
assert(assets.every(a=>a.photos.length===0&&a.history.length===0));
assert(!JSON.stringify(assets).includes('data:image/'));
assert(assets.every(a=>a.id&&a.assetCode));
console.log(JSON.stringify({pass:true,activeEquipment:assets.length,sqliteResponseBytes:result.bytes,excludedHeavyBytes:stats.heavyBytes,queryAndChecksMs:Date.now()-start}));
