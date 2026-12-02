const path = require("path");
const { pathToFileURL } = require("url");

async function main() {
  const { chromium } = require("/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
  const root = path.resolve(__dirname, "..");
  const input = path.join(root, "public", "offres", "offre-technique-phase-1.html");
  const output = path.join(root, "public", "offres", "offre-technique-phase-1.pdf");
  const browser = await chromium.launch({
    headless: true,
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1240, height: 1754 }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(input).href, { waitUntil: "networkidle" });
    await page.emulateMedia({ media: "print" });
    await page.pdf({
      path: output,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0mm", right: "0mm", bottom: "0mm", left: "0mm" }
    });
  } finally {
    await browser.close();
  }
  console.log(output);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
