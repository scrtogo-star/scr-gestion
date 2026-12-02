const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const app = fs.readFileSync('public/app.js', 'utf8');
const state = {clients: [{name:'Client connu',active:1}], opportunities:[{client:'Prospect DEMO'}, {client:'CLIENT CONNU'}]};
const before = JSON.stringify(state);
const ui = vm.createContext({state, escapeHtml: value => String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')});
vm.runInContext(app.slice(app.indexOf('function quoteRecipientHtml('), app.indexOf('function clientOptionsHtml(')), ui);
const html = ui.quoteRecipientHtml('Prospect DEMO');
assert.match(html, /input name="client"[^>]+value="Prospect DEMO"/);
assert.match(html, /Prospect \/ opportunité/);
assert.equal((html.match(/<option /g) || []).length, 2);
assert(ui.quoteRecipientHtml('<test>').includes('&lt;test>'));
assert.equal(JSON.stringify(state), before);
const server = fs.readFileSync('server.js','utf8');
const ctx = vm.createContext({crypto, quoteVariants: require('../public/quote-variants.js'),
  financialDocumentFrozen: () => false,
  cleanQuoteLines: () => [{total:100,cost:20,quantity:1}],
  financialGlobalDiscount: () => ({mode:'amount',value:0,amount:0}),
  assertFinancialPricesEditable: () => {}, clientCommercialProfile: () => null,
  DEFAULT_TAX_RATE:0.18, STANDARD_PAYMENT_TERMS:'DEMO',
  canManageDirectionScope: () => true, normalizeQuoteNumber: x => x,
  nextQuoteNumber: () => 'DEMO', assertUniqueQuoteNumber: () => {},
  allowedQuoteStatusForRole: () => 'Brouillon', financialUserName: () => 'DEMO',
  financialUserFunction: () => 'Commercial', shouldSetFinancialApprover: () => false,
  nextBusinessDate: () => '2026-11-01', normalizeFinancialPdfTemplate: () => 'current'
});
const start=server.indexOf('function buildQuote(');
vm.runInContext(server.slice(start,server.indexOf('\nconst invoiceStatuses',start)),ctx);
const quote=ctx.buildQuote({client:'Prospect DEMO',contactEmail:'prospect@example.test',siteAddress:'Site DEMO',lines:[{}]});
assert.equal(quote.client,'Prospect DEMO');
assert.equal(quote.contactEmail,'prospect@example.test');
assert.equal(quote.siteAddress,'Site DEMO');
// The editor submits all its fields when saving an existing quote.
const reopened=ctx.buildQuote({...quote},quote);
assert.equal(reopened.client,quote.client);
assert.equal(reopened.contactEmail,quote.contactEmail);
const insert=server.slice(server.indexOf('function insertQuote('),server.indexOf('function insertInvoice('));
assert(!/insertClient|INSERT[^;]*INTO clients/i.test(insert));
console.log('PASS prospect absent du fichier clients, coordonnées conservées, réouverture, suggestions dédoublonnées et échappement HTML');
