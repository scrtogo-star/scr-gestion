const fs=require('fs'),assert=require('assert/strict');
const {chromium}=require('playwright');
const source=fs.readFileSync('public/app.js','utf8');
function fn(name){const start=source.indexOf('function '+name+'(');return source.slice(start,source.indexOf('\nfunction ',start+1));}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try {
  const page=await browser.newPage();
  for(const view of ['accounting','commercial']) {
   await page.setContent('<main id="quoteModule"></main><section id="accountingQuoteModule"></section>');
   await page.addScriptTag({content:`window.state={view:${JSON.stringify(view)}};window.calls=[];window.escapeHtml=s=>s;window.renderAccounting=()=>window.rendered='accounting';window.renderCommercial=()=>window.rendered='commercial';window.api=async(url,options)=>{calls.push({url,options});return options?{quote:{id:'revision-demo'}}:{quotes:[{id:'revision-demo'}]};};${fn('quoteRevisionButton')}\n${fn('bindQuoteDocumentActions')}`});
   await page.addScriptTag({content:fn('bindQuoteRevisionButtons')});
   await page.evaluate(()=>{document.querySelector('main').innerHTML=quoteRevisionButton({id:'original-demo',status:'Valide'});bindQuoteDocumentActions();bindQuoteDocumentActions();});
   await page.getByRole('button',{name:'Créer une version corrigée'}).click();
   await page.waitForFunction(()=>state.quoteEditId==='revision-demo');
   assert.equal(await page.evaluate(()=>rendered),view);
   assert.equal(await page.evaluate(()=>calls[0].url),'/api/quotes/original-demo/revision');
   assert.equal(await page.evaluate(()=>calls.filter(c=>c.options).length),1);
   assert.equal(await page.evaluate(()=>quoteRevisionButton({id:'x',status:'Brouillon'})), '');
   assert.equal(await page.evaluate(()=>quoteRevisionButton({id:'x',status:'Valide',archived:true})), '');
  }
  console.log('PASS revision button in commercial and accounting; draft and archived exclusions');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
