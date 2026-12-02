const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

(async () => {
  const data = JSON.parse(fs.readFileSync(process.env.PORTAL_FIXTURE || '/tmp/bb-portal-deployed.json'));
  data.access.previewReadOnly = true;
  const out = path.resolve('tmp/portal-preview-release');
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('http://portal.test/**', route => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/session') return route.fulfill({ json: { user: data.user } });
      if (url.pathname === '/api/client-portal/bootstrap') return route.fulfill({ json: data });
      const file = path.join(process.cwd(), 'public', url.pathname === '/portail-client/' ? 'portail-client/index.html' : url.pathname);
      return route.fulfill(fs.existsSync(file) ? { path: file } : { status: 404, body: '' });
    });
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const view of ['dashboard', 'reports', 'equipment', 'settings']) {
        await page.goto(`http://portal.test/portail-client/?previewUserId=${data.user.id}&view=${view}`);
        await page.locator('#portalView').waitFor();
        await page.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${width} ${view} overflow`);
        assert.deepEqual(await page.locator('img').evaluateAll(images => images.filter(i => !i.complete || !i.naturalWidth).map(i => i.src)), [], 'Missing images');
        if (view === 'reports') {
          assert.match(await page.locator('#portalView').innerText(), /RAP-2026-1199/);
          await page.locator('[data-report-filter="search"]').fill('1199');
          assert.equal(await page.locator('.report-row').count(), 1);
          assert.match(await page.getByRole('link', { name: 'Actions correctives + photos', exact: true }).getAttribute('href'), /variant=anomalies.*previewUserId=/);
        }
        if (view === 'dashboard' || view === 'reports') await page.screenshot({ path: `${out}/bb-${view}-${width}.png`, fullPage: true });
      }
    }
    assert.deepEqual(errors, []);
    console.log('PASS: BB dashboard/reports/equipment/profile, desktop/tablet/mobile, images, search, scoped downloads');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
