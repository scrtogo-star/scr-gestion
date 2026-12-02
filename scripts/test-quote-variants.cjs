const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const variants = require('../public/quote-variants.js');
const lines = [
  {description:'Prestation commune',total:100000,cost:0,quantity:1,variant:''},
  {description:'Solution A',total:350000,cost:0,quantity:1,variant:'A'},
  {description:'Solution B',total:520000,cost:0,quantity:1,variant:'B'}
];
const quote = {lines,taxRate:0.18,globalDiscount:{mode:'percent',value:10}};
assert.deepEqual(variants.summarize(quote).map(v=>v.total),[477900,658440]);
assert.throws(()=>variants.selectedLines(quote),/Choisissez/);
assert.equal(variants.selectedLines({...quote,selectedVariant:'B'}).length,2);
assert.equal(variants.selectedLines({...quote,selectedVariant:'B'})[1].variant,'');
assert.throws(()=>variants.summarize({...quote,globalDiscount:{mode:'amount',value:500000}}),/dépasse/);
const server=fs.readFileSync('server.js','utf8');
const context=vm.createContext({crypto,quoteVariants:variants,
  financialDocumentFrozen:()=>false,cleanQuoteLines:body=>body,
  financialGlobalDiscount:()=>({mode:'amount',value:0,amount:0}),
  assertFinancialPricesEditable:()=>{},clientCommercialProfile:()=>null,
  DEFAULT_TAX_RATE:0.18,STANDARD_PAYMENT_TERMS:'DEMO',
  canManageDirectionScope:()=>true,normalizeQuoteNumber:x=>x,nextQuoteNumber:()=> 'DEMO',
  assertUniqueQuoteNumber:()=>{},allowedQuoteStatusForRole:s=>s||'Brouillon',
  financialUserName:()=> 'DEMO',financialUserFunction:()=>'',shouldSetFinancialApprover:()=>false,
  nextBusinessDate:()=> '2026-11-01',normalizeFinancialPdfTemplate:()=> 'current'
});
const start=server.indexOf('function buildQuote(');
vm.runInContext(server.slice(start,server.indexOf('\nconst invoiceStatuses',start)),context);
const pending=context.buildQuote({client:'DEMO',lines});
assert.equal(pending.total,0);
assert.throws(()=>context.buildQuote({client:'DEMO',lines,status:'Accepte'}),/Choisissez/);
const accepted=context.buildQuote({client:'DEMO',lines,status:'Accepte',selectedVariant:'B'});
assert.equal(accepted.total,731600);
assert.throws(()=>context.buildQuote({...accepted,selectedVariant:'A'},accepted),/figée/);
assert.equal(context.buildQuote({client:'DEMO',lines:[{...lines[0]}]}).total,118000);
assert.throws(()=>context.buildQuote({client:'DEMO',lines,selectedVariant:'C'}),/introuvable/);
Object.assign(context, {
  sqliteGet:()=>accepted, sqlValue:x=>JSON.stringify(x),normalizeQuote:x=>x,
  allowedInvoiceStatusForRole:()=> 'Brouillon',invoiceStatusFrom:s=>s,
  nextInvoiceNumber:()=> 'DEMO-INVOICE',assertUniqueInvoiceNumber:()=>{}
});
const invoiceStart=server.indexOf('function buildInvoice(');
vm.runInContext(server.slice(invoiceStart,server.indexOf('function buildPurchaseOrder(',invoiceStart)),context);
const invoice=context.buildInvoice({quoteId:accepted.id,client:'DEMO',lines,taxRate:0});
assert.equal(invoice.lines.length,2);
assert.equal(invoice.total,731600);
assert.equal(invoice.taxRate,0.18);
assert(!invoice.lines.some(line=>line.description==='Solution A'));
context.sqliteGet=()=>pending;
assert.throws(()=>context.buildInvoice({quoteId:pending.id,client:'DEMO',lines}),/accepté/);
context.sqlValue=x=>x==null?'NULL':"'"+String(x).replaceAll("'","''")+"'";
vm.runInContext(server.slice(server.indexOf('function insertQuote('),server.indexOf('function insertInvoice(')),context);
const sql=context.insertQuote(accepted,false);
const columns=sql.match(/quotes \(([^)]+)\)/)[1];
const result=require('node:child_process').execFileSync('sqlite3',[':memory:',`CREATE TABLE quotes (${columns}, variantConditions); ${sql} SELECT selectedVariant FROM quotes;`],{encoding:'utf8'});
assert.equal(result.trim(),'B');
const custom = context.buildQuote({client:'DEMO',lines,status:'Accepte',selectedVariant:'B',terms:'Commun',variantConditions:[{name:'A',terms:'50 % acompte',executionDelay:'7 jours',validUntil:'2026-12-01',notes:'Exclusion A'},{name:'B',terms:'30 % acompte',executionDelay:'21 jours',validUntil:'2026-12-15',notes:'Exclusion B'}]});
assert.equal(variants.conditions(custom,'A').terms,'50 % acompte');
assert.equal(variants.conditions(custom).terms,'30 % acompte');
context.sqliteGet=()=>custom;
const customInvoice=context.buildInvoice({quoteId:custom.id,client:'DEMO',lines});
assert.equal(customInvoice.terms,'30 % acompte');
assert.match(customInvoice.notes,/Exclusion B/);
assert.match(customInvoice.notes,/21 jours/);
assert(!customInvoice.notes.includes('Exclusion A'));
context.financialDocumentFrozen=()=>true;
assert.throws(()=>context.buildQuote({...custom,variantConditions:[{name:'B',terms:'Nouveau'}]},custom),/figées/);
console.log('PASS variantes, lignes communes, remises, selection obligatoire, verrouillage, devis classique, facture limitee au choix accepte');
