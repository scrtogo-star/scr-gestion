const data = window.SCR_SITE_DATA || {};

const icons = {
  extinguisher: "M12 3h5l-1 3h2v15H6V6h2L7 3h5Zm-3 7v9h6v-9H9Zm1-5h4l.3-1h-4.6L10 5Z",
  droplet: "M12 2s7 8.2 7 13a7 7 0 1 1-14 0c0-4.8 7-13 7-13Zm-3 13a3 3 0 0 0 6 0",
  checklist: "M8 7h13M8 12h13M8 17h13M3 7l1.5 1.5L7 5M3 12l1.5 1.5L7 10M3 17l1.5 1.5L7 15",
  search: "M10.5 18a7.5 7.5 0 1 1 5.3-12.8A7.5 7.5 0 0 1 10.5 18Zm5.5-2 5 5",
  users: "M7 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm10 0a4 4 0 1 1 0-8 4 4 0 0 1 0 8ZM2 21a5 5 0 0 1 10 0M12 21a5 5 0 0 1 10 0",
  factory: "M3 21V9l5 3V9l5 3V5h8v16H3Zm13-9h2m-2 4h2M6 16h2m3 0h2",
  truck: "M3 7h11v9H3V7Zm11 3h4l3 3v3h-7v-6ZM6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  building: "M4 21V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v16M8 7h2m3 0h2M8 11h2m3 0h2M8 15h2m3 0h2M3 21h18",
  more: "M5 12h.01M12 12h.01M19 12h.01"
};

function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name] || icons.checklist}"/></svg>`;
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[char]));
}

function webpPath(path = "") {
  return String(path).replace(/\.(png|jpe?g)$/i, ".webp");
}

function optimizedImageHtml(src, alt, className = "", loading = "lazy") {
  const safeSrc = escapeHtml(src);
  const safeWebp = escapeHtml(webpPath(src));
  const safeAlt = escapeHtml(alt);
  const classAttr = className ? ` class="${escapeHtml(className)}"` : "";
  return `
    <picture>
      <source srcset="${safeWebp}" type="image/webp">
      <img${classAttr} src="${safeSrc}" alt="${safeAlt}" loading="${escapeHtml(loading)}">
    </picture>
  `;
}

function imagePositionStyle(position) {
  return position ? ` style="object-position: ${escapeHtml(position)}"` : "";
}

async function fetchJson(path, fallback) {
  try {
    const response = await fetch(path, { cache: "no-store" });
    if (!response.ok) throw new Error("not-found");
    return await response.json();
  } catch {
    return fallback;
  }
}

function renderExpertise() {
  document.querySelectorAll('[data-render="expertise"]').forEach((target) => {
    target.innerHTML = (data.expertise || []).map((item) => `
      <article class="expertise-card reveal">
        ${item.image ? `
          <a class="expertise-media" href="${item.url}" aria-label="En savoir plus sur ${escapeHtml(item.title)}">
            <picture>
              <source srcset="${escapeHtml(webpPath(item.image))}" type="image/webp">
              <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy"${imagePositionStyle(item.imagePosition)}>
            </picture>
            <span class="expertise-icon">${icon(item.icon)}</span>
          </a>
        ` : `<div class="expertise-icon">${icon(item.icon)}</div>`}
        <h3>${item.title}</h3>
        <p>${item.text}</p>
        <a href="${item.url}">En savoir plus</a>
      </article>
    `).join("");
  });
}

function renderMetrics() {
  document.querySelectorAll('[data-render="metrics"]').forEach((target) => {
    target.innerHTML = (data.metrics || []).map((item) => `
      <article class="metric reveal">
        <strong>${item.value}</strong>
        <span>${item.label}</span>
        <p>${item.text}</p>
      </article>
    `).join("");
  });
}

