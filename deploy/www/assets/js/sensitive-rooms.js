(() => {
  const form = document.querySelector('[data-room-inquiry]');
  if (!form) return;
  document.querySelectorAll('[data-room-service]').forEach(link => {
    link.addEventListener('click', () => { form.elements.prestation.value = link.dataset.roomService; });
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector('[type="submit"]');
    if (button.disabled) return;
    const result = form.querySelector('[data-room-result]');
    const values = Object.fromEntries(new FormData(form).entries());
    const payload = {
      nom: values.nom.trim(), entreprise: values.entreprise.trim(), telephone: values.telephone.trim(), email: values.email.trim(),
      besoin: `${form.dataset.room} — ${values.prestation}`,
      localisation: `${values.pays} — ${values.ville.trim()}`,
      description: values.description.trim(), source: `site-public:${location.pathname}`
    };
    if (!payload.nom || !payload.telephone || !payload.description || !values.ville.trim()) {
      result.textContent = 'Veuillez renseigner les champs obligatoires avec des informations valides.';
      return;
    }
    button.disabled = true;
    result.textContent = 'Envoi en cours…';
    try {
      const response = await fetch('/api/public-inquiries', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const saved = await response.json();
      if (!response.ok || !saved.ok || !saved.inquiryId) throw new Error('Unconfirmed submission');
      form.reset();
      result.textContent = 'Votre demande a été enregistrée. SCR vous recontactera pour préciser votre projet.';
    } catch (_) {
      result.textContent = 'L’enregistrement n’a pas pu être confirmé. Votre saisie est conservée. Contactez SCR au +228 70 28 88 12 pour vérifier la réception avant de renvoyer.';
    } finally { button.disabled = false; }
  });
})();
