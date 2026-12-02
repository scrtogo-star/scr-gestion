(() => {
  const selector = '#interventionPhoto, #assetPhotoBeforeInput, #assetPhotoAfterInput, input[name="deploymentPhotos"]';
  const pickers = new WeakMap();

  function enhance(input) {
    if (pickers.has(input)) return;
    const actions = document.createElement('span');
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center';
    const camera = document.createElement('input');
    camera.type = 'file';
    camera.accept = 'image/*';
    camera.setAttribute('capture', 'environment');
    camera.hidden = true;
    camera.style.display = 'none';
    const status = document.createElement('small');
    status.setAttribute('role', 'status');
    const update = () => {
      const files = camera.files.length ? camera.files : input.files;
      status.textContent = [...files].map(file => file.name).join(', ');
    };
    for (const [text, source] of [['Prendre une photo', camera], ['Choisir un fichier', input]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ghost-button';
      button.textContent = text;
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        source.click();
      });
      actions.append(button);
    }
    input.hidden = true;
    input.style.display = 'none';
    input.after(actions, camera, status);
    input.addEventListener('change', () => {
      if (input.files.length) camera.value = '';
      update();
    });
    camera.addEventListener('change', () => {
      if (camera.files.length) input.value = '';
      update();
    });
    input.form?.addEventListener('reset', () => { status.textContent = ''; });
    pickers.set(input, camera);
  }

  // Read either source without copying FileList objects between native inputs.
  window.SCRPhotoInputs = {
    files(input) {
      const camera = pickers.get(input);
      return camera?.files.length ? camera.files : input.files;
    }
  };
  const refresh = () => document.querySelectorAll(selector).forEach(enhance);
  refresh();
  new MutationObserver(refresh).observe(document.body, { childList: true, subtree: true });
})();
