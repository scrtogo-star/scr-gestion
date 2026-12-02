const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = path.join(__dirname,'..');
const source = fs.readFileSync(path.join(root,'public/app.js'),'utf8');
const names = ['receiptLineHtml','accountingReceiptsHtml','loadStockReceipts','bindStockReceipts','accountingSuppliersHtml','saveSupplier'];
let functions = '';
for (const name of names) {
  let start = source.indexOf(`function ${name}(`);
  if (source.slice(start-6,start) === 'async ') start -= 6;
  const end = source.indexOf('\nfunction ',start+10);
  const asyncEnd = source.indexOf('\nasync function ',start+10);
  functions += source.slice(start, Math.min(...[end,asyncEnd].filter(n => n>start)))+'\n';
}
(async () => {
  const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1366,height:1000}});
    await page.setContent('<main class="accounting-shell" style="padding:24px"><div id="view"></div></main>');
    for (const file of ['tokens.css','styles.css']) await page.addStyleTag({content:fs.readFileSync(path.join(root,'public',file),'utf8')});
    await page.addScriptTag({content:`
      window.state={accountingTab:'receptions',stockReceiptPage:1,stockReceiptTotal:0,stockReceipts:[],supplierEditId:'',
      suppliers:[{id:'s1',supplierCode:'FOU-TEST',name:'MOBIAK DEMO',active:true,phone:'123',updatedAt:'v1'}],
      spareParts:[{id:'p1',reference:'ABC6',designation:'Extincteur poudre ABC 6 kg'}]};
      window.escapeHtml=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
      window.formatMoney=n=>n+' FCFA'; window.confirm=()=>true;
      window.filteredAccountingSuppliers=()=>state.suppliers;
      window.calls=[];
      window.api=async(url,opts)=>{calls.push({url,opts}); if(url==='/api/suppliers') return {suppliers:state.suppliers}; if(url==='/api/spare-parts') return {parts:state.spareParts};
        if(url==='/api/stock-receipts/r1'&&!opts) return {receipt:{...state.stockReceipts[0],returns:[]}};
        if(url==='/api/stock-receipts/r1'&&opts?.method==='PATCH') state.stockReceipts=[{...state.stockReceipts[0],...JSON.parse(opts.body)}];
        if(opts?.method==='POST'&&url==='/api/stock-receipts'){const b=JSON.parse(opts.body);state.stockReceipts=[{...b,id:'r1',supplierName:'MOBIAK DEMO',status:'Brouillon'}];state.stockReceiptTotal=1;}
        return {receipts:state.stockReceipts,total:state.stockReceiptTotal};};
      ${functions}
      window.renderAccounting=()=>{document.querySelector('#view').innerHTML=accountingReceiptsHtml();bindStockReceipts();}; renderAccounting();
    `});
    await page.selectOption('[name=supplierId]','s1');
    await page.fill('[name=deliveryReference]','BL-DEMO-001');
    await page.selectOption('[name=partId]','p1');
    await page.fill('[name=quantity]','20');
    await page.fill('[name=lot]','LOT-DEMO');
    await page.click('#addReceiptLine');
    assert.equal(await page.locator('[data-receipt-line]').count(),2);
    await page.locator('[data-remove-receipt-line]').last().click();
    await page.screenshot({path:'/tmp/scr-receptions-desktop.png',fullPage:true});
    await page.click('#receiptForm [type=submit]');
    await page.waitForSelector('[data-view-receipt]');
    const sent = await page.evaluate(()=>JSON.parse(calls.find(c=>c.url==='/api/stock-receipts'&&c.opts?.method==='POST').opts.body));
    assert.equal(sent.lines[0].quantity,'20');
    await page.click('[data-view-receipt]');
    assert(await page.locator('dialog').innerText().then(t=>t.includes('LOT-DEMO')));
    await page.getByRole('button',{name:'Modifier le brouillon',exact:true}).click();
    await page.fill('[name=quarantine]','2');
    await page.fill('[name=accepted]','18');
    await page.click('#receiptForm [type=submit]');
    assert(await page.evaluate(()=>calls.some(c=>c.url==='/api/stock-receipts/r1'&&c.opts?.method==='PATCH')));
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:'/tmp/scr-receptions-mobile.png',fullPage:true});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
    await page.evaluate(()=>{
      state.supplierEditId='s1'; document.querySelector('#view').innerHTML=accountingSuppliersHtml();
      document.querySelector('#supplierForm').onsubmit=saveSupplier;
    });
    await page.fill('#supplierForm [name=name]','MOBIAK CORRIGÉ');
    await page.click('#supplierForm [type=submit]');
    assert(await page.evaluate(()=>calls.some(c=>c.url==='/api/suppliers/s1'&&c.opts.method==='PATCH')));
    console.log('PASS receipt form, add/remove rows, draft request, details, mobile overflow, supplier PATCH');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
