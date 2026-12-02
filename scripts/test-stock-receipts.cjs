const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const vm = require('node:vm'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const source = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scr-receipts-test-'));
const db = path.join(dir, 'test.sqlite');
const exec = sql => {
  const result = spawnSync('sqlite3', ['-json', db], { input: sql, encoding: 'utf8' });
  if (result.status) throw new Error(result.stderr);
  return result.stdout.trim() ? JSON.parse(result.stdout) : [];
};
const ctx = vm.createContext({ crypto, Buffer, sqliteAll:exec, sqliteExec: exec, sqliteGet: sql => exec(sql)[0], parseJsonField: JSON.parse });
for (const name of ['sqlValue','nextSupplierCode','buildSupplier','insertSupplier','ensureStockReceiptColumns','cleanReceiptAttachments','buildStockReceipt','validateStockReceipt','returnStockReceipt']) {
  const start = source.indexOf(`function ${name}(`);
  vm.runInContext(source.slice(start, source.indexOf('\nfunction ', start+1)), ctx);
}
try {
  for (const table of ['suppliers','stock_receipts','spare_parts','dossier_events']) {
    const start = source.indexOf(`CREATE TABLE IF NOT EXISTS ${table} (`);
    exec(source.slice(start, source.indexOf(');', start)+2));
  }
  exec("CREATE UNIQUE INDEX receipt_unique ON stock_receipts(supplierId,deliveryReference) WHERE status <> 'Annulée';");
  ctx.ensureStockReceiptColumns(); ctx.ensureStockReceiptColumns();
  const supplier = ctx.buildSupplier({name:'MOBIAK TEST',phone:'123'});
  ctx.insertSupplier(supplier);
  const edited = ctx.buildSupplier({name:'MOBIAK TEST EDIT',phone:''}, supplier);
  ctx.insertSupplier(edited);
  assert.equal(exec('SELECT * FROM suppliers')[0].phone, '');
  assert.equal(edited.id, supplier.id);
  assert.equal(edited.createdAt, supplier.createdAt);
  assert.throws(() => ctx.buildSupplier({name:''}, supplier));
  exec("INSERT INTO spare_parts(id,reference,designation,stockQty,createdAt,updatedAt) VALUES('p1','ABC6','Extincteur ABC 6 kg',10,'t','t'),('p2','CO2','CO2 5 kg',0,'t','t');");
  const user = {id:'u-test',email:'test@example.test'};
  const body = {supplierId:supplier.id,deliveryReference:'BL-TEST',receiptDate:'2026-09-28',lines:[{partId:'p1',quantity:3,unitPrice:100,lot:'L1'},{partId:'p1',quantity:2,unitPrice:90,lot:'L2'}]};
  const receipt = ctx.buildStockReceipt(body,user);
  exec("UPDATE spare_parts SET description='Description catalogue' WHERE id='p1';");
  const described = ctx.buildStockReceipt(body,user);
  assert.equal(described.lines[0].description,'Description catalogue');
  const custom = ctx.buildStockReceipt({...body,lines:[{...body.lines[0],description:'Description reception',observations:'Carton abime'}]},user);
  assert.equal(custom.lines[0].description,'Description reception');
  assert.equal(custom.lines[0].observations,'Carton abime');
  exec("UPDATE spare_parts SET description='Nouvelle description' WHERE id='p1';");
  assert.equal(described.lines[0].description,'Description catalogue');
  const save = r => exec(`INSERT INTO stock_receipts(id,supplierId,supplierName,deliveryReference,receiptDate,lines,createdBy,createdAt) VALUES(${[r.id,r.supplierId,r.supplierName,r.deliveryReference,r.receiptDate,JSON.stringify(r.lines),user.id,'t'].map(ctx.sqlValue).join(',')});`);
  save(receipt);
  assert.equal(exec("SELECT stockQty FROM spare_parts WHERE id='p1'")[0].stockQty,10);
  assert.throws(() => save({...receipt,id:'duplicate'}));
  ctx.validateStockReceipt({...receipt,lines:JSON.stringify(receipt.lines)},user);
  assert.equal(exec("SELECT stockQty FROM spare_parts WHERE id='p1'")[0].stockQty,15);
  assert.throws(() => ctx.validateStockReceipt({...receipt,lines:JSON.stringify(receipt.lines)},user));
  assert.equal(exec("SELECT stockQty FROM spare_parts WHERE id='p1'")[0].stockQty,15);
  assert.equal(exec('SELECT count(*) AS n FROM dossier_events')[0].n,1);
  for (const quantity of [0,-1,'NaN',Infinity]) assert.throws(() => ctx.buildStockReceipt({...body,lines:[{partId:'p1',quantity,unitPrice:0}]},user));
  assert.throws(() => ctx.buildStockReceipt({...body,receiptDate:'2026-02-31'},user));
  const failing = ctx.buildStockReceipt({...body,deliveryReference:'BL-FAIL',lines:[...body.lines,{partId:'p2',quantity:1,unitPrice:0}]},user);
  save(failing); exec("UPDATE spare_parts SET active=0 WHERE id='p2';");
  assert.throws(() => ctx.validateStockReceipt({...failing,lines:JSON.stringify(failing.lines)},user));
  assert.equal(exec("SELECT stockQty FROM spare_parts WHERE id='p1'")[0].stockQty,15,'Transaction must roll back');
  const split = ctx.buildStockReceipt({...body,deliveryReference:'BL-SPLIT',lines:[{partId:'p1',quantity:10,accepted:6,quarantine:3,rejected:1,unitPrice:10}]},user);
  save(split); const stored={...split,lines:JSON.stringify(split.lines)};ctx.validateStockReceipt(stored,user);
  assert.equal(exec("SELECT stockQty FROM spare_parts WHERE id='p1'")[0].stockQty,21);
  assert.equal(exec("SELECT quarantineQty FROM spare_parts WHERE id='p1'")[0].quarantineQty,3);
  ctx.returnStockReceipt(stored,{lineIndex:0,bucket:'quarantine',quantity:2,reason:'Endommagé'},user);
  assert.equal(exec("SELECT quarantineQty FROM spare_parts WHERE id='p1'")[0].quarantineQty,1);
  assert.throws(()=>ctx.returnStockReceipt(stored,{lineIndex:0,bucket:'quarantine',quantity:2,reason:'Trop'},user));
  assert.throws(()=>ctx.buildStockReceipt({...body,lines:[{partId:'p1',quantity:10,accepted:9,quarantine:2,unitPrice:0}]},user));
  assert.throws(()=>ctx.cleanReceiptAttachments([{name:'bad.pdf',data:'data:application/pdf;base64,YmFk'}]));
  assert.equal(ctx.cleanReceiptAttachments([{name:'test.pdf',data:'data:application/pdf;base64,JVBERi0xLjc='}]).length,1);
  console.log('PASS migration repeated, split stock, quarantine, bounded returns, attachment validation');
  console.log('PASS supplier edit, clearing fields, receipt validation, duplicate BL, repeated validation, quantities, invalid date, transactional rollback');
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
