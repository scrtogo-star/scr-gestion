const severityLevels = [
  {
    score: 0,
    label: "Conforme",
    color: "#17864d",
    description: "Aucun ecart detecte. Equipement operationnel.",
    actions: ["Conserver l'equipement en service.", "Programmer la prochaine verification selon l'echeance."]
  },
  {
    score: 1,
    label: "A corriger",
    color: "#e07918",
    description: "Ecart mineur n'affectant pas immediatement la securite.",
    actions: ["Corriger lors du prochain passage.", "Tracer l'observation dans l'historique."]
  },
  {
    score: 2,
    label: "Maintenance requise",
    color: "#2563eb",
    description: "Ecart important necessitant une intervention planifiee.",
    actions: ["Creer une action de maintenance.", "Informer le responsable de site.", "Prevoir les pieces ou consommables necessaires."]
  },
  {
    score: 3,
    label: "Hors service",
    color: "#c00000",
    description: "Ecart critique rendant l'extincteur non operationnel ou dangereux.",
    actions: ["Retirer l'equipement du service.", "Proposer une remise en conformite urgente.", "Prevoir un extincteur de remplacement si necessaire."]
  },
  {
    score: 4,
    label: "A remplacer",
    color: "#202326",
    description: "Equipement definitivement non conforme ou en fin de vie.",
    actions: ["Creer une recommandation de remplacement.", "Generer une opportunite de devis.", "Archiver l'ancien equipement apres restitution ou destruction."]
  }
];

const controlPoints = [
  { key: "pressure", label: "Pression", defaultScore: 0 },
  { key: "hose", label: "Flexible", defaultScore: 1 },
  { key: "pin", label: "Goupille / scelle", defaultScore: 3 },
  { key: "body", label: "Corps / cuve", defaultScore: 0 },
  { key: "signage", label: "Signalisation", defaultScore: 0 },
  { key: "qr", label: "Etiquette QR Code", defaultScore: 0 },
  { key: "maintenance", label: "Date maintenance", defaultScore: 0 },
  { key: "access", label: "Accessibilite", defaultScore: 0 }
];

const assets = [
  {
    id: "SCR-EXT-0001",
    client: "Clinique Saint-Laurent",
    site: "Bloc urgence - Couloir nord",
    type: "Extincteur poudre ABC",
    capacity: "6 kg",
    brand: "Desautel",
    lastVisit: "2026-01-12",
    history: "Recharge 2025, controle semestriel 2026"
  },
  {
    id: "SCR-EXT-0002",
    client: "AGL Togo",
    site: "Magasin logistique",
    type: "Extincteur CO2",
    capacity: "5 kg",
    brand: "Sicli",
    lastVisit: "2026-03-04",
    history: "Controle pression OK, support remplace"
  },
  {
    id: "SCR-EXT-0003",
    client: "PIA",
    site: "Local electrique",
    type: "Extincteur CO2",
    capacity: "2 kg",
    brand: "Eurofeu",
    lastVisit: "2025-12-18",
    history: "Observation: signalisation a renforcer"
  }
];

const state = {
  selectedAsset: assets[0],
  checks: Object.fromEntries(controlPoints.map((point) => [point.key, point.defaultScore]))
};

const els = {
  assetSearch: document.querySelector("#assetSearch"),
  loadAssetBtn: document.querySelector("#loadAssetBtn"),
  quickList: document.querySelector("#quickList"),
  assetSummary: document.querySelector("#assetSummary"),
  severityList: document.querySelector("#severityList"),
  checksGrid: document.querySelector("#checksGrid"),
  finalState: document.querySelector("#finalState"),
  finalDescription: document.querySelector("#finalDescription"),
  finalScore: document.querySelector("#finalScore"),
  resultPanel: document.querySelector("#resultPanel"),
  actionList: document.querySelector("#actionList"),
  qrCanvas: document.querySelector("#qrCanvas"),
  qrLabel: document.querySelector("#qrLabel"),
  resetBtn: document.querySelector("#resetBtn"),
  printBtn: document.querySelector("#printBtn")
};

function render() {
  renderQuickList();
  renderAsset();
  renderSeverity();
  renderChecks();
  renderResult();
  drawQrLikeCode(state.selectedAsset.id);
}

function renderQuickList() {
  els.quickList.innerHTML = assets
    .map((asset) => `<button type="button" data-asset-id="${asset.id}">${asset.id}</button>`)
    .join("");
}

