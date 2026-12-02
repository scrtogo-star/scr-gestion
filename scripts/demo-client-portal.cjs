// Isolated in-memory portal simulation: no database or production API access.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../public');
const sites = ['Usine principale', 'Entrepot logistique', 'Siege administratif', 'Atelier technique'].map((name, i) => ({
  id: `demo-site-${i + 1}`, name, address: `Adresse fictive ${i + 1} - Lome`, active: true
}));
const types = [
  ['Extincteur poudre ABC', '6 kg'], ['Extincteur CO₂', '5 kg'],
  ['Extincteur eau pulvérisée', '9 L'], ['Extincteur eau + additif', '6 L'],
  ['Extincteur poudre ABC', '50 kg']
];
const equipment = [];
function add(family, type, capacity, siteIndex, index) {
  const site = sites[siteIndex];
  equipment.push({
    id: `demo-${index}`, assetCode: `DEMO-${family === 'Extincteur' ? 'EXT' : 'EQ'}-${String(index).padStart(3, '0')}`,
    equipmentFamily: family, equipmentType: type, category: type, capacity,
    siteId: site.id, linkedSiteName: site.name, siteAddress: site.address,
    zone: index % 2 ? 'Secteur 1' : 'Secteur 2', location: `Emplacement fictif ${index}`,
    state: index % 7 === 0 ? 'Non conforme' : index % 5 === 0 ? 'À surveiller' : 'Conforme',
    nextMaintenance: '2027-03-25'
  });
}
for (let s = 0; s < 4; s++) types.forEach(([type, capacity], i) => add('Extincteur', type, capacity, s, s * 5 + i + 1));
for (let s = 0; s < 4; s++) {
  add('RIA', 'RIA DN33', 'DN33', s, 21 + s * 4);
  add('Hydrant', 'Poteau incendie', 'DN100', s, 22 + s * 4);
  add('Détection incendie', 'Détecteur optique', '', s, 23 + s * 4);
  add('Éclairage de sécurité', 'BAES évacuation', '', s, 24 + s * 4);
}
const conform = equipment.filter(a => a.state === 'Conforme').length;
const user = { name: 'Responsable HSE - DEMO', email: 'demo@example.invalid' };
const data = {
  access: { selectedClient: { id: 'demo-client', name: 'ENTREPRISE DEMO - Parc fictif' }, clients: [], portalRole: 'client_qhse' },
  dashboard: { sites: sites.length, equipment: equipment.length, conformEquipment: conform, conformityRate: Math.round(conform / equipment.length * 100), openAnomalies: 0, plannedInterventions: 0 },
  sites, equipment, reports: [], interventions: [], documents: [], requests: []
};
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const json = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };
  if (req.method !== 'GET') return json(403, { error: 'Simulation uniquement : aucune donnée ne sera enregistrée ni envoyée à SCR.' });
  if (url.pathname === '/api/session') return json(200, { user });
  if (url.pathname === '/api/client-portal/bootstrap') return json(200, data);
  if (url.pathname.startsWith('/api/')) return json(404, { error: 'Document indisponible en simulation.' });
  const relative = url.pathname === '/' || url.pathname === '/portail-client/' ? 'portail-client/index.html' : url.pathname.slice(1);
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return json(404, { error: 'Introuvable' });
  let content = fs.readFileSync(file);
  if (file.endsWith('index.html')) content = content.toString().replace('<body>', '<body><div style="padding:12px;background:#fff4da;color:#5d4200;text-align:center;font:14px Arial">SIMULATION — 36 équipements fictifs, dont 20 extincteurs. Aucun lien avec les données clients réelles.</div>');
  res.writeHead(200, { 'Content-Type': `${mime[path.extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-store' });
  res.end(content);
});
server.listen(Number(process.env.DEMO_PORT || 4186), '127.0.0.1', () => console.log(`Simulation: http://127.0.0.1:${server.address().port}/portail-client/`));
