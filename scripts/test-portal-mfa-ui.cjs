const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  let requests=0,bootstrap=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://portal.test/**',async route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/api/session')return route.fulfill({json:{user:null}});
   if(url.pathname==='/api/login'){
    const data=route.request().postDataJSON();requests++;
    assert.equal(data.password,'demo-password');
    if(!data.mfaCode)return route.fulfill({status:202,json:{mfaRequired:true,message:'Code de double authentification requis.'}});
    if(data.mfaCode!=='123456')return route.fulfill({status:401,json:{mfaRequired:true,error:'Code de double authentification invalide'}});
    return route.fulfill({json:{user:{name:'DEMO',passwordChangeRequired:false}}});
   }
   if(url.pathname==='/api/client-portal/bootstrap'){bootstrap++;return route.fulfill({status:503,json:{error:'Fin du test'}});}
   const file=path.join(process.cwd(),'public',url.pathname==='/'?'portail-client/index.html':url.pathname);
   return fs.existsSync(file)?route.fulfill({path:file}):route.fulfill({status:404,body:''});
  });
  await page.goto('http://portal.test/');
  await page.locator('#loginForm').waitFor();
  assert.equal(await page.locator('#portalMfaField').isVisible(),false);
  await page.locator('[name=email]').fill('demo@example.test');
  await page.locator('[name=password]').fill('demo-password');
  await page.locator('[type=submit]').click();
  await page.locator('#portalMfaField').waitFor({state:'visible'});
  assert.equal(bootstrap,0);
  await page.screenshot({path:'/tmp/portal-mfa-mobile.png',fullPage:true});
  await page.locator('[name=mfaCode]').fill('000000');await page.locator('[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('[role=alert]').textContent.includes('invalide'));
  assert.equal(await page.locator('[name=password]').inputValue(),'demo-password');
  assert.equal(await page.locator('[name=mfaCode]').inputValue(),'');
  assert.equal(bootstrap,0);
  await page.locator('[name=mfaCode]').fill('123456');await page.locator('[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('[role=alert]').textContent==='Fin du test');
  assert.equal(bootstrap,1);assert.equal(requests,3);assert.deepEqual(errors,[]);
  assert.equal(await page.locator('[name=password]').inputValue(),'');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log('PASS MFA challenge, invalid-code retry, no premature bootstrap, successful authentication, cleared credentials, mobile layout');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
