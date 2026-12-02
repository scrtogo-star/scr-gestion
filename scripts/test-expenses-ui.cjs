const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),src=fs.readFileSync(path.join(root,'public/app.js'),'utf8');
function fn(name){const match=[...src.matchAll(/^(?:async )?function \w+\([^\n]*\) \{[\s\S]*?^\}/gm)].find(m=>m[0].match(new RegExp('function '+name+'\\(')));if(!match)throw Error(name);return match[0];}
(async()=>{const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});try{
const p=await b.newPage({viewport:{width:1440,height:1000}});
await p.setContent('<html><body><main style="padding:24px" id="app"></main></body></html>');
for(const css of ['tokens.css','styles.css'])await p.addStyleTag({content:fs.readFileSync(path.join(root,'public',css),'utf8')});
await p.addScriptTag({content:`const state={expenseEditing:null,expensePage:1,expensePaymentFilter:'',suppliers:[{id:'s',name:'Fournisseur DEMO'}],clients:[{id:'c',name:'Client DEMO'}],sites:[{id:'a',clientId:'c',name:'Site DEMO'},{id:'wrong',clientId:'other',name:'Autre client'}],expenses:[]};
const accountingTextMatch=()=>true; const formatMoney=n=>Math.round(n).toLocaleString('fr-FR')+' FCFA';
${src.match(/const escapeHtml = [\s\S]*?\n\}\)\[char\]\);/)?.[0] || "const escapeHtml=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\"','&quot;');"}
${['filteredAccountingExpenses','accountingExpensesHtml','bindExpenseEditor','saveExpense','fileToDataUrl'].map(fn).join('\n')}
async function api(url,options){if(options){const e={...JSON.parse(options.body),id:'test',expenseNumber:'DEP-DEMO',updatedAt:'v1',history:[]};e.supplierName='Fournisseur DEMO';e.total=Number(e.subtotal)+Math.round(Number(e.subtotal)*Number(e.taxRate));e.balance=e.total-Number(e.paidAmount);e.paymentStatus=e.balance===0?'Paye':'Partiel';state.expenses=[e];return {expense:e};}return {expenses:state.expenses,expense:state.expenses[0]};}
function renderAccounting(){document.querySelector('#app').innerHTML=accountingExpensesHtml();bindExpenseEditor();document.querySelector('#expenseForm').addEventListener('submit',saveExpense);} renderAccounting();`});
await p.locator('[name=supplierId]').selectOption('s');
await p.locator('[name=description]').fill('Carburant - DEMO');await p.locator('[name=subtotal]').fill('10000');
await p.locator('[name=paidAmount]').fill('2500');await p.locator('[name=paymentMethod]').selectOption('Caisse');
assert.match(await p.locator('#expenseTotals').textContent(),/7.?500/);
await p.locator('[name=clientId]').selectOption('c');assert.equal(await p.locator('[name=siteId] option').count(),2);
await p.locator('[name=siteId]').selectOption('a');
await p.locator('#expenseForm [type=submit]').click();await p.getByText('Dépense enregistrée.',{exact:true}).waitFor();
assert.equal(await p.locator('[name=subtotal]').inputValue(),'10000');
await p.screenshot({path:'/tmp/scr-expenses-desktop.png',fullPage:true});
await p.setViewportSize({width:768,height:1024});await p.screenshot({path:'/tmp/scr-expenses-tablet.png',fullPage:true});
console.log('PASS expense UI: amount preview, dependent sites, saving and reopening. Screenshots in /tmp/scr-expenses-*.png');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
