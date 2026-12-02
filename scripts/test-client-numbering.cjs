const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scr-client-test-'));
const db = path.join(dir, 'test.sqlite');
const sql = s => execFileSync('sqlite3', ['-json', db], { input:s, encoding:'utf8', stdio:['pipe','pipe','pipe'] });
try {
  const schema = execFileSync('sqlite3', ['-readonly','data/scr.sqlite',"SELECT sql FROM sqlite_master WHERE name='clients' AND type='table';"], {encoding:'utf8'});
  sql(schema + ';');
  const source = fs.readFileSync('server.js','utf8');
  const extract = name => { const start = source.indexOf(`function ${name}(`); return source.slice(start, source.indexOf('\nfunction ', start + 1)); };
  const ctx = vm.createContext({sqlValue:v=>v == null ? 'NULL' : `'${String(v).replaceAll("'","''")}'`,sqliteExec:sql,sqliteGet:s=>JSON.parse(sql(s) || '[]')[0]});
  vm.runInContext(extract('insertClient') + '\n' + extract('nextClientCode'),ctx);
  const year = new Date().getFullYear();
  for (let n=1;n<=28;n++) if(n!==4) ctx.insertClient({id:`c${n}`,clientCode:`CLI-${year}-${String(n).padStart(3,'0')}`,name:`Client ${n}`,createdAt:'2026-01-01',updatedAt:'2026-01-01'});
  assert.equal(ctx.nextClientCode(),`CLI-${year}-029`);
  assert.throws(()=>ctx.insertClient({id:'intruder',clientCode:`CLI-${year}-028`,name:'Wrong',createdAt:'',updatedAt:''}),/UNIQUE/);
  assert.equal(JSON.parse(sql("SELECT name FROM clients WHERE id='c28';"))[0].name,'Client 28');
  for(let n=29;n<=45;n++) ctx.insertClient({id:`c${n}`,clientCode:ctx.nextClientCode(),name:`Client ${n}`,createdAt:'2026-01-01',updatedAt:'2026-01-01'});
  assert.equal(JSON.parse(sql('SELECT count(*) AS n FROM clients;'))[0].n,44);
  ctx.insertClient({id:'c28',clientCode:`CLI-${year}-028`,name:'Edited',createdAt:'new',updatedAt:'new'});
  assert.equal(JSON.parse(sql("SELECT createdAt FROM clients WHERE id='c28';"))[0].createdAt,'2026-01-01');
  console.log('PASS: missing number, >30 clients, collision rejected without replacement, update preserves original creation date');
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
