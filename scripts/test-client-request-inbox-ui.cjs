const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const source=fs.readFileSync('public/app.js','utf8');
const start=source.indexOf('async function loadClientRequestInbox(');
const code=source.slice(start,source.indexOf('\nfunction buildHomeDashboardData',start));
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try {
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 await page.setContent('<main><section class="panel home-panel" id="inbox"></section></main>');
 await page.addStyleTag({content:fs.readFileSync('public/tokens.css','utf8')+fs.readFileSync('public/styles.css','utf8')});
 await page.addScriptTag({content:`const escapeHtml=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
 const formatDate=v=>v.slice(0,10);window.changes=[];
 const api=async(url,opts)=>{if(opts){window.changes.push(JSON.parse(opts.body));return {ok:true}}return {mailConfigured:false,requests:Array.from({length:27},(_,i)=>({id:'r'+i,requestNumber:'DCL-TEST-'+i,clientName:'ARCEP',subject:'Demande de vérification RIA '+i,description:'Merci de vérifier les RIA.',priority:'haute',status:'nouvelle',createdAt:'2026-10-14',senderName:'Contact test',senderEmail:'test@example.com'}))}};
 ${code}
 loadClientRequestInbox(document.querySelector('#inbox'));`});
 await page.getByText('27 nouvelles').waitFor();
 assert.equal(await page.locator('[data-request-open]').count(),25);
 await page.locator('[data-inbox-next]').click();assert.equal(await page.locator('[data-request-open]').count(),2);
 await page.locator('[data-inbox-search]').pressSequentially('RIA 26');
 assert.equal(await page.locator('[data-inbox-search]').inputValue(),'RIA 26');
 assert.equal(await page.locator('[data-request-open]').count(),1);
 await page.locator('[data-request-open]').click();
 await page.locator('dialog select').selectOption('en_cours');
 await page.locator('[data-request-save]').click();
 assert.equal(await page.evaluate(()=>window.changes[0].status),'en_cours');
 await page.locator('[data-inbox-refresh]').click();await page.getByText('27 nouvelles').waitFor();
 await page.screenshot({path:'/tmp/client-request-inbox-desktop.png',fullPage:true});
 await page.setViewportSize({width:768,height:1024});
 await page.screenshot({path:'/tmp/client-request-inbox-tablet.png',fullPage:true});
 console.log('PASS inbox pagination, continuous typing, detail dialog, status save, desktop/tablet renders.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
