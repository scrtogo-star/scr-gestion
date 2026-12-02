const app = document.querySelector("#clientPortalApp");
const previewUserId = new URLSearchParams(window.location.search).get("previewUserId") || "";

function portalUrl(value) {
  if (!previewUserId) return value;
  const url = new URL(value, window.location.origin);
  if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/")) return value;
  url.searchParams.set("previewUserId", previewUserId);
  return url.pathname + url.search;
}
const state = {
  user: null,
  data: null,
  view: ["dashboard", "sites", "equipment", "interventions", "reports", "requests", "documents", "settings"].includes(new URLSearchParams(window.location.search).get("view")) ? new URLSearchParams(window.location.search).get("view") : "dashboard",
  requestReceipt: null,
  requestSending: false,
  selectedEquipmentId: "",
  reportFilters: { search: "", site: "", from: "", to: "" },
  equipmentFilters: { search: "", site: "", zone: "", family: "", type: "", status: "", page: 1 },
  selectedClientId: new URLSearchParams(window.location.search).get("clientId") || ""
};

const navItems = [
  ["dashboard", "Tableau de bord"],
  ["sites", "Mes sites"],
  ["equipment", "Mes équipements"],
  ["interventions", "Interventions"],
  ["reports", "Rapports"],
  ["requests", "Demandes"],
  ["documents", "Documents"],
  ["settings", "Paramètres"]
];

