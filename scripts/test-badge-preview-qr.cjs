const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const {spawnSync}=require('child_process');
const {chromium}=require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const source=fs.readFileSync('server.js','utf8');
const context=vm.createContext({Buffer,path,spawnSync,ROOT:process.cwd(),PYTHON_BIN:'/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3'});
for(const match of source.matchAll(/^function \w+\([^\n]*\) \{[\s\S]*?^\}/gm))vm.runInContext(match[0],context);
for(const siteName of ['Intervenant multisites','MULTI-SITES','Multi sites','Affectation multi-sites']){
 assert.equal(context.badgeAssignmentLabel({siteName}),'AFFECTATION MULTI-SITES');
}
assert.equal(context.badgeAssignmentLabel({siteName:'STSL'}),'SITE : STSL');
assert.equal(context.badgeAssignmentLabel({}),'AFFECTATION À CONFIRMER');
const url='https://app.scrtogo.com/badge/SCR-T007';
const html=context.renderPersonnelBadgePrintHtml({id:'test',employeeName:'DOTOU K. E. EMMANUEL',matricule:'SCR-T007',functionTitle:'INTERVENANT SECURITE INCENDIE',siteName:'STSL',expiresDate:'2027-11-28',qrUrl:url});
assert(!html.includes('api.qrserver.com'));
assert(!html.includes('class="slot"'), 'No perforation marking on badge');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try {
  const page=await browser.newPage(); await page.setContent(html);
  await page.addScriptTag({content:fs.readFileSync('public/terrain/vendor/jsQR.js','utf8')});
  for(const selector of ['.name','.front-info','.front-id','.warning','.phone-text']){
   const fits=await page.locator(selector).evaluate(e=>e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1);
   assert(fits, `${selector} must not clip its contents`);
  }
  const separated=await page.evaluate(()=>{
   const identity=document.querySelector('.front-info').getBoundingClientRect();
   const qr=document.querySelector('.front-qr').getBoundingClientRect();
   return identity.bottom<=qr.top;
  });assert(separated,'Identity must not overlap QR');
  for(const selector of ['.front-qr','.back-qr']){
   const decoded=await page.locator(selector).evaluate(async img=>{
    await img.decode();const canvas=document.createElement('canvas');canvas.width=canvas.height=440;
    const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,440,440);
    return jsQR(ctx.getImageData(0,0,440,440).data,440,440)?.data;
   });assert.equal(decoded,url);
  }
  await page.screenshot({path:'/tmp/dotou-preview-qr-fixed.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile horizontal overflow');
  console.log('PASS preview front/back QR rendered locally and decoded to public badge URL');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
