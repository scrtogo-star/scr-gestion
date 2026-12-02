const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const source=fs.readFileSync(process.env.SERVER_FILE || path.join(__dirname,'../server.js'),'utf8');
const extract=name=>{const start=source.indexOf(`function ${name}(`);assert(start>=0,name);return source.slice(start,source.indexOf('\nfunction ',start+1));};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scr-discount-')),db=path.join(dir,'test.sqlite');
const sql=text=>{const result=spawnSync('sqlite3',['-json',db],{input:text,encoding:'utf8'});if(result.status)throw Error(result.stderr);return result.stdout.trim()?JSON.parse(result.stdout):[];};
const ctx=vm.createContext({crypto,quoteVariants:require('../public/quote-variants.js'),sqliteExec:sql,sqliteGet:()=>null,normalizeQuoteNumber:v=>v,normalizeInvoiceNumber:v=>v,parseJsonField:(v,f)=>v?JSON.parse(v):f,DEFAULT_TAX_RATE:.18,STANDARD_PAYMENT_TERMS:'DEMO',
 clientCommercialProfile:()=>null,canManageDirectionScope:()=>true,nextQuoteNumber:()=> 'S-DEMO',nextInvoiceNumber:()=> '26FA-DEMO',assertUniqueQuoteNumber:()=>{},assertUniqueInvoiceNumber:()=>{},
 allowedQuoteStatusForRole:s=>s||'Brouillon',allowedInvoiceStatusForRole:s=>s||'Brouillon',invoiceStatusFrom:s=>s,financialUserName:()=> 'DEMO',financialUserFunction:()=> 'DEMO',shouldSetFinancialApprover:()=>false,
 nextBusinessDate:()=> '2026-10-29',normalizeFinancialPdfTemplate:v=>v||'standard',normalizeQuoteStatus:s=>s});
