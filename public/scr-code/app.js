const BASE_URL = window.location.origin && window.location.origin !== "null" ? window.location.origin : "https://app.scrtogo.com";
const MAINTENANCE_POLICY_VERSION = "20260713-frequency-v1";
const MAINTENANCE_REMINDER_DAYS = 30;
const CENTRAL_SYNC_KEY = "scr-qr-central-sync-v1";

const viewRoutes = {
  dashboard: "/",
  clients: "/clients",
  sites: "/sites",
  imports: "/imports",
  assets: "/equipements",
  intervention: "/interventions",
  reports: "/rapports",
  anomalies: "/anomalies",
  validations: "/validations",
  documents: "/documents",
  "state-engine": "/moteur-etat",
};

const routeViews = Object.fromEntries(
  Object.entries(viewRoutes).map(([view, route]) => [route, view])
);

function normalizeRoute(pathname) {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "");
}

const severityMap = {
  "Conforme": ["Conforme", 0],
  "Illisible": ["À corriger", 1],
  "Absent": ["À corriger", 1],
  "Usé": ["Maintenance requise", 2],
  "Brisé": ["Maintenance requise", 2],
  "Endommagé": ["Maintenance requise", 2],
  "Faible": ["Maintenance requise", 2],
  "Bosselé": ["Maintenance requise", 2],
  "Non vérifié": ["Maintenance requise", 2],
  "Non vérifiée": ["Maintenance requise", 2],
  "Compactée": ["Maintenance requise", 2],
  "Sous-poids": ["Recharge requise", 3],
  "Fissuré": ["Hors service", 4],
  "Percé": ["Hors service", 4],
  "Manquant": ["Hors service", 4],
  "Absente": ["Hors service", 4],
  "Critique": ["Hors service", 4],
  "Surpression": ["Hors service", 4],
  "Fuite": ["Hors service", 4],
  "Corrosion légère": ["À corriger", 1],
  "Corrosion grave": ["À remplacer", 5],
  "Corrosion perforante": ["À remplacer", 5],
};

const capacityOptions = {
  "Extincteur portatif": ["1 kg", "2 kg", "3 kg", "5 kg", "6 kg", "9 kg", "12 kg"],
  "Extincteur sur roues": ["CO₂ 10 kg sur roues", "25 kg", "30 kg", "50 kg", "100 kg"],
};

const equipmentCatalog = {
  "Extincteur": {
    prefix: "EXT",
    categories: ["Extincteur portatif", "Extincteur sur roues"],
    capacityByCategory: capacityOptions,
    categoryLabel: "Catégorie",
    capacityLabel: "Capacité",
    typePlaceholder: "ABC, CO₂, Eau + additif",
    defaultType: "Poudre ABC",
    extraFields: [
      ["agent", "Agent extincteur", "Poudre ABC, CO₂, eau + additif"],
      ["pressure", "Pression", "Zone verte, faible, surpression"],
      ["weight", "Poids / charge", "9 kg, 6 kg, 5 kg CO₂"],
    ],
  },
  "RIA": {
    prefix: "RIA",
    categories: ["RIA mural", "RIA pivotant", "RIA sur armoire"],
    capacities: ["DN 19", "DN 25", "DN 33", "Non applicable"],
    categoryLabel: "Type RIA",
    capacityLabel: "Diamètre",
    typePlaceholder: "RIA, robinet, lance, tuyau",
    defaultType: "RIA",
    extraFields: [
      ["hoseLength", "Longueur tuyau", "20 m, 30 m"],
      ["valve", "Vanne / robinet", "Conforme, à remplacer"],
      ["flow", "Débit mesuré", "L/min"],
    ],
  },
  "Hydrant": {
    prefix: "HYD",
    categories: ["Poteau incendie", "Bouche incendie", "Point d'eau"],
    capacities: ["DN 80", "DN 100", "DN 150", "Non applicable"],
    categoryLabel: "Type hydrant",
    capacityLabel: "Diamètre",
    typePlaceholder: "Poteau, bouche, vanne",
    defaultType: "Poteau incendie",
    extraFields: [
      ["flow", "Débit mesuré", "m³/h"],
      ["pressure", "Pression statique / résiduelle", "bar"],
      ["access", "Accessibilité", "Libre, obstruée, à corriger"],
    ],
  },
  "Pompe incendie": {
    prefix: "PMP",
    categories: ["Pompe principale", "Pompe jockey", "Motopompe", "Groupe incendie"],
    capacities: ["m³/h", "bar", "kW", "Non applicable"],
    categoryLabel: "Type pompe",
    capacityLabel: "Caractéristique",
    typePlaceholder: "Débit, pression, puissance",
    defaultType: "Groupe incendie",
    extraFields: [
      ["flow", "Débit nominal", "m³/h"],
      ["pressure", "Pression nominale", "bar"],
      ["power", "Puissance moteur", "kW / CV"],
    ],
  },
  "Détection incendie": {
    prefix: "DET",
    categories: ["Centrale", "Détecteur fumée", "Détecteur chaleur", "Déclencheur manuel", "Diffuseur sonore", "Tableau de report"],
    capacities: ["Adressable", "Conventionnel", "Radio", "Non applicable"],
    categoryLabel: "Organe de détection",
    capacityLabel: "Technologie",
    typePlaceholder: "Centrale, détecteur, DM, diffuseur",
    defaultType: "Adressable",
    extraFields: [
      ["loop", "Boucle / zone", "Boucle 1, Zone bureaux"],
      ["address", "Adresse équipement", "Adresse SSI"],
      ["testMode", "Mode de test", "Fumée, chaleur, déclenchement manuel"],
    ],
  },
  "Porte coupe-feu": {
    prefix: "PCF",
    categories: ["Porte battante", "Porte coulissante", "Bloc porte", "Rideau coupe-feu"],
    capacities: ["EI30", "EI60", "EI90", "EI120", "Non applicable"],
    categoryLabel: "Type porte",
    capacityLabel: "Classement feu",
    typePlaceholder: "Porte, ferme-porte, ventouse",
    defaultType: "Porte coupe-feu",
    extraFields: [
      ["closing", "Fermeture automatique", "Conforme, lente, impossible"],
      ["seal", "Joints intumescents", "Présents, absents, endommagés"],
      ["clearance", "Jeu / obstacle", "Aucun, à corriger"],
    ],
  },
  "Colonne sèche / humide": {
    prefix: "COL",
    categories: ["Colonne sèche", "Colonne humide", "Prise incendie", "Alimentation pompier"],
    capacities: ["DN 65", "DN 100", "Non applicable"],
    categoryLabel: "Type colonne",
    capacityLabel: "Diamètre",
    typePlaceholder: "Colonne sèche ou humide",
    defaultType: "Colonne sèche",
    extraFields: [
      ["level", "Niveau desservi", "R+1, sous-sol, toiture"],
      ["pressure", "Pression d'essai", "bar"],
      ["valve", "Robinet / prise", "Conforme, à corriger"],
    ],
  },
  "Système d'extinction automatique": {
    prefix: "SEA",
    categories: ["Sprinkler", "FM-200", "IG-55", "CO₂", "Brouillard d'eau", "Poste de contrôle"],
    capacities: ["K-factor", "2 kg", "8 kg", "80 L", "140 L", "DN 100", "Non applicable"],
    categoryLabel: "Système",
    capacityLabel: "Charge / caractéristique",
    typePlaceholder: "Sprinkler, gaz, poste, diffuseur",
    defaultType: "Système automatique",
    extraFields: [
      ["agent", "Agent / fluide", "Eau, FM-200, IG-55, CO₂"],
      ["zone", "Zone protégée", "Local serveur, salle électrique"],
      ["trigger", "Déclenchement", "Auto, manuel, électrique"],
    ],
  },
  "Autres": {
    prefix: "EQP",
    categories: ["Équipement technique", "Accessoire", "Système"],
    capacities: ["Non applicable"],
    categoryLabel: "Catégorie",
    capacityLabel: "Caractéristique",
    typePlaceholder: "Préciser le type",
    defaultType: "Équipement technique",
    extraFields: [
      ["description", "Description technique", "Référence, usage, contrainte"],
    ],
  },
};

const equipmentTypeNames = Object.keys(equipmentCatalog);
const sivopExtinguisherBulkGroups = [
  { label: "CO₂ 10 kg", equipmentType: "Extincteur CO₂", agent: "CO₂", capacity: "10 kg", quantity: 2, codePrefix: "EXT-SIVOP-CO2-10KG", exactSeries: true },
  { label: "Poudre ABC 50 kg", equipmentType: "Extincteur poudre ABC", agent: "Poudre ABC", capacity: "50 kg", quantity: 3, codePrefix: "EXT-SIVOP-ABC-50KG", exactSeries: true },
  { label: "CO₂ 5 kg", equipmentType: "Extincteur CO₂", agent: "CO₂", capacity: "5 kg", quantity: 30, codePrefix: "EXT-SIVOP-CO2-5KG", exactSeries: true },
  { label: "Poudre ABC 6 kg", equipmentType: "Extincteur poudre ABC", agent: "Poudre ABC", capacity: "6 kg", quantity: 4, codePrefix: "EXT-SIVOP-ABC-6KG", exactSeries: true },
  { label: "Eau pulvérisée 9 L", equipmentType: "Extincteur eau pulvérisée", agent: "Eau pulvérisée", capacity: "9 L", quantity: 20, codePrefix: "EXT-SIVOP-EAU-9L", exactSeries: true },
  { label: "Poudre ABC 9 kg", equipmentType: "Extincteur poudre ABC", agent: "Poudre ABC", capacity: "9 kg", quantity: 76, codePrefix: "EXT-SIVOP-ABC-9KG", exactSeries: true },
];

const stateLevels = [
  { state: "Conforme", level: 0, description: "Équipement opérationnel" },
  { state: "À corriger", level: 1, description: "Anomalie mineure sans impact immédiat" },
  { state: "Maintenance requise", level: 2, description: "Intervention technique nécessaire" },
  { state: "Recharge requise", level: 3, description: "Recharge ou diagnostic de perte nécessaire" },
  { state: "Hors service", level: 4, description: "Équipement indisponible temporairement" },
  { state: "À remplacer", level: 5, description: "Équipement à retirer du parc" },
];

const stateRules = [
  ["Étiquette / QR Code", "Illisible", "À corriger", 1],
  ["Étiquette / QR Code", "Absent", "À corriger", 1],
  ["Flexible", "Usé", "Maintenance requise", 2],
  ["Flexible", "Fissuré / percé / manquant", "Hors service", 4],
  ["Goupille / scellé", "Absente", "Hors service", 4],
  ["Goupille / scellé", "Brisé / endommagé", "Maintenance requise", 2],
  ["Pression", "Faible", "Maintenance requise", 2],
  ["Pression", "Critique / surpression", "Hors service", 4],
  ["Corps / cuve", "Corrosion légère", "À corriger", 1],
  ["Corps / cuve", "Fuite", "Hors service", 4],
  ["Corps / cuve", "Corrosion grave / perforante", "À remplacer", 5],
  ["Poids CO₂", "Sous-poids", "Recharge requise", 3],
  ["Poudre ABC", "Compactée", "Maintenance requise", 2],
];

let assets = [];
let clientRecords = [];
let siteRecords = [];
let userRecords = [];
let currentUser = null;
let selectedAssetId = assets[0]?.id;
let pendingImport = null;
let pendingImportWorkbookName = "";
let pendingImportBuffer = null;

selectedAssetId = "";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function centralApiAvailable() {
  return true;
}

function isCentralAsset(asset) {
  return Boolean(asset?.source === "api" || asset?.dbId);
}

