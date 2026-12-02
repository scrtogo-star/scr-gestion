const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const vm = require('node:vm'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const source = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scr-catalog-stock-'));
const query = sql => {
  const r = spawnSync('sqlite3', ['-json', path.join(dir, 'test.sqlite')], {input: sql, encoding:'utf8'});
  if (r.status) throw new Error(r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout) : [];
};
const ctx = vm.createContext({crypto, sqliteExec:query, sqliteAll:query, sqliteGet:sql => query(sql)[0]});
for (const name of ['sqlValue','normalizeAssetCode','buildSparePart','linkCatalogStock']) {
  const start = source.indexOf(`function ${name}(`);
  vm.runInContext(source.slice(start, source.indexOf('\nfunction ', start+1)), ctx);
}
try {
  for (const table of ['catalog_items','spare_parts']) {
    const start = source.indexOf(`CREATE TABLE IF NOT EXISTS ${table} (`);
    query(source.slice(start, source.indexOf(');', start)+2));
  }
  const columns = query('PRAGMA table_info(catalog_items)').map(c => c.name);
  query("ALTER TABLE spare_parts ADD COLUMN description TEXT NOT NULL DEFAULT '';");
  for (const column of ['reference','itemKind']) if (!columns.includes(column)) query(`ALTER TABLE catalog_items ADD COLUMN ${column} TEXT DEFAULT '';`);
  query('CREATE TABLE catalog_stock_links (catalogItemId TEXT PRIMARY KEY, partId TEXT NOT NULL UNIQUE);');
  query("INSERT INTO catalog_items(id,name,reference,itemKind,price,cost) VALUES ('a','Extincteur ABC','ABC6','product',200,100),('b','Maintenance','MAINT','service',50,10),('c','Autre','OTHER','',60,20);");
  assert.throws(() => ctx.linkCatalogStock({catalogItemId:'b'}), /Produit stockable/);
  assert.throws(() => ctx.linkCatalogStock({catalogItemId:'c'}), /Produit stockable/);
  const a = ctx.linkCatalogStock({catalogItemId:'a'});
  assert.equal(ctx.buildSparePart({description:''}, {...a,description:'old'}).description,'');
  assert.equal(ctx.buildSparePart({}, {...a,description:'preserved'}).description,'preserved');
  assert.equal(a.stockQty,0); assert.equal(a.purchasePrice,100);
  assert.equal(ctx.linkCatalogStock({catalogItemId:'a'}).id,a.id);
  assert.equal(query('SELECT count(*) n FROM spare_parts')[0].n,1);
  query("UPDATE catalog_items SET itemKind='product' WHERE id='c'; INSERT INTO spare_parts(id,reference,designation,stockQty,createdAt,updatedAt) VALUES('old','OTHER','Autre',42,'t','t');");
  assert.throws(() => ctx.linkCatalogStock({catalogItemId:'c'}), /similaire/);
  assert.equal(ctx.linkCatalogStock({catalogItemId:'c',partId:'old'}).stockQty,42);
  assert.equal(query('SELECT count(*) n FROM spare_parts')[0].n,2);
  assert.equal(query("SELECT price FROM catalog_items WHERE id='a'")[0].price,200);
  query("INSERT INTO catalog_items(id,name,reference,itemKind,description,price,cost) VALUES ('d','Test description','DESC','product','MOBIAK 9 kg avec support',100,50);");
  const d = ctx.linkCatalogStock({catalogItemId:'d'});
  assert.equal(query(`SELECT description FROM spare_parts WHERE id=${ctx.sqlValue(d.id)}`)[0].description,'MOBIAK 9 kg avec support');
  console.log('PASS service exclusion, explicit classification, idempotent link, duplicate confirmation, stock and prices preserved');
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
