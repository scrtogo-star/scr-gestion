const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[],calls=[];
 page.on('pageerror',e=>errors.push(e.message));
 const data={user:{id:'client',name:'Responsable BB',email:'client@example.test'},access:{previewReadOnly:true,isInternalPreview:false,selectedClient:{id:'bb',name:'BB Kara'},clients:[{id:'bb',name:'BB Kara'}],portalRole:'client_qhse'},dashboard:{sites:0,equipment:0,conformEquipment:0,conformityRate:0,openAnomalies:0,plannedInterventions:0,dueMaintenance:0,publishedReports:1,documents:1,openRequests:0},sites:[],equipment:[],interventions:[],requests:[],reports:[{id:'published',reportNumber:'RAP-DEMO',siteAddress:'BB Kara',visitDate:'2026-11-23',typeDetails:{consolidated:true},equipmentRefs:[]}],documents:[{id:'file',name:'Document BB',url:'/api/files/file/document.pdf'}]};
 await page.route('http://portal.test/**',async route=>{
  const url=new URL(route.request().url());calls.push(url);
  if(url.pathname==='/api/session')return route.fulfill({json:{user:{id:'direction',name:'Direction SCR',email:'direction@example.test'}}});
  if(url.pathname==='/api/client-portal/bootstrap'){assert.equal(url.searchParams.get('previewUserId'),'client');return route.fulfill({json:data});}
  const file=path.join(process.cwd(),'public',url.pathname==='/portail-client/'?'portail-client/index.html':url.pathname);
  return route.fulfill(fs.existsSync(file)?{path:file}:{status:404,body:''});
 });
 await page.goto('http://portal.test/portail-client/?previewUserId=client&clientId=bb');
 await page.locator('[data-view="settings"]').click();
 assert.match(await page.locator('#portalView').innerText(),/client@example.test/);
 assert.doesNotMatch(await page.locator('#portalView').innerText(),/direction@example.test/);
 assert.equal(await page.locator('#passwordForm').count(),0);
 await page.screenshot({path:'/tmp/scr-preview-client-profile-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.screenshot({path:'/tmp/scr-preview-client-profile-mobile.png',fullPage:true,animations:'disabled'});
 assert.equal(await page.locator('#portalView').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
 await page.setViewportSize({width:1280,height:900});
 await page.locator('[data-view="reports"]').click();
 assert.match(await page.getByRole('link',{name:'Rapport complet',exact:true}).getAttribute('href'),/previewUserId=client/);
 await page.locator('[data-view="documents"]').click();
 assert.match(await page.getByRole('link',{name:'Ouvrir',exact:true}).getAttribute('href'),/previewUserId=client/);
 await page.locator('[data-view="requests"]').click();
 assert.equal(await page.getByRole('button',{name:'Envoyer la demande',exact:true}).isDisabled(),true);
 assert.deepEqual(errors,[]);console.log('PASS: client profile, scoped PDF/document URLs, read-only actions, desktop/mobile');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