function renderAsset() {
  const asset = state.selectedAsset;
  els.assetSearch.value = asset.id;
  els.qrLabel.textContent = asset.id;
  els.assetSummary.innerHTML = [
    ["Client", asset.client],
    ["Site", asset.site],
    ["Type", asset.type],
    ["Capacite", asset.capacity],
    ["Marque", asset.brand],
    ["Derniere visite", asset.lastVisit],
    ["Historique", asset.history],
    ["Identifiant QR", asset.id]
  ].map(([label, value]) => `
    <div class="info-tile">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
    </div>
  `).join("");
}

function renderSeverity() {
  els.severityList.innerHTML = severityLevels.map((level) => `
    <div class="severity-row">
      <span class="level-dot" style="background:${level.color}">${level.score}</span>
      <div>
        <strong>${escapeHtml(level.label)}</strong>
        <small>${escapeHtml(level.description)}</small>
      </div>
    </div>
  `).join("");
}

function renderChecks() {
  els.checksGrid.innerHTML = controlPoints.map((point) => `
    <div class="check-card">
      <strong>${escapeHtml(point.label)}</strong>
      <select data-check="${point.key}">
        ${severityLevels.map((level) => `
          <option value="${level.score}" ${state.checks[point.key] === level.score ? "selected" : ""}>
            ${level.score} - ${escapeHtml(level.label)}
          </option>
        `).join("")}
      </select>
    </div>
  `).join("");
}

function renderResult() {
  const finalScore = Math.max(...Object.values(state.checks).map(Number));
  const level = severityLevels.find((item) => item.score === finalScore) || severityLevels[0];
  els.finalState.textContent = level.label;
  els.finalDescription.textContent = level.description;
  els.finalScore.textContent = String(level.score);
  els.resultPanel.style.borderLeftColor = level.color;
  els.finalState.style.color = level.color;
  els.actionList.innerHTML = level.actions.map((action) => `
    <div class="action-item" style="border-left-color:${level.color}">
      ${escapeHtml(action)}
    </div>
  `).join("");
}

function loadAssetById(id) {
  const normalized = id.trim().toUpperCase();
  const asset = assets.find((item) => item.id === normalized);
  if (asset) {
    state.selectedAsset = asset;
  } else {
    state.selectedAsset = {
      id: normalized || nextAssetId(),
      client: "Nouveau client a renseigner",
      site: "Site a renseigner",
      type: "Extincteur",
      capacity: "A renseigner",
      brand: "A renseigner",
      lastVisit: "Aucune",
      history: "Nouvel equipement cree depuis SCR-QR"
    };
    assets.push(state.selectedAsset);
  }
  render();
}

function resetChecks() {
  state.checks = Object.fromEntries(controlPoints.map((point) => [point.key, 0]));
  renderChecks();
  renderResult();
}

function nextAssetId() {
  const nextNumber = assets.length + 1;
  return `SCR-EXT-${String(nextNumber).padStart(4, "0")}`;
}

function drawQrLikeCode(value) {
  const canvas = els.qrCanvas;
  const ctx = canvas.getContext("2d");
  const size = canvas.width;
  const cells = 21;
  const cell = Math.floor(size / cells);
  const offset = Math.floor((size - cells * cell) / 2);
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#202326";
  drawFinder(ctx, offset, offset, cell);
  drawFinder(ctx, offset + cell * 14, offset, cell);
  drawFinder(ctx, offset, offset + cell * 14, cell);

  let seed = hashString(value);
  for (let y = 0; y < cells; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      if (isFinderArea(x, y)) continue;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      if ((seed & 3) === 0) {
        ctx.fillRect(offset + x * cell, offset + y * cell, cell, cell);
      }
    }
  }
}

function drawFinder(ctx, x, y, cell) {
  ctx.fillRect(x, y, cell * 7, cell * 7);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + cell, y + cell, cell * 5, cell * 5);
  ctx.fillStyle = "#202326";
  ctx.fillRect(x + cell * 2, y + cell * 2, cell * 3, cell * 3);
}

function isFinderArea(x, y) {
  return (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
}

function hashString(value) {
  return Array.from(value).reduce((hash, char) => {
    return ((hash << 5) - hash + char.charCodeAt(0)) >>> 0;
  }, 2166136261);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

els.loadAssetBtn.addEventListener("click", () => loadAssetById(els.assetSearch.value));
els.assetSearch.addEventListener("keydown", (event) => {
  if (event.key === "Enter") loadAssetById(els.assetSearch.value);
});
els.quickList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-asset-id]");
  if (button) loadAssetById(button.dataset.assetId);
});
els.checksGrid.addEventListener("change", (event) => {
  const select = event.target.closest("select[data-check]");
  if (!select) return;
  state.checks[select.dataset.check] = Number(select.value);
  renderResult();
});
els.resetBtn.addEventListener("click", resetChecks);
els.printBtn.addEventListener("click", () => window.print());

render();
