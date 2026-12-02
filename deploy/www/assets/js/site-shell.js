function renderShell() {
  const active = document.body.dataset.active || "";
  const nav = [
    ["Accueil", "/"],
    ["Nos services", "/services/protection-incendie.html"],
    ["Solutions", "/solutions.html"],
    ["Réalisations", "/realisations.html"],
    ["À propos", "/a-propos.html"],
    ["Actualités", "/actualites.html"],
    ["Contact", "/contact.html"]
  ];
  const header = document.querySelector("[data-site-header]");
  if (header) {
    header.outerHTML = `
      <header class="site-header" data-header>
        <a class="brand" href="/" aria-label="Accueil SCR">
          <span class="brand-row">
            <img class="scr-official-logo" src="/assets/1.scr-logo-officiel.webp" alt="SCR Sécurité Incendie">
          </span>
          <span>Sécurité - Conformité - Réactivité</span>
        </a>
        <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="main-nav">Menu</button>
        <nav class="main-nav" id="main-nav" aria-label="Navigation principale">
          ${nav.map(([label, url]) => `<a class="${label === active ? "active" : ""}" href="${url}">${label}</a>`).join("")}
        </nav>
        <div class="header-contact">
          <a href="tel:+22870288812">+228 70 28 88 12</a><span></span><a href="tel:+22896620808">+228 96 62 08 08</a>
        </div>
        <a class="client-button" href="https://app.scrtogo.com/">Espace client</a>
      </header>
    `;
  }
  const footer = document.querySelector("[data-site-footer]");
  if (footer) {
    footer.outerHTML = `
      <footer class="site-footer">
        <div class="footer-grid">
          <div>
            <img class="footer-logo scr-official-logo" src="/assets/1.scr-logo-officiel.webp" alt="SCR Sécurité Incendie">
            <p>SCR accompagne les entreprises et les institutions dans la prévention et la lutte contre les risques d’incendie, ainsi que dans le diagnostic technique des réseaux hydrauliques.</p>
          </div>
          <div>
            <h2>Nos services</h2>
            <a href="/services/protection-incendie.html">Ingénierie et protection incendie</a>
            <a href="/services/salles-archives.html">Protection des salles d’archives</a>
            <a href="/services/salles-serveurs.html">Protection des salles serveurs</a>
            <a href="/services/diagnostic-reseaux-hydrauliques.html">Diagnostic des réseaux hydrauliques</a>
            <a href="/services/maintenance-conformite.html">Maintenance et conformité</a>
            <a href="/services/inspection-audit.html">Inspection et audit</a>
            <a href="/services/personnel-specialise-securite-incendie.html">Personnel spécialisé en sécurité incendie</a>
            <a href="/services/formation-prevention.html">Formation et prévention</a>
          </div>
          <div>
            <h2>Liens utiles</h2>
            <a href="/a-propos.html">À propos</a>
            <a href="/solutions.html">Solutions</a>
            <a href="/realisations.html">Réalisations</a>
            <a href="/actualites.html">Actualités</a>
            <a href="/contact.html">Contact</a>
          </div>
          <div>
            <h2>Nous contacter</h2>
            <a href="tel:+22870288812">+228 70 28 88 12</a>
            <a href="tel:+22896620808">+228 96 62 08 08</a>
            <a href="mailto:administration@scrtogo.com">administration@scrtogo.com</a>
            <p>Rue face TOTAL de la Gare du Nord, Agbalépédogan - Lomé, Togo</p>
            <a href="https://www.scrtogo.com">www.scrtogo.com</a>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© <span data-year></span> SCR SARL - Tous droits réservés</span>
          <span><a href="/mentions-legales.html">Mentions légales</a> · <a href="/politique-confidentialite.html">Politique de confidentialité</a></span>
        </div>
      </footer>
    `;
  }
}

renderShell();
