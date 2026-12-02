const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(process.argv[2] || path.join(__dirname, '../public/app.js'), 'utf8');
const names = ['renderReports', 'updateReportResults', 'reportStageTabs', 'reportWorkbenchRow',
  'reportStatusPill', 'reportIsReadyToSend', 'reportHasAnomaly', 'reportClientOptions',
  'reportSiteOptions', 'reportTechnicianOptions', 'uniqueReportFilterOptions', 'reportFilterValue',
  'reportMatchesPeriod', 'reportRevisionBase', 'reportRevisionOptions', 'reportConsolidationCandidates', 'renderReportConsolidationPanel',
  'bindReportConsolidationPanel', 'updateReportConsolidationPanel', 'selectedReportControls', 'reportEquipmentCount',
  'reportAnomalyCount', 'reportPhotoCount', 'filteredReports', 'reportMatchesQuickFilter',
  'reportStatusOptions', 'reportTypeOptions', 'bindReportActions', 'uniqueValues', 'chooseReportControls'];
const functions = names.map(name => {
  const start = source.indexOf(`function ${name}(`);
  if (start < 0 && name.startsWith('updateReport')) return '';
  if (start < 0) throw new Error(`Missing ${name}`);
  const rest = source.slice(start);
  const end = rest.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? rest : rest.slice(0, end + 1);
}).join('\n');
const html = `<!doctype html><meta charset="utf-8"><title>Test des filtres Rapports</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${fs.readFileSync(path.join(__dirname, '../public/tokens.css'), 'utf8')}${fs.readFileSync(path.join(__dirname, '../public/styles.css'), 'utf8')}</style>
<button id="showComparison">Voir la comparaison DEMO</button>
<h1>Test isole : donnees fictives uniquement</h1><pre id="result">Tests en cours</pre><main id="view"></main>
<script>
const state={view:'reports',reports:[],reportClientFilter:'all',reportSiteFilter:'all',reportPeriodFilter:'all',reportTechnicianFilter:'all',reportStatusFilter:'all',reportTypeFilter:'all',reportSearch:'',reportQuickFilter:'',selectedReportId:'',reportConsolidationClient:'',reportConsolidationDate:'',reportConsolidationSite:''};
for(let i=0;i<600;i++)state.reports.push({id:String(i),clientName:i%2?'DEMO SERVAIR':'DEMO AGL',siteAddress:i%2?'Site SERVAIR':'Site AGL',reportNumber:'DEMO-'+i,visitDate:'2026-09-17',status:'Brouillon',reportType:'maintenance',equipmentCount:1,anomalyCount:0,summary:''});
const REPORT_TYPES={maintenance:{label:'Maintenance'}};
state.user={role:'manager'};
const userBaseRole=role=>role;
const escapeHtml=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const normalizeSearch=v=>String(v??'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().trim();
const reportStatusActions=()=>[],reportStatusLabel=v=>v,formatDate=v=>v,inlineIcon=()=>'',actionFilterBanner=()=>'',bindActionFilterClear=()=>{},roleCanManageDirectionScope=()=>true,consolidateSelectedReports=()=>{};
const deferSearchRender=(key,selector,fn)=>fn();
let opens=0;window.open=()=>{opens++};
${functions}
(async () => {
  const preview={conflicts:[{key:'DEMO',code:'DEMO-EXT',controls:[{choice:'a:0',reportNumber:'DEMO-A',date:'2026-09-17',status:'conforme',action:'',observation:'Test <script>'},{choice:'b:0',reportNumber:'DEMO-B',date:'2026-09-17',status:'critique',action:'',observation:'Anomalie'}]}]};
  document.querySelector('#showComparison').onclick=()=>chooseReportControls(preview);
  let promise=chooseReportControls(preview);
  let dialog=document.querySelector('dialog');
  if(dialog.querySelector('input:checked') || dialog.querySelector('script')) throw new Error('Selection automatique ou HTML non echappe');
  dialog.querySelector('[data-cancel]').click();
  if(await promise!==null) throw new Error('Annulation incorrecte');
  promise=chooseReportControls(preview);dialog=document.querySelector('dialog');
  dialog.querySelector('[value="b:0"]').checked=true;
  if(dialog.querySelector('textarea').required) throw new Error('Motif encore obligatoire');
  dialog.querySelector('form').requestSubmit();
  const result=await promise;
  if(result.DEMO.choice!=='b:0' || result.DEMO.reason!=='' || document.querySelector('dialog')) throw new Error('Choix sans motif non conserve');
  document.querySelector('#result').textContent+=' | Comparaison : PASS';
})().catch(error=>document.querySelector('#result').textContent='FAIL comparaison: '+error.message);
try {
  const assert=(ok,msg)=>{if(!ok)throw new Error(msg)};
  const start=performance.now();renderReports();
  const tabs=[...document.querySelectorAll('[data-report-stage]')];
  state.reports[0].status='Soumis validation';state.reports[1].status='Valide';
  state.reportStatusFilter='Brouillon';
  tabs.find(b=>b.dataset.reportStage==='submitted').click();
  assert(state.reportStatusFilter==='all','Conflit avec ancien statut');
  assert(document.querySelectorAll('.reports-workbench-table tbody tr').length===1&&!document.querySelector('.empty-table'),'A valider non filtre');
  assert(tabs[1]===document.querySelectorAll('[data-report-stage]')[1],'Onglets reconstruits');
  tabs.find(b=>b.dataset.reportStage==='validated').click();
  assert(document.querySelector('.reports-workbench-table tbody').textContent.includes('DEMO-1'),'Valides non filtre');
  tabs.find(b=>b.dataset.reportStage==='').click();
  assert(document.querySelectorAll('.reports-workbench-table tbody tr').length===600,'Tous non restaure');
  assert(tabs[0].getAttribute('aria-pressed')==='true','Onglet actif absent');
  state.reports[0].status='Brouillon';state.reports[1].status='Brouillon';
  const client=document.querySelector('#reportClientFilter');
  const consolidation=document.querySelector('#reportConsolidationClient');
  function choose(el,value){el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));}
  for(let i=0;i<12;i++){
    choose(client,i%2?'demo agl':'demo servair');
    assert(document.querySelector('#reportClientFilter')===client,'Le select Client a ete detruit');
    const rows=[...document.querySelectorAll('.reports-workbench-table tbody tr')];
    assert(rows.length===300,'Nombre de rapports incorrect');
    assert(rows.every(r=>r.textContent.includes(i%2?'DEMO AGL':'DEMO SERVAIR')),'Rapports du mauvais client');
    assert(document.querySelector('#reportSiteFilter').options.length===2,'Sites non filtres');
    choose(consolidation,i%2?'DEMO AGL':'DEMO SERVAIR');
    assert(document.querySelector('#reportConsolidationClient')===consolidation,'Le select de consolidation a ete detruit');
    assert(document.querySelector('#reportConsolidationSite').options.length===3,'Sites de consolidation non filtres');
  }
  document.querySelector('[data-print-report]').click();assert(opens===1,'Action PDF non fonctionnelle ou dupliquee');
  choose(document.querySelector('#reportConsolidationDate'),'2026-09-17');
  choose(document.querySelector('#reportConsolidationSite'),'Site AGL');
  choose(document.querySelector('#reportConsolidationType'),'maintenance');
  const campaign=document.querySelector('#reportConsolidationCampaign');campaign.value='DEMO campagne septembre';campaign.dispatchEvent(new Event('input'));
  assert(!document.querySelector('#consolidateReportsButton').disabled,'Preparation principale inaccessible');
  const control=document.querySelector('[data-source-control]');control.checked=false;control.dispatchEvent(new Event('change',{bubbles:true}));
  assert(selectedReportControls().length===299,'Exclusion du controle non prise en compte');
  control.checked=true;control.dispatchEvent(new Event('change',{bubbles:true}));assert(selectedReportControls().length===300,'Reselection impossible');
  const linked=state.reports[0];linked.typeDetails={_mainReportId:'DEMO-MAIN'};
  assert(!reportMatchesQuickFilter(linked),'Controle rattache toujours dans la file principale');
  state.reportQuickFilter='source-controls';assert(reportMatchesQuickFilter(linked),'Controle source inaccessible');state.reportQuickFilter='';
  const search=document.querySelector('#reportSearchInput');search.value='introuvable';search.dispatchEvent(new Event('input'));
  assert(document.querySelector('#reportSearchInput')===search,'Champ de recherche detruit');
  assert(document.querySelector('.empty-table'),'Etat vide absent');
  state.reports.push({id:'DEMO-MAIN',reportNumber:'DEMO-MAIN',clientName:'DEMO AGL',siteAddress:'Site AGL',visitDate:'2026-09-17',reportType:'maintenance',status:'Valide',typeDetails:{consolidated:'true',_sourceReportIds:['0']}});
  updateReportConsolidationPanel('client');
  choose(document.querySelector('#reportConsolidationRevision'),'DEMO-MAIN');
  assert(reportRevisionBase().id==='DEMO-MAIN','Rapport initial non selectionne');
  assert(selectedReportControls().some(r=>r.id==='0'),'Controle original non reintegre');
  assert(document.querySelector('[data-source-control="0"]').disabled,'Controle historique retirable');
  assert(document.querySelector('#consolidateReportsButton').textContent.includes('nouvelle version'),'Libelle revision absent');
  assert(document.querySelector('#reportConsolidationCampaign').value.includes('DEMO-MAIN'),'Campagne non renseignee');
  choose(consolidation,'DEMO SERVAIR');
  assert(!reportRevisionBase(),'Ancienne revision conservee apres changement de client');
  document.querySelector('#result').textContent='PASS : 600 rapports, 12 changements de client et de consolidation, sites lies, recherche vide, action PDF unique. '+Math.round(performance.now()-start)+' ms';
}catch(e){document.querySelector('#result').textContent='FAIL : '+e.message;console.error(e)}
</script>`;
fs.mkdirSync('/tmp/scr-report-filter-test', {recursive:true});
fs.writeFileSync('/tmp/scr-report-filter-test/index.html', html);
console.log('/tmp/scr-report-filter-test/index.html');