async function fetchCentralQrData() {
  if (!centralApiAvailable()) return null;
  const response = await fetch("/api/scr-qr/bootstrap", {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  if (response.status === 401) {
    showCentralSessionWarning();
    return null;
  }
  if (!response.ok) return null;
  return response.json();
}

function showCentralSessionWarning() {
  const badge = $("#centralSessionBadge");
  if (badge) badge.textContent = "Connexion SCR Gestion requise";
  const target = $("#kpiGrid");
  if (!target) return;
  const loginUrl = `/?next=${encodeURIComponent(currentScrCodePath())}`;
  target.innerHTML = `
    <article class="kpi central-session-warning">
      <span>Session centrale</span>
      <strong>Connexion requise</strong>
      <p>Ouvrez SCR Gestion et reconnectez-vous pour utiliser SCR Code sans deuxième compte.</p>
      <a class="primary-button" href="${escapeHtml(loginUrl)}">Se connecter et ouvrir le QR</a>
    </article>
  `;
}

function currentScrCodePath() {
  return `${window.location.pathname || "/scr-code/"}${window.location.search || ""}${window.location.hash || ""}`;
}

function updateCentralSessionBadge() {
  const badge = $("#centralSessionBadge");
  if (!badge) return;
  badge.textContent = currentUser
    ? `${currentUser.name || currentUser.email || "Utilisateur SCR"} · ${currentUser.roleLabel || currentUser.baseRole || currentUser.role || "SCR"}`
    : "Session SCR Gestion";
}

function mapCentralAsset(asset) {
  const code = asset.assetCode || asset.id;
  const technicalData = asset.technicalData || {};
  const deployment = technicalData.deployment || {};
  return {
    id: code,
    dbId: asset.id || "",
    clientId: asset.clientId || "",
    siteId: asset.siteId || "",
    qrCodeId: asset.qrCode || `QR-${code}`,
    qrUrl: asset.qrUrl || `${BASE_URL}/equipment/${code}`,
    equipmentFamily: asset.equipmentFamily || asset.equipmentType || "Extincteur",
    client: asset.linkedClientName || asset.clientName || "",
    site: asset.linkedSiteName || asset.siteAddress || "",
    sourceSiteNumber: asset.sourceSiteNumber || "",
    zone: asset.zone || "",
    location: asset.location || "À confirmer sur site",
    category: asset.category || asset.equipmentType || "Équipement technique",
    capacity: asset.capacity || "",
    type: asset.equipmentType || "",
    brand: asset.brand || "",
    serial: asset.serialNumber || "",
    owner: asset.owner || "Client",
    frequencyMonths: Number(asset.frequencyMonths || 12),
    lastMaintenance: asset.lastMaintenance || "",
    nextMaintenance: asset.nextMaintenance || "",
    state: asset.state || asset.deploymentStatus || "À déployer",
    deploymentStatus: asset.deploymentStatus || asset.state || "À déployer",
    contract: asset.contract || "",
    lot: asset.lot || "",
    latitude: asset.latitude || "",
    longitude: asset.longitude || "",
    tour: asset.tour || "",
    passageOrder: asset.passageOrder || "",
    gpsStatus: asset.gpsStatus || "",
    observations: asset.observations || "",
    photos: Array.isArray(asset.photos) ? asset.photos : [],
    photoBefore: asset.photoBefore || "",
    photoAfter: asset.photoAfter || "",
    technicalData,
    deploymentPhotos: Array.isArray(deployment.deploymentPhotos) ? deployment.deploymentPhotos : [],
    signature: deployment.signature || "",
    executionNote: deployment.executionNote || "",
    siteResponsible: deployment.siteResponsible || "",
    sitePhone: deployment.sitePhone || "",
    deploymentNotes: deployment.deploymentNotes || "",
    history: Array.isArray(asset.history) ? asset.history : [],
    source: "api",
  };
}

function mapCentralClient(client) {
  return {
    id: client.clientCode || client.id,
    dbId: client.id || "",
    name: client.name,
    status: client.active ? "Actif" : "Archivé",
    code: client.clientCode,
  };
}

function mapCentralSite(site) {
  return {
    id: site.siteCode || site.id,
    dbId: site.id || "",
    clientId: site.clientId || "",
    client: site.clientName || "",
    site: site.name || "",
    sourceSiteNumber: site.sourceSiteNumber || "",
    latitude: site.latitude || "",
    longitude: site.longitude || "",
    sourceLatitude: site.sourceLatitude || "",
    sourceLongitude: site.sourceLongitude || "",
    tour: site.tour || "",
    passageOrder: site.passageOrder || "",
    gpsStatus: site.gpsStatus || "",
    observations: site.observations || "",
    zones: Array.isArray(site.zones) ? site.zones : [],
    status: site.gpsStatus || "Actif",
  };
}

async function syncFromCentralApi() {
  try {
    const data = await fetchCentralQrData();
    if (!data) return;
    const centralAssets = (data.assets || []).map(mapCentralAsset);
    const centralClients = (data.clients || []).map(mapCentralClient);
    const centralSites = (data.sites || []).map(mapCentralSite);
    currentUser = data.user || currentUser;
    updateCentralSessionBadge();
    if (!centralAssets.length && !centralSites.length) return;
    assets = centralAssets;
    clientRecords = centralClients;
    siteRecords = centralSites;
    userRecords = currentUser ? [currentUser] : [];
    selectedAssetId = selectedAssetId || assets[0]?.id || "";
    applyQrHashSelection();
    localStorage.setItem(CENTRAL_SYNC_KEY, JSON.stringify({ at: new Date().toISOString(), assets: assets.length, sites: siteRecords.length }));
    render();
    showView(viewFromLocation());
  } catch (error) {
    console.warn("Synchronisation API SCR QR indisponible", error);
  }
}

function addMonths(dateText, months) {
  return calculateNextMaintenance(dateText, months);
}

function calculateNextMaintenance(dateText, months) {
  if (!dateText) return "";
  const date = new Date(`${dateText}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setMonth(date.getMonth() + Number(months));
  return date.toISOString().slice(0, 10);
}

function isMoovContract(assetOrContext = {}) {
  const client = String(assetOrContext.client || "").toLowerCase();
  const contract = String(assetOrContext.contract || "").toLowerCase();
  return client.includes("moov") || contract.includes("mat/scr/0116/2026");
}

function defaultMaintenanceFrequency(assetOrContext = {}) {
  if (isMoovContract(assetOrContext)) return 6;
  return Number(assetOrContext.frequencyMonths) || 12;
}

function frequencyLabel(months) {
  const value = Number(months);
  if (value === 1) return "Mensuelle";
  if (value === 3) return "Trimestrielle";
  if (value === 6) return "Semestrielle";
  if (value === 12) return "Annuelle";
  return `${value || "-"} mois`;
}

function maintenanceReminder(asset) {
  const days = daysUntil(asset.nextMaintenance);
  if (!Number.isFinite(days)) return { label: "Non planifiée", className: "warn" };
  if (days < 0) return { label: `En retard de ${Math.abs(days)} j`, className: "danger" };
  if (days <= MAINTENANCE_REMINDER_DAYS) return { label: `Dans ${days} j`, className: "warn" };
  return { label: "Planifiée", className: "" };
}

function daysUntil(dateText) {
  if (!dateText) return Number.POSITIVE_INFINITY;
  const today = new Date();
  const target = new Date(`${dateText}T00:00:00`);
  if (Number.isNaN(target.getTime())) return Number.POSITIVE_INFINITY;
  return Math.ceil((target - today) / 86400000);
}

function formatDate(dateText) {
  if (!dateText) return "-";
  return new Intl.DateTimeFormat("fr-FR").format(new Date(`${dateText}T00:00:00`));
}

function stateClass(state) {
  if (["Hors service", "À remplacer"].includes(state)) return "danger";
  if (["À corriger", "Maintenance requise", "Recharge requise", "À déployer", "À confirmer", "Coordonnées GPS à vérifier"].includes(state)) return "warn";
  return "";
}

function codeSegment(value, maxLength) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, maxLength);
}

function normalizeLookupCode(value) {
  const raw = String(value || "").trim();
  const fromHash = raw.includes("#equipment/") ? raw.split("#equipment/").pop() : raw;
  const fromQuery = fromHash.includes("code=") ? fromHash.split("code=").pop().split("&")[0] : fromHash;
  const fromUrl = fromQuery.split("/").filter(Boolean).pop() || fromQuery;
  try {
    return decodeURIComponent(fromUrl).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  } catch (_) {
    return fromUrl.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  }
}

function compactLookupCode(value) {
  return normalizeLookupCode(value).replace(/[^A-Z0-9]/g, "");
}

function assetLookupValues(asset) {
  return [asset.id, asset.assetCode, asset.qrCodeId, asset.qrUrl, ...(asset.technicalData?.previousCodes || []), asset.client, asset.site, asset.location, asset.zone, asset.serial]
    .filter(Boolean)
    .flatMap((value) => [value, String(value).split("/").filter(Boolean).pop()]);
}

function assetMatchesLookup(asset, query) {
  const normalized = normalizeLookupCode(query);
  const compact = compactLookupCode(query);
  return assetLookupValues(asset).some((value) => normalizeLookupCode(value) === normalized || compactLookupCode(value) === compact);
}

function assetCodeBase(data) {
  const equipmentCode = equipmentCatalog[data.equipmentFamily]?.prefix || codeSegment(data.equipmentFamily, 3) || "EQP";
  return [
    codeSegment(equipmentCode, 3) || "EQP",
    codeSegment(data.client, 3) || "CLI",
    codeSegment(data.site, 3) || "SIT",
  ].join("-");
}

function isShortAssetCodeForData(code, data) {
  if (data.importId && /^[A-Z0-9]+-[A-Z0-9]{2,8}-[A-Z0-9]{4}-\d{3}$/.test(String(code || ""))) return true;
  return new RegExp(`^${assetCodeBase(data)}-\\d{3}$`).test(String(code || ""));
}

function generateAssetCode(data, existingAssets = assets) {
  const base = assetCodeBase(data);
  const usedNumbers = new Set(
    existingAssets
      .map((asset) => String(asset.id || "").match(new RegExp(`^${base}-(\\d{1,3})$`)))
      .filter(Boolean)
      .map((match) => Number(match[1]))
  );
  for (let number = 1; number <= 999; number += 1) {
    if (!usedNumbers.has(number)) {
      return `${base}-${String(number).padStart(3, "0")}`;
    }
  }
  throw new Error(`La série de codes ${base}-001 à ${base}-999 est complète.`);
}

function findClientRecord(name) {
  return clientRecords.find((client) => client.name === name) || null;
}

function findSiteRecord(clientName, siteName) {
  return siteRecords.find((site) => site.client === clientName && site.site === siteName)
    || siteRecords.find((site) => site.site === siteName)
    || null;
}

function centralAssetPayload(asset) {
  const client = findClientRecord(asset.client);
  const site = findSiteRecord(asset.client, asset.site);
  const deploymentFiles = [
    ...(Array.isArray(asset.deploymentPhotos) ? asset.deploymentPhotos.map((item) => typeof item === "string" ? { name: "Photo déploiement", url: item } : item) : []),
    asset.signature ? { name: "Signature client", url: asset.signature } : null,
    asset.executionNote ? { name: "Bon d'exécution", url: asset.executionNote } : null,
  ].filter(Boolean);
  const photoList = [
    ...(Array.isArray(asset.photos) ? asset.photos : []),
    ...deploymentFiles,
  ].filter(Boolean).slice(0, 20);
  return {
    assetCode: asset.id,
    qrCode: asset.id,
    qrUrl: `/scr-code/#equipment/${asset.id}`,
    clientId: client?.dbId || "",
    siteId: site?.dbId || "",
    clientName: asset.client,
    siteAddress: asset.site,
    equipmentType: asset.equipmentFamily || asset.type || "Equipement",
    equipmentFamily: asset.equipmentFamily || asset.type || "Equipement",
    brand: asset.brand || "",
    capacity: asset.capacity || "",
    serialNumber: asset.serial || "",
    zone: asset.zone || "",
    location: asset.location || "",
    category: asset.category || "",
    owner: asset.owner || "Client",
    frequencyMonths: Number(asset.frequencyMonths || 12),
    lastMaintenance: asset.lastMaintenance || "",
    nextMaintenance: asset.nextMaintenance || "",
    state: asset.state || "Conforme",
    deploymentStatus: asset.deploymentStatus || asset.state || "Conforme",
    contract: asset.contract || "",
    lot: asset.lot || "",
    latitude: asset.latitude || "",
    longitude: asset.longitude || "",
    tour: asset.tour || "",
    passageOrder: asset.passageOrder || "",
    gpsStatus: asset.gpsStatus || "",
    observations: asset.observations || "",
    sourceSiteNumber: asset.sourceSiteNumber || "",
    importId: "SCR-CODE-MANUEL",
    photos: photoList,
    photoBefore: asset.photoBefore || "",
    photoAfter: asset.photoAfter || "",
    technicalData: {
      ...(asset.technicalData || {}),
      deployment: {
        siteResponsible: asset.siteResponsible || "",
        sitePhone: asset.sitePhone || "",
        deploymentNotes: asset.deploymentNotes || "",
        deploymentPhotos: asset.deploymentPhotos || [],
        signature: asset.signature || "",
        executionNote: asset.executionNote || "",
      },
    },
    history: asset.history || [],
  };
}

async function createAssetInCentralApi(asset) {
  if (!centralApiAvailable()) return null;
  const response = await fetch("/api/equipment-assets", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(centralAssetPayload(asset)),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.error || "Création centrale impossible.";
    throw new Error(response.status === 401 ? "Session expirée. Connectez-vous dans SCR Gestion puis revenez dans SCR Code." : message);
  }
  return payload.asset ? mapCentralAsset(payload.asset) : null;
}

async function createBulkAssetsInCentralApi(payload) {
  if (!centralApiAvailable()) return null;
  const response = await fetch("/api/equipment-assets/bulk", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.error || "Création en masse impossible.";
    throw new Error(response.status === 401 ? "Session expirée. Connectez-vous dans SCR Gestion puis revenez dans SCR Code." : message);
  }
  return data;
}

async function importRoadBookInCentralApi(payload) {
  const response = await fetch("/api/equipment-assets/import-roadbook", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.error || "Import Excel impossible.";
    throw new Error(response.status === 401 ? "Session expirée. Connectez-vous dans SCR Gestion puis revenez dans SCR Code." : message);
  }
  return data;
}

async function updateAssetInCentralApi(asset) {
  if (!centralApiAvailable() || !isCentralAsset(asset)) return null;
  const response = await fetch(`/api/equipment-assets/${encodeURIComponent(asset.id)}`, {
    method: "PATCH",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(centralAssetPayload(asset)),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(response.status === 401
      ? "Session expirée. Connectez-vous dans SCR Gestion puis revenez dans SCR Code."
      : (payload.error || "Mise à jour centrale impossible."));
  }
  return payload.asset ? mapCentralAsset(payload.asset) : null;
}

async function createCentralInterventionReport(asset, intervention) {
  if (!centralApiAvailable() || !isCentralAsset(asset)) return null;
  const response = await fetch("/api/scr-qr/interventions", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      assetId: asset.dbId || "",
      assetCode: asset.id,
      clientId: asset.clientId || "",
      siteId: asset.siteId || "",
      clientName: asset.client,
      siteAddress: asset.site,
      equipmentFamily: asset.equipmentFamily,
      category: asset.category,
      capacity: asset.capacity,
      brand: asset.brand,
      location: asset.location,
      zone: asset.zone,
      frequencyMonths: asset.frequencyMonths,
      interventionType: intervention.type,
      finalState: intervention.finalState,
      visitDate: intervention.visitDate,
      technician: intervention.technician,
      notes: intervention.notes,
      parts: intervention.parts,
      checks: intervention.checks,
      recommendation: intervention.recommendation,
      clientRep: intervention.clientRep,
      clientRole: intervention.clientRole,
      photo: intervention.photoDataUrl,
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(response.status === 401
      ? "Session expirée. Connectez-vous dans SCR Gestion puis revenez dans SCR Code."
      : (payload.error || "Création du rapport central impossible."));
  }
  return payload;
}

async function uploadFileToCentralApi(file, scope = "scr-code") {
  if (!file || !centralApiAvailable()) return null;
  const dataUrl = await readFileAsDataUrl(file);
  const response = await fetch("/api/files", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      name: file.name,
      type: file.type,
      scope,
      dataUrl,
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(response.status === 401
      ? "Session expirée. Connectez-vous dans SCR Gestion puis revenez dans SCR Code."
      : (payload.error || "Envoi du fichier impossible."));
  }
  return payload.file || null;
}

async function createClientInCentralApi(record) {
  if (!centralApiAvailable()) return null;
  const response = await fetch("/api/clients", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      name: record.name,
      contactName: record.contactName || record.contact || "",
      phone: record.phone || "",
      email: record.email || "",
      address: record.address || "",
      clientType: record.status === "Prospect" ? "Prospect" : "Client",
      observations: record.observations || "",
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(response.status === 401
      ? "Session expirée. Connectez-vous dans SCR Gestion puis revenez dans SCR Code."
      : (payload.error || "Création client centrale impossible."));
  }
  return payload.client ? mapCentralClient(payload.client) : null;
}

async function createSiteInCentralApi(record) {
  if (!centralApiAvailable()) return null;
  const client = findClientRecord(record.client);
  if (!client?.dbId) throw new Error("Client central introuvable. Synchronisez ou créez d'abord le client.");
  const response = await fetch("/api/sites", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      clientId: client.dbId,
      name: record.site,
      address: record.address || record.city || "",
      managerName: record.manager || record.managerName || "",
      phone: record.phone || "",
      observations: [
        record.zones?.length ? `Zones: ${record.zones.join(", ")}` : "",
        record.observations || "",
      ].filter(Boolean).join("\n"),
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(response.status === 401
      ? "Session expirée. Connectez-vous dans SCR Gestion puis revenez dans SCR Code."
      : (payload.error || "Création site centrale impossible."));
  }
  return payload.site ? mapCentralSite(payload.site) : null;
}

async function deleteAssetFromCentralApi(asset, confirmCode) {
  const response = await fetch(`/api/equipment-assets/${encodeURIComponent(asset.id)}`, {
    method: "DELETE",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ confirmCode }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(response.status === 401
      ? "Session expirée. Connectez-vous dans SCR Gestion puis revenez dans SCR Code."
      : (payload.error || "Suppression impossible."));
  }
  return payload;
}

function normalizeAssetCodes(records) {
  const normalized = [];
  let changed = false;
  records.forEach((asset) => {
    const nextAsset = { ...asset };
    if (!isShortAssetCodeForData(nextAsset.id, nextAsset)) {
      nextAsset.id = generateAssetCode(nextAsset, normalized);
      changed = true;
    }
    normalized.push(nextAsset);
  });
  return { records: normalized, changed };
}

function computeState(values) {
  const result = values.reduce((max, value) => {
    const [state, severity] = severityMap[value] || ["Conforme", 0];
    return severity > max.severity ? { state, severity } : max;
  }, { state: "Conforme", severity: 0 });
  return result.state;
}

function render() {
  [
    renderDashboard,
    renderAssetList,
    renderAssetDetail,
    renderInterventionOptions,
    renderAnomalies,
    renderStateEngine,
    renderSites,
    renderClients,
    renderImportState,
    renderDocuments,
    renderValidations,
  ].forEach((renderModule) => {
    try {
      renderModule();
    } catch (error) {
      console.warn(`Module non rendu: ${renderModule.name}`, error);
    }
  });
}

function renderDashboard() {
  const total = assets.length;
  const compliant = assets.filter((asset) => asset.state === "Conforme").length;
  const overdue = assets.filter((asset) => daysUntil(asset.nextMaintenance) < 0).length;
  const dueThisMonth = assets.filter((asset) => {
    const days = daysUntil(asset.nextMaintenance);
    return days >= 0 && days <= 30;
  }).length;
  const out = assets.filter((asset) => ["Hors service", "À remplacer"].includes(asset.state)).length;
  const kpis = [
    ["Équipements", total],
    ["Conformes", compliant],
    ["Échus", overdue],
    ["À maintenir sous 30 jours", dueThisMonth],
    ["Critiques", out],
  ];
  $("#kpiGrid").innerHTML = kpis.map(([label, value]) => `
    <article class="kpi"><span>${label}</span><strong>${value}</strong></article>
  `).join("");

  const dueAssets = [...assets]
    .sort((a, b) => daysUntil(a.nextMaintenance) - daysUntil(b.nextMaintenance))
    .slice(0, 8);
  $("#dueCount").textContent = `${dueAssets.length} équipement${dueAssets.length > 1 ? "s" : ""}`;
  $("#dueTable").innerHTML = dueAssets.map((asset) => {
    const reminder = maintenanceReminder(asset);
    return `
      <tr>
        <td>${asset.id}</td>
        <td>${asset.client}</td>
        <td>${asset.site} / ${asset.location}</td>
        <td>${formatDate(asset.nextMaintenance)}</td>
        <td><span class="status ${reminder.className}">${reminder.label}</span></td>
        <td><span class="status ${stateClass(asset.state)}">${asset.state}</span></td>
      </tr>
    `;
  }).join("");

  const counts = assets.reduce((acc, asset) => {
    acc[asset.category] = (acc[asset.category] || 0) + 1;
    return acc;
  }, {});
  $("#categoryBars").innerHTML = Object.entries(counts).map(([category, count]) => {
    const width = total ? Math.round((count / total) * 100) : 0;
    return `
      <div>
        <div class="bar-label"><strong>${category}</strong><span>${count}</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${width}%"></div></div>
      </div>
    `;
  }).join("");
}

function filteredAssets() {
  const search = $("#assetSearch").value.trim();
  const state = $("#stateFilter").value;
  return assets.filter((asset) => {
    const haystack = Object.values(asset).join(" ").toLowerCase();
    const normalizedHaystack = assetLookupValues(asset).map(normalizeLookupCode).join(" ");
    const compactHaystack = assetLookupValues(asset).map(compactLookupCode).join(" ");
    const matchesSearch = !search
      || haystack.includes(search.toLowerCase())
      || normalizedHaystack.includes(normalizeLookupCode(search))
      || compactHaystack.includes(compactLookupCode(search));
    return (!state || asset.state === state) && matchesSearch;
  });
}

function populateQrLabelSelectors() {
  const centralClients = [...clientRecords]
    .filter((client) => client.dbId)
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "fr"));
  $("#qrLabelsClient").innerHTML = centralClients.length
    ? centralClients.map((client) => `
      <option value="${escapeHtml(client.dbId)}">${escapeHtml(client.name)}</option>
    `).join("")
    : `<option value="">Aucun client central disponible</option>`;

  const centralSites = [...siteRecords]
    .filter((site) => site.dbId)
    .sort((a, b) => `${a.client} ${a.site}`.localeCompare(`${b.client} ${b.site}`, "fr"));
  $("#qrLabelsSite").innerHTML = centralSites.length
    ? centralSites.map((site) => `
      <label class="qr-label-choice"><input type="checkbox" value="${escapeHtml(site.dbId)}"><span>${escapeHtml(site.client)} · ${escapeHtml(site.site)}</span></label>
    `).join("")
    : `<p>Aucun site central disponible</p>`;

  const tours = [...new Set(assets.map((asset) => asset.tour).filter(Boolean))]
    .sort((a, b) => String(a).localeCompare(String(b), "fr"));
  $("#qrLabelsTour").innerHTML = tours.length
    ? tours.map((tour) => `<option value="${escapeHtml(tour)}">${escapeHtml(tour)}</option>`).join("")
    : `<option value="">Aucune tournée disponible</option>`;
  populateQrLabelZones();
}

function populateQrLabelZones() {
  const zoneSelect = $("#qrLabelsZone");
  if (!zoneSelect) return;
  const clientId = $("#qrLabelsClient")?.value || "";
  const counts = assets.reduce((acc, asset) => {
    const zone = String(asset.zone || "").trim();
    if (!zone) return acc;
    if (clientId && asset.clientId !== clientId) return acc;
    acc.set(zone, (acc.get(zone) || 0) + 1);
    return acc;
  }, new Map());
  const zones = [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "fr"));
  zoneSelect.innerHTML = zones.length
    ? zones.map(([zone, count]) => `<label class="qr-label-choice"><input type="checkbox" value="${escapeHtml(zone)}"><span>${escapeHtml(zone)} - ${count} équipement${count > 1 ? "s" : ""}</span></label>`).join("")
    : `<p>Aucune zone disponible pour ce client</p>`;
}

