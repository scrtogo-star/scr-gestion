const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const source=fs.readFileSync(process.env.APP_FILE || 'public/app.js','utf8');
const form={elements:{id:{value:''},globalDiscountValue:{value:5,setCustomValidity(){}},globalDiscountMode:{value:'percent'}}};
const context=vm.createContext({document:{querySelector:()=>form},state:{quotes:[],invoices:[]}});
for(const name of ['formatMoney','frozenFinancialForm','refreshFinancialLineDiscount','financialTotalsHtml']){
 const start=source.indexOf(`function ${name}(`),end=source.indexOf('\nfunction ',start+1);
 vm.runInContext(source.slice(start,end),context);
}
for(const kind of ['quote','invoice']) {
 const lines=[{description:'Test',quantity:10,unitPrice:10000,discountMode:'percent',discountValue:7.5}];
 const html=context.financialTotalsHtml(kind,lines,.18);
 assert.match(html.replace(/[\s\u202f\u00a0]/g,''),/103693/);
 assert.equal(context.refreshFinancialLineDiscount({quantity:1,unitPrice:12345,discountMode:'percent',discountValue:7.5},kind),11419);
 assert.doesNotMatch(context.financialTotalsHtml(kind,[{quantity:1.5,unitPrice:101,discountMode:'percent',discountValue:100}],.18),/error/);
 const historical={id:'old',status:'Validee',subtotal:11419.12,tax:2055.4416,total:13474.5616,lines:[{description:'Old',quantity:1,unitPrice:12345,discountMode:'percent',discountValue:7.5,discount:925.88,total:11419.12}]};
 context.state[kind==='quote'?'quotes':'invoices']=[historical];form.elements.id.value='old';
 assert.equal(context.refreshFinancialLineDiscount({...historical.lines[0]},kind),11419.12);
 assert.match(context.financialTotalsHtml(kind,historical.lines,.18),/474,56/);
 form.elements.id.value='';
}
console.log('PASS UI: whole FCFA, fractional percentage, frozen historical amounts');
