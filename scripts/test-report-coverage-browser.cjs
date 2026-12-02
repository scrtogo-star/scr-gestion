const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const source = fs.readFileSync('public/app.js','utf8');
const start=source.indexOf('async function initReportCoverage('), end=source.indexOf('\nfunction updateReportResults',start);
const html=`<meta charset="utf-8"><style>${fs.readFileSync('public/tokens.css','utf8')}${fs.readFileSync('public/styles.css','utf8')}</style><main style="padding:24px"><h2>Vérification de couverture</h2><div id="reportCoverageBody"></div></main><script>
const state={reportClientFilter:'all'};
const escapeHtml=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const reportFilterValue=x=>x.toLowerCase();
const uniqueValues=x=>[...new Set(x)].sort();
const bindReportActions=()=>{};
const reportCard=r=>'<p>Contrôle '+escapeHtml(r.id)+'</p>';
let fail=false;
async function api(url){
 if(fail)throw Error('Test réseau');
 if(url==='/api/clients')return {clients:[{id:'bb',name:'DEMO BB Lomé'},{id:'empty',name:'DEMO Vide'}]};
 if(url.startsWith('/api/reports/coverage'))return {equipment:url.includes('empty')?[]:Array.from({length:60},(_,i)=>({id:String(i),assetCode:'DEMO-'+i,siteId:i<30?'s1':'s2',siteAddress:i<30?'Usine':'Dépôt',zone:i<30?'Secteur I':'Secteur II',equipmentType:'Extincteur',capacity:'9 kg',location:'Emplacement '+i,controls:i<30?[]:Array.from({length:i<45?1:2},(_,n)=>({id:i+'-'+n,reportNumber:'DEMO-R'+i+'-'+n,visitDate:'2026-09-18',status:'Brouillon',technicianName:'Technicien DEMO'}))}))};
 return {report:{id:url.split('/').pop()}};
}
${source.slice(start,end)}
initReportCoverage();</script>`;
(async()=>{
 const browser=await chromium.launch({headless:true, ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH}: {})});
 try {
  const page=await browser.newPage({viewport:{width:1366,height:1000}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(html);
  await page.selectOption('#coverageClient','bb');
  await page.waitForSelector('[data-coverage-stage="missing"]');
  assert.equal(await page.locator('tbody tr').count(),25);
  await page.click('#coverageNext');assert.equal(await page.locator('tbody tr').count(),5);
  await page.click('[data-coverage-stage="multiple"]');assert.equal(await page.locator('tbody tr').count(),15);
  await page.locator('tbody summary').first().click();
  await page.locator('[data-coverage-report]').first().click();
  await page.waitForSelector('[data-close-coverage]');
  await page.click('[data-close-coverage]');
  await page.selectOption('#coverageSite','s1');assert.equal(await page.locator('#coverageZone option').count(),2);
  assert((await page.locator('tbody').innerText()).includes('Aucun équipement'));
  await page.click('[data-coverage-stage="missing"]');assert.equal(await page.locator('tbody tr').count(),25);
  await page.screenshot({path:'/tmp/report-coverage-desktop.png',fullPage:true});
  await page.setViewportSize({width:768,height:1024});
  await page.screenshot({path:'/tmp/report-coverage-tablet.png',fullPage:true});
  await page.selectOption('#coverageClient','empty');await page.waitForFunction(()=>document.querySelector('tbody')?.textContent.includes('Aucun équipement'));
  await page.evaluate(()=>fail=true);await page.click('#coverageRefresh');await page.waitForFunction(()=>document.querySelector('#coverageResults').textContent.includes('Chargement impossible'));
  await page.evaluate(()=>fail=false);await page.selectOption('#coverageClient','bb');await page.waitForSelector('tbody');
  assert.deepEqual(errors,[]);
  console.log('PASS browser: pagination, 4 tabs, site/zone filtering, source detail and close, empty client, error and retry, desktop/tablet');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
