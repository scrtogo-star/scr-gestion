const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'server.js'), 'utf8');
const names = ['reportPdfLocation', 'reportEquipmentPdfStatus', 'reportEquipmentPdfRow', 'hasNokChecklist', 'equipmentActionLabel', 'reportAnomalyPdfRow'];
const context = vm.createContext({});
for (const name of names) {
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf('\nfunction ', start + 1);
  vm.runInContext(source.slice(start, end), context);
}
for (const [item, expected] of [
  [{}, 'Non renseigné'], [{status: 'Conforme'}, 'Conforme'],
  [{status: 'conforme', checklist: {pression: 'NOK'}}, 'Action corrective'],
  [{status: 'anomalie'}, 'Action corrective'], [{status: 'manquant'}, 'Non retrouvé'],
  [{status: 'conforme', action: 'recharge'}, 'À surveiller']
]) assert.equal(context.reportEquipmentPdfStatus(item), expected);
assert.equal(context.reportEquipmentPdfRow({reference: 'EXT-001', zone: 'Secteur 1', capacity: '9 kg'}, 0).zone, 'Secteur 1');
assert.equal(context.reportAnomalyPdfRow({description: 'Flexible usé'}, 0).intervention, 'Action à définir par le responsable');
console.log('PASS statuts prudents, zone/capacité et aucune recommandation inventée');
