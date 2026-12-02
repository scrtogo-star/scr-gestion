const crmView = { tab:'pipeline', search:'', stage:'', mine:false, page:0, selected:'', team:[], tasks:[], error:'', quoteOpen:false };
const crmStages = {new:'Nouveau prospect',qualified:'Besoin qualifié',preparing:'Offre en préparation',sent:'Offre envoyée',negotiation:'Négociation',won:'Gagné',lost:'Perdu'};
function crmData(item) {
  try { return typeof item?.crm === 'string' ? JSON.parse(item.crm) : item?.crm || {}; } catch { return {}; }
}
function crmStage(item) {
  return crmData(item).stage || ({'A chiffrer':'new','Devis a preparer':'preparing','Devis envoye':'sent','Accepte':'won','Refuse':'lost','Facture envoyee':'won','Cloture':'won'}[item.status] || 'new');
}
function crmOwner(id) { return crmView.team.find(u=>u.id===id)?.name || 'Non affecté'; }
function crmOptions(values,selected) {return Object.entries(values).map(([k,v])=>`<option value="${escapeHtml(k)}" ${k===selected?'selected':''}>${escapeHtml(v)}</option>`).join('');}
function renderCrmCommercial() {
  if (!roleCanSeeCommercial()) return;
  const root=document.querySelector('#view');
  if(crmView.userId !== state.user.id) {
    Object.assign(crmView,{userId:state.user.id,teamLoaded:false,team:[],tasks:[],selected:'',search:'',mine:false,page:0});
  }
  if(!crmView.teamLoaded) {
    root.innerHTML='<p role="status">Chargement du suivi commercial…</p>';
    const userId=state.user.id;
    Promise.all([api('/api/crm/team'),api('/api/crm/tasks')]).then(([team,tasks])=>{
      if(state.user?.id!==userId)return;
      crmView.team=team.users;crmView.tasks=tasks.tasks;crmView.teamLoaded=true;
      if(state.view==='commercial')renderCrmCommercial();
    }).catch(e=>{if(state.view==='commercial'){root.textContent=e.message;const retry=document.createElement('button');retry.textContent='Réessayer';retry.onclick=renderCrmCommercial;root.append(retry);}});
    return;
  }
  root.innerHTML=`<section class="crm-shell"><header class="crm-header"><h2>Commercial</h2><button type="button" data-crm-new>Nouvelle opportunité</button></header>
    <nav class="crm-tabs" aria-label="Vues commerciales">${[['pipeline','Opportunités'],['today','Relances'],['quotes','Devis']].map(([k,v])=>`<button type="button" class="secondary" aria-pressed="${crmView.tab===k}" data-crm-tab="${k}">${v}</button>`).join('')}</nav>
    <p id="crm-message" role="status">${escapeHtml(crmView.error)}</p><div id="crm-content"></div></section>`;
  root.querySelectorAll('[data-crm-tab]').forEach(b=>b.onclick=()=>{crmView.tab=b.dataset.crmTab;crmView.selected='';crmView.quoteOpen=false;renderCrmCommercial();});
  root.querySelector('[data-crm-new]').onclick=()=>openCrmOpportunityForm();
  const content=root.querySelector('#crm-content');
  if(crmView.tab==='quotes') renderCrmQuotes(content);
  else if(crmView.selected) void renderCrmDossier(content,crmView.selected);
  else if(crmView.tab==='today') renderCrmTasks(content);
  else renderCrmPipeline(content);
}
function renderCrmPipeline(target) {
  const filtered=state.opportunities.filter(o=>(!crmView.stage||crmStage(o)===crmView.stage)&&(!crmView.mine||crmData(o).ownerId===state.user.id)&&[o.client,o.contactEmail,crmData(o).contactName,crmData(o).need].join(' ').toLowerCase().includes(crmView.search.toLowerCase()));
  const pages=Math.max(1,Math.ceil(filtered.length/20));crmView.page=Math.min(crmView.page,pages-1);
  target.innerHTML=`<div class="toolbar"><label>Recherche<input data-crm-search value="${escapeHtml(crmView.search)}" placeholder="Entreprise, contact, besoin"></label><label>Étape<select data-crm-stage><option value="">Toutes les étapes</option>${crmOptions(crmStages,crmView.stage)}</select></label><label><input type="checkbox" data-crm-mine ${crmView.mine?'checked':''}> Mes affaires</label></div>
    <div class="crm-table"><table><thead><tr><th>Entreprise / Contact</th><th>Étape</th><th>Montant estimé</th><th>Responsable</th><th>Prochaine action</th><th>Échéance</th><th></th></tr></thead><tbody>${filtered.slice(crmView.page*20,crmView.page*20+20).map(o=>`<tr><td><strong>${escapeHtml(o.client)}</strong><br><small>${escapeHtml(crmData(o).contactName||o.contactEmail||'')}</small></td><td>${escapeHtml(crmStages[crmStage(o)])}</td><td>${formatMoney(o.amount)}</td><td>${escapeHtml(crmOwner(crmData(o).ownerId))}</td><td>${escapeHtml(crmData(o).nextAction||'À définir')}</td><td>${escapeHtml(o.nextFollowUp||'—')}</td><td><button class="secondary" data-crm-open="${escapeHtml(o.id)}">Ouvrir</button></td></tr>`).join('')||'<tr><td colspan="7">Aucune opportunité.</td></tr>'}</tbody></table></div>
    <div class="toolbar"><button class="secondary" data-crm-prev ${crmView.page===0?'disabled':''}>Précédent</button><span>${filtered.length} affaires · Page ${crmView.page+1}/${pages}</span><button class="secondary" data-crm-next ${crmView.page+1===pages?'disabled':''}>Suivant</button></div>`;
  target.querySelector('[data-crm-search]').oninput=e=>{const pos=e.target.selectionStart;crmView.search=e.target.value;crmView.page=0;renderCrmPipeline(target);const input=target.querySelector('[data-crm-search]');input.focus();input.setSelectionRange(pos,pos);};
  target.querySelector('[data-crm-stage]').onchange=e=>{crmView.stage=e.target.value;crmView.page=0;renderCrmPipeline(target);};
  target.querySelector('[data-crm-mine]').onchange=e=>{crmView.mine=e.target.checked;crmView.page=0;renderCrmPipeline(target);};
  target.querySelector('[data-crm-prev]').onclick=()=>{crmView.page--;renderCrmPipeline(target);};
  target.querySelector('[data-crm-next]').onclick=()=>{crmView.page++;renderCrmPipeline(target);};
  bindCrmOpen(target);
}
function bindCrmOpen(target) {target.querySelectorAll('[data-crm-open]').forEach(b=>b.onclick=()=>{crmView.selected=b.dataset.crmOpen;renderCrmCommercial();});}
function openCrmOpportunityForm(item={}) {
  const d=crmData(item),dialog=document.createElement('dialog');dialog.className='crm-dialog';
  dialog.innerHTML=`<form class="crm-form"><h2>${item.id?'Modifier l’opportunité':'Nouvelle opportunité'}</h2>
    <label>Entreprise / Prospect<input name="client" required value="${escapeHtml(item.client||'')}"></label>
    <div class="crm-fields"><label>Interlocuteur<input name="contactName" value="${escapeHtml(d.contactName||'')}"></label><label>Téléphone<input type="tel" name="phone" value="${escapeHtml(d.phone||'')}"></label><label>E-mail<input type="email" name="contactEmail" value="${escapeHtml(item.contactEmail||'')}"></label><label>Responsable<select name="ownerId"><option value="">Non affecté</option>${crmOptions(Object.fromEntries(crmView.team.map(u=>[u.id,u.name])),d.ownerId||state.user.id)}</select></label><label>Étape<select name="stage">${crmOptions(crmStages,crmStage(item))}</select></label><label>Montant estimé (FCFA)<input name="amount" type="number" min="0" step="1" value="${Number(item.amount||0)}"></label></div>
    <label>Besoin exprimé<textarea name="need" maxlength="2000">${escapeHtml(d.need||'')}</textarea></label><label>Prochaine action<input name="nextAction" value="${escapeHtml(d.nextAction||'')}"></label><label>Date de relance<input type="date" name="nextFollowUp" value="${escapeHtml(item.nextFollowUp||'')}"></label><label>Motif de perte (si perdu)<input name="lossReason" value="${escapeHtml(d.lossReason||'')}"></label>
    <p role="status"></p><div class="row-actions"><button type="submit">Enregistrer</button><button type="button" class="secondary" data-cancel>Annuler</button></div></form>`;
  document.body.append(dialog);dialog.showModal();dialog.onclose=()=>dialog.remove();dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
  dialog.querySelector('form').onsubmit=async e=>{
    e.preventDefault();const button=dialog.querySelector('[type=submit]');if(button.disabled)return;button.disabled=true;
    const data=Object.fromEntries(new FormData(e.currentTarget));
    const status={new:'A chiffrer',qualified:'A chiffrer',preparing:'Devis a preparer',sent:'Devis envoye',negotiation:'Devis envoye',won:'Accepte',lost:'Refuse'}[data.stage];
    try {
      const result=await api(item.id?`/api/commercial/${encodeURIComponent(item.id)}`:'/api/commercial',{method:item.id?'PATCH':'POST',body:JSON.stringify({...item,client:data.client,contactEmail:data.contactEmail,amount:data.amount,status,nextFollowUp:data.nextFollowUp,crm:Object.fromEntries(['contactName','phone','ownerId','stage','need','nextAction','lossReason'].map(k=>[k,data[k]]))})});
      state.opportunities=[result.opportunity,...state.opportunities.filter(o=>o.id!==result.opportunity.id)];crmView.selected=result.opportunity.id;crmView.tab='pipeline';dialog.close();renderCrmCommercial();
    }catch(error){dialog.querySelector('[role=status]').textContent=error.message;}finally{button.disabled=false;}
  };
}
async function renderCrmDossier(target,id) {
  const o=state.opportunities.find(o=>o.id===id);if(!o){crmView.selected='';renderCrmCommercial();return;}
  const d=crmData(o),quotes=state.quotes.filter(q=>q.opportunityId===id&&!q.archived);
  target.innerHTML=`<div class="toolbar"><button class="secondary" data-crm-back>Retour à la liste</button><button class="secondary" data-crm-edit>Modifier</button><button data-crm-quote>Préparer un devis</button></div>
    <h2>${escapeHtml(o.client)}</h2><p>${escapeHtml(crmStages[crmStage(o)])} · ${escapeHtml(crmOwner(d.ownerId))}</p><p>${escapeHtml([d.contactName,d.phone,o.contactEmail].filter(Boolean).join(' · '))}</p>
    <div class="crm-fields"><section><h3>Besoin</h3><p class="crm-text">${escapeHtml(d.need||'Non renseigné')}</p></section><section><h3>Prochaine action</h3><p>${escapeHtml(d.nextAction||'À définir')} · ${escapeHtml(o.nextFollowUp||'Sans échéance')}</p></section></div>
    ${o.notes?`<details><summary>Notes internes existantes</summary><p class="crm-text">${escapeHtml(o.notes)}</p></details>`:''}
    <h3>Devis liés</h3><div class="row-actions">${quotes.map(q=>`<button class="secondary" data-crm-linked="${escapeHtml(q.id)}">${escapeHtml(q.quoteNumber)} · ${escapeHtml(quoteStatusLabel(q.status))}</button>`).join('')||'<p>Aucun devis lié.</p>'}</div>
    <h3>Notes et suivi <small>Interne SCR</small></h3><form id="crm-activity" class="crm-form"><div class="crm-fields"><label>Type<select name="kind">${crmOptions({note:'Note interne',call:'Appel',meeting:'Rendez-vous',email:'E-mail échangé',task:'Relance / tâche'},'note')}</select></label><label data-task hidden>Échéance<input type="date" name="dueDate"></label><label data-task hidden>Responsable<select name="assignedUserId"><option value="">Choisir</option>${crmOptions(Object.fromEntries(crmView.team.map(u=>[u.id,u.name])),d.ownerId||state.user.id)}</select></label></div><label>Compte rendu / Action<textarea name="body" required maxlength="4000"></textarea></label><p role="status"></p><button type="submit">Ajouter au suivi</button></form><div id="crm-history" aria-live="polite">Chargement du suivi…</div>`;
  target.querySelector('[data-crm-back]').onclick=()=>{crmView.selected='';renderCrmCommercial();};
  target.querySelector('[data-crm-edit]').onclick=()=>openCrmOpportunityForm(o);
  target.querySelector('[data-crm-quote]').onclick=()=>{state.quoteEditId='';crmView.tab='quotes';crmView.quoteOpen=true;renderCrmCommercial();const select=document.querySelector('#quoteOpportunity');select.value=id;select.dispatchEvent(new Event('change'));};
  target.querySelectorAll('[data-crm-linked]').forEach(b=>b.onclick=()=>{state.quoteEditId=b.dataset.crmLinked;crmView.tab='quotes';crmView.quoteOpen=true;renderCrmCommercial();});
  const form=target.querySelector('form');form.elements.kind.onchange=()=>{const task=form.elements.kind.value==='task';form.querySelectorAll('[data-task]').forEach(el=>el.hidden=!task);form.elements.dueDate.required=task;form.elements.assignedUserId.required=task;};
  form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button');if(button.disabled)return;button.disabled=true;
    form.dataset.id ||= crypto.randomUUID();
    try {await api(`/api/crm/opportunities/${encodeURIComponent(id)}/activities`,{method:'POST',body:JSON.stringify({...Object.fromEntries(new FormData(form)),id:form.dataset.id})});
      form.reset();delete form.dataset.id;form.elements.kind.onchange();form.querySelector('[role=status]').textContent='Ajout enregistré.';await loadHistory();
      try{crmView.tasks=(await api('/api/crm/tasks')).tasks;}catch{}
    }catch(error){form.querySelector('[role=status]').textContent=error.message;}finally{button.disabled=false;}};
  async function loadHistory(){
    const history=target.querySelector('#crm-history');
    try{const {activities}=await api(`/api/crm/opportunities/${encodeURIComponent(id)}/activities`);if(!target.isConnected)return;
      history.innerHTML=activities.map(a=>`<article class="crm-entry"><strong>${escapeHtml(({note:'Note',call:'Appel',meeting:'Rendez-vous',email:'Échange e-mail',task:'Relance'})[a.kind])}</strong><small>${escapeHtml(a.authorName)} · ${escapeHtml(formatDateTime(a.createdAt))}</small><p class="crm-text">${escapeHtml(a.body)}</p>${a.kind==='task'?`<p>${escapeHtml(a.dueDate)} · ${escapeHtml(crmOwner(a.assignedUserId))} · ${a.completedAt?'Terminée':'À faire'}</p>${!a.completedAt?`<button class="secondary" data-crm-complete="${escapeHtml(a.id)}">Marquer terminée</button>`:''}`:''}</article>`).join('')||'<p>Aucun échange enregistré.</p>';
      history.querySelectorAll('[data-crm-complete]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await api(`/api/crm/opportunities/${encodeURIComponent(id)}/activities/${encodeURIComponent(b.dataset.crmComplete)}`,{method:'PATCH',body:JSON.stringify({completed:true})});await loadHistory();crmView.tasks=(await api('/api/crm/tasks')).tasks;}catch(e){b.disabled=false;form.querySelector('[role=status]').textContent=e.message;}});
    }catch(e){if(history)history.textContent=e.message;}
  }
  await loadHistory();
}
function renderCrmTasks(target) {
  const today=new Date().toISOString().slice(0,10);
  const tasks=crmView.tasks.filter(t=>!crmView.mine||t.assignedUserId===state.user.id);
  const followups=state.opportunities.filter(o=>o.nextFollowUp&&!['won','lost'].includes(crmStage(o))&&(!crmView.mine||crmData(o).ownerId===state.user.id));
  target.innerHTML=`<div class="toolbar"><label><input type="checkbox" data-task-mine ${crmView.mine?'checked':''}> Mes relances</label><button class="secondary" data-task-refresh>Actualiser</button></div><h3>Relances et prochaines actions</h3><div class="crm-table"><table><thead><tr><th>Échéance</th><th>Entreprise</th><th>Action</th><th>Responsable</th><th></th></tr></thead><tbody>${[...tasks.map(t=>({id:t.opportunityId,date:t.dueDate,client:t.client,body:t.body,owner:t.assignedUserId})),...followups.map(o=>({id:o.id,date:o.nextFollowUp,client:o.client,body:crmData(o).nextAction||'Relance opportunité',owner:crmData(o).ownerId}))].sort((a,b)=>a.date.localeCompare(b.date)).map(t=>`<tr><td>${escapeHtml(t.date)} ${t.date<today?'· En retard':t.date===today?'· Aujourd’hui':''}</td><td>${escapeHtml(t.client)}</td><td>${escapeHtml(t.body)}</td><td>${escapeHtml(crmOwner(t.owner))}</td><td><button class="secondary" data-crm-open="${escapeHtml(t.id)}">Ouvrir</button></td></tr>`).join('')||'<tr><td colspan="5">Aucune relance planifiée.</td></tr>'}</tbody></table></div>`;
  target.querySelector('[data-task-mine]').onchange=e=>{crmView.mine=e.target.checked;renderCrmTasks(target);};
  target.querySelector('[data-task-refresh]').onclick=async()=>{try{crmView.tasks=(await api('/api/crm/tasks')).tasks;renderCrmTasks(target);}catch(e){document.querySelector('#crm-message').textContent=e.message;}};
  bindCrmOpen(target);
}
function renderCrmQuotes(target) {
  if(crmView.quoteOpen){target.innerHTML=`<button class="secondary" data-quotes-back>Retour aux devis</button><section id="quoteModule">${quoteBuilderHtml()}</section>`;bindQuoteBuilder();target.querySelector('[data-quotes-back]').onclick=()=>{crmView.quoteOpen=false;renderCrmCommercial();};return;}
  const rows=state.quotes.filter(q=>!q.archived&&[q.quoteNumber,q.client,q.subject].join(' ').toLowerCase().includes(crmView.search.toLowerCase()));
  const pages=Math.max(1,Math.ceil(rows.length/20));crmView.page=Math.min(crmView.page,pages-1);
  target.innerHTML=`<div class="toolbar"><label>Recherche<input data-quote-search value="${escapeHtml(crmView.search)}"></label><button data-quote-new>Nouveau devis</button></div><div class="crm-table"><table><thead><tr><th>Référence</th><th>Entreprise</th><th>Objet</th><th>Statut</th><th>Total</th><th></th></tr></thead><tbody>${rows.slice(crmView.page*20,crmView.page*20+20).map(q=>`<tr><td>${escapeHtml(q.quoteNumber)}</td><td>${escapeHtml(q.client)}</td><td>${escapeHtml(q.subject)}</td><td>${escapeHtml(quoteStatusLabel(q.status))}</td><td>${quoteAmountLabel(q)}</td><td><button class="secondary" data-quote-open="${escapeHtml(q.id)}">Ouvrir</button><button class="secondary" data-pdf-quote="${escapeHtml(q.id)}">PDF</button></td></tr>`).join('')||'<tr><td colspan="6">Aucun devis.</td></tr>'}</tbody></table></div><div class="toolbar"><button class="secondary" data-prev ${crmView.page===0?'disabled':''}>Précédent</button><span>Page ${crmView.page+1}/${pages}</span><button class="secondary" data-next ${crmView.page+1===pages?'disabled':''}>Suivant</button></div>`;
  target.querySelector('[data-quote-new]').onclick=()=>{state.quoteEditId='';crmView.quoteOpen=true;renderCrmCommercial();};
  target.querySelector('[data-quote-search]').oninput=e=>{const pos=e.target.selectionStart;crmView.search=e.target.value;crmView.page=0;renderCrmQuotes(target);const input=target.querySelector('[data-quote-search]');input.focus();input.setSelectionRange(pos,pos);};
  target.querySelector('[data-prev]').onclick=()=>{crmView.page--;renderCrmQuotes(target);};target.querySelector('[data-next]').onclick=()=>{crmView.page++;renderCrmQuotes(target);};
  target.querySelectorAll('[data-quote-open]').forEach(b=>b.onclick=()=>{state.quoteEditId=b.dataset.quoteOpen;crmView.quoteOpen=true;renderCrmCommercial();});bindQuoteDocumentActions();
}
