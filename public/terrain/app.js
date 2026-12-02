const app = document.querySelector("#terrainApp");
const TERRAIN_DB_NAME = "scr-terrain-offline";
const TERRAIN_DB_VERSION = 1;

const state = {
  user: null,
  clients: [],
  sites: [],
  assets: [],
  asset: null,
  view: "home",
  gps: null,
  photo: "",
  photos: [],
  clientSignature: "",
  technicianSignature: "",
  pickupClientSignature: "",
  pickupTechnicianSignature: "",
  pickupPhotos: [],
  missionType: "Visite chantier",
  installPrompt: null,
  installed: false,
  scannerStream: null,
  scannerTimer: null,
  scannerCanvas: null,
  scannerManualMode: false,
  online: navigator.onLine,
  offlineMode: false,
  menuOpen: false,
  syncQueue: [],
  syncBusy: false,
  lastSyncMessage: "",
  reportSending: false,
  submissionReceipts: {},
  controlStartedAt: ""
};

const checkFields = [
  ["hose", "Flexible"],
  ["pin", "Goupille / scellé"],
  ["pressure", "Pression"],
  ["body", "Corps / cuve"],
  ["qr", "Étiquette / QR"],
  ["weight", "Poids CO₂"],
  ["powder", "Poudre ABC"]
];

const interventionProfiles = {
  "Maintenance système FM-200": {
    title: "Maintenance système FM-200",
    help: "Relevés selon la procédure du fabricant. Essais documentés sans décharge. Validation technique SCR requise.",
    showChecks: false,
    showRecommendation: false,
    updatesMaintenance: true,
    fm200: true,
    fields: [
      ["fmLocal", "Local protégé", "Salle serveur..."],
      ["fmFabricant", "Fabricant / modèle", "Relever la plaque signalétique"],
      ["fmReference", "Référence système / numéro de série", ""],
      ["fmProcedure", "Procédure fabricant utilisée / révision", ""],
      ["fmCommande", "Bon de commande", ""],
      ["fmTechnicien2", "Deuxième technicien", ""],
      ["fmTemperature", "Température ambiante (°C)", "Valeur mesurée"],
      ["fmBatteries", "Batteries : identification et tension relevée (V)", "Préciser chaque batterie"],
      ["fmTemporisation", "Temporisation relevée / valeur de référence (s)", ""],
      ["fmTravaux", "Travaux et essais réellement effectués", "", "textarea"],
      ["fmAnomalies", "Anomalies et localisation", "", "textarea"],
      ["fmRecommandations", "Actions recommandées / réserves", "", "textarea"],
      ["fmConclusion", "Conclusion du technicien", "", "textarea"]
    ]
  },
  "Contrôle périodique": {
    title: "Contrôle périodique",
    help: "Vérifiez les points de sécurité de l'équipement et ajoutez les observations utiles.",
    showChecks: true,
    showRecommendation: true,
    updatesMaintenance: true,
    statusLabel: "État final"
  },
  "Maintenance préventive": {
    title: "Maintenance préventive",
    help: "Renseignez les vérifications, la maintenance réalisée et les éventuelles réserves.",
    showChecks: true,
    showRecommendation: true,
    updatesMaintenance: true,
    statusLabel: "État final"
  },
  "Maintenance corrective": {
    title: "Maintenance corrective",
    help: "Décrivez le défaut traité, l'action corrective et le résultat obtenu.",
    showChecks: true,
    showRecommendation: true,
    updatesMaintenance: true,
    fields: [
      ["defautTraite", "Défaut traité", "Ex: flexible fissuré, pression faible...", "textarea"],
      ["actionCorrective", "Action corrective réalisée", "Ex: remplacement flexible, recharge, réglage..."]
    ],
    statusLabel: "État après correction"
  },
  "Déploiement": {
    title: "Déploiement sur site",
    help: "Documentez la pose, la localisation réelle et les réserves éventuelles.",
    showChecks: false,
    showRecommendation: false,
    updatesMaintenance: false,
    fields: [
      ["zonePose", "Zone de pose", "Ex: Atelier production"],
      ["emplacementPose", "Emplacement précis", "Ex: Entrée nord, près du tableau électrique"],
      ["materielDeploiement", "Équipement installé ou identifié", "Ex: extincteur ABC 9 kg, support mural..."],
      ["reserveDeploiement", "Réserve ou action à suivre", "Ex: signalétique à ajouter", "textarea"]
    ],
    statusLabel: "État du déploiement"
  },
  "Livraison / remise client": {
    title: "Livraison / remise client",
    help: "Utilisez ce formulaire pour prouver la remise du matériel au client avec photos et signature si disponible.",
    showChecks: false,
    showRecommendation: false,
    updatesMaintenance: false,
    fields: [
      ["bonLivraison", "Bon de livraison / référence", "Ex: BL-2026-0042"],
      ["materielLivre", "Matériel livré ou remis", "Ex: 12 extincteurs ABC 9 kg", "textarea"],
      ["quantitesLivrees", "Quantités", "Ex: 12 unités"],
      ["etatLivraison", "État à la livraison", "Ex: conforme, remis sous réserve..."],
      ["reservesClient", "Réserves du client", "Ex: aucune réserve", "textarea"]
    ],
    statusLabel: "État de livraison"
  },
  "Visite chantier": {
    title: "Visite chantier",
    help: "Ce formulaire sert à tracer une visite, un constat, une réunion ou une reconnaissance terrain.",
    showChecks: false,
    showRecommendation: false,
    updatesMaintenance: false,
    fields: [
      ["objectifVisite", "Objet de la visite", "Ex: reconnaissance avant installation, suivi chantier..."],
      ["zonesVisitees", "Zones visitées", "Ex: local pompes, RIA niveau 1, réserve...", "textarea"],
      ["constatsChantier", "Constats principaux", "Ex: accès difficile, attente alimentation eau...", "textarea"],
      ["risquesObserves", "Risques ou points de vigilance", "Ex: encombrement, absence signalisation...", "textarea"],
      ["actionsDemandees", "Actions demandées / à suivre", "Ex: préparer devis, revenir avec matériel...", "textarea"],
      ["prochaineEtape", "Prochaine étape", "Ex: planifier intervention avec le client"]
    ],
    statusLabel: "Conclusion de visite"
  },
  "Recharge": {
    title: "Recharge",
    help: "Renseignez l'état de l'équipement après recharge et les remarques utiles.",
    showChecks: true,
    showRecommendation: true,
    updatesMaintenance: true,
    fields: [
      ["agentRecharge", "Agent de recharge", "Ex: CO2, poudre ABC, eau pulvérisée"],
      ["quantiteRecharge", "Quantité rechargée", "Ex: 9 kg"]
    ],
    statusLabel: "État après recharge"
  },
  "Mise en service": {
    title: "Mise en service",
    help: "Validez l'installation, l'accessibilité, la signalisation et la mise en service.",
    showChecks: true,
    showRecommendation: true,
    updatesMaintenance: true,
    fields: [
      ["miseEnService", "Éléments mis en service", "Ex: extincteur posé avec support et signalétique", "textarea"]
    ],
    statusLabel: "État de mise en service"
  },
  "Réforme": {
    title: "Réforme / retrait",
    help: "Tracez le retrait ou la réforme d'un équipement non exploitable.",
    showChecks: true,
    showRecommendation: true,
    updatesMaintenance: false,
    fields: [
      ["motifReforme", "Motif de réforme", "Ex: corrosion perforante, appareil hors âge...", "textarea"],
      ["destinationReforme", "Destination", "Ex: atelier SCR, rebut, remplacement demandé"]
    ],
    statusLabel: "État final"
  }
};

const interventionTypeOptions = Object.keys(interventionProfiles);

const photoCategoryOptions = [
  ["control", "Contrôle"],
  ["anomaly", "Anomalie"],
  ["before", "Avant intervention"],
  ["after", "Après intervention"],
  ["proof", "Preuve / document"]
];

const significantPhotoCategories = new Set(["anomaly", "before", "after", "proof"]);

const stateRank = {
  "Conforme": 0,
  "À corriger": 1,
  "Maintenance requise": 2,
  "Recharge requise": 3,
  "Hors service": 4,
  "À remplacer": 5
};

function canUseTerrain(user) {
  return ["technician", "manager", "admin", "super_admin"].includes(String(user?.role || user?.baseRole || ""));
}

const severityMap = {
  "Conforme": "Conforme",
  "Illisible": "À corriger",
  "Absent": "À corriger",
  "Usé": "Maintenance requise",
  "Brisé": "Maintenance requise",
  "Endommagé": "Maintenance requise",
  "Faible": "Maintenance requise",
  "Bosselé": "Maintenance requise",
  "Non vérifié": "Maintenance requise",
  "Non vérifiée": "Maintenance requise",
  "Compactée": "Maintenance requise",
  "Sous-poids": "Recharge requise",
  "Fissuré": "Hors service",
  "Percé": "Hors service",
  "Manquant": "Hors service",
  "Absente": "Hors service",
  "Critique": "Hors service",
  "Surpression": "Hors service",
  "Fuite": "Hors service",
  "Corrosion légère": "À corriger",
  "Corrosion grave": "À remplacer",
  "Corrosion perforante": "À remplacer"
};

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...(options.headers || {}) },
    ...options
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) throw new Error(data.error || "Erreur serveur");
  return data;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;" }[char]));
}

function normalizeCode(value) {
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

function compactCode(value) {
  return normalizeCode(value).replace(/[^A-Z0-9]/g, "");
}

function assetMatchesCode(asset, code) {
  const normalized = normalizeCode(code);
  const compact = compactCode(code);
  const values = [asset.assetCode, asset.id, asset.qrCode, asset.qrUrl]
    .filter(Boolean)
    .flatMap((value) => [value, String(value).split("/").filter(Boolean).pop()]);
  return values.some((value) => normalizeCode(value) === normalized || compactCode(value) === compact);
}

function findLocalAsset(code) {
  return state.assets.find((item) => assetMatchesCode(item, code));
}

function terrainReturnPath() {
  return `${window.location.pathname || "/terrain/"}${window.location.search || ""}${window.location.hash || ""}`;
}

function similarAssetCodes(code) {
  const compact = compactCode(code);
  const family = compact.replace(/\d+$/g, "").slice(-6);
  return state.assets
    .filter((asset) => {
      const value = compactCode(asset.assetCode || asset.id);
      return value.includes(compact) || compact.includes(value) || (family && value.includes(family));
    })
    .slice(0, 5)
    .map((asset) => asset.assetCode || asset.id);
}

function statusTone(value) {
  if (["Hors service", "À remplacer"].includes(value)) return "danger";
  if (value && value !== "Conforme") return "warn";
  return "";
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function timeFromIso(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function localId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const values = new Uint32Array(4);
  crypto.getRandomValues(values);
  return `local-${Date.now()}-${Array.from(values, (value) => value.toString(16)).join("")}`;
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("fr-FR");
}

function openTerrainDb() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("Stockage hors ligne non disponible sur ce navigateur."));
      return;
    }
    const request = indexedDB.open(TERRAIN_DB_NAME, TERRAIN_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("queue")) db.createObjectStore("queue", { keyPath: "id" });
      if (!db.objectStoreNames.contains("cache")) db.createObjectStore("cache", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Impossible d'ouvrir le stockage hors ligne."));
  });
}

