const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('public/terrain/app.js','utf8');
const fn=name=>source.match(new RegExp('^(?:async )?function '+name+'\\([^]*?^\\}','m'))[0];
async function scenario(mode,mission=false){
 const state={user:{id:'tech'},submissionReceipts:{},reportSending:false,asset:{id:'asset',assetCode:'EXT-DEMO'},assets:[{id:'asset'}]};
 const storage=new Map(),message={},button={textContent:'Soumettre',disabled:false},form={dataset:{},querySelector:()=>button};
 let writes=0,queued=0,resets=0,id=0;
 const build=()=>({id:'request-'+(++id),type:mission?'mission-report':'control',assetCode:'EXT-DEMO',assetPatch:{state:'Conforme'},missionPayload:{},interventionPayload:{}});
 const ctx=vm.createContext({state,Date,sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},escapeHtml:s=>String(s),
  document:{querySelector:()=>message},validateFm200Form:()=>true,buildControlSyncItem:build,buildMissionSyncItem:build,
  syncQueueItem:async()=>{writes++;await new Promise(r=>setTimeout(r,20));if(mode==='offline'||mode==='storage-error')throw Error('network');if(mode==='server-error')throw Error('Forbidden');return {report:{id:'report',reportNumber:'RAP-DEMO',status:'Soumis validation'}};},
  isNetworkError:e=>e.message==='network',enqueueOfflineItem:async()=>{if(mode==='storage-error')throw Error('Storage full');queued++;},
  resetTerrainReportCapture:()=>resets++,updateCachedAsset:async()=>{},openAsset:async()=>{throw Error('network');},
  refreshQueueState:async()=>{throw Error('network');},setTerrainView:v=>state.view=v
 });
 for(const name of ['submissionReceipts','recordSubmissionReceipt','submissionReceiptsHtml','submitTerrainReport'])vm.runInContext(fn(name),ctx);
 const event={preventDefault(){},currentTarget:form};
 await Promise.all([ctx.submitTerrainReport(event,mission),ctx.submitTerrainReport(event,mission)]);
 assert.equal(writes,1);assert.equal(button.disabled,false);
 if(['server-error','storage-error'].includes(mode)){assert.equal(resets,0);assert.equal(ctx.submissionReceipts().rows.length,0);assert.match(message.textContent,/saisie est conservée/);}
 else {
  assert.equal(resets,1);assert.equal(queued,mode==='offline'?1:0);
  assert.equal(ctx.submissionReceipts().rows[0].pending,mode==='offline');
  assert.match(ctx.submissionReceiptsHtml(),mode==='offline'?/en attente d'envoi/:/Rapport reçu par SCR/);
  state.submissionReceipts={};assert.equal(ctx.submissionReceipts().rows.length,1,'receipt survives reload');
  ctx.recordSubmissionReceipt({id:form.dataset.submissionId,assetCode:'EXT-DEMO'},{report:{id:'report',reportNumber:'RAP-DEMO',status:'Soumis validation'}});
  assert.equal(ctx.submissionReceipts().rows.length,1);assert.equal(ctx.submissionReceipts().rows[0].pending,false);
  state.user={id:'another-tech'};assert.equal(ctx.submissionReceipts().rows.length,0);
 }
}
(async()=>{
 for(const mode of ['success','offline','server-error','storage-error']){await scenario(mode);await scenario(mode,true);}
 let calls=[];
 const ctx=vm.createContext({api:async(url)=>{calls.push(url);if(url==='/api/reports')return {report:{id:'r',status:'Brouillon'}};return {report:{id:'r',reportNumber:'RAP-DEMO',status:'Soumis validation'}};}});
 vm.runInContext(fn('syncQueueItem'),ctx);
 const result=await ctx.syncQueueItem({type:'mission-report',missionPayload:{}});
 assert.equal(result.report.status,'Soumis validation');assert.equal(calls.length,2);
 console.log('PASS control + mission: double-click, server acknowledgement, refresh failure, offline, storage failure, receipt persistence, user isolation, queue reconciliation');
})().catch(e=>{console.error(e);process.exitCode=1;});