function updateQrLabelsFields() {
  const mode = $("#qrLabelsMode").value;
  $("#qrLabelsClientField").classList.toggle("hidden", !["client", "zone"].includes(mode));
  $("#qrLabelsFamilyField").classList.toggle("hidden", !["client", "site", "tour", "zone"].includes(mode));
  $("#qrLabelsSiteField").classList.toggle("hidden", mode !== "site");
  $("#qrLabelsZoneField").classList.toggle("hidden", mode !== "zone");
  $("#qrLabelsTourField").classList.toggle("hidden", mode !== "tour");
  $("#qrLabelsCodesField").classList.toggle("hidden", !["codes", "selected"].includes(mode));
  if (mode === "zone") populateQrLabelZones();
  if (mode === "selected" && selectedAssetId) {
    $("#qrLabelsCodes").value = selectedAssetId;
  }
  $("#qrLabelsMessage").textContent = "Format OL125 : 10 étiquettes par page, 2 colonnes × 5 lignes.";
  $("#qrLabelsMessage").className = "form-message";
}

function openQrLabelsDialog() {
  if (!centralApiAvailable()) {
    alert("L’impression QR doit être lancée depuis SCR-app : http://127.0.0.1:4173/scr-code/");
    return;
  }
  populateQrLabelSelectors();
  updateQrLabelsFields();
  $("#qrLabelsDialog").showModal();
}

function closeQrLabelsDialog() {
  $("#qrLabelsDialog").close();
}

function buildQrLabelsUrl() {
  const mode = $("#qrLabelsMode").value;
  const params = new URLSearchParams({ mode: mode === "selected" ? "codes" : mode });
  params.set("showCapacity", $("#qrLabelsShowCapacity").checked ? "1" : "0");

  if (mode === "codes" || mode === "selected") {
    const codes = $("#qrLabelsCodes").value.trim();
    if (!codes) throw new Error("Indiquez au moins un code équipement.");
    params.set("codes", codes);
  }

  if (mode === "site") {
    const siteIds = [...document.querySelectorAll('#qrLabelsSite input:checked')].map((input) => input.value);
    if (!siteIds.length) throw new Error("Sélectionnez au moins un site.");
    siteIds.forEach((siteId) => params.append("siteId", siteId));
  }

  if (mode === "client") {
    const clientId = $("#qrLabelsClient").value;
    if (!clientId) throw new Error("Sélectionnez un client.");
    params.set("clientId", clientId);
  }

  if (mode === "zone") {
    const clientId = $("#qrLabelsClient").value;
    const zones = [...document.querySelectorAll('#qrLabelsZone input:checked')].map((input) => input.value);
    if (!clientId) throw new Error("Sélectionnez un client.");
    if (!zones.length) throw new Error("Sélectionnez au moins une zone ou un secteur.");
    params.set("clientId", clientId);
    zones.forEach((zone) => params.append("zone", zone));
  }

  if (mode === "tour") {
    const tour = $("#qrLabelsTour").value;
    if (!tour) throw new Error("Sélectionnez une tournée.");
    params.set("tour", tour);
  }

  const family = $("#qrLabelsFamily").value;
  if (family && ["client", "site", "tour", "zone"].includes(mode)) {
    params.set("family", family);
  }

  return `/api/equipment-assets/qr-labels.pdf?${params.toString()}`;
}