async function idbOperation(storeName, mode, callback) {
  const db = await openTerrainDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    const request = callback(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

function queuePut(item) {
  return idbOperation("queue", "readwrite", (store) => store.put(item));
}

function queueDelete(id) {
  return idbOperation("queue", "readwrite", (store) => store.delete(id));
}

function queueAll() {
  return idbOperation("queue", "readonly", (store) => store.getAll()).catch(() => []);
}

function cachePut(value) {
  return idbOperation("cache", "readwrite", (store) => store.put(value)).catch(() => null);
}

function cacheGet(id) {
  return idbOperation("cache", "readonly", (store) => store.get(id)).catch(() => null);
}

function isNetworkError(error) {
  return !navigator.onLine || error?.name === "TypeError" || /fetch|network|connexion|offline/i.test(String(error?.message || ""));
}

async function refreshQueueState() {
  state.syncQueue = await queueAll();
}

async function cacheBootstrap(user, data) {
  await cachePut({
    id: "bootstrap",
    user,
    clients: data.clients || [],
    sites: data.sites || [],
    assets: data.assets || [],
    cachedAt: new Date().toISOString()
  });
}

function applyCachedBootstrap(cache) {
  state.user = cache.user;
  state.clients = cache.clients || [];
  state.sites = cache.sites || [];
  state.assets = cache.assets || [];
  state.offlineMode = true;
}

async function updateCachedAsset(asset) {
  const cache = await cacheGet("bootstrap");
  if (!cache) return;
  const assets = (cache.assets || []).map((item) => (item.assetCode === asset.assetCode || item.id === asset.id ? asset : item));
  await cachePut({ ...cache, assets, cachedAt: new Date().toISOString() });
}

async function init() {
  window.addEventListener("online", handleOnlineStatus);
  window.addEventListener("offline", handleOnlineStatus);
  await refreshQueueState();
  try {
    const { user } = await api("/api/session");
    if (!user) {
      window.location.href = `/?next=${encodeURIComponent(terrainReturnPath())}`;
      return;
    }
    state.user = user;
    if (!canUseTerrain(user)) {
      renderDenied();
      return;
    }
    const data = await api("/api/scr-qr/bootstrap");
    state.clients = data.clients || [];
    state.sites = data.sites || [];
    state.assets = data.assets || [];
    state.offlineMode = false;
    await cacheBootstrap(user, data);
    const code = normalizeCode(new URLSearchParams(window.location.search).get("code") || window.location.hash);
    if (code) await openAsset(code, false);
    replaceTerrainHistory();
    render();
    syncPendingQueue();
  } catch (error) {
    const cache = await cacheGet("bootstrap");
    if (cache && isNetworkError(error)) {
      applyCachedBootstrap(cache);
      const code = normalizeCode(new URLSearchParams(window.location.search).get("code") || window.location.hash);
      if (code) {
        const asset = state.assets.find((item) => normalizeCode(item.assetCode || item.id) === code);
        if (asset) {
          state.asset = asset;
          state.view = "asset";
        }
      }
      replaceTerrainHistory();
      render();
      return;
    }
    renderError(error.message);
  }
}

function handleOnlineStatus() {
  state.online = navigator.onLine;
  state.lastSyncMessage = state.online ? "Connexion rétablie. Synchronisation en cours..." : "Mode hors connexion actif.";
  if (state.user) render();
  if (state.online) syncPendingQueue();
}

function renderDenied() {
  const role = state.user?.roleLabel || state.user?.role || "non autorisé";
  app.innerHTML = `
    <section class="empty-screen">
      <img src="/assets/1.scr-logo-officiel.webp" alt="SCR">
      <strong>Accès technicien requis</strong>
      <span class="muted">Cette application est réservée aux techniciens, à la Direction et aux administrateurs SCR. Profil actuel : ${escapeHtml(role)}.</span>
      <button onclick="window.location.href='/'">Retour à SCR Gestion</button>
    </section>
  `;
}

function renderError(message) {
  app.innerHTML = `
    <section class="empty-screen">
      <img src="/assets/1.scr-logo-officiel.webp" alt="SCR">
      <strong>SCR Terrain</strong>
      <span class="muted">${escapeHtml(message)}</span>
      <button onclick="location.reload()">Réessayer</button>
    </section>
  `;
}

function render() {
  app.innerHTML = `
    <section class="mobile-shell">
      <header class="top">
        <button type="button" class="top-back" id="terrainBack" aria-label="Revenir en arrière">${state.view === "home" ? "SCR" : "Retour"}</button>
        <img src="/assets/1.scr-logo-officiel.webp" alt="SCR">
        <div>
          <h1>SCR Terrain</h1>
          <p>${escapeHtml(state.user.name)} · ${escapeHtml(state.user.roleLabel || "Technicien")}</p>
        </div>
        <span class="sync-pill ${state.online ? "" : "offline"}">${escapeHtml(syncStatusLabel())}</span>
        <button type="button" class="top-menu" id="terrainMenuToggle" aria-expanded="${state.menuOpen ? "true" : "false"}" aria-controls="terrainMenu">Menu</button>
        ${terrainMenu()}
      </header>
      <section class="content">
        ${submissionReceiptsHtml()}
        ${state.view === "home" ? homeView() : ""}
        ${state.view === "asset" ? assetView() : ""}
        ${state.view === "control" ? controlView() : ""}
        ${state.view === "mission" ? missionView() : ""}
        ${state.view === "history" ? historyView() : ""}
        ${state.view === "pickup" ? pickupView() : ""}
      </section>
      <nav class="bottom-nav">
        ${navButton("home", "Accueil")}
        ${navButton("asset", "Fiche")}
        ${navButton("control", "Contrôle")}
        ${navButton("mission", "Mission")}
        ${navButton("pickup", "Décharge")}
        ${navButton("history", "Historique")}
      </nav>
    </section>
    <section class="scanner ${state.scannerManualMode ? "manual-mode" : ""}" id="scanner">
      <video id="scannerVideo" playsinline muted></video>
      <div class="scanner-panel">
        <strong>Scanner le QR code équipement</strong>
        <span class="muted" id="scannerMessage">Cadrez l’étiquette QR. Si la caméra ne démarre pas, saisissez le code manuellement.</span>
        <div class="search-row">
          <input id="scannerManualCode" autocomplete="off" autocapitalize="characters" placeholder="SCR-EXT-0001">
          <button type="button" id="openManualScanCode">Ouvrir</button>
        </div>
        <button type="button" id="closeScanner">Fermer</button>
      </div>
    </section>
  `;
  bind();
}

function replaceTerrainHistory() {
  if (!state.user) return;
  window.history.replaceState({ terrainApp: true, terrainView: state.view }, "", window.location.href);
}

function pushTerrainHistory() {
  if (!state.user) return;
  window.history.pushState({ terrainApp: true, terrainView: state.view }, "", window.location.href);
}

function setTerrainView(view, options = {}) {
  if (!["home", "asset", "control", "mission", "history", "pickup"].includes(view)) view = "home";
  if (["asset", "control", "history"].includes(view) && !state.asset) view = "home";
  if (["control", "mission"].includes(view) && state.view !== view) state.controlStartedAt = new Date().toISOString();
  state.view = view;
  state.menuOpen = false;
  if (options.replace) replaceTerrainHistory();
  else if (options.push !== false) pushTerrainHistory();
  render();
}

function terrainMenu() {
  if (!state.menuOpen) return "";
  return `
    <div class="terrain-menu" id="terrainMenu">
      <button type="button" data-menu-view="home">Accueil terrain</button>
      <button type="button" data-menu-view="asset" ${state.asset ? "" : "disabled"}>Fiche équipement</button>
      <button type="button" data-menu-view="control" ${state.asset ? "" : "disabled"}>Contrôle terrain</button>
      <button type="button" data-menu-view="mission">Rapport de mission</button>
      <button type="button" data-menu-view="history" ${state.asset ? "" : "disabled"}>Historique</button>
      <button type="button" data-menu-view="pickup">Décharge atelier</button>
      <button type="button" data-open-scr-gestion>Retour à SCR Gestion</button>
    </div>
  `;
}

function goTerrainBack() {
  state.menuOpen = false;
  if (document.querySelector("#scanner")?.classList.contains("open")) {
    closeScanner();
    return;
  }
  if (state.view === "control" || state.view === "history") {
    setTerrainView("asset", { replace: true });
    return;
  }
  if (state.view === "asset" || state.view === "pickup" || state.view === "mission") {
    setTerrainView("home", { replace: true });
    return;
  }
  window.location.href = "/";
}

function syncStatusLabel() {
  if (!state.online) return state.syncQueue.length ? `Hors ligne · ${state.syncQueue.length}` : "Hors ligne";
  if (state.syncBusy) return "Sync...";
  if (state.syncQueue.length) return `${state.syncQueue.length} à synchroniser`;
  return "En ligne";
}

function navButton(view, label) {
  const needsAsset = ["asset", "control", "history"].includes(view);
  return `<button type="button" class="${state.view === view ? "active" : ""}" data-view="${view}" ${needsAsset && !state.asset ? "disabled" : ""}>${escapeHtml(label)}</button>`;
}

function homeView() {
  const due = state.assets.filter((asset) => asset.nextMaintenance && asset.nextMaintenance <= addDays(30)).length;
  return `
    ${syncCard()}
    ${installCard()}
    <article class="card hero-card">
      <div class="card-body">
        <p class="muted">Application mobile terrain</p>
        <h2>Scanner, contrôler et mettre à jour les équipements SCR.</h2>
        <div class="hero-actions">
          <button type="button" id="scanQr">Scanner QR</button>
          <button type="button" class="ghost" id="openSiteVisitForm">Visite chantier</button>
          <button type="button" class="ghost" id="openPickupForm">Décharge atelier</button>
          <button type="button" class="ghost" id="useGps">GPS</button>
        </div>
      </div>
    </article>
    <article class="card">
      <div class="card-body">
        <label>Rechercher un équipement
          <div class="search-row">
            <input id="codeInput" placeholder="EXT-MOOV-ADET-001">
            <button type="button" id="openCode">Ouvrir</button>
          </div>
        </label>
        <p class="message" id="homeMessage"></p>
      </div>
    </article>
    <section class="action-grid">
      ${metric("Équipements", state.assets.length)}
      ${metric("Échéances 30 j", due)}
    </section>
    <article class="card">
      <div class="card-body">
        <strong>À faire sur le terrain</strong>
        <p class="muted">1. Scanner le QR. 2. Vérifier la fiche. 3. Ajouter photo/GPS. 4. Soumettre le contrôle. Pour un retrait atelier, utiliser “Décharge atelier”.</p>
      </div>
    </article>
  `;
}

function syncCard() {
  const tone = state.online ? (state.syncQueue.length ? "warn" : "success") : "offline";
  const title = state.online
    ? state.syncQueue.length ? "Synchronisation en attente" : "Données synchronisées"
    : "Mode hors connexion";
  const detail = state.online
    ? state.syncQueue.length ? `${state.syncQueue.length} opération(s) terrain seront envoyées à SCR Gestion.` : "Les nouveaux contrôles sont envoyés directement vers la base centrale."
    : "Vous pouvez scanner un équipement déjà chargé, saisir le contrôle, photo et GPS. L’envoi se fera au retour d’Internet.";
  return `
    <article class="card sync-card ${tone}">
      <div class="card-body">
        <div>
          <strong>${escapeHtml(title)}</strong>
          <p class="muted">${escapeHtml(state.lastSyncMessage || detail)}</p>
        </div>
        ${state.syncQueue.length ? `<button type="button" class="secondary" id="syncNow" ${state.online ? "" : "disabled"}>Synchroniser maintenant</button>` : ""}
      </div>
    </article>
  `;
}

function isInstalledApp() {
  return window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator.standalone === true || state.installed;
}

function installCard() {
  if (isInstalledApp()) {
    return `
      <article class="card install-card installed">
        <div class="card-body">
          <strong>Application installée</strong>
          <p class="muted">SCR Terrain fonctionne comme une application Android reliée à SCR Gestion.</p>
        </div>
      </article>
    `;
  }
  return `
    <article class="card install-card">
      <div class="card-body">
        <div>
          <strong>Installer sur ce téléphone</strong>
          <p class="muted">Ajoutez SCR Terrain à l’écran d’accueil Android pour scanner les QR codes et travailler plus vite sur site.</p>
        </div>
        <button type="button" id="installTerrainApp">Installer l’application</button>
        <p class="muted install-help">Si le bouton n’ouvre pas l’installation : menu Chrome ⋮ puis “Ajouter à l’écran d’accueil” ou “Installer l’application”.</p>
      </div>
    </article>
  `;
}

function metric(label, value) {
  return `<article class="card"><div class="card-body"><span class="muted">${escapeHtml(label)}</span><strong style="font-size:2rem">${escapeHtml(value)}</strong></div></article>`;
}

function assetView() {
  const asset = state.asset;
  return `
    <article class="card">
      <div class="card-body">
        <div class="asset-head">
          <div>
            <span class="asset-code">${escapeHtml(asset.assetCode)}</span>
            <h2>${escapeHtml(asset.equipmentType || asset.equipmentFamily || "Équipement")}</h2>
            <p class="muted">${escapeHtml(asset.clientName || asset.linkedClientName || "-")} · ${escapeHtml(asset.linkedSiteName || asset.siteAddress || "-")}</p>
          </div>
          <span class="status ${statusTone(asset.state)}">${escapeHtml(asset.state || "Suivi")}</span>
        </div>
        <div class="info-grid">
          ${info("Marque", asset.brand || "-")}
          ${info("Capacité", asset.capacity || "-")}
          ${info("Zone", asset.zone || "-")}
          ${info("Emplacement", asset.location || "-")}
          ${info("Dernière maint.", formatDate(asset.lastMaintenance))}
          ${info("Prochaine", formatDate(asset.nextMaintenance))}
        </div>
        <button type="button" id="startControl">Démarrer le contrôle</button>
      </div>
    </article>
    <article class="card">
      <div class="card-body">
        <strong>Mise à jour rapide</strong>
        ${terrainEquipmentFields(asset)}
        <label>Zone<input id="quickZone" value="${escapeHtml(asset.zone || "")}" placeholder="Ex: Local technique"></label>
        <label>Emplacement<input id="quickLocation" value="${escapeHtml(asset.location || "")}" placeholder="Ex: Entrée principale"></label>
        <button type="button" class="secondary" id="saveQuickAsset">Mettre à jour la fiche</button>
        <p class="message" id="assetMessage"></p>
      </div>
    </article>
  `;
}

function info(label, value) {
  return `<div class="info"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`;
}

function terrainEquipmentFields(asset) {
  const types = [...new Set([...(globalThis.SCR_EQUIPMENT_TYPES || []).map(item => item.type), asset.equipmentType].filter(Boolean))];
  return `<label>Type d'équipement<select id="terrainEquipmentType"><option value="">Non renseigné</option>${types.map(type => `<option ${type === asset.equipmentType ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}<option value="__other">Autre type</option></select></label>
    <label id="terrainCustomTypeLabel" hidden>Autre type<input id="terrainCustomType" placeholder="Type indiqué sur l'appareil"></label>
    <label>Marque<input id="terrainBrand" value="${escapeHtml(asset.brand || "")}" placeholder="Marque indiquée sur la plaque signalétique"></label>
    <label>Capacité<input id="terrainCapacity" value="${escapeHtml(asset.capacity || "")}" list="terrainCapacities" placeholder="Capacité indiquée sur l'appareil"><datalist id="terrainCapacities"></datalist></label>`;
}

function terrainSelectedType() {
  const value = document.querySelector("#terrainEquipmentType")?.value;
  return value === "__other" ? document.querySelector("#terrainCustomType").value.trim() : (value ?? state.asset?.equipmentType ?? "");
}

function terrainCheckFields(type = terrainSelectedType()) {
  const normalized = String(type || "").normalize("NFKD").toLowerCase();
  return checkFields.filter(([key]) => {
    if (key === "weight") return normalized.includes("co2");
    if (key === "powder") return normalized.includes("poudre");
    if (key === "pressure") return !normalized.includes("co2");
    return true;
  }).map(([key, label]) => [key, key === "powder" ? "État de la poudre" : label]);
}

function terrainEquipmentPatch() {
  const equipmentType = terrainSelectedType();
  const definition = (globalThis.SCR_EQUIPMENT_TYPES || []).find(item => item.type === equipmentType);
  return { equipmentType, brand: document.querySelector("#terrainBrand")?.value.trim() ?? state.asset?.brand ?? "", capacity: document.querySelector("#terrainCapacity")?.value.trim() ?? state.asset?.capacity ?? "",
    ...(equipmentType !== state.asset?.equipmentType ? { category: definition?.category || equipmentType, equipmentFamily: definition?.family || state.asset?.equipmentFamily || "" } : {}) };
}

function bindTerrainEquipmentFields() {
  const select = document.querySelector("#terrainEquipmentType");
  if (!select) return;
  const update = (changed) => {
    document.querySelector("#terrainCustomTypeLabel").hidden = select.value !== "__other";
    const definition = (globalThis.SCR_EQUIPMENT_TYPES || []).find(item => item.type === terrainSelectedType());
    document.querySelector("#terrainCapacities").innerHTML = (definition?.capacities || []).map(value => `<option value="${escapeHtml(value)}"></option>`).join("");
    if (changed) document.querySelector("#terrainCapacity").value = "";
    const container = document.querySelector("#controlChecks");
    if (container && document.querySelector("#controlForm")) {
      const values = Object.fromEntries([...container.querySelectorAll("[data-check]")].map(input => [input.name, input.value]));
      container.innerHTML = interventionProfile(selectedInterventionType()).showChecks === false ? "" : terrainCheckFields().map(([name,label]) => checkSelect(name,label)).join("");
      container.querySelectorAll("[data-check]").forEach(input => { if (values[input.name]) input.value = values[input.name]; });
      bindDynamicControlFields(); updateComputedState();
    }
  };
  select.addEventListener("change", () => update(true));
  document.querySelector("#terrainCustomType").addEventListener("change", () => update(false));
  update(false);
}

function terrainIsFm200(asset = {}) {
  return /fm[\s-]*200/i.test([asset.equipmentType, asset.equipmentFamily, asset.category].filter(Boolean).join(' '));
}

function controlView() {
  const asset = state.asset;
  const initialType = terrainIsFm200(asset) ? "Maintenance système FM-200" : "Contrôle périodique";
  return `
    <form class="card" id="controlForm">
      <div class="card-body">
        <div>
          <span class="asset-code">${escapeHtml(asset.assetCode)}</span>
          <h2>${terrainIsFm200(asset) ? "Maintenance système FM-200" : "Contrôle terrain"}</h2>
          <p class="muted">${escapeHtml(asset.clientName || "-")} · ${escapeHtml(asset.siteAddress || "-")}</p>
        </div>
        ${terrainEquipmentFields(asset)}
        <label>Type d’intervention
          <select name="interventionType" id="interventionType">
            ${interventionTypeOptions.map((type) => `<option ${type === initialType ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}
          </select>
        </label>
        <section class="mission-panel" id="interventionSpecificFields">
          ${interventionSpecificFields(initialType)}
        </section>
        <section class="check-grid" id="controlChecks" ${terrainIsFm200(asset) ? "hidden" : ""}>
          ${terrainIsFm200(asset) ? "" : terrainCheckFields(asset.equipmentType).map(([name, label]) => checkSelect(name, label)).join("")}
        </section>
        <label id="recommendationField" ${terrainIsFm200(asset) ? "hidden" : ""}>Recommandation
          <select name="recommendation">
            <option>Aucune</option>
            <option>Recharge</option>
            <option>Remplacement</option>
            <option>Contrôle atelier</option>
            <option>Réforme</option>
            <option>Épreuve hydraulique</option>
            <option>Révision quinquennale</option>
          </select>
        </label>
        <label>Observation terrain
          <textarea name="notes" placeholder="Constat, action réalisée, remarque client..."></textarea>
        </label>
        <div class="photo-source-field">Photos facultatives
          ${photoSourcePicker("photoInput")}
          <small class="field-help">Vous pouvez ajouter des photos et classer les plus importantes en anomalie, avant/après ou preuve pour qu'elles apparaissent dans le rapport client.</small>
        </div>
        <div class="terrain-photo-list" id="photoList">
          ${photoClassificationList()}
        </div>
        <section class="signature-panel">
          <div class="section-heading">
            <strong>Signature client</strong>
            <span>Optionnelle si le client est absent</span>
          </div>
          <div class="signature-fields">
            <label>Nom du représentant client
              <input name="clientRep" placeholder="Ex: M. Kodjo Amouzou">
            </label>
            <label>Fonction
              <input name="clientRole" placeholder="Ex: Responsable HSE">
            </label>
          </div>
          <div class="signature-pad-wrap">
            <canvas id="clientSignaturePad" class="signature-pad" aria-label="Zone de signature client"></canvas>
            <span class="signature-placeholder" id="clientSignaturePlaceholder">Le client signe ici avec le doigt</span>
          </div>
          <div class="signature-actions">
            <button type="button" class="secondary" id="clearClientSignature">Effacer la signature</button>
            <small class="field-help">Signature client facultative, intégrée au rapport PDF si elle est renseignée.</small>
          </div>
        </section>
        <section class="signature-panel">
          <div class="section-heading">
            <strong>Signature technicien</strong>
            <span>Optionnelle pour confirmer le contrôle terrain</span>
          </div>
          <div class="signature-pad-wrap">
            <canvas id="technicianSignaturePad" class="signature-pad" aria-label="Zone de signature technicien"></canvas>
            <span class="signature-placeholder" id="technicianSignaturePlaceholder">Le technicien signe ici avec le doigt</span>
          </div>
          <div class="signature-actions">
            <button type="button" class="secondary" id="clearTechnicianSignature">Effacer la signature</button>
            <small class="field-help">Signature technicien facultative, intégrée au rapport PDF si elle est renseignée.</small>
          </div>
        </section>
        <div class="info-grid">
          ${info("GPS", state.gps ? `${state.gps.latitude}, ${state.gps.longitude}` : "Non capturé")}
          <div class="info"><span>État final</span><strong id="computedStateText">Conforme</strong></div>
        </div>
        <button type="button" class="secondary" id="captureGps">Capturer GPS</button>
        <button type="submit" id="submitControlButton">Soumettre le rapport terrain</button>
        <p class="message" id="controlMessage"></p>
      </div>
    </form>
  `;
}

function missionView() {
  const selectedType = interventionProfiles[state.missionType] ? state.missionType : "Visite chantier";
  return `
    <form class="card" id="missionForm">
      <div class="card-body">
        <div>
          <span class="asset-code">Rapport sans QR</span>
          <h2>Rapport de mission terrain</h2>
          <p class="muted">Pour les visites chantier, livraisons ou missions chez un client sans équipement QR.</p>
        </div>
        <div class="inline-grid">
          <label>Client
            <input name="clientName" list="missionClients" placeholder="Nom du client" required>
            <datalist id="missionClients">
              ${state.clients.map((client) => `<option value="${escapeHtml(client.name || "")}"></option>`).join("")}
            </datalist>
          </label>
          <label>Site / projet
            <input name="siteAddress" list="missionSites" placeholder="Site, adresse ou projet" required>
            <datalist id="missionSites">
              ${state.sites.map((site) => `<option value="${escapeHtml(site.name || site.address || site.siteAddress || "")}"></option>`).join("")}
            </datalist>
          </label>
        </div>
        <div class="inline-grid">
          <label>Date de mission
            <input type="date" name="visitDate" value="${today()}" required>
          </label>
          <label>Type d’intervention
            <select name="interventionType" id="interventionType">
              ${interventionTypeOptions.map((type) => `<option ${type === selectedType ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}
            </select>
          </label>
        </div>
        <section class="mission-panel" id="interventionSpecificFields">
          ${interventionSpecificFields(selectedType)}
        </section>
        <section class="check-grid" id="controlChecks" ${interventionProfile(selectedType).showChecks === false ? "hidden" : ""}>
          ${interventionProfile(selectedType).showChecks === false ? "" : checkFields.map(([name, label]) => checkSelect(name, label)).join("")}
        </section>
        <label id="recommendationField" ${interventionProfile(selectedType).showRecommendation === false ? "hidden" : ""}>Recommandation
          <select name="recommendation">
            <option>Aucune</option>
            <option>Recharge</option>
            <option>Remplacement</option>
            <option>Contrôle atelier</option>
            <option>Réforme</option>
            <option>Épreuve hydraulique</option>
            <option>Révision quinquennale</option>
          </select>
        </label>
        <label>Observation / compte rendu
          <textarea name="notes" placeholder="Résumé clair de ce qui a été fait ou constaté..." required></textarea>
        </label>
        <div class="photo-source-field">Photos facultatives
          ${photoSourcePicker("photoInput")}
          <small class="field-help">Vous pouvez ajouter des photos de la mission. Les photos classées “Preuve”, “Anomalie”, “Avant” ou “Après” seront visibles dans le rapport.</small>
        </div>
        <div class="terrain-photo-list" id="photoList">
          ${photoClassificationList()}
        </div>
        <section class="signature-panel">
          <div class="section-heading">
            <strong>Signature client</strong>
            <span>Optionnelle si le client est absent</span>
          </div>
          <div class="signature-fields">
            <label>Nom du représentant client
              <input name="clientRep" placeholder="Ex: M. Kodjo Amouzou">
            </label>
            <label>Fonction
              <input name="clientRole" placeholder="Ex: Responsable HSE">
            </label>
          </div>
          <div class="signature-pad-wrap">
            <canvas id="clientSignaturePad" class="signature-pad" aria-label="Zone de signature client"></canvas>
            <span class="signature-placeholder" id="clientSignaturePlaceholder">Le client signe ici avec le doigt</span>
          </div>
          <div class="signature-actions">
            <button type="button" class="secondary" id="clearClientSignature">Effacer la signature</button>
            <small class="field-help">Signature client facultative.</small>
          </div>
        </section>
        <section class="signature-panel">
          <div class="section-heading">
            <strong>Signature technicien</strong>
            <span>Optionnelle pour confirmer la mission</span>
          </div>
          <div class="signature-pad-wrap">
            <canvas id="technicianSignaturePad" class="signature-pad" aria-label="Zone de signature technicien"></canvas>
            <span class="signature-placeholder" id="technicianSignaturePlaceholder">Le technicien signe ici avec le doigt</span>
          </div>
          <div class="signature-actions">
            <button type="button" class="secondary" id="clearTechnicianSignature">Effacer la signature</button>
            <small class="field-help">Signature technicien facultative.</small>
          </div>
        </section>
        <div class="info-grid">
          ${info("GPS", state.gps ? `${state.gps.latitude}, ${state.gps.longitude}` : "Non capturé")}
          <div class="info"><span>État final</span><strong id="computedStateText">Conforme</strong></div>
        </div>
        <button type="button" class="secondary" id="captureGps">Capturer GPS</button>
        <button type="submit" id="submitControlButton">Soumettre le rapport terrain</button>
        <p class="message" id="missionMessage"></p>
      </div>
    </form>
  `;
}

function interventionProfile(type) {
  return interventionProfiles[type] || interventionProfiles["Contrôle périodique"];
}

function interventionSpecificFields(type) {
  const profile = interventionProfile(type);
  if (profile.fm200) return fm200FieldsHtml(profile);
  const fields = profile.fields || [];
  return `
    <div class="mission-panel-head">
      <strong>${escapeHtml(profile.title)}</strong>
      <span>${escapeHtml(profile.help)}</span>
    </div>
    ${profile.showChecks === false ? `
      <label>${escapeHtml(profile.statusLabel || "État final")}
        <select name="missionStatus" data-mission-status>
          <option>Conforme</option>
          <option>À corriger</option>
          <option>Maintenance requise</option>
          <option>Hors service</option>
        </select>
      </label>
    ` : ""}
    ${fields.length ? `<div class="mission-fields">${fields.map(interventionDetailField).join("")}</div>` : ""}
  `;
}

const fm200Sections = [
  ["Sécurisation", ["Responsable informé", "Autorisation des essais", "Zone sécurisée", "Affichage maintenance", "Sécurisation du déclenchement selon procédure", "EPI"]],
  ["Bouteilles", ["Fixations", "Corrosion", "Plaques signalétiques", "Dates d’épreuve", "Pression selon référence fabricant", "Recherche de fuite"]],
  ["Réseau de diffusion", ["Tuyauteries", "Supports", "Propreté des buses", "Dégagement devant les buses"]],
  ["Détection", ["Détecteurs", "Réception des signaux par la centrale", "Défauts affichés", "Temporisation selon référence"]],
  ["Centrale", ["Alimentation principale", "Batteries de secours", "Signal sonore", "Signal lumineux", "Interconnexion ventilation / climatisation"]],
  ["Simulation sans décharge", ["Préalarme", "Séquence logique", "Arrêt ventilation", "Absence de défaut après essais"]],
  ["Fin d’intervention", ["État de remise en service vérifié", "Réserves communiquées au responsable"]]
];

function fm200FieldsHtml(profile) {
  const result = (name, label) => `<label>${escapeHtml(label)}<select name="${name}" data-intervention-detail data-fm-check>
    ${["Non vérifié", "Conforme", "Non conforme", "Non applicable"].map(value => `<option>${value}</option>`).join("")}
    </select></label>`;
  return `<div class="mission-panel-head"><strong>${escapeHtml(profile.title)}</strong><span>${escapeHtml(profile.help)}</span></div>
    <div class="mission-fields">${profile.fields.map(field => interventionDetailField(field)).join("")}</div>
    <section><h3>Relevés par bouteille</h3><div id="fmBottles">${fm200BottleHtml(1)}</div>
      <button type="button" class="secondary" id="fmAddBottle">Ajouter une bouteille</button></section>
    ${fm200Sections.map(([title, labels], section) => `<fieldset><legend>${escapeHtml(title)}</legend><div class="mission-fields">${labels.map((label, index) => result(`fmCheck${section}_${index}`, label)).join("")}</div></fieldset>`).join("")}
    <label>Résultat global<select name="fmEtatFinal" required data-intervention-detail data-fm-final>
      <option value="">Choisir après les contrôles</option><option>Conforme</option><option value="À corriger">Réserves / actions correctives</option><option value="Maintenance requise">Non conforme</option><option>Hors service</option><option>Non vérifié</option>
    </select></label>`;
}

function fm200BottleHtml(index) {
  return `<fieldset><legend>Bouteille ${index}</legend><div class="mission-fields">${[
    ['Identification', 'Identification / numéro de série'], ['Agent', 'Masse d’agent indiquée (kg)'],
    ['Tare', 'Tare indiquée (kg)'], ['Poids', 'Masse totale relevée (kg)'],
    ['Pression', 'Pression relevée (bar)'], ['Reference', 'Pression de référence / température fabricant'],
    ['Epreuve', 'Date d’épreuve / référence documentaire'], ['Observation', 'Observation bouteille']
  ].map(([key,label]) => interventionDetailField([`fmB${index}${key}`, label, ''])).join('')}</div></fieldset>`;
}

function validateFm200Form(form) {
  if (!interventionProfile(form.querySelector('[name="interventionType"]')?.value).fm200) return true;
  const final = form.querySelector('[name="fmEtatFinal"]');
  const conclusion = form.querySelector('[name="fmConclusion"]');
  const local = form.querySelector('[name="fmLocal"]');
  local.required = true;
  conclusion.required = true;
  const unresolved = [...form.querySelectorAll('[data-fm-check]')].some(input => !['Conforme', 'Non applicable'].includes(input.value));
  final.setCustomValidity(final.value === 'Conforme' && unresolved ? 'Un contrôle est non conforme ou non vérifié. Corrigez le résultat global ou complétez les contrôles.' : '');
  return form.reportValidity();
}

function interventionDetailField([name, label, placeholder, kind]) {
  const attrs = `name="${escapeHtml(name)}" data-intervention-detail ${name.startsWith('fm') ? 'maxlength="500"' : ''} ${['fmLocal', 'fmConclusion'].includes(name) || /^fmB\d+Identification$/.test(name) ? 'required' : ''} placeholder="${escapeHtml(placeholder || "")}"`;
  if (kind === "textarea") {
    return `<label>${escapeHtml(label)}<textarea ${attrs}></textarea></label>`;
  }
  return `<label>${escapeHtml(label)}<input ${attrs}></label>`;
}

function selectedInterventionType() {
  return document.querySelector("#interventionType")?.value || "Contrôle périodique";
}

function renderInterventionSpecificFields(type = selectedInterventionType()) {
  const profile = interventionProfile(type);
  const panel = document.querySelector("#interventionSpecificFields");
  if (panel) panel.innerHTML = interventionSpecificFields(type);

  const checks = document.querySelector("#controlChecks");
  if (checks) {
    checks.innerHTML = profile.showChecks === false ? "" : (document.querySelector("#controlForm") ? terrainCheckFields() : checkFields).map(([name, label]) => checkSelect(name, label)).join("");
    checks.hidden = profile.showChecks === false;
  }

  const recommendationField = document.querySelector("#recommendationField");
  if (recommendationField) recommendationField.hidden = profile.showRecommendation === false;

  const submitButton = document.querySelector("#submitControlButton");
  if (submitButton) submitButton.textContent = type === "Visite chantier" ? "Soumettre la visite chantier" : type === "Livraison / remise client" ? "Soumettre la livraison" : "Soumettre le rapport terrain";

  bindDynamicControlFields();
  updateComputedState();
}

function bindDynamicControlFields() {
  const addBottle = document.querySelector('#fmAddBottle');
  if (addBottle && !addBottle.dataset.bound) {
    addBottle.dataset.bound = '1';
    addBottle.addEventListener('click', () => {
      const holder = document.querySelector('#fmBottles');
      holder.insertAdjacentHTML('beforeend', fm200BottleHtml(holder.children.length + 1));
    });
  }
  document.querySelectorAll('[data-fm-check], [data-fm-final]').forEach(input => input.addEventListener('change', () => {
    document.querySelector('[data-fm-final]')?.setCustomValidity('');
    updateComputedState();
  }));
  document.querySelectorAll("[data-check], [data-mission-status]").forEach((select) => {
    select.addEventListener("change", updateComputedState);
  });
}

function checkSelect(name, label) {
  const options = {
    hose: ["Conforme", "Usé", "Fissuré", "Percé", "Manquant"],
    pin: ["Conforme", "Brisé", "Endommagé", "Absente"],
    pressure: ["Conforme", "Faible", "Critique", "Surpression"],
    body: ["Conforme", "Corrosion légère", "Corrosion grave", "Corrosion perforante", "Bosselé", "Fuite"],
    qr: ["Conforme", "Illisible", "Absent"],
    weight: ["Conforme", "Sous-poids", "Non vérifié"],
    powder: ["Conforme", "Compactée", "Non vérifiée"]
  }[name] || ["Conforme"];
  return `
    <label>${escapeHtml(label)}
      <select name="${escapeHtml(name)}" data-check>
        ${options.map((option) => `<option>${escapeHtml(option)}</option>`).join("")}
      </select>
    </label>
  `;
}

function photoClassificationList() {
  if (!state.photos.length) {
    return `
      <div class="photo-empty">
        <strong>Aucune photo ajoutée</strong>
        <span>Les photos sont facultatives. Celles classées “Anomalie”, “Avant”, “Après” ou “Preuve” seront reprises dans le rapport client.</span>
      </div>
    `;
  }
  return state.photos.map((photo, index) => {
    const category = photo.category || "control";
    const categoryOptions = photoCategoryOptions.map(([value, label]) => `
      <option value="${escapeHtml(value)}" ${value === category ? "selected" : ""}>${escapeHtml(label)}</option>
    `).join("");
    const appearsInReport = significantPhotoCategories.has(category);
    return `
      <article class="terrain-photo-card">
        <img src="${escapeHtml(photo.src)}" alt="Photo intervention ${index + 1}">
        <div class="terrain-photo-fields">
          <div class="terrain-photo-title">
            <strong>Photo ${index + 1}</strong>
            <span class="${appearsInReport ? "photo-badge report" : "photo-badge"}">${appearsInReport ? "Rapport PDF" : "Historique"}</span>
          </div>
          <label>Classement
            <select data-photo-category="${index}">
              ${categoryOptions}
            </select>
          </label>
          <label>Légende courte
            <input data-photo-caption="${index}" value="${escapeHtml(photo.caption || "")}" placeholder="Ex: Manomètre à remplacer">
          </label>
          <button type="button" class="secondary danger-light" data-remove-photo="${index}">Retirer cette photo</button>
        </div>
      </article>
    `;
  }).join("");
}

function refreshPhotoList() {
  const target = document.querySelector("#photoList");
  if (!target) return;
  target.innerHTML = photoClassificationList();
  bindPhotoClassificationControls();
}

function bindPhotoClassificationControls() {
  document.querySelectorAll("[data-photo-category]").forEach((select) => {
    select.addEventListener("change", (event) => {
      const index = Number(event.currentTarget.dataset.photoCategory);
      if (!state.photos[index]) return;
      state.photos[index].category = event.currentTarget.value || "control";
      refreshPhotoList();
    });
  });
  document.querySelectorAll("[data-photo-caption]").forEach((input) => {
    input.addEventListener("input", (event) => {
      const index = Number(event.currentTarget.dataset.photoCaption);
      if (!state.photos[index]) return;
      state.photos[index].caption = event.currentTarget.value.slice(0, 120);
    });
  });
  document.querySelectorAll("[data-remove-photo]").forEach((button) => {
    button.addEventListener("click", (event) => {
      const index = Number(event.currentTarget.dataset.removePhoto);
      state.photos.splice(index, 1);
      state.photo = state.photos[0]?.src || "";
      refreshPhotoList();
    });
  });
}

function cleanTerrainPhotosForPayload() {
  return state.photos.map((photo, index) => ({
    src: photo.src,
    category: photo.category || "control",
    caption: String(photo.caption || photoCategoryLabel(photo.category) || `Photo intervention ${index + 1}`).trim().slice(0, 120),
    createdAt: photo.createdAt || new Date().toISOString()
  })).filter((photo) => photo.src && photo.src.startsWith("data:image/")).slice(0, 8);
}

function photoCategoryLabel(category) {
  return photoCategoryOptions.find(([value]) => value === category)?.[1] || "Photo terrain";
}

function pickupView() {
  const defaultSite = state.asset?.siteAddress || state.asset?.linkedSiteName || "";
  const defaultClient = state.asset?.clientName || state.asset?.linkedClientName || "";
  const defaultLine = state.asset ? `${state.asset.assetCode || ""} | ${state.asset.equipmentType || state.asset.equipmentFamily || "Extincteur"} | ${state.asset.capacity || ""} | ${state.asset.brand || ""} | ${state.asset.serialNumber || ""} | ${state.asset.state || ""}` : "";
  return `
    <form class="card" id="pickupForm">
      <div class="card-body">
        <div>
          <p class="muted">Atelier SCR</p>
          <h2>Décharge client - Retrait atelier</h2>
          <p class="muted">À utiliser lorsqu’un équipement est retiré chez le client pour recharge, réparation, maintenance ou mise en conformité.</p>
        </div>
        <label>Client
          <input name="clientName" list="terrainClientList" required value="${escapeHtml(defaultClient)}" placeholder="Nom du client">
        </label>
        <label>Site
          <input name="siteAddress" list="terrainSiteList" value="${escapeHtml(defaultSite)}" placeholder="Site / adresse">
        </label>
        <div class="inline-grid">
          <label>Date de retrait
            <input name="pickupDate" type="date" required value="${today()}">
          </label>
          <label>Heure
            <input name="pickupTime" type="time" value="${timeFromIso(new Date().toISOString())}">
          </label>
        </div>
        <label>Motif du retrait
          <select name="reason" required>
            <option value="">Choisir...</option>
            <option>Recharge</option>
            <option>Réparation</option>
            <option>Maintenance</option>
            <option>Remise en conformité</option>
            <option>Contrôle atelier</option>
            <option>Épreuve / test</option>
          </select>
        </label>
        <label>État apparent général
          <textarea name="apparentState" placeholder="Ex: peinture abîmée, flexible usé, manomètre faible, absence de goupille..."></textarea>
        </label>
        <label>Équipements retirés
          <textarea name="itemsText" required rows="7" placeholder="Un équipement par ligne :&#10;Code ou repère | Type | Capacité | Marque | N° série | État | Observation">${escapeHtml(defaultLine)}</textarea>
          <small class="field-help">Si le client n’a pas encore de QR, mettez un repère provisoire : EXT-01, CO2-5KG-01, etc.</small>
        </label>
        <div class="photo-source-field">Photos avant retrait
          ${photoSourcePicker("pickupPhotos")}
          <small class="field-help">Photos optionnelles mais recommandées pour prouver l’état au départ du site.</small>
        </div>
        <label>Observations
          <textarea name="observations" placeholder="Condition de retrait, urgence, remarques du client..."></textarea>
        </label>
        <section class="signature-panel">
          <div class="section-heading">
            <strong>Représentant client</strong>
            <span>Signature de décharge</span>
          </div>
          <div class="signature-fields">
            <label>Nom
              <input name="clientRepresentative" placeholder="Nom du représentant client">
            </label>
            <label>Fonction
              <input name="clientRole" placeholder="Responsable HSE, magasinier...">
            </label>
          </div>
          <div class="signature-pad-wrap">
            <canvas id="pickupClientSignaturePad" class="signature-pad" aria-label="Signature représentant client"></canvas>
            <span class="signature-placeholder" id="pickupClientSignaturePlaceholder">Le client signe ici pour décharger les équipements</span>
          </div>
          <div class="signature-actions">
            <button type="button" class="secondary" id="clearPickupClientSignature">Effacer signature client</button>
          </div>
        </section>
        <section class="signature-panel">
          <div class="section-heading">
            <strong>Technicien SCR</strong>
            <span>Signature de prise en charge</span>
          </div>
          <div class="signature-pad-wrap">
            <canvas id="pickupTechnicianSignaturePad" class="signature-pad" aria-label="Signature technicien SCR"></canvas>
            <span class="signature-placeholder" id="pickupTechnicianSignaturePlaceholder">Le technicien SCR signe ici</span>
          </div>
          <div class="signature-actions">
            <button type="button" class="secondary" id="clearPickupTechnicianSignature">Effacer signature technicien</button>
          </div>
        </section>
        <button type="submit">Valider la décharge atelier</button>
        <p class="message" id="pickupMessage"></p>
      </div>
    </form>
    <datalist id="terrainClientList">${state.clients.map((client) => `<option value="${escapeHtml(client.name)}"></option>`).join("")}</datalist>
    <datalist id="terrainSiteList">${state.sites.map((site) => `<option value="${escapeHtml(site.name || site.address || site.siteCode)}"></option>`).join("")}</datalist>
  `;
}

function historyView() {
  const asset = state.asset;
  const rows = Array.isArray(asset.history) ? asset.history.slice().reverse() : [];
  return `
    <article class="card">
      <div class="card-body">
        <span class="asset-code">${escapeHtml(asset.assetCode)}</span>
        <h2>Historique équipement</h2>
        ${rows.map((item) => `
          <div class="info">
            <span>${escapeHtml(formatDate(item.at || item.date))}</span>
            <strong>${escapeHtml(item.action || item.state || "Événement")}</strong>
            <p class="muted">${escapeHtml(item.note || item.by || "")}</p>
          </div>
        `).join("") || `<p class="muted">Aucun historique disponible.</p>`}
      </div>
    </article>
  `;
}

function bindTap(selector, handler) {
  const element = document.querySelector(selector);
  if (!element) return;
  let touched = false;
  element.addEventListener("touchend", (event) => {
    touched = true;
    event.preventDefault();
    handler(event);
    window.setTimeout(() => {
      touched = false;
    }, 350);
  }, { passive: false });
  element.addEventListener("click", (event) => {
    if (touched) return;
    handler(event);
  });
}

function bind() {
  document.querySelector("#terrainBack")?.addEventListener("click", goTerrainBack);
  document.querySelector("#terrainMenuToggle")?.addEventListener("click", () => {
    state.menuOpen = !state.menuOpen;
    render();
  });
  document.querySelectorAll("[data-menu-view]").forEach((button) => {
    button.addEventListener("click", () => setTerrainView(button.dataset.menuView));
  });
  document.querySelector("[data-open-scr-gestion]")?.addEventListener("click", () => {
    window.location.href = "/";
  });
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      setTerrainView(button.dataset.view);
    });
  });
  document.querySelector("#scanQr")?.addEventListener("click", startScanner);
  document.querySelector("#openSiteVisitForm")?.addEventListener("click", () => {
    state.missionType = "Visite chantier";
    setTerrainView("mission");
  });
  document.querySelector("#openPickupForm")?.addEventListener("click", () => setTerrainView("pickup"));
  document.querySelector("#syncNow")?.addEventListener("click", syncPendingQueue);
  document.querySelector("#installTerrainApp")?.addEventListener("click", installTerrainApp);
  document.querySelector("#useGps")?.addEventListener("click", captureGps);
  document.querySelector("#openCode")?.addEventListener("click", () => openAssetFromInput());
  document.querySelector("#codeInput")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") openAssetFromInput();
  });
  document.querySelector("#startControl")?.addEventListener("click", () => {
    setTerrainView("control");
  });
  document.querySelector("#saveQuickAsset")?.addEventListener("click", saveQuickAsset);
  document.querySelector("#captureGps")?.addEventListener("click", captureGps);
  document.querySelectorAll("[data-photo-source]").forEach(button => {
    button.addEventListener("click", () => document.getElementById(button.dataset.photoSource)?.click());
  });
  ["photoInput", "photoInputCamera"].forEach(id => document.getElementById(id)?.addEventListener("change", handlePhoto));
  ["pickupPhotos", "pickupPhotosCamera"].forEach(id => document.getElementById(id)?.addEventListener("change", handlePickupPhotos));
  document.querySelector("#clearClientSignature")?.addEventListener("click", clearClientSignature);
  document.querySelector("#clearTechnicianSignature")?.addEventListener("click", clearTechnicianSignature);
  document.querySelector("#clearPickupClientSignature")?.addEventListener("click", () => clearSignature("pickupClientSignaturePad", "pickupClientSignaturePlaceholder", "pickupClientSignature"));
  document.querySelector("#clearPickupTechnicianSignature")?.addEventListener("click", () => clearSignature("pickupTechnicianSignaturePad", "pickupTechnicianSignaturePlaceholder", "pickupTechnicianSignature"));
  document.querySelector("#interventionType")?.addEventListener("change", (event) => {
    state.missionType = event.currentTarget.value;
    renderInterventionSpecificFields(event.currentTarget.value);
  });
  bindDynamicControlFields();
  bindPhotoClassificationControls();
  bindTerrainEquipmentFields();
  document.querySelector("#controlForm")?.addEventListener("submit", submitControl);
  document.querySelector("#missionForm")?.addEventListener("submit", submitMission);
  document.querySelector("#pickupForm")?.addEventListener("submit", submitPickup);
  bindTap("#closeScanner", closeScannerWithHistory);
  bindTap("#openManualScanCode", () => openManualScanCode());
  document.querySelector("#scannerManualCode")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") openManualScanCode();
  });
  updateComputedState();
  initSignaturePads();
}

async function installTerrainApp() {
  if (!state.installPrompt) {
    window.alert("Sur Android : ouvrez cette page avec Chrome, appuyez sur le menu ⋮ puis choisissez “Installer l’application” ou “Ajouter à l’écran d’accueil”.");
    return;
  }
  const prompt = state.installPrompt;
  state.installPrompt = null;
  prompt.prompt();
  await prompt.userChoice.catch(() => null);
  render();
}

async function openAssetFromInput() {
  const input = document.querySelector("#codeInput");
  const message = document.querySelector("#homeMessage");
  try {
    await openAsset(input.value);
  } catch (error) {
    message.className = "message error";
    message.textContent = error.message;
  }
}

async function openAsset(value, rerender = true) {
  const code = normalizeCode(value);
  if (!code) throw new Error("Saisissez ou scannez un code équipement.");
  if (!navigator.onLine) {
    const cached = findLocalAsset(code);
    if (!cached) throw new Error(`Équipement non disponible hors connexion : ${code}`);
    state.asset = cached;
    state.view = "asset";
    if (rerender) setTerrainView("asset");
    return;
  }
  const { asset } = await api(`/api/equipment-assets/lookup?code=${encodeURIComponent(code)}`);
  if (!asset) {
    const localAsset = findLocalAsset(code);
    if (localAsset) {
      state.asset = localAsset;
      state.view = "asset";
      if (rerender) setTerrainView("asset");
      return;
    }
    const suggestions = similarAssetCodes(code);
    throw new Error(`Équipement introuvable : ${code}${suggestions.length ? `. Essayez : ${suggestions.join(", ")}` : ". Vérifiez que l’équipement existe dans SCR Gestion."}`);
  }
  state.asset = asset;
  state.assets = state.assets.map((item) => (item.assetCode === asset.assetCode || item.id === asset.id ? asset : item));
  await updateCachedAsset(asset);
  state.view = "asset";
  if (rerender) setTerrainView("asset");
}

async function saveQuickAsset() {
  const message = document.querySelector("#assetMessage");
  const zone = document.querySelector("#quickZone").value.trim();
  const location = document.querySelector("#quickLocation").value.trim();
  const payload = {
    ...state.asset,
    ...terrainEquipmentPatch(),
    zone,
    location,
    latitude: state.gps?.latitude || state.asset.latitude || "",
    longitude: state.gps?.longitude || state.asset.longitude || "",
    gpsStatus: state.gps ? "Mis à jour terrain" : state.asset.gpsStatus || ""
  };
  try {
    const { asset } = await api(`/api/equipment-assets/${encodeURIComponent(state.asset.assetCode)}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
    state.asset = asset;
    state.assets = state.assets.map((item) => (item.assetCode === asset.assetCode || item.id === asset.id ? asset : item));
    await updateCachedAsset(asset);
    render();
    const savedMessage = document.querySelector("#assetMessage");
    if (savedMessage) {
      savedMessage.className = "message success";
      savedMessage.textContent = "Fiche équipement mise à jour.";
    }
  } catch (error) {
    if (isNetworkError(error)) {
      const queued = await enqueueOfflineItem({
        type: "asset-update",
        assetCode: state.asset.assetCode,
        assetPatch: payload
      });
      state.asset = { ...state.asset, ...payload };
      state.assets = state.assets.map((item) => (item.assetCode === state.asset.assetCode || item.id === state.asset.id ? state.asset : item));
      await updateCachedAsset(state.asset);
      message.className = "message success";
      message.textContent = `Hors connexion : mise à jour enregistrée sur le téléphone (${queued.id.slice(0, 8)}).`;
      render();
      return;
    }
    message.className = "message error";
    message.textContent = error.message;
  }
}

function captureGps() {
  const message = document.querySelector("#controlMessage") || document.querySelector("#missionMessage") || document.querySelector("#homeMessage");
  if (!navigator.geolocation) {
    if (message) {
      message.className = "message error";
      message.textContent = "GPS non disponible sur ce téléphone.";
    }
    return;
  }
  navigator.geolocation.getCurrentPosition((position) => {
    state.gps = {
      latitude: position.coords.latitude.toFixed(7),
      longitude: position.coords.longitude.toFixed(7)
    };
    render();
  }, (error) => {
    if (message) {
      message.className = "message error";
      message.textContent = error.message || "Impossible de récupérer le GPS.";
    }
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
}

function photoSourcePicker(id) {
  return `<div class="photo-source-actions">
    <button type="button" class="secondary" data-photo-source="${id}Camera">Appareil photo</button>
    <button type="button" class="secondary" data-photo-source="${id}">Photos / Fichiers</button>
    <input id="${id}Camera" type="file" accept="image/*" capture="environment" hidden>
    <input id="${id}" type="file" accept="image/*" multiple hidden>
  </div><small id="${id}Message" role="status" aria-live="polite"></small>`;
}

async function addTerrainPhotos(event, pickup = false) {
  // currentTarget becomes null after an await in a native event handler.
  const input = event.currentTarget;
  const id = pickup ? "pickupPhotos" : "photoInput";
  const files = [...(input.files || [])];
  if (!files.length) return;
  const message = document.getElementById(`${id}Message`);
  const buttons = [...document.querySelectorAll(`[data-photo-source="${id}"], [data-photo-source="${id}Camera"]`)];
  if (buttons.some(button => button.disabled)) { input.value = ""; return; }
  buttons.forEach(button => { button.disabled = true; });
  const photos = pickup ? state.pickupPhotos : state.photos;
  const limit = pickup ? 6 : 8;
  let added = 0, failed = 0;
  const selected = files.slice(0, Math.max(0, limit - photos.length));
  if (message) message.textContent = "Ajout des photos…";
  try {
    for (const file of selected) {
      try {
        const src = await imageFileToCompactDataUrl(file);
        photos.push(pickup ? src : { id: localId(), src, category: "control", caption: "", createdAt: new Date().toISOString() });
        added++;
      } catch { failed++; }
    }
  } finally {
    input.value = "";
    buttons.forEach(button => { button.disabled = false; });
    if (!pickup) { state.photo = state.photos[0]?.src || ""; refreshPhotoList(); }
    if (message) message.textContent = `${added} photo(s) ajoutée(s), ${photos.length}/${limit} au total.${failed ? ` ${failed} fichier(s) illisible(s). Essayez une image JPEG ou PNG.` : ""}${files.length > selected.length ? ` Limite de ${limit} photos atteinte : certains fichiers n'ont pas été ajoutés.` : ""}`;
  }
}

async function handlePhoto(event) { await addTerrainPhotos(event); }
async function handlePickupPhotos(event) { await addTerrainPhotos(event, true); }

function initSignaturePads() {
  initSignaturePad("clientSignaturePad", "clientSignaturePlaceholder", "clientSignature");
  initSignaturePad("technicianSignaturePad", "technicianSignaturePlaceholder", "technicianSignature");
  initSignaturePad("pickupClientSignaturePad", "pickupClientSignaturePlaceholder", "pickupClientSignature");
  initSignaturePad("pickupTechnicianSignaturePad", "pickupTechnicianSignaturePlaceholder", "pickupTechnicianSignature");
}

function initSignaturePad(canvasId, placeholderId, stateKey) {
  const canvas = document.querySelector(`#${canvasId}`);
  if (!canvas) return;
  const placeholder = document.querySelector(`#${placeholderId}`);
  const context = canvas.getContext("2d");
  let drawing = false;
  let lastPoint = null;

  function setPlaceholderVisibility() {
    if (placeholder) placeholder.style.display = state[stateKey] ? "none" : "block";
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(320, Math.round(rect.width * ratio));
    const height = Math.max(150, Math.round(rect.height * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#111827";
    context.lineWidth = Math.max(2.5, ratio * 2.5);
    if (state[stateKey]) {
      const image = new Image();
      image.onload = () => {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
      };
      image.src = state[stateKey];
    }
    setPlaceholderVisibility();
  }

  function pointFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height
    };
  }

  function saveSignature() {
    state[stateKey] = canvas.toDataURL("image/png");
    setPlaceholderVisibility();
  }

  canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    drawing = true;
    lastPoint = pointFromEvent(event);
    canvas.setPointerCapture?.(event.pointerId);
    context.beginPath();
    context.moveTo(lastPoint.x, lastPoint.y);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drawing || !lastPoint) return;
    event.preventDefault();
    const point = pointFromEvent(event);
    context.lineTo(point.x, point.y);
    context.stroke();
    lastPoint = point;
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((eventName) => {
    canvas.addEventListener(eventName, (event) => {
      if (!drawing) return;
      drawing = false;
      lastPoint = null;
      canvas.releasePointerCapture?.(event.pointerId);
      saveSignature();
    });
  });
  resizeCanvas();
}

function clearClientSignature() {
  clearSignature("clientSignaturePad", "clientSignaturePlaceholder", "clientSignature");
}

function clearTechnicianSignature() {
  clearSignature("technicianSignaturePad", "technicianSignaturePlaceholder", "technicianSignature");
}

function clearSignature(canvasId, placeholderId, stateKey) {
  state[stateKey] = "";
  const canvas = document.querySelector(`#${canvasId}`);
  const context = canvas?.getContext("2d");
  if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
  const placeholder = document.querySelector(`#${placeholderId}`);
  if (placeholder) placeholder.style.display = "block";
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function imageFileToCompactDataUrl(file) {
  if (!file.type.startsWith("image/")) return fileToDataUrl(file);
  const rawDataUrl = await fileToDataUrl(file);
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = rawDataUrl;
  });
  const maxSide = 1280;
  const scale = Math.min(1, maxSide / Math.max(image.width || maxSide, image.height || maxSide));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round((image.width || maxSide) * scale));
  canvas.height = Math.max(1, Math.round((image.height || maxSide) * scale));
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.72);
}

function computedState() {
  if (interventionProfile(selectedInterventionType()).fm200) {
    return document.querySelector('[name="fmEtatFinal"]')?.value || "Non vérifié";
  }
  const missionStatus = document.querySelector("[data-mission-status]")?.value;
  if (missionStatus) return missionStatus;
  let finalState = "Conforme";
  document.querySelectorAll("[data-check]").forEach((select) => {
    const candidate = severityMap[select.value] || "Conforme";
    if ((stateRank[candidate] || 0) > (stateRank[finalState] || 0)) finalState = candidate;
  });
  return finalState;
}

function updateComputedState() {
  const target = document.querySelector("#computedStateText");
  if (target) target.textContent = computedState();
}

function submissionReceipts() {
  const key = `scr-terrain-receipts:${state.user?.id || ""}`;
  if (!state.submissionReceipts[key]) {
    try { state.submissionReceipts[key] = JSON.parse(sessionStorage.getItem(key) || "[]"); }
    catch { state.submissionReceipts[key] = []; }
    if (!Array.isArray(state.submissionReceipts[key])) state.submissionReceipts[key] = [];
  }
  return { key, rows: state.submissionReceipts[key] };
}

function recordSubmissionReceipt(item, result = null) {
  const { key, rows } = submissionReceipts();
  const report = result?.report;
  const receipt = { id: item.id, reference: report?.reportNumber || report?.id || item.id,
    equipment: item.assetCode || "Rapport de mission", pending: !report,
    status: report?.status || "En attente d'envoi", at: new Date().toISOString() };
  state.submissionReceipts[key] = [receipt, ...rows.filter((row) => row.id !== item.id)].slice(0, 10);
  try { sessionStorage.setItem(key, JSON.stringify(state.submissionReceipts[key])); } catch { /* The in-memory receipt remains visible. */ }
}

function submissionReceiptsHtml() {
  const { rows } = submissionReceipts();
  if (!rows.length) return "";
  return `<section class="submission-receipts" role="status" aria-live="polite"><h2>Derniers envois</h2>${rows.slice(0, 3).map((row) => `
    <div class="submission-receipt ${row.pending ? "pending" : "received"}">
      <strong>${row.pending ? "Enregistré sur ce téléphone — en attente d'envoi" : "Rapport reçu par SCR"}</strong>
      <span>${escapeHtml(row.equipment)} · ${escapeHtml(row.reference)}</span>
      <span>${row.pending ? "Pas encore reçu par la Direction. Ne recréez pas ce rapport." : row.status === "Valide" ? "Rapport déjà validé." : "En attente de validation. Vous pouvez poursuivre votre travail."}</span>
      <time>${escapeHtml(new Date(row.at).toLocaleString("fr-FR"))}</time>
    </div>`).join("")}</section>`;
}

async function submitControl(event) { return submitTerrainReport(event, false); }
async function submitMission(event) { return submitTerrainReport(event, true); }

async function submitTerrainReport(event, mission) {
  event.preventDefault();
  if (state.reportSending) return;
  if (!validateFm200Form(event.currentTarget)) return;
  const form = event.currentTarget;
  const message = document.querySelector(mission ? "#missionMessage" : "#controlMessage");
  const button = form.querySelector('[type="submit"]');
  const label = button?.textContent;
  state.reportSending = true;
  if (button) { button.disabled = true; button.textContent = "Envoi en cours…"; }
  try {
    const item = mission ? buildMissionSyncItem(form) : buildControlSyncItem(form);
    // Keep the server's idempotency key on retry after an uncertain response.
    form.dataset.submissionId ||= item.id;
    item.id = form.dataset.submissionId;
    (mission ? item.missionPayload : item.interventionPayload).clientSyncId = item.id;
    message.className = "message";
    message.textContent = "Enregistrement en cours…";
    let result = null;
    try {
      result = await syncQueueItem(item);
    } catch (error) {
      if (!isNetworkError(error)) throw error;
      await enqueueOfflineItem(item);
    }
    recordSubmissionReceipt(item, result);
    resetTerrainReportCapture();
    // A refresh failure must never turn an acknowledged submission into a retry.
    if (!mission) {
      state.asset = { ...state.asset, ...item.assetPatch, pendingSync: !result };
      state.assets = state.assets.map((asset) => asset.id === state.asset.id ? state.asset : asset);
      try { await updateCachedAsset(state.asset); } catch { /* Server/queue acknowledgement is authoritative. */ }
      if (result) { try { await openAsset(item.assetCode, false); } catch { /* Keep the receipt and locally updated asset. */ } }
    }
    try { await refreshQueueState(); } catch { /* Do not offer to resubmit a received report. */ }
    setTerrainView(mission ? "home" : "asset");
  } catch (error) {
    message.className = "message error";
    message.textContent = `Envoi non confirmé : ${error.message}. Votre saisie est conservée.`;
  } finally {
    state.reportSending = false;
    if (button) { button.disabled = false; button.textContent = label; }
  }
}

async function submitPickup(event) {
  event.preventDefault();
  const message = document.querySelector("#pickupMessage");
  if (!state.pickupClientSignature) {
    message.className = "message error";
    message.textContent = "Signature client obligatoire pour valider la décharge.";
    return;
  }
  if (!state.pickupTechnicianSignature) {
    message.className = "message error";
    message.textContent = "Signature technicien obligatoire pour valider la prise en charge.";
    return;
  }
  const item = buildPickupSyncItem(event.currentTarget);
  try {
    message.className = "message";
    message.textContent = navigator.onLine ? "Enregistrement de la décharge..." : "Hors connexion : décharge enregistrée localement...";
    const result = await syncQueueItem(item);
    state.pickupClientSignature = "";
    state.pickupTechnicianSignature = "";
    state.pickupPhotos = [];
    await refreshQueueState();
    setTerrainView("home");
    if (result?.printUrl) window.open(result.printUrl, "_blank", "noopener");
    window.alert("Décharge atelier enregistrée.\nLe bon de prise en charge est disponible pour impression/PDF.");
  } catch (error) {
    if (isNetworkError(error)) {
      await enqueueOfflineItem(item);
      state.pickupClientSignature = "";
      state.pickupTechnicianSignature = "";
      state.pickupPhotos = [];
      state.lastSyncMessage = "Décharge atelier enregistrée hors connexion. Elle sera synchronisée automatiquement.";
      setTerrainView("home");
      window.alert("Décharge enregistrée sur le téléphone.\nElle sera synchronisée quand Internet reviendra.");
      return;
    }
    message.className = "message error";
    message.textContent = error.message;
  }
}

function resetTerrainReportCapture() {
  state.photo = "";
  state.photos = [];
  state.clientSignature = "";
  state.technicianSignature = "";
  state.controlStartedAt = "";
}

function buildControlSyncItem(form) {
  const data = Object.fromEntries(new FormData(form));
  const profile = interventionProfile(data.interventionType);
  const checks = {};
  if (profile.showChecks !== false) {
    terrainCheckFields().forEach(([key]) => { if (data[key]) checks[key] = data[key]; });
  }
  const finalState = computedState();
  const photos = cleanTerrainPhotosForPayload();
  const primaryPhoto = photos[0]?.src || "";
  const afterPhoto = photos.find((photo) => photo.category === "after")?.src || primaryPhoto;
  const existingAssetPhotos = Array.isArray(state.asset.photos) ? state.asset.photos : [];
  const typeDetails = Object.fromEntries([...form.querySelectorAll("[data-intervention-detail]")]
    .map((input) => [input.name, String(input.value || "").trim()])
    .filter(([, value]) => value));
  const assetPatch = {
    ...state.asset,
    ...terrainEquipmentPatch(),
    state: finalState,
    deploymentStatus: finalState,
    latitude: state.gps?.latitude || state.asset.latitude || "",
    longitude: state.gps?.longitude || state.asset.longitude || "",
    gpsStatus: state.gps ? "Capturé terrain" : state.asset.gpsStatus || "",
    photoAfter: afterPhoto || state.asset.photoAfter || "",
    photos: [...existingAssetPhotos, ...photos.map((photo) => photo.src)].filter(Boolean).slice(-12)
  };
  if (profile.updatesMaintenance !== false) assetPatch.lastMaintenance = today();
  const interventionPayload = {
    assetId: state.asset.id,
    assetCode: state.asset.assetCode,
    clientSyncId: localId(),
    visitDate: today(),
    arrivalTime: timeFromIso(state.controlStartedAt || new Date().toISOString()),
    departureTime: timeFromIso(new Date().toISOString()),
    interventionType: data.interventionType,
    finalState,
    technician: state.user.name,
    notes: profile.fm200 ? [data.notes, data.fmConclusion, data.fmAnomalies].filter(Boolean).join('\n') : data.notes,
    recommendation: profile.fm200 ? data.fmRecommandations : data.recommendation,
    clientRep: data.clientRep,
    clientRole: data.clientRole,
    typeDetails,
    checks,
    photo: primaryPhoto,
    photos,
    signature: state.clientSignature,
    technicianSignature: state.technicianSignature
  };
  return {
    id: interventionPayload.clientSyncId,
    type: "control",
    assetCode: state.asset.assetCode,
    assetPatch,
    interventionPayload,
    createdAt: new Date().toISOString(),
    attempts: 0,
    status: "pending"
  };
}

function buildMissionSyncItem(form) {
  const data = Object.fromEntries(new FormData(form));
  const clientSyncId = localId();
  const profile = interventionProfile(data.interventionType);
  const checks = {};
  if (profile.showChecks !== false) {
    checkFields.forEach(([key]) => { checks[key] = data[key] || "Conforme"; });
  }
  const finalState = computedState();
  const photos = cleanTerrainPhotosForPayload();
  const primaryPhoto = photos[0]?.src || "";
  const significantPhoto = photos.find((photo) => significantPhotoCategories.has(photo.category))?.src || primaryPhoto;
  const typeDetails = Object.fromEntries([...form.querySelectorAll("[data-intervention-detail]")]
    .map((input) => [input.name, String(input.value || "").trim()])
    .filter(([, value]) => value));
  const nonConform = finalState !== "Conforme";
  const summary = buildMissionSummary(data.interventionType, typeDetails, data.notes);
  const payload = {
    clientSyncId,
    reportType: reportTypeFromInterventionType(data.interventionType),
    clientName: data.clientName,
    siteAddress: data.siteAddress,
    visitDate: data.visitDate || today(),
    arrivalTime: timeFromIso(state.controlStartedAt || new Date().toISOString()),
    departureTime: timeFromIso(new Date().toISOString()),
    interventionStatus: "terminee",
    summary,
    anomalies: profile.fm200 ? data.fmAnomalies || (nonConform ? `État final : ${finalState}.` : '') : nonConform ? `État final : ${finalState}.` : "",
    recommendations: profile.fm200 ? data.fmRecommandations : data.recommendation && data.recommendation !== "Aucune" ? data.recommendation : "",
    typeDetails: {
      ...typeDetails,
      clientSyncId,
      source: "SCR Terrain",
      interventionType: data.interventionType,
      finalState,
      technician: state.user.name,
      technicianSignature: state.technicianSignature,
      clientRepresentative: data.clientRep,
      clientRole: data.clientRole
    },
    sectionFiles: {
      summary: primaryPhoto && !nonConform ? [{ name: "Photo mission terrain", type: "image/jpeg", dataUrl: primaryPhoto }] : [],
      anomalies: significantPhoto && nonConform ? [{ name: "Photo constat terrain", type: "image/jpeg", dataUrl: significantPhoto }] : [],
      recommendations: []
    },
    equipmentItems: [],
    photos,
    signature: state.clientSignature
  };
  if (Object.keys(checks).length) {
    payload.equipmentItems.push({
      reference: "Mission sans QR",
      category: data.interventionType,
      status: nonConform ? "anomalie" : "conforme",
      action: payload.recommendations ? "correctif" : "aucune",
      notes: data.notes,
      checklist: checks,
      photo: significantPhoto || ""
    });
  }
  return {
    id: clientSyncId,
    type: "mission-report",
    missionPayload: payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
    status: "pending"
  };
}

function reportTypeFromInterventionType(type) {
  return ({
    "Maintenance système FM-200": "maintenance",
    "Contrôle périodique": "maintenance",
    "Maintenance préventive": "maintenance",
    "Maintenance corrective": "correctif",
    "Déploiement": "deploiement",
    "Livraison / remise client": "livraison",
    "Visite chantier": "visite_chantier",
    "Recharge": "maintenance",
    "Mise en service": "installation",
    "Réforme": "correctif"
  })[type] || "audit";
}

function missionDetailLabel(key) {
  const check = /^fmCheck(\d+)_(\d+)$/.exec(key);
  if (check) return `${fm200Sections[Number(check[1])]?.[0] || 'FM-200'} - ${fm200Sections[Number(check[1])]?.[1]?.[Number(check[2])] || key}`;
  const bottle = /^fmB(\d+)(\w+)$/.exec(key);
  if (bottle) return `Bouteille ${bottle[1]} - ${bottle[2]}`;
  if (key === 'fmEtatFinal') return 'Résultat global FM-200';
  for (const profile of Object.values(interventionProfiles)) {
    const field = (profile.fields || []).find(([name]) => name === key);
    if (field) return field[1];
  }
  return key.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase());
}

