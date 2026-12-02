const { createHash } = require('node:crypto');

const code = item => String(item.reference || item.assetCode || item.code || '').trim();
const key = value => String(value || '').trim().toLocaleLowerCase('fr');
const hash = src => createHash('sha256').update(src).digest('hex');

// Follow only selected controls; never search the entire park by a similar code.
function selectedControlPhotos(root, references, loadReport) {
  const photos = [], warnings = [], cache = new Map([[root.id, root]]);
  const read = id => {
    if (!cache.has(id)) cache.set(id, loadReport(id));
    return cache.get(id);
  };
  for (const reference of new Set(references.map(key))) {
    const matches = (root.equipmentItems || []).filter(item => key(code(item)) === reference);
    if (matches.length !== 1) { warnings.push({ reference, reason: 'Identification non unique' }); continue; }
    const original = matches[0];
    if (['manquant', 'non retrouve', 'non retrouvé'].includes(key(original.status))) continue;
    let item = original, current = root, valid = true;
    const visited = new Set([root.id]);
    while (item.sourceReportId) {
      const source = read(item.sourceReportId), index = item.sourceItemIndex;
      const allowed = current.typeDetails?._sourceReportIds;
      if (!source || visited.has(source.id) || visited.size >= 20 ||
          (Array.isArray(allowed) && !allowed.includes(source.id)) ||
          !Number.isInteger(index) || index < 0 || !source.equipmentItems?.[index]) { valid = false; break; }
      const candidate = source.equipmentItems[index];
      const sameClient = root.clientId && source.clientId ? root.clientId === source.clientId :
        Boolean(root.clientName && source.clientName && key(root.clientName) === key(source.clientName));
      if (!sameClient || key(code(candidate)) !== reference ||
          (item.assetId && candidate.assetId && item.assetId !== candidate.assetId)) { valid = false; break; }
      visited.add(source.id); current = source; item = candidate;
    }
    if (!valid) { warnings.push({ reference, reason: 'Lien au contrôle source à vérifier' }); continue; }
    const candidates = [];
    const add = (photo, source) => {
      if (typeof photo === 'string') photo = { src: photo };
      const src = photo?.src || photo?.dataUrl || '';
      if (!src.startsWith('data:image/')) return;
      candidates.push({ ...photo, src, equipmentRef: code(original),
        sourceReportId: photo.sourceReportId || source.id,
        sourceReportNumber: photo.sourceReportNumber || source.reportNumber,
        caption: photo.caption || `Photo du contrôle : ${source.reportNumber || ''} - ${source.visitDate || ''}` });
    };
    // Explicit complementary photos in the main report remain authoritative additions.
    if (current !== root) for (const photo of root.photos || []) {
      if (key(photo.equipmentRef) === reference && (!photo.sourceReportId || photo.sourceReportId === root.id)) add(photo, root);
    }
    // Prefer authored metadata over the generic equipment-photo fallback.
    for (const photo of current.photos || []) {
      const ref = typeof photo === 'string' ? '' : key(photo.equipmentRef);
      if (ref === reference || (!ref && current.equipmentItems.length === 1)) add(photo, current);
    }
    for (const anomaly of current.anomalyItems || []) {
      if (key(anomaly.equipmentRef) === reference && anomaly.photo) add({ src: anomaly.photo, category: 'anomaly' }, current);
    }
    if (item.photo) add({ src: item.photo, category: 'control' }, current);
    const seen = new Set();
    for (const photo of candidates) {
      const digest = hash(photo.src);
      if (!seen.has(digest)) { seen.add(digest); photos.push(photo); }
    }
    if (!seen.size) warnings.push({ reference, reason: 'Photo absente du contrôle retenu' });
  }
  const owners = new Map();
  for (const photo of photos) {
    const digest = hash(photo.src);
    if (!owners.has(digest)) owners.set(digest, new Set());
    owners.get(digest).add(key(photo.equipmentRef));
  }
  return { photos: photos.filter(photo => {
    if (owners.get(hash(photo.src)).size === 1) return true;
    warnings.push({ reference: photo.equipmentRef, reason: 'Même image associée à plusieurs équipements' });
    return false;
  }), warnings };
}

module.exports = { selectedControlPhotos };