function submitQrLabels(event) {
  event.preventDefault();
  try {
    const url = buildQrLabelsUrl();
    window.open(url, "_blank", "noopener");
    closeQrLabelsDialog();
  } catch (error) {
    $("#qrLabelsMessage").textContent = error.message;
    $("#qrLabelsMessage").className = "form-message error";
  }
}

function renderAssetList() {
  const list = filteredAssets();
  if (selectedAssetId && !list.find((asset) => asset.id === selectedAssetId)) {
    selectedAssetId = list[0]?.id || assets[0]?.id;
  }
  $("#assetList").innerHTML = list.map((asset) => `
    <button class="asset-card ${asset.id === selectedAssetId ? "active" : ""}" data-asset-id="${asset.id}">
      <strong>${asset.id}</strong>
      <span>${asset.equipmentFamily || "Extincteur"} · ${asset.category}</span>
      <span>${asset.client} · ${asset.site}</span>
      <span>${asset.location}</span>
      <span class="status ${stateClass(asset.state)}">${asset.state}</span>
    </button>
  `).join("");
}

function renderAssetDetail() {
  const asset = assets.find((item) => item.id === selectedAssetId);
  if (!asset) {
    $("#assetDetail").innerHTML = `<div class="empty-detail"><span class="close-detail" aria-hidden="true">×</span><h2>Fiche équipement fermée</h2><p>Sélectionnez un équipement dans la liste pour ouvrir sa fiche.</p></div>`;
    return;
  }
  const qrUrl = asset.qrUrl || `${BASE_URL}/equipment/${asset.id}`;
  const qrImage = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrUrl)}`;
  const technicalEntries = Object.entries(asset.technicalData || {});
  const reminder = maintenanceReminder(asset);
  $("#assetDetail").innerHTML = `
    <div class="panel-heading">
      <div>
        <h2>${asset.id}</h2>
        <span>${asset.client} · ${asset.site}</span>
      </div>
      <div class="detail-heading-actions"><span class="status ${stateClass(asset.state)}">${asset.state}</span><button class="icon-button close-detail-button" type="button" data-close-asset-detail aria-label="Fermer la fiche équipement">×</button></div>
    </div>
    <div class="detail-grid">
      <div><span>Équipement</span><strong>${asset.equipmentFamily || "Extincteur"}</strong></div>
      <div><span>Zone / Secteur</span><strong>${asset.zone}</strong></div>
      <div><span>Emplacement précis</span><strong>${asset.location}</strong></div>
      <div><span>Catégorie</span><strong>${asset.category}</strong></div>
      <div><span>Capacité / type</span><strong>${asset.capacity} · ${asset.type}</strong></div>
      <div><span>Marque</span><strong>${asset.brand}</strong></div>
      <div><span>N° série</span><strong>${asset.serial}</strong></div>
      <div><span>Mise en service</span><strong>${formatDate(asset.commissionedAt)}</strong></div>
      <div><span>Dernière maintenance</span><strong>${formatDate(asset.lastMaintenance)}</strong></div>
      <div><span>Fréquence</span><strong>${frequencyLabel(asset.frequencyMonths)}</strong></div>
      <div><span>Prochaine maintenance</span><strong>${formatDate(asset.nextMaintenance)}</strong></div>
      <div><span>Rappel automatique</span><strong><span class="status ${reminder.className}">${reminder.label}</span></strong></div>
      <div><span>Propriétaire</span><strong>${asset.owner}</strong></div>
      <div><span>Statut déploiement</span><strong>${asset.deploymentStatus || asset.state}</strong></div>
      <div><span>Contrat / lot</span><strong>${[asset.contract, asset.lot].filter(Boolean).join(" · ") || "-"}</strong></div>
      <div><span>Tournée / ordre</span><strong>${asset.tour ? `${asset.tour} · ordre ${asset.passageOrder || "-"}` : "-"}</strong></div>
      <div><span>Coordonnées GPS</span><strong>${asset.latitude !== null && asset.latitude !== "" && asset.longitude !== null && asset.longitude !== "" && Number.isFinite(Number(asset.latitude)) && Number.isFinite(Number(asset.longitude)) ? `${Number(asset.latitude).toFixed(6)}, ${Number(asset.longitude).toFixed(6)}` : "À vérifier"}</strong></div>
      <div><span>Photos</span><strong>${asset.photos.join(", ") || "-"}</strong></div>
    </div>
    ${technicalEntries.length ? `
      <div class="history-list">
        <h3>Caractéristiques spécifiques</h3>
        <div class="technical-data-list">
          ${technicalEntries.map(([key, value]) => `
            <div class="history-item">
              <span>${escapeHtml(key)}</span>
              <strong>${escapeHtml(value)}</strong>
            </div>
          `).join("")}
        </div>
      </div>
    ` : ""}
    <div class="asset-photo-grid">
      ${asset.photoBefore ? `
        <figure>
          <img src="${asset.photoBefore}" alt="Photo avant ${asset.id}" />
          <figcaption>Photo avant</figcaption>
        </figure>
      ` : ""}
      ${asset.photoAfter ? `
        <figure>
          <img src="${asset.photoAfter}" alt="Photo après ${asset.id}" />
          <figcaption>Photo après</figcaption>
        </figure>
      ` : ""}
    </div>
    <div class="qr-box">
      <img src="${qrImage}" alt="QR Code ${asset.id}" />
      <div>
        <h3>QR Code équipement</h3>
        <strong class="print-code">${asset.id}</strong>
        <p>${qrUrl}</p>
        <div class="row-actions">
          <button class="primary-button small-button" type="button" data-print-qr="${asset.id}">Imprimer l’étiquette QR</button>
          <button class="ghost-button small-button" type="button" data-copy-qr="${asset.id}">Copier le lien</button>
          <button class="ghost-button small-button danger-button" type="button" data-delete-asset="${asset.id}">Supprimer / archiver</button>
        </div>
      </div>
    </div>
    <form class="deployment-form" data-deployment-form="${asset.id}">
      <div class="panel-heading"><div><h3>Suivi du déploiement</h3><span>Profil technicien — preuves et validation du site</span></div></div>
      <div class="form-grid">
        <label><span>Emplacement exact</span><input name="location" value="${escapeHtml(asset.location || "")}" /></label>
        <label><span>Statut de déploiement</span><select name="deploymentStatus">${["À déployer", "En cours", "Déployé", "À reprendre"].map((status) => `<option ${status === asset.deploymentStatus ? "selected" : ""}>${status}</option>`).join("")}</select></label>
        <label><span>Responsable du site</span><input name="siteResponsible" value="${escapeHtml(asset.siteResponsible || "")}" /></label>
        <label><span>Téléphone</span><input name="sitePhone" value="${escapeHtml(asset.sitePhone || "")}" /></label>
        <label class="full"><span>Photos de l’équipement et de l’emplacement</span><input name="deploymentPhotos" type="file" accept="image/*" multiple /></label>
        <label><span>Signature du responsable</span><input name="signature" type="file" accept="image/*" /></label>
        <label><span>Bon d’exécution signé</span><input name="executionNote" type="file" accept="image/*,.pdf" /></label>
        <label class="full"><span>Observations terrain</span><textarea name="deploymentNotes" rows="3">${escapeHtml(asset.deploymentNotes || "")}</textarea></label>
      </div>
      <div class="deployment-evidence">
        <span>Photos enregistrées : <strong>${asset.deploymentPhotos?.length || 0}</strong></span>
        <span>Signature : <strong>${asset.signature ? "Oui" : "Non"}</strong></span>
        <span>Bon d’exécution : <strong>${asset.executionNote ? "Oui" : "Non"}</strong></span>
      </div>
      <button class="primary-button" type="submit">Enregistrer le suivi terrain</button>
    </form>
    <div class="history-list">
      <h3>Historique</h3>
      ${asset.history.map((item) => `
        <div class="history-item">
          <strong>${formatDate(item.date)} · ${item.state}</strong>
          <span>${[item.type, item.technician].filter(Boolean).join(" · ")}</span>
          <p>${item.note}</p>
          ${item.photo ? `<img class="history-photo" src="${item.photo}" alt="Photo justificative ${asset.id}" />` : ""}
        </div>
      `).join("")}
    </div>
  `;
}

function renderInterventionOptions() {
  $("#interventionAsset").innerHTML = assets.map((asset) => `
    <option value="${asset.id}" ${asset.id === selectedAssetId ? "selected" : ""}>
      ${asset.id} · ${asset.client} · ${asset.location}
    </option>
  `).join("");
  updateComputedState();
}

function renderAnomalies() {
  const anomalies = assets.flatMap((asset) => {
    const latest = asset.history[0];
    if (!latest || latest.state === "Conforme") return [];
    return [{
      asset,
      anomaly: latest.note || "Anomalie à qualifier",
      severity: latest.state,
      photoRequired: ["Hors service", "À remplacer"].includes(latest.state),
      action: latest.state === "À remplacer" ? "Réforme / remplacement" : "Intervention technicien",
    }];
  });

  $("#anomalyTable").innerHTML = anomalies.map((item) => `
    <tr>
      <td>${item.asset.id}</td>
      <td>${item.asset.client}</td>
      <td>${item.anomaly}</td>
      <td><span class="status ${stateClass(item.severity)}">${item.severity}</span></td>
      <td>${item.photoRequired ? "Obligatoire" : "Optionnelle"}</td>
      <td>${item.action}</td>
    </tr>
  `).join("") || `<tr><td colspan="6">Aucune anomalie ouverte.</td></tr>`;
}

function renderStateEngine() {
  const stateScale = $("#stateScale");
  const stateRuleTable = $("#stateRuleTable");
  if (!stateScale || !stateRuleTable) return;

  stateScale.innerHTML = stateLevels.map((item) => `
    <article class="state-level">
      <strong>Niveau ${item.level}</strong>
      <span class="status ${stateClass(item.state)}">${item.state}</span>
      <p>${item.description}</p>
    </article>
  `).join("");

  stateRuleTable.innerHTML = stateRules.map(([point, finding, state, level]) => `
    <tr>
      <td>${point}</td>
      <td>${finding}</td>
      <td><span class="status ${stateClass(state)}">${state}</span></td>
      <td>${level}</td>
    </tr>
  `).join("");
}

function renderSites() {
  const fromAssets = assets.reduce((acc, asset) => {
    const key = `${asset.client}|${asset.site}`;
    acc[key] ||= {
      client: asset.client,
      site: asset.site,
      zones: new Set(),
      count: 0,
      nextMaintenance: asset.nextMaintenance,
      latitude: asset.latitude,
      longitude: asset.longitude,
      tour: asset.tour,
      passageOrder: asset.passageOrder,
      gpsStatus: asset.gpsStatus,
    };
    acc[key].zones.add(asset.zone);
    acc[key].count += 1;
    if (asset.nextMaintenance < acc[key].nextMaintenance) acc[key].nextMaintenance = asset.nextMaintenance;
    return acc;
  }, {});

  siteRecords.forEach((record) => {
    const key = `${record.client}|${record.site}`;
    fromAssets[key] ||= {
      client: record.client,
      site: record.site,
      zones: new Set(),
      count: 0,
      nextMaintenance: "",
      latitude: record.latitude,
      longitude: record.longitude,
      tour: record.tour,
      passageOrder: record.passageOrder,
      gpsStatus: record.gpsStatus,
    };
    (record.zones || []).forEach((zone) => fromAssets[key].zones.add(zone));
  });

  const sites = Object.values(fromAssets);

  $("#siteTable").innerHTML = sites.map((site) => `
    <tr>
      <td>${site.client}</td>
      <td>${site.site}</td>
      <td>${site.latitude !== null && site.latitude !== "" && site.longitude !== null && site.longitude !== "" && Number.isFinite(Number(site.latitude)) && Number.isFinite(Number(site.longitude)) ? `${Number(site.latitude).toFixed(6)}, ${Number(site.longitude).toFixed(6)}` : '<span class="status warn">À vérifier</span>'}</td>
      <td>${site.tour ? `${site.tour} · ordre ${site.passageOrder || "-"}` : "-"}</td>
      <td><span class="status ${stateClass(site.gpsStatus)}">${site.gpsStatus || "Validé"}</span></td>
      <td>${[...site.zones].join(", ") || "-"}</td>
      <td>${site.count}</td>
      <td>${site.nextMaintenance ? formatDate(site.nextMaintenance) : "-"}</td>
    </tr>
  `).join("");
}

function renderClients() {
  const fromAssets = assets.reduce((acc, asset) => {
    acc[asset.client] ||= { name: asset.client, sites: new Set(), total: 0, compliant: 0, open: 0 };
    acc[asset.client].sites.add(asset.site);
    acc[asset.client].total += 1;
    acc[asset.client].compliant += asset.state === "Conforme" ? 1 : 0;
    acc[asset.client].open += asset.state === "Conforme" ? 0 : 1;
    return acc;
  }, {});

  clientRecords.forEach((record) => {
    fromAssets[record.name] ||= { name: record.name, sites: new Set(), total: 0, compliant: 0, open: 0 };
  });

  siteRecords.forEach((record) => {
    fromAssets[record.client] ||= { name: record.client, sites: new Set(), total: 0, compliant: 0, open: 0 };
    fromAssets[record.client].sites.add(record.site);
  });

  const clients = Object.values(fromAssets);

  $("#clientTable").innerHTML = clients.map((client) => `
    <tr>
      <td>${client.name}</td>
      <td>${client.sites.size}</td>
      <td>${client.total}</td>
      <td>${client.compliant}</td>
      <td>${client.open}</td>
    </tr>
  `).join("");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizeImportHeader(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function findHeaderIndex(headers, candidates) {
  const normalizedCandidates = candidates.map(normalizeImportHeader);
  for (const candidate of normalizedCandidates) {
    const exactIndex = headers.findIndex((header) => header === candidate);
    if (exactIndex >= 0) return exactIndex;
  }
  for (const candidate of normalizedCandidates) {
    const partialIndex = headers.findIndex((header) => header.includes(candidate));
    if (partialIndex >= 0) return partialIndex;
  }
  return -1;
}

function siteCodeForImport(siteName) {
  const compact = codeSegment(siteName, 20);
  if (compact.startsWith("ATAKPAME")) return "ATKP";
  if (compact.startsWith("KPALIME")) return "KPAL";
  if (compact.startsWith("ANIE")) return "ANIE";
  return (compact.slice(0, 4) || "SITE").padEnd(4, "X");
}

function makeImportedAssetCode(row, clientCode, reservedIds, equipmentFamily = "Extincteur") {
  const equipmentCode = equipmentCatalog[equipmentFamily]?.prefix || "EQP";
  const base = `${equipmentCode}-${codeSegment(clientCode, 8) || "CLIENT"}-${siteCodeForImport(row.site)}`;
  for (let sequence = 1; sequence <= 999; sequence += 1) {
    const candidate = `${base}-${String(sequence).padStart(3, "0")}`;
    if (!reservedIds.has(candidate)) {
      reservedIds.add(candidate);
      return candidate;
    }
  }
  throw new Error(`Série complète pour ${base}.`);
}

async function ensureXlsxLoaded() {
  if (window.XLSX) return;
  await new Promise((resolve, reject) => {
    const existing = document.querySelector("script[data-xlsx-loader]");
    if (existing) {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", reject, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "xlsx.full.min.js?v=20260712-import-moov-9";
    script.dataset.xlsxLoader = "true";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Le lecteur Excel local n’est pas disponible."));
    document.head.appendChild(script);
  });
}

function parseRoadBook(buffer, fileName) {
  if (!window.XLSX) throw new Error("Le lecteur Excel local n’est pas disponible.");
  const workbook = XLSX.read(buffer, { type: "array", cellDates: false });
  let selected = null;
  workbook.SheetNames.forEach((sheetName) => {
    if (selected) return;
    const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, raw: true, defval: null });
    for (let rowIndex = 0; rowIndex < Math.min(matrix.length, 20); rowIndex += 1) {
      const headers = (matrix[rowIndex] || []).map(normalizeImportHeader);
      const siteNameIndex = findHeaderIndex(headers, ["nom du site", "site"]);
      const latitudeIndex = findHeaderIndex(headers, ["latitude utilisee", "latitude"]);
      const longitudeIndex = findHeaderIndex(headers, ["longitude utilisee", "longitude"]);
      if (siteNameIndex >= 0 && (latitudeIndex >= 0 || longitudeIndex >= 0)) {
        selected = { sheetName, matrix, headerRow: rowIndex, headers };
        break;
      }
    }
  });
  if (!selected) throw new Error("Aucune feuille contenant les colonnes site, latitude et longitude n’a été détectée.");

  const { matrix, headerRow, headers, sheetName } = selected;
  const indexes = {
    number: findHeaderIndex(headers, ["n site", "numero du site", "numero", "#"]),
    site: findHeaderIndex(headers, ["nom du site", "site"]),
    sourceLon: findHeaderIndex(headers, ["longitude source"]),
    sourceLat: findHeaderIndex(headers, ["latitude source"]),
    lon: findHeaderIndex(headers, ["longitude utilisee", "longitude proposee", "longitude"]),
    lat: findHeaderIndex(headers, ["latitude utilisee", "latitude proposee", "latitude"]),
    assignment: findHeaderIndex(headers, ["affectation", "tournee"]),
    order: findHeaderIndex(headers, ["ordre de passage", "ordre"]),
    gps: findHeaderIndex(headers, ["statut gps", "traitement road book"]),
    observations: findHeaderIndex(headers, ["observations", "observation"]),
    status: findHeaderIndex(headers, ["statut"]),
  };
  const reservedIds = new Set(assets.map((asset) => asset.id));
  const client = $("#importClientInput").value.trim();
  const clientCode = $("#importClientCodeInput").value.trim();
  const importFamily = $("#importEquipmentInput").value || "Extincteur";
  const rows = [];
  for (let rowIndex = headerRow + 1; rowIndex < matrix.length; rowIndex += 1) {
    const source = matrix[rowIndex] || [];
    const site = String(source[indexes.site] || "").trim();
    if (!site) continue;
    const siteNumber = indexes.number >= 0 ? source[indexes.number] : rowIndex - headerRow;
    if (!Number.isFinite(Number(siteNumber))) continue;
    const assignmentText = indexes.assignment >= 0 ? String(source[indexes.assignment] || "") : "";
    const tourMatch = assignmentText.match(/(T\d{1,2})/i);
    const orderMatch = assignmentText.match(/ordre\s*(\d+)/i);
    const explicitOrder = indexes.order >= 0 ? Number(source[indexes.order]) : NaN;
    const latitude = indexes.lat >= 0 && source[indexes.lat] !== null && source[indexes.lat] !== "" ? Number(source[indexes.lat]) : null;
    const longitude = indexes.lon >= 0 && source[indexes.lon] !== null && source[indexes.lon] !== "" ? Number(source[indexes.lon]) : null;
    const gpsText = [...new Set([indexes.gps >= 0 ? source[indexes.gps] : "", indexes.status >= 0 ? source[indexes.status] : ""].filter(Boolean).map(String))].join(" · ");
    const hasGps = Number.isFinite(latitude) && Number.isFinite(longitude);
    const doubtful = /invers|confirmer|doute/i.test(gpsText);
    const gpsStatus = !hasGps ? "Coordonnées GPS à vérifier" : doubtful ? "À confirmer" : "Validé";
    const duplicateSite = siteRecords.some((record) => record.client.toLowerCase() === client.toLowerCase() && (String(record.sourceSiteNumber) === String(siteNumber) || record.site.toLowerCase() === site.toLowerCase()));
    const duplicateAsset = assets.some((asset) => asset.client.toLowerCase() === client.toLowerCase() && String(asset.equipmentFamily || "Extincteur").toLowerCase() === importFamily.toLowerCase() && (String(asset.sourceSiteNumber) === String(siteNumber) || asset.site.toLowerCase() === site.toLowerCase()));
    const row = {
      sourceRow: rowIndex + 1,
      siteNumber: Number(siteNumber),
      site,
      sourceLatitude: indexes.sourceLat >= 0 ? source[indexes.sourceLat] : latitude,
      sourceLongitude: indexes.sourceLon >= 0 ? source[indexes.sourceLon] : longitude,
      latitude,
      longitude,
      tour: tourMatch ? `T${tourMatch[1].replace(/\D/g, "").padStart(2, "0")}` : "",
      passageOrder: Number.isFinite(explicitOrder) ? explicitOrder : orderMatch ? Number(orderMatch[1]) : null,
      gpsStatus,
      observations: [indexes.observations >= 0 ? source[indexes.observations] : "", gpsText].filter(Boolean).join(" · "),
      duplicateSite,
      duplicateAsset,
    };
    row.assetCode = duplicateAsset ? "Existant" : makeImportedAssetCode(row, clientCode, reservedIds, importFamily);
    row.importStatus = duplicateAsset ? "Équipement doublon ignoré" : duplicateSite ? "Site existant" : gpsStatus;
    rows.push(row);
  }
  if (!rows.length) throw new Error("Aucune ligne de site exploitable n’a été détectée.");
  return { fileName, sheetName, client, clientCode, rows, detected: rows.length };
}

function importStats(data) {
  const creatableAssets = data?.rows.filter((row) => !row.duplicateAsset) || [];
  const creatableSites = data?.rows.filter((row) => !row.duplicateSite) || [];
  return {
    detected: data?.rows.length || 0,
    sites: creatableSites.length,
    assets: creatableAssets.length,
    duplicates: data?.rows.filter((row) => row.duplicateAsset).length || 0,
    errors: data?.rows.filter((row) => !row.site || !row.assetCode).length || 0,
    missingGps: data?.rows.filter((row) => row.gpsStatus === "Coordonnées GPS à vérifier").length || 0,
    doubtfulGps: data?.rows.filter((row) => row.gpsStatus === "À confirmer").length || 0,
  };
}

function renderImportState() {
  const stats = importStats(pendingImport);
  const labels = [
    ["Lignes détectées", stats.detected], ["Sites à créer", stats.sites], ["Équipements à créer", stats.assets],
    ["Doublons", stats.duplicates], ["Erreurs", stats.errors], ["GPS manquantes", stats.missingGps], ["GPS à confirmer", stats.doubtfulGps],
  ];
  $("#importKpis").innerHTML = labels.map(([label, value]) => `<article class="kpi"><span>${label}</span><strong>${value}</strong></article>`).join("");
  $("#importReport").innerHTML = `<p class="muted">Prévisualisez le fichier, puis validez ici. SCR Code enregistrera les clients, sites, équipements et QR dans la base centrale SCR Gestion, sans doublon.</p>`;
  if (!pendingImport) return;
  $("#importPreviewTable").innerHTML = pendingImport.rows.map((row) => `
    <tr>
      <td>${row.sourceRow}</td><td>${row.siteNumber}</td><td>${escapeHtml(row.site)}</td>
      <td>${row.latitude === null || row.longitude === null ? '<span class="status warn">Manquantes</span>' : `${row.latitude.toFixed(6)}, ${row.longitude.toFixed(6)}`}</td>
      <td>${escapeHtml(row.tour || "-")}</td><td>${row.passageOrder || "-"}</td><td><code>${escapeHtml(row.assetCode)}</code></td>
      <td><span class="status ${row.gpsStatus !== "Validé" || row.importStatus.includes("Doublon") ? "warn" : ""}">${escapeHtml(row.importStatus)}</span></td>
      <td>${escapeHtml(row.observations || "-")}</td>
    </tr>`).join("");
  const commitButton = $("#commitImportButton");
  commitButton.disabled = stats.assets === 0 || stats.errors > 0;
  commitButton.title = stats.errors > 0
    ? "Corrigez les erreurs avant de valider l’import."
    : stats.assets === 0
      ? "Aucun nouvel équipement à enregistrer."
      : `${stats.sites} sites et ${stats.assets} équipements prêts à être enregistrés.`;
  if (stats.errors > 0) {
    $("#importMessages").innerHTML = `<span class="status danger">Import bloqué</span> ${stats.errors} erreur(s) détectée(s). Corrigez le fichier puis relancez l’analyse.`;
  } else if (stats.assets === 0 && stats.duplicates > 0) {
    $("#importMessages").innerHTML = `<span class="status warn">Aucun nouvel équipement</span> Les ${stats.duplicates} équipements analysés existent déjà dans la base. La validation est désactivée pour éviter les doublons.`;
  } else {
    $("#importMessages").innerHTML = `<strong>${escapeHtml(pendingImport.fileName)}</strong> · feuille « ${escapeHtml(pendingImport.sheetName)} » · ${stats.detected} lignes analysées. ${stats.sites} sites et ${stats.assets} équipements sont prêts à être enregistrés.`;
  }
}

async function previewImport() {
  try {
    const file = $("#importFileInput").files[0];
    let buffer = file ? await file.arrayBuffer() : pendingImportBuffer;
    let fileName = file?.name || pendingImportWorkbookName;
    if (!buffer) {
      const response = await fetch("imports/Road_Book_Deploiement_Extincteurs_MOOV.xlsx");
      if (!response.ok) throw new Error(`Fichier Moov inaccessible (${response.status}).`);
      buffer = await response.arrayBuffer();
      fileName = "Road_Book_Deploiement_Extincteurs_MOOV.xlsx";
      pendingImportBuffer = buffer;
      pendingImportWorkbookName = fileName;
    }
    await ensureXlsxLoaded();
    pendingImport = parseRoadBook(buffer, fileName || "Classeur Excel");
    renderImportState();
  } catch (error) {
    pendingImport = null;
    $("#commitImportButton").disabled = true;
    $("#commitImportButton").title = "Analysez d’abord un fichier Excel valide.";
    $("#importMessages").innerHTML = `<span class="status danger">Erreur</span> ${escapeHtml(error.message)}`;
    renderImportState();
  }
}

function resetImportSelectionMessage() {
  const file = $("#importFileInput").files[0];
  pendingImport = null;
  pendingImportBuffer = null;
  pendingImportWorkbookName = "";
  $("#commitImportButton").disabled = true;
  $("#commitImportButton").title = "Analysez d’abord le fichier Excel.";
  $("#importPreviewTable").innerHTML = `<tr><td colspan="9">${file ? "Fichier sélectionné. Cliquez sur Analyser et prévisualiser." : "Chargez un fichier Excel pour démarrer."}</td></tr>`;
  $("#importMessages").textContent = file ? `${file.name} prêt pour analyse.` : "";
  renderImportState();
}

async function loadBundledMoovRoadBook() {
  try {
    const response = await fetch("imports/Road_Book_Deploiement_Extincteurs_MOOV.xlsx");
    if (!response.ok) throw new Error(`Fichier Moov inaccessible (${response.status}).`);
    pendingImportBuffer = await response.arrayBuffer();
    pendingImportWorkbookName = "Road_Book_Deploiement_Extincteurs_MOOV.xlsx";
    $("#importMessages").textContent = "Road Book Moov chargé. Cliquez sur Analyser et prévisualiser.";
    await previewImport();
  } catch (error) {
    $("#importMessages").innerHTML = `<span class="status danger">Erreur</span> ${escapeHtml(error.message)}`;
  }
}

async function commitImport() {
  if (!pendingImport) {
    $("#importMessages").innerHTML = `<span class="status danger">Analyse requise</span> Chargez puis prévisualisez le fichier Excel avant validation.`;
    return;
  }
  const stats = importStats(pendingImport);
  if (stats.errors > 0 || stats.assets === 0) {
    renderImportState();
    return;
  }
  const button = $("#commitImportButton");
  const previousText = button.textContent;
  button.disabled = true;
  button.textContent = "Import en cours...";
  $("#importMessages").innerHTML = `<span class="status warn">Import en cours</span> Enregistrement dans la base centrale SCR Gestion.`;
  try {
    const result = await importRoadBookInCentralApi({
      fileName: pendingImport.fileName,
      sheetName: pendingImport.sheetName,
      clientName: $("#importClientInput").value.trim(),
      clientCode: $("#importClientCodeInput").value.trim(),
      contract: $("#importContractInput").value.trim(),
      lot: $("#importLotInput").value.trim(),
      frequencyMonths: Number($("#importFrequencyInput").value || 6),
      equipmentFamily: $("#importEquipmentInput").value || "Extincteur",
      equipmentType: $("#importAgentInput").value.trim() || "Poudre ABC",
      category: $("#importAgentInput").value.trim() || "Poudre ABC",
      capacity: $("#importCapacityInput").value.trim(),
      status: $("#importStatusInput").value.trim() || "À déployer",
      rows: pendingImport.rows,
    });
    $("#importMessages").innerHTML = `<span class="status">Import terminé</span> ${result.createdAssets || 0} équipement(s), ${result.createdSites || 0} site(s) et ${result.createdClients || 0} client(s) créés. ${result.skippedAssets || 0} doublon(s) ignoré(s).`;
    await syncFromCentralApi();
    pendingImport = null;
    $("#commitImportButton").disabled = true;
  } catch (error) {
    $("#importMessages").innerHTML = `<span class="status danger">Erreur</span> ${escapeHtml(error.message)}`;
    button.disabled = false;
  } finally {
    button.textContent = previousText;
  }
}

function rollbackLastImport() {
  alert("SCR Code ne conserve plus de sauvegarde locale d’import. Les restaurations doivent se faire depuis les sauvegardes centrales SCR Gestion.");
}

function openScannedAsset() {
  const value = $("#qrScanInput").value.trim();
  const code = normalizeLookupCode(value);
  const asset = assets.find((item) => assetMatchesLookup(item, code));
  if (!asset) {
    const family = compactLookupCode(code).replace(/\d+$/g, "").slice(-6);
    const suggestions = assets
      .filter((item) => family && compactLookupCode(item.id).includes(family))
      .slice(0, 5)
      .map((item) => item.id)
      .join(", ");
    alert(`Aucun équipement trouvé pour ${value || "ce code"}.${suggestions ? ` Essayez : ${suggestions}` : " Vérifiez que l’équipement existe dans SCR Gestion."}`);
    return;
  }
  selectedAssetId = asset.id;
  render();
  showView("assets", { updateUrl: true });
}

function applyQrHashSelection() {
  if (!window.location.hash.startsWith("#equipment/")) return false;
  const code = normalizeLookupCode(window.location.hash);
  const asset = assets.find((item) => assetMatchesLookup(item, code));
  if (!asset) return false;
  selectedAssetId = asset.id;
  return true;
}

function printQrLabel(assetId) {
  const asset = assets.find((item) => item.id === assetId);
  if (!asset) return;
  const qrUrl = asset.qrUrl || `${BASE_URL}/equipment/${asset.id}`;
  const qrImage = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrUrl)}`;
  const printWindow = window.open("", "_blank", "width=520,height=650");
  printWindow.document.write(`<title>${escapeHtml(asset.id)}</title><style>body{font-family:Arial;text-align:center;padding:30px}.label{border:2px solid #111;padding:24px}.code{font-size:24px;font-weight:800}img{width:300px;height:300px}</style><div class="label"><h2>SCR QR</h2><img src="${qrImage}" alt="QR"><p class="code">${escapeHtml(asset.id)}</p><p>${escapeHtml(asset.client)} · ${escapeHtml(asset.site)}</p></div><script>onload=()=>print()<\/script>`);
  printWindow.document.close();
}