function renderClients() {
  document.querySelectorAll('[data-render="clients"]').forEach((target) => {
    const source = data.clientLogos || { categories: [{ label: "Références", icon: "building", logos: (data.clients || []).map((name, index) => ({ name, order: index + 1, visible: true })) }] };
    const categories = (source.categories || [])
      .filter((category) => category.visible !== false)
      .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
    target.innerHTML = categories.map((category) => {
      const logos = (category.logos || [])
        .filter((client) => client.visible !== false)
        .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
      const cards = logos.map((client) => {
        const name = escapeHtml(client.name);
        const alt = escapeHtml(client.alt || `Logo officiel ${client.name}`);
        const logo = String(client.logo || "").trim();
        return `
          <article class="client-logo-card reveal" data-client-name="${name}" data-client-category="${escapeHtml(category.label)}">
            ${logo
              ? optimizedImageHtml(logo, client.alt || `Logo officiel ${client.name}`)
              : `<span class="client-logo-placeholder" aria-label="${alt}">${name}</span>`}
            <strong>${name}</strong>
          </article>
        `;
      }).join("");
      const note = category.note ? `
        <div class="client-group-note reveal">
          <span class="client-group-icon">${icon(category.icon || "more")}</span>
          <p>${escapeHtml(category.note)}</p>
        </div>
      ` : "";
      if (!cards && !note) return "";
      return `
        <section class="client-group" data-client-group="${escapeHtml(category.id || category.label)}">
          <div class="client-group-heading">
            <h3 class="client-group-title"><span class="client-group-icon">${icon(category.icon || "building")}</span>${escapeHtml(category.label)}</h3>
          </div>
          ${cards ? `<div class="client-logo-grid client-logo-grid-${escapeHtml(category.id || "default")}">${cards}</div>` : ""}
          ${note}
        </section>
      `;
    }).join("");
  });
}

function renderClientIntro() {
  const intro = data.clientLogos?.intro || "";
  if (!intro) return;
  document.querySelectorAll('[data-render="clients-intro"]').forEach((target) => {
    target.textContent = intro;
  });
}

function applyMediaLibrary() {
  const media = (data.mediaLibrary?.media || []).filter((item) => item.visible !== false && item.src);
  media.forEach((item) => {
    document.querySelectorAll(`[data-media-slot="${CSS.escape(item.placement || item.id)}"]`).forEach((target) => {
      if (target.tagName === "IMG") {
        target.src = item.src;
        target.alt = item.alt || "";
      } else if (target.tagName === "PICTURE") {
        const source = target.querySelector('source[type="image/webp"]');
        const img = target.querySelector("img");
        if (source) source.srcset = webpPath(item.src);
        if (img) {
          img.src = item.src;
          img.alt = item.alt || "";
        }
      }
    });
  });
}

function renderSectors() {
  document.querySelectorAll('[data-render="sectors"]').forEach((target) => {
    target.innerHTML = (data.sectors || []).map((name) => `<span>${name}</span>`).join("");
  });
}

function populateNeeds() {
  document.querySelectorAll('[data-needs]').forEach((select) => {
    select.innerHTML = `<option value="">Sélectionner un besoin</option>` + (data.needs || []).map((need) => `<option>${need}</option>`).join("");
  });
}

function initMenu() {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".main-nav");
  if (!toggle || !nav) return;
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    nav.classList.toggle("open", !open);
  });
}

function initReveal() {
  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("visible"));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  items.forEach((item) => observer.observe(item));
}

function initForm() {
  const form = document.querySelector("[data-inquiry-form]");
  if (!form) return;
  const message = form.querySelector("[data-form-message]");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(form).entries());
    payload.source = "site-public";
    payload.createdAt = new Date().toISOString();
    try {
      const response = await fetch("/api/public-inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error("api");
      form.reset();
      message.textContent = "Votre demande a été enregistrée. SCR vous recontactera rapidement.";
      message.className = "form-message success";
    } catch {
      const subject = encodeURIComponent("Demande d’étude - site SCR");
      const body = encodeURIComponent(Object.entries(payload).map(([key, value]) => `${key}: ${value}`).join("\n"));
      window.location.href = `mailto:administration@scrtogo.com?subject=${subject}&body=${body}`;
    }
  });
}

async function initSite() {
  const [clientLogos, mediaLibrary] = await Promise.all([
    fetchJson("/assets/data/client-logos.json", null),
    fetchJson("/assets/data/media-library.json", null)
  ]);
  data.clientLogos = clientLogos || data.clientLogos;
  data.mediaLibrary = mediaLibrary || data.mediaLibrary;
  applyMediaLibrary();
  renderExpertise();
  renderMetrics();
  renderClientIntro();
  renderClients();
  renderSectors();
  populateNeeds();
  initMenu();
  initReveal();
  initForm();
  document.querySelectorAll("[data-year]").forEach((item) => { item.textContent = new Date().getFullYear(); });
}

initSite();
