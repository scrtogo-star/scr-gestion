const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../public/app.js'), 'utf8');
const state = {
  reportConsolidationClient: 'ARCEP', reportConsolidationSite: '__all_sites__',
  reportConsolidationDate: '2026-10-01', reportConsolidationEndDate: '2026-10-13',
  reportConsolidationType: 'maintenance', reportConsolidationCampaign: 'Test',
  reports: [
    {id:'a', clientName:'ARCEP', siteAddress:'Site A'},
    {id:'b', clientName:'ARCEP', siteAddress:'Site B'},
    {id:'c', clientName:'BB', siteAddress:'Site C'},
    {id:'old', clientName:'ARCEP', siteAddress:'Site B', visitDate:'2026-09-01'},
    {id:'linked', clientName:'ARCEP', siteAddress:'Site A', typeDetails:{_mainReportId:'parent'}},
    {id:'other', clientName:'ARCEP', siteAddress:'Site B', reportType:'livraison'}
  ].map(r=>({visitDate:'2026-10-12',reportType:'maintenance',...r}))
};
const context = vm.createContext({state, reportRevisionBase:()=>null,
  reportEquipmentCount:()=>1, reportAnomalyCount:()=>0, roleCanManageDirectionScope:()=>true,
  uniqueValues:v=>[...new Set(v)], reportRevisionOptions:()=>[],
  reportTypeOptions:()=>[{value:'maintenance',label:'Maintenance'}], escapeHtml:v=>String(v??'')});
for (const name of ['reportConsolidationCandidates','selectedReportControls','renderReportConsolidationPanel']) {
  const rest=source.slice(source.indexOf(`function ${name}(`));
  vm.runInContext(rest.slice(0,rest.slice(1).search(/\n(?:async )?function /)+1),context);
}
assert.equal(context.selectedReportControls().map(r=>r.id).join(','),'a,b');
assert.match(context.renderReportConsolidationPanel(),/value="__all_sites__" selected>Tous les sites du client/);
state.reportConsolidationSite='Site B';
assert.equal(context.selectedReportControls().map(r=>r.id).join(','),'b');
state.reportConsolidationSite='';
assert.equal(context.selectedReportControls().length,0);
state.reportConsolidationSite='__all_sites__'; state.reportConsolidationClient='BB';
assert.equal(context.selectedReportControls().map(r=>r.id).join(','),'c');
console.log('PASS: all-sites option, single-site selection, client/date/type isolation and linked-control exclusion.');
