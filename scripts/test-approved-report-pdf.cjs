const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { approvedClientReportPdf: read, fields, digest } = require('./approved-report-pdf.cjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scr-approved-test-'));
try {
  const id = 'c6910a2c-4136-4390-adab-2d8cf287ae53';
  const row = Object.fromEntries(fields.map(key => [key, '']));
  Object.assign(row, { id, status: 'Valide', clientName: 'Client BB' });
  const args = {dataDir: dir, reportId:id, audience:'client', variant:'client-complete', getRow:()=>row};
  assert.equal(read(args), null);
  const folder = path.join(dir, 'approved-reports', id); fs.mkdirSync(folder, {recursive:true});
  const pdf = Buffer.from('%PDF-test-approved');
  const manifest = {reportId:id, sha256:digest(pdf), fieldHashes:Object.fromEntries(fields.map(key=>[key,digest(row[key])]))};
  fs.writeFileSync(path.join(folder,'approved.pdf'),pdf);
  fs.writeFileSync(path.join(folder,'manifest.json'),JSON.stringify(manifest));
  assert.deepEqual(read(args),pdf);
  for (const override of [{audience:'internal'},{variant:'register'},{equipmentId:'one'},{reportId:'../../other'}]) assert.equal(read({...args,...override}),null);
  assert.throws(()=>read({...args,getRow:()=>({...row,clientName:'Other'})}));
  assert.throws(()=>read({...args,getRow:()=>({...row,status:'Correction demandee'})}));
  fs.writeFileSync(path.join(folder,'approved.pdf'),'%PDF-tampered');
  assert.throws(()=>read(args));
  console.log('PASS: approved PDF, field binding, status, corruption, scope and variants');
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