async function deleteAssetControlled(assetId) {
  const asset = assets.find((item) => item.id === assetId);
  if (!asset) return;
  const typed = prompt(`Pour supprimer / archiver ${asset.id}, saisissez exactement le code équipement :`);
  if (typed === null) return;
  const confirmCode = typed.trim().toUpperCase();
  const expectedCode = String(asset.id || "").trim().toUpperCase();
  if (confirmCode !== expectedCode) {
    alert("Code de confirmation incorrect. Suppression annulée.");
    return;
  }
  if (!confirm(`Confirmer l’archivage de l’équipement ${asset.id} ? Il ne sera plus visible dans la liste active.`)) return;

  try {
    if (!isCentralAsset(asset)) throw new Error("Équipement non synchronisé. Rechargez SCR Code depuis SCR Gestion avant archivage.");
    await deleteAssetFromCentralApi(asset, confirmCode);
    assets = assets.filter((item) => item.id !== asset.id);
    selectedAssetId = assets[0]?.id;
    await syncFromCentralApi();
    render();
    showView("assets");
  } catch (error) {
    alert(error.message);
  }
}

async function saveDeploymentTracking(event) {
  const form = event.target.closest("[data-deployment-form]");
  if (!form) return;
  event.preventDefault();
  const asset = assets.find((item) => item.id === form.dataset.deploymentForm);
  if (!asset) return;
  const data = Object.fromEntries(new FormData(form));
  const photoFiles = [...window.SCRPhotoInputs.files(form.elements.deploymentPhotos)];
  const signatureFile = form.elements.signature.files[0];
  const executionFile = form.elements.executionNote.files[0];
  asset.location = data.location.trim();
  asset.deploymentStatus = data.deploymentStatus;
  asset.state = data.deploymentStatus;
  asset.siteResponsible = data.siteResponsible.trim();
  asset.sitePhone = data.sitePhone.trim();
  asset.deploymentNotes = data.deploymentNotes.trim();
  try {
    if (photoFiles.length) {
      asset.deploymentPhotos = await Promise.all(photoFiles.map((file) => uploadFileToCentralApi(file, "equipment")));
      asset.photos = asset.deploymentPhotos;
    }
    if (signatureFile) {
      const uploaded = await uploadFileToCentralApi(signatureFile, "signatures");
      asset.signature = uploaded?.url || "";
    }
    if (executionFile) {
      const uploaded = await uploadFileToCentralApi(executionFile, "documents");
      asset.executionNote = uploaded?.url || "";
    }
  } catch (error) {
    alert(error.message || "Impossible d'enregistrer les fichiers du suivi terrain.");
    return;
  }
  asset.history.unshift({ date: new Date().toISOString().slice(0, 10), state: asset.deploymentStatus, type: "Déploiement", technician: "Profil technicien", note: asset.deploymentNotes || "Suivi de déploiement mis à jour." });
  try {
    const centralAsset = await updateAssetInCentralApi(asset);
    if (centralAsset) {
      assets = assets.map((item) => item.id === centralAsset.id ? centralAsset : item);
      await syncFromCentralApi();
    }
  } catch (error) {
    alert(error.message);
    return;
  }
  render();
}

