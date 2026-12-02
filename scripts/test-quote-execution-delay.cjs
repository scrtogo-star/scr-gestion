const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const source = fs.readFileSync('server.js', 'utf8');
const start = source.indexOf('function buildQuote(');
const end = source.indexOf('\nconst invoiceStatuses', start);
const context = vm.createContext({
  crypto,
  cleanQuoteLines: () => [{ total: 100, cost: 20, quantity: 1 }],
  financialGlobalDiscount: () => ({mode:'amount',value:0,amount:0}),
  assertFinancialPricesEditable: () => {},
  clientCommercialProfile: () => ({ executionDelay: '7 jours' }),
  DEFAULT_TAX_RATE: 0.18,
  STANDARD_PAYMENT_TERMS: 'Test',
  canManageDirectionScope: () => true,
  normalizeQuoteNumber: value => value,
  nextQuoteNumber: () => 'DEMO',
  assertUniqueQuoteNumber: () => {},
  allowedQuoteStatusForRole: () => 'Brouillon',
  financialUserName: () => 'Test',
  financialUserFunction: () => 'Test',
  shouldSetFinancialApprover: () => false,
  nextBusinessDate: () => '2026-10-01',
  normalizeFinancialPdfTemplate: () => 'current'
});
vm.runInContext(source.slice(start, end), context);
const existing = () => ({ id: 'demo', quoteNumber: 'DEMO', client: 'DEMO', executionDelay: '5 jours', history: [] });
assert.equal(context.buildQuote({ executionDelay: ' 10 jours ' }, existing()).executionDelay, '10 jours');
assert.equal(context.buildQuote({ executionDelay: '' }, existing()).executionDelay, '');
assert.equal(context.buildQuote({}, existing()).executionDelay, '5 jours');
assert.equal(context.buildQuote({}, { ...existing(), executionDelay: '' }).executionDelay, '');
assert.equal(context.buildQuote({ client: 'DEMO' }).executionDelay, '7 jours');
assert.equal(context.buildQuote({ client: 'DEMO', executionDelay: '' }).executionDelay, '');

// Opening an existing quote must not refill a deliberately empty delay.
const app = fs.readFileSync('public/app.js', 'utf8');
const bind = app.slice(app.indexOf('function bindQuoteBuilder('), app.indexOf('function bindQuoteDocumentActions('));
assert.match(bind, /if \(!quote && quoteClient\?\.value\) applyClientCommercialDefaults/);
assert.doesNotMatch(bind, /renderQuoteLines\(\);\s*applyClientCommercialDefaults\("quote", quoteClient.value\)/);
console.log('PASS: delay replacement, clearing, partial updates, client defaults and quote reopening');
