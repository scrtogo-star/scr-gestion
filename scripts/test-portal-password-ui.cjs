const fs=require('fs'), path=require('path'), assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  let changed=false, bootstrap=0;
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://portal.test/**',async route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/api/session')return route.fulfill({json:{user:{name:'TEST',passwordChangeRequired:true}}});
   if(url.pathname==='/api/account/password'){
    assert.equal(route.request().postDataJSON().currentPassword,'temporary-test'); changed=true;
    return route.fulfill({json:{user:{name:'TEST',passwordChangeRequired:false}}});
   }
   if(url.pathname==='/api/client-portal/bootstrap'){
    bootstrap++; return route.fulfill({status:503,json:{error:'Fin du test isolé'}});
   }
   const file=path.join(process.cwd(),'public',url.pathname==='/'?'portail-client/index.html':url.pathname);
   return fs.existsSync(file)?route.fulfill({path:file}):route.fulfill({status:404,body:''});
  });
  await page.goto('http://portal.test/');
  await page.locator('#passwordForm').waitFor(); assert.equal(bootstrap,0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:'/tmp/portal-password-mobile.png',fullPage:true});
  await page.locator('[name=currentPassword]').fill('temporary-test');
  await page.locator('[name=newPassword]').fill('my-new-password');
  await page.locator('[name=confirmPassword]').fill('different-password');
  await page.locator('#passwordForm button').click(); assert.equal(changed,false);
  assert.match(await page.locator('#passwordFeedback').innerText(),/correspondent/);
  await page.locator('[name=confirmPassword]').fill('my-new-password');
  await page.locator('#passwordForm button').click();
  await page.waitForFunction(()=>document.querySelector('#passwordFeedback').textContent.includes('Fin du test'));
  assert.equal(changed,true); assert.equal(bootstrap,1); assert.deepEqual(errors,[]);
  console.log('PASS mandatory UI, mobile layout, confirmation mismatch, password submission and portal resume');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