function renderDocuments() {
  $("#documentList").innerHTML = `
    <article class="doc-card">
      <div>
        <strong>Documents centralisés</strong>
        <span>Les rapports, photos, signatures et pièces jointes sont conservés dans SCR Gestion.</span>
      </div>
      <span class="status">Base centrale</span>
    </article>
  `;
}

function renderUsers() {
  const table = $("#userTable");
  if (!table) return;
  table.innerHTML = `
    <tr>
      <td colspan="7">
        La gestion des utilisateurs est centralisée dans SCR Gestion → Administration → Utilisateurs.
      </td>
    </tr>
  `;
}

function renderValidations() {
  const validations = [
    { title: "Intervention hors service", owner: "Superviseur", detail: "Photo justificative obligatoire avant rapport client." },
    { title: "Rapport administratif", owner: "Administration", detail: "Contrôle des quantités, pièces remplacées et recommandations." },
    { title: "Signature client", owner: "Technicien", detail: "Nom, fonction et accord du représentant client." },
  ];
  $("#validationList").innerHTML = validations.map((item) => `
    <article class="validation-item">
      <div>
        <strong>${item.title}</strong>
        <p>${item.detail}</p>
      </div>
      <span>${item.owner}</span>
    </article>
  `).join("");
}

function updateComputedState() {
  const form = $("#interventionForm");
  const values = ["hose", "pin", "pressure", "body", "qr", "weight", "powder"]
    .map((name) => form.elements[name].value);
  const finalState = computeState(values);
  $("#computedState").textContent = finalState;
  const isCritical = ["Hors service", "À remplacer"].includes(finalState);
  $("#photoRequirement").textContent = isCritical ? "Photo obligatoire" : "Photo optionnelle";
  $("#photoRequirement").classList.toggle("danger-text", isCritical);
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function openAssetDialog() {
  $("#assetForm").reset();
  setAssetFormMessage("");
  updateAssetClientSiteFields();
  updateEquipmentFields();
  const today = new Date().toISOString().slice(0, 10);
  $("#assetLastMaintenanceInput").value = today;
  syncMaintenanceFields();
  $("#assetDialog").showModal();
}

function closeAssetDialog() {
  $("#assetForm").reset();
  setAssetFormMessage("");
  $("#assetDialog").close();
}

function setAssetFormMessage(message, type = "") {
  const target = $("#assetFormMessage");
  if (!target) return;
  target.textContent = message || "";
  target.className = `form-message ${type}`.trim();
}

function openBulkAssetDialog() {
  $("#bulkAssetForm").reset();
  $("#bulkPresetInput").value = "sivop";
  $("#bulkClientInput").value = "SIVOP";
  $("#bulkSiteInput").value = "Usine cosmétique";
  setBulkAssetMessage("");
  updateBulkAssetPreview();
  $("#bulkAssetDialog").showModal();
}

function closeBulkAssetDialog() {
  $("#bulkAssetForm").reset();
  setBulkAssetMessage("");
  $("#bulkAssetDialog").close();
}

function setBulkAssetMessage(message, type = "") {
  const target = $("#bulkAssetMessage");
  if (!target) return;
  target.textContent = message || "";
  target.className = `form-message ${type}`.trim();
}

function bulkAssetGroupsFromForm(form) {
  const data = Object.fromEntries(new FormData(form));
  if ($("#bulkPresetInput").value === "sivop") return sivopExtinguisherBulkGroups;
  return [{
    label: [data.customType, data.customCapacity].filter(Boolean).join(" "),
    equipmentType: data.customType || "Extincteur",
    agent: data.customAgent || data.customType || "",
    capacity: data.customCapacity || "",
    quantity: Number(data.customQuantity || 0),
    codePrefix: data.customPrefix || "",
  }];
}

function updateBulkAssetPreview() {
  const form = $("#bulkAssetForm");
  if (!form) return;
  const groups = bulkAssetGroupsFromForm(form);
  const total = groups.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  $("#bulkCustomFields").classList.toggle("hidden", $("#bulkPresetInput").value !== "custom");
  $("#bulkAssetPreview").innerHTML = `
    <div class="bulk-summary"><strong>${total}</strong><span>équipement(s) individuel(s) à créer</span></div>
    <div class="bulk-lines">
      ${groups.map((item) => `
        <div>
          <strong>${escapeHtml(item.label || item.equipmentType)}</strong>
          <span>${escapeHtml(item.quantity)} × ${escapeHtml(item.equipmentType)} ${escapeHtml(item.capacity || "")}</span>
          <small>${escapeHtml(item.codePrefix)}-001...</small>
        </div>
      `).join("")}
    </div>
  `;
}

async function submitBulkAssets(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form));
  const groups = bulkAssetGroupsFromForm(form);
  const total = groups.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  if (!total) {
    setBulkAssetMessage("Indiquez au moins un équipement à créer.", "error");
    return;
  }
  if (!confirm(`Créer ${total} équipement(s) individuel(s) dans la base centrale SCR ?`)) return;
  setBulkAssetMessage("Création en cours...");
  try {
    const result = await createBulkAssetsInCentralApi({
      clientName: data.clientName,
      siteAddress: data.siteAddress,
      zone: data.zone,
      brand: data.brand,
      status: data.status,
      frequencyMonths: data.frequencyMonths,
      owner: "Client",
      source: $("#bulkPresetInput").value === "sivop" ? "Demande de prix SIVOP" : "Creation en masse SCR Code",
      importId: $("#bulkPresetInput").value === "sivop" ? "SIVOP-DEMANDE-PRIX" : "SCR-CODE-BULK",
      groups,
    });
    setBulkAssetMessage(`${result.count || 0} équipement(s) créé(s) dans SCR Gestion${result.skipped ? `, ${result.skipped} déjà existant(s)` : ""}.`, "success");
    await syncFromCentralApi();
    setTimeout(() => {
      closeBulkAssetDialog();
      render();
      showView("assets");
    }, 900);
  } catch (error) {
    setBulkAssetMessage(error.message, "error");
  }
}