for(const name of ['sqlValue','financialDocumentFrozen','financialDiscountAmount','financialGlobalDiscount','assertFinancialPricesEditable','cleanDescriptionRuns','cleanQuoteLines','buildQuote','buildInvoice','insertQuote','insertInvoice','normalizeQuote','normalizeInvoice'])vm.runInContext(extract(name),ctx);
try {
 for(const [name,table] of [['insertQuote','quotes'],['insertInvoice','invoices']]) {
   const columns=extract(name).match(/INSERT OR REPLACE INTO \w+ \(([^)]+)\)/)[1].split(',').map(s=>s.trim());
   sql(`CREATE TABLE ${table} (${columns.map(col=>col==='id'?'id TEXT PRIMARY KEY':`${col} ${['subtotal','tax','total','taxRate'].includes(col)?'REAL':'TEXT'}`).join(',')});`);
 }
 const user={id:'demo',email:'demo@example.test'};
 const base={client:'CLIENT DEMO',taxRate:.18,lines:[{description:'Article DEMO',quantity:10,unitPrice:10000,discountMode:'percent',discountValue:7.5}]};
 const quote=ctx.buildQuote(base,null,user);assert.equal(quote.subtotal,92500);assert.equal(quote.lines[0].discount,7500);
 assert.throws(()=>ctx.buildQuote({...base,globalDiscountValue:5,globalDiscountMode:'percent'},null,user),/Confirmez/);
 const combined=ctx.buildQuote({...base,globalDiscountValue:5,globalDiscountMode:'percent',confirmDiscountStack:true},null,user);
 assert.equal(combined.globalDiscount.amount,4625);assert.equal(combined.subtotal,87875);assert.equal(combined.tax,15818);assert.equal(combined.total,103693);
 ctx.insertQuote(combined);const loaded=ctx.normalizeQuote(sql('SELECT * FROM quotes')[0]);assert.equal(loaded.globalDiscount.value,5);assert.equal(loaded.lines[0].discountValue,7.5);
 const invoice=ctx.buildInvoice({...loaded,quoteId:loaded.id},null,user);ctx.insertInvoice(invoice);
 const invoiceRead=ctx.normalizeInvoice(sql('SELECT * FROM invoices')[0]);assert.equal(invoiceRead.subtotal,87875);assert.equal(invoiceRead.globalDiscount.amount,4625);
 assert.equal(ctx.buildInvoice({...base,globalDiscountMode:'amount',globalDiscountValue:2500,confirmDiscountStack:true},null,user).subtotal,90000);
 const legacy=ctx.buildQuote({...base,lines:[{description:'Ancien',quantity:10,unitPrice:10000,discount:10000}]},null,user);assert.equal(legacy.subtotal,90000);
 const free=ctx.buildQuote({...base,lines:[{...base.lines[0],discountValue:100}]},null,user);assert.equal(free.total,0);
 for(const value of [-1,101,Infinity,NaN]) assert.throws(()=>ctx.financialDiscountAmount(100,'percent',value));
 assert.throws(()=>ctx.financialDiscountAmount(100,'amount',101));
 assert.throws(()=>ctx.buildQuote({...base,globalDiscountValue:999999},null,user));
 const frozen={...quote,status:'Valide'};
 assert.throws(()=>ctx.buildQuote({...base,lines:[{...base.lines[0],discountValue:8}]},frozen,user),/figés/);
 assert.equal(ctx.buildQuote({...base,status:'Accepte'},frozen,user).subtotal,quote.subtotal);
 assert.throws(()=>ctx.buildQuote({...base,globalDiscount:combined.globalDiscount,confirmDiscountStack:false},null,user),/Confirmez/);
 assert.equal(ctx.financialDiscountAmount(12345,'percent',7.5),926);
 assert.equal(ctx.financialDiscountAmount(100,'percent',7.5),8);
 const historical={...combined,status:'Valide',tax:15817.5,total:103692.5};
 const preserved=ctx.buildQuote({...historical,status:'Accepte'},historical,user);
 assert.equal(preserved.tax,15817.5);assert.equal(preserved.total,103692.5);
 const oldLine={description:'Historique',unit:'unite',quantity:1,unitPrice:12345,discountMode:'percent',discountValue:7.5,discount:925.88,total:11419.12};
 const oldInvoice={...invoice,status:'Validee',lines:[oldLine],globalDiscount:{mode:'amount',value:0,amount:0},subtotal:11419.12,tax:2055.4416,total:13474.5616};
 const savedOld=ctx.buildInvoice({...oldInvoice,notes:'Note modifiée'},oldInvoice,user);
 assert.equal(savedOld.lines[0].discount,925.88);assert.equal(savedOld.total,oldInvoice.total);
 assert.equal(ctx.buildInvoice({...invoice,status:'Validee'}, {...invoice,status:'Validee'},user).total,invoice.total);
 const fractional=ctx.buildQuote({...base,lines:[{description:'Fraction',quantity:1.5,unitPrice:101,discountValue:50,discountMode:'percent'}]},null,user);
 assert.equal(fractional.lines[0].total,76);assert.equal(fractional.tax,14);assert.equal(fractional.total,90);
 console.log('PASS: amounts, free percentages, legacy data, stacking, invalid values, rounding, frozen prices, SQLite roundtrip, quote-to-invoice');
 fs.mkdirSync(path.join(__dirname,'../tmp/pdfs'),{recursive:true});
 fs.writeFileSync(path.join(__dirname,'../tmp/pdfs/discount-demo.json'),JSON.stringify({...invoice,client:'CLIENT DEMO - REMISES',subject:'DEMONSTRATION - Remises commerciales',quoteNumber:'S-DEMO',invoiceNumber:'26FA-DEMO',issueDate:'2026-09-29',quoteDate:'2026-09-29',dueDate:'2026-10-29',validUntil:'2026-10-29'}));
} finally {fs.rmSync(dir,{recursive:true,force:true});}
