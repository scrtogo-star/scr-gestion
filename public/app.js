const state = {
  user: null,
  users: [],
  userRoles: [],
  baseRoles: [],
  reports: [],
  clients: [],
  sites: [],
  equipmentAssets: [],
  opportunities: [],
  catalog: [],
  quoteCatalog: [],
  invoiceCatalog: [],
  spareParts: [],
  quotes: [],
  invoices: [],
  purchaseOrders: [],
  suppliers: [],
  supplierEditId: "",
  stockReceipts: null,
  stockReceiptPage: 1,
  stockReceiptTotal: 0,
  expenses: [],
  expenseEditing: null,
  expensePage: 1,
  expensePaymentFilter: '',
  eaieItems: [],
  eaieThresholds: { low: 20, medium: 50, high: 80 },
  eaieFormOpen: false,
  planningItems: [],
  workshopItems: [],
  workshopOrders: [],
  workshopOrderItems: [],
  workflowTasks: [],
  dossierEvents: [],
  personnelBadges: [],
  clientPortalAccess: [],
  clientPortalGrants: [],
  trainingProgress: [],
  loadedDatasets: {},
  loadingDatasets: {},
  personnelTab: "personnel",
  selectedPersonnelUserId: "",
  planningEditId: "",
  workshopEditId: "",
  workshopTab: "orders",
  workshopStatusFilter: "",
  selectedWorkshopOrderId: "",
  selectedWorkshopOrderItemId: "",
  selectedWorkshopItemIds: [],
  workshopBatchModal: false,
  accountingTab: "pilotage",
  accountingSearch: "",
  accountingStatusFilter: "all",
  accountingSelectedClientId: "",
  accountingClientCatalog: [],
  accountingCatalogClientLoaded: "",
  accountingCatalogEditId: "",
  accountingImport: {
    kind: "clients",
    fileName: "",
    headers: [],
    rows: [],
    mapped: [],
    message: "",
    importing: false
  },
  dashboardTab: "direction",
  dashboardEquipmentFilter: "all",
  dashboardMonthFilter: "",
  actionContext: null,
  globalSearchOpen: false,
  globalSearchQuery: "",
  planningQuickFilter: "",
  reportQuickFilter: "",
  commercialQuickFilter: "",
  equipmentQuickFilter: "",
  clientsSitesQuickFilter: "",
  view: "reports",
  scrQrAssetId: "SCR-EXT-0001",
  selectedEquipmentAssetCode: "",
  equipmentEditAssetCode: "",
  reportPrefillAssetCode: "",
  equipmentSearch: "",
  equipmentFamilyFilter: "",
  equipmentClientFilter: "",
  equipmentSiteFilter: "",
  equipmentZoneFilter: "",
  equipmentStatusFilter: "",
  equipmentHistoryFilter: "all",
  reportSearch: "",
  reportStatusFilter: "all",
  reportTypeFilter: "all",
  reportClientFilter: "all",
  reportSiteFilter: "all",
  reportPeriodFilter: "all",
  reportTechnicianFilter: "all",
  selectedReportId: "",
  reportConsolidationClient: "",
  reportConsolidationDate: "",
  reportConsolidationEndDate: "",
  reportConsolidationType: "",
  reportConsolidationCampaign: "",
  reportConsolidationExcluded: [],
  reportConsolidationSite: "",
  scrQrChecks: {},
  commercialEditId: "",
  selectedClientId: "",
  client360Tab: "resume",
  clientEditId: "",
  siteEditId: "",
  clientsSitesTab: "clients",
  clientsSearch: "",
  clientsStatusFilter: "active",
  sitesSearch: "",
  sitesClientFilter: "all",
  sitesStatusFilter: "active",
  sitesPage: 1,
  clientSiteModal: "",
  trainingTab: "programme",
  trainingPathSlug: "scr-gestion-scr-code",
  trainingLessonId: "connexion",
  personnelBadgeModal: "",
  personnelBadgeEditId: "",
  personnelBadgeUserId: "",
  userEditId: "",
  roleEditId: "",
  quoteEditId: "",
  invoiceEditId: "",
  purchaseOrderEditId: "",
  currentReportType: "maintenance",
  reportPrefillPlanningId: "",
  photos: [],
  anomalyItems: [],
  environmentalItems: [],
  equipmentItems: [],
  sectionFiles: {
    summary: [],
    anomalies: [],
    recommendations: []
  },
  signature: ""
};

const app = document.querySelector("#app");
const DEFAULT_TAX_RATE = 0.18;
const deferredSearchRenders = new Map();
const FINANCIAL_PDF_TEMPLATES = [
  { id: "standard", label: "Standard sobre", description: "Devis/facture courant, compact et institutionnel." },
  { id: "institutionnel", label: "Institutionnel SCR", description: "Entete rouge/noir inspire du modele SCR fourni." },
  { id: "services", label: "Services & offre technique", description: "Pied de page services, adapte aux offres detaillees." }
];
const EQUIPMENT_TYPE_CAPACITY_OPTIONS = globalThis.SCR_EQUIPMENT_TYPES;
function financialPdfTemplateOptionsHtml(selected = "standard") {
  const current = FINANCIAL_PDF_TEMPLATES.some((template) => template.id === selected) ? selected : "standard";
  return FINANCIAL_PDF_TEMPLATES
    .map((template) => `<option value="${template.id}" ${current === template.id ? "selected" : ""}>${escapeHtml(template.label)}</option>`)
    .join("");
}
const PAYMENT_TERM_TEMPLATES = [
  {
    id: "client",
    label: "Conditions du client",
    text: ""
  },
  {
    id: "standard",
    label: "Standard SCR",
    text: "Pour vos règlements, veuillez libeller les chèques à l'ordre de SCR s.a.r.l. Vous avez également la possibilité de payer par virement bancaire. Pour tout paiement effectué après la date d'échéance, une pénalité de un pour cent (1%) par mois sera appliquée sur le montant dû. Merci pour votre confiance."
  },
  {
    id: "reception",
    label: "Paiement a reception",
    text: "Paiement a reception de facture, par virement ou cheque au nom de SCR SARL."
  },
  {
    id: "30-days",
    label: "Paiement a 30 jours",
    text: "Paiement a 30 jours date de facture, par virement ou cheque au nom de SCR SARL."
  },
  {
    id: "30-days-end-month",
    label: "30 jours fin de mois",
    text: "Paiement a 30 jours fin de mois, sous reserve d'acceptation du dossier par SCR SARL."
  },
  {
    id: "deposit-balance",
    label: "Acompte puis solde",
    text: "Acompte de 50% a la commande. Solde de 50% payable a la livraison, a la fin des travaux ou avant remise du rapport final."
  },
  {
    id: "maintenance-contract",
    label: "Contrat de maintenance",
    text: "Facturation selon le contrat de maintenance en vigueur. Paiement suivant les conditions contractuelles convenues avec le client."
  },
  {
    id: "custom",
    label: "Personnalise",
    text: ""
  }
];
function paymentTermsTemplateOptionsHtml() {
  return `
    <option value="">Choisir un modèle</option>
    ${PAYMENT_TERM_TEMPLATES.map((template) => `<option value="${escapeHtml(template.id)}">${escapeHtml(template.label)}</option>`).join("")}
  `;
}
const MAX_UPLOAD_FILE_SIZE = 18 * 1024 * 1024;
const CLIENT_IDLE_LIMIT_MS = 30 * 60 * 1000;
let inactivityTimer = null;
let inactivityWatchStarted = false;
let dashboardChartsLoadPromise = null;
let renderViewSequence = 0;
let globalSearchShortcutBound = false;
const COMPANY_INFO = {
  name: "SCR SARL",
  email: "administration@scrtogo.com",
  website: "www.scrtogo.com",
  phone: "+228 70 28 88 12 / +228 96 62 08 08"
};
const TRAINING_MODULE_SLUGS = {
  connexion: "connexion-accueil-technicien",
  qr: "scan-qr-dossier-equipement",
  controle: "controle-terrain",
  rapport: "rapport-signature-client",
  atelier: "atelier-scr",
  qualite: "qualite-des-donnees",
  "a150-bruit-fuite": "a150-comprendre-bruit-fuite",
  "a150-prise-main": "a150-prise-en-main",
  "a150-microphones": "a150-maitriser-microphones",
  "a150-prelocalisation": "a150-prelocalisation-hydrants",
  "a150-localisation-sol": "a150-localisation-precise-sol",
  "a150-filtres": "a150-utilisation-filtres",
  "a150-ria": "a150-recherche-fuite-reseau-ria",
  "a150-reseau-complet": "a150-exercice-reseau-incendie-complet",
  "a150-cas-difficiles": "a150-cas-difficiles",
  "a150-pvc-pehd": "a150-pvc-pehd",
  "a150-methodologie": "a150-methodologie-scr-intervention",
  "a150-rapport": "a150-rapport-scr"
};
const TRAINING_PATH_SLUG = "scr-gestion-scr-code";
const TRAINING_A150_PATH_SLUG = "recherche-acoustique-fuites-aquaphon-a150";
const TRAINING_HEIGHT_PATH_SLUG = "travail-hauteur-portiques-rtg";
for (const module of window.SCR_HEIGHT_COURSE?.modules || []) TRAINING_MODULE_SLUGS[module.id] = module.id;
const REPORT_STATUS_LABELS = {
  "Brouillon": "Brouillon",
  "Soumis validation": "Soumis pour validation",
  "Valide": "Validé",
  "Correction demandee": "Correction demandée"
};
const REPORT_PRINT_OPTIONS = [
  {
    id: "client-summary",
    label: "Synthèse client",
    description: "Rapport court : synthèse, anomalies prioritaires, conclusion.",
    audience: "client"
  },
  {
    id: "client-complete",
    label: "Client complet",
    description: "Rapport client avec annexe détaillée des équipements.",
    audience: "client"
  },
  {
    id: "client-photos",
    label: "Client complet avec photos",
    description: "Registre détaillé et annexe des autres photos jointes au rapport.",
    audience: "client"
  },
  {
    id: "anomalies",
    label: "Actions correctives + photos",
    description: "Emplacements, actions recommandées et photos des équipements concernés.",
    audience: "client"
  },
  {
    id: "register",
    label: "Registre équipements",
    description: "Annexe complète des équipements contrôlés.",
    audience: "client"
  },
  {
    id: "internal",
    label: "Interne SCR",
    description: "Version complète pour suivi interne SCR.",
    audience: "internal"
  }
];
const QUOTE_STATUSES = ["Brouillon", "En attente validation DG", "Valide", "Envoye au client", "Accepte", "Refuse", "Annule"];
const INVOICE_STATUSES = ["Brouillon", "En attente validation", "Correction demandee", "Validee", "PDF genere", "Deposee chez le client", "Dechargee / Receptionnee", "En attente de paiement", "Paiement partiel", "Payee", "En retard", "Litige", "Annulee"];
const BADGE_STATUSES = {
  actif: "Actif",
  suspendu: "Suspendu",
  expire: "Expiré",
  perdu: "Perdu",
  desactive: "Désactivé"
};
const SCR_QR_SEVERITIES = [
  { score: 0, label: "Conforme", color: "#15803d", description: "Aucun écart détecté. Équipement opérationnel.", actions: ["Conserver l'équipement en service.", "Programmer la prochaine vérification selon l'échéance."] },
  { score: 1, label: "À corriger", color: "#b45309", description: "Écart mineur n'affectant pas immédiatement la sécurité.", actions: ["Corriger lors du prochain passage.", "Tracer l'observation dans l'historique équipement."] },
  { score: 2, label: "Maintenance requise", color: "#2563eb", description: "Écart important nécessitant une intervention planifiée.", actions: ["Créer une action de maintenance.", "Informer le responsable de site.", "Prévoir les pièces ou consommables nécessaires."] },
  { score: 3, label: "Hors service", color: "#B71C1C", description: "Écart critique rendant l'équipement non opérationnel ou dangereux.", actions: ["Retirer l'équipement du service.", "Préparer une remise en conformité urgente.", "Prévoir un équipement de remplacement si nécessaire."] },
  { score: 4, label: "À remplacer", color: "#202326", description: "Équipement définitivement non conforme ou en fin de vie.", actions: ["Créer une recommandation de remplacement.", "Transmettre l'opportunité au commercial.", "Archiver l'ancien équipement après restitution ou destruction."] }
];
const SCR_QR_CONTROL_POINTS = [
  { key: "pressure", label: "Pression", defaultScore: 0 },
  { key: "hose", label: "Flexible", defaultScore: 0 },
  { key: "pin", label: "Goupille / scellé", defaultScore: 0 },
  { key: "body", label: "Corps / cuve", defaultScore: 0 },
  { key: "signage", label: "Signalisation", defaultScore: 0 },
  { key: "qr", label: "Étiquette QR Code", defaultScore: 0 },
  { key: "maintenance", label: "Date maintenance", defaultScore: 0 },
  { key: "access", label: "Accessibilité", defaultScore: 0 }
];
const SCR_QR_FALLBACK_ASSETS = [
  { id: "SCR-EXT-0001", client: "Clinique Saint-Laurent", site: "Bloc urgence - Couloir nord", type: "Extincteur poudre ABC", capacity: "6 kg", brand: "Desautel", lastVisit: "2026-01-12", history: "Recharge 2025, contrôle semestriel 2026" },
  { id: "SCR-EXT-0002", client: "AGL Togo", site: "Magasin logistique", type: "Extincteur CO2", capacity: "5 kg", brand: "Sicli", lastVisit: "2026-03-04", history: "Contrôle pression OK, support remplacé" },
  { id: "SCR-EXT-0003", client: "PIA", site: "Local électrique", type: "Extincteur CO2", capacity: "2 kg", brand: "Eurofeu", lastVisit: "2025-12-18", history: "Observation : signalisation à renforcer" }
];

const REPORT_TYPES = {
  maintenance: {
    label: "Maintenance preventive",
    fields: [
      ["famillesEquipements", "Equipements concernes", "Extincteurs, RIA, hydrants, SSI, pompes, FM-200"],
      ["travauxRealises", "Travaux realises", "Controle, nettoyage, essai, recharge, remplacement"],
      ["piecesRemplacees", "Pieces remplacees", "Joints, flexibles, batteries, cartouches, consommables"],
      ["resultatGeneral", "Resultat general", "Conforme, non conforme, a surveiller"]
    ]
  },
  depannage: {
    label: "Depannage",
    fields: [
      ["heureAppel", "Heure d'appel", "Ex: 08:35"],
      ["diagnostic", "Diagnostic", "Symptome, defaut, code alarme"],
      ["causePanne", "Cause de la panne", "Usure, fuite, alimentation, mauvaise manipulation"],
      ["remiseService", "Equipement remis en service", "Oui, non, partiel avec reserve"]
    ]
  },
  installation: {
    label: "Installation",
    fields: [
      ["materielInstalle", "Materiel installe", "Designation, marque, modele"],
      ["quantites", "Quantites", "Nombre d'equipements poses"],
      ["emplacements", "Emplacements", "Zones, locaux, reperes"],
      ["testsRealises", "Tests realises", "Essai fonctionnel, pression, alarme, reception"]
    ]
  },
  deploiement: {
    label: "Déploiement",
    fields: [
      ["equipementsDeployes", "Equipements deployes", "Types, references et quantites"],
      ["zonesDeploiement", "Zones de deploiement", "Batiments, locaux, emplacements provisoires ou definitifs"],
      ["qrCodes", "QR codes affectes", "Codes poses, etiquettes remplacees, anomalies QR"],
      ["validationDeploiement", "Validation du deploiement", "Controle final, reserve client, reste a faire"]
    ]
  },
  visite_chantier: {
    label: "Visite chantier",
    fields: [
      ["objetVisite", "Objet de la visite", "Suivi chantier, controle avancement, reunion technique"],
      ["zonesVisitees", "Zones visitees", "Batiments, locaux, secteurs, zones d'acces"],
      ["constats", "Constats principaux", "Avancement, points bloques, risques, ecarts"],
      ["actionsSuite", "Actions a suivre", "Travaux a planifier, decision client, prochaine visite"]
    ]
  },
  audit_incendie: {
    label: "Audit securite incendie",
    fields: [
      ["zonesAuditees", "Zones auditees", "Locaux, issues, stockage, parking, atelier"],
      ["risquesConstates", "Risques constates", "Absence extincteur, signalisation, RIA, SSI"],
      ["prioriteGlobale", "Priorite globale", "Critique, majeure, mineure"],
      ["actionsPrioritaires", "Actions prioritaires", "Mesures immediates conseillees"]
    ]
  },
  visite_technique: {
    label: "Visite technique avant devis",
    fields: [
      ["besoinClient", "Besoin du client", "Projet, probleme, demande exprimee"],
      ["mesures", "Mesures et releves", "Dimensions, quantites, distances, pressions"],
      ["contraintes", "Contraintes", "Acces, horaires, hauteur, energie, travaux prealables"],
      ["solutionsProposees", "Solutions proposees", "Options techniques a chiffrer"]
    ]
  },
  livraison: {
    label: "Livraison / remise client",
    fields: [
      ["materielLivre", "Materiel livre", "Equipements, pieces, quantites, references"],
      ["etatLivraison", "Etat a la livraison", "Conforme, reserve, manquant, a completer"],
      ["personneReception", "Reception client", "Nom, fonction, service"],
      ["reservesLivraison", "Reserves ou remarques", "Reserve client, reste a livrer, prochaine action"]
    ]
  },
  fuite_eau: {
    label: "Recherche de fuite d'eau",
    fields: [
      ["zoneInspectee", "Zone inspectee", "Reseau, conduite, regard, local"],
      ["methodeUtilisee", "Methode utilisee", "Aquaphon, ecoute, pression, inspection visuelle"],
      ["profondeurEstimee", "Profondeur estimee", "Ex: 80 cm"],
      ["conclusionFuite", "Conclusion", "Fuite localisee, suspicion, non detectee"]
    ]
  },
  essais: {
    label: "Essais et mesures",
    fields: [
      ["typeEssai", "Type d'essai", "Pompe, hydrant, pression, debit, tube Pitot, SSI"],
      ["valeursMesurees", "Valeurs mesurees", "Pression, debit, tension, temps de reaction"],
      ["conditionsEssai", "Conditions d'essai", "Mode operatoire, duree, configuration"],
      ["resultatEssai", "Resultat d'essai", "Conforme, non conforme, reserve"]
    ]
  },
  formation: {
    label: "Formation",
    fields: [
      ["theme", "Theme", "Manipulation extincteur, evacuation, SSI, EPI"],
      ["participants", "Participants", "Nombre, service, liste jointe"],
      ["exercicesRealises", "Exercices realises", "Manipulation, evacuation, test alarme"],
      ["evaluation", "Evaluation", "Acquis, points faibles, besoin recyclage"]
    ]
  },
  incident_hse: {
    label: "Incident HSE",
    fields: [
      ["incident", "Incident", "Evenement, quasi-accident, accident"],
      ["blessure", "Blessure / dommage", "Personne, materiel, environnement"],
      ["causeProbable", "Cause probable", "Technique, organisationnelle, comportementale"],
      ["mesuresPrises", "Mesures prises", "Secours, isolement, correction immediate"]
    ]
  },
  journalier: {
    label: "Rapport journalier",
    fields: [
      ["tempsPasse", "Temps passe", "Heures chantier, route, attente"],
      ["deplacements", "Deplacements", "Sites visites, kilometres, zones"],
      ["travauxEffectues", "Travaux effectues", "Resume par site ou mission"],
      ["materielConsomme", "Materiel consomme", "Pieces, consommables, outillage"]
    ]
  },
  extincteurs: { label: "Verification extincteurs", legacy: true, fields: [["nombreAppareils", "Nombre d'appareils controles", "Ex: 18"], ["typesAppareils", "Types observes", "Eau, CO2, poudre ABC"], ["elementsVerifies", "Elements verifies", "Pression, goupille, plomb, flexible, support"], ["appareilsARemplacer", "Appareils a remplacer", "References ou emplacements concernes"]] },
  ria: { label: "RIA / tuyaux incendie", legacy: true, fields: [["nombrePostes", "Nombre de postes controles", "Ex: 4"], ["pressionDebit", "Pression / debit", "Resultat d'essai ou observation"], ["etatFlexible", "Etat flexible et lance", "Bon, fuite, usure, corrosion"], ["accessibilite", "Accessibilite", "Degage, obstacle, signalisation"]] },
  alarme: { label: "Alarme incendie / detection", legacy: true, fields: [["centrale", "Centrale", "Marque, zone, etat"], ["pointsTestes", "Points testes", "Detecteurs, declencheurs, sirenes, flashs"], ["defautsTableau", "Defauts au tableau", "Aucun ou detail des defauts"], ["zonesConcernees", "Zones concernees", "Etage, local, secteur"]] },
  desenfumage: { label: "Desenfumage", legacy: true, fields: [["organesTestes", "Organes testes", "Exutoires, ouvrants, volets, coffrets"], ["commande", "Commande", "Manuelle, electrique, pneumatique"], ["resultatEssai", "Resultat d'essai", "Ouverture, fermeture, temps de reaction"], ["blocages", "Blocages ou obstacles", "Aucun ou detail"]] },
  baes: { label: "Eclairage de securite / BAES", legacy: true, fields: [["nombreBlocs", "Nombre de blocs controles", "Ex: 32"], ["testAllumage", "Test allumage", "OK, partiel, defaut"], ["autonomie", "Autonomie / batterie", "OK ou remplacement requis"], ["blocsDefectueux", "Blocs defectueux", "Emplacements"]] },
  compartimentage: { label: "Compartimentage", legacy: true, fields: [["portesControlees", "Portes controlees", "Nombre et zones"], ["fermePortes", "Ferme-portes / ventouses", "Etat et fonctionnement"], ["jointsClapets", "Joints / clapets coupe-feu", "Etat observe"], ["nonConformites", "Non-conformites", "Porte bloquee, jeu, deterioration"]] },
  signalisation: { label: "Plans et signalisation", legacy: true, fields: [["plans", "Plans verifies", "Evacuation, intervention, consignes"], ["pictogrammes", "Pictogrammes verifies", "Extincteurs, RIA, issues, alarme"], ["manquants", "Elements manquants", "Liste ou emplacement"], ["lisibilite", "Lisibilite / emplacement", "OK ou correction requise"]] },
  audit: { label: "Audit securite incendie", legacy: true, fields: [["zonesControlees", "Zones controlees", "Locaux, circulations, reserves"], ["niveauRisque", "Niveau de risque", "Faible, modere, eleve"], ["priorite", "Priorite recommandee", "Immediate, 30 jours, prochaine visite"], ["equipementsManquants", "Equipements manquants", "Observations principales"]] },
  correctif: { label: "Intervention corrective", legacy: true, fields: [["panne", "Panne constatee", "Symptome ou defaut"], ["actionRealisee", "Action realisee", "Reparation, reglage, remplacement"], ["pieces", "Pieces remplacees", "Reference, quantite"], ["resteAFaire", "Reste a faire", "Aucun ou action a planifier"]] }
};

const PLANNING_REPORT_TYPE_MAP = {
  inspection: "maintenance",
  audit: "audit_incendie",
  formation: "formation",
  maintenance: "maintenance",
  deploiement: "deploiement",
  deployment: "deploiement",
  chantier: "visite_chantier",
  visite: "visite_technique",
  livraison: "livraison",
  hse: "incident_hse"
};

const INTERVENTION_STATUS = {
  terminee: "Intervention terminee",
  partielle: "Intervention partielle",
  impossible: "Intervention impossible",
  client_absent: "Client absent",
  acces_refuse: "Acces refuse"
};

const REPORT_TYPE_GUIDES = {
  maintenance: "Controle preventif des extincteurs, RIA, colonnes seches, hydrants, pompes incendie, SSI ou gaz d'extinction.",
  depannage: "Intervention urgente ou panne: diagnostic, cause, reparation, pieces utilisees et remise en service.",
  installation: "Pose d'un nouveau systeme ou equipement avec quantites, emplacements, tests et reserves.",
  deploiement: "Mise en place terrain des equipements, affectation QR, photos, zones et validation client.",
  audit_incendie: "Releve des non-conformites incendie avec priorites critiques, majeures ou mineures.",
  visite_chantier: "Visite de chantier: avancement, constats, reserves, photos et actions a suivre.",
  visite_technique: "Releve avant devis: besoin client, mesures, photos, contraintes et solutions proposees.",
  livraison: "Livraison ou remise au client: materiel livre, quantites, reserves, signature et preuve photo.",
  fuite_eau: "Recherche de fuite avec Aquaphon ou autre methode, GPS, profondeur estimee et conclusion.",
  essais: "Essais pression, debit, pompe incendie, hydrant, tube Pitot, SSI ou alarme.",
  formation: "Formation incendie: participants, exercices, evaluation, photos et liste de presence.",
  incident_hse: "Incident, quasi-accident ou accident HSE avec causes probables et mesures prises.",
  journalier: "Synthese de fin de journee: temps passe, deplacements, travaux, difficultes et consommations."
};

const REPORT_TYPE_WORKFLOWS = {
  maintenance: {
    expected: ["Scanner les QR des equipements", "Controler conformite et accessibilite", "Ajouter photos avant/apres si anomalie", "Faire signer le client"],
    deliverables: ["Liste equipements controles", "Anomalies et recommandations", "Prochaine maintenance"],
    attachmentHint: "Joindre photos des anomalies, etiquettes illisibles ou zones non accessibles."
  },
  depannage: {
    expected: ["Noter heure d'appel et arrivee", "Identifier symptome et cause", "Preciser remise en service", "Lister pieces utilisees"],
    deliverables: ["Diagnostic", "Cause probable", "Action realisee", "Reserve de fonctionnement"],
    attachmentHint: "Joindre photo du defaut, de la piece remplacee et du resultat final."
  },
  installation: {
    expected: ["Renseigner materiel installe", "Indiquer quantites et emplacements", "Documenter les tests", "Noter les reserves"],
    deliverables: ["Liste du materiel", "Photos de pose", "Tests et reception", "Reserves eventuelles"],
    attachmentHint: "Joindre photos par zone et, si disponible, plan ou schema d'implantation."
  },
  deploiement: {
    expected: ["Identifier client, site et zones", "Verifier les equipements deployes", "Associer ou confirmer les QR codes", "Ajouter photos et reserves"],
    deliverables: ["Liste des equipements deployes", "QR codes affectes", "Photos de deploiement", "Validation ou reserves client"],
    attachmentHint: "Joindre photos des equipements en place, etiquettes QR et zones de deploiement."
  },
  audit_incendie: {
    expected: ["Identifier les zones auditees", "Classer chaque non-conformite", "Prioriser les actions", "Documenter les preuves"],
    deliverables: ["Tableau anomalies", "Priorites critiques/majeures/mineures", "Photos de preuve", "Recommandations"],
    attachmentHint: "Joindre photos des issues, extincteurs absents, RIA, SSI, signalisation et acces."
  },
  visite_chantier: {
    expected: ["Identifier le chantier et les zones visitees", "Noter l'avancement reel", "Documenter les points bloques ou reserves", "Indiquer la prochaine action"],
    deliverables: ["Compte rendu de visite", "Photos chantier", "Reserves ou decisions", "Actions a suivre"],
    attachmentHint: "Joindre photos generales du chantier, zones controlees, reserves et preuves utiles."
  },
  visite_technique: {
    expected: ["Comprendre le besoin client", "Relever dimensions et quantites", "Photographier contraintes", "Proposer options a chiffrer"],
    deliverables: ["Besoin client", "Releves techniques", "Contraintes", "Base de devis"],
    attachmentHint: "Joindre photos, croquis, plan client ou liste des mesures."
  },
  livraison: {
    expected: ["Verifier le materiel remis", "Controler les quantites", "Noter les reserves client", "Faire signer la reception si possible"],
    deliverables: ["Liste du materiel livre", "Etat de livraison", "Photos de remise", "Reserve ou accord client"],
    attachmentHint: "Joindre photo du materiel livre, bordereau, emplacement de remise et signature client si disponible."
  },
  fuite_eau: {
    expected: ["Localiser la zone inspectee", "Indiquer methode de detection", "Renseigner GPS", "Conclure sur la fuite"],
    deliverables: ["Localisation suspecte", "Methode utilisee", "Profondeur estimee", "Conclusion"],
    attachmentHint: "Joindre photos du marquage au sol, regards, vannes et zone suspecte."
  },
  essais: {
    expected: ["Precisier le type d'essai", "Relever pression/debit/temps", "Noter conditions d'essai", "Comparer au resultat attendu"],
    deliverables: ["Valeurs mesurees", "Conditions", "Resultat", "Reserve technique"],
    attachmentHint: "Joindre photos des manometres, tube Pitot, centrale SSI ou instruments."
  },
  formation: {
    expected: ["Indiquer theme et participants", "Joindre liste de presence", "Decrire exercices", "Evaluer acquis"],
    deliverables: ["Participants", "Exercices", "Evaluation", "Photos formation"],
    attachmentHint: "Joindre liste de presence signee, photos d'exercice et support si necessaire."
  },
  incident_hse: {
    expected: ["Decrire l'incident", "Identifier dommage ou blessure", "Chercher cause probable", "Noter mesures immediates"],
    deliverables: ["Description incident", "Cause probable", "Mesures prises", "Actions correctives"],
    attachmentHint: "Joindre photos de la zone, temoignages ou preuves utiles."
  },
  journalier: {
    expected: ["Resumer les sites visites", "Indiquer temps passe", "Noter difficultes", "Lister materiel consomme"],
    deliverables: ["Temps et deplacements", "Travaux par site", "Difficultes", "Consommations"],
    attachmentHint: "Joindre photos utiles et justificatifs de fin de journee."
  }
};

const REPORT_EQUIPMENT_TITLES = {
  formation: "Participants / exercices",
  incident_hse: "Personnes, zones ou moyens concernes",
  journalier: "Sites, taches ou materiel consomme",
  visite_chantier: "Zones, constats et actions",
  visite_technique: "Besoins et postes a chiffrer",
  livraison: "Materiel livre ou remis",
  fuite_eau: "Zones inspectees",
  essais: "Points d'essai et valeurs",
  installation: "Materiel installe",
  deploiement: "Equipements deployes"
};

const WORKSHOP_STATUSES = {
  reception: "Receptionne",
  diagnostic: "Diagnostic",
  attente_pieces: "Attente pieces",
  recharge: "Recharge",
  reparation: "Reparation",
  essai: "Essai",
  controle_qualite: "Controle qualite",
  pret_livraison: "Pret pour livraison",
  restitue: "Restitue au client",
  hors_service: "Mise hors service"
};

const SMI_TABS = {
  direction: "Direction",
  qualite: "Qualite",
  hse: "HSE",
  technique: "Technique",
  commercial: "Commercial",
  stocks: "Stocks"
};

const ANOMALY_SEVERITIES = {
  critique: "Critique",
  haute: "Haute",
  moyenne: "Moyenne",
  faible: "Faible"
};

const CORRECTIVE_STATUS = {
  ouverte: "Ouverte",
  en_cours: "En cours",
  cloturee: "Cloturee"
};

const EAIE_RISK_CLASS = {
  Faible: "ok",
  Moyen: "warn",
  Eleve: "warn",
  Critique: "bad"
};

const EQUIPMENT_CHECKLISTS = {
  extincteurs: ["Pression", "Goupille", "Plomb / scelle", "Flexible", "Support", "Signalisation", "Accessibilite"],
  ria: ["Accessibilite", "Robinet", "Lance", "Flexible", "Devidoir", "Pression / debit", "Signalisation"],
  alarme: ["Centrale", "Declencheurs manuels", "Detecteurs", "Sirenes", "Flashs", "Defauts tableau", "Zones"],
  desenfumage: ["Commande manuelle", "Commande electrique", "Exutoire / ouvrant", "Volet", "Coffret", "Ouverture", "Fermeture"],
  baes: ["Voyant charge", "Test allumage", "Autonomie", "Batterie", "Etat boitier", "Signalisation", "Emplacement"],
  compartimentage: ["Porte coupe-feu", "Ferme-porte", "Ventouse", "Joints", "Clapet", "Libre fermeture", "Pas de calage"],
  signalisation: ["Plan evacuation", "Consignes", "Pictogrammes", "Issues", "Extincteurs", "RIA", "Lisibilite"],
  audit: ["Acces secours", "Degagements", "Moyens extinction", "Alarme", "Signalisation", "Risque stockage", "Registre"],
  deploiement: ["Identification", "QR code", "Localisation", "Photo", "Accessibilite", "Etat apparent", "Validation client"],
  correctif: ["Panne identifiee", "Piece disponible", "Reparation effectuee", "Essai fonctionnel", "Remise en service", "Client informe"],
  formation: ["Participants", "Consignes", "Manipulation", "Evacuation", "Point rassemblement", "Debrief"]
};

const EQUIPMENT_STATUS = {
  conforme: "Conforme",
  surveillance: "A surveiller",
  anomalie: "Anomalie",
  critique: "Critique"
};

const EQUIPMENT_ASSET_STATUS_LABELS = {
  conforme: "Conforme",
  "a corriger": "À corriger",
  "à corriger": "À corriger",
  "maintenance requise": "Maintenance requise",
  "recharge requise": "Recharge requise",
  "hors service": "Hors service",
  "a remplacer": "À remplacer",
  "à remplacer": "À remplacer",
  "a verifier": "À vérifier",
  "à vérifier": "À vérifier",
  "deployee": "Déployé",
  "déployée": "Déployé",
  "deploye": "Déployé",
  "déployé": "Déployé"
};

const EQUIPMENT_ACTIONS = {
  aucune: "Aucune",
  a_surveillance: "A surveiller",
  remplacement: "Remplacement",
  recharge: "Recharge",
  devis: "Devis a prevoir",
  correctif: "Correctif"
};

const api = async (url, options = {}) => {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    credentials: "same-origin",
    ...options
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || "Erreur");
    error.data = data;
    if (response.status === 401 && !String(url).startsWith("/api/login")) {
      stopInactivityWatch();
      state.user = null;
      renderLogin("Session expirée ou connexion requise. Merci de vous reconnecter.", { next: currentReturnPath() });
    }
    throw error;
  }
  return data;
};

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#039;"
}[char]));

function currentReturnPath() {
  return `${window.location.pathname || "/"}${window.location.search || ""}${window.location.hash || ""}`;
}

function safeNextPath() {
  const value = new URLSearchParams(window.location.search).get("next") || "";
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "";
  return value;
}

function roleCanSeeCommercial() {
  return ["sales", "assistant", "manager", "admin", "super_admin"].includes(userBaseRole(state.user?.role));
}

function roleCanSeeAccounting() {
  return ["accountant", "assistant", "manager", "admin", "super_admin"].includes(userBaseRole(state.user?.role));
}

function roleCanSeeFinancialData() {
  return roleCanSeeCommercial() || roleCanSeeAccounting();
}

function roleCanUsePlanning() {
  return roleCanSeeCommercial() || roleIsTechnician();
}

function roleCanUseWorkshop() {
  return roleCanSeeCommercial() || roleIsTechnician();
}

function operationalDatasets() {
  return [
    "reports",
    "equipment",
    "workflowTasks",
    roleCanUsePlanning() ? "planning" : "",
    roleCanUseWorkshop() ? "workshop" : ""
  ].filter(Boolean);
}

function roleCanAdminUsers() {
  return ["manager", "admin", "super_admin"].includes(userBaseRole(state.user?.role));
}

function roleCanManageDirectionScope() {
  return roleCanAdminUsers();
}

// Commercial et secrétariat saisissent et corrigent les rapports des techniciens (sans valider).
// Délégation (10/12/2026) : le bureau valide dans son domaine jusqu'à 1 000 000 FCFA TTC.
const DELEGATED_VALIDATION_LIMIT_FCFA = 1000000;
function roleCanValidateQuotesAsOffice() {
  return ["sales", "assistant"].includes(userBaseRole(state.user?.role));
}
function roleCanValidateInvoicesAsOffice() {
  return ["accountant", "assistant"].includes(userBaseRole(state.user?.role));
}

function roleCanCorrectReports() {
  return ["sales", "assistant"].includes(userBaseRole(state.user?.role));
}

function roleIsTechnician() {
  return userBaseRole(state.user?.role) === "technician";
}

function isClientUser(user = state.user) {
  return String(user?.role || user?.baseRole || "").startsWith("client_");
}

async function boot() {
  if (window.location.protocol === "file:") {
    renderLocalFileWarning();
    return;
  }
  const { user } = await api("/api/session");
  state.user = user;
  if (!user) renderLogin("", { next: safeNextPath() });
  else if (isClientUser(user)) window.location.href = "/portail-client/";
  else await loadApp();
}

function renderLocalFileWarning() {
  stopInactivityWatch();
  app.innerHTML = `
    <section class="login-shell local-access-warning">
      <div class="login-panel">
        <div class="login-card stack">
          <div class="login-logo-block">
            <div class="login-brand-mark" aria-label="SCR">
              <img class="scr-official-logo" src="/assets/1.scr-logo-officiel.webp" alt="SCR Sécurité Incendie">
            </div>
            <span>Sécurité · Conformité · Réactivité</span>
          </div>
          <div class="login-card-head">
            <span class="login-card-kicker">Accès incorrect</span>
            <h2>Ouvrir SCR Gestion via le serveur</h2>
            <p>Cette page est ouverte en fichier local. Dans ce mode, la création d’utilisateurs et la génération de mots de passe ne peuvent pas fonctionner.</p>
          </div>
          <a class="button-link primary" href="http://127.0.0.1:4173/">Ouvrir l’application locale</a>
          <a class="button-link secondary" href="https://app.scrtogo.com/">Ouvrir app.scrtogo.com</a>
        </div>
      </div>
    </section>
  `;
}

function renderLogin(message = "", options = {}) {
  stopInactivityWatch();
  const mfaRequired = Boolean(options.mfaRequired);
  app.innerHTML = `
    <section class="login-shell">
      <div class="login-visual">
        <div class="login-visual-copy">
          <h1><span>Plateforme</span> Sécurité Incendie</h1>
          <div class="login-title-line" aria-hidden="true"></div>
          <p>La solution digitale pour gérer vos équipements de sécurité incendie de manière simple, efficace et conforme.</p>
          <div class="login-feature-list">
            <div class="login-feature">
              <span class="login-feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M8 6h8M9 10h6M10 14h4"/><path d="M7 3h10l1 3v15H6V6l1-3Z"/><path d="M9 18h6"/></svg>
              </span>
              <div><strong>Gestion des équipements</strong><span>Extincteurs, RIA, hydrants et autres équipements</span></div>
            </div>
            <div class="login-feature">
              <span class="login-feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M8 5h11v16H5V5h3Z"/><path d="M8 5a2 2 0 0 1 4 0"/><path d="m8 13 2 2 5-5"/><path d="M8 18h7"/></svg>
              </span>
              <div><strong>Interventions & maintenance</strong><span>Planification, inspections et suivi des actions</span></div>
            </div>
            <div class="login-feature">
              <span class="login-feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"/></svg>
              </span>
              <div><strong>Traçabilité QR code</strong><span>Suivi en temps réel et historique complet</span></div>
            </div>
            <div class="login-feature">
              <span class="login-feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M4 20V9M10 20V4M16 20v-8M22 20H2"/><path d="m16 8 3-3 3 3"/></svg>
              </span>
              <div><strong>Rapports & tableaux de bord</strong><span>Données fiables pour des décisions efficaces</span></div>
            </div>
            <div class="login-feature">
              <span class="login-feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-5"/></svg>
              </span>
              <div><strong>Conformité réglementaire</strong><span>Respect des normes en vigueur</span></div>
            </div>
          </div>
          <div class="login-stats">
            <div><strong>5 000+</strong><span>Équipements suivis</span></div>
            <div><strong>100+</strong><span>Sites accompagnés</span></div>
            <div><strong>10 000+</strong><span>Interventions réalisées</span></div>
            <div><strong>24/7</strong><span>Disponible partout</span></div>
          </div>
          <div class="login-values">
            <span>Sécurité</span><i></i><span>Conformité</span><i></i><span>Réactivité</span>
          </div>
        </div>
      </div>
      <div class="login-panel">
        <form class="login-card stack" id="loginForm">
          <div class="login-logo-block">
            <div class="login-brand-mark" aria-label="SCR">
              <img class="scr-official-logo" src="/assets/1.scr-logo-officiel.webp" alt="SCR Sécurité Incendie">
            </div>
            <span>Sécurité · Conformité · Réactivité</span>
          </div>
          <div class="login-card-head">
            <span class="login-card-kicker">Plateforme</span>
            <strong>Sécurité Incendie</strong>
            <span class="login-user-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
            </span>
            <b>Bienvenue</b>
            <span>Connectez-vous à votre espace pour accéder à la plateforme.</span>
          </div>
          ${message ? `<p class="error">${escapeHtml(message)}</p>` : ""}
          <label class="login-field">Adresse e-mail
            <span class="login-input-wrap">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/></svg>
              <input name="email" type="text" autocomplete="username" required value="${escapeHtml(options.email || "")}" placeholder="votre@email.com">
            </span>
            <small class="login-hint">Utilisez l’adresse fournie par SCR, par exemple prenom.nom@scrtogo.com.</small>
          </label>
          <label class="login-field">Mot de passe
            <span class="login-input-wrap">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3"/><path d="M5 11h14v10H5z"/></svg>
              <input name="password" id="loginPassword" type="password" autocomplete="current-password" required value="" placeholder="Votre mot de passe">
              <button class="login-eye" id="toggleLoginPassword" type="button" aria-label="Afficher ou masquer le mot de passe">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/></svg>
              </button>
            </span>
          </label>
          ${mfaRequired ? `
            <label class="login-field">Code de double authentification
              <span class="login-input-wrap">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg>
                <input name="mfaCode" type="text" inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" required placeholder="Code 6 chiffres">
              </span>
            </label>
          ` : ""}
          <div class="login-options">
            <label><input name="remember" type="checkbox"> Se souvenir de moi</label>
            <button type="button">Mot de passe oublié ?</button>
          </div>
          <button class="login-submit" type="submit">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3"/><path d="M5 11h14v10H5z"/></svg>
            Se connecter
          </button>
          <p class="login-footnote">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3"/><path d="M5 11h14v10H5z"/></svg>
            Accès réservé au personnel SCR et aux clients autorisés.
          </p>
        </form>
      </div>
    </section>
  `;

  document.querySelector("#toggleLoginPassword").addEventListener("click", () => {
    const input = document.querySelector("#loginPassword");
    input.type = input.type === "password" ? "text" : "password";
  });

  document.querySelector("#loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const response = await api("/api/login", {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(form))
      });
      if (response.mfaRequired) {
        renderLogin(response.message || "Code de double authentification requis.", { mfaRequired: true, email: response.email || form.get("email") });
        return;
      }
      const { user } = response;
      state.user = user;
      const next = safeNextPath();
      if (isClientUser(user)) {
        window.location.href = next && next.startsWith("/portail-client") ? next : "/portail-client/";
        return;
      }
      if (next) {
        window.location.href = next;
        return;
      }
      await loadApp();
    } catch (error) {
      renderLogin(error.message);
    }
  });
}

async function loadApp() {
  state.stockReceipts = null;
  state.stockReceiptPage = 1;
  state.stockReceiptTotal = 0;
  state.supplierEditId = "";
  state.loadedDatasets = {};
  state.loadingDatasets = {};
  await Promise.all(operationalDatasets().map((name) => loadDataset(name)));
  await migrateLocalTrainingProgress();
  if (roleCanSeeFinancialData()) {
    await Promise.all([
      roleCanSeeCommercial() ? loadDataset("commercial") : Promise.resolve(),
      roleCanSeeCommercial() ? loadDataset("quotes") : Promise.resolve(),
      roleCanSeeAccounting() ? loadDataset("invoices") : Promise.resolve(),
      roleCanSeeAccounting() ? loadDataset("purchaseOrders") : Promise.resolve(),
      roleCanSeeCommercial() ? loadDataset("dossierEvents") : Promise.resolve()
    ]);
    if (!["actions", "dashboard", "clients", "reports", "scrqr", "training", "eaie", "qhse", "planning", "workshop", "commercial", "accounting", "personnel", "users", "recette"].includes(state.view)) state.view = "actions";
  } else {
    state.opportunities = [];
    state.catalog = [];
    state.quotes = [];
    state.invoices = [];
    state.suppliers = [];
    state.expenses = [];
    state.expenseEditing = null;
    state.personnelBadges = [];
    state.eaieItems = [];
    if (!["actions", "reports", "new-report", "scrqr", "training", "eaie", "planning", "workshop"].includes(state.view)) state.view = "actions";
  }
  if (!canNavigateTo(state.view)) state.view = "actions";
  applyRouteParams();
  renderShell();
}

async function loadDataset(name, force = false) {
  if (name === "planning" && !roleCanUsePlanning()) {
    state.planningItems = [];
    state.loadedDatasets[name] = true;
    return;
  }
  if (name === "workshop" && !roleCanUseWorkshop()) {
    state.workshopItems = [];
    state.workshopOrders = [];
    state.workshopOrderItems = [];
    state.loadedDatasets[name] = true;
    return;
  }
  if (name === "commercial" && !roleCanSeeCommercial()) {
    if (name === "commercial") state.opportunities = [];
    state.loadedDatasets[name] = true;
    return;
  }
  if (name === "quotes" && !roleCanSeeFinancialData()) {
    state.quotes = [];
    state.loadedDatasets[name] = true;
    return;
  }
  if (["invoices", "purchaseOrders", "suppliers", "expenses"].includes(name) && !roleCanSeeAccounting()) {
    if (name === "invoices") state.invoices = [];
    if (name === "purchaseOrders") state.purchaseOrders = [];
    if (name === "suppliers") state.suppliers = [];
    if (name === "expenses") state.expenses = [];
    state.loadedDatasets[name] = true;
    return;
  }
  if (!force && state.loadedDatasets[name]) return;
  if (!force && state.loadingDatasets[name]) return state.loadingDatasets[name];
  state.loadingDatasets[name] = (async () => {
    if (name === "reports") state.reports = (await api("/api/reports")).reports || [];
    else if (name === "clients") state.clients = (await api("/api/clients")).clients || [];
    else if (name === "sites") state.sites = (await api("/api/sites")).sites || [];
    else if (name === "equipment") state.equipmentAssets = (await api("/api/equipment-assets")).assets || [];
    else if (name === "trainingProgress") state.trainingProgress = (await api("/api/training-progress")).progress || [];
    else if (name === "workshop") await refreshWorkshopData();
    else if (name === "workflowTasks") state.workflowTasks = (await api("/api/workflow-tasks")).tasks || [];
    else if (name === "planning") state.planningItems = (await api("/api/planning")).items || [];
    else if (name === "commercial") state.opportunities = roleCanSeeCommercial() ? (await api("/api/commercial")).opportunities || [] : [];
    else if (name === "catalog") state.catalog = (await api("/api/catalog")).items || [];
    else if (name === "quotes") state.quotes = roleCanSeeFinancialData() ? (await api("/api/quotes")).quotes || [] : [];
    else if (name === "invoices") state.invoices = roleCanSeeAccounting() ? (await api("/api/invoices")).invoices || [] : [];
    else if (name === "purchaseOrders") state.purchaseOrders = roleCanSeeAccounting() ? (await api("/api/purchase-orders")).purchaseOrders || [] : [];
    else if (name === "suppliers") state.suppliers = roleCanSeeAccounting() ? (await api("/api/suppliers")).suppliers || [] : [];
    else if (name === "expenses") state.expenses = roleCanSeeAccounting() ? (await api("/api/expenses")).expenses || [] : [];
    else if (name === "spareParts") state.spareParts = (await api("/api/spare-parts")).parts || [];
    else if (name === "dossierEvents") state.dossierEvents = (await api("/api/dossier-events")).events || [];
    else if (name === "eaie") {
      const eaie = await api("/api/eaie");
      state.eaieItems = eaie.items || [];
      state.eaieThresholds = eaie.thresholds || state.eaieThresholds;
    } else if (name === "personnelBadges") {
      state.personnelBadges = roleCanAdminUsers() ? (await api("/api/personnel-badges")).badges || [] : [];
    } else if (name === "users") {
      if (roleCanAdminUsers()) {
        state.users = (await api("/api/users")).users || [];
      } else {
        state.users = [];
      }
    } else if (name === "roles") {
      if (roleCanAdminUsers()) {
        const rolesResponse = await api("/api/user-roles");
        state.userRoles = rolesResponse.roles || [];
        state.baseRoles = rolesResponse.baseRoles || [];
      } else {
        state.userRoles = [];
        state.baseRoles = [];
      }
    } else if (name === "clientPortalAccess") {
      const portalAccessResponse = roleCanAdminUsers() ? await api("/api/client-portal/access") : {};
      state.clientPortalAccess = portalAccessResponse.access || [];
      state.clientPortalGrants = portalAccessResponse.grants || [];
    }
    state.loadedDatasets[name] = true;
    delete state.loadingDatasets[name];
  })().catch((error) => {
    delete state.loadingDatasets[name];
    throw error;
  });
  return state.loadingDatasets[name];
}

async function ensureViewData(view = state.view) {
  const operations = operationalDatasets();
  const customerContext = ["clients", "sites"];
  if (view === "actions") {
    await Promise.all(operations.map((name) => loadDataset(name)));
  }
  if (view === "reports") {
    await Promise.all(["reports", "equipment"].map((name) => loadDataset(name)));
  }
  if (["new-report", "clients", "scrqr", "planning", "workshop", "eaie"].includes(view)) {
    await Promise.all([...operations, ...customerContext].map((name) => loadDataset(name)));
  }
  if (view === "eaie" && roleCanSeeFinancialData()) {
    await loadDataset("dossierEvents");
  }
  if (view === "clients" && roleCanSeeFinancialData()) {
    await Promise.all([
      roleCanSeeCommercial() ? loadDataset("commercial") : Promise.resolve(),
      loadDataset("quotes"),
      roleCanSeeAccounting() ? loadDataset("invoices") : Promise.resolve()
    ]);
  }
  if (view === "training") {
    await Promise.all([
      loadDataset("trainingProgress"),
      state.trainingTab === "suivi" && roleCanAdminUsers() ? loadDataset("users") : Promise.resolve()
    ]);
  }
  if (view === "dashboard") {
    await Promise.all([
      ...operations.map((name) => loadDataset(name)),
      ...customerContext.map((name) => loadDataset(name)),
      loadDataset("commercial"),
      loadDataset("quotes"),
      loadDataset("invoices"),
      loadDataset("purchaseOrders"),
      loadDataset("catalog"),
      loadDataset("spareParts"),
      loadDataset("dossierEvents"),
      loadDataset("eaie")
    ]);
  }
  if (view === "commercial") {
    await Promise.all(["commercial", "quotes", "catalog", "reports", "clients"].map((name) => loadDataset(name)));
  }
  if (view === "accounting") {
    await Promise.all(["quotes", "invoices", "purchaseOrders", "suppliers", "expenses", "dossierEvents", "spareParts", "catalog", "clients", "sites"].map((name) => loadDataset(name)));
  }
  if (view === "qhse") await Promise.all(["eaie", "workflowTasks"].map((name) => loadDataset(name)));
  if (view === "personnel") {
    await Promise.all(["users", "roles", "personnelBadges", "clients", "sites"].map((name) => loadDataset(name)));
  }
  if (view === "users") {
    await Promise.all(["users", "roles", "clientPortalAccess", "clients", "sites"].map((name) => loadDataset(name)));
  }
  if (view === "recette") {
    await Promise.all([
      ...operations.map((name) => loadDataset(name)),
      ...customerContext.map((name) => loadDataset(name)),
      loadDataset("commercial"),
      loadDataset("quotes"),
      loadDataset("invoices"),
      loadDataset("purchaseOrders"),
      loadDataset("dossierEvents"),
      loadDataset("users"),
      loadDataset("roles")
    ]);
  }
}

function applyRouteParams() {
  const params = new URLSearchParams(window.location.search);
  applyTrainingRouteFromLocation();
  const hashEquipment = window.location.hash.startsWith("#equipment/")
    ? normalizeLookupCode(window.location.hash)
    : "";
  if (hashEquipment) {
    state.view = "scrqr";
    state.scrQrAssetId = hashEquipment;
  }
  const editQuoteId = params.get("editQuote");
  if (editQuoteId && state.quotes.some((quote) => quote.id === editQuoteId)) {
    state.view = roleCanSeeCommercial() ? "commercial" : "accounting";
    state.accountingTab = "devis";
    state.quoteEditId = editQuoteId;
    crmView.tab = 'quotes'; crmView.quoteOpen = true;
  }
  const editInvoiceId = params.get("editInvoice");
  if (editInvoiceId && roleCanSeeAccounting() && state.invoices.some((invoice) => invoice.id === editInvoiceId)) {
    state.view = "accounting";
    state.accountingTab = "factures";
    state.invoiceEditId = editInvoiceId;
  }
}

function applyTrainingRouteFromLocation() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (!path.startsWith("/formation")) return;
  state.view = "training";
  if (path === "/formation") {
    state.trainingTab = "catalogue";
    return;
  }
  if (path === "/formation/programme") {
    state.trainingTab = "programme";
    state.trainingPathSlug = TRAINING_PATH_SLUG;
    return;
  }
  if (path.startsWith("/formation/parcours/")) {
    state.trainingPathSlug = decodeURIComponent(path.slice("/formation/parcours/".length)) || TRAINING_PATH_SLUG;
    state.trainingTab = "programme";
    return;
  }
  if (path.startsWith("/formation/cours/") || path.startsWith("/formation/modules/")) {
    const prefix = path.startsWith("/formation/cours/") ? "/formation/cours/" : "/formation/modules/";
    const slug = decodeURIComponent(path.slice(prefix.length));
    state.trainingTab = "module";
    state.trainingLessonId = moduleIdFromTrainingSlug(slug);
    state.trainingPathSlug = trainingPathSlugFromModuleId(state.trainingLessonId);
    return;
  }
  if (path.startsWith("/formation/exercices") || path.startsWith("/formation/exercice")) {
    state.trainingTab = "exercice";
    const slug = path.split("/").filter(Boolean).pop();
    if (slug && slug !== "exercices" && slug !== "exercice") state.trainingPathSlug = decodeURIComponent(slug);
    return;
  }
  if (path.startsWith("/formation/validation")) {
    state.trainingTab = "validation";
    const slug = path.split("/").filter(Boolean).pop();
    if (slug && slug !== "validation") state.trainingPathSlug = decodeURIComponent(slug);
    return;
  }
  if (path.startsWith("/formation/ressources")) {
    state.trainingTab = "ressources";
    return;
  }
  if (path.startsWith("/formation/certificats")) {
    state.trainingTab = "certificats";
    return;
  }
  if (path.startsWith("/formation/suivi")) {
    state.trainingTab = "suivi";
    return;
  }
}

function moduleIdFromTrainingSlug(slug) {
  const entry = Object.entries(TRAINING_MODULE_SLUGS).find(([, value]) => value === slug);
  return entry?.[0] || "connexion";
}

function trainingPathSlugFromModuleId(moduleId = "") {
  if (String(moduleId).startsWith("hauteur-")) return TRAINING_HEIGHT_PATH_SLUG;
  return String(moduleId).startsWith("a150-") ? TRAINING_A150_PATH_SLUG : TRAINING_PATH_SLUG;
}

function trainingPathFor(tab = "programme", moduleId = state.trainingLessonId) {
  if (tab === "catalogue") return "/formation";
  if (tab === "module") return `/formation/cours/${TRAINING_MODULE_SLUGS[moduleId] || TRAINING_MODULE_SLUGS.connexion}`;
  if (tab === "exercice") return `/formation/exercices/${state.trainingPathSlug || TRAINING_PATH_SLUG}`;
  if (tab === "validation") return `/formation/validation/${state.trainingPathSlug || TRAINING_PATH_SLUG}`;
  if (tab === "ressources") return `/formation/ressources`;
  if (tab === "certificats") return "/formation/certificats";
  if (tab === "suivi") return "/formation/suivi";
  return `/formation/parcours/${state.trainingPathSlug || TRAINING_PATH_SLUG}`;
}

function navigateTraining(tab = "programme", moduleId = null, push = true) {
  state.view = "training";
  state.trainingTab = tab;
  if (tab === "module") {
    const nextModuleId = moduleId || state.trainingLessonId;
    if (nextModuleId) {
      state.trainingLessonId = nextModuleId;
      state.trainingPathSlug = trainingPathSlugFromModuleId(nextModuleId);
    }
  }
  const nextPath = trainingPathFor(tab, state.trainingLessonId);
  if (push && window.location.pathname !== nextPath) window.history.pushState({}, "", nextPath);
}

function renderShell() {
  startInactivityWatch();
  window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  const navGroups = [
    {
      title: "Gestion",
      items: [
        { id: "actions", label: "Accueil", visible: true },
        { id: "clients", label: "Clients / Sites", visible: roleCanSeeCommercial() },
        { id: "eaie", label: "Équipements", visible: true },
        { id: "planning", label: roleIsTechnician() ? "Mes interventions" : "Planning", visible: roleCanSeeCommercial() || roleIsTechnician() },
        { id: "reports", label: roleIsTechnician() ? "Rapports terrain" : "Rapports", visible: true }
      ]
    },
    {
      title: "Terrain & QR",
      items: [
        { id: "new-report", label: "Nouveau rapport", visible: roleIsTechnician() || roleCanCorrectReports() },
        { href: "/terrain/", label: "Application terrain", visible: roleIsTechnician() || roleCanManageDirectionScope() },
        { id: "training", label: "Formation", visible: true },
        { id: "scrqr", label: "Référentiel QR", visible: true },
        { href: "/scr-code/", label: "SCR Code", visible: true }
      ]
    },
    {
      title: "Atelier",
      items: [
        { id: "workshop", label: "Atelier SCR", visible: roleCanUseWorkshop() },
        { id: "recette", label: "Recette V1", visible: roleCanSeeCommercial() }
      ]
    },
    {
      title: "Commercial",
      items: [
        { id: "commercial", label: "Devis & opportunités", visible: roleCanSeeCommercial() }
      ]
    },
    {
      title: "Administration",
      items: [
        { id: "dashboard", label: "Tableau de bord", visible: roleCanSeeCommercial() },
        { id: "qhse", label: "QHSE & conformité", visible: roleCanSeeCommercial() },
        { id: "accounting", label: "Comptabilité", visible: roleCanSeeAccounting() },
        { id: "personnel", label: "RH / Personnel", visible: roleCanAdminUsers() },
        { id: "users", label: "Utilisateurs", visible: roleCanAdminUsers() }
      ]
    }
  ].map((group) => ({ ...group, items: group.items.filter((item) => item.visible) })).filter((group) => group.items.length);

  app.innerHTML = `
    <section class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="brand">
          <div class="brand-lockup" aria-label="SCR Sécurité Incendie">
            <img class="scr-official-logo" src="/assets/1.scr-logo-officiel.webp" alt="SCR Sécurité Incendie">
          </div>
        </div>
        <nav class="nav">
          ${navGroups.map((group) => `
            <div class="nav-group">
              <div class="nav-group-title">${escapeHtml(group.title)}</div>
              ${group.items.map((item) => item.href
                ? `<a class="nav-link" href="${escapeHtml(item.href)}">${navIcon(item.id || "scrqr")}<span>${escapeHtml(item.label)}</span></a>`
                : `<button class="${state.view === item.id ? "active" : ""}" data-view="${item.id}">${navIcon(item.id)}<span>${escapeHtml(item.label)}</span></button>`
              ).join("")}
            </div>
          `).join("")}
        </nav>
        <div class="sidebar-footer">
          <button class="secondary support-button" type="button">Aide & support</button>
          <div>
            <strong>${escapeHtml(state.user.name)}</strong>
            <div class="muted">${escapeHtml(state.user.email)}</div>
          </div>
          <button class="secondary" id="logoutBtn">Deconnexion</button>
        </div>
      </aside>
      <section class="content">
        <header class="topbar">
          <button class="icon mobile-menu" id="menuBtn" title="Menu">☰</button>
          <div class="topbar-title">
            <h1>${state.view === "actions" ? `Bonjour ${escapeHtml(firstName(state.user.name))}` : viewTitle()}</h1>
            <div class="muted">${viewSubtitle()}</div>
          </div>
          <button type="button" class="topbar-search" id="openGlobalSearch" aria-label="Recherche globale">
            ${inlineIcon("search")}
            <span>Rechercher (clients, sites, équipements, rapports...)</span>
            <kbd>⌘ K</kbd>
          </button>
          <div class="topbar-meta">
            <span class="date-pill">${inlineIcon("calendar")}${escapeHtml(formatLongDate(new Date().toISOString().slice(0, 10)))}</span>
            <span class="user-pill"><strong>${escapeHtml(state.user.name)}</strong><small>${escapeHtml(state.user.roleLabel)}</small></span>
          </div>
        </header>
        <div class="main" id="view"></div>
      </section>
      ${state.globalSearchOpen ? globalSearchModalHtml() : ""}
    </section>
  `;

  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.view === "training") {
        navigateTraining("catalogue");
      } else {
        state.view = button.dataset.view;
        if (window.location.pathname.startsWith("/formation")) window.history.pushState({}, "", "/");
      }
      document.querySelector("#sidebar").classList.remove("open");
      renderShell();
    });
  });
  document.querySelector("#logoutBtn").addEventListener("click", logout);
  document.querySelector("#menuBtn")?.addEventListener("click", () => document.querySelector("#sidebar").classList.toggle("open"));
  bindGlobalSearchModal();
  bindGlobalSearchShortcut();
  renderView();
}

function openGlobalSearch() {
  state.globalSearchOpen = true;
  document.querySelector(".global-search-backdrop")?.remove();
  document.querySelector(".app-shell")?.insertAdjacentHTML("beforeend", globalSearchModalHtml());
  bindGlobalSearchModal();
  setTimeout(() => document.querySelector("#globalSearchInput")?.focus(), 0);
}

function closeGlobalSearch() {
  state.globalSearchOpen = false;
  state.globalSearchQuery = "";
  document.querySelector(".global-search-backdrop")?.remove();
}

function bindGlobalSearchShortcut() {
  if (globalSearchShortcutBound) return;
  globalSearchShortcutBound = true;
  window.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openGlobalSearch();
    }
    if (event.key === "Escape" && state.globalSearchOpen) {
      event.preventDefault();
      closeGlobalSearch();
    }
  });
}

document.addEventListener("click", (event) => {
  if (event.target.closest("#openGlobalSearch")) {
    event.preventDefault();
    openGlobalSearch();
  }
});

function showToast(message, tone = "info") {
  let stack = document.querySelector(".toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "toast-stack";
    document.body.appendChild(stack);
  }
  const toast = document.createElement("div");
  toast.className = `toast ${tone}`;
  toast.setAttribute("role", "status");
  toast.textContent = message;
  stack.appendChild(toast);
  window.setTimeout(() => {
    toast.classList.add("leaving");
    window.setTimeout(() => toast.remove(), 220);
  }, 3200);
}

function globalSearchModalHtml() {
  const results = globalSearchResults(state.globalSearchQuery);
  return `
    <div class="global-search-backdrop" data-close-global-search>
      <section class="global-search-modal" role="dialog" aria-modal="true" aria-label="Recherche globale" data-global-search-modal>
        <div class="global-search-input-row">
          ${inlineIcon("search")}
          <input id="globalSearchInput" value="${escapeHtml(state.globalSearchQuery)}" placeholder="Rechercher client, site, équipement, rapport, devis, facture..." autocomplete="off">
          <button type="button" class="secondary" data-close-global-search>Fermer</button>
        </div>
        <div class="global-search-help">Cliquez sur un résultat pour ouvrir directement le module concerné.</div>
        <div class="global-search-results">
          ${results.length ? results.map(globalSearchResultHtml).join("") : `<div class="global-search-empty">Tapez au moins 2 caractères pour rechercher dans SCR Gestion.</div>`}
        </div>
      </section>
    </div>
  `;
}

function bindGlobalSearchModal() {
  if (!state.globalSearchOpen) return;
  document.querySelector("#globalSearchInput")?.addEventListener("input", (event) => {
    state.globalSearchQuery = event.currentTarget.value;
    const results = document.querySelector(".global-search-results");
    if (results) {
      const rows = globalSearchResults(state.globalSearchQuery);
      results.innerHTML = rows.length ? rows.map(globalSearchResultHtml).join("") : `<div class="global-search-empty">Tapez au moins 2 caractères pour rechercher dans SCR Gestion.</div>`;
      bindGlobalSearchResultClicks();
    }
  });
  document.querySelectorAll("[data-close-global-search]").forEach((element) => {
    element.addEventListener("click", (event) => {
      if (event.target.closest("[data-global-search-modal]") && !event.target.matches("[data-close-global-search]")) return;
      closeGlobalSearch();
    });
  });
  bindGlobalSearchResultClicks();
}

function bindGlobalSearchResultClicks() {
  document.querySelectorAll("[data-global-search-result]").forEach((button) => {
    button.addEventListener("click", () => {
      const [type, id] = String(button.dataset.globalSearchResult || "").split(":");
      openGlobalSearchResult(type, id);
    });
  });
}

function globalSearchResults(query) {
  const search = normalizeSearch(query);
  if (search.length < 2) return [];
  const rows = [];
  (state.clients || []).forEach((client) => {
    const haystack = normalizeSearch([client.name, client.clientCode, client.contactName, client.phone, client.email, client.address].join(" "));
    if (haystack.includes(search)) rows.push({
      type: "client",
      id: client.id,
      title: client.name,
      meta: client.clientCode || "Client",
      detail: [client.contactName, client.phone].filter(Boolean).join(" · "),
      icon: "clients"
    });
  });
  (state.sites || []).forEach((site) => {
    const haystack = normalizeSearch([site.name, site.siteCode, site.clientName, site.address, site.managerName, site.phone].join(" "));
    if (haystack.includes(search)) rows.push({
      type: "site",
      id: site.id,
      title: site.name || site.address,
      meta: site.clientName || "Site",
      detail: site.address || site.siteCode || "",
      icon: "planning"
    });
  });
  (state.equipmentAssets || []).forEach((asset) => {
    const haystack = normalizeSearch([asset.assetCode, asset.clientName, asset.linkedClientName, asset.siteAddress, asset.linkedSiteName, asset.equipmentType, asset.equipmentFamily, asset.category, asset.capacity].join(" "));
    if (haystack.includes(search)) rows.push({
      type: "equipment",
      id: asset.assetCode,
      title: asset.assetCode,
      meta: asset.equipmentFamily || asset.equipmentType || "Équipement",
      detail: [asset.clientName || asset.linkedClientName, asset.siteAddress || asset.linkedSiteName].filter(Boolean).join(" · "),
      icon: "equipment"
    });
  });
  (state.reports || []).forEach((report) => {
    const haystack = normalizeSearch([report.reportNumber, report.clientName, report.siteAddress, report.technicianName, report.reportTypeLabel, report.summary].join(" "));
    if (haystack.includes(search)) rows.push({
      type: "report",
      id: report.id,
      title: report.reportNumber || "Rapport terrain",
      meta: reportStatusLabel(report.status),
      detail: [report.clientName, report.visitDate].filter(Boolean).join(" · "),
      icon: "report"
    });
  });
  (state.planningItems || []).forEach((item) => {
    const haystack = normalizeSearch([item.title, item.clientName, item.siteAddress, item.type, item.status, item.responsible].join(" "));
    if (haystack.includes(search)) rows.push({
      type: "planning",
      id: item.id,
      title: item.title || planningTypeLabel(item.type),
      meta: formatDate(item.plannedDate),
      detail: [item.clientName, item.siteAddress].filter(Boolean).join(" · "),
      icon: "calendar"
    });
  });
  if (roleCanSeeCommercial()) {
    (state.quotes || []).forEach((quote) => {
      const haystack = normalizeSearch([quote.quoteNumber, quote.client, quote.subject, quote.status].join(" "));
      if (haystack.includes(search)) rows.push({
        type: "quote",
        id: quote.id,
        title: quote.quoteNumber || "Devis",
        meta: quoteStatusLabel(quote.status),
        detail: [quote.client, quoteAmountLabel(quote)].filter(Boolean).join(" · "),
        icon: "quote"
      });
    });
  }
  if (roleCanSeeAccounting()) {
    (state.invoices || []).forEach((invoice) => {
      const haystack = normalizeSearch([invoice.invoiceNumber, invoice.client, invoice.subject, invoice.status, invoice.purchaseOrder].join(" "));
      if (haystack.includes(search)) rows.push({
        type: "invoice",
        id: invoice.id,
        title: invoice.invoiceNumber || "Facture",
        meta: invoice.status || "Facture",
        detail: [invoice.client, formatMoney(invoice.total)].filter(Boolean).join(" · "),
        icon: "accounting"
      });
    });
  }
  return rows.slice(0, 20);
}

function globalSearchResultHtml(row) {
  return `
    <button type="button" class="global-search-result" data-global-search-result="${escapeHtml(row.type)}:${escapeHtml(row.id)}">
      <span class="row-icon">${inlineIcon(row.icon)}</span>
      <span class="row-copy">
        <strong>${escapeHtml(row.title || "-")}</strong>
        <small>${escapeHtml(row.detail || row.meta || "")}</small>
      </span>
      <span class="global-search-type">${escapeHtml(globalSearchTypeLabel(row.type))}</span>
    </button>
  `;
}

function globalSearchTypeLabel(type) {
  return ({
    client: "Client",
    site: "Site",
    equipment: "Équipement",
    report: "Rapport",
    planning: "Planning",
    quote: "Devis",
    invoice: "Facture"
  })[type] || "Résultat";
}

function openGlobalSearchResult(type, id) {
  state.globalSearchOpen = false;
  state.globalSearchQuery = "";
  state.actionContext = null;
  if (type === "client") {
    const client = state.clients.find((item) => item.id === id);
    state.clientsSitesTab = "clients";
    state.clientsStatusFilter = "all";
    state.clientsSearch = client?.name || "";
    state.selectedClientId = id;
    state.client360Tab = "resume";
    state.view = "clients";
  } else if (type === "site") {
    const site = state.sites.find((item) => item.id === id);
    state.clientsSitesTab = "sites";
    state.sitesStatusFilter = "all";
    state.sitesSearch = site?.name || site?.address || "";
    state.view = "clients";
  } else if (type === "equipment") {
    state.selectedEquipmentAssetCode = id;
    state.equipmentSearch = id;
    state.equipmentQuickFilter = "";
    state.view = "eaie";
  } else if (type === "report") {
    const report = state.reports.find((item) => item.id === id);
    state.reportSearch = report?.reportNumber || report?.clientName || "";
    state.reportStatusFilter = "all";
    state.reportTypeFilter = "all";
    state.reportQuickFilter = "";
    state.selectedReportId = id;
    state.view = "reports";
  } else if (type === "planning") {
    state.planningQuickFilter = "";
    state.view = "planning";
  } else if (type === "quote") {
    state.quoteEditId = id;
    state.commercialQuickFilter = "";
    state.view = "commercial";
    crmView.tab = 'quotes'; crmView.quoteOpen = true;
  } else if (type === "invoice") {
    state.invoiceEditId = id;
    state.accountingTab = "factures";
    state.view = "accounting";
  }
  renderShell();
}

function viewTitle() {
  if (state.view === "new-report") return "Nouveau rapport terrain";
  if (state.view === "actions") return "Accueil";
  if (state.view === "dashboard") return "Tableau de bord";
  if (state.view === "clients") return "Clients et sites";
  if (state.view === "scrqr") return "SCR QR";
  if (state.view === "training") return "Formation";
  if (state.view === "eaie") return "Equipements";
  if (state.view === "qhse") return "QHSE & conformité";
  if (state.view === "planning") return roleIsTechnician() ? "Mes interventions" : "Planification";
  if (state.view === "workshop") return "Atelier SCR";
  if (state.view === "commercial") return "Suivi commercial";
  if (state.view === "accounting") return "Comptabilite";
  if (state.view === "personnel") return "RH / Personnel";
  if (state.view === "recette") return "Recette V1";
  if (state.view === "users") return "Gestion des utilisateurs";
  return "Rapports terrain";
}

function viewSubtitle() {
  if (state.view === "actions") return "Voici la vue d'ensemble de vos activités";
  if (state.view === "clients") return "Gestion du portefeuille clients, des sites et des responsables.";
  if (state.view === "equipment") return "Dossiers de vie, QR codes, maintenances et documents équipements.";
  if (state.view === "planning") return "Planification, affectations et suivi des interventions.";
  if (state.view === "training") return "Parcours guidé pour former les équipes techniques à SCR Gestion et SCR Code.";
  if (state.view === "workshop") return "Suivi des équipements en atelier, diagnostics et restitutions.";
  if (state.view === "commercial") return "Devis, opportunités et relances clients.";
  if (state.view === "accounting") return "Devis, factures, paiements, impayés et suivi comptable.";
  if (state.view === "personnel") return "Fiches employés, affectations, habilitations et badges.";
  if (state.view === "qhse") return "Registres, actions correctives, audits et documents conformité.";
  if (roleIsTechnician()) return "Suivi des interventions terrain.";
  return "Pilotage opérationnel de la plateforme SCR.";
}

function navIcon(id) {
  const icons = {
    actions: `<path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-8.5Z"/>`,
    reports: `<path d="M7 3h7l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 12h8M8 16h8"/>`,
    "new-report": `<path d="M12 5v14M5 12h14"/><path d="M6 3h9l3 3v3"/>`,
    clients: `<path d="M16 11a4 4 0 1 0-8 0"/><path d="M4 21a8 8 0 0 1 16 0"/><path d="M18 8h3M19.5 6.5v3"/>`,
    planning: `<path d="M7 3v4M17 3v4M4 9h16"/><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 13h3M13 13h3M8 17h3"/>`,
    workshop: `<path d="m14 7 3 3-7 7H7v-3l7-7Z"/><path d="m16 5 3 3M5 21h14"/>`,
    scrqr: `<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2v6h-6v-2h4zM14 18h2v2h-2z"/>`,
    dashboard: `<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="4" rx="1"/><rect x="13" y="10" width="7" height="10" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/>`,
    eaie: `<path d="M4 18V6l8-3 8 3v12l-8 3-8-3Z"/><path d="M8 12h8M12 8v8"/>`,
    qhse: `<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z"/><path d="M9 12h6M12 9v6"/>`,
    training: `<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15Z"/><path d="M8 7h8M8 11h6"/>`,
    commercial: `<path d="M4 7h16v12H4z"/><path d="M4 11h16M8 7V5h8v2"/>`,
    accounting: `<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h3M13 12h3M8 16h3M13 16h3"/>`,
    personnel: `<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M8 8h8M9 17h6"/><circle cx="12" cy="12" r="2.5"/>`,
    recette: `<path d="M9 11 12 14 20 6"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>`,
    users: `<path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/><path d="M3 21a6 6 0 0 1 12 0"/><path d="M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5"/>`,
  };
  const path = icons[id] || `<circle cx="12" cy="12" r="7"/>`;
  return `<span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg></span>`;
}

function inlineIcon(id) {
  const icons = {
    list: `<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>`,
    "line-up": `<path d="m18 15-6-6-6 6"/>`,
    "line-down": `<path d="m6 9 6 6 6-6"/>`,
    "line-grip": `<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>`,
    search: `<path d="m21 21-4.3-4.3"/><circle cx="11" cy="11" r="7"/>`,
    calendar: `<path d="M7 3v4M17 3v4M4 9h16"/><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 13h3M13 13h3M8 17h3"/>`,
    flag: `<path d="M5 21V4"/><path d="M5 4h11l-1 4 1 4H5"/>`,
    intervention: `<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10l1 6a6 6 0 0 1-12 0l1-6Z"/><path d="M9 8h6"/>`,
    clock: `<circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/>`,
    report: `<path d="M7 3h7l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 13h8M8 17h6"/>`,
    shield: `<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z"/>`,
    check: `<path d="m5 12 4 4L19 6"/>`,
    qhse: `<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-5"/>`,
    quote: `<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h3"/>`,
    maintenance: `<path d="m14 7 3 3-7 7H7v-3l7-7Z"/><path d="m16 5 3 3M5 21h14"/>`,
    alert: `<path d="M12 3 22 20H2L12 3Z"/><path d="M12 9v5M12 17h.01"/>`,
    activity: `<path d="M3 12h4l3-7 4 14 3-7h4"/>`,
    rocket: `<path d="M5 15c-1 1-2 4-2 6 2 0 5-1 6-2"/><path d="M9 15 4 10l4-2c3-5 7-6 12-6 0 5-1 9-6 12l-2 4-5-5Z"/><circle cx="15" cy="9" r="2"/>`,
    qr: `<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2v6h-6v-2h4zM14 18h2v2h-2z"/>`,
    equipment: `<path d="M4 18V6l8-3 8 3v12l-8 3-8-3Z"/><path d="M8 12h8M12 8v8"/>`,
    clients: `<path d="M16 11a4 4 0 1 0-8 0"/><path d="M4 21a8 8 0 0 1 16 0"/><path d="M18 8h3M19.5 6.5v3"/>`,
    users: `<path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/><path d="M3 21a6 6 0 0 1 12 0"/><path d="M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5"/>`,
    plus: `<path d="M12 5v14M5 12h14"/>`,
    upload: `<path d="M12 16V4"/><path d="m8 8 4-4 4 4"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>`,
    filter: `<path d="M4 6h16M7 12h10M10 18h4"/>`
  };
  return `<svg class="inline-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id] || icons.activity}</svg>`;
}

function renderView() {
  const sequence = ++renderViewSequence;
  renderViewWithData(sequence);
}

async function renderViewWithData(sequence) {
  const target = document.querySelector("#view");
  if (!target) return;
  const view = state.view;
  const loadingTimer = setTimeout(() => {
    if (sequence === renderViewSequence && document.querySelector("#view")) {
      target.innerHTML = renderModuleLoading(viewTitle());
    }
  }, 120);
  try {
    await ensureViewData(view);
  } catch (error) {
    clearTimeout(loadingTimer);
    if (sequence === renderViewSequence && document.querySelector("#view")) {
      target.innerHTML = `<div class="locked">Impossible de charger ce module : ${escapeHtml(error.message || "Erreur inconnue")}</div>`;
    }
    return;
  }
  clearTimeout(loadingTimer);
  if (sequence !== renderViewSequence || state.view !== view || !document.querySelector("#view")) return;
  if (state.view === "new-report") renderReportForm();
  else if (state.view === "actions") renderActionCenter();
  else if (state.view === "dashboard") renderDashboard();
  else if (state.view === "clients") renderClients();
  else if (state.view === "scrqr") renderScrQr();
  else if (state.view === "training") renderTraining();
  else if (state.view === "eaie") renderEaie();
  else if (state.view === "qhse") renderQhse();
  else if (state.view === "planning") renderPlanning();
  else if (state.view === "workshop") renderWorkshop();
  else if (state.view === "commercial") renderCommercial();
  else if (state.view === "accounting") renderAccounting();
  else if (state.view === "personnel") renderPersonnelBadges();
  else if (state.view === "recette") renderRecetteV1();
  else if (state.view === "users") renderUsers();
  else renderReports();
}

function renderModuleLoading(title = "Module") {
  return `
    <section class="panel stack module-loading">
      <div class="spinner" aria-hidden="true"></div>
      <div>
        <strong>Chargement de ${escapeHtml(title.toLowerCase())}</strong>
        <p class="muted">SCR charge uniquement les données nécessaires à ce module.</p>
      </div>
    </section>
  `;
}

function renderTraining() {
  if (state.trainingPathSlug === TRAINING_HEIGHT_PATH_SLUG && state.trainingTab !== "catalogue") {
    return window.renderHeightTraining();
  }
  if (!state.trainingTab) state.trainingTab = "programme";
  let modules = [
    {
      id: "connexion",
      title: "Connexion et accueil technicien",
      duration: "15 min",
      level: "Fondation",
      icon: "users",
      points: ["Se connecter avec son compte SCR", "Lire les priorités du jour", "Identifier les interventions affectées"],
      objective: "Savoir ouvrir son espace technicien et comprendre les tâches à réaliser dans la journée.",
      sections: [
        ["Ce qu'il faut comprendre", "L'accueil technicien affiche uniquement les informations utiles au terrain : interventions du jour, rapports à terminer, atelier en retard et alertes. Le technicien ne doit jamais chercher dans les modules commerciaux."],
        ["Procédure", "Ouvrir app.scrtogo.com, saisir son identifiant, vérifier son nom et son rôle, puis consulter les priorités affichées. Si une intervention manque, prévenir le responsable avant de commencer."],
        ["Erreur à éviter", "Ne jamais utiliser le compte d'un collègue. Chaque action doit rester liée au bon technicien pour conserver la traçabilité."]
      ],
      quiz: "Pourquoi chaque technicien doit-il utiliser son propre compte ?"
    },
    {
      id: "qr",
      title: "Scan QR et dossier équipement",
      duration: "25 min",
      level: "Terrain",
      icon: "qr",
      points: ["Scanner ou saisir le QR", "Contrôler client, site et équipement", "Consulter l'historique avant intervention"],
      objective: "Savoir identifier un équipement avec son QR permanent et ouvrir son dossier de vie numérique.",
      sections: [
        ["Ce qu'il faut comprendre", "Le QR Code ne remplace pas la fiche équipement. Il ouvre simplement le dossier de vie stocké dans SCR Gestion : client, site, historique, photos, maintenances et anomalies."],
        ["Procédure", "Scanner le QR, vérifier le code équipement, le client, le site et l'emplacement. Si le QR est absent ou illisible, saisir l'identifiant manuellement."],
        ["Erreur à éviter", "Ne jamais créer une deuxième fiche si l'équipement existe déjà. Il faut rechercher l'équipement avant toute création."]
      ],
      quiz: "Que faut-il faire si le QR est illisible mais que le code équipement est visible ?"
    },
    {
      id: "controle",
      title: "Contrôle terrain",
      duration: "35 min",
      level: "Pratique",
      icon: "equipment",
      points: ["Renseigner l'état de l'équipement", "Ajouter photos et fichiers", "Déclarer une anomalie si nécessaire"],
      objective: "Savoir réaliser un contrôle simple, clair et exploitable par le responsable technique.",
      sections: [
        ["Ce qu'il faut comprendre", "Un bon contrôle terrain doit permettre à une autre personne de comprendre l'état réel de l'équipement sans être sur place."],
        ["Procédure", "Contrôler l'état apparent, vérifier les informations techniques, ajouter les photos utiles, renseigner l'anomalie si nécessaire et proposer une recommandation claire."],
        ["Erreur à éviter", "Écrire seulement « à revoir » n'est pas suffisant. Il faut préciser l'équipement, le problème, la gravité et l'action recommandée."]
      ],
      quiz: "Quelles informations sont indispensables pour déclarer une anomalie exploitable ?"
    },
    {
      id: "rapport",
      title: "Rapport et signature client",
      duration: "30 min",
      level: "Validation",
      icon: "report",
      points: ["Compléter le rapport", "Collecter la signature client", "Soumettre pour validation"],
      objective: "Savoir terminer une intervention avec un rapport clair, signé et prêt pour validation.",
      sections: [
        ["Ce qu'il faut comprendre", "Le rapport terrain devient une preuve technique pour SCR et pour le client. Il doit être lisible, complet et professionnel."],
        ["Procédure", "Relire le résumé, vérifier les anomalies, ajouter les photos, faire signer le client, puis soumettre le rapport au responsable."],
        ["Erreur à éviter", "Ne pas quitter le site sans signature ou sans justification si le client est absent ou refuse de signer."]
      ],
      quiz: "Pourquoi la signature client est-elle importante dans le rapport terrain ?"
    },
    {
      id: "atelier",
      title: "Atelier SCR",
      duration: "30 min",
      level: "Atelier",
      icon: "maintenance",
      points: ["Réceptionner un équipement", "Suivre diagnostic, recharge et contrôle", "Identifier les retards atelier"],
      objective: "Comprendre le parcours d'un équipement entre la réception atelier et la restitution client.",
      sections: [
        ["Ce qu'il faut comprendre", "L'atelier fonctionne par étapes : réception, diagnostic, recharge ou réparation, essais, contrôle qualité, prêt livraison et restitution."],
        ["Procédure", "À la réception, saisir uniquement les informations nécessaires. Le diagnostic, les pièces, les essais et le contrôle final viennent dans les étapes suivantes."],
        ["Erreur à éviter", "Ne pas remplir tout le processus au moment de la réception. Chaque étape doit être faite au bon moment par la bonne personne."]
      ],
      quiz: "Pourquoi la réception atelier ne doit-elle pas demander tout le diagnostic dès le départ ?"
    },
    {
      id: "qualite",
      title: "Qualité des données",
      duration: "20 min",
      level: "Bonnes pratiques",
      icon: "alert",
      points: ["Éviter les doublons", "Vérifier GPS et photos", "Respecter le workflow SCR"],
      objective: "Comprendre pourquoi la qualité des données est aussi importante que l'intervention technique.",
      sections: [
        ["Ce qu'il faut comprendre", "Les données saisies par le technicien alimentent l'historique équipement, les rapports, les devis correctifs, les tableaux de bord et la relation client."],
        ["Procédure", "Toujours vérifier le client, le site, l'équipement, les photos, le GPS et le statut avant de soumettre."],
        ["Erreur à éviter", "Créer des doublons, oublier les photos ou utiliser un mauvais site peut rendre le suivi client inutilisable."]
      ],
      quiz: "Quelles conséquences peut avoir une mauvaise donnée terrain ?"
    }
  ];
  const defaultTrainingModules = modules;
  const aquaphonModules = [
    {
      id: "a150-bruit-fuite",
      title: "Comprendre le bruit d'une fuite",
      duration: "40 min",
      level: "Débutant",
      icon: "activity",
      points: ["Bruit utile", "Propagation selon le matériau", "Signal stable", "Parasites à éliminer"],
      objective: "Comprendre comment naît le bruit d'une fuite, comment il se propage et pourquoi une mesure doit toujours être interprétée avec prudence.",
      sections: [
        ["Principe acoustique", "Une fuite sous pression crée une turbulence. Cette turbulence produit un bruit qui se transmet dans l'eau, la conduite, les accessoires métalliques et parfois le sol."],
        ["Ce que l'A150 aide à comparer", "Le technicien ne cherche pas seulement la valeur la plus forte. Il compare la stabilité du signal, le caractère du son, la répétabilité et l'évolution entre plusieurs points."],
        ["Influence du réseau", "La pression, le diamètre, le matériau, la profondeur, la nature du sol et les équipements en fonctionnement modifient fortement la façon dont le bruit est entendu."],
        ["Pratique", "Comparer successivement un point témoin, un point proche de la fuite, un point éloigné et un point exposé à un bruit parasite."]
      ],
      quiz: "Quels sont les trois indices qui permettent de distinguer un bruit de fuite d'un bruit parasite ?"
    },
    {
      id: "a150-prise-main",
      title: "Prise en main de l'AQUAPHON A150",
      duration: "35 min",
      level: "Débutant",
      icon: "equipment",
      points: ["Récepteur A150", "Activation HOLD", "Volume et protection auditive"],
      objective: "Savoir préparer l'A150, connecter les accessoires et lire l'écran principal.",
      sections: [
        ["Commandes", "Identifier le bouton Activation, les flèches, FILTER, MENU, ENTER, MIN/MAX et HOLD/TOGGLE."],
        ["Réglage de départ SCR", "Mode MIN, activation HOLD, protection auditive élevée, volume modéré et filtres larges au début."],
        ["Pratique", "Connecter le microphone et le casque, démarrer une mesure, modifier le volume, arrêter la mesure et lire les valeurs affichées."]
      ],
      quiz: "Quel réglage SCR doit être utilisé au départ pour une recherche courante ?"
    },
    {
      id: "a150-microphones",
      title: "Maîtriser les microphones",
      duration: "45 min",
      level: "Terrain",
      icon: "maintenance",
      points: ["TM200 pour prélocaliser", "BM200 sur sol dur", "BM230 sur terrain meuble", "UM200 universel"],
      objective: "Choisir le bon microphone selon le point d'écoute, le sol et l'objectif de mesure.",
      sections: [
        ["TM200", "Utiliser principalement pour la prélocalisation sur hydrant, vanne ou accessoire accessible."],
        ["BM200 / BM230", "Utiliser BM200 sur béton, asphalte ou pavés ; utiliser BM230 sur terre, gravier ou gazon."],
        ["Exercice", "Écouter cinq accessoires du même réseau, puis effectuer des mesures successives le long d'un tracé présumé."]
      ],
      quiz: "Quel microphone choisir pour localiser au sol sur un terrain meuble ?"
    },
    {
      id: "a150-prelocalisation",
      title: "Prélocalisation sur hydrants",
      duration: "40 min",
      level: "Terrain",
      icon: "filter",
      points: ["Écouter H1 à H4", "Comparer les MIN", "Identifier une section suspecte"],
      objective: "Déterminer dans quelle portion du réseau la fuite est probablement située.",
      sections: [
        ["Situation", "Réseau pédagogique : H1 - H2 - H3 - H4, avec une fuite inconnue entre H2 et H3."],
        ["Méthode", "Écouter chaque hydrant, noter le niveau minimum, le caractère du bruit et sa stabilité."],
        ["Règle SCR", "Prélocaliser, comparer, confirmer, puis localiser au sol. Ne jamais annoncer une fuite uniquement parce qu'un hydrant donne la valeur la plus élevée."]
      ],
      quiz: "Que signifie une valeur MIN plus élevée sur H3 par rapport à H1 ?"
    },
    {
      id: "a150-localisation-sol",
      title: "Localisation précise au sol",
      duration: "45 min",
      level: "Terrain",
      icon: "search",
      points: ["Espacement large", "Réduction progressive", "Confirmation par répétition"],
      objective: "Localiser progressivement la zone la plus probable après prélocalisation.",
      sections: [
        ["Méthode", "Commencer avec un espacement relativement large, puis réduire autour de la zone présentant le signal le plus caractéristique."],
        ["Interprétation", "Comparer les valeurs MIN, mais aussi le caractère du son, la stabilité et la répétabilité."],
        ["Marquage", "Marquer seulement après réécoute, comparaison, élimination des parasites et confirmation."]
      ],
      quiz: "Pourquoi faut-il répéter les mesures avant de marquer une zone ?"
    },
    {
      id: "a150-filtres",
      title: "Utilisation des filtres",
      duration: "35 min",
      level: "Technique",
      icon: "filter",
      points: ["Passe-bande", "SCAN", "Notch 50/60 Hz"],
      objective: "Utiliser les filtres pour mieux distinguer le bruit recherché sans confondre filtrage et diagnostic.",
      sections: [
        ["Principe", "Le filtre ne trouve pas la fuite. Il aide le technicien à mieux distinguer le bruit utile."],
        ["Exercice", "Écouter sans optimisation, lancer SCAN, écouter le résultat, ajuster manuellement si nécessaire et comparer."],
        ["Parasite électrique", "Faire une mesure près d'un équipement électrique et comparer Notch OFF, 50 Hz et 60 Hz."]
      ],
      quiz: "À quoi sert le filtre Notch 50/60 Hz ?"
    },
    {
      id: "a150-ria",
      title: "Recherche de fuite sur réseau RIA",
      duration: "45 min",
      level: "Spécialisé",
      icon: "maintenance",
      points: ["Étudier le réseau", "Comparer les points accessibles", "Distinguer hydraulique et acoustique"],
      objective: "Utiliser l'A150 comme outil complémentaire lorsqu'une fuite ou perte de pression est suspectée sur un réseau RIA.",
      sections: [
        ["Procédure", "Étudier le réseau, identifier les points accessibles, vérifier les conditions hydrauliques, écouter, comparer et réduire la zone."],
        ["Conduite enterrée", "Lorsque la branche suspecte est enterrée, passer à la localisation au sol avec le microphone adapté."],
        ["Important", "Une anomalie de pression sur un RIA ne signifie pas automatiquement qu'il existe une fuite enterrée."]
      ],
      quiz: "Pourquoi faut-il distinguer diagnostic hydraulique et recherche acoustique ?"
    },
    {
      id: "a150-reseau-complet",
      title: "Exercice réseau incendie complet",
      duration: "60 min",
      level: "Pratique",
      icon: "intervention",
      points: ["Inspection", "Prélocalisation", "Localisation", "Confirmation", "Marquage"],
      objective: "Réaliser un scénario complet lorsqu'un client signale une perte de pression sans fuite visible.",
      sections: [
        ["Scénario", "Le client signale que le réseau incendie perd de la pression, mais aucune fuite n'est visible."],
        ["Mission", "Examiner le réseau, identifier hydrants et vannes, mesurer les points accessibles, localiser au sol, confirmer et marquer."],
        ["Livrable", "Renseigner une fiche claire avec matériel utilisé, mesures, observations, zone suspecte et conclusion."]
      ],
      quiz: "Quelles sont les cinq phases de l'exercice réseau complet ?"
    },
    {
      id: "a150-cas-difficiles",
      title: "Cas difficiles et bruits parasites",
      duration: "45 min",
      level: "Technique",
      icon: "alert",
      points: ["Identifier la source", "Comparer à un point témoin", "Revenir plus tard", "Conclure avec prudence"],
      objective: "Reconnaître les bruits parasites et justifier une conclusion technique prudente.",
      sections: [
        ["Parasites courants", "Circulation routière, groupe électrogène, pompe incendie, compresseur, moteurs, pluie, vent, travaux voisins, vibration d'une structure métallique ou écoulement normal."],
        ["Méthode SCR", "Avant de conclure, écouter un point témoin, couper si possible la source parasite, répéter la mesure et comparer le même point à un autre moment."],
        ["Décision terrain", "Si le bruit reste instable ou non répétable, le rapport doit indiquer une suspicion ou une zone à recontrôler, jamais une localisation définitive."],
        ["Exercice", "Le formateur introduit volontairement un bruit parasite. Le technicien doit expliquer pourquoi il retient ou écarte l'hypothèse de fuite."]
      ],
      quiz: "Que doit faire le technicien lorsqu'un bruit parasite rend la mesure incertaine ?"
    },
    {
      id: "a150-pvc-pehd",
      title: "PVC et PEHD",
      duration: "40 min",
      level: "Spécialisé",
      icon: "equipment",
      points: ["Signal plus faible", "Maillage plus serré", "Accessoires métalliques", "Confirmation renforcée"],
      objective: "Adapter la méthode aux réseaux plastiques où les vibrations se propagent différemment.",
      sections: [
        ["Pourquoi c'est plus difficile", "Le PVC et le PEHD transmettent souvent moins bien les vibrations que l'acier ou la fonte. Le signal peut devenir faible, diffus ou très dépendant des accessoires accessibles."],
        ["Méthode adaptée", "Réduire les distances entre points, multiplier les mesures, écouter les vannes et pièces métalliques, puis confirmer par plusieurs passages."],
        ["Erreur fréquente", "Ne pas comparer directement un signal sur conduite métallique avec un signal sur conduite plastique sans tenir compte du matériau et de la profondeur."],
        ["Règle SCR", "Plus le signal est faible, plus la conclusion doit être prudente et documentée."]
      ],
      quiz: "Pourquoi les réseaux plastiques nécessitent-ils davantage de points de mesure ?"
    },
    {
      id: "a150-methodologie",
      title: "Méthodologie SCR d'intervention",
      duration: "40 min",
      level: "Méthode SCR",
      icon: "report",
      points: ["Préparer", "Inspecter", "Prélocaliser", "Localiser", "Confirmer", "Marquer", "Documenter"],
      objective: "Appliquer la méthode SCR complète pour une intervention professionnelle et traçable.",
      sections: [
        ["Préparer", "Comprendre le problème du client, identifier le réseau, récupérer les plans disponibles et vérifier l'A150."],
        ["Intervenir", "Inspecter visuellement, prélocaliser sur points fixes, localiser au sol, confirmer puis marquer la zone suspecte."],
        ["Documenter", "Ajouter photos, emplacement, mesures, observations et conclusion technique dans le rapport."]
      ],
      quiz: "Pourquoi la documentation est-elle aussi importante que la mesure acoustique ?"
    },
    {
      id: "a150-rapport",
      title: "Rapport SCR et examen final",
      duration: "60 min",
      level: "Validation",
      icon: "report",
      points: ["Faits observés", "Mesures", "Interprétation", "Conclusion prudente", "Recommandation"],
      objective: "Rédiger un rapport technique clair, prudent et exploitable par le client, puis réussir l'évaluation Niveau 1.",
      sections: [
        ["Structure du rapport", "Séparer clairement le contexte, les points contrôlés, les mesures, les observations, l'interprétation, la conclusion et les recommandations."],
        ["Formulation professionnelle", "Éviter les certitudes non démontrées. Utiliser des formulations comme : zone suspecte, fuite probable, fuite non confirmée ou contrôle complémentaire recommandé."],
        ["Preuves à joindre", "Ajouter les photos utiles, le croquis des points de mesure, les valeurs significatives et les limites rencontrées pendant l'intervention."],
        ["Examen pratique", "Sélectionner les microphones, préparer l'A150, prélocaliser, localiser, gérer un parasite, confirmer, marquer et expliquer le raisonnement."],
        ["Évaluation", "Préparation A150 10, choix microphone 10, prélocalisation 15, filtres 10, localisation 20, parasites 10, confirmation 10, sécurité 5, rapport 10."]
      ],
      quiz: "Quelles conclusions possibles doivent apparaître dans un rapport SCR ?"
    }
  ];
  const trainingPathConfigs = {
    [TRAINING_HEIGHT_PATH_SLUG]: window.SCR_HEIGHT_COURSE,
    [TRAINING_PATH_SLUG]: {
      slug: TRAINING_PATH_SLUG,
      title: "Utilisation de SCR Gestion et SCR Code",
      description: "Apprendre à utiliser la plateforme, scanner les QR codes, réaliser les contrôles terrain et soumettre les rapports.",
      icon: "qr",
      duration: "2 h 35",
      level: "Technicien terrain",
      modules: defaultTrainingModules,
      exerciseTitle: "Scénario complet à réaliser sur téléphone Android",
      visualHint: "Prévoir ici une photo terrain, une capture écran ou une courte vidéo liée au module."
    },
    [TRAINING_A150_PATH_SLUG]: {
      slug: TRAINING_A150_PATH_SLUG,
      title: "Recherche acoustique de fuites – AQUAPHON A150",
      description: "Préparer l'A150, prélocaliser une fuite, localiser au sol, interpréter les signaux et documenter l'intervention.",
      icon: "search",
      duration: "7 h 30",
      level: "Technique Niveau 1",
      modules: aquaphonModules,
      exerciseTitle: "Examen pratique final sur réseau d'essai",
      visualHint: "Prévoir ici une photo de l'AQUAPHON A150, des microphones TM200/BM200/BM230 ou une scène de recherche de fuite."
    }
  };
  const aquaphonModuleDetails = {
    "a150-bruit-fuite": {
      image: "/assets/training/module-1.webp",
      caption: "Comprendre le bruit de fuite : principe du bruit, propagation et impact du matériau.",
      supportImages: [
        ["/assets/training/lecture-resultats-a150.webp", "Lecture des résultats : interpréter la valeur, la stabilité et le caractère du signal."],
        ["/assets/training/recherche-fuite-hydrant.webp", "Application terrain : écouter un point accessible puis comparer avec les autres points du réseau."],
        ["/assets/training/aquaphon-bm200.webp", "Localisation au sol : le bruit utile doit rester cohérent lorsque les mesures se rapprochent."]
      ],
      procedure: ["Stabiliser le réseau et noter la pression disponible.", "Choisir un point témoin supposé sain.", "Écouter un point proche de la fuite ou de la zone suspecte.", "Comparer la valeur MIN, la stabilité et le caractère du bruit.", "Répéter la mesure après un court délai.", "Écarter les bruits de pompe, circulation, compresseur ou vibration métallique."],
      exercise: "Comparer quatre écoutes : point témoin, point suspect, point proche d'une pompe et point exposé à la circulation. Le technicien doit expliquer quel bruit est le plus compatible avec une fuite.",
      safety: "Ne jamais manipuler une installation sous pression sans autorisation du responsable technique.",
      report: "Décrire le contexte, le type de réseau, les points écoutés, les valeurs observées, les parasites possibles et la raison de la conclusion."
    },
    "a150-prise-main": {
      image: "/assets/training/formation-a150-techniciens.webp",
      caption: "Prise en main en salle : chaque technicien doit manipuler l'appareil avant terrain réel.",
      supportImages: [
        ["/assets/training/lecture-resultats-a150.webp", "Modèle de lecture : identifier MIN, MAX, niveau sonore et stabilité."]
      ],
      procedure: ["Contrôler l'état de l'A150 et la charge batterie.", "Connecter le casque et le microphone.", "Régler le volume à un niveau modéré.", "Activer HOLD et vérifier le mode MIN.", "Faire une mesure courte et lire MIN/MAX."],
      exercise: "Chaque technicien démarre et arrête trois mesures, puis explique les valeurs affichées.",
      safety: "Toujours commencer avec un volume bas pour protéger l'audition.",
      report: "Noter le matériel utilisé et le réglage de départ retenu."
    },
    "a150-microphones": {
      image: "/assets/training/aquaphon-bm200.webp",
      caption: "Le choix du microphone dépend du point d'écoute et de la nature du sol.",
      supportImages: [
        ["/assets/training/aquaphon-bm200.webp", "BM200 : localisation au sol sur surface dure."],
        ["/assets/training/aquaphon-bm230.webp", "BM230 : localisation sur terre, gravier ou gazon."],
        ["/assets/training/lecture-resultats-a150.webp", "Lecture des valeurs pendant une comparaison de points."]
      ],
      procedure: ["Identifier le point d'écoute : accessoire, hydrant, vanne ou sol.", "Choisir TM200, BM200, BM230 ou UM200.", "Poser le capteur sans choc.", "Attendre la stabilisation du signal.", "Comparer plusieurs points avant décision."],
      exercise: "Écouter cinq accessoires, puis refaire une série au sol avec BM200 ou BM230.",
      safety: "Ne pas intervenir sur une voirie ou une zone de circulation sans balisage.",
      report: "Indiquer le microphone utilisé pour chaque série de mesures."
    },
    "a150-prelocalisation": {
      image: "/assets/training/recherche-fuite-hydrant.webp",
      caption: "La prélocalisation sert à choisir une portion suspecte, pas à annoncer une position exacte.",
      supportImages: [
        ["/assets/training/lecture-resultats-a150.webp", "Tableau mental de comparaison : un point élevé est un indice, pas une preuve isolée."],
        ["/assets/training/module-12.webp", "Rappel hydrant : vérifier l'accessibilité, l'état apparent et la sécurité avant l'écoute."]
      ],
      procedure: ["Écouter H1 et noter MIN, bruit et stabilité.", "Répéter sur H2, H3 et H4.", "Comparer les valeurs et le caractère du son.", "Identifier la portion prioritaire.", "Confirmer par une deuxième passe."],
      exercise: "Sur un schéma H1-H2-H3-H4, interpréter les valeurs 180, 620, 760 et 240.",
      safety: "Ouvrir les regards et accéder aux hydrants uniquement avec autorisation et vigilance.",
      report: "Présenter les mesures sous forme de tableau et écrire uniquement 'zone suspecte'."
    },
    "a150-localisation-sol": {
      image: "/assets/training/aquaphon-bm230.webp",
      caption: "La localisation au sol se fait par resserrement progressif autour du signal le plus cohérent.",
      supportImages: [
        ["/assets/training/aquaphon-bm200.webp", "Mesure sur surface dure : poser le capteur sans choc."],
        ["/assets/training/aquaphon-bm230.webp", "Mesure sur terrain meuble : multiplier les points rapprochés."]
      ],
      procedure: ["Tracer la conduite présumée.", "Mesurer avec un espacement large.", "Repérer la zone au signal le plus caractéristique.", "Réduire l'espacement autour de cette zone.", "Répéter les mesures et marquer après confirmation."],
      exercise: "Interpréter les points P1 à P6 et justifier pourquoi P4 devient prioritaire.",
      safety: "Ne pas marquer une zone d'ouverture de sol sans confirmation et validation responsable.",
      report: "Ajouter le croquis de mesure, les distances approximatives et la zone suspecte confirmée."
    },
    "a150-filtres": {
      image: "/assets/training/lecture-resultats-a150.webp",
      caption: "Les filtres aident à isoler le bruit utile, mais ne remplacent jamais l'analyse du technicien.",
      supportImages: [
        ["/assets/training/lecture-resultats-a150.webp", "Modèle de lecture des résultats : comparer avant et après filtrage."]
      ],
      procedure: ["Écouter sans optimisation.", "Lancer SCAN.", "Comparer le résultat.", "Ajuster manuellement si nécessaire.", "Tester Notch près d'un parasite électrique."],
      exercise: "Comparer Notch OFF, 50 Hz et 60 Hz près d'un équipement électrique.",
      safety: "Ne pas prolonger inutilement l'écoute à volume élevé.",
      report: "Indiquer les filtres utilisés et leur effet sur la lisibilité du signal."
    },
    "a150-ria": {
      image: "/assets/training/recherche-fuite-ria.webp",
      caption: "Sur réseau RIA, l'A150 complète le diagnostic hydraulique mais ne le remplace pas.",
      supportImages: [
        ["/assets/training/recherche-fuite-ria.webp", "Écoute et comparaison sur réseau incendie."],
        ["/assets/training/recherche1-fuite-ria.webp", "Recherche complémentaire sur une autre portion du réseau."]
      ],
      procedure: ["Étudier le réseau RIA.", "Identifier les points accessibles.", "Vérifier les conditions hydrauliques.", "Écouter et comparer les branches.", "Localiser au sol si une conduite enterrée est suspecte."],
      exercise: "À partir d'une perte de pression, distinguer les hypothèses hydrauliques et acoustiques.",
      safety: "Ne jamais purger ou mettre en pression sans accord du responsable site.",
      report: "Séparer clairement 'perte de pression constatée' et 'indice acoustique relevé'."
    },
    "a150-reseau-complet": {
      image: "/assets/training/module-8.webp",
      caption: "Exercice réseau complet : dérouler une mission depuis le diagnostic jusqu'à la conclusion.",
      supportImages: [
        ["/assets/training/module-8A.webp", "Étape 1 : analyser le réseau et prélocaliser la section suspecte."],
        ["/assets/training/module-8B.webp", "Étape 2 : localiser et confirmer la fuite au sol."],
        ["/assets/training/module-8C.webp", "Étape 3 : marquer, documenter et préparer le rapport."],
        ["/assets/training/recherche-fuite-ria.webp", "Vérification terrain sur réseau incendie."],
        ["/assets/training/lecture-resultats-a150.webp", "Lecture et interprétation des résultats."]
      ],
      procedure: ["Inspecter les installations visibles.", "Prélocaliser sur points fixes.", "Localiser au sol.", "Confirmer par plusieurs passages.", "Marquer la zone et documenter."],
      exercise: "Réaliser une recherche complète sur réseau d'essai sans connaître la position de la fuite.",
      safety: "Travailler en binôme si la zone est isolée, bruyante ou proche de circulation.",
      report: "Rédiger une fiche d'intervention exploitable par un responsable HSE."
    },
    "a150-cas-difficiles": {
      image: "/assets/training/module-9.webp",
      caption: "Cas difficiles : identifier le vrai bruit de fuite et éliminer les parasites.",
      supportImages: [
        ["/assets/training/lecture-resultats-a150.webp", "Une valeur élevée doit être confirmée par le son, la stabilité et la répétition."],
        ["/assets/training/recherche-fuite-hydrant.webp", "Revenir au point accessible après élimination des bruits parasites."],
        ["/assets/training/recherche-fuite-ria.webp", "Sur réseau incendie, distinguer bruit hydraulique, vibration structurelle et bruit mécanique."]
      ],
      procedure: ["Observer l'environnement avant de poser le microphone.", "Identifier les machines, pompes, circulation, groupes électrogènes ou travaux à proximité.", "Mesurer un point témoin éloigné.", "Mesurer le point suspect.", "Attendre ou faire arrêter la source parasite si possible.", "Reprendre la mesure et comparer les résultats.", "Classer la conclusion : confirmé, probable, incertain ou à recontrôler."],
      exercise: "Le formateur crée trois situations : bruit continu stable, bruit intermittent et bruit mécanique. Le technicien doit classer chaque cas et justifier son choix.",
      safety: "Ne pas retirer ses EPI pour mieux entendre ; adapter plutôt le point de mesure.",
      report: "Mentionner clairement les parasites observés, les points témoins utilisés, les mesures répétées et la limite de fiabilité si le doute persiste."
    },
    "a150-pvc-pehd": {
      image: "/assets/training/module-10.webp",
      caption: "PVC / PEHD : comprendre pourquoi le signal est plus faible et adapter la méthode.",
      supportImages: [
        ["/assets/training/aquaphon-bm230.webp", "Sur terrain meuble ou signal faible, réduire les espacements."],
        ["/assets/training/lecture-resultats-a150.webp", "Comparer plusieurs valeurs faibles avant de conclure."]
      ],
      procedure: ["Identifier si le réseau est PVC, PEHD ou mixte.", "Repérer les vannes, brides, poteaux, regards et accessoires métalliques.", "Commencer par les accessoires avant le sol.", "Réduire fortement l'espacement entre les points.", "Répéter les mesures dans les deux sens du tracé.", "Comparer la tendance plutôt qu'une seule valeur.", "Demander un contrôle complémentaire si le signal reste faible."],
      exercise: "Sur un tracé simulé, réaliser une série tous les 2 m puis tous les 1 m autour de la zone suspecte. Le technicien doit expliquer pourquoi la conclusion est plus prudente que sur acier.",
      safety: "Éviter toute conclusion définitive lorsque le signal reste faible et non répétable.",
      report: "Indiquer le matériau présumé, les accessoires utilisés, l'espacement des mesures, les limites du signal et le niveau de confiance de la conclusion."
    },
    "a150-methodologie": {
      image: "/assets/training/formation-a150-techniciens.webp",
      caption: "La méthode SCR protège le client et le technicien : préparer, confirmer, documenter.",
      supportImages: [
        ["/assets/training/recherche-fuite-hydrant.webp", "Prélocaliser."],
        ["/assets/training/aquaphon-bm200.webp", "Localiser."],
        ["/assets/training/lecture-resultats-a150.webp", "Documenter."]
      ],
      procedure: ["Préparer la mission.", "Inspecter le réseau.", "Prélocaliser.", "Localiser.", "Confirmer.", "Marquer.", "Documenter."],
      exercise: "Remettre dans l'ordre les étapes d'une intervention complète et expliquer leur rôle.",
      safety: "Aucune ouverture de sol ne doit être recommandée sans validation technique.",
      report: "Le rapport doit permettre de refaire mentalement le raisonnement du technicien."
    },
    "a150-rapport": {
      image: "/assets/training/module-8C.webp",
      caption: "Rapport final : marquer, documenter et restituer une conclusion technique exploitable.",
      supportImages: [
        ["/assets/training/lecture-resultats-a150.webp", "Modèle complémentaire : lecture et restitution des résultats A150."],
        ["/assets/training/module-8.webp", "Exemple d'intervention complète à transformer en rapport client."],
        ["/assets/training/formation-a150-techniciens.webp", "Validation et échange avec les techniciens."]
      ],
      procedure: ["Renseigner le client, le site, la date, le réseau concerné et les conditions d'essai.", "Lister les points mesurés avec valeurs et observations.", "Ajouter un croquis simple ou une photo annotée si nécessaire.", "Séparer faits mesurés et interprétation technique.", "Formuler une conclusion prudente.", "Indiquer l'action recommandée : réparation, recherche complémentaire, surveillance ou absence d'indice."],
      exercise: "À partir d'un jeu de mesures, rédiger quatre conclusions différentes : fuite localisée, fuite probable, zone suspecte à confirmer et aucune fuite acoustiquement identifiable.",
      safety: "Ne jamais écrire une certitude si les mesures ne permettent pas de la démontrer.",
      report: "Le rapport doit permettre à la Direction SCR et au client de comprendre la méthode, la zone suspecte, les limites et la recommandation sans ambiguïté."
    }
  };
  const currentPath = trainingPathConfigs[state.trainingPathSlug] || trainingPathConfigs[TRAINING_PATH_SLUG];
  state.trainingPathSlug = currentPath.slug;
  modules = currentPath.modules.map((module) => ({ ...module, ...(aquaphonModuleDetails[module.id] || {}) }));
  if (!modules.some((module) => module.id === state.trainingLessonId)) state.trainingLessonId = modules[0].id;
  const selectedModule = modules.find((module) => module.id === state.trainingLessonId) || modules[0];
  const selfProgress = getSelfTrainingProgress(modules);
  let scenarioSteps = [
    ["1", "Connexion technicien", "Ouvrir app.scrtogo.com ou l'application terrain et vérifier son profil."],
    ["2", "Intervention du jour", "Sélectionner une intervention planifiée et confirmer le client/site."],
    ["3", "QR équipement", "Scanner le QR ou saisir l'identifiant permanent de l'équipement."],
    ["4", "Contrôle", "Renseigner l'état, les mesures, l'anomalie éventuelle, les photos et les fichiers."],
    ["5", "GPS et signature", "Valider la localisation, faire signer le client, puis soumettre le rapport."],
    ["6", "Validation", "Le responsable vérifie, valide et génère le rapport PDF."],
    ["7", "Historique", "Contrôler que l'intervention apparaît dans le dossier de vie de l'équipement."]
  ];
  let checklist = [
    "Un compte technicien de test est disponible.",
    "Un client, un site et un équipement de formation sont créés.",
    "Le QR de l'équipement ouvre le bon dossier.",
    "La prise de photo fonctionne sur téléphone Android.",
    "Le GPS est autorisé dans le navigateur.",
    "Le rapport PDF est lisible et complet.",
    "Le technicien ne voit ni prix, ni devis, ni facture."
  ];
  let validationItems = [
    "Connexion réussie avec un compte technicien.",
    "Intervention du jour ouverte depuis le planning.",
    "QR Code scanné ou identifiant saisi correctement.",
    "Équipement, client et site vérifiés avant contrôle.",
    "Contrôle technique complété sans champ essentiel manquant.",
    "Photo terrain ajoutée depuis téléphone Android.",
    "GPS autorisé et localisation vérifiée.",
    "Anomalie déclarée avec gravité et recommandation.",
    "Signature client collectée.",
    "Rapport soumis puis retrouvé dans l'historique équipement.",
    "Aucune donnée commerciale visible pour le technicien."
  ];
  if (currentPath.slug === TRAINING_A150_PATH_SLUG) {
    scenarioSteps = [
      ["1", "Préparation", "Comprendre la demande client, récupérer le plan disponible et vérifier l'A150, le casque et les microphones."],
      ["2", "Inspection", "Identifier les hydrants, vannes, RIA, pompes, regards et indices visibles sur le terrain."],
      ["3", "Prélocalisation", "Écouter les points accessibles avec TM200 et comparer les niveaux MIN et le caractère du bruit."],
      ["4", "Localisation au sol", "Utiliser BM200 ou BM230 selon le terrain, puis réduire progressivement l'espacement."],
      ["5", "Filtres et parasites", "Tester les filtres, identifier les parasites et confirmer la répétabilité du signal."],
      ["6", "Marquage", "Marquer uniquement la zone suspecte confirmée, sans annoncer une certitude non démontrée."],
      ["7", "Rapport", "Rédiger une conclusion prudente distinguant faits, interprétation et recommandation."]
    ];
    checklist = [
      "A150 chargé et opérationnel.",
      "Casque et protection auditive vérifiés.",
      "TM200, BM200, BM230 ou UM200 disponibles selon le terrain.",
      "Plan ou schéma du réseau disponible si possible.",
      "EPI portés avant intervention.",
      "Fiche de relevés prête pour noter les points et valeurs MIN.",
      "Zone d'essai sécurisée pour l'examen pratique."
    ];
    validationItems = [
      "Préparation correcte de l'A150 et de ses accessoires.",
      "Choix du microphone adapté à la situation.",
      "Prélocalisation réalisée sur plusieurs points fixes.",
      "Utilisation des filtres expliquée et justifiée.",
      "Localisation au sol réalisée par réduction progressive.",
      "Bruits parasites identifiés ou écartés.",
      "Mesures répétées avant conclusion.",
      "Règles de sécurité et EPI respectés.",
      "Zone suspecte marquée seulement après confirmation.",
      "Rapport distinguant faits, interprétation et conclusion.",
      "Score final supérieur ou égal à 80/100 pour Niveau 1."
    ];
  }
  const demoClient = state.clients.find((client) => client.name === "FORMATION SCR - CLIENT TEST");
  const demoSite = state.sites.find((site) => site.name === "SITE FORMATION SCR");
  const demoAsset = state.equipmentAssets.find((asset) => asset.assetCode === "FORM-SCR-EXT-001");
  const progress = getTrainingProgress(validationItems);
  const moduleIndex = Math.max(0, modules.findIndex((module) => module.id === selectedModule.id));
  const previousModule = modules[moduleIndex - 1];
  const nextModule = modules[moduleIndex + 1];
  const tabs = [
    ["catalogue", "Catalogue"],
    ["programme", "Programme"],
    ["module", "Module en cours"],
    ["exercice", "Exercice pratique"],
    ["validation", "Validation"],
    ["ressources", "Ressources"],
    ["certificats", "Attestations"],
    ...(roleCanAdminUsers() ? [["suivi", "Suivi Direction"]] : [])
  ];
  const progressForPath = (pathSlug, pathModules) => {
    const record = (state.trainingProgress || []).find((item) => item.userId === state.user?.id && item.pathSlug === pathSlug);
    const completed = record?.completedModules || {};
    const done = pathModules.filter((module) => completed[module.id]).length;
    const total = pathModules.length || 1;
    const percent = Math.round((done / total) * 100);
    return pathSlug === currentPath.slug ? selfProgress.percent : percent;
  };
  const defaultPathProgress = progressForPath(TRAINING_PATH_SLUG, defaultTrainingModules);
  const aquaphonPathProgress = progressForPath(TRAINING_A150_PATH_SLUG, aquaphonModules);
  const trainingPaths = [
    { slug: TRAINING_HEIGHT_PATH_SLUG, title: window.SCR_HEIGHT_COURSE.title,
      description: "Préparation théorique aux interventions sur portiques et RTG. Exercices pratiques et autorisation à valider séparément.",
      icon: "qhse", modules: 10, duration: "6 h indicatives", level: "Préparation théorique",
      progress: progressForPath(TRAINING_HEIGHT_PATH_SLUG, window.SCR_HEIGHT_COURSE.modules), status: "Lecture et auto-évaluation" },
    {
      slug: TRAINING_PATH_SLUG,
      title: "Utilisation de SCR Gestion et SCR Code",
      description: "Apprendre à utiliser la plateforme, scanner les QR codes, réaliser les contrôles terrain et soumettre les rapports.",
      icon: "qr",
      modules: defaultTrainingModules.length,
      duration: "2 h 35",
      level: "Technicien terrain",
      progress: defaultPathProgress,
      status: defaultPathProgress >= 100 ? "Terminé" : defaultPathProgress > 0 ? "En cours" : "Non commencé"
    },
    {
      slug: TRAINING_A150_PATH_SLUG,
      title: "Recherche acoustique de fuites – AQUAPHON A150",
      description: "Formation technique Niveau 1 : bruit de fuite, microphones, prélocalisation, localisation au sol, filtres et rapport SCR.",
      icon: "search",
      modules: aquaphonModules.length,
      duration: "7 h 30",
      level: "Technique Niveau 1",
      progress: aquaphonPathProgress,
      status: aquaphonPathProgress >= 100 ? "Terminé" : aquaphonPathProgress > 0 ? "En cours" : "Non commencé"
    },
    { slug: "maintenance-extincteurs", title: "Maintenance des extincteurs", description: "Procédures de contrôle, recharge, état final et traçabilité des extincteurs.", icon: "equipment", modules: 8, duration: "4 h", level: "Technique", progress: 0, status: "À créer" },
    { slug: "inspection-ria", title: "Inspection des RIA", description: "Contrôle des robinets d'incendie armés, pression, accessibilité, état et anomalies.", icon: "maintenance", modules: 6, duration: "3 h", level: "Technique", progress: 0, status: "À créer" },
    { slug: "inspection-hydrants", title: "Inspection des hydrants", description: "Inspection des hydrants, poteaux incendie, vannes et essais de débit.", icon: "maintenance", modules: 6, duration: "3 h", level: "Technique", progress: 0, status: "À créer" },
    { slug: "detection-ssi", title: "Détection incendie et SSI", description: "Bases de vérification des centrales SSI, déclencheurs, détecteurs et essais fonctionnels.", icon: "alert", modules: 7, duration: "4 h", level: "Spécialisé", progress: 0, status: "À créer" },
    { slug: "diagnostic-reseaux-hydrauliques", title: "Diagnostic des réseaux hydrauliques", description: "Inspection, mesures, essais hydrauliques et rapport de diagnostic de réseau.", icon: "activity", modules: 7, duration: "4 h", level: "Spécialisé", progress: 0, status: "À créer" },
    { slug: "securite-epi", title: "Sécurité au travail et EPI", description: "Règles HSE, EPI, autorisations, risques terrain et comportements attendus.", icon: "qhse", modules: 5, duration: "2 h", level: "Obligatoire", progress: 0, status: "À renouveler" },
    { slug: "relation-client-qualite-rapports", title: "Relation client et qualité des rapports", description: "Communication professionnelle, photos utiles, recommandations et rapport lisible.", icon: "report", modules: 5, duration: "2 h", level: "Qualité", progress: 0, status: "À créer" }
  ];

  document.querySelector("#view").innerHTML = `
    <section class="training-shell training-simple">
      <header class="training-topline panel">
        <div>
          <span class="section-kicker">Formation interne SCR</span>
          <h2>${state.trainingTab === "catalogue" ? "Centre de formation SCR" : state.trainingTab === "module" ? escapeHtml(selectedModule.title) : escapeHtml(currentPath.title)}</h2>
          <p>${state.trainingTab === "catalogue" ? "Catalogue des parcours de formation SCR : modules assignés, formations obligatoires, attestations et renouvellements." : escapeHtml(currentPath.description)}</p>
        </div>
        <div class="training-top-progress">
          <strong>${selfProgress.done} module(s) sur ${selfProgress.total}</strong>
          <span>Progression : ${selfProgress.percent}%</span>
          <div class="training-progress">
            <span style="width:${selfProgress.percent}%"></span>
          </div>
        </div>
      </header>

      <div class="training-control-bar panel">
        <div class="training-tabs" role="tablist" aria-label="Sections formation">
          ${tabs.map(([id, label]) => `<button type="button" class="${state.trainingTab === id ? "active" : ""}" data-training-tab="${escapeHtml(id)}">${escapeHtml(label)}</button>`).join("")}
        </div>
        <div class="training-demo-state">
          <span class="${demoClient && demoSite && demoAsset ? "ok" : "warn"}"></span>
          <strong>${demoClient && demoSite && demoAsset ? "Données de formation prêtes" : "Données de formation à préparer"}</strong>
          ${roleCanSeeCommercial() ? `<button type="button" class="secondary" id="trainingSeedBtn">${demoClient && demoSite && demoAsset ? "Vérifier / compléter" : "Créer les données de formation"}</button>` : ""}
        </div>
      </div>

      <main class="training-main-narrow">
        ${state.trainingTab === "catalogue" ? `
        <section class="panel training-page-block training-catalog-page">
          <div class="panel-heading">
            <div>
              <span class="section-kicker">Catalogue général</span>
              <h3>Parcours disponibles</h3>
            </div>
            <span class="badge">${trainingPaths.length} parcours</span>
          </div>
          <div class="training-catalog-kpis">
            <div><strong>${trainingPaths.length}</strong><span>Formations assignées</span></div>
            <div><strong>${trainingPaths.filter((item) => item.status === "En cours").length}</strong><span>En cours</span></div>
            <div><strong>${trainingPaths.filter((item) => item.status === "Terminé").length}</strong><span>Terminées</span></div>
            <div><strong>${trainingPaths.filter((item) => ["À renouveler", "Obligatoire"].includes(item.status) || item.level === "Obligatoire").length}</strong><span>Obligatoires / renouvellements</span></div>
          </div>
          <div class="training-catalog-grid">
            ${trainingPaths.map((path) => `
              <article class="training-path-card">
                <div class="training-path-icon">${inlineIcon(path.icon)}</div>
                <div>
                  <h4>${escapeHtml(path.title)}</h4>
                  <p>${escapeHtml(path.description)}</p>
                </div>
                <div class="training-program-meta">
                  <span>${path.modules} module(s)</span>
                  <span>${escapeHtml(path.duration)}</span>
                  <span>${escapeHtml(path.level)}</span>
                  <span class="${path.progress >= 100 ? "ok" : ""}">${escapeHtml(path.status)}</span>
                </div>
                <div class="training-progress"><span style="width:${Math.max(0, Math.min(100, path.progress))}%"></span></div>
                <button type="button" ${trainingPathConfigs[path.slug] ? "" : "disabled"} data-training-open-path="${escapeHtml(path.slug)}">
                  ${trainingPathConfigs[path.slug] ? "Ouvrir la formation" : "Prévu prochainement"}
                </button>
              </article>
            `).join("")}
          </div>
        </section>
        ` : ""}

        ${state.trainingTab === "programme" ? `
        <section class="panel training-page-block">
          <div class="panel-heading">
            <div>
              <span class="section-kicker">Programme</span>
              <h3>Modules de formation</h3>
            </div>
            <span class="badge">${selfProgress.done}/${selfProgress.total} terminé(s)</span>
          </div>
          <div class="training-program-list">
            ${modules.map((module, index) => `
              <article class="training-program-card">
                <div class="training-program-number">Module ${index + 1}</div>
                <div class="training-program-body">
                  <h4>${escapeHtml(module.title)}</h4>
                  <p>${escapeHtml(module.objective)}</p>
                  <div class="training-program-meta">
                    <span>Durée : ${escapeHtml(module.duration)}</span>
                    <span>Niveau : ${escapeHtml(module.level)}</span>
                    <span class="${selfProgress.completed[module.id] ? "ok" : ""}">Statut : ${selfProgress.completed[module.id] ? "Terminé" : "À commencer"}</span>
                  </div>
                </div>
                <button type="button" class="secondary" data-training-open-module="${escapeHtml(module.id)}">Ouvrir le module</button>
              </article>
            `).join("")}
          </div>
        </section>
        ` : ""}

        ${state.trainingTab === "module" ? `
        <article class="panel training-page-block training-reader-card">
          <button type="button" class="link-button training-back-button" data-training-tab="programme">← Retour au programme</button>
          <div class="panel-heading">
            <div>
              <span class="section-kicker">Module ${moduleIndex + 1} · ${escapeHtml(selectedModule.duration)}</span>
              <h3>${escapeHtml(selectedModule.title)}</h3>
            </div>
            <span class="badge">${selfProgress.completed[selectedModule.id] ? "Module terminé" : "Lecture en cours"}</span>
          </div>
          <div class="training-module-progress-line">
            <span>Progression du parcours : ${selfProgress.percent}%</span>
            <div class="training-progress"><span style="width:${selfProgress.percent}%"></span></div>
          </div>
          <h4>Objectif du module</h4>
          <p class="training-objective">${escapeHtml(selectedModule.objective)}</p>
          ${selectedModule.image ? `
            <figure class="training-module-photo">
              <a href="${escapeHtml(selectedModule.image)}" target="_blank" rel="noopener" title="Ouvrir l'image en grand">
                <img src="${escapeHtml(selectedModule.image)}" alt="${escapeHtml(selectedModule.title)}" loading="lazy">
              </a>
              <figcaption>${escapeHtml(selectedModule.caption || currentPath.visualHint)}</figcaption>
            </figure>
          ` : `
            <div class="training-visual-placeholder">
              <span>${inlineIcon(selectedModule.icon)}</span>
              <div>
                <strong>Visuel de démonstration</strong>
                <p>${escapeHtml(currentPath.visualHint)}</p>
              </div>
            </div>
          `}
          ${selectedModule.supportImages?.length ? `
            <section class="training-support-gallery">
              <div>
                <span class="section-kicker">Compléments visuels</span>
                <h4>Photos à consulter pendant la formation</h4>
              </div>
              <div class="training-support-grid">
                ${selectedModule.supportImages.map(([src, caption]) => `
                  <a href="${escapeHtml(src)}" target="_blank" rel="noopener" class="training-support-card">
                    <img src="${escapeHtml(src)}" alt="${escapeHtml(caption)}" loading="lazy">
                    <span>${escapeHtml(caption)}</span>
                  </a>
                `).join("")}
              </div>
            </section>
          ` : ""}
          <h4>Contenu de la formation</h4>
          <div class="training-reader-sections">
            ${selectedModule.sections.map(([title, content]) => `
              <section>
                <h4>${escapeHtml(title)}</h4>
                <p>${escapeHtml(content)}</p>
              </section>
            `).join("")}
          </div>
          ${selectedModule.procedure?.length ? `
            <div class="training-method-grid">
              <section class="training-method-card">
                <span>${inlineIcon("check")}</span>
                <h4>Procédure pas à pas</h4>
                <ol>
                  ${selectedModule.procedure.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}
                </ol>
              </section>
              <section class="training-method-card">
                <span>${inlineIcon("activity")}</span>
                <h4>Exercice pratique</h4>
                <p>${escapeHtml(selectedModule.exercise || "Réaliser l'exercice indiqué par le formateur et noter les observations.")}</p>
              </section>
              <section class="training-method-card">
                <span>${inlineIcon("shield")}</span>
                <h4>Sécurité</h4>
                <p>${escapeHtml(selectedModule.safety || "Respecter les consignes de sécurité SCR et les règles du site client.")}</p>
              </section>
              <section class="training-method-card">
                <span>${inlineIcon("report")}</span>
                <h4>Trace attendue</h4>
                <p>${escapeHtml(selectedModule.report || "Renseigner les éléments utiles dans le rapport ou la fiche d'exercice.")}</p>
              </section>
            </div>
          ` : ""}
          ${currentPath.slug === TRAINING_A150_PATH_SLUG ? `
            <section class="training-a150-model">
              <div>
                <span class="section-kicker">Modèle SCR</span>
                <h4>Lecture et interprétation des résultats A150</h4>
                <p>Ce modèle aide le technicien à comparer les mesures sans conclure trop vite. Une valeur isolée ne suffit pas : il faut comparer, répéter et confirmer.</p>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Point</th>
                      <th>MIN</th>
                      <th>Caractère du bruit</th>
                      <th>Stabilité</th>
                      <th>Parasite possible</th>
                      <th>Interprétation</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td>H1 / P1</td><td>180</td><td>Faible</td><td>Stable</td><td>Non</td><td>Point témoin</td></tr>
                    <tr><td>H2 / P2</td><td>620</td><td>Continu</td><td>Assez stable</td><td>À vérifier</td><td>Indice à comparer</td></tr>
                    <tr><td>H3 / P3</td><td>760</td><td>Plus net</td><td>Stable</td><td>Faible</td><td>Zone prioritaire</td></tr>
                  </tbody>
                </table>
              </div>
            </section>
          ` : ""}
          <div class="training-retain-box">
            <h4>À retenir</h4>
            <ul>
              ${selectedModule.points.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}
            </ul>
          </div>
          <div class="training-reader-quiz">
            <strong>Question de compréhension</strong>
            <p>${escapeHtml(selectedModule.quiz)}</p>
            <textarea placeholder="Le technicien peut noter ici sa réponse avant de passer au module suivant."></textarea>
          </div>
          <div class="training-reader-actions">
            ${previousModule ? `<button type="button" class="secondary" data-training-module="${escapeHtml(previousModule.id)}">Module précédent</button>` : ""}
            <button type="button" id="trainingCompleteLessonBtn">${selfProgress.completed[selectedModule.id] ? "Marquer comme à relire" : "Marquer le module comme terminé"}</button>
            ${nextModule ? `<button type="button" class="secondary" data-training-module="${escapeHtml(nextModule.id)}">Module suivant</button>` : `<button type="button" class="secondary" data-training-tab="exercice">Passer à l'exercice terrain</button>`}
          </div>
        </article>
        ` : ""}

        ${state.trainingTab === "exercice" ? `
        <article class="panel training-page-block">
          <div class="panel-heading">
            <div>
              <span class="section-kicker">Exercice pratique</span>
              <h3>${escapeHtml(currentPath.exerciseTitle)}</h3>
            </div>
          </div>
          <h4>Checklist avant exercice</h4>
          <div class="training-checklist training-checklist-wide">
            ${checklist.map((item) => `
              <label>
                <input type="checkbox">
                <span>${escapeHtml(item)}</span>
              </label>
            `).join("")}
          </div>
          <h4>Scénario terrain</h4>
          <div class="training-path">
            ${scenarioSteps.map(([number, title, detail]) => `
              <div class="training-step">
                <span>${escapeHtml(number)}</span>
                <div>
                  <strong>${escapeHtml(title)}</strong>
                  <p>${escapeHtml(detail)}</p>
                </div>
              </div>
            `).join("")}
          </div>
          <h4>Accès rapides</h4>
          <div class="training-quick-actions training-quick-actions-row">
            ${[
              ["new-report", "Nouveau rapport", "report"],
              ["scrqr", "Référentiel QR", "qr"],
              ["workshop", "Atelier SCR", "maintenance"],
              ["reports", "Rapports terrain", "report"],
              ...(roleCanSeeCommercial() ? [["clients", "Clients / Sites", "clients"]] : [])
            ].map(([view, label, icon]) => `
              <button type="button" class="quick-action" data-training-view="${escapeHtml(view)}">
                <span>${inlineIcon(icon)}</span>
                <strong>${escapeHtml(label)}</strong>
              </button>
            `).join("")}
          </div>
        </article>
        ` : ""}

        ${state.trainingTab === "validation" ? `
        <article class="panel training-page-block">
          <div class="panel-heading">
            <div>
              <span class="section-kicker">Évaluation</span>
              <h3>Validation du technicien</h3>
            </div>
            <span class="badge">${progress.done}/${progress.total} point(s) validé(s)</span>
          </div>
          <div class="training-progress">
            <span style="width:${progress.percent}%"></span>
          </div>
          <div class="training-validation-list">
            ${validationItems.map((item, index) => {
              const id = trainingCheckId(item);
              return `
                <label>
                  <input type="checkbox" data-training-check="${escapeHtml(id)}" ${progress.checked[id] ? "checked" : ""}>
                  <span>${String(index + 1).padStart(2, "0")}</span>
                  <strong>${escapeHtml(item)}</strong>
                </label>
              `;
            }).join("")}
          </div>
          <div class="training-result-card ${progress.percent >= 100 ? "ok" : progress.percent >= 70 ? "warn" : ""}">
            <strong>${progress.percent >= 100 ? "Technicien validé" : progress.percent >= 70 ? "Presque prêt" : "Formation en cours"}</strong>
            <p>${progress.percent >= 100 ? "Le technicien peut utiliser SCR Terrain sur intervention réelle." : progress.percent >= 70 ? "Il reste quelques points à confirmer avant terrain réel." : "Continuer l'exercice pratique avant validation."}</p>
          </div>
          <label class="training-observation">
            Observations du responsable
            <textarea placeholder="Noter les remarques, points à reprendre ou validation finale."></textarea>
          </label>
          <button type="button" class="secondary" id="trainingResetBtn">Réinitialiser la validation</button>
        </article>
        ` : ""}

        ${state.trainingTab === "ressources" ? `
        <article class="panel training-page-block">
          <div class="panel-heading">
            <div>
              <span class="section-kicker">Supports</span>
              <h3>Ressources à utiliser pendant la formation</h3>
            </div>
            <button type="button" class="secondary" id="trainingPrintBtn">Imprimer / enregistrer PDF</button>
          </div>
          <div class="training-resource-grid">
            ${[
              ["Guide technicien", "Procédure simple pour réaliser une intervention terrain complète."],
              ["Checklist intervention", "Points à contrôler avant de quitter le site client."],
              ["Bonnes pratiques photo", "Photo nette, équipement visible, anomalie cadrée, légende claire."],
              ["Règles de sécurité", "Ne jamais afficher prix, devis, factures ou marges au profil technicien."],
              ["QR permanent", "Un QR correspond à un seul équipement et ouvre son dossier de vie."],
              ["Support responsable", "Validation des rapports, correction des anomalies et suivi de l'historique."]
            ].map(([title, text]) => `
              <div class="training-resource-card">
                <span>${inlineIcon("report")}</span>
                <strong>${escapeHtml(title)}</strong>
                <p>${escapeHtml(text)}</p>
              </div>
            `).join("")}
          </div>
        </article>
        ` : ""}

        ${state.trainingTab === "certificats" ? `
        <article class="panel training-page-block">
          <div class="panel-heading">
            <div>
              <span class="section-kicker">Attestations</span>
              <h3>Attestations et renouvellements</h3>
            </div>
            <span class="badge">Préparation V1</span>
          </div>
          <div class="training-cert-grid">
            <div class="training-result-card ${selfProgress.percent >= 100 ? "ok" : ""}">
              <strong>${escapeHtml(currentPath.title)}</strong>
              <p>${selfProgress.percent >= 100 ? "Parcours terminé. L'attestation pourra être générée après validation responsable." : `Progression actuelle : ${selfProgress.percent}%. Terminer les modules et la validation pour générer l'attestation.`}</p>
            </div>
            <div class="training-result-card warn">
              <strong>Renouvellements</strong>
              <p>Les échéances de renouvellement seront reliées plus tard à la fiche RH du technicien.</p>
            </div>
          </div>
        </article>
        ` : ""}

        ${state.trainingTab === "suivi" ? (roleCanAdminUsers() ? trainingManagementHtml(modules) : trainingAccessDeniedHtml()) : ""}
      </main>
    </section>
  `;

  document.querySelectorAll("[data-training-tab]").forEach((button) => {
    button.addEventListener("click", async () => {
      navigateTraining(button.dataset.trainingTab);
      if (button.dataset.trainingTab === "suivi") {
        await Promise.all([loadDataset("trainingProgress", true), loadDataset("users", true)]).catch(() => null);
      }
      renderTraining();
    });
  });
  document.querySelectorAll("[data-training-open-path]").forEach((button) => {
    button.addEventListener("click", () => {
      state.trainingPathSlug = button.dataset.trainingOpenPath || TRAINING_PATH_SLUG;
      navigateTraining("programme");
      renderTraining();
    });
  });
  document.querySelectorAll("[data-training-lesson]").forEach((button) => {
    button.addEventListener("click", () => {
      state.trainingLessonId = button.dataset.trainingLesson;
      renderTraining();
    });
  });
  document.querySelectorAll("[data-training-open-module], [data-training-module]").forEach((button) => {
    button.addEventListener("click", () => {
      navigateTraining("module", button.dataset.trainingOpenModule || button.dataset.trainingModule);
      renderTraining();
    });
  });
  document.querySelector("#trainingCompleteLessonBtn")?.addEventListener("click", async () => {
    const next = getSelfTrainingProgress(modules).completed;
    next[selectedModule.id] = !next[selectedModule.id];
    localStorage.setItem(trainingLocalKey("progress"), JSON.stringify(next));
    await saveTrainingProgress({ completedModules: next, totalModules: modules.length });
    renderTraining();
  });
  document.querySelectorAll("[data-training-view]").forEach((button) => {
    button.addEventListener("click", () => {
      const view = button.dataset.trainingView;
      if (!canNavigateTo(view)) return;
      state.view = view;
      renderShell();
    });
  });
  document.querySelectorAll("[data-training-check]").forEach((input) => {
    input.addEventListener("change", async () => {
      const next = getTrainingProgress(validationItems).checked;
      next[input.dataset.trainingCheck] = input.checked;
      localStorage.setItem(trainingLocalKey("validation"), JSON.stringify(next));
      await saveTrainingProgress({ validationChecks: next, totalModules: modules.length });
      renderTraining();
    });
  });
  document.querySelector("#trainingResetBtn")?.addEventListener("click", async () => {
    localStorage.removeItem(trainingLocalKey("validation"));
    await saveTrainingProgress({ validationChecks: {}, totalModules: modules.length });
    renderTraining();
  });
  document.querySelector("#trainingPrintBtn")?.addEventListener("click", () => window.print());
  document.querySelector("#trainingSeedBtn")?.addEventListener("click", createTrainingDemoData);
}

function trainingManagementHtml(modules) {
  const totalModules = modules.length || 1;
  const activePathSlug = state.trainingPathSlug || TRAINING_PATH_SLUG;
  const activePathTitle = activePathSlug === TRAINING_A150_PATH_SLUG ? "Recherche acoustique de fuites – AQUAPHON A150" : "Utilisation de SCR Gestion et SCR Code";
  const progressRows = (state.trainingProgress || []).filter((item) => item.pathSlug === activePathSlug);
  const users = (state.users || []).filter((user) => user.active !== false && !String(user.role || "").startsWith("client_"));
  const usersById = new Map(users.map((user) => [user.id, user]));
  const progressOnlyUsers = progressRows
    .filter((item) => item.userId && !usersById.has(item.userId))
    .map((item) => ({
      id: item.userId,
      name: item.userName || "Utilisateur SCR",
      email: item.userEmail || "",
      role: item.userRole || "technician",
      roleLabel: state.userRoles.find((role) => role.id === item.userRole)?.label || item.userRole || "Technicien",
      active: true
    }));
  const trackedUsers = [...users, ...progressOnlyUsers];
  const rows = trackedUsers.map((user) => {
    const progress = progressRows.find((item) => item.userId === user.id) || {};
    const completedCount = Number(progress.completedCount || 0);
    const percent = Number.isFinite(Number(progress.percent))
      ? Number(progress.percent)
      : Math.round((completedCount / totalModules) * 100);
    const validationCount = Object.values(progress.validationChecks || {}).filter(Boolean).length;
    const status = percent >= 100 ? "Terminé" : percent > 0 || validationCount > 0 ? "En cours" : "Non commencé";
    return { user, progress, completedCount, percent, validationCount, status };
  });
  const completed = rows.filter((row) => row.status === "Terminé").length;
  const inProgress = rows.filter((row) => row.status === "En cours").length;
  const notStarted = rows.filter((row) => row.status === "Non commencé").length;
  return `
    <section class="panel training-page-block">
      <div class="panel-heading">
        <div>
          <span class="section-kicker">Direction / RH</span>
          <h3>Suivi des formations utilisateurs</h3>
          <p class="muted">La Direction voit ici les modules terminés, la progression et la validation de chaque utilisateur.</p>
        </div>
        <button type="button" class="secondary" id="trainingPrintBtn">Exporter / imprimer</button>
      </div>
      <div class="training-catalog-kpis">
        <div><strong>${trackedUsers.length}</strong><span>Utilisateurs suivis</span></div>
        <div><strong>${completed}</strong><span>Terminés</span></div>
        <div><strong>${inProgress}</strong><span>En cours</span></div>
        <div><strong>${notStarted}</strong><span>Non commencés</span></div>
      </div>
      ${!trackedUsers.length ? `
        <div class="training-empty-state">
          <strong>Aucun technicien à suivre pour le moment</strong>
          <p>Le suivi apparaîtra dès qu'un technicien ouvrira une formation ou marquera un module comme terminé. Vérifiez aussi que les comptes techniciens sont actifs dans Administration → Utilisateurs.</p>
        </div>
      ` : ""}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Utilisateur</th>
              <th>Rôle</th>
              <th>Formation</th>
              <th>Progression</th>
              <th>Validation</th>
              <th>Dernière activité</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((row) => `
              <tr>
                <td><strong>${escapeHtml(row.user.name)}</strong><div class="muted">${escapeHtml(row.user.email)}</div></td>
                <td>${escapeHtml(row.user.roleLabel || row.user.role)}</td>
                <td>${escapeHtml(activePathTitle)}</td>
                <td>
                  <strong>${row.completedCount}/${totalModules}</strong>
                  <div class="training-progress mini"><span style="width:${row.percent}%"></span></div>
                  <span class="muted">${row.percent}%</span>
                </td>
                <td>${row.validationCount} point(s)<div class="muted">Validation responsable</div></td>
                <td>${row.progress.updatedAt ? formatDate(row.progress.updatedAt) : "-"}</td>
                <td><span class="badge ${row.status === "Terminé" ? "ok" : row.status === "En cours" ? "" : "inactive"}">${escapeHtml(row.status)}</span></td>
              </tr>
            `).join("") || `<tr><td colspan="7">Aucun utilisateur à afficher.</td></tr>`}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function trainingAccessDeniedHtml() {
  return `
    <section class="panel training-page-block">
      <div class="training-empty-state">
        <strong>Suivi réservé à la Direction</strong>
        <p>Cette page est accessible uniquement aux rôles Admin SCR, Direction ou Super Admin. Les techniciens voient leurs propres formations, mais pas le suivi de l'équipe.</p>
      </div>
    </section>
  `;
}

function trainingCheckId(label) {
  return normalizeSearch(label).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function currentTrainingRecord(pathSlug = state.trainingPathSlug || TRAINING_PATH_SLUG) {
  return (state.trainingProgress || []).find((item) => item.userId === state.user?.id && item.pathSlug === pathSlug);
}

function trainingLocalKey(kind, pathSlug = state.trainingPathSlug || TRAINING_PATH_SLUG) {
  if (pathSlug === TRAINING_HEIGHT_PATH_SLUG) return `scr-training-${state.user?.id || "anonymous"}-${kind}-${pathSlug}`;
  return `scr-training-${kind}-${pathSlug}`;
}

function getTrainingProgress(items) {
  let checked = currentTrainingRecord()?.validationChecks || {};
  try {
    if (!Object.keys(checked).length) checked = JSON.parse(localStorage.getItem(trainingLocalKey("validation")) || "{}") || {};
  } catch (_) {
    checked = {};
  }
  const done = items.filter((item) => checked[trainingCheckId(item)]).length;
  const total = items.length || 1;
  return { checked, done, total, percent: Math.round((done / total) * 100) };
}

function getSelfTrainingProgress(modules) {
  let completed = currentTrainingRecord()?.completedModules || {};
  try {
    if (!Object.keys(completed).length) completed = JSON.parse(localStorage.getItem(trainingLocalKey("progress")) || "{}") || {};
  } catch (_) {
    completed = {};
  }
  const done = modules.filter((module) => completed[module.id]).length;
  const total = modules.length || 1;
  return { completed, done, total, percent: Math.round((done / total) * 100) };
}

async function saveTrainingProgress(partial = {}) {
  const existing = currentTrainingRecord() || {};
  let localCompleted = {};
  let localValidation = {};
  try {
    localCompleted = JSON.parse(localStorage.getItem(trainingLocalKey("progress")) || "{}") || {};
    localValidation = JSON.parse(localStorage.getItem(trainingLocalKey("validation")) || "{}") || {};
  } catch (_) {
    localCompleted = {};
    localValidation = {};
  }
  const payload = {
    pathSlug: state.trainingPathSlug || TRAINING_PATH_SLUG,
    pathTitle: state.trainingPathSlug === TRAINING_HEIGHT_PATH_SLUG ? window.SCR_HEIGHT_COURSE.title : (state.trainingPathSlug || TRAINING_PATH_SLUG) === TRAINING_A150_PATH_SLUG ? "Recherche acoustique de fuites – AQUAPHON A150" : "Utilisation de SCR Gestion et SCR Code",
    totalModules: partial.totalModules || existing.totalModules || 6,
    completedModules: partial.completedModules || existing.completedModules || localCompleted,
    validationChecks: partial.validationChecks || existing.validationChecks || localValidation
  };
  const response = await api("/api/training-progress", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  const saved = response.progress;
  state.trainingProgress = [
    ...(state.trainingProgress || []).filter((item) => !(item.userId === saved.userId && item.pathSlug === saved.pathSlug)),
    saved
  ];
  return saved;
}

async function migrateLocalTrainingProgress() {
  if (!state.user || isClientUser()) return;
  const existing = currentTrainingRecord();
  if (existing && (existing.completedCount || Object.keys(existing.validationChecks || {}).length)) return;
  let completedModules = {};
  let validationChecks = {};
  try {
    completedModules = JSON.parse(localStorage.getItem(trainingLocalKey("progress")) || "{}") || {};
    validationChecks = JSON.parse(localStorage.getItem(trainingLocalKey("validation")) || "{}") || {};
  } catch (_) {
    return;
  }
  if (!Object.keys(completedModules).length && !Object.keys(validationChecks).length) return;
  await saveTrainingProgress({ completedModules, validationChecks, totalModules: 6 }).catch(() => null);
}

async function createTrainingDemoData() {
  if (!roleCanSeeCommercial()) {
    alert("Seuls les profils autorisés peuvent préparer les données de formation.");
    return;
  }
  try {
    let client = state.clients.find((item) => item.name === "FORMATION SCR - CLIENT TEST");
    if (!client) {
      client = (await api("/api/clients", {
        method: "POST",
        body: JSON.stringify({
          name: "FORMATION SCR - CLIENT TEST",
          contactName: "Responsable formation SCR",
          phone: "+228 70 28 88 12",
          email: "formation@scrtogo.com",
          address: "Lomé, Togo",
          clientType: "Client",
          observations: "Client de démonstration réservé aux formations internes SCR."
        })
      })).client;
    }
    let site = state.sites.find((item) => item.name === "SITE FORMATION SCR");
    if (!site) {
      site = (await api("/api/sites", {
        method: "POST",
        body: JSON.stringify({
          clientId: client.id,
          name: "SITE FORMATION SCR",
          address: "Zone de formation SCR - Lomé",
          managerName: "Formateur SCR",
          phone: "+228 96 62 08 08",
          observations: "Site de test pour formation techniciens."
        })
      })).site;
    }
    let asset = state.equipmentAssets.find((item) => item.assetCode === "FORM-SCR-EXT-001");
    if (!asset) {
      asset = (await api("/api/equipment-assets", {
        method: "POST",
        body: JSON.stringify({
          assetCode: "FORM-SCR-EXT-001",
          clientId: client.id,
          siteId: site.id,
          clientName: client.name,
          siteAddress: site.name,
          equipmentType: "Extincteur",
          equipmentFamily: "Extincteurs",
          brand: "Formation",
          capacity: "ABC 6 kg",
          serialNumber: "TRAINING-001",
          zone: "Salle formation",
          location: "Mur principal",
          frequencyMonths: 6,
          lastMaintenance: new Date().toISOString().slice(0, 10),
          state: "Conforme",
          deploymentStatus: "Conforme",
          observations: "Équipement de démonstration pour formation SCR Terrain.",
          importId: "FORMATION-SCR"
        })
      })).asset;
    }
    await refreshClientSiteData();
    state.scrQrAssetId = asset.assetCode || "FORM-SCR-EXT-001";
    alert("Données de formation prêtes : client, site et équipement QR de test créés ou vérifiés.");
    renderTraining();
  } catch (error) {
    alert(error.message);
  }
}

function renderScrQr() {
  const assets = scrQrAssets();
  if (!assets.some((asset) => asset.id === state.scrQrAssetId)) state.scrQrAssetId = assets[0]?.id || "SCR-EXT-0001";
  if (!Object.keys(state.scrQrChecks || {}).length) resetScrQrChecks(false);
  const asset = assets.find((item) => item.id === state.scrQrAssetId) || assets[0];
  const history = equipmentHistoryEntries(asset?.raw || asset);
  const finalScore = Math.max(...Object.values(state.scrQrChecks).map(Number), 0);
  const finalLevel = SCR_QR_SEVERITIES.find((item) => item.score === finalScore) || SCR_QR_SEVERITIES[0];

  document.querySelector("#view").innerHTML = `
    <section class="scrqr-hero panel">
      <div>
        <span class="section-kicker">Module intégré</span>
        <h2>SCR QR - Contrôle équipement par identifiant permanent</h2>
        <p class="muted">Le QR Code contient uniquement l'identifiant de l'équipement. Les informations client, site, historique, contrôle et résultat final restent dans la plateforme SCR.</p>
      </div>
      <div class="scrqr-rule">
        <span>Règle de décision</span>
        <strong>État final = gravité maximale détectée</strong>
      </div>
    </section>

    <section class="dashboard-grid">
      <div class="panel span-5">
        <div class="panel-heading">
          <div><span class="section-kicker">Lecture QR</span><h3>Ouvrir une fiche équipement</h3></div>
          <span class="badge">Plateforme unique</span>
        </div>
        <label>Identifiant QR / numéro équipement
          <div class="inline-control">
            <input id="scrQrSearch" value="${escapeHtml(asset?.id || "")}" placeholder="SCR-EXT-0001">
            <button type="button" id="scrQrOpenBtn">Ouvrir</button>
          </div>
        </label>
        <div class="chips-row">
          ${assets.slice(0, 8).map((item) => `<button type="button" class="secondary ${item.id === asset?.id ? "chip-active" : ""}" data-scrqr-asset="${escapeHtml(item.id)}">${escapeHtml(item.id)}</button>`).join("")}
        </div>
        <div class="scrqr-info-grid">
          ${[
            ["Client", asset?.client],
            ["Site", asset?.site],
            ["Type", asset?.type],
            ["Capacité", asset?.capacity],
            ["Marque", asset?.brand],
            ["N° série", asset?.serialNumber],
            ["Statut", asset?.status],
            ["Fréquence", asset?.frequencyLabel],
            ["Dernière maintenance", asset?.lastVisit],
            ["Prochaine maintenance", asset?.nextMaintenance],
            ["GPS", asset?.gps],
            ["Identifiant QR", asset?.id]
          ].map(([label, value]) => `<div class="info-tile"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value || "-")}</strong></div>`).join("")}
        </div>
        <div class="toolbar">
          ${asset?.raw ? `<button type="button" class="secondary" data-scrqr-open-dossier="${escapeHtml(asset.id)}">Ouvrir dossier équipement</button>` : ""}
          ${asset?.raw && roleIsTechnician() ? `<button type="button" data-scrqr-start-report="${escapeHtml(asset.id)}">Démarrer rapport terrain</button>` : ""}
        </div>
      </div>

      <div class="panel span-7">
        <div class="panel-heading">
          <div><span class="section-kicker">Contrôle</span><h3>Points de contrôle extincteur</h3></div>
          <button class="secondary" id="scrQrResetBtn" type="button">Réinitialiser</button>
        </div>
        <div class="scrqr-check-grid">
          ${SCR_QR_CONTROL_POINTS.map((point) => `
            <label class="scrqr-check">
              ${escapeHtml(point.label)}
              <select data-scrqr-check="${escapeHtml(point.key)}">
                ${SCR_QR_SEVERITIES.map((level) => `<option value="${level.score}" ${Number(state.scrQrChecks[point.key] ?? point.defaultScore) === level.score ? "selected" : ""}>${level.score} - ${escapeHtml(level.label)}</option>`).join("")}
              </select>
            </label>
          `).join("")}
        </div>
      </div>

      <div class="panel span-4 scrqr-result" style="border-left-color:${finalLevel.color}">
        <span class="section-kicker">État final automatique</span>
        <strong style="color:${finalLevel.color}">${escapeHtml(finalLevel.label)}</strong>
        <p>${escapeHtml(finalLevel.description)}</p>
        <div class="scrqr-score"><span>Score retenu</span><b>${finalLevel.score}</b></div>
      </div>

      <div class="panel span-4">
        <span class="section-kicker">Actions proposées</span>
        <div class="scrqr-actions">
          ${finalLevel.actions.map((action) => `<div class="action-item" style="border-left-color:${finalLevel.color}">${escapeHtml(action)}</div>`).join("")}
        </div>
      </div>

      <div class="panel span-4">
        <span class="section-kicker">Étiquette équipement</span>
        <div class="scrqr-card">
          <canvas id="scrQrCanvas" width="148" height="148"></canvas>
          <div><strong>${escapeHtml(asset?.id || "-")}</strong><p class="muted">Le QR reste permanent et ne transporte aucune donnée sensible.</p></div>
        </div>
      </div>

      <div class="panel span-12">
        <div class="panel-heading">
          <div><span class="section-kicker">Dossier de vie</span><h3>Historique de l'équipement</h3></div>
          <span class="badge">${history.length} événement(s)</span>
        </div>
        <div class="scrqr-history">
          ${history.length ? history.slice(0, 8).map((entry) => `
            <article class="timeline-row ${escapeHtml(entry.tone)}">
              <span>${escapeHtml(formatDateTime(entry.at))}</span>
              <div>
                <strong>${escapeHtml(entry.title)}</strong>
                <small>${escapeHtml(entry.meta)}</small>
                ${entry.detail ? `<p>${escapeHtml(entry.detail)}</p>` : ""}
              </div>
              <span class="badge">${escapeHtml(entry.type)}</span>
            </article>
          `).join("") : `<p class="muted">Aucun historique centralisé pour cet équipement.</p>`}
        </div>
      </div>
    </section>
  `;

  document.querySelector("#scrQrOpenBtn")?.addEventListener("click", () => openScrQrAsset(document.querySelector("#scrQrSearch").value));
  document.querySelector("#scrQrSearch")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") openScrQrAsset(event.currentTarget.value);
  });
  document.querySelectorAll("[data-scrqr-asset]").forEach((button) => {
    button.addEventListener("click", () => {
      state.scrQrAssetId = button.dataset.scrqrAsset;
      renderScrQr();
    });
  });
  document.querySelectorAll("[data-scrqr-check]").forEach((select) => {
    select.addEventListener("change", () => {
      state.scrQrChecks[select.dataset.scrqrCheck] = Number(select.value);
      renderScrQr();
    });
  });
  document.querySelector("#scrQrResetBtn")?.addEventListener("click", () => {
    resetScrQrChecks();
    renderScrQr();
  });
  document.querySelector("[data-scrqr-open-dossier]")?.addEventListener("click", (event) => {
    state.selectedEquipmentAssetCode = event.currentTarget.dataset.scrqrOpenDossier;
    state.view = "eaie";
    renderShell();
  });
  document.querySelector("[data-scrqr-start-report]")?.addEventListener("click", (event) => {
    state.reportPrefillAssetCode = event.currentTarget.dataset.scrqrStartReport;
    state.view = "new-report";
    renderShell();
  });
  drawScrQrCode(asset?.id || "SCR-EXT-0001");
}

function renderRecetteV1() {
  if (!roleCanSeeCommercial()) {
    document.querySelector("#view").innerHTML = `<div class="locked">Acces reserve aux profils de gestion SCR.</div>`;
    return;
  }
  const data = recetteV1Status();
  document.querySelector("#view").innerHTML = `
    <section class="grid">
      <div class="panel span-4 metric"><span class="muted">Progression recette</span><strong>${data.readyCount}/${data.steps.length}</strong></div>
      <div class="panel span-4 metric"><span class="muted">Sites Moov proteges</span><strong>${data.moovSites}</strong></div>
      <div class="panel span-4 metric"><span class="muted">Equipements Moov</span><strong>${data.moovAssets}</strong></div>
    </section>

    <section class="panel stack">
      <div class="toolbar dashboard-toolbar">
        <div>
          <span class="section-kicker">Recette operationnelle</span>
          <strong>Parcours V1 SCR</strong>
          <div class="muted">Client -> Site -> Equipement -> QR -> Rapport -> Validation -> Historique -> PDF.</div>
        </div>
        <button type="button" id="printRecetteV1">Imprimer</button>
      </div>
      <div class="recette-flow">
        ${data.steps.map((step, index) => `
          <article class="recette-step ${step.ok ? "ok" : "warn"}">
            <span>${index + 1}</span>
            <div>
              <strong>${escapeHtml(step.title)}</strong>
              <p>${escapeHtml(step.detail)}</p>
            </div>
          </article>
        `).join("")}
      </div>
    </section>

    <section class="dashboard-grid">
      <section class="panel span-6 stack">
        <div class="panel-heading">
          <div><span class="section-kicker">Controle automatique</span><h3>Script de recette</h3></div>
          <span class="badge">${data.scriptReady ? "Pret" : "A verifier"}</span>
        </div>
        <p class="muted">Ce script cree des donnees temporaires, teste le parcours complet, puis nettoie automatiquement la base.</p>
        <pre class="command-box" id="recetteCommand">${escapeHtml(data.command)}</pre>
        <div class="row-actions">
          <button type="button" class="secondary" id="copyRecetteCommand">Copier la commande</button>
        </div>
      </section>

      <section class="panel span-6 stack">
        <div class="panel-heading">
          <div><span class="section-kicker">Donnees actuelles</span><h3>Etat de la base</h3></div>
          <span class="badge">${data.hasTempData ? "A nettoyer" : "Propre"}</span>
        </div>
        <div class="scrqr-info-grid">
          ${[
            ["Clients", state.clients.length],
            ["Sites", state.sites.length],
            ["Equipements", state.equipmentAssets.length],
            ["Rapports", state.reports.length],
            ["Taches ouvertes", visibleWorkflowTasks().length],
            ["Donnees test", data.tempDataCount]
          ].map(([label, value]) => `<div class="info-tile"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("")}
        </div>
      </section>
    </section>
  `;
  document.querySelector("#printRecetteV1")?.addEventListener("click", () => window.print());
  document.querySelector("#copyRecetteCommand")?.addEventListener("click", async () => {
    await navigator.clipboard?.writeText(data.command);
  });
}

function recetteV1Status() {
  const moovSites = state.sites.filter((site) => String(site.name || "").includes("MOOV") || String(site.siteCode || "").includes("MOOV")).length;
  const moovAssets = state.equipmentAssets.filter((asset) => String(asset.importId || "").includes("MOOV") || String(asset.clientName || "").includes("MOOV")).length;
  const assetsWithQr = state.equipmentAssets.filter((asset) => asset.assetCode && (asset.qrCode || asset.qrUrl)).length;
  const assetsWithHistory = state.equipmentAssets.filter((asset) => Array.isArray(asset.history) && asset.history.length).length;
  const reportsWithEquipment = state.reports.filter((report) => reportEquipmentCount(report)).length;
  const reportsWithPdf = state.reports.length;
  const validationReady = state.reports.some((report) => ["Soumis validation", "Valide", "Correction demandee"].includes(report.status)) || state.workflowTasks.some((task) => task.createdByRule === "report_validation_manager");
  const tempDataCount = [
    ...state.clients.filter((item) => String(item.name || "").startsWith("TEST-V1-E2E")),
    ...state.sites.filter((item) => String(item.name || "").startsWith("TEST-V1-E2E")),
    ...state.equipmentAssets.filter((item) => String(item.assetCode || "").startsWith("TEST-V1-E2E")),
    ...state.reports.filter((item) => String(item.clientName || "").startsWith("TEST-V1-E2E"))
  ].length;
  const steps = [
    { title: "Clients", ok: state.clients.length > 0, detail: `${state.clients.length} client(s) dans la base centrale.` },
    { title: "Sites", ok: state.sites.length > 0 && moovSites >= 120, detail: `${state.sites.length} site(s), dont ${moovSites} site(s) Moov conserves.` },
    { title: "Equipements", ok: state.equipmentAssets.length > 0 && moovAssets >= 120, detail: `${state.equipmentAssets.length} equipement(s), dont ${moovAssets} equipement(s) Moov.` },
    { title: "QR permanent", ok: assetsWithQr === state.equipmentAssets.length && state.equipmentAssets.length > 0, detail: `${assetsWithQr}/${state.equipmentAssets.length} equipement(s) avec identifiant QR.` },
    { title: "Historique", ok: assetsWithHistory > 0, detail: `${assetsWithHistory} equipement(s) avec dossier de vie initialise.` },
    { title: "Rapports terrain", ok: state.reports.length > 0, detail: `${state.reports.length} rapport(s) disponible(s).` },
    { title: "Equipements controles", ok: reportsWithEquipment > 0 || state.equipmentAssets.length > 0, detail: `${reportsWithEquipment} rapport(s) contiennent des equipements controles.` },
    { title: "Validation Direction", ok: validationReady, detail: validationReady ? "Workflow de validation detecte." : "Aucun rapport soumis/valide dans les donnees actuelles; la recette automatique le verifie." },
    { title: "PDF rapport", ok: reportsWithPdf > 0, detail: "Route d'aperçu rapport couverte par la recette automatique." },
    { title: "Nettoyage recette", ok: tempDataCount === 0, detail: tempDataCount ? `${tempDataCount} donnee(s) de test a nettoyer.` : "Aucune donnee TEST-V1-E2E restante." }
  ];
  return {
    steps,
    readyCount: steps.filter((step) => step.ok).length,
    moovSites,
    moovAssets,
    tempDataCount,
    hasTempData: tempDataCount > 0,
    scriptReady: true,
    command: "/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 scripts/recette_v1_e2e.py --base-url http://127.0.0.1:4173"
  };
}

function scrQrAssets() {
  const centralAssets = (state.equipmentAssets || []).map((asset) => ({
    id: asset.assetCode,
    client: asset.clientName || asset.linkedClientName || "-",
    site: asset.siteAddress || asset.linkedSiteName || "-",
    type: asset.equipmentType || asset.equipmentFamily || "Équipement incendie",
    capacity: asset.capacity || "-",
    brand: asset.brand || "-",
    serialNumber: asset.serialNumber || "-",
    status: equipmentAssetStatusLabel(asset),
    frequencyLabel: `${asset.frequencyMonths || 12} mois`,
    lastVisit: formatDate(asset.lastMaintenance),
    nextMaintenance: formatDate(asset.nextMaintenance),
    gps: equipmentGpsLabel(asset),
    history: Array.isArray(asset.history) && asset.history.length
      ? asset.history.slice(-1)[0].action || `${asset.history.length} evenement(s)`
      : "Dossier de vie central",
    raw: asset
  }));
  const fromReports = [];
  (state.reports || []).forEach((report) => {
    (report.equipmentItems || []).forEach((item, index) => {
      const id = String(item.qr || item.number || item.id || "").trim();
      if (!id) return;
      fromReports.push({
        id,
        client: report.clientName || "-",
        site: item.location || report.siteAddress || "-",
        type: item.type || report.reportTypeLabel || "Équipement incendie",
        capacity: item.model || item.capacity || "-",
        brand: item.brand || "-",
        serialNumber: "-",
        status: EQUIPMENT_STATUS[item.status] || item.status || "-",
        frequencyLabel: "-",
        lastVisit: formatDate(report.visitDate),
        nextMaintenance: "-",
        gps: gpsLabel(report),
        history: item.notes || `Contrôlé dans le rapport ${report.reportNumber || index + 1}`,
        raw: {
          id,
          assetCode: id,
          history: [{
            at: report.createdAt || report.visitDate,
            by: report.technicianName || report.technicianEmail || "",
            action: `Rapport terrain: ${report.reportNumber || index + 1}`,
            reportId: report.id,
            reportNumber: report.reportNumber || "",
            status: item.status || "",
            result: item.action || "",
            notes: item.notes || ""
          }]
        }
      });
    });
  });
  const merged = [...centralAssets, ...fromReports, ...SCR_QR_FALLBACK_ASSETS];
  return merged.filter((asset, index, list) => list.findIndex((item) => item.id === asset.id) === index);
}

function openScrQrAsset(value) {
  const normalized = normalizeLookupCode(value);
  if (!normalized) return;
  state.scrQrAssetId = normalized;
  renderScrQr();
}

function resetScrQrChecks(shouldRender = true) {
  state.scrQrChecks = Object.fromEntries(SCR_QR_CONTROL_POINTS.map((point) => [point.key, point.defaultScore]));
  if (shouldRender) renderScrQr();
}

function drawScrQrCode(value) {
  const canvas = document.querySelector("#scrQrCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const size = canvas.width;
  const cells = 21;
  const cell = Math.floor(size / cells);
  const offset = Math.floor((size - cells * cell) / 2);
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#202326";
  drawScrQrFinder(ctx, offset, offset, cell);
  drawScrQrFinder(ctx, offset + cell * 14, offset, cell);
  drawScrQrFinder(ctx, offset, offset + cell * 14, cell);
  let seed = Array.from(String(value)).reduce((hash, char) => ((hash << 5) - hash + char.charCodeAt(0)) >>> 0, 2166136261);
  for (let y = 0; y < cells; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      if ((seed & 3) === 0) ctx.fillRect(offset + x * cell, offset + y * cell, cell, cell);
    }
  }
}

function drawScrQrFinder(ctx, x, y, cell) {
  ctx.fillRect(x, y, cell * 7, cell * 7);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + cell, y + cell, cell * 5, cell * 5);
  ctx.fillStyle = "#202326";
  ctx.fillRect(x + cell * 2, y + cell * 2, cell * 3, cell * 3);
}

function renderClients() {
  if (!roleCanSeeCommercial()) {
    document.querySelector("#view").innerHTML = `<div class="locked">Acces reserve aux equipes de gestion SCR.</div>`;
    return;
  }
  const activeClients = state.clients.filter((item) => item.active).length;
  const activeSites = state.sites.filter((item) => item.active).length;
  const prospects = state.clients.filter((item) => item.clientType === "Prospect").length;
  const clientEdit = state.clients.find((item) => item.id === state.clientEditId);
  const siteEdit = state.sites.find((item) => item.id === state.siteEditId);
  const selectedClient = state.clients.find((item) => item.id === state.selectedClientId) || state.clients[0];
  const filteredClients = filteredClientRows();
  const filteredSites = filteredSiteRows();
  const sitePageSize = 10;
  const sitePageCount = Math.max(1, Math.ceil(filteredSites.length / sitePageSize));
  state.sitesPage = Math.min(Math.max(1, Number(state.sitesPage || 1)), sitePageCount);
  const pagedSites = filteredSites.slice((state.sitesPage - 1) * sitePageSize, state.sitesPage * sitePageSize);
  document.querySelector("#view").innerHTML = `
    <section class="clients-workspace">
      <section class="clients-page-head">
        <div>
          <h2>Clients & Sites</h2>
          <p>Gestion du portefeuille clients, des sites et des responsables.</p>
        </div>
        <div class="clients-page-tools">
          <label class="search-box">
            ${inlineIcon("search")}
            <input id="clientsGlobalSearch" value="${escapeHtml(state.clientsSitesTab === "sites" ? state.sitesSearch : state.clientsSearch)}" placeholder="Rechercher (clients, sites, téléphone...)">
          </label>
          <span class="date-pill">${inlineIcon("calendar")}${escapeHtml(formatLongDate(new Date().toISOString().slice(0, 10)))}</span>
        </div>
      </section>

      <section class="clients-kpi-grid">
        ${portfolioKpi("Clients actifs", activeClients, "intervention", "red")}
        ${portfolioKpi("Sites actifs", activeSites, "equipment", "blue")}
        ${portfolioKpi("Prospects", prospects, "clients", "green")}
      </section>

      <section class="clients-actions-row">
        <button type="button" data-new-client>${inlineIcon("plus")}Nouveau client</button>
        <button type="button" class="secondary" data-new-site>${inlineIcon("plus")}Nouveau site</button>
      </section>

      ${actionFilterBanner("clients", state.clientsSitesTab === "sites" ? state.sites.length : state.clients.length, state.clientsSitesTab === "sites" ? filteredSites.length : filteredClients.length)}

      <section class="panel clients-table-shell">
        <div class="client-tabs">
          <button type="button" class="${state.clientsSitesTab === "clients" ? "active" : ""}" data-client-tab="clients">Clients (${filteredClients.length})</button>
          <button type="button" class="${state.clientsSitesTab === "sites" ? "active" : ""}" data-client-tab="sites">Sites (${filteredSites.length})</button>
        </div>

        ${state.clientsSitesTab === "clients" ? clientsTableHtml(filteredClients) : sitesTableHtml(pagedSites, filteredSites.length, sitePageCount)}
      </section>

      ${state.clientsSitesTab === "clients" && selectedClient ? client360Panel(selectedClient) : ""}
      ${clientSiteModalHtml(clientEdit, siteEdit)}
    </section>
  `;
  bindClientForms();
  bindActionFilterClear();
}

function filteredClientRows() {
  const search = normalizeSearch(state.clientsSearch);
  return state.clients.filter((client) => {
    if (state.clientsStatusFilter === "active" && !client.active) return false;
    if (state.clientsStatusFilter === "archived" && client.active) return false;
    if (state.clientsSitesQuickFilter === "clients-without-sites" && state.sites.some((site) => site.active !== false && (site.clientId === client.id || site.clientName === client.name))) return false;
    if (!search) return true;
    return normalizeSearch([client.name, client.clientCode, client.contactName, client.phone, client.email, client.address, client.clientType].join(" ")).includes(search);
  });
}

function filteredSiteRows() {
  const search = normalizeSearch(state.sitesSearch);
  return state.sites.filter((site) => {
    if (state.sitesClientFilter !== "all" && site.clientId !== state.sitesClientFilter) return false;
    if (state.sitesStatusFilter === "active" && !site.active) return false;
    if (state.sitesStatusFilter === "archived" && site.active) return false;
    if (state.clientsSitesQuickFilter === "sites-without-equipment" && siteHasEquipment(site)) return false;
    if (!search) return true;
    return normalizeSearch([site.name, site.siteCode, site.clientName, site.address, site.managerName, site.phone].join(" ")).includes(search);
  });
}

function normalizeSearch(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

function portfolioKpi(label, value, icon, tone) {
  return `
    <article class="portfolio-kpi ${escapeHtml(tone)}">
      <span>${inlineIcon(icon)}</span>
      <div><small>${escapeHtml(label)}</small><strong>${escapeHtml(value)}</strong></div>
    </article>
  `;
}

function clientsTableHtml(clients) {
  return `
    <div class="sites-filter-row clients-filter-row">
      <select id="clientsStatusFilter">
        <option value="active" ${state.clientsStatusFilter === "active" ? "selected" : ""}>Clients actifs</option>
        <option value="all" ${state.clientsStatusFilter === "all" ? "selected" : ""}>Tous les statuts</option>
        <option value="archived" ${state.clientsStatusFilter === "archived" ? "selected" : ""}>Clients archivés</option>
      </select>
      <button type="button" class="secondary" data-reset-client-filters>${inlineIcon("filter")}Réinitialiser</button>
    </div>
    <div class="table-wrap modern-table-wrap">
      <table class="modern-table">
        <thead><tr><th>Client</th><th>Contact principal</th><th>Téléphone</th><th>Sites</th><th>Statut</th><th>Actions</th></tr></thead>
        <tbody>
          ${clients.length ? clients.map(clientRowHtml).join("") : `<tr><td colspan="6"><div class="empty-table">Aucun client ne correspond à la recherche.</div></td></tr>`}
        </tbody>
      </table>
    </div>
    <div class="table-footer">Affichage ${clients.length ? `1 à ${clients.length}` : "0"} sur ${clients.length} client(s)</div>
  `;
}

function clientRowHtml(client) {
  const sites = state.sites.filter((site) => site.clientId === client.id);
  return `
    <tr>
      <td>
        <div class="entity-cell">
          <span class="entity-avatar">${escapeHtml(initials(client.name))}</span>
          <div><strong>${escapeHtml(client.name)}</strong><small>${escapeHtml(client.clientCode || "-")}</small></div>
        </div>
      </td>
      <td><strong>${escapeHtml(client.contactName || "Responsable")}</strong><div class="muted">${escapeHtml(client.email || "Contact principal")}</div></td>
      <td>${escapeHtml(client.phone || "-")}</td>
      <td>${sites.length}</td>
      <td>${statusBadge(client.active ? (client.clientType === "Prospect" ? "Prospect" : "Actif") : "Archivé")}</td>
      <td>
        <div class="table-actions">
          <button type="button" class="secondary" data-open-client="${escapeHtml(client.id)}">Voir fiche 360°</button>
          <details class="actions-menu">
            <summary aria-label="Actions client">⋯</summary>
            <div>
              <button type="button" data-edit-client="${escapeHtml(client.id)}">Modifier</button>
              ${roleCanAdminUsers() ? (client.active
                ? `<button type="button" data-archive-client="${escapeHtml(client.id)}">Archiver</button>`
                : `<button type="button" data-restore-client="${escapeHtml(client.id)}">Restaurer</button>`) : ""}
              ${roleCanAdminUsers() ? `<span class="menu-separator"></span><button type="button" class="danger-text" data-hard-delete-client="${escapeHtml(client.id)}">Supprimer définitivement</button>` : ""}
            </div>
          </details>
        </div>
      </td>
    </tr>
  `;
}

function sitesTableHtml(sites, total, pageCount) {
  return `
    <div class="sites-filter-row">
      <label class="search-box">
        ${inlineIcon("search")}
        <input id="sitesSearchInput" value="${escapeHtml(state.sitesSearch)}" placeholder="Rechercher un site...">
      </label>
      <select id="sitesClientFilter">
        <option value="all">Tous les clients</option>
        ${state.clients.map((client) => `<option value="${escapeHtml(client.id)}" ${state.sitesClientFilter === client.id ? "selected" : ""}>${escapeHtml(client.name)}</option>`).join("")}
      </select>
      <select id="sitesStatusFilter">
        <option value="active" ${state.sitesStatusFilter === "active" ? "selected" : ""}>Sites actifs</option>
        <option value="all" ${state.sitesStatusFilter === "all" ? "selected" : ""}>Tous les statuts</option>
        <option value="archived" ${state.sitesStatusFilter === "archived" ? "selected" : ""}>Sites archivés</option>
      </select>
      <button type="button" class="secondary" data-reset-site-filters>${inlineIcon("filter")}Réinitialiser</button>
    </div>
    <div class="table-wrap modern-table-wrap">
      <table class="modern-table sites-data-table">
        <thead><tr><th>Site</th><th>Client</th><th>Localisation</th><th>Resp.</th><th>Équip.</th><th>Statut</th><th>Actions</th></tr></thead>
        <tbody>
          ${sites.length ? sites.map(siteRowHtml).join("") : `<tr><td colspan="7"><div class="empty-table">Aucun site ne correspond aux filtres.</div></td></tr>`}
        </tbody>
      </table>
    </div>
    <div class="table-footer">
      <span>Affichage ${total ? `${(state.sitesPage - 1) * 10 + 1} à ${Math.min(state.sitesPage * 10, total)}` : "0"} sur ${total} site(s)</span>
      <div class="pagination">
        <button type="button" class="secondary" data-sites-page="1" ${state.sitesPage <= 1 ? "disabled" : ""}>«</button>
        <button type="button" class="secondary" data-sites-page="${state.sitesPage - 1}" ${state.sitesPage <= 1 ? "disabled" : ""}>‹</button>
        ${paginationPages(state.sitesPage, pageCount).map((page) => page === "…" ? `<span>…</span>` : `<button type="button" class="secondary ${page === state.sitesPage ? "active-page" : ""}" data-sites-page="${page}">${page}</button>`).join("")}
        <button type="button" class="secondary" data-sites-page="${state.sitesPage + 1}" ${state.sitesPage >= pageCount ? "disabled" : ""}>›</button>
        <button type="button" class="secondary" data-sites-page="${pageCount}" ${state.sitesPage >= pageCount ? "disabled" : ""}>»</button>
      </div>
    </div>
  `;
}

function siteRowHtml(site) {
  const equipmentCount = state.equipmentAssets.filter((asset) => asset.siteId === site.id || asset.siteAddress === site.name || asset.siteAddress === site.address).length;
  return `
    <tr>
      <td>
        <div class="entity-cell">
          <span class="entity-avatar site-avatar">${inlineIcon("equipment")}</span>
          <div><strong>${escapeHtml(site.name)}</strong><small>${escapeHtml(site.siteCode || "-")}</small></div>
        </div>
      </td>
      <td><div class="table-main-line">${escapeHtml(site.clientName || "-")}</div><div class="muted">${escapeHtml(clientCodeFor(site.clientId))}</div></td>
      <td>${escapeHtml(site.address || site.name || "-")}<div class="muted">${site.latitude && site.longitude ? `${escapeHtml(site.latitude)}, ${escapeHtml(site.longitude)}` : "Togo"}</div></td>
      <td>${escapeHtml(site.managerName || "—")}<div class="muted">${escapeHtml(site.phone || "")}</div></td>
      <td>${equipmentCount}</td>
      <td>${statusBadge(site.active ? "Actif" : "Archivé")}</td>
      <td>
        <div class="table-actions">
          <button type="button" class="secondary" data-open-site-client="${escapeHtml(site.clientId)}">Ouvrir</button>
          <button type="button" class="secondary" data-edit-site="${escapeHtml(site.id)}">Modifier</button>
          ${roleCanSeeCommercial() ? `<button type="button" class="secondary" data-edit-site="${escapeHtml(site.id)}" data-focus-site-zones>Zones / Secteurs</button>` : ""}
          ${roleCanAdminUsers() ? `<details class="actions-menu">
            <summary aria-label="Actions site">⋯</summary>
            <div>
              ${roleCanAdminUsers() ? (site.active
                ? `<button type="button" data-archive-site="${escapeHtml(site.id)}">Archiver</button>`
                : `<button type="button" data-restore-site="${escapeHtml(site.id)}">Restaurer</button>`) : ""}
              ${roleCanAdminUsers() ? `<span class="menu-separator"></span><button type="button" class="danger-text" data-hard-delete-site="${escapeHtml(site.id)}">Supprimer définitivement</button>` : ""}
            </div>
          </details>` : ""}
        </div>
      </td>
    </tr>
  `;
}

function clientSiteModalHtml(clientEdit, siteEdit) {
  if (!state.clientSiteModal) return "";
  const isClient = state.clientSiteModal === "client";
  return `
    <div class="modal-backdrop" data-close-client-modal>
      <section class="modal-card client-site-modal" role="dialog" aria-modal="true" aria-label="${isClient ? "Client" : "Site"}">
        <div class="modal-head">
          <div>
            <span class="section-kicker">${isClient ? "Portefeuille client" : "Site client"}</span>
            <h3>${escapeHtml(isClient ? (clientEdit ? "Modifier client" : "Nouveau client") : (siteEdit ? "Modifier site" : "Nouveau site"))}</h3>
          </div>
          <button type="button" class="secondary icon" data-close-client-modal>×</button>
        </div>
        <form class="stack" id="${isClient ? "clientForm" : "siteForm"}">
          <input type="hidden" name="id" value="${escapeHtml(isClient ? (clientEdit?.id || "") : (siteEdit?.id || ""))}">
          ${isClient ? clientFormFields(clientEdit) : siteFormFields(siteEdit)}
          <div class="modal-actions">
            <button type="button" class="secondary" id="${isClient ? "cancelClientEdit" : "cancelSiteEdit"}">Annuler</button>
            <button type="submit">${escapeHtml(isClient ? (clientEdit ? "Enregistrer client" : "Créer client") : (siteEdit ? "Enregistrer site" : "Créer site"))}</button>
          </div>
          <p id="${isClient ? "clientMessage" : "siteMessage"}"></p>
        </form>
      </section>
    </div>
  `;
}

function statusBadge(status) {
  const tone = status === "Actif" ? "ok" : status === "Prospect" ? "prospect" : "archived";
  return `<span class="status-badge ${tone}">${escapeHtml(status)}</span>`;
}

function initials(name = "") {
  return String(name || "SCR").trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "SC";
}

function clientCodeFor(clientId) {
  return state.clients.find((client) => client.id === clientId)?.clientCode || "";
}

function paginationPages(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = [1];
  if (current > 3) pages.push("…");
  for (let page = Math.max(2, current - 1); page <= Math.min(total - 1, current + 1); page += 1) pages.push(page);
  if (current < total - 2) pages.push("…");
  pages.push(total);
  return pages;
}

function client360Panel(client) {
  const sites = state.sites.filter((site) => site.clientId === client.id && site.active !== false && site.active !== 0);
  const reports = state.reports.filter((report) => report.clientName === client.name);
  const opportunities = state.opportunities.filter((item) => item.client === client.name);
  const quotes = state.quotes.filter((quote) => quote.client === client.name);
  const invoices = state.invoices.filter((invoice) => invoice.client === client.name);
  const equipment = state.equipmentAssets.filter((asset) => asset.clientId === client.id || asset.clientName === client.name);
  const planning = state.planningItems.filter((item) => item.clientName === client.name);
  const openPlanning = planning.filter((item) => !["realise", "annule"].includes(item.status));
  const reportsToValidate = reports.filter((report) => reportAwaitingValidation(report));
  const activeTab = ["resume", "sites", "equipment", "interventions", "reports", "documents", "portal"].includes(state.client360Tab) ? state.client360Tab : "resume";
  return `
    <section class="panel stack client-360">
      <div class="toolbar dashboard-toolbar">
        <div>
          <strong>${escapeHtml(client.name)}</strong>
          <div class="muted">${escapeHtml(client.clientCode)} · ${escapeHtml(client.clientType || "Client")} · ${escapeHtml(client.contactName || "Contact non renseigne")}</div>
        </div>
        <div class="table-actions">
          ${roleCanAdminUsers() ? `<button type="button" data-client360-tab="portal">Portail client</button>` : ""}
          <span class="badge">${client.active ? "Actif" : "Inactif"}</span>
        </div>
      </div>
      <section class="dashboard-kpis">
        ${kpiCard("Sites", sites.length, "")}
        ${kpiCard("Equipements", equipment.length, "")}
        ${kpiCard("Rapports", reports.length, "")}
        ${kpiCard("Interventions ouvertes", openPlanning.length, openPlanning.length ? "warn" : "ok")}
        ${kpiCard("Rapports a valider", reportsToValidate.length, reportsToValidate.length ? "warn" : "ok")}
        ${kpiCard("Devis", quotes.length, "")}
        ${kpiCard("Factures", invoices.length, invoices.some((item) => item.balance > 0) ? "warn" : "ok")}
      </section>
      <nav class="client-dossier-tabs" aria-label="Dossier client">
        ${clientDossierTab("resume", "Résumé", activeTab)}
        ${clientDossierTab("sites", `Sites (${sites.length})`, activeTab)}
        ${clientDossierTab("equipment", `Équipements (${equipment.length})`, activeTab)}
        ${clientDossierTab("interventions", `Interventions (${planning.length})`, activeTab)}
        ${clientDossierTab("reports", `Rapports (${reports.length})`, activeTab)}
        ${clientDossierTab("documents", "Documents", activeTab)}
        ${roleCanAdminUsers() ? clientDossierTab("portal", "Portail client", activeTab) : ""}
      </nav>
      ${clientDossierContent(activeTab, { client, sites, equipment, planning, openPlanning, reports, quotes, invoices, opportunities })}
    </section>
  `;
}

function clientPortalPreviewLinks(clientId) {
  if (!roleCanAdminUsers()) return "";
  const access = (state.clientPortalAccess || []).filter(row => row.clientId === clientId && row.active);
  const users = [...new Map(access.map(row => [row.userId, row])).values()];
  return users.map(row => `<a class="button-link secondary" target="_blank" rel="noopener" href="/portail-client/?clientId=${encodeURIComponent(clientId)}&previewUserId=${encodeURIComponent(row.userId)}" title="${escapeHtml(row.userEmail || row.userName || '')}">Voir comme ce client${users.length > 1 ? ` · ${escapeHtml(row.userName || row.userEmail)}` : ''}</a>`).join("");
}

function clientPortalDossierPanel(client) {
  if (!roleCanAdminUsers()) return "";
  const access = (state.clientPortalAccess || []).filter(row => row.clientId === client.id);
  const users = [...new Map(access.map(row => [row.userId, row])).values()];
  return `<section class="stack client-portal-dossier">
    <div class="section-head"><strong>Comptes et vue client</strong></div>
    <div class="table-wrap"><table><thead><tr><th>Compte client</th><th>Accès</th><th>Sites autorisés</th><th>Vue client</th></tr></thead><tbody>
      ${users.map(user => {
        const rows = access.filter(row => row.userId === user.userId && row.active);
        const active = rows.length > 0;
        const sites = rows.some(row => !row.siteId) ? "Tous les sites du client" : rows.map(row => row.siteName || row.siteId).join(", ");
        const url = `/portail-client/?clientId=${encodeURIComponent(client.id)}&previewUserId=${encodeURIComponent(user.userId)}`;
        return `<tr><td><strong>${escapeHtml(user.userName || user.userEmail)}</strong><div class="muted">${escapeHtml(user.userEmail)}</div></td><td>${active ? "Actif" : "Désactivé"}</td><td>${escapeHtml(sites || "Aucun")}</td><td>${active ? `<div class="table-actions"><a class="button-link primary" href="${url}" target="_blank" rel="noopener">Voir le portail de ce client</a><a class="button-link secondary" href="${url}&view=settings" target="_blank" rel="noopener">Voir son profil</a></div>` : "—"}</td></tr>`;
      }).join("") || '<tr><td colspan="4">Aucun compte portail associé à ce client.</td></tr>'}
    </tbody></table></div>
  </section>`;
}

function clientDossierTab(value, label, activeTab) {
  return `<button type="button" class="${activeTab === value ? "active" : ""}" data-client360-tab="${escapeHtml(value)}">${escapeHtml(label)}</button>`;
}

function clientDossierContent(tab, data) {
  const { client, sites, equipment, planning, openPlanning, reports, quotes, invoices, opportunities } = data;
  if (tab === "portal") return clientPortalDossierPanel(client);
  if (tab === "sites") {
    return `<section class="dashboard-grid">${clientSitesOperationalPanel(sites, equipment, planning, reports)}</section>`;
  }
  if (tab === "equipment") {
    return `<section class="dashboard-grid">${clientEquipmentOperationalPanel(equipment)}</section>`;
  }
  if (tab === "interventions") {
    return `<section class="dashboard-grid">
      ${tablePanel("Historique des interventions", planning.slice(0, 20).map((item) => [item.plannedDate, planningTypeLabel(item.type), item.title, item.siteAddress || "-", planningStatusLabel(item.status)]), ["Date", "Type", "Titre", "Site", "Statut"])}
      ${tablePanel("Interventions ouvertes", openPlanning.slice(0, 12).map((item) => [item.plannedDate, planningTypeLabel(item.type), item.title, planningStatusLabel(item.status)]), ["Date", "Type", "Titre", "Statut"])}
    </section>`;
  }
  if (tab === "reports") {
    return `<section class="dashboard-grid">${clientReportsOperationalPanel(reports)}</section>`;
  }
  if (tab === "documents") {
    return `${roleCanSeeCommercial() ? `<section class="stack" id="clientDocumentsPanel" data-client-id="${escapeHtml(client.id)}">
      <form id="clientDocumentUpload" class="toolbar">
        <label>Document (PDF ou image, 8 Mo maximum)<input type="file" name="document" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif" required></label>
        <button type="submit">${inlineIcon("upload")} Ajouter au dossier</button>
      </form>
      <p id="clientDocumentMessage" role="status" aria-live="polite"></p>
      <div id="clientDocumentList" class="table-wrap" aria-busy="true">Chargement des documents…</div>
    </section>` : ""}<section class="dashboard-grid">
      ${tablePanel("Devis", quotes.slice(0, 12).map((quote) => [quote.quoteNumber, quoteStatusLabel(quote.status), quoteAmountLabel(quote)]), ["No", "Statut", "Total"])}
      ${tablePanel("Factures", invoices.slice(0, 12).map((invoice) => [invoice.invoiceNumber, invoice.status, formatMoney(invoice.balance)]), ["No", "Statut", "Solde"])}
      ${tablePanel("Opportunités", opportunities.slice(0, 8).map((item) => [item.status, formatMoney(item.amount), item.notes || "-"]), ["Statut", "Montant", "Note"])}
      ${clientDocumentsHintPanel(reports)}
    </section>`;
  }
  return `<section class="dashboard-grid">
    ${clientCommercialConditionsPanel(client)}
    ${clientPricingPanel(client)}
    ${clientSitesOperationalPanel(sites, equipment, planning, reports)}
    ${clientReportsOperationalPanel(reports)}
  </section>`;
}

function clientDocumentsHintPanel(reports) {
  const published = reports.filter((report) => report.portalPublished).length;
  return `<section class="panel table-wrap dashboard-table">
    <strong>Documents portail</strong>
    <table>
      <tbody>
        <tr><th>Rapports publiés</th><td>${published}</td></tr>
        <tr><th>Source</th><td>Rapports, devis, factures et fichiers liés au client.</td></tr>
        <tr><th>Règle</th><td>Aucun doublon : chaque document reste dans son module d'origine.</td></tr>
      </tbody>
    </table>
  </section>`;
}

function bindClientDocuments() {
  const panel = document.querySelector("#clientDocumentsPanel");
  if (!panel) return;
  const clientId = panel.dataset.clientId;
  const client = state.clients.find(item => item.id === clientId);
  const endpoint = `/api/client-documents?clientId=${encodeURIComponent(clientId)}`;
  const list = panel.querySelector("#clientDocumentList");
  const message = panel.querySelector("#clientDocumentMessage");
  const form = panel.querySelector("form");
  let busy = false;
  async function refresh() {
    list.setAttribute("aria-busy", "true");
    try {
      const { files } = await api(endpoint);
      if (!panel.isConnected) return;
      list.innerHTML = `<table><thead><tr><th>Document</th><th>Date</th><th>Visibilité</th><th>Actions</th></tr></thead><tbody>${files.map(file => `<tr>
        <td>${escapeHtml(file.name)}</td><td>${escapeHtml(formatDate(file.createdAt?.slice(0, 10)))}</td>
        <td>${file.published ? "Publié sur le portail" : "Interne"}</td>
        <td><a href="${escapeHtml(file.url)}" target="_blank" rel="noopener">Ouvrir</a>
        <button type="button" class="secondary" data-document-publish="${escapeHtml(file.id)}" data-published="${file.published ? "1" : "0"}" data-site-id="${escapeHtml(file.siteId || "")}">${file.published ? "Masquer du portail" : "Publier sur le portail"}</button></td></tr>`).join("") || '<tr><td colspan="4">Aucun document ajouté.</td></tr>'}</tbody></table>`;
    } catch (error) {
      if (panel.isConnected) list.innerHTML = `<p role="alert">${escapeHtml(error.message)}</p><button type="button" data-retry-documents>Réessayer</button>`;
    } finally { list.setAttribute("aria-busy", "false"); }
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;
    const file = form.elements.document.files[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { message.textContent = "Fichier trop volumineux : 8 Mo maximum."; return; }
    busy = true;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    message.textContent = "Ajout en cours…";
    try {
      await api(endpoint, { method: "POST", body: JSON.stringify({ name: file.name, dataUrl: await fileToDataUrl(file) }) });
      form.reset();
      message.textContent = "Document enregistré dans le dossier. Il reste interne jusqu'à sa publication.";
      await refresh();
    } catch (error) { message.textContent = error.message; }
    finally { busy = false; button.disabled = false; }
  });
  list.addEventListener("click", async event => {
    if (event.target.closest("[data-retry-documents]")) { await refresh(); return; }
    const button = event.target.closest("[data-document-publish]");
    if (!button || busy) return;
    const published = button.dataset.published !== "1";
    if (!confirm(`${published ? "Publier ce document sur" : "Masquer ce document du"} portail de ${client?.name || "ce client"} ?`)) return;
    busy = true; button.disabled = true;
    try {
      await api("/api/portal-publications", { method: "POST", body: JSON.stringify({ resourceType: "file", resourceId: button.dataset.documentPublish, clientId, siteId: button.dataset.siteId || "", published }) });
      message.textContent = published ? "Document publié sur le portail du client." : "Document masqué du portail, conservé dans le dossier.";
      await refresh();
    } catch (error) { message.textContent = error.message; button.disabled = false; }
    finally { busy = false; }
  });
  refresh();
}

function clientCommercialConditionsPanel(client) {
  const taxLabel = client.taxExempt ? "Exonéré / sans TVA" : "TVA 18%";
  return `<section class="panel table-wrap dashboard-table">
    <strong>Conditions commerciales</strong>
    <table>
      <tbody>
        <tr><th>Facturation</th><td>${escapeHtml(client.billingContact || client.contactName || "-")}<div class="muted">${escapeHtml(client.billingEmail || client.email || "-")}</div></td></tr>
        <tr><th>Paiement</th><td>${escapeHtml(String(client.paymentDelayDays ?? 30))} jour(s)<div class="muted">${escapeHtml(client.paymentTerms || "Conditions standard SCR")}</div></td></tr>
        <tr><th>Devis</th><td>Validité ${escapeHtml(String(client.quoteValidityDays ?? 30))} jour(s)<div class="muted">${escapeHtml(client.executionDelay || "Délai à préciser selon prestation")}</div></td></tr>
        <tr><th>Tarif</th><td>${escapeHtml(taxLabel)}<div class="muted">Remise par défaut : ${escapeHtml(String(client.defaultDiscountRate || 0))}%</div></td></tr>
      </tbody>
    </table>
  </section>`;
}

function clientPricingPanel(client) {
  if (!roleCanSeeFinancialData()) return "";
  return `<section class="panel table-wrap dashboard-table client-pricing-panel" data-client-pricing-panel="${escapeHtml(client.id)}">
    <div class="toolbar">
      <strong>Tarifs spécifiques client</strong>
      <span class="muted">Prix HT utilisés automatiquement dans les devis et factures.</span>
    </div>
    <div data-client-pricing-content="${escapeHtml(client.id)}"><span class="muted">Chargement des tarifs...</span></div>
  </section>`;
}

function clientSitesOperationalPanel(sites, equipment, planning, reports) {
  return `<section class="panel table-wrap dashboard-table">
    <strong>Sites et activité</strong>
    <table>
      <thead><tr><th>Site</th><th>Équipements</th><th>Interventions ouvertes</th><th>Rapports</th><th>Actions</th></tr></thead>
      <tbody>${sites.length ? sites.map((site) => {
        const siteLabel = site.address || site.name;
        const siteEquipment = equipment.filter((asset) => asset.siteId === site.id || [asset.siteAddress, asset.linkedSiteName].includes(siteLabel) || [asset.siteAddress, asset.linkedSiteName].includes(site.name));
        const sitePlanning = planning.filter((item) => !["realise", "annule"].includes(item.status) && ([item.siteAddress, item.siteName].includes(siteLabel) || item.siteAddress === site.name));
        const siteReports = reports.filter((report) => [report.siteAddress].includes(siteLabel) || report.siteAddress === site.name);
        return `<tr>
          <td><strong>${escapeHtml(site.name)}</strong><div class="muted">${escapeHtml(site.address || "-")}</div></td>
          <td>${siteEquipment.length}</td>
          <td>${sitePlanning.length}</td>
          <td>${siteReports.length}</td>
          <td><button type="button" class="secondary" data-edit-site="${escapeHtml(site.id)}">Modifier</button></td>
        </tr>`;
      }).join("") : `<tr><td colspan="5">Aucun site.</td></tr>`}</tbody>
    </table>
  </section>`;
}

function clientEquipmentOperationalPanel(equipment) {
  return `<section class="panel table-wrap dashboard-table">
    <strong>Équipements suivis</strong>
    <table>
      <thead><tr><th>Code</th><th>Type</th><th>Site</th><th>Statut</th><th></th></tr></thead>
      <tbody>${equipment.slice(0, 10).map((asset) => `<tr>
        <td><strong>${escapeHtml(asset.assetCode)}</strong></td>
        <td>${escapeHtml(asset.equipmentFamily || asset.equipmentType || "-")}</td>
        <td>${escapeHtml(asset.siteAddress || asset.linkedSiteName || "-")}</td>
        <td><span class="eaie-risk ${equipmentStateTone(asset)}">${escapeHtml(equipmentAssetStatusLabel(asset))}</span></td>
        <td><button type="button" class="secondary" data-client-open-equipment="${escapeHtml(asset.assetCode)}">Dossier</button></td>
      </tr>`).join("") || `<tr><td colspan="5">Aucun équipement.</td></tr>`}</tbody>
    </table>
  </section>`;
}

function clientReportsOperationalPanel(reports) {
  return `<section class="panel table-wrap dashboard-table">
    <strong>Rapports liés</strong>
    <table>
      <thead><tr><th>Date</th><th>Type</th><th>No</th><th>Statut</th><th></th></tr></thead>
      <tbody>${reports.slice(0, 10).map((report) => `<tr>
        <td>${escapeHtml(report.visitDate || "-")}</td>
        <td>${escapeHtml(report.reportTypeLabel || REPORT_TYPES[report.reportType]?.label || "-")}</td>
        <td><strong>${escapeHtml(report.reportNumber || "-")}</strong></td>
        <td>${escapeHtml(reportStatusLabel(report.status))}</td>
        <td><button type="button" class="secondary" data-print-report="${escapeHtml(report.id)}">Aperçu</button></td>
      </tr>`).join("") || `<tr><td colspan="5">Aucun rapport.</td></tr>`}</tbody>
    </table>
  </section>`;
}

function renderActionCenter() {
  const home = buildHomeDashboardData();
  document.querySelector("#view").innerHTML = `
    <section class="home-shell">
      ${["sales", "assistant", "manager", "admin", "super_admin"].includes(userBaseRole(state.user?.role)) ? `<section class="panel home-panel" id="clientRequestInbox" aria-live="polite">Chargement des demandes clients…</section>` : ""}
      <section class="home-kpi-grid">
        ${home.cards.map(homeKpiCard).join("")}
      </section>

      <section class="home-main-grid">
        <article class="panel home-panel home-priorities">
          <div class="home-panel-head">
            <div>${inlineIcon("flag")}<strong>Priorités du jour</strong></div>
            <button type="button" class="link-button" data-action-refresh>Actualiser</button>
          </div>
          <div class="home-list">
            ${home.priorities.length ? home.priorities.map(priorityRow).join("") : `<div class="home-empty">Aucune priorité urgente pour le moment.</div>`}
          </div>
        </article>

        <article class="panel home-panel">
          <div class="home-panel-head">
            <div>${inlineIcon("calendar")}<strong>Interventions à venir</strong></div>
            ${canNavigateTo("planning") ? `<button type="button" class="link-button" data-action-view="planning">Voir le planning</button>` : ""}
          </div>
          <div class="home-list">
            ${home.upcoming.length ? home.upcoming.map(upcomingInterventionRow).join("") : `<div class="home-empty">Aucune intervention à venir dans le planning visible.</div>`}
          </div>
        </article>
      </section>

      <section class="home-secondary-grid">
        ${homeMiniPanel("Interventions en retard", "clock", home.lateInterventions.map(lateInterventionRow), "planning")}
        ${homeMiniPanel("Échéances maintenance", "maintenance", home.maintenanceDue.map(maintenanceDueRow), "planning")}
        ${homeMiniPanel("Activité récente", "activity", home.recentActivity.map(recentActivityRow), "actions")}
      </section>

      ${dataQualityPanel(home.dataQuality)}

      ${roleIsTechnician() ? technicianHomePanels() : ""}

      <section class="panel home-panel">
        <div class="home-panel-head">
          <div>${inlineIcon("rocket")}<strong>Actions rapides</strong></div>
        </div>
        <div class="quick-action-grid">
          ${home.quickActions.map(quickActionButton).join("")}
        </div>
      </section>
    </section>
  `;
  document.querySelector("[data-action-refresh]")?.addEventListener("click", async () => {
    await loadApp();
  });
  document.querySelectorAll("[data-action-view]").forEach((button) => {
    button.addEventListener("click", () => {
      openDashboardTarget(button.dataset.actionView, button.dataset.actionFilter || "", button.dataset.actionLabel || button.textContent || "");
    });
  });
  document.querySelectorAll("[data-workflow-close]").forEach((button) => {
    button.addEventListener("click", () => closeWorkflowTask(button.dataset.workflowClose));
  });
  bindReportActions();
  const inbox = document.querySelector('#clientRequestInbox');
  if (inbox) void loadClientRequestInbox(inbox);
}

async function loadClientRequestInbox(target) {
  try {
    const data = await api('/api/client-requests');
    if (!target.isConnected) return;
    let page = 0, status = '', search = '';
    const labels = { nouvelle: 'Nouvelle', en_cours: 'En cours', cloturee: 'Clôturée' };
    const mailLabels = { not_configured: 'Non configuré', sending: 'Envoi en cours / à vérifier', accepted: 'Accepté par Microsoft', failed: 'Échec', uncertain: 'Envoi à vérifier' };
    const draw = () => {
      const rows = data.requests.filter(r => (!status || r.status === status) &&
        [r.requestNumber, r.clientName, r.subject].join(' ').toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr')));
      const pages = Math.max(1, Math.ceil(rows.length / 25));
      page = Math.min(page, pages - 1);
      target.innerHTML = `<div class="home-panel-head"><strong>Demandes clients <span class="badge">${data.requests.filter(r => r.status === 'nouvelle').length} nouvelles</span></strong><button type="button" class="secondary" data-inbox-refresh>Actualiser</button></div>
        ${data.mailConfigured ? '' : '<p class="muted">Notifications e-mail non configurées. Les demandes sont bien enregistrées ici.</p>'}
        <div class="toolbar"><label>Recherche<input data-inbox-search value="${escapeHtml(search)}" placeholder="Client, référence, objet"></label><label>Statut<select data-inbox-status><option value="">Tous</option>${Object.entries(labels).map(([k,v]) => `<option value="${k}" ${status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
        <div style="overflow:auto;max-height:440px"><table><thead style="position:sticky;top:0;background:var(--surface,#fff)"><tr><th>Référence / Date</th><th>Client</th><th>Objet</th><th>Priorité</th><th>Statut</th><th></th></tr></thead><tbody>${rows.slice(page*25,page*25+25).map(r => `<tr><td>${escapeHtml(r.requestNumber)}<br><small>${escapeHtml(formatDate(r.createdAt))}</small></td><td>${escapeHtml(r.clientName || '')}</td><td>${escapeHtml(r.subject)}</td><td>${escapeHtml(r.priority)}</td><td>${escapeHtml(labels[r.status] || r.status)}</td><td><button type="button" class="secondary" data-request-open="${escapeHtml(r.id)}">Voir</button></td></tr>`).join('') || '<tr><td colspan="6">Aucune demande.</td></tr>'}</tbody></table></div>
        <div class="toolbar"><button type="button" class="secondary" data-inbox-prev ${page === 0 ? 'disabled' : ''}>Précédent</button><span>Page ${page+1} / ${pages} · ${rows.length} demandes</span><button type="button" class="secondary" data-inbox-next ${page+1 >= pages ? 'disabled' : ''}>Suivant</button></div>`;
      target.querySelector('[data-inbox-refresh]').onclick = () => loadClientRequestInbox(target);
      target.querySelector('[data-inbox-status]').onchange = e => { status = e.target.value; page = 0; draw(); };
      target.querySelector('[data-inbox-search]').oninput = e => {
        const position = e.target.selectionStart; search = e.target.value; page = 0; draw();
        const input = target.querySelector('[data-inbox-search]'); input.focus(); input.setSelectionRange(position, position);
      };
      target.querySelector('[data-inbox-prev]').onclick = () => { page--; draw(); };
      target.querySelector('[data-inbox-next]').onclick = () => { page++; draw(); };
      target.querySelectorAll('[data-request-open]').forEach(button => button.onclick = () => {
        const r = data.requests.find(item => item.id === button.dataset.requestOpen);
        const dialog = document.createElement('dialog');
        dialog.style.cssText = 'width:min(640px,calc(100vw - 32px));max-height:85vh;overflow:auto';
        dialog.innerHTML = `<form method="dialog"><h2>${escapeHtml(r.requestNumber)}</h2><p><strong>${escapeHtml(r.clientName || '')}</strong> · ${escapeHtml(r.siteName || 'Tous sites / non précisé')}</p><h3>${escapeHtml(r.subject)}</h3><p style="white-space:pre-wrap;overflow-wrap:anywhere">${escapeHtml(r.description)}</p><p>Contact : ${escapeHtml(r.senderName || '')} · ${escapeHtml(r.senderEmail || '')}</p><p>E-mail administration : ${escapeHtml(mailLabels[r.emailStatus] || 'Non envoyé')}</p><label>Statut<select name="status">${Object.entries(labels).map(([k,v]) => `<option value="${k}" ${r.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label><p data-save-message role="status"></p><div class="row-actions"><button type="button" data-request-save>Enregistrer</button><button class="secondary">Fermer</button></div></form>`;
        document.body.append(dialog); dialog.showModal();
        dialog.onclose = () => dialog.remove();
        dialog.querySelector('[data-request-save]').onclick = async e => {
          e.target.disabled = true;
          try {
            const next = dialog.querySelector('select').value;
            await api(`/api/client-requests/${encodeURIComponent(r.id)}`, { method: 'PATCH', body: JSON.stringify({status:next}) });
            r.status = next; dialog.close(); draw();
          } catch (error) { dialog.querySelector('[data-save-message]').textContent = error.message; }
          finally { e.target.disabled = false; }
        };
      });
    };
    draw();
  } catch (error) {
    if (target.isConnected) { target.textContent = `Demandes clients indisponibles : ${error.message}`; }
  }
}

function buildHomeDashboardData() {
  const today = new Date().toISOString().slice(0, 10);
  const openPlanning = state.planningItems.filter((item) => !["realise", "annule"].includes(item.status));
  const latePlanning = openPlanning.filter((item) => item.plannedDate && item.plannedDate < today);
  const reportsToFinish = state.reports.filter((report) => ["Brouillon", "Correction demandee"].includes(report.status) || !report.summary);
  const pendingQuotes = roleCanSeeCommercial()
    ? state.quotes.filter((quote) => ["Brouillon", "En attente validation DG", "Valide", "Envoye au client"].includes(quote.status))
    : [];
  const maintenancePlanning = openPlanning.filter((item) => item.type === "maintenance" && item.plannedDate && item.plannedDate >= today && daysBetween(today, item.plannedDate) <= 30);
  const maintenanceAssets = state.equipmentAssets.filter((asset) => asset.nextMaintenance && asset.nextMaintenance >= today && daysBetween(today, asset.nextMaintenance) <= 30);
  const dataQuality = buildDataQualityInsights(today);
  const actions = buildActionItems();
  const workflowTasks = visibleWorkflowTasks();
  const technicianWorkshop = roleIsTechnician() ? technicianWorkshopOpenItems() : [];
  const technicianWorkshopLate = roleIsTechnician() ? technicianWorkshop.filter(isWorkshopLate) : [];
  const urgentCount = actions.filter((item) => item.level === "danger").reduce((sum, item) => sum + item.count, 0)
    + workflowTasks.filter((task) => ["haute", "critique"].includes(task.priority)).length;
  const upcoming = openPlanning
    .filter((item) => item.plannedDate && item.plannedDate >= today)
    .sort((a, b) => String(a.plannedDate || "").localeCompare(String(b.plannedDate || "")))
    .slice(0, 4);
  if (roleIsTechnician()) {
    return {
      cards: [
        { title: "Interventions ouvertes", value: openPlanning.length, note: `${state.planningItems.filter((item) => item.plannedDate === today && item.status !== "annule").length} aujourd'hui`, icon: "intervention", tone: "red", view: "planning", filter: "open" },
        { title: "Atelier à faire", value: technicianWorkshop.length, note: "Équipements affectés", icon: "equipment", tone: "orange", view: "workshop" },
        { title: "Atelier en retard", value: technicianWorkshopLate.length, note: technicianWorkshopLate.length ? "À traiter rapidement" : "Aucun retard atelier", icon: "clock", tone: "red", view: "workshop" },
        { title: "Rapports à terminer", value: reportsToFinish.length, note: "Résumé ou corrections", icon: "report", tone: "blue", view: "reports", filter: "to-finish" },
        { title: "Échéances maintenance", value: maintenancePlanning.length + maintenanceAssets.length, note: "Dans les 30 prochains jours", icon: "maintenance", tone: "purple", view: "planning", filter: "maintenance-due" },
        { title: "Urgences", value: urgentCount, note: "À prendre en charge", icon: "alert", tone: "red", view: "actions" }
      ],
      priorities: buildHomePriorities(actions, workflowTasks, latePlanning, reportsToFinish, pendingQuotes, maintenancePlanning, maintenanceAssets),
      upcoming,
      lateInterventions: latePlanning.slice(0, 4),
      maintenanceDue: [...maintenancePlanning.map((item) => ({ type: "planning", item })), ...maintenanceAssets.map((item) => ({ type: "asset", item }))].slice(0, 4),
      recentActivity: buildRecentActivity().slice(0, 5),
      quickActions: buildQuickActions(),
      dataQuality
    };
  }
  return {
    cards: [
      { title: "Interventions ouvertes", value: openPlanning.length, note: `${state.planningItems.filter((item) => item.plannedDate === today && item.status !== "annule").length} aujourd'hui`, icon: "intervention", tone: "red", view: "planning", filter: "open" },
      { title: "En retard", value: latePlanning.length, note: latePlanning.length ? "À traiter d'urgence" : "Aucun retard visible", icon: "clock", tone: "orange", view: "planning", filter: "late" },
      { title: "Rapports à terminer", value: reportsToFinish.length, note: "Résumé ou corrections", icon: "report", tone: "blue", view: "reports", filter: "to-finish" },
      { title: "Devis en attente", value: pendingQuotes.length, note: roleCanSeeCommercial() ? `Pour ${new Set(pendingQuotes.map((quote) => quote.client)).size} client(s)` : "Accès réservé", icon: "quote", tone: "green", view: "commercial", filter: "pending-quotes", visible: roleCanSeeCommercial() },
      { title: "Échéances maintenance", value: maintenancePlanning.length + maintenanceAssets.length, note: "Dans les 30 prochains jours", icon: "maintenance", tone: "purple", view: "planning", filter: "maintenance-due" },
      { title: "Urgences", value: urgentCount, note: "À prendre en charge", icon: "alert", tone: "red", view: "actions" }
    ].filter((card) => card.visible !== false),
    priorities: buildHomePriorities(actions, workflowTasks, latePlanning, reportsToFinish, pendingQuotes, maintenancePlanning, maintenanceAssets),
    upcoming,
    lateInterventions: latePlanning.slice(0, 4),
    maintenanceDue: [...maintenancePlanning.map((item) => ({ type: "planning", item })), ...maintenanceAssets.map((item) => ({ type: "asset", item }))].slice(0, 4),
    recentActivity: buildRecentActivity().slice(0, 5),
    quickActions: buildQuickActions(),
    dataQuality
  };
}

function buildDataQualityInsights(today = new Date().toISOString().slice(0, 10)) {
  const activeClients = (state.clients || []).filter((client) => client.active !== false);
  const activeSites = (state.sites || []).filter((site) => site.active !== false);
  const activeAssets = (state.equipmentAssets || []).filter((asset) => asset.active !== false);
  const clientsWithoutSites = activeClients.filter((client) => !activeSites.some((site) => site.clientId === client.id || site.clientName === client.name));
  const sitesWithoutEquipment = activeSites.filter((site) => !siteHasEquipment(site));
  const assetsMissingClientSite = activeAssets.filter((asset) => !assetClientName(asset) || !assetSiteName(asset));
  const assetsMissingLocation = activeAssets.filter((asset) => !String(asset.zone || "").trim() && !String(asset.location || "").trim());
  const assetsMissingMaintenance = activeAssets.filter((asset) => !String(asset.nextMaintenance || "").trim());
  const assetsMissingQr = activeAssets.filter((asset) => !String(asset.assetCode || "").trim() || (!asset.qrCode && !asset.qrUrl));
  const reportsToFinish = (state.reports || []).filter(reportMatchesQuickFilterForQuality);
  const planningWithoutReport = planningItemsWithoutReports(state.planningItems || []);
  const overduePlanning = (state.planningItems || []).filter((item) => item.plannedDate && item.plannedDate < today && !["realise", "annule"].includes(item.status));
  const rows = [
    {
      title: "Équipements sans client ou site",
      count: assetsMissingClientSite.length,
      detail: "À rattacher avant impression QR, rapport ou portail client.",
      level: assetsMissingClientSite.length ? "danger" : "ok",
      view: "eaie",
      filter: "missing-client-site"
    },
    {
      title: "Équipements sans localisation",
      count: assetsMissingLocation.length,
      detail: "Zone ou emplacement précis à compléter.",
      level: assetsMissingLocation.length ? "warn" : "ok",
      view: "eaie",
      filter: "missing-location"
    },
    {
      title: "Équipements sans prochaine maintenance",
      count: assetsMissingMaintenance.length,
      detail: "Date à renseigner pour les rappels automatiques.",
      level: assetsMissingMaintenance.length ? "warn" : "ok",
      view: "eaie",
      filter: "missing-maintenance"
    },
    {
      title: "QR ou identifiant manquant",
      count: assetsMissingQr.length,
      detail: "À corriger avant utilisation terrain.",
      level: assetsMissingQr.length ? "danger" : "ok",
      view: "eaie",
      filter: "missing-qr"
    },
    {
      title: "Sites sans équipement",
      count: sitesWithoutEquipment.length,
      detail: "Sites actifs sans parc équipement rattaché.",
      level: sitesWithoutEquipment.length ? "warn" : "ok",
      view: "clients",
      filter: "sites-without-equipment"
    },
    {
      title: "Clients sans site",
      count: clientsWithoutSites.length,
      detail: "Clients actifs à structurer avant exploitation.",
      level: clientsWithoutSites.length ? "warn" : "ok",
      view: "clients",
      filter: "clients-without-sites"
    },
    {
      title: "Rapports incomplets",
      count: reportsToFinish.length,
      detail: "Résumé ou statut à terminer. Les photos et la signature client sont facultatives.",
      level: reportsToFinish.length ? "danger" : "ok",
      view: "reports",
      filter: "to-finish"
    },
    {
      title: "Interventions sans rapport",
      count: planningWithoutReport.length,
      detail: "Missions planifiées non transformées en rapport.",
      level: planningWithoutReport.length ? "danger" : "ok",
      view: "planning",
      filter: "without-report"
    },
    {
      title: "Planning en retard",
      count: overduePlanning.length,
      detail: "Interventions ouvertes dont la date est dépassée.",
      level: overduePlanning.length ? "danger" : "ok",
      view: "planning",
      filter: "late"
    }
  ];
  const openRows = rows.filter((row) => row.count > 0);
  return {
    score: Math.max(0, 100 - openRows.reduce((sum, row) => sum + (row.level === "danger" ? row.count * 3 : row.count), 0)),
    openRows,
    rows
  };
}

function reportMatchesQuickFilterForQuality(report) {
  return ["Brouillon", "Correction demandee"].includes(report.status)
    || !String(report.summary || "").trim();
}

function assetClientName(asset = {}) {
  return String(asset.clientName || asset.linkedClientName || asset.client || "").trim();
}

function assetSiteName(asset = {}) {
  return String(asset.siteAddress || asset.linkedSiteName || asset.siteName || "").trim();
}

function siteHasEquipment(site = {}) {
  return (state.equipmentAssets || []).some((asset) => {
    if (asset.active === false) return false;
    const siteNames = [site.name, site.address, site.siteCode].filter(Boolean).map((value) => String(value).trim());
    const assetSites = [asset.siteId, asset.siteAddress, asset.linkedSiteName, asset.siteName, asset.siteCode].filter(Boolean).map((value) => String(value).trim());
    return asset.siteId === site.id || assetSites.some((value) => siteNames.includes(value));
  });
}

function dataQualityPanel(data) {
  if (!data) return "";
  const rows = data.openRows.slice(0, 6);
  return `
    <section class="panel home-panel data-quality-panel">
      <div class="home-panel-head">
        <div>${inlineIcon("shield")}<strong>Qualité des données</strong></div>
        <span class="data-quality-score">${escapeHtml(data.score)}%</span>
      </div>
      <div class="data-quality-summary">
        <strong>${rows.length ? `${rows.length} point(s) à corriger en priorité` : "Données principales cohérentes"}</strong>
        <span>${rows.length ? "Cliquez sur une ligne pour ouvrir la liste concernée." : "Aucun blocage visible sur les contrôles essentiels."}</span>
      </div>
      <div class="data-quality-grid">
        ${rows.length ? rows.map(dataQualityRow).join("") : data.rows.slice(0, 4).map(dataQualityRow).join("")}
      </div>
    </section>
  `;
}

function dataQualityRow(item) {
  return `
    <button type="button" class="data-quality-row ${escapeHtml(item.level)}" data-action-view="${escapeHtml(item.view)}" data-action-filter="${escapeHtml(item.filter || "")}" data-action-label="${escapeHtml(item.title)}">
      <span class="row-icon ${item.level === "danger" ? "danger" : item.level === "warn" ? "orange" : "green"}">${inlineIcon(item.level === "ok" ? "check" : "alert")}</span>
      <span class="row-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></span>
      <b>${escapeHtml(item.count)}</b>
    </button>
  `;
}

function buildHomePriorities(actions, workflowTasks, latePlanning, reportsToFinish, pendingQuotes, maintenancePlanning, maintenanceAssets) {
  const items = [];
  workflowTasks.slice(0, 4).forEach((task) => items.push({
    level: workflowPriorityClass(task.priority),
    icon: "flag",
    title: task.title,
    meta: task.taskNumber || "Tâche SCR",
    detail: task.dueDate ? `Échéance ${formatDate(task.dueDate)}` : workflowStatusLabel(task.status),
    view: task.actionView || "actions"
  }));
  latePlanning.slice(0, 3).forEach((item) => items.push({
    level: "danger",
    icon: "clock",
    title: `${planningTypeLabel(item.type)} en retard`,
    meta: [item.title, item.clientName].filter(Boolean).join(" · "),
    detail: `Depuis ${Math.max(1, daysBetween(item.plannedDate, new Date().toISOString().slice(0, 10)))} jour(s)`,
    view: "planning",
    filter: "late"
  }));
  reportsToFinish.slice(0, 3).forEach((report) => items.push({
    level: report.status === "Correction demandee" ? "danger" : "warn",
    icon: "report",
    title: "Rapport à terminer",
    meta: [report.reportNumber, report.clientName].filter(Boolean).join(" · "),
    detail: reportStatusLabel(report.status),
    view: "reports",
    filter: "to-finish"
  }));
  pendingQuotes.slice(0, 3).forEach((quote) => items.push({
    level: quote.status === "En attente validation DG" ? "warn" : "ok",
    icon: "quote",
    title: quote.status === "Envoye au client" ? "Devis à relancer" : "Devis à préparer",
    meta: [quote.quoteNumber, quote.client].filter(Boolean).join(" · "),
    detail: quoteStatusLabel(quote.status),
    view: "commercial",
    filter: "pending-quotes"
  }));
  maintenancePlanning.slice(0, 2).forEach((item) => items.push({
    level: "warn",
    icon: "maintenance",
    title: "Maintenance à planifier",
    meta: [item.title, item.clientName].filter(Boolean).join(" · "),
    detail: `Échéance ${formatDate(item.plannedDate)}`,
    view: "planning",
    filter: "maintenance-due"
  }));
  maintenanceAssets.slice(0, 2).forEach((asset) => items.push({
    level: "warn",
    icon: "maintenance",
    title: "Équipement à maintenir",
    meta: [asset.assetCode, asset.equipmentType || asset.equipmentFamily].filter(Boolean).join(" · "),
    detail: `Échéance ${formatDate(asset.nextMaintenance)}`,
    view: "eaie",
    filter: "maintenance-due"
  }));
  if (!items.length) {
    actions.slice(0, 5).forEach((action) => items.push({
      level: action.level,
      icon: "flag",
      title: action.title,
      meta: `${action.count} élément(s)`,
      detail: action.detail,
      view: action.view,
      filter: action.filter || ""
    }));
  }
  return items.slice(0, 6);
}

function buildRecentActivity() {
  const rows = [];
  (state.dossierEvents || []).forEach((event) => rows.push({
    at: event.eventAt || event.createdAt,
    title: event.action,
    detail: event.detail || event.dossierType || "",
    tone: "blue"
  }));
  state.reports.slice(0, 4).forEach((report) => rows.push({
    at: report.createdAt || report.visitDate,
    title: `${report.reportNumber || "Rapport"} ${reportStatusLabel(report.status).toLowerCase()}`,
    detail: [report.clientName, report.siteAddress].filter(Boolean).join(" - "),
    tone: report.status === "Valide" ? "green" : "red"
  }));
  state.equipmentAssets.slice(0, 4).forEach((asset) => rows.push({
    at: asset.updatedAt || asset.createdAt,
    title: `Équipement ${asset.assetCode} mis à jour`,
    detail: [asset.clientName, asset.siteAddress].filter(Boolean).join(" - "),
    tone: "blue"
  }));
  state.quotes.slice(0, 3).forEach((quote) => rows.push({
    at: quote.updatedAt || quote.createdAt,
    title: `Devis ${quote.quoteNumber} ${quoteStatusLabel(quote.status).toLowerCase()}`,
    detail: quote.client || "",
    tone: "orange"
  }));
  return rows
    .filter((item) => item.at)
    .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
}

function buildQuickActions() {
  return [
    { label: "Application terrain", icon: "qr", href: "/terrain/", visible: roleIsTechnician() },
    { label: "Atelier à faire", icon: "equipment", view: "workshop", visible: roleIsTechnician() },
    { label: "Nouvelle intervention", icon: "calendar", view: "planning", visible: canNavigateTo("planning") },
    { label: "Nouveau devis", icon: "quote", view: "commercial", visible: roleCanSeeCommercial() },
    { label: "Scanner QR Code", icon: "qr", view: "scrqr", visible: true },
    { label: "Nouveau rapport", icon: "report", view: "new-report", visible: roleIsTechnician() },
    { label: "Ajouter un équipement", icon: "equipment", view: "eaie", visible: true },
    { label: "Planifier une maintenance", icon: "maintenance", view: "planning", visible: canNavigateTo("planning") }
  ].filter((item) => item.visible);
}

function homeKpiCard(card) {
  if (card.href) {
    return `
      <a class="home-kpi-card ${escapeHtml(card.tone)}" href="${escapeHtml(card.href)}">
        <span class="home-kpi-icon">${inlineIcon(card.icon)}</span>
        <span class="home-kpi-copy"><b>${escapeHtml(card.title)}</b><strong>${escapeHtml(card.value)}</strong><small>${escapeHtml(card.note)}</small></span>
      </a>
    `;
  }
  return `
    <button type="button" class="home-kpi-card ${escapeHtml(card.tone)}" data-action-view="${escapeHtml(card.view)}" data-action-filter="${escapeHtml(card.filter || "")}" data-action-label="${escapeHtml(card.title)}">
      <span class="home-kpi-icon">${inlineIcon(card.icon)}</span>
      <span class="home-kpi-copy"><b>${escapeHtml(card.title)}</b><strong>${escapeHtml(card.value)}</strong><small>${escapeHtml(card.note)}</small></span>
    </button>
  `;
}

function priorityRow(item) {
  return `
    <button type="button" class="priority-row ${escapeHtml(item.level)}" data-action-view="${escapeHtml(item.view)}" data-action-filter="${escapeHtml(item.filter || "")}" data-action-label="${escapeHtml(item.title)}">
      <span class="row-icon">${inlineIcon(item.icon)}</span>
      <span class="row-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.meta || "-")}</small></span>
      <span class="priority-detail">${escapeHtml(item.detail || "")}</span>
      <span class="priority-badge">${escapeHtml(priorityDisplayLabel(item.level))}</span>
    </button>
  `;
}

function upcomingInterventionRow(item) {
  return `
    <button type="button" class="intervention-row" data-action-view="planning" data-action-filter="upcoming" data-action-label="Interventions à venir">
      <span class="date-tile"><b>${escapeHtml(dayNumber(item.plannedDate))}</b><small>${escapeHtml(monthShort(item.plannedDate))}</small></span>
      <span class="row-copy"><strong>${escapeHtml(item.title || planningTypeLabel(item.type))}</strong><small>${escapeHtml([item.clientName, item.siteAddress].filter(Boolean).join(" - ") || "-")}</small></span>
      <span class="intervention-time">${escapeHtml(item.plannedTime || item.hour || "Journée")}</span>
      <span class="muted">${escapeHtml(item.responsible || "-")}</span>
    </button>
  `;
}

function homeMiniPanel(title, icon, rows, view) {
  return `
    <article class="panel home-panel">
      <div class="home-panel-head">
        <div>${inlineIcon(icon)}<strong>${escapeHtml(title)}</strong></div>
        ${canNavigateTo(view) ? `<button type="button" class="link-button" data-action-view="${escapeHtml(view)}">Voir tout</button>` : ""}
      </div>
      <div class="home-list compact">
        ${rows.length ? rows.join("") : `<div class="home-empty">Aucun élément à afficher.</div>`}
      </div>
    </article>
  `;
}

function lateInterventionRow(item) {
  return `
    <button type="button" class="mini-row" data-action-view="planning" data-action-filter="late" data-action-label="Interventions en retard">
      <span class="row-icon danger">${inlineIcon("clock")}</span>
      <span class="row-copy"><strong>${escapeHtml(item.title || planningTypeLabel(item.type))}</strong><small>${escapeHtml(item.clientName || "-")}</small></span>
      <span class="late-days">${Math.max(1, daysBetween(item.plannedDate, new Date().toISOString().slice(0, 10)))} jour(s)</span>
    </button>
  `;
}

function maintenanceDueRow(entry) {
  const item = entry.item;
  const date = entry.type === "asset" ? item.nextMaintenance : item.plannedDate;
  return `
    <button type="button" class="mini-row" data-action-view="${entry.type === "asset" ? "eaie" : "planning"}" data-action-filter="maintenance-due" data-action-label="Échéances maintenance">
      <span class="row-icon purple">${inlineIcon("maintenance")}</span>
      <span class="row-copy"><strong>${escapeHtml(entry.type === "asset" ? item.assetCode : (item.title || planningTypeLabel(item.type)))}</strong><small>${escapeHtml(entry.type === "asset" ? (item.equipmentType || item.equipmentFamily || "-") : (item.clientName || "-"))}</small></span>
      <span class="muted">${escapeHtml(formatDate(date))}</span>
    </button>
  `;
}

function recentActivityRow(item) {
  return `
    <div class="activity-row ${escapeHtml(item.tone)}">
      <span>${escapeHtml(timeOnly(item.at))}</span>
      <div><strong>${escapeHtml(item.title || "-")}</strong><small>${escapeHtml(item.detail || "")}</small></div>
    </div>
  `;
}

function quickActionButton(item) {
  if (item.href) {
    return `
      <a class="quick-action" href="${escapeHtml(item.href)}">
        <span>${inlineIcon(item.icon)}</span>
        <strong>${escapeHtml(item.label)}</strong>
      </a>
    `;
  }
  return `
    <button type="button" class="quick-action" data-action-view="${escapeHtml(item.view)}" data-action-label="${escapeHtml(item.label)}">
      <span>${inlineIcon(item.icon)}</span>
      <strong>${escapeHtml(item.label)}</strong>
    </button>
  `;
}

function openDashboardTarget(view, filter = "", label = "") {
  state.actionContext = filter ? { view, filter, label: String(label || "").trim() || dashboardFilterLabel(view, filter) } : null;
  state.planningQuickFilter = view === "planning" ? filter : "";
  state.reportQuickFilter = view === "reports" ? filter : "";
  state.commercialQuickFilter = view === "commercial" ? filter : "";
  state.equipmentQuickFilter = view === "eaie" ? filter : "";
  state.clientsSitesQuickFilter = view === "clients" ? filter : "";
  if (view === "reports" && filter) {
    state.reportSearch = "";
    state.reportStatusFilter = "all";
    state.reportTypeFilter = "all";
  }
  if (view === "eaie" && filter) {
    state.equipmentSearch = "";
    state.equipmentClientFilter = "";
    state.equipmentSiteFilter = "";
    state.equipmentZoneFilter = "";
    state.equipmentFamilyFilter = "";
    state.equipmentStatusFilter = "";
  }
  if (view === "commercial" && filter) {
    state.commercialEditId = "";
  }
  if (view === "clients" && filter) {
    state.clientEditId = "";
    state.siteEditId = "";
    state.clientsSearch = "";
    state.sitesSearch = "";
    state.clientsStatusFilter = "active";
    state.sitesStatusFilter = "active";
    state.clientsSitesTab = filter === "sites-without-equipment" ? "sites" : "clients";
  }
  if (view === "commercial" && filter === "pending-quotes") state.accountingTab = "devis";
  if (view === "accounting") {
    if (filter === "overdue-invoices") state.accountingTab = "impayes";
    if (filter === "pending-quotes") state.accountingTab = "devis";
  }
  state.view = view;
  renderShell();
  if (filter) showToast(`Filtre appliqué : ${state.actionContext?.label || dashboardFilterLabel(view, filter)}`, "info");
}

function clearActionContext(view = state.view) {
  state.actionContext = null;
  if (view === "planning") state.planningQuickFilter = "";
  if (view === "reports") state.reportQuickFilter = "";
  if (view === "commercial") state.commercialQuickFilter = "";
  if (view === "eaie") state.equipmentQuickFilter = "";
  if (view === "clients") state.clientsSitesQuickFilter = "";
  if (view === "accounting") state.accountingStatusFilter = "all";
  renderShell();
  showToast("Filtre retiré. Toutes les données visibles sont affichées.", "ok");
}

function dashboardFilterLabel(view, filter) {
  const labels = {
    planning: {
      open: "Interventions ouvertes",
      late: "Interventions en retard",
      upcoming: "Interventions à venir",
      "without-report": "Interventions sans rapport",
      "maintenance-due": "Échéances maintenance"
    },
    reports: {
      "to-finish": "Rapports à terminer",
      "missing-signature": "Validation client non recueillie",
      "missing-photos": "Sans photo (facultatif)",
      submitted: "Rapports soumis à valider",
      correction: "Corrections demandées"
    },
    commercial: {
      "pending-quotes": "Devis à suivre"
    },
    accounting: {
      "overdue-invoices": "Factures en retard",
      "pending-quotes": "Devis à suivre"
    },
    eaie: {
      "maintenance-due": "Équipements avec maintenance proche",
      "missing-client-site": "Équipements sans client ou site",
      "missing-location": "Équipements sans localisation",
      "missing-maintenance": "Équipements sans prochaine maintenance",
      "missing-qr": "Équipements sans QR ou identifiant"
    },
    clients: {
      "sites-without-equipment": "Sites sans équipement",
      "clients-without-sites": "Clients sans site"
    }
  };
  return labels[view]?.[filter] || "Vue filtrée";
}

function actionFilterBanner(view, total, visible) {
  if (!state.actionContext || state.actionContext.view !== view) return "";
  return `
    <section class="action-filter-banner">
      <div>
        <strong>${escapeHtml(state.actionContext.label || dashboardFilterLabel(view, state.actionContext.filter))}</strong>
        <span>${escapeHtml(visible)} élément(s) affiché(s) sur ${escapeHtml(total)}.</span>
      </div>
      <button type="button" class="secondary" data-clear-action-filter>Afficher tout</button>
    </section>
  `;
}

function bindActionFilterClear() {
  document.querySelector("[data-clear-action-filter]")?.addEventListener("click", () => clearActionContext(state.view));
}

function canNavigateTo(view) {
  if (view === "planning") return roleCanSeeCommercial() || roleIsTechnician();
  if (view === "workshop") return roleCanUseWorkshop();
  if (view === "commercial") return roleCanSeeCommercial();
  if (view === "accounting") return roleCanSeeAccounting();
  if (view === "personnel") return roleCanAdminUsers();
  if (view === "users") return roleCanAdminUsers();
  return true;
}

function priorityDisplayLabel(level) {
  return ({ danger: "Urgent", warn: "Haute", ok: "Moyenne" })[level] || "Moyenne";
}

function dayNumber(value) {
  if (!value) return "--";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? "--" : String(date.getDate()).padStart(2, "0");
}

function monthShort(value) {
  if (!value) return "";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "");
}

function timeOnly(value) {
  if (!value) return "--:--";
  const date = new Date(value);
  if (!Number.isNaN(date.getTime())) {
    return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }
  return String(value).slice(11, 16) || "--:--";
}

function formatLongDate(value) {
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(value || "");
  return date.toLocaleDateString("fr-FR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
}

function actionCenterV1Panels() {
  const planningWithoutReports = planningItemsWithoutReports(state.planningItems).slice(0, 8);
  const reportsToFinish = state.reports
    .filter((report) => ["Brouillon", "Correction demandee"].includes(report.status))
    .slice(0, 8);
  const submitted = state.reports
    .filter((report) => reportAwaitingValidation(report))
    .slice(0, 8);
  if (!planningWithoutReports.length && !reportsToFinish.length && !submitted.length) return "";
  return `
    <section class="dashboard-grid">
      ${tablePanel("Interventions sans rapport", planningWithoutReports.map((item) => [
        item.plannedDate || "-",
        planningTypeLabel(item.type),
        item.clientName || "-",
        item.siteAddress || "-"
      ]), ["Date", "Type", "Client", "Site"])}
      ${tablePanel("Rapports a terminer", reportsToFinish.map((report) => [
        report.visitDate || "-",
        report.reportNumber || "-",
        report.clientName || "-",
        reportStatusLabel(report.status)
      ]), ["Date", "No", "Client", "Statut"])}
      ${roleCanManageDirectionScope() ? tablePanel("Rapports soumis", submitted.map((report) => [
        report.visitDate || "-",
        report.reportNumber || "-",
        report.clientName || "-",
        `${reportQualityIssues(report).length} point(s)`
      ]), ["Date", "No", "Client", "Qualite"]) : ""}
    </section>
  `;
}

function visibleWorkflowTasks() {
  return (state.workflowTasks || []).filter((task) => task.status !== "cloturee");
}

function workflowTaskPanel(tasks) {
  if (!tasks.length) return "";
  return `
    <section class="panel stack">
      <div class="toolbar dashboard-toolbar">
        <div>
          <strong>Taches generees automatiquement</strong>
          <div class="muted">Moteur de regles SCR: rapports, devis, atelier et planning connectes.</div>
        </div>
      </div>
      <div class="action-center-list">
        ${tasks.slice(0, 10).map((task) => `
          <article class="action-card ${workflowPriorityClass(task.priority)}">
            <div>
              <strong>${escapeHtml(task.taskNumber)}</strong>
              <span>${escapeHtml(task.title)}</span>
              <p>${escapeHtml(task.detail || "-")}</p>
              <small>${escapeHtml(workflowStatusLabel(task.status))}${task.dueDate ? ` · ${escapeHtml(task.dueDate)}` : ""}</small>
            </div>
            <div class="row-actions">
              <button type="button" class="secondary" data-action-view="${escapeHtml(task.actionView || "actions")}">Ouvrir</button>
              <button type="button" data-workflow-close="${escapeHtml(task.id)}">Cloturer</button>
            </div>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function reportValidationPanel() {
  const submitted = state.reports.filter((report) => reportAwaitingValidation(report));
  const corrections = state.reports.filter((report) => report.status === "Correction demandee");
  if (!submitted.length && !corrections.length) return "";
  return `
    <section class="panel stack">
      <div class="toolbar dashboard-toolbar">
        <div>
          <strong>Rapports terrain à valider</strong>
          <div class="muted">Contrôle Direction avant archivage et diffusion client.</div>
        </div>
        <span class="badge">${submitted.length} soumis</span>
      </div>
      <div class="validation-list">
        ${submitted.map(reportValidationCard).join("")}
        ${corrections.length ? `<div class="muted">${corrections.length} rapport(s) en correction chez les techniciens.</div>` : ""}
      </div>
    </section>
  `;
}

function reportValidationCard(report) {
  const issues = reportQualityIssues(report);
  return `
    <article class="validation-card">
      <div>
        <strong>${escapeHtml(report.reportNumber || "Rapport sans numéro")}</strong>
        <div class="muted">${escapeHtml(report.clientName)} · ${escapeHtml(report.siteAddress)} · ${escapeHtml(formatDate(report.visitDate))}</div>
        <div class="quality-list">
          ${issues.length ? issues.map((issue) => `<span class="quality-chip warn">${escapeHtml(issue)}</span>`).join("") : `<span class="quality-chip ok">Dossier complet pour validation V1</span>`}
        </div>
      </div>
      <div class="row-actions">
        <button type="button" class="secondary" data-print-report="${escapeHtml(report.id)}">Aperçu PDF</button>
        ${reportStatusActions(report).map((action) => `<button type="button" class="${escapeHtml(action.className)}" data-report-status="${escapeHtml(action.status)}" data-report-id="${escapeHtml(report.id)}">${escapeHtml(action.label)}</button>`).join("")}
      </div>
    </article>
  `;
}

function reportQualityIssues(report) {
  const issues = [];
  const equipmentCount = reportEquipmentCount(report);
  const anomalyCount = reportAnomalyCount(report);
  if (!report.arrivalTime || !report.departureTime) issues.push("Heures incomplètes");
  if (!report.gpsLatitude || !report.gpsLongitude) issues.push("GPS non renseigné");
  if (!equipmentCount && !String(report.anomalies || "").trim() && !anomalyCount) issues.push("Aucun équipement/anomalie structuré");
  if (report.interventionStatus && report.interventionStatus !== "terminee") issues.push("Intervention non terminée");
  return issues;
}

function homeSubtitle() {
  if (roleIsTechnician()) return "Aujourd'hui: interventions, rapports a terminer, signatures et equipements atelier affectes.";
  if (userBaseRole(state.user?.role) === "sales") return "Aujourd'hui: clients a rappeler, devis a envoyer, opportunites et actions issues du terrain.";
  return "Aujourd'hui: rapports a valider, devis a signer, factures impayees, planning et atelier.";
}

function firstName(name = "") {
  return String(name || "").trim().split(/\s+/)[0] || "SCR";
}

function workflowPriorityClass(priority) {
  return priority === "haute" || priority === "critique" ? "danger" : priority === "moyenne" ? "warn" : "ok";
}

function workflowStatusLabel(status) {
  return ({ ouverte: "Ouverte", en_cours: "En cours", cloturee: "Cloturee" })[status] || status || "-";
}

async function closeWorkflowTask(id) {
  await api(`/api/workflow-tasks/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "cloturee" })
  });
  state.workflowTasks = (await api("/api/workflow-tasks")).tasks;
  renderActionCenter();
}

function buildActionItems() {
  if (roleIsTechnician()) return buildTechnicianActionItems();
  const today = new Date().toISOString().slice(0, 10);
  const planningWithoutReports = planningItemsWithoutReports(state.planningItems);
  const draftReports = state.reports.filter((report) => report.status === "Brouillon");
  const submittedReports = state.reports.filter((report) => reportAwaitingValidation(report));
  const correctionReports = state.reports.filter((report) => report.status === "Correction demandee");
  const reportsToReview = state.reports.filter((report) => {
    const hasQuoteNeed = reportAnomalyCount(report) > 0 || (report.anomalyItems || []).some((item) => item.quoteRequired || item.status !== "cloturee");
    return hasQuoteNeed || report.interventionStatus !== "terminee";
  });
  const quotesToPrepare = state.opportunities.filter((item) => ["A chiffrer", "Devis a preparer"].includes(item.status));
  const quotesWaiting = state.quotes.filter((quote) => quote.status === "En attente validation DG");
  const followups = state.opportunities.filter((item) => item.nextFollowUp && item.nextFollowUp <= today && !["Accepte", "Cloture", "Refuse"].includes(item.status));
  const interventionsToPlan = state.planningItems.filter((item) => ["planifie", "en_cours", "reporte"].includes(item.status)).filter((item) => item.plannedDate >= today).slice(0, 50);
  const latePlanning = state.planningItems.filter((item) => !["realise", "annule"].includes(item.status) && item.plannedDate < today);
  const overdueInvoices = state.invoices.filter((invoice) => invoice.balance > 0 && (invoice.status === "En retard" || (invoice.dueDate && invoice.dueDate < today)));
  const maintenanceSoon = state.planningItems.filter((item) => item.type === "maintenance" && item.plannedDate >= today && daysBetween(today, item.plannedDate) <= 30);
  const workshopCommercial = state.workshopItems.filter((item) => (item.quoteRequired || item.invoiceRequired) && !item.opportunityCreated);
  return [
    { level: planningWithoutReports.length ? "danger" : "ok", count: planningWithoutReports.length, title: "Interventions sans rapport", detail: "Missions planifiees qui n'ont pas encore de rapport terrain lie.", view: "planning", filter: "without-report" },
    { level: submittedReports.length ? "danger" : "ok", count: submittedReports.length, title: "Rapports soumis a valider", detail: "Validation Direction requise avant cloture et archivage.", view: "reports", filter: "submitted" },
    { level: draftReports.length ? "warn" : "ok", count: draftReports.length, title: "Rapports brouillons", detail: "Rapports terrain commences mais pas encore soumis.", view: "reports", filter: "to-finish" },
    { level: correctionReports.length ? "warn" : "ok", count: correctionReports.length, title: "Corrections demandees", detail: "Rapports retournes aux techniciens pour correction.", view: "reports", filter: "correction" },
    { level: reportsToReview.length ? "danger" : "ok", count: reportsToReview.length, title: "Rapports terrain a analyser", detail: "Anomalies, devis requis ou interventions non terminees.", view: "reports", filter: "to-finish" },
    { level: quotesToPrepare.length ? "warn" : "ok", count: quotesToPrepare.length, title: "Devis a preparer", detail: "Opportunites issues du terrain ou du suivi commercial.", view: "commercial", filter: "pending-quotes" },
    { level: quotesWaiting.length ? "warn" : "ok", count: quotesWaiting.length, title: "Devis en attente DG", detail: "Validation requise avant envoi client.", view: "commercial", filter: "pending-quotes" },
    { level: followups.length ? "warn" : "ok", count: followups.length, title: "Clients a relancer", detail: "Relances commerciales arrivees a echeance.", view: "commercial" },
    { level: latePlanning.length ? "danger" : interventionsToPlan.length ? "warn" : "ok", count: latePlanning.length || interventionsToPlan.length, title: latePlanning.length ? "Interventions en retard" : "Interventions a planifier", detail: "Planning technique et visites a suivre.", view: "planning", filter: latePlanning.length ? "late" : "upcoming" },
    { level: overdueInvoices.length ? "danger" : "ok", count: overdueInvoices.length, title: "Factures en retard", detail: "Soldes clients a encaisser ou relancer.", view: "accounting", filter: "overdue-invoices" },
    { level: maintenanceSoon.length ? "warn" : "ok", count: maintenanceSoon.length, title: "Maintenances dans 30 jours", detail: "Contrats et visites preventives a anticiper.", view: "planning", filter: "maintenance-due" },
    { level: workshopCommercial.length ? "warn" : "ok", count: workshopCommercial.length, title: "Atelier: devis ou facture", detail: "Equipements valides a transformer en opportunite, devis ou facture.", view: "workshop" }
  ].filter((item) => item.count > 0 || item.level !== "ok");
}

function buildTechnicianActionItems() {
  const today = new Date().toISOString().slice(0, 10);
  const assignedPlanningWithoutReports = planningItemsWithoutReports(state.planningItems);
  const draftReports = state.reports.filter((report) => report.status === "Brouillon");
  const correctionReports = state.reports.filter((report) => report.status === "Correction demandee");
  const submittedReports = state.reports.filter((report) => reportAwaitingValidation(report));
  const todaysReports = state.reports.filter((report) => report.visitDate === today);
  const missingSignatures = state.reports.filter((report) => !report.signature);
  const incompleteReports = state.reports.filter((report) => !report.summary);
  const partialReports = state.reports.filter((report) => report.interventionStatus && report.interventionStatus !== "terminee");
  const assignedWorkshop = technicianWorkshopOpenItems();
  const lateWorkshop = assignedWorkshop.filter(isWorkshopLate);
  return [
    { level: assignedPlanningWithoutReports.length ? "danger" : "ok", count: assignedPlanningWithoutReports.length, title: "Interventions sans rapport", detail: "Missions affectees qui doivent encore etre transformees en rapport.", view: "planning", filter: "without-report" },
    { level: correctionReports.length ? "danger" : "ok", count: correctionReports.length, title: "Corrections a traiter", detail: "Rapports retournes par la Direction.", view: "reports", filter: "correction" },
    { level: draftReports.length ? "warn" : "ok", count: draftReports.length, title: "Brouillons a soumettre", detail: "Rapports a finaliser puis envoyer en validation.", view: "reports", filter: "to-finish" },
    { level: submittedReports.length ? "ok" : "ok", count: submittedReports.length, title: "Rapports en validation", detail: "Rapports deja envoyes a la Direction.", view: "reports", filter: "submitted" },
    { level: lateWorkshop.length ? "danger" : "ok", count: lateWorkshop.length, title: "Atelier en retard", detail: "Equipements recus depuis plus de 2 jours et pas encore termines.", view: "workshop" },
    { level: assignedWorkshop.length ? "warn" : "ok", count: assignedWorkshop.length, title: "Atelier a faire", detail: "Diagnostic, recharge, reparation, essais ou controle qualite.", view: "workshop" },
    { level: todaysReports.length ? "warn" : "ok", count: todaysReports.length, title: "Interventions du jour", detail: "Rapports terrain crees ou a finaliser aujourd'hui.", view: "reports" },
    { level: incompleteReports.length ? "danger" : "ok", count: incompleteReports.length, title: "Rapports a completer", detail: "Resume du rapport encore manquant.", view: "reports", filter: "to-finish" },
    { level: missingSignatures.length ? "warn" : "ok", count: missingSignatures.length, title: "Validation client non recueillie", detail: "Non bloquant: le rapport SCR peut etre cloture et transmis.", view: "reports", filter: "missing-signature" },
    { level: partialReports.length ? "danger" : "ok", count: partialReports.length, title: "Interventions non terminees", detail: "Interventions partielles, impossibles ou acces refuse.", view: "reports", filter: "to-finish" },
    { level: "ok", count: 1, title: "Nouveau rapport terrain", detail: "Demarrer une maintenance, livraison, visite chantier, depannage ou formation.", view: "new-report" }
  ].filter((item) => item.count > 0 || item.title === "Nouveau rapport terrain");
}

function planningItemsWithoutReports(items = []) {
  return items.filter((item) => {
    if (["realise", "annule"].includes(item.status)) return false;
    if (item.sourceReportId && !String(item.sourceReportId).startsWith("quote:")) return false;
    return !state.reports.some((report) => report.sourcePlanningId === item.id);
  });
}

function technicianHomePanels() {
  const openWorkshop = technicianWorkshopOpenItems();
  const lateWorkshop = openWorkshop.filter(isWorkshopLate);
  return `
    <section class="dashboard-grid">
      ${tablePanel("Atelier a faire", openWorkshop.slice(0, 8).map((item) => [
        item.workOrderNumber || "-",
        item.equipmentType || "-",
        workshopStatusLabel(item.status),
        workshopAgeLabel(item.receivedDate)
      ]), ["Ordre", "Equipement", "Statut", "Anciennete"])}
      ${tablePanel("Atelier en retard", lateWorkshop.slice(0, 8).map((item) => [
        item.workOrderNumber || "-",
        item.equipmentType || "-",
        workshopStatusLabel(item.status),
        workshopAgeLabel(item.receivedDate)
      ]), ["Ordre", "Equipement", "Statut", "Anciennete"])}
      ${tablePanel("Rapports recents", state.reports.slice(0, 8).map((report) => [report.visitDate, report.clientName, report.signature ? "Signe" : "Signature manquante"]), ["Date", "Client", "Etat"])}
      ${tablePanel("A completer", state.reports.filter((report) => !report.summary).slice(0, 8).map((report) => [report.visitDate, report.clientName, "Resume"]), ["Date", "Client", "Manquant"])}
    </section>
  `;
}

function technicianWorkshopOpenItems() {
  const orderItems = (state.workshopOrderItems || []).map((item) => {
    const order = (state.workshopOrders || []).find((entry) => entry.id === item.orderId);
    return {
      ...item,
      workOrderNumber: order?.orderNumber || item.workOrderNumber || "-",
      receivedDate: order?.receivedDate || String(item.createdAt || "").slice(0, 10)
    };
  });
  const legacyOnly = (state.workshopItems || []).filter((item) => {
    const code = item.equipmentId || item.qrCode;
    return !orderItems.some((entry) => entry.legacyWorkshopItemId === item.id || (code && entry.equipmentCode === code));
  });
  return [...orderItems, ...legacyOnly].filter((item) => !["pret_livraison", "restitue", "hors_service"].includes(item.status));
}

function isWorkshopLate(item) {
  if (!item.receivedDate) return false;
  return daysBetween(item.receivedDate, new Date().toISOString().slice(0, 10)) > 2;
}

function workshopAgeLabel(receivedDate) {
  if (!receivedDate) return "-";
  const days = daysBetween(receivedDate, new Date().toISOString().slice(0, 10));
  if (days <= 0) return "Aujourd'hui";
  if (days === 1) return "1 jour";
  return `${days} jours`;
}

function actionCard(item) {
  return `
    <article class="action-card ${escapeHtml(item.level)}">
      <div>
        <strong>${escapeHtml(item.count)}</strong>
        <span>${escapeHtml(item.title)}</span>
        <p>${escapeHtml(item.detail)}</p>
      </div>
      <button type="button" class="secondary" data-action-view="${escapeHtml(item.view)}">Ouvrir</button>
    </article>
  `;
}

function todayActionCount() {
  const today = new Date().toISOString().slice(0, 10);
  if (roleIsTechnician()) {
    return state.reports.filter((report) => report.visitDate === today).length
      + state.planningItems.filter((item) => item.plannedDate === today && !["realise", "annule"].includes(item.status)).length;
  }
  return state.planningItems.filter((item) => item.plannedDate === today && item.status !== "annule").length
    + state.opportunities.filter((item) => item.nextFollowUp === today).length;
}

function renderDashboard() {
  if (!roleCanSeeCommercial()) {
    document.querySelector("#view").innerHTML = `<div class="locked">Acces reserve au pilotage SCR.</div>`;
    return;
  }
  const filters = currentDashboardFilters();
  const data = buildDashboardData(filters);
  const tabs = Object.entries(SMI_TABS).map(([id, label]) => `<button type="button" class="${state.dashboardTab === id ? "active" : ""}" data-smi-tab="${id}">${label}</button>`).join("");
  document.querySelector("#view").innerHTML = `
    <section class="panel stack dashboard-shell" id="dashboardExport">
      <div class="toolbar dashboard-toolbar">
        <div>
          <strong>Tableau de bord</strong>
          <div class="muted">Pilotage de l'entreprise alimente par les rapports terrain, devis, factures et opportunites.</div>
        </div>
        <div class="row-actions">
          <button type="button" class="secondary" id="exportDashboardCsv">Export Excel</button>
          <button type="button" id="printDashboard">Export PDF</button>
        </div>
      </div>
      <form class="dashboard-filters" id="dashboardFilters">
        <label>Periode
          <select name="period">
            ${["30", "90", "180", "365", "all"].map((value) => `<option value="${value}" ${filters.period === value ? "selected" : ""}>${value === "all" ? "Toutes les donnees" : `${value} jours`}</option>`).join("")}
          </select>
        </label>
        <label>Client
          <select name="client">
            <option value="">Tous</option>
            ${uniqueValues(state.reports.map((report) => report.clientName)).map((value) => `<option value="${escapeHtml(value)}" ${filters.client === value ? "selected" : ""}>${escapeHtml(value)}</option>`).join("")}
          </select>
        </label>
        <label>Site
          <select name="site">
            <option value="">Tous</option>
            ${uniqueValues(state.reports.map((report) => report.siteAddress)).map((value) => `<option value="${escapeHtml(value)}" ${filters.site === value ? "selected" : ""}>${escapeHtml(value)}</option>`).join("")}
          </select>
        </label>
        <label>Technicien
          <select name="technician">
            <option value="">Tous</option>
            ${uniqueValues(state.reports.map((report) => report.technicianName || report.technicianId)).map((value) => `<option value="${escapeHtml(value)}" ${filters.technician === value ? "selected" : ""}>${escapeHtml(value)}</option>`).join("")}
          </select>
        </label>
      </form>
      <div class="smi-tabs">${tabs}</div>
      ${dashboardTabHtml(state.dashboardTab, data)}
    </section>
  `;
  document.querySelector("#dashboardFilters").addEventListener("change", () => renderDashboard());
  document.querySelectorAll("[data-smi-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      state.dashboardTab = button.dataset.smiTab;
      renderDashboard();
    });
  });
  document.querySelector("#printDashboard").addEventListener("click", () => window.print());
  document.querySelector("#exportDashboardCsv").addEventListener("click", () => exportDashboardCsv(data));
  renderDashboardCharts(data);
  bindDashboardChartControls();
}

function currentDashboardFilters() {
  const form = document.querySelector("#dashboardFilters");
  if (!form) return { period: "365", client: "", site: "", technician: "" };
  return Object.fromEntries(new FormData(form));
}

async function loadDashboardChartsBundle() {
  if (window.SCRDashboardCharts?.renderDashboardCharts) return;
  if (!dashboardChartsLoadPromise) {
    dashboardChartsLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/dashboard-charts.js?v=20260729-performance-3";
      script.defer = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Le module de graphiques interactifs n'a pas pu être chargé."));
      document.head.appendChild(script);
    });
  }
  await dashboardChartsLoadPromise;
}

async function renderDashboardCharts(data) {
  const host = document.querySelector("#dashboardChartsRoot");
  if (!host || state.dashboardTab !== "direction") return;
  const payload = buildDashboardChartsPayload(data);
  try {
    if (!window.SCRDashboardCharts?.renderDashboardCharts) {
      host.innerHTML = `<div class="chart-empty-state">Chargement des graphiques...</div>`;
      await loadDashboardChartsBundle();
    }
    window.SCRDashboardCharts.renderDashboardCharts(host, payload);
  } catch (error) {
    host.innerHTML = `<div class="chart-empty-state error">${escapeHtml(error.message || "Erreur de chargement des graphiques.")}</div>`;
  }
}

function bindDashboardChartControls() {
  const host = document.querySelector("#dashboardChartsRoot");
  if (!host) return;
  host.addEventListener("change", (event) => {
    const type = event.target?.dataset?.chartFilter;
    if (type === "equipment") {
      state.dashboardEquipmentFilter = event.target.value;
      renderDashboard();
    }
    if (type === "month") {
      state.dashboardMonthFilter = event.target.value;
      renderDashboard();
    }
  });
}

function buildDashboardChartsPayload(data) {
  const equipmentOptions = dashboardEquipmentFilterOptions();
  if (!equipmentOptions.some((option) => option.value === state.dashboardEquipmentFilter)) state.dashboardEquipmentFilter = "all";
  const monthOptions = dashboardMonthOptions();
  if (!state.dashboardMonthFilter || !monthOptions.some((option) => option.value === state.dashboardMonthFilter)) {
    state.dashboardMonthFilter = monthOptions[0]?.value || new Date().toISOString().slice(0, 7);
  }
  const selectedEquipmentOption = equipmentOptions.find((option) => option.value === state.dashboardEquipmentFilter) || equipmentOptions[0];
  const selectedMonthOption = monthOptions.find((option) => option.value === state.dashboardMonthFilter) || monthOptions[0];
  return {
    equipmentFilter: state.dashboardEquipmentFilter,
    equipmentFilterLabel: selectedEquipmentOption?.label || "Tous les sites",
    equipmentFilterOptions: equipmentOptions,
    equipmentDistribution: dashboardEquipmentDistribution(),
    monthFilter: state.dashboardMonthFilter,
    monthOptions,
    interventionMonthLabel: selectedMonthOption?.label || "",
    interventionSeries: dashboardInterventionSeries(state.dashboardMonthFilter),
    fallbackData: data ? false : true
  };
}

function dashboardEquipmentFilterOptions() {
  const options = [{ value: "all", label: "Tous les sites" }];
  const assetClients = new Set((state.equipmentAssets || []).map((asset) => asset.clientId || asset.clientName).filter(Boolean));
  state.clients
    .filter((client) => client.active !== false && (assetClients.has(client.id) || assetClients.has(client.name)))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")))
    .forEach((client) => options.push({ value: `client:${client.id || client.name}`, label: `Client - ${client.name}` }));
  const assetSites = new Set((state.equipmentAssets || []).map((asset) => asset.siteId || asset.siteAddress || asset.linkedSiteName).filter(Boolean));
  state.sites
    .filter((site) => site.active !== false && (assetSites.has(site.id) || assetSites.has(site.name) || assetSites.has(site.address)))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")))
    .forEach((site) => options.push({ value: `site:${site.id || site.name}`, label: `Site - ${site.name}` }));
  return options;
}

function dashboardFilteredEquipment() {
  const filter = state.dashboardEquipmentFilter || "all";
  const assets = (state.equipmentAssets || []).filter((asset) => asset.active !== false);
  if (filter === "all") return assets;
  const [scope, value] = filter.split(":");
  if (scope === "client") {
    const client = state.clients.find((item) => item.id === value || item.name === value);
    return assets.filter((asset) => asset.clientId === value || asset.clientName === value || (client && asset.clientName === client.name));
  }
  if (scope === "site") {
    const site = state.sites.find((item) => item.id === value || item.name === value);
    return assets.filter((asset) => asset.siteId === value || asset.siteAddress === value || (site && [site.name, site.address].includes(asset.siteAddress)));
  }
  return assets;
}

function dashboardEquipmentDistribution() {
  const categories = [
    ["Extincteurs", (value) => /extinct/i.test(value)],
    ["RIA", (value) => /\bria\b|robinet/i.test(value)],
    ["Détecteurs", (value) => /detect|détect|ssi|fumee|fumée/i.test(value)],
    ["Alarmes", (value) => /alarme|sirene|sirène|declencheur|déclencheur/i.test(value)],
    ["Autres équipements", () => true]
  ];
  const counts = new Map(categories.map(([label]) => [label, 0]));
  dashboardFilteredEquipment().forEach((asset) => {
    const text = [asset.equipmentFamily, asset.equipmentType, asset.type, asset.designation].filter(Boolean).join(" ");
    const category = categories.find(([, matcher]) => matcher(text))?.[0] || "Autres équipements";
    counts.set(category, (counts.get(category) || 0) + 1);
  });
  return [...counts.entries()].map(([name, value]) => ({ name, value })).filter((item) => item.value > 0);
}

function dashboardMonthOptions() {
  const months = new Set([new Date().toISOString().slice(0, 7)]);
  (state.planningItems || []).forEach((item) => {
    if (item.plannedDate) months.add(String(item.plannedDate).slice(0, 7));
  });
  return [...months].sort((a, b) => b.localeCompare(a)).slice(0, 12).map((value) => ({ value, label: formatMonthLabel(value) }));
}

function dashboardInterventionSeries(month) {
  const rows = [
    { label: "S1", value: 0 },
    { label: "S2", value: 0 },
    { label: "S3", value: 0 },
    { label: "S4", value: 0 },
    { label: "S5", value: 0 }
  ];
  (state.planningItems || [])
    .filter((item) => item.plannedDate && String(item.plannedDate).slice(0, 7) === month && item.status !== "annule")
    .forEach((item) => {
      const day = Number(String(item.plannedDate).slice(8, 10)) || 1;
      const index = Math.min(4, Math.max(0, Math.ceil(day / 7) - 1));
      rows[index].value += 1;
    });
  return rows;
}

function formatMonthLabel(value) {
  const [year, month] = String(value || "").split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : value;
}

function dashboardTabHtml(tab, data) {
  const sections = {
    direction: directionDashboardHtml(data),
    qualite: qualityDashboardHtml(data),
    hse: hseDashboardHtml(data),
    technique: technicalDashboardHtml(data),
    commercial: commercialDashboardHtml(data),
    stocks: stockDashboardHtml(data)
  };
  return sections[tab] || sections.direction;
}

function directionDashboardHtml(data) {
  return `
    <section class="dashboard-kpis">
      ${kpiCard("Jours sans accident", data.daysWithoutAccident, "ok")}
      ${kpiCard("Clients actifs", data.activeClients, "")}
      ${kpiCard("Sites clients", data.activeSites, "")}
      ${kpiCard("Interventions du mois", data.monthReports.length, "")}
      ${kpiCard("Audits realises", data.auditCount, "")}
      ${kpiCard("Inspections realisees", data.inspectionCount, "")}
      ${kpiCard("Echeances en retard", data.latePlanningCount, data.latePlanningCount ? "bad" : "ok")}
      ${kpiCard("Conformite EPI", `${data.epiCompliance}%`, data.epiCompliance >= 90 ? "ok" : "warn")}
      ${kpiCard("Impacts significatifs", data.environmentSignificant, data.environmentSignificant ? "warn" : "ok")}
      ${kpiCard("Actions ouvertes", data.openCorrectiveActions, data.openCorrectiveActions ? "warn" : "ok")}
      ${kpiCard("Actions cloturees", data.closedCorrectiveActions, "ok")}
    </section>
    <div id="dashboardChartsRoot" class="dashboard-recharts-host" data-state="loading"></div>
    <section class="dashboard-grid">
      ${chartPanel("Interventions par mois", data.monthlyReports)}
      ${chartPanel("Non-conformites", data.monthlyNonConformities)}
      ${tablePanel("Prochaines echeances", data.planningRows, ["Date", "Type", "Titre", "Statut"])}
      ${riskPanel(data)}
      ${alertsPanel(data.alerts)}
    </section>
  `;
}

function qualityDashboardHtml(data) {
  return `
    <section class="dashboard-kpis">
      ${kpiCard("Non-conformites", data.nonConformities, data.nonConformities ? "warn" : "ok")}
      ${kpiCard("Audits realises", data.auditCount, "")}
      ${kpiCard("Actions correctives ouvertes", data.openCorrectiveActions, data.openCorrectiveActions ? "warn" : "ok")}
      ${kpiCard("Actions correctives cloturees", data.closedCorrectiveActions, "ok")}
    </section>
    <section class="dashboard-grid">
      ${chartPanel("Audits", data.monthlyAudits)}
      ${chartPanel("Actions correctives", data.monthlyCorrectiveActions)}
      ${tablePanel("Actions correctives", data.correctiveRows, ["Client", "Equipement / zone", "Statut", "Echeance"])}
      ${tablePanel("Clients avec non-conformites", data.clientRiskRows, ["Client", "Non-conformites", "Rapports"])}
      ${alertsPanel(data.alerts.filter((alert) => ["danger", "warn"].includes(alert.level)))}
    </section>
  `;
}

function hseDashboardHtml(data) {
  return `
    <section class="dashboard-kpis">
      ${kpiCard("Jours sans accident", data.daysWithoutAccident, "ok")}
      ${kpiCard("Quasi-accidents", data.nearMisses, data.nearMisses ? "warn" : "ok")}
      ${kpiCard("Formations HSE", data.trainingCount, "")}
      ${kpiCard("Utilisation EPI", `${data.epiCompliance}%`, data.epiCompliance >= 90 ? "ok" : "warn")}
    </section>
    <section class="dashboard-grid">
      ${chartPanel("Accidents par mois", data.monthlyAccidents)}
      ${chartPanel("Quasi-accidents", data.monthlyNearMisses)}
      ${chartPanel("Formations", data.monthlyTrainings)}
      ${alertsPanel(data.hseAlerts)}
    </section>
  `;
}

function technicalDashboardHtml(data) {
  return `
    <section class="dashboard-kpis">
      ${kpiCard("Interventions aujourd'hui", data.todayPlanningCount, "")}
      ${kpiCard("Maintenances prevues", data.upcomingMaintenances, "")}
      ${kpiCard("Maintenances en retard", data.lateMaintenances, data.lateMaintenances ? "bad" : "ok")}
      ${kpiCard("Extincteurs inspectes", data.typeCounts.extincteurs || 0, "")}
      ${kpiCard("RIA inspectes", data.typeCounts.ria || 0, "")}
      ${kpiCard("SSI testes", data.typeCounts.alarme || 0, "")}
      ${kpiCard("Hydrants controles", data.typeCounts.hydrants || 0, "")}
      ${kpiCard("Formations incendie", data.typeCounts.formation || 0, "")}
      ${kpiCard("Temps moyen", data.averageDurationLabel, "")}
      ${kpiCard("Rapports generes", data.reports.length, "")}
      ${kpiCard("NC clients", data.nonConformities, data.nonConformities ? "warn" : "ok")}
      ${kpiCard("Inspections planifiees", data.plannedInspections, "")}
    </section>
    <section class="dashboard-grid">
      ${chartPanel("Inspections", data.monthlyInspections)}
      ${typeDistributionPanel(data)}
      ${tablePanel("Sites les plus controles", data.siteRows, ["Site", "Rapports", "Equipements"])}
      ${alertsPanel(data.technicalAlerts)}
    </section>
  `;
}

function commercialDashboardHtml(data) {
  return `
    <section class="dashboard-kpis">
      ${kpiCard("Prospects actifs", data.activeProspects, "")}
      ${kpiCard("Devis a envoyer", data.quotesToSend, data.quotesToSend ? "warn" : "ok")}
      ${kpiCard("Devis en attente", data.quotesWaiting, data.quotesWaiting ? "warn" : "ok")}
      ${kpiCard("Clients a relancer", data.followupsDue, data.followupsDue ? "warn" : "ok")}
      ${kpiCard("Offres envoyees", data.sentQuotes, "")}
      ${kpiCard("Transformation devis", `${data.quoteConversionRate}%`, data.quoteConversionRate >= 30 ? "ok" : "warn")}
      ${kpiCard("Pipeline", formatMoney(data.pipelineAmount), "")}
      ${kpiCard("Commandes acceptees", data.acceptedQuotes, "ok")}
      ${kpiCard("Facture", formatMoney(data.invoicedAmount), "")}
      ${kpiCard("Solde ouvert", formatMoney(data.invoiceBalance), data.invoiceBalance ? "warn" : "ok")}
      ${kpiCard("Factures en retard", data.overdueInvoices, data.overdueInvoices ? "bad" : "ok")}
    </section>
    <section class="dashboard-grid">
      ${chartPanel("Devis par mois", data.monthlyQuotes)}
      ${chartPanel("Opportunites", data.monthlyOpportunities)}
      ${chartPanel("Factures", data.monthlyInvoices)}
      ${tablePanel("Suivi commercial", data.commercialRows, ["Client", "Statut", "Montant"])}
      ${alertsPanel(data.commercialAlerts)}
    </section>
  `;
}

function stockDashboardHtml(data) {
  return `
    <section class="dashboard-kpis">
      ${kpiCard("Extincteurs disponibles", data.extinguisherStock, data.extinguisherStock ? "ok" : "warn")}
      ${kpiCard("Pieces critiques", data.criticalStockItems, data.criticalStockItems ? "warn" : "ok")}
      ${kpiCard("Commandes fournisseurs", data.supplierOrders, data.supplierOrders ? "warn" : "ok")}
      ${kpiCard("References catalogue", state.catalog.length, "")}
      ${kpiCard("Alertes stock", data.stockAlerts.length, data.stockAlerts.length ? "warn" : "ok")}
      ${kpiCard("Articles critiques", data.criticalStockItems, data.criticalStockItems ? "warn" : "ok")}
      ${kpiCard("Reapprovisionnement", data.restockSuggestions, "")}
    </section>
    <section class="dashboard-grid">
      ${tablePanel("Catalogue technique", state.catalog.slice(0, 8).map((item) => [item.name, item.unit, formatMoney(item.price)]), ["Article", "Unite", "Prix"])}
      ${alertsPanel(data.stockAlerts)}
    </section>
  `;
}

function renderEaie() {
  normalizeEquipmentCascadeFilters();
  const assets = filteredEquipmentAssets();
  const selected = selectedEquipmentAsset(assets);
  const stats = equipmentAssetStats(assets);
  const families = equipmentAssetFamilyStats();
  document.querySelector("#view").innerHTML = `
    <section class="equipment-registry-shell">
      <div class="toolbar dashboard-toolbar">
        <div>
          <span class="section-kicker">Client > Site > Équipement > QR > Historique</span>
          <strong>Registre central des équipements</strong>
          <div class="muted">Sélectionnez un équipement pour consulter son dossier de vie numérique complet.</div>
        </div>
        <div class="row-actions">
          ${roleCanManageDirectionScope() ? `<button type="button" class="secondary" id="manageEquipmentIdentification">Mise à jour des identifications</button>` : ""}
          <button type="button" class="secondary" id="refreshEquipmentAssets">Actualiser</button>
          <button type="button" id="printEquipmentAssets">Imprimer</button>
        </div>
      </div>
      <section class="dashboard-kpis">
        ${kpiCard("Equipements", stats.total, "")}
        ${kpiCard("Sites couverts", stats.sites, "")}
        ${kpiCard("Moov", stats.moov, stats.moov ? "ok" : "")}
        ${kpiCard("Maintenance 30 j", stats.dueSoon, stats.dueSoon ? "warn" : "ok")}
        ${kpiCard("GPS a verifier", stats.gpsIssues, stats.gpsIssues ? "warn" : "ok")}
      </section>
      ${actionFilterBanner("eaie", state.equipmentAssets.length, assets.length)}
      <section class="equipment-family-grid" aria-label="Familles d'équipements">
        <button type="button" class="equipment-family-card ${!state.equipmentFamilyFilter ? "active" : ""}" data-family-filter="">
          <strong>Tous</strong>
          <span>${escapeHtml(stats.total)} équipement(s)</span>
          <small>Toutes familles</small>
        </button>
        ${families.map((item) => `
          <button type="button" class="equipment-family-card ${state.equipmentFamilyFilter === item.label ? "active" : ""}" data-family-filter="${escapeHtml(item.label)}">
            <strong>${escapeHtml(item.label)}</strong>
            <span>${escapeHtml(item.count)} équipement(s)</span>
            <small>${escapeHtml(item.detail)}</small>
          </button>
        `).join("")}
      </section>
      <section class="panel dashboard-filters equipment-filters">
        <label>Recherche
          <input id="equipmentSearchInput" value="${escapeHtml(state.equipmentSearch)}" placeholder="Code équipement, client, site, tournée, GPS">
        </label>
        <label>Client
          <select id="equipmentClientFilter">
            <option value="">Tous les clients</option>
            ${uniqueEquipmentFilterValues("client").map((client) => `<option value="${escapeHtml(client)}" ${state.equipmentClientFilter === client ? "selected" : ""}>${escapeHtml(client)}</option>`).join("")}
          </select>
        </label>
        <label>Site
          <select id="equipmentSiteFilter">
            <option value="">Tous les sites</option>
            ${uniqueEquipmentFilterValues("site").map((site) => `<option value="${escapeHtml(site)}" ${state.equipmentSiteFilter === site ? "selected" : ""}>${escapeHtml(site)}</option>`).join("")}
          </select>
        </label>
        <label>Zone / Secteur
          <select id="equipmentZoneFilter">
            <option value="">Toutes les zones</option>
            ${uniqueEquipmentFilterValues("zone").map((zone) => `<option value="${escapeHtml(zone)}" ${state.equipmentZoneFilter === zone ? "selected" : ""}>${escapeHtml(zone)}</option>`).join("")}
          </select>
        </label>
        <label>Famille
          <select id="equipmentFamilyFilter">
            <option value="">Toutes familles</option>
            ${uniqueEquipmentFilterValues("family").map((family) => `<option value="${escapeHtml(family)}" ${state.equipmentFamilyFilter === family ? "selected" : ""}>${escapeHtml(family)}</option>`).join("")}
          </select>
        </label>
        <label>Statut
          <select id="equipmentStatusFilter">
            <option value="">Tous les statuts</option>
            ${uniqueEquipmentFilterValues("status").map((status) => `<option value="${escapeHtml(status)}" ${state.equipmentStatusFilter === status ? "selected" : ""}>${escapeHtml(status)}</option>`).join("")}
          </select>
        </label>
      </section>
      <section class="equipment-workspace">
        <section class="panel stack equipment-list-panel">
          <div class="toolbar">
            <div>
              <strong>Équipements</strong>
              <div class="muted">${assets.length} résultat(s) affiché(s)</div>
            </div>
          </div>
          <div class="equipment-registry-list">
            ${assets.slice(0, 250).map((asset) => `
              <button type="button" class="equipment-registry-row ${selected?.assetCode === asset.assetCode ? "active" : ""}" data-equipment-open="${escapeHtml(asset.assetCode)}">
                <span class="equipment-row-main">
                  <strong>${escapeHtml(asset.assetCode)}</strong>
                  <small>${escapeHtml(asset.clientName || asset.linkedClientName || "-")}</small>
                  <small>${escapeHtml(asset.siteAddress || asset.linkedSiteName || "-")}</small>
                </span>
                <span class="equipment-row-meta">
                  <span>${escapeHtml(asset.equipmentFamily || asset.equipmentType || "Équipement")}</span>
                  <small>${escapeHtml(asset.category || asset.capacity || "-")}</small>
                  <span class="eaie-risk ${equipmentStateTone(asset)}">${escapeHtml(equipmentAssetStatusLabel(asset))}</span>
                </span>
              </button>
            `).join("") || `<div class="muted">Aucun équipement ne correspond aux filtres.</div>`}
          </div>
        </section>
        ${selected ? equipmentAssetDetail(selected) : `<section class="panel stack"><strong>Aucune fiche ouverte</strong><p class="muted">Selectionnez un equipement pour consulter son dossier de vie.</p></section>`}
      </section>
    </section>
  `;
  bindEquipmentRegistry();
}

function renderQhse() {
  if (!roleCanSeeCommercial()) {
    document.querySelector("#view").innerHTML = `<div class="locked">Accès réservé à la Direction, au QHSE et aux profils autorisés.</div>`;
    return;
  }
  const stats = eaieStats();
  document.querySelector("#view").innerHTML = `
    <section class="qhse-workspace">
      <div class="toolbar dashboard-toolbar">
        <div>
          <span class="section-kicker">Système de management intégré</span>
          <strong>QHSE / Registre EAIE</strong>
          <div class="muted">Pilotage des aspects et impacts environnementaux liés aux activités SCR.</div>
        </div>
        <div class="row-actions">
          <button type="button" id="openEaieForm">${inlineIcon("plus")}Nouvelle évaluation</button>
          <button type="button" class="secondary" id="exportEaieCsv">Export Excel</button>
          <button type="button" id="printEaie">Export PDF</button>
        </div>
      </div>
      <section class="dashboard-kpis">
        ${kpiCard("Aspects identifiés", state.eaieItems.length, "")}
        ${kpiCard("Impacts significatifs", stats.significant, stats.significant ? "warn" : "ok")}
        ${kpiCard("Actions en retard", stats.lateActions, stats.lateActions ? "bad" : "ok")}
        ${kpiCard("Actions clôturées", stats.closedActions, "ok")}
        ${kpiCard("Risques critiques", stats.critical, stats.critical ? "bad" : "ok")}
        ${kpiCard("Évolution", stats.monthly.reduce((sum, row) => sum + Number(row[1] || 0), 0), "")}
      </section>
      <section class="qhse-module-strip">
        ${qhseModuleCard("Registre EAIE", "Actif", "Aspects, impacts, risques et actions environnementales.")}
        ${qhseModuleCard("Santé & Sécurité", "Prévu", "Incidents, EPI, permis de travail et observations terrain.")}
        ${qhseModuleCard("Actions correctives", "Prévu", "Traitement, responsables, échéances et clôtures.")}
        ${qhseModuleCard("Audits & inspections", "Prévu", "Audits internes, inspections sites et plans d’actions.")}
        ${qhseModuleCard("Documents QHSE", "Prévu", "Manuels, procédures, formulaires et registres ISO.")}
      </section>
      <section class="dashboard-grid">
        ${eaieRiskPanel(stats)}
        ${chartPanel("Évolution mensuelle", stats.monthly)}
      </section>
      ${roleCanManageDirectionScope() ? eaieThresholdForm() : ""}
      <section class="panel table-wrap eaie-register-panel" id="eaieExport">
        <div class="toolbar">
          <div>
            <strong>Registre EAIE</strong>
            <div class="muted">${state.eaieItems.length} évaluation(s) enregistrée(s). Le score est calculé automatiquement.</div>
          </div>
        </div>
        <table class="modern-table">
            <thead><tr><th>Activite</th><th>Aspect / impact</th><th>Score</th><th>Risque</th><th>Action</th><th>Statut</th></tr></thead>
            <tbody>${state.eaieItems.map((item) => `
              <tr>
                <td><strong>${escapeHtml(item.activity)}</strong><div class="muted">${escapeHtml(item.situation)}</div></td>
                <td>${escapeHtml(item.aspect)}<div class="muted">${escapeHtml(item.impact)}</div></td>
                <td>${escapeHtml(item.score)}</td>
                <td><span class="eaie-risk ${escapeHtml(EAIE_RISK_CLASS[item.riskLevel] || "")}">${escapeHtml(item.riskLevel)}</span></td>
                <td>${escapeHtml(item.additionalActions || "-")}<div class="muted">${escapeHtml(item.responsible || "-")} · ${escapeHtml(item.dueDate || "-")}</div></td>
                <td>${escapeHtml(item.status)}</td>
              </tr>
            `).join("") || `<tr><td colspan="6">Aucun aspect environnemental.</td></tr>`}</tbody>
        </table>
      </section>
    </section>
    ${state.eaieFormOpen ? eaieFormModalHtml() : ""}
  `;
  bindQhse();
}

function qhseModuleCard(title, status, detail) {
  return `
    <article class="qhse-module-card ${status === "Actif" ? "active" : ""}">
      <strong>${escapeHtml(title)}</strong>
      <span>${escapeHtml(status)}</span>
      <p>${escapeHtml(detail)}</p>
    </article>
  `;
}

function eaieFormModalHtml() {
  return `
    <div class="modal-backdrop" data-close-eaie-modal>
      <section class="modal-card eaie-modal" role="dialog" aria-modal="true" aria-label="Nouvelle évaluation environnementale">
        <div class="modal-head">
          <div>
            <span class="section-kicker">Registre EAIE</span>
            <h3>Nouvelle évaluation environnementale</h3>
          </div>
          <button type="button" class="secondary icon" data-close-eaie-modal>×</button>
        </div>
        <form class="stack" id="eaieForm">
          ${eaieFormFields()}
          <div class="eaie-score-preview" id="eaieScorePreview"></div>
          <div class="modal-actions">
            <button type="button" class="secondary" data-close-eaie-modal>Annuler</button>
            <button type="submit">Ajouter au registre</button>
          </div>
          <p id="eaieMessage"></p>
        </form>
      </section>
    </div>
  `;
}

function filteredEquipmentAssets() {
  const search = state.equipmentSearch.trim().toLowerCase();
  const today = new Date().toISOString().slice(0, 10);
  return (state.equipmentAssets || []).filter((asset) => {
    const haystack = [
      asset.assetCode,
      asset.clientName,
      asset.linkedClientName,
      asset.siteAddress,
      asset.linkedSiteName,
      asset.equipmentType,
      asset.zone,
      asset.location,
      asset.equipmentFamily,
      asset.category,
      asset.capacity,
      asset.tour,
      asset.gpsStatus,
      asset.state,
      asset.deploymentStatus
    ].join(" ").toLowerCase();
    const family = asset.equipmentFamily || asset.equipmentType || "";
    const client = asset.clientName || asset.linkedClientName || "";
    const site = asset.siteAddress || asset.linkedSiteName || "";
    const status = equipmentAssetStatusLabel(asset);
    const nextMaintenance = String(asset.nextMaintenance || "").slice(0, 10);
    const matchesQuickFilter = (() => {
      if (state.equipmentQuickFilter === "maintenance-due") return nextMaintenance && nextMaintenance >= today && daysBetween(today, nextMaintenance) <= 30;
      if (state.equipmentQuickFilter === "missing-client-site") return !assetClientName(asset) || !assetSiteName(asset);
      if (state.equipmentQuickFilter === "missing-location") return !String(asset.zone || "").trim() && !String(asset.location || "").trim();
      if (state.equipmentQuickFilter === "missing-maintenance") return !String(asset.nextMaintenance || "").trim();
      if (state.equipmentQuickFilter === "missing-qr") return !String(asset.assetCode || "").trim() || (!asset.qrCode && !asset.qrUrl);
      return true;
    })();
    return matchesQuickFilter
      && (!search || haystack.includes(search))
      && (!state.equipmentFamilyFilter || family === state.equipmentFamilyFilter)
      && (!state.equipmentClientFilter || client === state.equipmentClientFilter)
      && (!state.equipmentSiteFilter || site === state.equipmentSiteFilter)
      && (!state.equipmentZoneFilter || String(asset.zone || "").trim() === state.equipmentZoneFilter)
      && (!state.equipmentStatusFilter || status === state.equipmentStatusFilter);
  });
}

function selectedEquipmentAsset(assets) {
  const search = String(state.equipmentSearch || "").trim().toLowerCase();
  if (search) {
    const exactMatch = assets.find((asset) => String(asset.assetCode || "").trim().toLowerCase() === search);
    if (exactMatch) {
      state.selectedEquipmentAssetCode = exactMatch.assetCode;
      return exactMatch;
    }
  }
  if (state.selectedEquipmentAssetCode && assets.some((asset) => asset.assetCode === state.selectedEquipmentAssetCode)) {
    return assets.find((asset) => asset.assetCode === state.selectedEquipmentAssetCode);
  }
  const fallback = assets[0] || null;
  state.selectedEquipmentAssetCode = fallback?.assetCode || "";
  return fallback;
}

function equipmentFilterFieldValue(asset, field) {
  const values = {
    client: assetClientName(asset),
    site: assetSiteName(asset),
    zone: asset.zone,
    family: asset.equipmentFamily || asset.equipmentType || "",
    status: equipmentAssetStatusLabel(asset)
  };
  return String(values[field] || "").trim();
}

function equipmentMatchesQuickContext(asset) {
  const today = new Date().toISOString().slice(0, 10);
  const nextMaintenance = String(asset.nextMaintenance || "").slice(0, 10);
  if (state.equipmentQuickFilter === "maintenance-due") return nextMaintenance && nextMaintenance >= today && daysBetween(today, nextMaintenance) <= 30;
  if (state.equipmentQuickFilter === "missing-client-site") return !assetClientName(asset) || !assetSiteName(asset);
  if (state.equipmentQuickFilter === "missing-location") return !String(asset.zone || "").trim() && !String(asset.location || "").trim();
  if (state.equipmentQuickFilter === "missing-maintenance") return !String(asset.nextMaintenance || "").trim();
  if (state.equipmentQuickFilter === "missing-qr") return !String(asset.assetCode || "").trim() || (!asset.qrCode && !asset.qrUrl);
  return true;
}

function equipmentMatchesCascadeContext(asset, omittedField = "") {
  if (!equipmentMatchesQuickContext(asset)) return false;
  return ["client", "site", "zone", "family", "status"].every((field) => {
    if (field === omittedField) return true;
    const filterValue = state[`equipment${field[0].toUpperCase()}${field.slice(1)}Filter`];
    return !filterValue || equipmentFilterFieldValue(asset, field) === filterValue;
  });
}

function uniqueEquipmentFilterValues(field) {
  return [...new Set((state.equipmentAssets || [])
    .filter((asset) => equipmentMatchesCascadeContext(asset, field))
    .map((asset) => equipmentFilterFieldValue(asset, field))
    .filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
}

function normalizeEquipmentCascadeFilters() {
  ["zone", "site", "family", "status", "client"].forEach((field) => {
    const stateKey = `equipment${field[0].toUpperCase()}${field.slice(1)}Filter`;
    if (!state[stateKey]) return;
    if (!uniqueEquipmentFilterValues(field).includes(state[stateKey])) state[stateKey] = "";
  });
}

function equipmentAssetStats(assets = state.equipmentAssets || []) {
  const today = new Date().toISOString().slice(0, 10);
  const inThirty = addDays(today, 30);
  return {
    total: assets.length,
    sites: new Set(assets.map((asset) => asset.siteId || asset.siteAddress).filter(Boolean)).size,
    moov: assets.filter((asset) => (asset.contract || "").toUpperCase() === "MOOV" || asset.clientName === "Moov Africa Togo").length,
    dueSoon: assets.filter((asset) => asset.nextMaintenance && asset.nextMaintenance >= today && asset.nextMaintenance <= inThirty).length,
    gpsIssues: assets.filter((asset) => asset.gpsStatus && asset.gpsStatus !== "Validé").length
  };
}

function equipmentAssetFamilyStats() {
  const groups = new Map();
  (state.equipmentAssets || []).filter((asset) => equipmentMatchesCascadeContext(asset, "family")).forEach((asset) => {
    const label = asset.equipmentFamily || asset.equipmentType || "Autres";
    const current = groups.get(label) || { label, count: 0, sites: new Set() };
    current.count += 1;
    if (asset.siteId || asset.siteAddress) current.sites.add(asset.siteId || asset.siteAddress);
    groups.set(label, current);
  });
  return [...groups.values()]
    .sort((a, b) => b.count - a.count)
    .map((item) => ({ label: item.label, count: item.count, detail: `${item.sites.size} site(s) couvert(s)` }));
}

function equipmentStateTone(asset) {
  const value = `${asset.state || asset.deploymentStatus || ""}`.toLowerCase();
  if (value.includes("conforme") || value.includes("déploy") || value.includes("deploy")) return "ok";
  if (value.includes("hors") || value.includes("remplacer") || value.includes("retard")) return "bad";
  return "warn";
}

function equipmentAssetStatusLabel(assetOrValue) {
  const raw = typeof assetOrValue === "string"
    ? assetOrValue
    : assetOrValue?.state || assetOrValue?.deploymentStatus || "À vérifier";
  const value = String(raw || "À vérifier").trim();
  const normalized = normalizeSearch(value);
  return EQUIPMENT_ASSET_STATUS_LABELS[normalized] || value.charAt(0).toUpperCase() + value.slice(1);
}

function equipmentAssetDetail(asset) {
  const history = equipmentHistoryEntries(asset);
  const filteredHistory = filteredEquipmentHistory(history);
  const stats = equipmentHistoryStats(history);
  const maintenance = equipmentMaintenanceState(asset);
  const linkedReports = equipmentLinkedReports(asset);
  const filterOptions = equipmentHistoryTypeOptions(history);
  const typeLabel = [asset.equipmentType, asset.category || asset.capacity].filter(Boolean).join(" · ") || "Équipement SCR";
  const canEditEquipment = roleCanManageDirectionScope() || roleIsTechnician();
  const isEditing = state.equipmentEditAssetCode === asset.assetCode;
  return `
    <section class="panel stack equipment-detail-panel">
      <div class="equipment-passport-head">
        <div>
          <span class="section-kicker">Passeport numérique de l’équipement</span>
          <h2>${escapeHtml(asset.assetCode)}</h2>
          <p>${escapeHtml(typeLabel)}</p>
          <div class="equipment-passport-meta">
            <span>Client : <strong>${escapeHtml(asset.clientName || asset.linkedClientName || "-")}</strong></span>
            <span>Site : <strong>${escapeHtml(asset.siteAddress || asset.linkedSiteName || "-")}</strong></span>
          </div>
        </div>
        <div class="equipment-passport-actions">
          <span class="eaie-risk ${equipmentStateTone(asset)}">${escapeHtml(equipmentAssetStatusLabel(asset))}</span>
          ${canEditEquipment ? `<button type="button" class="secondary" data-edit-equipment="${escapeHtml(asset.assetCode)}">${isEditing ? "Fermer" : "Modifier"}</button>` : ""}
          ${roleCanManageDirectionScope() ? `<button type="button" class="secondary" data-correct-identification="${escapeHtml(asset.id)}">Corriger l’identification</button>` : ""}
        </div>
      </div>
      ${isEditing ? equipmentEditForm(asset) : ""}
      <section class="equipment-passport-grid">
        <article>
          <strong>Identification</strong>
          <div class="equipment-detail-grid">
            ${infoTile("Famille", asset.equipmentFamily || asset.equipmentType)}
            ${infoTile("Type", asset.equipmentType)}
            ${infoTile("Catégorie", asset.category || "-")}
            ${infoTile("Capacité", asset.capacity || "-")}
            ${infoTile("Marque", asset.brand || "-")}
            ${infoTile("N° série", asset.serialNumber || "-")}
            ${infoTile("Numéro client", asset.technicalData?.clientNumber || "Non renseigné")}
          </div>
        </article>
        <article>
          <strong>Maintenance</strong>
          <div class="equipment-detail-grid">
            ${infoTile("Fréquence", `${asset.frequencyMonths || 12} mois`)}
            ${infoTile("Dernière maintenance", formatDate(asset.lastMaintenance))}
            ${infoTile("Prochaine maintenance", formatDate(asset.nextMaintenance))}
            ${infoTile("Statut maintenance", maintenance.label)}
          </div>
        </article>
        <article>
          <strong>Localisation</strong>
          <div class="equipment-detail-grid">
            ${infoTile("Client", asset.clientName || asset.linkedClientName)}
            ${infoTile("Site", asset.siteAddress || asset.linkedSiteName)}
            ${infoTile("Zone / Secteur", asset.zone || "-")}
            ${infoTile("Emplacement précis", asset.location || asset.zone || "-")}
            ${infoTile("GPS", equipmentGpsLabel(asset))}
            ${infoTile("Statut GPS", asset.gpsStatus || "-")}
            ${infoTile("Tournée", asset.tour ? `${asset.tour} · ordre ${asset.passageOrder || "-"}` : "-")}
          </div>
        </article>
      </section>
      <section class="equipment-status-strip ${escapeHtml(maintenance.tone)}">
        <div>
          <span class="section-kicker">Maintenance</span>
          <strong>${escapeHtml(maintenance.label)}</strong>
          <p>${escapeHtml(maintenance.detail)}</p>
        </div>
        <div>
          <span class="section-kicker">Rapports lies</span>
          <strong>${linkedReports.length}</strong>
          <p>${linkedReports[0] ? `${linkedReports[0].reportNumber || "Rapport"} · ${formatDate(linkedReports[0].visitDate)}` : "Aucun rapport terrain rattache."}</p>
        </div>
      </section>
      <section class="equipment-qr-band">
        <canvas id="equipmentQrCanvas" width="148" height="148"></canvas>
        <div>
          <strong>QR permanent</strong>
          <p class="muted">Le QR contient uniquement l'identifiant ${escapeHtml(asset.assetCode)}. Les informations sensibles restent dans la base SCR.</p>
          <div class="row-actions">
            <button type="button" class="secondary" data-copy-equipment-qr="${escapeHtml(asset.assetCode)}">Copier le lien QR</button>
            <button type="button" data-open-equipment-scrqr="${escapeHtml(asset.assetCode)}">Ouvrir dans SCR QR</button>
            <button type="button" data-create-report-equipment="${escapeHtml(asset.assetCode)}">${roleIsTechnician() ? "Démarrer rapport" : "Préparer intervention"}</button>
          </div>
        </div>
      </section>
      <section class="equipment-history">
        <div class="toolbar">
          <div>
            <strong>Historique technique</strong>
            <div class="muted">Chronologie du dossier de vie de l'equipement.</div>
          </div>
          <div class="row-actions">
            <button type="button" class="secondary" data-print-equipment-detail>Imprimer fiche</button>
            <span class="muted">${filteredHistory.length}/${history.length} evenement(s)</span>
          </div>
        </div>
        <div class="equipment-history-stats">
          ${infoTile("Dernier evenement", stats.lastEvent)}
          ${infoTile("Rapports terrain", stats.reports)}
          ${infoTile("Atelier", stats.workshop)}
          ${infoTile("Autres evenements", stats.other)}
        </div>
        <div class="chips-row equipment-history-filters">
          ${filterOptions.map((option) => `
            <button type="button" class="secondary ${state.equipmentHistoryFilter === option.value ? "chip-active" : ""}" data-history-filter="${escapeHtml(option.value)}">${escapeHtml(option.label)} (${option.count})</button>
          `).join("")}
        </div>
        ${filteredHistory.length ? filteredHistory.map((entry) => `
          <article class="timeline-row ${escapeHtml(entry.tone)}">
            <span>${escapeHtml(formatDateTime(entry.at))}</span>
            <div>
              <strong>${escapeHtml(entry.title)}</strong>
              <small>${escapeHtml(entry.meta)}</small>
              ${entry.detail ? `<p>${escapeHtml(entry.detail)}</p>` : ""}
            </div>
            <div class="row-actions">
              <span class="badge">${escapeHtml(entry.type)}</span>
              ${entry.reportId ? `<button type="button" class="secondary" data-history-report="${escapeHtml(entry.reportId)}" data-equipment-id="${escapeHtml(asset.id)}">Rapport de cet équipement</button>` : ""}
            </div>
          </article>
        `).join("") : `<p class="muted">Aucun evenement pour ce filtre.</p>`}
        <div class="toolbar"><strong>Rapports terrain de cet équipement</strong><button type="button" class="secondary" data-load-equipment-reports="${escapeHtml(asset.id)}">Consulter les rapports terrain</button></div>
        <div id="equipmentReportsResult" role="status"></div>
      </section>
    </section>
  `;
}

function equipmentSiteZones(siteId) {
  const site = state.sites.find((s) => s.id === siteId);
  return [...new Set([...(Array.isArray(site?.zones) ? site.zones : []), ...state.equipmentAssets.filter((a) => a.siteId === siteId).map((a) => a.zone)].filter(Boolean))];
}

function equipmentZoneField(id, value, required = false) {
  return `<div class="equipment-zone-field"><label for="${id}">Zone / Secteur</label><input id="${id}" name="zone" value="${escapeHtml(value || '')}" maxlength="160" ${required ? 'required' : ''} autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-options"><div id="${id}-options" class="equipment-zone-options" role="listbox" aria-label="Zones / Secteurs" hidden></div></div>`;
}

function bindEquipmentZoneField(form) {
  const input = form.elements.zone;
  const box = input.closest('.equipment-zone-field');
  const list = box.querySelector('[role=listbox]');
  let active = -1;
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
  const choose = value => {
    input.value = value;
    input.dispatchEvent(new Event('input', {bubbles:true}));
    input.dispatchEvent(new Event('change', {bubbles:true}));
    close();
  };
  const open = (filter = '') => {
    const zones = equipmentSiteZones(form.elements.siteId.value).filter(zone => normalizeSearch(zone).includes(normalizeSearch(filter)));
    list.replaceChildren(); active = -1; input.removeAttribute('aria-activedescendant');
    zones.forEach((zone, index) => {
      const option = document.createElement('button');
      option.type = 'button'; option.tabIndex = -1; option.id = `${input.id}-option-${index}`;
      option.setAttribute('role', 'option'); option.setAttribute('aria-selected', 'false'); option.textContent = zone;
      option.onmousedown = event => event.preventDefault();
      option.onclick = () => choose(zone);
      list.append(option);
    });
    if (!zones.length) { close(); return; }
    list.hidden = false; input.setAttribute('aria-expanded', 'true');
  };
  input.addEventListener('focus', () => open());
  input.addEventListener('click', () => { if (list.hidden) open(); });
  input.addEventListener('input', () => open(input.value));
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (event.key === 'Tab') { close(); return; }
    if (event.key === 'Enter' && !list.hidden) {
      event.preventDefault();
      if (active >= 0) choose(list.children[active].textContent);
      else close();
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    if (list.hidden) open();
    if (list.hidden) return;
    active = active < 0 ? (event.key === 'ArrowDown' ? 0 : list.children.length - 1)
      : (active + (event.key === 'ArrowDown' ? 1 : -1) + list.children.length) % list.children.length;
    [...list.children].forEach((option, i) => option.setAttribute('aria-selected', String(i === active)));
    input.setAttribute('aria-activedescendant', list.children[active].id);
    list.children[active].scrollIntoView({block:'nearest'});
  });
  box.addEventListener('focusout', event => { if (!box.contains(event.relatedTarget)) close(); });
  return close;
}

function renderEquipmentIdentificationWorkspace(filters = {}) {
  if (!roleCanManageDirectionScope()) return;
  const view = document.querySelector("#view");
  const clients = [...new Map(state.equipmentAssets.filter((a) => a.clientId).map((a) => [a.clientId, a.clientName || a.linkedClientName || a.clientId])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const sites = state.sites.filter((s) => s.clientId === filters.clientId && s.active !== false);
  const scoped = state.equipmentAssets.filter((a) => a.clientId === filters.clientId && (!filters.siteId || a.siteId === filters.siteId));
  const zones = [...new Set(scoped.map((a) => a.zone).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  const query = String(filters.search || "").toLocaleLowerCase("fr").trim();
  const assets = scoped.filter((a) => (!filters.zone || a.zone === filters.zone) && (!query || [a.assetCode, a.serialNumber, a.equipmentType, a.capacity, a.location, a.zone].some((v) => String(v || "").toLocaleLowerCase("fr").includes(query))));
  const page = Math.max(0, Math.min(filters.page || 0, Math.ceil(assets.length / 25) - 1));
  const options = (items, selected) => items.map(([id, label]) => `<option value="${escapeHtml(id)}" ${id === selected ? "selected" : ""}>${escapeHtml(label)}</option>`).join("");
  view.innerHTML = `<section class="identification-workspace">
    <div class="toolbar"><div><button type="button" class="secondary" id="identificationBack">Retour aux équipements</button><h2>Mise à jour des identifications</h2></div><span>${assets.length} équipement(s)</span></div>
    <form id="identificationFilters" class="identification-filters">
      <label>Client<select name="clientId"><option value="">Choisir un client</option>${options(clients, filters.clientId)}</select></label>
      <label>Site<select name="siteId" ${filters.clientId ? "" : "disabled"}><option value="">Tous les sites</option>${options(sites.map((s) => [s.id, s.name]), filters.siteId)}</select></label>
      <label>Zone / Secteur<select name="zone" ${filters.clientId ? "" : "disabled"}><option value="">Toutes les zones</option>${options(zones.map((z) => [z, z]), filters.zone)}</select></label>
      <label>Code, série ou équipement<input name="search" value="${escapeHtml(filters.search || "")}" type="search"></label><button type="submit" class="secondary">Rechercher</button>
    </form>
    <div class="identification-table"><table><thead><tr><th>Code SCR actuel</th><th>Équipement / N° série</th><th>Site</th><th>Zone / Secteur</th><th>N° client</th><th>Action</th></tr></thead><tbody>
    ${assets.slice(page * 25, page * 25 + 25).map((a) => `<tr><td><strong>${escapeHtml(a.assetCode)}</strong></td><td>${escapeHtml(a.equipmentType || "—")} ${escapeHtml(a.capacity || "")}<br><small>${escapeHtml(a.serialNumber || "Série non renseignée")}</small></td><td>${escapeHtml(sites.find((s) => s.id === a.siteId)?.name || a.siteAddress || "—")}</td><td>${escapeHtml(a.zone || "—")}<br><small>${escapeHtml(a.location || "")}</small></td><td>${escapeHtml(a.technicalData?.clientNumber || "—")}</td><td><button type="button" class="secondary" data-identification-row="${escapeHtml(a.id)}">Vérifier / Corriger</button></td></tr>`).join("") || `<tr><td colspan="6">${filters.clientId ? "Aucun équipement correspondant." : "Sélectionnez un client."}</td></tr>`}
    </tbody></table></div>
    <div class="row-actions"><button type="button" class="secondary" id="identificationPrevious" ${page === 0 ? "disabled" : ""}>Précédent</button><span>Page ${page + 1} / ${Math.max(1, Math.ceil(assets.length / 25))}</span><button type="button" class="secondary" id="identificationNext" ${(page + 1) * 25 >= assets.length ? "disabled" : ""}>Suivant</button></div>
  </section>`;
  view.querySelector("#identificationBack").onclick = renderEaie;
  const form = view.querySelector("form");
  form.onsubmit = (event) => { event.preventDefault(); renderEquipmentIdentificationWorkspace({ ...Object.fromEntries(new FormData(form)), page: 0 }); };
  form.elements.clientId.onchange = () => renderEquipmentIdentificationWorkspace({ clientId: form.elements.clientId.value });
  form.elements.siteId.onchange = () => renderEquipmentIdentificationWorkspace({ clientId: filters.clientId, siteId: form.elements.siteId.value });
  form.elements.zone.onchange = () => renderEquipmentIdentificationWorkspace({ ...filters, zone: form.elements.zone.value, page: 0 });
  view.querySelector("#identificationPrevious").onclick = () => renderEquipmentIdentificationWorkspace({ ...filters, page: page - 1 });
  view.querySelector("#identificationNext").onclick = () => renderEquipmentIdentificationWorkspace({ ...filters, page: page + 1 });
  view.querySelectorAll("[data-identification-row]").forEach((button) => {
    button.onclick = () => openEquipmentIdentification(button.dataset.identificationRow, () => renderEquipmentIdentificationWorkspace({ ...filters, page }));
  });
}

function openEquipmentIdentification(assetId, onSaved = renderEaie) {
  const asset = state.equipmentAssets.find((item) => item.id === assetId);
  if (!asset || !roleCanManageDirectionScope()) return;
  const sites = state.sites.filter((site) => site.clientId === asset.clientId && site.active !== false);
  const data = asset.technicalData || {};
  const dialog = document.createElement("dialog");
  dialog.className = "report-comparison-dialog";
  dialog.setAttribute("aria-label", "Corriger l’identification");
  dialog.innerHTML = `<form class="stack"><h2>Corriger l’identification</h2><p>${escapeHtml(asset.clientName)} · ${escapeHtml(asset.assetCode)}</p>
    <p>${escapeHtml(asset.equipmentType || "")} ${escapeHtml(asset.capacity || "")} · N° série : ${escapeHtml(asset.serialNumber || "Non renseigné")}<br>Zone actuelle : ${escapeHtml(asset.zone || "Non renseignée")}</p>
    <label>Site<select name="siteId" required><option value="">Choisir un site</option>${sites.map((site) => `<option value="${escapeHtml(site.id)}" ${site.id === asset.siteId ? "selected" : ""}>${escapeHtml(site.name)}</option>`).join("")}</select></label>
    ${equipmentZoneField('identificationZone', asset.zone, true)}
    <label>Numéro interne du client<input name="clientNumber" inputmode="numeric" pattern="[0-9]{1,12}" maxlength="12" required value="${escapeHtml(data.clientNumber || "")}"></label>
    <details ${data.identificationPrefix ? "" : "open"}><summary>Composition du code</summary><label>Préfixe<input name="prefix" required maxlength="40" value="${escapeHtml(data.identificationPrefix || String(asset.assetCode).replace(/-[A-Z0-9]+-\d+$/, ""))}" placeholder="EXT-BBLOME"></label><label>Code court de la zone<input name="sectorCode" required pattern="[A-Za-z0-9]{1,12}" maxlength="12" value="${escapeHtml(data.sectorCode || "")}" placeholder="S1"></label></details>
    <output id="identificationPreview"></output><p role="status" id="identificationMessage"></p><div class="row-actions"><button type="button" class="secondary" data-cancel>Annuler</button><button type="submit">Enregistrer l’identification</button></div></form>`;
  const form = dialog.querySelector("form");
  const refreshZoneOptions = bindEquipmentZoneField(form);
  const message = dialog.querySelector("#identificationMessage");
  const updatePreview = () => {
    const values = Object.fromEntries(new FormData(form));
    dialog.querySelector("output").textContent = values.sectorCode && values.clientNumber ? `${values.prefix.toUpperCase()}-${values.sectorCode}-${values.clientNumber.padStart(3, "0")}` : "";
  };
  const updateZones = () => {
    refreshZoneOptions();
    updatePreview();
  };
  form.elements.siteId.addEventListener("change", () => { form.elements.zone.value = ""; form.elements.sectorCode.value = ""; updateZones(); });
  form.elements.zone.addEventListener("input", () => {
    const match = form.elements.zone.value.trim().match(/^(?:S|SECTEUR\s*|ZONE\s*)(\d+)$/i);
    form.elements.sectorCode.value = match ? `S${Number(match[1])}` : "";
    if (!match) form.querySelector("details").open = true;
  });
  form.addEventListener("input", updatePreview);
  const close = () => { dialog.close(); dialog.remove(); };
  dialog.querySelector("[data-cancel]").onclick = close;
  dialog.addEventListener("cancel", (event) => { event.preventDefault(); close(); });
  form.onsubmit = async (event) => {
    event.preventDefault();
    const payload = { ...Object.fromEntries(new FormData(form)), assetId };
    if (!window.confirm(`Ancien code : ${asset.assetCode}\nNouveau code : ${dialog.querySelector("output").textContent}\nZone : ${asset.zone || "Non renseignée"} → ${payload.zone}\nConfirmer cette correction ? Les anciens QR et l’historique seront conservés.`)) return;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const {asset: updated} = await api("/api/equipment-identification", {method:"POST", body:JSON.stringify(payload)});
      state.equipmentAssets = state.equipmentAssets.map((item) => item.id === updated.id ? updated : item);
      state.selectedEquipmentAssetCode = updated.assetCode;
      state.equipmentEditAssetCode = "";
      state.equipmentSearch = "";
      close(); onSaved();
    } catch (error) { message.textContent = error.message; submit.disabled = false; }
  };
  document.body.append(dialog);
  updateZones();
  if (!data.sectorCode) form.elements.zone.dispatchEvent(new Event("input", { bubbles: true }));
  dialog.showModal();
}

function equipmentEditForm(asset) {
  const statusOptions = ["Conforme", "À corriger", "Maintenance requise", "Recharge requise", "Hors service", "À remplacer", "À vérifier"];
  const currentStatus = equipmentAssetStatusLabel(asset);
  const clientOptions = (state.clients || []).filter((client) => client.active !== false);
  const siteOptions = (state.sites || []).filter((site) => site.active !== false);
  const typeControl = equipmentTypeControlHtml(asset);
  const capacityControl = equipmentCapacityControlHtml(asset.equipmentType, asset.capacity);
  return `
    <form class="equipment-edit-form" id="equipmentEditForm">
      <input type="hidden" name="assetCode" value="${escapeHtml(asset.assetCode)}">
      <div class="toolbar">
        <div>
          <strong>Correction de la fiche équipement</strong>
          <p class="muted">L’identifiant QR reste permanent. Les corrections sont enregistrées dans l’historique du dossier.</p>
        </div>
        <div class="row-actions">
          <button type="button" class="secondary" data-cancel-equipment-edit>Annuler</button>
          <button type="submit">Enregistrer les modifications</button>
        </div>
      </div>
      <div class="equipment-edit-grid">
        <label>Code équipement
          <input value="${escapeHtml(asset.assetCode)}" disabled>
        </label>
        <label>Client
          <select name="clientId">
            <option value="">Client à compléter / texte libre</option>
            ${clientOptions.map((client) => `<option value="${escapeHtml(client.id)}" ${asset.clientId === client.id ? "selected" : ""}>${escapeHtml(client.name)}</option>`).join("")}
          </select>
        </label>
        <label>Site
          <select name="siteId">
            <option value="">Site à compléter / texte libre</option>
            ${siteOptions.map((site) => `<option value="${escapeHtml(site.id)}" ${asset.siteId === site.id ? "selected" : ""}>${escapeHtml(site.clientName ? `${site.clientName} - ` : "")}${escapeHtml(site.name || site.address || site.siteCode || site.id)}</option>`).join("")}
          </select>
        </label>
        <label>Client texte libre
          <input name="clientName" value="${escapeHtml(asset.clientName || asset.linkedClientName || "")}" placeholder="Nom du client">
        </label>
        <label>Site texte libre
          <input name="siteAddress" value="${escapeHtml(asset.siteAddress || asset.linkedSiteName || "")}" placeholder="Nom ou adresse du site">
        </label>
        <label>Famille
          <input name="equipmentFamily" value="${escapeHtml(asset.equipmentFamily || "")}" placeholder="Extincteur, RIA, Hydrant...">
        </label>
        ${typeControl}
        <label>Catégorie
          <input name="category" value="${escapeHtml(asset.category || "")}" placeholder="Extincteur CO2, RIA...">
        </label>
        ${capacityControl}
        <label>Marque
          <input name="brand" value="${escapeHtml(asset.brand || "")}">
        </label>
        <label>N° série
          <input name="serialNumber" value="${escapeHtml(asset.serialNumber || "")}">
        </label>
        <label>Statut
          <select name="state">
            ${statusOptions.map((status) => `<option value="${escapeHtml(status)}" ${currentStatus === status ? "selected" : ""}>${escapeHtml(status)}</option>`).join("")}
          </select>
        </label>
        ${equipmentZoneField('equipmentZone', asset.zone)}
        <label>Emplacement précis
          <input name="location" value="${escapeHtml(asset.location || "")}" placeholder="Entrée, local technique, couloir...">
        </label>
        <label>Latitude
          <input name="latitude" value="${escapeHtml(asset.latitude || "")}" inputmode="decimal">
        </label>
        <label>Longitude
          <input name="longitude" value="${escapeHtml(asset.longitude || "")}" inputmode="decimal">
        </label>
        <label>Statut GPS
          <input name="gpsStatus" value="${escapeHtml(asset.gpsStatus || "")}" placeholder="À vérifier, Capturé terrain, Validé">
        </label>
        <label>Dernière maintenance
          <input name="lastMaintenance" type="date" value="${escapeHtml(String(asset.lastMaintenance || "").slice(0, 10))}">
        </label>
        <label>Fréquence maintenance (mois)
          <input name="frequencyMonths" type="number" min="1" value="${escapeHtml(asset.frequencyMonths || 12)}">
        </label>
        <label>Prochaine maintenance
          <input name="nextMaintenance" type="date" value="${escapeHtml(String(asset.nextMaintenance || "").slice(0, 10))}">
        </label>
        <label>Tournée
          <input name="tour" value="${escapeHtml(asset.tour || "")}">
        </label>
        <label>Ordre passage
          <input name="passageOrder" type="number" min="1" value="${escapeHtml(asset.passageOrder || "")}">
        </label>
        <label>Contrat / client projet
          <input name="contract" value="${escapeHtml(asset.contract || "")}">
        </label>
        <label>Lot
          <input name="lot" value="${escapeHtml(asset.lot || "")}">
        </label>
        <label class="full">Observations / correction effectuée
          <textarea name="observations" placeholder="Expliquez la correction ou l’erreur constatée">${escapeHtml(asset.observations || "")}</textarea>
        </label>
      </div>
      <p class="message" id="equipmentEditMessage"></p>
    </form>
  `;
}

function equipmentTypeControlHtml(asset) {
  const current = String(asset.equipmentType || "").trim();
  const normalized = normalizeEquipmentTypeForCapacity(current);
  const isKnown = EQUIPMENT_TYPE_CAPACITY_OPTIONS.some((item) => item.type === current || item.type === normalized);
  const selectedType = EQUIPMENT_TYPE_CAPACITY_OPTIONS.some((item) => item.type === current) ? current : isKnown ? normalized : "";
  return `
    <label>Type
      <select name="equipmentType" id="equipmentTypeSelect">
        <option value="">Type à compléter</option>
        ${EQUIPMENT_TYPE_CAPACITY_OPTIONS.map((item) => `<option value="${escapeHtml(item.type)}" ${selectedType === item.type ? "selected" : ""}>${escapeHtml(item.type)}</option>`).join("")}
        <option value="__custom__" ${current && !isKnown ? "selected" : ""}>Autre type à saisir</option>
      </select>
    </label>
    <label id="equipmentTypeCustomLabel" ${current && !isKnown ? "" : "hidden"}>Type personnalisé
      <input name="equipmentTypeCustom" id="equipmentTypeCustomInput" value="${escapeHtml(current && !isKnown ? current : "")}" placeholder="Ex: Extincteur mousse, système spécial...">
    </label>
  `;
}

function equipmentCapacityControlHtml(equipmentType, capacity) {
  const current = String(capacity || "").trim();
  const options = equipmentCapacityOptionsForType(equipmentType);
  const isKnown = current && options.includes(current);
  return `
    <label>Capacité
      <select name="capacity" id="equipmentCapacitySelect">
        ${equipmentCapacityOptionsHtml(equipmentType, current)}
      </select>
    </label>
    <label id="equipmentCapacityCustomLabel" ${current && !isKnown ? "" : "hidden"}>Capacité personnalisée
      <input name="capacityCustom" id="equipmentCapacityCustomInput" value="${escapeHtml(current && !isKnown ? current : "")}" placeholder="Ex: 3 kg, 12 L, DN40, modèle spécifique...">
    </label>
  `;
}

function equipmentCapacityOptionsForType(equipmentType) {
  const normalized = normalizeEquipmentTypeForCapacity(equipmentType);
  return EQUIPMENT_TYPE_CAPACITY_OPTIONS.find((item) => item.type === normalized)?.capacities || [];
}

function normalizeEquipmentTypeForCapacity(equipmentType) {
  const value = String(equipmentType || "").trim().toLowerCase();
  if (!value) return "";
  if (value.includes("eau") && value.includes("additif")) return "Extincteur eau + additif";
  if (value.includes("eau")) return "Extincteur eau pulvérisée";
  if (value.includes("co2") || value.includes("co₂")) return "Extincteur CO₂";
  if (value.includes("poudre") || value.includes("abc")) return "Extincteur poudre ABC";
  if (value.includes("chariot") || value.includes("mobile")) return "Parc mobile - extincteur sur chariot";
  if (value.includes("ria")) return "RIA";
  if (value.includes("hydrant") || value.includes("poteau") || value.includes("bouche")) return "Poteau / bouche incendie";
  if (value.includes("détect") || value.includes("detect")) return "Détecteur incendie";
  if (value.includes("baes") || value.includes("éclairage") || value.includes("eclairage")) return "BAES / éclairage de sécurité";
  return equipmentType || "";
}

function equipmentCapacityOptionsHtml(equipmentType, selected = "") {
  const options = equipmentCapacityOptionsForType(equipmentType);
  const current = String(selected || "").trim();
  const isKnown = current && options.includes(current);
  return `
    <option value="">Capacité à compléter</option>
    ${options.map((option) => `<option value="${escapeHtml(option)}" ${current === option ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}
    <option value="__custom__" ${current && !isKnown ? "selected" : ""}>Autre capacité à saisir</option>
  `;
}

function equipmentDefaultsForType(equipmentType) {
  const normalized = normalizeEquipmentTypeForCapacity(equipmentType);
  return EQUIPMENT_TYPE_CAPACITY_OPTIONS.find((item) => item.type === normalized) || null;
}

function equipmentHistoryEntries(asset) {
  const rawHistory = Array.isArray(asset.history) ? asset.history : [];
  const centralHistory = rawHistory.map((entry) => {
      const type = entry.reportId ? "Rapport terrain" : entry.workOrderNumber ? "Atelier" : entry.importId ? "Import" : "Dossier";
      const detail = [
        entry.status ? `Etat: ${EQUIPMENT_STATUS[entry.status] || entry.status}` : "",
        entry.result ? `Action: ${EQUIPMENT_ACTIONS[entry.result] || entry.result}` : "",
        entry.notes || "",
        entry.importId ? `Import: ${entry.importId}` : "",
        entry.workOrderNumber ? `Ordre: ${entry.workOrderNumber}` : "",
        entry.reportNumber ? `Rapport: ${entry.reportNumber}` : ""
      ].filter(Boolean).join(" | ");
      return {
        at: entry.at || entry.date || asset.updatedAt || asset.createdAt || "",
        title: entry.action || entry.state || "Evenement",
        type,
        meta: entry.by || entry.technician || "systeme",
        detail,
        reportId: entry.reportId || "",
        tone: equipmentHistoryTone(entry, type)
      };
    });
  const dossierEvents = equipmentDossierEvents(asset);
  const reportEvents = equipmentLinkedReports(asset)
    .filter((report) => !centralHistory.some((entry) => entry.reportId === report.id))
    .map((report) => ({
      at: report.createdAt || report.visitDate || "",
      title: `Rapport terrain: ${report.reportNumber || report.id}`,
      type: "Rapport terrain",
      meta: report.technicianName || "technicien",
      detail: `${reportStatusLabel(report.status)} | ${report.summary || ""}`.trim(),
      reportId: report.id,
      tone: equipmentHistoryTone({ status: report.status, action: report.summary }, "Rapport terrain")
    }));
  return [...centralHistory, ...dossierEvents, ...reportEvents]
    .sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
}

function equipmentHistoryStats(history) {
  return {
    lastEvent: history[0] ? formatDateTime(history[0].at) : "-",
    reports: history.filter((entry) => entry.type === "Rapport terrain").length,
    workshop: history.filter((entry) => entry.type === "Atelier").length,
    other: history.filter((entry) => !["Rapport terrain", "Atelier"].includes(entry.type)).length
  };
}

function equipmentHistoryTypeOptions(history) {
  const counts = history.reduce((acc, entry) => {
    acc[entry.type] = (acc[entry.type] || 0) + 1;
    return acc;
  }, {});
  const options = [{ value: "all", label: "Tout", count: history.length }];
  ["Rapport terrain", "Atelier", "Import", "Dossier"].forEach((type) => {
    if (counts[type]) options.push({ value: type, label: type, count: counts[type] });
  });
  Object.keys(counts)
    .filter((type) => !options.some((option) => option.value === type))
    .sort((a, b) => a.localeCompare(b))
    .forEach((type) => options.push({ value: type, label: type, count: counts[type] }));
  if (!options.some((option) => option.value === state.equipmentHistoryFilter)) state.equipmentHistoryFilter = "all";
  return options;
}

function filteredEquipmentHistory(history) {
  if (!state.equipmentHistoryFilter || state.equipmentHistoryFilter === "all") return history;
  return history.filter((entry) => entry.type === state.equipmentHistoryFilter);
}

function equipmentDossierEvents(asset) {
  if (!Array.isArray(state.dossierEvents) || !asset?.id) return [];
  return state.dossierEvents
    .filter((event) => event.dossierType === "equipment" && event.dossierId === asset.id)
    .map((event) => ({
      at: event.eventAt || event.createdAt || "",
      title: event.action || "Evenement dossier",
      type: "Dossier",
      meta: event.userEmail || "systeme",
      detail: event.detail || "",
      reportId: "",
      tone: equipmentHistoryTone({ action: event.action }, "Dossier")
    }));
}

function equipmentLinkedReports(asset) {
  if (!asset) return [];
  return (state.reports || [])
    .filter((report) => (report.equipmentItems || []).some((item) => {
      const itemAssetId = String(item.assetId || "").trim();
      const itemAssetCode = String(item.assetCode || item.reference || "").trim();
      return (asset.id && itemAssetId === asset.id) || [asset.assetCode, ...(asset.technicalData?.previousCodes || [])].includes(itemAssetCode);
    }))
    .sort((a, b) => new Date(b.visitDate || b.createdAt || 0) - new Date(a.visitDate || a.createdAt || 0));
}

function equipmentMaintenanceState(asset) {
  const next = String(asset?.nextMaintenance || "").slice(0, 10);
  if (!next) return { label: "A planifier", detail: "Aucune prochaine maintenance n'est enregistree pour cet equipement.", tone: "warn" };
  const today = new Date().toISOString().slice(0, 10);
  const days = Math.ceil((new Date(`${next}T00:00:00`) - new Date(`${today}T00:00:00`)) / 86400000);
  if (days < 0) return { label: "En retard", detail: `Maintenance depassee depuis ${Math.abs(days)} jour(s).`, tone: "bad" };
  if (days <= 30) return { label: "A faire sous 30 jours", detail: `Prochaine maintenance prevue le ${formatDate(next)}.`, tone: "warn" };
  return { label: "A jour", detail: `Prochaine maintenance prevue le ${formatDate(next)}.`, tone: "ok" };
}

function equipmentHistoryTone(entry, type) {
  const value = `${entry.status || entry.result || entry.action || ""}`.toLowerCase();
  if (value.includes("critique") || value.includes("hors") || value.includes("remplacement")) return "bad";
  if (value.includes("anomalie") || value.includes("surveillance") || value.includes("recharge") || value.includes("correctif")) return "warn";
  if (value.includes("conforme") || value.includes("creation") || type === "Import") return "ok";
  return "";
}

function infoTile(label, value) {
  return `<div class="info-tile"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value || "-")}</strong></div>`;
}

function equipmentGpsLabel(asset) {
  const lat = Number(asset.latitude);
  const lon = Number(asset.longitude);
  return Number.isFinite(lat) && Number.isFinite(lon) ? `${lat.toFixed(6)}, ${lon.toFixed(6)}` : "A verifier";
}

function bindEquipmentRegistry() {
  document.querySelector("#manageEquipmentIdentification")?.addEventListener("click", () => renderEquipmentIdentificationWorkspace());
  document.querySelectorAll("[data-correct-identification]").forEach((button) => button.addEventListener("click", () => openEquipmentIdentification(button.dataset.correctIdentification)));
  bindActionFilterClear();
  document.querySelector("#refreshEquipmentAssets")?.addEventListener("click", async () => {
    state.equipmentAssets = (await api("/api/equipment-assets")).assets;
    renderEaie();
  });
  document.querySelector("#printEquipmentAssets")?.addEventListener("click", () => window.print());
  document.querySelector("#equipmentSearchInput")?.addEventListener("input", (event) => {
    state.equipmentSearch = event.currentTarget.value;
    state.selectedEquipmentAssetCode = "";
    deferSearchRender("equipmentSearch", "#equipmentSearchInput", renderEaie);
  });
  document.querySelector("#equipmentClientFilter")?.addEventListener("change", (event) => {
    state.equipmentClientFilter = event.currentTarget.value;
    state.equipmentSiteFilter = "";
    state.equipmentZoneFilter = "";
    state.equipmentFamilyFilter = "";
    state.equipmentStatusFilter = "";
    renderEaie();
  });
  document.querySelector("#equipmentSiteFilter")?.addEventListener("change", (event) => {
    state.equipmentSiteFilter = event.currentTarget.value;
    state.equipmentZoneFilter = "";
    state.equipmentFamilyFilter = "";
    state.equipmentStatusFilter = "";
    renderEaie();
  });
  document.querySelector("#equipmentZoneFilter")?.addEventListener("change", (event) => {
    state.equipmentZoneFilter = event.currentTarget.value;
    state.selectedEquipmentAssetCode = "";
    state.equipmentFamilyFilter = "";
    state.equipmentStatusFilter = "";
    renderEaie();
  });
  document.querySelector("#equipmentFamilyFilter")?.addEventListener("change", (event) => {
    state.equipmentFamilyFilter = event.currentTarget.value;
    state.equipmentStatusFilter = "";
    renderEaie();
  });
  document.querySelector("#equipmentStatusFilter")?.addEventListener("change", (event) => {
    state.equipmentStatusFilter = event.currentTarget.value;
    renderEaie();
  });
  document.querySelectorAll("[data-family-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      state.equipmentFamilyFilter = button.dataset.familyFilter || "";
      state.equipmentStatusFilter = "";
      renderEaie();
    });
  });
  document.querySelectorAll("[data-equipment-open]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedEquipmentAssetCode = button.dataset.equipmentOpen;
      state.equipmentEditAssetCode = "";
      renderEaie();
    });
  });
  document.querySelector("[data-edit-equipment]")?.addEventListener("click", (event) => {
    const code = event.currentTarget.dataset.editEquipment;
    state.equipmentEditAssetCode = state.equipmentEditAssetCode === code ? "" : code;
    renderEaie();
  });
  document.querySelector("[data-cancel-equipment-edit]")?.addEventListener("click", () => {
    state.equipmentEditAssetCode = "";
    renderEaie();
  });
  document.querySelector("#equipmentEditForm")?.addEventListener("submit", saveEquipmentAssetEdit);
  bindEquipmentEditGuidedFields();
  document.querySelector("[data-open-equipment-scrqr]")?.addEventListener("click", (event) => {
    state.scrQrAssetId = event.currentTarget.dataset.openEquipmentScrqr;
    state.view = "scrqr";
    renderShell();
  });
  document.querySelectorAll("[data-history-report]").forEach((button) => {
    button.addEventListener("click", () => {
      window.open(`/api/reports/${encodeURIComponent(button.dataset.historyReport)}/print?print=1&audience=client&equipmentId=${encodeURIComponent(button.dataset.equipmentId)}`, "_blank", "noopener");
    });
  });
  document.querySelector("[data-load-equipment-reports]")?.addEventListener("click", async (event) => {
    const button = event.currentTarget, target = document.querySelector("#equipmentReportsResult");
    const id = button.dataset.loadEquipmentReports;
    button.disabled = true; target.textContent = "Chargement des rapports…";
    try {
      const { reports } = await api(`/api/equipment-assets/${encodeURIComponent(id)}/reports`);
      if (!target.isConnected) return;
      target.innerHTML = reports.length ? reports.map((report) => `<div class="toolbar"><span><strong>${escapeHtml(report.reportNumber || report.id)}</strong> · ${escapeHtml(report.visitDate || "")} · ${escapeHtml(reportStatusLabel(report.status))}</span><a class="secondary" target="_blank" rel="noopener" href="/api/reports/${encodeURIComponent(report.id)}/print?audience=client&amp;equipmentId=${encodeURIComponent(id)}">Consulter le PDF de cet équipement</a></div>`).join("") : "Aucun rapport terrain lié à cet équipement.";
    } catch (error) { target.textContent = error.message; }
    finally { button.disabled = false; }
  });
  document.querySelectorAll("[data-history-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      state.equipmentHistoryFilter = button.dataset.historyFilter || "all";
      renderEaie();
    });
  });
  document.querySelector("[data-print-equipment-detail]")?.addEventListener("click", () => window.print());
  document.querySelector("[data-create-report-equipment]")?.addEventListener("click", (event) => {
    const assetCode = event.currentTarget.dataset.createReportEquipment;
    if (!roleIsTechnician()) {
      alert("La création du rapport terrain est réservée au profil technicien. La Direction peut planifier l'intervention puis l'affecter.");
      return;
    }
    state.reportPrefillAssetCode = assetCode;
    state.view = "new-report";
    renderShell();
  });
  document.querySelector("[data-copy-equipment-qr]")?.addEventListener("click", async (event) => {
    const code = event.currentTarget.dataset.copyEquipmentQr;
    await navigator.clipboard?.writeText(`${window.location.origin}/scr-code/#equipment/${code}`);
  });
  document.querySelector("#eaieForm")?.addEventListener("submit", saveEaieItem);
  document.querySelector("#printEaie")?.addEventListener("click", () => window.print());
  document.querySelector("#exportEaieCsv")?.addEventListener("click", exportEaieCsv);
  document.querySelector("#eaieThresholdForm")?.addEventListener("submit", saveEaieThresholds);
  drawEquipmentQrCode();
}

function bindEquipmentEditGuidedFields() {
  const form = document.querySelector("#equipmentEditForm");
  if (!form) return;
  const refreshZoneOptions = bindEquipmentZoneField(form);
  form.elements.siteId?.addEventListener("change", () => {
    refreshZoneOptions();
  });
  const typeSelect = form.querySelector("#equipmentTypeSelect");
  const typeCustomLabel = form.querySelector("#equipmentTypeCustomLabel");
  const typeCustomInput = form.querySelector("#equipmentTypeCustomInput");
  const capacitySelect = form.querySelector("#equipmentCapacitySelect");
  const capacityCustomLabel = form.querySelector("#equipmentCapacityCustomLabel");
  const capacityCustomInput = form.querySelector("#equipmentCapacityCustomInput");
  const familyInput = form.elements.equipmentFamily;
  const categoryInput = form.elements.category;

  const syncCustomVisibility = () => {
    const customType = typeSelect?.value === "__custom__";
    if (typeCustomLabel) typeCustomLabel.hidden = !customType;
    if (!customType && typeCustomInput) typeCustomInput.value = "";
    const customCapacity = capacitySelect?.value === "__custom__";
    if (capacityCustomLabel) capacityCustomLabel.hidden = !customCapacity;
    if (!customCapacity && capacityCustomInput) capacityCustomInput.value = "";
  };

  typeSelect?.addEventListener("change", () => {
    const selectedType = typeSelect.value;
    const defaults = equipmentDefaultsForType(selectedType);
    if (defaults) {
      if (familyInput && !String(familyInput.value || "").trim()) familyInput.value = defaults.family;
      if (categoryInput && !String(categoryInput.value || "").trim()) categoryInput.value = defaults.category;
    }
    if (capacitySelect) {
      capacitySelect.innerHTML = equipmentCapacityOptionsHtml(selectedType);
      if (defaults?.capacities?.[0]) capacitySelect.value = defaults.capacities[0];
    }
    syncCustomVisibility();
  });

  capacitySelect?.addEventListener("change", syncCustomVisibility);
  syncCustomVisibility();
}

async function saveEquipmentAssetEdit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#equipmentEditMessage");
  const assetCode = form.elements.assetCode.value;
  const current = state.equipmentAssets.find((asset) => asset.assetCode === assetCode);
  if (!current) return;
  const data = Object.fromEntries(new FormData(form));
  const client = state.clients.find((item) => item.id === data.clientId);
  const site = state.sites.find((item) => item.id === data.siteId);
  const selectedType = data.equipmentType === "__custom__" ? data.equipmentTypeCustom : data.equipmentType;
  const selectedCapacity = data.capacity === "__custom__" ? data.capacityCustom : data.capacity;
  const payload = {
    ...current,
    clientId: data.clientId || current.clientId || "",
    siteId: data.siteId || current.siteId || "",
    clientName: client?.name || data.clientName || current.clientName || current.linkedClientName || "",
    siteAddress: site?.name || site?.address || data.siteAddress || current.siteAddress || current.linkedSiteName || "",
    equipmentFamily: data.equipmentFamily,
    equipmentType: String(selectedType || "").trim(),
    category: data.category,
    capacity: String(selectedCapacity || "").trim(),
    brand: data.brand,
    serialNumber: data.serialNumber,
    state: data.state,
    deploymentStatus: data.state,
    zone: data.zone,
    location: data.location,
    latitude: data.latitude,
    longitude: data.longitude,
    gpsStatus: data.gpsStatus,
    lastMaintenance: data.lastMaintenance,
    frequencyMonths: data.frequencyMonths,
    nextMaintenance: data.nextMaintenance,
    tour: data.tour,
    passageOrder: data.passageOrder,
    contract: data.contract,
    lot: data.lot,
    observations: data.observations
  };
  try {
    if (message) {
      message.className = "message";
      message.textContent = "Enregistrement de la correction...";
    }
    const { asset } = await api(`/api/equipment-assets/${encodeURIComponent(assetCode)}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
    state.equipmentAssets = state.equipmentAssets.map((item) => (item.id === asset.id || item.assetCode === asset.assetCode ? asset : item));
    state.selectedEquipmentAssetCode = asset.assetCode;
    state.equipmentEditAssetCode = "";
    if (roleCanSeeFinancialData()) {
      state.dossierEvents = (await api("/api/dossier-events")).events || state.dossierEvents;
    }
    renderEaie();
  } catch (error) {
    if (message) {
      message.className = "message error";
      message.textContent = error.message;
    } else {
      alert(error.message);
    }
  }
}

function bindQhse() {
  document.querySelector("#openEaieForm")?.addEventListener("click", () => {
    state.eaieFormOpen = true;
    renderQhse();
  });
  document.querySelectorAll("[data-close-eaie-modal]").forEach((element) => {
    element.addEventListener("click", () => {
      state.eaieFormOpen = false;
      renderQhse();
    });
  });
  document.querySelector(".eaie-modal")?.addEventListener("click", (event) => event.stopPropagation());
  document.querySelector("#eaieForm")?.addEventListener("submit", saveEaieItem);
  document.querySelector("#eaieForm")?.querySelectorAll("[name='severity'], [name='frequency'], [name='controlLevel']").forEach((input) => {
    input.addEventListener("input", updateEaieScorePreview);
    input.addEventListener("change", updateEaieScorePreview);
  });
  updateEaieScorePreview();
  document.querySelector("#printEaie")?.addEventListener("click", () => window.print());
  document.querySelector("#exportEaieCsv")?.addEventListener("click", exportEaieCsv);
  document.querySelector("#eaieThresholdForm")?.addEventListener("submit", saveEaieThresholds);
}

function updateEaieScorePreview() {
  const form = document.querySelector("#eaieForm");
  const preview = document.querySelector("#eaieScorePreview");
  if (!form || !preview) return;
  const severity = Math.min(5, Math.max(1, Number(form.elements.severity?.value || 1)));
  const frequency = Math.min(5, Math.max(1, Number(form.elements.frequency?.value || 1)));
  const controlLevel = Math.min(5, Math.max(1, Number(form.elements.controlLevel?.value || 1)));
  const score = severity * frequency * controlLevel;
  const riskLevel = eaieRiskLabel(score);
  preview.innerHTML = `
    <span>Score automatique</span>
    <strong>${escapeHtml(score)}</strong>
    <span class="eaie-risk ${escapeHtml(EAIE_RISK_CLASS[riskLevel] || "")}">${escapeHtml(riskLevel)}</span>
  `;
}

function drawEquipmentQrCode() {
  const canvas = document.querySelector("#equipmentQrCanvas");
  const asset = state.equipmentAssets.find((item) => item.assetCode === state.selectedEquipmentAssetCode);
  if (!canvas || !asset) return;
  canvas.id = "scrQrCanvas";
  drawScrQrCode(asset.assetCode);
  canvas.id = "equipmentQrCanvas";
}

function renderPlanning() {
  if (roleIsTechnician()) {
    renderTechnicianPlanning();
    return;
  }
  if (!roleCanSeeCommercial()) {
    document.querySelector("#view").innerHTML = `<div class="locked">Acces reserve au planning SCR.</div>`;
    return;
  }
  const edit = state.planningItems.find((item) => item.id === state.planningEditId);
  const stats = planningStats();
  const planningRows = filteredPlanningItems();
  document.querySelector("#view").innerHTML = `
    <section class="grid">
      <div class="panel span-4 metric"><span class="muted">A venir</span><strong>${stats.upcoming}</strong></div>
      <div class="panel span-4 metric"><span class="muted">En retard</span><strong>${stats.late}</strong></div>
      <div class="panel span-4 metric"><span class="muted">Realisees</span><strong>${stats.done}</strong></div>
    </section>
    ${actionFilterBanner("planning", state.planningItems.length, planningRows.length)}
    <section class="grid">
      <form class="panel stack span-5" id="planningForm">
        <input type="hidden" name="id" value="${escapeHtml(edit?.id || "")}">
        <strong>${edit ? "Modifier echeance" : "Nouvelle echeance"}</strong>
        ${planningFormFields(edit)}
        <div class="toolbar">
          ${edit ? `<button type="button" class="secondary" id="cancelPlanningEdit">Annuler</button>` : ""}
          <button type="submit">${edit ? "Enregistrer" : "Planifier"}</button>
        </div>
        <p id="planningMessage"></p>
      </form>
      <section class="panel span-7 table-wrap">
        <div class="toolbar">
          <strong>Planning inspections / audits / formations</strong>
          <button type="button" class="secondary" id="newPlanning">Nouvelle echeance</button>
        </div>
        <table>
          <thead><tr><th>Date</th><th>Type</th><th>Client / site</th><th>Priorite</th><th>Statut</th><th></th></tr></thead>
          <tbody>${planningRows.map((item) => {
            const relatedReport = state.reports.find((report) => report.sourcePlanningId === item.id);
            const hasLinkedReport = Boolean(relatedReport || (item.sourceReportId && !String(item.sourceReportId).startsWith("quote:")));
            const fromQuote = String(item.sourceReportId || "").startsWith("quote:");
            const canComplete = !["realise", "annule"].includes(item.status) && (hasLinkedReport || item.quotePaid);
            const canCloseWithoutReport = !canComplete && fromQuote && roleCanManageDirectionScope();
            const isOpen = !["realise", "annule"].includes(item.status);
            return `
            <tr>
              <td><strong>${escapeHtml(item.plannedDate)}</strong><div class="muted">${escapeHtml(recurrenceLabel(item.recurrence))}</div></td>
              <td>${escapeHtml(planningTypeLabel(item.type))}<div class="muted">${escapeHtml(item.title)}</div></td>
              <td>${escapeHtml(item.clientName || "-")}<div class="muted">${escapeHtml(item.siteAddress || "")}</div></td>
              <td><span class="eaie-risk ${escapeHtml(priorityTone(item.priority))}">${escapeHtml(priorityLabel(item.priority))}</span></td>
              <td>${escapeHtml(planningStatusLabel(item.status))}${isOpen && !hasLinkedReport ? `<div class="muted">${item.quotePaid ? "Facture payée — à clôturer" : fromQuote ? "Rapport ou facture payée requis" : "Rapport obligatoire"}</div>` : ""}</td>
              <td><div class="row-actions"><button class="secondary" data-start-planning-report="${escapeHtml(item.id)}">${hasLinkedReport ? "Voir / refaire rapport" : "Créer rapport"}</button><button class="secondary" data-edit-planning="${escapeHtml(item.id)}">Modifier</button>${isOpen ? (canCloseWithoutReport
                ? `<button class="secondary" data-close-planning-no-report="${escapeHtml(item.id)}" title="Fourniture, recharge ou travail sans rapport d'intervention">Clôturer sans rapport</button>`
                : `<button ${canComplete ? `data-complete-planning="${escapeHtml(item.id)}"` : `class="secondary" disabled title="Un rapport terrain doit être créé avant clôture"`}>${canComplete ? "Clôturer" : "Rapport requis"}</button>`) : ""}</div></td>
            </tr>
          `; }).join("") || `<tr><td colspan="6">Aucune echeance planifiee.</td></tr>`}</tbody>
        </table>
      </section>
    </section>
  `;
  bindActionFilterClear();
  bindPlanningClientSiteSelectors();
  document.querySelector("#planningForm").addEventListener("submit", savePlanningItem);
  document.querySelector("#cancelPlanningEdit")?.addEventListener("click", () => {
    state.planningEditId = "";
    renderPlanning();
  });
  document.querySelector("#newPlanning").addEventListener("click", () => {
    state.planningEditId = "";
    renderPlanning();
  });
  document.querySelectorAll("[data-edit-planning]").forEach((button) => {
    button.addEventListener("click", () => {
      state.planningEditId = button.dataset.editPlanning;
      renderPlanning();
    });
  });
  document.querySelectorAll("[data-start-planning-report]").forEach((button) => {
    button.addEventListener("click", () => {
      state.reportPrefillPlanningId = button.dataset.startPlanningReport;
      state.view = "new-report";
      renderShell();
    });
  });
  document.querySelectorAll("[data-complete-planning]").forEach((button) => {
    button.addEventListener("click", () => completePlanningItem(button.dataset.completePlanning));
  });
  document.querySelectorAll("[data-close-planning-no-report]").forEach((button) => {
    button.addEventListener("click", () => closePlanningWithoutReport(button.dataset.closePlanningNoReport));
  });
}

function renderTechnicianPlanning() {
  const today = new Date().toISOString().slice(0, 10);
  const allItems = [...(state.planningItems || [])].sort((a, b) => String(a.plannedDate || "").localeCompare(String(b.plannedDate || "")));
  const items = filteredPlanningItems(allItems);
  const todayItems = items.filter((item) => item.plannedDate === today && !["realise", "annule"].includes(item.status));
  const lateItems = items.filter((item) => item.plannedDate < today && !["realise", "annule"].includes(item.status));
  const upcomingItems = items.filter((item) => item.plannedDate > today && !["realise", "annule"].includes(item.status));
  const withoutReports = planningItemsWithoutReports(items);
  document.querySelector("#view").innerHTML = `
    <section class="grid">
      <div class="panel span-4 metric"><span class="muted">Aujourd'hui</span><strong>${todayItems.length}</strong></div>
      <div class="panel span-4 metric"><span class="muted">En retard</span><strong>${lateItems.length}</strong></div>
      <div class="panel span-4 metric"><span class="muted">Sans rapport</span><strong>${withoutReports.length}</strong></div>
    </section>
    ${actionFilterBanner("planning", allItems.length, items.length)}
    <section class="panel stack">
      <div class="toolbar dashboard-toolbar">
        <div>
          <strong>Mes interventions terrain</strong>
          <div class="muted">Planning affecte au technicien connecte. Demarrez le rapport depuis l'intervention pour eviter la double saisie.</div>
        </div>
        <button type="button" class="secondary" data-refresh-technician-planning>Actualiser</button>
      </div>
      <div class="technician-planning-list">
        ${items.length ? items.map(technicianPlanningCard).join("") : `<div class="muted">Aucune intervention affectee pour le moment.</div>`}
      </div>
    </section>
    <section class="dashboard-grid">
      ${tablePanel("Aujourd'hui", todayItems.map(planningTableRow), ["Date", "Type", "Client", "Statut"])}
      ${tablePanel("En retard", lateItems.map(planningTableRow), ["Date", "Type", "Client", "Statut"])}
      ${tablePanel("A venir", upcomingItems.slice(0, 8).map(planningTableRow), ["Date", "Type", "Client", "Statut"])}
    </section>
  `;
  bindActionFilterClear();
  document.querySelector("[data-refresh-technician-planning]")?.addEventListener("click", async () => {
    state.planningItems = (await api("/api/planning")).items;
    renderTechnicianPlanning();
  });
  bindPlanningReportStart();
}

function filteredPlanningItems(items = state.planningItems || []) {
  const today = new Date().toISOString().slice(0, 10);
  const filter = state.planningQuickFilter || "";
  return [...items].filter((item) => {
    if (filter === "open") return !["realise", "annule"].includes(item.status);
    if (filter === "late") return item.plannedDate && item.plannedDate < today && !["realise", "annule"].includes(item.status);
    if (filter === "upcoming") return item.plannedDate && item.plannedDate >= today && !["realise", "annule"].includes(item.status);
    if (filter === "without-report") return planningItemsWithoutReports([item]).length > 0;
    if (filter === "maintenance-due") return item.type === "maintenance" && item.plannedDate && item.plannedDate >= today && daysBetween(today, item.plannedDate) <= 30 && item.status !== "annule";
    return true;
  }).sort((a, b) => String(a.plannedDate || "").localeCompare(String(b.plannedDate || "")));
}

function technicianPlanningCard(item) {
  const relatedReport = state.reports.find((report) => report.sourcePlanningId === item.id);
  const today = new Date().toISOString().slice(0, 10);
  const isLate = item.plannedDate < today && !["realise", "annule"].includes(item.status);
  const canStartReport = !relatedReport && !["realise", "annule"].includes(item.status);
  const reportStatus = relatedReport ? `Rapport ${relatedReport.reportNumber || ""}` : "Rapport obligatoire";
  return `
    <article class="action-card ${isLate ? "danger" : canStartReport ? "warn" : "ok"}">
      <div>
        <strong>${escapeHtml(formatDate(item.plannedDate))}</strong>
        <span>${escapeHtml(item.title || planningTypeLabel(item.type))}</span>
        <p>${escapeHtml(item.clientName || "-")} · ${escapeHtml(item.siteAddress || "-")}</p>
        <small>${escapeHtml(planningTypeLabel(item.type))} · ${escapeHtml(planningStatusLabel(item.status))} · ${escapeHtml(reportStatus)}</small>
        ${item.notes ? `<p>${escapeHtml(item.notes)}</p>` : ""}
      </div>
      <div class="row-actions">
        ${canStartReport ? `<button type="button" data-start-planning-report="${escapeHtml(item.id)}">Créer le rapport</button>` : ""}
        ${relatedReport ? `<button type="button" class="secondary" data-print-report="${escapeHtml(relatedReport.id)}">Aperçu rapport</button>` : ""}
      </div>
    </article>
  `;
}

function planningTableRow(item) {
  return [item.plannedDate || "-", planningTypeLabel(item.type), item.clientName || "-", planningStatusLabel(item.status)];
}

function bindPlanningReportStart() {
  document.querySelectorAll("[data-start-planning-report]").forEach((button) => {
    button.addEventListener("click", () => {
      state.reportPrefillPlanningId = button.dataset.startPlanningReport;
      state.view = "new-report";
      renderShell();
    });
  });
  bindReportActions();
}

function renderWorkshop() {
  const canManage = roleCanSeeCommercial();
  const isTechnician = userBaseRole(state.user?.role) === "technician";
  const edit = state.workshopItems.find((item) => item.id === state.workshopEditId);
  const stats = workshopVolumeStats();
  const orders = filteredWorkshopOrders();
  const selectedOrder = selectedWorkshopOrder(orders);
  document.querySelector("#view").innerHTML = `
    <section class="workshop-volume-shell">
      <section class="workshop-page-head">
        <div>
          <span class="section-kicker">Client > Ordre atelier > Équipements > Historique</span>
          <h2>Atelier SCR</h2>
          <p>Gestion en volume des réceptions, diagnostics, recharges, essais et restitutions.</p>
        </div>
        <div class="row-actions">
          ${roleCanManageDirectionScope() ? `<button type="button" id="newWorkshopBatch">${inlineIcon("plus")}Nouvelle réception atelier</button>` : ""}
          <button type="button" class="secondary" id="scanWorkshopQr">${inlineIcon("qr")}Scanner QR</button>
        </div>
      </section>
      <section class="workshop-kpi-grid">
        ${workshopKpi("En atelier", stats.active, "")}
        ${workshopKpi("Reçus aujourd’hui", stats.receivedToday, "received_today")}
        ${workshopKpi("À diagnostiquer", stats.toDiagnose, "reception")}
        ${workshopKpi("Attente pièces", stats.waitingParts, "attente_pieces")}
        ${workshopKpi("Recharge / réparation", stats.repairing, "repairing")}
        ${workshopKpi("Essai / contrôle", stats.testing, "testing")}
        ${workshopKpi("Prêts livraison", stats.ready, "pret_livraison")}
        ${workshopKpi("En retard", stats.late, "late")}
      </section>
      ${isTechnician && !selectedOrder ? workshopTechnicianFocusPanel() : ""}
      <section class="workshop-main-grid ${selectedOrder ? "workshop-lot-open" : "workshop-lot-list"}">
        ${!selectedOrder ? `
        <section class="panel stack workshop-orders-panel">
          <div class="client-tabs">
            <button type="button" class="${state.workshopTab === "orders" ? "active" : ""}" data-workshop-tab="orders">Ordres atelier (${orders.length})</button>
            <button type="button" class="${state.workshopTab === "items" ? "active" : ""}" data-workshop-tab="items">Équipements (${state.workshopOrderItems.length})</button>
          </div>
          ${state.workshopTab === "orders" ? workshopOrdersTable(orders) : workshopItemsTable(state.workshopOrderItems.filter(item => workshopFilterMatches(item, state.workshopStatusFilter)))}
        </section>
        ` : workshopOrderDetail(selectedOrder)}
      </section>
      ${edit ? workshopLegacyEditorHtml(edit, canManage) : ""}
      ${state.workshopBatchModal && roleCanManageDirectionScope() ? workshopBatchModalHtml(canManage) : ""}
    </section>
  `;
  bindWorkshop();
}

function workshopVolumeStats() {
  const today = new Date().toISOString().slice(0, 10);
  const items = state.workshopOrderItems || [];
  return {
    active: items.filter((item) => !["restitue", "hors_service"].includes(item.status)).length,
    receivedToday: items.filter((item) => String(item.createdAt || "").slice(0, 10) === today).length,
    toDiagnose: items.filter((item) => item.status === "reception").length,
    waitingParts: items.filter((item) => item.status === "attente_pieces").length,
    repairing: items.filter((item) => ["recharge", "reparation"].includes(item.status)).length,
    testing: items.filter((item) => ["essai", "controle_qualite"].includes(item.status)).length,
    ready: items.filter((item) => item.status === "pret_livraison").length,
    late: items.filter((item) => !["pret_livraison", "restitue", "hors_service"].includes(item.status) && workshopItemIsLate(item)).length
  };
}

function workshopItemIsLate(item) {
  const created = new Date(item.createdAt || 0).getTime();
  return Number.isFinite(created) && Date.now() - created > 48 * 60 * 60 * 1000;
}

function workshopKpi(label, value, filter) {
  return `
    <button type="button" class="portfolio-kpi workshop-kpi" data-workshop-status-filter="${escapeHtml(filter)}">
      <span>${inlineIcon(filter === "late" ? "alert" : filter === "pret_livraison" ? "maintenance" : filter === "received_today" ? "calendar" : "equipment")}</span>
      <div><small>${escapeHtml(label)}</small><strong>${escapeHtml(value)}</strong><em>Voir la liste</em></div>
    </button>
  `;
}

function workshopTechnicianFocusPanel() {
  const visibleItems = (state.workshopOrderItems || []).filter((item) => {
    const active = !["pret_livraison", "restitue", "hors_service"].includes(item.status);
    const assignedToMe = item.assignedUserId === state.user?.id || !item.assignedUserId;
    return active && assignedToMe;
  });
  const lateItems = visibleItems.filter(workshopItemIsLate);
  return `
    <section class="panel stack workshop-technician-panel">
      <div class="toolbar">
        <div>
          <strong>Mes traitements atelier</strong>
          <p class="muted">Équipements à traiter sur tablette : diagnostic, recharge/réparation, essais et contrôle.</p>
        </div>
        <span class="status-badge ${lateItems.length ? "bad" : "ok"}">${lateItems.length ? `${lateItems.length} en retard` : "Aucun retard"}</span>
      </div>
      <div class="workshop-card-list technician">
        ${visibleItems.map((item) => workshopItemCard(item, true)).join("") || `<p class="muted">Aucun équipement atelier affecté pour le moment.</p>`}
      </div>
    </section>
  `;
}

function workshopFilterMatches(item, filter) {
  const today = new Date().toISOString().slice(0, 10);
  if (!filter) return true;
  if (filter === "late") return workshopItemIsLate(item);
  if (filter === "received_today") return String(item.createdAt || item.receivedAt || "").slice(0, 10) === today;
  if (filter === "repairing") return ["recharge", "reparation"].includes(item.status);
  if (filter === "testing") return ["essai", "controle_qualite"].includes(item.status);
  return item.status === filter;
}

function filteredWorkshopOrders() {
  const filter = state.workshopStatusFilter;
  if (!filter) return state.workshopOrders || [];
  return (state.workshopOrders || []).filter((order) => (order.items || []).some((item) => workshopFilterMatches(item, filter)));
}

function selectedWorkshopOrder(orders) {
  if (state.selectedWorkshopOrderId && orders.some((order) => order.id === state.selectedWorkshopOrderId)) {
    return orders.find((order) => order.id === state.selectedWorkshopOrderId);
  }
  return null;
}

function workshopOrdersTable(orders) {
  return `
    <div class="sites-filter-row clients-filter-row">
      <button type="button" class="secondary" data-reset-workshop-filter>Réinitialiser</button>
      <span class="muted">${state.workshopStatusFilter ? `Filtre: ${workshopStatusLabel(state.workshopStatusFilter)}` : "Tous les lots"}</span>
    </div>
    <div class="table-wrap modern-table-wrap workshop-table-wrap">
      <table class="modern-table workshop-orders-table">
        <thead><tr><th>Ordre atelier</th><th>Client / site</th><th>Reçus</th><th>Parcours</th><th>Prêts</th><th>Retard</th><th>Actions</th></tr></thead>
        <tbody>${orders.map((order) => `
          <tr class="${order.id === state.selectedWorkshopOrderId ? "selected-row" : ""}">
            <td><strong>${escapeHtml(order.orderNumber)}</strong><div class="muted">${escapeHtml(order.receivedDate)} · ${escapeHtml(formatTime(order.receivedAt))}</div></td>
            <td>${escapeHtml(order.clientName)}<div class="muted">${escapeHtml(order.siteAddress || "-")}</div></td>
            <td>${escapeHtml(order.receivedCount || 0)}</td>
            <td>${workshopStatusProgress(order)}</td>
            <td>${escapeHtml(order.readyCount || 0)}</td>
            <td><span class="${Number(order.lateCount || 0) ? "danger-text" : ""}">${escapeHtml(order.lateCount || 0)}</span></td>
            <td><button type="button" class="secondary" data-open-workshop-order="${escapeHtml(order.id)}">Ouvrir</button></td>
          </tr>
        `).join("") || `<tr><td colspan="7">Aucun ordre atelier.</td></tr>`}</tbody>
      </table>
    </div>
    <div class="workshop-card-list">
      ${orders.map(workshopOrderCard).join("") || `<p class="muted">Aucun ordre atelier.</p>`}
    </div>
  `;
}

function workshopOrderCard(order) {
  return `
    <article class="workshop-card ${order.id === state.selectedWorkshopOrderId ? "selected" : ""}">
      <div class="workshop-card-head">
        <div>
          <strong>${escapeHtml(order.orderNumber)}</strong>
          <span>${escapeHtml(order.clientName)} · ${escapeHtml(order.siteAddress || "-")}</span>
        </div>
        <em class="${Number(order.lateCount || 0) ? "danger-text" : ""}">${escapeHtml(order.lateCount || 0)} retard</em>
      </div>
      <div class="workshop-card-meta">
        <span>Reçus <b>${escapeHtml(order.receivedCount || 0)}</b></span>
        <span>Prêts <b>${escapeHtml(order.readyCount || 0)}</b></span>
        <span>${escapeHtml(order.receivedDate || "-")}</span>
      </div>
      ${workshopStatusProgress(order)}
      <button type="button" class="secondary" data-open-workshop-order="${escapeHtml(order.id)}">Ouvrir le lot</button>
    </article>
  `;
}

function workshopStatusProgress(order) {
  const statuses = ["reception", "recharge", "reparation", "attente_pieces", "essai", "controle_qualite", "pret_livraison"];
  return `<div class="workshop-progress">${statuses.map((status) => `<span title="${escapeHtml(workshopStatusLabel(status))}">${escapeHtml(order.statusCounts?.[status] || 0)}</span>`).join("")}</div>`;
}

function workshopItemsTable(items) {
  return `
    <div class="table-wrap modern-table-wrap workshop-table-wrap">
      <table class="modern-table">
        <thead><tr><th>QR / ID</th><th>Équipement</th><th>Statut</th><th>Technicien</th><th>Ordre</th></tr></thead>
        <tbody>${items.map((item) => {
          const order = state.workshopOrders.find((entry) => entry.id === item.orderId);
          return `<tr>
            <td><strong>${escapeHtml(item.equipmentCode)}</strong></td>
            <td>${escapeHtml(item.equipmentType)}<div class="muted">${escapeHtml(item.brand || "")} ${escapeHtml(item.capacity || "")}</div></td>
            <td><span class="eaie-risk ${workshopStatusTone(item.status)}">${escapeHtml(workshopStatusLabel(item.status))}</span></td>
            <td>${escapeHtml(item.assignedName || item.assignedUserId || "-")}</td>
            <td><button type="button" class="secondary" data-open-workshop-order="${escapeHtml(item.orderId)}" data-focus-workshop-item="${escapeHtml(item.id)}">${escapeHtml(order?.orderNumber || "-")}</button></td>
          </tr>`;
        }).join("") || `<tr><td colspan="5">Aucun équipement atelier.</td></tr>`}</tbody>
      </table>
    </div>
    <div class="workshop-card-list">
      ${items.map((item) => workshopItemCard(item, true)).join("") || `<p class="muted">Aucun équipement atelier.</p>`}
    </div>
  `;
}

function workshopItemCard(item, compact = false) {
  const order = state.workshopOrders.find((entry) => entry.id === item.orderId);
  const isLate = workshopItemIsLate(item) && !["pret_livraison", "restitue", "hors_service"].includes(item.status);
  return `
    <article class="workshop-card item ${item.id === state.selectedWorkshopOrderItemId ? "selected" : ""}">
      <div class="workshop-card-head">
        <div>
          <strong>${escapeHtml(item.equipmentCode || "-")}</strong>
          <span>${escapeHtml([item.equipmentType, item.brand, item.capacity].filter(Boolean).join(" · ") || "-")}</span>
        </div>
        <span class="eaie-risk ${workshopStatusTone(item.status)}">${escapeHtml(workshopStatusLabel(item.status))}</span>
      </div>
      <div class="workshop-card-meta">
        <span>${escapeHtml(order?.orderNumber || "-")}</span>
        <span>${escapeHtml(item.assignedName || item.assignedUserId || "Non affecté")}</span>
        ${isLate ? `<span class="danger-text">En retard</span>` : ""}
      </div>
      <div class="row-actions compact">
        <button type="button" class="secondary" data-open-workshop-order="${escapeHtml(item.orderId)}" data-focus-workshop-item="${escapeHtml(item.id)}">Traiter</button>
        ${compact ? `<button type="button" class="secondary" data-open-equipment-scrqr="${escapeHtml(item.equipmentCode)}">Dossier</button>` : ""}
      </div>
    </article>
  `;
}

function workshopAssignmentControls(order) {
  if (!roleCanSeeCommercial()) return "";
  const technicians = state.workshopTechnicians || [];
  const selectedCount = (order.items || []).filter(item => state.selectedWorkshopItemIds.includes(item.id)).length;
  return `<section class="stack" aria-label="Affectation du lot">
    <label>Technicien à affecter<select id="workshopBulkTechnician" ${technicians.length ? "" : "disabled"}>
      <option value="">Sélectionner un technicien</option>
      ${technicians.map(user => `<option value="${escapeHtml(user.id)}" ${state.workshopAssignmentUserId === user.id ? "selected" : ""}>${escapeHtml(user.name)}</option>`).join("")}
    </select></label>
    <div class="row-actions">
      <button type="button" data-bulk-workshop-assign="all" ${technicians.length && order.items?.length ? "" : "disabled"}>Affecter tout le lot (${order.items?.length || 0})</button>
      <button type="button" class="secondary" data-bulk-workshop-assign="selection" ${technicians.length && selectedCount ? "" : "disabled"}>Affecter la sélection (${selectedCount})</button>
    </div>
    ${technicians.length ? "" : '<p role="status">Aucun technicien actif disponible.</p>'}
  </section>`;
}

function workshopOrderDetail(order) {
  const selectedIds = new Set(state.selectedWorkshopItemIds);
  const allSelected = order.items?.length && order.items.every((item) => selectedIds.has(item.id));
  const selectedItem = (order.items || []).find((item) => item.id === state.selectedWorkshopOrderItemId)
    || (order.items || []).find((item) => selectedIds.has(item.id))
    || (order.items || [])[0]
    || null;
  state.selectedWorkshopOrderItemId = selectedItem?.id || "";
  return `
    <section class="panel stack workshop-detail-panel">
      <div class="toolbar">
        <div>
          <strong>${escapeHtml(order.orderNumber)} · ${escapeHtml(order.clientName)}</strong>
          <div class="muted">Réception: ${escapeHtml(order.receivedDate)} · reçu par lot</div>
        </div>
        <button type="button" class="secondary" data-close-workshop-detail>Retour aux lots</button>
      </div>
      <section class="detail-grid">
        ${infoTile("Client", order.clientName)}
        ${infoTile("Site", order.siteAddress || "-")}
        ${infoTile("Nombre reçu", order.receivedCount || 0)}
        ${infoTile("Type d’intervention", order.interventionType || "Maintenance")}
        ${infoTile("Motif", order.reason || "-")}
        ${infoTile("Responsable", order.assignedName || order.assignedUserId || "-")}
      </section>
      ${order.pickupId ? `<a class="secondary" target="_blank" rel="noopener" href="/api/workshop-pickups/${encodeURIComponent(order.pickupId)}/print">Voir la décharge client signée</a>` : ""}
      ${order.observations ? `<div class="info-strip"><strong>Observations du lot</strong><span>${escapeHtml(order.observations)}</span></div>` : ""}
      <div class="workshop-batch-bar">${workshopStatusProgress(order)}</div>
      ${workshopAssignmentControls(order)}
      ${selectedItem ? workshopOrderItemDetail(order, selectedItem) : ""}
      <div class="toolbar">
        <strong>Équipements du lot (${escapeHtml(order.items?.length || 0)})</strong>
        <label class="check"><input type="checkbox" data-select-all-workshop-items ${allSelected ? "checked" : ""}><span>Tout sélectionner</span></label>
      </div>
      <div class="table-wrap workshop-items-scroll workshop-table-wrap">
        <table class="modern-table">
          <thead><tr><th></th><th>Équipement</th><th>Étape actuelle</th><th>Technicien</th><th>Action</th></tr></thead>
          <tbody>${(order.items || []).map((item) => `
            <tr class="${item.id === state.selectedWorkshopOrderItemId ? "selected-row" : ""}">
              <td><input type="checkbox" data-workshop-item-check="${escapeHtml(item.id)}" ${selectedIds.has(item.id) ? "checked" : ""}></td>
              <td><strong>${escapeHtml(item.equipmentCode)}</strong><div class="muted">${escapeHtml(item.equipmentType)} ${escapeHtml(item.capacity || "")}</div></td>
              <td><span class="eaie-risk ${workshopStatusTone(item.status)}">${escapeHtml(workshopStatusLabel(item.status))}</span></td>
              <td>${escapeHtml(item.assignedName || item.assignedUserId || "-")}</td>
              <td><div class="row-actions compact"><button type="button" class="secondary" data-select-workshop-order-item="${escapeHtml(item.id)}">Traiter</button><button type="button" class="secondary" data-open-equipment-scrqr="${escapeHtml(item.equipmentCode)}">Dossier</button></div></td>
            </tr>
          `).join("") || `<tr><td colspan="5">Aucun équipement dans ce lot.</td></tr>`}</tbody>
        </table>
      </div>
      <div class="workshop-card-list workshop-order-items-cards">
        ${(order.items || []).map((item) => workshopOrderItemSelectableCard(item, selectedIds)).join("") || `<p class="muted">Aucun équipement dans ce lot.</p>`}
      </div>
      <section class="workshop-bulk-actions">
        <strong>Actions groupées</strong>
        <div class="row-actions">
          ${["diagnostic", "recharge", "reparation", "attente_pieces", "essai", "controle_qualite", "pret_livraison", "restitue", "hors_service"].filter(workshopStatusAllowed).map((status) => `<button type="button" class="secondary" data-bulk-workshop-status="${escapeHtml(status)}">${escapeHtml(workshopStatusLabel(status))}</button>`).join("")}
        </div>
        <p class="muted">Chaque action sélectionnée est écrite dans l’historique individuel de chaque équipement.</p>
      </section>
    </section>
  `;
}

function workshopOrderItemSelectableCard(item, selectedIds) {
  const isLate = workshopItemIsLate(item) && !["pret_livraison", "restitue", "hors_service"].includes(item.status);
  return `
    <article class="workshop-card item ${item.id === state.selectedWorkshopOrderItemId ? "selected" : ""}">
      <div class="workshop-card-head">
        <div>
          <strong>${escapeHtml(item.equipmentCode || "-")}</strong>
          <span>${escapeHtml([item.equipmentType, item.brand, item.capacity].filter(Boolean).join(" · ") || "-")}</span>
        </div>
        <span class="eaie-risk ${workshopStatusTone(item.status)}">${escapeHtml(workshopStatusLabel(item.status))}</span>
      </div>
      <label class="check workshop-card-check">
        <input type="checkbox" data-workshop-item-check="${escapeHtml(item.id)}" ${selectedIds.has(item.id) ? "checked" : ""}>
        <span>Sélectionner pour action groupée</span>
      </label>
      <div class="workshop-card-meta">
        <span>Technicien <b>${escapeHtml(item.assignedName || item.assignedUserId || "-")}</b></span>
        ${isLate ? `<span class="danger-text">En retard</span>` : ""}
      </div>
      <div class="row-actions compact">
        <button type="button" class="secondary" data-select-workshop-order-item="${escapeHtml(item.id)}">Traiter</button>
        <button type="button" class="secondary" data-open-equipment-scrqr="${escapeHtml(item.equipmentCode)}">Dossier</button>
      </div>
    </article>
  `;
}

function workshopStatusAllowed(status) {
  return roleCanManageDirectionScope() || !["pret_livraison", "restitue"].includes(status);
}

function workshopOrderItemDetail(order, item) {
  const suggested = workshopSuggestedNextStatus(item.status);
  const nextStatus = workshopStatusAllowed(suggested) ? suggested : null;
  return `
    <section class="workshop-item-focus">
      <div class="workshop-focus-head">
        <div>
          <span class="section-kicker">Traitement individuel</span>
          <strong>${escapeHtml(item.equipmentCode || "-")}</strong>
          <small>${escapeHtml([item.equipmentType, item.brand, item.capacity].filter(Boolean).join(" · ") || "-")}</small>
        </div>
        <span class="eaie-risk ${workshopStatusTone(item.status)}">${escapeHtml(workshopStatusLabel(item.status))}</span>
      </div>
      ${workshopOrderItemFlow(item.status)}
      <form class="workshop-item-form" id="workshopOrderItemForm">
        <input type="hidden" name="itemId" value="${escapeHtml(item.id)}">
        <label>Étape
          <select name="status">
            ${Object.entries(WORKSHOP_STATUSES).filter(([value]) => value === item.status || workshopStatusAllowed(value)).map(([value, label]) => `<option value="${value}" ${item.status === value ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}
          </select>
        </label>
        <label class="full">Diagnostic<textarea name="diagnostic" placeholder="Constat technique, défauts observés, décision">${escapeHtml(item.diagnostic || "")}</textarea></label>
        <label class="full">Travaux réalisés<textarea name="operations" placeholder="Recharge, réparation, nettoyage, remplacement, remise en conformité">${escapeHtml(item.operations || "")}</textarea></label>
        <label class="full">Pièces utilisées<textarea name="partsUsed" placeholder="Pièces et consommables utilisés, quantités, références">${escapeHtml(item.partsUsed || "")}</textarea></label>
        <label class="full">Essais réalisés<textarea name="testsDone" placeholder="Pesée, étanchéité, pression, déclenchement, contrôle fonctionnel">${escapeHtml(item.testsDone || "")}</textarea></label>
        <label class="full">Contrôle final<textarea name="finalControl" placeholder="Résultat final, conformité, réserve ou décision de mise hors service">${escapeHtml(item.finalControl || "")}</textarea></label>
        <div class="workshop-item-actions full">
          ${nextStatus ? `<button type="button" class="secondary" data-workshop-item-next-status="${escapeHtml(nextStatus)}">Passer à: ${escapeHtml(workshopStatusLabel(nextStatus))}</button>` : ""}
          <button type="submit">Enregistrer le traitement</button>
        </div>
        <p id="workshopOrderItemMessage" role="status" aria-live="polite"></p>
      </form>
    </section>
  `;
}

function workshopOrderItemFlow(currentStatus) {
  const flow = ["reception", "diagnostic", "recharge", "reparation", "essai", "controle_qualite", "pret_livraison", "restitue"];
  const currentIndex = flow.includes(currentStatus) ? flow.indexOf(currentStatus) : 0;
  return `
    <div class="workshop-item-flow">
      ${flow.map((status, index) => `<span class="${index < currentIndex ? "done" : index === currentIndex ? "active" : ""}">${escapeHtml(workshopStatusLabel(status))}</span>`).join("")}
    </div>
  `;
}

function workshopSuggestedNextStatus(status) {
  return ({
    reception: "diagnostic",
    diagnostic: "recharge",
    recharge: "essai",
    reparation: "essai",
    attente_pieces: "reparation",
    essai: "controle_qualite",
    controle_qualite: "pret_livraison",
    pret_livraison: "restitue"
  })[status] || "";
}

function workshopMiniQueue(title, items) {
  return `
    <section class="panel stack">
      <div class="toolbar"><strong>${escapeHtml(title)} (${items.length})</strong></div>
      ${items.map((item) => `
        <div class="mini-row">
          <strong>${escapeHtml(item.equipmentCode)}</strong>
          <span>${escapeHtml(item.equipmentType)} · ${escapeHtml(item.capacity || "-")}</span>
        </div>
      `).join("") || `<p class="muted">Aucun élément.</p>`}
    </section>
  `;
}

function workshopClientSiteFields(prefix) {
  const clients = (state.clients || []).filter((client) => client.active !== false)
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  return `
    <input type="hidden" name="clientName" id="${prefix}ClientName">
    <input type="hidden" name="siteAddress" id="${prefix}SiteAddress">
    <label>Client<select name="clientId" id="${prefix}ClientSelect" required>
      <option value="">Sélectionner un client</option>
      ${clients.map((client) => `<option value="${escapeHtml(client.id)}">${escapeHtml(client.name)}</option>`).join("")}
      <option value="__other">Autre client / non référencé</option>
    </select></label>
    <label>Site<select name="siteId" id="${prefix}SiteSelect" disabled><option value="">Choisir d’abord le client</option></select></label>
    <label class="is-hidden" id="${prefix}ClientOtherWrap">Nom du client<input id="${prefix}ClientOther" disabled></label>
    <label class="is-hidden" id="${prefix}SiteOtherWrap">Site / adresse<input id="${prefix}SiteOther" disabled></label>
  `;
}

function bindWorkshopClientSiteSelectors(prefix) {
  const field = (suffix) => document.getElementById(`${prefix}${suffix}`);
  const clientSelect = field("ClientSelect");
  const siteSelect = field("SiteSelect");
  if (!clientSelect || !siteSelect) return;
  const sync = () => {
    const client = state.clients.find((entry) => entry.id === clientSelect.value);
    const site = state.sites.find((entry) => entry.id === siteSelect.value);
    for (const kind of ["Client", "Site"]) {
      const manual = field(`${kind}Select`).value === "__other";
      field(`${kind}OtherWrap`).classList.toggle("is-hidden", !manual);
      field(`${kind}Other`).disabled = !manual;
      field(`${kind}Other`).required = manual;
    }
    field("ClientName").value = clientSelect.value === "__other" ? field("ClientOther").value.trim() : client?.name || "";
    field("SiteAddress").value = siteSelect.value === "__other" ? field("SiteOther").value.trim() : site?.name || site?.address || "";
  };
  clientSelect.addEventListener("change", () => {
    const client = state.clients.find((entry) => entry.id === clientSelect.value);
    const sites = (state.sites || []).filter((site) => site.active !== false && client && site.clientId === client.id)
      .sort((a, b) => String(a.name || a.address).localeCompare(String(b.name || b.address), "fr"));
    siteSelect.disabled = !clientSelect.value;
    siteSelect.innerHTML = `<option value="">Site non précisé</option>${sites.map((site) => `<option value="${escapeHtml(site.id)}">${escapeHtml(site.name || site.address)}</option>`).join("")}<option value="__other">Autre site / adresse libre</option>`;
    field("SiteOther").value = "";
    sync();
  });
  siteSelect.addEventListener("change", sync);
  field("ClientOther").addEventListener("input", sync);
  field("SiteOther").addEventListener("input", sync);
  sync();
}

function workshopBatchModalHtml(canManage) {
  if (!roleCanManageDirectionScope()) return "";
  const technicians = state.workshopTechnicians || [];
  return `
    <div class="modal-backdrop" data-close-workshop-batch>
      <section class="modal-card workshop-batch-modal" role="dialog" aria-modal="true" aria-label="Nouvelle réception atelier par lot">
        <div class="modal-head">
          <div><span class="section-kicker">Atelier SCR</span><h3>Nouvelle réception atelier</h3></div>
          <button type="button" class="secondary icon" data-close-workshop-batch>×</button>
        </div>
        <form class="stack" id="workshopBatchForm">
          <div class="form-grid">
            <label>Date réception<input name="receivedDate" type="date" required value="${new Date().toISOString().slice(0, 10)}"></label>
            <label>Technicien responsable
              ${canManage ? `<select name="assignedUserId"><option value="">Non affecté</option>${technicians.map((user) => `<option value="${escapeHtml(user.id)}">${escapeHtml(user.name)}</option>`).join("")}</select>` : `<input type="hidden" name="assignedUserId" value="${escapeHtml(state.user.id)}"><input disabled value="${escapeHtml(state.user.name)}">`}
            </label>
            ${workshopClientSiteFields("workshopBatch")}
            <label class="full">Bon de retrait / décharge client<select name="pickupId" id="workshopPickupSelect"><option value="">Sans bon associé</option></select></label>
            <p class="full muted" id="workshopPickupMessage" role="status"></p>
            <label>Type équipement<input name="equipmentType" required value="Extincteur"></label>
            <label>Capacité commune<input name="capacity" placeholder="ABC 6 kg, CO2 5 kg..."></label>
            <label class="full">Motif<textarea name="reason" required placeholder="Recharge, contrôle annuel, réparation..."></textarea></label>
            <label class="full">Code ou lien QR de l’équipement<input id="workshopBatchQr" autocomplete="off" placeholder="EXT-BBLOME-S1-025"></label>
            <div class="full row-actions">
              <button type="button" class="secondary" data-workshop-qr-photo="workshopQrCamera">Prendre une photo du QR</button>
              <button type="button" class="secondary" data-workshop-qr-photo="workshopQrFile">Choisir une photo</button>
              <input id="workshopQrCamera" type="file" accept="image/*" capture="environment" hidden>
              <input id="workshopQrFile" type="file" accept="image/*" hidden>
            </div>
            <div class="full"><button type="button" class="secondary" id="addWorkshopBatchQr">Rechercher et ajouter</button><p id="workshopBatchQrMessage" role="status" aria-live="polite"></p></div>
            <label class="full">Équipements du lot<textarea name="equipmentCodesText" required rows="5" placeholder="Un code par ligne"></textarea></label>
            <label class="full">Observations générales<textarea name="observations" placeholder="Informations communes au lot"></textarea></label>
          </div>
          <div class="modal-actions">
            <button type="button" class="secondary" data-close-workshop-batch>Annuler</button>
            <button type="submit">Créer l’ordre atelier</button>
          </div>
          <p id="workshopBatchMessage"></p>
        </form>
      </section>
    </div>
  `;
}

function workshopLegacyEditorHtml(edit, canManage) {
  return `
    <div class="modal-backdrop" data-close-workshop-editor>
      <section class="modal-card workshop-batch-modal" role="dialog" aria-modal="true" aria-label="Fiche atelier individuelle">
        <div class="modal-head">
          <div><span class="section-kicker">Fiche individuelle</span><h3>${escapeHtml(edit.workOrderNumber)}</h3></div>
          <button type="button" class="secondary icon" data-close-workshop-editor>×</button>
        </div>
        <form class="stack" id="workshopForm">
          <input type="hidden" name="id" value="${escapeHtml(edit.id)}">
          ${workshopProcessFields(edit, canManage)}
          <div class="toolbar">
            <button type="button" class="secondary" data-print-workshop="${escapeHtml(edit.id)}">Exporter PDF</button>
            <button type="submit">Enregistrer</button>
          </div>
          <p id="workshopMessage"></p>
        </form>
      </section>
    </div>
  `;
}

function workshopFormFields(item = {}, canManage = false) {
  const technicians = state.workshopTechnicians || [];
  if (item?.id) return workshopProcessFields(item, canManage);
  if (!roleCanManageDirectionScope()) return "";
  const technicianAssignment = canManage && technicians.length
    ? `<select name="assignedUserId"><option value="">Non affecte</option>${technicians.map((user) => `<option value="${escapeHtml(user.id)}">${escapeHtml(user.name)}</option>`).join("")}</select>`
    : `<input type="hidden" name="assignedUserId" value="${escapeHtml(state.user.id)}"><input disabled value="${escapeHtml(state.user.name)}">`;
  return `
    <div class="form-grid">
      <input type="hidden" name="equipmentAssetId" id="workshopEquipmentAssetId">
      <label class="full">QR Code / No identification permanent
        <div class="inline-field">
          <input name="equipmentId" id="workshopAssetCode" required placeholder="Ex: EXT-AGL-001">
          <button type="button" class="secondary" id="lookupWorkshopAsset">Rechercher</button>
        </div>
      </label>
      <div class="full info-strip" id="workshopAssetLookup">Scannez ou saisissez l'identifiant unique. Si l'equipement existe, les donnees seront reprises automatiquement.</div>
      <label>Date reception<input name="receivedDate" type="date" required value="${new Date().toISOString().slice(0, 10)}"></label>
      <label>Technicien affecte${technicianAssignment}</label>
      ${workshopClientSiteFields("workshop")}
      <label>Type equipement<input name="equipmentType" id="workshopEquipmentType" required placeholder="Extincteur, RIA, SSI..."></label>
      <label>Marque<input name="brand" id="workshopBrand" placeholder="Marque"></label>
      <label>Capacite<input name="capacity" id="workshopCapacity" placeholder="6 kg, CO2 5 kg, DN25..."></label>
      <label class="full">Motif reception<textarea name="reason" required placeholder="Recharge, controle, reparation, remise en conformite..."></textarea></label>
      <label class="full">Etat apparent<textarea name="apparentState" placeholder="Etat visuel a l'arrivee, accessoires manquants, dommage apparent"></textarea></label>
      <label>Photos avant<input id="workshopBeforePhotos" type="file" accept="image/*" multiple></label>
      <label class="full">Fichiers atelier<input id="workshopAttachments" type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" multiple></label>
    </div>
  `;
}

function workshopProcessFields(item = {}, canManage = false) {
  return `
    <div class="form-grid">
      <div class="full info-strip">
        <strong>${escapeHtml(item.equipmentId || item.qrCode || "-")}</strong>
        <span>${escapeHtml(item.clientName)} - ${escapeHtml(item.siteAddress || "-")} - ${escapeHtml(item.equipmentType)} ${escapeHtml(item.brand || "")} ${escapeHtml(item.capacity || "")}</span>
      </div>
      <label>Date reception<input name="receivedDate" type="date" value="${escapeHtml(item.receivedDate || "")}" disabled></label>
      <label>Statut
        <select name="status">
          ${Object.entries(WORKSHOP_STATUSES).map(([value, label]) => `<option value="${value}" ${item.status === value ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}
        </select>
      </label>
      <label class="full">Motif reception<textarea name="reason">${escapeHtml(item.reason || "")}</textarea></label>
      <label class="full">Etat apparent<textarea name="apparentState">${escapeHtml(item.apparentState || "")}</textarea></label>
      <label class="full">Diagnostic<textarea name="diagnostic" placeholder="Constat technique apres reception">${escapeHtml(item.diagnostic || "")}</textarea></label>
      <label class="full">Travaux realises<textarea name="operations" placeholder="Recharge, reparation, remplacement, nettoyage...">${escapeHtml(item.operations || "")}</textarea></label>
      <label class="full">Pieces utilisees / remplacees<textarea name="partsUsed" placeholder="Pieces, consommables, quantites">${escapeHtml(item.partsUsed || "")}</textarea></label>
      ${workshopPartsPicker(item)}
      <label class="full">Essais realises<textarea name="testsDone" placeholder="Essais pression, pesee, controle fuite, fonctionnement">${escapeHtml(item.testsDone || "")}</textarea></label>
      <label class="full">Controle final<textarea name="finalControl" placeholder="Resultat final et decision qualite">${escapeHtml(item.finalControl || "")}</textarea></label>
      ${workshopPhotoPreview(item, "Photos avant", "before", item.beforePhotos)}
      ${workshopPhotoPreview(item, "Photos apres", "after", item.afterPhotos)}
      ${workshopAttachmentPreview("Fichiers atelier", item.attachments)}
      <label>Photos apres<input id="workshopAfterPhotos" type="file" accept="image/*" multiple></label>
      <label class="full">Ajouter fichiers atelier<input id="workshopAttachments" type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" multiple></label>
      ${canManage ? `<label class="check"><input name="quoteRequired" type="checkbox" ${item.quoteRequired ? "checked" : ""}><span>Devis a preparer</span></label><label class="check"><input name="invoiceRequired" type="checkbox" ${item.invoiceRequired ? "checked" : ""}><span>Facture a preparer</span></label>` : ""}
    </div>
  `;
}

function workshopPartsPicker(item = {}) {
  if (!state.spareParts.length) return `<div class="full info-strip">Aucune piece detachee configuree. La comptabilite peut creer le stock dans Comptabilite > Pieces.</div>`;
  const used = new Map((item.partsUsedItems || []).map((part) => [part.partId, Number(part.quantity || 0)]));
  return `
    <div class="full stack">
      <strong>Pieces detachees utilisees</strong>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Reference</th><th>Designation</th><th>Compatibilite</th><th>Stock</th><th>Quantite utilisee</th></tr></thead>
          <tbody>
            ${state.spareParts.map((part) => `
              <tr>
                <td>${escapeHtml(part.reference)}</td>
                <td>${escapeHtml(part.designation)}</td>
                <td>${escapeHtml(part.compatibility || "-")}</td>
                <td><span class="eaie-risk ${part.isLowStock ? "bad" : "ok"}">${escapeHtml(String(part.stockQty ?? 0))}</span></td>
                <td><input data-workshop-part-id="${escapeHtml(part.id)}" type="number" min="0" step="1" value="${escapeHtml(used.get(part.id) || 0)}"></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function workshopPhotoPreview(item, title, section, photos = []) {
  if (!Array.isArray(photos) || !photos.length) return "";
  return `
    <div class="full">
      <strong>${escapeHtml(title)}</strong>
      <div class="photo-preview">
        ${photos.map((photo, index) => {
          const url = `/api/workshop/${encodeURIComponent(item.id)}/photo/${section}/${index}`;
          return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener"><img src="${escapeHtml(url)}" alt="${escapeHtml(title)} ${index + 1}" loading="lazy"></a>`;
        }).join("")}
      </div>
    </div>
  `;
}

function workshopAttachmentPreview(title, files = []) {
  if (!Array.isArray(files) || !files.length) return "";
  return `
    <div class="full">
      <strong>${escapeHtml(title)}</strong>
      ${renderAttachmentList(files)}
    </div>
  `;
}

function bindWorkshop() {
  bindWorkshopClientSiteSelectors("workshop");
  bindWorkshopClientSiteSelectors("workshopBatch");
  bindWorkshopPickupSelector();
  document.querySelector("#workshopForm")?.addEventListener("submit", saveWorkshopItem);
  document.querySelector("#workshopBatchForm")?.addEventListener("submit", saveWorkshopBatch);
  document.querySelector("#addWorkshopBatchQr")?.addEventListener("click", addWorkshopBatchQr);
  document.querySelectorAll("[data-workshop-qr-photo]").forEach(button => {
    button.addEventListener("click", () => document.getElementById(button.dataset.workshopQrPhoto)?.click());
  });
  ["workshopQrCamera", "workshopQrFile"].forEach(id => {
    document.getElementById(id)?.addEventListener("change", readWorkshopQrPhoto);
  });
  document.querySelector("#workshopBatchQr")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addWorkshopBatchQr();
    }
  });
  document.querySelector("#newWorkshopBatch")?.addEventListener("click", () => {
    if (!roleCanManageDirectionScope()) return;
    state.workshopBatchModal = true;
    renderWorkshop();
  });
  document.querySelectorAll("[data-close-workshop-batch]").forEach((element) => {
    element.addEventListener("click", () => {
      state.workshopBatchModal = false;
      renderWorkshop();
    });
  });
  document.querySelector(".workshop-batch-modal")?.addEventListener("click", (event) => event.stopPropagation());
  document.querySelectorAll("[data-workshop-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      state.workshopTab = button.dataset.workshopTab;
      renderWorkshop();
    });
  });
  document.querySelectorAll("[data-workshop-status-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      state.workshopStatusFilter = button.dataset.workshopStatusFilter || "";
      state.selectedWorkshopOrderId = "";
      state.workshopTab = "orders";
      renderWorkshop();
    });
  });
  document.querySelector("[data-reset-workshop-filter]")?.addEventListener("click", () => {
    state.workshopStatusFilter = "";
    renderWorkshop();
  });
  document.querySelectorAll("[data-open-workshop-order]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedWorkshopOrderId = button.dataset.openWorkshopOrder;
      state.selectedWorkshopItemIds = [];
      state.selectedWorkshopOrderItemId = button.dataset.focusWorkshopItem || "";
      if (state.selectedWorkshopOrderItemId) state.selectedWorkshopItemIds = [state.selectedWorkshopOrderItemId];
      renderWorkshop();
      document.querySelector(".workshop-item-focus")?.scrollIntoView({ block: "start" });
    });
  });
  document.querySelector("[data-close-workshop-detail]")?.addEventListener("click", () => {
    state.selectedWorkshopOrderId = "";
    state.selectedWorkshopOrderItemId = "";
    renderWorkshop();
  });
  document.querySelector("[data-select-all-workshop-items]")?.addEventListener("change", (event) => {
    const order = state.workshopOrders.find((item) => item.id === state.selectedWorkshopOrderId);
    state.selectedWorkshopItemIds = event.currentTarget.checked ? (order?.items || []).map((item) => item.id) : [];
    renderWorkshop();
  });
  document.querySelectorAll("[data-workshop-item-check]").forEach((input) => {
    input.addEventListener("change", () => {
      const selected = new Set(state.selectedWorkshopItemIds);
      if (input.checked) selected.add(input.dataset.workshopItemCheck);
      else selected.delete(input.dataset.workshopItemCheck);
      state.selectedWorkshopItemIds = [...selected];
      if (input.checked) state.selectedWorkshopOrderItemId = input.dataset.workshopItemCheck;
      renderWorkshop();
    });
  });
  document.querySelectorAll("[data-select-workshop-order-item]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedWorkshopOrderItemId = button.dataset.selectWorkshopOrderItem;
      const selected = new Set(state.selectedWorkshopItemIds);
      selected.add(state.selectedWorkshopOrderItemId);
      state.selectedWorkshopItemIds = [...selected];
      renderWorkshop();
      document.querySelector(".workshop-item-focus")?.scrollIntoView({ block: "start" });
    });
  });
  document.querySelector("#workshopOrderItemForm")?.addEventListener("submit", saveWorkshopOrderItemDetail);
  document.querySelectorAll("[data-workshop-item-next-status]").forEach((button) => {
    button.addEventListener("click", () => {
      const select = document.querySelector("#workshopOrderItemForm [name='status']");
      if (select) select.value = button.dataset.workshopItemNextStatus;
      document.querySelector("#workshopOrderItemForm")?.requestSubmit();
    });
  });
  document.querySelectorAll("[data-bulk-workshop-status]").forEach((button) => {
    button.addEventListener("click", () => applyWorkshopBulkStatus(button.dataset.bulkWorkshopStatus));
  });
  document.querySelector("#workshopBulkTechnician")?.addEventListener("change", event => {
    state.workshopAssignmentUserId = event.currentTarget.value;
  });
  document.querySelectorAll("[data-bulk-workshop-assign]").forEach(button => {
    button.addEventListener("click", () => applyWorkshopBulkAssignment(button.dataset.bulkWorkshopAssign === "all"));
  });
  document.querySelectorAll("[data-open-equipment-scrqr]").forEach((button) => {
    button.addEventListener("click", () => {
      state.scrQrAssetId = button.dataset.openEquipmentScrqr;
      state.view = "scrqr";
      renderShell();
    });
  });
  document.querySelector("#scanWorkshopQr")?.addEventListener("click", async () => {
    const code = prompt("Scannez ou saisissez le QR / code équipement :");
    if (!code) return;
    const normalized = normalizeLookupCode(code);
    const match = state.workshopOrderItems.find((item) => item.equipmentCode === normalized);
    if (match) {
      state.selectedWorkshopOrderId = match.orderId;
      state.selectedWorkshopItemIds = [match.id];
      state.selectedWorkshopOrderItemId = match.id;
      renderWorkshop();
    } else if (roleCanManageDirectionScope()) {
      state.workshopBatchModal = true;
      renderWorkshop();
      setTimeout(() => {
        const input = document.querySelector("[name='equipmentCodesText']");
        if (input) input.value = normalized;
      }, 0);
    } else {
      alert("Cet équipement ne figure pas dans vos lots atelier. Contactez la Direction pour sa réception ou son affectation.");
    }
  });
  document.querySelector("#lookupWorkshopAsset")?.addEventListener("click", lookupWorkshopEquipment);
  document.querySelector("#workshopAssetCode")?.addEventListener("change", lookupWorkshopEquipment);
  document.querySelector("#cancelWorkshopEdit")?.addEventListener("click", () => {
    state.workshopEditId = "";
    renderWorkshop();
  });
  document.querySelectorAll("[data-edit-workshop]").forEach((button) => {
    button.addEventListener("click", () => {
      state.workshopEditId = button.dataset.editWorkshop;
      renderWorkshop();
    });
  });
  document.querySelectorAll("[data-close-workshop-editor]").forEach((element) => {
    element.addEventListener("click", () => {
      state.workshopEditId = "";
      renderWorkshop();
    });
  });
  document.querySelectorAll("[data-workshop-opportunity]").forEach((button) => {
    button.addEventListener("click", () => createWorkshopOpportunity(button.dataset.workshopOpportunity));
  });
  document.querySelectorAll("[data-print-workshop]").forEach((button) => {
    button.addEventListener("click", () => {
      window.open(`/api/workshop/${encodeURIComponent(button.dataset.printWorkshop)}/print?print=1`, "_blank", "noopener");
    });
  });
}

async function bindWorkshopPickupSelector() {
  const select = document.querySelector("#workshopPickupSelect");
  const clientSelect = document.querySelector("#workshopBatchClientSelect");
  const message = document.querySelector("#workshopPickupMessage");
  if (!select || !clientSelect) return;
  try {
    select.disabled = true;
    const { pickups } = await api("/api/workshop-pickups?summary=1");
    if (!select.isConnected) return;
    const refresh = () => {
      const clientName = document.querySelector("#workshopBatchClientName").value;
      const matches = pickups.filter((pickup) => normalizeSearch(pickup.clientName) === normalizeSearch(clientName));
      select.innerHTML = `<option value="">Sans bon associé</option>${matches.map((pickup) => `<option value="${escapeHtml(pickup.id)}">${escapeHtml(pickup.pickupNumber)} · ${escapeHtml(pickup.pickupDate)} · ${escapeHtml(pickup.siteAddress || "Site non précisé")}</option>`).join("")}`;
      select.disabled = !matches.length;
      message.textContent = clientName && !matches.length ? "Aucun bon de retrait disponible pour ce client." : "";
    };
    clientSelect.addEventListener("change", refresh);
    document.querySelector("#workshopBatchClientOther")?.addEventListener("input", refresh);
    refresh();
  } catch (error) {
    message.textContent = `Bons de retrait indisponibles : ${error.message}`;
  }
}

async function lookupWorkshopEquipment() {
  const codeInput = document.querySelector("#workshopAssetCode");
  const message = document.querySelector("#workshopAssetLookup");
  const code = codeInput?.value.trim();
  if (!code || !message) return;
  message.textContent = "Recherche de la fiche equipement...";
  try {
    const { asset, lastWorkshop } = await api(`/api/equipment-assets/lookup?code=${encodeURIComponent(code)}`);
    if (!asset) {
      document.querySelector("#workshopEquipmentAssetId").value = "";
      message.innerHTML = `<strong>Nouvel equipement</strong><span>Aucune fiche existante. Completez client, site, type, marque et capacite pour creer la fiche permanente.</span>`;
      return;
    }
    document.querySelector("#workshopEquipmentAssetId").value = asset.id || "";
    const client = state.clients.find((entry) => entry.id === asset.clientId)
      || state.clients.find((entry) => normalizeSearch(entry.name) === normalizeSearch(asset.clientName));
    const clientSelect = document.querySelector("#workshopClientSelect");
    clientSelect.value = client?.id || "__other";
    document.querySelector("#workshopClientOther").value = asset.clientName || "";
    clientSelect.dispatchEvent(new Event("change"));
    const site = state.sites.find((entry) => entry.clientId === client?.id && (entry.id === asset.siteId || (asset.siteAddress && [entry.name, entry.address].includes(asset.siteAddress))));
    const siteSelect = document.querySelector("#workshopSiteSelect");
    siteSelect.value = site?.id || (asset.siteAddress ? "__other" : "");
    document.querySelector("#workshopSiteOther").value = asset.siteAddress || "";
    siteSelect.dispatchEvent(new Event("change"));
    document.querySelector("#workshopEquipmentType").value = asset.equipmentType || "";
    document.querySelector("#workshopBrand").value = asset.brand || "";
    document.querySelector("#workshopCapacity").value = asset.capacity || "";
    const historyText = asset.history?.length ? `${asset.history.length} evenement(s) historique` : "Historique vide";
    const lastText = lastWorkshop ? `Derniere intervention: ${lastWorkshop.workOrderNumber} - ${workshopStatusLabel(lastWorkshop.status)} (${lastWorkshop.receivedDate})` : "Aucune intervention atelier precedente";
    message.innerHTML = `<strong>Fiche equipement retrouvee</strong><span>${escapeHtml(asset.clientName)} - ${escapeHtml(asset.equipmentType)} ${escapeHtml(asset.brand || "")} ${escapeHtml(asset.capacity || "")}. ${escapeHtml(lastText)}. ${escapeHtml(historyText)}.</span>`;
  } catch (error) {
    message.innerHTML = `<strong>Recherche impossible</strong><span>${escapeHtml(error.message)}</span>`;
  }
}

async function saveWorkshopOrderItemDetail(event) {
  event.preventDefault();
  const message = document.querySelector("#workshopOrderItemMessage");
  const form = event.currentTarget;
  if (form.dataset.saving === "1") return;
  form.dataset.saving = "1";
  const payload = Object.fromEntries(new FormData(form));
  const buttons = [...form.querySelectorAll("button")];
  buttons.forEach(button => { button.disabled = true; });
  message.textContent = "Enregistrement en cours…";
  const itemId = payload.itemId;
  try {
    await api(`/api/workshop-order-items/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
    await refreshWorkshopData();
    state.selectedWorkshopOrderItemId = itemId;
    const item = state.workshopOrderItems.find((entry) => entry.id === itemId);
    if (item) state.selectedWorkshopOrderId = item.orderId;
    renderWorkshop();
    const confirmation = document.querySelector("#workshopOrderItemMessage");
    if (confirmation) confirmation.textContent = "Traitement enregistré.";
  } catch (error) {
    if (message) {
      message.className = "error";
      message.textContent = error.message;
    }
  } finally {
    form.dataset.saving = "0";
    buttons.forEach(button => { button.disabled = false; });
  }
}

async function saveWorkshopItem(event) {
  event.preventDefault();
  const message = document.querySelector("#workshopMessage");
  const payload = Object.fromEntries(new FormData(event.currentTarget));
  const id = payload.id;
  if (!id && !roleCanManageDirectionScope()) {
    message.textContent = "La réception atelier est réservée à la Direction et aux administrateurs.";
    return;
  }
  const beforeFiles = [...(document.querySelector("#workshopBeforePhotos")?.files || [])].slice(0, 4);
  const afterFiles = [...(document.querySelector("#workshopAfterPhotos")?.files || [])].slice(0, 4);
  const attachmentFiles = [...(document.querySelector("#workshopAttachments")?.files || [])].slice(0, 10);
  payload.partsUsedItems = [...document.querySelectorAll("[data-workshop-part-id]")]
    .map((input) => ({ partId: input.dataset.workshopPartId, quantity: Number(input.value || 0) }))
    .filter((item) => item.quantity > 0);
  try {
    if (beforeFiles.length) payload.beforePhotos = uniqueMediaValues(await readFiles(beforeFiles, fileToDataUrl)).slice(0, 4);
    if (afterFiles.length) payload.afterPhotos = uniqueMediaValues(await readFiles(afterFiles, fileToDataUrl)).slice(0, 4);
    if (attachmentFiles.length) payload.attachments = uniqueAttachments(await readFiles(attachmentFiles, fileToAttachment)).slice(0, 10);
    await api(id ? `/api/workshop/${encodeURIComponent(id)}` : "/api/workshop", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    await refreshWorkshopData();
    state.spareParts = (await api("/api/spare-parts")).parts;
    state.workshopEditId = "";
    renderWorkshop();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

let workshopQrDecoderPromise;
function loadWorkshopQrDecoder() {
  if (typeof window.jsQR === "function") return Promise.resolve(window.jsQR);
  if (!workshopQrDecoderPromise) {
    workshopQrDecoderPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/terrain/vendor/jsQR.js";
      script.onload = () => typeof window.jsQR === "function" ? resolve(window.jsQR) : reject(new Error("Lecteur QR indisponible."));
      script.onerror = () => { script.remove(); reject(new Error("Lecteur QR indisponible. Saisissez le code manuellement.")); };
      document.head.appendChild(script);
    }).catch(error => { workshopQrDecoderPromise = null; throw error; });
  }
  return workshopQrDecoderPromise;
}

async function decodeWorkshopQrPhoto(photo, decode, isActive = () => true) {
  const width = photo.naturalWidth;
  const height = photo.naturalHeight;
  const regions = [
    [0, 0, width, height, 1000],
    [0, 0, width, height, 2000]
  ];
  // Overlapping crops retain small label details lost by whole-photo resizing.
  const size = Math.min(Math.min(width, height), Math.max(width, height) / 3);
  for (const y of [0, 0.5, 1]) {
    for (const x of [0, 0.5, 1]) regions.push([x * (width - size), y * (height - size), size, size, 1600]);
  }
  const canvas = document.createElement("canvas");
  try {
    for (const [x, y, w, h, limit] of regions) {
      if (!isActive()) return null;
      await new Promise(resolve => setTimeout(resolve, 0));
      const scale = Math.min(1, limit / Math.max(w, h));
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(photo, x, y, w, h, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const result = decode(pixels.data, canvas.width, canvas.height, { inversionAttempts: "attemptBoth" });
      if (result?.data) return result;
    }
    return null;
  } finally { canvas.width = canvas.height = 0; }
}

async function readWorkshopQrPhoto(event) {
  const file = event.currentTarget.files?.[0];
  event.currentTarget.value = "";
  if (!file) return;
  const input = document.querySelector("#workshopBatchQr");
  const message = document.querySelector("#workshopBatchQrMessage");
  const buttons = [...document.querySelectorAll("[data-workshop-qr-photo], #addWorkshopBatchQr")];
  if (!input || buttons.some(button => button.disabled)) return;
  buttons.forEach(button => { button.disabled = true; });
  message.textContent = "Lecture du QR sur la photo…";
  const url = URL.createObjectURL(file);
  try {
    if (file.size > 25 * 1024 * 1024) throw new Error("Photo trop volumineuse (25 Mo maximum). Saisissez le code manuellement.");
    const decode = await loadWorkshopQrDecoder();
    const photo = new Image();
    await new Promise((resolve, reject) => {
      photo.onload = resolve;
      photo.onerror = () => reject(new Error("Photo illisible. Essayez une photo JPEG ou saisissez le code manuellement."));
      photo.src = url;
    });
    const result = await decodeWorkshopQrPhoto(photo, decode, () => input.isConnected);
    if (!input.isConnected) return;
    if (!result?.data) throw new Error("QR non détecté. Reprenez une photo nette et rapprochée, ou saisissez le code manuellement.");
    input.value = result.data;
    buttons.forEach(button => { button.disabled = false; });
    await addWorkshopBatchQr();
  } catch (error) {
    if (input.isConnected) message.textContent = error.message;
  } finally {
    URL.revokeObjectURL(url);
    buttons.forEach(button => { button.disabled = false; });
  }
}

async function addWorkshopBatchQr() {
  const input = document.querySelector("#workshopBatchQr");
  const codes = document.querySelector("#workshopBatchForm [name='equipmentCodesText']");
  const message = document.querySelector("#workshopBatchQrMessage");
  const button = document.querySelector("#addWorkshopBatchQr");
  if (!input || !codes || button.disabled) return;
  const code = input.value.trim();
  if (!code) { message.textContent = "Saisissez le code ou collez le lien QR."; input.focus(); return; }
  button.disabled = true;
  message.textContent = "Recherche de l’équipement…";
  try {
    const { asset } = await api(`/api/equipment-assets/lookup?code=${encodeURIComponent(code)}`);
    if (!asset) throw new Error("Équipement introuvable. Vérifiez son code dans le registre.");
    if (!input.isConnected) return;
    const clientId = document.querySelector("#workshopBatchClientSelect").value;
    const clientName = document.querySelector("#workshopBatchClientName").value;
    const siteId = document.querySelector("#workshopBatchSiteSelect").value;
    if (!clientName) throw new Error("Sélectionnez d’abord le client et son site.");
    if ((asset.clientId && asset.clientId !== clientId) || (!asset.clientId && normalizeSearch(asset.clientName) !== normalizeSearch(clientName))) {
      throw new Error("Cet équipement appartient à un autre client.");
    }
    if (siteId && siteId !== "__other" && asset.siteId && asset.siteId !== siteId) throw new Error("Cet équipement appartient à un autre site.");
    const values = codes.value.split(/[\n,;]+/).map(normalizeLookupCode).filter(Boolean);
    if (values.includes(normalizeLookupCode(asset.assetCode))) throw new Error("Cet équipement figure déjà dans le lot.");
    codes.value = [...values, asset.assetCode].join("\n");
    codes.dispatchEvent(new Event("input", { bubbles: true }));
    message.textContent = `${asset.assetCode} ajouté · ${[asset.equipmentType, asset.capacity, asset.clientName].filter(Boolean).join(" · ")}`;
    input.value = "";
    input.focus();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function saveWorkshopBatch(event) {
  event.preventDefault();
  if (!roleCanManageDirectionScope()) return;
  const message = document.querySelector("#workshopBatchMessage");
  const submit = event.currentTarget.querySelector('[type="submit"]');
  if (submit?.disabled) return;
  if (submit) submit.disabled = true;
  try {
    const result = await api("/api/workshop-orders", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget)))
    });
    await refreshWorkshopData();
    state.workshopBatchModal = false;
    state.selectedWorkshopOrderId = result.order.id;
    state.selectedWorkshopItemIds = [];
    renderWorkshop();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  } finally {
    if (submit) submit.disabled = false;
  }
}

async function applyWorkshopBulkStatus(status) {
  const order = state.workshopOrders.find((item) => item.id === state.selectedWorkshopOrderId);
  if (!order) return;
  if (!state.selectedWorkshopItemIds.length) {
    alert("Sélectionnez au moins un équipement du lot.");
    return;
  }
  const label = workshopStatusLabel(status);
  if (!confirm(`Appliquer "${label}" à ${state.selectedWorkshopItemIds.length} équipement(s) ?`)) return;
  try {
    await api(`/api/workshop-orders/${encodeURIComponent(order.id)}/bulk-status`, {
      method: "POST",
      body: JSON.stringify({ status, itemIds: state.selectedWorkshopItemIds })
    });
    await refreshWorkshopData();
    state.selectedWorkshopItemIds = [];
    renderWorkshop();
  } catch (error) {
    alert(error.message);
  }
}

async function applyWorkshopBulkAssignment(entireLot = false) {
  const order = state.workshopOrders.find((item) => item.id === state.selectedWorkshopOrderId);
  const assignedUserId = document.querySelector("#workshopBulkTechnician")?.value || "";
  if (!order) return;
  const itemIds = (order.items || []).filter(item => entireLot || state.selectedWorkshopItemIds.includes(item.id)).map(item => item.id);
  if (!itemIds.length) {
    alert("Sélectionnez au moins un équipement du lot.");
    return;
  }
  if (!assignedUserId) {
    alert("Sélectionnez un technicien.");
    return;
  }
  const technician = (state.workshopTechnicians || []).find((user) => user.id === assignedUserId);
  if (!confirm(`Affecter ${itemIds.length} équipement(s) à ${technician?.name || "ce technicien"} ?`)) return;
  const buttons = [...document.querySelectorAll("[data-bulk-workshop-assign]")];
  if (buttons.some(button => button.dataset.saving)) return;
  buttons.forEach(button => { button.dataset.saving = "1"; button.disabled = true; });
  try {
    await api(`/api/workshop-orders/${encodeURIComponent(order.id)}/bulk-assign`, {
      method: "POST",
      body: JSON.stringify({ assignedUserId, itemIds })
    });
    await refreshWorkshopData();
    state.selectedWorkshopItemIds = [];
    renderWorkshop();
    showToast(`${itemIds.length} équipement(s) affecté(s) à ${technician?.name || "ce technicien"}.`, "ok");
  } catch (error) {
    alert(error.message);
  } finally {
    buttons.forEach(button => {
      delete button.dataset.saving;
      button.disabled = button.dataset.bulkWorkshopAssign === "selection" && !state.selectedWorkshopItemIds.length;
    });
  }
}

async function createWorkshopOpportunity(id) {
  await api(`/api/workshop/${encodeURIComponent(id)}/opportunity`, { method: "POST" });
  await refreshWorkshopData();
  state.opportunities = (await api("/api/commercial")).opportunities;
  renderWorkshop();
}

function workshopStatusLabel(value) {
  return WORKSHOP_STATUSES[value] || value || "-";
}

function workshopStatusTone(value) {
  return ["pret_livraison", "restitue"].includes(value) ? "ok" : ["hors_service", "controle_qualite"].includes(value) ? "bad" : "warn";
}

// Un rapport source déjà repris dans un rapport consolidé validé reste techniquement
// « Soumis validation » (il est verrouillé), mais n'attend plus rien : on l'exclut
// des files « à valider » pour que les vrais rapports en attente restent visibles.
let consolidatedSourceCache = { reports: null, ids: new Set() };
function consolidatedSourceIds() {
  if (consolidatedSourceCache.reports !== state.reports) {
    const ids = new Set();
    (state.reports || []).forEach((report) => {
      if (report.status === "Valide" && report.typeDetails?.consolidated) {
        (report.typeDetails._sourceReportIds || []).forEach((id) => ids.add(id));
      }
    });
    consolidatedSourceCache = { reports: state.reports, ids };
  }
  return consolidatedSourceCache.ids;
}

function reportAwaitingValidation(report) {
  return report.status === "Soumis validation" && !consolidatedSourceIds().has(report.id);
}

function planningFormFields(item = {}) {
  const defaultDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const activeClients = [...(state.clients || [])]
    .filter((client) => client.active !== false)
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  const activeSites = [...(state.sites || [])]
    .filter((site) => site.active !== false)
    .sort((a, b) => String(a.name || a.address || "").localeCompare(String(b.name || b.address || "")));
  const selectedClient = activeClients.find((client) => client.id === item.clientId)
    || activeClients.find((client) => normalizeSearch(client.name) === normalizeSearch(item.clientName));
  const selectedClientId = selectedClient?.id || (item.clientName ? "__other" : "");
  // Le site est cherché uniquement parmi les sites du client de l'échéance.
  const clientSites = selectedClient ? activeSites.filter((site) => site.clientId === selectedClient.id) : (item.clientName ? [] : activeSites);
  const selectedSite = clientSites.find((site) => site.id === item.siteId)
    || clientSites.find((site) => [site.name, site.address, site.siteCode].some((value) => normalizeSearch(value) === normalizeSearch(item.siteAddress)));
  const selectedSiteId = selectedSite?.id || (item.siteAddress ? "__other" : "");
  const initialSites = selectedClient?.id ? activeSites.filter((site) => site.clientId === selectedClient.id || site.clientName === selectedClient.name) : activeSites;
  return `
    <label>Type
      <select name="type">
        ${["inspection", "audit", "formation", "maintenance", "visite", "chantier", "livraison", "hse", "autre"].map((value) => `<option value="${value}" ${item.type === value ? "selected" : ""}>${planningTypeLabel(value)}</option>`).join("")}
      </select>
    </label>
    <label>Titre<input name="title" required value="${escapeHtml(item.title || "")}" placeholder="Inspection extincteurs mensuelle"></label>
    <input type="hidden" name="clientName" id="planningClientName" value="${escapeHtml(selectedClient?.name || item.clientName || "")}">
    <input type="hidden" name="siteAddress" id="planningSiteAddress" value="${escapeHtml(selectedSite?.name || selectedSite?.address || item.siteAddress || "")}">
    <label>Client
      <select name="clientId" id="planningClientSelect">
        <option value="">Sélectionner un client</option>
        ${activeClients.map((client) => `<option value="${escapeHtml(client.id)}" ${selectedClientId === client.id ? "selected" : ""}>${escapeHtml(client.name)}</option>`).join("")}
        <option value="__other" ${selectedClientId === "__other" ? "selected" : ""}>Autre client / non créé</option>
      </select>
    </label>
    <label class="planning-manual-field ${selectedClientId === "__other" ? "" : "is-hidden"}" id="planningClientOtherWrap">Client autre
      <input name="clientNameManual" id="planningClientOther" value="${escapeHtml(selectedClientId === "__other" ? item.clientName || "" : "")}" placeholder="Nom du client">
    </label>
    <label>Site
      <select name="siteId" id="planningSiteSelect">
        <option value="">Sélectionner un site</option>
        ${initialSites.map((site) => `<option value="${escapeHtml(site.id)}" data-client-id="${escapeHtml(site.clientId || "")}" data-site-label="${escapeHtml(site.name || site.address || "")}" ${selectedSiteId === site.id ? "selected" : ""}>${escapeHtml([site.clientName, site.name || site.address || site.siteCode].filter(Boolean).join(" - "))}</option>`).join("")}
        <option value="__other" ${selectedSiteId === "__other" ? "selected" : ""}>Autre site / adresse libre</option>
      </select>
    </label>
    <label class="planning-manual-field ${selectedSiteId === "__other" ? "" : "is-hidden"}" id="planningSiteOtherWrap">Site autre
      <input name="siteAddressManual" id="planningSiteOther" value="${escapeHtml(selectedSiteId === "__other" ? item.siteAddress || "" : "")}" placeholder="Nom ou adresse du site">
    </label>
    <label>Responsable<input name="responsible" value="${escapeHtml(item.responsible || state.user?.name || "")}"></label>
    <label>Date planifiee<input name="plannedDate" type="date" required value="${escapeHtml(item.plannedDate || defaultDate)}"></label>
    <label>Recurrence
      <select name="recurrence">
        ${["none", "monthly", "quarterly", "semester", "annual"].map((value) => `<option value="${value}" ${item.recurrence === value ? "selected" : ""}>${recurrenceLabel(value)}</option>`).join("")}
      </select>
    </label>
    <label>Priorite
      <select name="priority">
        ${["faible", "moyenne", "haute", "critique"].map((value) => `<option value="${value}" ${item.priority === value ? "selected" : ""}>${priorityLabel(value)}</option>`).join("")}
      </select>
    </label>
    <label>Statut
      <select name="status">
        ${["planifie", "en_cours", "realise", "reporte", "annule"].map((value) => `<option value="${value}" ${item.status === value ? "selected" : ""}>${planningStatusLabel(value)}</option>`).join("")}
      </select>
    </label>
    <label>Notes<textarea name="notes" placeholder="Objectif, consignes, documents requis">${escapeHtml(item.notes || "")}</textarea></label>
  `;
}

function bindPlanningClientSiteSelectors() {
  const clientSelect = document.querySelector("#planningClientSelect");
  const siteSelect = document.querySelector("#planningSiteSelect");
  const clientNameInput = document.querySelector("#planningClientName");
  const siteAddressInput = document.querySelector("#planningSiteAddress");
  const clientOtherWrap = document.querySelector("#planningClientOtherWrap");
  const siteOtherWrap = document.querySelector("#planningSiteOtherWrap");
  const clientOtherInput = document.querySelector("#planningClientOther");
  const siteOtherInput = document.querySelector("#planningSiteOther");
  if (!clientSelect || !siteSelect) return;

  const refreshManualFields = () => {
    const client = state.clients.find((item) => item.id === clientSelect.value);
    const site = state.sites.find((item) => item.id === siteSelect.value);
    clientOtherWrap?.classList.toggle("is-hidden", clientSelect.value !== "__other");
    siteOtherWrap?.classList.toggle("is-hidden", siteSelect.value !== "__other");
    if (clientNameInput) clientNameInput.value = clientSelect.value === "__other" ? (clientOtherInput?.value || "") : (client?.name || "");
    if (siteAddressInput) siteAddressInput.value = siteSelect.value === "__other" ? (siteOtherInput?.value || "") : (site?.name || site?.address || "");
  };

  const rebuildSiteOptions = (keepValue = "") => {
    const client = state.clients.find((item) => item.id === clientSelect.value);
    const sites = (state.sites || [])
      .filter((site) => site.active !== false)
      .filter((site) => !client || site.clientId === client.id || site.clientName === client.name)
      .sort((a, b) => String(a.name || a.address || "").localeCompare(String(b.name || b.address || "")));
    const previous = keepValue || siteSelect.value;
    siteSelect.innerHTML = `
      <option value="">Sélectionner un site</option>
      ${sites.map((site) => `<option value="${escapeHtml(site.id)}" data-client-id="${escapeHtml(site.clientId || "")}">${escapeHtml([site.clientName, site.name || site.address || site.siteCode].filter(Boolean).join(" - "))}</option>`).join("")}
      <option value="__other">Autre site / adresse libre</option>
    `;
    siteSelect.value = sites.some((site) => site.id === previous) || previous === "__other" ? previous : "";
    refreshManualFields();
  };

  clientSelect.addEventListener("change", () => {
    rebuildSiteOptions("");
    refreshManualFields();
  });
  siteSelect.addEventListener("change", refreshManualFields);
  clientOtherInput?.addEventListener("input", refreshManualFields);
  siteOtherInput?.addEventListener("input", refreshManualFields);
  refreshManualFields();
}

async function savePlanningItem(event) {
  event.preventDefault();
  const message = document.querySelector("#planningMessage");
  const payload = Object.fromEntries(new FormData(event.currentTarget));
  if (payload.clientId === "__other") {
    payload.clientId = "";
    payload.clientName = payload.clientNameManual || payload.clientName || "";
  } else {
    const client = state.clients.find((item) => item.id === payload.clientId);
    payload.clientName = client?.name || payload.clientName || "";
  }
  if (payload.siteId === "__other") {
    payload.siteId = "";
    payload.siteAddress = payload.siteAddressManual || payload.siteAddress || "";
  } else {
    const site = state.sites.find((item) => item.id === payload.siteId);
    payload.siteAddress = site?.name || site?.address || payload.siteAddress || "";
  }
  delete payload.clientNameManual;
  delete payload.siteAddressManual;
  const id = payload.id;
  try {
    await api(id ? `/api/planning/${encodeURIComponent(id)}` : "/api/planning", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    state.planningItems = (await api("/api/planning")).items;
    state.planningEditId = "";
    renderPlanning();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

async function closePlanningWithoutReport(id) {
  const item = state.planningItems.find((entry) => entry.id === id);
  if (!item) return;
  const reason = window.prompt("Motif de clôture sans rapport (ex. : fourniture livrée le 12/11, bon de livraison n°...) :", "Fourniture livrée");
  if (!reason || !reason.trim()) return;
  try {
    await api(`/api/planning/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ ...item, status: "realise", completedWithoutReportReason: reason.trim() }) });
    state.planningItems = (await api("/api/planning")).items;
    renderPlanning();
  } catch (error) {
    alert(error.message || "Impossible de clôturer cette intervention.");
  }
}

async function completePlanningItem(id) {
  const item = state.planningItems.find((entry) => entry.id === id);
  if (!item) return;
  try {
    await api(`/api/planning/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ ...item, status: "realise" }) });
    state.planningItems = (await api("/api/planning")).items;
    renderPlanning();
  } catch (error) {
    alert(error.message || "Impossible de clôturer cette intervention.");
  }
}

function eaieFormFields() {
  return `
    <div class="form-grid">
      <label>Activité / processus<input name="activity" required placeholder="Recharge CO2, maintenance RIA..."></label>
      <label>Source<input name="source" placeholder="Atelier, intervention, véhicule, stockage"></label>
    </div>
    <label>Aspect environnemental<input name="aspect" required placeholder="Émission CO2, consommation d’eau..."></label>
    <label>Impact environnemental<textarea name="impact" required placeholder="Effet potentiel sur l’environnement"></textarea></label>
    <div class="form-grid compact">
      <label>Situation
        <select name="situation"><option value="normale">Normale</option><option value="anormale">Anormale</option><option value="urgence">Urgence</option></select>
      </label>
      <label>Gravité<input name="severity" type="number" min="1" max="5" value="3"></label>
      <label>Fréquence / probabilité<input name="frequency" type="number" min="1" max="5" value="3"></label>
      <label>Maîtrise<input name="controlLevel" type="number" min="1" max="5" value="3"></label>
    </div>
    <label>Mesures existantes<textarea name="existingControls" placeholder="Maitrises deja en place"></textarea></label>
    <label>Actions complementaires<textarea name="additionalActions" placeholder="Action a mettre en place"></textarea></label>
    <label>Documents / photos / preuves<textarea name="evidenceNotes" placeholder="Références des preuves, noms de fichiers ou liens associés"></textarea></label>
    <div class="form-grid compact">
      <label>Responsable<input name="responsible" placeholder="Responsable HSE, atelier..."></label>
      <label>Echeance<input name="dueDate" type="date"></label>
      <label>Statut<select name="status"><option>Ouverte</option><option>En cours</option><option>Cloturee</option></select></label>
      <label>Date de réévaluation<input name="revisionDate" type="date" value="${escapeHtml(new Date().toISOString().slice(0, 10))}"></label>
    </div>
  `;
}

function eaieThresholdForm() {
  return `
    <form class="panel dashboard-filters" id="eaieThresholdForm">
      <label>Seuil faible<input name="low" type="number" min="1" max="125" value="${escapeHtml(state.eaieThresholds.low)}"></label>
      <label>Seuil moyen<input name="medium" type="number" min="1" max="125" value="${escapeHtml(state.eaieThresholds.medium)}"></label>
      <label>Seuil eleve<input name="high" type="number" min="1" max="125" value="${escapeHtml(state.eaieThresholds.high)}"></label>
      <button type="submit">Mettre a jour les seuils</button>
    </form>
  `;
}

function eaieStats() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    significant: state.eaieItems.filter((item) => ["Eleve", "Critique"].includes(item.riskLevel)).length,
    critical: state.eaieItems.filter((item) => item.riskLevel === "Critique").length,
    lateActions: state.eaieItems.filter((item) => item.status !== "Cloturee" && item.dueDate && item.dueDate < today).length,
    closedActions: state.eaieItems.filter((item) => item.status === "Cloturee").length,
    monthly: monthlySeries(state.eaieItems, () => 1, "createdAt"),
    risks: ["Faible", "Moyen", "Eleve", "Critique"].map((risk) => [risk, state.eaieItems.filter((item) => item.riskLevel === risk).length, EAIE_RISK_CLASS[risk] || ""])
  };
}

function eaieRiskPanel(stats) {
  return `<section class="panel stack"><strong>Repartition par niveau de risque</strong><div class="risk-list">${stats.risks.map(([label, value, tone]) => `<div><span>${escapeHtml(label)}</span><strong class="${escapeHtml(tone)}">${escapeHtml(value)}</strong></div>`).join("")}</div></section>`;
}

function equipmentFamilyStats() {
  const equipment = state.reports.flatMap((report) => report.equipmentItems || []);
  const families = [
    ["Extincteurs", ["extincteur", "extincteurs", "abc", "co2"]],
    ["RIA", ["ria", "robinet"]],
    ["SSI", ["ssi", "alarme", "detection", "detecteur"]],
    ["FM-200 / IG-55", ["fm-200", "fm200", "ig-55", "ig55", "gaz"]],
    ["Signalisation", ["signalisation", "pictogramme", "plan"]],
    ["Eclairage de securite BAES", ["baes", "eclairage", "bloc secours"]],
    ["Autres equipements", []]
  ];
  return families.map(([label, keywords]) => {
    const count = keywords.length
      ? equipment.filter((item) => keywords.some((keyword) => `${item.category || ""} ${item.reference || ""} ${item.notes || ""}`.toLowerCase().includes(keyword))).length
      : equipment.filter((item) => !families.slice(0, -1).some(([, words]) => words.some((keyword) => `${item.category || ""} ${item.reference || ""} ${item.notes || ""}`.toLowerCase().includes(keyword)))).length;
    return { label, count, detail: count ? "Suivi depuis les rapports terrain" : "Aucun element recense" };
  });
}

async function saveEaieItem(event) {
  event.preventDefault();
  const message = document.querySelector("#eaieMessage");
  try {
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    if (payload.evidenceNotes) {
      payload.existingControls = [payload.existingControls, `Preuves: ${payload.evidenceNotes}`].filter(Boolean).join("\n");
    }
    delete payload.evidenceNotes;
    await api("/api/eaie", { method: "POST", body: JSON.stringify(payload) });
    const eaie = await api("/api/eaie");
    state.eaieItems = eaie.items;
    state.eaieThresholds = eaie.thresholds;
    state.eaieFormOpen = false;
    renderQhse();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

async function saveEaieThresholds(event) {
  event.preventDefault();
  await api("/api/eaie/thresholds", { method: "PATCH", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) });
  const eaie = await api("/api/eaie");
  state.eaieItems = eaie.items;
  state.eaieThresholds = eaie.thresholds;
  renderQhse();
}

function exportEaieCsv() {
  const rows = [["Activite", "Aspect", "Impact", "Situation", "Gravite", "Frequence", "Maitrise", "Score", "Risque", "Action", "Responsable", "Echeance", "Statut"]];
  state.eaieItems.forEach((item) => rows.push([item.activity, item.aspect, item.impact, item.situation, item.severity, item.frequency, item.controlLevel, item.score, item.riskLevel, item.additionalActions, item.responsible, item.dueDate, item.status]));
  const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll("\"", "\"\"")}"`).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `registre-eaie-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function planningStats() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    upcoming: state.planningItems.filter((item) => item.status === "planifie" && item.plannedDate >= today).length,
    late: state.planningItems.filter((item) => !["realise", "annule"].includes(item.status) && item.plannedDate < today).length,
    done: state.planningItems.filter((item) => item.status === "realise").length
  };
}

function planningTypeLabel(value) {
  return ({ inspection: "Inspection", audit: "Audit", formation: "Formation", maintenance: "Maintenance", visite: "Visite technique", chantier: "Visite chantier", livraison: "Livraison / remise client", hse: "Controle HSE", autre: "Autre" })[value] || value || "-";
}

function planningStatusLabel(value) {
  return ({ planifie: "Planifie", en_cours: "En cours", realise: "Realise", reporte: "Reporte", annule: "Annule" })[value] || value || "-";
}

function recurrenceLabel(value) {
  return ({ none: "Sans recurrence", monthly: "Mensuelle", quarterly: "Trimestrielle", semester: "Semestrielle", annual: "Annuelle" })[value] || value || "-";
}

function priorityLabel(value) {
  return ({ faible: "Faible", moyenne: "Moyenne", haute: "Haute", critique: "Critique" })[value] || value || "-";
}

function priorityTone(value) {
  return ({ faible: "ok", moyenne: "warn", haute: "warn", critique: "bad" })[value] || "";
}

function buildDashboardData(filters) {
  const reports = filterReportsForDashboard(state.reports, filters);
  const monthReports = reports.filter((report) => monthKey(report.visitDate) === monthKey(new Date().toISOString()));
  const equipment = reports.flatMap((report) => (report.equipmentItems || []).map((item) => ({ ...item, report })));
  const anomalyActions = reports.flatMap((report) => (report.anomalyItems || []).map((item) => ({ ...item, report })));
  const totalEquipmentCount = reports.reduce((sum, report) => sum + reportEquipmentCount(report), 0);
  const totalAnomalyCount = reports.reduce((sum, report) => sum + reportAnomalyCount(report), 0);
  const nonConformingEquipment = equipment.filter((item) => ["surveillance", "anomalie", "critique"].includes(item.status) || hasNok(item));
  const correctiveReports = reports.filter((report) => ["depannage", "correctif", "incident_hse"].includes(report.reportType) || nonConformityCount(report) > 0);
  const openCorrectiveActions = (anomalyActions.length ? anomalyActions.filter((item) => item.status !== "cloturee").length : totalAnomalyCount) + reports.filter((report) => ["partielle", "impossible", "acces_refuse"].includes(report.interventionStatus)).length;
  const closedCorrectiveActions = anomalyActions.filter((item) => item.status === "cloturee").length + state.opportunities.filter((item) => ["Accepte", "Cloture", "Facture envoyee"].includes(item.status || "")).length;
  const sentQuotes = state.quotes.filter((quote) => ["Pret a envoyer", "Envoye", "Envoye au client", "Accepte"].includes(quote.status)).length;
  const acceptedQuotes = state.quotes.filter((quote) => quote.status === "Accepte").length;
  const pipelineAmount = state.opportunities.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const invoicedAmount = state.invoices.reduce((sum, item) => sum + Number(item.total || 0), 0);
  const invoiceBalance = state.invoices.reduce((sum, item) => sum + Number(item.balance || 0), 0);
  const overdueInvoices = state.invoices.filter((item) => item.status === "En retard").length;
  const lowStockParts = state.spareParts.filter((part) => part.isLowStock);
  const extinguisherStock = state.spareParts
    .filter((part) => String(part.compatibility || "").toLowerCase().includes("extincteur"))
    .reduce((sum, part) => sum + Number(part.stockQty || 0), 0);
  const alerts = buildDashboardAlerts(reports, state.quotes, state.opportunities);
  const today = new Date().toISOString().slice(0, 10);
  const latePlanning = state.planningItems.filter((item) => !["realise", "annule"].includes(item.status) && item.plannedDate < today);
  const upcomingPlanning = state.planningItems.filter((item) => item.status === "planifie" && item.plannedDate >= today).slice(0, 8);
  const activeProspects = state.clients.filter((client) => client.active && client.clientType === "Prospect").length + state.opportunities.filter((item) => ["A chiffrer", "Devis a preparer", "Devis envoye"].includes(item.status)).length;
  const quotesToSend = state.quotes.filter((quote) => ["Brouillon", "Valide"].includes(quote.status)).length;
  const quotesWaiting = state.quotes.filter((quote) => quote.status === "En attente validation DG").length;
  const followupsDue = state.opportunities.filter((item) => item.nextFollowUp && item.nextFollowUp <= today && !["Accepte", "Cloture", "Refuse"].includes(item.status)).length;
  const todayPlanningCount = state.planningItems.filter((item) => item.plannedDate === today && item.status !== "annule").length;
  const upcomingMaintenances = state.planningItems.filter((item) => item.type === "maintenance" && item.plannedDate >= today && item.status !== "annule").length;
  const lateMaintenances = state.planningItems.filter((item) => item.type === "maintenance" && item.plannedDate < today && !["realise", "annule"].includes(item.status)).length;
  return {
    reports,
    monthReports,
    activeClients: state.clients.filter((item) => item.active).length,
    activeSites: state.sites.filter((item) => item.active).length,
    activeProspects,
    quotesToSend,
    quotesWaiting,
    followupsDue,
    todayPlanningCount,
    upcomingMaintenances,
    lateMaintenances,
    equipment,
    anomalyActions,
    nonConformities: reports.reduce((sum, report) => sum + nonConformityCount(report), 0),
    auditCount: reports.filter((report) => ["audit", "audit_incendie"].includes(report.reportType)).length,
    inspectionCount: reports.filter((report) => !["audit", "audit_incendie", "formation", "correctif", "depannage", "incident_hse", "journalier"].includes(report.reportType)).length,
    trainingCount: reports.filter((report) => report.reportType === "formation").length,
    plannedAudits: state.planningItems.filter((item) => item.type === "audit" && item.status !== "realise").length,
    plannedInspections: state.planningItems.filter((item) => item.type === "inspection" && item.status !== "realise").length,
    latePlanningCount: latePlanning.length,
    daysWithoutAccident: daysSinceLastAccident(reports),
    nearMisses: reports.filter((report) => ["impossible", "client_absent", "acces_refuse"].includes(report.interventionStatus)).length,
    epiCompliance: totalEquipmentCount ? Math.round(((totalEquipmentCount - Math.max(nonConformingEquipment.length, totalAnomalyCount)) / totalEquipmentCount) * 100) : 100,
    openCorrectiveActions,
    closedCorrectiveActions,
    typeCounts: typeCountsFromReports(reports),
    averageDurationLabel: averageDurationLabel(reports),
    sentQuotes,
    acceptedQuotes,
    quoteConversionRate: sentQuotes ? Math.round((acceptedQuotes / sentQuotes) * 100) : 0,
    pipelineAmount,
    invoicedAmount,
    invoiceBalance,
    overdueInvoices,
    environmentSignificant: state.eaieItems.filter((item) => ["Eleve", "Critique"].includes(item.riskLevel)).length,
    environmentLateActions: state.eaieItems.filter((item) => item.status !== "Cloturee" && item.dueDate && item.dueDate < today).length,
    monthlyReports: monthlySeries(reports, () => 1),
    monthlyNonConformities: monthlySeries(reports, nonConformityCount),
    monthlyAudits: monthlySeries(reports.filter((report) => ["audit", "audit_incendie"].includes(report.reportType)), () => 1),
    monthlyCorrectiveActions: monthlySeries(correctiveReports, () => 1),
    monthlyAccidents: monthlySeries(reports.filter((report) => report.interventionStatus === "impossible"), () => 1),
    monthlyNearMisses: monthlySeries(reports.filter((report) => ["client_absent", "acces_refuse"].includes(report.interventionStatus)), () => 1),
    monthlyTrainings: monthlySeries(reports.filter((report) => report.reportType === "formation"), () => 1),
    monthlyInspections: monthlySeries(reports.filter((report) => !["formation"].includes(report.reportType)), () => 1),
    monthlyQuotes: monthlySeries(state.quotes, () => 1, "createdAt"),
    monthlyInvoices: monthlySeries(state.invoices, () => 1, "createdAt"),
    monthlyOpportunities: monthlySeries(state.opportunities, () => 1, "createdAt"),
    riskRows: riskRows(reports),
    clientRiskRows: clientRiskRows(reports),
    siteRows: siteRows(reports),
    commercialRows: state.opportunities.slice(0, 8).map((item) => [item.client, item.status, formatMoney(item.amount || 0)]),
    correctiveRows: anomalyActions.slice(0, 10).map((item) => [item.report.clientName, item.equipmentRef || item.location || "-", CORRECTIVE_STATUS[item.status] || item.status, item.dueDate || "-"]),
    alerts,
    hseAlerts: alerts.filter((alert) => alert.scope === "HSE"),
    technicalAlerts: alerts.filter((alert) => alert.scope === "Technique"),
    commercialAlerts: alerts.filter((alert) => alert.scope === "Commercial"),
    stockAlerts: lowStockParts.map((part) => ({ level: "warn", scope: "Stocks", title: `Stock bas: ${part.reference}`, detail: `${part.designation} - stock ${part.stockQty}, seuil ${part.alertThreshold}.` })),
    criticalStockItems: lowStockParts.length,
    extinguisherStock,
    supplierOrders: 0,
    restockSuggestions: lowStockParts.length,
    latePlanning,
    upcomingPlanning,
    planningRows: state.planningItems.slice(0, 10).map((item) => [item.plannedDate, planningTypeLabel(item.type), item.title, planningStatusLabel(item.status)])
  };
}

function filterReportsForDashboard(reports, filters) {
  const minDate = filters.period === "all" ? null : new Date(Date.now() - Number(filters.period || 365) * 24 * 60 * 60 * 1000);
  return reports.filter((report) => {
    const reportDate = new Date(report.visitDate || report.createdAt || Date.now());
    const technician = report.technicianName || report.technicianId || "";
    return (!minDate || reportDate >= minDate)
      && (!filters.client || report.clientName === filters.client)
      && (!filters.site || report.siteAddress === filters.site)
      && (!filters.technician || technician === filters.technician);
  });
}

function buildDashboardAlerts(reports, quotes, opportunities) {
  const alerts = [];
  const today = new Date().toISOString().slice(0, 10);
  state.planningItems.filter((item) => !["realise", "annule"].includes(item.status) && item.plannedDate < today).slice(0, 8).forEach((item) => {
    alerts.push({
      level: "danger",
      scope: item.type === "formation" || item.type === "hse" ? "HSE" : "Technique",
      title: `${planningTypeLabel(item.type)} en retard`,
      detail: `${item.title} - ${item.plannedDate}`
    });
  });
  state.planningItems.filter((item) => item.status === "planifie" && item.plannedDate >= today).slice(0, 5).forEach((item) => {
    alerts.push({
      level: "warn",
      scope: item.type === "formation" || item.type === "hse" ? "HSE" : "Technique",
      title: `${planningTypeLabel(item.type)} a venir`,
      detail: `${item.title} - ${item.plannedDate}`
    });
  });
  state.eaieItems.filter((item) => ["Eleve", "Critique"].includes(item.riskLevel) || (item.status !== "Cloturee" && item.dueDate && item.dueDate < today)).slice(0, 6).forEach((item) => {
    alerts.push({
      level: item.riskLevel === "Critique" || (item.dueDate && item.dueDate < today) ? "danger" : "warn",
      scope: "HSE",
      title: item.dueDate && item.dueDate < today ? "Action environnementale en retard" : "Impact environnemental significatif",
      detail: `${item.activity} - ${item.riskLevel}`
    });
  });
  reports.flatMap((report) => (report.anomalyItems || []).map((item) => ({ ...item, report })))
    .filter((item) => item.status !== "cloturee")
    .slice(0, 8)
    .forEach((item) => {
      const late = item.dueDate && item.dueDate < today;
      alerts.push({
        level: late || item.severity === "critique" ? "danger" : "warn",
        scope: "HSE",
        title: late ? "Action corrective en retard" : "Action corrective ouverte",
        detail: `${item.report.clientName} - ${item.equipmentRef || item.location || "Anomalie"}`
      });
    });
  reports.filter((report) => report.interventionStatus && report.interventionStatus !== "terminee").slice(0, 5).forEach((report) => {
    alerts.push({ level: "danger", scope: "Technique", title: "Intervention non terminee", detail: `${report.clientName} - ${interventionStatusLabel(report.interventionStatus)}` });
  });
  reports.filter((report) => nonConformityCount(report) > 0).slice(0, 5).forEach((report) => {
    alerts.push({ level: "warn", scope: "HSE", title: "Non-conformite detectee", detail: `${report.clientName} - ${nonConformityCount(report)} point(s)` });
  });
  opportunities.filter((item) => !["Accepte", "Cloture", "Facture envoyee"].includes(item.status || "")).slice(0, 5).forEach((item) => {
    alerts.push({ level: "danger", scope: "Commercial", title: "Action corrective non cloturee", detail: `${item.client} - ${item.status}` });
  });
  quotes.filter((quote) => ["Brouillon", "Pret a envoyer"].includes(quote.status)).slice(0, 5).forEach((quote) => {
    alerts.push({ level: "warn", scope: "Commercial", title: "Offre technique a finaliser", detail: `${quote.quoteNumber} - ${quote.client}` });
  });
  state.invoices.filter((invoice) => invoice.balance > 0).slice(0, 5).forEach((invoice) => {
    alerts.push({
      level: invoice.status === "En retard" ? "danger" : "warn",
      scope: "Commercial",
      title: invoice.status === "En retard" ? "Facture en retard" : "Facture a encaisser",
      detail: `${invoice.invoiceNumber} - ${invoice.client} - solde ${formatMoney(invoice.balance)}`
    });
  });
  alerts.push({ level: "warn", scope: "HSE", title: "Permis de travail a configurer", detail: "Ajouter module permis pour detecter les expirations automatiquement." });
  alerts.push({ level: "warn", scope: "HSE", title: "Formation HSE a renouveler", detail: "Configurer les dates d'expiration des habilitations et formations." });
  alerts.push({ level: "danger", scope: "HSE", title: "EPI a tracer", detail: "Ajouter dates de remise, controle et expiration des EPI." });
  return alerts;
}

function kpiCard(label, value, tone = "") {
  return `<article class="dashboard-kpi ${escapeHtml(tone)}"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`;
}

function chartPanel(title, series) {
  const max = Math.max(1, ...series.map((item) => Number(item.value || 0)));
  return `<section class="panel dashboard-chart">
    <strong>${escapeHtml(title)}</strong>
    <div class="bar-chart">${series.map((item) => `<div class="bar-item"><div class="bar" style="height:${Math.max(6, (Number(item.value || 0) / max) * 120)}px"></div><span>${escapeHtml(item.label)}</span><b>${escapeHtml(item.value)}</b></div>`).join("")}</div>
  </section>`;
}

function riskPanel(data) {
  return `<section class="panel stack">
    <strong>Repartition des risques</strong>
    <div class="risk-list">${data.riskRows.map(([label, value, tone]) => `<div><span>${escapeHtml(label)}</span><strong class="${escapeHtml(tone)}">${escapeHtml(value)}</strong></div>`).join("")}</div>
  </section>`;
}

function typeDistributionPanel(data) {
  const rows = Object.entries(data.typeCounts).map(([key, value]) => [REPORT_TYPES[key]?.label || key, value]);
  return tablePanel("Repartition technique", rows, ["Type", "Nombre"]);
}

function alertsPanel(alerts) {
  return `<section class="panel stack">
    <strong>Alertes automatiques</strong>
    <div class="alert-list">${alerts.length ? alerts.map((alert) => `<article class="alert ${escapeHtml(alert.level)}"><strong>${escapeHtml(alert.title)}</strong><span>${escapeHtml(alert.detail)}</span></article>`).join("") : `<span class="muted">Aucune alerte pour cette periode.</span>`}</div>
  </section>`;
}

function tablePanel(title, rows, headers) {
  return `<section class="panel table-wrap dashboard-table">
    <strong>${escapeHtml(title)}</strong>
    <table>
      <thead><tr>${headers.map((item) => `<th>${escapeHtml(item)}</th>`).join("")}</tr></thead>
      <tbody>${rows.length ? rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${headers.length}">Aucune donnee.</td></tr>`}</tbody>
    </table>
  </section>`;
}

function monthlySeries(items, valueFn, dateField = "visitDate") {
  const months = lastMonths(6);
  return months.map((month) => ({
    label: month.slice(5),
    value: items.filter((item) => monthKey(item[dateField] || item.updatedAt || item.createdAt) === month)
      .reduce((sum, item) => sum + Number(valueFn(item) || 0), 0)
  }));
}

function lastMonths(count) {
  const list = [];
  const date = new Date();
  date.setDate(1);
  for (let index = count - 1; index >= 0; index -= 1) {
    const copy = new Date(date);
    copy.setMonth(date.getMonth() - index);
    list.push(monthKey(copy.toISOString()));
  }
  return list;
}

function monthKey(value) {
  return String(value || new Date().toISOString()).slice(0, 7);
}

function nonConformityCount(report) {
  const equipmentIssues = (report.equipmentItems || []).filter((item) => ["surveillance", "anomalie", "critique"].includes(item.status) || hasNok(item)).length;
  return equipmentIssues + reportAnomalyCount(report) + (report.anomalies ? 1 : 0);
}

function hasNok(item) {
  return Object.values(item.checklist || {}).some((value) => value === "NOK");
}

function typeCountsFromReports(reports) {
  return reports.reduce((acc, report) => {
    acc[report.reportType] = (acc[report.reportType] || 0) + (reportEquipmentCount(report) || 1);
    return acc;
  }, {});
}

function averageDurationLabel(reports) {
  const durations = reports.map((report) => interventionDurationMinutes(report.arrivalTime, report.departureTime)).filter((value) => value !== null);
  if (!durations.length) return "-";
  const minutes = Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}` : `${minutes} min`;
}

function daysSinceLastAccident(reports) {
  const accident = reports.filter((report) => report.interventionStatus === "impossible").sort((a, b) => new Date(b.visitDate) - new Date(a.visitDate))[0];
  if (!accident) return 365;
  return Math.max(0, Math.floor((Date.now() - new Date(accident.visitDate).getTime()) / (24 * 60 * 60 * 1000)));
}

function riskRows(reports) {
  const equipment = reports.flatMap((report) => report.equipmentItems || []);
  if (!equipment.length) {
    const totalEquipment = reports.reduce((sum, report) => sum + reportEquipmentCount(report), 0);
    const anomalies = reports.reduce((sum, report) => sum + reportAnomalyCount(report), 0);
    return [["Critique", 0, "bad"], ["Haute", anomalies, "warn"], ["Moyenne", 0, "warn"], ["Faible", Math.max(0, totalEquipment - anomalies), "ok"]];
  }
  const critical = equipment.filter((item) => item.status === "critique").length;
  const high = equipment.filter((item) => item.status === "anomalie" || hasNok(item)).length;
  const medium = equipment.filter((item) => item.status === "surveillance").length;
  const low = Math.max(0, equipment.length - critical - high - medium);
  return [["Critique", critical, "bad"], ["Haute", high, "warn"], ["Moyenne", medium, "warn"], ["Faible", low, "ok"]];
}

function clientRiskRows(reports) {
  return Object.entries(groupBy(reports, (report) => report.clientName || "Sans client"))
    .map(([client, rows]) => [client, rows.reduce((sum, report) => sum + nonConformityCount(report), 0), rows.length])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
}

function siteRows(reports) {
  return Object.entries(groupBy(reports, (report) => report.siteAddress || "Sans site"))
    .map(([site, rows]) => [site, rows.length, rows.reduce((sum, report) => sum + reportEquipmentCount(report), 0)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
}

function groupBy(items, keyFn) {
  return items.reduce((acc, item) => {
    const key = keyFn(item);
    acc[key] = acc[key] || [];
    acc[key].push(item);
    return acc;
  }, {});
}

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function exportDashboardCsv(data) {
  const rows = [
    ["Indicateur", "Valeur"],
    ["Rapports generes", data.reports.length],
    ["Interventions du mois", data.monthReports.length],
    ["Audits realises", data.auditCount],
    ["Inspections realisees", data.inspectionCount],
    ["Formations realisees", data.trainingCount],
    ["Non-conformites", data.nonConformities],
    ["Actions correctives ouvertes", data.openCorrectiveActions],
    ["Actions correctives cloturees", data.closedCorrectiveActions],
    ["Offres envoyees", data.sentQuotes],
    ["Taux transformation devis", `${data.quoteConversionRate}%`],
    ["Temps moyen intervention", data.averageDurationLabel]
  ];
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll("\"", "\"\"")}"`).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `tableau-smi-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function renderReports() {
  const reports = filteredReports();
  const statusOptions = reportStatusOptions(state.reports);
  const typeOptions = reportTypeOptions(state.reports);
  const selectedReport = reports.find((report) => report.id === state.selectedReportId) || state.reports.find((report) => report.id === state.selectedReportId);
  const clientOptions = reportClientOptions();
  const siteOptions = reportSiteOptions();
  const technicianOptions = reportTechnicianOptions();
  document.querySelector("#view").innerHTML = `
    <section class="reports-workbench-head">
      <div>
        <span class="section-kicker">Client > Site > Intervention > Rapport</span>
        <h2>Centre de traitement des rapports</h2>
        <p>Retrouver, contrôler, valider, générer et envoyer les rapports issus des interventions terrain.</p>
      </div>
      <button type="button" id="newReportFromWorkbench">${inlineIcon("plus")}Nouveau rapport</button>
    </section>
    <section class="report-stage-tabs" aria-label="Statut des rapports">
      ${reportStageTabs().map((tab) => `
        <button type="button" aria-pressed="${state.reportQuickFilter === tab.value}" class="${state.reportQuickFilter === tab.value ? "active" : ""}" data-report-stage="${escapeHtml(tab.value)}">
          <strong>${escapeHtml(tab.label)}</strong>
          <span>${escapeHtml(tab.count)}</span>
        </button>
      `).join("")}
    </section>
    ${actionFilterBanner("reports", state.reports.length, reports.length)}
    <section class="panel dashboard-filters report-filters">
      <label>Recherche
        <input id="reportSearchInput" value="${escapeHtml(state.reportSearch)}" placeholder="Référence, client, site, technicien, résumé">
      </label>
      <label>Client
        <select id="reportClientFilter">
          <option value="all">Tous les clients</option>
          ${clientOptions.map((client) => `<option value="${escapeHtml(client.value)}" ${state.reportClientFilter === client.value ? "selected" : ""}>${escapeHtml(client.label)}</option>`).join("")}
        </select>
      </label>
      <label>Site
        <select id="reportSiteFilter">
          <option value="all">Tous les sites</option>
          ${siteOptions.map((site) => `<option value="${escapeHtml(site.value)}" ${state.reportSiteFilter === site.value ? "selected" : ""}>${escapeHtml(site.label)}</option>`).join("")}
        </select>
      </label>
      <label>Période
        <select id="reportPeriodFilter">
          <option value="all" ${state.reportPeriodFilter === "all" ? "selected" : ""}>Toutes périodes</option>
          <option value="today" ${state.reportPeriodFilter === "today" ? "selected" : ""}>Aujourd'hui</option>
          <option value="7" ${state.reportPeriodFilter === "7" ? "selected" : ""}>7 derniers jours</option>
          <option value="30" ${state.reportPeriodFilter === "30" ? "selected" : ""}>30 derniers jours</option>
          <option value="month" ${state.reportPeriodFilter === "month" ? "selected" : ""}>Mois en cours</option>
        </select>
      </label>
      <label>Type
        <select id="reportTypeFilter">
          ${typeOptions.map((option) => `<option value="${escapeHtml(option.value)}" ${state.reportTypeFilter === option.value ? "selected" : ""}>${escapeHtml(option.label)}</option>`).join("")}
        </select>
      </label>
      <label>Technicien
        <select id="reportTechnicianFilter">
          <option value="all">Tous les techniciens</option>
          ${technicianOptions.map((technician) => `<option value="${escapeHtml(technician.value)}" ${state.reportTechnicianFilter === technician.value ? "selected" : ""}>${escapeHtml(technician.label)}</option>`).join("")}
        </select>
      </label>
      <label>Statut
        <select id="reportStatusFilter">
          ${statusOptions.map((option) => `<option value="${escapeHtml(option.value)}" ${state.reportStatusFilter === option.value ? "selected" : ""}>${escapeHtml(option.label)}</option>`).join("")}
        </select>
      </label>
    </section>
    ${["manager", "admin", "super_admin"].includes(userBaseRole(state.user.role)) ? `<details id="reportCoveragePanel" class="panel"><summary><strong>Vérification de couverture des équipements</strong></summary><div id="reportCoverageBody" class="stack"></div></details>` : ""}
    ${renderReportConsolidationPanel()}
    <section class="panel table-wrap reports-table-panel">
      <div class="toolbar">
        <div>
          <strong>Rapports filtrés</strong>
          <div class="muted" id="reportResultCount">${reports.length} résultat(s). Chaque ligne représente un rapport principal ou terrain existant.</div>
        </div>
        <button type="button" class="secondary" id="resetReportFilters">${inlineIcon("filter")}Réinitialiser</button>
      </div>
      <table class="modern-table reports-workbench-table">
        <thead>
          <tr>
            <th>Référence</th>
            <th>Client / Site</th>
            <th>Intervention</th>
            <th>Date</th>
            <th>Équipements</th>
            <th>Anomalies</th>
            <th>Statut</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${reports.length ? reportPageRows(reports).map(reportWorkbenchRow).join("") : `<tr><td colspan="8"><div class="empty-table">Aucun rapport ne correspond aux filtres.</div></td></tr>`}
        </tbody>
      </table>
      <div class="report-pager" id="reportPager">${reportPagerHtml(reports)}</div>
    </section>
    ${selectedReport ? `<section class="report-detail-focus">${reportCard(selectedReport)}</section>` : ""}
  `;
  bindActionFilterClear();
  bindReportPager();
  document.querySelector("#newReportFromWorkbench")?.addEventListener("click", () => {
    state.view = "new-report";
    renderShell();
  });
  document.querySelector("#reportCoveragePanel")?.addEventListener("toggle", (event) => {
    if (event.target.open && !document.querySelector("#coverageClient")) initReportCoverage();
  });
  document.querySelectorAll("[data-report-stage]").forEach((button) => {
    button.addEventListener("click", () => {
      state.reportQuickFilter = button.dataset.reportStage || "";
      state.selectedReportId = "";
      state.reportStatusFilter = "all";
      const statusInput = document.querySelector("#reportStatusFilter");
      if (statusInput) statusInput.value = "all";
      document.querySelectorAll("[data-report-stage]").forEach((tab) => {
        const active = tab.dataset.reportStage === state.reportQuickFilter;
        tab.classList.toggle("active", active);
        tab.setAttribute("aria-pressed", String(active));
      });
      updateReportResults();
    });
  });
  document.querySelector("#reportSearchInput")?.addEventListener("input", (event) => {
    state.reportSearch = event.currentTarget.value;
    state.selectedReportId = "";
    deferSearchRender("reportSearch", "#reportSearchInput", updateReportResults);
  });
  document.querySelector("#reportStatusFilter")?.addEventListener("change", (event) => {
    state.reportStatusFilter = event.currentTarget.value;
    state.reportQuickFilter = "";
    document.querySelectorAll("[data-report-stage]").forEach((tab) => {
      const active = tab.dataset.reportStage === "";
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-pressed", String(active));
    });
    state.selectedReportId = "";
    updateReportResults();
  });
  document.querySelector("#reportTypeFilter")?.addEventListener("change", (event) => {
    state.reportTypeFilter = event.currentTarget.value;
    state.selectedReportId = "";
    updateReportResults();
  });
  document.querySelector("#reportClientFilter")?.addEventListener("change", (event) => {
    state.reportClientFilter = event.currentTarget.value;
    state.reportSiteFilter = "all";
    state.selectedReportId = "";
    const siteInput = document.querySelector("#reportSiteFilter");
    siteInput.innerHTML = `<option value="all">Tous les sites</option>${reportSiteOptions().map((site) => `<option value="${escapeHtml(site.value)}">${escapeHtml(site.label)}</option>`).join("")}`;
    updateReportResults();
  });
  document.querySelector("#reportSiteFilter")?.addEventListener("change", (event) => {
    state.reportSiteFilter = event.currentTarget.value;
    state.selectedReportId = "";
    updateReportResults();
  });
  document.querySelector("#reportPeriodFilter")?.addEventListener("change", (event) => {
    state.reportPeriodFilter = event.currentTarget.value;
    state.selectedReportId = "";
    updateReportResults();
  });
  document.querySelector("#reportTechnicianFilter")?.addEventListener("change", (event) => {
    state.reportTechnicianFilter = event.currentTarget.value;
    state.selectedReportId = "";
    updateReportResults();
  });
  document.querySelector("#resetReportFilters")?.addEventListener("click", () => {
    state.reportSearch = "";
    state.reportStatusFilter = "all";
    state.reportTypeFilter = "all";
    state.reportClientFilter = "all";
    state.reportSiteFilter = "all";
    state.reportPeriodFilter = "all";
    state.reportTechnicianFilter = "all";
    state.reportQuickFilter = "";
    state.selectedReportId = "";
    renderReports();
  });
  bindReportConsolidationPanel();
  bindReportActions();
}

// Keep native selects mounted while their change event is being processed.
async function initReportCoverage() {
  const root = document.querySelector("#reportCoverageBody");
  root.textContent = "Chargement des clients…";
  try {
    const { clients } = await api("/api/clients");
    if (!root.isConnected) return;
    root.innerHTML = `<div class="toolbar"><label>Client<select id="coverageClient"><option value="">Choisir un client</option>${clients.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join("")}</select></label><button type="button" class="secondary" id="coverageRefresh">Actualiser</button></div>
      <p class="muted">Parc actif et contrôles retrouvés sur toutes les périodes. Un contrôle retrouvé ne signifie pas que l'équipement est conforme. Les rapports principaux ne sont pas comptés deux fois.</p><div id="coverageResults" aria-live="polite"></div>`;
    let request = 0;
    const refresh = async () => {
      const ticket = ++request;
      const clientId = root.querySelector("#coverageClient").value;
      const results = root.querySelector("#coverageResults");
      if (!clientId) { results.textContent = "Choisissez un client pour vérifier son parc."; return; }
      results.textContent = "Vérification en cours…";
      try {
        const data = await api(`/api/reports/coverage?clientId=${encodeURIComponent(clientId)}`);
        if (ticket !== request || !root.isConnected) return;
        let stage = "missing", page = 1, site = "", zone = "";
        const draw = () => {
          const scoped = data.equipment.filter(a => !site || (a.siteId || a.siteAddress || "") === site).filter(a => !zone || (a.zone || "Non renseignée") === zone);
          const counts = { all: scoped.length, controlled: scoped.filter(a => a.controls.length).length, missing: scoped.filter(a => !a.controls.length).length, multiple: scoped.filter(a => a.controls.length > 1).length };
          const rows = scoped.filter(a => stage === "all" || (stage === "missing" ? !a.controls.length : stage === "multiple" ? a.controls.length > 1 : a.controls.length > 0));
          const pages = Math.max(1, Math.ceil(rows.length / 25)); page = Math.min(page, pages);
          const sites = [...new Map(data.equipment.map(a => [a.siteId || a.siteAddress || "", a.siteAddress || "Site non renseigné"])).entries()];
          const zones = uniqueValues(data.equipment.filter(a => !site || (a.siteId || a.siteAddress || "") === site).map(a => a.zone || "Non renseignée"));
          results.innerHTML = `<div class="toolbar"><label>Site<select id="coverageSite"><option value="">Tous les sites</option>${sites.filter(([id]) => id).map(([id,name]) => `<option value="${escapeHtml(id)}" ${site === id ? "selected" : ""}>${escapeHtml(name)}</option>`).join("")}</select></label><label>Zone / Secteur<select id="coverageZone"><option value="">Toutes les zones</option>${zones.map(z => `<option ${zone === z ? "selected" : ""}>${escapeHtml(z)}</option>`).join("")}</select></label></div>
            <div class="report-stage-tabs">${[["all","Parc actif"],["controlled","Contrôlés"],["missing","Sans contrôle retrouvé"],["multiple","Contrôles multiples"]].map(([key,label]) => `<button type="button" data-coverage-stage="${key}" aria-pressed="${stage === key}" class="${stage === key ? "active" : ""}"><strong>${label}</strong><span>${counts[key]}</span></button>`).join("")}</div>
            <p class="muted">Sans contrôle retrouvé : vérifier la synchronisation et les rattachements avant de conclure à une intervention manquante. Plusieurs contrôles peuvent correspondre à plusieurs passages légitimes.</p>
            <div class="table-wrap"><table class="modern-table"><thead><tr><th>Code SCR</th><th>Équipement</th><th>Site / Zone</th><th>Localisation / Série</th><th>Contrôles terrain</th></tr></thead><tbody>${rows.slice((page-1)*25,page*25).map(a => `<tr><td>${escapeHtml(a.assetCode)}</td><td>${escapeHtml(a.equipmentType)} ${escapeHtml(a.capacity || "")}</td><td>${escapeHtml(a.siteAddress || "")}<br>${escapeHtml(a.zone || "Non renseignée")}</td><td>${escapeHtml(a.location || "Non renseignée")}<br>${escapeHtml(a.serialNumber || "")}</td><td>${a.controls.length ? `<details><summary>${a.controls.length} contrôle(s) · Dernier : ${escapeHtml(a.controls[0].visitDate || "Date non renseignée")}</summary>${a.controls.map(c => `<p><button type="button" class="secondary" data-coverage-report="${escapeHtml(c.id)}">${escapeHtml(c.reportNumber || "Consulter")}</button> ${escapeHtml(c.visitDate || "")} · ${escapeHtml(c.technicianName)} · ${escapeHtml(c.status)}</p>`).join("")}</details>` : "Aucun contrôle retrouvé"}</td></tr>`).join("") || `<tr><td colspan="5">Aucun équipement dans cette sélection.</td></tr>`}</tbody></table></div>
            <div class="toolbar"><span>${rows.length} équipement(s) · Page ${page} / ${pages}</span><button type="button" class="secondary" id="coveragePrev" ${page === 1 ? "disabled" : ""}>Précédent</button><button type="button" class="secondary" id="coverageNext" ${page === pages ? "disabled" : ""}>Suivant</button></div><div id="coverageReportDetail"></div>`;
          results.querySelectorAll("[data-coverage-stage]").forEach(b => b.onclick = () => { stage = b.dataset.coverageStage; page = 1; draw(); });
          results.querySelector("#coverageSite").onchange = e => { site = e.target.value; zone = ""; page = 1; draw(); };
          results.querySelector("#coverageZone").onchange = e => { zone = e.target.value; page = 1; draw(); };
          results.querySelector("#coveragePrev").onclick = () => { page--; draw(); };
          results.querySelector("#coverageNext").onclick = () => { page++; draw(); };
          results.querySelectorAll("[data-coverage-report]").forEach(b => b.onclick = async () => {
            const detail = results.querySelector("#coverageReportDetail");
            detail.textContent = "Chargement du contrôle…";
            try {
              const { report } = await api(`/api/reports/${encodeURIComponent(b.dataset.coverageReport)}`);
              if (!detail.isConnected) return;
              detail.innerHTML = `<button type="button" class="secondary" data-close-coverage>Fermer le contrôle</button>${reportCard(report)}`;
              detail.querySelector("[data-close-coverage]").onclick = () => { detail.innerHTML = ""; };
              bindReportActions(detail);
              detail.scrollIntoView({ block: "start", behavior: "smooth" });
            } catch (error) { detail.textContent = error.message; }
          });
        };
        draw();
      } catch (error) { if (ticket === request) results.textContent = `Chargement impossible : ${error.message}. Vous pouvez réessayer avec Actualiser.`; }
    };
    root.querySelector("#coverageClient").onchange = refresh;
    root.querySelector("#coverageRefresh").onclick = refresh;
    const selected = clients.find(c => reportFilterValue(c.name) === state.reportClientFilter);
    if (selected) { root.querySelector("#coverageClient").value = selected.id; refresh(); }
  } catch (error) {
    root.textContent = `Chargement impossible : ${error.message}`;
    const retry = document.createElement("button"); retry.textContent = "Réessayer"; retry.onclick = initReportCoverage; root.append(retry);
  }
}

function updateReportResults() {
  const table = document.querySelector(".reports-workbench-table");
  if (!table || state.view !== "reports") return;
  const reports = filteredReports();
  table.querySelector("tbody").innerHTML = reports.length
    ? reportPageRows(reports).map(reportWorkbenchRow).join("")
    : `<tr><td colspan="8"><div class="empty-table">Aucun rapport ne correspond aux filtres.</div></td></tr>`;
  const pager = document.querySelector("#reportPager");
  if (pager) {
    pager.innerHTML = reportPagerHtml(reports);
    bindReportPager();
  }
  document.querySelector("#reportResultCount").textContent = `${reports.length} résultat(s). Chaque ligne représente un rapport principal ou terrain existant.`;
  const bannerCount = document.querySelector(".action-filter-banner > div > span");
  if (bannerCount) bannerCount.textContent = `${reports.length} élément(s) affiché(s) sur ${state.reports.length}.`;
  document.querySelector(".report-detail-focus")?.remove();
  bindReportActions(table);
}

// La liste des rapports (plus de 1 200) s'affiche par pages de 25.
const REPORTS_PER_PAGE = 25;
let reportPagerFilterKey = "";

function reportPageRows(reports) {
  const key = [state.reportQuickFilter, state.reportSearch, state.reportStatusFilter, state.reportClientFilter, reports.length].join("|");
  if (key !== reportPagerFilterKey) {
    reportPagerFilterKey = key;
    state.reportPage = 1;
  }
  const pages = Math.max(1, Math.ceil(reports.length / REPORTS_PER_PAGE));
  state.reportPage = Math.min(Math.max(1, Number(state.reportPage) || 1), pages);
  const start = (state.reportPage - 1) * REPORTS_PER_PAGE;
  return reports.slice(start, start + REPORTS_PER_PAGE);
}

function reportPagerHtml(reports) {
  const pages = Math.max(1, Math.ceil(reports.length / REPORTS_PER_PAGE));
  if (pages <= 1) return "";
  const page = state.reportPage || 1;
  const first = (page - 1) * REPORTS_PER_PAGE + 1;
  const last = Math.min(page * REPORTS_PER_PAGE, reports.length);
  return `<span class="muted">${first}–${last} sur ${reports.length}</span>
    <button type="button" class="secondary" data-report-page="-1" ${page <= 1 ? "disabled" : ""}>Précédent</button>
    <span>Page ${page} / ${pages}</span>
    <button type="button" class="secondary" data-report-page="1" ${page >= pages ? "disabled" : ""}>Suivant</button>`;
}

function bindReportPager() {
  document.querySelectorAll("[data-report-page]").forEach((button) => {
    button.addEventListener("click", () => {
      state.reportPage = (Number(state.reportPage) || 1) + Number(button.dataset.reportPage);
      updateReportResults();
      document.querySelector(".reports-workbench-table")?.scrollIntoView({ block: "start" });
    });
  });
}

function reportStageTabs() {
  const reports = (state.reports || []).filter((report) => !report.typeDetails?._mainReportId);
  return [
    { value: "", label: "Tous", count: reports.length },
    { value: "submitted", label: "À valider", count: reports.filter((report) => reportAwaitingValidation(report)).length },
    { value: "validated", label: "Validés", count: reports.filter((report) => report.status === "Valide").length },
    { value: "to-send", label: "À envoyer", count: reports.filter(reportIsReadyToSend).length },
    { value: "with-anomalies", label: "Avec anomalies", count: reports.filter(reportHasAnomaly).length },
    { value: "source-controls", label: "Contrôles rattachés", count: (state.reports || []).filter((report) => report.typeDetails?._mainReportId).length }
  ];
}

function reportWorkbenchRow(report) {
  const statusActions = reportStatusActions(report);
  const canValidate = statusActions.some((action) => action.status === "Valide");
  return `
    <tr class="${state.selectedReportId === report.id ? "selected-row" : ""}">
      <td>
        <strong>${escapeHtml(report.reportNumber || report.id)}</strong>
        ${report.typeDetails?.consolidated ? `<div class="muted">Rapport principal · ${escapeHtml(report.typeDetails.sourceReportCount)} contrôles</div>` : ""}
        ${report.typeDetails?._revisionOfNumber ? `<div class="muted">Version ${Number(report.typeDetails._revisionNumber)} · issue de ${escapeHtml(report.typeDetails._revisionOfNumber)}</div>` : ""}
        <div class="muted">${escapeHtml(report.sourcePlanningId ? `Intervention ${report.sourcePlanningId}` : "Rapport terrain")}</div>
      </td>
      <td>
        <strong>${escapeHtml(report.clientName || "-")}</strong>
        <div class="muted">${escapeHtml(report.siteAddress || "-")}</div>
      </td>
      <td>
        ${escapeHtml(report.reportTypeLabel || REPORT_TYPES[report.reportType]?.label || "Intervention")}
        <div class="muted">${escapeHtml(report.technicianName || report.technicianId || "Technicien non renseigné")}</div>
      </td>
      <td>${escapeHtml(formatDate(report.visitDate) || report.visitDate || "-")}</td>
      <td><strong>${escapeHtml(reportEquipmentCount(report))}</strong></td>
      <td><span class="eaie-risk ${reportHasAnomaly(report) ? "warn" : "ok"}">${escapeHtml(reportAnomalyCount(report))}</span></td>
      <td>${reportStatusPill(report)}</td>
      <td>
        <div class="table-actions report-row-actions">
          <button type="button" class="secondary" data-view-report="${escapeHtml(report.id)}">Voir</button>
          ${canValidate ? `<button type="button" data-report-status="Valide" data-report-id="${escapeHtml(report.id)}">Valider</button>` : ""}
          <button type="button" class="secondary" data-print-report="${escapeHtml(report.id)}" data-report-audience="${report.typeDetails?._mainReportId ? "internal" : "client"}" data-report-variant="${report.typeDetails?._mainReportId ? "internal" : "client-complete"}">PDF</button>
          ${report.typeDetails?._mainReportId ? `<button type="button" class="secondary" data-view-report="${escapeHtml(report.typeDetails._mainReportId)}">Rapport principal</button>` : `<button type="button" class="secondary" data-email-report="${escapeHtml(report.id)}">Envoyer</button>`}
        </div>
      </td>
    </tr>
  `;
}

function reportStatusPill(report) {
  if (report.typeDetails?._mainReportId) return `<span class="eaie-risk">Rattaché au rapport principal</span>`;
  const label = reportStatusLabel(report.status);
  const tone = report.status === "Valide" ? "ok" : report.status === "Correction demandee" ? "bad" : report.status === "Soumis validation" ? "warn" : "";
  return `<span class="eaie-risk ${tone}">${escapeHtml(label)}</span>`;
}

function reportIsReadyToSend(report) {
  return report.status === "Valide" && !report.portalPublished;
}

function reportHasAnomaly(report) {
  return reportAnomalyCount(report) > 0 || Boolean(String(report.anomalies || "").trim());
}

function reportClientOptions() {
  return uniqueReportFilterOptions(state.reports || [], (report) => report.clientName);
}

function reportSiteOptions() {
  return uniqueReportFilterOptions(
    (state.reports || []).filter((report) => state.reportClientFilter === "all" || reportFilterValue(report.clientName) === state.reportClientFilter),
    (report) => report.siteAddress
  );
}

function reportTechnicianOptions() {
  return uniqueReportFilterOptions(state.reports || [], (report) => report.technicianName || report.technicianId);
}

function uniqueReportFilterOptions(items, getLabel) {
  const options = new Map();
  items.forEach((item) => {
    const label = String(getLabel(item) || "").trim();
    const value = reportFilterValue(label);
    if (!label || !value || options.has(value)) return;
    options.set(value, { value, label });
  });
  return [...options.values()].sort((a, b) => a.label.localeCompare(b.label));
}

function reportFilterValue(value) {
  return normalizeSearch(value);
}

function reportMatchesPeriod(report) {
  const filter = state.reportPeriodFilter || "all";
  if (filter === "all") return true;
  const date = String(report.visitDate || "").slice(0, 10);
  if (!date) return false;
  const today = new Date().toISOString().slice(0, 10);
  if (filter === "today") return date === today;
  if (filter === "month") return date.slice(0, 7) === today.slice(0, 7);
  const days = Number(filter);
  return Number.isFinite(days) && date >= addDays(today, -days);
}

function reportRevisionBase() {
  return (state.reports || []).find((report) => report.id === state.reportConsolidationRevision) || null;
}

function reportRevisionOptions() {
  return (state.reports || []).filter((report) => report.clientName === state.reportConsolidationClient && report.status === "Valide" && report.typeDetails?.consolidated && !report.typeDetails?._mergedReportIds && Array.isArray(report.typeDetails._sourceReportIds) && !(state.reports || []).some((other) => other.typeDetails?._revisionOf === report.id));
}

function reportConsolidationCandidates() {
  if (!state.reportConsolidationClient || !state.reportConsolidationSite || !state.reportConsolidationDate || !state.reportConsolidationType) return [];
  const originalIds = reportRevisionBase()?.typeDetails._sourceReportIds || [];
  return (state.reports || []).filter((report) => {
    if (originalIds.includes(report.id)) return true;
    if (report.typeDetails?._mainReportId || report.typeDetails?.consolidated) return false;
    if (String(report.summary || "").toLowerCase().includes("rapport consolidé")) return false;
    if (!reportEquipmentCount(report)) return false;
    if (state.reportConsolidationClient && report.clientName !== state.reportConsolidationClient) return false;
    if (report.visitDate < state.reportConsolidationDate || report.visitDate > (state.reportConsolidationEndDate || state.reportConsolidationDate)) return false;
    if (report.reportType !== state.reportConsolidationType) return false;
    if (state.reportConsolidationSite !== "__all_sites__" && report.siteAddress !== state.reportConsolidationSite) return false;
    return true;
  });
}

function selectedReportControls() {
  const originalIds = reportRevisionBase()?.typeDetails._sourceReportIds || [];
  return reportConsolidationCandidates().filter((report) => originalIds.includes(report.id) || !(state.reportConsolidationExcluded || []).includes(report.id));
}

function renderReportConsolidationPanel() {
  if (!roleCanManageDirectionScope()) return "";
  const clients = uniqueValues((state.reports || []).map((report) => report.clientName));
  const dates = uniqueValues((state.reports || [])
    .filter((report) => !state.reportConsolidationClient || report.clientName === state.reportConsolidationClient)
    .map((report) => report.visitDate)).reverse();
  const sites = uniqueValues((state.reports || [])
    .filter((report) => !state.reportConsolidationClient || report.clientName === state.reportConsolidationClient)
    .map((report) => report.siteAddress));
  const candidates = selectedReportControls();
  const base = reportRevisionBase();
  const originalIds = base?.typeDetails._sourceReportIds || [];
  const equipmentCount = candidates.reduce((sum, report) => sum + reportEquipmentCount(report), 0);
  const anomalyCount = candidates.reduce((sum, report) => sum + reportAnomalyCount(report), 0);
  const disabled = candidates.length < 2 || !state.reportConsolidationCampaign?.trim() ? "disabled" : "";
  return `
    <section class="panel report-consolidation-panel">
      <div class="toolbar dashboard-toolbar">
        <div>
          <strong>Rapport principal d'intervention</strong>
          <button type="button" class="secondary" id="mergeMainReports">Regrouper des rapports principaux</button>
          <div class="muted">Une validation pour l'intervention. Les contrôles individuels restent dans l'historique.</div>
        </div>
        <span class="badge">${candidates.length} rapport(s) · ${equipmentCount} équipement(s)</span>
      </div>
      <div class="form-grid compact">
        <label>Client
          <select id="reportConsolidationClient">
            <option value="">Choisir un client</option>
            ${clients.map((client) => `<option value="${escapeHtml(client)}" ${state.reportConsolidationClient === client ? "selected" : ""}>${escapeHtml(client)}</option>`).join("")}
          </select>
        </label>
        <label>Rapport de départ
          <select id="reportConsolidationRevision">
            <option value="">Nouveau rapport indépendant</option>
            ${reportRevisionOptions().map((report) => `<option value="${escapeHtml(report.id)}" ${base?.id === report.id ? "selected" : ""}>Compléter ${escapeHtml(report.reportNumber)} · ${escapeHtml(report.siteAddress)}</option>`).join("")}
          </select>
        </label>
        <label>Début de période
          <select id="reportConsolidationDate">
            <option value="">Choisir une date</option>
            ${dates.map((date) => `<option value="${escapeHtml(date)}" ${state.reportConsolidationDate === date ? "selected" : ""}>${escapeHtml(date)}</option>`).join("")}
          </select>
        </label>
        <label>Fin de période
          <select id="reportConsolidationEndDate">
            <option value="">Même jour</option>
            ${dates.map((date) => `<option value="${escapeHtml(date)}" ${state.reportConsolidationEndDate === date ? "selected" : ""}>${escapeHtml(date)}</option>`).join("")}
          </select>
        </label>
        <label>Type d'intervention
          <select id="reportConsolidationType">
            <option value="">Choisir un type</option>
            ${reportTypeOptions(state.reports).filter((option) => option.value !== "all").map((option) => `<option value="${escapeHtml(option.value)}" ${state.reportConsolidationType === option.value ? "selected" : ""}>${escapeHtml(option.label)}</option>`).join("")}
          </select>
        </label>
        <label>Intervention / campagne
          <input id="reportConsolidationCampaign" value="${escapeHtml(state.reportConsolidationCampaign || "")}" placeholder="Maintenance SERVAIR - septembre 2026">
        </label>
        <label>Site
          <select id="reportConsolidationSite">
            <option value="">Choisir un site</option>
            <option value="__all_sites__" ${state.reportConsolidationSite === "__all_sites__" ? "selected" : ""}>Tous les sites du client</option>
            ${sites.map((site) => `<option value="${escapeHtml(site)}" ${state.reportConsolidationSite === site ? "selected" : ""}>${escapeHtml(site)}</option>`).join("")}
          </select>
        </label>
        <div class="report-consolidation-summary">
          <strong>${equipmentCount} équipement(s)</strong>
          <span>${anomalyCount} anomalie(s) · ${candidates.length} rapport(s) source</span>
        </div>
      </div>
      <details class="report-source-selection">
        <summary>Contrôles à inclure dans l'intervention</summary>
        ${reportConsolidationCandidates().map((report) => `<label class="check"><input type="checkbox" data-source-control="${escapeHtml(report.id)}" ${originalIds.includes(report.id) ? "checked disabled" : (state.reportConsolidationExcluded || []).includes(report.id) ? "" : "checked"}>${escapeHtml(report.reportNumber || report.id)} · ${escapeHtml(report.visitDate)} · ${escapeHtml(report.technicianName || "")} · ${reportEquipmentCount(report)} équipement(s)${originalIds.includes(report.id) ? " · Déjà inclus, conservé" : ""}</label>`).join("")}
      </details>
      <div class="toolbar">
        <span class="muted">${base ? `Nouvelle version de ${escapeHtml(base.reportNumber)}. L'original reste conservé. Les contrôles répétés seront comparés avant création.` : candidates.length < 2 ? "Sélectionnez au moins deux rapports terrain à consolider." : "Le rapport consolidé sera créé en brouillon pour contrôle avant validation."}</span>
        <button type="button" id="consolidateReportsButton" ${disabled}>${base ? "Préparer la nouvelle version" : "Préparer le rapport principal"}</button>
      </div>
    </section>
  `;
}

function bindReportConsolidationPanel() {
  document.querySelector("#mergeMainReports")?.addEventListener("click", openMainReportMerge);
  document.querySelector("#reportConsolidationRevision")?.addEventListener("change", (event) => {
    state.reportConsolidationRevision = event.currentTarget.value;
    state.reportConsolidationExcluded = [];
    const base = reportRevisionBase();
    if (base) {
      state.reportConsolidationSite = base.typeDetails?._allSites ? "__all_sites__" : base.siteAddress;
      state.reportConsolidationType = base.reportType;
      const dates = (state.reports || []).filter((report) => report.clientName === base.clientName && (base.typeDetails?._allSites || report.siteAddress === base.siteAddress) && report.reportType === base.reportType).map((report) => report.visitDate).filter(Boolean).sort();
      state.reportConsolidationDate = dates[0] || base.visitDate;
      state.reportConsolidationEndDate = dates.at(-1) || base.visitDate;
      state.reportConsolidationCampaign = `Mise à jour de ${base.reportNumber}`;
    }
    updateReportConsolidationPanel("revision");
  });
  const clientInput = document.querySelector("#reportConsolidationClient");
  const dateInput = document.querySelector("#reportConsolidationDate");
  const siteInput = document.querySelector("#reportConsolidationSite");
  clientInput?.addEventListener("change", (event) => {
    state.reportConsolidationClient = event.currentTarget.value;
    state.reportConsolidationRevision = "";
    state.reportConsolidationCampaign = "";
    state.reportConsolidationDate = "";
    state.reportConsolidationEndDate = "";
    state.reportConsolidationExcluded = [];
    state.reportConsolidationSite = "";
    updateReportConsolidationPanel("client");
  });
  dateInput?.addEventListener("change", (event) => {
    state.reportConsolidationDate = event.currentTarget.value;
    state.reportConsolidationEndDate = event.currentTarget.value;
    state.reportConsolidationExcluded = [];
    if (!reportRevisionBase()) state.reportConsolidationSite = "";
    updateReportConsolidationPanel("date");
  });
  siteInput?.addEventListener("change", (event) => {
    state.reportConsolidationSite = event.currentTarget.value;
    const base = reportRevisionBase();
    if ((base?.typeDetails?._allSites ? "__all_sites__" : base?.siteAddress) !== state.reportConsolidationSite) state.reportConsolidationRevision = "";
    state.reportConsolidationExcluded = [];
    updateReportConsolidationPanel("site");
  });
  document.querySelector("#reportConsolidationEndDate")?.addEventListener("change", (event) => {
    state.reportConsolidationEndDate = event.currentTarget.value;
    state.reportConsolidationExcluded = [];
    updateReportConsolidationPanel("end");
  });
  document.querySelector("#reportConsolidationType")?.addEventListener("change", (event) => {
    state.reportConsolidationType = event.currentTarget.value;
    if (reportRevisionBase()?.reportType !== state.reportConsolidationType) state.reportConsolidationRevision = "";
    state.reportConsolidationExcluded = [];
    updateReportConsolidationPanel("type");
  });
  document.querySelector("#reportConsolidationCampaign")?.addEventListener("input", (event) => {
    state.reportConsolidationCampaign = event.currentTarget.value;
    document.querySelector("#consolidateReportsButton").disabled = !state.reportConsolidationCampaign.trim() || selectedReportControls().length < 2;
  });
  document.querySelector(".report-source-selection")?.addEventListener("change", (event) => {
    const id = event.target.dataset.sourceControl;
    if (!id) return;
    state.reportConsolidationExcluded = (state.reportConsolidationExcluded || []).filter((value) => value !== id);
    if (!event.target.checked) state.reportConsolidationExcluded.push(id);
    updateReportConsolidationPanel("selection");
  });
  document.querySelector("#consolidateReportsButton")?.addEventListener("click", consolidateSelectedReports);
}

function updateReportConsolidationPanel(changedFilter) {
  const panel = document.querySelector(".report-consolidation-panel");
  if (!panel) return;
  const template = document.createElement("template");
  template.innerHTML = renderReportConsolidationPanel();
  const next = template.content;
  const dependentFilters = changedFilter === "revision"
    ? ["#reportConsolidationDate", "#reportConsolidationEndDate", "#reportConsolidationSite", "#reportConsolidationType"]
    : changedFilter === "client"
    ? ["#reportConsolidationDate", "#reportConsolidationEndDate", "#reportConsolidationSite"]
    : changedFilter === "date" ? ["#reportConsolidationEndDate", "#reportConsolidationSite"] : [];
  dependentFilters.forEach((selector) => {
    panel.querySelector(selector).innerHTML = next.querySelector(selector).innerHTML;
  });
  panel.querySelector("#reportConsolidationRevision").innerHTML = next.querySelector("#reportConsolidationRevision").innerHTML;
  if (["revision", "client"].includes(changedFilter)) panel.querySelector("#reportConsolidationCampaign").value = state.reportConsolidationCampaign || "";
  [".badge", ".report-consolidation-summary", ".toolbar > .muted"].forEach((selector) => {
    panel.querySelector(selector).innerHTML = next.querySelector(selector).innerHTML;
  });
  panel.querySelector("#consolidateReportsButton").disabled = next.querySelector("#consolidateReportsButton").disabled;
  panel.querySelector("#consolidateReportsButton").textContent = next.querySelector("#consolidateReportsButton").textContent;
  if (changedFilter !== "selection") panel.querySelector(".report-source-selection").innerHTML = next.querySelector(".report-source-selection").innerHTML;
}

function chooseReportControls(preview) {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "report-comparison-dialog";
    dialog.setAttribute("aria-label", "Comparer les contrôles répétés");
    dialog.innerHTML = `<form><h2>Comparer les contrôles répétés</h2>
      <p>Choisissez le contrôle retenu pour chaque équipement. Vous pouvez préciser un motif, mais ce n’est pas obligatoire. Aucun contrôle original ne sera supprimé. Les anomalies historiques restent conservées et doivent être vérifiées avant validation.</p>
      ${preview.conflicts.map((group, index) => `<fieldset><legend>${escapeHtml(group.code)}</legend>
        ${group.controls.map((control) => `<label class="report-comparison-choice"><input type="radio" name="control-${index}" value="${escapeHtml(control.choice)}" required><span><strong>${escapeHtml(control.reportNumber)}</strong> · ${escapeHtml(control.date)}<br>
        ${escapeHtml(control.technician || "")} · ${escapeHtml(control.createdAt || "")}<br>
        <b>${escapeHtml(control.status)}</b> · ${escapeHtml(control.action)}<br>${escapeHtml(control.observation)}<br>${escapeHtml(control.checklist || "")}</span></label>`).join("")}
        <label>Motif du choix (facultatif)<textarea name="reason-${index}" rows="2" maxlength="1000"></textarea></label></fieldset>`).join("")}
      <div class="report-comparison-actions"><button type="button" class="secondary" data-cancel>Annuler</button><button type="submit">Confirmer les choix</button></div></form>`;
    const finish = (value) => { dialog.close(); dialog.remove(); resolve(value); };
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); finish(null); });
    dialog.querySelector("[data-cancel]").onclick = () => finish(null);
    dialog.querySelector("form").onsubmit = (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const resolutions = {};
      for (const [index, group] of preview.conflicts.entries()) {
        const reason = String(data.get(`reason-${index}`) || "").trim();
        resolutions[group.key] = { choice: data.get(`control-${index}`), reason };
      }
      finish(resolutions);
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}

async function openMainReportMerge() {
  const reports = (state.reports || []).filter((r) => r.typeDetails?.consolidated && !r.typeDetails?._mainReportId);
  const dialog = document.createElement("dialog");
  dialog.className = "report-comparison-dialog";
  dialog.setAttribute("aria-label", "Regrouper des rapports principaux");
  dialog.innerHTML = `<form class="stack"><h2>Regrouper des rapports principaux</h2>
    <label>Client<select name="client"><option value="">Choisir un client</option>${uniqueValues(reports.map(r => r.clientName)).map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("")}</select></label>
    <label>Intervention / campagne<input name="campaign" required maxlength="200"></label>
    <div data-reports class="stack"></div><p role="status"></p>
    <div class="row-actions"><button type="button" class="secondary" data-close>Annuler</button><button type="submit">Comparer et préparer le rapport</button></div></form>`;
  const form = dialog.querySelector("form"), message = dialog.querySelector('[role="status"]');
  let busy = false;
  form.addEventListener("change", () => { message.textContent = ""; });
  const close = () => { if (!busy) { dialog.close(); dialog.remove(); } };
  dialog.querySelector("[data-close]").onclick = close;
  dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
  form.elements.client.onchange = () => {
    dialog.querySelector("[data-reports]").innerHTML = reports.filter(r => r.clientName === form.elements.client.value).map(r => `<label class="check"><input type="checkbox" name="report" value="${escapeHtml(r.id)}">${escapeHtml(r.reportNumber)} · ${escapeHtml(r.siteAddress)} · ${escapeHtml(r.visitDate)} · ${reportEquipmentCount(r)} équipements</label>`).join("");
  };
  form.onsubmit = async event => {
    event.preventDefault(); if (busy) return;
    const ids = [...form.querySelectorAll('[name="report"]:checked')].map(input => input.value);
    if (ids.length < 2) { message.textContent = "Choisissez au moins deux rapports principaux."; return; }
    busy = true; form.querySelector('[type="submit"]').disabled = true;
    try {
      const payload = { mergeMain: true, reportIds: ids, clientName: form.elements.client.value, campaign: form.elements.campaign.value };
      const preview = await api("/api/reports/consolidate", { method:"POST", body:JSON.stringify({...payload, preview:true}) });
      const resolutions = preview.conflicts.length ? await chooseReportControls(preview) : {};
      if (!resolutions) return;
      if (!confirm(`Créer un brouillon de ${preview.equipmentCount} équipements à partir de ${ids.length} rapports ? Les originaux restent inchangés. Aucun envoi automatique.`)) return;
      const response = await api("/api/reports/consolidate", { method:"POST", body:JSON.stringify({...payload, resolutions, comparisonToken:preview.comparisonToken}) });
      busy = false; close();
      await loadDataset("reports", true);
      state.selectedReportId = response.report.id;
      renderReports();
      await openReportContentEditor(response.report.id);
    } catch (error) { message.textContent = error.message; }
    finally { busy = false; if (dialog.isConnected) form.querySelector('[type="submit"]').disabled = false; }
  };
  document.body.append(dialog); dialog.showModal();
}

async function consolidateSelectedReports() {
  const candidates = selectedReportControls();
  if (candidates.length < 2) return;
  const button = document.querySelector("#consolidateReportsButton");
  if (button) button.disabled = true;
  try {
    const payload = {
      reportIds: candidates.map((report) => report.id), campaign: state.reportConsolidationCampaign,
      revisionOf: state.reportConsolidationRevision || "",
      clientName: state.reportConsolidationClient, visitDate: state.reportConsolidationDate,
      allSites: state.reportConsolidationSite === "__all_sites__",
      siteAddress: state.reportConsolidationSite === "__all_sites__" ? "" : state.reportConsolidationSite
    };
    const preview = await api("/api/reports/consolidate", { method: "POST", body: JSON.stringify({ ...payload, preview: true }) });
    const resolutions = preview.conflicts.length ? await chooseReportControls(preview) : {};
    if (!resolutions) return;
    if (!window.confirm(`Créer ${payload.revisionOf ? "une nouvelle version en conservant le rapport original" : "le rapport principal"} avec ${preview.equipmentCount} équipement(s) et ${preview.sourceCount} contrôles source conservés ?`)) return;
    const response = await api("/api/reports/consolidate", {
      method: "POST",
      body: JSON.stringify({ ...payload, resolutions, comparisonToken: preview.comparisonToken })
    });
    await loadDataset("reports", true);
    state.reportConsolidationRevision = "";
    state.reportStatusFilter = "all";
    state.reportTypeFilter = "all";
    state.reportQuickFilter = "";
    state.selectedReportId = response.report.id;
    state.reportClientFilter = reportFilterValue(response.report.clientName);
    state.reportSiteFilter = "all";
    state.reportTechnicianFilter = "all";
    state.reportPeriodFilter = "all";
    state.reportSearch = "";
    alert("Rapport consolidé créé en brouillon. Vous pouvez maintenant le contrôler avant validation.");
    renderReports();
  } catch (error) {
    alert(error.message);
  } finally {
    if (button?.isConnected) button.disabled = false;
  }
}

function reportPhotoPreviewItems(photos = []) {
  return (Array.isArray(photos) ? photos : []).map((photo, index) => {
    if (typeof photo === "string") {
      return { src: photo, caption: `Photo rapport ${index + 1}` };
    }
    return {
      src: String(photo?.src || photo?.dataUrl || ""),
      caption: String(photo?.caption || `Photo rapport ${index + 1}`)
    };
  }).filter((photo) => photo.src.startsWith("data:image/"));
}

function reportEquipmentCount(report) {
  return Number(report?.equipmentCount ?? report?.equipmentItems?.length ?? 0);
}

function reportAnomalyCount(report) {
  return Number(report?.anomalyCount ?? report?.anomalyItems?.length ?? 0);
}

function reportPhotoCount(report) {
  return Number(report?.photoCount ?? report?.photos?.length ?? 0);
}

function reportCard(report) {
  const details = Object.entries(report.typeDetails || {}).filter(([key, value]) => !key.startsWith("_") && value);
  const sectionFiles = report.sectionFiles || {};
  const equipmentItems = report.equipmentItems || [];
  const anomalyItems = report.anomalyItems || [];
  const hasFullDetail = report.fullDetail !== false;
  const equipmentCount = reportEquipmentCount(report);
  const anomalyCount = reportAnomalyCount(report);
  const photoCount = reportPhotoCount(report);
  const statusActions = reportStatusActions(report);
  const qualityIssues = reportQualityIssues(report);
  const reportPhotos = reportPhotoPreviewItems(report.photos);
  return `
    <article class="card">
      <div class="report-head">
        <div>
          <strong>${escapeHtml(report.clientName)}</strong>
          <div class="muted">${escapeHtml(report.siteAddress)} · ${escapeHtml(report.visitDate)}</div>
          <div class="muted">${escapeHtml(report.reportNumber || "Numero de rapport non defini")}</div>
          ${report.typeDetails?._revisionOfNumber ? `<div class="muted">Version ${Number(report.typeDetails._revisionNumber)} · issue de ${escapeHtml(report.typeDetails._revisionOfNumber)}</div>` : ""}
          ${report.clientEmail ? `<div class="muted">${escapeHtml(report.clientEmail)}</div>` : ""}
        </div>
        <div class="badge-row">
          <span class="badge">${escapeHtml(report.reportTypeLabel || REPORT_TYPES[report.reportType]?.label || "Rapport terrain")}</span>
          <span class="badge">${escapeHtml(interventionStatusLabel(report.interventionStatus))}</span>
          <span class="badge">${escapeHtml(reportStatusLabel(report.status))}</span>
        </div>
      </div>
      <div class="quality-list">
        ${qualityIssues.length ? qualityIssues.map((issue) => `<span class="quality-chip warn">${escapeHtml(issue)}</span>`).join("") : `<span class="quality-chip ok">Dossier pret</span>`}
      </div>
      <dl class="detail-grid">
        <div>
          <dt>Heure arrivee</dt>
          <dd>${escapeHtml(report.arrivalTime || "-")}</dd>
        </div>
        <div>
          <dt>Heure depart</dt>
          <dd>${escapeHtml(report.departureTime || "-")}</dd>
        </div>
        <div>
          <dt>Duree sur site</dt>
          <dd>${escapeHtml(interventionDurationLabel(report.arrivalTime, report.departureTime))}</dd>
        </div>
        <div>
          <dt>GPS</dt>
          <dd>${escapeHtml(gpsLabel(report))}</dd>
        </div>
      </dl>
      <p>${escapeHtml(report.summary)}</p>
      ${report.typeDetails?.consolidated ? `<details><summary>Rapports sources conservés (${escapeHtml(report.typeDetails.sourceReportCount)})</summary>${(state.reports || []).filter((source) => report.typeDetails?._sourceReportIds?.includes(source.id)).map((source) => `<p><button type="button" class="secondary" data-view-report="${escapeHtml(source.id)}">${escapeHtml(source.reportNumber || source.id)}</button> ${escapeHtml(source.visitDate)} · ${escapeHtml(source.technicianName || "")} · ${reportEquipmentCount(source)} équipement(s)</p>`).join("")}</details>` : ""}
      ${roleCanManageDirectionScope() && report.typeDetails?._controlResolutions?.length ? `<details><summary>Choix des contrôles retenus · traçabilité interne</summary>${report.typeDetails._controlResolutions.map((resolution) => `<p><strong>${escapeHtml(resolution.equipment)}</strong> · ${escapeHtml(resolution.controls.find((control) => control.choice === resolution.choice)?.reportNumber || "")}<br>${escapeHtml(resolution.reason)}<br><span class="muted">${escapeHtml(resolution.decidedAt)}</span></p>`).join("")}</details>` : ""}
      ${details.length ? `<dl class="detail-grid">${details.map(([key, value]) => `
        <div>
          <dt>${escapeHtml(detailLabel(report.reportType, key))}</dt>
          <dd>${escapeHtml(value)}</dd>
        </div>
      `).join("")}</dl>` : ""}
      <div class="grid">
        <div class="span-12">
          <strong>Pieces resume</strong>
          ${renderAttachmentList(sectionFiles.summary)}
        </div>
        <div class="span-5"><strong>Anomalies</strong><p>${escapeHtml(report.anomalies || "Aucune anomalie signalee.")}</p>${renderAttachmentList(sectionFiles.anomalies)}</div>
        <div class="span-7"><strong>Recommandations</strong><p>${escapeHtml(report.recommendations || "Aucune recommandation ajoutee.")}</p>${renderAttachmentList(sectionFiles.recommendations)}</div>
      </div>
      ${anomalyItems.length ? `<div class="equipment-summary">
        <strong>Actions correctives</strong>
        ${renderAnomalySummary(anomalyItems)}
      </div>` : ""}
      ${equipmentItems.length ? `<div class="equipment-summary">
        <strong>Equipements controles</strong>
        ${renderEquipmentSummary(equipmentItems)}
      </div>` : ""}
      ${!hasFullDetail ? `<div class="report-light-summary">
        <strong>Détail chargé à la demande</strong>
        <span>${equipmentCount} équipement(s) · ${anomalyCount} anomalie(s) structurée(s) · ${photoCount} photo(s)</span>
        <button type="button" class="secondary" data-load-report-detail="${escapeHtml(report.id)}">Charger le détail</button>
      </div>` : ""}
      ${reportPhotos.length ? `<div class="photo-preview">${reportPhotos.map((photo) => `<figure><img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.caption)}"><figcaption>${escapeHtml(photo.caption)}</figcaption></figure>`).join("")}</div>` : ""}
      ${report.signature ? `<img class="signature-pad" src="${report.signature}" alt="Signature client">` : `<span class="muted">Signature client non recueillie sur site. Non bloquant pour les inspections multi-équipements.</span>`}
      <div class="report-output-panel">
        <div>
          <strong>Sorties du rapport</strong>
          <p class="muted">Choisissez le document adapté : client, interne, anomalies ou registre détaillé.</p>
        </div>
        <div class="report-output-grid">
          ${REPORT_PRINT_OPTIONS.filter((option) => !report.typeDetails?._mainReportId || option.audience === "internal").map((option) => `
            <button type="button" class="report-output-button" data-print-report="${escapeHtml(report.id)}" data-report-audience="${escapeHtml(option.audience)}" data-report-variant="${escapeHtml(option.id)}">
              <span>${escapeHtml(option.label)}</span>
              <small>${escapeHtml(option.description)}</small>
            </button>
          `).join("")}
        </div>
      </div>
      <div class="toolbar">
        ${statusActions.map((action) => `<button type="button" class="${escapeHtml(action.className)}" data-report-status="${escapeHtml(action.status)}" data-report-id="${escapeHtml(report.id)}">${escapeHtml(action.label)}</button>`).join("")}
        ${!report.typeDetails?._mainReportId && !report.portalPublished && ["Brouillon", "Correction demandee"].includes(report.status) && (roleCanManageDirectionScope() || roleCanCorrectReports() || (roleIsTechnician() && report.canEdit)) ? `<button type="button" class="secondary" data-edit-report-content="${escapeHtml(report.id)}">Modifier le rapport</button>` : ""}
        ${roleCanSeeCommercial() && !report.typeDetails?._mainReportId ? `<button type="button" class="secondary" data-toggle-portal-report="${escapeHtml(report.id)}" data-published="${report.portalPublished ? "1" : "0"}">${report.portalPublished ? "Masquer portail" : "Publier portail"}</button>` : ""}
        ${report.typeDetails?._mainReportId ? `<button type="button" class="secondary" data-view-report="${escapeHtml(report.typeDetails._mainReportId)}">Retour au rapport principal</button>` : `<button type="button" data-email-report="${escapeHtml(report.id)}">Envoyer email</button>`}
      </div>
    </article>
  `;
}

function filteredReports() {
  const search = normalizeSearch(state.reportSearch);
  return (state.reports || []).filter((report) => {
    const haystack = [
      report.reportNumber,
      report.clientName,
      report.clientEmail,
      report.siteAddress,
      report.technicianName,
      report.technicianId,
      report.reportTypeLabel,
      REPORT_TYPES[report.reportType]?.label,
      report.summary
    ].join(" ");
    const technician = report.technicianName || report.technicianId || "";
    return reportMatchesQuickFilter(report)
      && (!search || normalizeSearch(haystack).includes(search))
      && (state.reportClientFilter === "all" || reportFilterValue(report.clientName) === state.reportClientFilter)
      && (state.reportSiteFilter === "all" || reportFilterValue(report.siteAddress) === state.reportSiteFilter)
      && (state.reportTechnicianFilter === "all" || reportFilterValue(technician) === state.reportTechnicianFilter)
      && reportMatchesPeriod(report)
      && (state.reportStatusFilter === "all" || report.status === state.reportStatusFilter)
      && (state.reportTypeFilter === "all" || report.reportType === state.reportTypeFilter);
  });
}

function reportMatchesQuickFilter(report) {
  const filter = state.reportQuickFilter || "";
  if (filter === "source-controls") return Boolean(report.typeDetails?._mainReportId);
  if (report.typeDetails?._mainReportId) return false;
  if (!filter) return true;
  if (filter === "to-finish") return ["Brouillon", "Correction demandee"].includes(report.status) || !report.summary;
  if (filter === "missing-signature") return !report.signature;
  if (filter === "missing-photos") return !reportPhotoCount(report);
  if (filter === "submitted") return reportAwaitingValidation(report);
  if (filter === "validated") return report.status === "Valide";
  if (filter === "to-send") return reportIsReadyToSend(report);
  if (filter === "with-anomalies") return reportHasAnomaly(report);
  if (filter === "correction") return report.status === "Correction demandee";
  return true;
}

function reportListStats(reports) {
  return {
    signed: reports.filter((report) => report.signature).length,
    toValidate: reports.filter((report) => reportAwaitingValidation(report)).length,
    toCorrect: reports.filter((report) => report.status === "Correction demandee").length,
    equipmentCount: reports.reduce((sum, report) => sum + reportEquipmentCount(report), 0)
  };
}

function reportStatusOptions(reports) {
  const statuses = [...new Set(reports.map((report) => report.status).filter(Boolean))];
  return [{ value: "all", label: "Tous les statuts" }]
    .concat(statuses.sort((a, b) => reportStatusLabel(a).localeCompare(reportStatusLabel(b))).map((status) => ({ value: status, label: reportStatusLabel(status) })));
}

function reportTypeOptions(reports) {
  const types = [...new Set(reports.map((report) => report.reportType).filter(Boolean))];
  return [{ value: "all", label: "Tous les types" }]
    .concat(types.sort((a, b) => (REPORT_TYPES[a]?.label || a).localeCompare(REPORT_TYPES[b]?.label || b)).map((type) => ({ value: type, label: REPORT_TYPES[type]?.label || type })));
}

function renderReportForm() {
  const prefillAsset = state.reportPrefillAssetCode
    ? state.equipmentAssets.find((asset) => asset.assetCode === state.reportPrefillAssetCode)
    : null;
  state.photos = [];
  state.anomalyItems = [];
  state.environmentalItems = [];
  state.equipmentItems = prefillAsset ? [equipmentReportItemFromAsset(prefillAsset)] : [];
  state.sectionFiles = { summary: [], anomalies: [], recommendations: [] };
  state.signature = "";
  state.currentReportType = "maintenance";
  document.querySelector("#view").innerHTML = `
    <form class="panel stack" id="reportForm">
      <div class="form-grid">
        <label class="full">Type de mission
          <select name="reportType" id="reportType" required>
            ${Object.entries(REPORT_TYPES).filter(([, item]) => !item.legacy).map(([key, item]) => `<option value="${key}">${escapeHtml(item.label)}</option>`).join("")}
          </select>
        </label>
        ${state.planningItems.length ? `
          <label class="full">Bon d'execution / intervention planifiee
            <select name="sourcePlanningId" id="sourcePlanningId">
              <option value="">Saisie libre</option>
              ${state.planningItems.filter((item) => item.status !== "annule").map((item) => `
                <option value="${escapeHtml(item.id)}">${escapeHtml(item.plannedDate || "-")} - ${escapeHtml(item.clientName || "Client")} - ${escapeHtml(item.title || planningTypeLabel(item.type))}</option>
              `).join("")}
            </select>
          </label>
        ` : ""}
        <label>Client
          <input name="clientName" id="reportClientName" list="clientSuggestions" required placeholder="Nom du client">
          <datalist id="clientSuggestions">
            ${state.clients.filter((client) => client.active).map((client) => `<option value="${escapeHtml(client.name)}"></option>`).join("")}
          </datalist>
        </label>
        <label>Email client
          <input name="clientEmail" type="email" placeholder="client@entreprise.com">
        </label>
        <label>Date de visite
          <input name="visitDate" type="date" required value="${new Date().toISOString().slice(0, 10)}">
        </label>
        <label>Numero de rapport
          <input name="reportNumber" placeholder="Automatique si vide">
        </label>
        <label>Heure d'arrivee
          <input name="arrivalTime" type="time">
        </label>
        <label>Heure de depart
          <input name="departureTime" type="time">
        </label>
        <label>Statut de l'intervention
          <select name="interventionStatus">
            ${Object.entries(INTERVENTION_STATUS).map(([value, label]) => `<option value="${value}">${escapeHtml(label)}</option>`).join("")}
          </select>
        </label>
        <label class="full">Adresse du site
          <input name="siteAddress" id="reportSiteAddress" list="siteSuggestions" required placeholder="Adresse complete">
          <datalist id="siteSuggestions">
            ${state.sites.filter((site) => site.active).map((site) => `<option value="${escapeHtml(site.address || site.name)}">${escapeHtml(site.clientName || "")} - ${escapeHtml(site.name)}</option>`).join("")}
          </datalist>
        </label>
        <div class="full gps-panel">
          <div class="form-grid compact">
            <label>Latitude GPS
              <input name="gpsLatitude" id="gpsLatitude" inputmode="decimal" placeholder="Ex: 45.5017">
            </label>
            <label>Longitude GPS
              <input name="gpsLongitude" id="gpsLongitude" inputmode="decimal" placeholder="Ex: -73.5673">
            </label>
          </div>
          <div class="toolbar">
            <button type="button" class="secondary" id="useGps">Utiliser ma position</button>
            <span class="muted" id="gpsMessage">Localisation optionnelle.</span>
          </div>
        </div>
        <div class="full mission-guide" id="missionGuide"></div>
        <label class="full">Resume de la mission
          <textarea name="summary" required placeholder="Travaux realises, controles effectues, contexte terrain"></textarea>
        </label>
        <label class="full file-field">Fichiers ou photos du resume
          <input data-section-file="summary" type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" multiple>
        </label>
        <div class="full attachment-preview" id="summaryFilesPreview"></div>
        <label class="full">Anomalies
          <textarea name="anomalies" placeholder="Synthese courte des anomalies observees"></textarea>
        </label>
        <section class="full equipment-builder">
          <div class="section-title">
            <strong>Anomalies structurees et actions correctives</strong>
            <button type="button" class="secondary" id="addAnomaly">Ajouter anomalie</button>
          </div>
          <div class="anomaly-list" id="anomalyList"></div>
        </section>
        <label class="full file-field">Fichiers ou photos pour les anomalies
          <input data-section-file="anomalies" type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" multiple>
        </label>
        <div class="full attachment-preview" id="anomaliesFilesPreview"></div>
        <label class="full">Recommandations
          <textarea name="recommendations" placeholder="Actions conseillees, priorites, prochaine visite"></textarea>
        </label>
        <label class="full file-field">Fichiers ou photos pour les recommandations
          <input data-section-file="recommendations" type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" multiple>
        </label>
        <div class="full attachment-preview" id="recommendationsFilesPreview"></div>
        <div class="full typed-fields" id="typedFields"></div>
        <section class="full equipment-builder">
          <div class="section-title">
            <strong>Aspects environnementaux applicables</strong>
            <span class="muted">Suggestions EAIE liees au type d'intervention.</span>
          </div>
          <div class="eaie-suggestion-list" id="environmentalList"></div>
        </section>
        <section class="full equipment-builder">
          <div class="section-title">
            <strong id="equipmentSectionTitle">Equipements controles</strong>
            <button type="button" class="secondary" id="addEquipment">Ajouter equipement</button>
          </div>
          <div class="equipment-lookup">
            <label>Scanner ou rechercher un equipement
              <input id="equipmentLookupInput" list="equipmentAssetSuggestions" placeholder="Scanner le QR ou saisir le code equipement">
              <datalist id="equipmentAssetSuggestions">
                ${state.equipmentAssets.filter((asset) => asset.active !== false).map((asset) => `
                  <option value="${escapeHtml(asset.assetCode)}">${escapeHtml(asset.clientName || "-")} - ${escapeHtml(asset.siteAddress || asset.linkedSiteName || "-")}</option>
                `).join("")}
              </datalist>
            </label>
            <button type="button" id="addKnownEquipment">Ajouter au rapport</button>
          </div>
          <div class="equipment-list" id="equipmentList"></div>
        </section>
        <label class="full">Photos terrain
          <input id="photoInput" type="file" accept="image/*" multiple>
        </label>
        <div class="full photo-preview" id="photoPreview"></div>
        <label class="full">Signature client
          <canvas class="signature-pad" id="signaturePad"></canvas>
        </label>
      </div>
      <section class="report-quality-panel" id="reportQualityPanel"></section>
      <div class="toolbar">
        <button type="button" class="secondary" id="clearSignature">Effacer signature</button>
        <button type="submit">Enregistrer le rapport</button>
      </div>
      <p id="formMessage"></p>
    </form>
  `;
  setupReportTypeFields();
  setupAnomalyBuilder();
  setupEquipmentBuilder();
  setupSectionFiles();
  setupPhotos();
  setupGps();
  setupPlanningReportPrefill();
  setupClientSiteSuggestions();
  applyEquipmentReportPrefill(prefillAsset);
  setupSignature();
  setupReportQualityPanel();
  document.querySelector("#reportForm").addEventListener("submit", saveReport);
}

function equipmentReportItemFromAsset(asset) {
  return {
    id: crypto.randomUUID(),
    assetId: asset.id,
    assetCode: asset.assetCode,
    reference: asset.assetCode,
    location: asset.location || asset.siteAddress || asset.linkedSiteName || "",
    category: asset.equipmentFamily || asset.equipmentType || "Equipement incendie",
    model: [asset.brand, asset.capacity].filter(Boolean).join(" ") || asset.category || "",
    status: "conforme",
    action: "aucune",
    notes: `Equipement issu du dossier de vie central. Site: ${asset.siteAddress || asset.linkedSiteName || "-"}. Tournee: ${asset.tour || "-"}${asset.passageOrder ? ` / ordre ${asset.passageOrder}` : ""}.`,
    photo: "",
    checklist: {}
  };
}

function applyEquipmentReportPrefill(asset) {
  if (!asset) return;
  const client = state.clients.find((item) => item.id === asset.clientId || item.name === asset.clientName);
  const fields = {
    reportType: "maintenance",
    clientName: asset.clientName || asset.linkedClientName || "",
    clientEmail: client?.email || "",
    siteAddress: asset.siteAddress || asset.linkedSiteName || "",
    gpsLatitude: asset.latitude || "",
    gpsLongitude: asset.longitude || "",
    summary: `Contrôle terrain de l'équipement ${asset.assetCode} (${asset.equipmentFamily || asset.equipmentType || "équipement incendie"}) sur le site ${asset.siteAddress || asset.linkedSiteName || "-"}.`
  };
  Object.entries(fields).forEach(([name, value]) => {
    const input = document.querySelector(`[name='${name}']`);
    if (input && value) input.value = value;
  });
  const guideNode = document.querySelector("#missionGuide");
  if (guideNode) {
    guideNode.insertAdjacentHTML("afterbegin", `<div class="info-strip"><strong>Equipement preselectionne</strong><span>${escapeHtml(asset.assetCode)} - ${escapeHtml(asset.clientName || "-")} - ${escapeHtml(asset.siteAddress || "-")}</span></div>`);
  }
  state.reportPrefillAssetCode = "";
}

function setupReportQualityPanel() {
  const form = document.querySelector("#reportForm");
  if (!form) return;
  form.querySelectorAll("input, textarea, select").forEach((input) => {
    input.addEventListener("input", renderReportQualityPanel);
    input.addEventListener("change", renderReportQualityPanel);
  });
  renderReportQualityPanel();
}

function renderReportQualityPanel() {
  const panel = document.querySelector("#reportQualityPanel");
  if (!panel) return;
  const checks = currentReportQualityChecks();
  const requiredChecks = checks.filter((item) => !item.optional);
  const okCount = requiredChecks.filter((item) => item.ok).length;
  panel.innerHTML = `
    <div class="toolbar dashboard-toolbar">
      <div>
        <strong>Fiche qualité avant enregistrement</strong>
        <div class="muted">${okCount}/${requiredChecks.length} point(s) obligatoires prêts pour validation Direction.</div>
      </div>
      <span class="badge">${okCount === requiredChecks.length ? "Complet" : "À compléter"}</span>
    </div>
    <div class="quality-list">
      ${checks.map((item) => `<span class="quality-chip ${item.ok || item.optional ? "ok" : "warn"}">${escapeHtml(item.label)}: ${escapeHtml(item.ok ? "OK" : item.detail)}</span>`).join("")}
    </div>
  `;
}

function currentReportQualityChecks() {
  const form = document.querySelector("#reportForm");
  if (!form) return [];
  syncEquipmentFromDom();
  syncAnomaliesFromDom();
  const data = Object.fromEntries(new FormData(form));
  const hasTechnicalData = Boolean(
    state.equipmentItems.length
    || state.anomalyItems.length
    || String(data.anomalies || "").trim()
  );
  return [
    {
      label: "Client",
      ok: Boolean(String(data.clientName || "").trim()),
      detail: "manquant"
    },
    {
      label: "Site",
      ok: Boolean(String(data.siteAddress || "").trim()),
      detail: "manquant"
    },
    {
      label: "Résumé",
      ok: Boolean(String(data.summary || "").trim()),
      detail: "manquant"
    },
    {
      label: "Temps",
      ok: Boolean(data.arrivalTime && data.departureTime),
      detail: "heures incomplètes"
    },
    {
      label: "GPS",
      ok: Boolean(data.gpsLatitude && data.gpsLongitude),
      detail: "non renseigné"
    },
    {
      label: "Données techniques",
      ok: hasTechnicalData,
      detail: "équipement/anomalie absent"
    },
    {
      label: "Validation client",
      ok: Boolean(state.signature),
      detail: "non recueillie, non bloquant",
      optional: true
    }
  ];
}

function mergeReportContentEdits(original, latest, body) {
  const value = v => String(v ?? '').trim();
  const merge = (before, current, requested, label) => {
    if (value(requested) === value(before)) return current ?? '';
    if (value(current) !== value(before) && value(current) !== value(requested)) throw new Error(`Conflit sur ${label}. Vos saisies restent affichées : conservez-les avant de rouvrir le rapport.`);
    return requested;
  };
  const result = { ...body };
  for (const key of ['summary', 'anomalies', 'recommendations']) result[key] = merge(original[key], latest[key], body[key], key);
  for (const key of ['observations', 'conclusion']) result[key] = merge(original.typeDetails?.[key], latest.typeDetails?.[key], body[key], key);
  result.anomalyEdits = (body.anomalyEdits || []).flatMap(edit => {
    const before = original.anomalyItems[edit.index];
    if (['description', 'recommendation'].every(key => value(edit[key]) === value(before[key]))) return [];
    const matches = (latest.anomalyItems || []).map((item,index) => ({item,index})).filter(({item}) => before.id ? item.id === before.id : item.equipmentRef === before.equipmentRef);
    if (matches.length !== 1 || matches[0].item.equipmentRef !== before.equipmentRef) throw new Error('Anomalie déplacée ou supprimée. Vos saisies sont conservées dans cette fenêtre.');
    const {item,index} = matches[0];
    return [{index,equipmentRef:item.equipmentRef || '',description:merge(before.description,item.description,edit.description,edit.equipmentRef),recommendation:merge(before.recommendation,item.recommendation,edit.recommendation,edit.equipmentRef)}];
  });
  const photo = raw => typeof raw === 'string' ? {src:raw,category:'control'} : {...raw,category:raw.category || 'control'};
  result.photoEdits = (body.photoEdits || []).flatMap(edit => {
    const before = photo(original.photos[edit.index]);
    const keys = ['caption','category','equipmentRef'];
    if (keys.every(key => value(edit[key]) === value(before[key]))) return [];
    const source = p => p.src || p.dataUrl;
    let index = edit.index, current = latest.photos[index] && photo(latest.photos[index]);
    if (!current || source(current) !== source(before)) {
      const matches = latest.photos.map((p,i) => ({item:photo(p),index:i})).filter(({item}) => source(item) === source(before));
      if (matches.length !== 1) throw new Error('Photo déplacée ou supprimée. Vos saisies sont conservées dans cette fenêtre.');
      index = matches[0].index; current = matches[0].item;
    }
    return [{index,...Object.fromEntries(keys.map(key => [key,merge(before[key],current[key],edit[key],`photo ${edit.index + 1}`)]))}];
  });
  return result;
}

async function openReportContentEditor(id) {
  try {
    const { report, editRevision } = await api(`/api/reports/${encodeURIComponent(id)}`);
    const dialog = document.createElement("dialog");
    dialog.className = "report-comparison-dialog";
    dialog.setAttribute("aria-label", "Modifier le rapport");
    const equipmentOptions = [...new Set((report.equipmentItems || []).map(item => item.assetCode || item.reference || item.code).filter(Boolean))];
    const photoFields = (photo, index) => `<label>Équipement<input data-photo-equipment="${index}" list="reportPhotoEquipmentOptions" value="${escapeHtml(photo.equipmentRef || (equipmentOptions.includes(photo.caption) ? photo.caption : ""))}" placeholder="Non rattaché"></label><label>Constat / légende<textarea data-photo-caption="${index}" rows="2" maxlength="1000">${escapeHtml(photo.caption || "")}</textarea></label><label>Type<select data-photo-category="${index}">${[["control","Contrôle"],["anomaly","Anomalie"],["before","Avant intervention"],["after","Après intervention"],["proof","Preuve"]].map(([value,label]) => `<option value="${value}" ${(photo.category || "control") === value ? "selected" : ""}>${label}</option>`).join("")}</select></label>`;
    dialog.innerHTML = `<form class="stack"><h2>Modifier le rapport ${escapeHtml(report.reportNumber || "")}</h2><p>${escapeHtml(report.clientName)} · ${escapeHtml(report.siteAddress)}</p>
      ${!report.typeDetails?._sourceReportIds?.length ? `<h3>Contrôles techniques</h3>${(report.equipmentItems || []).map((item, index) => `<details data-control-edit="${index}"><summary>${escapeHtml(item.assetCode || item.reference || item.code || `Équipement ${index + 1}`)}</summary>
        ${Object.entries(item.checklist || {}).map(([key, value]) => `<label>${escapeHtml(({hose:"Flexible",pin:"Goupille",pressure:"Pression",body:"Corps",qr:"Identification QR",weight:"Poids",powder:"Poudre"})[key] || key)}<select data-check-key="${escapeHtml(key)}">${[...new Set([value,"OK","NOK","N/A","Non vérifié"])].map(option => `<option value="${escapeHtml(option)}" ${option === value ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select></label>`).join("")}
        <label>Résultat du contrôle<select data-control-status>${[...new Set([item.status,"conforme","surveillance","anomalie","critique"])].filter(Boolean).map(status => `<option value="${escapeHtml(status)}" ${status === item.status ? "selected" : ""}>${escapeHtml(({conforme:"Conforme",surveillance:"À surveiller",anomalie:"Action corrective requise",critique:"Critique"})[status] || status)}</option>`).join("")}</select></label>
        <label>Observations de l'équipement<textarea data-control-notes rows="3" maxlength="5000">${escapeHtml(item.notes || "")}</textarea></label></details>`).join("")}<label>Motif de correction technique<textarea name="correctionReason" maxlength="2000" rows="2"></textarea></label>` : ""}
      ${[["summary", "Résumé"], ["anomalies", "Synthèse des anomalies"], ["recommendations", "Recommandations"]].map(([key, label]) => `<label>${label}<textarea name="${key}" rows="4" maxlength="20000" ${key === "summary" ? "required" : ""}>${escapeHtml(report[key] || "")}</textarea></label>`).join("")}
      ${[["observations", "Observations générales"], ["conclusion", "Conclusion SCR"]].map(([key, label]) => `<label>${label}<textarea name="${key}" rows="4" maxlength="20000">${escapeHtml(report.typeDetails?.[key] || "")}</textarea></label>`).join("")}
      ${(report.anomalyItems || []).length ? `<h3>Anomalies et actions correctives (${report.anomalyItems.length})</h3>
        ${report.anomalyItems.map((item, index) => `<details data-edit-anomaly="${index}" style="border-top:1px solid #ddd;padding:12px 0">
          <summary><strong>${escapeHtml(item.equipmentRef || `Anomalie ${index + 1}`)}</strong> · ${escapeHtml(item.location || "Localisation non renseignée")}${!String(item.recommendation || "").trim() ? " · Action à compléter" : ""}</summary>
          <label>Constat<textarea data-anomaly-description rows="3" maxlength="5000" required>${escapeHtml(item.description || "")}</textarea></label>
          <label>Action recommandée<textarea data-anomaly-recommendation rows="3" maxlength="5000">${escapeHtml(item.recommendation || "")}</textarea></label>
          ${!report.typeDetails?._sourceReportIds?.length ? `<label><input type="checkbox" data-remove-anomaly>Retirer ce constat erroné du rapport</label>` : ""}
        </details>`).join("")}` : ""}
      <datalist id="reportPhotoEquipmentOptions">${equipmentOptions.map(code => `<option value="${escapeHtml(code)}"></option>`).join("")}</datalist>
      <h3>Photos existantes (${reportPhotoCount(report)})</h3><div class="photo-preview">${(report.photos || []).map((raw, index) => {
        const photo = typeof raw === "string" ? {src: raw} : raw;
        return `<figure><img loading="lazy" src="${escapeHtml(photo.src || photo.dataUrl || "")}" alt="Photo ${index + 1}">${photoFields(photo, index)}</figure>`;
      }).join("")}</div>
      <label>Ajouter des photos (facultatif, 6 maximum)<input type="file" name="pictures" accept="image/jpeg,image/png,image/webp" multiple></label><div id="reportAddedPhotos" class="photo-preview"></div>
      <p role="status"></p><div class="row-actions"><button type="button" class="secondary" data-cancel>Annuler</button><button type="submit">Enregistrer les modifications</button></div></form>`;
    const form = dialog.querySelector("form"), message = dialog.querySelector('[role="status"]');
    message.setAttribute('role', 'alert');
    form.insertBefore(message, form.children[1]);
    form.addEventListener("invalid", event => {
      const section = event.target.closest("details");
      if (section) section.open = true;
    }, true);
    const submit = form.querySelector('[type="submit"]');
    let addedPhotos = [], busy = false;
    const close = () => { if (!busy) { dialog.close(); dialog.remove(); } };
    dialog.querySelector("[data-cancel]").onclick = close;
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); close(); });
    form.elements.pictures.onchange = async (event) => {
      busy = true; submit.disabled = true;
      try {
        const files = [...event.target.files];
        if (files.length + addedPhotos.length > 6) throw new Error("Ajoutez au maximum 6 photos par enregistrement.");
        const batch = [];
        for (const file of files) {
          if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Format attendu : JPEG, PNG ou WebP.");
          const src = await fileToDataUrl(file);
          if (src.length > 1800000) throw new Error("Photo trop volumineuse après compression.");
          batch.push({ src, caption: "", equipmentRef: "", category: "proof" });
        }
        addedPhotos.push(...batch);
        drawPhotos(); message.textContent = "";
      } catch (error) { message.textContent = error.message; }
      finally { busy = false; submit.disabled = false; event.target.value = ""; }
    };
    const drawPhotos = () => {
      const preview = dialog.querySelector("#reportAddedPhotos");
      preview.innerHTML = addedPhotos.map((p, i) => `<figure><img src="${escapeHtml(p.src)}" alt="Photo à ajouter"><label>Équipement<input data-equipment="${i}" list="reportPhotoEquipmentOptions" value="${escapeHtml(p.equipmentRef)}" placeholder="Non rattaché"></label><label>Constat / légende<textarea data-caption="${i}" rows="2" maxlength="1000">${escapeHtml(p.caption)}</textarea></label><label>Type<select data-category="${i}">${[["proof","Preuve"],["anomaly","Anomalie"],["before","Avant"],["after","Après"],["control","Contrôle"]].map(([v,l])=>`<option value="${v}" ${p.category === v ? "selected" : ""}>${l}</option>`).join("")}</select></label><button type="button" class="secondary" data-remove="${i}">Retirer</button></figure>`).join("");
      preview.querySelectorAll("[data-equipment]").forEach(input => input.oninput = () => { addedPhotos[Number(input.dataset.equipment)].equipmentRef = input.value.trim(); });
      preview.querySelectorAll("[data-caption]").forEach((input) => input.oninput = () => { addedPhotos[Number(input.dataset.caption)].caption = input.value; });
      preview.querySelectorAll("[data-category]").forEach((input) => input.onchange = () => { addedPhotos[Number(input.dataset.category)].category = input.value; });
      preview.querySelectorAll("[data-remove]").forEach((button) => button.onclick = () => { addedPhotos.splice(Number(button.dataset.remove), 1); drawPhotos(); });
    };
    form.onsubmit = async (event) => {
      event.preventDefault(); if (busy) return;
      busy = true; submit.disabled = true;
      try {
        const anomalyEdits = [...form.querySelectorAll("[data-edit-anomaly]")].map(section => {
          const index = Number(section.dataset.editAnomaly);
          return { index, equipmentRef: report.anomalyItems[index].equipmentRef || "", description: section.querySelector("[data-anomaly-description]").value, recommendation: section.querySelector("[data-anomaly-recommendation]").value };
        });
        const photoEdits = (report.photos || []).map((photo, index) => ({ index, equipmentRef: form.querySelector(`[data-photo-equipment="${index}"]`).value.trim(), caption: form.querySelector(`[data-photo-caption="${index}"]`).value, category: form.querySelector(`[data-photo-category="${index}"]`).value }));
        const payload = { editRevision, summary: form.elements.summary.value, anomalies: form.elements.anomalies.value, recommendations: form.elements.recommendations.value, observations: form.elements.observations.value, conclusion: form.elements.conclusion.value, anomalyEdits, photoEdits, addedPhotos };
        const controlEdits = [...form.querySelectorAll("[data-control-edit]")].map(section => {
          const index = Number(section.dataset.controlEdit), item = report.equipmentItems[index];
          return { index, reference: item.assetCode || item.reference || item.code || "", checklist: Object.fromEntries([...section.querySelectorAll("[data-check-key]")].map(input => [input.dataset.checkKey, input.value])), status: section.querySelector("[data-control-status]").value, notes: section.querySelector("[data-control-notes]").value };
        }).filter(edit => {
          const item = report.equipmentItems[edit.index];
          return edit.status !== item.status || edit.notes !== (item.notes || "") || Object.entries(edit.checklist).some(([key,value]) => value !== item.checklist[key]);
        });
        const removeAnomalyIndexes = [...form.querySelectorAll("[data-edit-anomaly]")].filter(section => section.querySelector("[data-remove-anomaly]")?.checked).map(section => Number(section.dataset.editAnomaly));
        if (controlEdits.length || removeAnomalyIndexes.length) Object.assign(payload, {controlEdits, removeAnomalyIndexes, correctionReason: form.elements.correctionReason.value});
        const save = body => api(`/api/reports/${encodeURIComponent(id)}/content`, { method: "PATCH", body: JSON.stringify(body) });
        try { await save(payload); }
        catch (error) {
          if (!String(error.message).includes('Le rapport a changé')) throw error;
          if (payload.controlEdits || payload.removeAnomalyIndexes) throw error;
          const fresh = await api(`/api/reports/${encodeURIComponent(id)}`);
          await save({ ...mergeReportContentEdits(report, fresh.report, payload), editRevision: fresh.editRevision });
        }
        busy = false; close(); alert('Modifications enregistrées dans le rapport.'); await loadApp();
      } catch (error) { message.textContent = `Non enregistré : ${error.message}`; message.scrollIntoView({block:'center'}); busy = false; submit.disabled = false; }
    };
    document.body.append(dialog); dialog.showModal();
  } catch (error) { alert(error.message); }
}

async function openReportPdfOptions(id, initialVariant = "client-complete", audience = "client") {
  document.querySelector("#reportPdfOptions")?.close();
  const dialog = document.createElement("dialog");
  dialog.id = "reportPdfOptions";
  dialog.className = "report-reader report-pdf-options";
  dialog.setAttribute("aria-labelledby", "reportPdfTitle");
  dialog.innerHTML = `<header class="report-reader-head"><h2 id="reportPdfTitle">Générer le PDF</h2><button type="button" class="secondary" data-close>Fermer</button></header><div class="report-reader-content" aria-live="polite">Chargement du rapport…</div>`;
  dialog.addEventListener("close", () => dialog.remove());
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  document.body.append(dialog);
  dialog.showModal();
  try {
    const report = state.reports.find((item) => item.id === id) || (await api(`/api/reports/${encodeURIComponent(id)}`)).report;
    const photoCheck = await api(`/api/reports/${encodeURIComponent(id)}/photo-check`);
    if (!dialog.isConnected) return;
    const choices = REPORT_PRINT_OPTIONS.filter((option) => option.id !== "client-photos" && (!report.typeDetails?._mainReportId || option.audience === "internal"));
    const chosen = choices.find((option) => option.id === (initialVariant === "client-photos" ? "client-complete" : initialVariant)) || choices.find((option) => option.audience === audience) || choices[0];
    dialog.querySelector(".report-reader-content").innerHTML = `<form id="reportPdfForm">
      <p><strong>${escapeHtml(report.reportNumber || "Rapport")}</strong> · ${escapeHtml(report.clientName || "")}</p>
      ${photoCheck.warnings.length ? `<section role="alert"><strong>Photos à vérifier</strong><ul>${photoCheck.warnings.map(item => `<li>${escapeHtml(item.reference)} : ${escapeHtml(item.reason)}</li>`).join('')}</ul></section>` : ''}
      <label>Contenu du rapport<select name="variant">${choices.map((option) => `<option value="${option.id}" ${option.id === chosen.id ? "selected" : ""}>${escapeHtml(option.label)}</option>`).join("")}</select></label>
      <label>Présentation<select name="template"><option value="current">Modèle actuel</option><option value="carlito" selected>Modèle SCR Carlito</option></select></label>
      <label class="report-pdf-checkbox"><input type="checkbox" name="photos" ${["internal", "client-photos"].includes(initialVariant) ? "checked" : ""}>Inclure l’annexe photographique</label>
      <div class="toolbar"><button type="submit" name="action" value="preview">Aperçu PDF</button><button type="submit" class="secondary" name="action" value="download">Télécharger</button></div>
    </form>`;
    dialog.querySelector("form").onsubmit = (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const option = choices.find((item) => item.id === form.elements.variant.value);
      if (!option) return;
      const params = new URLSearchParams({ audience: option.audience, variant: option.id, template: form.elements.template.value, photoAppendix: form.elements.photos.checked ? "1" : "0" });
      if (event.submitter?.value === "download") params.set("download", "1");
      window.open(`/api/reports/${encodeURIComponent(id)}/print?${params}`, "_blank", "noopener");
    };
  } catch (error) {
    if (dialog.isConnected) dialog.querySelector(".report-reader-content").textContent = error.message;
  }
}

function bindReportActions(root = document) {
  root.querySelectorAll("[data-edit-report-content]").forEach((button) => button.addEventListener("click", () => openReportContentEditor(button.dataset.editReportContent)));
  root.querySelectorAll("[data-report-status]").forEach((button) => {
    button.addEventListener("click", () => updateReportStatus(button.dataset.reportId, button.dataset.reportStatus));
  });
  root.querySelectorAll("[data-print-report]").forEach((button) => {
    button.addEventListener("click", () => {
      openReportPdfOptions(button.dataset.printReport, button.dataset.reportVariant || "client-complete", button.dataset.reportAudience || "client");
    });
  });
  root.querySelectorAll("[data-print-client-report]").forEach((button) => {
    button.addEventListener("click", () => {
      openReportPdfOptions(button.dataset.printClientReport);
    });
  });
  root.querySelectorAll("[data-load-report-detail]").forEach((button) => {
    button.addEventListener("click", () => loadReportDetail(button.dataset.loadReportDetail));
  });
  root.querySelectorAll("[data-view-report]").forEach((button) => {
    button.addEventListener("click", () => loadReportDetail(button.dataset.viewReport));
  });
  root.querySelectorAll("[data-email-report]").forEach((button) => {
    button.addEventListener("click", () => {
      const report = state.reports.find((item) => item.id === button.dataset.emailReport);
      if (!report) return;
      window.location.href = reportMailto(report);
    });
  });
  root.querySelectorAll("[data-toggle-portal-report]").forEach((button) => {
    button.addEventListener("click", () => toggleReportPortalPublication(button.dataset.togglePortalReport, button.dataset.published !== "1"));
  });
}

async function loadReportDetail(reportId) {
  if (!reportId) return;
  let dialog = document.querySelector("#reportReader");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "reportReader";
    dialog.className = "report-reader";
    dialog.setAttribute("aria-labelledby", "reportReaderTitle");
    document.body.append(dialog);
    dialog.addEventListener("close", () => dialog.remove());
  }
  // Ignore late responses after a second report is opened or the reader closes.
  const requestId = String((Number(dialog.dataset.requestId) || 0) + 1);
  dialog.dataset.requestId = requestId;
  dialog.innerHTML = `<header class="report-reader-head"><h2 id="reportReaderTitle">Consulter le rapport</h2><button type="button" class="secondary" data-close-report-reader>Fermer</button></header><div class="report-reader-content" aria-live="polite">Chargement du rapport…</div>`;
  dialog.querySelector("[data-close-report-reader]").onclick = () => dialog.close();
  if (!dialog.open) dialog.showModal();
  const content = dialog.querySelector(".report-reader-content");
  try {
    const response = await api(`/api/reports/${encodeURIComponent(reportId)}`);
    if (!dialog.isConnected || !dialog.open || dialog.dataset.requestId !== requestId) return;
    if (!response.report) throw new Error("Rapport introuvable ou accès non autorisé.");
    content.innerHTML = reportCard(response.report);
    state.reports = state.reports.map((item) => item.id === reportId ? response.report : item);
    bindReportActions(content);
    content.scrollTop = 0;
  } catch (error) {
    if (!dialog.isConnected || !dialog.open || dialog.dataset.requestId !== requestId) return;
    content.innerHTML = `<p role="alert">Impossible d'ouvrir ce rapport : ${escapeHtml(error.message)}</p><button type="button" class="secondary" data-retry-report-reader>Réessayer</button>`;
    content.querySelector("[data-retry-report-reader]").onclick = () => loadReportDetail(reportId);
  }
}

async function toggleReportPortalPublication(reportId, published) {
  const report = state.reports.find((item) => item.id === reportId);
  if (!report) return;
  const action = published ? "publier ce rapport dans le portail client" : "masquer ce rapport du portail client";
  const check = published ? await api(`/api/reports/${encodeURIComponent(reportId)}/photo-check`) : null;
  const warningText = check?.warnings.length ? '\n\nPhotos à vérifier :\n' + check.warnings.map(item => `${item.reference} : ${item.reason}`).join('\n') + '\n\nConfirmer malgré ces réserves ?' : '';
  if (!confirm(`Voulez-vous ${action} ?${warningText}`)) return;
  await api("/api/portal-publications", {
    method: "POST",
    body: JSON.stringify({ resourceType: "report", resourceId: reportId, published, photoWarningToken: check?.warningToken })
  });
  state.reports = (await api("/api/reports")).reports;
  renderReports();
}

function reportStatusLabel(status) {
  return REPORT_STATUS_LABELS[status] || status || "-";
}

function reportStatusActions(report) {
  if (report.typeDetails?._mainReportId) return [];
  const canValidateReports = roleCanManageDirectionScope() || roleCanCorrectReports();
  if (canValidateReports && report.status === "Valide" && !report.portalPublished) {
    return [{ status: "Correction demandee", label: "Rouvrir pour correction", className: "secondary" }];
  }
  if (canValidateReports && report.typeDetails?._globalValidation && ["Brouillon", "Correction demandee"].includes(report.status)) {
    return [{ status: "Valide", label: "Valider l'intervention", className: "" }];
  }
  if (roleIsTechnician() && report.canEdit && ["Brouillon", "Correction demandee"].includes(report.status)) {
    return [{ status: "Soumis validation", label: "Soumettre validation", className: "" }];
  }
  if (canValidateReports && ["Brouillon", "Correction demandee"].includes(report.status)) {
    return [{ status: "Soumis validation", label: "Soumettre validation", className: "" }];
  }
  if (canValidateReports && report.status === "Soumis validation") {
    return [
      { status: "Valide", label: "Valider", className: "" },
      { status: "Correction demandee", label: "Demander correction", className: "secondary" }
    ];
  }
  return [];
}

async function updateReportStatus(reportId, status) {
  const currentReport = state.reports.find(report => report.id === reportId);
  if (status === "Correction demandee" && currentReport?.status === "Valide" && !window.confirm("Rouvrir ce rapport pour correction ? Il devra être validé à nouveau avant publication.")) return;
  state.reportStatusBusy ||= new Set();
  if (state.reportStatusBusy.has(reportId)) return;
  state.reportStatusBusy.add(reportId);
  const buttons = [...document.querySelectorAll("[data-report-status]")].filter((button) => button.dataset.reportId === reportId);
  buttons.forEach((button) => { button.disabled = true; });
  try {
    const result = await api(`/api/reports/${encodeURIComponent(reportId)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
    if (status === "Soumis validation") {
      if (result.report?.status !== status) throw new Error("La soumission n'a pas été confirmée par le serveur.");
      alert(`Rapport ${result.report.reportNumber || reportId} reçu par SCR.\nEn attente de validation. Vous pouvez poursuivre votre travail.`);
    }
    try { await loadApp(); }
    catch { alert("Le changement de statut est enregistré, mais la liste n'a pas pu être actualisée. Rechargez la page sans soumettre à nouveau."); }
  } catch (error) {
    alert(error.message);
  } finally {
    state.reportStatusBusy.delete(reportId);
    buttons.forEach((button) => { button.disabled = false; });
  }
}

function setupClientSiteSuggestions() {
  const clientInput = document.querySelector("#reportClientName");
  const emailInput = document.querySelector("[name='clientEmail']");
  const siteInput = document.querySelector("#reportSiteAddress");
  clientInput?.addEventListener("change", () => {
    const client = state.clients.find((item) => item.name === clientInput.value);
    if (client && emailInput && !emailInput.value) emailInput.value = client.email || "";
  });
  siteInput?.addEventListener("change", () => {
    const site = state.sites.find((item) => item.address === siteInput.value || item.name === siteInput.value);
    if (!site) return;
    const client = state.clients.find((item) => item.id === site.clientId);
    if (clientInput && client) clientInput.value = client.name;
    if (emailInput && client && !emailInput.value) emailInput.value = client.email || "";
    if (site.address) siteInput.value = site.address;
  });
}

function setupAnomalyBuilder() {
  document.querySelector("#addAnomaly").addEventListener("click", () => {
    state.anomalyItems.push({
      id: crypto.randomUUID(),
      equipmentRef: "",
      location: "",
      description: "",
      severity: "moyenne",
      recommendation: "",
      priority: "moyenne",
      dueDate: "",
      responsible: state.user?.name || "",
      status: "ouverte",
      quoteRequired: false,
      photo: ""
    });
    renderAnomalyBuilder();
    renderReportQualityPanel();
  });
  renderAnomalyBuilder();
}

function renderAnomalyBuilder() {
  const list = document.querySelector("#anomalyList");
  if (!list) return;
  list.innerHTML = state.anomalyItems.length ? state.anomalyItems.map((item, index) => `
    <article class="anomaly-card" data-anomaly-id="${escapeHtml(item.id)}">
      <div class="equipment-head">
        <strong>Anomalie ${index + 1}</strong>
        <button type="button" class="secondary" data-remove-anomaly="${escapeHtml(item.id)}">Retirer</button>
      </div>
      <div class="form-grid compact">
        <label>Equipement concerne
          <input data-anomaly-field="equipmentRef" value="${escapeHtml(item.equipmentRef)}" placeholder="EXT-001, RIA-02, zone audit">
        </label>
        <label>Emplacement
          <input data-anomaly-field="location" value="${escapeHtml(item.location)}" placeholder="Hall, local technique, couloir nord">
        </label>
        <label>Gravite
          <select data-anomaly-field="severity">
            ${Object.entries(ANOMALY_SEVERITIES).map(([value, label]) => `<option value="${value}" ${item.severity === value ? "selected" : ""}>${label}</option>`).join("")}
          </select>
        </label>
        <label>Statut action
          <select data-anomaly-field="status">
            ${Object.entries(CORRECTIVE_STATUS).map(([value, label]) => `<option value="${value}" ${item.status === value ? "selected" : ""}>${label}</option>`).join("")}
          </select>
        </label>
        <label class="full">Description de l'anomalie
          <textarea data-anomaly-field="description" placeholder="Constat precis, risque, contexte">${escapeHtml(item.description)}</textarea>
        </label>
        <label class="full">Action recommandee
          <textarea data-anomaly-field="recommendation" placeholder="Correction attendue, action technique, besoin commercial">${escapeHtml(item.recommendation)}</textarea>
        </label>
        <label>Priorite
          <select data-anomaly-field="priority">
            ${Object.entries(ANOMALY_SEVERITIES).map(([value, label]) => `<option value="${value}" ${item.priority === value ? "selected" : ""}>${label}</option>`).join("")}
          </select>
        </label>
        <label>Echeance conseillee
          <input data-anomaly-field="dueDate" type="date" value="${escapeHtml(item.dueDate)}">
        </label>
        <label>Responsable
          <input data-anomaly-field="responsible" value="${escapeHtml(item.responsible)}" placeholder="SCR, client, sous-traitant">
        </label>
        <label class="check anomaly-check">
          <input data-anomaly-field="quoteRequired" type="checkbox" ${item.quoteRequired ? "checked" : ""}>
          <span>Devis requis</span>
        </label>
        <label class="full file-field">Photo de l'anomalie
          <input data-anomaly-photo="${escapeHtml(item.id)}" type="file" accept="image/*">
        </label>
        <div class="full">${item.photo ? `<div class="photo-preview single"><img src="${escapeHtml(item.photo)}" alt="Photo anomalie"></div>` : `<span class="muted">Aucune photo anomalie</span>`}</div>
      </div>
    </article>
  `).join("") : `<div class="muted">Ajoutez les anomalies importantes pour generer les actions correctives, les alertes SMI et les devis.</div>`;
  list.querySelectorAll("[data-remove-anomaly]").forEach((button) => {
    button.addEventListener("click", () => {
      state.anomalyItems = state.anomalyItems.filter((item) => item.id !== button.dataset.removeAnomaly);
      renderAnomalyBuilder();
      renderReportQualityPanel();
    });
  });
  list.querySelectorAll("[data-anomaly-field]").forEach((input) => {
    input.addEventListener("input", () => {
      syncAnomaliesFromDom();
      renderReportQualityPanel();
    });
    input.addEventListener("change", () => {
      syncAnomaliesFromDom();
      renderReportQualityPanel();
    });
  });
  list.querySelectorAll("[data-anomaly-photo]").forEach((input) => {
    input.addEventListener("change", async (event) => {
      const item = state.anomalyItems.find((entry) => entry.id === event.currentTarget.dataset.anomalyPhoto);
      if (!item || !event.currentTarget.files[0]) return;
      try {
        item.photo = await fileToDataUrl(event.currentTarget.files[0]);
        setInlineMessage(document.querySelector("#formMessage"), "Photo anomalie ajoutee.", "success");
        renderAnomalyBuilder();
        renderReportQualityPanel();
      } catch (error) {
        setInlineMessage(document.querySelector("#formMessage"), error.message, "error");
      } finally {
        event.currentTarget.value = "";
      }
    });
  });
}

function syncAnomaliesFromDom() {
  document.querySelectorAll(".anomaly-card").forEach((card) => {
    const item = state.anomalyItems.find((entry) => entry.id === card.dataset.anomalyId);
    if (!item) return;
    card.querySelectorAll("[data-anomaly-field]").forEach((input) => {
      item[input.dataset.anomalyField] = input.type === "checkbox" ? input.checked : input.value;
    });
  });
}

function setupEquipmentBuilder() {
  document.querySelector("#addEquipment").addEventListener("click", () => {
    state.equipmentItems.push({
      id: crypto.randomUUID(),
      reference: "",
      location: "",
      category: "",
      model: "",
      status: "conforme",
      action: "aucune",
      notes: "",
      photo: "",
      checklist: {}
    });
    renderEquipmentBuilder();
    renderReportQualityPanel();
  });
  document.querySelector("#addKnownEquipment")?.addEventListener("click", addKnownEquipmentToReport);
  document.querySelector("#equipmentLookupInput")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addKnownEquipmentToReport();
    }
  });
  renderEquipmentBuilder();
}

function addKnownEquipmentToReport() {
  syncEquipmentFromDom();
  const input = document.querySelector("#equipmentLookupInput");
  const message = document.querySelector("#formMessage");
  const value = normalizeLookupCode(input?.value || "");
  if (!value) {
    setInlineMessage(message, "Scannez un QR ou saisissez un code equipement.", "error");
    return;
  }
  const asset = state.equipmentAssets.find((item) => {
    const assetCode = normalizeLookupCode(item.assetCode);
    const qrCode = normalizeLookupCode(item.qrCode);
    return assetCode === value || qrCode === value || item.id === value;
  });
  if (!asset) {
    setInlineMessage(message, "Equipement introuvable dans le registre central.", "error");
    return;
  }
  const alreadyAdded = state.equipmentItems.some((item) => item.assetId === asset.id || normalizeLookupCode(item.assetCode || item.reference) === normalizeLookupCode(asset.assetCode));
  if (alreadyAdded) {
    setInlineMessage(message, "Cet equipement est deja ajoute au rapport.", "error");
    return;
  }
  state.equipmentItems.push(equipmentReportItemFromAsset(asset));
  if (input) input.value = "";
  renderEquipmentBuilder();
  setInlineMessage(message, `${asset.assetCode} ajoute au rapport.`, "success");
  renderReportQualityPanel();
}

function normalizeLookupCode(value) {
  const raw = String(value || "").trim();
  const match = raw.match(/(?:equipment\/|equipment=|code=)([A-Za-z0-9._-]+)/i);
  return (match ? match[1] : raw).toUpperCase();
}

function renderEquipmentBuilder() {
  const list = document.querySelector("#equipmentList");
  const checklist = EQUIPMENT_CHECKLISTS[state.currentReportType] || EQUIPMENT_CHECKLISTS.audit;
  list.innerHTML = state.equipmentItems.length ? state.equipmentItems.map((item, index) => `
    <article class="equipment-card" data-equipment-id="${escapeHtml(item.id)}">
      <div class="equipment-head">
        <strong>Equipement ${index + 1}</strong>
        <button type="button" class="secondary" data-remove-equipment="${escapeHtml(item.id)}">Retirer</button>
      </div>
      <div class="form-grid compact">
        <label>Numero / QR
          <input data-equipment-field="reference" value="${escapeHtml(item.reference)}" placeholder="EXT-001">
        </label>
        <label>Emplacement
          <input data-equipment-field="location" value="${escapeHtml(item.location)}" placeholder="Hall entree, local technique">
        </label>
        <label>Type
          <input data-equipment-field="category" value="${escapeHtml(item.category)}" placeholder="CO2 5 lb, BAES, porte CF">
        </label>
        <label>Marque / modele
          <input data-equipment-field="model" value="${escapeHtml(item.model)}" placeholder="Reference fabricant">
        </label>
        <label>Etat
          <select data-equipment-field="status">
            ${Object.entries(EQUIPMENT_STATUS).map(([value, label]) => `<option value="${value}" ${item.status === value ? "selected" : ""}>${label}</option>`).join("")}
          </select>
        </label>
        <label>Action
          <select data-equipment-field="action">
            ${Object.entries(EQUIPMENT_ACTIONS).map(([value, label]) => `<option value="${value}" ${item.action === value ? "selected" : ""}>${label}</option>`).join("")}
          </select>
        </label>
        <label class="full">Notes
          <textarea data-equipment-field="notes" placeholder="Observation terrain, anomalie precise, commentaire client">${escapeHtml(item.notes)}</textarea>
        </label>
        <label class="full file-field">Photo equipement
          <input data-equipment-photo="${escapeHtml(item.id)}" type="file" accept="image/*">
        </label>
        <div class="full">${item.photo ? `<div class="photo-preview single"><img src="${escapeHtml(item.photo)}" alt="Photo equipement"></div>` : `<span class="muted">Aucune photo equipement</span>`}</div>
      </div>
      <div class="checklist-grid">
        ${checklist.map((label) => {
          const key = checklistKey(label);
          const value = item.checklist[key] || "NA";
          return `<label>${escapeHtml(label)}
            <select data-checklist-key="${escapeHtml(key)}">
              <option value="OK" ${value === "OK" ? "selected" : ""}>OK</option>
              <option value="NOK" ${value === "NOK" ? "selected" : ""}>Non conforme</option>
              <option value="NA" ${value === "NA" ? "selected" : ""}>N/A</option>
            </select>
          </label>`;
        }).join("")}
      </div>
    </article>
  `).join("") : `<div class="muted">Ajoutez les equipements controles pour obtenir un vrai releve terrain exploitable.</div>`;

  list.querySelectorAll("[data-remove-equipment]").forEach((button) => {
    button.addEventListener("click", () => {
      state.equipmentItems = state.equipmentItems.filter((item) => item.id !== button.dataset.removeEquipment);
      renderEquipmentBuilder();
      renderReportQualityPanel();
    });
  });
  list.querySelectorAll("[data-equipment-field]").forEach((input) => {
    input.addEventListener("input", () => {
      syncEquipmentFromDom();
      renderReportQualityPanel();
    });
    input.addEventListener("change", () => {
      syncEquipmentFromDom();
      renderReportQualityPanel();
    });
  });
  list.querySelectorAll("[data-checklist-key]").forEach((input) => {
    input.addEventListener("change", () => {
      syncEquipmentFromDom();
      renderReportQualityPanel();
    });
  });
  list.querySelectorAll("[data-equipment-photo]").forEach((input) => {
    input.addEventListener("change", async (event) => {
      const item = state.equipmentItems.find((entry) => entry.id === event.currentTarget.dataset.equipmentPhoto);
      if (!item || !event.currentTarget.files[0]) return;
      try {
        item.photo = await fileToDataUrl(event.currentTarget.files[0]);
        setInlineMessage(document.querySelector("#formMessage"), "Photo equipement ajoutee.", "success");
        renderEquipmentBuilder();
        renderReportQualityPanel();
      } catch (error) {
        setInlineMessage(document.querySelector("#formMessage"), error.message, "error");
      } finally {
        event.currentTarget.value = "";
      }
    });
  });
}

function syncEquipmentFromDom() {
  document.querySelectorAll(".equipment-card").forEach((card) => {
    const item = state.equipmentItems.find((entry) => entry.id === card.dataset.equipmentId);
    if (!item) return;
    card.querySelectorAll("[data-equipment-field]").forEach((input) => {
      item[input.dataset.equipmentField] = input.value;
    });
    item.checklist = {};
    card.querySelectorAll("[data-checklist-key]").forEach((input) => {
      item.checklist[input.dataset.checklistKey] = input.value;
    });
  });
}

function setupPlanningReportPrefill() {
  const select = document.querySelector("#sourcePlanningId");
  if (!select) return;
  const applyPlanning = () => {
    const item = state.planningItems.find((entry) => entry.id === select.value);
    if (!item) return;
    const context = planningContextForReport(item);
    const typeKey = PLANNING_REPORT_TYPE_MAP[item.type] || item.type || "maintenance";
    const reportTypeSelect = document.querySelector("#reportType");
    if (REPORT_TYPES[typeKey] && reportTypeSelect) {
      reportTypeSelect.value = typeKey;
      reportTypeSelect.dispatchEvent(new Event("change"));
    }
    const clientInput = document.querySelector("[name='clientName']");
    const emailInput = document.querySelector("[name='clientEmail']");
    const siteInput = document.querySelector("[name='siteAddress']");
    const dateInput = document.querySelector("[name='visitDate']");
    const summaryInput = document.querySelector("[name='summary']");
    const latInput = document.querySelector("[name='gpsLatitude']");
    const lonInput = document.querySelector("[name='gpsLongitude']");
    if (clientInput) clientInput.value = context.clientName || "";
    if (emailInput && !emailInput.value) emailInput.value = context.clientEmail || "";
    if (siteInput) siteInput.value = context.siteAddress || "";
    if (dateInput && item.plannedDate) dateInput.value = item.plannedDate;
    if (latInput && !latInput.value) latInput.value = context.latitude || "";
    if (lonInput && !lonInput.value) lonInput.value = context.longitude || "";
    if (summaryInput) {
      summaryInput.value = planningReportSummary(item, context);
    }
    const added = addPlanningAssetsToReport(context.assets);
    renderEquipmentBuilder();
    renderReportQualityPanel();
    appendPlanningPrefillNotice(item, context, added);
  };
  select.addEventListener("change", applyPlanning);
  if (state.reportPrefillPlanningId && state.planningItems.some((item) => item.id === state.reportPrefillPlanningId)) {
    select.value = state.reportPrefillPlanningId;
    state.reportPrefillPlanningId = "";
    applyPlanning();
  }
}

function planningSiteMatches(entry, plannedSite) {
  const values = [entry.id, entry.name, entry.address, entry.siteCode].map((value) => String(value || "").trim().toLowerCase());
  return Boolean(plannedSite) && values.includes(plannedSite);
}

// Le client de l'échéance prime toujours : le site n'est cherché que parmi
// les sites de ce client. Un nom d'adresse commun à plusieurs clients ne doit
// jamais faire basculer l'intervention vers un autre client.
function resolvePlanningClientSite(item) {
  const plannedClient = String(item.clientName || "").trim().toLowerCase();
  const plannedSite = String(item.siteAddress || "").trim().toLowerCase();
  let client = (item.clientId && state.clients.find((entry) => entry.id === item.clientId))
    || (plannedClient && state.clients.find((entry) => String(entry.name || "").trim().toLowerCase() === plannedClient))
    || null;
  let site = (item.siteId && state.sites.find((entry) => entry.id === item.siteId && (!client || entry.clientId === client.id))) || null;
  if (!site && client) {
    site = state.sites.find((entry) => entry.clientId === client.id && planningSiteMatches(entry, plannedSite)) || null;
  }
  if (!site && !client && !plannedClient) {
    // Sans client connu, n'utiliser l'adresse que si elle désigne un site unique.
    const matches = state.sites.filter((entry) => planningSiteMatches(entry, plannedSite));
    if (matches.length === 1) {
      site = matches[0];
      client = state.clients.find((entry) => entry.id === site.clientId) || null;
    }
  }
  return { client, site };
}

function planningContextForReport(item) {
  const { client, site } = resolvePlanningClientSite(item);
  const clientName = client?.name || item.clientName || site?.clientName || "";
  const siteAddress = site?.address || site?.name || item.siteAddress || "";
  const assets = state.equipmentAssets.filter((asset) => {
    const sameSite = site?.id && asset.siteId === site.id;
    const sameSiteText = siteAddress && String(asset.siteAddress || asset.linkedSiteName || "").trim().toLowerCase() === String(siteAddress).trim().toLowerCase();
    const sameClient = clientName && String(asset.clientName || asset.linkedClientName || "").trim().toLowerCase() === String(clientName).trim().toLowerCase();
    return asset.active !== false && (sameSite || (sameSiteText && sameClient));
  });
  return {
    client,
    site,
    clientName,
    clientEmail: client?.email || site?.clientEmail || "",
    siteAddress,
    latitude: site?.latitude || assets.find((asset) => asset.latitude)?.latitude || "",
    longitude: site?.longitude || assets.find((asset) => asset.longitude)?.longitude || "",
    assets
  };
}

function planningReportSummary(item, context) {
  const parts = [
    `Intervention issue du bon d'execution : ${item.title || planningTypeLabel(item.type)}.`,
    context.clientName ? `Client : ${context.clientName}.` : "",
    context.siteAddress ? `Site : ${context.siteAddress}.` : "",
    context.assets.length ? `Equipements precharges depuis le registre central : ${context.assets.length}.` : "",
    item.notes ? `Consignes : ${item.notes}` : ""
  ].filter(Boolean);
  return parts.join("\n");
}

function addPlanningAssetsToReport(assets = []) {
  let added = 0;
  assets.slice(0, 750).forEach((asset) => {
    const exists = state.equipmentItems.some((item) => item.assetId === asset.id || normalizeLookupCode(item.assetCode || item.reference) === normalizeLookupCode(asset.assetCode));
    if (!exists) {
      state.equipmentItems.push(equipmentReportItemFromAsset(asset));
      added += 1;
    }
  });
  return added;
}

function appendPlanningPrefillNotice(item, context, added) {
  const guideNode = document.querySelector("#missionGuide");
  if (!guideNode) return;
  guideNode.insertAdjacentHTML("beforeend", `
    <div class="info-strip planning-prefill-strip">
      <strong>Bon d'execution precharge</strong>
      <span>${escapeHtml(item.plannedDate || "-")} · ${escapeHtml(context.clientName || "-")} · ${escapeHtml(context.siteAddress || "-")} · ${added} equipement(s) ajoute(s)</span>
    </div>
  `);
}

function setupReportTypeFields() {
  const select = document.querySelector("#reportType");
  const render = () => {
    syncEquipmentFromDom();
    state.currentReportType = select.value;
    const type = REPORT_TYPES[state.currentReportType];
    const guide = REPORT_TYPE_GUIDES[state.currentReportType] || "Renseignez les informations principales de la mission terrain.";
    const workflow = REPORT_TYPE_WORKFLOWS[state.currentReportType] || { expected: [], deliverables: [], attachmentHint: "" };
    const equipmentTitle = REPORT_EQUIPMENT_TITLES[state.currentReportType] || "Equipements controles";
    const guideNode = document.querySelector("#missionGuide");
    if (guideNode) {
      guideNode.innerHTML = `
        <div class="mission-guide-card">
          <div>
            <span class="section-kicker">Mission selectionnee</span>
            <strong>${escapeHtml(type.label)}</strong>
            <p>${escapeHtml(guide)}</p>
          </div>
          <div>
            <span class="section-kicker">A verifier</span>
            <ul>${workflow.expected.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
          </div>
          <div>
            <span class="section-kicker">Livrables attendus</span>
            <ul>${workflow.deliverables.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
          </div>
          ${workflow.attachmentHint ? `<div class="mission-attachment-hint">${escapeHtml(workflow.attachmentHint)}</div>` : ""}
        </div>
      `;
    }
    const equipmentTitleNode = document.querySelector("#equipmentSectionTitle");
    if (equipmentTitleNode) equipmentTitleNode.textContent = equipmentTitle;
    document.querySelector("#typedFields").innerHTML = `
      <div class="section-title">
        <strong>${escapeHtml(type.label)}</strong>
        <span class="muted">Champs specifiques a la mission</span>
      </div>
      <div class="form-grid compact">
        ${type.fields.map(([name, label, placeholder]) => `
          <label>
            ${escapeHtml(label)}
            <input data-detail="${escapeHtml(name)}" placeholder="${escapeHtml(placeholder)}">
          </label>
        `).join("")}
      </div>
    `;
    renderEquipmentBuilder();
    loadEnvironmentalSuggestions(state.currentReportType);
  };
  select.addEventListener("change", render);
  render();
}

function setupPhotos() {
  document.querySelector("#photoInput").addEventListener("change", async (event) => {
    const files = [...event.target.files].slice(0, 6);
    const message = document.querySelector("#formMessage");
    try {
      const photos = await readFiles(files, fileToDataUrl);
      state.photos = uniqueMediaValues([...state.photos, ...photos]).slice(0, 6);
      document.querySelector("#photoPreview").innerHTML = state.photos.map((photo) => `<img src="${photo}" alt="Photo selectionnee">`).join("");
      setInlineMessage(message, `${photos.length} photo(s) ajoutee(s).`, "success");
      renderReportQualityPanel();
    } catch (error) {
      setInlineMessage(message, error.message, "error");
    } finally {
      event.target.value = "";
    }
  });
}

function setupSectionFiles() {
  document.querySelectorAll("[data-section-file]").forEach((input) => {
    input.addEventListener("change", async (event) => {
      const section = event.currentTarget.dataset.sectionFile;
      const files = [...event.currentTarget.files].slice(0, 4);
      const message = document.querySelector("#formMessage");
      try {
        const attachments = await readFiles(files, fileToAttachment);
        state.sectionFiles[section] = uniqueAttachments([...(state.sectionFiles[section] || []), ...attachments]).slice(0, 4);
        document.querySelector(`#${section}FilesPreview`).innerHTML = renderAttachmentList(state.sectionFiles[section]);
        setInlineMessage(message, `${attachments.length} fichier(s) ajoute(s).`, "success");
        renderReportQualityPanel();
      } catch (error) {
        setInlineMessage(message, error.message, "error");
      } finally {
        event.currentTarget.value = "";
      }
    });
  });
}

function setupGps() {
  const button = document.querySelector("#useGps");
  const message = document.querySelector("#gpsMessage");
  button?.addEventListener("click", () => {
    if (!navigator.geolocation) {
      message.textContent = "GPS non disponible sur cet appareil.";
      return;
    }
    message.textContent = "Recherche de la position...";
    navigator.geolocation.getCurrentPosition((position) => {
      document.querySelector("#gpsLatitude").value = position.coords.latitude.toFixed(6);
      document.querySelector("#gpsLongitude").value = position.coords.longitude.toFixed(6);
      message.textContent = "Position ajoutee au rapport.";
      renderReportQualityPanel();
    }, () => {
      message.textContent = "Position impossible a recuperer.";
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  });
}

async function loadEnvironmentalSuggestions(reportType) {
  const container = document.querySelector("#environmentalList");
  if (!container) return;
  container.innerHTML = `<span class="muted">Chargement des aspects environnementaux...</span>`;
  try {
    const { items } = await api(`/api/eaie/suggestions?reportType=${encodeURIComponent(reportType)}`);
    state.environmentalItems = items.map((item) => ({ ...item, selected: true }));
    renderEnvironmentalSuggestions();
  } catch (error) {
    container.innerHTML = `<span class="error">${escapeHtml(error.message)}</span>`;
  }
}

function renderEnvironmentalSuggestions() {
  const container = document.querySelector("#environmentalList");
  if (!container) return;
  container.innerHTML = state.environmentalItems.length ? state.environmentalItems.map((item, index) => `
    <article class="eaie-suggestion" data-environmental-index="${index}">
      <label class="check">
        <input data-environmental-field="selected" type="checkbox" ${item.selected !== false ? "checked" : ""}>
        <span><strong>${escapeHtml(item.activity)}</strong><small>${escapeHtml(item.aspect)} -> ${escapeHtml(item.impact)}</small></span>
      </label>
      <div class="form-grid compact">
        <label>Situation
          <select data-environmental-field="situation">
            ${["normale", "anormale", "urgence"].map((value) => `<option value="${value}" ${item.situation === value ? "selected" : ""}>${value}</option>`).join("")}
          </select>
        </label>
        <label>Gravite
          <input data-environmental-field="severity" type="number" min="1" max="5" value="${escapeHtml(item.severity)}">
        </label>
        <label>Frequence
          <input data-environmental-field="frequency" type="number" min="1" max="5" value="${escapeHtml(item.frequency)}">
        </label>
        <label>Maitrise
          <input data-environmental-field="controlLevel" type="number" min="1" max="5" value="${escapeHtml(item.controlLevel)}">
        </label>
      </div>
      <div class="eaie-score">
        <span>Score ${escapeHtml(item.score)}</span>
        <strong class="${escapeHtml(EAIE_RISK_CLASS[item.riskLevel] || "")}">${escapeHtml(item.riskLevel)}</strong>
      </div>
    </article>
  `).join("") : `<span class="muted">Aucun aspect environnemental suggere.</span>`;
  container.querySelectorAll("[data-environmental-field]").forEach((input) => {
    input.addEventListener("input", syncEnvironmentalSuggestions);
    input.addEventListener("change", syncEnvironmentalSuggestions);
  });
}

function syncEnvironmentalSuggestions() {
  document.querySelectorAll("[data-environmental-index]").forEach((card) => {
    const item = state.environmentalItems[Number(card.dataset.environmentalIndex)];
    if (!item) return;
    card.querySelectorAll("[data-environmental-field]").forEach((input) => {
      item[input.dataset.environmentalField] = input.type === "checkbox" ? input.checked : input.value;
    });
    const score = Number(item.severity || 1) * Number(item.frequency || 1) * Number(item.controlLevel || 1);
    item.score = score;
    item.riskLevel = eaieRiskLabel(score);
  });
  renderEnvironmentalSuggestions();
}

function eaieRiskLabel(score) {
  const thresholds = state.eaieThresholds || { low: 20, medium: 50, high: 80 };
  if (score <= thresholds.low) return "Faible";
  if (score <= thresholds.medium) return "Moyen";
  if (score <= thresholds.high) return "Eleve";
  return "Critique";
}

async function fileToAttachment(file) {
  return {
    name: file.name,
    type: file.type || "application/octet-stream",
    dataUrl: await fileToDataUrl(file)
  };
}

async function readFiles(files, mapper) {
  const selected = Array.isArray(files) ? files : [...files];
  if (!selected.length) return [];
  return Promise.all(selected.map(mapper));
}

function setInlineMessage(node, text, className = "") {
  if (!node) return;
  node.className = className;
  node.textContent = text;
}

function renderAttachmentList(files = []) {
  if (!files.length) return `<span class="muted">Aucun fichier ajoute</span>`;
  return `
    <div class="attachment-list">
      ${files.map((file) => `
        <a class="attachment-item" href="${escapeHtml(file.dataUrl)}" download="${escapeHtml(file.name)}">
          ${file.type?.startsWith("image/") ? `<img src="${escapeHtml(file.dataUrl)}" alt="${escapeHtml(file.name)}">` : `<span class="file-icon">DOC</span>`}
          <span>${escapeHtml(file.name)}</span>
        </a>
      `).join("")}
    </div>
  `;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("Aucun fichier selectionne."));
      return;
    }
    if (file.size > MAX_UPLOAD_FILE_SIZE) {
      reject(new Error(`Le fichier "${file.name}" est trop volumineux. Choisissez une photo plus legere ou compressee.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      if (!String(file.type || "").startsWith("image/") || file.type === "image/svg+xml" || file.type === "image/gif") {
        resolve(dataUrl);
        return;
      }
      try {
        resolve(await normalizeImageDataUrl(dataUrl));
      } catch {
        resolve(dataUrl);
      }
    };
    reader.onerror = () => reject(new Error(`Impossible de lire le fichier "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function normalizeImageDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const maxSide = 1600;
      const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.84));
    };
    image.onerror = reject;
    image.src = dataUrl;
  });
}

function uniqueMediaValues(items) {
  return [...new Set(items.filter(Boolean))];
}

function uniqueAttachments(items) {
  const seen = new Set();
  return items.filter((item) => {
    const key = item?.dataUrl;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function setupSignature() {
  const canvas = document.querySelector("#signaturePad");
  const context = canvas.getContext("2d");
  let drawing = false;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * devicePixelRatio;
    canvas.height = rect.height * devicePixelRatio;
    context.scale(devicePixelRatio, devicePixelRatio);
    context.lineWidth = 2;
    context.lineCap = "round";
    context.strokeStyle = "#17211f";
  }

  function point(event) {
    const source = event.touches?.[0] || event;
    const rect = canvas.getBoundingClientRect();
    return { x: source.clientX - rect.left, y: source.clientY - rect.top };
  }

  function start(event) {
    event.preventDefault();
    drawing = true;
    const p = point(event);
    context.beginPath();
    context.moveTo(p.x, p.y);
  }

  function move(event) {
    if (!drawing) return;
    event.preventDefault();
    const p = point(event);
    context.lineTo(p.x, p.y);
    context.stroke();
    state.signature = canvas.toDataURL("image/png");
    renderReportQualityPanel();
  }

  function stop() {
    drawing = false;
    state.signature = canvas.toDataURL("image/png");
    renderReportQualityPanel();
  }

  resize();
  window.addEventListener("resize", resize);
  canvas.addEventListener("mousedown", start);
  canvas.addEventListener("mousemove", move);
  window.addEventListener("mouseup", stop);
  canvas.addEventListener("touchstart", start, { passive: false });
  canvas.addEventListener("touchmove", move, { passive: false });
  canvas.addEventListener("touchend", stop);
  document.querySelector("#clearSignature").addEventListener("click", () => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    state.signature = "";
    renderReportQualityPanel();
  });
}

async function saveReport(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#formMessage");
  syncAnomaliesFromDom();
  syncEnvironmentalSuggestions();
  syncEquipmentFromDom();
  const payload = Object.fromEntries(new FormData(form));
  payload.typeDetails = Object.fromEntries([...form.querySelectorAll("[data-detail]")].map((input) => [
    input.dataset.detail,
    input.value
  ]));
  payload.sectionFiles = state.sectionFiles;
  payload.anomalyItems = state.anomalyItems;
  payload.environmentalItems = state.environmentalItems;
  payload.equipmentItems = state.equipmentItems;
  payload.photos = state.photos;
  payload.signature = state.signature;
  const qualityWarnings = currentReportQualityChecks().filter((item) => !item.ok);
  if (qualityWarnings.length) {
    const details = qualityWarnings.map((item) => `- ${item.label}: ${item.detail}`).join("\n");
    const proceed = window.confirm(`Ce rapport contient ${qualityWarnings.length} point(s) a verifier avant validation Direction:\n\n${details}\n\nVoulez-vous l'enregistrer quand meme ?`);
    if (!proceed) {
      setInlineMessage(message, "Enregistrement suspendu. Completez les points signales dans la fiche qualite.", "warn");
      renderReportQualityPanel();
      return;
    }
  }
  try {
    await api("/api/reports", { method: "POST", body: JSON.stringify(payload) });
    message.className = "success";
    message.textContent = "Rapport enregistre.";
    state.view = "reports";
    await loadApp();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

function detailLabel(reportType, key) {
  return REPORT_TYPES[reportType]?.fields.find(([name]) => name === key)?.[1] || key;
}

function interventionStatusLabel(value) {
  return INTERVENTION_STATUS[value] || value || "-";
}

function interventionDurationLabel(arrivalTime, departureTime) {
  const minutes = interventionDurationMinutes(arrivalTime, departureTime);
  if (minutes === null) return "-";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours} h ${String(rest).padStart(2, "0")}` : `${rest} min`;
}

function interventionDurationMinutes(arrivalTime, departureTime) {
  if (!arrivalTime || !departureTime) return null;
  const [arrivalHour, arrivalMinute] = arrivalTime.split(":").map(Number);
  const [departureHour, departureMinute] = departureTime.split(":").map(Number);
  const arrival = arrivalHour * 60 + arrivalMinute;
  let departure = departureHour * 60 + departureMinute;
  if (!Number.isFinite(arrival) || !Number.isFinite(departure)) return null;
  if (departure < arrival) departure += 24 * 60;
  return departure - arrival;
}

function daysBetween(startDate, endDate) {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  return Math.round((end - start) / 86400000);
}

function addDays(dateValue, days) {
  const date = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setDate(date.getDate() + Number(days || 0));
  return date.toISOString().slice(0, 10);
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("fr-FR");
}

function formatTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(11, 16) || "-";
  return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function gpsLabel(report) {
  return report.gpsLatitude && report.gpsLongitude ? `${report.gpsLatitude}, ${report.gpsLongitude}` : "-";
}

function checklistKey(label) {
  return label.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

function renderEquipmentSummary(items = []) {
  return `
    <div class="equipment-summary-list">
      ${items.map((item) => {
        const nok = Object.entries(item.checklist || {}).filter(([, value]) => value === "NOK").length;
        return `
          <div class="equipment-summary-item">
            ${item.photo ? `<img src="${escapeHtml(item.photo)}" alt="Photo equipement">` : `<span class="file-icon">EQ</span>`}
            <div>
              <strong>${escapeHtml(item.reference || item.category || "Equipement")}</strong>
              <div class="muted">${escapeHtml(item.location || "Emplacement non precise")}</div>
              <div>${escapeHtml(EQUIPMENT_STATUS[item.status] || item.status)} · ${escapeHtml(EQUIPMENT_ACTIONS[item.action] || item.action)}${nok ? ` · ${nok} point(s) non conforme(s)` : ""}</div>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderAnomalySummary(items = []) {
  return `
    <div class="equipment-summary-list">
      ${items.map((item) => `
        <div class="equipment-summary-item">
          ${item.photo ? `<img src="${escapeHtml(item.photo)}" alt="Photo anomalie">` : `<span class="file-icon">${escapeHtml(severityShort(item.severity))}</span>`}
          <div>
            <strong>${escapeHtml(item.equipmentRef || item.location || "Anomalie")}</strong>
            <div class="muted">${escapeHtml(ANOMALY_SEVERITIES[item.severity] || item.severity || "Moyenne")} · ${escapeHtml(CORRECTIVE_STATUS[item.status] || item.status || "Ouverte")}${item.quoteRequired ? " · Devis requis" : ""}</div>
            <div>${escapeHtml(item.description || "-")}</div>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

function severityShort(value) {
  return ({ critique: "CR", haute: "H", moyenne: "M", faible: "F" })[value] || "A";
}

function reportMailto(report) {
  const subject = `Rapport SCR - ${report.clientName} - ${report.visitDate}`;
  const body = [
    "Bonjour,",
    "",
    `Veuillez trouver le rapport SCR concernant ${report.clientName}.`,
    "",
    `Type de rapport : ${report.reportTypeLabel || REPORT_TYPES[report.reportType]?.label || "Rapport terrain"}`,
    `Numero de rapport : ${report.reportNumber || "-"}`,
    `Statut intervention : ${interventionStatusLabel(report.interventionStatus)}`,
    `Site : ${report.siteAddress}`,
    `Date : ${report.visitDate}`,
    `Heure arrivee/depart : ${report.arrivalTime || "-"} / ${report.departureTime || "-"}`,
    `Duree sur site : ${interventionDurationLabel(report.arrivalTime, report.departureTime)}`,
    `GPS : ${gpsLabel(report)}`,
    "",
    "Resume :",
    report.summary || "-",
    "",
    "Anomalies :",
    report.anomalies || "Aucune anomalie signalee.",
    "",
    "Recommandations :",
    report.recommendations || "Aucune recommandation ajoutee.",
    "",
    "Cordialement,",
    "SCR"
  ].join("\n");
  return `mailto:${encodeURIComponent(report.clientEmail || "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function renderCommercial() {
  return renderCrmCommercial();
}

function renderCommercialLegacy() {
  if (!roleCanSeeCommercial()) {
    document.querySelector("#view").innerHTML = `<div class="locked">Acces refuse. Votre role ne permet pas de consulter les devis, prix, factures, marges ou paiements.</div>`;
    return;
  }
  const visibleQuotes = filteredCommercialQuotes();
  const total = state.opportunities.reduce((sum, item) => sum + item.amount, 0);
  const pending = state.opportunities.filter((item) => ["A chiffrer", "Devis a preparer", "Devis envoye"].includes(item.status)).length;
  const paid = state.opportunities.filter((item) => item.payment === "Paye").length;
  const edit = state.opportunities.find((item) => item.id === state.commercialEditId);
  document.querySelector("#view").innerHTML = `
    <section class="grid">
      <div class="panel span-4 metric"><span class="muted">Opportunites</span><strong>${state.opportunities.length}</strong></div>
      <div class="panel span-4 metric"><span class="muted">Montant devis</span><strong>${formatMoney(total)}</strong></div>
      <div class="panel span-4 metric"><span class="muted">A traiter / payes</span><strong>${pending} / ${paid}</strong></div>
    </section>
    ${actionFilterBanner("commercial", state.quotes.filter((quote) => !quote.archived).length, visibleQuotes.length)}
    <section class="grid">
      <form class="panel stack span-5" id="commercialForm">
        <input type="hidden" name="id" value="${escapeHtml(edit?.id || "")}">
        <strong>${edit ? "Modifier opportunite" : "Nouvelle opportunite"}</strong>
        ${commercialFormFields(edit)}
        <div class="toolbar">
          ${edit ? `<button type="button" class="secondary" id="cancelCommercialEdit">Annuler</button>` : ""}
          <button type="submit">${edit ? "Enregistrer" : "Creer"}</button>
        </div>
        <p id="commercialMessage"></p>
      </form>
      <section class="panel span-7">
        <div class="toolbar">
          <strong>Pipeline commercial</strong>
          <button type="button" class="secondary" id="newCommercial">Nouvelle opportunite</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Client</th><th>Statut</th><th>Prix</th><th>Marge</th><th>Facture</th><th>Paiement</th><th>Relance</th><th></th></tr></thead>
            <tbody>
              ${state.opportunities.map((item) => `
                <tr>
                  <td><strong>${escapeHtml(item.client)}</strong><div class="muted">${escapeHtml(item.contactEmail || "")}</div></td>
                  <td>${escapeHtml(item.status)}</td>
                  <td>${formatMoney(item.amount)}</td>
                  <td>${Number(item.margin || 0)}%</td>
                  <td>${escapeHtml(item.invoiceStatus || "Non facture")}</td>
                  <td>${escapeHtml(item.payment)}</td>
                  <td>${escapeHtml(item.nextFollowUp || "-")}</td>
                  <td><button class="secondary" data-edit-opportunity="${escapeHtml(item.id)}">Modifier</button></td>
                </tr>
              `).join("") || `<tr><td colspan="8">Aucune opportunite.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </section>
    <section class="panel">
      <div class="toolbar">
        <strong>Creer depuis un rapport terrain</strong>
        <span class="muted">Transforme les non-conformites et besoins terrain en opportunite de devis.</span>
      </div>
      <div class="report-opportunity-grid">
        ${state.reports.map((report) => `
          <article class="mini-report">
            <div>
              <strong>${escapeHtml(report.clientName)}</strong>
              <div class="muted">${escapeHtml(report.reportTypeLabel || "")} · ${escapeHtml(report.visitDate)}</div>
            </div>
            <button type="button" class="secondary" data-create-from-report="${escapeHtml(report.id)}">Generer proposition devis</button>
          </article>
        `).join("") || `<span class="muted">Aucun rapport disponible.</span>`}
      </div>
    </section>
    <section class="panel stack" id="quoteModule">
      <div class="toolbar">
        <strong>Module devis SCR</strong>
        <span class="muted">Le devis se cree ici. La facture se genere ensuite dans Comptabilite depuis un devis accepte.</span>
        <button type="button" id="newQuote" class="secondary">Nouveau devis</button>
      </div>
      ${quoteBuilderHtml()}
      <div class="table-wrap">
        <table>
          <thead><tr><th>No</th><th>Date</th><th>Client</th><th>Objet</th><th>Statut</th><th>Total TTC</th><th>Facture / paiement</th><th></th></tr></thead>
          <tbody>
            ${visibleQuotes.map((quote) => `
              <tr>
                <td>${escapeHtml(quote.quoteNumber)}</td>
                <td>${escapeHtml(quote.quoteDate || quote.createdAt?.slice(0, 10) || "")}</td>
                <td>${escapeHtml(quote.client)}</td>
                <td>${escapeHtml(quote.subject)}</td>
                <td>${escapeHtml(quoteStatusLabel(quote.status))}</td>
                <td>${quoteAmountLabel(quote)}</td>
                <td>${quotePaymentHtml(quote)}</td>
                <td>
                  <div class="row-actions">
                    <button class="secondary" data-edit-quote="${escapeHtml(quote.id)}">Modifier</button>
                    ${quoteRevisionButton(quote)}
                    <button class="secondary" data-preview-quote="${escapeHtml(quote.id)}">Aperçu</button>
                    <button class="secondary" data-pdf-quote="${escapeHtml(quote.id)}">PDF</button>
                    ${roleCanManageDirectionScope() ? `<button class="secondary" data-print-quote="${escapeHtml(quote.id)}">Envoyer</button><button class="secondary" data-archive-quote="${escapeHtml(quote.id)}">Archiver</button><button class="danger" data-delete-quote="${escapeHtml(quote.id)}">Supprimer</button>` : ""}
                  </div>
                </td>
              </tr>
            `).join("") || `<tr><td colspan="7">Aucun devis.</td></tr>`}
          </tbody>
        </table>
      </div>
    </section>
  `;
  bindActionFilterClear();
  document.querySelector("#commercialForm").addEventListener("submit", saveOpportunity);
  document.querySelector("#cancelCommercialEdit")?.addEventListener("click", () => {
    state.commercialEditId = "";
    renderCommercial();
  });
  document.querySelector("#newCommercial").addEventListener("click", () => {
    state.commercialEditId = "";
    renderCommercial();
  });
  document.querySelectorAll("[data-edit-opportunity]").forEach((button) => {
    button.addEventListener("click", () => {
      state.commercialEditId = button.dataset.editOpportunity;
      renderCommercial();
    });
  });
  document.querySelectorAll("[data-create-from-report]").forEach((button) => {
    button.addEventListener("click", () => createOpportunityFromReport(button.dataset.createFromReport));
  });
  bindQuoteBuilder();
}

function filteredCommercialQuotes() {
  const activeQuotes = state.quotes.filter((quote) => !quote.archived);
  if (state.commercialQuickFilter === "pending-quotes") {
    return activeQuotes.filter((quote) => ["Brouillon", "En attente validation DG", "Valide", "Envoye au client"].includes(quote.status));
  }
  return activeQuotes;
}

function financialHistoryHtml(title, history = []) {
  const rows = Array.isArray(history) ? history.slice(-5).reverse() : [];
  return `
    <div class="financial-history-card">
      <div class="financial-history-head">
        <strong>${escapeHtml(title)}</strong>
        <span>${rows.length ? `${rows.length} derniere(s) action(s)` : "Aucune action"}</span>
      </div>
      ${rows.length ? `
        <div class="financial-history-list">
          ${rows.map((entry) => `
            <div>
              <span>${escapeHtml(entry.action || "Mise a jour")}</span>
              <small>${escapeHtml(formatDateTime(entry.at))}${entry.by ? ` - ${escapeHtml(entry.by)}` : ""}</small>
              ${entry.oldStatus || entry.newStatus ? `<em>${escapeHtml(quoteStatusLabel(entry.oldStatus) || entry.oldStatus || "Creation")} -> ${escapeHtml(quoteStatusLabel(entry.newStatus) || entry.newStatus || "-")}</em>` : ""}
            </div>
          `).join("")}
        </div>
      ` : `<p class="muted">L'historique commencera apres le premier enregistrement.</p>`}
    </div>
  `;
}

function quoteBuilderHtml() {
  const quote = state.quotes.find((item) => item.id === state.quoteEditId);
  const defaultValidUntil = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10);
  const canValidateQuote = roleCanManageDirectionScope();
  const currentStatus = QUOTE_STATUSES.includes(quote?.status) ? quote.status : "Brouillon";
  const quoteNumberValue = quote?.quoteNumber || "";
  return `
    <form class="quote-builder financial-builder" id="quoteForm">
      <input type="hidden" name="id" value="${escapeHtml(quote?.id || "")}">
      <input type="hidden" name="status" id="quoteStatus" value="${escapeHtml(currentStatus)}">
      <div class="financial-builder-head">
        <div>
          <span class="section-kicker">${quote ? "Modification" : "Création"}</span>
          <h3>${quote ? `Devis ${escapeHtml(quoteNumberValue)}` : "Nouveau devis"}</h3>
          <p>Préparez le document étape par étape. Les prix chargés depuis le catalogue client restent spécifiques au client sélectionné.</p>
        </div>
        <div class="row-actions">
          ${quote ? `<button type="button" class="secondary" data-preview-current-quote="${escapeHtml(quote.id)}">Aperçu PDF</button><button type="button" class="secondary" data-pdf-current-quote="${escapeHtml(quote.id)}">Télécharger PDF</button>` : ""}
          ${quote ? `<button type="button" class="secondary" id="cancelQuoteEdit">Nouveau devis</button>` : ""}
          ${quoteRevisionButton(quote)}
          ${quote?.revision ? `<button type="button" class="secondary" data-edit-quote="${escapeHtml(quote.revision.sourceId)}">Voir la version précédente</button>` : ""}
        </div>
      </div>

      <div class="financial-stepbar">
        <span class="done">1 Client</span>
        <span class="active">2 Articles</span>
        <span>3 Conditions</span>
        <span>4 Validation</span>
      </div>

      <div class="financial-builder-grid">
        <section class="financial-main stack">
          <div class="financial-card">
            <div class="financial-card-head">
              <div>
                <strong>Client et informations du devis</strong>
                <span>Les conditions du client sont appliquées automatiquement lorsque disponibles.</span>
              </div>
            </div>
            <div class="form-grid compact">
              <label>N° devis
                <input name="quoteNumber" value="${escapeHtml(quoteNumberValue)}" placeholder="Automatique : S-00230" ${canValidateQuote ? "" : "disabled"}>
                <small class="muted">${canValidateQuote ? "Laisser vide pour numéro automatique." : "Réservé à Direction/Admin."}</small>
              </label>
              ${quoteRecipientHtml(quote?.client || "")}
              <label>Opportunité
                <select name="opportunityId" id="quoteOpportunity">
                  <option value="">Aucune</option>
                  ${state.opportunities.map((item) => `<option value="${escapeHtml(item.id)}" ${quote?.opportunityId === item.id ? "selected" : ""}>${escapeHtml(item.client)} - ${escapeHtml(item.status)}</option>`).join("")}
                </select>
              </label>
              <label>Email
                <input name="contactEmail" id="quoteEmail" type="email" value="${escapeHtml(quote?.contactEmail || "")}" placeholder="client@entreprise.com">
              </label>
              <label>Site / Projet
                <input name="siteAddress" id="quoteSite" value="${escapeHtml(quote?.siteAddress || "")}" placeholder="Adresse du site">
              </label>
              <label>Description affichée sur le devis
                <input name="subject" required value="${escapeHtml(quote?.subject || "Devis sécurité incendie")}">
              </label>
              <label>Référence consultation client
                <input name="clientReference" value="${escapeHtml(quote?.clientReference || "")}" placeholder="Optionnel : consultation, appel d'offre, référence client">
              </label>
            </div>
          </div>

          <div class="financial-card">
            <div class="financial-card-head">
              <div>
                <strong>Articles et tarifs client</strong>
                <span>Ajoutez les prestations depuis le catalogue ou saisissez une ligne libre.</span>
              </div>
              <button type="button" id="addQuoteLine">Ajouter une ligne</button>
            </div>
            <div class="quote-lines" id="quoteLines"></div>
            <label>Variante retenue
              <select name="selectedVariant" id="quoteSelectedVariant" data-saved-value="${escapeHtml(quote?.selectedVariant || '')}"><option value="">Choix du client en attente</option></select>
            </label>
            ${financialDiscountControls(quote)}
            <input type="hidden" name="variantConditions" value="${escapeHtml(JSON.stringify(quote?.variantConditions || []))}">
            <div id="quoteVariantConditions"></div>
          </div>

          <div class="financial-card">
            <div class="financial-card-head">
              <div>
                <strong>Dates, TVA et conditions</strong>
                <span>Ces éléments seront affichés dans le document PDF client.</span>
              </div>
            </div>
            <div class="form-grid compact">
              <label>Date du devis
                <input name="quoteDate" type="date" value="${escapeHtml(quote?.quoteDate || new Date().toISOString().slice(0, 10))}">
              </label>
              <label>Date de validité de l'offre
                <input name="validUntil" type="date" value="${escapeHtml(quote?.validUntil || defaultValidUntil)}">
              </label>
              <label>Délai d'exécution
                <input name="executionDelay" value="${escapeHtml(quote?.executionDelay || "")}" placeholder="Ex: 7 jours après bon de commande">
              </label>
              <label>TVA
                <select name="taxRate" id="quoteTaxRate">
                  <option value="0.18" ${Number(quote?.taxRate ?? DEFAULT_TAX_RATE) === DEFAULT_TAX_RATE ? "selected" : ""}>TVA 18%</option>
                  <option value="0" ${Number(quote?.taxRate) === 0 ? "selected" : ""}>Exonéré / sans TVA</option>
                </select>
              </label>
              <label>Modèle PDF
                <select name="pdfTemplate" id="quotePdfTemplate">
                  ${financialPdfTemplateOptionsHtml(quote?.pdfTemplate || "standard")}
                </select>
              </label>
              <label>Statut
                <input value="${escapeHtml(quoteStatusLabel(currentStatus))}" disabled>
              </label>
            </div>
            <label class="financial-wide-field">Note visible au client
              <textarea name="notes" placeholder="Message ou précision affiché dans le PDF client">${escapeHtml(quote?.notes || "")}</textarea>
            </label>
            <label class="financial-wide-field">Modèle de conditions de paiement
              <select id="quotePaymentTermsTemplate">
                ${paymentTermsTemplateOptionsHtml()}
              </select>
              <small class="muted">Le modèle remplit le texte ci-dessous, que vous pouvez modifier librement.</small>
            </label>
            <label class="financial-wide-field">Conditions de paiement affichées
              <textarea name="terms">${escapeHtml(quote?.terms || "Pour vos règlements, veuillez libeller les chèques à l'ordre de SCR s.a.r.l. Vous avez également la possibilité de payer par virement bancaire. Pour tout paiement effectué après la date d'échéance, une pénalité de un pour cent (1%) par mois sera appliquée sur le montant dû. Merci pour votre confiance.")}</textarea>
            </label>
          </div>

          <div class="financial-card financial-internal-card">
            <div class="financial-card-head">
              <div>
                <strong>Préparation et validation interne</strong>
                <span>Ces informations servent au suivi SCR et ne sont pas affichées sur le PDF client.</span>
              </div>
            </div>
            <div class="form-grid compact">
              <label>Préparé par
                <input name="preparedByName" value="${escapeHtml(quote?.preparedByName || currentFinancialUserName())}" placeholder="Nom de la personne">
              </label>
              <label>Fonction
                <input name="preparedByFunction" value="${escapeHtml(quote?.preparedByFunction || currentFinancialUserFunction())}" placeholder="Fonction">
              </label>
              <label>Approuvé par
                <input name="approvedByName" value="${escapeHtml(quote?.approvedByName || "")}" placeholder="Nom de l'approbateur">
              </label>
              <label>Fonction approbateur
                <input name="approvedByFunction" value="${escapeHtml(quote?.approvedByFunction || "")}" placeholder="Direction, gérant, responsable...">
              </label>
            </div>
          </div>
        </section>

        <aside class="financial-summary">
          <div class="financial-summary-card">
            <span class="section-kicker">Synthèse</span>
            <h4>${escapeHtml(quoteStatusLabel(currentStatus))}</h4>
            <div class="quote-totals" id="quoteTotals"></div>
          </div>
          <div class="financial-summary-actions">
            <button type="submit" data-quote-status="Brouillon">Enregistrer le brouillon</button>
            <button type="submit" class="secondary" data-quote-status="En attente validation DG">Soumettre à validation</button>
            ${canValidateQuote ? `<button type="submit" class="secondary" data-quote-status="Valide">Valider</button><button type="submit" class="secondary" data-quote-status="Envoye au client">Envoyer au client</button><button type="submit" class="secondary" data-quote-status="Accepte">Accepté</button><button type="submit" class="secondary" data-quote-status="Refuse">Refusé</button>` : ""}
            ${!canValidateQuote && roleCanValidateQuotesAsOffice() && ["Brouillon", "En attente validation DG"].includes(currentStatus) ? `<button type="submit" class="secondary" data-quote-status="Valide" title="Jusqu'à 1 000 000 FCFA TTC ; au-delà, soumettre au DG">Valider (≤ 1 M FCFA)</button>` : ""}
            ${!canValidateQuote && currentStatus === "Valide" ? `<button type="submit" class="secondary" data-quote-status="Envoye au client">Envoyer au client</button>` : ""}
            ${!canValidateQuote && ["Valide", "Envoye au client"].includes(currentStatus) ? `<button type="submit" class="secondary" data-quote-status="Accepte">Accepté par le client</button><button type="submit" class="secondary" data-quote-status="Refuse">Refusé par le client</button>` : ""}
          </div>
          ${quote ? financialHistoryHtml("Historique du devis", quote.history) : ""}
        </aside>
      </div>
      <p id="quoteMessage"></p>
    </form>
  `;
}

let quoteLines = [];

function clientByName(name) {
  return state.clients.find((client) => client.name === name) || null;
}

function datePlusDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + Number(days || 0));
  return date.toISOString().slice(0, 10);
}

function quoteRecipientHtml(selectedName) {
  const recipients = new Map();
  const key = name => name.trim().toLocaleLowerCase('fr');
  for (const client of state.clients.filter(client => client.active)) {
    if (client.name?.trim()) recipients.set(key(client.name), { name: client.name, label: 'Client existant' });
  }
  for (const opportunity of state.opportunities) {
    if (opportunity.client?.trim() && !recipients.has(key(opportunity.client))) {
      recipients.set(key(opportunity.client), { name: opportunity.client, label: 'Prospect / opportunité' });
    }
  }
  return `<label>Client ou prospect
    <input name="client" id="quoteClient" list="quoteRecipients" required value="${escapeHtml(selectedName)}" placeholder="Choisir ou saisir un nom" autocomplete="off">
    <datalist id="quoteRecipients">${[...recipients.values()].map(item => `<option value="${escapeHtml(item.name)}">${escapeHtml(item.label)}</option>`).join('')}</datalist>
  </label>`;
}

function quotePaymentHtml(quote) {
  const invoices = quote.invoiceSummary || [];
  if (!invoices.length) return quote.status === "Accepte" ? `<span class="muted">À facturer</span>` : `<span class="muted">—</span>`;
  const today = new Date().toISOString().slice(0, 10);
  return invoices.map((invoice) => {
    const paid = invoice.status === "Payee" || invoice.balance <= 0;
    const late = !paid && invoice.dueDate && invoice.dueDate < today;
    const label = paid ? "Payée" : late ? `En retard · reste ${formatMoney(invoice.balance)}` : `${invoice.status} · reste ${formatMoney(invoice.balance)}`;
    return `<div><strong>${escapeHtml(invoice.invoiceNumber)}</strong> <span class="badge ${paid ? "" : late ? "inactive" : ""}">${escapeHtml(label)}</span></div>`;
  }).join("");
}

function quoteAmountLabel(quote) {
  return SCRQuoteVariants.names(quote.lines).length && !quote.selectedVariant ? 'Variantes au choix' : formatMoney(quote.total);
}

function clientOptionsHtml(selectedName) {
  const selectedKnown = state.clients.some((client) => client.name === selectedName);
  return `
    <option value="">Sélectionner un client</option>
    ${selectedName && !selectedKnown ? `<option value="${escapeHtml(selectedName)}" selected>${escapeHtml(selectedName)}</option>` : ""}
    ${state.clients.filter((client) => client.active).map((client) => `<option value="${escapeHtml(client.name)}" ${selectedName === client.name ? "selected" : ""}>${escapeHtml(client.name)}</option>`).join("")}
  `;
}

function currentFinancialUserName() {
  return state.user?.name || "";
}

function currentFinancialUserFunction() {
  return state.user?.functionTitle || state.user?.roleLabel || state.user?.role || "";
}

async function fetchCatalogForClient(clientName) {
  if (!clientName) return state.catalog;
  try {
    return (await api(`/api/catalog?client=${encodeURIComponent(clientName)}`)).items || state.catalog;
  } catch {
    return state.catalog;
  }
}

function applyClientCommercialDefaults(prefix, clientName) {
  const client = clientByName(clientName);
  if (!client) return;
  const email = client.billingEmail || client.email || "";
  const emailInput = document.querySelector(`#${prefix}Email`);
  const taxSelect = document.querySelector(`#${prefix}TaxRate`);
  const termsTextarea = document.querySelector(`#${prefix}Form [name='terms']`);
  if (emailInput && !emailInput.value) emailInput.value = email;
  if (taxSelect) taxSelect.value = client.taxExempt ? "0" : String(DEFAULT_TAX_RATE);
  if (termsTextarea && !termsTextarea.value.trim() && client.paymentTerms) termsTextarea.value = client.paymentTerms;
  if (prefix === "quote") {
    const validUntil = document.querySelector("#quoteForm [name='validUntil']");
    const executionDelay = document.querySelector("#quoteForm [name='executionDelay']");
    if (validUntil && !validUntil.value) validUntil.value = datePlusDays(client.quoteValidityDays || 30);
    if (executionDelay && !executionDelay.value) executionDelay.value = client.executionDelay || "";
  }
  if (prefix === "invoice") {
    const dueDate = document.querySelector("#invoiceForm [name='dueDate']");
    if (dueDate && !dueDate.value) dueDate.value = datePlusDays(client.paymentDelayDays || 30);
  }
}

function bindPaymentTermsTemplate(prefix) {
  const select = document.querySelector(`#${prefix}PaymentTermsTemplate`);
  const form = document.querySelector(`#${prefix}Form`);
  if (!select || !form) return;
  select.addEventListener("change", () => {
    const textarea = form.querySelector("[name='terms']");
    if (!textarea) return;
    if (select.value === "custom") {
      textarea.focus();
      return;
    }
    if (select.value === "client") {
      const clientName = document.querySelector(`#${prefix}Client`)?.value || "";
      const client = clientByName(clientName);
      textarea.value = client?.paymentTerms || "Pour vos règlements, veuillez libeller les chèques à l'ordre de SCR s.a.r.l. Vous avez également la possibilité de payer par virement bancaire. Pour tout paiement effectué après la date d'échéance, une pénalité de un pour cent (1%) par mois sera appliquée sur le montant dû. Merci pour votre confiance.";
      textarea.focus();
      return;
    }
    const template = PAYMENT_TERM_TEMPLATES.find((item) => item.id === select.value);
    if (template?.text) {
      textarea.value = template.text;
      textarea.focus();
    }
  });
}

function repriceLinesFromCatalog(lines, catalog) {
  return lines.map((line) => {
    if (!line.catalogItemId) return line;
    const item = catalog.find((catalogItem) => catalogItem.id === line.catalogItemId);
    if (!item) return line;
    return {
      ...line,
      catalogReference: item.reference || line.catalogReference || "",
      pricingSource: item.pricingSource || line.pricingSource || "standard",
      standardPrice: Number(item.standardPrice ?? item.price ?? line.standardPrice ?? 0),
      clientPrice: item.clientPrice ?? line.clientPrice ?? null,
      contractRef: item.contractRef || line.contractRef || "",
      validFrom: item.validFrom || line.validFrom || "",
      validUntil: item.validUntil || line.validUntil || "",
      paymentTerms: item.paymentTerms || line.paymentTerms || "",
      description: item.description || item.name || line.description || "",
      unit: item.unit || line.unit || "unite",
      unitPrice: Number(item.price || 0),
      cost: Number(item.cost || line.cost || 0)
    };
  });
}

function financialDraftKey(kind, id) {
  return `scr-financial-draft:${state.user?.id || state.user?.email}:${kind}:${id || "new"}`;
}

function bindFinancialDraft(kind, saved) {
  const form = document.querySelector(`#${kind}Form`);
  if (!form || !state.user || (saved && !["Brouillon", "Correction demandee", "En attente validation", "En attente validation DG"].includes(saved.status))) return false;
  const key = financialDraftKey(kind, saved?.id);
  form.dataset.draftKey = key;
  const status = document.createElement("p");
  status.className = "muted";
  status.setAttribute("role", "status");
  status.textContent = "Brouillon local : les modifications restent à enregistrer sur le serveur.";
  form.prepend(status);
  let recovered = false;
  try {
    const draft = JSON.parse(localStorage.getItem(key) || "null");
    if (draft && Date.now() - draft.at < 7 * 86400000) {
      const changed = (draft.version || "") !== (saved?.updatedAt || "");
      if (confirm(changed ? "Ce document a changé sur le serveur. Restaurer votre saisie locale pour la comparer avant enregistrement ?" : "Restaurer votre brouillon local non enregistré ?")) {
        for (const [name, value] of Object.entries(draft.fields || {})) {
          if (["id", "status", "quoteNumber", "invoiceNumber"].includes(name)) continue;
          const input = form.elements.namedItem(name);
          if (!input || input.type === "file") continue;
          if (input.type === "checkbox") input.checked = value === true;
          else input.value = value;
        }
        if (kind === "quote") { quoteLines = draft.lines; renderQuoteLines(); updateQuoteVariantSelection(draft.fields.selectedVariant || '', true); }
        else { invoiceLines = draft.lines; renderInvoiceLines(); }
        recovered = true;
        status.textContent = "Brouillon local restauré. Vérifiez puis enregistrez sur le serveur.";
      }
    }
  } catch { status.textContent = "La récupération locale est indisponible. Enregistrez régulièrement sur le serveur."; }
  const persist = () => {
    if (form.dataset.draftSaved || !form.isConnected) return;
    const fields = {};
    for (const input of form.elements) {
      if (!input.name || input.type === "file" || input.type === "password") continue;
      fields[input.name] = input.type === "checkbox" ? input.checked : input.value;
    }
    try {
      localStorage.setItem(key, JSON.stringify({ at: Date.now(), version: saved?.updatedAt || "", fields, lines: kind === "quote" ? quoteLines : invoiceLines }));
      status.textContent = `Brouillon sauvegardé sur cet appareil à ${new Date().toLocaleTimeString("fr-FR")}. À enregistrer sur le serveur.`;
    } catch { status.textContent = "Sauvegarde locale impossible. Enregistrez immédiatement sur le serveur."; }
  };
  for (const event of ["input", "change", "click", "drop", "keyup"]) form.addEventListener(event, () => queueMicrotask(persist));
  return recovered;
}

function clearFinancialDraft(form) {
  form.dataset.draftSaved = "true";
  try { if (form.dataset.draftKey) localStorage.removeItem(form.dataset.draftKey); } catch {}
}

function bindQuoteBuilder() {
  const quote = state.quotes.find((item) => item.id === state.quoteEditId);
  quoteLines = quote ? quote.lines.map((line) => ({ ...line })) : [];
  state.quoteCatalog = state.catalog;
  renderQuoteLines();
  const recovered = bindFinancialDraft("quote", quote);
  updateQuoteVariantSelection(quote?.selectedVariant || '', !recovered);
  document.querySelector('#quoteSelectedVariant')?.addEventListener('change', updateQuoteTotal);
  bindPaymentTermsTemplate("quote");
  const quoteClient = document.querySelector("#quoteClient");
  if (!quote && !recovered && quoteClient?.value) applyClientCommercialDefaults("quote", quoteClient.value);
  if (quoteClient?.value) {
    fetchCatalogForClient(quoteClient.value).then((items) => {
      state.quoteCatalog = items;
      renderQuoteLines();
    });
  }
  document.querySelector("#addQuoteLine").addEventListener("click", () => {
    const item = (state.quoteCatalog.length ? state.quoteCatalog : state.catalog)[0] || {};
    quoteLines.push(lineFromCatalog(item));
    renderQuoteLines();
  });
  document.querySelector("#quoteOpportunity").addEventListener("change", (event) => {
    const opportunity = state.opportunities.find((item) => item.id === event.target.value);
    if (!opportunity) return;
    document.querySelector("#quoteClient").value = opportunity.client || "";
    document.querySelector("#quoteEmail").value = opportunity.contactEmail || "";
    // Internal opportunity notes must never populate client-facing quote notes.
    applyClientCommercialDefaults("quote", opportunity.client || "");
    fetchCatalogForClient(opportunity.client || "").then((items) => {
      state.quoteCatalog = items;
      quoteLines = repriceLinesFromCatalog(quoteLines, state.quoteCatalog);
      renderQuoteLines();
    });
  });
  quoteClient?.addEventListener("change", async (event) => {
    const clientName = event.target.value;
    applyClientCommercialDefaults("quote", clientName);
    state.quoteCatalog = await fetchCatalogForClient(clientName);
    quoteLines = repriceLinesFromCatalog(quoteLines, state.quoteCatalog);
    renderQuoteLines();
  });
  document.querySelector("#quoteForm").addEventListener("submit", saveQuote);
  document.querySelector("#quoteTaxRate").addEventListener("change", updateQuoteTotal);
  document.querySelectorAll('#quoteForm [data-global-discount]').forEach(input => input.addEventListener('input', updateQuoteTotal));
  document.querySelector("#cancelQuoteEdit")?.addEventListener("click", () => {
    startNewQuote();
  });
  document.querySelector("#newQuote")?.addEventListener("click", startNewQuote);
  bindQuoteDocumentActions();
  document.querySelectorAll("[data-edit-quote]").forEach((button) => {
    button.addEventListener("click", () => {
      state.quoteEditId = button.dataset.editQuote;
      if (state.view === "accounting") renderAccounting();
      else renderCommercial();
      document.querySelector(state.view === "accounting" ? "#accountingQuoteModule" : "#quoteModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
  document.querySelectorAll("[data-archive-quote]").forEach((button) => {
    button.addEventListener("click", () => archiveQuote(button.dataset.archiveQuote));
  });
  document.querySelectorAll("[data-delete-quote]").forEach((button) => {
    button.addEventListener("click", () => deleteQuote(button.dataset.deleteQuote));
  });
}

function quoteRevisionButton(quote) {
  return quote && !quote.archived && ["Valide", "Envoye au client", "Accepte"].includes(quote.status)
    ? `<button type="button" class="secondary" data-revise-quote="${escapeHtml(quote.id)}">Créer une version corrigée</button>` : "";
}

function bindQuoteRevisionButtons(root = document) {
  root.querySelectorAll("[data-revise-quote]").forEach(button => {
    if (button.dataset.revisionBound) return;
    button.dataset.revisionBound = "true";
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const { quote } = await api(`/api/quotes/${encodeURIComponent(button.dataset.reviseQuote)}/revision`, { method: "POST" });
        state.quotes = (await api("/api/quotes")).quotes;
        state.quoteEditId = quote.id;
        if (state.view === "accounting") renderAccounting();
        else renderCommercial();
        document.querySelector(state.view === "accounting" ? "#accountingQuoteModule" : "#quoteModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (error) { alert(error.message); button.disabled = false; }
    });
  });
}

function bindQuoteDocumentActions() {
  bindQuoteRevisionButtons();
  document.querySelectorAll("[data-print-quote]").forEach((button) => {
    button.addEventListener("click", () => window.open(`/api/quotes/${encodeURIComponent(button.dataset.printQuote)}/pdf`, "_blank", "noopener"));
  });
  document.querySelectorAll("[data-preview-quote]").forEach((button) => {
    button.addEventListener("click", () => window.open(`/api/quotes/${encodeURIComponent(button.dataset.previewQuote)}/pdf`, "_blank", "noopener"));
  });
  document.querySelectorAll("[data-pdf-quote]").forEach((button) => {
    button.addEventListener("click", () => window.open(`/api/quotes/${encodeURIComponent(button.dataset.pdfQuote)}/pdf`, "_blank", "noopener"));
  });
  document.querySelectorAll("[data-preview-current-quote]").forEach((button) => {
    button.addEventListener("click", () => window.open(`/api/quotes/${encodeURIComponent(button.dataset.previewCurrentQuote)}/pdf`, "_blank", "noopener"));
  });
  document.querySelectorAll("[data-pdf-current-quote]").forEach((button) => {
    button.addEventListener("click", () => window.open(`/api/quotes/${encodeURIComponent(button.dataset.pdfCurrentQuote)}/pdf`, "_blank", "noopener"));
  });
}

function startNewQuote() {
  if (state.view === 'commercial') { crmView.tab = 'quotes'; crmView.quoteOpen = true; }
  state.quoteEditId = state.view === "accounting" ? "new-accounting" : "";
  const url = new URL(window.location.href);
  url.searchParams.delete("editQuote");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  if (state.view === "accounting") {
    renderAccounting();
    document.querySelector("#accountingQuoteModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
  } else {
    renderCommercial();
    document.querySelector("#quoteModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function financialDiscountControls(document) {
  const discount = document?.globalDiscount || {};
  return `<div class="financial-discount-controls"><label>Remise globale HT<input data-global-discount name="globalDiscountValue" type="number" min="0" step="0.01" value="${escapeHtml(discount.value || 0)}"></label><label>Unité de remise<select data-global-discount name="globalDiscountMode"><option value="amount" ${discount.mode !== 'percent' ? 'selected' : ''}>FCFA</option><option value="percent" ${discount.mode === 'percent' ? 'selected' : ''}>%</option></select></label><label class="discount-confirm"><input type="checkbox" name="confirmDiscountStack" ${discount.confirmed ? 'checked' : ''}>Cumul avec les remises / tarifs réduits des lignes confirmé</label></div>`;
}

function financialLineDiscountHtml(line, attribute) {
  return `<span class="line-discount-input"><input ${attribute}="discountValue" aria-label="Valeur de la remise" type="number" min="0" step="0.01" value="${escapeHtml(line.discountValue ?? line.discount ?? 0)}"><select ${attribute}="discountMode" aria-label="Unité de la remise"><option value="amount" ${line.discountMode !== 'percent' ? 'selected' : ''}>FCFA</option><option value="percent" ${line.discountMode === 'percent' ? 'selected' : ''}>%</option></select></span>`;
}

function frozenFinancialForm(kind) {
  const id = document.querySelector(`#${kind}Form`)?.elements.id?.value;
  const saved = (kind === 'quote' ? state.quotes : state.invoices).find(item => item.id === id);
  return saved && !['Brouillon','Correction demandee','En attente validation','En attente validation DG'].includes(saved.status) ? saved : null;
}

function refreshFinancialLineDiscount(line, kind = 'quote') {
  const saved = frozenFinancialForm(kind)?.lines?.find(item => item.description === line.description && Number(item.quantity) === Number(line.quantity) && Number(item.unitPrice) === Number(line.unitPrice) && (item.discountMode || 'amount') === (line.discountMode || 'amount') && Number(item.discountValue ?? item.discount ?? 0) === Number(line.discountValue ?? line.discount ?? 0));
  if (saved) {
    line.discount = Number(saved.discount || 0);
    return Number(saved.total);
  }
  const base = Math.round(Number(line.quantity || 0) * Number(line.unitPrice || 0));
  const value = Number(line.discountValue ?? line.discount ?? 0);
  line.discount = Math.round(line.discountMode === 'percent' ? base * value / 100 : value);
  return Math.max(0,base - line.discount);
}

function financialTotalsHtml(kind, lines, taxRate, paid = null) {
  const form = document.querySelector(`#${kind}Form`);
  const frozen = frozenFinancialForm(kind);
  if (frozen) {
    const rows = [['Total HT net',frozen.subtotal],['TVA',frozen.tax],['Total TTC',frozen.total]];
    if (paid !== null) rows.push(['Payé',paid],['Solde',Math.max(0,frozen.total-paid)]);
    return rows.map(([label,value])=>`<span>${label} : <strong>${formatMoney(value)}</strong></span>`).join('');
  }
  const gross = lines.reduce((sum,line) => sum + Math.round(Number(line.quantity || 0)*Number(line.unitPrice || 0)),0);
  const net = lines.reduce((sum,line) => sum + refreshFinancialLineDiscount(line, kind),0);
  const value = Number(form?.elements.globalDiscountValue?.value || 0);
  const mode = form?.elements.globalDiscountMode?.value || 'amount';
  const global = Math.round(mode === 'percent' ? net*value/100 : value);
  const invalid = value < 0 || !Number.isFinite(global) || global > net || value > (mode === 'percent' ? 100 : net) || lines.some(line=>{
    const base = Math.round(Number(line.quantity)*Number(line.unitPrice));
    const input = Number(line.discountValue ?? line.discount ?? 0);
    return input < 0 || input > (line.discountMode === 'percent' ? 100 : base) || !Number.isFinite(input) || line.discount < 0 || line.discount > base || !Number.isFinite(line.discount);
  });
  const input = form?.elements.globalDiscountValue;
  if (input) input.setCustomValidity(invalid ? 'Vérifiez les remises : montant HT disponible ou 100 % maximum.' : '');
  if (invalid) return '<span class="error">Remise invalide : vérifiez les montants et pourcentages.</span>';
  const subtotal = net - global, tax = Math.round(subtotal * taxRate), total = subtotal + tax;
  const rows = [['Avant remise HT',gross],['Remises lignes',gross-net],['Remise globale',global],['Total HT net',subtotal],[`TVA ${Math.round(taxRate*100)}%`,tax],['Total TTC',total]];
  if (paid !== null) rows.push(['Payé',paid],['Solde',Math.max(0,total-paid)]);
  return rows.map(([label,value])=>`<span>${label} : <strong>${formatMoney(value)}</strong></span>`).join('');
}

function lineFromCatalog(item = {}) {
  return {
    catalogItemId: item.id || "",
    catalogReference: item.reference || "",
    pricingSource: item.pricingSource || "standard",
    standardPrice: Number(item.standardPrice ?? item.price ?? 0),
    clientPrice: item.clientPrice ?? null,
    contractRef: item.contractRef || "",
    validFrom: item.validFrom || "",
    validUntil: item.validUntil || "",
    paymentTerms: item.paymentTerms || "",
    description: item.description || item.name || "",
    unit: item.unit || "unite",
    quantity: 1,
    unitPrice: Number(item.price || 0),
    discount: 0,
    cost: Number(item.cost || 0)
  };
}

function moveFinancialLine(lines, index, direction) {
  const destination = index + direction;
  if (!Number.isInteger(index) || ![-1, 1].includes(direction) || index < 0 || index >= lines.length || destination < 0 || destination >= lines.length) return false;
  [lines[index], lines[destination]] = [lines[destination], lines[index]];
  return true;
}

function placeFinancialLine(lines, from, to) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= lines.length || to >= lines.length || from === to) return false;
  const [line] = lines.splice(from, 1);
  lines.splice(to, 0, line);
  return true;
}

function financialLineOrderControls(index) {
  return `<button type="button" class="secondary financial-line-move financial-line-grip" draggable="true" data-drag-line="${index}" title="Déplacer la ligne" aria-label="Déplacer la ligne ${index + 1}" aria-keyshortcuts="ArrowUp ArrowDown">${inlineIcon("line-grip")}</button>`;
}

function bindFinancialLineOrder(container, lines, sync, render) {
  const reposition = (from, to) => {
    sync();
    if (!placeFinancialLine(lines, from, to)) return false;
    render();
    container.querySelector(`[data-drag-line="${to}"]`)?.focus();
    return true;
  };
  let draggedIndex = null;
  const clearDrag = () => {
    draggedIndex = null;
    container.querySelectorAll(".financial-line-drop").forEach(row => row.classList.remove("financial-line-drop"));
  };
  container.querySelectorAll("[data-drag-line]").forEach((handle) => {
    handle.addEventListener("keydown", (event) => {
      if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const from = Number(handle.dataset.dragLine);
      reposition(from, from + (event.key === "ArrowUp" ? -1 : 1));
    });
    handle.addEventListener("dragstart", (event) => {
      sync();
      draggedIndex = Number(handle.dataset.dragLine);
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", String(draggedIndex));
      event.dataTransfer.setDragImage(handle.closest(".financial-line"), 20, 20);
    });
    handle.addEventListener("dragend", clearDrag);
  });
  container.querySelectorAll(".financial-line").forEach((row, index) => {
    row.addEventListener("dragover", (event) => {
      if (draggedIndex === null) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      container.querySelectorAll(".financial-line-drop").forEach(item => item.classList.remove("financial-line-drop"));
      row.classList.add("financial-line-drop");
    });
    row.addEventListener("drop", (event) => {
      if (draggedIndex === null) return;
      event.preventDefault();
      const from = draggedIndex;
      clearDrag();
      reposition(from, index);
    });
  });
}

function financialDescriptionColor(value) {
  const key = String(value || "").toLowerCase().replace(/\s/g, "");
  return ({ "#c8102e": "#C8102E", "rgb(200,16,46)": "#C8102E", "#59636e": "#59636E", "rgb(89,99,110)": "#59636E" })[key] || "#20242B";
}

function financialDescriptionToolbar() {
  return `<div class="description-toolbar" role="group" aria-label="Mise en forme de la désignation">
    <button type="button" class="secondary description-bold" data-description-bold title="Gras" aria-label="Gras">B</button>
    <button type="button" class="secondary" data-description-command="insertUnorderedList" title="Liste à puces rouges" aria-label="Liste à puces rouges">${inlineIcon("list")}</button>
    ${[["#20242B","Noir"],["#59636E","Gris"],["#C8102E","Rouge SCR"]].map(([color,label])=>`<button type="button" class="secondary description-swatch" data-description-color="${color}" title="${label}" aria-label="${label}"><span style="background:${color}"></span></button>`).join("")}
  </div>`;
}

function financialDescriptionHtml(line) {
  const runs = Array.isArray(line.descriptionRuns) && line.descriptionRuns.map(run => run.text).join("") === line.description
    ? line.descriptionRuns : [{ text: line.description || "", bold: false }];
  const render = run => {
    const text = escapeHtml(run.text).replace(/\n/g, "<br>");
    const content = run.bold ? `<b>${text}</b>` : text;
    return run.color ? `<span style="color:${financialDescriptionColor(run.color)}">${content}</span>` : content;
  };
  if (!/(^|\n)• /.test(line.description || "")) return runs.map(render).join("");
  const paragraphs = [[]];
  for (const run of runs) run.text.split("\n").forEach((text, index) => {
    if (index) paragraphs.push([]);
    if (text) paragraphs[paragraphs.length - 1].push({ ...run, text });
  });
  let html = "", inList = false;
  for (const paragraph of paragraphs) {
    const bullet = paragraph.map(run => run.text).join("").startsWith("• ");
    if (bullet && !inList) html += "<ul>";
    if (!bullet && inList) html += "</ul>";
    inList = bullet;
    let skip = bullet ? 2 : 0;
    const content = paragraph.map(run => {
      const text = run.text.slice(skip);
      skip = Math.max(0, skip - run.text.length);
      return render({ ...run, text });
    }).join("") || "<br>";
    html += bullet ? `<li>${content}</li>` : `<div>${content}</div>`;
  }
  return html + (inList ? "</ul>" : "");
}

function readFinancialDescription(editor) {
  const runs = [];
  const add = (text, bold = false, color = "#20242B") => {
    if (!text) return;
    const last = runs[runs.length - 1];
    if (last && last.bold === bold && last.color === color) last.text += text;
    else runs.push({ text, bold, color });
  };
  const endsInNewline = () => runs.length && runs[runs.length - 1].text.endsWith("\n");
  const walk = (node, bold = false, color = "#20242B") => {
    if (node.nodeType === 3) return add(node.textContent.replace(/\u00a0/g, " "), bold, color);
    if (node.nodeType !== 1) return;
    if (["SCRIPT", "STYLE"].includes(node.tagName)) return;
    if (node.tagName === "BR") return add("\n", bold, color);
    const block = ["DIV", "P", "LI"].includes(node.tagName);
    if (block && runs.length && !endsInNewline()) add("\n");
    if (node.tagName === "LI") add("• ", false, "#C8102E");
    const weight = node.style.fontWeight;
    const strong = ["B", "STRONG"].includes(node.tagName) || weight === "bold" || Number(weight) >= 600;
    const ownColor = node.style.color || node.getAttribute("color");
    Array.from(node.childNodes).forEach(child => walk(child, bold || strong, ownColor ? financialDescriptionColor(ownColor) : color));
    if (block && !endsInNewline()) add("\n");
  };
  Array.from(editor.childNodes).forEach(node => walk(node));
  while (runs.length && !runs[0].text.trimStart()) runs.shift();
  while (runs.length && !runs[runs.length - 1].text.trimEnd()) runs.pop();
  if (runs.length) {
    runs[0].text = runs[0].text.trimStart();
    runs[runs.length - 1].text = runs[runs.length - 1].text.trimEnd();
  }
  return { description: runs.map(run => run.text).join(""), descriptionRuns: runs };
}

function toggleDescriptionBullets(editor, range) {
  const original = readFinancialDescription(editor);
  const clone = editor.cloneNode(true);
  const mapped = node => {
    const indexes = [];
    while (node !== editor) {
      indexes.unshift(Array.prototype.indexOf.call(node.parentNode.childNodes, node));
      node = node.parentNode;
    }
    return indexes.reduce((parent, index) => parent.childNodes[index], clone);
  };
  const copy = document.createRange();
  copy.setStart(mapped(range.startContainer), range.startOffset);
  copy.setEnd(mapped(range.endContainer), range.endOffset);
  const end = copy.cloneRange(); end.collapse(false); end.insertNode(document.createTextNode("\uE001"));
  copy.collapse(true); copy.insertNode(document.createTextNode("\uE000"));
  const marked = readFinancialDescription(clone).description;
  const startOffset = marked.indexOf("\uE000");
  const endOffset = marked.indexOf("\uE001") - 1;
  if (marked.replace(/[\uE000\uE001]/g, "").trim() !== original.description) return;
  const first = original.description.slice(0, Math.max(0, startOffset)).split("\n").length - 1;
  const last = original.description.slice(0, Math.max(startOffset, endOffset - 1)).split("\n").length - 1;
  const paragraphs = [[]];
  for (const run of original.descriptionRuns) for (const char of run.text) {
    if (char === "\n") paragraphs.push([]);
    else paragraphs[paragraphs.length - 1].push({ ...run, text: char });
  }
  const text = paragraph => paragraph.map(run => run.text).join("");
  const selected = paragraphs.slice(first, last + 1).filter(p => text(p).trim());
  const remove = selected.length && selected.every(p => text(p).startsWith("• "));
  const runs = [];
  paragraphs.forEach((paragraph, index) => {
    if (index) runs.push({ text: "\n", bold: false, color: "#20242B" });
    if (index >= first && index <= last && text(paragraph).trim()) {
      if (remove) paragraph = paragraph.slice(2);
      else if (!text(paragraph).startsWith("• ")) runs.push({ text: "• ", bold: false, color: "#C8102E" });
    }
    runs.push(...paragraph);
  });
  editor.innerHTML = financialDescriptionHtml({ description: runs.map(run => run.text).join(""), descriptionRuns: runs });
}

function bindFinancialDescriptionEditors(container, sync) {
  container.querySelectorAll("[data-description-editor]").forEach(editor => {
    let savedRange = null;
    const rememberSelection = () => {
      const selection = window.getSelection();
      if (!selection?.rangeCount) return;
      const range = selection.getRangeAt(0);
      if (editor.contains(range.startContainer) && editor.contains(range.endContainer)) {
        savedRange = range.cloneRange();
      }
    };
    ["keyup", "mouseup", "pointerup", "touchend", "beforeinput", "blur"].forEach(event => editor.addEventListener(event, rememberSelection));
    editor.addEventListener("input", sync);
    editor.addEventListener("paste", event => {
      event.preventDefault();
      document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
      sync();
    });
    editor.addEventListener("drop", event => event.preventDefault());
    editor.parentElement.querySelectorAll(".description-toolbar button").forEach(button => {
    button.addEventListener("pointerdown", event => {
      rememberSelection();
      event.preventDefault();
    });
    button.addEventListener("mousedown", event => {
      rememberSelection();
      event.preventDefault();
    });
    button.addEventListener("click", () => {
      rememberSelection();
      if (!savedRange || !editor.contains(savedRange.startContainer) || !editor.contains(savedRange.endContainer)) {
        editor.focus();
        return;
      }
      const before = readFinancialDescription(editor).description;
      const previousHtml = editor.innerHTML;
      editor.focus();
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(savedRange);
      const command = button.dataset.descriptionColor ? "foreColor" : button.dataset.descriptionCommand || "bold";
      if (command === "insertUnorderedList") {
        toggleDescriptionBullets(editor, savedRange);
        const restored = document.createRange(); restored.selectNodeContents(editor);
        selection.removeAllRanges(); selection.addRange(restored);
      } else {
        document.execCommand(command, false, button.dataset.descriptionColor || null);
      }
      // Formatting must never replace or remove designation text.
      const after = readFinancialDescription(editor).description;
      const unbulleted = text => text.replace(/^• /gm, "");
      if (command === "insertUnorderedList" ? unbulleted(after) !== unbulleted(before) : after !== before) {
        editor.innerHTML = previousHtml;
        savedRange = null;
      } else {
        rememberSelection();
      }
      sync();
    });
    });
  });
}

function renderQuoteLines() {
  const container = document.querySelector("#quoteLines");
  if (!container) return;
  container.innerHTML = quoteLines.length ? `
    <div class="financial-line-table">
      <div class="financial-line-head">
        <span>#</span>
        <span>Article</span>
        <span>Description</span>
        <span>Unité</span>
        <span>Qté</span>
        <span>Prix HT</span>
        <span>Remise</span>
        <span>Total HT</span>
        <span></span>
      </div>
      ${quoteLines.map((line, index) => `
        <div class="financial-line quote-line" data-line-index="${index}">
          <span class="quote-line-index">${index + 1}</span>
          <label>
            <span>Article</span>
            <select data-line-field="catalogItemId">
              <option value="">Ligne libre</option>
              ${(state.quoteCatalog.length ? state.quoteCatalog : state.catalog).map((item) => `<option value="${escapeHtml(item.id)}" ${line.catalogItemId === item.id ? "selected" : ""}>${escapeHtml(item.name)}${item.pricingSource === "client" ? " · tarif client" : item.pricingSource === "remise_client" ? " · remise client" : ""}</option>`).join("")}
            </select>
          </label>
          <div class="financial-line-description">
            <span>Description</span>
            <label>Variante<input data-line-field="variant" value="${escapeHtml(line.variant || '')}" list="quoteVariantNames" maxlength="100" placeholder="Commun / sans variante"></label>
            ${financialDescriptionToolbar()}
            <div class="financial-description-editor" contenteditable="true" role="textbox" aria-label="Désignation ligne ${index + 1}" aria-multiline="true" data-description-editor>${financialDescriptionHtml(line)}</div>
          </div>
          <label>
            <span>Unité</span>
            <input data-line-field="unit" value="${escapeHtml(line.unit)}" placeholder="Unite">
          </label>
          <label>
            <span>Qté</span>
            <input data-line-field="quantity" type="number" min="0" step="0.01" value="${escapeHtml(line.quantity)}">
          </label>
          <label>
            <span>Prix HT</span>
            <input data-line-field="unitPrice" type="number" min="0" step="0.01" value="${escapeHtml(line.unitPrice)}">
          </label>
          <label>
            <span>Remise</span>
            ${financialLineDiscountHtml(line, 'data-line-field')}
          </label>
          <strong class="financial-line-total">${formatMoney(refreshFinancialLineDiscount(line))}</strong>
          <div class="financial-line-actions">
            ${financialLineOrderControls(index, quoteLines.length)}
            <button type="button" class="ghost-action danger" data-remove-line="${index}">Retirer</button>
          </div>
        </div>
      `).join("")}
    </div>
  ` : `<div class="financial-empty"><strong>Aucune ligne pour le moment</strong><span>Ajoutez une prestation depuis le catalogue client ou saisissez une ligne libre.</span></div>`;
  const variantNames = SCRQuoteVariants.names(quoteLines);
  container.insertAdjacentHTML('beforeend', `<datalist id="quoteVariantNames">${variantNames.map(name => `<option value="${escapeHtml(name)}"></option>`).join('')}</datalist>`);
  updateQuoteVariantSelection();
  container.querySelectorAll("[data-line-field]").forEach((input) => {
    input.addEventListener("input", syncQuoteLines);
    input.addEventListener("change", syncQuoteLines);
  });
  container.querySelectorAll("[data-remove-line]").forEach((button) => {
    button.addEventListener("click", () => {
      quoteLines.splice(Number(button.dataset.removeLine), 1);
      renderQuoteLines();
      updateQuoteTotal();
    });
  });
  bindFinancialLineOrder(container, quoteLines, syncQuoteLines, renderQuoteLines);
  bindFinancialDescriptionEditors(container, syncQuoteLines);
  updateQuoteTotal();
}

function syncQuoteLines(event) {
  document.querySelectorAll("#quoteLines [data-line-index]").forEach((row) => {
    const index = Number(row.dataset.lineIndex);
    row.querySelectorAll("[data-line-field]").forEach((input) => {
      quoteLines[index][input.dataset.lineField] = ["quantity", "unitPrice", "discountValue"].includes(input.dataset.lineField) ? Number(input.value || 0) : input.value;
    });
    Object.assign(quoteLines[index], readFinancialDescription(row.querySelector("[data-description-editor]")));
    row.querySelector('.financial-line-total').textContent = formatMoney(refreshFinancialLineDiscount(quoteLines[index]));
    const selected = (state.quoteCatalog.length ? state.quoteCatalog : state.catalog).find((item) => item.id === quoteLines[index].catalogItemId);
    if (event?.target === row.querySelector("[data-line-field='catalogItemId']") && selected) {
      quoteLines[index] = {...lineFromCatalog(selected), variant: quoteLines[index].variant || ''};
      renderQuoteLines();
    }
  });
  updateQuoteVariantSelection();
  updateQuoteTotal();
}

function updateQuoteVariantSelection(value, force = false) {
  const select = document.querySelector('#quoteSelectedVariant');
  if (!select) return;
  const chosen = force ? value : select.value || select.dataset.savedValue || '';
  const names = SCRQuoteVariants.names(quoteLines);
  select.innerHTML = '<option value="">Choix du client en attente</option>' + names.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
  select.value = names.includes(chosen) ? chosen : '';
  select.dataset.savedValue = '';
  select.closest('label').hidden = !names.length;
  renderQuoteVariantConditions();
}

function renderQuoteVariantConditions() {
  const form = document.querySelector('#quoteForm');
  const container = document.querySelector('#quoteVariantConditions');
  if (!container || !form?.elements.variantConditions) return;
  let saved;
  try { saved = JSON.parse(form.elements.variantConditions.value || '[]'); } catch { saved = []; }
  const fields = [['terms','Conditions de paiement'],['executionDelay',"Délai d’exécution"],['validUntil','Validité de cette variante'],['notes','Observations / exclusions']];
  const conditions = SCRQuoteVariants.names(quoteLines).map(name => {
    const item = saved.find(row => row.name === name);
    return item || {name, ...Object.fromEntries(fields.map(([key]) => [key, form.elements[key]?.value || '']))};
  });
  // Keep removed names in the draft so temporarily renaming a variant does not erase its terms.
  container.innerHTML = conditions.map((item,index) => `<fieldset><legend>${escapeHtml(item.name)} — Conditions spécifiques</legend><div class="form-grid compact">${fields.map(([key,label]) => `<label>${label}${key === 'validUntil' ? `<input type="date" data-condition="${key}" data-variant-index="${index}" value="${escapeHtml(item[key] ?? form.elements[key]?.value ?? '')}">` : `<textarea data-condition="${key}" data-variant-index="${index}">${escapeHtml(item[key] ?? form.elements[key]?.value ?? '')}</textarea>`}</label>`).join('')}</div></fieldset>`).join('');
  container.querySelectorAll('[data-condition]').forEach(input => input.addEventListener('input', () => {
    conditions[Number(input.dataset.variantIndex)][input.dataset.condition] = input.value;
    for (const item of conditions) if (!saved.some(row => row.name === item.name)) saved.push(item);
    form.elements.variantConditions.value = JSON.stringify(saved);
  }));
}

function updateQuoteTotal() {
  const taxRate = Number(document.querySelector("#quoteTaxRate")?.value ?? DEFAULT_TAX_RATE);
  const node = document.querySelector("#quoteTotals");
  if (!node) return;
  if (SCRQuoteVariants.names(quoteLines).length) {
    const form = document.querySelector('#quoteForm');
    try {
      const calculatedLines = quoteLines.map(line => ({...line, total:refreshFinancialLineDiscount(line)}));
      const variants = SCRQuoteVariants.summarize({lines:calculatedLines, taxRate, globalDiscount:{mode:form.elements.globalDiscountMode.value,value:Number(form.elements.globalDiscountValue.value)}});
      form.elements.globalDiscountValue.setCustomValidity('');
      node.innerHTML = '<strong>Variantes alternatives, non cumulatives</strong>' + variants.map(v => `<div><strong>${escapeHtml(v.name)}</strong><p>HT : ${formatMoney(v.subtotal)} · TVA : ${formatMoney(v.tax)}<br>TTC : <strong>${formatMoney(v.total)}</strong></p></div>`).join('');
    } catch(error) { node.textContent=error.message; form.elements.globalDiscountValue.setCustomValidity(error.message); }
  } else node.innerHTML = financialTotalsHtml('quote',quoteLines,taxRate);
}

async function saveQuote(event) {
  const draftForm = event.currentTarget;
  event.preventDefault();
  syncQuoteLines();
  const message = document.querySelector("#quoteMessage");
  const payload = Object.fromEntries(new FormData(event.currentTarget));
  payload.variantConditions = JSON.parse(draftForm.elements.variantConditions.value || '[]');
  payload.status = event.submitter?.dataset.quoteStatus || payload.status || "Brouillon";
  if (!String(payload.preparedByName || "").trim()) payload.preparedByName = currentFinancialUserName();
  if (!String(payload.preparedByFunction || "").trim()) payload.preparedByFunction = currentFinancialUserFunction();
  if (["Valide", "Envoye au client", "Accepte"].includes(payload.status) && !String(payload.approvedByName || "").trim()) {
    payload.approvedByName = currentFinancialUserName();
    payload.approvedByFunction = currentFinancialUserFunction();
  }
  payload.lines = quoteLines;
  payload.confirmDiscountStack = event.currentTarget.elements.confirmDiscountStack.checked;
  const id = payload.id;
  try {
    const { quote } = await api(id ? `/api/quotes/${encodeURIComponent(id)}` : "/api/quotes", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    clearFinancialDraft(draftForm);
    state.quotes = (await api("/api/quotes")).quotes;
    state.quoteEditId = quote.id;
    if (state.view === "accounting") renderAccounting();
    else renderCommercial();
    showToast(`Devis ${quote.quoteNumber} enregistré. Utilisez Aperçu PDF ou Télécharger PDF quand il est prêt.`, "ok");
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

async function archiveQuote(id) {
  const quote = state.quotes.find((item) => item.id === id);
  if (!quote) return;
  await api(`/api/quotes/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ ...quote, status: "Annule", archived: true })
  });
  state.quotes = (await api("/api/quotes")).quotes;
  renderCommercial();
}

async function deleteQuote(id) {
  if (!confirm("Supprimer definitivement ce devis ?")) return;
  await api(`/api/quotes/${encodeURIComponent(id)}`, { method: "DELETE" });
  state.quotes = (await api("/api/quotes")).quotes;
  renderCommercial();
}

let invoiceLines = [];

function invoiceBuilderHtml() {
  const invoice = state.invoices.find((item) => item.id === state.invoiceEditId);
  const defaultDueDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10);
  const canEditInvoiceNumber = roleCanManageDirectionScope();
  const canValidateInvoice = roleCanManageDirectionScope();
  const currentStatus = INVOICE_STATUSES.includes(invoice?.status) ? invoice.status : "Brouillon";
  const invoiceNumberValue = invoice?.invoiceNumber || "";
  return `
    <form class="quote-builder financial-builder" id="invoiceForm">
      <input type="hidden" name="id" value="${escapeHtml(invoice?.id || "")}">
      <input type="hidden" name="status" id="invoiceStatus" value="${escapeHtml(currentStatus)}">
      <div class="financial-builder-head">
        <div>
          <span class="section-kicker">${invoice ? "Modification" : "Création"}</span>
          <h3>${invoice ? `Facture ${escapeHtml(invoice.invoiceNumber)}` : "Nouvelle facture"}</h3>
          <p>Générez une facture depuis un devis accepté ou créez une facture libre sans ressaisie inutile.</p>
        </div>
        <div class="row-actions">
          ${invoice ? `<button type="button" class="secondary" data-preview-invoice="${escapeHtml(invoice.id)}">Aperçu PDF</button><button type="button" class="secondary" data-pdf-invoice="${escapeHtml(invoice.id)}">Télécharger PDF</button><button type="button" class="secondary" id="cancelInvoiceEdit">Nouvelle facture</button>` : ""}
        </div>
      </div>

      <div class="financial-stepbar">
        <span class="done">1 Source</span>
        <span class="done">2 Client</span>
        <span class="active">3 Articles</span>
        <span>4 Paiement</span>
      </div>

      <div class="financial-builder-grid">
        <section class="financial-main stack">
          <div class="financial-card">
            <div class="financial-card-head">
              <div>
                <strong>Source et client</strong>
                <span>Les informations peuvent provenir du devis source ou être saisies directement.</span>
              </div>
            </div>
            <div class="form-grid compact">
              <label>N° facture
                <input name="invoiceNumber" value="${escapeHtml(invoiceNumberValue)}" placeholder="Automatique : 26FA00059" ${canEditInvoiceNumber ? "" : "disabled"}>
                <small class="muted">${canEditInvoiceNumber ? "Laisser vide pour numéro automatique." : "Réservé à Direction/Admin."}</small>
              </label>
              <label>Devis source
                <select name="quoteId" id="invoiceQuote">
                  <option value="">Aucun</option>
                  ${state.quotes.map((quote) => `<option value="${escapeHtml(quote.id)}" ${invoice?.quoteId === quote.id ? "selected" : ""}>${escapeHtml(quote.quoteNumber)} - ${escapeHtml(quote.client)}</option>`).join("")}
                </select>
              </label>
              <label>Bon de commande source
                <select name="purchaseOrderId" id="invoicePurchaseOrder">
                  <option value="">Aucun</option>
                  ${state.purchaseOrders.map((order) => `<option value="${escapeHtml(order.id)}" ${invoice?.purchaseOrderId === order.id ? "selected" : ""}>${escapeHtml(order.clientOrderNumber)} - ${escapeHtml(order.client)}</option>`).join("")}
                </select>
              </label>
              <label>Opportunité
                <select name="opportunityId" id="invoiceOpportunity">
                  <option value="">Aucune</option>
                  ${state.opportunities.map((item) => `<option value="${escapeHtml(item.id)}" ${invoice?.opportunityId === item.id ? "selected" : ""}>${escapeHtml(item.client)} - ${escapeHtml(item.status)}</option>`).join("")}
                </select>
              </label>
              <label>Client
                <select name="client" id="invoiceClient" required>
                  ${clientOptionsHtml(invoice?.client || "")}
                </select>
              </label>
              <label>Email
                <input name="contactEmail" id="invoiceEmail" type="email" value="${escapeHtml(invoice?.contactEmail || "")}">
              </label>
              <label>Site / Projet
                <input name="siteAddress" id="invoiceSite" value="${escapeHtml(invoice?.siteAddress || "")}">
              </label>
              <label>Description affichée sur la facture
                <input name="subject" required value="${escapeHtml(invoice?.subject || "Facture securite incendie")}">
              </label>
              <label>Référence facture / bon de commande client
                <input name="clientReference" value="${escapeHtml(invoice?.clientReference || "")}" placeholder="Ex : BC, BL, contrat, référence client">
              </label>
            </div>
          </div>

          <div class="financial-card">
            <div class="financial-card-head">
              <div>
                <strong>Articles facturés</strong>
                <span>Les montants sont figés dans la facture une fois validée.</span>
              </div>
              <button type="button" id="addInvoiceLine">Ajouter une ligne</button>
            </div>
            <div class="quote-lines" id="invoiceLines"></div>
            ${financialDiscountControls(invoice)}
          </div>

          <div class="financial-card">
            <div class="financial-card-head">
              <div>
                <strong>Échéance, dépôt et conditions</strong>
                <span>Suivez aussi la décharge client et le montant déjà payé.</span>
              </div>
            </div>
            <div class="form-grid compact">
              <label>Date facture
                <input name="issueDate" type="date" value="${escapeHtml(invoice?.issueDate || new Date().toISOString().slice(0, 10))}">
              </label>
              <label>Date d'échéance
                <input name="dueDate" type="date" value="${escapeHtml(invoice?.dueDate || defaultDueDate)}">
              </label>
              <label>Date dépôt client
                <input name="depositDate" type="date" value="${escapeHtml(invoice?.depositDate || "")}">
              </label>
              <label>Date décharge / réception
                <input name="receivedDate" type="date" value="${escapeHtml(invoice?.receivedDate || "")}">
              </label>
              <label>Statut
                <input value="${escapeHtml(invoiceStatusLabel(currentStatus))}" disabled>
                <small class="muted">Le statut est piloté par les actions de validation.</small>
              </label>
              <label>TVA
                <select name="taxRate" id="invoiceTaxRate">
                  <option value="0.18" ${Number(invoice?.taxRate ?? DEFAULT_TAX_RATE) === DEFAULT_TAX_RATE ? "selected" : ""}>TVA 18%</option>
                  <option value="0" ${Number(invoice?.taxRate) === 0 ? "selected" : ""}>Exonéré / sans TVA</option>
                </select>
              </label>
              <label>Modèle PDF
                <select name="pdfTemplate" id="invoicePdfTemplate">
                  ${financialPdfTemplateOptionsHtml(invoice?.pdfTemplate || "standard")}
                </select>
              </label>
              <label>Montant payé
                <input name="paidAmount" id="invoicePaid" type="number" min="0" step="0.01" value="${escapeHtml(invoice?.paidAmount || 0)}">
              </label>
            </div>
            <label class="financial-wide-field">Note visible au client
              <textarea name="notes">${escapeHtml(invoice?.notes || "")}</textarea>
            </label>
            <label class="financial-wide-field">Modèle de conditions de paiement
              <select id="invoicePaymentTermsTemplate">
                ${paymentTermsTemplateOptionsHtml()}
              </select>
              <small class="muted">Le modèle remplit le texte ci-dessous, que vous pouvez modifier librement.</small>
            </label>
            <label class="financial-wide-field">Conditions de paiement affichées
              <textarea name="terms">${escapeHtml(invoice?.terms || "Pour vos règlements, veuillez libeller les chèques à l'ordre de SCR s.a.r.l. Vous avez également la possibilité de payer par virement bancaire. Pour tout paiement effectué après la date d'échéance, une pénalité de un pour cent (1%) par mois sera appliquée sur le montant dû. Merci pour votre confiance.")}</textarea>
            </label>
          </div>

          <div class="financial-card financial-internal-card">
            <div class="financial-card-head">
              <div>
                <strong>Préparation et validation interne</strong>
                <span>Ces informations restent dans SCR Gestion et ne sont pas affichées sur la facture client.</span>
              </div>
            </div>
            <div class="form-grid compact">
              <label>Préparé par
                <input name="preparedByName" value="${escapeHtml(invoice?.preparedByName || currentFinancialUserName())}" placeholder="Nom de la personne">
              </label>
              <label>Fonction
                <input name="preparedByFunction" value="${escapeHtml(invoice?.preparedByFunction || currentFinancialUserFunction())}" placeholder="Fonction">
              </label>
              <label>Approuvé par
                <input name="approvedByName" value="${escapeHtml(invoice?.approvedByName || "")}" placeholder="Nom de l'approbateur">
              </label>
              <label>Fonction approbateur
                <input name="approvedByFunction" value="${escapeHtml(invoice?.approvedByFunction || "")}" placeholder="Direction, comptabilité, responsable...">
              </label>
            </div>
          </div>
        </section>

        <aside class="financial-summary">
          <div class="financial-summary-card">
            <span class="section-kicker">Synthèse</span>
            <h4>${escapeHtml(invoiceStatusLabel(currentStatus))}</h4>
            <div class="quote-totals" id="invoiceTotals"></div>
          </div>
          <div class="financial-summary-actions">
            <button type="submit" data-invoice-status="Brouillon">Enregistrer le brouillon</button>
            <button type="submit" class="secondary" data-invoice-status="En attente validation">Soumettre à validation</button>
            ${canValidateInvoice ? `<button type="submit" class="secondary" data-invoice-status="Validee">Valider la facture</button><button type="submit" class="secondary" data-invoice-status="Correction demandee">Demander correction</button><button type="submit" class="secondary" data-invoice-status="Annulee">Annuler</button>` : ""}
            ${!canValidateInvoice && roleCanValidateInvoicesAsOffice() && (!invoice || ["Brouillon", "En attente validation", "Correction demandee"].includes(invoice.status)) ? `<button type="submit" class="secondary" data-invoice-status="Validee" title="Jusqu'à 1 000 000 FCFA TTC ; au-delà, soumettre à la Direction">Valider (≤ 1 M FCFA)</button>${invoice ? `<button type="submit" class="secondary" data-invoice-status="Correction demandee">Demander correction</button>` : ""}` : ""}
          </div>
          ${invoice ? financialHistoryHtml("Historique facture", invoice.history) : ""}
        </aside>
      </div>
      <p id="invoiceMessage"></p>
    </form>
  `;
}

function bindInvoiceBuilder() {
  const invoice = state.invoices.find((item) => item.id === state.invoiceEditId);
  invoiceLines = invoice ? invoice.lines.map((line) => ({ ...line })) : [];
  state.invoiceCatalog = state.catalog;
  if (!invoice && state.invoiceEditId === "new-accounting" && !invoiceLines.length) {
    invoiceLines.push({ catalogItemId: "", description: "", unit: "unite", quantity: 1, unitPrice: 0, discount: 0, cost: 0 });
  }
  renderInvoiceLines();
  const recovered = bindFinancialDraft("invoice", invoice);
  bindPaymentTermsTemplate("invoice");
  const invoiceClient = document.querySelector("#invoiceClient");
  if (invoiceClient?.value) {
    fetchCatalogForClient(invoiceClient.value).then((items) => {
      state.invoiceCatalog = items;
      renderInvoiceLines();
      if (!invoice && !recovered) applyClientCommercialDefaults("invoice", invoiceClient.value);
    });
  }
  document.querySelector("#addInvoiceLine").addEventListener("click", () => {
    invoiceLines.push(lineFromCatalog((state.invoiceCatalog.length ? state.invoiceCatalog : state.catalog)[0] || {}));
    renderInvoiceLines();
  });
  document.querySelector("#invoiceQuote").addEventListener("change", (event) => fillInvoiceFromQuote(event.target.value));
  document.querySelector("#invoicePurchaseOrder")?.addEventListener("change", (event) => fillInvoiceFromPurchaseOrder(event.target.value));
  invoiceClient?.addEventListener("change", async (event) => {
    const clientName = event.target.value;
    applyClientCommercialDefaults("invoice", clientName);
    state.invoiceCatalog = await fetchCatalogForClient(clientName);
    invoiceLines = repriceLinesFromCatalog(invoiceLines, state.invoiceCatalog);
    renderInvoiceLines();
  });
  document.querySelector("#invoiceTaxRate").addEventListener("change", updateInvoiceTotal);
  document.querySelectorAll('#invoiceForm [data-global-discount]').forEach(input => input.addEventListener('input', updateInvoiceTotal));
  document.querySelector("#invoicePaid").addEventListener("input", updateInvoiceTotal);
  document.querySelector("#invoiceForm").addEventListener("submit", saveInvoice);
  document.querySelector("#cancelInvoiceEdit")?.addEventListener("click", () => {
    state.invoiceEditId = "new-accounting";
    renderAccounting();
  });
}

function bindPurchaseOrderBuilder() {
  document.querySelector("#purchaseOrderQuote")?.addEventListener("change", (event) => fillPurchaseOrderFromQuote(event.target.value));
  document.querySelector("#purchaseOrderForm")?.addEventListener("submit", savePurchaseOrder);
  document.querySelector("#cancelPurchaseOrderEdit")?.addEventListener("click", () => {
    state.purchaseOrderEditId = "";
    renderAccounting();
  });
}

function fillPurchaseOrderFromQuote(id) {
  const quote = state.quotes.find((item) => item.id === id);
  if (!quote) return;
  document.querySelector("#purchaseOrderClient").value = quote.client || "";
  document.querySelector("#purchaseOrderEmail").value = quote.contactEmail || "";
  document.querySelector("#purchaseOrderSite").value = quote.siteAddress || "";
  document.querySelector("#purchaseOrderSubject").value = quote.subject || "";
  document.querySelector("#purchaseOrderAmount").value = Number(quote.total || 0);
}

function fillInvoiceFromPurchaseOrder(id) {
  const order = state.purchaseOrders.find((item) => item.id === id);
  if (!order) return;
  document.querySelector("#invoiceClient").value = order.client || "";
  document.querySelector("#invoiceEmail").value = order.contactEmail || "";
  document.querySelector("#invoiceSite").value = order.siteAddress || "";
  document.querySelector("#invoiceForm [name='subject']").value = order.subject || "Facture securite incendie";
  document.querySelector("#invoiceForm [name='clientReference']").value = order.clientOrderNumber || "";
  if (order.quoteId) {
    document.querySelector("#invoiceQuote").value = order.quoteId;
    const quote = state.quotes.find((item) => item.id === order.quoteId);
    if (quote?.lines?.length) {
      try { invoiceLines = SCRQuoteVariants.selectedLines(quote).map(line => ({...line})); }
      catch(error) { alert(error.message); return; }
      document.querySelector('#invoiceForm [name=globalDiscountMode]').value = quote.globalDiscount?.mode || 'amount';
      document.querySelector('#invoiceForm [name=globalDiscountValue]').value = quote.globalDiscount?.value || 0;
      document.querySelector('#invoiceForm [name=confirmDiscountStack]').checked = Boolean(quote.globalDiscount?.confirmed);
    }
  } else if (!invoiceLines.length && Number(order.amount || 0) > 0) {
    invoiceLines = [{
      catalogItemId: "",
      description: order.subject || `Bon de commande ${order.clientOrderNumber}`,
      unit: "forfait",
      quantity: 1,
      unitPrice: Math.round((Number(order.amount || 0) / (1 + DEFAULT_TAX_RATE)) * 100) / 100,
      discount: 0,
      cost: 0
    }];
  }
  applyClientCommercialDefaults("invoice", order.client || "");
  if (order.quoteId) applyInvoiceVariantConditions(state.quotes.find(item => item.id === order.quoteId));
  renderInvoiceLines();
}

function applyInvoiceVariantConditions(quote) {
  if (!quote?.selectedVariant) return;
  const conditions = SCRQuoteVariants.conditions(quote);
  const form = document.querySelector('#invoiceForm');
  form.elements.terms.value = conditions.terms;
  form.elements.notes.value = [conditions.notes, conditions.executionDelay ? `Délai d'exécution : ${conditions.executionDelay}` : ''].filter(Boolean).join('\n');
}

function fillInvoiceFromQuote(id) {
  const quote = state.quotes.find((item) => item.id === id);
  if (!quote) return;
  document.querySelector("#invoiceClient").value = quote.client || "";
  document.querySelector("#invoiceEmail").value = quote.contactEmail || "";
  document.querySelector("#invoiceSite").value = quote.siteAddress || "";
  document.querySelector("#invoiceQuote").value = quote.id || "";
  document.querySelector("#invoiceForm [name='subject']").value = quote.subject || "Facture securite incendie";
  document.querySelector("#invoiceForm [name='clientReference']").value = quote.clientReference || "";
  document.querySelector("#invoiceOpportunity").value = quote.opportunityId || "";
  document.querySelector("#invoiceTaxRate").value = String(quote.taxRate === 0 ? 0 : DEFAULT_TAX_RATE);
  document.querySelector('#invoiceForm [name=globalDiscountMode]').value = quote.globalDiscount?.mode || 'amount';
  document.querySelector('#invoiceForm [name=globalDiscountValue]').value = quote.globalDiscount?.value || 0;
  document.querySelector('#invoiceForm [name=confirmDiscountStack]').checked = Boolean(quote.globalDiscount?.confirmed);
  const preparedByName = document.querySelector("#invoiceForm [name='preparedByName']");
  const preparedByFunction = document.querySelector("#invoiceForm [name='preparedByFunction']");
  const approvedByName = document.querySelector("#invoiceForm [name='approvedByName']");
  const approvedByFunction = document.querySelector("#invoiceForm [name='approvedByFunction']");
  if (preparedByName) preparedByName.value = quote.preparedByName || currentFinancialUserName();
  if (preparedByFunction) preparedByFunction.value = quote.preparedByFunction || currentFinancialUserFunction();
  if (approvedByName) approvedByName.value = quote.approvedByName || "";
  if (approvedByFunction) approvedByFunction.value = quote.approvedByFunction || "";
  const templateSelect = document.querySelector("#invoicePdfTemplate");
  if (templateSelect) templateSelect.value = quote.pdfTemplate || "standard";
  try { invoiceLines = SCRQuoteVariants.selectedLines(quote).map(line => ({...line})); }
  catch(error) { alert(error.message); return; }
  applyClientCommercialDefaults("invoice", quote.client || "");
  applyInvoiceVariantConditions(quote);
  renderInvoiceLines();
}

function renderInvoiceLines() {
  const container = document.querySelector("#invoiceLines");
  if (!container) return;
  container.innerHTML = invoiceLines.length ? `
    <div class="financial-line-table">
      <div class="financial-line-head">
        <span>#</span>
        <span>Article</span>
        <span>Description</span>
        <span>Unité</span>
        <span>Qté</span>
        <span>Prix HT</span>
        <span>Remise</span>
        <span>Total HT</span>
        <span></span>
      </div>
      ${invoiceLines.map((line, index) => `
        <div class="financial-line quote-line" data-invoice-line-index="${index}">
          <span class="quote-line-index">${index + 1}</span>
          <label>
            <span>Article</span>
            <select data-invoice-line-field="catalogItemId">
              <option value="">Ligne libre</option>
              ${(state.invoiceCatalog.length ? state.invoiceCatalog : state.catalog).map((item) => `<option value="${escapeHtml(item.id)}" ${line.catalogItemId === item.id ? "selected" : ""}>${escapeHtml(item.name)}${item.pricingSource === "client" ? " · tarif client" : item.pricingSource === "remise_client" ? " · remise client" : ""}</option>`).join("")}
            </select>
          </label>
          <div class="financial-line-description">
            <span>Description</span>
            ${financialDescriptionToolbar()}
            <div class="financial-description-editor" contenteditable="true" role="textbox" aria-label="Désignation ligne ${index + 1}" aria-multiline="true" data-description-editor>${financialDescriptionHtml(line)}</div>
          </div>
          <label>
            <span>Unité</span>
            <input data-invoice-line-field="unit" value="${escapeHtml(line.unit)}" placeholder="Unite">
          </label>
          <label>
            <span>Qté</span>
            <input data-invoice-line-field="quantity" type="number" min="0" step="0.01" value="${escapeHtml(line.quantity)}">
          </label>
          <label>
            <span>Prix HT</span>
            <input data-invoice-line-field="unitPrice" type="number" min="0" step="0.01" value="${escapeHtml(line.unitPrice)}">
          </label>
          <label>
            <span>Remise</span>
            ${financialLineDiscountHtml(line, 'data-invoice-line-field')}
          </label>
          <strong class="financial-line-total">${formatMoney(refreshFinancialLineDiscount(line, 'invoice'))}</strong>
          <div class="financial-line-actions">
            ${financialLineOrderControls(index, invoiceLines.length)}
            <button type="button" class="ghost-action danger" data-remove-invoice-line="${index}">Retirer</button>
          </div>
        </div>
      `).join("")}
    </div>
  ` : `<div class="financial-empty"><strong>Aucune ligne pour le moment</strong><span>Ajoutez une ligne ou sélectionnez un devis source.</span></div>`;
  container.querySelectorAll("[data-invoice-line-field]").forEach((input) => {
    input.addEventListener("input", syncInvoiceLines);
    input.addEventListener("change", syncInvoiceLines);
  });
  container.querySelectorAll("[data-remove-invoice-line]").forEach((button) => {
    button.addEventListener("click", () => {
      invoiceLines.splice(Number(button.dataset.removeInvoiceLine), 1);
      renderInvoiceLines();
    });
  });
  bindFinancialLineOrder(container, invoiceLines, syncInvoiceLines, renderInvoiceLines);
  bindFinancialDescriptionEditors(container, syncInvoiceLines);
  updateInvoiceTotal();
}

function syncInvoiceLines(event) {
  document.querySelectorAll("[data-invoice-line-index]").forEach((row) => {
    const index = Number(row.dataset.invoiceLineIndex);
    row.querySelectorAll("[data-invoice-line-field]").forEach((input) => {
      invoiceLines[index][input.dataset.invoiceLineField] = ["quantity", "unitPrice", "discountValue"].includes(input.dataset.invoiceLineField) ? Number(input.value || 0) : input.value;
    });
    Object.assign(invoiceLines[index], readFinancialDescription(row.querySelector("[data-description-editor]")));
    row.querySelector('.financial-line-total').textContent = formatMoney(refreshFinancialLineDiscount(invoiceLines[index], 'invoice'));
    const selected = (state.invoiceCatalog.length ? state.invoiceCatalog : state.catalog).find((item) => item.id === invoiceLines[index].catalogItemId);
    if (event?.target === row.querySelector("[data-invoice-line-field='catalogItemId']") && selected) {
      invoiceLines[index] = lineFromCatalog(selected);
      renderInvoiceLines();
    }
  });
  updateInvoiceTotal();
}

function updateInvoiceTotal() {
  const taxRate = Number(document.querySelector("#invoiceTaxRate")?.value ?? DEFAULT_TAX_RATE);
  const paid = Number(document.querySelector("#invoicePaid")?.value || 0);
  const node = document.querySelector("#invoiceTotals");
  if (node) node.innerHTML = financialTotalsHtml('invoice',invoiceLines,taxRate,paid);
}

function clientFormFields(item = {}) {
  return `
    <div class="form-grid">
      <label>Nom entreprise<input name="name" required value="${escapeHtml(item?.name || "")}" placeholder="Nom du client"></label>
      <label>Type client
        <select name="clientType">
          ${["Client", "Prospect", "Partenaire", "Fournisseur"].map((value) => `<option value="${value}" ${item?.clientType === value ? "selected" : ""}>${value}</option>`).join("")}
        </select>
      </label>
      <label>Contact principal<input name="contactName" value="${escapeHtml(item?.contactName || "")}" placeholder="Nom contact"></label>
      <label>Telephone<input name="phone" value="${escapeHtml(item?.phone || "")}" placeholder="+228 ..."></label>
      <label>Email<input name="email" type="email" value="${escapeHtml(item?.email || "")}" placeholder="contact@client.com"></label>
      <label>Statut
        <select name="active">
          <option value="true" ${item?.active !== false ? "selected" : ""}>Actif</option>
          <option value="false" ${item?.active === false ? "selected" : ""}>Inactif</option>
        </select>
      </label>
      <label class="full">Adresse<input name="address" value="${escapeHtml(item?.address || "")}" placeholder="Adresse principale"></label>
      <label>NIF<input name="nif" value="${escapeHtml(item?.nif || "")}" placeholder="NIF client"></label>
      <label>RCCM<input name="rccm" value="${escapeHtml(item?.rccm || "")}" placeholder="RCCM client"></label>
      <label>Contact facturation<input name="billingContact" value="${escapeHtml(item?.billingContact || "")}" placeholder="Nom facturation"></label>
      <label>Email facturation<input name="billingEmail" type="email" value="${escapeHtml(item?.billingEmail || "")}" placeholder="facturation@client.com"></label>
      <label>Délai paiement (jours)<input name="paymentDelayDays" type="number" min="0" step="1" value="${escapeHtml(item?.paymentDelayDays ?? 30)}"></label>
      <label>Validité devis (jours)<input name="quoteValidityDays" type="number" min="1" step="1" value="${escapeHtml(item?.quoteValidityDays ?? 30)}"></label>
      <label>Remise par défaut (%)<input name="defaultDiscountRate" type="number" min="0" max="100" step="0.01" value="${escapeHtml(item?.defaultDiscountRate || 0)}"></label>
      <label>TVA
        <select name="taxExempt">
          <option value="false" ${!item?.taxExempt ? "selected" : ""}>TVA 18%</option>
          <option value="true" ${item?.taxExempt ? "selected" : ""}>Exonéré / sans TVA</option>
        </select>
      </label>
      <label>Délai d'exécution habituel<input name="executionDelay" value="${escapeHtml(item?.executionDelay || "")}" placeholder="Ex: 7 jours après bon de commande"></label>
      <label>Mode d'envoi
        <select name="sendMethod">
          ${["email", "courrier", "depot-client", "whatsapp"].map((value) => `<option value="${value}" ${item?.sendMethod === value ? "selected" : ""}>${escapeHtml(value === "email" ? "E-mail" : value === "depot-client" ? "Dépôt client" : value)}</option>`).join("")}
        </select>
      </label>
      <label class="full">Conditions de paiement<textarea name="paymentTerms" placeholder="Conditions reprises automatiquement dans les devis et factures">${escapeHtml(item?.paymentTerms || "")}</textarea></label>
      <label class="full">Observations<textarea name="observations" placeholder="Informations utiles, historique, conditions">${escapeHtml(item?.observations || "")}</textarea></label>
    </div>
  `;
}

function siteFormFields(item = {}) {
  return `
    <div class="form-grid">
      <label>Client lie
        <select name="clientId" required>
          <option value="">Selectionner</option>
          ${state.clients.filter((client) => client.active).map((client) => `<option value="${escapeHtml(client.id)}" ${item?.clientId === client.id ? "selected" : ""}>${escapeHtml(client.name)}</option>`).join("")}
        </select>
      </label>
      <label>Nom du site<input name="name" required value="${escapeHtml(item?.name || "")}" placeholder="Siege, usine, depot..."></label>
      <label>Responsable site<input name="managerName" value="${escapeHtml(item?.managerName || "")}" placeholder="Nom responsable"></label>
      <label>Telephone<input name="phone" value="${escapeHtml(item?.phone || "")}" placeholder="+228 ..."></label>
      <label>Statut
        <select name="active">
          <option value="true" ${item?.active !== false ? "selected" : ""}>Actif</option>
          <option value="false" ${item?.active === false ? "selected" : ""}>Inactif</option>
        </select>
      </label>
      <label class="full">Adresse du site<input name="address" value="${escapeHtml(item?.address || "")}" placeholder="Adresse exacte du site"></label>
      <label class="full">Zones / Secteurs (une par ligne)<textarea name="zones" rows="5" placeholder="Secteur 1&#10;Secteur 2&#10;Atelier">${escapeHtml((item.zones || []).join("\n"))}</textarea></label>
      <label class="full">Observations<textarea name="observations" placeholder="Acces, contraintes, horaires, consignes">${escapeHtml(item?.observations || "")}</textarea></label>
    </div>
  `;
}

function bindClientForms() {
  bindClientDocuments();
  document.querySelector("#clientForm")?.addEventListener("submit", saveClient);
  document.querySelector("#siteForm")?.addEventListener("submit", saveSite);
  document.querySelector("[data-new-client]")?.addEventListener("click", () => {
    state.clientEditId = "";
    state.clientSiteModal = "client";
    renderClients();
  });
  document.querySelector("[data-new-site]")?.addEventListener("click", () => {
    state.siteEditId = "";
    state.clientSiteModal = "site";
    renderClients();
  });
  document.querySelector("#cancelClientEdit")?.addEventListener("click", () => {
    state.clientEditId = "";
    state.clientSiteModal = "";
    renderClients();
  });
  document.querySelector("#cancelSiteEdit")?.addEventListener("click", () => {
    state.siteEditId = "";
    state.clientSiteModal = "";
    renderClients();
  });
  document.querySelectorAll("[data-close-client-modal]").forEach((node) => {
    node.addEventListener("click", (event) => {
      if (event.currentTarget !== event.target && event.currentTarget.classList.contains("modal-backdrop")) return;
      state.clientEditId = "";
      state.siteEditId = "";
      state.clientSiteModal = "";
      renderClients();
    });
  });
  document.querySelector(".client-site-modal")?.addEventListener("click", (event) => event.stopPropagation());
  document.querySelectorAll("[data-client-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      state.clientsSitesTab = button.dataset.clientTab;
      renderClients();
    });
  });
  document.querySelectorAll("[data-client360-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      state.client360Tab = button.dataset.client360Tab || "resume";
      renderClients();
    });
  });
  document.querySelector("#clientsGlobalSearch")?.addEventListener("input", (event) => {
    if (state.clientsSitesTab === "sites") {
      state.sitesSearch = event.target.value;
      state.sitesPage = 1;
    } else {
      state.clientsSearch = event.target.value;
    }
    deferSearchRender("clientsGlobalSearch", "#clientsGlobalSearch", renderClients);
  });
  document.querySelector("#sitesSearchInput")?.addEventListener("input", (event) => {
    state.sitesSearch = event.target.value;
    state.sitesPage = 1;
    deferSearchRender("sitesSearch", "#sitesSearchInput", renderClients);
  });
  document.querySelector("#clientsStatusFilter")?.addEventListener("change", (event) => {
    state.clientsStatusFilter = event.target.value;
    renderClients();
  });
  document.querySelector("[data-reset-client-filters]")?.addEventListener("click", () => {
    state.clientsSearch = "";
    state.clientsStatusFilter = "active";
    renderClients();
  });
  document.querySelector("#sitesClientFilter")?.addEventListener("change", (event) => {
    state.sitesClientFilter = event.target.value;
    state.sitesPage = 1;
    renderClients();
  });
  document.querySelector("#sitesStatusFilter")?.addEventListener("change", (event) => {
    state.sitesStatusFilter = event.target.value;
    state.sitesPage = 1;
    renderClients();
  });
  document.querySelector("[data-reset-site-filters]")?.addEventListener("click", () => {
    state.sitesSearch = "";
    state.sitesClientFilter = "all";
    state.sitesStatusFilter = "active";
    state.sitesPage = 1;
    renderClients();
  });
  document.querySelectorAll("[data-sites-page]").forEach((button) => {
    button.addEventListener("click", () => {
      state.sitesPage = Number(button.dataset.sitesPage || 1);
      renderClients();
    });
  });
  document.querySelectorAll("[data-edit-client]").forEach((button) => {
    button.addEventListener("click", () => {
      state.clientEditId = button.dataset.editClient;
      state.clientSiteModal = "client";
      renderClients();
    });
  });
  document.querySelectorAll("[data-open-client]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedClientId = button.dataset.openClient;
      state.clientsSitesTab = "clients";
      renderClients();
    });
  });
  document.querySelectorAll("[data-open-site-client]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedClientId = button.dataset.openSiteClient;
      state.clientsSitesTab = "clients";
      renderClients();
    });
  });
  document.querySelectorAll("[data-edit-site]").forEach((button) => {
    button.addEventListener("click", () => {
      state.siteEditId = button.dataset.editSite;
      state.clientSiteModal = "site";
      renderClients();
      if (button.hasAttribute("data-focus-site-zones")) {
        const zones = document.querySelector('#siteForm [name="zones"]');
        zones?.scrollIntoView({ block: "center" });
        zones?.focus({ preventScroll: true });
      }
    });
  });
  document.querySelectorAll("[data-delete-client]").forEach((button) => {
    button.addEventListener("click", () => archiveClientControlled(button.dataset.deleteClient));
  });
  document.querySelectorAll("[data-delete-site]").forEach((button) => {
    button.addEventListener("click", () => archiveSiteControlled(button.dataset.deleteSite));
  });
  document.querySelectorAll("[data-archive-client]").forEach((button) => {
    button.addEventListener("click", () => archiveClientControlled(button.dataset.archiveClient));
  });
  document.querySelectorAll("[data-restore-client]").forEach((button) => {
    button.addEventListener("click", () => restoreClientControlled(button.dataset.restoreClient));
  });
  document.querySelectorAll("[data-hard-delete-client]").forEach((button) => {
    button.addEventListener("click", () => hardDeleteClientControlled(button.dataset.hardDeleteClient));
  });
  document.querySelectorAll("[data-archive-site]").forEach((button) => {
    button.addEventListener("click", () => archiveSiteControlled(button.dataset.archiveSite));
  });
  document.querySelectorAll("[data-restore-site]").forEach((button) => {
    button.addEventListener("click", () => restoreSiteControlled(button.dataset.restoreSite));
  });
  document.querySelectorAll("[data-hard-delete-site]").forEach((button) => {
    button.addEventListener("click", () => hardDeleteSiteControlled(button.dataset.hardDeleteSite));
  });
  document.querySelectorAll("[data-client-open-equipment]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedEquipmentAssetCode = button.dataset.clientOpenEquipment;
      state.view = "eaie";
      renderShell();
    });
  });
  bindClientPricingPanels();
  bindReportActions();
}

function focusClientSearch(selector) {
  const input = document.querySelector(selector);
  if (!input) return;
  input.focus();
  const end = input.value.length;
  input.setSelectionRange?.(end, end);
}

function renderAndRestoreInput(selector, renderFn) {
  const input = document.querySelector(selector);
  const start = typeof input?.selectionStart === "number" ? input.selectionStart : null;
  const end = typeof input?.selectionEnd === "number" ? input.selectionEnd : null;
  renderFn();
  const next = document.querySelector(selector);
  if (!next) return;
  next.focus();
  const fallback = next.value.length;
  const nextStart = Math.min(start ?? fallback, fallback);
  const nextEnd = Math.min(end ?? nextStart, fallback);
  next.setSelectionRange?.(nextStart, nextEnd);
}

function deferSearchRender(key, selector, renderFn, delay = 250) {
  if (deferredSearchRenders.has(key)) clearTimeout(deferredSearchRenders.get(key));
  deferredSearchRenders.set(key, setTimeout(() => {
    deferredSearchRenders.delete(key);
    renderAndRestoreInput(selector, renderFn);
  }, delay));
}

async function refreshClientSiteData() {
  state.clients = (await api("/api/clients")).clients;
  state.sites = (await api("/api/sites")).sites;
  state.equipmentAssets = (await api("/api/equipment-assets")).assets;
}

function bindClientPricingPanels() {
  document.querySelectorAll("[data-client-pricing-content]").forEach(async (container) => {
    const clientId = container.dataset.clientPricingContent;
    try {
      const data = await api(`/api/client-pricing?clientId=${encodeURIComponent(clientId)}`);
      container.innerHTML = clientPricingTableHtml(clientId, data.catalog || []);
      container.querySelectorAll("[data-save-client-price]").forEach((button) => {
        button.addEventListener("click", () => saveClientPrice(clientId, button.dataset.saveClientPrice));
      });
      container.querySelectorAll("[data-delete-client-price]").forEach((button) => {
        button.addEventListener("click", () => deleteClientPrice(clientId, button.dataset.deleteClientPrice));
      });
    } catch (error) {
      container.innerHTML = `<span class="error">${escapeHtml(error.message)}</span>`;
    }
  });
}

function clientPricingTableHtml(clientId, catalog, full = false) {
  const visibleCatalog = full ? catalog : catalog.slice(0, 12);
  const rows = visibleCatalog.map((item) => {
    const standardPrice = Number(item.standardPrice ?? item.price ?? 0);
    const standardName = item.standardName || item.name || "";
    const standardDescription = item.standardDescription || item.description || "";
    const standardUnit = item.standardUnit || item.unit || "unite";
    return `
    <tr data-client-price-row="${escapeHtml(item.id)}" data-standard-price="${escapeHtml(standardPrice)}">
      <td>
        <strong>${escapeHtml(full ? standardName : item.name)}</strong>
        <div class="muted">${escapeHtml([item.reference, full ? standardDescription : item.description].filter(Boolean).join(" · "))}</div>
      </td>
      ${full ? `
        <td><input data-client-price-field="customName" value="${escapeHtml(item.clientCustomName || "")}" placeholder="${escapeHtml(standardName)}"></td>
        <td><input data-client-price-field="customDescription" value="${escapeHtml(item.clientCustomDescription || "")}" placeholder="${escapeHtml(standardDescription || "Description client")}" title="Description client"></td>
        <td><input data-client-price-field="customUnit" value="${escapeHtml(item.clientCustomUnit || "")}" placeholder="${escapeHtml(standardUnit)}"></td>
      ` : `<td>${escapeHtml(item.unit || "unite")}</td>`}
      <td class="money-cell">${formatMoney(standardPrice)}</td>
      <td class="client-price-cell">
        <input class="client-price-input" data-client-price-field="price" type="number" min="0" step="0.01" value="${escapeHtml(item.clientPrice ?? "")}" placeholder="${escapeHtml(String(item.standardPrice ?? item.price ?? 0))}">
        <small>${item.hasClientPricing ? "Prix propre à ce client" : "Vide = prix standard"}</small>
      </td>
      <td><input data-client-price-field="discountRate" type="number" min="0" max="100" step="0.01" value="${escapeHtml(item.discountRate || "")}"></td>
      ${full ? `
        <td><input data-client-price-field="validFrom" type="date" value="${escapeHtml(item.validFrom || "")}"></td>
        <td><input data-client-price-field="validUntil" type="date" value="${escapeHtml(item.validUntil || "")}"></td>
        <td><input data-client-price-field="contractRef" value="${escapeHtml(item.contractRef || "")}" placeholder="Contrat / BC"></td>
        <td><input data-client-price-field="paymentTerms" value="${escapeHtml(item.paymentTerms || "")}" placeholder="Conditions"></td>
      ` : ""}
      <td><span class="status-pill ${item.pricingSource === "client" ? "ok" : ""}">${escapeHtml(item.pricingSource === "client" ? "Tarif client" : item.pricingSource === "remise_client" ? "Remise client" : "Standard")}</span></td>
      <td>
        <div class="row-actions">
          <button type="button" class="secondary" data-save-client-price="${escapeHtml(item.id)}">Enregistrer</button>
          ${item.hasClientPricing ? `<button type="button" class="danger" data-delete-client-price="${escapeHtml(item.id)}">Supprimer prix</button>` : ""}
        </div>
      </td>
    </tr>
  `;
  }).join("");
  return `
    <div class="table-wrap modern-table-wrap">
    <table class="modern-table client-pricing-table">
      <thead><tr><th>Article SCR de base</th>${full ? "<th>Désignation client</th><th>Description client</th><th>Unité client</th>" : "<th>Unité</th>"}<th>Prix standard</th><th>Prix client HT</th><th>Remise %</th>${full ? "<th>Début</th><th>Fin</th><th>Réf.</th><th>Conditions</th>" : ""}<th>Source</th><th></th></tr></thead>
      <tbody>${rows || `<tr><td colspan="${full ? 12 : 7}">Aucune prestation catalogue active.</td></tr>`}</tbody>
    </table>
    </div>
    ${catalog.length > 12 ? `<div class="muted">Affichage des 12 premières prestations. Le catalogue complet sera traité dans le module catalogue.</div>` : ""}
  `;
}

async function saveClientPrice(clientId, catalogItemId) {
  const row = document.querySelector(`[data-client-price-row="${CSS.escape(catalogItemId)}"]`);
  if (!row) return;
  const priceInput = row.querySelector("[data-client-price-field='price']");
  const standardPrice = Number(row.dataset.standardPrice || 0);
  const price = String(priceInput?.value || "").trim() === "" ? standardPrice : Number(priceInput.value || 0);
  const discountRate = Number(row.querySelector("[data-client-price-field='discountRate']")?.value || 0);
  const validFrom = row.querySelector("[data-client-price-field='validFrom']")?.value || "";
  const validUntil = row.querySelector("[data-client-price-field='validUntil']")?.value || "";
  const contractRef = row.querySelector("[data-client-price-field='contractRef']")?.value || "";
  const paymentTerms = row.querySelector("[data-client-price-field='paymentTerms']")?.value || "";
  const customName = row.querySelector("[data-client-price-field='customName']")?.value || "";
  const customDescription = row.querySelector("[data-client-price-field='customDescription']")?.value || "";
  const customUnit = row.querySelector("[data-client-price-field='customUnit']")?.value || "";
  try {
    await api("/api/client-pricing", {
      method: "POST",
      body: JSON.stringify({ clientId, catalogItemId, customName, customDescription, customUnit, price, discountRate, validFrom, validUntil, contractRef, paymentTerms })
    });
    state.accountingClientCatalog = (await api(`/api/catalog?clientId=${encodeURIComponent(clientId)}`)).items || [];
    state.accountingCatalogClientLoaded = clientId;
    const content = document.querySelector(`[data-client-pricing-content="${CSS.escape(clientId)}"]`);
    if (content) {
      const data = await api(`/api/client-pricing?clientId=${encodeURIComponent(clientId)}`);
      content.innerHTML = clientPricingTableHtml(clientId, data.catalog || []);
      bindClientPricingPanels();
    }
    if (state.view === "accounting") renderAccounting();
  } catch (error) {
    alert(error.message);
  }
}

async function reloadClientCatalog(clientId) {
  state.accountingClientCatalog = (await api(`/api/catalog?clientId=${encodeURIComponent(clientId)}`)).items || [];
  state.accountingCatalogClientLoaded = clientId;
  const content = document.querySelector(`[data-client-pricing-content="${CSS.escape(clientId)}"]`);
  if (content) {
    const data = await api(`/api/client-pricing?clientId=${encodeURIComponent(clientId)}`);
    content.innerHTML = clientPricingTableHtml(clientId, data.catalog || []);
    bindClientPricingPanels();
  }
  if (state.view === "accounting") renderAccounting();
}

async function deleteClientPrice(clientId, catalogItemId) {
  if (!clientId || !catalogItemId) return;
  if (!confirm("Supprimer ce prix specifique pour ce client ? Le tarif standard SCR sera de nouveau applique.")) return;
  try {
    await api("/api/client-pricing", {
      method: "DELETE",
      body: JSON.stringify({ clientId, catalogItemId })
    });
    await reloadClientCatalog(clientId);
  } catch (error) {
    alert(error.message);
  }
}

async function refreshWorkshopData() {
  const workshop = await api("/api/workshop");
  state.workshopItems = workshop.items || [];
  state.workshopOrders = workshop.orders || [];
  state.workshopOrderItems = workshop.orderItems || [];
  state.workshopTechnicians = workshop.technicians || [];
}

function deletionDependencyMessage(type, error) {
  const dependencies = error?.data?.dependencies || {};
  const rows = Object.entries(dependencies).filter(([, count]) => Number(count) > 0);
  if (!rows.length) return error.message;
  const label = type === "client" ? "ce client" : "ce site";
  return [
    `Suppression definitive impossible pour ${label}.`,
    "Des donnees liees doivent etre traitees ou archivees avant suppression :",
    ...rows.map(([name, count]) => `- ${name}: ${count}`)
  ].join("\n");
}

async function archiveClientControlled(clientId) {
  const client = state.clients.find((item) => item.id === clientId);
  if (!client) return;
  if (!confirm("Voulez-vous archiver ce client ?")) return;
  try {
    await api(`/api/clients/${encodeURIComponent(client.id)}`, {
      method: "DELETE",
      body: JSON.stringify({ action: "archive", confirmCode: client.clientCode || client.name })
    });
    await refreshClientSiteData();
    state.clientEditId = "";
    state.clientSiteModal = "";
    state.selectedClientId = "";
    state.clientsStatusFilter = "active";
    renderClients();
  } catch (error) {
    alert(error.message);
  }
}

async function restoreClientControlled(clientId) {
  const client = state.clients.find((item) => item.id === clientId);
  if (!client) return;
  if (!confirm(`Restaurer le client ${client.name} ?`)) return;
  try {
    await api(`/api/clients/${encodeURIComponent(client.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ ...client, active: true })
    });
    await refreshClientSiteData();
    state.clientsStatusFilter = "active";
    state.selectedClientId = client.id;
    renderClients();
  } catch (error) {
    alert(error.message);
  }
}

async function hardDeleteClientControlled(clientId) {
  if (!roleCanAdminUsers()) return;
  const client = state.clients.find((item) => item.id === clientId);
  if (!client) return;
  const typed = prompt(`Suppression definitive de ${client.name}. Saisissez SUPPRIMER pour confirmer.`);
  if (typed !== "SUPPRIMER") return;
  if (!confirm("Cette action est definitive. Continuer ?")) return;
  try {
    await api(`/api/clients/${encodeURIComponent(client.id)}`, {
      method: "DELETE",
      body: JSON.stringify({ action: "delete", confirmCode: client.clientCode || client.name, confirmDelete: "SUPPRIMER" })
    });
    await refreshClientSiteData();
    state.selectedClientId = "";
    renderClients();
  } catch (error) {
    alert(deletionDependencyMessage("client", error));
  }
}

async function archiveSiteControlled(siteId) {
  const site = state.sites.find((item) => item.id === siteId);
  if (!site) return;
  if (!confirm("Voulez-vous archiver ce site ?")) return;
  try {
    await api(`/api/sites/${encodeURIComponent(site.id)}`, {
      method: "DELETE",
      body: JSON.stringify({ action: "archive", confirmCode: site.siteCode || site.name })
    });
    await refreshClientSiteData();
    state.siteEditId = "";
    state.clientSiteModal = "";
    state.sitesStatusFilter = "active";
    state.sitesPage = 1;
    renderClients();
  } catch (error) {
    alert(error.message);
  }
}

async function restoreSiteControlled(siteId) {
  const site = state.sites.find((item) => item.id === siteId);
  if (!site) return;
  if (!confirm(`Restaurer le site ${site.name} ?`)) return;
  try {
    await api(`/api/sites/${encodeURIComponent(site.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ ...site, active: true })
    });
    await refreshClientSiteData();
    state.sitesStatusFilter = "active";
    state.sitesPage = 1;
    renderClients();
  } catch (error) {
    alert(error.message);
  }
}

async function hardDeleteSiteControlled(siteId) {
  if (!roleCanAdminUsers()) return;
  const site = state.sites.find((item) => item.id === siteId);
  if (!site) return;
  const typed = prompt(`Suppression definitive du site ${site.name}. Saisissez SUPPRIMER pour confirmer.`);
  if (typed !== "SUPPRIMER") return;
  if (!confirm("Cette action est definitive. Continuer ?")) return;
  try {
    await api(`/api/sites/${encodeURIComponent(site.id)}`, {
      method: "DELETE",
      body: JSON.stringify({ action: "delete", confirmCode: site.siteCode || site.name, confirmDelete: "SUPPRIMER" })
    });
    await refreshClientSiteData();
    state.sitesPage = 1;
    renderClients();
  } catch (error) {
    alert(deletionDependencyMessage("site", error));
  }
}

async function saveClient(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#clientMessage");
  const payload = Object.fromEntries(new FormData(form));
  const id = payload.id;
  try {
    await api(id ? `/api/clients/${encodeURIComponent(id)}` : "/api/clients", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    state.clients = (await api("/api/clients")).clients;
    state.clientEditId = "";
    state.clientSiteModal = "";
    renderClients();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

async function saveSite(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#siteMessage");
  const payload = Object.fromEntries(new FormData(form));
  const id = payload.id;
  try {
    await api(id ? `/api/sites/${encodeURIComponent(id)}` : "/api/sites", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    state.sites = (await api("/api/sites")).sites;
    state.siteEditId = "";
    state.clientSiteModal = "";
    const sitesById = new Map(state.sites.map(site => [site.id, site]));
    state.equipmentAssets = state.equipmentAssets.map(asset => {
      const site = sitesById.get(asset.siteId);
      return site ? { ...asset, siteAddress: site.name, linkedSiteName: site.name } : asset;
    });
    renderClients();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

async function saveInvoice(event) {
  const draftForm = event.currentTarget;
  event.preventDefault();
  syncInvoiceLines();
  const message = document.querySelector("#invoiceMessage");
  const payload = Object.fromEntries(new FormData(event.currentTarget));
  payload.status = event.submitter?.dataset.invoiceStatus || payload.status || "Brouillon";
  if (!String(payload.preparedByName || "").trim()) payload.preparedByName = currentFinancialUserName();
  if (!String(payload.preparedByFunction || "").trim()) payload.preparedByFunction = currentFinancialUserFunction();
  if (["Validee", "PDF genere", "Deposee chez le client", "Dechargee / Receptionnee", "En attente de paiement", "Paiement partiel", "Payee"].includes(payload.status) && !String(payload.approvedByName || "").trim()) {
    payload.approvedByName = currentFinancialUserName();
    payload.approvedByFunction = currentFinancialUserFunction();
  }
  payload.lines = invoiceLines;
  payload.confirmDiscountStack = event.currentTarget.elements.confirmDiscountStack.checked;
  const id = payload.id;
  try {
    const { invoice } = await api(id ? `/api/invoices/${encodeURIComponent(id)}` : "/api/invoices", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    clearFinancialDraft(draftForm);
    state.invoices = (await api("/api/invoices")).invoices;
    state.purchaseOrders = (await api("/api/purchase-orders")).purchaseOrders || [];
    state.dossierEvents = (await api("/api/dossier-events")).events;
    if (roleCanSeeCommercial()) {
      state.opportunities = (await api("/api/commercial")).opportunities;
    }
    state.invoiceEditId = invoice.id;
    renderAccounting();
    showToast(`Facture ${invoice.invoiceNumber} enregistrée. Utilisez Aperçu PDF ou Télécharger PDF quand elle est prête.`, "ok");
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

async function savePurchaseOrder(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#purchaseOrderMessage");
  const payload = Object.fromEntries(new FormData(form));
  const file = document.querySelector("#purchaseOrderFile")?.files?.[0];
  delete payload.attachmentFile;
  try {
    if (file) {
      const { file: storedFile } = await api("/api/files", {
        method: "POST",
        body: JSON.stringify({
          name: file.name,
          type: file.type || "application/octet-stream",
          dataUrl: await fileToDataUrl(file),
          scope: "purchase-orders"
        })
      });
      payload.attachmentName = storedFile?.name || file.name;
      payload.attachmentUrl = storedFile?.url || "";
    }
    const id = payload.id;
    const { purchaseOrder } = await api(id ? `/api/purchase-orders/${encodeURIComponent(id)}` : "/api/purchase-orders", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    state.purchaseOrders = (await api("/api/purchase-orders")).purchaseOrders || [];
    state.dossierEvents = (await api("/api/dossier-events")).events || [];
    state.purchaseOrderEditId = purchaseOrder.id;
    renderAccounting();
    showToast(`Bon de commande ${purchaseOrder.poNumber} enregistré.`, "ok");
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

function renderAccounting() {
  if (!roleCanSeeAccounting()) {
    document.querySelector("#view").innerHTML = `<div class="locked">Acces reserve a la Direction et a la comptabilite.</div>`;
    return;
  }
  const stats = accountingStats();
  const tabs = [
    ["pilotage", "Pilotage"],
    ["devis", "Devis"],
    ["purchaseOrders", "BC / Bons de commande"],
    ["factures", "Factures"],
    ["paiements", "Encaissements"],
    ["impayes", "Impayés"],
    ["avoirs", "Avoirs"],
    ["catalogues", "Tarifs clients"],
    ["articles", "Articles SCR"],
    ["depenses", "Dépenses"],
    ["fournisseurs", "Fournisseurs"],
    ["receptions", "Réceptions"],
    ["pieces", "Articles en stock"],
    ["import", "Import Odoo"],
    ["export", "Export comptable"],
    ["suivi", "Journal"]
  ];
  document.querySelector("#view").innerHTML = `
    <section class="accounting-shell ${["devis", "factures"].includes(state.accountingTab) ? "accounting-documents-focus" : ""}">
      <section class="accounting-head">
        <div>
          <span class="section-kicker">Comptabilité SCR</span>
          <h2>Comptabilité</h2>
          <p>Suivi des devis, factures, paiements, impayés et imports Odoo, sans double saisie.</p>
        </div>
        <div class="row-actions">
          <button type="button" class="secondary" id="quickAccountingQuote">${inlineIcon("quote")}Nouveau devis</button>
          <button type="button" class="secondary" id="quickAccountingPurchaseOrder">${inlineIcon("briefcase")}Nouveau BC</button>
          <button type="button" id="quickAccountingInvoice">${inlineIcon("accounting")}Nouvelle facture</button>
          <button type="button" class="secondary" id="quickAccountingImport">${inlineIcon("upload")}Importer</button>
        </div>
      </section>
      <section class="accounting-kpi-grid">
        ${accountingKpi("Factures impayées", stats.unpaidCount, formatMoney(stats.openBalance), "impayes", stats.openBalance ? "warn" : "ok")}
        ${accountingKpi("Encaissements", formatMoney(stats.collected), "Montant déjà payé", "paiements", "ok")}
        ${accountingKpi("Devis à suivre", stats.quotesToFollow, "Validation, envoi ou relance", "devis", stats.quotesToFollow ? "warn" : "ok")}
        ${accountingKpi("BC à facturer", stats.purchaseOrdersToInvoice, stats.purchaseOrdersOverdue ? `${stats.purchaseOrdersOverdue} en retard` : stats.purchaseOrdersDueSoon ? `${stats.purchaseOrdersDueSoon} sous 7 jours` : formatMoney(stats.purchaseOrderAmount), "purchaseOrders", stats.purchaseOrdersOverdue ? "bad" : stats.purchaseOrdersToInvoice ? "warn" : "ok")}
        ${accountingKpi("Tarifs client", stats.clientPricedItems, "Client sélectionné", "catalogues", stats.clientPricedItems ? "ok" : "")}
      </section>
      ${accountingWorkflowHtml(stats)}
      ${actionFilterBanner("accounting", state.invoices.length + state.quotes.length + state.purchaseOrders.length, state.accountingTab === "impayes" ? stats.unpaidCount : state.accountingTab === "purchaseOrders" ? stats.purchaseOrdersToInvoice : stats.quotesToFollow)}
      <section class="panel stack accounting-workspace">
        <div class="accounting-tools">
          <label class="search-field">
            ${inlineIcon("search")}
            <input id="accountingSearch" value="${escapeHtml(state.accountingSearch)}" placeholder="Rechercher client, facture, devis, fournisseur...">
          </label>
          <select id="accountingStatusFilter">
            <option value="all" ${state.accountingStatusFilter === "all" ? "selected" : ""}>Tous les statuts</option>
            ${[...QUOTE_STATUSES, ...INVOICE_STATUSES, "Recu", "Verifie", "Partiellement facture", "Facture", "Annule"].filter(uniqueFilter).map((status) => `<option value="${escapeHtml(status)}" ${state.accountingStatusFilter === status ? "selected" : ""}>${escapeHtml(purchaseOrderStatusLabel(quoteStatusLabel(status) || status))}</option>`).join("")}
          </select>
        </div>
      ${accountingTabsHtml(tabs)}
      ${accountingTabHtml()}
      </section>
    </section>
  `;
  bindActionFilterClear();
  document.querySelectorAll("[data-accounting-jump]").forEach((button) => {
    button.addEventListener("click", () => {
      state.accountingTab = button.dataset.accountingJump;
      renderAccounting();
    });
  });
  document.querySelectorAll("[data-accounting-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.accountingAction;
      if (action === "new-quote") {
        state.accountingTab = "devis";
        state.quoteEditId = "new-accounting";
      } else if (action === "new-invoice") {
        state.accountingTab = "factures";
        state.invoiceEditId = "new-accounting";
      } else if (action === "new-purchase-order") {
        state.accountingTab = "purchaseOrders";
        state.purchaseOrderEditId = "new-accounting";
      } else if (action === "client-catalog") {
        state.accountingTab = "catalogues";
      } else if (action === "payments") {
        state.accountingTab = "paiements";
      } else if (action === "import") {
        state.accountingTab = "import";
      }
      renderAccounting();
      document.querySelector(".accounting-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
  document.querySelector("#accountingSearch")?.addEventListener("input", (event) => {
    state.accountingSearch = event.target.value;
    deferSearchRender("accountingSearch", "#accountingSearch", renderAccounting);
  });
  document.querySelector("#accountingStatusFilter")?.addEventListener("change", (event) => {
    state.accountingStatusFilter = event.target.value;
    renderAccounting();
  });
  document.querySelector("#quickAccountingQuote")?.addEventListener("click", () => {
    state.accountingTab = "devis";
    state.quoteEditId = "new-accounting";
    renderAccounting();
    document.querySelector("#accountingQuoteModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.querySelector("#quickAccountingInvoice")?.addEventListener("click", () => {
    state.accountingTab = "factures";
    state.invoiceEditId = "new-accounting";
    renderAccounting();
    document.querySelector("#invoiceModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.querySelector("#quickAccountingPurchaseOrder")?.addEventListener("click", () => {
    state.accountingTab = "purchaseOrders";
    state.purchaseOrderEditId = "new-accounting";
    renderAccounting();
    document.querySelector("#purchaseOrderModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.querySelector("#quickAccountingImport")?.addEventListener("click", () => {
    state.accountingTab = "import";
    renderAccounting();
  });
  document.querySelectorAll("[data-accounting-tab]").forEach((button) => {
    button.addEventListener("click", async () => {
      state.accountingTab = button.dataset.accountingTab;
      if (state.accountingTab === "articles") {
        state.catalog = (await api("/api/catalog")).items || [];
        state.accountingCatalogClientLoaded = "";
      }
      renderAccounting();
    });
  });
  bindAccountingForms();
  bindFinancialDocumentList();
}

function uniqueFilter(value, index, list) {
  return list.indexOf(value) === index;
}

function accountingStats() {
  const today = new Date().toISOString().slice(0, 10);
  const unpaid = state.invoices.filter((invoice) => Number(invoice.balance || 0) > 0);
  const overdue = unpaid.filter((invoice) => invoice.status === "En retard" || (invoice.dueDate && invoice.dueDate < today));
  const dueSoon = unpaid.filter((invoice) => invoice.dueDate && invoice.dueDate >= today && daysBetween(today, invoice.dueDate) <= 7);
  const acceptedToInvoice = state.quotes.filter((quote) => quote.status === "Accepte" && !state.invoices.some((invoice) => invoice.quoteId === quote.id)).length;
  const activePurchaseOrders = state.purchaseOrders.filter((order) => !order.invoiceId && !["Facture", "Annule"].includes(order.status));
  const purchaseOrdersToInvoice = state.purchaseOrders.filter((order) => !order.invoiceId && ["Recu", "Verifie", "Partiellement facture"].includes(order.status)).length;
  const purchaseOrdersOverdue = activePurchaseOrders.filter((order) => order.dueDate && order.dueDate < today).length;
  const purchaseOrdersDueSoon = activePurchaseOrders.filter((order) => order.dueDate && order.dueDate >= today && daysBetween(today, order.dueDate) <= 7).length;
  const purchaseOrderAmount = state.purchaseOrders
    .filter((order) => !order.invoiceId && order.status !== "Annule")
    .reduce((sum, order) => sum + Number(order.amount || 0), 0);
  const selectedClientPrices = state.accountingClientCatalog.filter((item) => item.pricingSource === "client").length;
  return {
    unpaidCount: unpaid.length,
    overdueCount: overdue.length,
    dueSoonCount: dueSoon.length,
    acceptedToInvoice,
    openBalance: unpaid.reduce((sum, invoice) => sum + Number(invoice.balance || 0), 0),
    collected: state.invoices.reduce((sum, invoice) => sum + Number(invoice.paidAmount || 0), 0),
    expenseTotal: state.expenses.reduce((sum, expense) => sum + Number(expense.total || 0), 0),
    quotesToFollow: state.quotes.filter((quote) => ["Brouillon", "En attente validation DG", "Valide", "Envoye au client"].includes(quote.status)).length,
    purchaseOrdersToInvoice,
    purchaseOrdersOverdue,
    purchaseOrdersDueSoon,
    purchaseOrderAmount,
    catalogItems: state.catalog.length,
    clientPricedItems: selectedClientPrices
  };
}

function accountingWorkflowHtml(stats) {
  return `
    <section class="accounting-workflow">
      <button type="button" class="accounting-workflow-card" data-accounting-action="client-catalog">
        <span>1</span>
        <strong>Tarif du client</strong>
        <em>${stats.clientPricedItems} prix spécifique(s)</em>
      </button>
      <button type="button" class="accounting-workflow-card" data-accounting-action="new-quote">
        <span>2</span>
        <strong>Préparer un devis</strong>
        <em>Catalogue client chargé automatiquement</em>
      </button>
      <button type="button" class="accounting-workflow-card" data-accounting-action="new-purchase-order">
        <span>3</span>
        <strong>Enregistrer le BC</strong>
        <em>${stats.purchaseOrdersOverdue ? `${stats.purchaseOrdersOverdue} en retard` : `${stats.purchaseOrdersToInvoice} bon(s) à facturer`}</em>
      </button>
      <button type="button" class="accounting-workflow-card" data-accounting-action="new-invoice">
        <span>4</span>
        <strong>Créer une facture</strong>
        <em>${stats.acceptedToInvoice} devis accepté(s) à facturer</em>
      </button>
      <button type="button" class="accounting-workflow-card" data-accounting-action="payments">
        <span>5</span>
        <strong>Suivre les paiements</strong>
        <em>${stats.unpaidCount} facture(s) avec solde</em>
      </button>
      <button type="button" class="accounting-workflow-card muted-card" data-accounting-action="import">
        <span>6</span>
        <strong>Importer Odoo</strong>
        <em>Simulation et validation avant import</em>
      </button>
    </section>
  `;
}

function accountingKpi(title, value, note, tab, tone = "") {
  return `
    <button type="button" class="accounting-kpi ${tone}" data-accounting-jump="${escapeHtml(tab)}">
      <span>${inlineIcon(tab === "impayes" ? "alert" : tab === "paiements" ? "accounting" : tab === "devis" ? "quote" : "briefcase")}</span>
      <div><small>${escapeHtml(title)}</small><strong>${escapeHtml(value)}</strong><em>${escapeHtml(note)}</em></div>
    </button>
  `;
}

function accountingTabsHtml(tabs) {
  const groups = [
    { label: "Pilotage", tabs: ["pilotage"] },
    { label: "Ventes", tabs: ["devis", "purchaseOrders", "factures", "paiements", "impayes", "avoirs"] },
    { label: "Tarifs", tabs: ["catalogues", "articles"] },
    { label: "Achats", tabs: ["depenses", "fournisseurs", "receptions", "pieces"] },
    { label: "Données", tabs: ["import", "export", "suivi"] }
  ];
  const byId = Object.fromEntries(tabs);
  return `
    <div class="accounting-tab-groups">
      ${groups.map((group) => `
        <div class="accounting-tab-group">
          <span>${escapeHtml(group.label)}</span>
          <div>
            ${group.tabs.filter((id) => byId[id]).map((id) => `<button type="button" class="${state.accountingTab === id ? "active" : ""}" data-accounting-tab="${id}">${escapeHtml(byId[id])}</button>`).join("")}
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

function financialStatusPill(status) {
  const clean = normalizeSearchText(status);
  const tone = clean.includes("retard") || clean.includes("annul") || clean.includes("refus")
    ? "bad"
    : clean.includes("paye") || clean.includes("accepte") || clean.includes("valide")
      ? "ok"
      : clean.includes("partiel") || clean.includes("attente") || clean.includes("brouillon") || clean.includes("correction")
        ? "warn"
        : "";
  return `<span class="status-pill ${tone}">${escapeHtml(financialDocumentStatusLabel(status))}</span>`;
}

function financialDocumentStatusLabel(status) {
  return invoiceStatusLabel(status) || quoteStatusLabel(status) || status || "-";
}

function invoiceStatusLabel(status) {
  return ({
    Brouillon: "Brouillon",
    "En attente validation": "En attente de validation",
    "Correction demandee": "Correction demandée",
    Validee: "Validée",
    "PDF genere": "PDF généré",
    "Deposee chez le client": "Déposée chez le client",
    "Dechargee / Receptionnee": "Déchargée / Réceptionnée",
    "En attente de paiement": "En attente de paiement",
    "Paiement partiel": "Paiement partiel",
    Payee: "Payée",
    "En retard": "En retard",
    Litige: "Litige",
    Annulee: "Annulée"
  })[status] || "";
}

function invoiceDelayLabel(invoice) {
  if (!invoice.dueDate || Number(invoice.balance || 0) <= 0) return "-";
  const today = new Date().toISOString().slice(0, 10);
  if (invoice.dueDate < today) return `${daysBetween(invoice.dueDate, today)} j de retard`;
  const remaining = daysBetween(today, invoice.dueDate);
  return remaining === 0 ? "Échéance aujourd'hui" : `Dans ${remaining} j`;
}

function accountingMiniRows(rows, emptyLabel) {
  return `
    <div class="accounting-mini-list">
      ${rows.map((row) => `
        <button type="button" data-${row.type === "quote" ? "edit-accounting-quote" : "edit-invoice"}="${escapeHtml(row.id)}">
          <span>
            <strong>${escapeHtml(row.title)}</strong>
            <small>${escapeHtml(row.detail)}</small>
          </span>
          <span>
            <em>${escapeHtml(row.meta)}</em>
            ${financialStatusPill(row.status)}
          </span>
        </button>
      `).join("") || `<div class="financial-empty compact"><strong>${escapeHtml(emptyLabel)}</strong></div>`}
    </div>
  `;
}

function accountingOverviewHtml() {
  const today = new Date().toISOString().slice(0, 10);
  const overdueCount = state.invoices.filter((invoice) => Number(invoice.balance || 0) > 0 && (invoice.status === "En retard" || (invoice.dueDate && invoice.dueDate < today))).length;
  const dueSoonCount = state.invoices.filter((invoice) => Number(invoice.balance || 0) > 0 && invoice.dueDate && invoice.dueDate >= today && daysBetween(today, invoice.dueDate) <= 7).length;
  const acceptedQuotes = state.quotes.filter((quote) => quote.status === "Accepte" && !state.invoices.some((invoice) => invoice.quoteId === quote.id));
  const purchaseOrdersToInvoice = state.purchaseOrders.filter((order) => !order.invoiceId && ["Recu", "Verifie", "Partiellement facture"].includes(order.status));
  const quoteFollowUp = filteredAccountingQuotes()
    .filter((quote) => ["Brouillon", "En attente validation DG", "Valide", "Envoye au client"].includes(quote.status))
    .slice(0, 6);
  const invoicesToCollect = filteredAccountingInvoices()
    .filter((invoice) => Number(invoice.balance || 0) > 0)
    .sort((a, b) => String(a.dueDate || "9999-99-99").localeCompare(String(b.dueDate || "9999-99-99")))
    .slice(0, 6);
  return `
    <section class="accounting-overview-grid">
      <article class="financial-card accounting-focus-card">
        <div class="financial-card-head">
          <div>
            <strong>À traiter en priorité</strong>
            <span>Les documents qui demandent une action comptable.</span>
          </div>
        </div>
        <div class="accounting-priority-list">
          <button type="button" data-accounting-jump="impayes">
            <span>${inlineIcon("alert")}</span>
            <strong>${overdueCount} facture(s) en retard</strong>
            <em>Relance ou encaissement à suivre</em>
          </button>
          <button type="button" data-accounting-jump="factures">
            <span>${inlineIcon("calendar")}</span>
            <strong>${dueSoonCount} échéance(s) cette semaine</strong>
            <em>Prévenir les retards de paiement</em>
          </button>
          <button type="button" data-accounting-jump="factures">
            <span>${inlineIcon("quote")}</span>
            <strong>${acceptedQuotes.length} devis accepté(s) à facturer</strong>
            <em>Transformer sans ressaisie</em>
          </button>
          <button type="button" data-accounting-jump="purchaseOrders">
            <span>${inlineIcon("briefcase")}</span>
            <strong>${purchaseOrdersToInvoice.length} BC reçu(s) non facturé(s)</strong>
            <em>Créer la facture après vérification</em>
          </button>
          <button type="button" data-accounting-jump="catalogues">
            <span>${inlineIcon("briefcase")}</span>
            <strong>Tarifs client à vérifier</strong>
            <em>Prix spécifiques par client</em>
          </button>
        </div>
      </article>
      <article class="financial-card">
        <div class="financial-card-head">
          <div><strong>Devis à suivre</strong><span>Brouillons, validations et relances client.</span></div>
          <button type="button" class="secondary" data-accounting-jump="devis">Voir les devis</button>
        </div>
        ${accountingMiniRows(quoteFollowUp.map((quote) => ({
          title: quote.quoteNumber,
          detail: `${quote.client || "-"} · ${quote.subject || "-"}`,
          meta: quoteAmountLabel(quote),
          status: quote.status,
          id: quote.id,
          type: "quote"
        })), "Aucun devis à suivre.")}
      </article>
      <article class="financial-card">
        <div class="financial-card-head">
          <div><strong>Factures à encaisser</strong><span>Soldes ouverts classés par échéance.</span></div>
          <button type="button" class="secondary" data-accounting-jump="paiements">Voir paiements</button>
        </div>
        ${accountingMiniRows(invoicesToCollect.map((invoice) => ({
          title: invoice.invoiceNumber,
          detail: `${invoice.client || "-"} · ${invoice.subject || "-"}`,
          meta: `${formatMoney(invoice.balance)} · ${invoiceDelayLabel(invoice)}`,
          status: invoice.status,
          id: invoice.id,
          type: "invoice"
        })), "Aucune facture à encaisser.")}
      </article>
    </section>
  `;
}

function accountingTextMatch(values) {
  const query = normalizeSearchText(state.accountingSearch);
  if (!query) return true;
  return values.some((value) => normalizeSearchText(value).includes(query));
}

function accountingStatusMatch(status) {
  return state.accountingStatusFilter === "all" || status === state.accountingStatusFilter;
}

function filteredAccountingQuotes() {
  return state.quotes.filter((quote) => accountingStatusMatch(quote.status) && accountingTextMatch([quote.quoteNumber, quote.client, quote.subject, quote.clientReference, quote.contactEmail, quote.siteAddress]));
}

function filteredAccountingInvoices() {
  return state.invoices.filter((invoice) => accountingStatusMatch(invoice.status) && accountingTextMatch([invoice.invoiceNumber, invoice.client, invoice.subject, invoice.clientReference, invoice.contactEmail, invoice.siteAddress]));
}

function purchaseOrderStatusLabel(status) {
  const labels = {
    Recu: "Reçu",
    Verifie: "Vérifié",
    "Partiellement facture": "Partiellement facturé",
    Facture: "Facturé",
    Annule: "Annulé"
  };
  return labels[status] || status || "-";
}

function purchaseOrderStatusPill(status) {
  const clean = normalizeSearchText(status);
  const tone = clean.includes("annule")
    ? "bad"
    : clean.includes("facture") || clean.includes("verifie")
      ? "ok"
      : "warn";
  return `<span class="status-pill ${tone}">${escapeHtml(purchaseOrderStatusLabel(status))}</span>`;
}

function purchaseOrderDueState(order) {
  if (!order?.dueDate || ["Facture", "Annule"].includes(order.status)) {
    return { label: "Sans échéance", tone: "" };
  }
  const today = new Date().toISOString().slice(0, 10);
  const remaining = daysBetween(today, order.dueDate);
  if (remaining < 0) return { label: `En retard de ${Math.abs(remaining)} j`, tone: "bad" };
  if (remaining === 0) return { label: "Échéance aujourd'hui", tone: "warn" };
  if (remaining <= 7) return { label: `Reste ${remaining} j`, tone: "warn" };
  return { label: `Reste ${remaining} j`, tone: "ok" };
}

function purchaseOrderDuePill(order) {
  const due = purchaseOrderDueState(order);
  return `<span class="status-pill ${due.tone}">${escapeHtml(due.label)}</span>`;
}

function filteredAccountingPurchaseOrders() {
  return state.purchaseOrders.filter((order) => {
    const matchesStatus = state.accountingStatusFilter === "all" || order.status === state.accountingStatusFilter;
    return matchesStatus && accountingTextMatch([order.poNumber, order.clientOrderNumber, order.client, order.subject, order.contactEmail, order.siteAddress, order.dueDate, order.comments, order.notes]);
  });
}

function filteredAccountingSuppliers() {
  return state.suppliers.filter((supplier) => accountingTextMatch([supplier.supplierCode, supplier.name, supplier.contactName, supplier.phone, supplier.email, supplier.category]));
}

function filteredAccountingExpenses() {
  return state.expenses.filter((expense) => (!state.expensePaymentFilter || expense.paymentStatus === state.expensePaymentFilter) && accountingTextMatch([expense.expenseNumber, expense.reference, expense.supplierName, expense.description, expense.category, expense.paymentStatus]));
}

function accountingCatalogItemsHtml() {
  const editItem = state.catalog.find((item) => item.id === state.accountingCatalogEditId);
  const items = state.catalog.filter((item) => accountingTextMatch([item.reference, item.category, item.name, item.description, item.unit]));
  const categories = [...new Set(items.map((item) => item.category || "Services"))];
  return `
    <section class="finance-grid">
      <form class="panel stack finance-editor" id="catalogItemForm">
        <div class="toolbar">
          <div>
            <strong>${editItem ? "Modifier l'article SCR" : "Nouvel article SCR"}</strong>
            <span class="muted">Catalogue général utilisé comme base des tarifs clients.</span>
          </div>
          ${editItem ? `<button type="button" class="secondary" id="cancelCatalogEdit">Nouveau</button>` : ""}
        </div>
        <input type="hidden" name="id" value="${escapeHtml(editItem?.id || "")}">
        <div class="form-grid compact">
          <label>Référence<input name="reference" value="${escapeHtml(editItem?.reference || "")}" placeholder="SCR-MAINT-EXT"></label>
          <label>Catégorie<input name="category" value="${escapeHtml(editItem?.category || "Services")}" placeholder="Maintenance, Fourniture..."></label>
          <label>Nature<select name="itemKind"><option value="">À classer</option><option value="product" ${editItem?.itemKind === 'product' ? 'selected' : ''}>Produit stockable</option><option value="service" ${editItem?.itemKind === 'service' ? 'selected' : ''}>Prestation de service</option></select></label>
          <label class="full">Désignation<input name="name" required value="${escapeHtml(editItem?.name || "")}" placeholder="Maintenance extincteur ABC 6 kg"></label>
          <label class="full">Description / caractéristiques techniques<textarea name="description" placeholder="Description reprise dans les devis et factures">${escapeHtml(editItem?.description || "")}</textarea></label>
          <label>Unité<input name="unit" value="${escapeHtml(editItem?.unit || "unite")}" placeholder="unite, forfait, lot"></label>
          <label>Prix standard HT<input name="price" type="number" min="0" step="0.01" value="${escapeHtml(editItem?.price || 0)}"></label>
          <label>Coût interne<input name="cost" type="number" min="0" step="0.01" value="${escapeHtml(editItem?.cost || 0)}"></label>
          <label>TVA
            <select name="taxRate">
              <option value="0.18" ${Number(editItem?.taxRate ?? DEFAULT_TAX_RATE) === DEFAULT_TAX_RATE ? "selected" : ""}>TVA 18%</option>
              <option value="0" ${Number(editItem?.taxRate) === 0 ? "selected" : ""}>Exonéré</option>
            </select>
          </label>
        </div>
        <button type="submit">${editItem ? "Enregistrer les modifications" : "Créer l'article"}</button>
        <p id="catalogItemMessage"></p>
      </form>
      <section class="panel stack finance-table-panel">
        <div class="toolbar">
          <div>
            <strong>Catalogue général SCR</strong>
            <span class="muted">${items.length} article(s) actif(s), ${categories.length} catégorie(s).</span>
          </div>
        </div>
        <div class="table-wrap modern-table-wrap">
          <table class="modern-table">
            <thead><tr><th>Référence</th><th>Désignation</th><th>Catégorie</th><th>Unité</th><th>Prix HT</th><th></th></tr></thead>
            <tbody>
              ${items.map((item) => `
                <tr>
                  <td>${escapeHtml(item.reference || "-")}</td>
                  <td><strong>${escapeHtml(item.name)}</strong><div class="muted">${escapeHtml(item.description || "")}</div></td>
                  <td>${escapeHtml(item.category || "Services")}</td>
                  <td>${escapeHtml(item.unit || "unite")}</td>
                  <td>${formatMoney(item.price)}</td>
                  <td><button type="button" class="secondary" data-edit-catalog-item="${escapeHtml(item.id)}">Modifier</button></td>
                </tr>
              `).join("") || `<tr><td colspan="6">Aucun article.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  `;
}

function accountingClientCatalogHtml() {
  const activeClients = state.clients.filter((client) => client.active);
  const selectedClient = activeClients.find((client) => client.id === state.accountingSelectedClientId) || activeClients[0] || null;
  if (selectedClient && state.accountingSelectedClientId !== selectedClient.id) state.accountingSelectedClientId = selectedClient.id;
  if (selectedClient && state.accountingCatalogClientLoaded !== selectedClient.id) {
    setTimeout(async () => {
      try {
        state.accountingClientCatalog = (await api(`/api/catalog?clientId=${encodeURIComponent(selectedClient.id)}`)).items || [];
        state.accountingCatalogClientLoaded = selectedClient.id;
        if (state.view === "accounting" && state.accountingTab === "catalogues") renderAccounting();
      } catch (error) {
        console.error(error);
      }
    }, 0);
  }
  const clientCatalog = selectedClient && state.accountingCatalogClientLoaded === selectedClient.id ? state.accountingClientCatalog : [];
  const negotiated = clientCatalog.filter((item) => item.pricingSource === "client");
  return `
    <section class="client-catalog-shell">
      <div class="panel stack client-catalog-selector">
        <div class="toolbar">
          <div>
            <strong>Catalogue client</strong>
            <span class="muted">Un client peut avoir ses propres prix, validités et conditions.</span>
          </div>
          <select id="accountingClientCatalogSelect">
            ${activeClients.map((client) => `<option value="${escapeHtml(client.id)}" ${selectedClient?.id === client.id ? "selected" : ""}>${escapeHtml(client.name)}</option>`).join("")}
          </select>
        </div>
        ${selectedClient ? `
          <div class="finance-profile">
            <div><span>Client</span><strong>${escapeHtml(selectedClient.name)}</strong></div>
            <div><span>Validité devis</span><strong>${Number(selectedClient.quoteValidityDays || 30)} jours</strong></div>
            <div><span>Délai paiement</span><strong>${Number(selectedClient.paymentDelayDays || 30)} jours</strong></div>
            <div><span>Tarifs négociés</span><strong>${negotiated.length}</strong></div>
          </div>
        ` : `<p class="muted">Créez d'abord un client actif.</p>`}
      </div>
      ${selectedClient ? `
        <section class="panel stack">
          <div class="toolbar">
            <div>
              <strong>Tarifs applicables à ${escapeHtml(selectedClient.name)}</strong>
              <span class="muted">Modifiez ici la désignation, l'unité, les conditions et le prix uniquement pour ce client. Le catalogue général SCR reste inchangé.</span>
            </div>
          </div>
          ${clientPricingTableHtml(selectedClient.id, clientCatalog, true)}
        </section>
      ` : ""}
    </section>
  `;
}

function accountingTabHtml() {
  const tab = state.accountingTab;
  if (tab === "pilotage") return accountingOverviewHtml();
  if (tab === "articles") return accountingCatalogItemsHtml();
  if (tab === "catalogues") return accountingClientCatalogHtml();
  if (tab === "devis") return accountingQuotesHtml();
  if (tab === "purchaseOrders") return accountingPurchaseOrdersHtml();
  if (tab === "factures") return accountingInvoicesHtml();
  if (tab === "paiements") return accountingPaymentsHtml();
  if (tab === "recus") return tablePanel("Recus", state.invoices.filter((invoice) => Number(invoice.paidAmount || 0) > 0).map((invoice) => [invoice.invoiceNumber, invoice.client, formatMoney(invoice.paidAmount), invoice.status]), ["Facture", "Client", "Montant recu", "Statut"]);
  if (tab === "avoirs") return `<div class="muted">Les avoirs seront rattaches aux factures client lors de la prochaine etape.</div>`;
  if (tab === "pieces") return accountingSparePartsHtml();
  if (tab === "depenses") return accountingExpensesHtml();
  if (tab === "fournisseurs") return accountingSuppliersHtml();
  if (tab === "receptions") return accountingReceiptsHtml();
  if (tab === "impayes") return accountingUnpaidHtml();
  if (tab === "suivi") return accountingDossierEventsHtml();
  if (tab === "import") return accountingImportHtml();
  return accountingExportHtml();
}

function financialListState(kind) {
  state.financialLists ||= {};
  return state.financialLists[kind] ||= {search: "", status: "all", client: "", from: "", to: "", sort: "date", direction: "desc", page: 1, limit: 25, scroll: 0};
}

function financialDocumentListHtml(kind) {
  const filters = financialListState(kind);
  const invoice = kind === "invoices";
  const statuses = invoice ? INVOICE_STATUSES : QUOTE_STATUSES;
  const views = [["all", "Tous"], ["Brouillon", "Brouillons"], [invoice ? "En attente validation" : "En attente validation DG", "À valider"], ...(invoice ? [["En attente de paiement", "En attente de paiement"], ["En retard", "En retard"], ["Payee", "Payées"]] : [["Envoye au client", "Envoyés"], ["Accepte", "Acceptés"]])];
  return `<section class="financial-browser" data-financial-kind="${kind}">
    <div class="financial-list-head"><h3>${invoice ? "Factures" : "Devis"}</h3><button type="button" data-financial-new>${invoice ? "Nouvelle facture" : "Nouveau devis"}</button></div>
    <div class="financial-browser-tools">
      <div class="row-actions" role="group" aria-label="Vues des documents">${views.map(([value, label]) => `<button type="button" class="secondary" data-financial-status="${value}" aria-pressed="${filters.status === value}">${label}</button>`).join("")}</div>
      <div class="financial-browser-filters">
        <label class="financial-browser-search">Recherche<input type="search" data-financial-filter="search" value="${escapeHtml(filters.search)}" placeholder="Numéro, client, objet, référence BC"></label>
        <label>Client<select data-financial-filter="client"><option value="">Tous les clients</option>${filters.client ? `<option selected value="${escapeHtml(filters.client)}">${escapeHtml(filters.client)}</option>` : ""}</select></label>
        <label>Statut<select data-financial-filter="status"><option value="all">Tous les statuts</option>${statuses.map(value => `<option value="${value}" ${filters.status === value ? "selected" : ""}>${escapeHtml(quoteStatusLabel(value) || value)}</option>`).join("")}</select></label>
        <label>Du<input type="date" data-financial-filter="from" value="${filters.from}"></label>
        <label>Au<input type="date" data-financial-filter="to" value="${filters.to}"></label>
        <label>Trier par<select data-financial-filter="sort">${[["date","Date"],["number","Numéro"],["client","Client"],["total","Montant"],["deadline",invoice ? "Échéance" : "Validité"]].map(([v,t])=>`<option value="${v}" ${v===filters.sort ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <label>Ordre<select data-financial-filter="direction"><option value="desc" ${filters.direction === "desc" ? "selected" : ""}>Décroissant</option><option value="asc" ${filters.direction === "asc" ? "selected" : ""}>Croissant</option></select></label>
        <button type="button" class="secondary" data-financial-reset>Réinitialiser</button>
      </div>
      <div class="financial-browser-pages"><span data-financial-count role="status"></span><label>Par page<select data-financial-filter="limit">${[25,50,100].map(n=>`<option ${n===Number(filters.limit)?"selected":""}>${n}</option>`).join("")}</select></label><button type="button" class="secondary" data-financial-page="-1" disabled>Précédent</button><span data-financial-page-label></span><button type="button" class="secondary" data-financial-page="1" disabled>Suivant</button></div>
    </div>
    <div class="financial-browser-results" aria-live="polite"></div>
  </section>`;
}

function bindFinancialDocumentList() {
  document.querySelectorAll("[data-financial-back]").forEach(button => button.addEventListener("click", () => {
    if (!confirm("Revenir à la liste ? Les modifications non enregistrées seront perdues.")) return;
    state[button.dataset.financialBack === "quotes" ? "quoteEditId" : "invoiceEditId"] = "";
    renderAccounting();
  }));
  const root = document.querySelector("[data-financial-kind]");
  if (!root) return;
  const kind = root.dataset.financialKind;
  const filters = financialListState(kind);
  let sequence = 0, timer;
  const results = root.querySelector(".financial-browser-results");
  const controls = () => {
    root.querySelectorAll("[data-financial-status]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.financialStatus === filters.status)));
    root.querySelector('[data-financial-filter="status"]').value = filters.status;
  };
  const load = async () => {
    const request = ++sequence;
    results.innerHTML = '<p role="status">Chargement des documents…</p>';
    root.querySelectorAll("[data-financial-page]").forEach(button => button.disabled = true);
    controls();
    try {
      const params = new URLSearchParams(Object.entries(filters).filter(([key]) => key !== "scroll"));
      const data = await api(`/api/${kind}?${params}`);
      if (!root.isConnected || request !== sequence) return;
      const rows = data[kind] || [];
      const p = data.pagination;
      if (filters.page > p.pageCount) {filters.page = p.pageCount; return load();}
      const clientSelect = root.querySelector('[data-financial-filter="client"]');
      const clients = [...new Set([...(data.clients || []), ...(filters.client ? [filters.client] : [])])];
      clientSelect.innerHTML = '<option value="">Tous les clients</option>' + clients.map(client=>`<option value="${escapeHtml(client)}">${escapeHtml(client)}</option>`).join("");
      clientSelect.value = filters.client;
      root.querySelector("[data-financial-count]").textContent = p.total ? `${(p.page-1)*p.limit+1}–${Math.min(p.page*p.limit,p.total)} sur ${p.total} documents` : "Aucun document";
      root.querySelector("[data-financial-page-label]").textContent = `Page ${p.page} / ${p.pageCount}`;
      root.querySelector('[data-financial-page="-1"]').disabled = p.page <= 1;
      root.querySelector('[data-financial-page="1"]').disabled = !p.hasMore;
      const invoice = kind === "invoices";
      results.innerHTML = `<div class="table-wrap financial-browser-table"><table class="modern-table"><thead><tr><th>Numéro</th><th>Client</th><th>Statut</th><th>${invoice?"Total / solde":"Total TTC"}</th><th>Date / ${invoice?"échéance":"validité"}</th><th>Objet / Référence</th><th>Actions</th></tr></thead><tbody>${rows.map(row=>`<tr><td><strong>${escapeHtml(row.invoiceNumber || row.quoteNumber)}</strong></td><td>${escapeHtml(row.client)}</td><td>${financialStatusPill(row.status)}</td><td class="nowrap"><strong>${invoice ? formatMoney(row.total) : quoteAmountLabel(row)}</strong>${invoice ? `<div class="muted">${Number(row.balance) > 0 ? `reste ${formatMoney(row.balance)}` : "soldée"}</div>` : ""}</td><td class="nowrap">${escapeHtml(formatDate(row.issueDate || row.quoteDate || row.createdAt))}<div class="muted">${invoice ? "éch." : "valide"} ${escapeHtml(formatDate(invoice ? row.dueDate : row.validUntil))}</div></td><td><div class="clamp-2" title="${escapeHtml(row.subject)}">${escapeHtml(row.subject)}</div><div class="muted clamp-1" title="${escapeHtml(row.clientReference || "")}">${escapeHtml(row.clientReference || "")}</div></td><td><div class="row-actions"><button type="button" class="secondary" data-financial-open="${escapeHtml(row.id)}">Ouvrir</button><button type="button" class="secondary" data-financial-pdf="${escapeHtml(row.id)}">PDF</button></div></td></tr>`).join("") || `<tr><td colspan="7">Aucun document ne correspond aux filtres.</td></tr>`}</tbody></table></div>`;
      const table = results.querySelector(".financial-browser-table");
      if (!invoice) {
        results.querySelectorAll("[data-financial-open]").forEach(button => {
          const quote = rows.find(row => row.id === button.dataset.financialOpen);
          button.parentElement.insertAdjacentHTML("beforeend", quoteRevisionButton(quote));
        });
        bindQuoteRevisionButtons(results);
      }
      table.scrollTop = filters.scroll;
      table.addEventListener("scroll", () => {filters.scroll = table.scrollTop;});
      results.querySelectorAll("[data-financial-open]").forEach(button => button.addEventListener("click", () => {
        const row = rows.find(item => item.id === button.dataset.financialOpen);
        state[kind] = [...state[kind].filter(item => item.id !== row.id), row];
        state[invoice ? "invoiceEditId" : "quoteEditId"] = row.id;
        renderAccounting();
        document.querySelector("[data-financial-back]")?.scrollIntoView({block:"start"});
      }));
      results.querySelectorAll("[data-financial-pdf]").forEach(button => button.addEventListener("click", () => window.open(`/api/${kind}/${encodeURIComponent(button.dataset.financialPdf)}/pdf`, "_blank", "noopener")));
    } catch (error) {
      if (!root.isConnected || request !== sequence) return;
      root.querySelector("[data-financial-count]").textContent = "Chargement impossible";
      results.innerHTML = `<p role="alert">${escapeHtml(error.message)}</p><button type="button" class="secondary" data-financial-retry>Réessayer</button>`;
      results.querySelector("[data-financial-retry]").onclick = load;
    }
  };
  root.querySelectorAll("[data-financial-filter]").forEach(input => input.addEventListener(input.type === "search" ? "input" : "change", () => {
    filters[input.dataset.financialFilter] = input.value;
    filters.page = 1; filters.scroll = 0;
    ++sequence;
    clearTimeout(timer);
    if (input.type === "search") timer = setTimeout(load, 250); else load();
  }));
  root.querySelectorAll("[data-financial-status]").forEach(button=>button.addEventListener("click",()=>{
    filters.status=button.dataset.financialStatus;filters.page=1;filters.scroll=0;clearTimeout(timer);load();
  }));
  root.querySelectorAll("[data-financial-page]").forEach(button=>button.addEventListener("click",()=>{
    filters.page+=Number(button.dataset.financialPage);filters.scroll=0;load();
  }));
  root.querySelector("[data-financial-new]").onclick=()=>{state[kind==="quotes"?"quoteEditId":"invoiceEditId"]="new-accounting";renderAccounting();};
  root.querySelector("[data-financial-reset]").onclick=()=>{delete state.financialLists[kind];renderAccounting();};
  load();
}

function accountingQuotesHtml() {
  const showBuilder = state.quoteEditId === "new-accounting" || state.quotes.some((quote) => quote.id === state.quoteEditId);
  if (!showBuilder) return financialDocumentListHtml("quotes");
  return `
    <button type="button" class="secondary" data-financial-back="quotes">Retour aux devis</button>
    <section class="financial-editor-shell" id="accountingQuoteModule">${quoteBuilderHtml()}</section>
  `;
}

function purchaseOrderBuilderHtml() {
  const order = state.purchaseOrders.find((item) => item.id === state.purchaseOrderEditId);
  const selectedQuote = state.quotes.find((quote) => quote.id === order?.quoteId);
  return `
    <form class="quote-builder financial-builder" id="purchaseOrderForm">
      <input type="hidden" name="id" value="${escapeHtml(order?.id || "")}">
      <input type="hidden" name="attachmentName" id="purchaseOrderAttachmentName" value="${escapeHtml(order?.attachmentName || "")}">
      <input type="hidden" name="attachmentUrl" id="purchaseOrderAttachmentUrl" value="${escapeHtml(order?.attachmentUrl || "")}">
      <div class="financial-builder-head">
        <div>
          <span class="section-kicker">${order ? "Modification" : "Réception"}</span>
          <h3>${order ? `Bon de commande ${escapeHtml(order.poNumber)}` : "Nouveau bon de commande"}</h3>
          <p>Enregistrez le bon de commande réel du client avant de créer la facture.</p>
        </div>
        <div class="row-actions">
          ${order ? `<button type="button" class="secondary" id="cancelPurchaseOrderEdit">Nouveau BC</button>` : ""}
        </div>
      </div>
      <div class="financial-stepbar">
        <span class="done">1 Devis</span>
        <span class="active">2 Bon de commande</span>
        <span>3 Facture</span>
        <span>4 Paiement</span>
      </div>
      <div class="financial-builder-grid">
        <section class="financial-main stack">
          <div class="financial-card">
            <div class="financial-card-head">
              <div>
                <strong>Source et identification</strong>
                <span>Le numéro BC client reste distinct de l'objet et de la référence interne SCR.</span>
              </div>
            </div>
            <div class="form-grid compact">
              <label>Devis source
                <select name="quoteId" id="purchaseOrderQuote">
                  <option value="">Aucun devis source</option>
                  ${state.quotes.map((quote) => `<option value="${escapeHtml(quote.id)}" ${order?.quoteId === quote.id ? "selected" : ""}>${escapeHtml(quote.quoteNumber)} - ${escapeHtml(quote.client)} - ${quoteAmountLabel(quote)}</option>`).join("")}
                </select>
              </label>
              <label>Client
                <select name="client" id="purchaseOrderClient" required>
                  ${clientOptionsHtml(order?.client || selectedQuote?.client || "")}
                </select>
              </label>
              <label>Numéro BC client
                <input name="clientOrderNumber" required value="${escapeHtml(order?.clientOrderNumber || "")}" placeholder="Ex. BC-SIVOP-2026-08">
              </label>
              <label>Date du BC
                <input name="orderDate" type="date" value="${escapeHtml(order?.orderDate || new Date().toISOString().slice(0, 10))}">
              </label>
              <label>Date d'échéance
                <input name="dueDate" type="date" value="${escapeHtml(order?.dueDate || "")}">
              </label>
              <label>Email client
                <input name="contactEmail" id="purchaseOrderEmail" type="email" value="${escapeHtml(order?.contactEmail || selectedQuote?.contactEmail || "")}">
              </label>
              <label>Site / Projet
                <input name="siteAddress" id="purchaseOrderSite" value="${escapeHtml(order?.siteAddress || selectedQuote?.siteAddress || "")}">
              </label>
              <label class="full">Objet commandé
                <input name="subject" id="purchaseOrderSubject" required value="${escapeHtml(order?.subject || selectedQuote?.subject || "")}" placeholder="Objet repris sur la facture">
              </label>
              <label>Montant TTC du BC
                <input name="amount" id="purchaseOrderAmount" type="number" min="0" step="0.01" value="${escapeHtml(order?.amount || selectedQuote?.total || 0)}">
              </label>
              <label>Statut
                <select name="status">
                  ${["Recu", "Verifie", "Partiellement facture", "Facture", "Annule"].map((status) => `<option value="${escapeHtml(status)}" ${order?.status === status ? "selected" : ""}>${escapeHtml(purchaseOrderStatusLabel(status))}</option>`).join("")}
                </select>
              </label>
              <label class="full">Document reçu
                <input name="attachmentFile" id="purchaseOrderFile" type="file" accept="application/pdf,image/png,image/jpeg,image/webp">
                <small class="muted">${order?.attachmentUrl ? `Pièce actuelle : ${escapeHtml(order.attachmentName || "bon de commande")}` : "PDF ou photo du bon de commande, 8 Mo maximum."}</small>
              </label>
            </div>
            ${order?.attachmentUrl ? `<a class="financial-attachment-link" href="${escapeHtml(order.attachmentUrl)}" target="_blank" rel="noopener">Ouvrir la pièce jointe</a>` : ""}
          </div>
          <div class="financial-card">
            <div class="financial-card-head">
              <div>
                <strong>Commentaires</strong>
                <span>Suivi du BC, relances, précisions du client ou décisions internes.</span>
              </div>
            </div>
            <label class="financial-wide-field">Commentaire du bon de commande
              <textarea name="comments" placeholder="Ex. BC reçu par email, validation attendue, relance prévue...">${escapeHtml(order?.comments || "")}</textarea>
            </label>
            <label class="financial-wide-field">Notes internes confidentielles
              <textarea name="notes">${escapeHtml(order?.notes || "")}</textarea>
            </label>
          </div>
        </section>
        <aside class="financial-summary">
          <div class="financial-summary-card">
            <span class="section-kicker">Synthèse BC</span>
            <h4>${escapeHtml(order?.poNumber || "BC en préparation")}</h4>
            <div class="quote-totals">
              <div><span>Client</span><strong>${escapeHtml(order?.client || selectedQuote?.client || "-")}</strong></div>
              <div><span>Montant TTC</span><strong>${formatMoney(order?.amount || selectedQuote?.total || 0)}</strong></div>
              <div><span>Statut</span><strong>${escapeHtml(purchaseOrderStatusLabel(order?.status || "Recu"))}</strong></div>
              <div><span>Échéance</span><strong>${escapeHtml(order?.dueDate ? formatDate(order.dueDate) : "-")}</strong></div>
              <div><span>Alerte</span><strong>${escapeHtml(order ? purchaseOrderDueState(order).label : "À définir")}</strong></div>
            </div>
          </div>
          <div class="financial-summary-actions">
            <button type="submit">${order ? "Mettre à jour le BC" : "Enregistrer le BC"}</button>
          </div>
          ${order ? financialHistoryHtml("Historique bon de commande", order.history) : ""}
        </aside>
      </div>
      <p id="purchaseOrderMessage"></p>
    </form>
  `;
}

function accountingPurchaseOrdersHtml() {
  const showBuilder = state.purchaseOrderEditId === "new-accounting" || state.purchaseOrders.some((order) => order.id === state.purchaseOrderEditId);
  const orders = filteredAccountingPurchaseOrders();
  return `
    <div class="financial-list-head">
      <div>
        <span class="section-kicker">Commandes client</span>
        <h3>Bons de commande</h3>
        <p>${orders.length} bon(s) affiché(s). Enregistrez le BC reçu, puis créez la facture quand il est vérifié.</p>
      </div>
      <button type="button" id="newPurchaseOrder">Nouveau bon de commande</button>
    </div>
    ${showBuilder ? `<section class="financial-editor-shell" id="purchaseOrderModule">${purchaseOrderBuilderHtml()}</section>` : ""}
    <div class="table-wrap modern-table-wrap financial-document-list">
      <table class="modern-table">
        <thead><tr><th>No SCR</th><th>BC client</th><th>Date</th><th>Échéance</th><th>Client</th><th>Objet</th><th>Montant TTC</th><th>Statut</th><th>Pièce</th><th>Actions</th></tr></thead>
        <tbody>
          ${orders.map((order) => {
            const invoice = state.invoices.find((item) => item.id === order.invoiceId || item.purchaseOrderId === order.id);
            return `
              <tr>
                <td><strong>${escapeHtml(order.poNumber)}</strong></td>
                <td>${escapeHtml(order.clientOrderNumber)}${order.quoteId ? `<div class="muted">Devis lié</div>` : ""}</td>
                <td>${escapeHtml(formatDate(order.orderDate || order.createdAt))}</td>
                <td>${escapeHtml(order.dueDate ? formatDate(order.dueDate) : "-")}<div>${purchaseOrderDuePill(order)}</div></td>
                <td>${escapeHtml(order.client)}<div class="muted">${escapeHtml(order.contactEmail || "")}</div></td>
                <td><strong>${escapeHtml(order.subject || "-")}</strong><div class="muted">${escapeHtml(order.siteAddress || "")}</div>${order.comments ? `<div class="muted">${escapeHtml(order.comments.slice(0, 90))}${order.comments.length > 90 ? "..." : ""}</div>` : ""}</td>
                <td>${formatMoney(order.amount)}</td>
                <td>${purchaseOrderStatusPill(order.status)}</td>
                <td>${order.attachmentUrl ? `<a href="${escapeHtml(order.attachmentUrl)}" target="_blank" rel="noopener">Ouvrir</a>` : `<span class="muted">Aucune</span>`}</td>
                <td>
                  <div class="row-actions financial-row-actions">
                    <button class="secondary" data-edit-purchase-order="${escapeHtml(order.id)}">Modifier</button>
                    ${invoice ? `<button class="secondary" data-edit-invoice="${escapeHtml(invoice.id)}">Facture</button>` : `<button class="secondary" data-create-invoice-from-purchase-order="${escapeHtml(order.id)}">Créer facture</button>`}
                  </div>
                </td>
              </tr>
            `;
          }).join("") || `<tr><td colspan="10">Aucun bon de commande.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function accountingInvoicesHtml() {
  const acceptedQuotes = state.quotes.filter((quote) => quote.status === "Accepte");
  const uninvoicedQuotes = acceptedQuotes.filter((quote) => !state.invoices.some((invoice) => invoice.quoteId === quote.id));
  const editInvoice = state.invoices.find((invoice) => invoice.id === state.invoiceEditId);
  const showInvoiceBuilder = state.invoiceEditId === "new-accounting" || Boolean(editInvoice);
  if (showInvoiceBuilder) return `<button type="button" class="secondary" data-financial-back="invoices">Retour aux factures</button><section class="financial-editor-shell" id="invoiceModule">${invoiceBuilderHtml()}</section>`;
  return `
    ${financialDocumentListHtml("invoices")}
    <details class="financial-pending-quotes"><summary>Devis acceptés à facturer (${uninvoicedQuotes.length})</summary>
      <div class="financial-side-panel stack">
        <div class="financial-card-head">
          <div>
            <strong>Devis acceptés à facturer</strong>
            <span>La facture est générée depuis le devis, sans ressaisie.</span>
          </div>
        </div>
        <div class="action-center-list">
          ${uninvoicedQuotes.map((quote) => `
            <article class="action-card warn">
              <div>
                <strong>${escapeHtml(quote.quoteNumber)}</strong>
                <span>${escapeHtml(quote.client)}</span>
                <p>${escapeHtml(quote.subject)} · ${quoteAmountLabel(quote)}</p>
              </div>
              <button type="button" data-create-invoice-from-quote="${escapeHtml(quote.id)}">Generer facture</button>
            </article>
          `).join("") || `<div class="muted">Aucun devis accepte en attente de facture.</div>`}
        </div>
      </div>
    </details>
  `;
}

function accountingPaymentsHtml() {
  const invoices = filteredAccountingInvoices();
  const editInvoice = state.invoices.find((invoice) => invoice.id === state.invoiceEditId);
  return `
    <div class="financial-list-head">
      <div>
        <span class="section-kicker">Encaissements</span>
        <h3>Encaissements</h3>
        <p>Ouvrez une facture pour saisir un paiement, une date de dépôt ou une décharge client.</p>
      </div>
    </div>
    <div class="table-wrap modern-table-wrap financial-document-list">
      <table class="modern-table payment-followup-table">
        <thead><tr><th>Facture</th><th>Client</th><th>Total TTC</th><th>Payé</th><th>Solde</th><th>Progression</th><th>Statut</th><th></th></tr></thead>
        <tbody>
          ${invoices.map((invoice) => `
            <tr>
              <td><strong>${escapeHtml(invoice.invoiceNumber)}</strong><div class="muted">${escapeHtml(invoice.issueDate || "-")}</div></td>
              <td>${escapeHtml(invoice.client)}<div class="muted">${escapeHtml(invoice.subject || "")}</div></td>
              <td>${formatMoney(invoice.total)}</td>
              <td>${formatMoney(invoice.paidAmount)}</td>
              <td><strong>${formatMoney(invoice.balance)}</strong></td>
              <td>
                <div class="payment-progress"><span style="width: ${Math.min(100, Math.max(0, Number(invoice.paymentPercent || 0)))}%"></span></div>
                <small>${Math.round(Number(invoice.paymentPercent || 0))}% encaissé</small>
              </td>
              <td>${financialStatusPill(invoice.status)}</td>
              <td><button type="button" class="secondary" data-edit-invoice="${escapeHtml(invoice.id)}">Modifier / encaisser</button></td>
            </tr>
          `).join("") || `<tr><td colspan="8">Aucune facture à suivre pour le moment.</td></tr>`}
        </tbody>
      </table>
    </div>
    ${editInvoice ? `<section class="financial-editor-shell" id="invoiceModule">${invoiceBuilderHtml()}</section>` : ""}
  `;
}

function accountingUnpaidHtml() {
  const invoices = filteredAccountingInvoices().filter((invoice) => Number(invoice.balance || 0) > 0);
  return `
    <div class="financial-list-head">
      <div>
        <span class="section-kicker">Recouvrement</span>
        <h3>Factures impayées</h3>
        <p>${invoices.length} facture(s) avec un solde restant. Cliquez pour ouvrir la facture et enregistrer le règlement.</p>
      </div>
    </div>
    <div class="table-wrap modern-table-wrap financial-document-list">
      <table class="modern-table payment-followup-table">
        <thead><tr><th>Facture</th><th>Client</th><th>Échéance</th><th>Solde</th><th>Statut</th><th></th></tr></thead>
        <tbody>
          ${invoices.map((invoice) => `
            <tr>
              <td><strong>${escapeHtml(invoice.invoiceNumber)}</strong><div class="muted">${escapeHtml(invoice.issueDate || "-")}</div></td>
              <td>${escapeHtml(invoice.client)}<div class="muted">${escapeHtml(invoice.subject || "")}</div></td>
              <td>${escapeHtml(invoice.dueDate || "-")}</td>
              <td><strong>${formatMoney(invoice.balance)}</strong></td>
              <td>${financialStatusPill(invoice.status)}</td>
              <td><button type="button" class="secondary" data-edit-invoice="${escapeHtml(invoice.id)}">Ouvrir la facture</button></td>
            </tr>
          `).join("") || `<tr><td colspan="6">Aucune facture impayée.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function accountingSparePartsHtml() {
  const lowStock = state.spareParts.filter((part) => part.isLowStock);
  return `
    <section class="stock-workspace">
      <details class="stock-create">
      <summary>Ajouter un article</summary>
      <form class="form-grid" id="sparePartForm">
        <strong>Nouvel article en stock</strong>
        <label>Reference<input name="reference" required placeholder="SCR-EXT-JOINT"></label>
        <label>Designation<input name="designation" required placeholder="Joint tete extincteur"></label>
        <label>Description / caractéristiques techniques<textarea name="description" rows="3" maxlength="4000"></textarea></label>
        <label>Compatibilite<input name="compatibility" placeholder="Extincteur, RIA, SSI..."></label>
        <label>Fournisseur<input name="supplier" placeholder="Nom fournisseur"></label>
        <label>Prix achat<input name="purchasePrice" type="number" min="0" step="0.01" value="0"></label>
        <label>Prix vente<input name="salePrice" type="number" min="0" step="0.01" value="0"></label>
        <label>Stock<input name="stockQty" type="number" min="0" step="1" value="0"></label>
        <label>Seuil alerte<input name="alertThreshold" type="number" min="0" step="1" value="0"></label>
        <button type="submit">Ajouter l’article</button>
        <p id="sparePartMessage"></p>
      </form>
      </details>
      <div class="stock-list stack">
        <div class="toolbar"><strong>Articles en stock</strong><span class="muted">${state.spareParts.length} article(s) · ${lowStock.length} alerte(s) stock</span></div>
        <div class="stock-filters">
          <label>Recherche<input type="search" id="stockSearch" placeholder="Référence, désignation, fournisseur…"></label>
          <label>Disponibilité<select id="stockAvailability"><option value="all">Tous les articles</option><option value="available">En stock</option><option value="low">Sous le seuil d’alerte</option><option value="empty">Stock nul</option></select></label>
          <span id="stockResults" class="muted" role="status">${state.spareParts.length} article(s)</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Reference</th><th>Designation</th><th>Compatibilite</th><th>Fournisseur</th><th>Achat</th><th>Vente</th><th>Disponible</th><th>Quarantaine</th><th>Seuil</th></tr></thead>
            <tbody>
              ${state.spareParts.map((part) => `
                <tr data-stock-row data-stock-search="${escapeHtml([part.reference, part.designation, part.compatibility, part.supplier].filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())}" data-stock-qty="${Number(part.stockQty || 0)}" data-stock-low="${Boolean(part.isLowStock)}">
                  <td>${escapeHtml(part.reference)}</td>
                  <td>${escapeHtml(part.designation)}${part.description ? `<div class="muted" style="white-space:pre-wrap;overflow-wrap:anywhere">${escapeHtml(part.description)}</div>` : ''}</td>
                  <td>${escapeHtml(part.compatibility || "-")}</td>
                  <td>${escapeHtml(part.supplier || "-")}</td>
                  <td>${formatMoney(part.purchasePrice || 0)}</td>
                  <td>${formatMoney(part.salePrice || 0)}</td>
                  <td><span class="eaie-risk ${part.isLowStock ? "bad" : "ok"}">${escapeHtml(String(part.stockQty || 0))}</span></td>
                  <td>${escapeHtml(String(part.quarantineQty || 0))}</td>
                  <td>${escapeHtml(String(part.alertThreshold || 0))}</td>
                </tr>
              `).join("")}
              <tr id="stockEmpty" ${state.spareParts.length ? 'hidden' : ''}><td colspan="9">Aucun article ne correspond à la sélection.</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `;
}

function accountingDossierEventsHtml() {
  return `
    <div class="toolbar">
      <strong>Centre de suivi des dossiers</strong>
      <span class="muted">Chronologie automatique: devis, atelier, factures, paiements et stock.</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Date</th><th>Dossier</th><th>Action</th><th>Utilisateur</th><th>Detail</th></tr></thead>
        <tbody>
          ${state.dossierEvents.map((event) => `
            <tr>
              <td>${escapeHtml(formatDateTime(event.eventAt))}</td>
              <td>${escapeHtml(event.dossierType)}<div class="muted">${escapeHtml(event.dossierId)}</div></td>
              <td>${escapeHtml(event.action)}</td>
              <td>${escapeHtml(event.userEmail || "-")}</td>
              <td>${escapeHtml(event.detail || "-")}</td>
            </tr>
          `).join("") || `<tr><td colspan="5">Aucun evenement enregistre pour le moment.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function receiptLineHtml() {
  return `<tr data-receipt-line>
    <td><select name="partId" aria-label="Article" required><option value="">Choisir un article</option>${state.spareParts.map(part => `<option value="${escapeHtml(part.id)}">${escapeHtml(part.reference)} — ${escapeHtml(part.designation)}</option>`).join('')}</select><label>Description / caractéristiques techniques<textarea name="description" rows="3" maxlength="4000"></textarea></label></td>
    <td><input name="quantity" aria-label="Quantité" type="number" min="0.001" step="0.001" required value="1"></td>
    <td><input name="accepted" aria-label="Accepté" type="number" min="0" step="0.001" required value="1"></td>
    <td><input name="quarantine" aria-label="Quarantaine" type="number" min="0" step="0.001" required value="0"></td>
    <td><input name="rejected" aria-label="Refusé" type="number" min="0" step="0.001" required value="0"></td>
    <td><input name="unitPrice" aria-label="Prix achat HT" type="number" min="0" step="0.01" required value="0"></td>
    <td><input name="lot" aria-label="Lot" maxlength="160"></td>
    <td><textarea name="serialNumbers" aria-label="Numéros de série" rows="2" maxlength="4000"></textarea></td>
    <td><textarea name="observations" aria-label="Réserves de réception" rows="2" maxlength="2000"></textarea></td>
    <td><button type="button" class="secondary" data-remove-receipt-line aria-label="Retirer la ligne" title="Retirer la ligne">×</button></td></tr>`;
}

function accountingReceiptsHtml() {
  if (state.stockReceipts === null) return '<section id="receiptsModule"><p>Chargement des réceptions…</p><p id="receiptsLoadError" role="status"></p></section>';
  return `<section id="receiptsModule">
    <form id="receiptForm" class="stack">
      <h3>Nouvelle réception</h3>
      <div class="form-grid">
        <label>Fournisseur<select name="supplierId" required><option value="">Choisir un fournisseur</option>${state.suppliers.filter(s => s.active).map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('')}</select></label>
        <label>Bon de livraison<input name="deliveryReference" required maxlength="160"></label>
        <label>Date de réception<input name="receiptDate" type="date" required value="${new Date().toISOString().slice(0,10)}"></label>
        <label>Emplacement de stockage<input name="location" maxlength="300"></label>
      </div>
      <div class="table-wrap"><table class="receipt-lines"><thead><tr><th>Article</th><th>Reçu</th><th>Accepté</th><th>Quarantaine</th><th>Refusé</th><th>P.U. achat HT</th><th>Lot</th><th>N° de série</th><th>Réserves</th><th></th></tr></thead><tbody id="receiptLines">${receiptLineHtml()}</tbody></table></div>
      <div class="row-actions"><button type="button" class="secondary" id="addReceiptLine">Ajouter une ligne</button><button type="button" class="secondary" id="chooseReceiptCatalog">Choisir dans le catalogue SCR</button><button type="button" class="secondary" id="openStockArticles">Articles en stock</button></div>
      <label>Commentaires<textarea name="notes" maxlength="4000"></textarea></label>
      <label>Bon de livraison / facture fournisseur<input id="receiptAttachments" type="file" accept="application/pdf,image/png,image/jpeg" multiple></label><div id="receiptExistingAttachments"></div>
      <div class="row-actions"><button type="submit">Enregistrer le brouillon</button></div><p id="receiptMessage" role="status"></p>
    </form>
    <h3>Réceptions enregistrées</h3><p id="receiptsLoadError" role="status"></p>
    ${state.stockReceipts === null ? '<p>Chargement…</p>' : `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Fournisseur</th><th>Bon de livraison</th><th>Lignes</th><th>Statut</th><th>Actions</th></tr></thead><tbody>${state.stockReceipts.map(r => `<tr><td>${escapeHtml(r.receiptDate)}</td><td>${escapeHtml(r.supplierName)}</td><td>${escapeHtml(r.deliveryReference)}</td><td>${r.lines.length}</td><td>${escapeHtml(r.status)}</td><td><div class="row-actions"><button type="button" class="secondary" data-view-receipt="${escapeHtml(r.id)}">Voir</button>${r.status === 'Brouillon' ? `<button type="button" data-validate-receipt="${escapeHtml(r.id)}">Valider l’entrée en stock</button><button type="button" class="secondary" data-cancel-receipt="${escapeHtml(r.id)}">Annuler</button>` : ''}</div></td></tr>`).join('') || '<tr><td colspan="6">Aucune réception</td></tr>'}</tbody></table></div>`}
    <div class="row-actions"><button type="button" class="secondary" data-receipt-page="-1" ${state.stockReceiptPage <= 1 ? 'disabled' : ''}>Précédent</button><span>Page ${state.stockReceiptPage} · ${state.stockReceiptTotal} réception(s)</span><button type="button" class="secondary" data-receipt-page="1" ${state.stockReceiptPage*25 >= state.stockReceiptTotal ? 'disabled' : ''}>Suivant</button></div>
  </section>`;
}

async function openReceiptCatalog() {
  const dialog = document.createElement('dialog');
  dialog.className = 'report-comparison-dialog receipt-catalog-dialog';
  dialog.innerHTML = `<form class="stack"><div class="toolbar"><h3>Catalogue SCR</h3><button type="button" class="secondary" data-close>Fermer</button></div>
    <label>Recherche<input type="search" name="search" placeholder="Référence ou désignation"></label>
    <label>Article<select name="catalogItemId" required><option value="">Chargement…</option></select></label>
    <label data-classify hidden><input type="checkbox" name="product"> Cet article est une marchandise stockable, pas une prestation</label>
    <label data-match hidden>Article déjà présent en stock<select name="partId"><option value="">Confirmer le rapprochement</option></select></label>
    <button type="submit" disabled>Ajouter à la réception</button><p role="status"></p></form>`;
  document.body.append(dialog); dialog.showModal();
  dialog.addEventListener('close', () => dialog.remove());
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  const form = dialog.querySelector('form'), select = form.elements.catalogItemId;
  const message = form.querySelector('[role=status]'), submit = form.querySelector('[type=submit]');
  let items = [];
  const updateSelection = () => {
    const item = items.find(i => i.id === select.value);
    form.querySelector('[data-classify]').hidden = !item || item.itemKind === 'product';
    form.elements.product.checked = false;
    const matches = item ? state.spareParts.filter(p =>
      (item.reference && p.reference.toLowerCase() === item.reference.toLowerCase()) ||
      p.designation.trim().toLowerCase() === item.name.trim().toLowerCase()) : [];
    form.querySelector('[data-match]').hidden = !matches.length;
    form.elements.partId.innerHTML = '<option value="">Confirmer le rapprochement</option>' + matches.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.reference)} — ${escapeHtml(p.designation)}</option>`).join('');
    submit.disabled = !item;
  };
  const filter = () => {
    const query = form.elements.search.value.trim().toLocaleLowerCase();
    select.innerHTML = '<option value="">Choisir un article</option>' + items.filter(i => i.itemKind !== 'service' && `${i.reference} ${i.name}`.toLocaleLowerCase().includes(query)).map(i => `<option value="${escapeHtml(i.id)}">${escapeHtml(i.reference || '')} — ${escapeHtml(i.name)}${i.itemKind ? '' : ' (à classer)'}</option>`).join('');
    updateSelection();
  };
  form.elements.search.oninput = filter; select.onchange = updateSelection;
  try { items = (await api('/api/catalog')).items; filter(); }
  catch (error) { message.textContent = error.message; }
  form.onsubmit = async event => {
    event.preventDefault();
    const item = items.find(i => i.id === select.value);
    if (!item) return;
    if (item.itemKind !== 'product' && !form.elements.product.checked) {
      message.textContent = 'Confirmez que cet article est une marchandise stockable.'; return;
    }
    submit.disabled = true; message.textContent = '';
    try {
      if (item.itemKind !== 'product') {
        await api(`/api/catalog/${encodeURIComponent(item.id)}`, { method: 'PATCH', body: JSON.stringify({ itemKind: 'product' }) });
        item.itemKind = 'product';
      }
      const { part } = await api('/api/stock-catalog-link', { method: 'POST', body: JSON.stringify({ catalogItemId: item.id, partId: form.elements.partId.value }) });
      if (!state.spareParts.some(p => p.id === part.id)) state.spareParts.push(part);
      // Update only option lists: preserve quantities, attachments and unsaved receipt fields.
      document.querySelectorAll('#receiptLines [name=partId]').forEach(input => {
        if (![...input.options].some(o => o.value === part.id)) input.add(new Option(`${part.reference} — ${part.designation}`, part.id));
      });
      let row = [...document.querySelectorAll('#receiptLines tr')].find(r => !r.querySelector('[name=partId]').value);
      if (!row) { document.querySelector('#receiptLines').insertAdjacentHTML('beforeend', receiptLineHtml()); row = document.querySelector('#receiptLines tr:last-child'); }
      row.querySelector('[name=partId]').value = part.id;
      row.querySelector('[name=description]').value = item.description || part.description || '';
      row.querySelector('[name=unitPrice]').value = part.purchasePrice || 0;
      dialog.close();
    } catch (error) { message.textContent = error.message; submit.disabled = false; }
  };
}

async function loadStockReceipts() {
  const result = await api(`/api/stock-receipts?page=${state.stockReceiptPage}`);
  state.stockReceipts = result.receipts;
  state.stockReceiptTotal = result.total;
}

function bindStockReceipts() {
  if (!document.querySelector('#receiptsModule')) return;
  if (state.stockReceipts === null) { loadStockReceipts().then(() => {
    if (state.accountingTab === 'receptions') renderAccounting();
  }).catch(error => { const el = document.querySelector('#receiptsLoadError'); if (el) el.textContent = error.message; });
    return;
  }
  if (!document.querySelector('#receiptForm')) return;
  let editing = null;
  let attachments = [];
  document.querySelector('#receiptLines').onchange = event => {
    if (event.target.name !== 'partId') return;
    const part = state.spareParts.find(p => p.id === event.target.value);
    event.target.closest('tr').querySelector('[name=description]').value = part?.description || '';
  };
  document.querySelector('#chooseReceiptCatalog').onclick = openReceiptCatalog;
  document.querySelector('#addReceiptLine').onclick = () => document.querySelector('#receiptLines').insertAdjacentHTML('beforeend', receiptLineHtml());
  document.querySelector('#receiptLines').onclick = event => {
    if (event.target.closest('[data-remove-receipt-line]')) event.target.closest('tr').remove();
  };
  document.querySelector('#receiptLines').oninput = event => {
    if (event.target.name !== 'quantity') return;
    const row = event.target.closest('tr');
    row.querySelector('[name=accepted]').value = Math.max(0, Number(event.target.value) - Number(row.querySelector('[name=quarantine]').value) - Number(row.querySelector('[name=rejected]').value));
  };
  document.querySelector('#openStockArticles').onclick = () => {
    if (!confirm('Quitter la réception non enregistrée pour ouvrir les articles en stock ?')) return;
    state.accountingTab = 'pieces'; renderAccounting();
  };
  document.querySelector('#receiptForm').onsubmit = async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('[type=submit]'); button.disabled = true;
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    payload.lines = [...document.querySelectorAll('[data-receipt-line]')].map(row => Object.fromEntries([...row.querySelectorAll('[name]')].map(input => [input.name, input.value])));
    try {
      const files = [...document.querySelector('#receiptAttachments').files];
      if (files.length + attachments.length > 3 || files.reduce((n,f) => n + f.size,0) > 5*1024*1024) throw new Error('Trois pièces jointes maximum, 5 Mo au total');
      payload.attachments = [...attachments, ...await Promise.all(files.map(file => new Promise((resolve,reject) => {
        const reader = new FileReader(); reader.onload = () => resolve({name:file.name,data:reader.result}); reader.onerror = () => reject(new Error('Lecture du fichier impossible')); reader.readAsDataURL(file);
      })))];
      if (editing) payload.updatedAt = editing.updatedAt;
      await api(editing ? `/api/stock-receipts/${encodeURIComponent(editing.id)}` : '/api/stock-receipts', { method:editing ? 'PATCH' : 'POST', body:JSON.stringify(payload) });
      state.stockReceiptPage = 1; await loadStockReceipts(); renderAccounting();
    } catch (error) { document.querySelector('#receiptMessage').textContent = error.message; button.disabled = false; }
  };
  document.querySelectorAll('[data-receipt-page]').forEach(button => button.onclick = async () => {
    try { state.stockReceiptPage += Number(button.dataset.receiptPage); await loadStockReceipts(); renderAccounting(); }
    catch (error) { alert(error.message); }
  });
  document.querySelectorAll('[data-validate-receipt], [data-cancel-receipt]').forEach(button => button.onclick = async () => {
    const id = button.dataset.validateReceipt || button.dataset.cancelReceipt;
    const action = button.dataset.validateReceipt ? 'validate' : 'cancel';
    if (!confirm(action === 'validate' ? 'Valider définitivement cette réception et augmenter le stock ?' : 'Annuler ce brouillon sans mouvement de stock ?')) return;
    button.disabled = true;
    try {
      await api(`/api/stock-receipts/${encodeURIComponent(id)}/${action}`, { method:'POST', body:'{}' });
      await loadStockReceipts(); state.spareParts = (await api('/api/spare-parts')).parts; renderAccounting();
    } catch (error) { alert(error.message); button.disabled = false; }
  });
  document.querySelectorAll('[data-view-receipt]').forEach(button => button.onclick = async () => {
    try {
    const {receipt:r} = await api(`/api/stock-receipts/${encodeURIComponent(button.dataset.viewReceipt)}`);
    const dialog = document.createElement('dialog'); dialog.className = 'report-comparison-dialog';
    dialog.innerHTML = `<h2>Réception ${escapeHtml(r.deliveryReference)}</h2><p>${escapeHtml(r.supplierName)} · ${escapeHtml(r.receiptDate)} · ${escapeHtml(r.status)}</p><p>${escapeHtml(r.location)} · ${escapeHtml(r.notes)}</p><div class="table-wrap"><table><thead><tr><th>Article</th><th>Qté</th><th>Achat HT</th><th>Lot / séries</th><th>Réserves</th></tr></thead><tbody>${r.lines.map(line => `<tr><td>${escapeHtml(line.reference)} — ${escapeHtml(line.designation)}</td><td>${line.quantity}</td><td>${formatMoney(line.unitPrice)}</td><td>${escapeHtml(line.lot)}<br>${escapeHtml(line.serialNumbers)}</td><td>${escapeHtml(line.observations)}</td></tr>`).join('')}</tbody></table></div><form method="dialog"><button>Fermer</button></form>`;
    const detail = document.createElement('div');
    for (const line of r.lines.filter(line => line.description)) {
      const block = document.createElement('p');
      block.style.whiteSpace = 'pre-wrap';
      block.textContent = `${line.designation} — Description / caractéristiques techniques\n${line.description}`;
      dialog.insertBefore(block, dialog.querySelector('form'));
    }
    detail.innerHTML = `<h3>Contrôle de réception</h3>${r.lines.map(line => `<p>${escapeHtml(line.designation)} : ${line.accepted ?? line.quantity} accepté(s), ${line.quarantine || 0} en quarantaine, ${line.rejected || 0} refusé(s)</p>`).join('')}`;
    for (const file of r.attachments || []) {
      const link = document.createElement('a'); link.textContent = file.name; link.href = file.data; link.download = file.name; detail.append(link,document.createElement('br'));
    }
    if (r.status === 'Brouillon') {
      const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = 'Modifier le brouillon';
      edit.onclick = () => {
        editing = r; attachments = [...(r.attachments || [])];
        const form = document.querySelector('#receiptForm'); form.querySelector('h3').textContent = `Modifier ${r.deliveryReference}`;
        for (const key of ['supplierId','deliveryReference','receiptDate','location','notes']) form.elements[key].value = r[key] || '';
        const rows = document.querySelector('#receiptLines'); rows.innerHTML = r.lines.map(() => receiptLineHtml()).join('');
        [...rows.children].forEach((row,index) => row.querySelectorAll('[name]').forEach(input => { input.value = r.lines[index][input.name] ?? (input.name === 'accepted' ? r.lines[index].quantity : input.type === 'number' ? 0 : ''); }));
        const list = document.querySelector('#receiptExistingAttachments'); list.replaceChildren();
        attachments.forEach(file => { const remove = document.createElement('button'); remove.type='button'; remove.className='secondary'; remove.textContent=`Retirer ${file.name}`; remove.onclick=()=>{attachments=attachments.filter(f=>f!==file);remove.remove();};list.append(remove); });
        dialog.close(); form.scrollIntoView({behavior:'smooth',block:'start'});
      }; detail.append(edit);
    }
    if (r.status === 'Validée') {
      const form = document.createElement('form');
      form.innerHTML = `<h3>Retour fournisseur</h3><label>Article<select name="lineIndex">${r.lines.map((line,i) => `<option value="${i}">${escapeHtml(line.designation)} · ${escapeHtml(line.lot || 'Sans lot')}</option>`).join('')}</select></label><label>Origine<select name="bucket"><option value="accepted">Stock disponible</option><option value="quarantine">Quarantaine</option></select></label><label>Quantité<input name="quantity" type="number" min="0.001" step="0.001" required></label><label>Motif<textarea name="reason" required maxlength="2000"></textarea></label><button>Enregistrer le retour</button><p role="status"></p>`;
      form.onsubmit = async event => { event.preventDefault(); if (!confirm('Confirmer le retour et déduire cette quantité du stock ?')) return; const submit=form.querySelector('button');submit.disabled=true;try {await api(`/api/stock-receipts/${encodeURIComponent(r.id)}/return`,{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});state.spareParts=(await api('/api/spare-parts')).parts;dialog.close();await loadStockReceipts();renderAccounting();}catch(error){form.querySelector('[role=status]').textContent=error.message;submit.disabled=false;} };
      detail.append(form);
      const history=document.createElement('div');history.innerHTML=`<h3>Retours enregistrés</h3>${r.returns.map(item=>`<p>${escapeHtml(item.createdAt.slice(0,10))} · ${escapeHtml(r.lines[item.lineIndex]?.designation || '')} · ${item.quantity} · ${escapeHtml(item.reason)}</p>`).join('') || '<p>Aucun retour</p>'}`;detail.append(history);
    }
    dialog.insertBefore(detail,dialog.lastElementChild);
    dialog.addEventListener('close', () => dialog.remove()); document.body.append(dialog); dialog.showModal();
    } catch (error) { alert(error.message); }
  });
}

function accountingSuppliersHtml() {
  const suppliers = filteredAccountingSuppliers();
  const editing = state.suppliers.find(supplier => supplier.id === state.supplierEditId);
  return `
    <section class="grid">
      <form class="panel stack span-4" id="supplierForm">
        <strong>${editing ? "Modifier le fournisseur" : "Nouveau fournisseur"}</strong>
        <label>Nom<input name="name" required></label>
        <label>Contact<input name="contactName"></label>
        <label>Telephone<input name="phone"></label>
        <label>Email<input name="email" type="email"></label>
        <label>Categorie<input name="category" placeholder="Extincteurs, pieces, transport..."></label>
        <label>Adresse<textarea name="address"></textarea></label>
        <button type="submit">${editing ? "Enregistrer les modifications" : "Ajouter fournisseur"}</button>
        ${editing ? '<button type="button" class="secondary" id="cancelSupplierEdit">Annuler</button>' : ''}
        <p id="supplierMessage"></p>
      </form>
      <div class="span-8 table-wrap"><table><thead><tr><th>Code</th><th>Nom</th><th>Contact</th><th>Téléphone</th><th>Catégorie</th><th>Action</th></tr></thead><tbody>${suppliers.map(supplier => `<tr><td>${escapeHtml(supplier.supplierCode)}</td><td>${escapeHtml(supplier.name)}</td><td>${escapeHtml(supplier.contactName || '-')}</td><td>${escapeHtml(supplier.phone || '-')}</td><td>${escapeHtml(supplier.category || '-')}</td><td><button type="button" class="secondary" data-edit-supplier="${escapeHtml(supplier.id)}">Modifier</button></td></tr>`).join('')}</tbody></table></div>
    </section>
  `;
}

function accountingExpensesHtml() {
  const expenses = filteredAccountingExpenses();
  const editing = state.expenseEditing;
  const v = key => escapeHtml(editing?.[key] ?? '');
  const pages = Math.max(1, Math.ceil(expenses.length / 25));
  state.expensePage = Math.max(1, Math.min(state.expensePage, pages));
  const rows = expenses.slice((state.expensePage - 1) * 25, state.expensePage * 25);
  return `
    <section class="expense-layout">
      <form class="panel stack span-4" id="expenseForm">
        <strong>${editing ? `Dépense ${escapeHtml(editing.expenseNumber)}` : 'Nouvelle dépense'}</strong>
        <label>Fournisseur
          <select name="supplierId">
            <option value="">Bénéficiaire libre</option>
            ${state.suppliers.map((supplier) => `<option value="${escapeHtml(supplier.id)}" ${supplier.id === editing?.supplierId ? 'selected' : ''}>${escapeHtml(supplier.name)}</option>`).join("")}
          </select>
        </label>
        <label>Bénéficiaire<input name="supplierName" value="${v('supplierName')}"></label>
        <label>Référence facture / reçu<input name="reference" maxlength="160" value="${v('reference')}"></label>
        <label>Date<input name="expenseDate" type="date" required value="${editing?.expenseDate || new Date().toISOString().slice(0, 10)}"></label>
        <label>Échéance<input name="dueDate" type="date" value="${v('dueDate')}"></label>
        <label>Catégorie<input name="category" list="expenseCategories" value="${v('category')}"></label>
        <datalist id="expenseCategories">${['Achats','Carburant','Transport','Sous-traitance','Fournitures','Loyer','Téléphone / Internet','Autres'].map(c=>`<option value="${c}">`).join('')}</datalist>
        <label>Motif<textarea name="description" required>${v('description')}</textarea></label>
        <label>Montant HT / hors taxe (FCFA)<input name="subtotal" type="number" required min="1" step="1" value="${editing?.subtotal ?? ''}"></label>
        <label>TVA
          <select name="taxRate"><option value="0" ${!editing?.taxRate ? 'selected' : ''}>Sans TVA</option><option value="0.18" ${Number(editing?.taxRate) === 0.18 ? 'selected' : ''}>TVA 18%</option>${editing?.taxRate && ![0,.18].includes(Number(editing.taxRate)) ? `<option value="${Number(editing.taxRate)}" selected>${Number(editing.taxRate)*100}%</option>` : ''}</select>
        </label>
        <label>Total déjà réglé (FCFA)<input name="paidAmount" type="number" min="0" step="1" value="${editing?.paidAmount ?? 0}"></label>
        <label>Mode de règlement<select name="paymentMethod"><option value="">À renseigner</option>${['Caisse','Virement bancaire','Cheque','Mobile money','Carte'].map(m=>`<option value="${m}" ${editing?.paymentMethod === m ? 'selected' : ''}>${m === 'Cheque' ? 'Chèque' : m}</option>`).join('')}</select></label>
        <output id="expenseTotals" aria-live="polite"></output>
        <label>Client concerné<select name="clientId"><option value="">Dépense générale SCR</option>${state.clients.map(c=>`<option value="${escapeHtml(c.id)}" ${c.id===editing?.clientId?'selected':''}>${escapeHtml(c.name)}</option>`).join('')}</select></label>
        <label>Site / chantier<select name="siteId"><option value="">Aucun</option></select></label>
        <label>Commentaires<textarea name="notes">${v('notes')}</textarea></label>
        <label>Justificatifs<input id="expenseFiles" type="file" accept="application/pdf,image/jpeg,image/png" multiple></label>
        <div>${(editing?.attachments || []).map((a,i)=>`<button type="button" class="secondary" data-expense-file="${i}">${escapeHtml(a.name)}</button>`).join('')}</div>
        <button type="submit">${editing ? 'Enregistrer les modifications' : 'Enregistrer la dépense'}</button>
        ${editing ? '<button type="button" class="secondary" id="cancelExpenseEdit">Nouvelle dépense</button>' : ''}
        <p id="expenseMessage" role="status"></p>
        ${editing ? `<details><summary>Historique</summary>${(editing.history || []).slice().reverse().map(h=>`<p>${escapeHtml(h.at)} · ${escapeHtml(h.by)}<br>${escapeHtml(h.action)}${h.after ? ` · Total : ${formatMoney(h.after.total)} · Réglé : ${formatMoney(h.after.paidAmount)}` : ''}</p>`).join('') || '<p>Aucun historique antérieur.</p>'}</details>` : ''}
      </form>
      <div class="expense-list"><label>Paiement<select id="expensePaymentFilter">${[['','Tous'],['Non paye','À payer'],['Partiel','Partiellement réglées'],['Paye','Payées']].map(([value,label])=>`<option value="${value}" ${state.expensePaymentFilter===value?'selected':''}>${label}</option>`).join('')}</select></label>
      <div class="table-wrap"><table><thead><tr><th>N° / Date</th><th>Bénéficiaire / Motif</th><th>Référence</th><th>Total</th><th>Réglé</th><th>Solde</th><th>Paiement</th><th></th></tr></thead><tbody>${rows.map(e=>`<tr><td>${escapeHtml(e.expenseNumber)}<br>${escapeHtml(e.expenseDate)}</td><td>${escapeHtml(e.supplierName)}<br>${escapeHtml(e.description)}</td><td>${escapeHtml(e.reference || '-')}</td><td>${formatMoney(e.total)}</td><td>${formatMoney(e.paidAmount)}</td><td>${formatMoney(e.balance)}</td><td>${escapeHtml({'Paye':'Payée','Partiel':'Partielle','Non paye':'À payer'}[e.paymentStatus] || e.paymentStatus)}</td><td><button type="button" class="secondary" data-edit-expense="${escapeHtml(e.id)}">Ouvrir</button></td></tr>`).join('') || '<tr><td colspan="8">Aucune dépense.</td></tr>'}</tbody></table></div>
      <div><button type="button" class="secondary" data-expense-page="-1" ${state.expensePage<=1?'disabled':''}>Précédent</button> ${state.expensePage} / ${pages} · ${expenses.length} dépenses <button type="button" class="secondary" data-expense-page="1" ${state.expensePage>=pages?'disabled':''}>Suivant</button></div></div>
    </section>
  `;
}

function accountingExportHtml() {
  const rows = [
    ...state.invoices.map((invoice) => ["VENTE", invoice.invoiceNumber, invoice.issueDate, invoice.client, invoice.status, invoice.subtotal, invoice.tax, invoice.total, invoice.paidAmount, invoice.balance]),
    ...state.expenses.map((expense) => ["DEPENSE", expense.expenseNumber, expense.expenseDate, expense.supplierName, expense.paymentStatus, expense.subtotal, expense.tax, expense.total, expense.paidAmount, expense.balance])
  ];
  return `
    <div class="toolbar">
      <strong>Export comptable</strong>
      <button type="button" id="exportAccountingCsv">Exporter CSV</button>
    </div>
    ${tablePanel("Lignes comptables", rows.slice(0, 20).map((row) => [row[0], row[1], row[2], row[3], row[4], formatMoney(row[7]), formatMoney(row[9])]), ["Type", "Piece", "Date", "Tiers", "Statut", "Total", "Solde"])}
  `;
}

function accountingImportHtml() {
  const preview = state.accountingImport;
  const validRows = preview.mapped.filter((row) => row.valid);
  const selectedRows = accountingImportSelectedRows();
  const invalidRows = preview.mapped.filter((row) => !row.valid);
  const duplicates = preview.mapped.filter((row) => row.duplicate);
  const isClientImport = preview.kind === "clients";
  const isQuoteImport = preview.kind === "quotes";
  const visibleRows = preview.mapped.slice(0, isClientImport || isQuoteImport ? 500 : 120);
  const hiddenRowsCount = Math.max(0, preview.mapped.length - visibleRows.length);
  return `
    <section class="accounting-import-grid">
      <form class="panel stack accounting-import-panel" id="accountingImportForm">
        <div>
          <strong>Importer depuis Odoo / Excel</strong>
          <p class="muted">Chargez un export Odoo CSV ou le fichier Excel préparé pour SCR Gestion. Aucune donnée n'est créée avant validation.</p>
        </div>
        <label>Type de données
          <select id="accountingImportKind">
            ${[
              ["clients", "Clients / contacts"],
              ["catalog", "Articles catalogue"],
              ["invoices", "Factures clients"],
              ["quotes", "Devis"],
              ["payments", "Paiements"],
              ["suppliers", "Fournisseurs"],
              ["expenses", "Dépenses"]
            ].map(([value, label]) => `<option value="${value}" ${preview.kind === value ? "selected" : ""}>${label}</option>`).join("")}
          </select>
        </label>
        <label>Fichier CSV Odoo / Excel
          <input id="accountingImportFile" type="file" accept=".csv,.txt,.xlsx,.xls">
        </label>
        <div class="info-strip">
          <strong>Colonnes reconnues automatiquement</strong>
          <span>${escapeHtml(accountingImportColumnHelp(preview.kind))}</span>
        </div>
        <div class="row-actions">
          <button type="submit" ${preview.importing ? "disabled" : ""}>Analyser et prévisualiser</button>
          <button type="button" class="secondary" id="resetAccountingImport">Réinitialiser</button>
        </div>
        <p id="accountingImportMessage" class="${preview.message ? "muted" : ""}">${escapeHtml(preview.message || "")}</p>
      </form>
      <section class="panel stack">
        <div class="toolbar">
          <strong>Prévisualisation</strong>
          <span class="muted">${preview.fileName ? `${escapeHtml(preview.fileName)} · ${validRows.length} valide(s), ${selectedRows.length} sélectionnée(s), ${duplicates.length} doublon(s), ${invalidRows.length} à vérifier` : "Aucun fichier analysé."}</span>
          ${selectedRows.length ? `<button type="button" id="confirmAccountingImport" ${preview.importing ? "disabled" : ""}>${preview.importing ? "Import en cours..." : isClientImport ? `Importer les clients sélectionnés (${selectedRows.length})` : `Importer ${selectedRows.length} ligne(s)`}</button>` : ""}
        </div>
        ${isClientImport && preview.mapped.length ? `
          <div class="info-strip">
            <strong>Validation manuelle</strong>
            <span>Le bouton ci-dessous autorise seulement la ligne. Pour créer le client dans SCR Gestion, cliquez ensuite sur « Importer les clients sélectionnés ».</span>
          </div>
        ` : ""}
        ${hiddenRowsCount ? `
          <div class="info-strip">
            <strong>Affichage limité</strong>
            <span>${escapeHtml(hiddenRowsCount)} ligne(s) supplémentaire(s) ne sont pas affichées pour préserver la fluidité. Elles restent incluses dans l'analyse.</span>
          </div>
        ` : ""}
        <div class="table-wrap modern-table-wrap">
          <table class="modern-table">
            <thead><tr>${isClientImport ? "<th>Importer</th>" : ""}<th>Ligne</th><th>Référence</th><th>Tiers</th><th>Date</th><th>Montant</th><th>Statut</th><th>Contrôle</th>${isClientImport ? "<th>Décision</th>" : ""}</tr></thead>
            <tbody>
              ${visibleRows.map((row, index) => `
                <tr>
                  ${isClientImport ? `
                    <td>
                      <input type="checkbox" data-accounting-import-select="${index}" ${row.valid && row.selected !== false ? "checked" : ""} ${row.valid ? "" : "disabled"}>
                    </td>
                  ` : ""}
                  <td>${escapeHtml(row.sourceLine || index + 1)}</td>
                  <td>${escapeHtml(row.reference || "-")}</td>
                  <td>${escapeHtml(row.partner || "-")}</td>
                  <td>${escapeHtml(row.date || "-")}</td>
                  <td>${formatMoney(row.total || row.subtotal || row.amount || 0)}</td>
                  <td>${escapeHtml(row.status || "-")}</td>
                  <td><span class="eaie-risk ${row.valid ? "ok" : "bad"}">${escapeHtml(row.valid ? "Valide" : row.error || "Erreur")}</span></td>
                  ${isClientImport ? `
                    <td>
                      <div class="row-actions compact-actions">
                        ${row.canManualValidate ? `<button type="button" class="secondary" data-accounting-import-approve-client="${index}">Autoriser l'import client</button>` : ""}
                        ${!row.duplicate && row.partner ? `<button type="button" class="ghost danger" data-accounting-import-exclude="${index}">Exclure</button>` : ""}
                      </div>
                    </td>
                  ` : ""}
                </tr>
              `).join("") || `<tr><td colspan="${isClientImport ? 9 : 7}">Chargez un fichier CSV ou Excel pour voir la prévisualisation.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  `;
}

function accountingImportSelectedRows() {
  return state.accountingImport.mapped.filter((row) => row.valid && row.selected !== false);
}

function accountingImportColumnHelp(kind) {
  const guides = {
    invoices: "Référence/Number, Client/Customer, Date facture/Invoice Date, Échéance/Due Date, Objet/Label, Montant HT/Untaxed Amount, Total, Payé/Paid, Statut/Status.",
    clients: "Nom/Name, Email, Téléphone/Phone, Ville/City, Adresse/Address, Contact, Conditions de paiement.",
    catalog: "Référence/Default Code, Désignation/Name, Description, Catégorie, Unité, Prix de vente/List Price, Coût/Standard Price, Taxes.",
    quotes: "Référence/Number, Client/Customer, Date, Validité/Expiration, Objet/Subject, Montant HT/Untaxed Amount, Total, Statut/Status.",
    payments: "Facture/Invoice, Client/Customer, Date, Montant/Amount, Référence paiement/Payment Ref, Mode/Journal.",
    suppliers: "Nom/Name, Contact, Téléphone/Phone, Email, Adresse/Address, Catégorie/Category.",
    expenses: "Fournisseur/Supplier, Date, Catégorie/Category, Description/Label, Montant HT/Untaxed Amount, Total, Payé/Paid."
  };
  return guides[kind] || guides.invoices;
}

function normalizeSearchText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parseAccountingCsv(text) {
  const firstLine = String(text || "").split(/\r?\n/).find((line) => line.trim()) || "";
  const delimiterCounts = {
    ";": (firstLine.match(/;/g) || []).length,
    "\t": (firstLine.match(/\t/g) || []).length,
    ",": (firstLine.match(/,/g) || []).length
  };
  const delimiter = Object.entries(delimiterCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || ";";
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (char === '"' && inQuotes && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes && char === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (!inQuotes && (char === "\n" || char === "\r")) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  if (!rows.length) return { headers: [], rows: [] };
  const headers = rows[0].map((header) => header.trim());
  return {
    headers,
    rows: rows.slice(1).map((cells) => {
      const item = {};
      headers.forEach((header, index) => { item[header] = cells[index] || ""; });
      return item;
    })
  };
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
    script.src = "/scr-code/xlsx.full.min.js?v=20260712-import-moov-9";
    script.defer = true;
    script.dataset.xlsxLoader = "true";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Impossible de charger le lecteur Excel. Vérifiez la connexion puis réessayez."));
    document.head.appendChild(script);
  });
}

function parseAccountingWorkbook(file, buffer, kind) {
  if (!window.XLSX) throw new Error("La bibliothèque Excel n'est pas chargée. Rechargez la page puis réessayez.");
  const workbook = window.XLSX.read(buffer, { type: "array", cellDates: true });
  const preferredSheets = {
    clients: ["Contacts_import", "Contacts", "Clients", "Partners", "Sheet1"],
    catalog: ["Articles_import", "Produits_import", "Produits", "Products", "Articles", "Sheet1"],
    invoices: ["Factures_import", "Factures", "Invoices", "Sheet1"],
    quotes: ["Devis_import", "Devis", "Quotes", "Sheet1"],
    payments: ["Paiements_import", "Paiements", "Payments", "Sheet1"],
    suppliers: ["Fournisseurs_import", "Fournisseurs", "Suppliers", "Sheet1"],
    expenses: ["Depenses_import", "Dépenses_import", "Depenses", "Dépenses", "Expenses", "Sheet1"]
  };
  const sheetName = (preferredSheets[kind] || preferredSheets.invoices).find((name) => workbook.Sheets[name]) || workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const rows = window.XLSX.utils.sheet_to_json(worksheet, { defval: "", raw: false });
  const headers = rows.length ? Object.keys(rows[0]) : [];
  return { headers, rows, sheetName, fileName: file.name };
}

function detectAccountingImportKind(fileName, parsed, selectedKind) {
  const cleanName = normalizeSearchText(fileName);
  const headers = (parsed?.headers || []).map(normalizeSearchText);
  const hasHeader = (name) => headers.includes(normalizeSearchText(name));
  const looksLikeOdooContacts = (cleanName.includes("contact") || cleanName.includes("res.partner"))
    || (hasHeader("name") && hasHeader("country_id") && hasHeader("type"))
    || (hasHeader("email") && hasHeader("phone") && hasHeader("city"));
  if (looksLikeOdooContacts) return "clients";
  const looksLikeOdooSaleOrder = cleanName.includes("sale.order")
    || cleanName.includes("bon de commande")
    || (hasHeader("partner_id") && hasHeader("date_order") && hasHeader("order_line/name"));
  if (looksLikeOdooSaleOrder) return "quotes";
  return selectedKind || "clients";
}

function importValue(row, aliases) {
  const normalizedAliases = aliases.map(normalizeSearchText);
  const key = Object.keys(row).find((header) => normalizedAliases.includes(normalizeSearchText(header)));
  if (key) return row[key];
  const fuzzyKey = Object.keys(row).find((header) => normalizedAliases.some((alias) => normalizeSearchText(header).includes(alias)));
  return fuzzyKey ? row[fuzzyKey] : "";
}

function importNumber(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const cleaned = String(value ?? "")
    .replace(/\u00a0|\u202f/g, "")
    .replace(/\s/g, "")
    .replace(/[^\d,.-]/g, "")
    .replace(/,(?=\d{1,2}$)/, ".")
    .replace(/,/g, "");
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : 0;
}

function importDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "number" && Number.isFinite(value) && value > 25000) {
    const excelEpoch = Date.UTC(1899, 11, 30);
    return new Date(excelEpoch + value * 86400000).toISOString().slice(0, 10);
  }
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const match = raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (!match) return raw.slice(0, 10);
  const year = match[3].length === 2 ? `20${match[3]}` : match[3];
  return `${year}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
}

function mapAccountingImport(kind, rows) {
  const normalizedRows = kind === "quotes" ? normalizeQuoteImportRows(rows) : rows;
  const mapped = normalizedRows.map((row) => {
    if (kind === "clients") return mapClientImportRow(row);
    if (kind === "catalog") return mapCatalogImportRow(row);
    if (kind === "suppliers") return mapSupplierImportRow(row);
    if (kind === "expenses") return mapExpenseImportRow(row);
    if (kind === "payments") return mapPaymentImportRow(row);
    if (kind === "quotes") return mapQuoteImportRow(row);
    return mapInvoiceImportRow(row);
  });
  return flagAccountingImportDuplicates(kind, mapped);
}

function isOdooSaleOrderLineExport(rows) {
  const firstRow = rows.find((row) => row && Object.keys(row).length) || {};
  const headers = Object.keys(firstRow).map(normalizeSearchText);
  return Boolean(headers.includes("order_line/name") && headers.includes("order_line/product_uom_qty") && headers.includes("order_line/price_unit"));
}

function normalizeQuoteImportRows(rows) {
  if (!isOdooSaleOrderLineExport(rows)) return rows;
  const orders = new Map();
  let currentReference = "";
  rows.forEach((row, index) => {
    const reference = String(importValue(row, ["name", "number", "reference"]) || "").trim();
    if (reference) {
      currentReference = reference;
      if (!orders.has(currentReference)) {
        orders.set(currentReference, {
          ...row,
          sourceLine: index + 2,
          _scr_import_lines: []
        });
      }
    }
    if (!currentReference || !orders.has(currentReference)) return;
    const description = String(importValue(row, ["order_line/name", "order_line/product_id", "product_id", "ligne", "designation", "désignation"]) || "").trim();
    const quantity = importNumber(importValue(row, ["order_line/product_uom_qty", "product_uom_qty", "quantite", "quantité", "quantity"]));
    const unitPrice = importNumber(importValue(row, ["order_line/price_unit", "price_unit", "prix unitaire", "unit price"]));
    const discountRate = importNumber(importValue(row, ["order_line/discount", "discount", "remise"]));
    if (!description && !quantity && !unitPrice) return;
    const discountAmount = Math.max(0, quantity * unitPrice * (discountRate / 100));
    const line = {
      catalogReference: String(importValue(row, ["order_line/product_id", "order_line/id", "product_id", "article", "reference article"]) || "").trim(),
      description: description || String(row["order_line/product_id"] || "Ligne devis Odoo").trim(),
      unit: String(importValue(row, ["order_line/product_uom", "product_uom", "unité", "unite", "unit"]) || "unité").trim(),
      quantity: quantity || 1,
      unitPrice,
      discount: discountAmount,
      cost: 0,
      pricingSource: "odoo"
    };
    orders.get(currentReference)._scr_import_lines.push(line);
  });
  return [...orders.values()].map((order) => {
    const subtotal = order._scr_import_lines.reduce((sum, line) => sum + Math.max(0, Number(line.quantity || 0) * Number(line.unitPrice || 0) - Number(line.discount || 0)), 0);
    return {
      ...order,
      _scr_import_subtotal: subtotal,
      _scr_import_total: subtotal * (1 + DEFAULT_TAX_RATE)
    };
  });
}

function flagAccountingImportDuplicates(kind, mapped) {
  if (!["invoices", "quotes"].includes(kind)) return mapped;
  const seen = new Set();
  return mapped.map((row) => {
    const reference = normalizeSearchText(row.reference);
    if (!reference || reference === "/") return row;
    if (seen.has(reference)) {
      return {
        ...row,
        valid: false,
        duplicate: true,
        fileDuplicate: true,
        error: "Doublon dans le fichier"
      };
    }
    seen.add(reference);
    return row;
  });
}

function importMoneyFields(row) {
  const total = importNumber(importValue(row, ["_scr_import_total", "total", "total ttc", "total signé", "total signe", "total signé en devises", "total signe en devises", "amount total", "montant total", "total amount"]));
  const subtotal = importNumber(importValue(row, ["_scr_import_subtotal", "montant ht", "montant ht signé", "montant ht signe", "ht", "untaxed amount", "amount untaxed", "sous-total", "subtotal"]));
  const tax = importNumber(importValue(row, ["tva", "tax", "tax amount", "montant taxe"]));
  const computedSubtotal = subtotal || (total && tax ? total - tax : total ? total / (1 + DEFAULT_TAX_RATE) : 0);
  const computedTax = tax || (total && computedSubtotal ? Math.max(0, total - computedSubtotal) : 0);
  return { total, subtotal: computedSubtotal, tax: computedTax };
}

function normalizedImportEntityName(value) {
  return normalizeSearchText(value)
    .replace(/\b(sarl|sa|s a|sas|sasu|togo|lome|lome|lomé)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function existingClientForImport(name) {
  const key = normalizedImportEntityName(name);
  if (!key) return null;
  return state.clients.find((client) => normalizedImportEntityName(client.name) === key) || null;
}

function existingCatalogForImport(reference, name) {
  const ref = normalizeSearchText(reference);
  const key = normalizedImportEntityName(name);
  return state.catalog.find((item) => {
    const itemReference = normalizeSearchText(item.reference);
    return (ref && itemReference && itemReference === ref) || (key && normalizedImportEntityName(item.name) === key);
  }) || null;
}

function looksLikeChildContact(name) {
  return String(name || "").includes(",");
}

const ODOO_CLIENT_ORGANIZATION_HINTS = [
  "africa", "agence", "agl", "arcep", "asecna", "association", "bank", "banque", "batiment", "bb", "boulangerie",
  "cabinet", "caisse", "centre", "chambre", "china", "clinique", "compagnie", "comptoir", "corlay", "coton",
  "direction", "energie", "energy", "global", "groupe", "hotel", "industrie", "industries", "logistics", "lome",
  "lomé", "mall", "marketing", "ministere", "ministère", "office", "pia", "s.a", "sa", "sarl", "societe", "société",
  "sivop", "sotral", "stsl", "terminal", "togo", "total", "transport"
];

const ODOO_CONTACT_PERSON_HINTS = [
  "commandant", "madame", "monsieur", "mme", "m.", "mr", "mrs", "mlle"
];

const ODOO_SUPPLIER_ACTIVITY_HINTS = [
  "atelier", "boutique", "electricien", "électricien", "ferraillage", "garage", "soudure", "tapissier"
];

function hasAnyImportHint(value, hints) {
  const clean = normalizeSearchText(value);
  return hints.some((hint) => clean.includes(normalizeSearchText(hint)));
}

function looksLikePersonContact(name) {
  const raw = String(name || "").trim();
  const clean = normalizeSearchText(raw);
  if (!raw) return false;
  if (hasAnyImportHint(raw, ODOO_CONTACT_PERSON_HINTS)) return true;
  if (hasAnyImportHint(raw, ODOO_CLIENT_ORGANIZATION_HINTS) || hasAnyImportHint(raw, ODOO_SUPPLIER_ACTIVITY_HINTS)) return false;
  const words = clean.split(/\s+/).filter(Boolean);
  const hasLowercase = /[a-zà-ÿ]/.test(raw);
  const hasCorporatePunctuation = /[().&/-]/.test(raw);
  return hasLowercase && words.length >= 2 && words.length <= 4 && !hasCorporatePunctuation;
}

function classifyOdooPartnerForClientImport(row) {
  const name = importValue(row, ["name", "nom", "client", "partner", "partenaire"]);
  if (!name) return { type: "invalid", status: "Incomplet", reason: "Nom client obligatoire", importable: false };
  if (looksLikeChildContact(name)) return { type: "secondary", status: "Contact / site secondaire", reason: "Nom Odoo avec virgule : à rattacher à un client/site existant", importable: false };
  if (looksLikePersonContact(name)) return { type: "person", status: "Personne / employé probable", reason: "Semble être une personne physique, pas une entreprise cliente", importable: false };
  if (hasAnyImportHint(name, ODOO_SUPPLIER_ACTIVITY_HINTS)) return { type: "supplier", status: "Fournisseur probable", reason: "Activité artisan/fournisseur détectée : vérifier avant création client", importable: false };
  if (hasAnyImportHint(name, ODOO_CLIENT_ORGANIZATION_HINTS)) return { type: "client", status: "Client potentiel", reason: "", importable: true };
  return { type: "review", status: "À classer", reason: "Type Odoo non certain : vérifier si c'est bien un client", importable: false };
}

function mapClientImportRow(row) {
  const name = importValue(row, ["name", "nom", "client", "partner", "partenaire"]);
  const email = importValue(row, ["email", "courriel"]);
  const phone = importValue(row, ["phone", "telephone", "téléphone", "mobile"]);
  const city = importValue(row, ["city", "ville"]);
  const country = importValue(row, ["country_id", "pays"]);
  const contactName = importValue(row, ["contact", "responsable", "user_id"]);
  const reference = importValue(row, ["id", "reference", "référence"]);
  const duplicateClient = existingClientForImport(name);
  const classification = classifyOdooPartnerForClientImport(row);
  const valid = Boolean(name && !duplicateClient && classification.importable);
  const canManualValidate = Boolean(name && !duplicateClient && !classification.importable && classification.type !== "invalid");
  return {
    kind: "clients",
    reference,
    partner: name,
    date: "",
    status: duplicateClient ? "Déjà présent" : classification.status,
    total: 0,
    duplicate: Boolean(duplicateClient),
    valid,
    selected: valid,
    canManualValidate,
    error: !name ? "Nom client obligatoire" : duplicateClient ? `Client existant: ${duplicateClient.name}` : classification.reason,
    payload: {
      name,
      email,
      phone,
      address: [city, country].filter(Boolean).join(", "),
      contactName,
      clientType: "Client",
      observations: [
        "Import historique Odoo",
        `Référence Odoo: ${reference || "-"}`,
        `Classement import: ${classification.status}`,
        classification.reason
      ].filter(Boolean).join("\n")
    }
  };
}

function mapCatalogImportRow(row) {
  const reference = importValue(row, ["default_code", "code", "reference", "référence", "id"]);
  const name = importValue(row, ["name", "nom", "designation", "désignation", "article"]);
  const description = importValue(row, ["description", "description_sale"]);
  const category = importValue(row, ["categ_id", "category", "categorie", "catégorie"]) || "Import Odoo";
  const unit = importValue(row, ["uom_id", "unit", "unité", "unite"]) || "unité";
  const price = importNumber(importValue(row, ["list_price", "prix", "prix de vente", "price", "sale price"]));
  const cost = importNumber(importValue(row, ["standard_price", "cost", "coût", "cout"]));
  const duplicateCatalog = existingCatalogForImport(reference, name);
  const valid = Boolean(name && !duplicateCatalog);
  return {
    kind: "catalog",
    reference,
    partner: name,
    date: "",
    status: duplicateCatalog ? "Déjà présent" : "Nouvel article",
    total: price,
    duplicate: Boolean(duplicateCatalog),
    valid,
    error: !name ? "Désignation obligatoire" : duplicateCatalog ? `Article existant: ${duplicateCatalog.name}` : "",
    payload: {
      reference,
      name,
      description: ["Import Odoo", description].filter(Boolean).join("\n"),
      category,
      unit,
      price,
      cost,
      taxRate: DEFAULT_TAX_RATE
    }
  };
}

function importedInvoiceDuplicate(reference) {
  const cleanReference = String(reference || "").trim();
  if (!cleanReference || cleanReference === "/") return false;
  return state.invoices.some((invoice) => {
    const notes = String(invoice.notes || "");
    return invoice.invoiceNumber === cleanReference || notes.includes(`Référence Odoo: ${cleanReference}`);
  });
}

function importedQuoteDuplicate(reference) {
  const cleanReference = String(reference || "").trim();
  if (!cleanReference || cleanReference === "/") return false;
  return state.quotes.some((quote) => {
    const notes = String(quote.notes || "");
    return quote.quoteNumber === cleanReference || notes.includes(`Référence Odoo: ${cleanReference}`);
  });
}

function mapInvoiceImportRow(row) {
  const money = importMoneyFields(row);
  const reference = importValue(row, ["référence odoo", "reference odoo", "source reference", "number", "numero", "numéro", "facture", "invoice", "name", "reference"]);
  const partner = importValue(row, ["client", "customer", "partner", "partenaire", "tiers"]);
  const date = importDate(importValue(row, ["date facture", "invoice date", "date"]));
  const dueDate = importDate(importValue(row, ["due date", "echeance", "échéance", "date echeance"]));
  const paid = importNumber(importValue(row, ["montant payé", "montant paye", "paye", "payé", "paid", "amount paid"]));
  const status = importValue(row, ["statut scr", "status", "statut", "state"]) || "Brouillon";
  const odooPayment = importValue(row, ["paiement odoo", "statut du paiement", "payment status"]);
  const odooState = importValue(row, ["statut odoo", "statut", "state"]);
  const sourceLine = importValue(row, ["ligne source", "source line", "ligne"]);
  const subject = importValue(row, ["objet", "activités", "activites", "subject", "label", "libelle", "libellé"]) || `Facture importée Odoo ${reference || ""}`.trim();
  const sourceFlag = normalizeSearchText(importValue(row, ["importer", "import"]));
  const shouldImport = !sourceFlag || ["oui", "yes", "true", "1"].includes(sourceFlag);
  const duplicate = importedInvoiceDuplicate(reference);
  const hasReference = Boolean(reference && reference !== "/");
  const valid = Boolean(shouldImport && hasReference && partner && (money.subtotal || money.total) && !duplicate);
  const taxRate = money.subtotal ? Math.max(0, money.tax / money.subtotal) : DEFAULT_TAX_RATE;
  const total = money.total || money.subtotal * (1 + taxRate);
  const notes = [
    "Import historique Odoo",
    `Référence Odoo: ${reference || "-"}`,
    sourceLine ? `Ligne source: ${sourceLine}` : "",
    odooPayment ? `Paiement Odoo: ${odooPayment}` : "",
    odooState ? `Statut Odoo: ${odooState}` : "",
    importValue(row, ["notes import", "notes", "note", "memo"])
  ].filter(Boolean).join("\n");
  const error = !shouldImport
    ? "Ligne marquée à vérifier"
    : !hasReference
      ? "Référence Odoo obligatoire"
      : duplicate
        ? "Doublon facture existante"
        : partner && (money.subtotal || money.total)
          ? ""
          : "Client et montant obligatoires";
  return {
    kind: "invoices",
    reference,
    partner,
    date,
    dueDate,
    status,
    sourceLine,
    duplicate,
    total,
    subtotal: money.subtotal,
    paidAmount: paid,
    valid,
    error,
    payload: {
      client: partner,
      contactEmail: importValue(row, ["email", "courriel"]),
      siteAddress: importValue(row, ["site", "adresse", "address"]),
      subject,
      issueDate: date || new Date().toISOString().slice(0, 10),
      dueDate,
      status: normalizeImportedInvoiceStatus(status || odooPayment || odooState, paid, total),
      paidAmount: paid,
      taxRate,
      notes,
      terms: "Facture historique importée depuis Odoo. À vérifier avant relance client.",
      lines: [{ description: subject || `Prestation ${reference || ""}`.trim(), unit: "forfait", quantity: 1, unitPrice: money.subtotal, discount: 0, cost: 0 }]
    }
  };
}

function mapQuoteImportRow(row) {
  const money = importMoneyFields(row);
  const reference = importValue(row, ["référence odoo", "reference odoo", "source reference", "number", "numero", "numéro", "devis", "quotation", "name", "reference"]);
  const partner = importValue(row, ["partner_id", "client", "customer", "partner", "partenaire", "tiers"]);
  const status = importValue(row, ["status", "statut", "state"]) || "Brouillon";
  const duplicate = importedQuoteDuplicate(reference);
  const lines = Array.isArray(row._scr_import_lines) && row._scr_import_lines.length
    ? row._scr_import_lines
    : [{ description: importValue(row, ["objet", "subject", "label", "libelle", "libellé"]) || `Prestation ${reference || ""}`.trim(), unit: "forfait", quantity: 1, unitPrice: money.subtotal, discount: 0, cost: 0 }];
  const valid = Boolean(partner && (money.subtotal || money.total) && lines.length && !duplicate);
  return {
    kind: "quotes",
    reference,
    partner,
    date: importDate(importValue(row, ["date_order", "date", "date devis", "quotation date"])),
    status: duplicate ? "Déjà présent" : status,
    duplicate,
    total: money.total || money.subtotal * (1 + DEFAULT_TAX_RATE),
    subtotal: money.subtotal,
    valid,
    sourceLine: row.sourceLine,
    error: duplicate ? "Devis déjà importé" : valid ? "" : "Client, lignes et montant obligatoires",
    payload: {
      client: partner,
      contactEmail: importValue(row, ["email", "courriel"]),
      siteAddress: importValue(row, ["site", "adresse", "address"]),
      subject: importValue(row, ["objet", "subject", "label", "libelle", "libellé"]) || `Devis importé Odoo ${reference || ""}`.trim(),
      quoteDate: importDate(importValue(row, ["date_order", "date", "date devis", "quotation date"])) || new Date().toISOString().slice(0, 10),
      validUntil: importDate(importValue(row, ["validity_date", "expiration", "validity", "validite", "validité"])),
      status: normalizeImportedQuoteStatus(status),
      taxRate: DEFAULT_TAX_RATE,
      notes: [`Import historique Odoo`, `Référence Odoo: ${reference || "-"}`, importValue(row, ["origin", "notes", "note", "memo"])].filter(Boolean).join("\n"),
      terms: "Import Odoo. Conditions à vérifier avant envoi au client.",
      lines
    }
  };
}

function mapPaymentImportRow(row) {
  const reference = importValue(row, ["facture", "invoice", "invoice number", "piece", "pièce", "reference"]);
  const amount = importNumber(importValue(row, ["amount", "montant", "paye", "payé", "paid"]));
  const partner = importValue(row, ["client", "customer", "partner", "partenaire", "tiers"]);
  const invoice = state.invoices.find((item) => item.invoiceNumber === reference || String(item.notes || "").includes(reference));
  const valid = Boolean(reference && amount > 0 && invoice);
  return {
    kind: "payments",
    reference,
    partner: partner || invoice?.client || "",
    date: importDate(importValue(row, ["date", "payment date", "date paiement"])),
    status: invoice ? invoice.status : "Facture introuvable",
    amount,
    valid,
    error: valid ? "" : "Facture SCR introuvable ou montant invalide",
    invoice,
    payload: invoice ? { ...invoice, paidAmount: Number(invoice.paidAmount || 0) + amount, notes: [invoice.notes || "", `Paiement importé Odoo: ${reference} - ${formatMoney(amount)}`].filter(Boolean).join("\n") } : null
  };
}

function mapSupplierImportRow(row) {
  const partner = importValue(row, ["nom", "name", "supplier", "fournisseur"]);
  const valid = Boolean(partner);
  return {
    kind: "suppliers",
    reference: importValue(row, ["code", "reference", "référence"]),
    partner,
    date: "",
    status: importValue(row, ["category", "categorie", "catégorie"]),
    total: 0,
    valid,
    error: valid ? "" : "Nom fournisseur obligatoire",
    payload: {
      name: partner,
      contactName: importValue(row, ["contact", "contact name", "responsable"]),
      phone: importValue(row, ["telephone", "téléphone", "phone", "mobile"]),
      email: importValue(row, ["email", "courriel"]),
      address: importValue(row, ["adresse", "address"]),
      category: importValue(row, ["category", "categorie", "catégorie"])
    }
  };
}

function mapExpenseImportRow(row) {
  const money = importMoneyFields(row);
  const partner = importValue(row, ["fournisseur", "supplier", "vendor", "partner", "tiers"]);
  const description = importValue(row, ["description", "label", "libelle", "libellé", "objet"]) || "Dépense importée Odoo";
  const paidAmount = importNumber(importValue(row, ["paye", "payé", "paid", "amount paid"]));
  const rawMethod = normalizeSearchText(importValue(row, ['mode de reglement','mode de paiement','payment method']));
  const paymentMethod = {'caisse':'Caisse','cash':'Caisse','virement bancaire':'Virement bancaire','virement':'Virement bancaire','cheque':'Cheque','mobile money':'Mobile money','carte':'Carte'}[rawMethod] || '';
  const valid = Boolean(partner && description && money.subtotal > 0 && (!paidAmount || paymentMethod));
  return {
    kind: "expenses",
    reference: importValue(row, ["number", "numero", "numéro", "reference", "name"]),
    partner,
    date: importDate(importValue(row, ["date", "expense date", "date depense"])),
    status: importValue(row, ["status", "statut", "state"]),
    total: money.total || money.subtotal * (1 + DEFAULT_TAX_RATE),
    subtotal: money.subtotal,
    valid,
    error: valid ? "" : "Fournisseur, montant HT et mode de règlement (si déjà payé) obligatoires",
    payload: {
      supplierName: partner,
      reference: importValue(row, ["number", "numero", "numéro", "reference", "name"]),
      paymentMethod,
      expenseDate: importDate(importValue(row, ["date", "expense date", "date depense"])) || new Date().toISOString().slice(0, 10),
      category: importValue(row, ["category", "categorie", "catégorie"]),
      description,
      subtotal: money.subtotal,
      taxRate: DEFAULT_TAX_RATE,
      paidAmount
    }
  };
}

function normalizeImportedQuoteStatus(status) {
  const clean = normalizeSearchText(status);
  if (clean.includes("sent") || clean.includes("envoye")) return "Envoye au client";
  if (clean.includes("accept") || clean.includes("commande") || clean.includes("sale")) return "Accepte";
  if (clean.includes("cancel") || clean.includes("annul")) return "Annule";
  if (clean.includes("refus") || clean.includes("lost")) return "Refuse";
  if (clean.includes("valid")) return "Valide";
  return "Brouillon";
}

function normalizeImportedInvoiceStatus(status, paidAmount, total) {
  const clean = normalizeSearchText(status);
  if (clean.includes("retard")) return "En retard";
  if (clean.includes("cancel") || clean.includes("annul")) return "Annulee";
  if (clean.includes("non paye") || clean.includes("unpaid")) return "En attente de paiement";
  if (clean === "paid" || clean === "paye" || clean === "payee" || (total && paidAmount >= total)) return "Payee";
  if (paidAmount > 0) return "Paiement partiel";
  if (clean.includes("posted") || clean.includes("open") || clean.includes("envoye")) return "En attente de paiement";
  return "Brouillon";
}

function bindAccountingForms() {
  document.querySelector("#catalogItemForm")?.addEventListener("submit", saveCatalogItem);
  document.querySelector("#cancelCatalogEdit")?.addEventListener("click", () => {
    state.accountingCatalogEditId = "";
    renderAccounting();
  });
  document.querySelectorAll("[data-edit-catalog-item]").forEach((button) => {
    button.addEventListener("click", () => {
      state.accountingCatalogEditId = button.dataset.editCatalogItem;
      renderAccounting();
    });
  });
  document.querySelector("#accountingClientCatalogSelect")?.addEventListener("change", async (event) => {
    state.accountingSelectedClientId = event.target.value;
    state.accountingClientCatalog = (await api(`/api/catalog?clientId=${encodeURIComponent(state.accountingSelectedClientId)}`)).items || [];
    state.accountingCatalogClientLoaded = state.accountingSelectedClientId;
    renderAccounting();
  });
  document.querySelectorAll("[data-save-client-price]").forEach((button) => {
    button.addEventListener("click", () => saveClientPrice(state.accountingSelectedClientId || document.querySelector("#accountingClientCatalogSelect")?.value || "", button.dataset.saveClientPrice));
  });
  document.querySelectorAll("[data-delete-client-price]").forEach((button) => {
    button.addEventListener("click", () => deleteClientPrice(state.accountingSelectedClientId || document.querySelector("#accountingClientCatalogSelect")?.value || "", button.dataset.deleteClientPrice));
  });
  document.querySelector("#newAccountingQuote")?.addEventListener("click", () => {
    state.quoteEditId = "new-accounting";
    renderAccounting();
    document.querySelector("#accountingQuoteModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.querySelectorAll("[data-edit-accounting-quote]").forEach((button) => {
    button.addEventListener("click", () => {
      state.accountingTab = "devis";
      state.quoteEditId = button.dataset.editAccountingQuote;
      renderAccounting();
      document.querySelector("#accountingQuoteModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
  if (document.querySelector("#quoteForm")) bindQuoteBuilder();
  else bindQuoteDocumentActions();
  if (document.querySelector("#purchaseOrderForm")) bindPurchaseOrderBuilder();
  document.querySelector("#newPurchaseOrder")?.addEventListener("click", () => {
    state.purchaseOrderEditId = "new-accounting";
    renderAccounting();
    document.querySelector("#purchaseOrderModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.querySelectorAll("[data-edit-purchase-order]").forEach((button) => {
    button.addEventListener("click", () => {
      state.accountingTab = "purchaseOrders";
      state.purchaseOrderEditId = button.dataset.editPurchaseOrder;
      renderAccounting();
      document.querySelector("#purchaseOrderModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
  document.querySelectorAll("[data-create-invoice-from-purchase-order]").forEach((button) => {
    button.addEventListener("click", () => createInvoiceFromPurchaseOrder(button.dataset.createInvoiceFromPurchaseOrder));
  });
  document.querySelector("#supplierForm")?.addEventListener("submit", saveSupplier);
  const supplier = state.suppliers.find(item => item.id === state.supplierEditId);
  if (supplier && document.querySelector('#supplierForm')) {
    for (const key of ['name', 'contactName', 'phone', 'email', 'category', 'address']) document.querySelector('#supplierForm').elements[key].value = supplier[key] || '';
  }
  document.querySelectorAll('[data-edit-supplier]').forEach(button => button.onclick = () => {
    state.supplierEditId = button.dataset.editSupplier; renderAccounting(); document.querySelector('#supplierForm').scrollIntoView({ block:'start', behavior:'smooth' });
  });
  document.querySelector('#cancelSupplierEdit')?.addEventListener('click', () => { state.supplierEditId = ''; renderAccounting(); });
  bindStockReceipts();
  document.querySelector("#expenseForm")?.addEventListener("submit", saveExpense);
  bindExpenseEditor();
  document.querySelector("#sparePartForm")?.addEventListener("submit", saveSparePart);
  const filterStock = () => {
    const query = (document.querySelector('#stockSearch')?.value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const availability = document.querySelector('#stockAvailability')?.value || 'all';
    let count = 0;
    document.querySelectorAll('[data-stock-row]').forEach(row => {
      const qty = Number(row.dataset.stockQty);
      const matches = row.dataset.stockSearch.includes(query) && (availability === 'all' || (availability === 'available' && qty > 0) || (availability === 'empty' && qty <= 0) || (availability === 'low' && row.dataset.stockLow === 'true'));
      row.hidden = !matches;
      if (matches) count++;
    });
    document.querySelector('#stockResults').textContent = `${count} article(s)`;
    document.querySelector('#stockEmpty').hidden = count > 0;
  };
  document.querySelector('#stockSearch')?.addEventListener('input', filterStock);
  document.querySelector('#stockAvailability')?.addEventListener('change', filterStock);
  document.querySelector("#exportAccountingCsv")?.addEventListener("click", exportAccountingCsv);
  if (document.querySelector("#invoiceForm")) bindInvoiceBuilder();
  document.querySelectorAll("[data-create-invoice-from-quote]").forEach((button) => {
    button.addEventListener("click", () => createInvoiceFromQuote(button.dataset.createInvoiceFromQuote));
  });
  document.querySelector("#newFreeInvoice")?.addEventListener("click", () => {
    state.invoiceEditId = "new-accounting";
    renderAccounting();
    document.querySelector("#invoiceModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.querySelectorAll("[data-edit-invoice]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!["factures", "paiements"].includes(state.accountingTab)) state.accountingTab = "paiements";
      state.invoiceEditId = button.dataset.editInvoice;
      renderAccounting();
      document.querySelector("#invoiceModule")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
  document.querySelectorAll("[data-print-invoice]").forEach((button) => {
    button.addEventListener("click", () => window.open(`/api/invoices/${encodeURIComponent(button.dataset.printInvoice)}/pdf`, "_blank", "noopener"));
  });
  document.querySelectorAll("[data-preview-invoice]").forEach((button) => {
    button.addEventListener("click", () => window.open(`/api/invoices/${encodeURIComponent(button.dataset.previewInvoice)}/pdf`, "_blank", "noopener"));
  });
  document.querySelectorAll("[data-pdf-invoice]").forEach((button) => {
    button.addEventListener("click", () => window.open(`/api/invoices/${encodeURIComponent(button.dataset.pdfInvoice)}/pdf`, "_blank", "noopener"));
  });
  document.querySelector("#accountingImportKind")?.addEventListener("change", (event) => {
    state.accountingImport = { kind: event.target.value, fileName: "", headers: [], rows: [], mapped: [], message: "", importing: false };
    renderAccounting();
  });
  document.querySelector("#accountingImportForm")?.addEventListener("submit", handleAccountingImportPreview);
  document.querySelector("#resetAccountingImport")?.addEventListener("click", () => {
    state.accountingImport = { kind: state.accountingImport.kind, fileName: "", headers: [], rows: [], mapped: [], message: "", importing: false };
    renderAccounting();
  });
  document.querySelectorAll("[data-accounting-import-select]").forEach((input) => {
    input.addEventListener("change", () => {
      const row = state.accountingImport.mapped[Number(input.dataset.accountingImportSelect)];
      if (!row || !row.valid) return;
      row.selected = input.checked;
      renderAccounting();
    });
  });
  document.querySelectorAll("[data-accounting-import-approve-client]").forEach((button) => {
    button.addEventListener("click", () => validateAccountingImportClientRow(Number(button.dataset.accountingImportApproveClient)));
  });
  document.querySelectorAll("[data-accounting-import-exclude]").forEach((button) => {
    button.addEventListener("click", () => excludeAccountingImportRow(Number(button.dataset.accountingImportExclude)));
  });
  document.querySelector("#confirmAccountingImport")?.addEventListener("click", runAccountingImport);
}

function validateAccountingImportClientRow(index) {
  const row = state.accountingImport.mapped[index];
  if (!row || row.kind !== "clients" || row.duplicate || !row.partner) return;
  row.valid = true;
  row.selected = true;
  row.canManualValidate = false;
  row.status = "Validé manuellement";
  row.error = "";
  row.payload = {
    ...row.payload,
    clientType: "Client",
    observations: [row.payload?.observations || "", "Validation manuelle SCR : importé comme client."].filter(Boolean).join("\n")
  };
  renderAccounting();
}

function excludeAccountingImportRow(index) {
  const row = state.accountingImport.mapped[index];
  if (!row) return;
  row.valid = false;
  row.selected = false;
  row.canManualValidate = !row.duplicate && row.kind === "clients" && Boolean(row.partner);
  row.status = "Exclu";
  row.error = "Exclu manuellement";
  renderAccounting();
}

async function saveCatalogItem(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#catalogItemMessage");
  const payload = Object.fromEntries(new FormData(form));
  const id = payload.id;
  try {
    const response = await api(id ? `/api/catalog/${encodeURIComponent(id)}` : "/api/catalog", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    state.catalog = response.items || (await api("/api/catalog")).items || [];
    state.accountingCatalogEditId = "";
    renderAccounting();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

async function handleAccountingImportPreview(event) {
  event.preventDefault();
  const selectedKind = document.querySelector("#accountingImportKind")?.value || "clients";
  const file = document.querySelector("#accountingImportFile")?.files?.[0];
  if (!file) {
    state.accountingImport = { ...state.accountingImport, kind: selectedKind, message: "Choisissez d'abord un fichier CSV ou Excel exporté depuis Odoo." };
    renderAccounting();
    return;
  }
  const extension = file.name.split(".").pop()?.toLowerCase();
  let parsed;
  try {
    if (["xlsx", "xls"].includes(extension)) {
      await ensureXlsxLoaded();
      parsed = parseAccountingWorkbook(file, await file.arrayBuffer(), selectedKind);
    } else {
      parsed = parseAccountingCsv(await file.text());
    }
  } catch (error) {
    state.accountingImport = { ...state.accountingImport, kind: selectedKind, fileName: file.name, mapped: [], message: error.message };
    renderAccounting();
    return;
  }
  const kind = detectAccountingImportKind(file.name, parsed, selectedKind);
  const mapped = mapAccountingImport(kind, parsed.rows);
  const importable = mapped.filter((row) => row.valid).length;
  const duplicates = mapped.filter((row) => row.duplicate).length;
  const autoDetectMessage = kind !== selectedKind ? " Type détecté automatiquement : Clients / contacts." : "";
  state.accountingImport = {
    kind,
    fileName: parsed.sheetName ? `${file.name} · ${parsed.sheetName}` : file.name,
    headers: parsed.headers,
    rows: parsed.rows,
    mapped,
    message: `${mapped.length} ligne(s) analysée(s), ${importable} importable(s), ${duplicates} doublon(s).${autoDetectMessage} Vérifiez la prévisualisation avant import.`,
    importing: false
  };
  renderAccounting();
}

async function runAccountingImport() {
  const rows = accountingImportSelectedRows();
  if (!rows.length) return;
  if (!confirm(`Importer ${rows.length} ligne(s) dans SCR Gestion ?`)) return;
  const importedKind = rows[0]?.kind || state.accountingImport.kind;
  const importedClientNames = rows.filter((row) => row.kind === "clients").map((row) => row.partner).filter(Boolean);
  state.accountingImport.importing = true;
  renderAccounting();
  let success = 0;
  const errors = [];
  for (const row of rows) {
    try {
      if (row.kind === "clients") {
        await api("/api/clients", { method: "POST", body: JSON.stringify(row.payload) });
      } else if (row.kind === "catalog") {
        await api("/api/catalog", { method: "POST", body: JSON.stringify(row.payload) });
      } else if (row.kind === "quotes") {
        await api("/api/quotes", { method: "POST", body: JSON.stringify(row.payload) });
      } else if (row.kind === "invoices") {
        await api("/api/invoices", { method: "POST", body: JSON.stringify(row.payload) });
      } else if (row.kind === "payments") {
        await api(`/api/invoices/${encodeURIComponent(row.invoice.id)}`, { method: "PATCH", body: JSON.stringify(row.payload) });
      } else if (row.kind === "suppliers") {
        await api("/api/suppliers", { method: "POST", body: JSON.stringify(row.payload) });
      } else if (row.kind === "expenses") {
        await api("/api/expenses", { method: "POST", body: JSON.stringify(row.payload) });
      }
      success += 1;
    } catch (error) {
      errors.push(`${row.reference || row.partner || "Ligne"}: ${error.message}`);
    }
  }
  await refreshAccountingData();
  state.accountingImport = {
    ...state.accountingImport,
    mapped: [],
    rows: [],
    message: `${success} ligne(s) importée(s).${errors.length ? ` ${errors.length} erreur(s): ${errors.slice(0, 3).join(" | ")}` : ""}`,
    importing: false
  };
  if (importedKind === "clients" && success > 0) {
    state.view = "clients";
    state.clientsSitesTab = "clients";
    state.clientsStatusFilter = "active";
    state.clientsSearch = importedClientNames.length === 1 ? importedClientNames[0] : "";
    state.clientsSitesQuickFilter = "";
    renderShell();
    return;
  }
  renderAccounting();
}

async function refreshAccountingData() {
  state.clients = (await api("/api/clients")).clients;
  state.catalog = (await api("/api/catalog")).items;
  state.quotes = (await api("/api/quotes")).quotes;
  state.invoices = (await api("/api/invoices")).invoices;
  state.purchaseOrders = (await api("/api/purchase-orders")).purchaseOrders || [];
  state.suppliers = (await api("/api/suppliers")).suppliers;
  state.expenses = (await api("/api/expenses")).expenses;
  state.dossierEvents = (await api("/api/dossier-events")).events;
}

async function saveSparePart(event) {
  event.preventDefault();
  const message = document.querySelector("#sparePartMessage");
  try {
    await api("/api/spare-parts", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) });
    state.spareParts = (await api("/api/spare-parts")).parts;
    state.dossierEvents = (await api("/api/dossier-events")).events;
    renderAccounting();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

async function createInvoiceFromQuote(quoteId) {
  const quote = state.quotes.find((item) => item.id === quoteId);
  if (!quote) return;
  try {
    const { invoice } = await api("/api/invoices", {
      method: "POST",
      body: JSON.stringify({
        quoteId,
        issueDate: new Date().toISOString().slice(0, 10),
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10),
        status: "Brouillon",
        paidAmount: 0
      })
    });
    state.invoices = (await api("/api/invoices")).invoices;
    state.dossierEvents = (await api("/api/dossier-events")).events;
    state.invoiceEditId = invoice.id;
    renderAccounting();
    showToast(`Facture ${invoice.invoiceNumber} créée depuis le devis. Vérifiez puis téléchargez le PDF.`, "ok");
  } catch (error) {
    alert(error.message);
  }
}

async function createInvoiceFromPurchaseOrder(orderId) {
  const order = state.purchaseOrders.find((item) => item.id === orderId);
  if (!order) return;
  try {
    const { invoice } = await api(`/api/purchase-orders/${encodeURIComponent(orderId)}/invoice`, { method: "POST" });
    await refreshAccountingData();
    state.accountingTab = "factures";
    state.invoiceEditId = invoice.id;
    renderAccounting();
    showToast(`Facture ${invoice.invoiceNumber} créée depuis le bon de commande ${order.clientOrderNumber}.`, "ok");
  } catch (error) {
    const linkedInvoice = error?.invoice;
    if (linkedInvoice?.id) {
      state.accountingTab = "factures";
      state.invoiceEditId = linkedInvoice.id;
      renderAccounting();
      return;
    }
    alert(error.message);
  }
}

async function saveSupplier(event) {
  event.preventDefault();
  const message = document.querySelector("#supplierMessage");
  try {
    const existing = state.suppliers.find(supplier => supplier.id === state.supplierEditId);
    await api(existing ? `/api/suppliers/${encodeURIComponent(existing.id)}` : "/api/suppliers", { method: existing ? "PATCH" : "POST", body: JSON.stringify({ ...Object.fromEntries(new FormData(event.currentTarget)), ...(existing ? { updatedAt: existing.updatedAt } : {}) }) });
    state.supplierEditId = "";
    state.suppliers = (await api("/api/suppliers")).suppliers;
    renderAccounting();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

async function saveExpense(event) {
  event.preventDefault();
  const message = document.querySelector("#expenseMessage");
  const form = event.currentTarget;
  const button = form.querySelector('[type=submit]'); button.disabled = true;
  try {
    const editing = state.expenseEditing;
    const payload = Object.fromEntries(new FormData(form));
    const files = [...document.querySelector('#expenseFiles').files];
    if (files.length + (editing?.attachments?.length || 0) > 3 || files.reduce((n,f)=>n+f.size,0)>5*1024*1024) throw new Error('Trois justificatifs maximum, 5 Mo au total');
    payload.attachments = [...(editing?.attachments || []), ...await Promise.all(files.map(async file=>({name:file.name,data:await fileToDataUrl(file)})))];
    if (editing) payload.updatedAt = editing.updatedAt;
    const result = await api(editing ? `/api/expenses/${encodeURIComponent(editing.id)}` : '/api/expenses', {method:editing?'PATCH':'POST',body:JSON.stringify(payload)});
    state.expenseEditing = result.expense;
    state.expenses = (await api("/api/expenses")).expenses;
    renderAccounting();
    document.querySelector('#expenseMessage').textContent = 'Dépense enregistrée.';
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
    button.disabled = false;
  }
}

function bindExpenseEditor() {
  const form = document.querySelector('#expenseForm'); if (!form) return;
  form.addEventListener('input',()=>{form.dataset.dirty='1';});
  form.addEventListener('change',()=>{form.dataset.dirty='1';});
  const mayLeave = () => form.dataset.dirty !== '1' || confirm('Des modifications ne sont pas enregistrées. Les abandonner ?');
  const sites = () => { form.elements.siteId.innerHTML = '<option value="">Aucun</option>' + state.sites.filter(s=>s.clientId===form.elements.clientId.value).map(s=>`<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join(''); };
  sites(); form.elements.siteId.value = state.expenseEditing?.siteId || '';
  form.elements.clientId.onchange = sites;
  const totals = () => { const subtotal=Number(form.elements.subtotal.value || 0); const total=subtotal+Math.round(subtotal*Number(form.elements.taxRate.value)); document.querySelector('#expenseTotals').textContent=`Total : ${formatMoney(total)} · Solde : ${formatMoney(total-Number(form.elements.paidAmount.value || 0))}`; };
  for (const name of ['subtotal','taxRate','paidAmount']) form.elements[name].addEventListener('input',totals);
  totals();
  document.querySelector('#expensePaymentFilter').onchange=e=>{if(!mayLeave()){e.target.value=state.expensePaymentFilter;return;}state.expensePaymentFilter=e.target.value;state.expensePage=1;renderAccounting();};
  document.querySelectorAll('[data-expense-page]').forEach(b=>b.onclick=()=>{if(!mayLeave())return;state.expensePage+=Number(b.dataset.expensePage);renderAccounting();});
  document.querySelectorAll('[data-edit-expense]').forEach(b=>b.onclick=async()=>{if(!mayLeave())return;try { state.expenseEditing=(await api(`/api/expenses/${encodeURIComponent(b.dataset.editExpense)}`)).expense;renderAccounting();document.querySelector('#expenseForm').scrollIntoView({block:'start'}); } catch(e){alert(e.message);} });
  document.querySelector('#cancelExpenseEdit')?.addEventListener('click',()=>{if(!mayLeave())return;state.expenseEditing=null;renderAccounting();});
  document.querySelectorAll('[data-expense-file]').forEach(b=>b.onclick=async()=>{const a=state.expenseEditing.attachments[Number(b.dataset.expenseFile)];const blob=await (await fetch(a.data)).blob();const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=a.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
}

function exportAccountingCsv() {
  const rows = [["Type", "Piece", "Date", "Tiers", "Statut", "HT", "TVA", "TTC", "Paye", "Solde"]];
  state.invoices.forEach((invoice) => rows.push(["VENTE", invoice.invoiceNumber, invoice.issueDate, invoice.client, invoice.status, invoice.subtotal, invoice.tax, invoice.total, invoice.paidAmount, invoice.balance]));
  state.expenses.forEach((expense) => rows.push(["DEPENSE", expense.expenseNumber, expense.expenseDate, expense.supplierName, expense.paymentStatus, expense.subtotal, expense.tax, expense.total, expense.paidAmount, expense.balance]));
  downloadCsv("export-comptable-scr.csv", rows);
}

function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function commercialFormFields(item = {}) {
  return `
    <label>Client
      <input name="client" required value="${escapeHtml(item.client || "")}" placeholder="Nom client">
    </label>
    <label>Email contact
      <input name="contactEmail" type="email" value="${escapeHtml(item.contactEmail || "")}" placeholder="client@entreprise.com">
    </label>
    <label>Statut
      <select name="status">
        ${["A chiffrer", "Devis a preparer", "Devis envoye", "Accepte", "Refuse", "Facture envoyee", "Cloture"].map((value) => `<option value="${value}" ${item.status === value ? "selected" : ""}>${value}</option>`).join("")}
      </select>
    </label>
    <label>Source rapport
      <select name="sourceReportId">
        <option value="">Aucun</option>
        ${state.reports.map((report) => `<option value="${escapeHtml(report.id)}" ${item.sourceReportId === report.id ? "selected" : ""}>${escapeHtml(report.clientName)} - ${escapeHtml(report.visitDate)}</option>`).join("")}
      </select>
    </label>
    <label>Montant devis
      <input name="amount" type="number" min="0" step="0.01" value="${escapeHtml(item.amount || 0)}">
    </label>
    <label>Marge %
      <input name="margin" type="number" min="0" max="100" step="0.1" value="${escapeHtml(item.margin || 0)}">
    </label>
    <label>Facture
      <select name="invoiceStatus">
        ${["Non facture", "A facturer", "Envoyee", "En litige", "Annulee"].map((value) => `<option value="${value}" ${item.invoiceStatus === value ? "selected" : ""}>${value}</option>`).join("")}
      </select>
    </label>
    <label>Paiement
      <select name="payment">
        ${["En attente", "Partiel", "Paye", "Retard", "Annule"].map((value) => `<option value="${value}" ${item.payment === value ? "selected" : ""}>${value}</option>`).join("")}
      </select>
    </label>
    <label>Date relance
      <input name="nextFollowUp" type="date" value="${escapeHtml(item.nextFollowUp || "")}">
    </label>
    <label class="full">Notes commerciales
      <textarea name="notes" placeholder="Anomalies a chiffrer, prochain contact, conditions, suivi">${escapeHtml(item.notes || "")}</textarea>
    </label>
  `;
}

async function saveOpportunity(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#commercialMessage");
  if (form.dataset.saving === 'true') return;
  const button = form.querySelector('[type="submit"]');
  form.dataset.saving = 'true';
  if (button) button.disabled = true;
  message.className = '';
  message.setAttribute('role', 'status');
  message.textContent = 'Enregistrement en cours…';
  const data = Object.fromEntries(new FormData(form));
  const id = data.id;
  const payload = {
    client: data.client,
    contactEmail: data.contactEmail,
    sourceReportId: data.sourceReportId,
    status: data.status,
    amount: data.amount,
    margin: data.margin,
    invoiceStatus: data.invoiceStatus,
    payment: data.payment,
    nextFollowUp: data.nextFollowUp,
    notes: data.notes
  };
  try {
    const result = await api(id ? `/api/commercial/${encodeURIComponent(id)}` : "/api/commercial", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    const saved = result.opportunity;
    if (!saved?.id || !saved.client) throw new Error('Le serveur n’a pas confirmé l’enregistrement. Vérifiez la liste avant de réessayer.');
    state.opportunities = [saved, ...state.opportunities.filter(item => item.id !== saved.id)];
    state.commercialEditId = saved.id;
    renderCommercial();
    const confirmation = document.querySelector('#commercialMessage');
    confirmation.setAttribute('role', 'status');
    confirmation.textContent = `Opportunité enregistrée : ${saved.client}. Disponible dans le pipeline et dans la sélection d’opportunité du devis.`;
  } catch (error) {
    const target = message.isConnected ? message : document.querySelector('#commercialMessage');
    if (target) {
      target.className = 'error';
      target.setAttribute('role', 'alert');
      target.textContent = error.message;
      target.scrollIntoView({block:'nearest'});
    }
  } finally {
    delete form.dataset.saving;
    if (button) button.disabled = false;
  }
}

async function createOpportunityFromReport(reportId) {
  await api("/api/commercial/from-report", {
    method: "POST",
    body: JSON.stringify({ reportId })
  });
  state.opportunities = (await api("/api/commercial")).opportunities;
  renderCommercial();
}

function employeeBadgeFor(user) {
  const badges = state.personnelBadges || [];
  if (user.personnelBadgeId) return badges.find((badge) => badge.id === user.personnelBadgeId) || null;
  return badges.find((badge) => badge.userId === user.id) ||
    badges.find((badge) => badge.matricule && user.matricule && normalizeSearch(badge.matricule) === normalizeSearch(user.matricule)) ||
    null;
}

function personnelDirectory() {
  const users = state.users || [];
  const linked = new Set(users.map((user) => employeeBadgeFor(user)?.id).filter(Boolean));
  const badgeEmployees = (state.personnelBadges || []).filter((badge) => !linked.has(badge.id)).map((badge) => ({
    id: `badge:${badge.id}`,
    personnelBadgeId: badge.id,
    name: badge.employeeName,
    matricule: badge.matricule,
    functionTitle: badge.functionTitle,
    employeePhoto: badge.employeePhoto,
    email: "",
    roleLabel: "Sans compte de connexion",
    active: badge.status === "actif"
  }));
  return [...users, ...badgeEmployees];
}

function employeeCompleteness(user, badge = employeeBadgeFor(user)) {
  const checks = [
    { label: "Photo", ok: Boolean(user.employeePhoto || badge?.employeePhoto) },
    { label: "Matricule", ok: Boolean(user.matricule || badge?.matricule) },
    { label: "Fonction", ok: Boolean(user.functionTitle || badge?.functionTitle || user.roleLabel) },
    { label: "Affectation", ok: Boolean(badge?.clientName || badge?.siteName) },
    { label: "Badge", ok: Boolean(badge) },
    { label: "Validité", ok: Boolean(badge?.expiresDate) }
  ];
  const score = Math.round((checks.filter((item) => item.ok).length / checks.length) * 100);
  return { checks, score };
}

function personnelRhAlerts(users, badges) {
  const alerts = [];
  users.filter((user) => user.active).forEach((user) => {
    const badge = employeeBadgeFor(user);
    const completion = employeeCompleteness(user, badge);
    if (!badge) {
      alerts.push({ level: "urgent", title: "Badge à créer", detail: user.name, action: "Créer le badge depuis la fiche employé" });
    } else if (badge.expiresDate && badge.expiresDate < new Date().toISOString().slice(0, 10)) {
      alerts.push({ level: "urgent", title: "Badge expiré", detail: `${badge.employeeName} · ${formatDate(badge.expiresDate)}`, action: "Renouveler ou désactiver" });
    } else if (badge.expiresDate && daysUntil(badge.expiresDate) <= 30) {
      alerts.push({ level: "high", title: "Badge bientôt expiré", detail: `${badge.employeeName} · ${daysUntil(badge.expiresDate)} jour(s)`, action: "Préparer le renouvellement" });
    }
    if (completion.score < 100) {
      const missing = completion.checks.filter((item) => !item.ok).map((item) => item.label).join(", ");
      alerts.push({ level: completion.score < 70 ? "high" : "medium", title: "Fiche RH incomplète", detail: user.name, action: missing });
    }
  });
  badges.filter((badge) => ["suspendu", "perdu", "desactive"].includes(badge.status)).forEach((badge) => {
    alerts.push({ level: "medium", title: "Badge non actif", detail: badge.employeeName, action: BADGE_STATUSES[badge.status] || badge.status });
  });
  return alerts.slice(0, 8);
}

function personnelPriorityPanel(alerts) {
  return `
    <section class="panel rh-priority-panel">
      <div class="toolbar">
        <div><strong>Priorités RH</strong><p class="muted">Points à corriger avant le déploiement terrain.</p></div>
        <span class="status-badge ${alerts.length ? "prospect" : "ok"}">${alerts.length ? `${alerts.length} point(s)` : "À jour"}</span>
      </div>
      <div class="rh-priority-grid">
        ${alerts.map((alert) => `
          <article class="rh-priority-item ${escapeHtml(alert.level)}">
            <span>${alert.level === "urgent" ? inlineIcon("alert") : inlineIcon("calendar")}</span>
            <div>
              <strong>${escapeHtml(alert.title)}</strong>
              <p>${escapeHtml(alert.detail)}</p>
              <small>${escapeHtml(alert.action)}</small>
            </div>
          </article>
        `).join("") || `<article class="rh-priority-empty">Aucune priorité RH bloquante pour le moment.</article>`}
      </div>
    </section>
  `;
}

function renderPersonnelBadges() {
  if (!roleCanAdminUsers()) {
    document.querySelector("#view").innerHTML = `<div class="locked">Accès réservé à la Direction.</div>`;
    return;
  }
  const badges = state.personnelBadges || [];
  const users = personnelDirectory();
  const today = new Date().toISOString().slice(0, 10);
  const active = badges.filter((badge) => badge.status === "actif" && (!badge.expiresDate || badge.expiresDate >= today)).length;
  const expiring = badges.filter((badge) => badge.expiresDate && badge.expiresDate >= today && daysUntil(badge.expiresDate) <= 30).length;
  const blocked = badges.filter((badge) => ["suspendu", "perdu", "desactive"].includes(badge.status)).length;
  const incomplete = users.filter((user) => user.active && employeeCompleteness(user).score < 100).length;
  const alerts = personnelRhAlerts(users, badges);
  const edit = badges.find((badge) => badge.id === state.personnelBadgeEditId);
  if (!state.selectedPersonnelUserId || !users.some((user) => user.id === state.selectedPersonnelUserId)) {
    state.selectedPersonnelUserId = users.find((user) => user.active)?.id || users[0]?.id || "";
  }
  document.querySelector("#view").innerHTML = `
    <section class="personnel-shell stack">
      <section class="clients-page-head">
        <div>
          <span class="section-kicker">RH / Personnel</span>
          <h2>Personnel SCR</h2>
          <p>Fiches employés, affectations, habilitations, documents et badges professionnels.</p>
        </div>
        <div class="row-actions">
          <button type="button" class="secondary" data-personnel-tab="personnel">${inlineIcon("clients")}Personnel</button>
          <button type="button" class="secondary" data-personnel-tab="badges">${inlineIcon("qr")}Badges</button>
          <button type="button" class="secondary" id="newStslBadge">${inlineIcon("clients")}Modèle STSL</button>
        </div>
      </section>
      <section class="clients-kpi-grid">
        ${portfolioKpi("Personnel actif", users.filter((user) => user.active).length, "clients", "red")}
        ${portfolioKpi("Badges actifs", active, "qr", "blue")}
        ${portfolioKpi("Expiration ≤ 30 jours", expiring, "calendar", "orange")}
        ${portfolioKpi("Fiches incomplètes", incomplete + blocked, "alert", "green")}
      </section>
      ${personnelPriorityPanel(alerts)}
      <section class="client-tabs personnel-tabs">
        <button type="button" class="${state.personnelTab === "personnel" ? "active" : ""}" data-personnel-tab="personnel">Personnel</button>
        <button type="button" class="${state.personnelTab === "badges" ? "active" : ""}" data-personnel-tab="badges">Badges professionnels</button>
      </section>
      ${state.personnelTab === "badges" ? personnelBadgesRegistryHtml(badges) : personnelEmployeesHtml()}
      ${state.personnelBadgeModal ? personnelBadgeModalHtml(edit, state.personnelBadgeModal === "stsl") : ""}
    </section>
  `;
  bindPersonnelBadges();
}

function personnelBadgesRegistryHtml(badges) {
  return `
    <section class="panel stack">
      <div class="toolbar">
        <div><strong>Registre des badges</strong><p class="muted">${badges.length} badge(s) enregistré(s)</p></div>
        <button type="button" id="newPersonnelBadge">${inlineIcon("plus")}Nouveau badge</button>
      </div>
      <div class="table-wrap modern-table-wrap">
        <table class="modern-table">
          <thead><tr><th>Employé</th><th>Matricule</th><th>Fonction</th><th>Affectation</th><th>Validité</th><th>Statut</th><th>Actions</th></tr></thead>
          <tbody>${badges.map((badge) => personnelBadgeRow(badge)).join("") || `<tr><td colspan="7">Aucun badge professionnel créé.</td></tr>`}</tbody>
        </table>
      </div>
    </section>
  `;
}

function personnelEmployeesHtml() {
  const users = personnelDirectory();
  const selectedUser = users.find((user) => user.id === state.selectedPersonnelUserId) || users[0];
  const activeUsers = users.filter((user) => user.active).length;
  return `
    <section class="personnel-workspace">
      <section class="panel stack personnel-list">
        <div class="toolbar">
          <div><strong>Personnel</strong><p class="muted">${activeUsers} actif(s) · ${users.length} fiche(s)</p></div>
          <button type="button" class="secondary" data-open-users-admin>Gérer les comptes</button>
        </div>
        ${users.map((user) => personnelEmployeeButton(user)).join("") || `<p class="muted">Aucun employé enregistré.</p>`}
      </section>
      ${selectedUser ? personnelEmployeeFileHtml(selectedUser) : `<section class="panel"><p class="muted">Sélectionnez un employé.</p></section>`}
    </section>
  `;
}

function personnelEmployeeButton(user) {
  const linkedBadge = employeeBadgeFor(user);
  const completion = employeeCompleteness(user, linkedBadge);
  return `
    <button type="button" class="employee-row ${state.selectedPersonnelUserId === user.id ? "active" : ""}" data-select-personnel-user="${escapeHtml(user.id)}">
      <span class="badge-avatar">${user.employeePhoto ? `<img src="${escapeHtml(user.employeePhoto)}" alt="${escapeHtml(user.name)}">` : escapeHtml(initials(user.name))}</span>
      <span><strong>${escapeHtml(user.name)}</strong><small>${escapeHtml(user.functionTitle || user.roleLabel || user.role)}</small></span>
      <em>${linkedBadge ? escapeHtml(BADGE_STATUSES[linkedBadge.status] || linkedBadge.status) : "Sans badge"} · ${completion.score}%</em>
    </button>
  `;
}

function personnelEmployeeFileHtml(user) {
  const badge = employeeBadgeFor(user);
  const completion = employeeCompleteness(user, badge);
  const missing = completion.checks.filter((item) => !item.ok);
  const badgeStatus = badge ? (BADGE_STATUSES[badge.status] || badge.status) : "Aucun badge lié";
  const affectation = badge ? [badge.clientName, badge.siteName].filter(Boolean).join(" - ") : "";
  return `
    <section class="panel stack personnel-file">
      <div class="personnel-file-head">
        <div class="badge-photo-large">${user.employeePhoto ? `<img src="${escapeHtml(user.employeePhoto)}" alt="${escapeHtml(user.name)}">` : escapeHtml(initials(user.name))}</div>
        <div class="personnel-file-title">
          <span class="section-kicker">Fiche employé</span>
          <h3>${escapeHtml(user.name)}</h3>
          <p class="muted">${escapeHtml([user.email, user.roleLabel || user.role].filter(Boolean).join(" · "))}</p>
          <div class="completion-line">
            <span><b style="width:${completion.score}%"></b></span>
            <strong>${completion.score}% complet</strong>
          </div>
        </div>
        <div class="personnel-file-actions">
          <span class="status-badge ${user.active ? "ok" : "archived"}">${user.active ? "Actif" : "Désactivé"}</span>
          ${user.personnelBadgeId ? `<button type="button" class="secondary" data-edit-badge="${escapeHtml(user.personnelBadgeId)}">Modifier les informations</button>` : `<button type="button" class="secondary" data-open-users-admin="${escapeHtml(user.id)}">Modifier le compte</button>`}
        </div>
      </div>
      ${missing.length ? `<div class="rh-missing-line">${inlineIcon("alert")}À compléter : ${escapeHtml(missing.map((item) => item.label).join(", "))}</div>` : ""}
      <div class="personnel-file-tabs">
        ${personnelFileCard("Informations professionnelles", [
          ["Matricule", user.matricule || "À renseigner"],
          ["Fonction", user.functionTitle || user.roleLabel || "-"],
          ["Compte", user.personnelBadgeId ? "Aucun accès à l’application" : user.email || "-"]
        ])}
        ${personnelFileCard("Affectation actuelle", [
          ["Client / site", affectation || "À affecter"],
          ["Employeur", badge?.employer || "SCR SARL"]
        ])}
        ${personnelFileCard("Formations / Habilitations", [
          ["Sécurité incendie", "À compléter"],
          ["HSE / EPI", "À compléter"],
          ["Validité", "À définir"]
        ])}
        ${personnelBadgeFileCard(user, badge)}
        ${personnelFileCard("Documents RH", [
          ["Photo", user.employeePhoto || badge?.employeePhoto ? "Disponible" : "À ajouter"],
          ["Contrat / pièces", "À compléter"]
        ])}
        ${personnelFileCard("Historique RH", [
          ["Dernier badge", badge ? formatDate(badge.issuedDate) : "Aucun"],
          ["Statut badge", badgeStatus]
        ])}
      </div>
    </section>
  `;
}

function personnelFileCard(title, rows) {
  return `
    <article class="personnel-file-card">
      <strong>${escapeHtml(title)}</strong>
      ${rows.map(([label, value]) => `<p><span>${escapeHtml(label)}</span><b>${escapeHtml(value || "-")}</b></p>`).join("")}
    </article>
  `;
}

function personnelBadgeFileCard(user, badge) {
  if (!badge) {
    return `
      <article class="personnel-file-card badge-card">
        <strong>Badge</strong>
        <p><span>Statut</span><b>Aucun badge lié</b></p>
        <button type="button" data-create-badge-for-user="${escapeHtml(user.id)}">Créer le badge</button>
      </article>
    `;
  }
  return `
    <article class="personnel-file-card badge-card">
      <strong>Badge</strong>
      <p><span>Matricule</span><b>${escapeHtml(badge.matricule)}</b></p>
      <p><span>Validité</span><b>${escapeHtml(formatDate(badge.expiresDate))}</b></p>
      <p><span>Statut</span><b>${escapeHtml(BADGE_STATUSES[badge.status] || badge.status)}</b></p>
      <div class="row-actions">
        <button type="button" class="secondary" data-edit-badge="${escapeHtml(badge.id)}">Modifier</button>
        <button type="button" class="secondary" data-print-badge="${escapeHtml(badge.id)}">Aperçu</button>
        <button type="button" class="secondary" data-pdf-badge="${escapeHtml(badge.id)}">PDF</button>
      </div>
    </article>
  `;
}

function daysUntil(dateValue) {
  const date = new Date(`${dateValue}T00:00:00`).getTime();
  if (!Number.isFinite(date)) return Infinity;
  return Math.ceil((date - Date.now()) / (24 * 60 * 60 * 1000));
}

function personnelBadgeRow(badge) {
  const publicUrl = badge.qrUrl || `${window.location.origin}/badge/${encodeURIComponent(badge.matricule)}`;
  return `
    <tr>
      <td>
        <div class="badge-person">
          <div class="badge-avatar">${badge.employeePhoto ? `<img src="${escapeHtml(badge.employeePhoto)}" alt="${escapeHtml(badge.employeeName)}">` : escapeHtml(initials(badge.employeeName))}</div>
          <div><strong>${escapeHtml(badge.employeeName)}</strong><div class="muted">${escapeHtml(badge.badgeNumber || "-")}</div></div>
        </div>
      </td>
      <td><strong>${escapeHtml(badge.matricule)}</strong><div class="muted">QR permanent</div></td>
      <td>${escapeHtml(badge.functionTitle)}</td>
      <td>${escapeHtml([badge.clientName, badge.siteName].filter(Boolean).join(" - ") || "-")}</td>
      <td>${escapeHtml(formatDate(badge.issuedDate))}<div class="muted">au ${escapeHtml(formatDate(badge.expiresDate))}</div></td>
      <td><span class="status-badge ${badgeStatusTone(badge)}">${escapeHtml(BADGE_STATUSES[badge.status] || badge.status)}</span></td>
      <td>
        <div class="table-actions">
          <button type="button" class="secondary" data-edit-badge="${escapeHtml(badge.id)}">Modifier</button>
          <button type="button" class="secondary" data-print-badge="${escapeHtml(badge.id)}">Aperçu</button>
          <button type="button" class="secondary" data-pdf-badge="${escapeHtml(badge.id)}">PDF</button>
          <details class="actions-menu">
            <summary>⋯</summary>
            <div>
              <button type="button" data-open-public-badge="${escapeHtml(publicUrl)}">Page QR publique</button>
              <button type="button" data-renew-badge="${escapeHtml(badge.id)}">Renouveler</button>
              <button type="button" class="danger-text" data-disable-badge="${escapeHtml(badge.id)}">Désactiver / perdu</button>
            </div>
          </details>
        </div>
      </td>
    </tr>
  `;
}

function badgeStatusTone(badge) {
  if (badge.status === "actif" && (!badge.expiresDate || badge.expiresDate >= new Date().toISOString().slice(0, 10))) return "ok";
  if (badge.status === "suspendu") return "prospect";
  return "archived";
}

function initials(value) {
  return String(value || "SCR").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "SCR";
}

function personnelBadgeModalHtml(edit = null, stslPreset = false) {
  const defaultExpiry = `${new Date().getFullYear()}-12-31`;
  const linkedUser = state.users.find((user) => user.id === (edit?.userId || state.personnelBadgeUserId));
  const badge = edit || (stslPreset ? {
    userId: linkedUser?.id || "",
    employeeName: linkedUser?.name || "",
    employeePhoto: linkedUser?.employeePhoto || "",
    employer: "SCR SARL",
    clientName: "STSL",
    siteName: "STSL",
    functionTitle: linkedUser?.functionTitle || "Intervenant en sécurité incendie",
    matricule: linkedUser?.matricule || "SCR-STSL-",
    issuedDate: new Date().toISOString().slice(0, 10),
    expiresDate: defaultExpiry,
    status: "actif"
  } : {
    userId: linkedUser?.id || "",
    employeeName: linkedUser?.name || "",
    employeePhoto: linkedUser?.employeePhoto || "",
    employer: "SCR SARL",
    functionTitle: linkedUser?.functionTitle || linkedUser?.roleLabel || "",
    matricule: linkedUser?.matricule || "",
    issuedDate: new Date().toISOString().slice(0, 10),
    expiresDate: defaultExpiry,
    status: "actif"
  });
  const clientOptions = (state.clients || [])
    .map((client) => client.name)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "fr"))
    .map((name) => `<option value="${escapeHtml(name)}"></option>`)
    .join("");
  const siteOptions = (state.sites || [])
    .map((site) => [site.name || site.siteName, site.clientName].filter(Boolean).join(" - "))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "fr"))
    .map((name) => `<option value="${escapeHtml(name)}"></option>`)
    .join("");
  return `
    <div class="modal-backdrop" data-close-personnel-badge>
      <section class="modal-card personnel-badge-modal" role="dialog" aria-modal="true" aria-label="Badge professionnel">
        <div class="modal-head">
          <div><span class="section-kicker">Badge professionnel</span><h3>${edit ? "Modifier le badge" : "Nouveau badge"}</h3></div>
          <button type="button" class="secondary icon" data-close-personnel-badge>×</button>
        </div>
        <form class="stack" id="personnelBadgeForm">
          <input type="hidden" name="id" value="${escapeHtml(edit?.id || "")}">
          <input type="hidden" name="employeePhoto" id="personnelBadgePhotoValue" value="${escapeHtml(badge.employeePhoto || "")}">
          <div class="badge-form-layout">
            <div class="badge-photo-upload">
              <div class="badge-photo-large" id="personnelBadgePhotoPreview">${badge.employeePhoto ? `<img src="${escapeHtml(badge.employeePhoto)}" alt="${escapeHtml(badge.employeeName || "Photo")}">` : escapeHtml(initials(badge.employeeName || "SCR"))}</div>
              <label>Photo de l’employé<input id="personnelBadgePhotoInput" type="file" accept="image/*"></label>
            </div>
            <div class="form-grid">
              <label>Fiche employé
                <select name="userId" id="personnelBadgeUser">
                  <option value="">Non lié à un compte utilisateur</option>
                  ${state.users.filter((user) => user.active).map((user) => `<option value="${escapeHtml(user.id)}" ${badge.userId === user.id ? "selected" : ""}>${escapeHtml(user.name)} - ${escapeHtml(user.roleLabel || user.role)}</option>`).join("")}
                </select>
              </label>
              <label>Nom et prénom<input name="employeeName" required value="${escapeHtml(badge.employeeName || "")}" placeholder="Ex: KOUESSAN John"></label>
              <label>Matricule SCR<input name="matricule" required value="${escapeHtml(badge.matricule || "")}" placeholder="SCR-STSL-0247"></label>
              <label>Numéro badge<input name="badgeNumber" value="${escapeHtml(badge.badgeNumber || "")}" placeholder="Automatique si vide"></label>
              <label>Fonction<input name="functionTitle" required value="${escapeHtml(badge.functionTitle || "")}"></label>
              <label>Employeur<input name="employer" required value="${escapeHtml(badge.employer || "SCR SARL")}"></label>
              <label>Client<input name="clientName" list="personnelClientOptions" value="${escapeHtml(badge.clientName || "")}" placeholder="STSL, AGL, MOOV..."></label>
              <label>Site d’affectation<input name="siteName" list="personnelSiteOptions" value="${escapeHtml(badge.siteName || "")}" placeholder="Site client"></label>
              <label>Date de délivrance<input name="issuedDate" type="date" value="${escapeHtml(badge.issuedDate || "")}"></label>
              <label>Date d’expiration<input name="expiresDate" type="date" value="${escapeHtml(badge.expiresDate || "")}"></label>
              <label>Statut
                <select name="status">${Object.entries(BADGE_STATUSES).map(([value, label]) => `<option value="${value}" ${badge.status === value ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}</select>
              </label>
              <label>Motif désactivation / remplacement<input name="disableReason" value="${escapeHtml(badge.disableReason || badge.replacementReason || "")}" placeholder="Perte, retrait, renouvellement..."></label>
            </div>
          </div>
          <datalist id="personnelClientOptions">${clientOptions}</datalist>
          <datalist id="personnelSiteOptions">${siteOptions}</datalist>
          <div class="modal-actions">
            <button type="button" class="secondary" data-close-personnel-badge>Annuler</button>
            <button type="submit">Enregistrer le badge</button>
          </div>
          <p id="personnelBadgeMessage"></p>
        </form>
      </section>
    </div>
  `;
}

function bindPersonnelBadges() {
  document.querySelectorAll("[data-personnel-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      state.personnelTab = button.dataset.personnelTab;
      renderPersonnelBadges();
    });
  });
  document.querySelectorAll("[data-select-personnel-user]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedPersonnelUserId = button.dataset.selectPersonnelUser;
      renderPersonnelBadges();
    });
  });
  document.querySelectorAll("[data-open-users-admin]").forEach((button) => {
    button.addEventListener("click", () => {
      state.userEditId = button.dataset.openUsersAdmin || "";
      state.view = "users";
      renderShell();
    });
  });
  document.querySelector("#newPersonnelBadge")?.addEventListener("click", () => {
    state.personnelBadgeEditId = "";
    state.personnelBadgeUserId = "";
    state.personnelBadgeModal = "new";
    renderPersonnelBadges();
  });
  document.querySelector("#newStslBadge")?.addEventListener("click", () => {
    state.personnelBadgeEditId = "";
    state.personnelBadgeUserId = state.users.some((user) => user.id === state.selectedPersonnelUserId) ? state.selectedPersonnelUserId : "";
    state.personnelBadgeModal = "stsl";
    renderPersonnelBadges();
  });
  document.querySelectorAll("[data-create-badge-for-user]").forEach((button) => {
    button.addEventListener("click", () => {
      state.personnelBadgeEditId = "";
      state.personnelBadgeUserId = button.dataset.createBadgeForUser;
      state.personnelBadgeModal = "new";
      renderPersonnelBadges();
    });
  });
  document.querySelectorAll("[data-close-personnel-badge]").forEach((element) => {
    element.addEventListener("click", () => {
      state.personnelBadgeModal = "";
      state.personnelBadgeEditId = "";
      state.personnelBadgeUserId = "";
      renderPersonnelBadges();
    });
  });
  document.querySelector(".personnel-badge-modal")?.addEventListener("click", (event) => event.stopPropagation());
  document.querySelector("#personnelBadgeForm")?.addEventListener("submit", savePersonnelBadge);
  document.querySelector("#personnelBadgeUser")?.addEventListener("change", (event) => {
    const selected = state.users.find((user) => user.id === event.currentTarget.value);
    const nameInput = document.querySelector("[name='employeeName']");
    const matriculeInput = document.querySelector("[name='matricule']");
    const functionInput = document.querySelector("[name='functionTitle']");
    const photoInput = document.querySelector("#personnelBadgePhotoValue");
    const photoPreview = document.querySelector("#personnelBadgePhotoPreview");
    if (selected && nameInput && !nameInput.value) nameInput.value = selected.name;
    if (selected && matriculeInput && !matriculeInput.value) matriculeInput.value = selected.matricule || "";
    if (selected && functionInput && (!functionInput.value || functionInput.value === "Intervenant en sécurité incendie")) functionInput.value = selected.functionTitle || selected.roleLabel || "";
    if (selected?.employeePhoto && photoInput && photoPreview && !photoInput.value) {
      photoInput.value = selected.employeePhoto;
      photoPreview.innerHTML = `<img src="${escapeHtml(selected.employeePhoto)}" alt="${escapeHtml(selected.name)}">`;
    }
  });
  document.querySelector("#personnelBadgePhotoInput")?.addEventListener("change", previewPersonnelBadgePhoto);
  document.querySelectorAll("[data-edit-badge]").forEach((button) => {
    button.addEventListener("click", () => {
      state.personnelBadgeEditId = button.dataset.editBadge;
      state.personnelBadgeUserId = "";
      state.personnelBadgeModal = "edit";
      renderPersonnelBadges();
    });
  });
  document.querySelectorAll("[data-print-badge]").forEach((button) => {
    button.addEventListener("click", () => window.open(`/api/personnel-badges/${encodeURIComponent(button.dataset.printBadge)}/print`, "_blank", "noopener"));
  });
  document.querySelectorAll("[data-pdf-badge]").forEach((button) => {
    button.addEventListener("click", () => window.open(`/api/personnel-badges/${encodeURIComponent(button.dataset.pdfBadge)}/pdf`, "_blank", "noopener"));
  });
  document.querySelectorAll("[data-open-public-badge]").forEach((button) => {
    button.addEventListener("click", () => window.open(button.dataset.openPublicBadge, "_blank", "noopener"));
  });
  document.querySelectorAll("[data-renew-badge]").forEach((button) => {
    button.addEventListener("click", () => renewPersonnelBadge(button.dataset.renewBadge));
  });
  document.querySelectorAll("[data-disable-badge]").forEach((button) => {
    button.addEventListener("click", () => disablePersonnelBadge(button.dataset.disableBadge));
  });
}

async function previewPersonnelBadgePhoto(event) {
  const file = event.currentTarget.files?.[0];
  if (!file) return;
  const dataUrl = await fileToDataUrl(file);
  document.querySelector("#personnelBadgePhotoValue").value = dataUrl;
  document.querySelector("#personnelBadgePhotoPreview").innerHTML = `<img src="${escapeHtml(dataUrl)}" alt="Photo badge">`;
}

async function savePersonnelBadge(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#personnelBadgeMessage");
  const payload = Object.fromEntries(new FormData(form));
  const id = payload.id;
  delete payload.id;
  try {
    await api(id ? `/api/personnel-badges/${encodeURIComponent(id)}` : "/api/personnel-badges", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    state.personnelBadges = (await api("/api/personnel-badges")).badges;
    state.personnelBadgeModal = "";
    state.personnelBadgeEditId = "";
    renderPersonnelBadges();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

async function renewPersonnelBadge(id) {
  const expiresDate = prompt("Nouvelle date d’expiration (AAAA-MM-JJ) :", `${new Date().getFullYear()}-12-31`);
  if (!expiresDate) return;
  await api(`/api/personnel-badges/${encodeURIComponent(id)}/renew`, {
    method: "POST",
    body: JSON.stringify({ expiresDate, replacementReason: "Renouvellement" })
  });
  state.personnelBadges = (await api("/api/personnel-badges")).badges;
  renderPersonnelBadges();
}

async function disablePersonnelBadge(id) {
  const reason = prompt("Motif de désactivation, perte ou retrait :");
  if (!reason) return;
  await api(`/api/personnel-badges/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "desactive", disableReason: reason })
  });
  state.personnelBadges = (await api("/api/personnel-badges")).badges;
  renderPersonnelBadges();
}

function renderUsers(editId = state.userEditId || "") {
  state.userEditId = editId || "";
  if (!roleCanAdminUsers()) {
    document.querySelector("#view").innerHTML = `<div class="locked">Acces reserve a la direction.</div>`;
    return;
  }
  const active = state.users.filter((item) => item.active).length;
  const technicians = state.users.filter((item) => item.active && userBaseRole(item.role) === "technician").length;
  const nonTechnicians = state.users.filter((item) => item.active && userBaseRole(item.role) !== "technician").length;
  document.querySelector("#view").innerHTML = `
    <section class="grid">
      <div class="panel span-4 metric"><span class="muted">Utilisateurs actifs</span><strong>${active}</strong></div>
      <div class="panel span-4 metric"><span class="muted">Techniciens</span><strong>${technicians}</strong></div>
      <div class="panel span-4 metric"><span class="muted">Administratif / encadrement</span><strong>${nonTechnicians}</strong></div>
    </section>
    <section class="grid">
      <form class="panel stack span-5" id="userForm">
        <input type="hidden" name="id" value="${escapeHtml(editId)}">
        <strong>${editId ? "Modifier un utilisateur" : "Ajouter un utilisateur"}</strong>
        ${userFormFields(state.users.find((item) => item.id === editId))}
        <div class="toolbar">
          ${editId ? `<button type="button" class="secondary" id="cancelEdit">Annuler</button>` : ""}
          <button type="submit">${editId ? "Enregistrer" : "Creer l'utilisateur"}</button>
        </div>
        <p id="userMessage"></p>
      </form>
      <section class="panel span-7">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Nom</th><th>Role</th><th>Statut</th><th>Actions</th></tr></thead>
            <tbody>
              ${state.users.map((item) => `
                <tr>
                  <td><strong>${escapeHtml(item.name)}</strong><div class="muted">${escapeHtml(item.email)}</div></td>
                  <td>${escapeHtml(item.roleLabel)}</td>
                  <td><span class="badge ${item.active ? "" : "inactive"}">${item.active ? "Actif" : "Desactive"}</span></td>
                  <td>
                    <div class="table-actions">
                      <button class="secondary" data-edit-user="${escapeHtml(item.id)}">Modifier</button>
                      ${item.active
                        ? `<button class="danger-text" data-delete-user="${escapeHtml(item.id)}" ${item.id === state.user?.id ? "disabled" : ""}>Supprimer</button>`
                        : `<button class="secondary" data-reactivate-user="${escapeHtml(item.id)}">Réactiver</button>`}
                    </div>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>
    </section>
    ${roleManagementPanel()}
    ${clientPortalAccessPanel()}
  `;
  document.querySelector("#userForm").addEventListener("submit", saveUser);
  document.querySelector("#userEmployeePhotoInput")?.addEventListener("change", previewUserEmployeePhoto);
  document.querySelector("#generateUserPassword")?.addEventListener("click", () => {
    fillGeneratedPassword("#userForm [name='password']", "#userMessage");
  });
  document.querySelector("#generateClientPortalPassword")?.addEventListener("click", () => {
    fillGeneratedPassword("#clientPortalAccountForm [name='password']", "#clientPortalAccountMessage");
  });
  document.querySelector("#cancelEdit")?.addEventListener("click", () => {
    state.userEditId = "";
    renderUsers();
  });
  document.querySelectorAll("[data-edit-user]").forEach((button) => {
    button.addEventListener("click", () => {
      state.userEditId = button.dataset.editUser;
      renderUsers(state.userEditId);
    });
  });
  document.querySelectorAll("[data-delete-user]").forEach((button) => {
    button.addEventListener("click", () => deleteUser(button.dataset.deleteUser));
  });
  document.querySelectorAll("[data-reactivate-user]").forEach((button) => {
    button.addEventListener("click", () => reactivateUser(button.dataset.reactivateUser));
  });
  document.querySelector("#roleForm")?.addEventListener("submit", saveUserRole);
  document.querySelector("#clientPortalAccountForm")?.addEventListener("submit", saveClientPortalAccount);
  document.querySelector("#clientPortalAccessForm")?.addEventListener("submit", saveClientPortalAccess);
  bindClientPortalCompaniesForm();
  document.querySelector("#cancelRoleEdit")?.addEventListener("click", () => {
    state.roleEditId = "";
    renderUsers(editId);
  });
  document.querySelectorAll("[data-edit-role]").forEach((button) => {
    button.addEventListener("click", () => {
      state.roleEditId = button.dataset.editRole;
      renderUsers(editId);
    });
  });
}

function userFormFields(user) {
  const role = user?.role || "technician";
  const selectableRoles = state.userRoles.filter((item) => item.active || item.id === role);
  return `
    <label>Nom
      <input name="name" required value="${escapeHtml(user?.name || "")}" placeholder="Nom complet">
    </label>
    <label>Courriel
      <input name="email" type="email" required value="${escapeHtml(user?.email || "")}" placeholder="prenom@scr.ca">
    </label>
    <label>Role
      <select name="role" required>
        ${selectableRoles.map((item) => `<option value="${escapeHtml(item.id)}" ${role === item.id ? "selected" : ""}>${escapeHtml(item.label)} · ${escapeHtml(item.baseRoleLabel || item.baseRole)}</option>`).join("")}
      </select>
    </label>
    <input type="hidden" name="employeePhoto" id="userEmployeePhotoValue" value="${escapeHtml(user?.employeePhoto || "")}">
    <label>Photo employé
      <input id="userEmployeePhotoInput" type="file" accept="image/*">
    </label>
    <label>Matricule RH
      <input name="matricule" value="${escapeHtml(user?.matricule || "")}" placeholder="Ex: SCR-STSL-0247">
    </label>
    <label>Fonction RH
      <input name="functionTitle" value="${escapeHtml(user?.functionTitle || "")}" placeholder="Ex: Intervenant en sécurité incendie">
    </label>
    <label>Mot de passe ${user ? "<span class=\"hint\">laisser vide pour conserver</span>" : ""}
      <span class="input-action">
        <input name="password" type="text" minlength="12" autocomplete="new-password" placeholder="${user ? "Nouveau mot de passe si besoin" : "Automatique si vide"}">
        <button type="button" class="secondary compact" id="generateUserPassword">Générer</button>
      </span>
    </label>
    <label class="check">
      <input name="active" type="checkbox" ${user?.active === false ? "" : "checked"}>
      <span>Compte actif</span>
    </label>
  `;
}

function userBaseRole(roleId) {
  return state.userRoles.find((item) => item.id === roleId)?.baseRole || roleId;
}

function roleManagementPanel() {
  const editRole = state.userRoles.find((item) => item.id === state.roleEditId);
  return `
    <section class="grid">
      <form class="panel stack span-5" id="roleForm">
        <input type="hidden" name="id" value="${escapeHtml(editRole?.id || "")}">
        <strong>${editRole ? "Modifier un rôle RH" : "Ajouter un rôle RH"}</strong>
        <p class="muted">Le nom du rôle est libre. Le profil de permissions détermine les accès réels au logiciel.</p>
        ${roleFormFields(editRole)}
        <div class="toolbar">
          ${editRole ? `<button type="button" class="secondary" id="cancelRoleEdit">Annuler</button>` : ""}
          <button type="submit">${editRole ? "Enregistrer le rôle" : "Créer le rôle"}</button>
        </div>
        <p id="roleMessage"></p>
      </form>
      <section class="panel span-7">
        <div class="section-head">
          <div><strong>Rôles disponibles</strong><p class="muted">${state.userRoles.length} rôle(s) configuré(s)</p></div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Rôle</th><th>Permissions</th><th>Statut</th><th>Action</th></tr></thead>
            <tbody>
              ${state.userRoles.map((item) => `
                <tr>
                  <td><strong>${escapeHtml(item.label)}</strong><div class="muted">${escapeHtml(item.id)}${item.system ? " · système" : ""}</div></td>
                  <td>${escapeHtml(item.baseRoleLabel || item.baseRole)}<div class="muted">${escapeHtml(item.description || "Aucune description")}</div></td>
                  <td><span class="badge ${item.active ? "" : "inactive"}">${item.active ? "Actif" : "Désactivé"}</span></td>
                  <td><button class="secondary" data-edit-role="${escapeHtml(item.id)}">Modifier</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  `;
}

function roleFormFields(role) {
  const baseRole = role?.baseRole || "sales";
  const isSystem = Boolean(role?.system);
  return `
    <label>Nom du rôle
      <input name="label" required value="${escapeHtml(role?.label || "")}" placeholder="Ex: Secrétaire">
    </label>
    ${role ? `<label>Identifiant<input value="${escapeHtml(role.id)}" disabled></label>` : ""}
    <label>Profil de permissions
      <select name="baseRole" required>
        ${state.baseRoles.map((item) => `<option value="${escapeHtml(item.id)}" ${baseRole === item.id ? "selected" : ""}>${escapeHtml(item.label)}</option>`).join("")}
      </select>
    </label>
    <label>Description
      <textarea name="description" placeholder="Ex: Accueil, suivi administratif, préparation de documents">${escapeHtml(role?.description || "")}</textarea>
    </label>
    <label class="check">
      <input name="active" type="checkbox" ${role?.active === false ? "" : "checked"} ${isSystem ? "disabled" : ""}>
      <span>Rôle actif${isSystem ? " · rôle système protégé" : ""}</span>
    </label>
  `;
}

function clientPortalAccessPanel() {
  const portalRoles = state.userRoles.filter((role) => String(role.baseRole || role.id).startsWith("client_"));
  const activeUsers = state.users.filter((user) => user.active && String(userBaseRole(user.role)).startsWith("client_"));
  const activeClients = state.clients.filter((client) => client.active);
  const activeSites = state.sites.filter((site) => site.active);
  return `
    <section class="grid">
      <section class="panel stack span-5">
        <form class="stack" id="clientPortalAccountForm">
          <strong>Créer identifiant client</strong>
          <p class="muted">Crée un compte portail rattaché à un client. Si le mot de passe est vide, SCR génère un mot de passe temporaire.</p>
          <label>Nom du contact
            <input name="name" required placeholder="Ex: Responsable QHSE TotalEnergies">
          </label>
          <label>Email de connexion
            <input name="email" type="email" required placeholder="client@entreprise.com">
          </label>
          <label>Client
            <select name="clientId" required>
              <option value="">Choisir un client</option>
              ${activeClients.map((client) => `<option value="${escapeHtml(client.id)}">${escapeHtml(client.name)}</option>`).join("")}
            </select>
          </label>
          <label>Site optionnel
            <select name="siteId">
              <option value="">Tous les sites du client</option>
              ${activeSites.map((site) => `<option value="${escapeHtml(site.id)}">${escapeHtml(site.clientName || "")} · ${escapeHtml(site.name)}</option>`).join("")}
            </select>
          </label>
          <label>Rôle portail
            <select name="portalRole" required>
              ${portalRoles.map((role) => `<option value="${escapeHtml(role.id)}">${escapeHtml(role.label)}</option>`).join("")}
            </select>
          </label>
          <label>Mot de passe temporaire
            <span class="input-action">
              <input name="password" type="text" minlength="12" placeholder="Automatique si vide">
              <button type="button" class="secondary compact" id="generateClientPortalPassword">Générer</button>
            </span>
          </label>
          <label class="check">
            <input name="resetPassword" type="checkbox">
            <span>Réinitialiser le mot de passe si cet email existe déjà</span>
          </label>
          <button type="submit">Créer l’identifiant</button>
          <p id="clientPortalAccountMessage"></p>
        </form>
        <hr class="soft">
        <form class="stack" id="clientPortalAccessForm">
          <strong>Rattacher un utilisateur existant</strong>
          <p class="muted">Ajoute un accès portail à un compte déjà créé dans SCR Gestion.</p>
          <label>Utilisateur
            <select name="userId" required>
              <option value="">Choisir un utilisateur</option>
              ${activeUsers.map((user) => `<option value="${escapeHtml(user.id)}">${escapeHtml(user.name)} · ${escapeHtml(user.email)}</option>`).join("")}
            </select>
          </label>
          <label>Client
            <select name="clientId" required>
              <option value="">Choisir un client</option>
              ${activeClients.map((client) => `<option value="${escapeHtml(client.id)}">${escapeHtml(client.name)}</option>`).join("")}
            </select>
          </label>
          <label>Site optionnel
            <select name="siteId">
              <option value="">Tous les sites du client</option>
              ${activeSites.map((site) => `<option value="${escapeHtml(site.id)}">${escapeHtml(site.clientName || "")} · ${escapeHtml(site.name)}</option>`).join("")}
            </select>
          </label>
          <label>Rôle portail
            <select name="portalRole" required>
              ${portalRoles.map((role) => `<option value="${escapeHtml(role.id)}">${escapeHtml(role.label)}</option>`).join("")}
            </select>
          </label>
          <button type="submit" class="secondary">Enregistrer l’accès</button>
          <p id="clientPortalAccessMessage"></p>
        </form>
        <hr class="soft">
        <form class="stack" id="clientPortalCompaniesForm">
          <strong>Sociétés autorisées</strong>
          <p class="muted">Cochez la ou les sociétés que ce compte client peut voir. Il ne verra rien d’autre. Les sociétés décochées lui sont retirées.</p>
          <label>Compte client
            <select name="userId" required>
              <option value="">Choisir un compte client</option>
              ${activeUsers.map((user) => `<option value="${escapeHtml(user.id)}">${escapeHtml(user.name)} · ${escapeHtml(user.email)}</option>`).join("")}
            </select>
          </label>
          <p class="muted">Le compte n’apparaît pas ? Son rôle est interne SCR : modifiez-le dans Utilisateurs avec un rôle « Client – … ».</p>
          <label>Rechercher une société
            <input type="search" id="clientPortalCompaniesFilter" placeholder="Nom du client">
          </label>
          <div class="stack" id="clientPortalCompaniesList" style="max-height:260px;overflow:auto;border:1px solid var(--line, #ddd);border-radius:8px;padding:8px;">
            ${activeClients.map((client) => `
              <label class="check" data-company-name="${escapeHtml(String(client.name || "").toLowerCase())}">
                <input type="checkbox" name="clientIds" value="${escapeHtml(client.id)}">
                <span>${escapeHtml(client.name)}</span>
              </label>
            `).join("") || `<p class="muted">Aucun client actif.</p>`}
          </div>
          <label>Rôle portail
            <select name="portalRole" required>
              ${portalRoles.map((role) => `<option value="${escapeHtml(role.id)}">${escapeHtml(role.label)}</option>`).join("")}
            </select>
          </label>
          <button type="submit">Enregistrer les sociétés autorisées</button>
          <p id="clientPortalCompaniesMessage"></p>
        </form>
      </section>
      <section class="panel span-7">
        <div class="section-head">
          <div><strong>Accès configurés</strong><p class="muted">${state.clientPortalAccess.length} accès portail</p></div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Utilisateur</th><th>Client / site</th><th>Rôle</th><th>Statut</th><th>Aperçu</th></tr></thead>
            <tbody>
              ${state.clientPortalAccess.map((access) => `
                <tr>
                  <td><strong>${escapeHtml(access.userName || access.userId)}</strong><div class="muted">${escapeHtml(access.userEmail || "")}</div></td>
                  <td>${escapeHtml(access.clientName || "-")}<div class="muted">${escapeHtml(access.siteName || "Tous les sites")}</div></td>
                  <td>${escapeHtml(state.userRoles.find((role) => role.id === access.portalRole)?.label || access.portalRole)}</td>
                  <td><span class="badge ${access.active ? "" : "inactive"}">${access.active ? "Actif" : "Désactivé"}</span></td>
                  <td>${access.active ? `<a class="button-link secondary" target="_blank" rel="noopener" href="/portail-client/?clientId=${encodeURIComponent(access.clientId)}&previewUserId=${encodeURIComponent(access.userId)}">Voir comme ce client</a>` : ""}</td>
                </tr>
              `).join("") || `<tr><td colspan="5">Aucun accès portail configuré.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  `;
}

async function saveClientPortalAccount(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (form.dataset.saving === "1") return;
  const message = document.querySelector("#clientPortalAccountMessage");
  const data = Object.fromEntries(new FormData(form));
  const submit = form.querySelector('[type="submit"]');
  form.dataset.saving = "1";
  if (submit) submit.disabled = true;
  message.className = "muted";
  message.textContent = "Enregistrement de l'accès client en cours…";
  try {
    const response = await api("/api/client-portal/accounts", {
      method: "POST",
      body: JSON.stringify({
        name: data.name,
        email: data.email,
        clientId: data.clientId,
        siteId: data.siteId,
        portalRole: data.portalRole,
        password: data.password,
        resetPassword: form.elements.resetPassword.checked
      })
    });
    if (!response.user?.id || !response.access?.id) {
      throw new Error("Confirmation incomplète. Vérifiez la liste des accès clients avant de recommencer.");
    }
    // The write response is authoritative; a refresh must not hide a successful save.
    state.users = [...state.users.filter((item) => item.id !== response.user.id), response.user];
    const access = {
      ...response.access,
      userName: response.user.name,
      userEmail: response.user.email,
      clientName: form.elements.clientId.selectedOptions[0]?.textContent || "",
      siteName: response.access.siteId ? form.elements.siteId.selectedOptions[0]?.textContent || "" : ""
    };
    state.clientPortalAccess = [
      ...state.clientPortalAccess.filter((item) => item.id !== access.id).map((item) => (
        item.userId === access.userId && item.clientId !== access.clientId ? { ...item, active: false } : item
      )),
      access
    ];
    const passwordText = response.temporaryPassword
      ? `Mot de passe temporaire : ${response.temporaryPassword}`
      : "Mot de passe conservé pour cet utilisateur existant.";
    window.alert(`Identifiant client ${response.created ? "créé" : "mis à jour"}.\n\nEmail : ${data.email}\n${passwordText}\n\nLe client se connecte sur app.scrtogo.com et sera dirigé vers le portail client.`);
    form.reset();
    renderUsers();
    const confirmation = document.querySelector("#clientPortalAccountMessage");
    if (confirmation) {
      confirmation.className = "muted";
      confirmation.textContent = `Accès client enregistré : ${response.user.email}.`;
    }
  } catch (error) {
    message.className = "error";
    message.setAttribute("role", "alert");
    message.textContent = /load failed|failed to fetch|networkerror|network request failed/i.test(error.message)
      ? "Connexion interrompue : l'enregistrement n'a pas pu être confirmé. Vérifiez la connexion et la liste des accès clients avant de réessayer. Ouvrez SCR Gestion sur https://app.scrtogo.com, pas depuis un fichier local."
      : error.message;
  } finally {
    delete form.dataset.saving;
    if (submit) submit.disabled = false;
  }
}

async function saveUser(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#userMessage");
  const data = Object.fromEntries(new FormData(form));
  const id = data.id;
  const generatedPassword = !id && !data.password ? generateTemporaryPassword("SCR") : "";
  const payload = {
    name: data.name,
    email: data.email,
    role: data.role,
    password: data.password || generatedPassword,
    employeePhoto: data.employeePhoto,
    matricule: data.matricule,
    functionTitle: data.functionTitle,
    active: form.elements.active.checked
  };
  try {
    const url = id ? `/api/users/${encodeURIComponent(id)}` : "/api/users";
    await api(url, { method: id ? "PATCH" : "POST", body: JSON.stringify(payload) });
    state.users = (await api("/api/users")).users;
    state.userEditId = "";
    renderUsers();
    if (generatedPassword) {
      window.alert(`Utilisateur créé.\n\nEmail : ${payload.email}\nMot de passe temporaire : ${generatedPassword}\n\nMerci de transmettre ce mot de passe de manière sécurisée et de demander à l’utilisateur de le changer.`);
    } else if (payload.password && id) {
      window.alert(`Mot de passe réinitialisé pour ${payload.email}.`);
    }
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

function generateTemporaryPassword(prefix = "SCR") {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const special = "!@#$%";
  const bytes = new Uint32Array(10);
  crypto.getRandomValues(bytes);
  const core = Array.from(bytes, (value) => alphabet[value % alphabet.length]).join("");
  const specialChar = special[bytes[0] % special.length];
  return `${prefix}@${new Date().getFullYear()}-${core}${specialChar}`;
}

function fillGeneratedPassword(inputSelector, messageSelector) {
  const input = document.querySelector(inputSelector);
  const message = document.querySelector(messageSelector);
  if (!input) return;
  input.value = generateTemporaryPassword(input.closest("#clientPortalAccountForm") ? "Client" : "SCR");
  input.focus();
  input.select();
  if (message) {
    message.className = "success";
    message.textContent = "Mot de passe temporaire généré. Copiez-le avant d’enregistrer.";
  }
}

async function deleteUser(id) {
  const target = state.users.find((item) => item.id === id);
  if (!target) return;
  const confirmed = confirm(`Voulez-vous supprimer le compte de ${target.name} ?\n\nPour proteger les rapports, badges et historiques, le compte sera desactive et conserve dans la base.`);
  if (!confirmed) return;
  try {
    await api(`/api/users/${encodeURIComponent(id)}`, { method: "DELETE" });
    state.users = (await api("/api/users")).users;
    if (state.userEditId === id) state.userEditId = "";
    renderUsers();
  } catch (error) {
    window.alert(error.message);
  }
}

async function reactivateUser(id) {
  const target = state.users.find((item) => item.id === id);
  if (!target) return;
  try {
    await api(`/api/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: target.name,
        email: target.email,
        role: target.role,
        password: "",
        employeePhoto: target.employeePhoto,
        matricule: target.matricule,
        functionTitle: target.functionTitle,
        active: true
      })
    });
    state.users = (await api("/api/users")).users;
    renderUsers();
  } catch (error) {
    window.alert(error.message);
  }
}

async function saveUserRole(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#roleMessage");
  const data = Object.fromEntries(new FormData(form));
  const id = data.id;
  const activeInput = form.elements.active;
  const payload = {
    label: data.label,
    baseRole: data.baseRole,
    description: data.description,
    active: activeInput ? activeInput.checked : true
  };
  try {
    const url = id ? `/api/user-roles/${encodeURIComponent(id)}` : "/api/user-roles";
    await api(url, { method: id ? "PATCH" : "POST", body: JSON.stringify(payload) });
    const rolesResponse = await api("/api/user-roles");
    state.userRoles = rolesResponse.roles || [];
    state.baseRoles = rolesResponse.baseRoles || [];
    state.users = (await api("/api/users")).users;
    state.roleEditId = "";
    renderUsers();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

function clientPortalCompaniesForUser(userId) {
  const grants = (state.clientPortalGrants || []).filter((grant) => grant.userId === userId).map((grant) => grant.clientId);
  if (grants.length) return new Set(grants);
  return new Set((state.clientPortalAccess || []).filter((row) => row.userId === userId && row.active).map((row) => row.clientId));
}

function bindClientPortalCompaniesForm() {
  const form = document.querySelector("#clientPortalCompaniesForm");
  if (!form) return;
  const filter = form.querySelector("#clientPortalCompaniesFilter");
  filter?.addEventListener("input", () => {
    const query = filter.value.trim().toLowerCase();
    form.querySelectorAll("[data-company-name]").forEach((label) => {
      label.hidden = Boolean(query) && !label.dataset.companyName.includes(query);
    });
  });
  form.elements.userId.addEventListener("change", () => {
    const userId = form.elements.userId.value;
    const allowed = clientPortalCompaniesForUser(userId);
    form.querySelectorAll('input[name="clientIds"]').forEach((input) => {
      input.checked = allowed.has(input.value);
    });
    const current = (state.clientPortalAccess || []).find((row) => row.userId === userId && row.active);
    const user = state.users.find((item) => item.id === userId);
    const roleId = current?.portalRole || user?.role || "";
    if (roleId && [...form.elements.portalRole.options].some((option) => option.value === roleId)) {
      form.elements.portalRole.value = roleId;
    }
    const message = document.querySelector("#clientPortalCompaniesMessage");
    if (message) {
      message.className = "muted";
      message.textContent = userId ? `${allowed.size} société(s) actuellement autorisée(s).` : "";
    }
  });
  form.addEventListener("submit", saveClientPortalCompanies);
}

async function saveClientPortalCompanies(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (form.dataset.saving === "1") return;
  const message = document.querySelector("#clientPortalCompaniesMessage");
  const userId = form.elements.userId.value;
  const clientIds = [...form.querySelectorAll('input[name="clientIds"]:checked')].map((input) => input.value);
  if (!clientIds.length) {
    message.className = "error";
    message.textContent = "Cochez au moins une société.";
    return;
  }
  const submit = form.querySelector('[type="submit"]');
  form.dataset.saving = "1";
  if (submit) submit.disabled = true;
  try {
    await api("/api/client-portal/companies", {
      method: "POST",
      body: JSON.stringify({ userId, clientIds, portalRole: form.elements.portalRole.value })
    });
    const response = await api("/api/client-portal/access");
    state.clientPortalAccess = response.access || [];
    state.clientPortalGrants = response.grants || [];
    state.users = (await api("/api/users")).users;
    renderUsers();
    const confirmation = document.querySelector("#clientPortalCompaniesMessage");
    if (confirmation) {
      confirmation.className = "success";
      confirmation.textContent = `Sociétés autorisées enregistrées (${clientIds.length}). Le client devra se reconnecter.`;
    }
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  } finally {
    form.dataset.saving = "";
    if (submit) submit.disabled = false;
  }
}

async function saveClientPortalAccess(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#clientPortalAccessMessage");
  const data = Object.fromEntries(new FormData(form));
  try {
    await api("/api/client-portal/access", {
      method: "POST",
      body: JSON.stringify({
        userId: data.userId,
        clientId: data.clientId,
        siteId: data.siteId,
        portalRole: data.portalRole,
        active: true
      })
    });
    const accessResponse = await api("/api/client-portal/access");
    state.clientPortalAccess = accessResponse.access || [];
    state.clientPortalGrants = accessResponse.grants || [];
    message.className = "success";
    message.textContent = "Accès portail enregistré.";
    form.reset();
    renderUsers();
  } catch (error) {
    message.className = "error";
    message.textContent = error.message;
  }
}

async function previewUserEmployeePhoto(event) {
  const file = event.currentTarget.files?.[0];
  if (!file) return;
  document.querySelector("#userEmployeePhotoValue").value = await fileToDataUrl(file);
}

function formatMoney(value) {
  // Le franc CFA n'a pas de centimes : affichage arrondi à l'unité.
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "XOF", maximumFractionDigits: 0 }).format(value);
}

function formatDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

function quoteStatusLabel(status) {
  return ({
    Brouillon: "Brouillon",
    "En attente validation DG": "En attente validation DG",
    Valide: "Valide",
    "Envoye au client": "Envoye au client",
    Accepte: "Accepte",
    Refuse: "Refuse",
    Annule: "Annule"
  })[status] || status || "-";
}

async function logout() {
  await api("/api/logout", { method: "POST", body: "{}" });
  stopInactivityWatch();
  state.user = null;
  renderLogin();
}

function startInactivityWatch() {
  if (!state.user) return;
  if (!inactivityWatchStarted) {
    ["click", "keydown", "mousemove", "scroll", "touchstart", "visibilitychange"].forEach((eventName) => {
      window.addEventListener(eventName, resetInactivityTimer, { passive: true });
    });
    inactivityWatchStarted = true;
  }
  resetInactivityTimer();
}

function stopInactivityWatch() {
  if (inactivityTimer) window.clearTimeout(inactivityTimer);
  inactivityTimer = null;
}

function resetInactivityTimer() {
  if (!state.user) return;
  if (inactivityTimer) window.clearTimeout(inactivityTimer);
  inactivityTimer = window.setTimeout(handleInactiveSession, CLIENT_IDLE_LIMIT_MS);
}

async function handleInactiveSession() {
  if (!state.user) return;
  try {
    await api("/api/logout", { method: "POST", body: "{}" });
  } catch (_) {
    // The server may have already expired the session.
  }
  stopInactivityWatch();
  state.user = null;
  renderLogin("Session fermée automatiquement après 30 minutes d'inactivité.");
}

window.addEventListener("popstate", () => {
  if (!state.user) return;
  applyTrainingRouteFromLocation();
  renderShell();
});

boot().catch((error) => renderLogin(error.message));