function syncMaintenanceFields() {
  const preset = $("#frequencyPresetInput").value;
  const customMonths = Number($("#customFrequencyMonthsInput").value) || 1;
  const months = preset === "custom" ? customMonths : Number(preset);
  $("#customFrequencyField").classList.toggle("hidden", preset !== "custom");
  $("#frequencyMonthsInput").value = months;
  $("#assetNextMaintenancePreview").value = calculateNextMaintenance($("#assetLastMaintenanceInput").value, months);
}

function populateEquipmentTypeSelects() {
  const options = equipmentTypeNames.map((name) => `<option>${name}</option>`).join("");
  const currentAssetType = $("#equipmentFamilyInput").value || "Extincteur";
  const currentImportType = $("#importEquipmentInput").value || "Extincteur";
  $("#equipmentFamilyInput").innerHTML = options;
  $("#importEquipmentInput").innerHTML = options;
  $("#equipmentFamilyInput").value = equipmentTypeNames.includes(currentAssetType) ? currentAssetType : "Extincteur";
  $("#importEquipmentInput").value = equipmentTypeNames.includes(currentImportType) ? currentImportType : "Extincteur";
}

function updateEquipmentFields() {
  const family = $("#equipmentFamilyInput").value;
  const config = equipmentCatalog[family] || equipmentCatalog["Autres"];
  $("#equipmentOtherField").classList.toggle("hidden", family !== "Autres");
  $("#equipmentFamilyOtherInput").required = family === "Autres";
  if (family === "Détection incendie") {
    $("#brandInput").value = "ASENWARE";
  }
  $("#categoryLabel").textContent = config.categoryLabel;
  $("#capacityLabel").textContent = config.capacityLabel;
  const currentCategory = $("#categoryInput").value;
  $("#categoryInput").innerHTML = config.categories
    .map((value) => `<option ${value === currentCategory ? "selected" : ""}>${value}</option>`)
    .join("");
  if (!config.categories.includes($("#categoryInput").value)) {
    $("#categoryInput").value = config.categories[0];
  }
  const typeInput = document.querySelector('input[name="type"]');
  typeInput.placeholder = config.typePlaceholder;
  if (!typeInput.value) typeInput.value = config.defaultType || "";
  renderEquipmentSpecificFields(config);
  updateCapacityOptions();
  updateOtherFields();
}

function renderEquipmentSpecificFields(config) {
  const fields = config.extraFields || [];
  $("#equipmentSpecificHint").textContent = fields.length
    ? "Ces champs changent automatiquement selon le type d’équipement."
    : "Aucun champ spécifique requis pour ce type d’équipement.";
  $("#equipmentSpecificFields").innerHTML = fields.map(([name, label, placeholder]) => `
    <label>
      <span>${escapeHtml(label)}</span>
      <input name="technical_${escapeHtml(name)}" placeholder="${escapeHtml(placeholder)}" />
    </label>
  `).join("");
}

function updateCapacityOptions() {
  const family = $("#equipmentFamilyInput").value;
  const config = equipmentCatalog[family] || equipmentCatalog["Autres"];
  const category = $("#categoryInput").value;
  const options = config.capacityByCategory?.[category] || config.capacities || ["Non applicable"];
  $("#capacityInput").innerHTML = options
    .map((value) => `<option>${value}</option>`)
    .join("");
}

function updateImportEquipmentTemplate() {
  const family = $("#importEquipmentInput").value || "Extincteur";
  const config = equipmentCatalog[family] || equipmentCatalog["Autres"];
  const category = config.categories[0];
  const capacity = config.capacityByCategory?.[category]?.[0] || config.capacities?.[0] || "Non applicable";
  const defaultFrequency = defaultMaintenanceFrequency({ client: $("#importClientInput").value, contract: $("#importContractInput").value });
  pendingImport = null;
  $("#commitImportButton").disabled = true;
  $("#commitImportButton").title = "Relancez l’analyse avec le modèle sélectionné.";
  $("#importPreviewTable").innerHTML = `<tr><td colspan="9">Sélectionnez ou chargez un fichier Excel, puis lancez l’analyse.</td></tr>`;
  $("#importAgentInput").value = config.defaultType || family;
  $("#importCapacityInput").value = capacity;
  $("#importFrequencyInput").value = String(defaultFrequency);
  $("#importMessages").textContent = `Modèle d’import sélectionné : ${family}. Le fichier Moov reste compatible avec le modèle Extincteur.`;
  renderImportState();
}

function updateOtherFields() {
  const brandIsOther = $("#brandInput").value === "Autre";
  $("#brandOtherField").classList.toggle("hidden", !brandIsOther);
  $("#brandOtherInput").required = false;
}

async function createAsset(event) {
  event.preventDefault();
  setAssetFormMessage("");
  const data = Object.fromEntries(new FormData($("#assetForm")));
  const technicalData = {};
  Object.entries(data).forEach(([key, value]) => {
    if (!key.startsWith("technical_")) return;
    const cleanKey = key.replace("technical_", "");
    if (String(value).trim()) technicalData[cleanKey] = String(value).trim();
    delete data[key];
  });
  const beforePhotoFile = window.SCRPhotoInputs.files($("#assetPhotoBeforeInput"))[0];
  const afterPhotoFile = window.SCRPhotoInputs.files($("#assetPhotoAfterInput"))[0];
  if (data.equipmentFamily === "Autres") {
    data.equipmentFamily = data.equipmentFamilyOther.trim() || "Autres";
  }
  if (data.brand === "Autre") {
    data.brand = data.brandOther.trim() || "Autre";
  }
  delete data.equipmentFamilyOther;
  delete data.brandOther;
  let photoBefore = "";
  let photoAfter = "";
  try {
    const uploadedBefore = beforePhotoFile ? await uploadFileToCentralApi(beforePhotoFile, "equipment") : null;
    const uploadedAfter = afterPhotoFile ? await uploadFileToCentralApi(afterPhotoFile, "equipment") : null;
    photoBefore = uploadedBefore?.url || "";
    photoAfter = uploadedAfter?.url || "";
  } catch (error) {
    setAssetFormMessage(error.message || "Impossible de lire une photo sélectionnée. Essayez avec une autre image.", "error");
    return;
  }
  let nextId;
  try {
    nextId = generateAssetCode(data);
  } catch (error) {
    setAssetFormMessage(error.message, "error");
    return;
  }
  const lastMaintenance = data.lastMaintenance || data.commissionedAt || new Date().toISOString().slice(0, 10);
  const frequencyMonths = Number(data.frequencyMonths) || defaultMaintenanceFrequency(data);
  const asset = {
    ...data,
    id: nextId,
    frequencyMonths,
    lastMaintenance,
    nextMaintenance: calculateNextMaintenance(lastMaintenance, frequencyMonths),
    maintenancePolicyVersion: MAINTENANCE_POLICY_VERSION,
    state: "Conforme",
    photoBefore,
    photoAfter,
    technicalData,
    photos: [
      photoBefore ? "Photo avant" : "",
      photoAfter ? "Photo après" : "",
    ].filter(Boolean),
    history: [{ date: lastMaintenance, state: "Conforme", note: photoBefore || photoAfter ? "Équipement créé dans SCR QR avec photo." : "Équipement créé dans SCR QR. Photos à compléter." }],
  };
  try {
    const centralAsset = await createAssetInCentralApi(asset);
    if (centralAsset) {
      assets = [centralAsset, ...assets.filter((item) => item.id !== centralAsset.id)];
      selectedAssetId = centralAsset.id;
      localStorage.setItem(CENTRAL_SYNC_KEY, JSON.stringify({ at: new Date().toISOString(), created: centralAsset.id }));
      setAssetFormMessage("Équipement créé dans la base centrale SCR.", "success");
      await syncFromCentralApi();
    }
  } catch (error) {
    setAssetFormMessage(error.message, "error");
    return;
  }
  $("#assetDialog").close();
  render();
  showView("assets");
}

function getClientNames() {
  const names = new Set(clientRecords.map((client) => client.name));
  assets.forEach((asset) => names.add(asset.client));
  siteRecords.forEach((site) => names.add(site.client));
  return [...names].sort((a, b) => a.localeCompare(b, "fr"));
}

function getSiteNamesForClient(clientName) {
  const names = new Set();
  siteRecords
    .filter((site) => site.client === clientName)
    .forEach((site) => names.add(site.site));
  assets
    .filter((asset) => asset.client === clientName)
    .forEach((asset) => names.add(asset.site));
  return [...names].sort((a, b) => a.localeCompare(b, "fr"));
}

function updateAssetSiteOptions() {
  const client = $("#assetClientInput").value;
  const sites = getSiteNamesForClient(client);
  $("#assetSiteInput").innerHTML = [
    `<option value="">Non renseigné</option>`,
    ...sites.map((site) => `<option>${escapeHtml(site)}</option>`),
  ].join("");
  updateAssetZoneOptions();
  const defaultFrequency = defaultMaintenanceFrequency({ client });
  if (["1", "3", "6", "12"].includes(String(defaultFrequency))) {
    $("#frequencyPresetInput").value = String(defaultFrequency);
  } else {
    $("#frequencyPresetInput").value = "custom";
    $("#customFrequencyMonthsInput").value = defaultFrequency;
  }
  syncMaintenanceFields();
}

function updateAssetClientSiteFields() {
  const clients = getClientNames();
  $("#assetClientInput").innerHTML = [
    `<option value="">Non renseigné</option>`,
    ...clients.map((client) => `<option>${escapeHtml(client)}</option>`),
  ].join("");
  updateAssetSiteOptions();
}

function getZonesForAssetSite(client, site) {
  if (!client || !site) return [];
  return [...new Set([
    ...siteRecords.filter(record => record.client === client && record.site === site).flatMap(record => record.zones || []),
    ...assets.filter(asset => asset.client === client && asset.site === site).map(asset => asset.zone)
  ].map(zone => String(zone || '').trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b,'fr'));
}

function updateAssetZoneOptions() {
  const client = $('#assetClientInput').value, site = $('#assetSiteInput').value;
  const zones = getZonesForAssetSite(client, site);
  const container = $('#assetZoneOptions'), choices = $('#assetZoneChoices');
  $('#assetZoneInput').value = '';
  container.replaceChildren();
  choices.hidden = !zones.length;
  choices.open = false;
  zones.forEach(zone => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = zone;
    button.onclick = () => {
      $('#assetZoneInput').value = zone;
      $('#assetZoneInput').dispatchEvent(new Event('input', {bubbles:true}));
      choices.open = false;
      $('#assetZoneInput').focus();
    };
    container.append(button);
  });
}

function openClientDialog() {
  $("#clientForm").reset();
  $("#clientDialog").showModal();
}

async function createClient(event) {
  event.preventDefault();
  const data = Object.fromEntries(new FormData($("#clientForm")));
  const name = data.name.trim();
  if (!name) return;
  const existing = clientRecords.find((client) => client.name.toLowerCase() === name.toLowerCase());
  if (existing?.dbId) {
    alert("Ce client existe déjà dans la base centrale.");
    return;
  }
  try {
    const centralClient = await createClientInCentralApi({ ...data, name });
    if (centralClient) {
      clientRecords = [centralClient, ...clientRecords.filter((client) => client.name.toLowerCase() !== name.toLowerCase())];
      await syncFromCentralApi();
    }
  } catch (error) {
    alert(error.message);
    return;
  }
  $("#clientDialog").close();
  render();
  showView("clients");
}

function openSiteDialog() {
  $("#siteForm").reset();
  const clients = getClientNames();
  $("#siteClientInput").innerHTML = clients.length
    ? clients.map((name) => `<option>${name}</option>`).join("")
    : `<option>Client à créer</option>`;
  $("#siteDialog").showModal();
}

async function createSite(event) {
  event.preventDefault();
  const data = Object.fromEntries(new FormData($("#siteForm")));
  const site = data.site.trim();
  const client = data.client.trim();
  if (!site || !client) return;
  const zones = data.zones
    ? data.zones.split(",").map((zone) => zone.trim()).filter(Boolean)
    : [];
  const existing = siteRecords.find((record) =>
    record.client.toLowerCase() === client.toLowerCase() &&
    record.site.toLowerCase() === site.toLowerCase()
  );
  const record = { ...data, client, site, zones };
  if (existing?.dbId) {
    alert("Ce site existe déjà dans la base centrale.");
    return;
  }
  try {
    const centralSite = await createSiteInCentralApi(record);
    if (centralSite) {
      siteRecords = [centralSite, ...siteRecords.filter((item) => !(
        item.client.toLowerCase() === client.toLowerCase() &&
        item.site.toLowerCase() === site.toLowerCase()
      ))];
      await syncFromCentralApi();
    }
  } catch (error) {
    alert(error.message);
    return;
  }
  $("#siteDialog").close();
  render();
  showView("sites");
}

