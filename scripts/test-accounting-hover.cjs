const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root=path.join(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
 try {
  const page=await browser.newPage({viewport:{width:1200,height:700}});
  await page.setContent(`<style>${fs.readFileSync(path.join(root,'public/tokens.css'),'utf8')}${fs.readFileSync(path.join(root,'public/styles.css'),'utf8')}</style><main style="padding:30px"><div class="accounting-kpi-grid">${['warn','ok','bad',''].map((tone,i)=>`<button class="accounting-kpi ${tone}"><span aria-hidden="true">${i+1}</span><div><small>${['Factures impayées','Encaissements','Devis à suivre','BC à facturer'][i]}</small><strong>12</strong><em>Montant à suivre</em></div></button>`).join('')}</div><button class="accounting-workflow-card" style="margin-top:24px"><strong>Tarif du client</strong><em>Catalogue client</em></button></main>`);
  const cards=page.locator('.accounting-kpi,.accounting-workflow-card');
  for(let i=0;i<await cards.count();i++){
   const card=cards.nth(i);
   const before=await card.evaluate(el=>({left:getComputedStyle(el).borderLeftColor,text:getComputedStyle(el.querySelector('strong')).color}));
   await card.hover();await page.waitForTimeout(200);
   const after=await card.evaluate(el=>({background:getComputedStyle(el).backgroundColor,left:getComputedStyle(el).borderLeftColor,text:getComputedStyle(el.querySelector('strong')).color,shadow:getComputedStyle(el).boxShadow}));
   assert.equal(after.background,'rgb(255, 255, 255)');assert.equal(after.text,before.text);
   if(i<4)assert.equal(after.left,before.left);
   assert(!after.shadow.includes('200, 16, 46'));
  }
  await page.mouse.move(0,0);await page.locator('body').click({position:{x:2,y:2}});await page.keyboard.press('Tab');
  assert(await page.locator('.accounting-kpi').first().evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el).outlineStyle==='solid'));
  await page.screenshot({path:'/tmp/scr-accounting-hover.png'});
  console.log('PASS: fond blanc, contraste conserve, reperes de statut et focus clavier');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
