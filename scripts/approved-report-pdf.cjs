const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const fields = ['id', 'clientName', 'siteAddress', 'visitDate', 'status', 'reportNumber', 'summary', 'anomalies', 'recommendations', 'typeDetails', 'equipmentItems', 'anomalyItems', 'photos', 'signature'];
const digest = value => crypto.createHash('sha256').update(value).digest('hex');

// Call only after the report's existing visibility/tenant checks have succeeded.
function approvedClientReportPdf({ dataDir, reportId, audience, variant, equipmentId, getRow }) {
  if (audience !== 'client' || variant !== 'client-complete' || equipmentId) return null;
  if (!/^[a-f0-9-]{36}$/i.test(reportId)) return null;
  const folder = path.join(dataDir, 'approved-reports', reportId);
  const manifestPath = path.join(folder, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return null;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const row = getRow(reportId);
  if (!row || row.status !== 'Valide' || manifest.reportId !== reportId ||
      fields.some(key => manifest.fieldHashes?.[key] !== digest(String(row[key] ?? '')))) {
    throw new Error('Le rapport a changé depuis l’approbation du PDF. Une nouvelle version approuvée est nécessaire.');
  }
  const pdf = fs.readFileSync(path.join(folder, 'approved.pdf'));
  if (!pdf.subarray(0, 5).equals(Buffer.from('%PDF-')) || digest(pdf) !== manifest.sha256) {
    throw new Error('Intégrité du PDF approuvé non confirmée. Contactez SCR.');
  }
  return pdf;
}
module.exports = { approvedClientReportPdf, fields, digest };