async function saveIntervention(event) {
  event.preventDefault();
  const asset = assets.find((item) => item.id === $("#interventionAsset").value);
  if (!asset) return;
  const today = new Date().toISOString().slice(0, 10);
  const finalState = $("#computedState").textContent;
  const photoFile = window.SCRPhotoInputs.files($("#interventionPhoto"))[0];
  if (["Hors service", "À remplacer"].includes(finalState) && !photoFile) {
    alert("Une photo justificative est obligatoire pour un équipement hors service ou à remplacer.");
    return;
  }
  let photo = "";
  let photoDataUrl = "";
  try {
    if (!isCentralAsset(asset)) throw new Error("Équipement non synchronisé. Rechargez SCR Code depuis SCR Gestion.");
    if (photoFile) {
      photoDataUrl = await readFileAsDataUrl(photoFile);
      const uploaded = await uploadFileToCentralApi(photoFile, "interventions");
      photo = uploaded?.url || "";
    }
  } catch (error) {
    alert(error.message || "Impossible d'enregistrer la photo de l'intervention.");
    return;
  }
  const parts = [...$("#partsUsed").selectedOptions].map((option) => option.value);
  const technician = $("#technicianName").value.trim();
  const note = [
    $("#interventionType").value,
    $("#notes").value.trim(),
    parts.length ? `Pièces: ${parts.join(", ")}` : "",
    $("#recommendation").value !== "Aucune" ? `Recommandation: ${$("#recommendation").value}` : "",
    $("#clientRep").value ? `Client: ${$("#clientRep").value} (${ $("#clientRole").value || "fonction non précisée" })` : "",
  ].filter(Boolean).join(" · ");
  const frequencyMonths = Number(asset.frequencyMonths) || defaultMaintenanceFrequency(asset);
  asset.state = finalState;
  asset.lastMaintenance = today;
  asset.frequencyMonths = frequencyMonths;
  asset.nextMaintenance = calculateNextMaintenance(today, frequencyMonths);
  asset.maintenancePolicyVersion = MAINTENANCE_POLICY_VERSION;
  asset.history.unshift({
    date: today,
    state: finalState,
    note,
    type: $("#interventionType").value,
    technician,
    parts,
    recommendation: $("#recommendation").value,
    clientRep: $("#clientRep").value.trim(),
    clientRole: $("#clientRole").value.trim(),
    photo,
  });
  if (photo) {
    asset.photos = [
      ...(Array.isArray(asset.photos) ? asset.photos : []),
      { name: `Photo intervention ${today}`, url: photo, type: "image/*" },
    ].slice(-20);
  }
  selectedAssetId = asset.id;
  try {
    const centralAsset = await updateAssetInCentralApi(asset);
    await createCentralInterventionReport(asset, {
      type: $("#interventionType").value,
      finalState,
      visitDate: today,
      technician,
      notes: $("#notes").value.trim(),
      parts,
      checks: Object.fromEntries(new FormData(event.target)),
      recommendation: $("#recommendation").value,
      clientRep: $("#clientRep").value.trim(),
      clientRole: $("#clientRole").value.trim(),
      photoDataUrl,
    });
    if (centralAsset) {
      assets = assets.map((item) => item.id === centralAsset.id ? centralAsset : item);
      await syncFromCentralApi();
    }
  } catch (error) {
    alert(error.message);
    return;
  }
  $("#interventionForm").reset();
  render();
  showView("assets");
}

function generateReport() {
  const grouped = assets.reduce((acc, asset) => {
    acc[asset.state] = (acc[asset.state] || 0) + 1;
    return acc;
  }, {});
  const latest = assets.flatMap((asset) => asset.history.slice(0, 1).map((entry) => ({ asset, entry })));
  const partsSummary = latest.reduce((acc, { entry }) => {
    (entry.parts || []).forEach((part) => {
      acc[part] = (acc[part] || 0) + 1;
    });
    return acc;
  }, {});
  const clients = assets.reduce((acc, asset) => {
    acc[asset.client] ||= { total: 0, compliant: 0, open: 0 };
    acc[asset.client].total += 1;
    acc[asset.client].compliant += asset.state === "Conforme" ? 1 : 0;
    acc[asset.client].open += asset.state === "Conforme" ? 0 : 1;
    return acc;
  }, {});
  $("#reportOutput").textContent = [
    "RAPPORT ADMINISTRATIF SCR QR",
    `Date: ${formatDate(new Date().toISOString().slice(0, 10))}`,
    "",
    `Équipements contrôlés: ${assets.length}`,
    `Conformes: ${grouped["Conforme"] || 0}`,
    `À corriger: ${grouped["À corriger"] || 0}`,
    `Maintenance requise: ${grouped["Maintenance requise"] || 0}`,
    `Recharge requise: ${grouped["Recharge requise"] || 0}`,
    `Hors service: ${grouped["Hors service"] || 0}`,
    `À remplacer: ${grouped["À remplacer"] || 0}`,
    "",
    "SYNTHÈSE PAR CLIENT",
    ...Object.entries(clients).map(([client, data]) =>
      `${client}: ${data.total} équipement(s), ${data.compliant} conforme(s), ${data.open} à traiter`
    ),
    "",
    "PIÈCES UTILISÉES",
    ...(Object.keys(partsSummary).length
      ? Object.entries(partsSummary).map(([part, count]) => `${part}: ${count}`)
      : ["Aucune pièce enregistrée sur les dernières interventions."]),
    "",
    "DÉTAIL DES DERNIÈRES INTERVENTIONS",
    ...latest.map(({ asset, entry }) => [
      asset.id,
      asset.client,
      asset.site,
      entry.type || "Intervention",
      entry.technician || "Technicien non précisé",
      entry.state,
      entry.photo ? "photo jointe" : "sans photo",
      entry.note,
    ].join(" | ")),
    "",
    "Utilisation prévue: devis complémentaire, facture client, rapport d’intervention, suivi des pièces et consommables.",
  ].join("\n");
}

function exportCsv() {
  const header = [
    "code", "equipement", "client", "site", "zone", "emplacement", "categorie", "capacite",
    "marque", "proprietaire", "etat", "derniere_maintenance", "prochaine_maintenance",
  ];
  const rows = assets.map((asset) => [
    asset.id, asset.equipmentFamily || "Extincteur", asset.client, asset.site, asset.zone,
    asset.location, asset.category, asset.capacity, asset.brand, asset.owner, asset.state,
    asset.lastMaintenance, asset.nextMaintenance,
  ]);
  const csv = [header, ...rows].map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "scr-qr-export.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function canUseCleanRoutes() {
  return false;
}

function showView(viewId, options = {}) {
  if (!document.getElementById(viewId) || !document.querySelector(`[data-view="${viewId}"]`)) viewId = "dashboard";
  $$(".view").forEach((view) => view.classList.toggle("active", view.id === viewId));
  $$(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === viewId));
  $("#pageTitle").textContent = document.querySelector(`[data-view="${viewId}"]`).textContent;
  if (options.updateUrl && canUseCleanRoutes()) {
    const route = viewRoutes[viewId] || "/";
    window.history.pushState({ viewId }, "", route);
  } else if (options.updateUrl) {
    window.location.hash = viewId === "dashboard" ? "" : viewId;
  }
}

function viewFromLocation() {
  const hashView = window.location.hash.replace("#", "");
  if (window.location.hash.startsWith("#equipment/")) return "assets";
  if (hashView && document.getElementById(hashView)) return hashView;
  if (!canUseCleanRoutes()) return "dashboard";
  return routeViews[normalizeRoute(window.location.pathname)] || "dashboard";
}

$$(".nav-item").forEach((item) => item.addEventListener("click", () => showView(item.dataset.view, { updateUrl: true })));
$("#newAssetButton").addEventListener("click", openAssetDialog);
$("#importExcelButton").addEventListener("click", () => {
  showView("imports", { updateUrl: false });
  window.location.hash = "imports";
});
$("#bulkAssetButton").addEventListener("click", openBulkAssetDialog);
$$("[data-close-asset-dialog]").forEach((button) => button.addEventListener("click", closeAssetDialog));
$("#assetDialog").addEventListener("click", (event) => {
  if (event.target === $("#assetDialog")) closeAssetDialog();
});
$$("[data-close-bulk-asset-dialog]").forEach((button) => button.addEventListener("click", closeBulkAssetDialog));
$("#bulkAssetDialog").addEventListener("click", (event) => {
  if (event.target === $("#bulkAssetDialog")) closeBulkAssetDialog();
});
$("#bulkPresetInput").addEventListener("change", updateBulkAssetPreview);
["input", "change"].forEach((eventName) => {
  $("#bulkAssetForm").addEventListener(eventName, (event) => {
    if (event.target.closest("#bulkAssetForm")) updateBulkAssetPreview();
  });
});
$("#bulkAssetForm").addEventListener("submit", submitBulkAssets);
$("#printQrLabelsButton").addEventListener("click", openQrLabelsDialog);
$$("[data-close-qr-labels-dialog]").forEach((button) => button.addEventListener("click", closeQrLabelsDialog));
$("#qrLabelsDialog").addEventListener("click", (event) => {
  if (event.target === $("#qrLabelsDialog")) closeQrLabelsDialog();
});
$("#qrLabelsMode").addEventListener("change", updateQrLabelsFields);
$("#qrLabelsClient").addEventListener("change", () => {
  populateQrLabelZones();
  updateQrLabelsFields();
});
$("#qrLabelsForm").addEventListener("submit", submitQrLabels);
$("#newClientButton").addEventListener("click", openClientDialog);
$("#newSiteButton").addEventListener("click", openSiteDialog);
$("#importFileInput").addEventListener("change", resetImportSelectionMessage);
$("#importEquipmentInput").addEventListener("change", updateImportEquipmentTemplate);
$("#importClientInput").addEventListener("change", updateImportEquipmentTemplate);
$("#importContractInput").addEventListener("change", updateImportEquipmentTemplate);
$("#loadMoovRoadBookButton").addEventListener("click", loadBundledMoovRoadBook);
$("#previewImportButton").addEventListener("click", previewImport);
$("#commitImportButton").addEventListener("click", commitImport);
$("#rollbackImportButton").addEventListener("click", rollbackLastImport);
$("#openScannedAssetButton").addEventListener("click", openScannedAsset);
$("#qrScanInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter") openScannedAsset();
});
$("#assetClientInput").addEventListener("change", updateAssetSiteOptions);
$("#assetSiteInput").addEventListener("change", updateAssetZoneOptions);
$("#equipmentFamilyInput").addEventListener("change", updateEquipmentFields);
$("#categoryInput").addEventListener("change", updateCapacityOptions);
$("#assetLastMaintenanceInput").addEventListener("change", syncMaintenanceFields);
$("#frequencyPresetInput").addEventListener("change", syncMaintenanceFields);
$("#customFrequencyMonthsInput").addEventListener("input", syncMaintenanceFields);
$("#brandInput").addEventListener("change", updateOtherFields);
$("#assetForm").addEventListener("submit", createAsset);
$("#clientForm").addEventListener("submit", createClient);
$("#siteForm").addEventListener("submit", createSite);
$("#assetSearch").addEventListener("input", render);
$("#stateFilter").addEventListener("change", render);
$("#assetList").addEventListener("click", (event) => {
  const card = event.target.closest("[data-asset-id]");
  if (!card) return;
  selectedAssetId = card.dataset.assetId;
  render();
});
$("#assetDetail").addEventListener("click", async (event) => {
  if (event.target.closest("[data-close-asset-detail]")) {
    selectedAssetId = null;
    renderAssetList();
    renderAssetDetail();
    return;
  }
  const printButton = event.target.closest("[data-print-qr]");
  if (printButton) printQrLabel(printButton.dataset.printQr);
  const copyButton = event.target.closest("[data-copy-qr]");
  if (copyButton) {
    const asset = assets.find((item) => item.id === copyButton.dataset.copyQr);
    if (asset) await navigator.clipboard.writeText(asset.qrUrl || `${BASE_URL}/equipment/${asset.id}`);
  }
  const deleteButton = event.target.closest("[data-delete-asset]");
  if (deleteButton) {
    await deleteAssetControlled(deleteButton.dataset.deleteAsset);
  }
});
$("#assetDetail").addEventListener("submit", saveDeploymentTracking);
$("#interventionForm").addEventListener("change", updateComputedState);
$("#interventionForm").addEventListener("submit", saveIntervention);
$("#generateReport").addEventListener("click", generateReport);
$("#exportCsv").addEventListener("click", exportCsv);
populateEquipmentTypeSelects();
updateImportEquipmentTemplate();
updateEquipmentFields();
updateAssetClientSiteFields();
render();
generateReport();
showView(viewFromLocation());
syncFromCentralApi();

window.addEventListener("popstate", () => showView(viewFromLocation()));
window.addEventListener("hashchange", () => showView(viewFromLocation()));
