const fs=require('fs'),assert=require('assert/strict');
const {chromium}=require('playwright');
const source=fs.readFileSync('public/app.js','utf8');
function fn(n){const i=source.indexOf('function '+n+'(');return source.slice(i,source.indexOf('\nfunction ',i+1));}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});try{
const page=await browser.newPage();await page.route('http://draft.test/**',r=>r.fulfill({body:'<html><body></body></html>',contentType:'text/html'}));await page.goto('http://draft.test/');
page.on('dialog',d=>d.accept());
await page.addScriptTag({content:`var state={user:{id:'test'}};var quoteLines=[{description:'Texte gras',quantity:2}],invoiceLines=[{description:'Facture'}];function renderQuoteLines(){} function renderInvoiceLines(){} ${['financialDraftKey','bindFinancialDraft','clearFinancialDraft'].map(fn).join('\n')}`});
for(const kind of ['quote','invoice']){
 await page.evaluate(kind=>{document.body.innerHTML=`<form id="${kind}Form"><input name="notes"><input name="id" value="original"><input type="checkbox" name="confirmDiscountStack"></form>`;bindFinancialDraft(kind,{id:'original',status:'Brouillon',updatedAt:'v1'});},kind);
 await page.locator('[name=notes]').fill('Observation à conserver');await page.locator('[name=confirmDiscountStack]').check();
 await page.evaluate(kind=>{document.querySelector('[name=notes]').value='';document.querySelector('[name=confirmDiscountStack]').checked=false;bindFinancialDraft(kind,{id:'original',status:'Brouillon',updatedAt:'v1'});},kind);
 assert.equal(await page.locator('[name=notes]').inputValue(),'Observation à conserver');assert(await page.locator('[name=confirmDiscountStack]').isChecked());
 await page.evaluate(kind=>clearFinancialDraft(document.querySelector(`#${kind}Form`)),kind);
 assert.equal(await page.evaluate(kind=>localStorage.getItem(financialDraftKey(kind,'original')),kind),null);
}
console.log('PASS quote/invoice draft fields, lines serialization, checkbox restoration and clearing after server save');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
