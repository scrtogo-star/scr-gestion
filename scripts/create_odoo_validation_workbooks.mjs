import fs from "node:fs/promises";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const root = "/Users/josias/Documents/SCR - GESTION";
const outputDir = `${root}/outputs/odoo-validation`;
const dataPath = `${outputDir}/odoo-validation-data.json`;

const SCR_RED = "#C8102E";
const ANTHRACITE = "#1F2937";
const BORDER = "#E5E7EB";
const LIGHT = "#F8F9FA";
const WARNING = "#F59E0B";

function colLetter(index) {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function matrix(headers, rows) {
  return [headers, ...rows];
}

function styleSheet(sheet, rowCount, colCount, options = {}) {
  sheet.showGridLines = false;
  sheet.freezePanes.freezeRows(1);
  const lastCol = colLetter(colCount - 1);
  const used = sheet.getRange(`A1:${lastCol}${Math.max(rowCount, 1)}`);
  used.format.font = { name: "Aptos", size: 10, color: ANTHRACITE };
  used.format.wrapText = true;
  used.format.borders = { preset: "inside", style: "thin", color: BORDER };

  const header = sheet.getRange(`A1:${lastCol}1`);
  header.format.fill = { color: options.headerColor || ANTHRACITE };
  header.format.font = { name: "Aptos", size: 10, bold: true, color: "#FFFFFF" };
  header.format.rowHeightPx = 34;

  if (rowCount > 1) {
    const body = sheet.getRange(`A2:${lastCol}${rowCount}`);
    body.format.rowHeightPx = 38;
  }
}

function writeDataSheet(workbook, name, headers, rows, widths, options = {}) {
  const sheet = workbook.worksheets.add(name);
  const values = matrix(headers, rows);
  sheet.getRangeByIndexes(0, 0, values.length, headers.length).values = values;
  styleSheet(sheet, values.length, headers.length, options);

  widths.forEach((width, index) => {
    sheet.getRange(`${colLetter(index)}:${colLetter(index)}`).format.columnWidth = width;
  });
  return sheet;
}

function addSummarySheet(workbook, title, rows) {
  const sheet = workbook.worksheets.add("Synthèse");
  sheet.showGridLines = false;
  sheet.getRange("A1:D1").merge();
  sheet.getRange("A1").values = [[title]];
  sheet.getRange("A1").format.font = { name: "Aptos Display", size: 18, bold: true, color: ANTHRACITE };
  sheet.getRange("A1").format.rowHeightPx = 42;

  sheet.getRangeByIndexes(2, 0, rows.length + 1, 2).values = [["Contrôle", "Valeur"], ...rows];
  sheet.getRange(`A3:B${rows.length + 3}`).format.font = { name: "Aptos", size: 11, color: ANTHRACITE };
  sheet.getRange("A3:B3").format.fill = { color: SCR_RED };
  sheet.getRange("A3:B3").format.font = { name: "Aptos", bold: true, color: "#FFFFFF" };
  sheet.getRange(`A3:B${rows.length + 3}`).format.borders = { preset: "all", style: "thin", color: BORDER };
  sheet.getRange("A:A").format.columnWidth = 42;
  sheet.getRange("B:B").format.columnWidth = 22;
}

async function saveWorkbook(workbook, fileName) {
  await fs.mkdir(outputDir, { recursive: true });
  const xlsx = await SpreadsheetFile.exportXlsx(workbook);
  await xlsx.save(`${outputDir}/${fileName}`);
}

async function buildClients(data) {
  const workbook = Workbook.create();
  addSummarySheet(workbook, "Validation Odoo - Clients à importer", [
    ["Lignes analysées", data.summary.clients_rows],
    ["Base SCR modifiée", "Non"],
    ["Import production lancé", "Non"],
    ["Règle", "Créer / Fusionner / Ignorer après validation SCR"],
  ]);
  writeDataSheet(
    workbook,
    "Clients à importer",
    [
      "Client Odoo",
      "ID externe Odoo",
      "Client SCR correspondant, s'il existe",
      "Coordonnées principales",
      "NIF/TVA si disponible",
      "Classement automatique",
      "Action proposée",
      "Motif ou commentaire",
      "Décision finale SCR",
    ],
    data.clients,
    [32, 30, 34, 54, 20, 24, 18, 58, 24],
    { headerColor: SCR_RED },
  );
  await saveWorkbook(workbook, "SCR-validation-clients-a-importer-Odoo.xlsx");
}

async function buildTariffs(data) {
  const workbook = Workbook.create();
  addSummarySheet(workbook, "Validation Odoo - Tarifs clients", [
    ["Couples client/article", data.summary.tariff_rows],
    ["Conflits de prix", data.summary.conflicts],
    ["Prix définitif sélectionné automatiquement sur conflit", "Non"],
    ["Base SCR modifiée", "Non"],
    ["Import production lancé", "Non"],
  ]);
  writeDataSheet(
    workbook,
    "Tarifs clients à valider",
    [
      "Client",
      "Article/prestation",
      "Prix rencontrés dans Odoo",
      "Date de chaque prix ou dernière utilisation",
      "Prix le plus récent",
      "Nombre d'occurrences",
      "Source : devis, facture ou liste de prix",
      "Prix proposé pour SCR",
      "Statut",
      "Décision finale",
    ],
    data.tariffs,
    [28, 52, 26, 64, 18, 18, 26, 22, 18, 24],
    { headerColor: ANTHRACITE },
  );
  writeDataSheet(
    workbook,
    "Listes de prix Odoo",
    [
      "ID liste",
      "Nom liste",
      "Produit",
      "Application",
      "Pourcentage",
      "Remise",
      "Début",
      "Fin",
      "Commentaire",
    ],
    data.pricelists,
    [32, 28, 42, 24, 16, 16, 16, 16, 54],
    { headerColor: WARNING },
  );
  await saveWorkbook(workbook, "SCR-validation-tarifs-clients-Odoo.xlsx");
}

async function buildPayments(data) {
  const workbook = Workbook.create();
  addSummarySheet(workbook, "Validation Odoo - Paiements non rapprochés", [
    ["Factures à rapprocher", data.summary.invoices_unmatched],
    ["Paiements non rapprochés", data.summary.payments_unmatched],
    ["Factures classées impayées automatiquement", "Non"],
    ["Base SCR modifiée", "Non"],
    ["Import production lancé", "Non"],
  ]);
  writeDataSheet(
    workbook,
    "Factures paiement à valider",
    [
      "Facture",
      "Client",
      "Date facture",
      "Échéance",
      "Total HT lignes",
      "Paiement Odoo indiqué",
      "Statut rapprochement",
      "Commentaire",
    ],
    data.invoices_unmatched,
    [18, 34, 16, 16, 18, 34, 34, 58],
    { headerColor: SCR_RED },
  );
  writeDataSheet(
    workbook,
    "Paiements non rapprochés",
    ["Paiement Odoo", "Client/Fournisseur", "Date paiement", "Journal", "Montant", "Référence Odoo", "Commentaire"],
    data.payments_unmatched,
    [22, 38, 16, 18, 16, 26, 50],
    { headerColor: ANTHRACITE },
  );
  await saveWorkbook(workbook, "SCR-validation-paiements-non-rapproches-Odoo.xlsx");
}

const data = JSON.parse(await fs.readFile(dataPath, "utf8"));
await buildClients(data);
await buildTariffs(data);
await buildPayments(data);
console.log(JSON.stringify(data.summary, null, 2));
