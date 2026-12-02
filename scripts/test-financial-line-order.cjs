const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.join(__dirname, '..');
const publicRoot = process.env.PUBLIC_ROOT || path.join(root, 'public');
const source = fs.readFileSync(path.join(publicRoot, 'app.js'), 'utf8');
function extract(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert(start >= 0, name);
  return source.slice(start, source.indexOf('\n}', start) + 2);
}
const names = ['inlineIcon', 'placeFinancialLine', 'financialLineOrderControls', 'bindFinancialLineOrder',
  'financialDiscountControls','financialLineDiscountHtml','frozenFinancialForm','refreshFinancialLineDiscount','financialTotalsHtml',
  'financialDescriptionColor','financialDescriptionToolbar','financialDescriptionHtml','readFinancialDescription','toggleDescriptionBullets','bindFinancialDescriptionEditors',
  'renderQuoteLines', 'syncQuoteLines', 'updateQuoteVariantSelection', 'updateQuoteTotal', 'renderInvoiceLines', 'syncInvoiceLines', 'updateInvoiceTotal'];
const functions = names.map(name => extract(source, name)).join('\n');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const ctx = vm.createContext({ sqliteGet: () => null, sqlValue: () => "''" });
vm.runInContext(extract(source, 'placeFinancialLine') + '\n' + extract(server, 'financialDiscountAmount') + '\n' + extract(server, 'cleanDescriptionRuns') + '\n' + extract(server, 'cleanQuoteLines'), ctx);
const ordered = ['A','B','C','D'];
assert(ctx.placeFinancialLine(ordered, 0, 3));
assert.equal(ordered.join(','), 'B,C,D,A');
assert(ctx.placeFinancialLine(ordered, 3, 2));
assert.equal(ordered.join(','), 'B,C,A,D');
assert.equal(ctx.placeFinancialLine(ordered, 0, 999), false);
const lines = ['A', 'B', 'C'].map((description, i) => ({description, quantity: 1, unitPrice: 100 + i, contractRef: description}));
assert.equal(ctx.placeFinancialLine(lines, 0, -1), false);
assert.equal(ctx.placeFinancialLine(lines, 2, 3), false);
assert.equal(ctx.placeFinancialLine(lines, 1, 0), true);
assert.equal(ctx.cleanQuoteLines(lines).map(l => l.description).join(','), 'B,A,C');
assert.equal(lines[0].contractRef, 'B');
(async () => {
  const browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {})});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent(`<meta name="viewport" content="width=device-width, initial-scale=1"><style>${fs.readFileSync(path.join(root,'public/tokens.css'),'utf8')}${fs.readFileSync(path.join(publicRoot,'styles.css'),'utf8')}</style><h2>DEMO Devis</h2><div id="quoteLines"></div><div id="quoteTotals"></div><h2>DEMO Facture</h2><div id="invoiceLines"></div><div id="invoiceTotals"></div>`);
    await page.addScriptTag({content:fs.readFileSync(path.join(publicRoot,'quote-variants.js'),'utf8')});
    await page.addScriptTag({content:`
      const state={quoteCatalog:[],invoiceCatalog:[],catalog:[],quotes:[],invoices:[]};
      const DEFAULT_TAX_RATE=0.18;
      const escapeHtml=v=>String(v??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
      const formatMoney=v=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'XOF',maximumFractionDigits:2}).format(v);
      let quoteLines=${JSON.stringify(lines)}, invoiceLines=${JSON.stringify(lines)};
      ${functions}
      for (const kind of ['quote','invoice']) {
        const form=document.createElement('form');form.id=kind+'Form';
        const lines=document.querySelector('#'+kind+'Lines');lines.before(form);form.append(lines);
        form.insertAdjacentHTML('beforeend',financialDiscountControls(null));form.append(document.querySelector('#'+kind+'Totals'));document.querySelector('#'+kind+'Totals').className='quote-totals';
        form.querySelectorAll('[data-global-discount]').forEach(input=>input.addEventListener('input',kind==='quote'?updateQuoteTotal:updateInvoiceTotal));
      }
      renderQuoteLines();renderInvoiceLines();
    `});
    for (const kind of ['quote','invoice']) {
      const field = kind === 'quote' ? 'data-line-field' : 'data-invoice-line-field';
      const prefix = '#'+kind+'Lines';
      const descriptions = page.locator(`${prefix} [data-description-editor]`);
      const value = locator => locator.innerText();
      await page.locator(`${prefix} [${field}="discountMode"]`).first().selectOption('percent');
      await page.locator(`${prefix} [${field}="discountValue"]`).first().fill('7.5');
      assert.equal(await page.locator(`${prefix} [${field}="discountValue"]`).first().inputValue(),'7.5');
      await page.locator(`#${kind}Form [name=globalDiscountMode]`).selectOption('percent');
      await page.locator(`#${kind}Form [name=globalDiscountValue]`).fill('5');
      assert((await page.locator(`#${kind}Totals`).innerText()).includes('Remise globale'));
      await page.locator(`#${kind}Form [name=globalDiscountValue]`).fill('101');
      assert((await page.locator(`#${kind}Totals`).innerText()).includes('Remise invalide'));
      await page.locator(`#${kind}Form [name=globalDiscountValue]`).fill('5');
      assert.equal(await page.locator(`${prefix} [data-line-position], ${prefix} [data-move-line]`).count(), 0);
      await page.locator(`${prefix} [data-drag-line="0"]`).dragTo(page.locator(`${prefix} .financial-line`).last());
      assert.equal(await value(descriptions.last()), 'B');
      await page.locator(`${prefix} [data-drag-line="2"]`).dragTo(page.locator(`${prefix} .financial-line`).first());
      assert.equal(await value(descriptions.first()), 'B');
      await descriptions.nth(1).fill('DEMO prestation modifiee');
      await page.locator(`${prefix} [${field}="unitPrice"]`).nth(1).fill('9876');
      await page.locator(`${prefix} [data-drag-line="1"]`).dragTo(page.locator(`${prefix} .financial-line`).first());
      assert.equal(await value(descriptions.first()), 'DEMO prestation modifiee');
      assert.equal(await page.locator(`${prefix} [${field}="unitPrice"]`).first().inputValue(), '9876');
      await page.locator(`${prefix} [data-drag-line="0"]`).press('ArrowUp');
      assert.equal(await value(descriptions.first()), 'DEMO prestation modifiee');
      await page.locator(`${prefix} [data-drag-line="0"]`).press('ArrowDown');
      assert.equal(await value(descriptions.nth(1)), 'DEMO prestation modifiee');
      await page.locator(`${prefix} .danger`).last().click();
      assert.equal(await descriptions.count(), 2);
      await page.locator(`${prefix} [data-drag-line="1"]`).press('ArrowDown');
      assert.equal(await value(descriptions.last()), 'DEMO prestation modifiee');
    }
    await page.screenshot({path:'/tmp/scr-line-order-desktop.png',fullPage:true});
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:'/tmp/scr-line-order-mobile.png',fullPage:true});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log('PASS: free percentage discounts, global discounts, limits, preserved line order and mobile');
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode=1;});
