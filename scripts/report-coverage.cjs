// Coverage is based on source controls, never on consolidated copies.
function reportCoverage(assets, reports) {
  const parse = (value, fallback) => { try { return typeof value === 'string' ? JSON.parse(value) : value || fallback; } catch { return fallback; } };
  const ids = new Map(assets.map(asset => [asset.id, asset]));
  const codes = new Map();
  for (const asset of assets) {
    for (const code of [asset.assetCode, ...(parse(asset.technicalData, {}).previousCodes || [])]) {
      if (!code) continue;
      const key = String(code).trim().toUpperCase();
      if (!codes.has(key)) codes.set(key, new Set());
      codes.get(key).add(asset.id);
    }
  }
  const links = new Map(assets.map(asset => [asset.id, new Map()]));
  for (const report of reports) {
    const details = parse(report.typeDetails, {});
    if (details.consolidated || details._sourceReportIds) continue;
    for (const item of parse(report.equipmentItems, [])) {
      const matches = codes.get(String(item.assetCode || item.reference || '').trim().toUpperCase());
      // A populated UUID must never fall back to another equipment's code.
      const id = item.assetId || (matches?.size === 1 ? [...matches][0] : null);
      if (!ids.has(id)) continue;
      links.get(id).set(report.id, { id: report.id, reportNumber: report.reportNumber, visitDate: report.visitDate, status: report.status, technicianName: report.technicianName || '' });
    }
  }
  const equipment = assets.map(({ technicalData, ...asset }) => ({ ...asset, controls: [...links.get(asset.id).values()].sort((a,b) => String(b.visitDate).localeCompare(String(a.visitDate))) }));
  return { equipment, counts: { total: equipment.length, controlled: equipment.filter(a => a.controls.length).length, missing: equipment.filter(a => !a.controls.length).length, multiple: equipment.filter(a => a.controls.length > 1).length } };
}
module.exports = { reportCoverage };