async function api(url, options = {}) {
  if (previewUserId && (options.method || "GET") !== "GET") throw new Error("Aperçu en lecture seule. Connectez-vous à SCR Gestion pour effectuer une action.");
  const response = await fetch(portalUrl(url), {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const error = new Error(data.error || "Erreur serveur");
    error.data = data;
    throw error;
  }
  return data;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;" }[char]));
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatFileSize(value) {
  const size = Number(value || 0);
  if (size > 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} Mo`;
  if (size > 1024) return `${Math.round(size / 1024)} Ko`;
  return `${size} o`;
}

function badge(label, tone = "") {
  return `<span class="badge ${tone}">${escapeHtml(label)}</span>`;
}

async function init() {
  try {
    const session = await api("/api/session");
    state.user = session.user;
    if (!state.user) {
      renderLogin();
      return;
    }
    await loadPortal();
  } catch (error) {
    renderLogin(error.message);
  }
}

function renderLogin(error = "") {
  app.innerHTML = `
    <section class="login-screen">
      <form class="login-card" id="loginForm">
        <div class="portal-logo-lockup" aria-label="SCR Sécurité Incendie">
          <img class="scr-official-logo" src="/assets/1.scr-logo-officiel.webp" alt="SCR Sécurité Incendie">
        </div>
        <h1>Portail client SCR</h1>
        <p class="muted">Accédez à vos sites, équipements, interventions, rapports et documents publiés.</p>
        <label>Adresse e-mail<input name="email" type="email" required autocomplete="email"></label>
        <label>Mot de passe<input name="password" type="password" required autocomplete="current-password"></label>
        <label id="portalMfaField" hidden>Code de double authentification<input name="mfaCode" type="text" inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" maxlength="6" disabled></label>
        <button type="submit">Se connecter</button>
        <p class="error" role="alert">${escapeHtml(error)}</p>
      </form>
    </section>
  `;
  document.querySelector("#loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    const message = form.querySelector('[role="alert"]');
    const requestMfa = (text) => {
      form.querySelector('#portalMfaField').hidden = false;
      form.elements.mfaCode.disabled = false;
      form.elements.mfaCode.required = true;
      form.elements.mfaCode.value = "";
      message.textContent = text;
      form.elements.mfaCode.focus();
    };
    const payload = Object.fromEntries(new FormData(form));
    try {
      const result = await api("/api/login", { method: "POST", body: JSON.stringify(payload) });
      if (result.mfaRequired) {
        requestMfa(result.message || "Saisissez le code de votre application d'authentification.");
        return;
      }
      if (!result.user) throw new Error("Connexion non confirmée. Veuillez réessayer.");
      state.user = result.user;
      form.elements.password.value = "";
      form.elements.mfaCode.value = "";
      await loadPortal();
    } catch (loginError) {
      if (loginError.data?.mfaRequired) requestMfa(loginError.message);
      else message.textContent = loginError.message;
    } finally {
      button.disabled = false;
    }
  });
}

async function loadPortal() {
  if (state.user?.passwordChangeRequired) {
    app.innerHTML = `<section class="login-screen"><section class="login-card"><h1>Sécuriser votre compte</h1><p>Choisissez votre mot de passe personnel pour continuer.</p>${passwordForm()}<button type="button" class="secondary" id="passwordLogout">Déconnexion</button></section></section>`;
    bindPasswordForm();
    document.querySelector("#passwordLogout").onclick = async () => {
      await api("/api/logout", { method: "POST" });
      state.user = null;
      renderLogin();
    };
    return;
  }
  const query = state.selectedClientId ? `?clientId=${encodeURIComponent(state.selectedClientId)}` : "";
  state.data = await api(`/api/client-portal/bootstrap${query}`);
  state.selectedClientId = state.data.access.selectedClient.id;
  renderShell();
}

function renderShell() {
  const client = state.data.access.selectedClient;
  app.innerHTML = `
    <section class="portal-shell">
      <aside class="portal-sidebar" id="portalSidebar">
        <div class="portal-brand">
          <div class="portal-logo-lockup" aria-label="SCR Sécurité Incendie">
            <img class="scr-official-logo" src="/assets/1.scr-logo-officiel.webp" alt="SCR Sécurité Incendie">
          </div>
        </div>
        <nav class="portal-nav">
          <div class="portal-nav-title">Portail client</div>
          ${navItems.map(([id, label]) => `<button type="button" class="${state.view === id ? "active" : ""}" data-view="${id}"><img class="nav-icon" src="/assets/icons/reports/${({dashboard:'ChartNoAxesCombined',sites:'Building2',equipment:'FireExtinguisher',interventions:'Wrench',reports:'ClipboardCheck',requests:'CircleHelp',documents:'FileText',settings:'Signature'})[id] || 'FileText'}.svg" alt="">${escapeHtml(label)}</button>`).join("")}
        </nav>
        <div class="portal-help">
          <strong>Besoin d’assistance ?</strong>
          <p>Notre équipe SCR reste disponible pour vous accompagner.</p>
          <a class="button" href="tel:+22870288812">Nous contacter</a>
        </div>
      </aside>
      <section class="portal-main">
        <header class="portal-topbar">
          <button type="button" class="secondary portal-mobile-menu" id="portalMenu">Menu</button>
          <div>
            <p class="portal-eyebrow">Espace client SCR</p>
            <h1>${escapeHtml(client.name)}</h1>
            <p class="portal-account">${state.data.access.previewReadOnly ? "Vue client · Lecture seule · " : state.data.access.isInternalPreview ? "Aperçu interne SCR · " : ""}${escapeHtml(state.data.user?.email || state.user?.email || "")}</p>
          </div>
          <div class="portal-toolbar">
            ${clientSelectorHtml()}
            <button type="button" class="secondary" id="portalLogout">${previewUserId ? "Retour à SCR Gestion" : "Déconnexion"}</button>
          </div>
        </header>
        <section class="portal-content" id="portalView"></section>
      </section>
    </section>
  `;
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      state.view = button.dataset.view;
      state.selectedEquipmentId = "";
      document.querySelector("#portalSidebar").classList.remove("open");
      renderView();
    });
  });
  document.querySelector("#portalClientSelect")?.addEventListener("change", async (event) => {
    state.selectedEquipmentId = "";
    state.reportFilters = { search: "", site: "", from: "", to: "" };
    state.equipmentFilters = { search: "", site: "", zone: "", family: "", type: "", status: "", page: 1 };
    state.selectedClientId = event.currentTarget.value;
    await loadPortal();
  });
  document.querySelector("#portalMenu")?.addEventListener("click", () => document.querySelector("#portalSidebar").classList.toggle("open"));
  document.querySelector("#portalLogout").addEventListener("click", async () => {
    if (previewUserId) { window.location.href = "/"; return; }
    await api("/api/logout", { method: "POST" });
    state.user = null;
    state.data = null;
    window.location.href = "/";
  });
  renderView();
}

function clientSelectorHtml() {
  const clients = state.data.access.clients || [];
  if (clients.length <= 1) return "";
  return `
    <select id="portalClientSelect" aria-label="Choisir un client">
      ${clients.map((client) => `<option value="${escapeHtml(client.id)}" ${client.id === state.selectedClientId ? "selected" : ""}>${escapeHtml(client.name)}</option>`).join("")}
    </select>
  `;
}

function roleLabel(value) {
  return {
    client_admin: "Administrateur client",
    client_qhse: "Responsable QHSE",
    client_site_manager: "Responsable de site",
    client_accounting: "Comptabilité",
    client_readonly: "Lecture seule"
  }[value] || "Accès client";
}

function renderView() {
  document.querySelectorAll("[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === state.view));
  const target = document.querySelector("#portalView");
  if (state.view === "sites") target.innerHTML = renderSites();
  else if (state.view === "equipment") target.innerHTML = state.selectedEquipmentId ? renderEquipmentDetail() : renderEquipment();
  else if (state.view === "interventions") target.innerHTML = renderInterventions();
  else if (state.view === "reports") target.innerHTML = renderReports();
  else if (state.view === "requests") target.innerHTML = renderRequests();
  else if (state.view === "documents") target.innerHTML = renderDocuments();
  else if (state.view === "settings") target.innerHTML = renderSettings();
  else target.innerHTML = renderDashboard();
  bindView();
}

function renderDashboard() {
  const data = state.data;
  const dashboard = data.dashboard;
  return `
    <div class="portal-page-title"><h2>Tableau de bord</h2><button class="secondary" data-jump="requests">Nouvelle demande</button></div>
    <section class="kpi-grid">
      ${kpi("Sites", dashboard.sites, "Sites de votre périmètre", "", "sites", "Building2")}
      ${kpi("Équipements suivis", dashboard.equipment, "Parc enregistré", "", "equipment", "FireExtinguisher")}
      ${kpi("Conformes", data.equipment.filter(a => equipmentStatus(a) === "Conforme").length, "État enregistré", "ok", "Conforme", "ShieldCheck")}
      ${kpi("Non conformes", data.equipment.filter(a => equipmentStatus(a) === "Non conforme").length, "État enregistré", "warn", "Non conforme", "TriangleAlert")}
      ${kpi("À surveiller", data.equipment.filter(a => equipmentStatus(a) === "À surveiller").length, "État enregistré", "warn", "À surveiller", "ClipboardCheck")}
    </section>
    <div class="portal-toolbar attention-toolbar">
      <button class="secondary" data-equipment-focus="due">Maintenances échues ou sous 30 jours : ${data.equipment.filter(maintenanceDue).length}</button>
      <button class="secondary" data-equipment-focus="Non renseigné">État non renseigné : ${data.equipment.filter(a => equipmentStatus(a) === "Non renseigné").length}</button>
      <button class="secondary" data-equipment-focus="Non retrouvé">Non retrouvés : ${data.equipment.filter(a => equipmentStatus(a) === "Non retrouvé").length}</button>
      <button class="secondary" id="openAnomalyReports">Anomalies ouvertes dans les rapports publiés : ${Number(dashboard.openAnomalies || 0)}</button>
    </div>
    <section class="portal-panel dashboard-reports">
        <div class="portal-panel-head"><h3>Rapports publiés</h3><button class="secondary" data-jump="reports">Voir tous</button></div>
        <div class="list">${data.reports.slice(0, 5).map(reportRow).join("") || emptyRow("Aucun rapport publié pour le moment.")}</div>
    </section>
    ${renderParkCharts()}
    <section class="portal-grid">
      <article class="portal-panel">
        <div class="portal-panel-head"><h3>Mes sites</h3><button class="secondary" data-jump="sites">Voir tous</button></div>
        <div class="site-grid">${data.sites.slice(0, 4).map(siteCard).join("") || emptyRow("Aucun site rattaché.")}</div>
      </article>
      <article class="portal-panel">
        <div class="portal-panel-head"><h3>Interventions récentes</h3><button class="secondary" data-jump="interventions">Voir toutes</button></div>
        <div class="list">${data.interventions.slice(0, 5).map(interventionRow).join("") || emptyRow("Aucune intervention planifiée.")}</div>
      </article>
    </section>
  `;
}

function parkDonut(segments, total, label) {
  let offset = 0;
  const stops = segments.filter(segment => segment.count > 0).map(segment => {
    const start = offset;
    offset += segment.count / total * 100;
    return `${segment.color} ${start}% ${offset}%`;
  });
  return `<div class="park-donut" role="img" aria-label="${escapeHtml(label)} : ${total} équipements. Détail dans la légende." style="background:${stops.length ? `conic-gradient(${stops.join(",")})` : "#e9ecef"}"><div class="donut-center"><strong>${total}</strong><span>équipements</span></div></div>`;
}

function renderParkCharts() {
  const assets = state.data.equipment;
  const statuses = new Map();
  const sites = new Map(state.data.sites.map(site => [site.id, { name: site.name, total: 0, nonconform: 0 }]));
  assets.forEach(asset => {
    const status = equipmentStatus(asset);
    statuses.set(status, (statuses.get(status) || 0) + 1);
    const key = equipmentSite(asset);
    if (!sites.has(key)) sites.set(key, { name: asset.linkedSiteName || asset.siteAddress || "Site non renseigné", total: 0, nonconform: 0 });
    sites.get(key).total++;
    if (status === "Non conforme") sites.get(key).nonconform++;
  });
  const color = status => ({ Conforme: "#27835e", "Non conforme": "#C8102E", "À surveiller": "#b67b19" })[status] || "#8793a1";
  const statusRows = [...statuses].sort((a, b) => b[1] - a[1]);
  const palette = ['#477ea0', '#27835e', '#b67b19', '#8266a4', '#65717e', '#32988e'];
  const siteRows = [...sites].sort((a, b) => b[1].total - a[1].total);
  return `<section class="park-charts" aria-label="Analyse du parc">
    <section class="park-chart" aria-labelledby="parkStateTitle">
      <h3 id="parkStateTitle">État du parc</h3>
      <p class="muted">${assets.length} équipement(s) · Tous les sites autorisés · États enregistrés</p>
      <div class="donut-layout">${parkDonut(statusRows.map(([status, count]) => ({count, color: color(status)})), assets.length, 'État du parc')}
      <div class="chart-rows">${statusRows.map(([status, count]) => `<button type="button" class="chart-row" data-equipment-focus="${escapeHtml(status)}" aria-label="${escapeHtml(status)} : ${count} équipements">
        <span class="chart-label"><i class="chart-swatch" style="background:${color(status)}" aria-hidden="true"></i>${escapeHtml(status)}</span><span class="chart-value">${count} · ${Math.round(count / assets.length * 100)} %</span>
      </button>`).join("") || '<p class="muted">Aucun équipement enregistré.</p>'}</div></div>
    </section>
    <section class="park-chart" aria-labelledby="parkSiteTitle">
      <h3 id="parkSiteTitle">Répartition par site</h3>
      <p class="muted">Part de chaque site dans le parc autorisé</p>
      <div class="donut-layout">${parkDonut(siteRows.map(([, site], i) => ({count: site.total, color: palette[i % palette.length]})), assets.length, 'Répartition par site')}
      <div class="chart-rows">${siteRows.map(([id, site], i) => `<button type="button" class="chart-row" data-site-equipment="${escapeHtml(id)}" aria-label="${escapeHtml(site.name)} : ${site.total} équipements, dont ${site.nonconform} non conformes">
        <span class="chart-label"><i class="chart-swatch" style="background:${palette[i % palette.length]}" aria-hidden="true"></i>${escapeHtml(site.name)}</span><span class="chart-value">${site.total} · ${site.nonconform} non conforme(s)</span>
      </button>`).join("") || '<p class="muted">Aucun site enregistré.</p>'}</div></div>
    </section>
  </section>`;
}

function kpi(label, value, detail, tone = "", destination = "equipment", icon = "ClipboardCheck") {
  return `
    <button type="button" class="kpi-card secondary" data-equipment-focus="${escapeHtml(destination)}">
      <img class="kpi-svg" src="/assets/icons/reports/${icon}.svg" alt="">
      <small>${escapeHtml(label)}</small>
      <strong>${escapeHtml(value)}</strong>
      <span class="badge ${tone}">${escapeHtml(detail)}</span>
    </button>
  `;
}

function renderSites() {
  return `
    <div class="portal-page-title"><h2>Mes sites</h2><p>Sites rattachés à votre entreprise.</p></div>
    <section class="site-grid">${state.data.sites.map(siteCard).join("") || emptyRow("Aucun site rattaché.")}</section>
  `;
}

function siteCard(site) {
  const count = state.data.equipment.filter((asset) => equipmentSite(asset) === site.id).length;
  return `
    <article class="site-card">
      <div class="site-card-body">
        <strong>${escapeHtml(site.name)}</strong>
        <span class="muted">${escapeHtml(site.address || "Adresse à compléter")}</span>
        <span>${count ? `${count} équipement(s)` : "Aucun équipement enregistré"}</span>
        ${badge(site.active ? "Actif" : "Archivé", site.active ? "ok" : "warn")}
        <button type="button" class="secondary" data-site-equipment="${escapeHtml(site.id)}">Voir les équipements</button>
      </div>
    </article>
  `;
}

function equipmentSite(asset) {
  if (asset.siteId) return asset.siteId;
  const site = state.data.sites.find(site => [site.name, site.address].filter(Boolean).includes(asset.siteAddress));
  return site?.id || asset.siteAddress || "__unspecified";
}

function equipmentType(asset) {
  return asset.equipmentType || asset.equipmentFamily || "Non renseigné";
}

function equipmentFamily(asset) {
  const label = String(asset.equipmentFamily || asset.equipmentType || "").trim();
  const key = searchKey(label);
  if (/extincteur|parc mobile|poudre|\babc\b|co[2₂]|\beau\b/.test(key)) return "Extincteurs";
  if (/\bria\b|robinet.*incendie/.test(key)) return "RIA";
  if (/hydrant|poteau|bouche.*incendie/.test(key)) return "Hydrants";
  if (/\bssi\b|detect|alarme/.test(key)) return "SSI / Détection incendie";
  if (/baes|eclairage/.test(key)) return "BAES / Éclairage de sécurité";
  return label || "Non renseignée";
}

function extinguisherType(asset) {
  const key = searchKey([asset.equipmentType, asset.category].filter(Boolean).join(" "));
  if (/eau/.test(key)) return /additif/.test(key) ? "Eau + additif" : "Eau";
  if (/co[2₂]/.test(key)) return "CO₂";
  if (/\babc\b/.test(key)) return "Poudre ABC";
  if (/\bbc\b/.test(key)) return "Poudre BC";
  if (/poudre/.test(key)) return "Poudre (classe non précisée)";
  if (/mousse/.test(key)) return "Mousse";
  const type = String(asset.equipmentType || "").trim();
  return !type || /^(extincteurs?|parc mobile.*)$/i.test(type) ? "Non renseigné" : type;
}

function searchKey(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function equipmentStatus(asset) {
  const value = String(asset.state || asset.status || "Non renseigné").trim();
  const key = searchKey(value);
  if (key === 'conforme') return 'Conforme';
  if (['anomalie', 'critique', 'non conforme', 'hors service', 'action corrective', 'maintenance requise', 'recharge requise', 'a remplacer'].includes(key)) return 'Non conforme';
  if (['surveillance', 'a surveiller'].includes(key)) return 'À surveiller';
  if (['manquant', 'non retrouve'].includes(key)) return 'Non retrouvé';
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function equipmentZone(asset) {
  return String(asset.zone || '').trim().replace(/^secteurs?\s+([ivx]+|\d+)$/i, (_, value) => `Secteur ${value.toUpperCase()}`) || 'Non renseignée';
}

function reportPeriod(report) {
  const value = String(report.typeDetails?.periode || '');
  const range = value.match(/^(\d{4}-\d{2}-\d{2})\s+-\s+(\d{4}-\d{2}-\d{2})$/);
  return range ? `Du ${formatDate(range[1])} au ${formatDate(range[2])}` : value || formatDate(report.visitDate);
}

function equipmentMatches(asset) {
  const f = state.equipmentFilters;
  return (!f.site || equipmentSite(asset) === f.site)
    && (!f.due || maintenanceDue(asset))
    && (!f.zone || equipmentZone(asset) === f.zone)
    && (!f.family || equipmentFamily(asset) === f.family)
    && (f.family !== "Extincteurs" || !f.type || extinguisherType(asset) === f.type)
    && (!f.status || equipmentStatus(asset) === f.status)
    && searchKey([asset.assetCode, asset.qrCode, asset.location, asset.zone, asset.linkedSiteName, asset.siteAddress, equipmentFamily(asset), equipmentType(asset), asset.category, asset.capacity].join(" ")).includes(searchKey(f.search));
}

function equipmentResults() {
  const rows = state.data.equipment.filter(equipmentMatches);
  const pages = Math.max(1, Math.ceil(rows.length / 25));
  state.equipmentFilters.page = Math.min(pages, Math.max(1, state.equipmentFilters.page));
  const page = state.equipmentFilters.page;
  return `<div class="portal-toolbar equipment-pagination"><span role="status">${rows.length} équipement(s) · Page ${page} / ${pages}</span>
    <div><button type="button" class="secondary" data-equipment-page="${page - 1}" ${page === 1 ? "disabled" : ""} aria-label="Page précédente">Précédent</button>
    <button type="button" class="secondary" data-equipment-page="${page + 1}" ${page === pages ? "disabled" : ""} aria-label="Page suivante">Suivant</button></div></div>
    <div class="table-wrap"><table><thead><tr><th>Identification</th><th>Type / Capacité</th><th>Site</th><th>Zone / Secteur</th><th>Localisation</th><th>Prochaine maintenance</th><th>État</th></tr></thead>
    <tbody>${rows.slice((page - 1) * 25, page * 25).map(asset => `<tr>
      <td data-label="Identification"><button type="button" class="equipment-link" data-equipment-detail="${escapeHtml(asset.id || asset.assetCode)}">${escapeHtml(asset.assetCode)}</button></td>
      <td data-label="Type / Capacité"><div><strong>${escapeHtml(equipmentFamily(asset))}</strong><div class="muted">${escapeHtml([equipmentFamily(asset) === "Extincteurs" ? extinguisherType(asset) : equipmentType(asset), asset.capacity].filter(Boolean).join(" · "))}</div></div></td>
      <td data-label="Site">${escapeHtml(asset.linkedSiteName || asset.siteAddress || "Non renseigné")}</td>
      <td data-label="Zone / Secteur">${escapeHtml(equipmentZone(asset))}</td>
      <td data-label="Localisation">${escapeHtml(asset.location || "Non renseignée")}</td>
      <td data-label="Maintenance">${escapeHtml(formatDate(asset.nextMaintenance))}</td>
      <td data-label="État">${badge(equipmentStatus(asset), searchKey(equipmentStatus(asset)) === "conforme" ? "ok" : "")}</td>
    </tr>`).join("") || '<tr><td colspan="7">Aucun équipement enregistré dans ce périmètre pour ces critères.</td></tr>'}</tbody></table></div>
    ${!rows.length && state.equipmentFilters.family ? `<p class="muted">Un besoin concernant ${escapeHtml(state.equipmentFilters.family)} ? <a href="tel:+22870288812">Contacter SCR</a></p>` : ""}`;
}

function renderEquipment() {
  const f = state.equipmentFilters;
  const assets = state.data.equipment;
  const scoped = assets.filter(asset => !f.site || equipmentSite(asset) === f.site);
  const zoned = scoped.filter(asset => !f.zone || equipmentZone(asset) === f.zone);
  const familyAssets = zoned.filter(asset => !f.family || equipmentFamily(asset) === f.family);
  const unique = values => [...new Set(values)].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
  const catalog = (globalThis.SCR_EQUIPMENT_TYPES || []).map(item => ({ equipmentFamily: item.family, equipmentType: item.type, category: item.category }));
  const families = unique([...catalog, ...assets].map(equipmentFamily));
  const extinguisherTypes = unique(["Poudre ABC", "CO₂", "Eau", "Eau + additif", ...familyAssets.map(extinguisherType)]);
  const select = (key, label, options) => `<label>${label}<select data-equipment-filter="${key}"><option value="">Tous</option>${options.map(([value, text]) => `<option value="${escapeHtml(value)}" ${f[key] === value ? "selected" : ""}>${escapeHtml(text)}</option>`).join("")}</select></label>`;
  const sites = unique(assets.map(equipmentSite)).map(id => [id, state.data.sites.find(site => site.id === id)?.name || (id === "__unspecified" ? "Non renseigné" : assets.find(asset => equipmentSite(asset) === id)?.linkedSiteName || id)]);
  return `
    <div class="portal-page-title"><h2>Mes équipements</h2><p>Dossiers de vie numériques visibles pour votre périmètre.</p></div>
    ${f.due ? '<p class="muted">Maintenances échues ou prévues sous 30 jours</p>' : ""}
    <section aria-label="Familles suivies par SCR">
      <h3>Familles suivies par SCR</h3>
      <div class="portal-toolbar family-choices">${families.map(family => {
        const count = zoned.filter(asset => equipmentFamily(asset) === family).length;
        return `<button type="button" class="secondary" data-family-choice="${escapeHtml(family)}" aria-pressed="${f.family === family}"><span>${escapeHtml(family)}</span><small>${count ? `${count} équipement(s)` : "Aucun équipement enregistré"}</small></button>`;
      }).join("")}</div>
    </section>
    <section class="equipment-filters portal-form" aria-label="Filtres des équipements">
      <label>Recherche<input type="search" data-equipment-filter="search" value="${escapeHtml(f.search)}" placeholder="Identification, localisation…"></label>
      ${select("site", "Site", sites)}
      ${select("zone", "Zone / Secteur", unique(scoped.map(equipmentZone)).map(v => [v, v]))}
      ${select("family", "Famille d’équipement", families.map(v => [v, v]))}
      ${f.family === "Extincteurs" ? select("type", "Type d’extincteur", extinguisherTypes.map(v => [v, v])) : ""}
      ${select("status", "État", unique(familyAssets.map(equipmentStatus)).map(v => [v, v]))}
      <button type="button" class="secondary" id="resetEquipmentFilters">Réinitialiser</button>
    </section>
    <section id="equipmentResults">${equipmentResults()}</section>
  `;
}

function renderInterventions() {
  return `
    <div class="portal-page-title"><h2>Interventions</h2><p>Planning et interventions liées à vos sites.</p></div>
    <section class="portal-panel"><div class="list">${state.data.interventions.map(interventionRow).join("") || emptyRow("Aucune intervention planifiée.")}</div></section>
  `;
}

function interventionRow(item) {
  return `
    <article class="list-row">
      <div><strong>${escapeHtml(item.title || item.type || "Intervention")}</strong><p class="muted">${escapeHtml(item.siteAddress || "-")} · ${formatDate(item.plannedDate)}</p></div>
      ${badge(item.status || "planifié", item.status === "termine" ? "ok" : "warn")}
    </article>
  `;
}

function renderReports() {
  return `
    <div class="portal-page-title"><h2>Rapports</h2><p>Rapports validés et publiés par SCR.</p></div>
    <section class="portal-form report-filters">
      <label>Recherche<input type="search" data-report-filter="search" value="${escapeHtml(state.reportFilters.search)}"></label>
      <label>Site<select data-report-filter="site"><option value="">Tous</option>${state.data.sites.map(site => `<option value="${escapeHtml(site.id)}" ${state.reportFilters.site === site.id ? "selected" : ""}>${escapeHtml(site.name)}</option>`).join("")}</select></label>
      <label>Du<input type="date" data-report-filter="from" value="${escapeHtml(state.reportFilters.from)}"></label>
      <label>Au<input type="date" data-report-filter="to" value="${escapeHtml(state.reportFilters.to)}"></label>
      <label>État des anomalies<select data-report-filter="anomalies"><option value="">Tous les rapports</option><option value="open" ${state.reportFilters.anomalies === "open" ? "selected" : ""}>Avec anomalies ouvertes</option></select></label>
      <button type="button" class="secondary" id="resetReportFilters">Réinitialiser</button>
    </section>
    <section class="list" id="portalReportResults">${reportResults()}</section>
  `;
}

function reportResults() {
  const f = state.reportFilters;
  const site = state.data.sites.find(s => s.id === f.site);
  if (f.from && f.to && f.from > f.to) return '<p role="alert" class="error">La date de début doit précéder la date de fin.</p>';
  const rows = state.data.reports.filter(r => searchKey([r.reportNumber, r.siteAddress, r.reportTypeLabel].join(" ")).includes(searchKey(f.search))
    && (f.anomalies !== "open" || Number(r.openAnomalyCount || 0) > 0)
    && (!site || [site.name, site.address].filter(Boolean).includes(r.siteAddress) || r.siteId === site.id)
    && (!f.from || String(r.visitDate || "").slice(0, 10) >= f.from)
    && (!f.to || (r.visitDate && String(r.visitDate).slice(0, 10) <= f.to)));
  return `<p role="status" class="muted">${rows.length} rapport(s)</p>` + (rows.map(reportRow).join("") || emptyRow("Aucun rapport publié pour ces critères."));
}

function maintenanceDue(asset) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asset.nextMaintenance || "")) return false;
  const limit = new Date();
  limit.setDate(limit.getDate() + 30);
  return asset.nextMaintenance <= limit.toISOString().slice(0, 10);
}

function renderEquipmentDetail() {
  const asset = state.data.equipment.find(a => (a.id || a.assetCode) === state.selectedEquipmentId);
  if (!asset) { state.selectedEquipmentId = ""; return renderEquipment(); }
  const reports = state.data.reports.filter(r => (r.equipmentRefs || []).some(ref => ref.assetId ? ref.assetId === asset.id : ref.assetCode === asset.assetCode));
  const fields = [["Famille", equipmentFamily(asset)], ["Type", equipmentType(asset)], ["Capacité", asset.capacity], ["Site", asset.linkedSiteName || asset.siteAddress], ["Zone / Secteur", equipmentZone(asset)], ["Localisation", asset.location], ["État enregistré", equipmentStatus(asset)], ["Prochaine maintenance", formatDate(asset.nextMaintenance)]];
  return `<div><button class="secondary" id="backToEquipment">Retour aux équipements</button></div>
    <div class="portal-page-title"><h2>${escapeHtml(asset.assetCode)}</h2></div>
    <dl class="equipment-detail">${fields.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value || "Non renseigné")}</dd></div>`).join("")}</dl>
    <section><h3>Historique des rapports publiés</h3><div class="list">${reports.map(reportRow).join("") || emptyRow("Aucun rapport publié associé à cet équipement.")}</div></section>`;
}

function reportRow(report) {
  return `
    <article class="list-row report-row">
      <div class="report-identity"><img src="/assets/icons/reports/FileText.svg" alt=""><div><small>${escapeHtml(report.reportNumber || "Rapport")} · ${report.typeDetails?.consolidated ? "Consolidé" : "Intervention"}</small><strong>${escapeHtml(report.siteAddress || report.reportTypeLabel || "Rapport d’intervention")}</strong><p class="muted">${escapeHtml(reportPeriod(report))}</p></div></div>
      <div class="report-downloads" role="group" aria-label="Téléchargements du rapport ${escapeHtml(report.reportNumber || '')}">
        ${[['client-complete', 'Rapport complet'], ['anomalies', 'Actions correctives + photos'], ['register', 'Registre détaillé']].map(([variant, label]) => `<a class="button ${variant === 'client-complete' ? 'report-primary' : variant === 'register' ? 'secondary report-register' : 'secondary'}" href="${escapeHtml(portalUrl(`/api/reports/${encodeURIComponent(report.id)}/print?audience=client&variant=${variant}&template=carlito&photoAppendix=0&download=1`))}" target="_blank" rel="noopener">${label}</a>`).join('')}
      </div>
    </article>
  `;
}

function renderRequests() {
  const readOnly = state.data.access.portalRole === "client_readonly";
  return `
    <div class="portal-page-title"><h2>Demandes</h2><p>Demandes d’intervention, anomalies ou documents transmises à SCR.</p></div>
    ${state.requestReceipt && state.requestReceipt.clientId === state.selectedClientId ? `<section class="portal-panel" role="status" aria-live="polite"><strong>Demande reçue par SCR : ${escapeHtml(state.requestReceipt.requestNumber)}</strong><p>Votre demande est enregistrée. Vous pouvez suivre son traitement ci-dessous. Il n’est pas nécessaire de la renvoyer.</p></section>` : ""}
    ${readOnly ? `<section class="portal-panel">${badge("Lecture seule", "warn")}<p class="muted">Votre rôle ne permet pas de créer une demande.</p></section>` : requestForm()}
    <section class="portal-panel">
      <div class="portal-panel-head"><h3>Historique des demandes</h3></div>
      <div class="list">${state.data.requests.map(requestRow).join("") || emptyRow("Aucune demande enregistrée.")}</div>
    </section>
  `;
}

function requestForm() {
  return `
    <form class="portal-panel portal-form" id="requestForm">
      <label>Type
        <select name="requestType">
          <option value="intervention">Demande d’intervention</option>
          <option value="anomalie">Signalement anomalie</option>
          <option value="document">Demande document</option>
          <option value="information">Question / information</option>
        </select>
      </label>
      <label>Site
        <select name="siteId">
          <option value="">Tous les sites / siège</option>
          ${state.data.sites.map((site) => `<option value="${escapeHtml(site.id)}">${escapeHtml(site.name)}</option>`).join("")}
        </select>
      </label>
      <label>Priorité
        <select name="priority">
          <option value="normale">Normale</option>
          <option value="haute">Haute</option>
          <option value="urgente">Urgente</option>
          <option value="basse">Basse</option>
        </select>
      </label>
      <label>Objet<input name="subject" required placeholder="Ex: Demande de vérification RIA"></label>
      <label class="full">Description<textarea name="description" required placeholder="Décrivez le besoin, le site et l’urgence."></textarea></label>
      <div class="full"><button type="submit" ${previewUserId ? 'disabled title="Aperçu en lecture seule"' : ''}>Envoyer la demande</button><p id="requestMessage"></p></div>
    </form>
  `;
}

function requestRow(request) {
  return `
    <article class="list-row">
      <div><strong>${escapeHtml(request.requestNumber)} · ${escapeHtml(request.subject)}</strong><p class="muted">${escapeHtml(request.requestType)} · ${formatDate(request.createdAt)}</p></div>
      ${badge(request.status, request.priority === "urgente" ? "danger" : "warn")}
    </article>
  `;
}

function renderDocuments() {
  return `
    <div class="portal-page-title"><h2>Documents</h2><p>Documents publiés par SCR pour votre entreprise.</p></div>
    <section class="portal-panel"><div class="list">${state.data.documents.map((file) => `
      <article class="list-row">
        <div><strong>${escapeHtml(file.name)}</strong><p class="muted">${escapeHtml(file.type)} · ${formatFileSize(file.size)}</p></div>
        <a class="button secondary" href="${escapeHtml(portalUrl(file.url))}" target="_blank" rel="noopener">Ouvrir</a>
      </article>
    `).join("") || emptyRow("Aucun document publié.")}</div></section>
  `;
}

function renderSettings() {
  const client = state.data.access.selectedClient;
  return `
    <div class="portal-page-title"><h2>Paramètres du compte</h2><p>Informations visibles dans le portail.</p></div>
    <section class="portal-panel">
      <p><strong>Entreprise :</strong> ${escapeHtml(client.name)}</p>
      <p><strong>Contact SCR :</strong> +228 70 28 88 12 / +228 96 62 08 08</p>
      <p><strong>Compte connecté :</strong> ${escapeHtml((state.data.user || state.user).name)} · ${escapeHtml((state.data.user || state.user).email)}</p>
      <p><strong>Rôle portail :</strong> ${escapeHtml(roleLabel(state.data.access.portalRole))}</p>
    </section>
    ${previewUserId ? '<p class="muted">Modification du mot de passe désactivée dans cet aperçu.</p>' : passwordForm()}
  `;
}

function passwordForm() {
  return `<form id="passwordForm" class="portal-form" style="max-width:480px;display:grid;gap:16px;margin-top:24px">
    <h2>Changer mon mot de passe</h2>
    <label>Mot de passe actuel<input type="password" name="currentPassword" autocomplete="current-password" required></label>
    <label>Nouveau mot de passe (12 caractères minimum)<input type="password" name="newPassword" autocomplete="new-password" minlength="12" maxlength="128" required></label>
    <label>Confirmer le nouveau mot de passe<input type="password" name="confirmPassword" autocomplete="new-password" minlength="12" maxlength="128" required></label>
    <button type="submit">Enregistrer le mot de passe</button>
    <p id="passwordFeedback" role="status" aria-live="polite"></p>
  </form>`;
}

function bindPasswordForm() {
  document.querySelector("#passwordForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const feedback = form.querySelector("#passwordFeedback");
    const button = form.querySelector("button");
    const payload = Object.fromEntries(new FormData(form));
    if (payload.newPassword !== payload.confirmPassword) {
      feedback.textContent = "Les deux nouveaux mots de passe ne correspondent pas.";
      return;
    }
    button.disabled = true;
    try {
      const required = state.user.passwordChangeRequired;
      const result = await api("/api/account/password", { method: "POST", body: JSON.stringify(payload) });
      state.user = result.user;
      form.reset();
      feedback.textContent = "Mot de passe modifié. Les autres sessions ont été fermées.";
      if (required) await loadPortal();
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}

function emptyRow(text) {
  return `<article class="list-row"><div><strong>${escapeHtml(text)}</strong></div></article>`;
}

function bindView() {
  bindPasswordForm();
  document.querySelector("#openAnomalyReports")?.addEventListener("click", () => {
    state.reportFilters = { search: "", site: "", from: "", to: "", anomalies: "open" };
    state.view = "reports";
    renderView();
  });
  document.querySelector("#resetReportFilters")?.addEventListener("click", () => {
    state.reportFilters = { search: "", site: "", from: "", to: "" };
    renderView();
  });
  document.querySelectorAll("[data-report-filter]").forEach(input => input.addEventListener(input.type === "search" ? "input" : "change", () => {
    state.reportFilters[input.dataset.reportFilter] = input.value;
    document.querySelector("#portalReportResults").innerHTML = reportResults();
  }));
  document.querySelector("#backToEquipment")?.addEventListener("click", () => { state.selectedEquipmentId = ""; renderView(); });
  document.querySelectorAll("[data-equipment-focus]").forEach(button => button.addEventListener("click", () => {
    const focus = button.dataset.equipmentFocus;
    state.selectedEquipmentId = "";
    state.equipmentFilters = { search: "", site: "", zone: "", family: "", type: "", status: ["sites", "equipment", "due"].includes(focus) ? "" : focus, due: focus === "due", page: 1 };
    state.view = focus === "sites" ? "sites" : "equipment";
    renderView();
  }));
  document.querySelectorAll("[data-family-choice]").forEach(button => button.addEventListener("click", () => {
    Object.assign(state.equipmentFilters, { family: button.dataset.familyChoice, type: "", status: "", page: 1 });
    renderView();
  }));
  document.querySelectorAll("[data-site-equipment]").forEach(button => button.addEventListener("click", () => {
    state.selectedEquipmentId = "";
    state.equipmentFilters = { search: "", site: button.dataset.siteEquipment, zone: "", family: "", type: "", status: "", page: 1 };
    state.view = "equipment";
    renderView();
  }));
  const refreshResults = () => {
    document.querySelector("#equipmentResults").innerHTML = equipmentResults();
  };
  document.querySelector("#equipmentResults")?.addEventListener("click", event => {
    const detail = event.target.closest("[data-equipment-detail]");
    if (detail) { state.selectedEquipmentId = detail.dataset.equipmentDetail; renderView(); return; }
    const button = event.target.closest("[data-equipment-page]");
    if (!button || button.disabled) return;
    state.equipmentFilters.page = Number(button.dataset.equipmentPage);
    refreshResults();
  });
  document.querySelectorAll("[data-equipment-filter]").forEach(input => input.addEventListener(input.type === "search" ? "input" : "change", () => {
    const key = input.dataset.equipmentFilter;
    state.equipmentFilters[key] = input.value;
    state.equipmentFilters.page = 1;
    if (key === "site") {
      Object.assign(state.equipmentFilters, { zone: "", family: "", type: "", status: "" });
      renderView();
    } else if (key === "zone" || key === "family") {
      Object.assign(state.equipmentFilters, { type: "", status: "" });
      if (key === "zone") state.equipmentFilters.family = "";
      renderView();
    } else refreshResults();
  }));
  document.querySelector("#resetEquipmentFilters")?.addEventListener("click", () => {
    state.equipmentFilters = { search: "", site: "", zone: "", family: "", type: "", status: "", page: 1 };
    renderView();
  });
  document.querySelectorAll("[data-jump]").forEach((button) => {
    button.addEventListener("click", () => {
      state.view = button.dataset.jump;
      state.selectedEquipmentId = "";
      renderShell();
    });
  });
  document.querySelector("#requestForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.requestSending) return;
    state.requestSending = true;
    const button = event.currentTarget.querySelector('[type="submit"]');
    button.disabled = true;
    const message = document.querySelector("#requestMessage");
    try {
      const payload = Object.fromEntries(new FormData(event.currentTarget));
      const result = await api(`/api/client-portal/requests?clientId=${encodeURIComponent(state.selectedClientId)}`, {
        method: "POST",
        body: JSON.stringify(payload)
      });
      state.requestReceipt = result.request;
      state.data.requests = [result.request, ...state.data.requests.filter(r => r.id !== result.request.id)];
      // A failed refresh must not turn an acknowledged request into a retry.
      try { await loadPortal(); } catch { /* Keep the confirmed request locally. */ }
      state.view = "requests";
      renderShell();
    } catch (error) {
      message.className = "error";
      message.textContent = error.message;
    } finally {
      state.requestSending = false;
      button.disabled = false;
    }
  });
}

init();
