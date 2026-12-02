const fs=require('fs'), vm=require('vm'), assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const source=fs.readFileSync('public/app.js','utf8'), server=fs.readFileSync('server.js','utf8');
function fn(src,name){const start=src.indexOf('function '+name+'(');assert.ok(start>=0);return src.slice(start,src.indexOf('\n}',start)+2);}
const ctx=vm.createContext({});vm.runInContext(fn(server,'cleanDescriptionRuns'),ctx);
assert.equal(ctx.cleanDescriptionRuns({description:'Title',descriptionRuns:[{text:'Title',bold:true,html:'<script>'}]}).descriptionRuns[0].bold,true);
assert.equal(ctx.cleanDescriptionRuns({description:'Changed',descriptionRuns:[{text:'Title',bold:true}]}).descriptionRuns.length,0);
assert.throws(()=>ctx.cleanDescriptionRuns({description:'x'.repeat(5001)}));
assert.equal(ctx.cleanDescriptionRuns({description:'Title',descriptionRuns:[{text:'Title',color:'url(bad)'}]}).descriptionRuns[0].color,'#20242B');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  await page.setContent(`<style>${fs.readFileSync('public/styles.css','utf8')}</style><main style="max-width:700px;padding:24px"><div id="quoteLines"></div><div id="quoteTotals"></div></main>`);
  await page.addScriptTag({content:`
    const state={quoteCatalog:[],invoiceCatalog:[],catalog:[]}; let invoiceLines=[]; let quoteLines=[{description:'Maintenance préventive\\nContrôle des extincteurs',quantity:1,unitPrice:30000,unit:'Forfait'}];
    const escapeHtml=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
    const formatMoney=v=>v+' FCFA',refreshFinancialLineDiscount=l=>l.quantity*l.unitPrice;
    const financialLineDiscountHtml=()=>'',financialLineOrderControls=()=>'',bindFinancialLineOrder=()=>{},updateQuoteTotal=()=>{},updateInvoiceTotal=()=>{};
    ${['inlineIcon','financialDescriptionColor','financialDescriptionToolbar','financialDescriptionHtml','readFinancialDescription','toggleDescriptionBullets','bindFinancialDescriptionEditors','renderQuoteLines','syncQuoteLines','renderInvoiceLines','syncInvoiceLines'].map(n=>fn(source,n)).join('\n')}
    renderQuoteLines();`});
  await page.locator('[data-description-editor]').evaluate(el=>{
    el.focus();const range=document.createRange();range.setStart(el.firstChild,0);range.setEnd(el.firstChild,22);
    const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
  });
  await page.getByRole('button',{name:'Gras',exact:true}).click();
  let line=await page.evaluate(()=>quoteLines[0]);
  assert.equal(line.description,'Maintenance préventive\nContrôle des extincteurs');
  assert.ok(line.descriptionRuns.some(r=>r.bold&&r.text.includes('Maintenance')));
  assert.equal(await page.locator('.financial-line-total').innerText(),'30000 FCFA');
  await page.evaluate(()=>renderQuoteLines());
  assert.equal(await page.locator('[data-description-editor] b').innerText(),'Maintenance préventive');
  await page.locator('[data-description-editor]').evaluate(el=>{
    const range=document.createRange();range.selectNodeContents(el.querySelector('b'));
    const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
    el.dispatchEvent(new Event('mouseup'));
    selection.removeAllRanges();
  });
  await page.getByRole('button',{name:'Gras',exact:true}).focus();
  await page.getByRole('button',{name:'Gras',exact:true}).press('Enter');
  assert.equal(await page.evaluate(()=>quoteLines[0].description),'Maintenance préventive\nContrôle des extincteurs');
  assert.equal(await page.locator('[data-description-editor] b').count(),0);
  await page.getByRole('button',{name:'Gras',exact:true}).click();
  assert.equal(await page.evaluate(()=>quoteLines[0].description),'Maintenance préventive\nContrôle des extincteurs');
  assert.ok((await page.evaluate(()=>quoteLines[0].descriptionRuns)).some(run=>run.bold));
  await page.locator('[data-description-editor]').press('End');
  await page.locator('[data-description-editor]').press('Enter');
  await page.locator('[data-description-editor]').pressSequentially('Complement');
  line=await page.evaluate(()=>quoteLines[0]);assert.ok(line.description.includes('\n'));assert.ok(line.description.includes('Complement'));
  await page.locator('[data-line-field=quantity]').fill('2');
  assert.equal(await page.locator('.financial-line-total').innerText(),'60000 FCFA');
  await page.screenshot({path:'/tmp/designation-editor-test.png',fullPage:true});
  assert.equal(await page.evaluate(()=>financialDescriptionHtml({description:'<img src=x onerror=alert(1)>'}).includes('<img')),false);
  for (const kind of ['quote','invoice']) {
    await page.evaluate(kind=>{
      document.querySelector('main').innerHTML='<div id="'+kind+'Lines"></div>';
      const line={description:'Titre DEMO\nDetails de la prestation',quantity:1,unitPrice:100,unit:'U'};
      if(kind==='quote'){quoteLines=[line];renderQuoteLines();}else{invoiceLines=[line];renderInvoiceLines();}
    },kind);
    const selectAll=()=>page.locator('[data-description-editor]').evaluate(el=>{
      el.focus();const range=document.createRange();range.selectNodeContents(el);getSelection().removeAllRanges();getSelection().addRange(range);el.dispatchEvent(new Event('mouseup'));
    });
    await selectAll();
    await page.getByRole('button',{name:'Liste à puces rouges',exact:true}).click();
    let result=await page.evaluate(kind=>kind==='quote'?quoteLines[0]:invoiceLines[0],kind);
    assert.equal(result.description,'• Titre DEMO\n• Details de la prestation');
    assert.ok(result.descriptionRuns.some(r=>r.text.includes('•')&&r.color==='#C8102E'));
    await page.evaluate(kind=>kind==='quote'?renderQuoteLines():renderInvoiceLines(),kind);
    assert.equal(await page.locator('[data-description-editor] li').count(),2);
    await selectAll();await page.getByRole('button',{name:'Gris',exact:true}).click();
    result=await page.evaluate(kind=>kind==='quote'?quoteLines[0]:invoiceLines[0],kind);
    assert.ok(result.descriptionRuns.some(r=>r.color==='#59636E'&&r.text.includes('Titre')));
    assert.equal(result.description,'• Titre DEMO\n• Details de la prestation');
    await page.evaluate(kind=>kind==='quote'?renderQuoteLines():renderInvoiceLines(),kind);
    await selectAll();await page.getByRole('button',{name:'Liste à puces rouges',exact:true}).click();
    assert.equal(await page.evaluate(kind=>(kind==='quote'?quoteLines[0]:invoiceLines[0]).description,kind),'Titre DEMO\nDetails de la prestation');
  }
  console.log('PASS formatting, line breaks, rerender persistence, totals isolated, safe HTML and backend normalization');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
