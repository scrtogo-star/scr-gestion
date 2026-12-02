const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

(async () => {
  for (const engine of (process.env.CHROME_PATH ? [chromium] : [chromium, webkit])) {
    const browser = await engine.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
    try {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await page.setContent('<form><label>Photo<input id="interventionPhoto" type="file" accept="image/*"></label></form>');
      await page.addScriptTag({ path: path.join(__dirname, '../public/scr-code/photo-inputs.js') });
      const file = name => ({ name, mimeType: 'image/png', buffer: Buffer.from('test') });
      const selected = () => page.evaluate(() => [...SCRPhotoInputs.files(document.querySelector('#interventionPhoto'))].map(f => f.name));
      let chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: 'Prendre une photo' }).click();
      const camera = await chooser;
      assert.equal(await camera.element().getAttribute('capture'), 'environment');
      await camera.setFiles(file('camera.png'));
      assert.deepEqual(await selected(), ['camera.png']);
      chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: 'Choisir un fichier' }).click();
      const gallery = await chooser;
      assert.equal(await gallery.element().getAttribute('capture'), null);
      await gallery.setFiles(file('gallery.png'));
      assert.deepEqual(await selected(), ['gallery.png']);
      await page.evaluate(() => document.querySelector('form').reset());
      assert.deepEqual(await selected(), []);
      await page.evaluate(() => {
        const input = document.createElement('input');
        input.type = 'file'; input.name = 'deploymentPhotos'; input.multiple = true;
        document.querySelector('form').append(input);
      });
      await page.getByRole('button', { name: 'Prendre une photo' }).nth(1).waitFor();
      await page.locator('[name="deploymentPhotos"]').setInputFiles([file('a.png'), file('b.png')]);
      assert.equal(await page.evaluate(() => SCRPhotoInputs.files(document.querySelector('[name="deploymentPhotos"]')).length), 2);
      console.log(engine.name() + ': camera, files, reset and dynamic form OK');
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
