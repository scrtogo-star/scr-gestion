const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

(async () => {
  const server = fs.readFileSync('server.js', 'utf8');
  const normalize = server.slice(server.indexOf('function normalizeSearch('), server.indexOf('\nfunction paginationRequested'));
  const calculation = server.match(/const conformAssets = assets\.filter\([^\n]+/)[0];
  const metrics = vm.createContext({ assets: [{ state: 'Conforme' }, { state: 'Non conforme' }, { state: 'conforme' }, { state: '' }, { state: 'Non conforme', status: 'Conforme' }] });
  assert.equal(vm.runInContext(`${normalize}\n${calculation}\nconformAssets`, metrics), 2);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const data = {
      access: { selectedClient: { id: 'demo', name: 'CLIENT DEMO' }, clients: [], portalRole: 'client_qhse' },
      dashboard: { sites: 2, equipment: 60, conformityRate: 50, conformEquipment: 30, openAnomalies: 0, plannedInterventions: 0 },
      sites: [{ id: 's1', name: 'Usine', active: true }, { id: 's2', name: 'Depot', active: true }],
      equipment: Array.from({ length: 60 }, (_, i) => ({ assetCode: `EXT-DEMO-${String(i).padStart(3, '0')}`, siteId: i < 30 ? 's1' : 's2', linkedSiteName: i < 30 ? 'Usine' : 'Depot', zone: i < 30 ? 'Secteur 1' : 'Secteur 2', equipmentType: i % 2 ? 'CO2' : 'Poudre ABC', capacity: '5 kg', state: i % 2 ? 'Conforme' : 'Non conforme' })),
      reports: [{ id: 'demo-report', reportNumber: 'DEMO-RPT-001', siteAddress: 'Usine', visitDate: '2026-09-25', typeDetails: { consolidated: true }, equipmentRefs: [{ assetCode: 'EXT-DEMO-001' }] }], interventions: [], requests: [], documents: []
    };
    for (const [equipmentFamily, equipmentType, category] of [
      ['RIA', 'RIA DN33', ''], ['Hydrant', 'Poteau incendie', ''], ['SSI', 'Detecteur', ''],
      ['Extincteur', 'Extincteur eau + additif', ''], ['Extincteur', 'Extincteur eau', ''],
      ['Extincteur', 'Extincteur', ''], ['Extincteur', 'Extincteur', 'CO2 5 kg']
    ]) data.equipment.push({ assetCode: `TEST-${data.equipment.length}`, siteId: 's2', zone: 'Secteur 2', equipmentFamily, equipmentType, category });
    await page.route('http://portal.test/**', async route => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/session') return route.fulfill({ json: { user: { name: 'DEMO' } } });
      if (url.pathname === '/api/client-portal/bootstrap') return route.fulfill({ json: data });
      const file = path.join(process.cwd(), 'public', url.pathname === '/' ? 'portail-client/index.html' : url.pathname);
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
      return route.fulfill({ path: file });
    });
    await page.goto('http://portal.test/');
    await page.locator('.chart-row[data-equipment-focus="Non conforme"]').waitFor();
    assert.equal(await page.locator('.chart-row[data-equipment-focus="Non renseigné"] .chart-value').innerText(), '7 · 10 %');
    assert.match(await page.locator('.chart-row[data-site-equipment="s2"]').innerText(), /37 · 15 non conforme/);
    await page.screenshot({ path: '/tmp/portal-dashboard-improved.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: '/tmp/portal-charts-mobile.png', fullPage: true, animations: 'disabled' });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.locator('.chart-row[data-site-equipment="s2"]').click();
    assert.equal(await page.locator('[data-equipment-filter="site"]').inputValue(), 's2');
    await page.locator('[data-view="dashboard"]').click();
    await page.locator('.chart-row[data-equipment-focus="Non conforme"]').click();
    assert.equal(await page.locator('[data-equipment-filter="status"]').inputValue(), 'Non conforme');
    await page.locator('#resetEquipmentFilters').click();
    await page.locator('[data-equipment-detail="EXT-DEMO-001"]').click();
    assert.match(await page.locator('#portalView').innerText(), /DEMO-RPT-001/);
    await page.screenshot({ path: '/tmp/portal-detail-improved.png', fullPage: true });
    assert.equal(await page.getByRole('link', { name: 'PDF', exact: true }).getAttribute('href'), '/api/reports/demo-report/print?audience=client&variant=client-complete&template=carlito&photoAppendix=0&download=1');
    await page.locator('#backToEquipment').click();
    await page.locator('[data-equipment-detail="EXT-DEMO-001"]').click();
    await page.locator('[data-view="sites"]').click();
    await page.locator('[data-site-equipment="s2"]').click();
    assert.equal(await page.locator('#backToEquipment').count(), 0);
    assert.equal(await page.locator('[data-equipment-filter="site"]').inputValue(), 's2');
    await page.locator('#resetEquipmentFilters').click();
    await page.locator('[data-view="dashboard"]').click();
    await page.locator('#openAnomalyReports').click();
    assert.equal(await page.locator('[data-report-filter="anomalies"]').inputValue(), 'open');
    assert.match(await page.locator('#portalReportResults').innerText(), /0 rapport/);
    await page.locator('#resetReportFilters').click();
    assert.match(await page.locator('#portalReportResults').innerText(), /1 rapport/);
    await page.locator('[data-view="reports"]').click();
    await page.locator('[data-report-filter="search"]').pressSequentially('DEMO-RPT');
    assert.match(await page.locator('#portalReportResults').innerText(), /Rapport consolidé/);
    await page.locator('[data-report-filter="site"]').selectOption('s2');
    assert.match(await page.locator('#portalReportResults').innerText(), /Aucun rapport/);
    await page.locator('[data-view="equipment"]').click();
    assert.equal(await page.locator('tbody tr').count(), 25);
    await page.getByRole('button', { name: 'Page suivante', exact: true }).click();
    assert.match(await page.locator('tbody tr').first().innerText(), /025/);
    await page.locator('[data-equipment-filter="site"]').selectOption('s1');
    assert.equal(await page.locator('[data-equipment-filter="zone"] option').count(), 2);
    assert.equal(await page.locator('[data-equipment-filter="type"]').count(), 0);
    await page.locator('[data-equipment-filter="family"]').selectOption('Extincteurs');
    await page.locator('[data-equipment-filter="type"]').selectOption('CO₂');
    assert.equal(await page.locator('tbody tr').count(), 15);
    await page.locator('#resetEquipmentFilters').click();
    const search = page.locator('[data-equipment-filter="search"]');
    await search.pressSequentially('EXT-DEMO-059');
    assert.equal(await search.inputValue(), 'EXT-DEMO-059');
    assert.equal(await page.locator('tbody tr').count(), 1);
    assert.match(await page.locator('tbody').innerText(), /059/);
    await search.fill('INEXISTANT');
    assert.match(await page.locator('tbody').innerText(), /Aucun/);
    await page.locator('[data-view="sites"]').click();
    await page.locator('[data-site-equipment="s2"]').click();
    assert.equal(await page.locator('[data-equipment-filter="site"]').inputValue(), 's2');
    await page.locator('[data-equipment-filter="family"]').selectOption('Extincteurs');
    for (const type of ['Eau', 'Eau + additif', 'Non renseigné']) {
      await page.locator('[data-equipment-filter="type"]').selectOption(type);
      assert.equal(await page.locator('tbody tr').count(), 1);
    }
    for (const family of ['RIA', 'Hydrants', 'SSI / Détection incendie']) {
      await page.locator('[data-equipment-filter="family"]').selectOption(family);
      assert.equal(await page.locator('[data-equipment-filter="type"]').count(), 0);
      assert.equal(await page.locator('tbody tr').count(), 1);
      assert.match(await page.locator('tbody').innerText(), new RegExp(family.split(' / ')[0]));
    }
    await page.locator('[data-equipment-filter="family"]').selectOption('Extincteurs');
    await page.locator('[data-equipment-filter="type"]').selectOption('CO₂');
    await page.screenshot({ path: '/tmp/portal-equipment-desktop.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: '/tmp/portal-equipment-mobile.png', fullPage: true, animations: 'disabled' });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    console.log('PASS: pagination, dependent zones, types, search focus, empty state, site navigation and mobile width');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
