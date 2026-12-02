/* Reading progress is intentionally separate from practical authorization. */
window.renderHeightTraining = function () {
  const course = window.SCR_HEIGHT_COURSE;
  const modules = course.modules;
  const selected = modules.find(m => m.id === state.trainingLessonId);
  const lesson = state.trainingTab === "module" && selected;
  const progress = getSelfTrainingProgress(modules);
  const e = escapeHtml;
  const steps = [
    ["Trajet autorisé", "Dangers repérés", "Accès confirmé"],
    ["Mission définie", "Rôles connus", "Secours confirmé"],
    ["Arrêt apparent", "Vérification autorisée", "Sécurité confirmée"],
    ["Accès prévu", "Protection intacte", "Progression sûre"],
    ["Fonction du système", "Compatibilité", "Configuration validée"],
    ["Identifier", "Inspecter", "Écarter si doute"],
    ["Poste sécurisé", "Matériel maîtrisé", "Contrôle tracé"],
    ["Changement détecté", "Arrêt et alerte", "Reprise autorisée"],
    ["Alerter", "Protéger sans s’exposer", "Accueillir les secours"],
    ["Personnes sorties", "Matériel retiré", "Compte rendu transmis"]
  ];
  const figure = (m) => {
    const i = modules.indexOf(m);
    return `<figure class="height-diagram"><svg viewBox="0 0 720 120" role="img" aria-label="${e(steps[i].join(', '))}">
      <path d="M120 37 H600" stroke="#cbd5d1" stroke-width="2"/>
      ${steps[i].map((s,j) => `<circle cx="${120+j*240}" cy="37" r="19" fill="#17634d"/><text x="${120+j*240}" y="43" text-anchor="middle" fill="white" font-size="17">${j+1}</text><text x="${120+j*240}" y="88" text-anchor="middle" fill="#202b27" font-size="14">${e(s)}</text>`).join('')}
      </svg><ol class="height-mobile-steps">${steps[i].map(s=>`<li>${e(s)}</li>`).join('')}</ol><figcaption>Repères de décision, pas une procédure technique de secours.</figcaption></figure>`;
  };
  document.querySelector("#view").innerHTML = `<section class="height-course">
    <header><button type="button" class="secondary" data-height-catalogue>Catalogue</button>
    <p class="section-kicker">Académie SCR · Préparation théorique</p><h2>${e(course.title)}</h2>
    <p>Portiques et RTG · 10 modules · 6 heures indicatives</p>
    <p role="status">${progress.done}/10 modules lus · ${progress.percent}%</p>
    <progress max="10" value="${progress.done}" aria-label="Modules lus"></progress></header>
    <aside class="height-warning"><strong>Cette formation en ligne ne constitue pas une habilitation.</strong>
    La pratique, les procédures du terminal, le plan de secours et l’autorisation d’intervention doivent être validés par les responsables compétents. Aucun exercice exposant à une chute ne doit être réalisé seul.</aside>
    <nav class="height-nav" aria-label="Parcours"><button type="button" class="secondary" data-height-program>Programme</button>
    ${roleCanAdminUsers() ? '<button type="button" class="secondary" data-height-follow>Suivi des lectures</button>' : ''}</nav>
    ${state.trainingTab === 'suivi' && roleCanAdminUsers() ? `<h3>Suivi des lectures</h3><p>Ces résultats ne prouvent ni une réussite à un examen ni une aptitude pratique.</p><div class="table-wrap"><table><thead><tr><th>Technicien</th><th>Modules lus</th><th>Dernière activité</th><th>Autorisation</th></tr></thead><tbody>${(state.trainingProgress || []).filter(r=>r.pathSlug===course.slug).map(r=>`<tr><td>${e((state.users || []).find(u=>u.id===r.userId)?.name || r.userName || 'Utilisateur')}</td><td>${modules.filter(m=>r.completedModules?.[m.id]).length}/10</td><td>${e(r.updatedAt || '')}</td><td>À vérifier séparément</td></tr>`).join('') || '<tr><td colspan="4">Aucune lecture enregistrée pour ce parcours.</td></tr>'}</tbody></table></div>` : lesson ? `
      <article><p class="section-kicker">Module ${modules.indexOf(lesson)+1} / 10 · ${lesson.duration} min</p>
      <h3>${e(lesson.title)}</h3><p><strong>Objectif :</strong> ${e(lesson.objective)}</p>
      ${figure(lesson)}
      ${lesson.lesson.map(([h,p])=>`<section><h4>${e(h)}</h4><p>${e(p)}</p></section>`).join('')}
      <section class="height-case"><h4>Situation au terminal</h4><p>${e(lesson.case)}</p><p><strong>Votre exercice :</strong> ${e(lesson.exercise)}</p>
      <details><summary>Comparer avec la réponse attendue</summary><p>${e(lesson.expected)}</p></details></section>
      <section><h4>Vérifier sa compréhension</h4><p>Répondez oralement avant d’ouvrir les réponses. Auto-évaluation sans notation.</p>
      ${lesson.quiz.map(([q,a],i)=>`<details><summary>${i+1}. ${e(q)}</summary><p>${e(a)}</p></details>`).join('')}</section>
      <div class="height-nav"><button type="button" id="height-read">${progress.completed[lesson.id] ? 'Reprendre la lecture' : 'Enregistrer comme lu'}</button>
      ${modules[modules.indexOf(lesson)+1] ? `<button type="button" class="secondary" data-height-module="${modules[modules.indexOf(lesson)+1].id}">Module suivant</button>` : '<button type="button" class="secondary" data-height-program>Retour au programme</button>'}</div><p id="height-save-status" role="status"></p>
      </article>` : `
      <figure class="height-cover"><a href="/assets/training/hauteur/terminal.webp" target="_blank" rel="noopener"><img src="/assets/training/hauteur/terminal.webp" alt="Illustration d’un portique de quai et d’un RTG sur un terminal à conteneurs"></a><figcaption>Illustration pédagogique générée, non contractuelle. Elle ne représente pas les installations validées du terminal de Lomé.</figcaption></figure>
      <div class="height-modules">${modules.map((m,i)=>`<button type="button" class="secondary" data-height-module="${m.id}"><span>${String(i+1).padStart(2,'0')}</span><strong>${e(m.title)}</strong><small>${m.duration} min · ${progress.completed[m.id] ? 'Lu' : 'À lire'}</small></button>`).join('')}</div>
      <section><h3>Après les modules</h3><p>Organiser avec un formateur compétent les ateliers : briefing, inspection des EPI, ajustement du harnais au sol, organisation du poste, alerte et clôture. Le responsable SCR et le terminal confirment ensuite les conditions et autorisations nécessaires. Le bouton « lu » n’autorise aucune intervention.</p></section>`}
    <footer><h4>Références pédagogiques</h4><p>À compléter par les notices des fabricants et les procédures propres au terminal.</p>
    <a href="https://www.inrs.fr/risques/chutes-hauteur/ce-qu-il-faut-retenir.html" target="_blank" rel="noopener">INRS : prévention des chutes de hauteur</a> ·
    <a href="https://www.hse.gov.uk/work-equipment-machinery/maintenance.htm" target="_blank" rel="noopener">HSE : maintenance des équipements</a> ·
    <a href="https://www.cchst.ca/oshanswers/hsprograms/fall/fall-protection-working-at-heights-rescue-plan.html" target="_blank" rel="noopener">CCHST : plan de sauvetage</a></footer>
  </section>`;
  const open = (tab,id) => { navigateTraining(tab,id); renderTraining(); window.scrollTo(0,0); };
  document.querySelector('[data-height-catalogue]').onclick = () => open('catalogue');
  document.querySelectorAll('[data-height-program]').forEach(b=>b.onclick=()=>open('programme'));
  document.querySelectorAll('[data-height-module]').forEach(b=>b.onclick=()=>open('module',b.dataset.heightModule));
  document.querySelector('[data-height-follow]')?.addEventListener('click',async()=>{
    try { await Promise.all([loadDataset('trainingProgress',true),loadDataset('users',true)]); open('suivi'); }
    catch (_) { alert('Le suivi ne peut pas être chargé. Réessayez.'); }
  });
  document.querySelector('#height-read')?.addEventListener('click',async(event)=>{
    const button=event.currentTarget;
    button.disabled=true;
    const completed={...progress.completed,[lesson.id]:!progress.completed[lesson.id]};
    try {
      await saveTrainingProgress({completedModules:completed,totalModules:10});
      localStorage.setItem(trainingLocalKey('progress'),JSON.stringify(completed));
      renderTraining();
      document.querySelector('#height-save-status').textContent='Lecture enregistrée sur votre compte. Validation pratique distincte.';
    } catch (_) {
      button.disabled=false;
      document.querySelector('#height-save-status').textContent='Enregistrement non confirmé. Vérifiez la connexion puis réessayez.';
    }
  });
};
