const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('public/app.js','utf8');
const start=source.indexOf('async function loadReportDetail('),end=source.indexOf('\nasync function toggleReportPortalPublication',start);
let current, calls=[], pending=[];
const node=()=>({innerHTML:'',scrollTop:100,querySelector(){return this.button ||= {};}});
const document={querySelector:()=>current?.isConnected?current:null,body:{append(d){current=d;d.isConnected=true;}},createElement(){return {dataset:{},open:false,content:node(),closeButton:{},setAttribute(){},addEventListener(event,fn){this[event+'Handler']=fn;},querySelector(s){return s==='.report-reader-content'?this.content:this.closeButton;},showModal(){this.open=true;},close(){this.open=false;this.closeHandler();},remove(){this.isConnected=false;}};}};
const ctx=vm.createContext({document,state:{reports:[{id:'known',fullDetail:false}]},api:url=>{calls.push(url);return new Promise((resolve,reject)=>pending.push({resolve,reject}));},reportCard:r=>'DETAIL '+r.id,bindReportActions:()=>{},escapeHtml:String});
vm.runInContext(source.slice(start,end),ctx);
(async()=>{
 let p=ctx.loadReportDetail('unknown');assert(current.open);pending.shift().resolve({report:{id:'unknown'}});await p;assert.equal(current.content.innerHTML,'DETAIL unknown');
 p=ctx.loadReportDetail('known');pending.shift().resolve({report:{id:'known',fullDetail:true}});await p;assert.equal(ctx.state.reports[0].fullDetail,true);
 const old=ctx.loadReportDetail('old');const next=ctx.loadReportDetail('new');const a=pending.shift(),b=pending.shift();b.resolve({report:{id:'new'}});await next;a.resolve({report:{id:'old'}});await old;assert.equal(current.content.innerHTML,'DETAIL new');
 p=ctx.loadReportDetail('forbidden');pending.shift().reject(Error('Accès refusé'));await p;assert(current.content.innerHTML.includes('Accès refusé'));assert.equal(typeof current.content.button.onclick,'function');
 p=ctx.loadReportDetail('closed');const reader=current;reader.close();pending.shift().resolve({report:{id:'closed'}});await p;assert(!reader.isConnected);assert(!reader.content.innerHTML.includes('DETAIL closed'));
 assert(calls[0].endsWith('/unknown'));console.log('PASS reader: uncached report, refreshed detail, stale responses, visible errors/retry, close during load; no full-page render');
})().catch(e=>{console.error(e);process.exitCode=1;});
