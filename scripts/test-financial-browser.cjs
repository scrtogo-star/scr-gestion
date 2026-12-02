const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), assert=require('node:assert/strict'), {spawnSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root=path.join(__dirname,'..'), publicRoot=process.env.PUBLIC_ROOT || path.join(root,'public');
const source=fs.readFileSync(path.join(publicRoot,'app.js'),'utf8'), server=fs.readFileSync(process.env.SERVER_FILE || path.join(root,'server.js'),'utf8');
function fn(s,n){const a=s.indexOf('function '+n+'(');assert(a>=0,n);return s.slice(a,s.indexOf('\n}',a)+2);}
const temp=fs.mkdtempSync('/tmp/scr-financial-list-'),db=path.join(temp,'test.sqlite');
function sql(query){const r=spawnSync('sqlite3',['-json',db,query],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout||'[]');}
for(const kind of ['quotes','invoices']){
 const number=kind==='quotes'?'quoteNumber':'invoiceNumber',date=kind==='quotes'?'quoteDate':'issueDate';
 sql(`CREATE TABLE ${kind}(id TEXT, ${number} TEXT, ${date} TEXT, client TEXT, siteAddress TEXT, subject TEXT, clientReference TEXT, contactEmail TEXT, status TEXT, total REAL, createdAt TEXT, updatedAt TEXT, dueDate TEXT, validUntil TEXT);`);
 sql(`WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x<400) INSERT INTO ${kind} SELECT printf('%03d',x), 'DEMO-'||printf('%03d',x), '2026-09-20', CASE WHEN x%2=0 THEN 'BB LOME' ELSE 'LCT' END, '', 'Maintenance', 'BC-'||x, '', CASE WHEN x%2=0 THEN 'Brouillon' ELSE 'Valide' END, x*100, '2026-09-20', '2026-09-20', '2026-10-20', '2026-10-20' FROM n;`);
}
const context=vm.createContext({sqlValue:v=>"'"+String(v).replaceAll("'","''")+"'",sqliteGet:q=>sql(q)[0],sqliteAll:sql,normalizeQuote:x=>x,normalizeInvoice:x=>({...x,balance:x.total}),hideQuoteCosts:x=>x,canAccessFinancialData:()=>true,canAccessAccounting:()=>true,canManageDirectionScope:()=>true,refreshOverdueInvoices:()=>{},req:{method:'GET'},user:{},res:{},send:(_r,status,data)=>{context.result={status,data};}});
for(const n of ['paginationRequested','parsePagination','likeSearchSql','combineWhere','financialListOptions','paginationMeta'])vm.runInContext(fn(server,n),context);
function request(kind,search){context.url=new URL('http://local/api/'+kind+'?'+search);context.pathname='/api/'+kind;const a=server.indexOf(`    if (pathname === "/api/${kind}" && req.method === "GET")`),b=server.indexOf(`    if (pathname === "/api/${kind}" && req.method === "POST")`,a);vm.runInContext('(()=>{'+server.slice(a,b)+'})()',context);assert.equal(context.result.status,200);return context.result.data;}
for(const kind of ['quotes','invoices']){
 assert.equal(request(kind,'page=1&limit=25')[kind].length,25);
 assert.equal(request(kind,'page=16&limit=25').pagination.total,400);
 assert.equal(request(kind,'page=1&search=DEMO-399')[kind][0].id,'399');
 assert.equal(request(kind,'page=1&client=BB+LOME&status=Brouillon').pagination.total,200);
 assert.equal(request(kind,'page=1&from=2026-10-01').pagination.total,0);
 assert.equal(request(kind,'page=1&sort=total&direction=desc')[kind][0].id,'400');
 assert.equal(request(kind,'page=1&sort=invalid%3BDROP%20TABLE%20quotes').pagination.total,400);
}
console.log('PASS SQL: 400 documents, pagination, recherche globale, filtres et tri autorise');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
 try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.exposeFunction('testApi',url=>{const u=new URL(url,'http://local');return request(u.pathname.split('/').pop(),u.searchParams.toString());});
  await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><style>${fs.readFileSync(path.join(root,'public/tokens.css'),'utf8')}${fs.readFileSync(path.join(publicRoot,'styles.css'),'utf8')}</style><main id="view" style="padding:24px"></main>`);
  await page.addScriptTag({content:`const state={quotes:[],invoices:[]}; const QUOTE_STATUSES=['Brouillon','Valide'],INVOICE_STATUSES=['Brouillon','Valide']; const escapeHtml=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');const formatDate=v=>v||'-',formatMoney=v=>v+' FCFA',financialStatusPill=v=>v,quoteStatusLabel=v=>v;const api=window.testApi;let kind='quotes';window.confirm=()=>true;
  const SCRQuoteVariants={names:()=>[]};
  ${['quoteAmountLabel','quoteRevisionButton','bindQuoteRevisionButtons','financialListState','financialDocumentListHtml','bindFinancialDocumentList'].map(n=>fn(source,n)).join('\n')}
  function renderAccounting(){const id=state[kind==='quotes'?'quoteEditId':'invoiceEditId'];document.querySelector('#view').innerHTML=id?'<button data-financial-back="'+kind+'">Retour</button>':financialDocumentListHtml(kind);bindFinancialDocumentList();}renderAccounting();`});
  for(const kind of ['quotes','invoices']){
   await page.evaluate(k=>{kind=k;renderAccounting();},kind);
   await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length===25);
   await page.locator('[data-financial-page="1"]').click();
   await page.waitForFunction(()=>document.querySelector('[data-financial-page-label]').textContent==='Page 2 / 16');
   await page.locator('[data-financial-open]').first().click();
   await page.locator('[data-financial-back]').click();
   await page.waitForFunction(()=>document.querySelector('[data-financial-page-label]').textContent==='Page 2 / 16');
   await page.locator('[data-financial-filter="search"]').fill('DEMO-399');
   await page.waitForFunction(()=>document.querySelectorAll('[data-financial-open]').length===1);
   assert((await page.locator('tbody').innerText()).includes('DEMO-399'));
   assert.equal(await page.locator('[data-financial-filter="search"]').inputValue(),'DEMO-399');
   await page.locator('[data-financial-reset]').click();
   await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length===25);
   await page.locator('[data-financial-filter="client"]').selectOption('BB LOME');
   await page.waitForFunction(()=>document.querySelector('[data-financial-count]').textContent.includes('200'));
   await page.locator('[data-financial-filter="limit"]').selectOption('50');
   await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length===50);
  }
  await page.screenshot({path:'/tmp/scr-financial-browser-desktop.png',fullPage:true});
  await page.setViewportSize({width:768,height:1024});
  await page.screenshot({path:'/tmp/scr-financial-browser-tablet.png',fullPage:true});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
  console.log('PASS navigateur: 400 documents, retour page 2, recherche, client, 50 lignes, tablette');
 } finally {await browser.close();fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
