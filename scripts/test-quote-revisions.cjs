const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),crypto=require('crypto'),os=require('os'),path=require('path');
const {spawnSync}=require('child_process');
const source=fs.readFileSync(process.env.SERVER_FILE || 'server.js','utf8');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scr-revisions-')),db=path.join(dir,'test.sqlite');
function sql(text){const r=spawnSync('sqlite3',['-json',db],{input:text,encoding:'utf8'});if(r.status)throw Error(r.stderr);return r.stdout.trim()?JSON.parse(r.stdout):[];}
function extract(name){const start=source.indexOf('function '+name+'(');assert(start>=0,name);return source.slice(start,source.indexOf('\nfunction ',start+1));}
for(const table of ['quotes','quote_revisions'])sql(source.match(new RegExp('CREATE TABLE IF NOT EXISTS '+table+' \\([\\s\\S]*?\\);'))[0]);
const columns=extract('insertQuote').match(/INSERT OR REPLACE INTO quotes \(([^)]+)\)/)[1].split(',').map(s=>s.trim());
const existing=sql('PRAGMA table_info(quotes);').map(c=>c.name);
columns.push('variantConditions');
for(const col of columns)if(!existing.includes(col))sql(`ALTER TABLE quotes ADD COLUMN ${col} TEXT;`);
const ctx=vm.createContext({crypto,quoteVariants:require('../public/quote-variants.js'),sqliteExec:sql,sqliteAll:sql,sqliteGet:s=>sql(s)[0],parseJsonField:(s,f)=>s?JSON.parse(s):f,
quoteStatuses:['Brouillon','En attente validation DG','Valide','Envoye au client','Accepte','Refuse','Annule'],
normalizeFinancialPdfTemplate:s=>s||'standard',financialUserName:u=>u.name,financialUserFunction:()=> 'Direction',canManageDirectionScope:u=>u.role==='admin',
clientCommercialProfile:()=>null,DEFAULT_TAX_RATE:.18,STANDARD_PAYMENT_TERMS:'DEMO',nextBusinessDate:()=> '2026-11-01',nextQuoteNumber:()=> 'S-00999'});
for(const name of ['sqlValue','normalizeQuote','normalizeQuoteStatus','normalizeQuoteNumber','allowedQuoteStatusForRole','shouldSetFinancialApprover','financialDocumentFrozen','financialDiscountAmount','financialGlobalDiscount','assertFinancialPricesEditable','cleanDescriptionRuns','cleanQuoteLines','assertUniqueQuoteNumber','insertQuote','createQuoteRevision','saveQuoteRevision','buildQuote','quoteRevisionDocument'])vm.runInContext(extract(name),ctx);
const user={email:'demo@example.test',name:'Direction DEMO',role:'admin'};
try {
 const sourceQuote=ctx.buildQuote({client:'CLIENT DEMO',status:'Valide',quoteNumber:'S-00243',terms:'Conditions initiales',lines:[{description:'Article initial',quantity:1,unitPrice:1000}]},null,user);
 ctx.insertQuote(sourceQuote);
 const before=JSON.stringify(sql('SELECT * FROM quotes'));
 const revision=ctx.createQuoteRevision(ctx.normalizeQuote(sql('SELECT * FROM quotes')[0]),user);
 assert.equal(revision.quoteNumber,'S-00243-R1');assert.equal(revision.status,'Brouillon');assert.equal(revision.approvedByName,'');
 assert.equal(JSON.stringify(sql(`SELECT * FROM quotes WHERE id='${sourceQuote.id}'`)),before);
 assert.equal(ctx.createQuoteRevision(sourceQuote,user).id,revision.id);
 assert.throws(()=>ctx.createQuoteRevision(revision,user));
 const loaded=ctx.normalizeQuote(sql(`SELECT * FROM quotes WHERE id='${revision.id}'`)[0]);
 const edited=ctx.buildQuote({...loaded,lines:[{description:'Article corrige',quantity:2,unitPrice:1200}]},loaded,user);
 ctx.saveQuoteRevision(edited,loaded,user);assert.equal(edited.subtotal,2400);
 const ready=ctx.normalizeQuote(sql(`SELECT * FROM quotes WHERE id='${revision.id}'`)[0]);
 assert.throws(()=>ctx.buildQuote({...ready,status:'Valide'},ready,{role:'commercial'}));
 const approved=ctx.buildQuote({...ready,status:'Valide'},ready,user);ctx.saveQuoteRevision(approved,ready,user);
 assert.equal(Number(sql(`SELECT archived FROM quotes WHERE id='${sourceQuote.id}'`)[0].archived),1);
 assert.equal(sql(`SELECT subject,lines FROM quotes WHERE id='${sourceQuote.id}'`)[0].lines,JSON.parse(before)[0].lines);
 assert.equal(approved.approvedByName,user.name);
 const validated=ctx.normalizeQuote(sql(`SELECT * FROM quotes WHERE id='${revision.id}'`)[0]);
 assert.match(ctx.quoteRevisionDocument(validated).notes,/Annule et remplace le devis S-00243/);
 assert.throws(()=>ctx.buildQuote({...validated,status:'Brouillon'},validated,user));
 assert.throws(()=>ctx.buildQuote({...validated,terms:'Modification interdite'},validated,user));
 const second=ctx.createQuoteRevision(validated,user);assert.equal(second.quoteNumber,'S-00243-R2');
 assert.match(ctx.quoteRevisionDocument(second).notes,/non validee/);
 assert.equal(second.subtotal,2400);
 console.log('PASS revision copy, idempotency, edit, validation permissions, archive, original preservation, PDF notice, R2 and frozen guards');
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