function buildMissionSummary(type, details, notes) {
  const detailText = Object.entries(details || {})
    .map(([key, value]) => `${missionDetailLabel(key)} : ${value}`)
    .join(". ");
  return [
    `${type || "Mission terrain"} réalisé depuis SCR Terrain.`,
    detailText,
    String(notes || "").trim()
  ].filter(Boolean).join(" ");
}

function buildPickupSyncItem(form) {
  const data = Object.fromEntries(new FormData(form));
  const payload = {
    clientName: data.clientName,
    siteAddress: data.siteAddress,
    pickupDate: data.pickupDate,
    pickupTime: data.pickupTime,
    technicianName: state.user?.name || state.user?.email || "",
    clientRepresentative: data.clientRepresentative,
    clientRole: data.clientRole,
    reason: data.reason,
    apparentState: data.apparentState,
    observations: data.observations,
    itemsText: data.itemsText,
    photos: state.pickupPhotos,
    clientSignature: state.pickupClientSignature,
    technicianSignature: state.pickupTechnicianSignature
  };
  return {
    id: localId(),
    type: "workshop-pickup",
    pickupPayload: payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
    status: "pending"
  };
}

async function syncQueueItem(item) {
  if (item.type === "mission-report") {
    const created = await api("/api/reports", {
      method: "POST",
      body: JSON.stringify(item.missionPayload)
    });
    const reportId = created?.report?.id;
    if (!reportId) throw new Error("Le serveur n'a pas confirmé le rapport");
    if (!["Soumis validation", "Valide"].includes(created.report.status)) {
      const submitted = await api(`/api/reports/${encodeURIComponent(reportId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "Soumis validation" })
      });
      created.report = submitted.report;
    }
    if (!["Soumis validation", "Valide"].includes(created.report?.status)) throw new Error("Soumission non confirmée par le serveur");
    return created;
  }
  if (item.type === "workshop-pickup") {
    return api("/api/workshop-pickups", {
      method: "POST",
      body: JSON.stringify(item.pickupPayload)
    });
  }
  if (item.type === "asset-update") {
    await api(`/api/equipment-assets/${encodeURIComponent(item.assetCode)}`, {
      method: "PATCH",
      body: JSON.stringify(item.assetPatch)
    });
    return;
  }
  await api(`/api/equipment-assets/${encodeURIComponent(item.assetCode)}`, {
    method: "PATCH",
    body: JSON.stringify(item.assetPatch)
  });
  const result = await api("/api/scr-qr/interventions", {
    method: "POST",
    body: JSON.stringify(item.interventionPayload)
  });
  if (!result?.report?.id || !["Soumis validation", "Valide"].includes(result.report.status)) throw new Error("Soumission non confirmée par le serveur");
  return result;
}

async function enqueueOfflineItem(item) {
  const queued = {
    ...item,
    id: item.id || localId(),
    attempts: item.attempts || 0,
    status: "pending",
    createdAt: item.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  await queuePut(queued);
  await refreshQueueState();
  return queued;
}

async function syncPendingQueue() {
  if (state.syncBusy || !navigator.onLine) return;
  await refreshQueueState();
  if (!state.syncQueue.length) {
    state.lastSyncMessage = "";
    if (state.user) render();
    return;
  }
  state.syncBusy = true;
  state.lastSyncMessage = `Synchronisation de ${state.syncQueue.length} opération(s)...`;
  if (state.user) render();
  const queue = [...state.syncQueue].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  for (const item of queue) {
    try {
      const result = await syncQueueItem(item);
      if (["control", "mission-report"].includes(item.type)) recordSubmissionReceipt(item, result);
      await queueDelete(item.id);
    } catch (error) {
      if (isNetworkError(error)) break;
      await queuePut({
        ...item,
        attempts: Number(item.attempts || 0) + 1,
        status: "error",
        lastError: error.message,
        updatedAt: new Date().toISOString()
      });
    }
  }
  await refreshQueueState();
  state.syncBusy = false;
  state.lastSyncMessage = state.syncQueue.length
    ? `${state.syncQueue.length} opération(s) restent en attente.`
    : "Synchronisation terminée.";
  if (state.user) render();
}

async function startScanner() {
  const scanner = document.querySelector("#scanner");
  const video = document.querySelector("#scannerVideo");
  const message = document.querySelector("#homeMessage");
  const scannerMessage = document.querySelector("#scannerMessage");
  state.scannerManualMode = false;
  scanner?.classList.remove("manual-mode");
  scanner?.classList.add("open");
  if (!window.history.state?.scannerOpen) {
    window.history.pushState({ terrainApp: true, terrainView: state.view, scannerOpen: true }, "", window.location.href);
  }
  const showManualScanner = (text) => {
    state.scannerManualMode = true;
    scanner?.classList.add("manual-mode");
    if (scannerMessage) scannerMessage.textContent = text;
    window.setTimeout(() => document.querySelector("#scannerManualCode")?.focus(), 80);
  };
  if (!window.isSecureContext) {
    const text = "La caméra exige HTTPS. Ouvrez https://app.scrtogo.com/terrain/ sur le téléphone.";
    showManualScanner(text);
    if (message) {
      message.className = "message error";
      message.textContent = text;
    }
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    const text = "Caméra non disponible sur ce navigateur. Sur iPhone, ouvrez SCR Terrain avec Safari en HTTPS, ou saisissez le code équipement ci-dessous.";
    showManualScanner(text);
    if (message) {
      message.className = "message error";
      message.textContent = text;
    }
    return;
  }
  const canUseBarcodeDetector = "BarcodeDetector" in window;
  const canUseJsQr = typeof window.jsQR === "function";
  if (!canUseBarcodeDetector && !canUseJsQr) {
    const text = "Lecteur QR non disponible. Saisissez le code équipement ci-dessous.";
    showManualScanner(text);
    if (message) {
      message.className = "message error";
      message.textContent = text;
    }
    return;
  }
  try {
    if (scannerMessage) scannerMessage.textContent = "Ouverture de la caméra. Autorisez l’accès si l’iPhone le demande.";
    state.scannerStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    });
    video.setAttribute("playsinline", "true");
    video.setAttribute("muted", "true");
    video.srcObject = state.scannerStream;
    await video.play();
    if (scannerMessage) {
      scannerMessage.textContent = canUseBarcodeDetector
        ? "Caméra ouverte. Cadrez le QR code de l’équipement."
        : "Caméra ouverte sur iPhone. Approchez le QR code et gardez-le dans le cadre.";
    }
    if (canUseBarcodeDetector) {
      const detector = new BarcodeDetector({ formats: ["qr_code"] });
      state.scannerTimer = window.setInterval(async () => {
        const codes = await detector.detect(video).catch(() => []);
        const value = codes[0]?.rawValue;
        if (value) {
          stopScanner();
          await openAsset(value);
        }
      }, 650);
      return;
    }
    state.scannerTimer = window.setInterval(async () => {
      const value = scanQrFromVideo(video);
      if (value) {
        stopScanner();
        await openAsset(value);
      }
    }, 320);
  } catch (error) {
    stopScanner({ keepOpen: true });
    state.scannerManualMode = true;
    scanner?.classList.add("manual-mode");
    const permissionMessage = error?.name === "NotAllowedError"
      ? "Accès caméra refusé. Sur iPhone, autorisez la caméra pour app.scrtogo.com dans Safari, puis réessayez."
      : "Impossible d’ouvrir la caméra. Saisissez le code manuellement.";
    if (message) {
      message.className = "message error";
      message.textContent = permissionMessage;
    }
    if (scannerMessage) scannerMessage.textContent = permissionMessage;
    window.setTimeout(() => document.querySelector("#scannerManualCode")?.focus(), 80);
  }
}

function scanQrFromVideo(video) {
  if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight || typeof window.jsQR !== "function") {
    return "";
  }
  const maxScanWidth = 900;
  const scale = Math.min(1, maxScanWidth / video.videoWidth);
  const width = Math.max(1, Math.floor(video.videoWidth * scale));
  const height = Math.max(1, Math.floor(video.videoHeight * scale));
  state.scannerCanvas = state.scannerCanvas || document.createElement("canvas");
  const canvas = state.scannerCanvas;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return "";
  context.drawImage(video, 0, 0, width, height);
  const imageData = context.getImageData(0, 0, width, height);
  const result = window.jsQR(imageData.data, width, height, { inversionAttempts: "attemptBoth" });
  return result?.data || "";
}

async function openManualScanCode() {
  const input = document.querySelector("#scannerManualCode");
  const scannerMessage = document.querySelector("#scannerMessage");
  try {
    await openAsset(input?.value || "");
    stopScanner();
  } catch (error) {
    if (scannerMessage) scannerMessage.textContent = error.message;
  }
}

function stopScanner(options = {}) {
  if (state.scannerTimer) window.clearInterval(state.scannerTimer);
  state.scannerTimer = null;
  state.scannerStream?.getTracks().forEach((track) => track.stop());
  state.scannerStream = null;
  if (!options.keepOpen) {
    state.scannerManualMode = false;
    document.querySelector("#scanner")?.classList.remove("open", "manual-mode");
  }
}

function closeScannerWithHistory() {
  stopScanner();
  if (window.history.state?.scannerOpen && state.user) {
    window.history.replaceState({ terrainApp: true, terrainView: state.view }, "", window.location.href);
  }
}

function addDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

if ("serviceWorker" in navigator) {
  let refreshingServiceWorker = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshingServiceWorker) return;
    refreshingServiceWorker = true;
    window.location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/terrain/sw.js?v=20261013-receipts")
      .then((registration) => {
        registration.update().catch(() => {});
        if (registration.waiting) registration.waiting.postMessage({ type: "SKIP_WAITING" });
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              worker.postMessage({ type: "SKIP_WAITING" });
            }
          });
        });
      })
      .catch(() => {});
  });
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  state.installPrompt = event;
  if (state.user && state.view === "home") render();
});

window.addEventListener("appinstalled", () => {
  state.installed = true;
  state.installPrompt = null;
  if (state.user && state.view === "home") render();
});

window.addEventListener("popstate", (event) => {
  const scannerOpen = document.querySelector("#scanner")?.classList.contains("open");
  if (scannerOpen) {
    stopScanner();
    return;
  }
  if (!state.user) return;
  const nextView = event.state?.terrainApp ? event.state.terrainView : "home";
  state.view = ["home", "asset", "control", "history", "pickup"].includes(nextView) ? nextView : "home";
  if (["asset", "control", "history"].includes(state.view) && !state.asset) state.view = "home";
  render();
});

init();
