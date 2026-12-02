const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const source = fs.readFileSync('public/app.js', 'utf8');
const start = source.indexOf('let workshopQrDecoderPromise;');
const end = source.indexOf('async function addWorkshopBatchQr(', start);
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent('<input id="workshopBatchQr"><p id="workshopBatchQrMessage"></p><button id="addWorkshopBatchQr">Ajouter</button><input id="photo" type="file">');
    await page.addScriptTag({ path: 'public/terrain/vendor/jsQR.js' });
    await page.addScriptTag({ content: source.slice(start, end) + '\nvar received = ""; async function addWorkshopBatchQr() { received = document.querySelector("#workshopBatchQr").value; } document.querySelector("#photo").addEventListener("change", readWorkshopQrPhoto);' });
    await page.locator('#photo').setInputFiles('tmp/pdfs/qr-labels-wordmark-test.pdf.png');
    await page.waitForFunction(() => !document.querySelector('#addWorkshopBatchQr').disabled);
    assert.match(await page.locator('#workshopBatchQrMessage').textContent(), /QR non détecté/);
    await page.evaluate(() => { window.jsQR = () => ({ data: 'EXT-DEMO-001' }); });
    await page.locator('#photo').setInputFiles('tmp/pdfs/qr-labels-wordmark-test.pdf.png');
    await page.waitForFunction(() => received === 'EXT-DEMO-001');
    await page.locator('#photo').setInputFiles({ name: 'invalid.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('invalid') });
    await page.waitForFunction(() => document.querySelector('#workshopBatchQrMessage').textContent.includes('Photo illisible'));
    assert.equal(await page.locator('#addWorkshopBatchQr').isDisabled(), false);
    console.log('PASS: image decode failure handled; simulated QR result passed to equipment lookup; unreadable photo handled; controls restored.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
