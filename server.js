const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const os = require("os");
const { spawnSync } = require("child_process");
const { reportCoverage } = require("./scripts/report-coverage.cjs");
const { selectedControlPhotos } = require("./scripts/report-photo-lineage.cjs");
const { approvedClientReportPdf } = require("./scripts/approved-report-pdf.cjs");
const quoteVariants = require('./public/quote-variants.js');
const requestMail = require('./scripts/client-request-mail.cjs');

const PORT = process.env.PORT || 4173;
const HOST = process.env.HOST || "127.0.0.1";
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const DB_FILE = path.join(DATA_DIR, "db.json");
const SQLITE_FILE = path.join(DATA_DIR, "scr.sqlite");
const SQLITE_MAX_BUFFER = Number(process.env.SQLITE_MAX_BUFFER || 128 * 1024 * 1024);
const LOCAL_CODEX_PYTHON = "/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3";
const PYTHON_BIN = process.env.PYTHON_BIN || (fs.existsSync(LOCAL_CODEX_PYTHON) ? LOCAL_CODEX_PYTHON : "python3");
const SESSION_TTL_MS = 1000 * 60 * 60 * 8;
const SESSION_IDLE_MS = Number(process.env.SESSION_IDLE_MINUTES || 30) * 60 * 1000;
const MAX_BODY = 24 * 1024 * 1024;
const LOGIN_RATE_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_RATE_MAX_ATTEMPTS = 6;
const DEFAULT_TAX_RATE = 0.18;
const COMPANY = {
  name: "SCR SARL",
  legalName: "SCR SARL",
  address: "Rue face TOTAL de la Gare du Nord, Agbalepedogan - Lome, Togo",
  phone: "+228 70 28 88 12 / +228 96 62 08 08",
  email: "administration@scrtogo.com",
  website: "www.scrtogo.com",
  nif: "1000118494",
  rccm: "TOGO-LOME 2011 B 2064",
  service: "Service Commercial et Representation",
  motto: "SECURITE - CONFORMITE - REACTIVITE",
  activity: "Securite incendie - Inspection - Maintenance - Conseil"
};
const STANDARD_PAYMENT_TERMS = "Pour vos règlements, veuillez libeller les chèques à l'ordre de SCR s.a.r.l. Vous avez également la possibilité de payer par virement bancaire. Pour tout paiement effectué après la date d'échéance, une pénalité de un pour cent (1%) par mois sera appliquée sur le montant dû. Merci pour votre confiance.";

const FINANCIAL_PDF_TEMPLATES = {
  standard: {
    id: "standard",
    label: "Standard sobre",
    description: "Modele blanc, sobre et compact pour les devis et factures courants."
  },
  institutionnel: {
    id: "institutionnel",
    label: "Institutionnel SCR",
    description: "Modele inspire de l'entete SCR avec bandeau rouge/noir marque."
  },
  services: {
    id: "services",
    label: "Services & offres techniques",
    description: "Modele avec pied de page services, adapte aux offres plus commerciales."
  }
};

function normalizeFinancialPdfTemplate(value) {
  const key = String(value || "").trim().toLowerCase();
  return FINANCIAL_PDF_TEMPLATES[key] ? key : "standard";
}

const roles = {
  super_admin: "Super Admin",
  admin: "Admin SCR",
  technician: "Technicien",
  sales: "Commercial",
  accountant: "Comptable",
  manager: "Direction",
  assistant: "Secretariat",
  client_admin: "Client - Administrateur",
  client_qhse: "Client - Responsable QHSE",
  client_site_manager: "Client - Responsable de site",
  client_accounting: "Client - Comptabilite",
  client_readonly: "Client - Lecture seule"
};

const baseRoleLabels = {
  super_admin: "Profil Super Admin",
  admin: "Profil Admin SCR",
  technician: "Profil Technicien",
  sales: "Profil Commercial",
  accountant: "Profil Comptabilité",
  manager: "Profil Direction / Admin",
  assistant: "Profil Secretariat (devis, factures, planning, sans validation)",
  client_admin: "Profil Portail Client - Administrateur",
  client_qhse: "Profil Portail Client - QHSE",
  client_site_manager: "Profil Portail Client - Responsable de site",
  client_accounting: "Profil Portail Client - Comptabilite",
  client_readonly: "Profil Portail Client - Lecture seule"
};

const badgeStatuses = ["actif", "suspendu", "expire", "perdu", "desactive"];

const reportTypes = {
  maintenance: "Maintenance preventive",
  depannage: "Depannage",
  installation: "Installation",
  deploiement: "Déploiement",
  audit_incendie: "Audit securite incendie",
  visite_chantier: "Visite chantier",
  visite_technique: "Visite technique avant devis",
  livraison: "Livraison / remise client",
  fuite_eau: "Recherche de fuite d'eau",
  essais: "Essais et mesures",
  formation: "Formation",
  incident_hse: "Incident HSE",
  journalier: "Rapport journalier",
  extincteurs: "Verification extincteurs",
  ria: "RIA / tuyaux incendie",
  alarme: "Alarme incendie / detection",
  desenfumage: "Desenfumage",
  baes: "Eclairage de securite / BAES",
  compartimentage: "Compartimentage",
  signalisation: "Plans et signalisation",
  audit: "Audit securite incendie",
  correctif: "Intervention corrective"
};

const reportStatuses = ["Brouillon", "Soumis validation", "Valide", "Correction demandee"];

const planningReportTypeMap = {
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

const eaieActivityTemplates = {
  extincteurs: [
    ["Recharge d'extincteurs poudre", "Emission de poussiere/poudre", "Pollution de l'air et salissures atelier", "Maintenance extincteurs", "anormale", 3, 3, 3, "Aspiration, confinement, nettoyage atelier", "Verifier filtre et procedure de recuperation poudre"],
    ["Recharge CO2", "Emission de CO2", "Contribution aux emissions de gaz a effet de serre", "Recharge et essais", "normale", 3, 2, 3, "Controle des fuites, pesee, raccords adaptes", "Suivre volumes recharges et pertes"]
  ],
  ria: [
    ["Maintenance RIA", "Consommation d'eau", "Consommation de ressource et rejet d'eau d'essai", "Essai debit/pression", "normale", 2, 3, 3, "Essais limites au besoin, rejet canalise", "Mesurer volumes lors des gros essais"]
  ],
  alarme: [
    ["Maintenance SSI", "Piles et batteries usagees", "Dechets dangereux ou specifiques", "Detecteurs, centrales, alimentations", "normale", 4, 2, 3, "Collecte separee et filiere agreee", "Mettre registre de sortie batteries"]
  ],
  desenfumage: [
    ["Maintenance desenfumage", "Dechets metalliques et consommables", "Production de dechets de maintenance", "Remplacement pieces", "normale", 2, 2, 3, "Tri et recuperation pieces", "Identifier filiere de recyclage locale"]
  ],
  baes: [
    ["Maintenance BAES", "Batteries usagees", "Dechets dangereux ou specifiques", "Remplacement blocs/batteries", "normale", 4, 3, 3, "Stockage separe, retour fournisseur", "Formaliser bordereau de suivi"]
  ],
  audit: [
    ["Audit site client", "Deplacement technicien", "Emission carburant et CO2", "Vehicule de service", "normale", 2, 4, 3, "Planification de tournee", "Regrouper visites par zone"]
  ],
  correctif: [
    ["Intervention corrective", "Dechets de pieces remplacees", "Production de dechets techniques", "Depannage/remplacement", "anormale", 3, 2, 3, "Tri des pieces et retour atelier", "Tracer pieces remplacees par intervention"]
  ],
  formation: [
    ["Formation incendie", "Extincteurs de demonstration", "Emission poudre/CO2 et dechets de consommables", "Exercice pratique", "normale", 3, 2, 3, "Zone adaptee, quantites limitees", "Prevoir recuperation residus apres exercice"]
  ]
};

const seedUsers = [
  { id: "u-tech-1", name: "Nadia Martin", email: "tech@scr.local", role: "technician", password: "terrain123" },
  { id: "u-sales-1", name: "Alex Tremblay", email: "commercial@scr.local", role: "sales", password: "vente123" },
  { id: "u-accounting-1", name: "Afi Mensah", email: "comptable@scr.local", role: "accountant", password: "finance123" },
  { id: "u-manager-1", name: "Camille Roy", email: "direction@scr.local", role: "manager", password: "admin123" }
];

const sessions = new Map();
const loginAttempts = new Map();

const loginAliases = {};
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;

function normalizeLoginEmail(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/,/g, ".");
}

function ensureDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const firstRun = !fs.existsSync(SQLITE_FILE);
  sqliteExec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL,
      employeePhoto TEXT NOT NULL DEFAULT '',
      matricule TEXT NOT NULL DEFAULT '',
      functionTitle TEXT NOT NULL DEFAULT '',
      passwordHash TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_roles (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      baseRole TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      system INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS public_inquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      functionTitle TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      needType TEXT NOT NULL DEFAULT '',
      siteLocation TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'site-public',
      status TEXT NOT NULL DEFAULT 'nouvelle',
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      technicianId TEXT NOT NULL,
      clientName TEXT NOT NULL,
      clientEmail TEXT NOT NULL DEFAULT '',
      siteAddress TEXT NOT NULL,
      visitDate TEXT NOT NULL,
      reportNumber TEXT NOT NULL DEFAULT '',
      arrivalTime TEXT NOT NULL DEFAULT '',
      departureTime TEXT NOT NULL DEFAULT '',
      interventionStatus TEXT NOT NULL DEFAULT 'terminee',
      gpsLatitude TEXT NOT NULL DEFAULT '',
      gpsLongitude TEXT NOT NULL DEFAULT '',
      sourcePlanningId TEXT NOT NULL DEFAULT '',
      reportType TEXT NOT NULL DEFAULT 'audit',
      status TEXT NOT NULL,
      summary TEXT NOT NULL,
      anomalies TEXT NOT NULL,
      recommendations TEXT NOT NULL,
      typeDetails TEXT NOT NULL DEFAULT '{}',
      sectionFiles TEXT NOT NULL DEFAULT '{}',
      anomalyItems TEXT NOT NULL DEFAULT '[]',
      equipmentItems TEXT NOT NULL DEFAULT '[]',
      photos TEXT NOT NULL,
      signature TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (technicianId) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY,
      client TEXT NOT NULL,
      contactEmail TEXT NOT NULL DEFAULT '',
      sourceReportId TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      amount REAL NOT NULL,
      margin REAL NOT NULL,
      invoiceStatus TEXT NOT NULL DEFAULT 'Non facture',
      payment TEXT NOT NULL,
      nextFollowUp TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL DEFAULT '',
      updatedAt TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS crm_activities (
      id TEXT PRIMARY KEY,
      opportunityId TEXT NOT NULL,
      kind TEXT NOT NULL,
      body TEXT NOT NULL,
      authorId TEXT NOT NULL,
      authorName TEXT NOT NULL,
      dueDate TEXT NOT NULL DEFAULT '',
      assignedUserId TEXT NOT NULL DEFAULT '',
      completedAt TEXT NOT NULL DEFAULT '',
      completedBy TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_crm_activity_opportunity ON crm_activities(opportunityId,createdAt);
    CREATE TABLE IF NOT EXISTS catalog_items (
      id TEXT PRIMARY KEY,
      reference TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL DEFAULT 'unite',
      price REAL NOT NULL DEFAULT 0,
      cost REAL NOT NULL DEFAULT 0,
      taxRate REAL NOT NULL DEFAULT 0.18,
      createdAt TEXT NOT NULL DEFAULT '',
      updatedAt TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS client_pricing (
      id TEXT PRIMARY KEY,
      clientId TEXT NOT NULL,
      catalogItemId TEXT NOT NULL,
      customName TEXT NOT NULL DEFAULT '',
      customDescription TEXT NOT NULL DEFAULT '',
      customUnit TEXT NOT NULL DEFAULT '',
      price REAL NOT NULL DEFAULT 0,
      discountRate REAL NOT NULL DEFAULT 0,
      validFrom TEXT NOT NULL DEFAULT '',
      validUntil TEXT NOT NULL DEFAULT '',
      contractRef TEXT NOT NULL DEFAULT '',
      paymentTerms TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(clientId, catalogItemId),
      FOREIGN KEY (clientId) REFERENCES clients(id),
      FOREIGN KEY (catalogItemId) REFERENCES catalog_items(id)
    );
    CREATE TABLE IF NOT EXISTS spare_parts (
      id TEXT PRIMARY KEY,
      reference TEXT NOT NULL UNIQUE,
      designation TEXT NOT NULL,
      compatibility TEXT NOT NULL DEFAULT '',
      supplier TEXT NOT NULL DEFAULT '',
      purchasePrice REAL NOT NULL DEFAULT 0,
      salePrice REAL NOT NULL DEFAULT 0,
      stockQty REAL NOT NULL DEFAULT 0,
      alertThreshold REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      clientCode TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      contactName TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      clientType TEXT NOT NULL DEFAULT 'Client',
      nif TEXT NOT NULL DEFAULT '',
      rccm TEXT NOT NULL DEFAULT '',
      billingContact TEXT NOT NULL DEFAULT '',
      billingEmail TEXT NOT NULL DEFAULT '',
      paymentTerms TEXT NOT NULL DEFAULT '',
      paymentDelayDays INTEGER NOT NULL DEFAULT 30,
      quoteValidityDays INTEGER NOT NULL DEFAULT 30,
      executionDelay TEXT NOT NULL DEFAULT '',
      taxExempt INTEGER NOT NULL DEFAULT 0,
      defaultDiscountRate REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'FCFA',
      sendMethod TEXT NOT NULL DEFAULT 'email',
      observations TEXT NOT NULL DEFAULT '',
      history TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS client_sites (
      id TEXT PRIMARY KEY,
      siteCode TEXT NOT NULL UNIQUE,
      clientId TEXT NOT NULL,
      name TEXT NOT NULL,
      address TEXT NOT NULL DEFAULT '',
      managerName TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      observations TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (clientId) REFERENCES clients(id)
    );
    CREATE TABLE IF NOT EXISTS workshop_items (
      id TEXT PRIMARY KEY,
      workOrderNumber TEXT NOT NULL UNIQUE,
      equipmentAssetId TEXT NOT NULL DEFAULT '',
      receivedDate TEXT NOT NULL,
      clientName TEXT NOT NULL,
      siteAddress TEXT NOT NULL DEFAULT '',
      equipmentType TEXT NOT NULL,
      brand TEXT NOT NULL DEFAULT '',
      capacity TEXT NOT NULL DEFAULT '',
      equipmentId TEXT NOT NULL DEFAULT '',
      qrCode TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL DEFAULT '',
      apparentState TEXT NOT NULL DEFAULT '',
      assignedUserId TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'reception',
      diagnostic TEXT NOT NULL DEFAULT '',
      operations TEXT NOT NULL DEFAULT '',
      partsUsed TEXT NOT NULL DEFAULT '',
      partsUsedItems TEXT NOT NULL DEFAULT '[]',
      testsDone TEXT NOT NULL DEFAULT '',
      finalControl TEXT NOT NULL DEFAULT '',
      beforePhotos TEXT NOT NULL DEFAULT '[]',
      afterPhotos TEXT NOT NULL DEFAULT '[]',
      attachments TEXT NOT NULL DEFAULT '[]',
      quoteRequired INTEGER NOT NULL DEFAULT 0,
      invoiceRequired INTEGER NOT NULL DEFAULT 0,
      opportunityCreated INTEGER NOT NULL DEFAULT 0,
      validatedBy TEXT NOT NULL DEFAULT '',
      validatedAt TEXT NOT NULL DEFAULT '',
      history TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS workshop_orders (
      id TEXT PRIMARY KEY,
      orderNumber TEXT NOT NULL UNIQUE,
      clientName TEXT NOT NULL,
      siteAddress TEXT NOT NULL DEFAULT '',
      receivedDate TEXT NOT NULL,
      receivedAt TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL DEFAULT '',
      interventionType TEXT NOT NULL DEFAULT 'Maintenance',
      observations TEXT NOT NULL DEFAULT '',
      assignedUserId TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'reception',
      history TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS workshop_order_items (
      id TEXT PRIMARY KEY,
      orderId TEXT NOT NULL,
      legacyWorkshopItemId TEXT NOT NULL DEFAULT '',
      equipmentAssetId TEXT NOT NULL DEFAULT '',
      equipmentCode TEXT NOT NULL DEFAULT '',
      equipmentType TEXT NOT NULL DEFAULT '',
      brand TEXT NOT NULL DEFAULT '',
      capacity TEXT NOT NULL DEFAULT '',
      serialNumber TEXT NOT NULL DEFAULT '',
      assignedUserId TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'reception',
      diagnostic TEXT NOT NULL DEFAULT '',
      operations TEXT NOT NULL DEFAULT '',
      partsUsed TEXT NOT NULL DEFAULT '',
      testsDone TEXT NOT NULL DEFAULT '',
      finalControl TEXT NOT NULL DEFAULT '',
      history TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (orderId) REFERENCES workshop_orders(id)
    );
    CREATE TABLE IF NOT EXISTS workshop_pickups (
      id TEXT PRIMARY KEY,
      pickupNumber TEXT NOT NULL UNIQUE,
      clientName TEXT NOT NULL,
      siteAddress TEXT NOT NULL DEFAULT '',
      pickupDate TEXT NOT NULL,
      pickupTime TEXT NOT NULL DEFAULT '',
      technicianId TEXT NOT NULL DEFAULT '',
      technicianName TEXT NOT NULL DEFAULT '',
      clientRepresentative TEXT NOT NULL DEFAULT '',
      clientRole TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL DEFAULT '',
      apparentState TEXT NOT NULL DEFAULT '',
      observations TEXT NOT NULL DEFAULT '',
      items TEXT NOT NULL DEFAULT '[]',
      photos TEXT NOT NULL DEFAULT '[]',
      clientSignature TEXT NOT NULL DEFAULT '',
      technicianSignature TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'retire_site',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS equipment_assets (
      id TEXT PRIMARY KEY,
      assetCode TEXT NOT NULL UNIQUE,
      clientName TEXT NOT NULL,
      siteAddress TEXT NOT NULL DEFAULT '',
      equipmentType TEXT NOT NULL,
      brand TEXT NOT NULL DEFAULT '',
      capacity TEXT NOT NULL DEFAULT '',
      serialNumber TEXT NOT NULL DEFAULT '',
      history TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS quote_revisions (
      quoteId TEXT PRIMARY KEY,
      rootId TEXT NOT NULL,
      sourceId TEXT NOT NULL,
      revision INTEGER NOT NULL,
      UNIQUE(rootId, revision)
    );
    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY,
      quoteNumber TEXT NOT NULL UNIQUE,
      opportunityId TEXT NOT NULL DEFAULT '',
      client TEXT NOT NULL,
      contactEmail TEXT NOT NULL DEFAULT '',
      siteAddress TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL,
      clientReference TEXT NOT NULL DEFAULT '',
      preparedByName TEXT NOT NULL DEFAULT '',
      preparedByFunction TEXT NOT NULL DEFAULT '',
      approvedByName TEXT NOT NULL DEFAULT '',
      approvedByFunction TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      validUntil TEXT NOT NULL DEFAULT '',
      taxRate REAL NOT NULL DEFAULT 0.18,
      pdfTemplate TEXT NOT NULL DEFAULT 'standard',
      notes TEXT NOT NULL DEFAULT '',
      terms TEXT NOT NULL DEFAULT '',
      lines TEXT NOT NULL DEFAULT '[]',
      subtotal REAL NOT NULL DEFAULT 0,
      tax REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      internalCost REAL NOT NULL DEFAULT 0,
      marginAmount REAL NOT NULL DEFAULT 0,
      marginRate REAL NOT NULL DEFAULT 0,
      history TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      invoiceNumber TEXT NOT NULL UNIQUE,
      quoteId TEXT NOT NULL DEFAULT '',
      purchaseOrderId TEXT NOT NULL DEFAULT '',
      opportunityId TEXT NOT NULL DEFAULT '',
      client TEXT NOT NULL,
      contactEmail TEXT NOT NULL DEFAULT '',
      siteAddress TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL,
      clientReference TEXT NOT NULL DEFAULT '',
      preparedByName TEXT NOT NULL DEFAULT '',
      preparedByFunction TEXT NOT NULL DEFAULT '',
      approvedByName TEXT NOT NULL DEFAULT '',
      approvedByFunction TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Brouillon',
      issueDate TEXT NOT NULL DEFAULT '',
      dueDate TEXT NOT NULL DEFAULT '',
      taxRate REAL NOT NULL DEFAULT 0.18,
      pdfTemplate TEXT NOT NULL DEFAULT 'standard',
      notes TEXT NOT NULL DEFAULT '',
      terms TEXT NOT NULL DEFAULT '',
      lines TEXT NOT NULL DEFAULT '[]',
      subtotal REAL NOT NULL DEFAULT 0,
      tax REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      paidAmount REAL NOT NULL DEFAULT 0,
      balance REAL NOT NULL DEFAULT 0,
      paymentPercent REAL NOT NULL DEFAULT 0,
      depositDate TEXT NOT NULL DEFAULT '',
      receivedDate TEXT NOT NULL DEFAULT '',
      history TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS purchase_orders (
      id TEXT PRIMARY KEY,
      poNumber TEXT NOT NULL UNIQUE,
      quoteId TEXT NOT NULL DEFAULT '',
      invoiceId TEXT NOT NULL DEFAULT '',
      client TEXT NOT NULL,
      contactEmail TEXT NOT NULL DEFAULT '',
      siteAddress TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL DEFAULT '',
      clientOrderNumber TEXT NOT NULL,
      orderDate TEXT NOT NULL DEFAULT '',
      dueDate TEXT NOT NULL DEFAULT '',
      amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Recu',
      attachmentName TEXT NOT NULL DEFAULT '',
      attachmentUrl TEXT NOT NULL DEFAULT '',
      comments TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      history TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      supplierCode TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      contactName TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS stock_receipts (
      id TEXT PRIMARY KEY,
      supplierId TEXT NOT NULL,
      supplierName TEXT NOT NULL,
      deliveryReference TEXT NOT NULL,
      receiptDate TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      lines TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Brouillon',
      createdBy TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      validatedBy TEXT NOT NULL DEFAULT '',
      validatedAt TEXT NOT NULL DEFAULT ''
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_receipt_delivery_active ON stock_receipts(supplierId,deliveryReference) WHERE status <> 'Annulée';
    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      expenseNumber TEXT NOT NULL UNIQUE,
      supplierId TEXT NOT NULL DEFAULT '',
      supplierName TEXT NOT NULL DEFAULT '',
      expenseDate TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Brouillon',
      paymentStatus TEXT NOT NULL DEFAULT 'Non paye',
      taxRate REAL NOT NULL DEFAULT 0.18,
      subtotal REAL NOT NULL DEFAULT 0,
      tax REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      paidAmount REAL NOT NULL DEFAULT 0,
      balance REAL NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS environmental_aspects (
      id TEXT PRIMARY KEY,
      sourceReportId TEXT NOT NULL DEFAULT '',
      clientName TEXT NOT NULL DEFAULT '',
      siteAddress TEXT NOT NULL DEFAULT '',
      activity TEXT NOT NULL,
      aspect TEXT NOT NULL,
      impact TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT '',
      situation TEXT NOT NULL DEFAULT 'normale',
      severity INTEGER NOT NULL DEFAULT 1,
      frequency INTEGER NOT NULL DEFAULT 1,
      controlLevel INTEGER NOT NULL DEFAULT 1,
      score INTEGER NOT NULL DEFAULT 1,
      riskLevel TEXT NOT NULL DEFAULT 'Faible',
      existingControls TEXT NOT NULL DEFAULT '',
      additionalActions TEXT NOT NULL DEFAULT '',
      responsible TEXT NOT NULL DEFAULT '',
      dueDate TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Ouverte',
      revisionDate TEXT NOT NULL DEFAULT '',
      version INTEGER NOT NULL DEFAULT 1,
      hseValidated INTEGER NOT NULL DEFAULT 0,
      directorValidated INTEGER NOT NULL DEFAULT 0,
      history TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS planning_items (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      clientId TEXT NOT NULL DEFAULT '',
      siteId TEXT NOT NULL DEFAULT '',
      clientName TEXT NOT NULL DEFAULT '',
      siteAddress TEXT NOT NULL DEFAULT '',
      responsible TEXT NOT NULL DEFAULT '',
      plannedDate TEXT NOT NULL,
      recurrence TEXT NOT NULL DEFAULT 'none',
      priority TEXT NOT NULL DEFAULT 'moyenne',
      status TEXT NOT NULL DEFAULT 'planifie',
      notes TEXT NOT NULL DEFAULT '',
      sourceReportId TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS workflow_tasks (
      id TEXT PRIMARY KEY,
      taskNumber TEXT NOT NULL UNIQUE,
      sourceType TEXT NOT NULL DEFAULT '',
      sourceId TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      assignedRole TEXT NOT NULL DEFAULT '',
      assignedUserId TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ouverte',
      priority TEXT NOT NULL DEFAULT 'moyenne',
      dueDate TEXT NOT NULL DEFAULT '',
      actionView TEXT NOT NULL DEFAULT 'actions',
      createdByRule TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS dossier_events (
      id TEXT PRIMARY KEY,
      dossierType TEXT NOT NULL,
      dossierId TEXT NOT NULL,
      eventAt TEXT NOT NULL,
      userId TEXT NOT NULL DEFAULT '',
      userEmail TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS uploaded_files (
      id TEXT PRIMARY KEY,
      originalName TEXT NOT NULL DEFAULT '',
      storedName TEXT NOT NULL,
      relativePath TEXT NOT NULL,
      mimeType TEXT NOT NULL DEFAULT 'application/octet-stream',
      scope TEXT NOT NULL DEFAULT 'general',
      size INTEGER NOT NULL DEFAULT 0,
      uploadedBy TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS security_events (
      id TEXT PRIMARY KEY,
      eventType TEXT NOT NULL,
      userId TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      ipAddress TEXT NOT NULL DEFAULT '',
      method TEXT NOT NULL DEFAULT '',
      path TEXT NOT NULL DEFAULT '',
      success INTEGER NOT NULL DEFAULT 0,
      detail TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS personnel_badges (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL DEFAULT '',
      employeeName TEXT NOT NULL,
      employeePhoto TEXT NOT NULL DEFAULT '',
      matricule TEXT NOT NULL UNIQUE,
      functionTitle TEXT NOT NULL,
      employer TEXT NOT NULL DEFAULT 'SCR SARL',
      clientName TEXT NOT NULL DEFAULT '',
      siteName TEXT NOT NULL DEFAULT '',
      issuedDate TEXT NOT NULL DEFAULT '',
      expiresDate TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'actif',
      badgeNumber TEXT NOT NULL UNIQUE,
      qrUrl TEXT NOT NULL DEFAULT '',
      disableReason TEXT NOT NULL DEFAULT '',
      replacementReason TEXT NOT NULL DEFAULT '',
      history TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS client_portal_access (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      clientId TEXT NOT NULL,
      siteId TEXT NOT NULL DEFAULT '',
      portalRole TEXT NOT NULL DEFAULT 'client_readonly',
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id),
      FOREIGN KEY (clientId) REFERENCES clients(id)
    );
    CREATE TABLE IF NOT EXISTS client_portal_company_grants (
      userId TEXT NOT NULL,
      clientId TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      PRIMARY KEY (userId, clientId),
      FOREIGN KEY (userId) REFERENCES users(id),
      FOREIGN KEY (clientId) REFERENCES clients(id)
    );
    CREATE TABLE IF NOT EXISTS portal_publications (
      id TEXT PRIMARY KEY,
      resourceType TEXT NOT NULL,
      resourceId TEXT NOT NULL,
      clientId TEXT NOT NULL DEFAULT '',
      siteId TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 0,
      publishedBy TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS client_requests (
      id TEXT PRIMARY KEY,
      requestNumber TEXT NOT NULL UNIQUE,
      userId TEXT NOT NULL DEFAULT '',
      clientId TEXT NOT NULL,
      siteId TEXT NOT NULL DEFAULT '',
      requestType TEXT NOT NULL DEFAULT 'intervention',
      subject TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'normale',
      status TEXT NOT NULL DEFAULT 'nouvelle',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS client_request_notifications (
      requestId TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS training_progress (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      pathSlug TEXT NOT NULL,
      pathTitle TEXT NOT NULL DEFAULT '',
      totalModules INTEGER NOT NULL DEFAULT 0,
      completedModules TEXT NOT NULL DEFAULT '{}',
      validationChecks TEXT NOT NULL DEFAULT '{}',
      completedCount INTEGER NOT NULL DEFAULT 0,
      percent INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Non commencé',
      startedAt TEXT NOT NULL DEFAULT '',
      completedAt TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(userId, pathSlug),
      FOREIGN KEY (userId) REFERENCES users(id)
    );
    CREATE INDEX IF NOT EXISTS idx_reports_technician ON reports(technicianId);
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
  `);
  ensureReportColumns();
  ensureUserProfileColumns();
  ensureUserRoleColumns();
  ensureUserRoleRegistry();
  ensureOpportunityColumns();
  ensureWorkshopColumns();
  ensureEquipmentColumns();
  ensureClientCommercialColumns();
  ensurePlanningColumns();
  ensureQuoteTables();
  ensureInvoiceTables();
  ensureSettings();
  ensureStockReceiptColumns();
  ensureExpenseColumns();
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_reports_type ON reports(reportType);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_reports_status_created ON reports(status, createdAt);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_reports_client_site ON reports(clientName, siteAddress);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_clients_name ON clients(name);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_clients_active_name ON clients(active, name);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_sites_client ON client_sites(clientId);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_sites_active_client_name ON client_sites(active, clientId, name);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workshop_status ON workshop_items(status);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workshop_assigned ON workshop_items(assignedUserId);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workshop_asset ON workshop_items(equipmentAssetId);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workshop_orders_number ON workshop_orders(orderNumber);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workshop_orders_status ON workshop_orders(status);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workshop_order_items_order ON workshop_order_items(orderId);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workshop_order_items_asset ON workshop_order_items(equipmentAssetId);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workshop_order_items_status ON workshop_order_items(status);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workshop_pickups_client ON workshop_pickups(clientName);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workshop_pickups_date ON workshop_pickups(pickupDate);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_spare_parts_reference ON spare_parts(reference);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_dossier_events ON dossier_events(dossierType, dossierId, eventAt);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_equipment_asset_code ON equipment_assets(assetCode);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_equipment_site ON equipment_assets(siteId);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_equipment_active_listing ON equipment_assets(active, clientName, siteAddress, assetCode);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_equipment_client_site_active ON equipment_assets(clientId, siteId, active);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_sites_source_number ON client_sites(clientId, sourceSiteNumber);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_opportunities_status ON opportunities(status);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_eaie_risk ON environmental_aspects(riskLevel);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_planning_date ON planning_items(plannedDate);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_planning_status_date ON planning_items(status, plannedDate);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_planning_client_site ON planning_items(clientId, siteId);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workflow_status ON workflow_tasks(status);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_workflow_role ON workflow_tasks(assignedRole);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_uploaded_files_scope ON uploaded_files(scope, createdAt);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_security_events_type ON security_events(eventType, createdAt);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_security_events_user ON security_events(userId, createdAt);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_personnel_badges_matricule ON personnel_badges(matricule);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_personnel_badges_status ON personnel_badges(status);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_personnel_badges_user ON personnel_badges(userId);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_client_portal_access_user ON client_portal_access(userId, active);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_client_portal_access_client ON client_portal_access(clientId, siteId);");
  sqliteExec("CREATE UNIQUE INDEX IF NOT EXISTS idx_portal_publications_unique ON portal_publications(resourceType, resourceId);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_portal_publications_client ON portal_publications(clientId, siteId, published);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_client_requests_client ON client_requests(clientId, siteId, status);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_training_progress_user ON training_progress(userId, pathSlug);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_training_progress_status ON training_progress(status, updatedAt);");
  migrateWorkshopItemsToBatches();

  const count = sqliteGet("SELECT COUNT(*) AS count FROM users;")?.count || 0;
  if (!firstRun && count > 0) {
    ensureSeedUsers();
    return;
  }

  const migrated = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, "utf8")) : null;
  if (migrated?.users?.length) {
    migrated.users.forEach((user) => insertUser({
      ...user,
      active: user.active ?? 1,
      createdAt: user.createdAt || new Date().toISOString(),
      updatedAt: user.updatedAt || new Date().toISOString()
    }));
    (migrated.reports || []).forEach(insertReport);
    (migrated.opportunities || []).forEach(insertOpportunity);
    return;
  }

  const users = seedUsers.map(({ password, ...user }) => ({
    ...user,
    passwordHash: hashPassword(password),
    active: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }));
  users.forEach(insertUser);
  insertReport({
    id: crypto.randomUUID(),
    technicianId: "u-tech-1",
    clientName: "Clinique Saint-Laurent",
    clientEmail: "",
    siteAddress: "1420 rue Peel, Montreal",
    visitDate: new Date().toISOString().slice(0, 10),
    reportNumber: "",
    arrivalTime: "",
    departureTime: "",
    interventionStatus: "terminee",
    gpsLatitude: "",
    gpsLongitude: "",
    reportType: "audit",
    status: "Envoye",
    summary: "Inspection preventive des zones techniques et validation des points sensibles.",
    anomalies: "Joint fatigue sur trappe nord. Legere corrosion autour d'un support.",
    recommendations: "Planifier remplacement du joint et appliquer un traitement anticorrosion.",
    typeDetails: {
      niveauRisque: "modere",
      priorite: "30 jours",
      zonesControlees: "Local technique, circulation nord, reserve"
    },
    photos: [],
    equipmentItems: [],
    signature: "",
    createdAt: new Date().toISOString()
  });
  insertOpportunity({ id: crypto.randomUUID(), client: "Clinique Saint-Laurent", contactEmail: "", sourceReportId: "", status: "Devis a preparer", amount: 4860, margin: 31, invoiceStatus: "Non facture", payment: "En attente", nextFollowUp: "", notes: "Remplacement joint et traitement anticorrosion.", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  insertOpportunity({ id: crypto.randomUUID(), client: "Groupe Helios", contactEmail: "", sourceReportId: "", status: "Facture envoyee", amount: 12840, margin: 28, invoiceStatus: "Envoyee", payment: "Partiel", nextFollowUp: "", notes: "Relancer paiement partiel.", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  seedCatalog();
}

function ensureSeedUsers() {
  if (process.env.DISABLE_SEED_USERS === "1" || process.env.NODE_ENV === "production") return;
  seedUsers.forEach(({ password, ...user }) => {
    const existing = sqliteGet(`SELECT id FROM users WHERE email = ${sqlValue(user.email.toLowerCase())};`);
    if (existing) return;
    insertUser({
      ...user,
      email: user.email.toLowerCase(),
      passwordHash: hashPassword(password),
      active: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  });
}

function sqliteExec(sql) {
  if (sqliteExec.pendingWrites) {
    sqliteExec.pendingWrites.push(sql);
    return "";
  }
  const result = spawnSync("sqlite3", ["-cmd", ".timeout 5000", SQLITE_FILE], {
    input: sql,
    encoding: "utf8",
    maxBuffer: SQLITE_MAX_BUFFER
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr || "Erreur SQLite");
  return result.stdout;
}

function sqliteAll(sql) {
  const result = spawnSync("sqlite3", ["-json", "-cmd", ".timeout 5000", SQLITE_FILE], {
    input: sql,
    encoding: "utf8",
    maxBuffer: SQLITE_MAX_BUFFER
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr || "Erreur SQLite");
  return result.stdout.trim() ? JSON.parse(result.stdout) : [];
}

function workshopWriteTransaction(callback) {
  if (sqliteExec.pendingWrites) throw new Error("Transaction atelier imbriquee interdite");
  const statements = [];
  sqliteExec.pendingWrites = statements;
  let result;
  try { result = callback(); }
  finally { delete sqliteExec.pendingWrites; }
  // sqlite3 must stop on the first error so closing the connection rolls back.
  sqliteExec(`.bail on\nBEGIN IMMEDIATE;\n${statements.join("\n")}\nCOMMIT;`);
  return result;
}

function sqliteGet(sql) {
  return sqliteAll(sql)[0] || null;
}

function parseJsonField(value, fallback) {
  try {
    return JSON.parse(value || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
}

function insertWorkshopOrder(order) {
  sqliteExec(`
    INSERT OR REPLACE INTO workshop_orders (id, orderNumber, clientName, siteAddress, receivedDate, receivedAt, reason, interventionType, observations, assignedUserId, status, history, createdAt, updatedAt, clientId, siteId, pickupId, archived)
    VALUES (${sqlValue(order.id)}, ${sqlValue(order.orderNumber)}, ${sqlValue(order.clientName)}, ${sqlValue(order.siteAddress || "")}, ${sqlValue(order.receivedDate)}, ${sqlValue(order.receivedAt || "")}, ${sqlValue(order.reason || "")}, ${sqlValue(order.interventionType || "Maintenance")}, ${sqlValue(order.observations || "")}, ${sqlValue(order.assignedUserId || "")}, ${sqlValue(order.status || "reception")}, ${sqlValue(JSON.stringify(order.history || []))}, ${sqlValue(order.createdAt)}, ${sqlValue(order.updatedAt)}, ${sqlValue(order.clientId || "")}, ${sqlValue(order.siteId || "")}, ${sqlValue(order.pickupId || "")}, ${Number(Boolean(order.archived))});
  `);
}

function insertWorkshopOrderItem(item) {
  sqliteExec(`
    INSERT OR REPLACE INTO workshop_order_items (id, orderId, legacyWorkshopItemId, equipmentAssetId, equipmentCode, equipmentType, brand, capacity, serialNumber, assignedUserId, status, diagnostic, operations, partsUsed, testsDone, finalControl, history, createdAt, updatedAt)
    VALUES (${sqlValue(item.id)}, ${sqlValue(item.orderId)}, ${sqlValue(item.legacyWorkshopItemId || "")}, ${sqlValue(item.equipmentAssetId || "")}, ${sqlValue(item.equipmentCode || "")}, ${sqlValue(item.equipmentType || "")}, ${sqlValue(item.brand || "")}, ${sqlValue(item.capacity || "")}, ${sqlValue(item.serialNumber || "")}, ${sqlValue(item.assignedUserId || "")}, ${sqlValue(item.status || "reception")}, ${sqlValue(item.diagnostic || "")}, ${sqlValue(item.operations || "")}, ${sqlValue(item.partsUsed || "")}, ${sqlValue(item.testsDone || "")}, ${sqlValue(item.finalControl || "")}, ${sqlValue(JSON.stringify(item.history || []))}, ${sqlValue(item.createdAt)}, ${sqlValue(item.updatedAt)});
  `);
}

function insertWorkshopPickup(pickup) {
  sqliteExec(`
    INSERT OR REPLACE INTO workshop_pickups (id, pickupNumber, clientName, siteAddress, pickupDate, pickupTime, technicianId, technicianName, clientRepresentative, clientRole, reason, apparentState, observations, items, photos, clientSignature, technicianSignature, status, createdAt, updatedAt)
    VALUES (${sqlValue(pickup.id)}, ${sqlValue(pickup.pickupNumber)}, ${sqlValue(pickup.clientName)}, ${sqlValue(pickup.siteAddress || "")}, ${sqlValue(pickup.pickupDate)}, ${sqlValue(pickup.pickupTime || "")}, ${sqlValue(pickup.technicianId || "")}, ${sqlValue(pickup.technicianName || "")}, ${sqlValue(pickup.clientRepresentative || "")}, ${sqlValue(pickup.clientRole || "")}, ${sqlValue(pickup.reason || "")}, ${sqlValue(pickup.apparentState || "")}, ${sqlValue(pickup.observations || "")}, ${sqlValue(JSON.stringify(pickup.items || []))}, ${sqlValue(JSON.stringify(pickup.photos || []))}, ${sqlValue(pickup.clientSignature || "")}, ${sqlValue(pickup.technicianSignature || "")}, ${sqlValue(pickup.status || "retire_site")}, ${sqlValue(pickup.createdAt)}, ${sqlValue(pickup.updatedAt)});
  `);
}

function normalizeWorkshopOrder(order) {
  return {
    ...order,
    history: parseJsonField(order.history, []),
    receivedCount: Number(order.receivedCount || 0),
    readyCount: Number(order.readyCount || 0),
    lateCount: Number(order.lateCount || 0),
    statusCounts: order.statusCounts && typeof order.statusCounts === "object" ? order.statusCounts : {}
  };
}

function normalizeWorkshopOrderItem(item) {
  return {
    ...item,
    history: parseJsonField(item.history, [])
  };
}

function normalizeWorkshopPickup(pickup) {
  return {
    ...pickup,
    items: parseJsonField(pickup.items, []),
    photos: parseJsonField(pickup.photos, [])
  };
}

function migrateWorkshopItemsToBatches() {
  const rows = sqliteAll("SELECT * FROM workshop_items ORDER BY createdAt ASC;").map(normalizeWorkshopItem);
  rows.forEach((item) => {
    const existingOrder = sqliteGet(`SELECT id FROM workshop_orders WHERE orderNumber = ${sqlValue(item.workOrderNumber)};`);
    const now = item.updatedAt || item.createdAt || new Date().toISOString();
    const orderId = existingOrder?.id || crypto.randomUUID();
    if (!existingOrder) {
      insertWorkshopOrder({
        id: orderId,
        orderNumber: item.workOrderNumber,
        clientName: item.clientName,
        siteAddress: item.siteAddress || "",
        receivedDate: item.receivedDate,
        receivedAt: item.createdAt || now,
        reason: item.reason || "",
        interventionType: "Maintenance",
        observations: item.apparentState || "",
        assignedUserId: item.assignedUserId || "",
        status: item.status || "reception",
        history: [{ at: now, by: "systeme", action: "Migration ordre atelier existant en lot de 1" }],
        createdAt: item.createdAt || now,
        updatedAt: now
      });
    }
    const existingItem = sqliteGet(`SELECT id FROM workshop_order_items WHERE legacyWorkshopItemId = ${sqlValue(item.id)};`);
    if (existingItem) return;
    insertWorkshopOrderItem({
      id: crypto.randomUUID(),
      orderId,
      legacyWorkshopItemId: item.id,
      equipmentAssetId: item.equipmentAssetId || "",
      equipmentCode: item.equipmentId || item.qrCode || "",
      equipmentType: item.equipmentType || "",
      brand: item.brand || "",
      capacity: item.capacity || "",
      serialNumber: "",
      assignedUserId: item.assignedUserId || "",
      status: item.status || "reception",
      diagnostic: item.diagnostic || "",
      operations: item.operations || "",
      partsUsed: item.partsUsed || "",
      testsDone: item.testsDone || "",
      finalControl: item.finalControl || "",
      history: item.history?.length ? item.history : [{ at: now, by: "systeme", action: "Migration equipement atelier existant" }],
      createdAt: item.createdAt || now,
      updatedAt: now
    });
  });
}

function tableColumns(tableName) {
  return sqliteAll(`PRAGMA table_info(${tableName});`).map((column) => column.name);
}

function tableHasColumn(tableName, columnName) {
  return tableColumns(tableName).includes(columnName);
}

function countRows(whereSql) {
  return sqliteGet(`SELECT COUNT(*) AS count ${whereSql};`)?.count || 0;
}

function badgeStatusLabel(status) {
  const labels = {
    actif: "Badge actif",
    suspendu: "Badge suspendu",
    expire: "Badge expiré",
    perdu: "Badge perdu",
    desactive: "Badge désactivé"
  };
  return labels[status] || status || "-";
}

function normalizeBadgeRow(row) {
  if (!row) return null;
  return {
    ...row,
    history: parseJsonField(row.history, [])
  };
}

function publicBadgeProfile(row) {
  const badge = normalizeBadgeRow(row);
  if (!badge) return null;
  const today = new Date().toISOString().slice(0, 10);
  const computedStatus = badge.status === "actif" && badge.expiresDate && badge.expiresDate < today ? "expire" : badge.status;
  return {
    employeeName: badge.employeeName,
    employeePhoto: badge.employeePhoto,
    matricule: badge.matricule,
    functionTitle: badge.functionTitle,
    employer: badge.employer || "SCR SARL",
    clientName: badge.clientName,
    siteName: badge.siteName,
    expiresDate: badge.expiresDate,
    status: computedStatus,
    statusLabel: badgeStatusLabel(computedStatus),
    qrUrl: badge.qrUrl
  };
}

function badgePublicUrl(req, matricule) {
  const proto = req.headers["x-forwarded-proto"] || (req.socket.encrypted ? "https" : "http");
  const host = req.headers["x-forwarded-host"] || req.headers.host || "app.scrtogo.com";
  return `${proto}://${host}/badge/${encodeURIComponent(matricule)}`;
}

function normalizeMatricule(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-")
    .replace(/[^A-Z0-9-]/g, "");
}

function nextBadgeNumber() {
  const year = new Date().getFullYear();
  const prefix = `SCR-BADGE-${year}-`;
  const rows = sqliteAll(`SELECT badgeNumber AS value FROM personnel_badges WHERE badgeNumber LIKE ${sqlValue(`${prefix}%`)};`);
  const max = rows.reduce((largest, row) => {
    const match = String(row.value || "").match(/(\d+)$/);
    return Math.max(largest, match ? Number(match[1]) : 0);
  }, 0);
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}

function buildPersonnelBadge(body, existing, user, req) {
  const now = new Date().toISOString();
  const linkedUserId = String(body.userId || existing?.userId || "").trim();
  const linkedUser = linkedUserId ? sqliteGet(`SELECT id, name, employeePhoto, matricule, functionTitle FROM users WHERE id = ${sqlValue(linkedUserId)};`) : null;
  const matricule = normalizeMatricule(body.matricule || linkedUser?.matricule || existing?.matricule);
  const status = badgeStatuses.includes(String(body.status || existing?.status || "actif")) ? String(body.status || existing?.status || "actif") : "actif";
  const employeeName = String(body.employeeName || linkedUser?.name || existing?.employeeName || "").trim();
  const functionTitle = String(body.functionTitle || linkedUser?.functionTitle || existing?.functionTitle || "").trim();
  if (!employeeName) throw new Error("Nom et prenom obligatoires");
  if (!matricule) throw new Error("Matricule obligatoire");
  if (!functionTitle) throw new Error("Fonction obligatoire");
  const badge = {
    id: existing?.id || crypto.randomUUID(),
    userId: linkedUserId,
    employeeName,
    employeePhoto: resolveUserPhotoInput(body.employeePhoto) || String(linkedUser?.employeePhoto || existing?.employeePhoto || "").trim(),
    matricule,
    functionTitle,
    employer: String(body.employer || existing?.employer || "SCR SARL").trim() || "SCR SARL",
    clientName: String(body.clientName || existing?.clientName || "").trim(),
    siteName: String(body.siteName || existing?.siteName || "").trim(),
    issuedDate: String(body.issuedDate || existing?.issuedDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
    expiresDate: String(body.expiresDate || existing?.expiresDate || "").slice(0, 10),
    status,
    badgeNumber: String(body.badgeNumber || existing?.badgeNumber || nextBadgeNumber()).trim(),
    qrUrl: "",
    disableReason: String(body.disableReason || existing?.disableReason || "").trim(),
    replacementReason: String(body.replacementReason || existing?.replacementReason || "").trim(),
    history: existing?.history || [],
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
  badge.qrUrl = badgePublicUrl(req, badge.matricule);
  const action = existing ? "Mise a jour badge professionnel" : "Creation badge professionnel";
  badge.history = [...(badge.history || []), { at: now, by: user.email, action, status: badge.status }].slice(-80);
  return badge;
}

function dependencyTotal(dependencies) {
  return Object.values(dependencies).reduce((total, count) => total + Number(count || 0), 0);
}

function clientDependencyCounts(client) {
  const assetsClientFilter = tableHasColumn("equipment_assets", "clientId")
    ? `(clientId = ${sqlValue(client.id)} OR clientName = ${sqlValue(client.name)})`
    : `clientName = ${sqlValue(client.name)}`;
  return {
    sites: countRows(`FROM client_sites WHERE clientId = ${sqlValue(client.id)}`),
    equipements: countRows(`FROM equipment_assets WHERE ${assetsClientFilter}`),
    rapports: countRows(`FROM reports WHERE clientName = ${sqlValue(client.name)}`),
    planning: countRows(`FROM planning_items WHERE clientName = ${sqlValue(client.name)}`),
    atelier: countRows(`FROM workshop_items WHERE clientName = ${sqlValue(client.name)}`),
    devis: countRows(`FROM quotes WHERE client = ${sqlValue(client.name)}`),
    factures: countRows(`FROM invoices WHERE client = ${sqlValue(client.name)}`),
    opportunites: countRows(`FROM opportunities WHERE client = ${sqlValue(client.name)}`),
    eaie: countRows(`FROM environmental_aspects WHERE clientName = ${sqlValue(client.name)}`)
  };
}

function siteDependencyCounts(site) {
  const siteNames = [site.name, site.address].map((value) => String(value || "").trim()).filter(Boolean);
  const siteNameSql = siteNames.length
    ? siteNames.map((value) => `siteAddress = ${sqlValue(value)}`).join(" OR ")
    : "0";
  const assetSiteFilter = tableHasColumn("equipment_assets", "siteId")
    ? `(siteId = ${sqlValue(site.id)} OR ${siteNameSql})`
    : `(${siteNameSql})`;
  return {
    equipements: countRows(`FROM equipment_assets WHERE ${assetSiteFilter}`),
    rapports: countRows(`FROM reports WHERE ${siteNameSql}`),
    planning: countRows(`FROM planning_items WHERE ${siteNameSql}`),
    atelier: countRows(`FROM workshop_items WHERE ${siteNameSql}`),
    devis: countRows(`FROM quotes WHERE ${siteNameSql}`),
    factures: countRows(`FROM invoices WHERE ${siteNameSql}`),
    eaie: countRows(`FROM environmental_aspects WHERE ${siteNameSql}`)
  };
}

function ensureReportColumns() {
  const columns = sqliteAll("PRAGMA table_info(reports);").map((column) => column.name);
  if (!columns.includes("reportType")) {
    sqliteExec("ALTER TABLE reports ADD COLUMN reportType TEXT NOT NULL DEFAULT 'audit';");
  }
  if (!columns.includes("clientEmail")) {
    sqliteExec("ALTER TABLE reports ADD COLUMN clientEmail TEXT NOT NULL DEFAULT '';");
  }
  if (!columns.includes("typeDetails")) {
    sqliteExec("ALTER TABLE reports ADD COLUMN typeDetails TEXT NOT NULL DEFAULT '{}';");
  }
  if (!columns.includes("sectionFiles")) {
    sqliteExec("ALTER TABLE reports ADD COLUMN sectionFiles TEXT NOT NULL DEFAULT '{}';");
  }
  if (!columns.includes("equipmentItems")) {
    sqliteExec("ALTER TABLE reports ADD COLUMN equipmentItems TEXT NOT NULL DEFAULT '[]';");
  }
  if (!columns.includes("anomalyItems")) {
    sqliteExec("ALTER TABLE reports ADD COLUMN anomalyItems TEXT NOT NULL DEFAULT '[]';");
  }
  const additions = {
    reportNumber: "TEXT NOT NULL DEFAULT ''",
    arrivalTime: "TEXT NOT NULL DEFAULT ''",
    departureTime: "TEXT NOT NULL DEFAULT ''",
    interventionStatus: "TEXT NOT NULL DEFAULT 'terminee'",
    gpsLatitude: "TEXT NOT NULL DEFAULT ''",
    gpsLongitude: "TEXT NOT NULL DEFAULT ''",
    sourcePlanningId: "TEXT NOT NULL DEFAULT ''"
  };
  Object.entries(additions).forEach(([name, definition]) => {
    if (!columns.includes(name)) sqliteExec(`ALTER TABLE reports ADD COLUMN ${name} ${definition};`);
  });
}

function ensureUserRoleColumns() {
  const schema = sqliteGet("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users';")?.sql || "";
  if (!schema.includes("CHECK (role IN")) return;
  sqliteExec(`
    PRAGMA foreign_keys = OFF;
    DROP TABLE IF EXISTS users_new;
    CREATE TABLE users_new (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL,
      employeePhoto TEXT NOT NULL DEFAULT '',
      matricule TEXT NOT NULL DEFAULT '',
      functionTitle TEXT NOT NULL DEFAULT '',
      passwordHash TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    INSERT OR REPLACE INTO users_new (id, name, email, role, employeePhoto, matricule, functionTitle, passwordHash, active, createdAt, updatedAt)
      SELECT id, name, email, role,
        COALESCE(employeePhoto, ''),
        COALESCE(matricule, ''),
        COALESCE(functionTitle, ''),
        passwordHash, active, createdAt, updatedAt
      FROM users;
    DROP TABLE users;
    ALTER TABLE users_new RENAME TO users;
    PRAGMA foreign_keys = ON;
  `);
}

function ensureUserRoleRegistry() {
  sqliteExec(`
    CREATE TABLE IF NOT EXISTS user_roles (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      baseRole TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      system INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
  `);
  const columns = sqliteAll("PRAGMA table_info(user_roles);").map((column) => column.name);
  const additions = {
    description: "TEXT NOT NULL DEFAULT ''",
    active: "INTEGER NOT NULL DEFAULT 1",
    system: "INTEGER NOT NULL DEFAULT 0",
    createdAt: "TEXT NOT NULL DEFAULT ''",
    updatedAt: "TEXT NOT NULL DEFAULT ''"
  };
  Object.entries(additions).forEach(([name, definition]) => {
    if (!columns.includes(name)) sqliteExec(`ALTER TABLE user_roles ADD COLUMN ${name} ${definition};`);
  });
  const now = new Date().toISOString();
  Object.entries(roles).forEach(([id, label]) => {
    const existing = sqliteGet(`SELECT id FROM user_roles WHERE id = ${sqlValue(id)};`);
    if (!existing) {
      sqliteExec(`
        INSERT INTO user_roles (id, label, baseRole, description, active, system, createdAt, updatedAt)
        VALUES (${sqlValue(id)}, ${sqlValue(label)}, ${sqlValue(id)}, ${sqlValue(baseRoleLabels[id] || "")}, 1, 1, ${sqlValue(now)}, ${sqlValue(now)});
      `);
    }
  });
}

function ensureUserProfileColumns() {
  const columns = sqliteAll("PRAGMA table_info(users);").map((column) => column.name);
  const additions = {
    employeePhoto: "TEXT NOT NULL DEFAULT ''",
    matricule: "TEXT NOT NULL DEFAULT ''",
    functionTitle: "TEXT NOT NULL DEFAULT ''",
    mfaSecret: "TEXT NOT NULL DEFAULT ''",
    mfaEnabled: "INTEGER NOT NULL DEFAULT 0",
    mfaRequired: "INTEGER NOT NULL DEFAULT 0",
    passwordChangeRequired: "INTEGER NOT NULL DEFAULT 0"
  };
  Object.entries(additions).forEach(([name, definition]) => {
    if (!columns.includes(name)) sqliteExec(`ALTER TABLE users ADD COLUMN ${name} ${definition};`);
  });
}

function ensureOpportunityColumns() {
  const columns = sqliteAll("PRAGMA table_info(opportunities);").map((column) => column.name);
  const additions = {
    crm: "TEXT NOT NULL DEFAULT '{}'",
    contactEmail: "TEXT NOT NULL DEFAULT ''",
    sourceReportId: "TEXT NOT NULL DEFAULT ''",
    invoiceStatus: "TEXT NOT NULL DEFAULT 'Non facture'",
    nextFollowUp: "TEXT NOT NULL DEFAULT ''",
    notes: "TEXT NOT NULL DEFAULT ''",
    createdAt: "TEXT NOT NULL DEFAULT ''",
    updatedAt: "TEXT NOT NULL DEFAULT ''"
  };
  Object.entries(additions).forEach(([name, definition]) => {
    if (!columns.includes(name)) sqliteExec(`ALTER TABLE opportunities ADD COLUMN ${name} ${definition};`);
  });
}

function ensureWorkshopColumns() {
  const orderColumns = sqliteAll("PRAGMA table_info(workshop_orders);").map((column) => column.name);
  for (const name of ["clientId", "siteId", "pickupId"]) {
    if (!orderColumns.includes(name)) sqliteExec(`ALTER TABLE workshop_orders ADD COLUMN ${name} TEXT NOT NULL DEFAULT '';`);
  }
  if (!orderColumns.includes("archived")) sqliteExec("ALTER TABLE workshop_orders ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;");
  const workshopColumns = sqliteAll("PRAGMA table_info(workshop_items);").map((column) => column.name);
  const workshopAdditions = {
    equipmentAssetId: "TEXT NOT NULL DEFAULT ''",
    brand: "TEXT NOT NULL DEFAULT ''",
    capacity: "TEXT NOT NULL DEFAULT ''",
    apparentState: "TEXT NOT NULL DEFAULT ''",
    attachments: "TEXT NOT NULL DEFAULT '[]'",
    partsUsedItems: "TEXT NOT NULL DEFAULT '[]'"
  };
  Object.entries(workshopAdditions).forEach(([name, definition]) => {
    if (!workshopColumns.includes(name)) sqliteExec(`ALTER TABLE workshop_items ADD COLUMN ${name} ${definition};`);
  });
  sqliteExec(`
    CREATE TABLE IF NOT EXISTS equipment_assets (
      id TEXT PRIMARY KEY,
      assetCode TEXT NOT NULL UNIQUE,
      clientName TEXT NOT NULL,
      siteAddress TEXT NOT NULL DEFAULT '',
      equipmentType TEXT NOT NULL,
      brand TEXT NOT NULL DEFAULT '',
      capacity TEXT NOT NULL DEFAULT '',
      serialNumber TEXT NOT NULL DEFAULT '',
      history TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
  `);
}

function ensureEquipmentColumns() {
  const siteColumns = sqliteAll("PRAGMA table_info(client_sites);").map((column) => column.name);
  const siteAdditions = {
    zones: "TEXT NOT NULL DEFAULT '[]'",
    sourceSiteNumber: "TEXT NOT NULL DEFAULT ''",
    latitude: "TEXT NOT NULL DEFAULT ''",
    longitude: "TEXT NOT NULL DEFAULT ''",
    sourceLatitude: "TEXT NOT NULL DEFAULT ''",
    sourceLongitude: "TEXT NOT NULL DEFAULT ''",
    tour: "TEXT NOT NULL DEFAULT ''",
    passageOrder: "INTEGER",
    gpsStatus: "TEXT NOT NULL DEFAULT ''",
    importId: "TEXT NOT NULL DEFAULT ''"
  };
  Object.entries(siteAdditions).forEach(([name, definition]) => {
    if (!siteColumns.includes(name)) sqliteExec(`ALTER TABLE client_sites ADD COLUMN ${name} ${definition};`);
  });

  const assetColumns = sqliteAll("PRAGMA table_info(equipment_assets);").map((column) => column.name);
  const assetAdditions = {
    clientId: "TEXT NOT NULL DEFAULT ''",
    siteId: "TEXT NOT NULL DEFAULT ''",
    qrCode: "TEXT NOT NULL DEFAULT ''",
    qrUrl: "TEXT NOT NULL DEFAULT ''",
    equipmentFamily: "TEXT NOT NULL DEFAULT ''",
    zone: "TEXT NOT NULL DEFAULT ''",
    location: "TEXT NOT NULL DEFAULT ''",
    category: "TEXT NOT NULL DEFAULT ''",
    owner: "TEXT NOT NULL DEFAULT ''",
    frequencyMonths: "INTEGER NOT NULL DEFAULT 12",
    lastMaintenance: "TEXT NOT NULL DEFAULT ''",
    nextMaintenance: "TEXT NOT NULL DEFAULT ''",
    state: "TEXT NOT NULL DEFAULT ''",
    deploymentStatus: "TEXT NOT NULL DEFAULT ''",
    contract: "TEXT NOT NULL DEFAULT ''",
    lot: "TEXT NOT NULL DEFAULT ''",
    latitude: "TEXT NOT NULL DEFAULT ''",
    longitude: "TEXT NOT NULL DEFAULT ''",
    tour: "TEXT NOT NULL DEFAULT ''",
    passageOrder: "INTEGER",
    gpsStatus: "TEXT NOT NULL DEFAULT ''",
    observations: "TEXT NOT NULL DEFAULT ''",
    sourceSiteNumber: "TEXT NOT NULL DEFAULT ''",
    importId: "TEXT NOT NULL DEFAULT ''",
    photos: "TEXT NOT NULL DEFAULT '[]'",
    photoBefore: "TEXT NOT NULL DEFAULT ''",
    photoAfter: "TEXT NOT NULL DEFAULT ''",
    technicalData: "TEXT NOT NULL DEFAULT '{}'"
  };
  Object.entries(assetAdditions).forEach(([name, definition]) => {
    if (!assetColumns.includes(name)) sqliteExec(`ALTER TABLE equipment_assets ADD COLUMN ${name} ${definition};`);
  });
}

function ensurePlanningColumns() {
  const planningColumns = sqliteAll("PRAGMA table_info(planning_items);").map((column) => column.name);
  const planningAdditions = {
    clientId: "TEXT NOT NULL DEFAULT ''",
    siteId: "TEXT NOT NULL DEFAULT ''"
  };
  Object.entries(planningAdditions).forEach(([name, definition]) => {
    if (!planningColumns.includes(name)) sqliteExec(`ALTER TABLE planning_items ADD COLUMN ${name} ${definition};`);
  });
}

function ensureClientCommercialColumns() {
  const catalogColumns = sqliteAll("PRAGMA table_info(catalog_items);").map((column) => column.name);
  const catalogAdditions = {
    itemKind: "TEXT NOT NULL DEFAULT ''",
    reference: "TEXT NOT NULL DEFAULT ''",
    category: "TEXT NOT NULL DEFAULT ''",
    taxRate: "REAL NOT NULL DEFAULT 0.18",
    createdAt: "TEXT NOT NULL DEFAULT ''",
    updatedAt: "TEXT NOT NULL DEFAULT ''"
  };
  Object.entries(catalogAdditions).forEach(([name, definition]) => {
    if (!catalogColumns.includes(name)) sqliteExec(`ALTER TABLE catalog_items ADD COLUMN ${name} ${definition};`);
  });

  const clientColumns = sqliteAll("PRAGMA table_info(clients);").map((column) => column.name);
  const clientAdditions = {
    nif: "TEXT NOT NULL DEFAULT ''",
    rccm: "TEXT NOT NULL DEFAULT ''",
    billingContact: "TEXT NOT NULL DEFAULT ''",
    billingEmail: "TEXT NOT NULL DEFAULT ''",
    paymentTerms: "TEXT NOT NULL DEFAULT ''",
    paymentDelayDays: "INTEGER NOT NULL DEFAULT 30",
    quoteValidityDays: "INTEGER NOT NULL DEFAULT 30",
    executionDelay: "TEXT NOT NULL DEFAULT ''",
    taxExempt: "INTEGER NOT NULL DEFAULT 0",
    defaultDiscountRate: "REAL NOT NULL DEFAULT 0",
    currency: "TEXT NOT NULL DEFAULT 'FCFA'",
    sendMethod: "TEXT NOT NULL DEFAULT 'email'"
  };
  Object.entries(clientAdditions).forEach(([name, definition]) => {
    if (!clientColumns.includes(name)) sqliteExec(`ALTER TABLE clients ADD COLUMN ${name} ${definition};`);
  });
  sqliteExec(`
    CREATE TABLE IF NOT EXISTS client_pricing (
      id TEXT PRIMARY KEY,
      clientId TEXT NOT NULL,
      catalogItemId TEXT NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      discountRate REAL NOT NULL DEFAULT 0,
      validFrom TEXT NOT NULL DEFAULT '',
      validUntil TEXT NOT NULL DEFAULT '',
      contractRef TEXT NOT NULL DEFAULT '',
      paymentTerms TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(clientId, catalogItemId),
      FOREIGN KEY (clientId) REFERENCES clients(id),
      FOREIGN KEY (catalogItemId) REFERENCES catalog_items(id)
    );
    CREATE INDEX IF NOT EXISTS idx_client_pricing_client ON client_pricing(clientId);
  `);
  const pricingColumns = sqliteAll("PRAGMA table_info(client_pricing);").map((column) => column.name);
  const pricingAdditions = {
    customName: "TEXT NOT NULL DEFAULT ''",
    customDescription: "TEXT NOT NULL DEFAULT ''",
    customUnit: "TEXT NOT NULL DEFAULT ''",
    validFrom: "TEXT NOT NULL DEFAULT ''",
    validUntil: "TEXT NOT NULL DEFAULT ''",
    contractRef: "TEXT NOT NULL DEFAULT ''",
    paymentTerms: "TEXT NOT NULL DEFAULT ''"
  };
  Object.entries(pricingAdditions).forEach(([name, definition]) => {
    if (!pricingColumns.includes(name)) sqliteExec(`ALTER TABLE client_pricing ADD COLUMN ${name} ${definition};`);
  });
}

function ensureQuoteTables() {
  const columns = sqliteAll("PRAGMA table_info(quotes);").map((column) => column.name);
  const additions = {
    selectedVariant: "TEXT NOT NULL DEFAULT ''",
    variantConditions: "TEXT NOT NULL DEFAULT '[]'",
    globalDiscount: "TEXT NOT NULL DEFAULT '{}'",
    quoteDate: "TEXT NOT NULL DEFAULT ''",
    executionDelay: "TEXT NOT NULL DEFAULT ''",
    clientReference: "TEXT NOT NULL DEFAULT ''",
    preparedByName: "TEXT NOT NULL DEFAULT ''",
    preparedByFunction: "TEXT NOT NULL DEFAULT ''",
    approvedByName: "TEXT NOT NULL DEFAULT ''",
    approvedByFunction: "TEXT NOT NULL DEFAULT ''",
    archived: "INTEGER NOT NULL DEFAULT 0",
    pdfTemplate: "TEXT NOT NULL DEFAULT 'standard'",
    history: "TEXT NOT NULL DEFAULT '[]'"
  };
  Object.entries(additions).forEach(([name, definition]) => {
    if (!columns.includes(name)) sqliteExec(`ALTER TABLE quotes ADD COLUMN ${name} ${definition};`);
  });
  const catalogCount = sqliteGet("SELECT COUNT(*) AS count FROM catalog_items;")?.count || 0;
  if (!catalogCount) seedCatalog();
}

function ensureInvoiceTables() {
  const invoiceColumns = sqliteAll("PRAGMA table_info(invoices);").map((column) => column.name);
  const invoiceAdditions = {
    globalDiscount: "TEXT NOT NULL DEFAULT '{}'",
    purchaseOrderId: "TEXT NOT NULL DEFAULT ''",
    clientReference: "TEXT NOT NULL DEFAULT ''",
    preparedByName: "TEXT NOT NULL DEFAULT ''",
    preparedByFunction: "TEXT NOT NULL DEFAULT ''",
    approvedByName: "TEXT NOT NULL DEFAULT ''",
    approvedByFunction: "TEXT NOT NULL DEFAULT ''",
    paymentPercent: "REAL NOT NULL DEFAULT 0",
    depositDate: "TEXT NOT NULL DEFAULT ''",
    receivedDate: "TEXT NOT NULL DEFAULT ''",
    history: "TEXT NOT NULL DEFAULT '[]'",
    pdfTemplate: "TEXT NOT NULL DEFAULT 'standard'"
  };
  Object.entries(invoiceAdditions).forEach(([name, definition]) => {
    if (!invoiceColumns.includes(name)) sqliteExec(`ALTER TABLE invoices ADD COLUMN ${name} ${definition};`);
  });
  sqliteExec(`
    CREATE TABLE IF NOT EXISTS purchase_orders (
      id TEXT PRIMARY KEY,
      poNumber TEXT NOT NULL UNIQUE,
      quoteId TEXT NOT NULL DEFAULT '',
      invoiceId TEXT NOT NULL DEFAULT '',
      client TEXT NOT NULL,
      contactEmail TEXT NOT NULL DEFAULT '',
      siteAddress TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL DEFAULT '',
      clientOrderNumber TEXT NOT NULL,
      orderDate TEXT NOT NULL DEFAULT '',
      dueDate TEXT NOT NULL DEFAULT '',
      amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Recu',
      attachmentName TEXT NOT NULL DEFAULT '',
      attachmentUrl TEXT NOT NULL DEFAULT '',
      comments TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      history TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS spare_parts (
      id TEXT PRIMARY KEY,
      reference TEXT NOT NULL UNIQUE,
      designation TEXT NOT NULL,
      compatibility TEXT NOT NULL DEFAULT '',
      supplier TEXT NOT NULL DEFAULT '',
      purchasePrice REAL NOT NULL DEFAULT 0,
      salePrice REAL NOT NULL DEFAULT 0,
      stockQty REAL NOT NULL DEFAULT 0,
      alertThreshold REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS dossier_events (
      id TEXT PRIMARY KEY,
      dossierType TEXT NOT NULL,
      dossierId TEXT NOT NULL,
      eventAt TEXT NOT NULL,
      userId TEXT NOT NULL DEFAULT '',
      userEmail TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL
    );
  `);
  const purchaseOrderColumns = sqliteAll("PRAGMA table_info(purchase_orders);").map((column) => column.name);
  const purchaseOrderAdditions = {
    dueDate: "TEXT NOT NULL DEFAULT ''",
    comments: "TEXT NOT NULL DEFAULT ''"
  };
  Object.entries(purchaseOrderAdditions).forEach(([name, definition]) => {
    if (!purchaseOrderColumns.includes(name)) sqliteExec(`ALTER TABLE purchase_orders ADD COLUMN ${name} ${definition};`);
  });
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_invoices_purchase_order ON invoices(purchaseOrderId);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_purchase_orders_client ON purchase_orders(client);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON purchase_orders(status);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_purchase_orders_quote ON purchase_orders(quoteId);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_suppliers_name ON suppliers(name);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses(status);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_spare_parts_reference ON spare_parts(reference);");
  sqliteExec("CREATE INDEX IF NOT EXISTS idx_dossier_events ON dossier_events(dossierType, dossierId, eventAt);");
  if (!(sqliteGet("SELECT COUNT(*) AS count FROM spare_parts;")?.count || 0)) seedSpareParts();
}

function ensureSettings() {
  if (!sqliteGet("SELECT key FROM app_settings WHERE key = 'eaieThresholds';")) {
    setSetting("eaieThresholds", { low: 20, medium: 50, high: 80 });
  }
  if (!sqliteGet("SELECT key FROM app_settings WHERE key = 'quoteNumberSequence';")) {
    setSetting("quoteNumberSequence", { prefix: "S-", lastNumber: 229, padding: 5 });
  }
  if (!sqliteGet("SELECT key FROM app_settings WHERE key = 'invoiceNumberSequence';")) {
    setSetting("invoiceNumberSequence", { prefix: "{YY}FA", lastNumber: 58, padding: 5, seedYear: 2026 });
  }
}

function getSetting(key, fallback) {
  const row = sqliteGet(`SELECT value FROM app_settings WHERE key = ${sqlValue(key)};`);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return fallback;
  }
}

function setSetting(key, value) {
  sqliteExec(`
    INSERT OR REPLACE INTO app_settings (key, value, updatedAt)
    VALUES (${sqlValue(key)}, ${sqlValue(JSON.stringify(value))}, ${sqlValue(new Date().toISOString())});
  `);
}

function sqlValue(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  return `'${String(value).replaceAll("'", "''")}'`;
}

function insertUser(user) {
  sqliteExec(`
    INSERT OR REPLACE INTO users (id, name, email, role, employeePhoto, matricule, functionTitle, mfaSecret, mfaEnabled, mfaRequired, passwordHash, active, createdAt, updatedAt)
    VALUES (${sqlValue(user.id)}, ${sqlValue(user.name)}, ${sqlValue(user.email.toLowerCase())}, ${sqlValue(user.role)}, ${sqlValue(user.employeePhoto || "")}, ${sqlValue(user.matricule || "")}, ${sqlValue(user.functionTitle || "")}, ${sqlValue(user.mfaSecret || "")}, ${Number(Boolean(user.mfaEnabled))}, ${Number(Boolean(user.mfaRequired))}, ${sqlValue(user.passwordHash)}, ${Number(Boolean(user.active))}, ${sqlValue(user.createdAt)}, ${sqlValue(user.updatedAt)});
  `);
}

function insertUserRole(role) {
  sqliteExec(`
    INSERT OR REPLACE INTO user_roles (id, label, baseRole, description, active, system, createdAt, updatedAt)
    VALUES (${sqlValue(role.id)}, ${sqlValue(role.label)}, ${sqlValue(role.baseRole)}, ${sqlValue(role.description || "")}, ${Number(role.active !== false)}, ${Number(Boolean(role.system))}, ${sqlValue(role.createdAt)}, ${sqlValue(role.updatedAt)});
  `);
}

function insertTrainingProgress(progress) {
  sqliteExec(`
    INSERT OR REPLACE INTO training_progress (id, userId, pathSlug, pathTitle, totalModules, completedModules, validationChecks, completedCount, percent, status, startedAt, completedAt, createdAt, updatedAt)
    VALUES (${sqlValue(progress.id)}, ${sqlValue(progress.userId)}, ${sqlValue(progress.pathSlug)}, ${sqlValue(progress.pathTitle)}, ${Number(progress.totalModules || 0)}, ${sqlValue(JSON.stringify(progress.completedModules || {}))}, ${sqlValue(JSON.stringify(progress.validationChecks || {}))}, ${Number(progress.completedCount || 0)}, ${Number(progress.percent || 0)}, ${sqlValue(progress.status || "Non commence")}, ${sqlValue(progress.startedAt || "")}, ${sqlValue(progress.completedAt || "")}, ${sqlValue(progress.createdAt)}, ${sqlValue(progress.updatedAt)});
  `);
}

function insertPersonnelBadge(badge) {
  sqliteExec(`
    INSERT OR REPLACE INTO personnel_badges (id, userId, employeeName, employeePhoto, matricule, functionTitle, employer, clientName, siteName, issuedDate, expiresDate, status, badgeNumber, qrUrl, disableReason, replacementReason, history, createdAt, updatedAt)
    VALUES (${sqlValue(badge.id)}, ${sqlValue(badge.userId || "")}, ${sqlValue(badge.employeeName)}, ${sqlValue(badge.employeePhoto || "")}, ${sqlValue(badge.matricule)}, ${sqlValue(badge.functionTitle)}, ${sqlValue(badge.employer || "SCR SARL")}, ${sqlValue(badge.clientName || "")}, ${sqlValue(badge.siteName || "")}, ${sqlValue(badge.issuedDate || "")}, ${sqlValue(badge.expiresDate || "")}, ${sqlValue(badge.status || "actif")}, ${sqlValue(badge.badgeNumber)}, ${sqlValue(badge.qrUrl || "")}, ${sqlValue(badge.disableReason || "")}, ${sqlValue(badge.replacementReason || "")}, ${sqlValue(JSON.stringify(badge.history || []))}, ${sqlValue(badge.createdAt)}, ${sqlValue(badge.updatedAt)});
  `);
}

function insertReport(report, sourceIds = []) {
  const mergeToken = report.typeDetails?._mergeToken;
  if (mergeToken) sourceIds = [];
  const revisionOf = report.typeDetails?._revisionOf;
  // Revisions retain the original source links and reserve only newly added controls.
  const revisionGuard = revisionOf ? `
    CREATE TEMP TABLE revision_guard (valid INTEGER CHECK(valid = 1));
    INSERT INTO revision_guard SELECT CASE WHEN
      EXISTS (SELECT 1 FROM reports WHERE id = ${sqlValue(revisionOf)} AND status = 'Valide')
      AND NOT EXISTS (SELECT 1 FROM reports WHERE json_valid(typeDetails) AND json_extract(typeDetails, '$._revisionOf') = ${sqlValue(revisionOf)})
      AND (SELECT COUNT(*) FROM reports WHERE id IN (${sqlIn(sourceIds)})) = ${sourceIds.length}
      AND NOT EXISTS (SELECT 1 FROM reports WHERE id IN (${sqlIn(sourceIds)})
        AND COALESCE(json_extract(typeDetails, '$._mainReportId'), '') != ''
        AND id NOT IN (SELECT value FROM json_each((SELECT typeDetails FROM reports WHERE id = ${sqlValue(revisionOf)}), '$._sourceReportIds')))
      THEN 1 ELSE 0 END;
  ` : "";
  sqliteExec(`
.bail on
    BEGIN IMMEDIATE;
    ${mergeToken ? `CREATE TEMP TABLE merge_guard (valid INTEGER CHECK(valid = 1));
    INSERT INTO merge_guard SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM reports WHERE json_valid(typeDetails) AND json_extract(typeDetails, '$._mergeToken') = ${sqlValue(mergeToken)}) THEN 1 ELSE 0 END;` : ""}
    ${revisionGuard}
    INSERT OR REPLACE INTO reports (id, technicianId, clientName, clientEmail, siteAddress, visitDate, reportNumber, arrivalTime, departureTime, interventionStatus, gpsLatitude, gpsLongitude, sourcePlanningId, reportType, status, summary, anomalies, recommendations, typeDetails, sectionFiles, anomalyItems, equipmentItems, photos, signature, createdAt)
    VALUES (${sqlValue(report.id)}, ${sqlValue(report.technicianId)}, ${sqlValue(report.clientName)}, ${sqlValue(report.clientEmail || "")}, ${sqlValue(report.siteAddress)}, ${sqlValue(report.visitDate)}, ${sqlValue(report.reportNumber || "")}, ${sqlValue(report.arrivalTime || "")}, ${sqlValue(report.departureTime || "")}, ${sqlValue(report.interventionStatus || "terminee")}, ${sqlValue(report.gpsLatitude || "")}, ${sqlValue(report.gpsLongitude || "")}, ${sqlValue(report.sourcePlanningId || "")}, ${sqlValue(report.reportType || "audit")}, ${sqlValue(report.status)}, ${sqlValue(report.summary)}, ${sqlValue(report.anomalies || "")}, ${sqlValue(report.recommendations || "")}, ${sqlValue(JSON.stringify(report.typeDetails || {}))}, ${sqlValue(JSON.stringify(report.sectionFiles || {}))}, ${sqlValue(JSON.stringify(report.anomalyItems || []))}, ${sqlValue(JSON.stringify(report.equipmentItems || []))}, ${sqlValue(JSON.stringify(report.photos || []))}, ${sqlValue(report.signature || "")}, ${sqlValue(report.createdAt)});
    ${sourceIds.length ? `UPDATE reports SET typeDetails = json_set(CASE WHEN json_valid(typeDetails) THEN typeDetails ELSE '{}' END, '$._mainReportId', ${sqlValue(report.id)}) WHERE id IN (${sqlIn(sourceIds)}) ${revisionOf ? "AND COALESCE(json_extract(typeDetails, '$._mainReportId'), '') = ''" : ""};` : ""}
    COMMIT;
  `);
}

function insertOpportunity(opportunity) {
  const crm = opportunity.crm ?? sqliteGet(`SELECT crm FROM opportunities WHERE id=${sqlValue(opportunity.id)};`)?.crm ?? '{}';
  sqliteExec(`
    INSERT OR REPLACE INTO opportunities (id, client, contactEmail, sourceReportId, status, amount, margin, invoiceStatus, payment, nextFollowUp, notes, createdAt, updatedAt, crm)
    VALUES (${sqlValue(opportunity.id)}, ${sqlValue(opportunity.client)}, ${sqlValue(opportunity.contactEmail || "")}, ${sqlValue(opportunity.sourceReportId || "")}, ${sqlValue(opportunity.status)}, ${Number(opportunity.amount || 0)}, ${Number(opportunity.margin || 0)}, ${sqlValue(opportunity.invoiceStatus || "Non facture")}, ${sqlValue(opportunity.payment)}, ${sqlValue(opportunity.nextFollowUp || "")}, ${sqlValue(opportunity.notes || "")}, ${sqlValue(opportunity.createdAt || new Date().toISOString())}, ${sqlValue(opportunity.updatedAt || new Date().toISOString())}, ${sqlValue(typeof crm === 'string' ? crm : JSON.stringify(crm))});
  `);
}

function insertCatalogItem(item) {
  const now = new Date().toISOString();
  const itemKind = item.itemKind ?? sqliteGet(`SELECT itemKind FROM catalog_items WHERE id = ${sqlValue(item.id)};`)?.itemKind ?? '';
  sqliteExec(`
    INSERT OR REPLACE INTO catalog_items (id, reference, category, name, description, unit, price, cost, taxRate, createdAt, updatedAt, active)
    VALUES (${sqlValue(item.id)}, ${sqlValue(item.reference || "")}, ${sqlValue(item.category || "")}, ${sqlValue(item.name)}, ${sqlValue(item.description || "")}, ${sqlValue(item.unit || "unite")}, ${Number(item.price || 0)}, ${Number(item.cost || 0)}, ${Number(item.taxRate ?? DEFAULT_TAX_RATE)}, ${sqlValue(item.createdAt || now)}, ${sqlValue(item.updatedAt || now)}, ${Number(item.active !== false)});
  `);
  sqliteExec(`UPDATE catalog_items SET itemKind = ${sqlValue(itemKind)} WHERE id = ${sqlValue(item.id)};`);
}

function insertSparePart(part) {
  sqliteExec(`
    INSERT INTO spare_parts (id, reference, designation, description, compatibility, supplier, purchasePrice, salePrice, stockQty, alertThreshold, active, createdAt, updatedAt)
    VALUES (${sqlValue(part.id)}, ${sqlValue(part.reference)}, ${sqlValue(part.designation)}, ${sqlValue(part.description || "")}, ${sqlValue(part.compatibility || "")}, ${sqlValue(part.supplier || "")}, ${Number(part.purchasePrice || 0)}, ${Number(part.salePrice || 0)}, ${Number(part.stockQty || 0)}, ${Number(part.alertThreshold || 0)}, ${Number(part.active !== false)}, ${sqlValue(part.createdAt)}, ${sqlValue(part.updatedAt)})
    ON CONFLICT(id) DO UPDATE SET ${['reference','designation','description','compatibility','supplier','purchasePrice','salePrice','stockQty','alertThreshold','active','updatedAt'].map(key => `${key}=excluded.${key}`).join(',')};
  `);
}

function insertClient(client) {
  const fields = ["clientCode", "name", "contactName", "phone", "email", "address", "clientType", "nif", "rccm", "billingContact", "billingEmail", "paymentTerms", "paymentDelayDays", "quoteValidityDays", "executionDelay", "taxExempt", "defaultDiscountRate", "currency", "sendMethod", "observations", "history", "active", "updatedAt"];
  sqliteExec(`
    INSERT INTO clients (id, clientCode, name, contactName, phone, email, address, clientType, nif, rccm, billingContact, billingEmail, paymentTerms, paymentDelayDays, quoteValidityDays, executionDelay, taxExempt, defaultDiscountRate, currency, sendMethod, observations, history, active, createdAt, updatedAt)
    VALUES (${sqlValue(client.id)}, ${sqlValue(client.clientCode)}, ${sqlValue(client.name)}, ${sqlValue(client.contactName || "")}, ${sqlValue(client.phone || "")}, ${sqlValue(client.email || "")}, ${sqlValue(client.address || "")}, ${sqlValue(client.clientType || "Client")}, ${sqlValue(client.nif || "")}, ${sqlValue(client.rccm || "")}, ${sqlValue(client.billingContact || "")}, ${sqlValue(client.billingEmail || "")}, ${sqlValue(client.paymentTerms || "")}, ${Number(client.paymentDelayDays || 30)}, ${Number(client.quoteValidityDays || 30)}, ${sqlValue(client.executionDelay || "")}, ${Number(Boolean(client.taxExempt))}, ${Number(client.defaultDiscountRate || 0)}, ${sqlValue(client.currency || "FCFA")}, ${sqlValue(client.sendMethod || "email")}, ${sqlValue(client.observations || "")}, ${sqlValue(JSON.stringify(client.history || []))}, ${Number(client.active !== false)}, ${sqlValue(client.createdAt)}, ${sqlValue(client.updatedAt)})
    ON CONFLICT(id) DO UPDATE SET ${fields.map(field => `${field} = excluded.${field}`).join(", ")};
  `);
}

function insertClientPricing(price) {
  sqliteExec(`
    INSERT OR REPLACE INTO client_pricing (id, clientId, catalogItemId, customName, customDescription, customUnit, price, discountRate, validFrom, validUntil, contractRef, paymentTerms, notes, active, createdAt, updatedAt)
    VALUES (${sqlValue(price.id)}, ${sqlValue(price.clientId)}, ${sqlValue(price.catalogItemId)}, ${sqlValue(price.customName || "")}, ${sqlValue(price.customDescription || "")}, ${sqlValue(price.customUnit || "")}, ${Number(price.price || 0)}, ${Number(price.discountRate || 0)}, ${sqlValue(price.validFrom || "")}, ${sqlValue(price.validUntil || "")}, ${sqlValue(price.contractRef || "")}, ${sqlValue(price.paymentTerms || "")}, ${sqlValue(price.notes || "")}, ${Number(price.active !== false)}, ${sqlValue(price.createdAt)}, ${sqlValue(price.updatedAt)});
  `);
}

function insertClientSite(site) {
  const zones = site.zones === undefined ? parseJsonField(sqliteGet(`SELECT zones FROM client_sites WHERE id = ${sqlValue(site.id)};`)?.zones, []) : cleanSiteZones(site.zones);
  sqliteExec(`
    INSERT OR REPLACE INTO client_sites (id, siteCode, clientId, name, address, managerName, phone, observations, active, createdAt, updatedAt, sourceSiteNumber, latitude, longitude, sourceLatitude, sourceLongitude, tour, passageOrder, gpsStatus, importId, zones)
    VALUES (${sqlValue(site.id)}, ${sqlValue(site.siteCode)}, ${sqlValue(site.clientId)}, ${sqlValue(site.name)}, ${sqlValue(site.address || "")}, ${sqlValue(site.managerName || "")}, ${sqlValue(site.phone || "")}, ${sqlValue(site.observations || "")}, ${Number(site.active !== false)}, ${sqlValue(site.createdAt)}, ${sqlValue(site.updatedAt)}, ${sqlValue(site.sourceSiteNumber || "")}, ${sqlValue(site.latitude || "")}, ${sqlValue(site.longitude || "")}, ${sqlValue(site.sourceLatitude || "")}, ${sqlValue(site.sourceLongitude || "")}, ${sqlValue(site.tour || "")}, ${site.passageOrder === null || site.passageOrder === undefined || site.passageOrder === "" ? "NULL" : Number(site.passageOrder)}, ${sqlValue(site.gpsStatus || "")}, ${sqlValue(site.importId || "")}, ${sqlValue(JSON.stringify(zones))});
  `);
}

function insertEquipmentAsset(asset) {
  asset = { ...asset, equipmentFamily: normalizeEquipmentFamily(asset.equipmentFamily || asset.equipmentType) };
  const reserved = sqliteGet(`SELECT id FROM equipment_assets WHERE id != ${sqlValue(asset.id)} AND EXISTS (SELECT 1 FROM json_each(equipment_assets.technicalData, '$.previousCodes') WHERE value = ${sqlValue(asset.assetCode)});`);
  if (reserved) throw new Error("Ce code correspond à un ancien QR et reste réservé à son équipement.");
  sqliteExec(`
    INSERT OR REPLACE INTO equipment_assets (
      id, assetCode, clientName, siteAddress, equipmentType, brand, capacity, serialNumber, history, active, createdAt, updatedAt,
      clientId, siteId, qrCode, qrUrl, equipmentFamily, zone, location, category, owner, frequencyMonths,
      lastMaintenance, nextMaintenance, state, deploymentStatus, contract, lot, latitude, longitude, tour, passageOrder,
      gpsStatus, observations, sourceSiteNumber, importId, photos, photoBefore, photoAfter, technicalData
    )
    VALUES (
      ${sqlValue(asset.id)}, ${sqlValue(asset.assetCode)}, ${sqlValue(asset.clientName)}, ${sqlValue(asset.siteAddress || "")}, ${sqlValue(asset.equipmentType)}, ${sqlValue(asset.brand || "")}, ${sqlValue(asset.capacity || "")}, ${sqlValue(asset.serialNumber || "")}, ${sqlValue(JSON.stringify(asset.history || []))}, ${Number(asset.active !== false)}, ${sqlValue(asset.createdAt)}, ${sqlValue(asset.updatedAt)},
      ${sqlValue(asset.clientId || "")}, ${sqlValue(asset.siteId || "")}, ${sqlValue(asset.qrCode || `QR-${asset.assetCode}`)}, ${sqlValue(asset.qrUrl || `/scr-code/#equipment/${asset.assetCode}`)}, ${sqlValue(asset.equipmentFamily || asset.equipmentType || "")}, ${sqlValue(asset.zone || "")}, ${sqlValue(asset.location || "")}, ${sqlValue(asset.category || "")}, ${sqlValue(asset.owner || "Client")}, ${Number(asset.frequencyMonths || 12)},
      ${sqlValue(asset.lastMaintenance || "")}, ${sqlValue(asset.nextMaintenance || "")}, ${sqlValue(asset.state || "")}, ${sqlValue(asset.deploymentStatus || "")}, ${sqlValue(asset.contract || "")}, ${sqlValue(asset.lot || "")}, ${sqlValue(asset.latitude || "")}, ${sqlValue(asset.longitude || "")}, ${sqlValue(asset.tour || "")}, ${asset.passageOrder === null || asset.passageOrder === undefined || asset.passageOrder === "" ? "NULL" : Number(asset.passageOrder)},
      ${sqlValue(asset.gpsStatus || "")}, ${sqlValue(asset.observations || "")}, ${sqlValue(asset.sourceSiteNumber || "")}, ${sqlValue(asset.importId || "")}, ${sqlValue(JSON.stringify(asset.photos || []))}, ${sqlValue(asset.photoBefore || "")}, ${sqlValue(asset.photoAfter || "")}, ${sqlValue(JSON.stringify(asset.technicalData || {}))}
    );
  `);
}

function insertWorkshopItem(item) {
  sqliteExec(`
    INSERT OR REPLACE INTO workshop_items (id, workOrderNumber, equipmentAssetId, receivedDate, clientName, siteAddress, equipmentType, brand, capacity, equipmentId, qrCode, reason, apparentState, assignedUserId, status, diagnostic, operations, partsUsed, partsUsedItems, testsDone, finalControl, beforePhotos, afterPhotos, attachments, quoteRequired, invoiceRequired, opportunityCreated, validatedBy, validatedAt, history, createdAt, updatedAt)
    VALUES (${sqlValue(item.id)}, ${sqlValue(item.workOrderNumber)}, ${sqlValue(item.equipmentAssetId || "")}, ${sqlValue(item.receivedDate)}, ${sqlValue(item.clientName)}, ${sqlValue(item.siteAddress || "")}, ${sqlValue(item.equipmentType)}, ${sqlValue(item.brand || "")}, ${sqlValue(item.capacity || "")}, ${sqlValue(item.equipmentId || "")}, ${sqlValue(item.qrCode || "")}, ${sqlValue(item.reason || "")}, ${sqlValue(item.apparentState || "")}, ${sqlValue(item.assignedUserId || "")}, ${sqlValue(item.status)}, ${sqlValue(item.diagnostic || "")}, ${sqlValue(item.operations || "")}, ${sqlValue(item.partsUsed || "")}, ${sqlValue(JSON.stringify(item.partsUsedItems || []))}, ${sqlValue(item.testsDone || "")}, ${sqlValue(item.finalControl || "")}, ${sqlValue(JSON.stringify(item.beforePhotos || []))}, ${sqlValue(JSON.stringify(item.afterPhotos || []))}, ${sqlValue(JSON.stringify(item.attachments || []))}, ${Number(Boolean(item.quoteRequired))}, ${Number(Boolean(item.invoiceRequired))}, ${Number(Boolean(item.opportunityCreated))}, ${sqlValue(item.validatedBy || "")}, ${sqlValue(item.validatedAt || "")}, ${sqlValue(JSON.stringify(item.history || []))}, ${sqlValue(item.createdAt)}, ${sqlValue(item.updatedAt)});
  `);
}

function seedCatalog() {
  [
    ["Main-d'oeuvre technicien", "Intervention technicien securite incendie", "h", 95, 48],
    ["Deplacement", "Frais de deplacement local", "forfait", 85, 35],
    ["Inspection annuelle", "Inspection annuelle securite incendie", "forfait", 450, 190],
    ["Recharge extincteur", "Recharge et controle extincteur", "unite", 65, 24],
    ["Remplacement extincteur", "Fourniture et pose extincteur", "unite", 180, 92],
    ["Remplacement BAES", "Fourniture et pose bloc secours", "unite", 155, 78],
    ["Signalisation incendie", "Pictogramme et pose", "unite", 28, 9],
    ["Correctif RIA", "Travaux correctifs RIA", "forfait", 320, 145],
    ["Correctif alarme", "Diagnostic/correctif alarme incendie", "forfait", 420, 210],
    ["Forfait maintenance", "Contrat maintenance preventif", "forfait", 980, 430]
  ].forEach(([name, description, unit, price, cost]) => insertCatalogItem({ id: crypto.randomUUID(), name, description, unit, price, cost, active: true }));
}

function seedSpareParts() {
  const now = new Date().toISOString();
  [
    ["SCR-EXT-MANO", "Manometre extincteur poudre", "Extincteur", "Fournisseur local", 2500, 4500, 12, 4],
    ["SCR-EXT-JOINT", "Joint tete extincteur", "Extincteur", "Fournisseur local", 250, 750, 80, 20],
    ["SCR-EXT-FLEX", "Flexible extincteur CO2/poudre", "Extincteur", "Fournisseur local", 1800, 3500, 18, 5],
    ["SCR-RIA-LANCE", "Lance RIA DN25", "RIA", "Fournisseur local", 9500, 16500, 6, 2],
    ["SCR-SSI-BAT12", "Batterie SSI 12V", "SSI", "Fournisseur local", 8500, 14500, 10, 3],
    ["SCR-FM200-CAP", "Capuchon diffuseur gaz", "FM-200 / IG-55", "Fournisseur local", 3200, 6200, 4, 2]
  ].forEach(([reference, designation, compatibility, supplier, purchasePrice, salePrice, stockQty, alertThreshold]) => insertSparePart({
    id: crypto.randomUUID(),
    reference,
    designation,
    compatibility,
    supplier,
    purchasePrice,
    salePrice,
    stockQty,
    alertThreshold,
    active: true,
    createdAt: now,
    updatedAt: now
  }));
}

function insertQuote(quote, execute = true) {
  let sql = `
    INSERT OR REPLACE INTO quotes (id, quoteNumber, opportunityId, client, contactEmail, siteAddress, subject, clientReference, preparedByName, preparedByFunction, approvedByName, approvedByFunction, status, quoteDate, validUntil, executionDelay, taxRate, notes, terms, lines, subtotal, tax, total, internalCost, marginAmount, marginRate, archived, pdfTemplate, history, createdAt, updatedAt, globalDiscount, selectedVariant)
    VALUES (${sqlValue(quote.id)}, ${sqlValue(quote.quoteNumber)}, ${sqlValue(quote.opportunityId || "")}, ${sqlValue(quote.client)}, ${sqlValue(quote.contactEmail || "")}, ${sqlValue(quote.siteAddress || "")}, ${sqlValue(quote.subject)}, ${sqlValue(quote.clientReference || "")}, ${sqlValue(quote.preparedByName || "")}, ${sqlValue(quote.preparedByFunction || "")}, ${sqlValue(quote.approvedByName || "")}, ${sqlValue(quote.approvedByFunction || "")}, ${sqlValue(quote.status)}, ${sqlValue(quote.quoteDate || "")}, ${sqlValue(quote.validUntil || "")}, ${sqlValue(quote.executionDelay || "")}, ${Number(quote.taxRate || 0)}, ${sqlValue(quote.notes || "")}, ${sqlValue(quote.terms || "")}, ${sqlValue(JSON.stringify(quote.lines || []))}, ${Number(quote.subtotal || 0)}, ${Number(quote.tax || 0)}, ${Number(quote.total || 0)}, ${Number(quote.internalCost || 0)}, ${Number(quote.marginAmount || 0)}, ${Number(quote.marginRate || 0)}, ${Number(Boolean(quote.archived))}, ${sqlValue(normalizeFinancialPdfTemplate(quote.pdfTemplate))}, ${sqlValue(JSON.stringify(quote.history || []))}, ${sqlValue(quote.createdAt)}, ${sqlValue(quote.updatedAt)}, ${sqlValue(JSON.stringify(quote.globalDiscount || {}))}, ${sqlValue(quote.selectedVariant || "")});
  `;
  sql += `UPDATE quotes SET variantConditions=${sqlValue(JSON.stringify(quote.variantConditions || []))} WHERE id=${sqlValue(quote.id)};`;
  if (execute) sqliteExec(sql);
  return sql;
}

function insertInvoice(invoice) {
  sqliteExec(`
    INSERT OR REPLACE INTO invoices (id, invoiceNumber, quoteId, purchaseOrderId, opportunityId, client, contactEmail, siteAddress, subject, clientReference, preparedByName, preparedByFunction, approvedByName, approvedByFunction, status, issueDate, dueDate, taxRate, notes, terms, lines, subtotal, tax, total, paidAmount, balance, paymentPercent, depositDate, receivedDate, history, pdfTemplate, createdAt, updatedAt, globalDiscount)
    VALUES (${sqlValue(invoice.id)}, ${sqlValue(invoice.invoiceNumber)}, ${sqlValue(invoice.quoteId || "")}, ${sqlValue(invoice.purchaseOrderId || "")}, ${sqlValue(invoice.opportunityId || "")}, ${sqlValue(invoice.client)}, ${sqlValue(invoice.contactEmail || "")}, ${sqlValue(invoice.siteAddress || "")}, ${sqlValue(invoice.subject)}, ${sqlValue(invoice.clientReference || "")}, ${sqlValue(invoice.preparedByName || "")}, ${sqlValue(invoice.preparedByFunction || "")}, ${sqlValue(invoice.approvedByName || "")}, ${sqlValue(invoice.approvedByFunction || "")}, ${sqlValue(invoice.status)}, ${sqlValue(invoice.issueDate || "")}, ${sqlValue(invoice.dueDate || "")}, ${Number(invoice.taxRate || 0)}, ${sqlValue(invoice.notes || "")}, ${sqlValue(invoice.terms || "")}, ${sqlValue(JSON.stringify(invoice.lines || []))}, ${Number(invoice.subtotal || 0)}, ${Number(invoice.tax || 0)}, ${Number(invoice.total || 0)}, ${Number(invoice.paidAmount || 0)}, ${Number(invoice.balance || 0)}, ${Number(invoice.paymentPercent || 0)}, ${sqlValue(invoice.depositDate || "")}, ${sqlValue(invoice.receivedDate || "")}, ${sqlValue(JSON.stringify(invoice.history || []))}, ${sqlValue(normalizeFinancialPdfTemplate(invoice.pdfTemplate))}, ${sqlValue(invoice.createdAt)}, ${sqlValue(invoice.updatedAt)}, ${sqlValue(JSON.stringify(invoice.globalDiscount || {}))});
  `);
}

function insertPurchaseOrder(order) {
  sqliteExec(`
    INSERT OR REPLACE INTO purchase_orders (id, poNumber, quoteId, invoiceId, client, contactEmail, siteAddress, subject, clientOrderNumber, orderDate, dueDate, amount, status, attachmentName, attachmentUrl, comments, notes, history, createdAt, updatedAt)
    VALUES (${sqlValue(order.id)}, ${sqlValue(order.poNumber)}, ${sqlValue(order.quoteId || "")}, ${sqlValue(order.invoiceId || "")}, ${sqlValue(order.client)}, ${sqlValue(order.contactEmail || "")}, ${sqlValue(order.siteAddress || "")}, ${sqlValue(order.subject || "")}, ${sqlValue(order.clientOrderNumber)}, ${sqlValue(order.orderDate || "")}, ${sqlValue(order.dueDate || "")}, ${Number(order.amount || 0)}, ${sqlValue(order.status || "Recu")}, ${sqlValue(order.attachmentName || "")}, ${sqlValue(order.attachmentUrl || "")}, ${sqlValue(order.comments || "")}, ${sqlValue(order.notes || "")}, ${sqlValue(JSON.stringify(order.history || []))}, ${sqlValue(order.createdAt)}, ${sqlValue(order.updatedAt)});
  `);
}

function insertDossierEvent(event) {
  sqliteExec(`
    INSERT INTO dossier_events (id, dossierType, dossierId, eventAt, userId, userEmail, action, detail, createdAt)
    VALUES (${sqlValue(event.id || crypto.randomUUID())}, ${sqlValue(event.dossierType)}, ${sqlValue(event.dossierId)}, ${sqlValue(event.eventAt || new Date().toISOString())}, ${sqlValue(event.userId || "")}, ${sqlValue(event.userEmail || "")}, ${sqlValue(event.action)}, ${sqlValue(event.detail || "")}, ${sqlValue(event.createdAt || new Date().toISOString())});
  `);
}

function insertSupplier(supplier) {
  sqliteExec(`
    INSERT INTO suppliers (id, supplierCode, name, contactName, phone, email, address, category, active, createdAt, updatedAt)
    VALUES (${sqlValue(supplier.id)}, ${sqlValue(supplier.supplierCode)}, ${sqlValue(supplier.name)}, ${sqlValue(supplier.contactName || "")}, ${sqlValue(supplier.phone || "")}, ${sqlValue(supplier.email || "")}, ${sqlValue(supplier.address || "")}, ${sqlValue(supplier.category || "")}, ${Number(supplier.active !== false)}, ${sqlValue(supplier.createdAt)}, ${sqlValue(supplier.updatedAt)})
    ON CONFLICT(id) DO UPDATE SET name=excluded.name, contactName=excluded.contactName,
    phone=excluded.phone, email=excluded.email, address=excluded.address, category=excluded.category,
    active=excluded.active, updatedAt=excluded.updatedAt;
  `);
}

function insertExpense(expense) {
  const fields = ['id','expenseNumber','supplierId','supplierName','expenseDate','category','description','status','paymentStatus','taxRate','subtotal','tax','total','paidAmount','balance','notes','createdAt','updatedAt','paymentMethod','dueDate','reference','clientId','siteId','attachments','history'];
  const values = fields.map(key => sqlValue(['attachments','history'].includes(key) ? JSON.stringify(expense[key] || []) : expense[key] ?? ''));
  sqliteExec(`INSERT INTO expenses (${fields.join(',')}) VALUES (${values.join(',')})
    ON CONFLICT(id) DO UPDATE SET ${fields.filter(key => !['id','expenseNumber','createdAt'].includes(key)).map(key => `${key}=excluded.${key}`).join(',')};`);
}

function insertEnvironmentalAspect(item) {
  sqliteExec(`
    INSERT OR REPLACE INTO environmental_aspects (id, sourceReportId, clientName, siteAddress, activity, aspect, impact, source, situation, severity, frequency, controlLevel, score, riskLevel, existingControls, additionalActions, responsible, dueDate, status, revisionDate, version, hseValidated, directorValidated, history, createdAt, updatedAt)
    VALUES (${sqlValue(item.id)}, ${sqlValue(item.sourceReportId || "")}, ${sqlValue(item.clientName || "")}, ${sqlValue(item.siteAddress || "")}, ${sqlValue(item.activity)}, ${sqlValue(item.aspect)}, ${sqlValue(item.impact)}, ${sqlValue(item.source || "")}, ${sqlValue(item.situation || "normale")}, ${Number(item.severity || 1)}, ${Number(item.frequency || 1)}, ${Number(item.controlLevel || 1)}, ${Number(item.score || 1)}, ${sqlValue(item.riskLevel || "Faible")}, ${sqlValue(item.existingControls || "")}, ${sqlValue(item.additionalActions || "")}, ${sqlValue(item.responsible || "")}, ${sqlValue(item.dueDate || "")}, ${sqlValue(item.status || "Ouverte")}, ${sqlValue(item.revisionDate || "")}, ${Number(item.version || 1)}, ${Number(Boolean(item.hseValidated))}, ${Number(Boolean(item.directorValidated))}, ${sqlValue(JSON.stringify(item.history || []))}, ${sqlValue(item.createdAt)}, ${sqlValue(item.updatedAt)});
  `);
}

function insertPlanningItem(item) {
  sqliteExec(`
    INSERT OR REPLACE INTO planning_items (id, type, title, clientId, siteId, clientName, siteAddress, responsible, plannedDate, recurrence, priority, status, notes, sourceReportId, createdAt, updatedAt)
    VALUES (${sqlValue(item.id)}, ${sqlValue(item.type)}, ${sqlValue(item.title)}, ${sqlValue(item.clientId || "")}, ${sqlValue(item.siteId || "")}, ${sqlValue(item.clientName || "")}, ${sqlValue(item.siteAddress || "")}, ${sqlValue(item.responsible || "")}, ${sqlValue(item.plannedDate)}, ${sqlValue(item.recurrence || "none")}, ${sqlValue(item.priority || "moyenne")}, ${sqlValue(item.status || "planifie")}, ${sqlValue(item.notes || "")}, ${sqlValue(item.sourceReportId || "")}, ${sqlValue(item.createdAt)}, ${sqlValue(item.updatedAt)});
  `);
}

function insertWorkflowTask(task) {
  sqliteExec(`
    INSERT OR REPLACE INTO workflow_tasks (id, taskNumber, sourceType, sourceId, title, detail, assignedRole, assignedUserId, status, priority, dueDate, actionView, createdByRule, createdAt, updatedAt)
    VALUES (${sqlValue(task.id)}, ${sqlValue(task.taskNumber)}, ${sqlValue(task.sourceType || "")}, ${sqlValue(task.sourceId || "")}, ${sqlValue(task.title)}, ${sqlValue(task.detail || "")}, ${sqlValue(task.assignedRole || "")}, ${sqlValue(task.assignedUserId || "")}, ${sqlValue(task.status || "ouverte")}, ${sqlValue(task.priority || "moyenne")}, ${sqlValue(task.dueDate || "")}, ${sqlValue(task.actionView || "actions")}, ${sqlValue(task.createdByRule || "")}, ${sqlValue(task.createdAt)}, ${sqlValue(task.updatedAt)});
  `);
}

function normalizeQuote(quote) {
  const revision = sqliteGet(`SELECT rootId, sourceId, revision FROM quote_revisions WHERE quoteId = ${sqlValue(quote.id)};`);
  return {
    ...quote,
    revision: revision || null,
    globalDiscount: parseJsonField(quote.globalDiscount, {}),
    variantConditions: parseJsonField(quote.variantConditions, []),
    status: normalizeQuoteStatus(quote.status),
    quoteDate: quote.quoteDate || (quote.createdAt || "").slice(0, 10),
    clientReference: quote.clientReference || "",
    preparedByName: quote.preparedByName || "",
    preparedByFunction: quote.preparedByFunction || "",
    approvedByName: quote.approvedByName || "",
    approvedByFunction: quote.approvedByFunction || "",
    executionDelay: quote.executionDelay || "",
    pdfTemplate: normalizeFinancialPdfTemplate(quote.pdfTemplate),
    archived: Boolean(Number(quote.archived || 0)),
    lines: JSON.parse(quote.lines || "[]"),
    history: parseJsonField(quote.history, [])
  };
}

function normalizeInvoice(invoice) {
  return {
    ...invoice,
    globalDiscount: parseJsonField(invoice.globalDiscount, {}),
    purchaseOrderId: invoice.purchaseOrderId || "",
    clientReference: invoice.clientReference || "",
    preparedByName: invoice.preparedByName || "",
    preparedByFunction: invoice.preparedByFunction || "",
    approvedByName: invoice.approvedByName || "",
    approvedByFunction: invoice.approvedByFunction || "",
    pdfTemplate: normalizeFinancialPdfTemplate(invoice.pdfTemplate),
    lines: JSON.parse(invoice.lines || "[]"),
    history: JSON.parse(invoice.history || "[]")
  };
}

function normalizePurchaseOrder(order) {
  return {
    ...order,
    quoteId: order.quoteId || "",
    invoiceId: order.invoiceId || "",
    dueDate: order.dueDate || "",
    comments: order.comments || "",
    amount: Number(order.amount || 0),
    status: normalizePurchaseOrderStatus(order.status),
    history: parseJsonField(order.history, [])
  };
}

function linkPurchaseOrderToInvoice(invoice, user) {
  if (!invoice?.purchaseOrderId) return;
  const row = sqliteGet(`SELECT * FROM purchase_orders WHERE id = ${sqlValue(invoice.purchaseOrderId)};`);
  if (!row) return;
  const order = normalizePurchaseOrder(row);
  if (order.invoiceId === invoice.id && order.status === "Facture") return;
  const now = new Date().toISOString();
  insertPurchaseOrder({
    ...order,
    invoiceId: invoice.id,
    status: "Facture",
    updatedAt: now,
    history: [
      ...(order.history || []),
      {
        at: now,
        by: user?.email || "",
        oldStatus: order.status,
        newStatus: "Facture",
        action: `Facture ${invoice.invoiceNumber} liee`
      }
    ].slice(-80)
  });
}

function normalizeSparePart(part, includePrices = true) {
  const normalized = {
    ...part,
    active: Boolean(Number(part.active ?? 1)),
    isLowStock: Number(part.stockQty || 0) <= Number(part.alertThreshold || 0)
  };
  if (!includePrices) {
    delete normalized.purchasePrice;
    delete normalized.salePrice;
  }
  return normalized;
}

function normalizeSupplier(supplier) {
  return { ...supplier, active: Boolean(supplier.active) };
}

function normalizeExpense(expense) {
  return { ...expense, attachments: parseJsonField(expense.attachments, []), history: parseJsonField(expense.history, []) };
}

function parseJsonField(value, fallback) {
  try {
    return JSON.parse(value || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
}

function normalizeClient(client) {
  return {
    ...client,
    active: Boolean(client.active),
    taxExempt: Boolean(Number(client.taxExempt || 0)),
    paymentDelayDays: Number(client.paymentDelayDays || 30),
    quoteValidityDays: Number(client.quoteValidityDays || 30),
    defaultDiscountRate: Number(client.defaultDiscountRate || 0),
    history: parseJsonField(client.history, [])
  };
}

function normalizeClientPricing(price) {
  return {
    ...price,
    customName: price.customName || "",
    customDescription: price.customDescription || "",
    customUnit: price.customUnit || "",
    price: Number(price.price || 0),
    discountRate: Number(price.discountRate || 0),
    validFrom: price.validFrom || "",
    validUntil: price.validUntil || "",
    contractRef: price.contractRef || "",
    paymentTerms: price.paymentTerms || "",
    active: Boolean(Number(price.active ?? 1))
  };
}

function normalizeCatalogItem(item) {
  return {
    ...item,
    reference: item.reference || "",
    category: item.category || "",
    price: Number(item.price || 0),
    cost: Number(item.cost || 0),
    taxRate: Number(item.taxRate ?? DEFAULT_TAX_RATE),
    active: Boolean(Number(item.active ?? 1))
  };
}

function buildCatalogItem(body, existing = null) {
  const now = new Date().toISOString();
  const name = String(body.name || existing?.name || "").trim();
  if (!name) throw new Error("Designation obligatoire");
  const itemKind = body.itemKind ?? existing?.itemKind ?? '';
  if (!['', 'product', 'service'].includes(itemKind)) throw new Error('Nature article invalide');
  if (existing && itemKind === 'service' && sqliteGet(`SELECT 1 FROM catalog_stock_links WHERE catalogItemId = ${sqlValue(existing.id)};`)) throw new Error('Cet article est lie au stock et ne peut pas devenir une prestation.');
  return {
    itemKind,
    id: existing?.id || crypto.randomUUID(),
    reference: String(body.reference || existing?.reference || "").trim().slice(0, 80),
    category: String(body.category || existing?.category || "Services").trim().slice(0, 120),
    name: name.slice(0, 180),
    description: String(body.description || existing?.description || "").trim().slice(0, 1000),
    unit: String(body.unit || existing?.unit || "unite").trim().slice(0, 40),
    price: Math.max(0, Number(body.price ?? existing?.price ?? 0)),
    cost: Math.max(0, Number(body.cost ?? existing?.cost ?? 0)),
    taxRate: Math.max(0, Number(body.taxRate ?? existing?.taxRate ?? DEFAULT_TAX_RATE)),
    active: body.active === false || body.active === "false" ? false : true,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function clientCommercialProfile(clientIdOrName) {
  const key = String(clientIdOrName || "").trim();
  if (!key) return null;
  const row = sqliteGet(`SELECT * FROM clients WHERE id = ${sqlValue(key)} OR lower(name) = lower(${sqlValue(key)}) LIMIT 1;`);
  return row ? normalizeClient(row) : null;
}

function applicableCatalogForClient(clientIdOrName) {
  const client = clientCommercialProfile(clientIdOrName);
  const rows = sqliteAll(`
    SELECT
      c.*,
      p.id AS clientPriceId,
      p.price AS clientPrice,
      p.discountRate AS clientDiscountRate,
      p.customName AS clientCustomName,
      p.customDescription AS clientCustomDescription,
      p.customUnit AS clientCustomUnit,
      p.notes AS clientPriceNotes,
      p.validFrom,
      p.validUntil,
      p.contractRef,
      p.paymentTerms AS clientPaymentTerms,
      p.active AS clientPriceActive
    FROM catalog_items c
    LEFT JOIN client_pricing p
      ON p.catalogItemId = c.id
      AND p.clientId = ${sqlValue(client?.id || "")}
      AND p.active = 1
    WHERE c.active = 1
    ORDER BY c.name;
  `);
  const defaultDiscount = Number(client?.defaultDiscountRate || 0);
  const today = new Date().toISOString().slice(0, 10);
  return rows.map((row) => {
    const activeByDate = (!row.validFrom || row.validFrom <= today) && (!row.validUntil || row.validUntil >= today);
    const hasClientPrice = row.clientPriceId && Number(row.clientPriceActive ?? 1) && activeByDate;
    const basePrice = Number(hasClientPrice ? row.clientPrice : row.price || 0);
    const discountRate = Number(hasClientPrice ? row.clientDiscountRate || 0 : defaultDiscount);
    return {
      id: row.id,
      reference: row.reference || "",
      category: row.category || "",
      name: row.clientCustomName || row.name,
      description: row.clientCustomDescription || row.description || row.clientCustomName || row.name || "",
      unit: row.clientCustomUnit || row.unit || "unite",
      standardName: row.name,
      standardDescription: row.description || "",
      standardUnit: row.unit || "unite",
      clientCustomName: row.clientCustomName || "",
      clientCustomDescription: row.clientCustomDescription || "",
      clientCustomUnit: row.clientCustomUnit || "",
      price: Math.max(0, basePrice * (1 - discountRate / 100)),
      standardPrice: Number(row.price || 0),
      clientPrice: hasClientPrice ? Number(row.clientPrice || 0) : null,
      discountRate,
      cost: Number(row.cost || 0),
      taxRate: Number(row.taxRate ?? DEFAULT_TAX_RATE),
      active: Boolean(Number(row.active ?? 1)),
      clientPriceNotes: row.clientPriceNotes || "",
      validFrom: row.validFrom || "",
      validUntil: row.validUntil || "",
      contractRef: row.contractRef || "",
      paymentTerms: row.clientPaymentTerms || client?.paymentTerms || "",
      hasClientPricing: Boolean(row.clientPriceId),
      pricingSource: hasClientPrice ? "client" : defaultDiscount ? "remise_client" : "standard"
    };
  });
}

function normalizeClientSite(site) {
  return {
    ...site,
    zones: cleanSiteZones(parseJsonField(site.zones, [])),
    active: Boolean(site.active),
    passageOrder: site.passageOrder === null || site.passageOrder === undefined || site.passageOrder === "" ? null : Number(site.passageOrder)
  };
}

function normalizeEquipmentFamily(value) {
  const family = String(value || "").trim();
  return /^extincteurs?$/i.test(family) ? "Extincteurs" : family;
}

function normalizeEquipmentAsset(asset) {
  return {
    ...asset,
    equipmentFamily: normalizeEquipmentFamily(asset.equipmentFamily || asset.equipmentType),
    // Linked site is authoritative for live equipment; reports keep their snapshots.
    siteAddress: asset.linkedSiteName || asset.siteAddress,
    active: Boolean(asset.active),
    history: parseJsonField(asset.history, []),
    photos: parseJsonField(asset.photos, []),
    technicalData: parseJsonField(asset.technicalData, {}),
    passageOrder: asset.passageOrder === null || asset.passageOrder === undefined || asset.passageOrder === "" ? null : Number(asset.passageOrder),
    frequencyMonths: Number(asset.frequencyMonths || 12)
  };
}

function stripEquipmentAssetForList(asset) {
  const normalized = normalizeEquipmentAsset(asset);
  const photos = Array.isArray(normalized.photos) ? normalized.photos : [];
  const history = Array.isArray(normalized.history) ? normalized.history : [];
  const storedPhotoCount = Number(normalized.storedPhotoCount || 0);
  const storedHistoryCount = Number(normalized.storedHistoryCount || 0);
  return {
    ...normalized,
    photos: [],
    photoBefore: normalized.photoBefore ? "stored" : "",
    photoAfter: normalized.photoAfter ? "stored" : "",
    history: [],
    photoCount: storedPhotoCount || photos.length + (normalized.photoBefore ? 1 : 0) + (normalized.photoAfter ? 1 : 0),
    historyCount: storedHistoryCount || history.length
  };
}

function normalizeWorkshopItem(item) {
  return {
    ...item,
    equipmentAssetId: item.equipmentAssetId || "",
    brand: item.brand || "",
    capacity: item.capacity || "",
    apparentState: item.apparentState || "",
    beforePhotos: JSON.parse(item.beforePhotos || "[]"),
    afterPhotos: JSON.parse(item.afterPhotos || "[]"),
    attachments: JSON.parse(item.attachments || "[]"),
    partsUsedItems: JSON.parse(item.partsUsedItems || "[]"),
    quoteRequired: Boolean(item.quoteRequired),
    invoiceRequired: Boolean(item.invoiceRequired),
    opportunityCreated: Boolean(item.opportunityCreated),
    history: JSON.parse(item.history || "[]")
  };
}

function stripWorkshopFor(user, item) {
  if (!isTechnician(user)) return item;
  const { quoteRequired, invoiceRequired, opportunityCreated, ...safeItem } = item;
  return safeItem;
}

function stripWorkshopOrderFor(user, order) {
  if (!isTechnician(user)) return order;
  return {
    ...order,
    items: (order.items || []).filter((item) => !item.assignedUserId || item.assignedUserId === user.id)
  };
}

function workshopOrderStatusFromCounts(counts = {}) {
  const activeStatuses = ["reception", "diagnostic", "attente_pieces", "recharge", "reparation", "essai", "controle_qualite", "pret_livraison"];
  if (counts.restitue && !activeStatuses.some((status) => counts[status])) return "restitue";
  if (counts.hors_service && !activeStatuses.some((status) => counts[status])) return "hors_service";
  if (counts.pret_livraison) return "pret_livraison";
  if (counts.controle_qualite) return "controle_qualite";
  if (counts.essai) return "essai";
  if (counts.recharge || counts.reparation) return "recharge";
  if (counts.attente_pieces) return "attente_pieces";
  if (counts.diagnostic) return "diagnostic";
  return "reception";
}

function workshopOrderLateCount(items = []) {
  const now = Date.now();
  return items.filter((item) => {
    if (["pret_livraison", "restitue", "hors_service"].includes(item.status)) return false;
    const created = new Date(item.createdAt || item.receivedAt || 0).getTime();
    return Number.isFinite(created) && now - created > 48 * 60 * 60 * 1000;
  }).length;
}

function getWorkshopOrdersFor(user) {
  const orderRows = sqliteAll(`
    SELECT o.*, u.name AS assignedName
    FROM workshop_orders o
    LEFT JOIN users u ON u.id = o.assignedUserId
    WHERE o.archived = 0
    ORDER BY o.updatedAt DESC;
  `);
  const itemRows = sqliteAll(`
    SELECT i.*, u.name AS assignedName
    FROM workshop_order_items i
    LEFT JOIN users u ON u.id = i.assignedUserId
    ORDER BY i.createdAt ASC;
  `).map(normalizeWorkshopOrderItem);
  return orderRows.map((row) => {
    const items = itemRows.filter((item) => item.orderId === row.id);
    const visibleItems = isTechnician(user) ? items.filter((item) => item.assignedUserId === user.id) : items;
    if (isTechnician(user) && !visibleItems.length) return null;
    const statusCounts = visibleItems.reduce((acc, item) => {
      acc[item.status] = (acc[item.status] || 0) + 1;
      return acc;
    }, {});
    const order = normalizeWorkshopOrder({
      ...row,
      items: visibleItems,
      receivedCount: visibleItems.length,
      readyCount: visibleItems.filter((item) => item.status === "pret_livraison").length,
      lateCount: workshopOrderLateCount(visibleItems),
      statusCounts,
      status: workshopOrderStatusFromCounts(statusCounts)
    });
    return stripWorkshopOrderFor(user, order);
  }).filter(Boolean);
}

function normalizeEnvironmentalAspect(item) {
  return {
    ...item,
    severity: Number(item.severity || 1),
    frequency: Number(item.frequency || 1),
    controlLevel: Number(item.controlLevel || 1),
    score: Number(item.score || 1),
    version: Number(item.version || 1),
    hseValidated: Boolean(item.hseValidated),
    directorValidated: Boolean(item.directorValidated),
    history: JSON.parse(item.history || "[]")
  };
}

function normalizePlanningItem(item) {
  return { ...item };
}

function normalizeWorkflowTask(item) {
  return { ...item };
}

function reportListSqlColumns(alias = "r") {
  return `
    ${alias}.id,
    ${alias}.technicianId,
    ${alias}.clientName,
    ${alias}.clientEmail,
    ${alias}.siteAddress,
    ${alias}.visitDate,
    ${alias}.reportNumber,
    ${alias}.arrivalTime,
    ${alias}.departureTime,
    ${alias}.interventionStatus,
    ${alias}.gpsLatitude,
    ${alias}.gpsLongitude,
    ${alias}.sourcePlanningId,
    ${alias}.reportType,
    ${alias}.status,
    ${alias}.summary,
    ${alias}.anomalies,
    ${alias}.recommendations,
    CASE WHEN json_valid(${alias}.typeDetails) THEN json_object(
      'consolidated', json_extract(${alias}.typeDetails, '$.consolidated'),
      '_globalValidation', json_extract(${alias}.typeDetails, '$._globalValidation'),
      '_mainReportId', json_extract(${alias}.typeDetails, '$._mainReportId'),
      '_sourceReportIds', json_extract(${alias}.typeDetails, '$._sourceReportIds'),
      '_allSites', json_extract(${alias}.typeDetails, '$._allSites'),
      '_mergedReportIds', json_extract(${alias}.typeDetails, '$._mergedReportIds'),
      'periode', json_extract(${alias}.typeDetails, '$.periode'),
      'technicians', json_extract(${alias}.typeDetails, '$.technicians'),
      '_revisionOf', json_extract(${alias}.typeDetails, '$._revisionOf'),
      '_revisionOfNumber', json_extract(${alias}.typeDetails, '$._revisionOfNumber'),
      '_revisionNumber', json_extract(${alias}.typeDetails, '$._revisionNumber'),
      'sourceReportCount', json_extract(${alias}.typeDetails, '$.sourceReportCount')
    ) ELSE '{}' END AS typeDetails,
    '{}' AS sectionFiles,
    '[]' AS anomalyItems,
    '[]' AS equipmentItems,
    '[]' AS photos,
    CASE WHEN length(COALESCE(${alias}.signature, '')) > 0 THEN 'stored' ELSE '' END AS signature,
    CASE
      WHEN length(COALESCE(${alias}.equipmentItems, '[]')) <= 2 THEN 0
      WHEN json_valid(${alias}.equipmentItems) THEN json_array_length(${alias}.equipmentItems)
      ELSE CAST((length(${alias}.equipmentItems) - length(replace(${alias}.equipmentItems, '"id"', ''))) / 4 AS INTEGER)
    END AS equipmentCount,
    CASE
      WHEN length(COALESCE(${alias}.anomalyItems, '[]')) <= 2 THEN 0
      WHEN json_valid(${alias}.anomalyItems) THEN json_array_length(${alias}.anomalyItems)
      ELSE CAST((length(${alias}.anomalyItems) - length(replace(${alias}.anomalyItems, '"id"', ''))) / 4 AS INTEGER)
    END AS anomalyCount,
    CASE
      WHEN length(COALESCE(${alias}.photos, '[]')) <= 2 THEN 0
      WHEN json_valid(${alias}.photos) THEN json_array_length(${alias}.photos)
      ELSE CAST((length(${alias}.photos) - length(replace(${alias}.photos, '"src"', ''))) / 5 AS INTEGER)
    END AS photoCount,
    0 AS fullDetail,
    ${alias}.createdAt
  `;
}

function equipmentListSqlColumns(alias = "a") {
  return `
    ${alias}.id,
    ${alias}.assetCode,
    ${alias}.clientName,
    ${alias}.siteAddress,
    ${alias}.equipmentType,
    ${alias}.brand,
    ${alias}.capacity,
    ${alias}.serialNumber,
    '[]' AS history,
    ${alias}.active,
    ${alias}.createdAt,
    ${alias}.updatedAt,
    ${alias}.clientId,
    ${alias}.siteId,
    ${alias}.qrCode,
    ${alias}.qrUrl,
    ${alias}.equipmentFamily,
    ${alias}.zone,
    ${alias}.location,
    ${alias}.category,
    ${alias}.owner,
    ${alias}.frequencyMonths,
    ${alias}.lastMaintenance,
    ${alias}.nextMaintenance,
    ${alias}.state,
    ${alias}.deploymentStatus,
    ${alias}.contract,
    ${alias}.lot,
    ${alias}.latitude,
    ${alias}.longitude,
    ${alias}.tour,
    ${alias}.passageOrder,
    ${alias}.gpsStatus,
    ${alias}.observations,
    ${alias}.sourceSiteNumber,
    ${alias}.importId,
    '[]' AS photos,
    CASE WHEN length(COALESCE(${alias}.photoBefore, '')) > 0 THEN 'stored' ELSE '' END AS photoBefore,
    CASE WHEN length(COALESCE(${alias}.photoAfter, '')) > 0 THEN 'stored' ELSE '' END AS photoAfter,
    json_object('sectorCode', json_extract(${alias}.technicalData, '$.sectorCode'),
      'clientNumber', json_extract(${alias}.technicalData, '$.clientNumber'),
      'identificationPrefix', json_extract(${alias}.technicalData, '$.identificationPrefix'),
      'previousCodes', json(COALESCE(json_extract(${alias}.technicalData, '$.previousCodes'), '[]'))) AS technicalData,
    CASE
      WHEN length(COALESCE(${alias}.photos, '[]')) <= 2 THEN 0
      ELSE 1
    END
      + CASE WHEN length(COALESCE(${alias}.photoBefore, '')) > 0 THEN 1 ELSE 0 END
      + CASE WHEN length(COALESCE(${alias}.photoAfter, '')) > 0 THEN 1 ELSE 0 END AS storedPhotoCount,
    CASE
      WHEN length(COALESCE(${alias}.history, '[]')) <= 2 THEN 0
      ELSE 1
    END AS storedHistoryCount
  `;
}

function normalizeReport(report) {
  const typeDetails = JSON.parse(report.typeDetails || "{}");
  const sectionFiles = JSON.parse(report.sectionFiles || "{}");
  const anomalyItems = JSON.parse(report.anomalyItems || "[]");
  const equipmentItems = JSON.parse(report.equipmentItems || "[]");
  const photos = JSON.parse(report.photos || "[]");
  return {
    ...report,
    reportNumber: report.reportNumber || "",
    arrivalTime: report.arrivalTime || "",
    departureTime: report.departureTime || "",
    interventionStatus: report.interventionStatus || "terminee",
    gpsLatitude: report.gpsLatitude || "",
    gpsLongitude: report.gpsLongitude || "",
    sourcePlanningId: report.sourcePlanningId || "",
    reportType: report.reportType || "audit",
    reportTypeLabel: reportTypes[report.reportType] || reportTypes.audit,
    typeDetails,
    sectionFiles,
    anomalyItems,
    equipmentItems,
    photos,
    equipmentCount: Number(report.equipmentCount ?? equipmentItems.length),
    anomalyCount: Number(report.anomalyCount ?? anomalyItems.length),
    photoCount: Number(report.photoCount ?? photos.length),
    fullDetail: Boolean(report.fullDetail ?? true)
  };
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(password, salt, 120000, 32, "sha256").toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash || !/^[a-f0-9]{64}$/i.test(hash)) return false;
  const candidate = hashPassword(password, salt).split(":")[1];
  if (candidate.length !== hash.length) return false;
  return crypto.timingSafeEqual(Buffer.from(candidate, "hex"), Buffer.from(hash, "hex"));
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(buffer) {
  let bits = "";
  for (const byte of buffer) bits += byte.toString(2).padStart(8, "0");
  return bits.match(/.{1,5}/g)?.map((chunk) => BASE32_ALPHABET[parseInt(chunk.padEnd(5, "0"), 2)]).join("") || "";
}

function base32Decode(value) {
  const clean = String(value || "").toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index < 0) continue;
    bits += index.toString(2).padStart(5, "0");
  }
  const bytes = bits.match(/.{8}/g)?.map((chunk) => parseInt(chunk, 2)) || [];
  return Buffer.from(bytes);
}

function generateTotpSecret() {
  return base32Encode(crypto.randomBytes(20));
}

function totpCode(secret, timeStep = Math.floor(Date.now() / 1000 / TOTP_STEP_SECONDS)) {
  const key = base32Decode(secret);
  if (!key.length) return "";
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(timeStep));
  const hmac = crypto.createHmac("sha1", key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary = ((hmac[offset] & 0x7f) << 24)
    | ((hmac[offset + 1] & 0xff) << 16)
    | ((hmac[offset + 2] & 0xff) << 8)
    | (hmac[offset + 3] & 0xff);
  return String(binary % (10 ** TOTP_DIGITS)).padStart(TOTP_DIGITS, "0");
}

function verifyTotp(secret, code) {
  const cleanCode = String(code || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleanCode)) return false;
  const step = Math.floor(Date.now() / 1000 / TOTP_STEP_SECONDS);
  return [-1, 0, 1].some((offset) => {
    const expected = totpCode(secret, step + offset);
    return expected.length === cleanCode.length
      && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(cleanCode));
  });
}

function send(res, status, body, headers = {}) {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": typeof body === "string" ? "text/plain; charset=utf-8" : "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers
  });
  res.end(payload);
}

// Les photos d'employés (base64, jusqu'à ~600 Ko chacune) ne sont plus envoyées
// dans les listes : on renvoie une adresse, la photo est servie à la demande.
const USER_PHOTO_URL = /^\/api\/users\/([^/?#]+)\/photo(?:\?.*)?$/;

function userPhotoUrl(row) {
  if (!row?.employeePhoto) return "";
  return `/api/users/${encodeURIComponent(row.id)}/photo?v=${encodeURIComponent(row.updatedAt || "")}`;
}

function withUserPhotoUrl(row) {
  return { ...row, employeePhoto: userPhotoUrl(row) };
}

// Une adresse de photo renvoyée par le serveur revient telle quelle quand le
// formulaire n'a pas changé la photo : on la remplace par la photo stockée.
function resolveUserPhotoInput(value) {
  const text = String(value || "").trim();
  const match = text.match(USER_PHOTO_URL);
  if (!match) return text;
  return sqliteGet(`SELECT employeePhoto FROM users WHERE id = ${sqlValue(decodeURIComponent(match[1]))};`)?.employeePhoto || "";
}

function sendUserPhoto(res, dataUrl) {
  const match = String(dataUrl || "").match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/);
  if (!match) {
    send(res, 404, { error: "Photo introuvable" });
    return;
  }
  const buffer = Buffer.from(match[2], "base64");
  res.writeHead(200, {
    "Content-Type": match[1] === "image/jpg" ? "image/jpeg" : match[1],
    "Content-Length": buffer.length,
    "Cache-Control": "private, max-age=86400"
  });
  res.end(buffer);
}

function sendHtml(res, status, html) {
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin"
  });
  res.end(html);
}

function sendPdf(res, pdf, filename, download = false) {
  res.writeHead(200, {
    "Content-Type": "application/pdf",
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename.replace(/[^a-zA-Z0-9_.-]/g, "_")}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin"
  });
  res.end(pdf);
}

function sendBinary(res, buffer, contentType) {
  res.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin"
  });
  res.end(buffer);
}

function securityHeaders(req) {
  const isSecure = req.socket.encrypted || req.headers["x-forwarded-proto"] === "https";
  return {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "X-Frame-Options": "SAMEORIGIN",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": "camera=(self), geolocation=(self), microphone=()",
    "Content-Security-Policy": [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'"
    ].join("; "),
    ...(isSecure ? { "Strict-Transport-Security": "max-age=15552000" } : {})
  };
}

function applySecurityHeaders(req, res) {
  const writeHead = res.writeHead.bind(res);
  res.writeHead = (statusCode, reasonPhrase, headers) => {
    let statusMessage = reasonPhrase;
    let outgoingHeaders = headers;
    if (typeof reasonPhrase === "object" && reasonPhrase !== null) {
      outgoingHeaders = reasonPhrase;
      statusMessage = undefined;
    }
    const merged = { ...securityHeaders(req), ...(outgoingHeaders || {}) };
    return statusMessage === undefined
      ? writeHead(statusCode, merged)
      : writeHead(statusCode, statusMessage, merged);
  };
}

function clientIp(req) {
  return String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "")
    .split(",")[0]
    .trim()
    .slice(0, 80);
}

function requestOriginAllowed(req) {
  if (!["POST", "PATCH", "PUT", "DELETE"].includes(req.method)) return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    return originUrl.host === req.headers.host;
  } catch {
    return false;
  }
}

// Un bon d'exécution issu d'un devis peut être une simple fourniture ou recharge,
// sans rapport d'intervention : il se clôture alors quand la facture du devis est payée.
function quoteIdFromPlanning(planning) {
  const source = String(planning?.sourceReportId || "").trim();
  return source.startsWith("quote:") ? source.slice("quote:".length) : "";
}

function quoteHasPaidInvoice(quoteId) {
  if (!quoteId) return false;
  return Boolean(sqliteGet(`SELECT id FROM invoices WHERE quoteId = ${sqlValue(quoteId)} AND status = 'Payee' LIMIT 1;`));
}

function planningCanBeCompleted(planningId, planning = null) {
  return planningHasLinkedReport(planningId, planning) || quoteHasPaidInvoice(quoteIdFromPlanning(planning));
}

function appendPlanningNote(notes, line) {
  const current = String(notes || "").trim();
  return current.includes(line) ? current : [current, line].filter(Boolean).join("\n");
}

// Clôture les bons ouverts d'un devis dont la facture est payée (appelé au paiement
// et au démarrage pour rattraper l'historique). Sans effet sur les bons déjà clos.
function closePlanningForPaidQuotes(quoteIds = null, user = null) {
  const filter = quoteIds ? `AND i.quoteId IN (${sqlIn(quoteIds)})` : "";
  const rows = sqliteAll(`
    SELECT p.*, i.invoiceNumber
    FROM planning_items p
    JOIN invoices i ON p.sourceReportId = 'quote:' || i.quoteId
    WHERE i.status = 'Payee' AND COALESCE(i.quoteId, '') <> ''
      AND p.status NOT IN ('realise', 'annule') ${filter};
  `);
  const now = new Date().toISOString();
  const done = new Set();
  rows.forEach((row) => {
    if (done.has(row.id)) return;
    done.add(row.id);
    const item = normalizePlanningItem(row);
    delete item.invoiceNumber;
    insertPlanningItem({
      ...item,
      status: "realise",
      notes: appendPlanningNote(item.notes, `Cloture automatique : facture ${row.invoiceNumber} payee.`),
      updatedAt: now
    });
    addDossierEvent("planning", item.id, user || { id: "system", name: "Systeme SCR" }, "Intervention cloturee", `${item.title} : facture ${row.invoiceNumber} payee`);
    closeWorkflowTasksForSource("planning", item.id, "planning_intervention_due");
  });
  return done.size;
}

function planningHasLinkedReport(planningId, planning = null) {
  const id = String(planningId || "").trim();
  if (!id) return false;
  const sourceReportId = String(planning?.sourceReportId || "").trim();
  if (sourceReportId && !sourceReportId.startsWith("quote:")) return true;
  return Boolean(sqliteGet(`SELECT id FROM reports WHERE sourcePlanningId = ${sqlValue(id)} LIMIT 1;`));
}

function safeChildPath(parent, child) {
  const normalizedParent = path.resolve(parent);
  const normalizedChild = path.resolve(child);
  const relative = path.relative(normalizedParent, normalizedChild);
  return Boolean(relative) && !relative.startsWith("..") && !path.isAbsolute(relative);
}

function recordSecurityEvent(req, eventType, { user, email = "", success = false, detail = "" } = {}) {
  try {
    sqliteExec(`
      INSERT INTO security_events (id, eventType, userId, email, ipAddress, method, path, success, detail, createdAt)
      VALUES (${sqlValue(crypto.randomUUID())}, ${sqlValue(eventType)}, ${sqlValue(user?.id || "")}, ${sqlValue(email || user?.email || "")}, ${sqlValue(clientIp(req))}, ${sqlValue(req.method || "")}, ${sqlValue(String(req.url || "").slice(0, 300))}, ${Number(Boolean(success))}, ${sqlValue(String(detail || "").slice(0, 1000))}, ${sqlValue(new Date().toISOString())});
    `);
  } catch (error) {
    console.error("Security audit log failed:", error.message);
  }
}

function loginRateKey(req, email) {
  return `${clientIp(req)}:${String(email || "").toLowerCase().slice(0, 160)}`;
}

function loginRateState(req, email) {
  const key = loginRateKey(req, email);
  const now = Date.now();
  const current = loginAttempts.get(key);
  if (!current || current.resetAt <= now) {
    const fresh = { count: 0, resetAt: now + LOGIN_RATE_WINDOW_MS };
    loginAttempts.set(key, fresh);
    return { key, state: fresh };
  }
  return { key, state: current };
}

function loginBlocked(req, email) {
  const { state } = loginRateState(req, email);
  return state.count >= LOGIN_RATE_MAX_ATTEMPTS;
}

function noteFailedLogin(req, email) {
  const { state } = loginRateState(req, email);
  state.count += 1;
}

function clearLoginAttempts(req, email) {
  loginAttempts.delete(loginRateKey(req, email));
}

function requestBaseUrl(req) {
  if (process.env.PUBLIC_APP_URL) return process.env.PUBLIC_APP_URL.replace(/\/+$/, "");
  const proto = req.headers["x-forwarded-proto"] || (req.socket.encrypted ? "https" : "http");
  const host = req.headers.host || `127.0.0.1:${PORT}`;
  return `${proto}://${host}`;
}

function absoluteQrUrl(asset, req) {
  const base = requestBaseUrl(req);
  const value = String(asset.qrUrl || `/scr-code/#equipment/${asset.assetCode}`).trim();
  if (value.includes("/scr-code/#equipment/")) {
    const code = normalizeAssetCode(value.split("/scr-code/#equipment/").pop());
    if (code) return `${base}/terrain/?code=${encodeURIComponent(code)}`;
  }
  if (/^https?:\/\//i.test(value)) return value;
  return `${base}${value.startsWith("/") ? "" : "/"}${value}`;
}

function selectAssetsForQrLabels(url) {
  const mode = String(url.searchParams.get("mode") || "moov-test");
  const family = String(url.searchParams.get("family") || "").trim().toLowerCase();
  const familySql = family
    ? ` AND (lower(a.equipmentFamily) LIKE ${sqlValue(`%${family}%`)} OR lower(a.equipmentType) LIKE ${sqlValue(`%${family}%`)})`
    : "";
  if (mode === "moov-test") {
    return sqliteAll(`
      SELECT a.*, c.name AS linkedClientName, s.name AS linkedSiteName, s.siteCode AS linkedSiteCode
      FROM equipment_assets a
      LEFT JOIN clients c ON c.id = a.clientId
      LEFT JOIN client_sites s ON s.id = a.siteId
      WHERE a.active = 1
        AND lower(a.clientName) LIKE '%moov%'
        ${familySql}
      ORDER BY a.assetCode ASC
      LIMIT 10;
    `).map(normalizeEquipmentAsset);
  }
  if (mode === "codes") {
    const codes = String(url.searchParams.get("codes") || "")
      .split(/[,\n;]/)
      .map(normalizeAssetCode)
      .filter(Boolean)
      .slice(0, 500);
    if (!codes.length) throw new Error("Aucun code equipement selectionne");
    return sqliteAll(`
      SELECT a.*, c.name AS linkedClientName, s.name AS linkedSiteName, s.siteCode AS linkedSiteCode
      FROM equipment_assets a
      LEFT JOIN clients c ON c.id = a.clientId
      LEFT JOIN client_sites s ON s.id = a.siteId
      WHERE a.active = 1 AND a.assetCode IN (${codes.map(sqlValue).join(",")})
      ORDER BY a.assetCode ASC;
    `).map(normalizeEquipmentAsset);
  }
  if (mode === "site") {
    const siteIds = [...new Set(url.searchParams.getAll("siteId").map((value) => value.trim()).filter(Boolean))];
    if (!siteIds.length) throw new Error("Site obligatoire");
    return sqliteAll(`
      SELECT a.*, c.name AS linkedClientName, s.name AS linkedSiteName, s.siteCode AS linkedSiteCode
      FROM equipment_assets a
      LEFT JOIN clients c ON c.id = a.clientId
      LEFT JOIN client_sites s ON s.id = a.siteId
      WHERE a.active = 1 AND a.siteId IN (${siteIds.map(sqlValue).join(",")})
      ${familySql}
      ORDER BY s.name ASC, a.zone ASC, a.assetCode ASC;
    `).map(normalizeEquipmentAsset);
  }
  if (mode === "client") {
    const clientId = String(url.searchParams.get("clientId") || "").trim();
    if (!clientId) throw new Error("Client obligatoire");
	    return sqliteAll(`
	      SELECT a.*, c.name AS linkedClientName, s.name AS linkedSiteName, s.siteCode AS linkedSiteCode
	      FROM equipment_assets a
	      LEFT JOIN clients c ON c.id = a.clientId
	      LEFT JOIN client_sites s ON s.id = a.siteId
	      WHERE a.active = 1 AND (a.clientId = ${sqlValue(clientId)} OR c.id = ${sqlValue(clientId)})
	      ${familySql}
	      ORDER BY s.name ASC, a.siteAddress ASC, a.assetCode ASC;
	    `).map(normalizeEquipmentAsset);
  }
  if (mode === "zone") {
    const clientId = String(url.searchParams.get("clientId") || "").trim();
    const zones = [...new Set(url.searchParams.getAll("zone").map((value) => value.trim().toLowerCase()).filter(Boolean))];
    if (!clientId) throw new Error("Client obligatoire");
    if (!zones.length) throw new Error("Zone ou secteur obligatoire");
    return sqliteAll(`
      SELECT a.*, c.name AS linkedClientName, s.name AS linkedSiteName, s.siteCode AS linkedSiteCode
      FROM equipment_assets a
      LEFT JOIN clients c ON c.id = a.clientId
      LEFT JOIN client_sites s ON s.id = a.siteId
      WHERE a.active = 1
        AND (a.clientId = ${sqlValue(clientId)} OR c.id = ${sqlValue(clientId)})
        AND lower(trim(a.zone)) IN (${zones.map(sqlValue).join(",")})
      ${familySql}
      ORDER BY s.name ASC, a.zone ASC, a.passageOrder ASC, a.assetCode ASC;
    `).map(normalizeEquipmentAsset);
  }
  if (mode === "tour") {
    const tour = String(url.searchParams.get("tour") || "").trim();
    if (!tour) throw new Error("Tournee obligatoire");
    return sqliteAll(`
      SELECT a.*, c.name AS linkedClientName, s.name AS linkedSiteName, s.siteCode AS linkedSiteCode
      FROM equipment_assets a
      LEFT JOIN clients c ON c.id = a.clientId
      LEFT JOIN client_sites s ON s.id = a.siteId
      WHERE a.active = 1 AND a.tour = ${sqlValue(tour)}
      ${familySql}
      ORDER BY a.passageOrder ASC, a.assetCode ASC;
    `).map(normalizeEquipmentAsset);
  }
  throw new Error("Mode d'impression QR inconnu");
}

function qrLabelTechnicalText(asset, showCapacity) {
  const type = asset.equipmentType || asset.equipmentFamily || "Equipement";
  return {
    equipmentType: showCapacity ? type : String(type).replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|kilogrammes?|litres?|l)\b/gi, "").replace(/\s+/g, " ").trim(),
    capacity: showCapacity ? (asset.capacity || "") : ""
  };
}

function renderQrLabelsPdf(assets, req) {
  if (!assets.length) throw new Error("Aucun equipement actif trouve pour cette selection");
  const showCapacity = new URL(req.url, "http://localhost").searchParams.get("showCapacity") === "1";
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "scr-qr-labels-"));
  const inputFile = path.join(tempDir, "assets.json");
  const outputFile = path.join(tempDir, "labels.pdf");
	  const payload = {
	    assets: assets.map((asset) => ({
	      assetCode: asset.assetCode,
	      clientName: asset.linkedClientName || asset.clientName,
	      siteAddress: asset.linkedSiteName || asset.siteAddress,
	      sectorName: asset.zone || asset.sector || asset.location || "",
	      location: asset.location || "",
	      ...qrLabelTechnicalText(asset, showCapacity),
	      qrUrl: absoluteQrUrl(asset, req)
	    }))
	  };
  fs.writeFileSync(inputFile, JSON.stringify(payload), "utf8");
  const result = spawnSync(PYTHON_BIN, [
    path.join(ROOT, "scripts", "generate_qr_labels_ol125.py"),
    "--input", inputFile,
    "--output", outputFile,
    "--logo", path.join(PUBLIC_DIR, "assets", "scr-shield-logo.png"),
    "--wordmark", path.join(PUBLIC_DIR, "assets", "scr-wordmark.png")
  ], { encoding: "utf8" });
  if (result.status !== 0 || !fs.existsSync(outputFile)) {
    throw new Error(result.stderr || result.stdout || "Generation PDF QR impossible");
  }
  return fs.readFileSync(outputFile);
}

function cleanReportPdfVariant(value) {
  const variant = String(value || "").trim();
  return ["client-summary", "client-complete", "client-photos", "anomalies", "register", "internal"].includes(variant)
    ? variant
    : "client-complete";
}

function reportPdfPresentation(params) {
  const template = params.get("template") || "current";
  if (!["current", "carlito"].includes(template)) throw new Error("Modèle de rapport inconnu.");
  const photos = params.get("photoAppendix");
  if (photos !== null && !["0", "1"].includes(photos)) throw new Error("Option photographique invalide.");
  return { template, ...(photos !== null ? { include_photo_appendix: photos === "1" } : {}) };
}

function uniqueReportItems(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function consolidateReportsPayload(body, user) {
  const mergeMain = body.mergeMain === true;
  if (mergeMain && (!canManageDirectionScope(user) || body.revisionOf || !Array.isArray(body.reportIds) || body.reportIds.length < 2)) throw new Error("Sélectionnez au moins deux rapports principaux avec un compte Direction.");
  const revisionOf = String(body.revisionOf || "").trim();
  const base = revisionOf ? getVisibleReport(revisionOf, user) : null;
  if (revisionOf && (!canManageDirectionScope(user) || !base || base.status !== "Valide" || !base.typeDetails?.consolidated || !Array.isArray(base.typeDetails._sourceReportIds))) {
    throw new Error("Choisissez un rapport principal validé pour préparer une nouvelle version.");
  }
  if (base && sqliteGet(`SELECT id FROM reports WHERE json_valid(typeDetails) AND json_extract(typeDetails, '$._revisionOf') = ${sqlValue(base.id)} LIMIT 1;`)) {
    throw new Error("Une nouvelle version existe déjà pour ce rapport. Ouvrez cette version avant de continuer.");
  }
  const originalIds = base?.typeDetails._sourceReportIds || [];
  const allSites = body.allSites === true || Boolean(base?.typeDetails?._allSites);
  if (allSites && !canManageDirectionScope(user)) throw new Error("La consolidation multisite est réservée à la Direction.");
  const reportIds = Array.isArray(body.reportIds)
    ? [...new Set([...originalIds, ...body.reportIds.map((id) => String(id || "").trim()).filter(Boolean)])]
    : [...originalIds];
  if (reportIds.length > 5000) throw new Error("Limite de 5 000 contrôles par intervention dépassée. Aucun contrôle importé.");
  const campaign = String(body.campaign || "").trim();
  if (!campaign) throw new Error("Indiquez le nom de l'intervention ou de la campagne.");
  const clientName = String(body.clientName || "").trim();
  const visitDate = String(body.visitDate || "").slice(0, 10);
  const siteAddress = String(body.siteAddress || "").trim();
  let where = "";
  if (reportIds.length) {
    where = `r.id IN (${sqlIn(reportIds)})`;
  } else {
    const conditions = [];
    if (clientName) conditions.push(`lower(trim(r.clientName)) = lower(trim(${sqlValue(clientName)}))`);
    if (visitDate) conditions.push(`r.visitDate = ${sqlValue(visitDate)}`);
    if (siteAddress) conditions.push(`lower(trim(r.siteAddress)) = lower(trim(${sqlValue(siteAddress)}))`);
    if (!clientName || !visitDate || !siteAddress) throw new Error("Choisissez un client, un site et une date, ou une sélection explicite de contrôles.");
    where = conditions.join(" AND ");
  }
  if (isTechnician(user)) where = `(${where}) AND r.technicianId = ${sqlValue(user.id)}`;
  // Keep image blobs out of the bulk register read. Originals remain on sources.
  const consolidationColumns = reportListSqlColumns("r")
    .replace("'[]' AS equipmentItems", "(SELECT COALESCE(json_group_array(json_remove(value, '$.photo', '$.photos')), '[]') FROM json_each(CASE WHEN json_valid(r.equipmentItems) THEN r.equipmentItems ELSE '[]' END)) AS equipmentItems")
    .replace("'[]' AS anomalyItems", "(SELECT COALESCE(json_group_array(json_remove(value, '$.photo', '$.photos')), '[]') FROM json_each(CASE WHEN json_valid(r.anomalyItems) THEN r.anomalyItems ELSE '[]' END)) AS anomalyItems");
  const sourceReports = sqliteAll(`
    SELECT ${consolidationColumns}, u.name AS technicianName, u.email AS technicianEmail
    FROM reports r
    LEFT JOIN users u ON u.id = r.technicianId
    WHERE ${where}
    ORDER BY r.visitDate ASC, r.createdAt ASC;
  `).map(normalizeReport);
  if (sourceReports.length < 2) throw new Error("La consolidation nécessite au moins deux rapports");
  if (reportIds.length && sourceReports.length !== reportIds.length) throw new Error("Certains contrôles sélectionnés sont introuvables. Actualisez la liste.");
  const first = sourceReports[0];
  const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  if (!first.clientName || sourceReports.some((r) => !r.siteAddress || !same(r.clientName, first.clientName) || (!allSites && !same(r.siteAddress, first.siteAddress)) || r.reportType !== first.reportType)) {
    throw new Error("Une intervention doit concerner un seul client, un seul site et un seul type de prestation.");
  }
  if ((clientName && !same(clientName, first.clientName)) || (siteAddress && !same(siteAddress, first.siteAddress))) throw new Error("La sélection ne correspond pas au client ou au site demandé.");
  if (base && (!same(base.clientName, first.clientName) || (!base.typeDetails?._allSites && (allSites || !same(base.siteAddress, first.siteAddress))) || base.reportType !== first.reportType)) throw new Error("La nouvelle version doit conserver le client, le site et le type du rapport initial.");
  if (mergeMain) {
    if (sourceReports.some((r) => !r.typeDetails?.consolidated || r.typeDetails?._mainReportId)) throw new Error("Sélectionnez uniquement des rapports principaux.");
  } else if (sourceReports.some((r) => r.typeDetails?.consolidated || (r.typeDetails?._mainReportId && !originalIds.includes(r.id)))) throw new Error("Un contrôle est déjà rattaché à un rapport principal. Actualisez la liste.");
  const planningIds = [...new Set(sourceReports.map((r) => r.sourcePlanningId).filter(Boolean))];
  if (!mergeMain && !allSites && planningIds.length > 1) throw new Error("Les contrôles appartiennent à plusieurs interventions planifiées.");
  if (sourceReports.some((r) => !r.visitDate || !r.equipmentItems?.length)) throw new Error("Chaque contrôle doit avoir une date et au moins un équipement.");
  const consolidatedClient = clientName || first.clientName || "";
  const sourceSites = [...new Set(sourceReports.map((r) => r.siteAddress))];
  const consolidatedSite = allSites ? sourceSites.join(" / ") : siteAddress || first.siteAddress || "";
  let equipments = sourceReports.flatMap((report) => (report.equipmentItems || []).map((item, index) => ({
      ...item,
      siteAddress: item.siteAddress || report.siteAddress,
      sourceItemIndex: index,
      sourceReportId: report.id,
      sourceReportNumber: report.reportNumber || ""
    })));
  const equipmentKey = (item) => String(item.assetId || item.assetCode || item.reference || "").trim().toUpperCase();
  const groups = new Map();
  for (const item of equipments) {
    const key = equipmentKey(item);
    if (key) groups.set(key, [...(groups.get(key) || []), item]);
  }
  const comparisonToken = crypto.createHash("sha256").update(JSON.stringify({ sourceReports, base, mergeMain, allSites })).digest("hex");
  const conflicts = [...groups].filter(([, items]) => items.length > 1).map(([key, items]) => ({
    key, code: items[0].assetCode || items[0].reference || key,
    controls: items.map((item) => {
      const source = sourceReports.find((report) => report.id === item.sourceReportId);
      return { choice: `${item.sourceReportId}:${item.sourceItemIndex}`, reportNumber: item.sourceReportNumber,
        date: source.visitDate, createdAt: source.createdAt, technician: source.technicianName || source.technicianId,
        status: item.status || "Non renseigné", action: item.action || "", observation: item.notes || item.observation || item.observations || "",
        checklist: Object.entries(item.checklist || {}).map(([label, value]) => `${label}: ${value}`).join(" · ") };
    })
  }));
  if (body.preview === true) return { preview: true, conflicts, comparisonToken, sourceCount: sourceReports.length, equipmentCount: equipments.length - conflicts.reduce((n, group) => n + group.controls.length - 1, 0) };
  if ((base || mergeMain) && body.comparisonToken !== comparisonToken) throw new Error("Actualisez la comparaison avant de créer la nouvelle version.");
  const resolutions = body.resolutions || {};
  if (conflicts.length) {
    if (body.comparisonToken !== comparisonToken) throw new Error("Un équipement apparaît dans plusieurs contrôles sélectionnés. Ouvrez ou actualisez la comparaison avant de choisir.");
    for (const group of conflicts) {
      const resolution = resolutions[group.key];
      if (!resolution || !group.controls.some((control) => control.choice === resolution.choice)) {
        throw new Error(`Choisissez le contrôle à retenir pour ${group.code}.`);
      }
    }
    equipments = equipments.filter((item) => !conflicts.some((group) => group.key === equipmentKey(item)) || resolutions[equipmentKey(item)].choice === `${item.sourceReportId}:${item.sourceItemIndex}`);
  }
  const anomalies = sourceReports.flatMap((report) => (report.anomalyItems || []).filter((item) => {
    if (!mergeMain) return true;
    const key = equipmentKey(item);
    return !key || !groups.has(key) || equipments.some((equipment) => equipmentKey(equipment) === key && equipment.sourceReportId === report.id);
  }).map((item) => ({
    ...item,
    siteAddress: item.siteAddress || report.siteAddress,
    sourceReportId: report.id,
    sourceReportNumber: report.reportNumber || ""
  })));
  const photos = sqliteAll(`
    SELECT r.id AS sourceReportId, r.reportNumber AS sourceReportNumber, p.value AS photo
    FROM reports r, json_each(CASE WHEN json_valid(r.photos) THEN r.photos ELSE '[]' END) p
    WHERE ${where} AND length(p.value) <= 1048576
    ORDER BY CASE WHEN p.type = 'object' THEN CASE json_extract(p.value, '$.category') WHEN 'anomaly' THEN 0 WHEN 'before' THEN 1 WHEN 'after' THEN 2 ELSE 3 END ELSE 3 END, r.visitDate, r.id
    LIMIT 60;
  `).flatMap((row) => {
    const value = String(row.photo || "");
    const photo = value.startsWith("{") ? JSON.parse(value) : value;
    const source = sourceReports.find(report => report.id === row.sourceReportId);
    const equipment = source?.equipmentItems?.length === 1 ? source.equipmentItems[0] : null;
    return reportPdfPhotoItems([photo]).map((item) => ({ ...item,
      equipmentRef: item.equipmentRef || (equipment && (equipment.assetCode || equipment.reference || equipment.code)) || '',
      sourceReportId: item.sourceReportId || row.sourceReportId,
      sourceReportNumber: item.sourceReportNumber || row.sourceReportNumber
    }));
  });
  const needsCorrection = (item) => ["anomalie", "critique"].includes(item.status) || ["remplacement", "recharge", "devis", "correctif"].includes(item.action) || hasNokChecklist(item);
  const conform = equipments.filter((item) => item.status === "conforme" && !needsCorrection(item)).length;
  const watch = equipments.filter((item) => item.status === "surveillance" && !needsCorrection(item)).length;
  const corrective = equipments.filter(needsCorrection).length;
  const sourceNumbers = sourceReports.map((report) => report.reportNumber || report.id);
  const technicians = uniqueReportItems(sourceReports.map((report) => ({
    name: (mergeMain && report.typeDetails?.technicians) || report.technicianName || report.technicianId || ""
  })), (item) => item.name).map((item) => item.name).filter(Boolean);
  const clientRow = sqliteGet(`SELECT * FROM clients WHERE lower(trim(name)) = lower(trim(${sqlValue(consolidatedClient)})) LIMIT 1;`);
  return {
    id: crypto.randomUUID(),
    technicianId: user.id,
    clientName: consolidatedClient,
    clientEmail: String(body.clientEmail || first.clientEmail || clientRow?.email || "").trim().toLowerCase(),
    siteAddress: consolidatedSite,
    visitDate: visitDate || first.visitDate || new Date().toISOString().slice(0, 10),
    reportNumber: nextReportNumber(),
    arrivalTime: sourceReports.map((report) => report.arrivalTime).filter(Boolean).sort()[0] || "",
    departureTime: sourceReports.map((report) => report.departureTime).filter(Boolean).sort().at(-1) || "",
    interventionStatus: sourceReports.some((report) => report.interventionStatus !== "terminee") ? "partielle" : "terminee",
    gpsLatitude: first.gpsLatitude || "",
    gpsLongitude: first.gpsLongitude || "",
    sourcePlanningId: planningIds.length === 1 && sourceReports.every((r) => r.sourcePlanningId === planningIds[0]) ? planningIds[0] : "",
    reportType: first.reportType || "maintenance",
    status: "Brouillon",
    summary: [
      campaign,
      reportRecordedAssessment({ equipmentItems: equipments, anomalyItems: anomalies }).summary
    ].join("\n"),
    anomalies: reportRecordedAssessment({ equipmentItems: equipments, anomalyItems: anomalies }).anomalies,
    recommendations: mergeMain ? "" : corrective || anomalies.length
      ? "Traiter les équipements signalés en anomalie ou critique selon les priorités indiquées dans le registre détaillé."
      : "Maintenir le programme de maintenance préventive selon la périodicité contractuelle.",
    typeDetails: {
      consolidated: "true",
      ...(allSites ? { _allSites: true, _sourceSites: sourceSites } : {}),
      ...(mergeMain ? { _mergedReportIds: sourceReports.map((r) => r.id), _mergeToken: comparisonToken } : {}),
      ...(base ? { _revisionOf: base.id, _revisionOfNumber: base.reportNumber, _revisionNumber: Number(base.typeDetails._revisionNumber || 1) + 1 } : {}),
      campagne: campaign,
      periode: mergeMain ? (() => {
        const dates = sourceReports.flatMap(r => String(r.typeDetails?.periode || r.visitDate).match(/\d{4}-\d{2}-\d{2}/g) || [r.visitDate]).sort();
        return `${dates[0]} - ${dates.at(-1)}`;
      })() : `${sourceReports[0].visitDate} - ${sourceReports.at(-1).visitDate}`,
      _sourceReportIds: sourceReports.map((r) => r.id),
      _globalValidation: true,
      _controlResolutions: conflicts.map((group) => ({ equipment: group.code, controls: group.controls, choice: resolutions[group.key].choice, reason: String(resolutions[group.key].reason || "").trim(), decidedBy: user.id, decidedAt: new Date().toISOString() })),
      sourceReportCount: String(sourceReports.length),
      sourceReportNumbers: sourceNumbers.join(", "),
      technicians: technicians.join(", ")
    },
    sectionFiles: {},
    anomalyItems: anomalies,
    equipmentItems: equipments,
    environmentalItems: [],
    photos,
    signature: "",
    createdAt: new Date().toISOString()
  };
}

function renderInterventionReportPdf(report, req, audience = "internal", variant = "client-complete", presentation = {}) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "scr-report-"));
  const inputFile = path.join(tempDir, "report.json");
  const outputFile = path.join(tempDir, "report.pdf");
  try {
    const payload = interventionReportPdfPayload(report, req, audience, variant);
    payload.report = { ...payload.report, ...presentation };
    fs.writeFileSync(inputFile, JSON.stringify(payload), "utf8");
    const result = spawnSync(PYTHON_BIN, [
      path.join(ROOT, "scripts", "generate_report_safety_hub_demo.py"),
      "--input", inputFile,
      "--output", outputFile
    ], { encoding: "utf8", maxBuffer: SQLITE_MAX_BUFFER });
    if (result.status !== 0 || !fs.existsSync(outputFile)) {
      throw new Error(result.stderr || result.stdout || "Generation PDF rapport impossible");
    }
    return fs.readFileSync(outputFile);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function equipmentReportExtract(report, asset) {
  if (!asset) throw new Error("Équipement introuvable");
  const codes = new Set([asset.assetCode, ...(asset.technicalData?.previousCodes || [])]);
  const items = (report.equipmentItems || []).filter((item) => item.assetId ? item.assetId === asset.id : codes.has(item.assetCode || item.reference));
  if (!items.length) throw new Error("Cet équipement ne figure pas dans ce rapport.");
  const anomalies = (report.anomalyItems || []).filter((item) => item.assetId ? item.assetId === asset.id : codes.has(item.equipmentRef));
  return { ...report, equipmentItems: items, anomalyItems: anomalies,
    summary: `Extrait individuel — ${asset.assetCode}. Rapport source : ${report.reportNumber || report.id}.\n${items.map((item) => item.notes || "").filter(Boolean).join("\n")}`,
    anomalies: "", recommendations: anomalies.map((item) => item.recommendation || "").filter(Boolean).join("\n"),
    photos: items.filter((item) => item.photo).map((item) => ({ src: item.photo, caption: asset.assetCode, category: "proof" })),
    sectionFiles: {}, environmentalItems: [], signature: "",
    typeDetails: { _equipmentScope: asset.id }
  };
}

function reportRecordedAssessment(report) {
  const items = report.equipmentItems || [];
  const counts = { conforme: 0, surveillance: 0, anomalie: 0, critique: 0, other: 0 };
  const reserves = [];
  for (const item of items) {
    const status = String(item.status || "").trim().toLowerCase();
    counts[Object.hasOwn(counts, status) ? status : "other"]++;
    if (status === "conforme" && (String(item.notes || "").trim() || hasNokChecklist(item))) {
      reserves.push(`${item.assetCode || item.reference || "Identification à confirmer"} : ${item.notes || "Point de contrôle NOK malgré un état enregistré conforme"}`);
    }
  }
  const open = (report.anomalyItems || []).filter(item => !["cloturee", "clôturée"].includes(String(item.status || "").toLowerCase()));
  const identified = new Set(open.map(item => item.equipmentRef || item.assetCode || item.assetId).filter(Boolean));
  const missing = open.filter(item => !String(item.recommendation || "").trim()).length;
  return {
    summary: `${items.length} équipement(s) dans le registre. États saisis : ${counts.conforme} conforme(s), ${counts.surveillance} en surveillance, ${counts.anomalie} en anomalie, ${counts.critique} critique(s)${counts.other ? `, ${counts.other} autre(s) état(s) ou non renseigné(s)` : ""}.`,
    anomalies: `${open.length} anomalie(s) ouverte(s), concernant ${identified.size} équipement(s) identifié(s)${open.some(item => !(item.equipmentRef || item.assetCode || item.assetId)) ? " ; certaines anomalies restent sans identification" : ""}.`,
    reserves,
    missingRecommendations: missing
  };
}

function reportPhotoEvidence(report) {
  const refs = buildReportInsights(report).anomalies.map(item => item.equipment).filter(Boolean);
  return selectedControlPhotos(report, refs, id => {
    const row = sqliteGet(`SELECT id, reportNumber, clientName, visitDate, typeDetails, equipmentItems, anomalyItems, photos FROM reports WHERE id = ${sqlValue(id)};`);
    return row ? normalizeReport(row) : null;
  });
}

function reportPhotoPreflight(report) {
  const evidence = reportPhotoEvidence(report);
  const warnings = [...new Map(evidence.warnings.map(item => [`${item.reference}:${item.reason}`, item])).values()];
  return { warnings, photoCount: evidence.photos.length,
    warningToken: crypto.createHash('sha256').update(JSON.stringify([report.id, warnings])).digest('hex') };
}

function interventionReportPdfPayload(report, req, audience = "internal", variant = "client-complete") {
  const insights = buildReportInsights(report);
  const equipments = (report.equipmentItems || []).map((item, index) => ({...reportEquipmentPdfRow(item, index), site: item.siteName || item.siteAddress || report.siteAddress || ""}));
  const anomalies = insights.anomalies.map((item, index) => reportAnomalyPdfRow(item, index));
  const stats = {
    total: equipments.length,
    conform: equipments.filter((item) => item.status === "Conforme").length,
    watch: equipments.filter((item) => item.status === "À surveiller").length,
    corrective: equipments.filter((item) => item.status === "Action corrective").length
  };
  let reportPhotos = reportCorrectivePhotoItems(report);
  const correctiveRefs = anomalies.map(item => String(item.code || '').trim()).filter(Boolean);
  if (typeof selectedControlPhotos === 'function') {
    const evidence = reportPhotoEvidence(report);
    const keys = new Set(correctiveRefs.map(ref => ref.toLocaleLowerCase('fr')));
    reportPhotos = [...reportPhotos.filter(photo => !keys.has(photo.equipmentRef.trim().toLocaleLowerCase('fr'))),
      ...evidence.photos.map(photo => ({ ...photo, caption: reportPhotoCaption(photo, report) }))];
  }
  const anomalyRefs = new Set((report.anomalyItems || []).map(item => item.equipmentRef).filter(Boolean));
  const significantReportPhotos = reportPhotos.filter((photo) => ["anomaly", "before", "after", "proof"].includes(photo.category));
  const significantPhotos = [
    ...reportPhotos.filter(photo => anomalyRefs.has(photo.equipmentRef)).map(photo => ({src:photo.src,caption:photo.caption,equipmentRef:photo.equipmentRef})),
    ...significantReportPhotos.map((photo) => ({ src: photo.src, caption: photo.caption })),
    ...reportPdfPhotoItems((report.anomalyItems || []).filter(item => item.photo).map(item => ({ src: item.photo, equipmentRef: item.equipmentRef || "", caption: item.description || "", category: "anomaly" })), report),
    ...reportPhotos.filter((photo) => photo.category === "control").slice(0, 1).map((photo) => ({ src: photo.src, caption: photo.caption }))
  ].filter((item, index, list) => item.src && list.findIndex((other) => other.src === item.src) === index)
    .filter((item, index, list) => !item.equipmentRef || list.findIndex(other => other.equipmentRef === item.equipmentRef) === index).slice(0, 3);
  return {
    report: {
      number: report.reportNumber || report.id,
      date: formatDate(report.visitDate) || report.visitDate || "-",
      generated: new Date().toLocaleString("fr-FR"),
      client_ref: report.sourcePlanningId || report.reportNumber || report.id,
      client: report.clientName || "-",
      site: report.siteAddress || "-",
      address: report.siteAddress || "-",
      type: report.reportType === 'maintenance' ? 'Maintenance préventive' : reportTypes[report.reportType] || report.reportTypeLabel || "Intervention sécurité incendie",
      technicians: report.typeDetails?.technicians || report.technicianName || report.technicianId || "-",
      period: reportPdfPeriod(report.typeDetails?.periode || '') || formatDate(report.visitDate) || "-",
      validation_status: report.status || "Brouillon",
      technical_validator: report.typeDetails?.technicalValidatorName || "",
      technical_validation_date: report.typeDetails?.technicalValidationDate ? formatDate(report.typeDetails.technicalValidationDate) : "",
      time: `${report.arrivalTime || "-"} - ${report.departureTime || "-"}`,
      vehicle: report.typeDetails?.vehicle || report.typeDetails?.moyenDeplacement || "-",
      weather: report.typeDetails?.weather || report.typeDetails?.conditionsMeteo || "-",
      status: reportPdfStatusLabel(report, insights),
      summary: report.summary || "-",
      conclusion: report.typeDetails?.conclusion || "",
      observations: report.typeDetails?.observations || "",
      recommendations: report.recommendations || "",
      pressure_survey: report.typeDetails?._pressureSurvey || null,
      summary_status: "États enregistrés lors des contrôles ; les réserves sont détaillées dans les constats.",
      verify_url: `${requestBaseUrl(req)}/api/reports/${encodeURIComponent(report.id)}/print${report.typeDetails?._equipmentScope ? `?equipmentId=${encodeURIComponent(report.typeDetails._equipmentScope)}&audience=${encodeURIComponent(audience)}` : ""}`,
      demo: false,
      technician_signature: report.typeDetails?.technicianSignature || "",
      client_signature: report.signature || "",
      client_validation_note: report.signature
        ? "Validation client recueillie sur site."
        : "Signature client non recueillie sur site.",
      audience,
      variant,
      photos: significantPhotos,
      photo_appendix: reportPhotos.filter((photo) => !significantPhotos.some((selected) => selected.src === photo.src)),
      corrective_photos: reportPhotos
    },
    equipment_summary: buildReportEquipmentSummary(equipments),
    equipments,
    anomalies
  };
}

function reportPhotoCaption(photo, report) {
  const items = report.equipmentItems || [];
  const code = item => item.assetCode || item.reference || item.code || "";
  let matches = [];
  if (photo.equipmentRef) matches = items.filter(item => code(item) === photo.equipmentRef);
  else {
    // Only exact links are evidence; never infer an equipment from a filename or array order.
    const refs = new Set((report.anomalyItems || []).filter(item => item.photo && item.photo === photo.src).map(item => item.equipmentRef).filter(Boolean));
    matches = items.filter(item => (item.photo && item.photo === photo.src) || refs.has(code(item)) || (code(item) && photo.caption === code(item)));
  }
  const equipment = matches.length === 1 ? matches[0] : null;
  const parts = [];
  if (equipment) {
    parts.push([code(equipment), reportPdfLocation(equipment.zone || equipment.sector || equipment.location)].filter(Boolean).join(' · '));
    parts.push([equipment.equipmentType || equipment.category, equipment.capacity || equipment.model].filter(Boolean).join(' · '));
  } else parts.push('Équipement non rattaché');
  if (['before', 'after'].includes(photo.category)) parts.push(photoCategoryReportLabel(photo.category));
  const genericCaption = /^Photo terrain(?: \d+)?$/i.test(photo.caption || '');
  if (photo.caption && !genericCaption && (!equipment || photo.caption !== code(equipment))) parts.push(photo.caption);
  if (equipment && (genericCaption || !photo.caption || photo.caption === photoCategoryReportLabel(photo.category))) {
    const findings = (report.anomalyItems || []).filter(item => item.equipmentRef === code(equipment)).map(item => item.description).filter(Boolean);
    if (findings.length) parts.push('Constat associé au contrôle : ' + [...new Set(findings)].join(' ; '));
  }
  return [...new Set(parts.filter(Boolean))].join('\n');
}

function reportPdfLocation(value) {
  const text = String(value || '').replace(/\bSECTEURS?\s+([IVX]+)\b/gi, 'Secteur $1').trim();
  const pieces = text.split(' - ');
  return pieces.length === 2 && pieces[0] === pieces[1] ? pieces[0] : text;
}

function reportPdfPeriod(value) {
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})\s+-\s+(\d{4}-\d{2}-\d{2})$/);
  if (!match) return value;
  const dates = match.slice(1).map(part => new Date(part + 'T12:00:00Z'));
  if (dates.some(date => !Number.isFinite(date.getTime()))) return value;
  const options = {day:'numeric',month:'long',year:'numeric',timeZone:'UTC'};
  return `Du ${dates[0].toLocaleDateString('fr-FR', options)} au ${dates[1].toLocaleDateString('fr-FR', options)}`;
}

function reportCorrectivePhotoItems(report) {
  const equipment = report.equipmentItems || [];
  const code = item => item.reference || item.assetCode || item.code || "";
  const sources = [
    ...(report.photos || []),
    ...equipment.filter(item => item.photo).map(item => ({ src: item.photo, equipmentRef: code(item), category: "control", caption: item.notes || "" })),
    ...(report.anomalyItems || []).filter(item => item.photo).map(item => ({ src: item.photo, equipmentRef: item.equipmentRef || "", category: "anomaly", caption: item.description || "" }))
  ];
  const seen = new Set();
  return reportPdfPhotoItems(sources).map(photo => {
    if (!photo.equipmentRef) {
      const matches = equipment.filter(item => item.photo === photo.src);
      if (matches.length === 1) photo.equipmentRef = code(matches[0]);
    }
    return { ...photo, caption: reportPhotoCaption(photo, report) };
  }).filter(photo => {
    const key = `${photo.equipmentRef.trim().toLowerCase()}\n${photo.src}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function reportPdfPhotoItems(items, report = null) {
  return (Array.isArray(items) ? items : []).map((item, index) => {
    if (typeof item === "string") item = { src: item, category: "control", caption: `Photo terrain ${index + 1}` };
    const category = String(item?.category || "control").trim().slice(0, 40);
    const photo = {
      src: String(item?.src || item?.dataUrl || "").trim(),
      category,
      equipmentRef: String(item?.equipmentRef || "").trim(),
      sourceReportId: String(item?.sourceReportId || ""),
      sourceReportNumber: String(item?.sourceReportNumber || ""),
      caption: String(item?.caption || photoCategoryReportLabel(category) || `Photo terrain ${index + 1}`).trim().slice(0, 1000)
    };
    return report ? { ...photo, caption: reportPhotoCaption(photo, report) } : photo;
  }).filter((photo) => photo.src.startsWith("data:image/"));
}

function photoCategoryReportLabel(category) {
  return {
    control: "Photo de contrôle",
    anomaly: "Photo anomalie",
    before: "Avant intervention",
    after: "Après intervention",
    proof: "Preuve terrain"
  }[category] || "Photo terrain";
}

function reportEquipmentPdfRow(item, index) {
  const code = item.reference || item.assetCode || item.code || `EQ-${String(index + 1).padStart(3, "0")}`;
  const status = reportEquipmentPdfStatus(item);
  return {
    code,
    qr: item.qr || item.qrCode || code,
    type: item.equipmentType || item.category || "Équipement",
    site: item.siteName || item.siteAddress || "",
    zone: reportPdfLocation(item.zone || item.sector || (String(item.location || '').includes(' - ') ? String(item.location).split(' - ')[0].trim() : "")),
    capacity: item.capacity || (String(item.model || '').match(/\b\d+(?:[.,]\d+)?\s*(?:kg|l|litres?)\b/i) || [])[0] || "-",
    replacement_required: item.action === "remplacement",
    location: reportPdfLocation(item.location || item.zone || "-"),
    model: item.model || [item.brand, item.capacity].filter(Boolean).join(" ") || "-",
    status,
    intervention: equipmentActionLabel(item.action) || "Contrôle réalisé",
    recommended_action: ["remplacement", "correctif", "recharge", "devis", "a_surveillance"].includes(item.action) ? equipmentActionLabel(item.action) : "",
    observation: item.notes || (hasNokChecklist(item) ? "Point non conforme relevé" : "-"),
    next_due: item.nextMaintenance || item.next_due || "-",
    priority: status === "Action corrective" ? "Haute" : status === "À surveiller" ? "Moyenne" : "",
    photo: item.photo || ""
  };
}

function reportEquipmentPdfStatus(item) {
  const status = String(item.status || "").trim().toLowerCase();
  if (["manquant", "non retrouvé", "non retrouve"].includes(status)) return "Non retrouvé";
  if (["surveillance", "à surveiller"].includes(status)) return "À surveiller";
  if (["critique", "anomalie", "non conforme", "hors service"].includes(status) || ["remplacement", "correctif", "devis"].includes(item.action) || hasNokChecklist(item)) return "Action corrective";
  if (["surveillance", "à surveiller"].includes(status) || item.action === "recharge" || item.action === "a_surveillance") return "À surveiller";
  return status === "conforme" ? "Conforme" : "Non renseigné";
}

function reportAnomalyPdfRow(item, index) {
  const priority = item.priority || item.severity || "Moyenne";
  return {
    code: item.equipment || `AN-${String(index + 1).padStart(3, "0")}`,
    qr: item.equipment || "-",
    type: item.equipment || "Observation générale",
    location: item.location || "-",
    model: "-",
    status: ["Critique", "Haute"].includes(priority) ? "Action corrective" : "À surveiller",
    intervention: item.recommendation || item.action || "Action à définir par le responsable",
    observation: item.description || "-",
    next_due: item.delay || "-",
    priority,
    photo: item.photo || ""
  };
}

function buildReportEquipmentSummary(items) {
  const buckets = [
    ["Extincteurs", ["extincteur"], "extinguisher"],
    ["RIA", ["ria", "robinet"], "hose"],
    ["Hydrants", ["hydrant", "poteau", "bouche"], "hydrant"],
    ["Détecteurs / Alarmes", ["detect", "détect", "alarme", "ssi"], "alarm"],
    ["BAES / Éclairage", ["baes", "eclairage", "éclairage"], "exit"]
  ];
  const counts = buckets.map(([label, terms, icon]) => {
    const count = items.filter((item) => terms.some((term) => String(item.type || "").toLowerCase().includes(term))).length;
    return [label, count, icon];
  }).filter(([, count]) => count > 0);
  const counted = counts.reduce((sum, [, count]) => sum + Number(count || 0), 0);
  const other = items.length - counted;
  if (other > 0) counts.push(["Autres équipements", other, "extinguisher"]);
  return counts.length ? counts.slice(0, 5) : [["Équipements", items.length, "extinguisher"]];
}

function reportPdfStatusLabel(report, insights) {
  if (report.interventionStatus === "impossible" || report.interventionStatus === "acces_refuse") return "INTERVENTION NON RÉALISÉE";
  if (report.interventionStatus === "partielle") return "INTERVENTION PARTIELLE";
  if (insights.outOfServiceCount || insights.anomalies.some((item) => ["Critique", "Haute"].includes(item.severity))) return "ACTION CORRECTIVE REQUISE";
  return "INTERVENTION TERMINÉE";
}

function dataUrlToImage(dataUrl) {
  const match = String(dataUrl || "").match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([a-zA-Z0-9+/=\s]+)$/);
  if (!match) return null;
  try {
    return { type: match[1], buffer: Buffer.from(match[2].replace(/\s/g, ""), "base64") };
  } catch {
    return null;
  }
}

function dataUrlToFile(dataUrl) {
  const match = String(dataUrl || "").match(/^data:([a-zA-Z0-9.+/-]+);base64,([a-zA-Z0-9+/=\s]+)$/);
  if (!match) return null;
  try {
    return { type: match[1], buffer: Buffer.from(match[2].replace(/\s/g, ""), "base64") };
  } catch {
    return null;
  }
}

function safeFileName(name) {
  const clean = String(name || "fichier")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
  return clean || "fichier";
}

function extensionForMime(type, originalName = "") {
  const ext = path.extname(originalName).toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf"].includes(ext)) return ext;
  const map = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "application/pdf": ".pdf"
  };
  return map[type] || ".bin";
}

function fileContentMatchesMime(file) {
  const buffer = file.buffer;
  if (file.type === "application/pdf") return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  if (file.type === "image/png") return buffer.length > 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  if (file.type === "image/jpeg") return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (file.type === "image/webp") return buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  if (file.type === "image/gif") return buffer.subarray(0, 3).toString("ascii") === "GIF";
  return false;
}

function storeUploadedFile({ originalName, mimeType, dataUrl, scope }, user) {
  const file = dataUrlToFile(dataUrl);
  if (!file) throw new Error("Fichier invalide");
  const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"]);
  if (!allowed.has(file.type)) throw new Error("Type de fichier non autorise");
  if (!fileContentMatchesMime(file)) throw new Error("Le contenu du fichier ne correspond pas au type annonce");
  if (file.buffer.length > 8 * 1024 * 1024) throw new Error("Fichier trop volumineux (8 Mo maximum)");
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const cleanOriginal = safeFileName(originalName || `piece-${id}`);
  const storedName = `${id}${extensionForMime(file.type, cleanOriginal)}`;
  const scopeName = safeFileName(scope || "general").toLowerCase();
  const dir = path.join(UPLOAD_DIR, scopeName);
  fs.mkdirSync(dir, { recursive: true });
  const absolutePath = path.join(dir, storedName);
  fs.writeFileSync(absolutePath, file.buffer);
  const relativePath = path.join(scopeName, storedName);
  sqliteExec(`
    INSERT INTO uploaded_files (id, originalName, storedName, relativePath, mimeType, scope, size, uploadedBy, createdAt)
    VALUES (${sqlValue(id)}, ${sqlValue(cleanOriginal)}, ${sqlValue(storedName)}, ${sqlValue(relativePath)}, ${sqlValue(file.type)}, ${sqlValue(scopeName)}, ${file.buffer.length}, ${sqlValue(user?.id || "")}, ${sqlValue(now)});
  `);
  return {
    id,
    name: cleanOriginal,
    type: file.type,
    size: file.buffer.length,
    url: `/api/files/${encodeURIComponent(id)}/${encodeURIComponent(cleanOriginal)}`,
    createdAt: now
  };
}

function sessionCookie(req, value, maxAge) {
  const forwardedProto = req.headers["x-forwarded-proto"];
  const secure = req.socket.encrypted || forwardedProto === "https" ? "; Secure" : "";
  return `scr_session=${encodeURIComponent(value)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}

function parseCookies(req) {
  return Object.fromEntries((req.headers.cookie || "").split(";").filter((item) => item.includes("=")).map((item) => {
    const index = item.indexOf("=");
    return [item.slice(0, index).trim(), decodeURIComponent(item.slice(index + 1))];
  }));
}

function sessionUser(req) {
  const token = parseCookies(req).scr_session;
  if (!token) return null;
  const session = sessions.get(token);
  const now = Date.now();
  if (!session || session.expiresAt < now || (session.lastSeenAt && now - session.lastSeenAt > SESSION_IDLE_MS)) {
    sessions.delete(token);
    return null;
  }
  session.lastSeenAt = now;
  const user = sqliteGet(`SELECT * FROM users WHERE id = ${sqlValue(session.userId)} AND active = 1;`);
  return user ? publicUser(user) : null;
}

function publicUser(user) {
  const role = roleDefinition(user.role);
  const baseRole = role?.baseRole || user.role;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: baseRole,
    roleId: user.role,
    baseRole,
    roleLabel: role?.label || roles[user.role] || user.role,
    employeePhoto: user.employeePhoto || "",
    matricule: user.matricule || "",
    functionTitle: user.functionTitle || "",
    mfaEnabled: Boolean(Number(user.mfaEnabled || 0)),
    passwordChangeRequired: Boolean(Number(user.passwordChangeRequired || 0)),
    mfaRequired: Boolean(Number(user.mfaRequired || 0))
  };
}

function normalizeTrainingProgress(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.userId,
    userName: row.userName || "",
    userEmail: row.userEmail || "",
    userRole: row.userRole || "",
    userRoleLabel: row.userRole ? roleDefinition(row.userRole)?.label || roles[row.userRole] || row.userRole : "",
    pathSlug: row.pathSlug,
    pathTitle: row.pathTitle || "",
    totalModules: Number(row.totalModules || 0),
    completedModules: parseJsonField(row.completedModules, {}),
    validationChecks: parseJsonField(row.validationChecks, {}),
    completedCount: Number(row.completedCount || 0),
    percent: Number(row.percent || 0),
    status: row.status || "Non commencé",
    startedAt: row.startedAt || "",
    completedAt: row.completedAt || "",
    createdAt: row.createdAt || "",
    updatedAt: row.updatedAt || ""
  };
}

function normalizeRoleId(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

function normalizePathSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function normalizeSearch(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

function paginationRequested(searchParams) {
  return ["page", "limit", "search", "clientId", "siteId", "status"].some((key) => searchParams.has(key));
}

function parsePagination(searchParams, defaultLimit = 50, maxLimit = 200) {
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const requestedLimit = Number.parseInt(searchParams.get("limit") || String(defaultLimit), 10) || defaultLimit;
  const limit = Math.min(Math.max(1, requestedLimit), maxLimit);
  return { page, limit, offset: (page - 1) * limit };
}

function likeSearchSql(columns, search) {
  const value = String(search || "").trim();
  if (!value || !columns.length) return "";
  const pattern = `%${value}%`;
  return `(${columns.map((column) => `COALESCE(${column}, '') LIKE ${sqlValue(pattern)}`).join(" OR ")})`;
}

function combineWhere(conditions = []) {
  const clean = conditions.filter(Boolean);
  return clean.length ? `WHERE ${clean.join(" AND ")}` : "";
}

function financialListOptions(params, kind) {
  const isInvoice = kind === "invoices";
  const date = `COALESCE(NULLIF(${isInvoice ? "issueDate" : "quoteDate"}, ''), substr(createdAt, 1, 10))`;
  const conditions = [];
  const client = String(params.get("client") || "").trim();
  if (client) conditions.push(`client = ${sqlValue(client)}`);
  for (const [key, operator] of [["from", ">="], ["to", "<="]]) {
    const value = params.get(key) || "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) conditions.push(`${date} ${operator} ${sqlValue(value)}`);
  }
  const sorts = {date, client: "client COLLATE NOCASE", total: "total", number: isInvoice ? "invoiceNumber" : "quoteNumber", deadline: isInvoice ? "dueDate" : "validUntil"};
  const order = sorts[params.get("sort")] || date;
  const direction = params.get("direction") === "asc" ? "ASC" : "DESC";
  return { conditions, order: `${order} ${direction}, id ASC` };
}

function paginationMeta(total, page, limit) {
  return {
    page,
    limit,
    total,
    pageCount: Math.max(1, Math.ceil(total / limit)),
    hasMore: page * limit < total
  };
}

function roleDefinition(roleId) {
  const id = String(roleId || "").trim();
  if (!id) return null;
  const row = sqliteGet(`SELECT * FROM user_roles WHERE id = ${sqlValue(id)};`);
  if (row) return normalizeUserRole(row);
  if (roles[id]) {
    return {
      id,
      label: roles[id],
      baseRole: id,
      baseRoleLabel: baseRoleLabels[id] || roles[id],
      description: "",
      active: true,
      system: true
    };
  }
  return null;
}

function normalizeUserRole(row) {
  const baseRole = roles[row.baseRole] ? row.baseRole : "technician";
  return {
    id: row.id,
    label: row.label,
    baseRole,
    baseRoleLabel: baseRoleLabels[baseRole] || roles[baseRole],
    description: row.description || "",
    active: Boolean(Number(row.active ?? 1)),
    system: Boolean(Number(row.system || 0)),
    createdAt: row.createdAt || "",
    updatedAt: row.updatedAt || ""
  };
}

function allUserRoles(includeInactive = true) {
  const where = includeInactive ? "" : "WHERE active = 1";
  return sqliteAll(`SELECT * FROM user_roles ${where} ORDER BY system DESC, label ASC;`).map(normalizeUserRole);
}

function userBaseRole(user) {
  return user?.baseRole || roleDefinition(user?.roleId || user?.role)?.baseRole || user?.role || "";
}

function isSuperAdmin(user) {
  return userBaseRole(user) === "super_admin";
}

function hasActiveSuperAdmin() {
  return sqliteAll("SELECT role FROM users WHERE active = 1;").some((user) => userBaseRole(user) === "super_admin");
}

function canManageSystem(user) {
  return isSuperAdmin(user);
}

function canManageDirectionScope(user) {
  return ["super_admin", "admin", "manager"].includes(userBaseRole(user));
}

function canSeeCommercial(user) {
  return ["sales", "assistant", "manager", "admin", "super_admin"].includes(userBaseRole(user));
}

function canSeeAccounting(user) {
  return ["accountant", "assistant", "manager", "admin", "super_admin"].includes(userBaseRole(user));
}

function canAdminUsers(user) {
  return canManageDirectionScope(user);
}

function userRequiresMfa(user) {
  return Boolean(Number(user?.mfaRequired || 0));
}

function canUseFieldOperations(user) {
  return ["technician", "sales", "assistant", "manager", "admin", "super_admin"].includes(userBaseRole(user));
}

function canUseWorkshop(user) {
  return ["technician", "sales", "assistant", "manager", "admin", "super_admin"].includes(userBaseRole(user));
}

function canUseStock(user) {
  return ["technician", "sales", "accountant", "assistant", "manager", "admin", "super_admin"].includes(userBaseRole(user));
}

function canAssignRole(actor, roleId) {
  const targetBaseRole = roleDefinition(roleId)?.baseRole || roleId;
  if (targetBaseRole === "super_admin") return isSuperAdmin(actor) || !hasActiveSuperAdmin();
  if (targetBaseRole === "admin") return isSuperAdmin(actor) || userBaseRole(actor) === "admin" || !hasActiveSuperAdmin();
  return canAdminUsers(actor);
}

function canModifyTargetUser(actor, target) {
  const targetBaseRole = userBaseRole(target);
  if (targetBaseRole === "super_admin") return isSuperAdmin(actor) || target.id === actor.id;
  if (targetBaseRole === "admin") return ["super_admin", "admin"].includes(userBaseRole(actor)) || target.id === actor.id;
  return canAdminUsers(actor);
}

function baseRolesForUser(user) {
  return Object.entries(baseRoleLabels)
    .filter(([id]) => canAssignRole(user, id) || id === userBaseRole(user))
    .map(([id, label]) => ({ id, label }));
}

function isTechnician(user) {
  return userBaseRole(user) === "technician";
}

function isClientPortalUser(user) {
  const baseRole = userBaseRole(user);
  return String(baseRole || "").startsWith("client_");
}

function clientPortalRouteAllowed(pathname, method) {
  if (pathname === "/api/client-portal/bootstrap") return method === "GET";
  if (pathname === "/api/client-portal/requests") return method === "POST";
  if (method !== "GET") return false;
  if (["/api/clients", "/api/sites", "/api/equipment-assets", "/api/planning", "/api/reports"].includes(pathname)) return true;
  // These handlers additionally check publication and company/site membership.
  return /^\/api\/reports\/[^/]+(?:\/print)?$/.test(pathname)
    || /^\/api\/files\/[^/]+(?:\/[^/]+)?$/.test(pathname);
}

async function notifyClientRequest(request) {
  const save = status => sqliteExec(`INSERT OR REPLACE INTO client_request_notifications (requestId,status,updatedAt)
    VALUES (${sqlValue(request.id)},${sqlValue(status)},${sqlValue(new Date().toISOString())});`);
  try {
    save(requestMail.configured() ? 'sending' : 'not_configured');
    save(await requestMail.sendRequestMail(request));
  } catch {
    try { save('failed'); } catch { console.error('client_request_notification_failed'); }
  }
}

function canManagePortal(user) {
  return ["sales", "assistant", "manager", "admin", "super_admin"].includes(userBaseRole(user));
}

function portalPreviewUser(actor, userId, pathname, method) {
  if (!canManageDirectionScope(actor) || actor.passwordChangeRequired) throw new Error("Aperçu réservé à la Direction SCR.");
  if (method !== "GET" || !clientPortalRouteAllowed(pathname, method)) throw new Error("Aperçu client en lecture seule.");
  const row = sqliteGet(`SELECT * FROM users WHERE id = ${sqlValue(userId)} AND active = 1;`);
  if (!row) throw new Error("Compte client actif introuvable.");
  const target = publicUser(row);
  if (!isClientPortalUser(target)) throw new Error("Choisissez un compte client.");
  if (!portalAccessRowsFor(target).length) throw new Error("Aucun accès client autorisé pour ce compte.");
  return { ...target, portalPreviewReadOnly: true };
}

function canAccessUploadedFile(user, file) {
  if (!user || !file) return false;
  if (!isClientPortalUser(user)) return true;
  if (file.uploadedBy && file.uploadedBy === user.id) return true;
  const accessRows = portalAccessRowsFor(user);
  if (!accessRows.length) return false;
  const publications = sqliteAll(`
    SELECT clientId, siteId
    FROM portal_publications
    WHERE resourceType = 'file'
      AND resourceId = ${sqlValue(file.id)}
      AND published = 1;
  `);
  return publications.some((publication) => accessRows.some((access) => (
    access.clientId === publication.clientId
    && (!publication.siteId || !access.siteId || access.siteId === publication.siteId)
  )));
}

function portalAccessRowsFor(user) {
  if (canManagePortal(user)) {
    return sqliteAll(`
      SELECT
        ${sqlValue(user.id)} AS userId,
        c.id AS clientId,
        '' AS siteId,
        'client_admin' AS portalRole,
        c.name AS clientName,
        c.clientCode,
        c.email AS clientEmail,
        c.phone AS clientPhone,
        c.address AS clientAddress,
        '' AS siteName,
        '' AS siteAddress
      FROM clients c
      WHERE c.active = 1
      ORDER BY c.name ASC;
    `);
  }
  const rows = sqliteAll(`
    SELECT a.*, c.name AS clientName, c.clientCode, c.email AS clientEmail, c.phone AS clientPhone, c.address AS clientAddress,
           s.name AS siteName, s.address AS siteAddress
    FROM client_portal_access a
    LEFT JOIN clients c ON c.id = a.clientId
    LEFT JOIN client_sites s ON s.id = a.siteId
    WHERE a.userId = ${sqlValue(user.id)} AND a.active = 1 AND c.active = 1
    ORDER BY c.name ASC, s.name ASC;
  `);
  const grants = sqliteAll(`SELECT clientId FROM client_portal_company_grants WHERE userId = ${sqlValue(user.id)};`);
  if (grants.length) {
    const allowed = new Set(grants.map((grant) => grant.clientId));
    return rows.filter((row) => allowed.has(row.clientId));
  }
  // Multi-company access requires explicit grants; legacy ambiguity stays closed.
  return new Set(rows.map((row) => row.clientId)).size > 1 ? [] : rows;
}

function portalContextFor(user, requestedClientId = "") {
  const rows = portalAccessRowsFor(user);
  const clientsById = new Map();
  rows.forEach((row) => {
    if (!row.clientId) return;
    if (!clientsById.has(row.clientId)) {
      clientsById.set(row.clientId, {
        id: row.clientId,
        name: row.clientName || "",
        clientCode: row.clientCode || "",
        email: row.clientEmail || "",
        phone: row.clientPhone || "",
        address: row.clientAddress || "",
        portalRole: row.portalRole || "client_readonly",
        sites: []
      });
    }
    if (row.siteId) {
      clientsById.get(row.clientId).sites.push({
        id: row.siteId,
        name: row.siteName || "",
        address: row.siteAddress || ""
      });
    }
  });
  const clients = [...clientsById.values()];
  if (requestedClientId && !clientsById.has(requestedClientId)) return null;
  const selectedClient = clients.find((client) => client.id === requestedClientId) || clients[0] || null;
  if (!selectedClient) return null;
  const selectedRows = rows.filter((row) => row.clientId === selectedClient.id);
  const restrictedSiteIds = selectedRows.map((row) => row.siteId).filter(Boolean);
  return {
    isInternalPreview: canManagePortal(user),
    clients,
    selectedClient,
    role: selectedRows[0]?.portalRole || selectedClient.portalRole || "client_readonly",
    restrictedSiteIds
  };
}

function sqlIn(values) {
  return values.length ? values.map((value) => sqlValue(value)).join(", ") : "''";
}

function portalSiteRows(context) {
  const siteRestriction = context.restrictedSiteIds.length ? `AND s.id IN (${sqlIn(context.restrictedSiteIds)})` : "";
  return sqliteAll(`
    SELECT s.*, c.name AS clientName, c.email AS clientEmail
    FROM client_sites s
    LEFT JOIN clients c ON c.id = s.clientId
    WHERE s.active = 1 AND s.clientId = ${sqlValue(context.selectedClient.id)} ${siteRestriction}
    ORDER BY s.name ASC;
  `).map(normalizeClientSite);
}

function portalAssetRows(context) {
  const sites = portalSiteRows(context);
  const siteIds = sites.map((site) => site.id).filter(Boolean);
  const siteNames = sites.flatMap((site) => [site.name, site.address]).filter(Boolean);
  const siteRestriction = context.restrictedSiteIds.length
    ? `AND (a.siteId IN (${sqlIn(siteIds)}) OR (COALESCE(a.siteId, '') = '' AND a.siteAddress IN (${sqlIn(siteNames)})))`
    : "";
  return sqliteAll(`
    SELECT a.id, a.assetCode, a.qrCode, a.siteId, a.siteAddress, a.equipmentFamily,
      a.equipmentType, a.category, a.capacity, a.brand, a.zone, a.location,
      a.state, a.nextMaintenance,
      c.name AS linkedClientName, s.name AS linkedSiteName, s.siteCode AS linkedSiteCode
    FROM equipment_assets a
    LEFT JOIN clients c ON c.id = a.clientId
    LEFT JOIN client_sites s ON s.id = a.siteId
    WHERE a.active = 1
      AND (a.clientId = ${sqlValue(context.selectedClient.id)} OR (COALESCE(a.clientId, '') = '' AND a.clientName = ${sqlValue(context.selectedClient.name)}))
      ${siteRestriction}
    ORDER BY a.siteAddress ASC, a.assetCode ASC;
  `);
}

function portalPlanningRows(context) {
  const sites = portalSiteRows(context);
  const siteNames = sites.flatMap((site) => [site.name, site.address]).filter(Boolean);
  const siteRestriction = context.restrictedSiteIds.length ? `AND siteAddress IN (${sqlIn(siteNames)})` : "";
  return sqliteAll(`
    SELECT * FROM planning_items
    WHERE clientName = ${sqlValue(context.selectedClient.name)} ${siteRestriction}
    ORDER BY plannedDate ASC, priority DESC;
  `).map(normalizePlanningItem);
}

function portalPublishedReports(context) {
  const sites = portalSiteRows(context);
  const siteNames = sites.flatMap((site) => [site.name, site.address]).filter(Boolean);
  const siteRestriction = context.restrictedSiteIds.length ? `AND (p.siteId = '' OR p.siteId IN (${sqlIn(context.restrictedSiteIds)}) OR r.siteAddress IN (${sqlIn(siteNames)}))` : "";
  return sqliteAll(`
    SELECT ${reportListSqlColumns("r")}, u.name AS technicianName,
      (SELECT COUNT(*) FROM json_each(CASE WHEN json_valid(r.anomalyItems) THEN r.anomalyItems ELSE '[]' END) a
        WHERE COALESCE(json_extract(a.value, '$.status'), '') != 'cloturee') AS openAnomalyCount,
      (SELECT json_group_array(json_object('assetId', json_extract(e.value, '$.assetId'), 'assetCode', json_extract(e.value, '$.assetCode')))
        FROM json_each(CASE WHEN json_valid(r.equipmentItems) THEN r.equipmentItems ELSE '[]' END) e) AS equipmentRefs
    FROM portal_publications p
    JOIN reports r ON r.id = p.resourceId
    LEFT JOIN users u ON u.id = r.technicianId
    WHERE p.resourceType = 'report'
      AND p.published = 1
      AND r.status = 'Valide'
      AND p.clientId = ${sqlValue(context.selectedClient.id)}
      ${siteRestriction}
    ORDER BY r.createdAt DESC;
  `).map(normalizeReport).map((report) => ({ ...report, equipmentRefs: parseJsonField(report.equipmentRefs, []), portalPublished: true }));
}

function portalDocumentRows(context) {
  return sqliteAll(`
    SELECT f.*, p.clientId, p.siteId, p.updatedAt AS publishedAt
    FROM portal_publications p
    JOIN uploaded_files f ON f.id = p.resourceId
    WHERE p.resourceType = 'file'
      AND p.published = 1
      AND p.clientId = ${sqlValue(context.selectedClient.id)}
      AND (${context.restrictedSiteIds.length ? `p.siteId = '' OR p.siteId IN (${sqlIn(context.restrictedSiteIds)})` : "1 = 1"})
    ORDER BY p.updatedAt DESC;
  `).map((file) => ({
    id: file.id,
    name: file.originalName || file.storedName,
    type: file.mimeType,
    size: Number(file.size || 0),
    url: `/api/files/${encodeURIComponent(file.id)}/${encodeURIComponent(file.originalName || file.storedName)}`,
    publishedAt: file.publishedAt || file.createdAt
  }));
}

function portalRequestRows(context) {
  const siteRestriction = context.restrictedSiteIds.length ? `AND (siteId = '' OR siteId IN (${sqlIn(context.restrictedSiteIds)}))` : "";
  return sqliteAll(`
    SELECT *
    FROM client_requests
    WHERE clientId = ${sqlValue(context.selectedClient.id)} ${siteRestriction}
    ORDER BY createdAt DESC;
  `);
}

function portalPublicationState(resourceType, resourceId) {
  const row = sqliteGet(`
    SELECT published FROM portal_publications
    WHERE resourceType = ${sqlValue(resourceType)} AND resourceId = ${sqlValue(resourceId)};
  `);
  return Boolean(Number(row?.published || 0));
}

function nextClientRequestNumber() {
  const year = new Date().getFullYear();
  const row = sqliteGet(`SELECT COUNT(*) AS count FROM client_requests WHERE requestNumber LIKE ${sqlValue(`DCL-${year}-%`)};`);
  return `DCL-${year}-${String(Number(row?.count || 0) + 1).padStart(4, "0")}`;
}

// Mot de passe temporaire imprévisible (l'ancien format n'avait que 9 000 possibilités).
function temporaryClientPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const core = Array.from({ length: 10 }, () => alphabet[crypto.randomInt(alphabet.length)]).join("");
  return `Client@${new Date().getFullYear()}-${core}`;
}

const MIN_PASSWORD_LENGTH = 12;

function normalizePortalRoleId(value) {
  const requested = String(value || "").trim();
  const role = roleDefinition(requested);
  return role && String(role.baseRole || role.id).startsWith("client_") ? requested : "client_readonly";
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("Payload trop volumineux"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("JSON invalide"));
      }
    });
    req.on("error", reject);
  });
}

function requireUser(req, res) {
  const user = sessionUser(req);
  if (!user) {
    send(res, 401, { error: "Connexion requise" });
    return null;
  }
  return user;
}

function canAccessCommercial(user) {
  return canSeeCommercial(user);
}

function canAccessAccounting(user) {
  return canSeeAccounting(user);
}

function canAccessFinancialData(user) {
  return canAccessCommercial(user) || canAccessAccounting(user);
}

function stripReportFor(user, report) {
  return {
    ...report,
    reportTypeLabel: reportTypes[report.reportType] || reportTypes.audit,
    portalPublished: portalPublicationState("report", report.id),
    canEdit: isTechnician(user) && report.technicianId === user.id
  };
}

function saveExclusivePortalAccess(access) {
  const grants = sqliteAll(`SELECT clientId FROM client_portal_company_grants WHERE userId = ${sqlValue(access.userId)};`);
  if (access.active && grants.length && !grants.some((grant) => grant.clientId === access.clientId)) {
    throw new Error("Cette société ne fait pas partie du périmètre autorisé de ce compte client.");
  }
  // Retain inactive assignments for traceability; change companies atomically.
  sqliteExec(`
    BEGIN IMMEDIATE;
    ${access.active && !grants.length ? `UPDATE client_portal_access SET active = 0, updatedAt = ${sqlValue(access.updatedAt)}
      WHERE userId = ${sqlValue(access.userId)} AND clientId <> ${sqlValue(access.clientId)} AND active = 1;` : ""}
    INSERT OR REPLACE INTO client_portal_access (id, userId, clientId, siteId, portalRole, active, createdAt, updatedAt)
    VALUES (${sqlValue(access.id)}, ${sqlValue(access.userId)}, ${sqlValue(access.clientId)}, ${sqlValue(access.siteId)}, ${sqlValue(access.portalRole)}, ${Number(access.active)}, ${sqlValue(access.createdAt)}, ${sqlValue(access.updatedAt)});
    COMMIT;
  `);
  for (const [token, session] of sessions) {
    if (session.userId === access.userId) sessions.delete(token);
  }
}

async function handleClientPortalApi(req, res, user, url, pathname) {
  if (pathname === "/api/client-portal/access" && req.method === "GET") {
    if (!canManagePortal(user)) {
      send(res, 403, { error: "Gestion des accès portail réservée à SCR." });
      return;
    }
    const access = sqliteAll(`
      SELECT a.*, u.name AS userName, u.email AS userEmail, c.name AS clientName, s.name AS siteName
      FROM client_portal_access a
      LEFT JOIN users u ON u.id = a.userId
      LEFT JOIN clients c ON c.id = a.clientId
      LEFT JOIN client_sites s ON s.id = a.siteId
      ORDER BY a.active DESC, c.name ASC, u.name ASC;
    `).map((row) => ({ ...row, active: Boolean(row.active) }));
    const grants = sqliteAll(`
      SELECT g.userId, g.clientId, g.createdAt, c.name AS clientName
      FROM client_portal_company_grants g
      LEFT JOIN clients c ON c.id = g.clientId
      ORDER BY c.name ASC;
    `);
    send(res, 200, { access, grants });
    return;
  }

  if (pathname === "/api/client-portal/companies" && req.method === "POST") {
    // Multi-company scope is a Direction decision: only Direction/Admin may widen it.
    if (!canManageDirectionScope(user) || user.portalPreviewReadOnly) {
      send(res, 403, { error: "Attribution des sociétés réservée à la Direction SCR." });
      return;
    }
    const body = await readBody(req);
    const userId = String(body.userId || "").trim();
    const clientIds = [...new Set((Array.isArray(body.clientIds) ? body.clientIds : [])
      .map((value) => String(value || "").trim())
      .filter(Boolean))];
    const portalRole = normalizePortalRoleId(body.portalRole);
    const targetUser = sqliteGet(`SELECT id, name, email, role FROM users WHERE id = ${sqlValue(userId)} AND active = 1;`);
    if (!targetUser) {
      send(res, 400, { error: "Compte client actif introuvable." });
      return;
    }
    if (!isClientPortalUser(targetUser)) {
      send(res, 400, { error: "Ce compte a un rôle interne SCR. Donnez-lui d'abord un rôle « Client – … » dans Utilisateurs." });
      return;
    }
    if (!clientIds.length) {
      send(res, 400, { error: "Cochez au moins une société." });
      return;
    }
    const validClients = sqliteAll(`SELECT id, name FROM clients WHERE active = 1 AND id IN (${clientIds.map(sqlValue).join(", ")});`);
    if (validClients.length !== clientIds.length) {
      send(res, 400, { error: "Une des sociétés choisies est introuvable ou archivée." });
      return;
    }
    const now = new Date().toISOString();
    const existingRows = sqliteAll(`SELECT * FROM client_portal_access WHERE userId = ${sqlValue(userId)};`);
    const statements = [
      `DELETE FROM client_portal_company_grants WHERE userId = ${sqlValue(userId)};`,
      ...clientIds.map((clientId) => `INSERT INTO client_portal_company_grants (userId, clientId, createdAt) VALUES (${sqlValue(userId)}, ${sqlValue(clientId)}, ${sqlValue(now)});`),
      // Companies removed from the scope lose access; rows are kept inactive for traceability.
      `UPDATE client_portal_access SET active = 0, updatedAt = ${sqlValue(now)}
        WHERE userId = ${sqlValue(userId)} AND active = 1 AND clientId NOT IN (${clientIds.map(sqlValue).join(", ")});`,
      `UPDATE users SET role = ${sqlValue(portalRole)}, updatedAt = ${sqlValue(now)} WHERE id = ${sqlValue(userId)};`
    ];
    clientIds.forEach((clientId) => {
      const rows = existingRows.filter((row) => row.clientId === clientId);
      if (rows.some((row) => Number(row.active))) {
        // Keep any existing site restriction for this company; only align the portal role.
        statements.push(`UPDATE client_portal_access SET portalRole = ${sqlValue(portalRole)}, updatedAt = ${sqlValue(now)}
          WHERE userId = ${sqlValue(userId)} AND clientId = ${sqlValue(clientId)} AND active = 1;`);
        return;
      }
      const whole = rows.find((row) => !row.siteId);
      statements.push(`INSERT OR REPLACE INTO client_portal_access (id, userId, clientId, siteId, portalRole, active, createdAt, updatedAt)
        VALUES (${sqlValue(whole?.id || crypto.randomUUID())}, ${sqlValue(userId)}, ${sqlValue(clientId)}, '', ${sqlValue(portalRole)}, 1, ${sqlValue(whole?.createdAt || now)}, ${sqlValue(now)});`);
    });
    sqliteExec(`BEGIN IMMEDIATE;\n${statements.join("\n")}\nCOMMIT;`);
    for (const [token, session] of sessions) {
      if (session.userId === userId) sessions.delete(token);
    }
    validClients.forEach((client) => {
      addDossierEvent("client", client.id, user, "Sociétés autorisées portail client", `${targetUser.email} -> ${validClients.map((item) => item.name).join(", ")}`);
    });
    send(res, 200, { userId, clientIds, portalRole });
    return;
  }

  if (pathname === "/api/client-portal/access" && req.method === "POST") {
    if (!canManagePortal(user)) {
      send(res, 403, { error: "Gestion des accès portail réservée à SCR." });
      return;
    }
    const body = await readBody(req);
    const userId = String(body.userId || "").trim();
    const clientId = String(body.clientId || "").trim();
    const siteId = String(body.siteId || "").trim();
    const portalRole = normalizePortalRoleId(body.portalRole);
    const targetUser = sqliteGet(`SELECT id, role FROM users WHERE id = ${sqlValue(userId)} AND active = 1;`);
    const client = sqliteGet(`SELECT id FROM clients WHERE id = ${sqlValue(clientId)} AND active = 1;`);
    const site = siteId ? sqliteGet(`SELECT id FROM client_sites WHERE id = ${sqlValue(siteId)} AND clientId = ${sqlValue(clientId)} AND active = 1;`) : null;
    if (!targetUser || !client || (siteId && !site)) {
      send(res, 400, { error: "Utilisateur, client ou site invalide." });
      return;
    }
    if (!isClientPortalUser(targetUser)) {
      send(res, 400, { error: "Choisissez un compte client distinct des comptes internes SCR." });
      return;
    }
    const now = new Date().toISOString();
    const existing = sqliteGet(`
      SELECT * FROM client_portal_access
      WHERE userId = ${sqlValue(userId)} AND clientId = ${sqlValue(clientId)} AND siteId = ${sqlValue(siteId)};
    `);
    const access = {
      id: existing?.id || crypto.randomUUID(),
      userId,
      clientId,
      siteId,
      portalRole,
      active: body.active === undefined ? true : Boolean(body.active),
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
    saveExclusivePortalAccess(access);
    addDossierEvent("client", clientId, user, "Accès portail client", `${userId} -> ${portalRole}`);
    send(res, 200, { access });
    return;
  }

  if (pathname === "/api/client-portal/accounts" && req.method === "POST") {
    if (!canManagePortal(user)) {
      send(res, 403, { error: "Creation des identifiants client reservee a SCR." });
      return;
    }
    const body = await readBody(req);
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const clientId = String(body.clientId || "").trim();
    const siteId = String(body.siteId || "").trim();
    const portalRole = normalizePortalRoleId(body.portalRole);
    const providedPassword = String(body.password || "");
    const shouldResetPassword = Boolean(body.resetPassword || providedPassword);
    if (!name || !email || !clientId) {
      send(res, 400, { error: "Nom, email et client sont obligatoires." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      send(res, 400, { error: "Email client invalide." });
      return;
    }
    if (providedPassword && providedPassword.length < MIN_PASSWORD_LENGTH) {
      send(res, 400, { error: "Mot de passe trop court." });
      return;
    }
    const client = sqliteGet(`SELECT id, name FROM clients WHERE id = ${sqlValue(clientId)} AND active = 1;`);
    const site = siteId ? sqliteGet(`SELECT id, name FROM client_sites WHERE id = ${sqlValue(siteId)} AND clientId = ${sqlValue(clientId)} AND active = 1;`) : null;
    if (!client || (siteId && !site)) {
      send(res, 400, { error: "Client ou site invalide." });
      return;
    }

    const now = new Date().toISOString();
    let target = sqliteGet(`SELECT * FROM users WHERE email = ${sqlValue(email)};`);
    if (target && !isClientPortalUser(target)) {
      send(res, 409, { error: "Cette adresse appartient à un compte interne SCR. Utilisez une adresse distincte pour le client." });
      return;
    }
    let temporaryPassword = "";
    let created = false;
    if (!target) {
      temporaryPassword = providedPassword || temporaryClientPassword();
      target = {
        id: crypto.randomUUID(),
        name,
        email,
        role: portalRole,
        employeePhoto: "",
        matricule: "",
        functionTitle: "",
        passwordHash: hashPassword(temporaryPassword),
        active: 1,
        createdAt: now,
        updatedAt: now
      };
      insertUser(target);
      created = true;
    } else {
      temporaryPassword = shouldResetPassword ? providedPassword || temporaryClientPassword() : "";
      const passwordSql = temporaryPassword ? `, passwordHash = ${sqlValue(hashPassword(temporaryPassword))}` : "";
      sqliteExec(`
        UPDATE users
        SET name = ${sqlValue(name)},
            role = ${sqlValue(portalRole)},
            active = 1,
            updatedAt = ${sqlValue(now)}
            ${passwordSql}
        WHERE id = ${sqlValue(target.id)};
      `);
      target = sqliteGet(`SELECT * FROM users WHERE id = ${sqlValue(target.id)};`);
    }

    if (temporaryPassword) {
      sqliteExec(`UPDATE users SET passwordChangeRequired = 1 WHERE id = ${sqlValue(target.id)};`);
      for (const [token, session] of sessions) {
        if (session.userId === target.id) sessions.delete(token);
      }
    }

    const existing = sqliteGet(`
      SELECT * FROM client_portal_access
      WHERE userId = ${sqlValue(target.id)} AND clientId = ${sqlValue(clientId)} AND siteId = ${sqlValue(siteId)};
    `);
    const access = {
      id: existing?.id || crypto.randomUUID(),
      userId: target.id,
      clientId,
      siteId,
      portalRole,
      active: true,
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
    saveExclusivePortalAccess(access);
    addDossierEvent("client", clientId, user, created ? "Identifiant portail client cree" : "Identifiant portail client mis a jour", `${email} -> ${portalRole}${site ? ` / ${site.name}` : ""}`);
    send(res, created ? 201 : 200, {
      created,
      user: publicUser(target),
      access,
      temporaryPassword,
      loginUrl: "/",
      portalUrl: "/portail-client/"
    });
    return;
  }

  const context = portalContextFor(user, url.searchParams.get("clientId") || "");
  if (!context) {
    send(res, 403, { error: "Aucun accès portail client n'est configuré pour ce compte." });
    return;
  }

  if (pathname === "/api/client-portal/bootstrap" && req.method === "GET") {
    const sites = portalSiteRows(context);
    const assets = portalAssetRows(context);
    const planning = portalPlanningRows(context);
    const reports = portalPublishedReports(context);
    const documents = portalDocumentRows(context);
    const requests = portalRequestRows(context);
    const today = new Date().toISOString().slice(0, 10);
    const inThirtyDays = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const openAnomalies = reports.reduce((sum, report) => sum + Number(report.openAnomalyCount || 0), 0);
    const conformAssets = assets.filter((asset) => normalizeSearch(asset.state || asset.status || "") === "conforme").length;
    const dueAssets = assets.filter((asset) => asset.nextMaintenance && asset.nextMaintenance >= today && asset.nextMaintenance <= inThirtyDays);
    const planned = planning.filter((item) => item.status !== "termine" && item.status !== "annule");
    send(res, 200, {
      user,
      access: {
        clients: context.clients,
        selectedClient: context.selectedClient,
        portalRole: context.role,
        isInternalPreview: context.isInternalPreview,
        previewReadOnly: Boolean(user.portalPreviewReadOnly)
      },
      dashboard: {
        sites: sites.length,
        equipment: assets.length,
        conformEquipment: conformAssets,
        conformityRate: assets.length ? Math.round((conformAssets / assets.length) * 100) : 0,
        openAnomalies,
        plannedInterventions: planned.length,
        dueMaintenance: dueAssets.length,
        publishedReports: reports.length,
        documents: documents.length,
        openRequests: requests.filter((request) => !["cloturee", "annulee"].includes(request.status)).length
      },
      sites,
      equipment: assets,
      interventions: planning,
      reports,
      documents,
      requests,
      generatedAt: new Date().toISOString()
    });
    return;
  }

  if (pathname === "/api/client-portal/requests" && req.method === "POST") {
    if (context.role === "client_readonly") {
      send(res, 403, { error: "Ce rôle client est en lecture seule." });
      return;
    }
    const body = await readBody(req);
    const siteId = String(body.siteId || "").trim();
    if (siteId && context.restrictedSiteIds.length && !context.restrictedSiteIds.includes(siteId)) {
      send(res, 403, { error: "Site non autorisé pour ce compte client." });
      return;
    }
    const site = siteId ? sqliteGet(`SELECT id FROM client_sites WHERE id = ${sqlValue(siteId)} AND clientId = ${sqlValue(context.selectedClient.id)};`) : null;
    if (siteId && !site) {
      send(res, 404, { error: "Site introuvable pour ce client." });
      return;
    }
    const now = new Date().toISOString();
    const request = {
      id: crypto.randomUUID(),
      requestNumber: nextClientRequestNumber(),
      userId: user.id,
      clientId: context.selectedClient.id,
      siteId,
      requestType: String(body.requestType || "intervention").trim().slice(0, 80),
      subject: String(body.subject || "").trim().slice(0, 180),
      description: String(body.description || "").trim().slice(0, 4000),
      priority: ["basse", "normale", "haute", "urgente"].includes(body.priority) ? body.priority : "normale",
      status: "nouvelle",
      createdAt: now,
      updatedAt: now
    };
    if (!request.subject || !request.description) {
      send(res, 400, { error: "Objet et description sont obligatoires." });
      return;
    }
    sqliteExec(`
      INSERT INTO client_requests (id, requestNumber, userId, clientId, siteId, requestType, subject, description, priority, status, createdAt, updatedAt)
      VALUES (${sqlValue(request.id)}, ${sqlValue(request.requestNumber)}, ${sqlValue(request.userId)}, ${sqlValue(request.clientId)}, ${sqlValue(request.siteId)}, ${sqlValue(request.requestType)}, ${sqlValue(request.subject)}, ${sqlValue(request.description)}, ${sqlValue(request.priority)}, ${sqlValue(request.status)}, ${sqlValue(request.createdAt)}, ${sqlValue(request.updatedAt)});
    `);
    upsertWorkflowTask({
      sourceType: "client_request",
      sourceId: request.id,
      createdByRule: "client_portal_request",
      title: "Traiter demande client",
      detail: `${context.selectedClient.name} - ${request.subject}`,
      assignedRole: "sales",
      priority: request.priority === "urgente" ? "haute" : "moyenne",
      dueDate: new Date().toISOString().slice(0, 10),
      actionView: "actions"
    });
    addDossierEvent("client_request", request.id, user, "Demande portail client", `${request.requestNumber} - ${request.subject}`);
    send(res, 201, { request });
    void notifyClientRequest({ ...request, clientName: context.selectedClient.name });
    return;
  }

  send(res, 404, { error: "Route portail client introuvable" });
}

async function handlePortalPublicationApi(req, res, user) {
  if (!canManagePortal(user)) {
    send(res, 403, { error: "Publication portail reservee au commercial et a la direction." });
    return;
  }
  const body = await readBody(req);
  const resourceType = String(body.resourceType || "").trim();
  const resourceId = String(body.resourceId || "").trim();
  const published = Boolean(body.published);
  if (!["report", "file"].includes(resourceType) || !resourceId) {
    send(res, 400, { error: "Ressource portail invalide." });
    return;
  }
  let clientId = String(body.clientId || "").trim();
  let siteId = String(body.siteId || "").trim();
  if (resourceType === "report") {
    const report = sqliteGet(`SELECT * FROM reports WHERE id = ${sqlValue(resourceId)};`);
    if (!report) {
      send(res, 404, { error: "Rapport introuvable." });
      return;
    }
    if (published && (report.status !== "Valide" || JSON.parse(report.typeDetails || "{}")._mainReportId)) {
      send(res, 400, { error: "Publiez le rapport principal validé, pas ses contrôles individuels." });
      return;
    }
    if (published) {
      const preflight = reportPhotoPreflight(normalizeReport(report));
      if (preflight.warnings.length && body.photoWarningToken !== preflight.warningToken) {
        send(res, 409, { error: "Vérifiez les alertes photographiques avant de confirmer la publication.", ...preflight });
        return;
      }
    }
    const client = sqliteGet(`SELECT * FROM clients WHERE name = ${sqlValue(report.clientName)} OR id = ${sqlValue(clientId)} LIMIT 1;`);
    if (!client) {
      send(res, 400, { error: "Client du rapport introuvable. Reliez d'abord le rapport a un client existant." });
      return;
    }
    clientId = client.id;
    const site = sqliteGet(`
      SELECT * FROM client_sites
      WHERE clientId = ${sqlValue(clientId)}
        AND (name = ${sqlValue(report.siteAddress)} OR address = ${sqlValue(report.siteAddress)} OR id = ${sqlValue(siteId)})
      LIMIT 1;
    `);
    siteId = site?.id || "";
  }
  if (resourceType === "file") {
    const file = sqliteGet(`SELECT * FROM uploaded_files WHERE id = ${sqlValue(resourceId)};`);
    if (!file) {
      send(res, 404, { error: "Document introuvable." });
      return;
    }
    if (!clientId) {
      send(res, 400, { error: "Client obligatoire pour publier un document." });
      return;
    }
    const client = sqliteGet(`SELECT id FROM clients WHERE id = ${sqlValue(clientId)};`);
    const linked = sqliteGet(`SELECT clientId FROM portal_publications WHERE resourceType = 'file' AND resourceId = ${sqlValue(resourceId)};`);
    if (!client || (linked && linked.clientId !== clientId) || (file.scope?.startsWith("client-doc-") && file.scope !== clientDocumentScope(clientId))) {
      send(res, 400, { error: "Le document doit rester rattaché à son client d'origine." });
      return;
    }
    if (siteId && !sqliteGet(`SELECT id FROM client_sites WHERE id = ${sqlValue(siteId)} AND clientId = ${sqlValue(clientId)};`)) {
      send(res, 400, { error: "Le site ne correspond pas au client." });
      return;
    }
  }
  const now = new Date().toISOString();
  const existing = sqliteGet(`SELECT * FROM portal_publications WHERE resourceType = ${sqlValue(resourceType)} AND resourceId = ${sqlValue(resourceId)};`);
  const publication = {
    id: existing?.id || crypto.randomUUID(),
    resourceType,
    resourceId,
    clientId,
    siteId,
    published,
    publishedBy: user.id,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
  sqliteExec(`
    INSERT OR REPLACE INTO portal_publications (id, resourceType, resourceId, clientId, siteId, published, publishedBy, createdAt, updatedAt)
    VALUES (${sqlValue(publication.id)}, ${sqlValue(publication.resourceType)}, ${sqlValue(publication.resourceId)}, ${sqlValue(publication.clientId)}, ${sqlValue(publication.siteId)}, ${Number(publication.published)}, ${sqlValue(publication.publishedBy)}, ${sqlValue(publication.createdAt)}, ${sqlValue(publication.updatedAt)});
  `);
  addDossierEvent(resourceType, resourceId, user, published ? "Publication portail client" : "Masquage portail client", `${resourceType}:${resourceId}`);
  send(res, 200, { publication });
}

function clientDocumentScope(clientId) {
  return `client-doc-${crypto.createHash("sha256").update(clientId).digest("hex").slice(0, 32)}`;
}

async function handleClientDocumentsApi(req, res, user, url) {
  if (!canManagePortal(user)) return send(res, 403, { error: "Documents clients réservés au commercial et à la Direction." });
  const clientId = String(url.searchParams.get("clientId") || "");
  if (!sqliteGet(`SELECT id FROM clients WHERE id = ${sqlValue(clientId)};`)) return send(res, 404, { error: "Client introuvable." });
  if (req.method === "GET") {
    const files = sqliteAll(`SELECT f.id, f.originalName AS name, f.mimeType AS type, f.size, f.createdAt,
      COALESCE(p.published, 0) AS published, p.siteId, p.updatedAt AS publishedAt
      FROM uploaded_files f LEFT JOIN portal_publications p ON p.resourceType = 'file' AND p.resourceId = f.id
      WHERE f.scope = ${sqlValue(clientDocumentScope(clientId))} OR p.clientId = ${sqlValue(clientId)}
      ORDER BY f.createdAt DESC;`).map(file => ({ ...file, published: Boolean(file.published),
        url: `/api/files/${encodeURIComponent(file.id)}/${encodeURIComponent(file.name)}` }));
    return send(res, 200, { files });
  }
  if (req.method !== "POST") return send(res, 405, { error: "Méthode non autorisée." });
  const body = await readBody(req);
  const file = storeUploadedFile({ originalName: body.name, dataUrl: body.dataUrl, scope: clientDocumentScope(clientId) }, user);
  addDossierEvent("client", clientId, user, "Document ajouté (interne)", file.name);
  return send(res, 201, { file: { ...file, published: false } });
}

async function handlePasswordChange(req, res, user) {
  if (loginBlocked(req, user.email)) {
    send(res, 429, { error: "Trop de tentatives. Réessayez dans quelques minutes." });
    return;
  }
  const body = await readBody(req);
  const current = String(body.currentPassword || "");
  const next = String(body.newPassword || "");
  const account = sqliteGet(`SELECT * FROM users WHERE id = ${sqlValue(user.id)} AND active = 1;`);
  if (!account || !verifyPassword(current, account.passwordHash)) {
    noteFailedLogin(req, user.email);
    recordSecurityEvent(req, "password_change_failed", { user, success: false });
    send(res, 400, { error: "Mot de passe actuel incorrect." });
    return;
  }
  if (next.length < 12 || next.length > 128 || !next.trim() || next !== body.confirmPassword || next === current) {
    send(res, 400, { error: "Choisissez un nouveau mot de passe de 12 à 128 caractères, différent de l’ancien, et confirmez-le à l’identique." });
    return;
  }
  sqliteExec(`UPDATE users SET passwordHash = ${sqlValue(hashPassword(next))}, passwordChangeRequired = 0, updatedAt = ${sqlValue(new Date().toISOString())} WHERE id = ${sqlValue(user.id)};`);
  for (const [token, session] of sessions) {
    if (session.userId === user.id) sessions.delete(token);
  }
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  sessions.set(token, { userId: user.id, createdAt: now, lastSeenAt: now, expiresAt: now + SESSION_TTL_MS });
  clearLoginAttempts(req, user.email);
  recordSecurityEvent(req, "password_changed", { user, success: true });
  send(res, 200, { ok: true, user: { ...user, passwordChangeRequired: false } }, { "Set-Cookie": sessionCookie(req, token, SESSION_TTL_MS / 1000) });
}

const HEALTH_MIN_FREE_GB = 2;

function healthReport() {
  const checks = { database: false, diskFreeGB: null, version: null };
  try {
    checks.database = Number(sqliteGet("SELECT 1 AS ok;")?.ok) === 1;
  } catch {
    checks.database = false;
  }
  try {
    const stats = fs.statfsSync(DATA_DIR);
    checks.diskFreeGB = Math.round((stats.bavail * stats.bsize) / 1e8) / 10;
  } catch {
    checks.diskFreeGB = null;
  }
  try {
    checks.version = JSON.parse(fs.readFileSync(path.join(ROOT, "public", "version.json"), "utf8")).commit || null;
  } catch {
    checks.version = null;
  }
  const ok = checks.database && (checks.diskFreeGB === null || checks.diskFreeGB >= HEALTH_MIN_FREE_GB);
  return { ok, checks, response: [ok ? 200 : 503, { ok, ...checks, time: new Date().toISOString() }] };
}

async function handleApi(req, res) {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;

    if (url.searchParams.has("previewUserId") && req.method !== "GET") {
      send(res, 403, { error: "Aperçu client en lecture seule." });
      return;
    }

    if (!requestOriginAllowed(req)) {
      recordSecurityEvent(req, "origin_blocked", { success: false, detail: req.headers.origin || "" });
      send(res, 403, { error: "Origine de requête non autorisée" });
      return;
    }

    // Contrôle de santé public pour la surveillance externe (UptimeRobot, etc.).
    // Ne révèle aucune donnée : base lisible, espace disque, version publiée.
    if (pathname === "/api/health" && req.method === "GET") {
      send(res, ...healthReport().response);
      return;
    }

    if (pathname === "/api/login" && req.method === "POST") {
      const { email, password, mfaCode } = await readBody(req);
      const login = normalizeLoginEmail(email);
      const resolvedEmail = loginAliases[login] || login;
      if (loginBlocked(req, resolvedEmail)) {
        recordSecurityEvent(req, "login_rate_limited", { email: resolvedEmail, success: false });
        send(res, 429, { error: "Trop de tentatives. Reessayez dans quelques minutes." });
        return;
      }
      const user = sqliteGet(`SELECT * FROM users WHERE email = ${sqlValue(resolvedEmail)} AND active = 1;`);
      if (!user || !verifyPassword(String(password || ""), user.passwordHash)) {
        noteFailedLogin(req, resolvedEmail);
        recordSecurityEvent(req, "login_failed", { email: resolvedEmail, success: false });
        send(res, 401, { error: "Identifiants invalides" });
        return;
      }
      if (userRequiresMfa(user)) {
        if (!Number(user.mfaEnabled || 0) || !String(user.mfaSecret || "").trim()) {
          recordSecurityEvent(req, "mfa_not_configured", { user, success: false });
          send(res, 403, { error: "Double authentification non configuree pour ce compte. Contactez le Super Admin." });
          return;
        }
        if (!mfaCode) {
          recordSecurityEvent(req, "mfa_challenge", { user, success: true });
          send(res, 202, { mfaRequired: true, email: resolvedEmail, message: "Code de double authentification requis." });
          return;
        }
        if (!verifyTotp(user.mfaSecret, mfaCode)) {
          noteFailedLogin(req, resolvedEmail);
          recordSecurityEvent(req, "mfa_failed", { user, success: false });
          send(res, 401, { mfaRequired: true, error: "Code de double authentification invalide" });
          return;
        }
        recordSecurityEvent(req, "mfa_success", { user, success: true });
      }
      clearLoginAttempts(req, resolvedEmail);
      const token = crypto.randomBytes(32).toString("hex");
      const now = Date.now();
      sessions.set(token, { userId: user.id, createdAt: now, lastSeenAt: now, expiresAt: now + SESSION_TTL_MS });
      recordSecurityEvent(req, "login_success", { user, success: true });
      send(res, 200, { user: publicUser(user) }, {
        "Set-Cookie": sessionCookie(req, token, SESSION_TTL_MS / 1000)
      });
      return;
    }

    if (pathname === "/api/logout" && req.method === "POST") {
      const user = sessionUser(req);
      const token = parseCookies(req).scr_session;
      if (token) sessions.delete(token);
      recordSecurityEvent(req, "logout", { user, success: true });
      send(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, "", 0) });
      return;
    }

    if (pathname === "/api/session" && req.method === "GET") {
      const user = sessionUser(req);
      send(res, 200, { user });
      return;
    }

    if (pathname === "/api/offres/phase-1/pdf" && req.method === "GET") {
      const offerPdf = path.join(PUBLIC_DIR, "offres", "offre-technique-phase-1.pdf");
      if (!fs.existsSync(offerPdf)) {
        send(res, 404, { error: "PDF de l'offre technique introuvable" });
        return;
      }
      sendPdf(res, fs.readFileSync(offerPdf), "SCR-Offre-technique-Phase-1.pdf");
      return;
    }

    if (pathname.startsWith("/api/public/badges/") && req.method === "GET") {
      const matricule = normalizeMatricule(decodeURIComponent(pathname.slice("/api/public/badges/".length)));
      const badge = sqliteGet(`SELECT * FROM personnel_badges WHERE matricule = ${sqlValue(matricule)};`);
      if (!badge) {
        send(res, 404, { error: "Badge introuvable" });
        return;
      }
      send(res, 200, { badge: publicBadgeProfile(badge) });
      return;
    }

    if (pathname === "/api/public-inquiries" && req.method === "POST") {
      const body = await readBody(req);
      const now = new Date().toISOString();
      const inquiry = {
        id: crypto.randomUUID(),
        name: String(body.nom || body.name || "").trim(),
        company: String(body.entreprise || body.company || "").trim(),
        functionTitle: String(body.fonction || body.functionTitle || "").trim(),
        phone: String(body.telephone || body.phone || "").trim(),
        email: String(body.email || "").trim(),
        needType: String(body.besoin || body.needType || "").trim(),
        siteLocation: String(body.localisation || body.siteLocation || "").trim(),
        description: String(body.description || "").trim(),
        source: String(body.source || "site-public").trim(),
        createdAt: now
      };
      if (!inquiry.name || !inquiry.phone || !inquiry.needType || !inquiry.description) {
        send(res, 400, { error: "Nom, telephone, type de besoin et description sont requis" });
        return;
      }
      sqliteExec(`
        INSERT INTO public_inquiries (
          id, name, company, functionTitle, phone, email, needType, siteLocation, description, source, status, createdAt
        ) VALUES (
          ${sqlValue(inquiry.id)}, ${sqlValue(inquiry.name)}, ${sqlValue(inquiry.company)},
          ${sqlValue(inquiry.functionTitle)}, ${sqlValue(inquiry.phone)}, ${sqlValue(inquiry.email)},
          ${sqlValue(inquiry.needType)}, ${sqlValue(inquiry.siteLocation)}, ${sqlValue(inquiry.description)},
          ${sqlValue(inquiry.source)}, 'nouvelle', ${sqlValue(inquiry.createdAt)}
        );
      `);
      send(res, 201, { ok: true, inquiryId: inquiry.id });
      return;
    }

    let user = requireUser(req, res);
    if (!user) return;

    if (url.searchParams.has("previewUserId")) {
      try {
        user = portalPreviewUser(user, url.searchParams.get("previewUserId"), pathname, req.method);
      } catch (error) {
        send(res, 403, { error: error.message });
        return;
      }
    }

    if (pathname === "/api/account/password" && req.method === "POST") {
      await handlePasswordChange(req, res, user);
      return;
    }
    if (user.passwordChangeRequired) {
      if (!user.portalPreviewReadOnly) {
        send(res, 403, { error: "Veuillez changer votre mot de passe dans le portail client.", passwordChangeRequired: true });
        return;
      }
    }

    if (isClientPortalUser(user) && !clientPortalRouteAllowed(pathname, req.method)) {
      send(res, 403, { error: "Accès réservé à SCR. Utilisez votre portail client." });
      return;
    }

    if (pathname.startsWith("/api/client-portal")) {
      await handleClientPortalApi(req, res, user, url, pathname);
      return;
    }

    if (pathname === "/api/portal-publications" && req.method === "POST") {
      await handlePortalPublicationApi(req, res, user);
      return;
    }

    if (pathname === "/api/files" && req.method === "POST") {
      const body = await readBody(req);
      if (String(body.scope || "").toLowerCase().startsWith("client-doc-")) {
        send(res, 400, { error: "Ajoutez ce fichier depuis le dossier client." });
        return;
      }
      const file = storeUploadedFile({
        originalName: body.name || body.fileName,
        mimeType: body.type || body.mimeType,
        dataUrl: body.dataUrl,
        scope: body.scope || "general"
      }, user);
      recordSecurityEvent(req, "file_uploaded", { user, success: true, detail: `${file.id}:${file.name}:${file.type}:${file.size}` });
      send(res, 201, { file });
      return;
    }

    if (pathname === "/api/client-documents") {
      await handleClientDocumentsApi(req, res, user, url);
      return;
    }

    if (pathname.startsWith("/api/files/") && req.method === "GET") {
      const fileId = decodeURIComponent(pathname.slice("/api/files/".length).split("/")[0] || "");
      const file = fileId ? sqliteGet(`SELECT * FROM uploaded_files WHERE id = ${sqlValue(fileId)};`) : null;
      if (!file) {
        send(res, 404, { error: "Fichier introuvable" });
        return;
      }
      if (!canAccessUploadedFile(user, file)) {
        recordSecurityEvent(req, "file_access_denied", { user, success: false, detail: file.id });
        send(res, 403, { error: "Accès au fichier non autorisé" });
        return;
      }
      const filePath = path.normalize(path.join(UPLOAD_DIR, file.relativePath));
      if (!safeChildPath(UPLOAD_DIR, filePath) || !fs.existsSync(filePath)) {
        send(res, 404, { error: "Fichier introuvable" });
        return;
      }
      sendBinary(res, fs.readFileSync(filePath), file.mimeType || "application/octet-stream");
      return;
    }

    if (pathname === "/api/client-requests" || pathname.startsWith("/api/client-requests/")) {
      if (!canManagePortal(user)) { send(res, 403, { error: "Accès réservé au commercial et à la Direction." }); return; }
      if (pathname === "/api/client-requests" && req.method === "GET") {
        const requests = sqliteAll(`SELECT r.*, c.name AS clientName, s.name AS siteName,
          u.name AS senderName, u.email AS senderEmail, n.status AS emailStatus
          FROM client_requests r LEFT JOIN clients c ON c.id = r.clientId
          LEFT JOIN client_sites s ON s.id = r.siteId LEFT JOIN users u ON u.id = r.userId
          LEFT JOIN client_request_notifications n ON n.requestId = r.id
          ORDER BY r.createdAt DESC;`);
        send(res, 200, { requests, mailConfigured: Boolean(requestMail.configured()) }); return;
      }
      const id = decodeURIComponent(pathname.slice('/api/client-requests/'.length));
      const existing = sqliteGet(`SELECT * FROM client_requests WHERE id = ${sqlValue(id)};`);
      if (!existing) { send(res, 404, { error: "Demande introuvable." }); return; }
      if (req.method === "PATCH") {
        const body = await readBody(req);
        if (!["nouvelle", "en_cours", "cloturee"].includes(body.status)) { send(res, 400, { error: "Statut invalide." }); return; }
        const now = new Date().toISOString();
        sqliteExec(`BEGIN; UPDATE client_requests SET status=${sqlValue(body.status)}, updatedAt=${sqlValue(now)} WHERE id=${sqlValue(id)};
          UPDATE workflow_tasks SET status=${sqlValue(body.status === 'nouvelle' ? 'ouverte' : body.status)}, updatedAt=${sqlValue(now)}
          WHERE sourceType='client_request' AND sourceId=${sqlValue(id)}; COMMIT;`);
        addDossierEvent("client_request", id, user, "Statut demande client", `${existing.status} -> ${body.status}`);
        send(res, 200, { ok: true }); return;
      }
      send(res, 405, { error: "Méthode non autorisée." }); return;
    }

    if (pathname === "/api/workflow-tasks" && req.method === "GET") {
      send(res, 200, { tasks: workflowTasksForUser(user) });
      return;
    }

    if (pathname.startsWith("/api/workflow-tasks/") && req.method === "PATCH") {
      const taskId = decodeURIComponent(pathname.slice("/api/workflow-tasks/".length));
      const existing = sqliteGet(`SELECT * FROM workflow_tasks WHERE id = ${sqlValue(taskId)};`);
      if (!existing) {
        send(res, 404, { error: "Tache introuvable" });
        return;
      }
      const visible = workflowTasksForUser(user).some((task) => task.id === taskId);
      if (!visible) {
        send(res, 403, { error: "Tache non autorisee pour ce role" });
        return;
      }
      const body = await readBody(req);
      const status = ["ouverte", "en_cours", "cloturee"].includes(body.status) ? body.status : existing.status;
      const task = { ...existing, status, updatedAt: new Date().toISOString() };
      insertWorkflowTask(task);
      if (existing.sourceType === 'client_request') {
        sqliteExec(`UPDATE client_requests SET status=${sqlValue(status === 'ouverte' ? 'nouvelle' : status)}, updatedAt=${sqlValue(task.updatedAt)} WHERE id=${sqlValue(existing.sourceId)};`);
      }
      send(res, 200, { task: normalizeWorkflowTask(task) });
      return;
    }

    if (pathname === "/api/reports/coverage" && req.method === "GET") {
      if (!["manager", "admin", "super_admin"].includes(userBaseRole(user))) {
        send(res, 403, { error: "Vérification de couverture réservée à la Direction et aux administrateurs SCR" }); return;
      }
      const clientId = url.searchParams.get("clientId") || "";
      if (!clientId || !sqliteGet(`SELECT id FROM clients WHERE id = ${sqlValue(clientId)};`)) {
        send(res, 400, { error: "Choisissez un client existant" }); return;
      }
      const assets = sqliteAll(`SELECT id, assetCode, siteId, siteAddress, zone, location, equipmentType, capacity, serialNumber, technicalData FROM equipment_assets WHERE active = 1 AND clientId = ${sqlValue(clientId)} ORDER BY zone, assetCode;`);
      // Project identifiers only: photos and full report bodies are not loaded.
      const reports = sqliteAll(`SELECT r.id, r.reportNumber, r.visitDate, r.status, u.name AS technicianName,
        json_object('consolidated', json_extract(r.typeDetails, '$.consolidated'), '_sourceReportIds', json_extract(r.typeDetails, '$._sourceReportIds')) AS typeDetails,
        (SELECT json_group_array(json_object('assetId', json_extract(i.value, '$.assetId'), 'assetCode', json_extract(i.value, '$.assetCode'), 'reference', json_extract(i.value, '$.reference'))) FROM json_each(r.equipmentItems) i) AS equipmentItems
        FROM reports r LEFT JOIN users u ON u.id = r.technicianId
        WHERE json_array_length(r.equipmentItems) > 0 AND NOT COALESCE(json_extract(r.typeDetails, '$.consolidated'), 0) AND json_extract(r.typeDetails, '$._sourceReportIds') IS NULL;`);
      send(res, 200, { ...reportCoverage(assets, reports), generatedAt: new Date().toISOString() }); return;
    }

    if (pathname === "/api/reports" && req.method === "GET") {
      if (isClientPortalUser(user)) {
        const context = portalContextFor(user, url.searchParams.get("clientId") || "");
        send(res, 200, { reports: context ? portalPublishedReports(context).map((report) => stripReportFor(user, report)) : [] });
        return;
      }
      if (paginationRequested(url.searchParams)) {
        const { page, limit, offset } = parsePagination(url.searchParams, 50, 200);
        const conditions = [];
        if (isTechnician(user)) conditions.push(`r.technicianId = ${sqlValue(user.id)}`);
        const status = String(url.searchParams.get("status") || "").trim();
        if (status && status !== "all") conditions.push(`r.status = ${sqlValue(status)}`);
        const searchSql = likeSearchSql(["r.reportNumber", "r.clientName", "r.siteAddress", "r.summary", "r.status"], url.searchParams.get("search"));
        if (searchSql) conditions.push(searchSql);
        const where = combineWhere(conditions);
        const total = sqliteGet(`SELECT COUNT(*) AS count FROM reports r ${where};`)?.count || 0;
        const reports = sqliteAll(`
            SELECT ${reportListSqlColumns("r")}, u.name AS technicianName, u.email AS technicianEmail
            FROM reports r
            LEFT JOIN users u ON u.id = r.technicianId
            ${where}
            ORDER BY r.createdAt DESC
            LIMIT ${limit} OFFSET ${offset};
          `).map(normalizeReport);
        send(res, 200, { reports: reports.map((report) => stripReportFor(user, report)), pagination: paginationMeta(total, page, limit) });
        return;
      }
      const reports = isTechnician(user)
        ? sqliteAll(`
            SELECT ${reportListSqlColumns("r")}, u.name AS technicianName, u.email AS technicianEmail
            FROM reports r
            LEFT JOIN users u ON u.id = r.technicianId
            WHERE r.technicianId = ${sqlValue(user.id)}
            ORDER BY r.createdAt DESC;
          `).map(normalizeReport)
        : sqliteAll(`
            SELECT ${reportListSqlColumns("r")}, u.name AS technicianName, u.email AS technicianEmail
            FROM reports r
            LEFT JOIN users u ON u.id = r.technicianId
            ORDER BY r.createdAt DESC;
          `).map(normalizeReport);
      send(res, 200, { reports: reports.map((report) => stripReportFor(user, report)) });
      return;
    }

    if (pathname === "/api/reports/consolidate" && req.method === "POST") {
      if (!["manager", "admin", "super_admin"].includes(userBaseRole(user))) {
        send(res, 403, { error: "Consolidation réservée à la Direction ou aux administrateurs SCR" });
        return;
      }
      try {
        const body = await readBody(req);
        const report = consolidateReportsPayload(body, user);
        if (report.preview === true) {
          send(res, 200, report);
          return;
        }
        insertReport(report, report.typeDetails._sourceReportIds);
        addDossierEvent("report", report.id, user, report.typeDetails._revisionOf ? "Nouvelle version préparée" : "Rapport principal créé", `${report.typeDetails.sourceReportCount} contrôles rattachés ; sources conservées.${report.typeDetails._revisionOfNumber ? ` Version issue de ${report.typeDetails._revisionOfNumber}.` : ""}`);
        send(res, 201, { report: stripReportFor(user, report) });
      } catch (error) {
        send(res, 400, { error: error.message || "Consolidation impossible" });
      }
      return;
    }

    if (pathname.startsWith("/api/reports/") && req.method === "GET" && !pathname.endsWith("/status") && !pathname.endsWith("/print") && !pathname.endsWith("/photo-check")) {
      const reportId = decodeURIComponent(pathname.slice("/api/reports/".length));
      const report = getVisibleReport(reportId, user);
      if (!report) {
        send(res, 404, { error: "Rapport introuvable" });
        return;
      }
      send(res, 200, { report: stripReportFor(user, report), editRevision: reportContentRevision(report) });
      return;
    }

    if (pathname.startsWith("/api/reports/") && pathname.endsWith("/content") && req.method === "PATCH") {
      const body = await readBody(req);
      const reportId = decodeURIComponent(pathname.slice("/api/reports/".length, -"/content".length));
      const report = getVisibleReport(reportId, user);
      if (!report) { send(res, 404, { error: "Rapport introuvable" }); return; }
      try {
        const changes = prepareReportContentEdit(report, body, user);
        sqliteExec(`UPDATE reports SET summary = ${sqlValue(changes.summary)}, anomalies = ${sqlValue(changes.anomalies)}, recommendations = ${sqlValue(changes.recommendations)}, typeDetails = ${sqlValue(JSON.stringify(changes.typeDetails))}, equipmentItems = ${sqlValue(JSON.stringify(changes.equipmentItems))}, anomalyItems = ${sqlValue(JSON.stringify(changes.anomalyItems))}, photos = ${sqlValue(JSON.stringify(changes.photos))} WHERE id = ${sqlValue(report.id)};`);
        addDossierEvent("report", report.id, user, "Modification du rapport", `Texte corrigé ; ${changes.photos.length - report.photos.length} photo(s) ajoutée(s) ; ${changes.editedPhotoCount} légende(s)/rattachement(s) modifié(s) ; anomalies corrigées : ${changes.editedAnomalies.join(", ") || "aucune"} ; ${changes.technicalCorrections.length} contrôle(s) technique(s) corrigé(s) ; ${(body.removeAnomalyIndexes || []).length} constat(s) retiré(s)`);
        send(res, 200, { ok: true });
      } catch (error) { send(res, 400, { error: error.message }); }
      return;
    }

    if (pathname.startsWith("/api/reports/") && pathname.endsWith("/status") && req.method === "PATCH") {
      const reportId = decodeURIComponent(pathname.slice("/api/reports/".length, -"/status".length));
      const report = getVisibleReport(reportId, user);
      if (!report) {
        send(res, 404, { error: "Rapport introuvable" });
        return;
      }
      const body = await readBody(req);
      const requestedStatus = String(body.status || "").trim();
      const nextStatus = allowedReportStatusTransition(report, user, requestedStatus);
      if (!nextStatus) {
        send(res, 403, { error: "Transition de statut non autorisee" });
        return;
      }
      if (nextStatus === "Valide" && Array.isArray(report.typeDetails?._sourceReportIds)) {
        if (report.equipmentItems.some((item) => !item.status)) {
          send(res, 400, { error: "Un équipement n'a pas de résultat de contrôle. Complétez les constats avant validation globale." });
          return;
        }
      }
      sqliteExec(`UPDATE reports SET status = ${sqlValue(nextStatus)} WHERE id = ${sqlValue(report.id)};`);
      addDossierEvent("report", report.id, user, "Statut rapport", `${report.reportNumber || report.id}: ${report.status} -> ${nextStatus}`);
      if (nextStatus === "Soumis validation") {
        upsertWorkflowTask({
          sourceType: "report",
          sourceId: report.id,
          createdByRule: "report_validation_manager",
          title: "Valider rapport terrain",
          detail: `${report.clientName} - ${report.reportNumber || reportTypes[report.reportType] || "Rapport"} soumis pour validation.`,
          assignedRole: "manager",
          priority: "haute",
          dueDate: new Date().toISOString().slice(0, 10),
          actionView: "reports"
        });
      }
      if (["Valide", "Correction demandee"].includes(nextStatus)) {
        closeWorkflowTasksForSource("report", report.id, "report_validation_manager");
      }
      if (nextStatus === "Valide") {
        const sourceIds = report.typeDetails?._sourceReportIds;
        if (Array.isArray(sourceIds) && sourceIds.length) {
          sqliteExec(`UPDATE workflow_tasks SET status = 'cloturee', updatedAt = ${sqlValue(new Date().toISOString())} WHERE sourceType = 'report' AND sourceId IN (${sqlIn(sourceIds)}) AND createdByRule = 'report_validation_manager' AND status != 'cloturee';`);
        }
        closePlanningFromValidatedReport({ ...report, status: nextStatus }, user);
      }
      send(res, 200, { report: stripReportFor(user, { ...report, status: nextStatus }) });
      return;
    }

    if (pathname.startsWith("/api/reports/") && pathname.endsWith("/photo-check") && req.method === "GET") {
      if (isClientPortalUser(user)) { send(res, 403, { error: "Contrôle réservé à SCR." }); return; }
      const id = decodeURIComponent(pathname.slice("/api/reports/".length, -"/photo-check".length));
      const report = getVisibleReport(id, user);
      if (!report) { send(res, 404, { error: "Rapport introuvable." }); return; }
      send(res, 200, reportPhotoPreflight(report));
      return;
    }

    if (pathname.startsWith("/api/reports/") && pathname.endsWith("/print") && req.method === "GET") {
      const reportId = decodeURIComponent(pathname.slice("/api/reports/".length, -"/print".length));
      let report = getVisibleReport(reportId, user);
      if (!report) {
        send(res, 404, { error: "Rapport introuvable" });
        return;
      }
      const audience = isClientPortalUser(user) || url.searchParams.get("audience") === "client" ? "client" : "internal";
      const equipmentId = url.searchParams.get("equipmentId");
      if (equipmentId) {
        const row = sqliteGet(`SELECT * FROM equipment_assets WHERE id = ${sqlValue(equipmentId)};`);
        try { report = equipmentReportExtract(report, row ? normalizeEquipmentAsset(row) : null); }
        catch (error) { send(res, 404, { error: error.message }); return; }
      }
      const requestedVariant = cleanReportPdfVariant(url.searchParams.get("variant") || (audience === "internal" ? "internal" : "client-complete"));
      const variant = isClientPortalUser(user) && requestedVariant === "internal" ? "client-complete" : requestedVariant;
      let presentation;
      try { presentation = reportPdfPresentation(url.searchParams); }
      catch (error) { send(res, 400, { error: error.message }); return; }
      if (url.searchParams.get("format") === "html") {
        sendHtml(res, 200, renderReportPrintHtml(report, url.searchParams.get("print") === "1", audience));
        return;
      }
      let pdf;
      try {
        pdf = approvedClientReportPdf({ dataDir: DATA_DIR, reportId, audience, variant, equipmentId,
          getRow: id => sqliteGet(`SELECT * FROM reports WHERE id = ${sqlValue(id)};`) });
      } catch (error) { send(res, 409, { error: error.message }); return; }
      pdf ||= renderInterventionReportPdf(report, req, audience, variant, presentation);
      sendPdf(res, pdf, `${report.reportNumber || report.id}${equipmentId ? "-equipement" : ""}-${presentation.template}.pdf`, url.searchParams.get("download") === "1");
      return;
    }

    if (pathname === "/api/reports" && req.method === "POST") {
      if (!["technician", "sales", "assistant", "manager", "admin", "super_admin"].includes(userBaseRole(user))) {
        send(res, 403, { error: "Acces rapport terrain interdit pour ce role" });
        return;
      }
      const body = await readBody(req);
      const clientSyncId = String(body.clientSyncId || "").trim();
      const useClientSyncId = clientSyncId && /^[a-zA-Z0-9_-]{12,80}$/.test(clientSyncId);
      if (useClientSyncId) {
        const existingReport = sqliteGet(`SELECT * FROM reports WHERE id = ${sqlValue(clientSyncId)};`);
        if (existingReport) {
          send(res, 200, { report: stripReportFor(user, normalizeReport(existingReport)), duplicate: true });
          return;
        }
      }
      const sourcePlanningId = String(body.sourcePlanningId || "").trim();
      const sourcePlanning = sourcePlanningId ? sqliteGet(`SELECT * FROM planning_items WHERE id = ${sqlValue(sourcePlanningId)};`) : null;
      if (sourcePlanningId && !sourcePlanning) {
        send(res, 404, { error: "Bon d'execution introuvable" });
        return;
      }
      if (sourcePlanning && !canUsePlanningItem(user, sourcePlanning)) {
        send(res, 403, { error: "Bon d'execution non affecte a ce technicien" });
        return;
      }
      const reportType = String(body.reportType || planningReportTypeMap[sourcePlanning?.type] || sourcePlanning?.type || "maintenance").trim();
      const clientName = String(body.clientName || sourcePlanning?.clientName || "").trim();
      const siteAddress = String(body.siteAddress || sourcePlanning?.siteAddress || "").trim();
      const visitDate = String(body.visitDate || sourcePlanning?.plannedDate || "").slice(0, 10);
      const sourceSummary = sourcePlanning ? `Intervention issue du bon d'execution: ${sourcePlanning.title}. ${sourcePlanning.notes || ""}`.trim() : "";
      const summary = String(body.summary || sourceSummary).trim();
      const required = ["clientName", "siteAddress", "visitDate", "summary", "reportType"];
      const fields = { clientName, siteAddress, visitDate, summary, reportType };
      const missing = required.filter((key) => !String(fields[key] || "").trim());
      if (missing.length) {
        send(res, 400, { error: "Champs obligatoires manquants" });
        return;
      }
      if (!reportTypes[reportType]) {
        send(res, 400, { error: "Type de rapport invalide" });
        return;
      }
      const report = {
        id: useClientSyncId ? clientSyncId : crypto.randomUUID(),
        technicianId: user.id,
        clientName,
        clientEmail: String(body.clientEmail || "").trim().toLowerCase(),
        siteAddress,
        visitDate,
        reportNumber: String(body.reportNumber || "").trim() || nextReportNumber(),
        arrivalTime: cleanTime(body.arrivalTime),
        departureTime: cleanTime(body.departureTime),
        interventionStatus: cleanInterventionStatus(body.interventionStatus),
        gpsLatitude: cleanCoordinate(body.gpsLatitude, -90, 90),
        gpsLongitude: cleanCoordinate(body.gpsLongitude, -180, 180),
        sourcePlanningId,
        reportType,
        status: "Brouillon",
        summary,
        anomalies: String(body.anomalies || "").trim(),
        recommendations: String(body.recommendations || "").trim(),
        typeDetails: cleanTypeDetails(body.typeDetails),
        sectionFiles: cleanSectionFiles(body.sectionFiles),
        anomalyItems: cleanAnomalyItems(body.anomalyItems),
        equipmentItems: cleanEquipmentItems(body.equipmentItems),
        environmentalItems: cleanReportEnvironmentalItems(body.environmentalItems, {
          reportId: null,
          clientName,
          siteAddress,
          reportType,
          user
        }),
        photos: cleanReportPhotoList(body.photos || [], 6),
        signature: String(body.signature || ""),
        createdAt: new Date().toISOString()
      };
      report.environmentalItems = report.environmentalItems.map((item) => ({ ...item, sourceReportId: report.id }));
      insertReport(report);
      updateEquipmentAssetsFromReport(report, user);
      (report.environmentalItems || []).forEach(insertEnvironmentalAspect);
      runReportWorkflowRules(report);
      send(res, 201, { report: stripReportFor(user, report) });
      return;
    }

    if (pathname === "/api/eaie" && req.method === "GET") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces EAIE interdit pour ce role" });
        return;
      }
      const items = sqliteAll("SELECT * FROM environmental_aspects ORDER BY updatedAt DESC, activity ASC;").map(normalizeEnvironmentalAspect);
      send(res, 200, { items, thresholds: getEaieThresholds() });
      return;
    }

    if (pathname === "/api/eaie/suggestions" && req.method === "GET") {
      const reportType = String(url.searchParams.get("reportType") || "audit");
      send(res, 200, { items: eaieSuggestionsFor(reportType).map((item) => buildEnvironmentalAspectPayload(item, { user })) });
      return;
    }

    if (pathname === "/api/eaie/thresholds" && req.method === "PATCH") {
      if (!canManageDirectionScope(user)) {
        send(res, 403, { error: "Seule la direction peut modifier les seuils EAIE" });
        return;
      }
      const body = await readBody(req);
      const thresholds = cleanEaieThresholds(body);
      setSetting("eaieThresholds", thresholds);
      send(res, 200, { thresholds });
      return;
    }

    if (pathname === "/api/eaie" && req.method === "POST") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces EAIE interdit pour ce role" });
        return;
      }
      const item = buildEnvironmentalAspectPayload(await readBody(req), { user });
      insertEnvironmentalAspect(item);
      send(res, 201, { item });
      return;
    }

    if (pathname.startsWith("/api/eaie/") && req.method === "PATCH") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces EAIE interdit pour ce role" });
        return;
      }
      const itemId = decodeURIComponent(pathname.slice("/api/eaie/".length));
      const existing = sqliteGet(`SELECT * FROM environmental_aspects WHERE id = ${sqlValue(itemId)};`);
      if (!existing) {
        send(res, 404, { error: "Aspect EAIE introuvable" });
        return;
      }
      const item = buildEnvironmentalAspectPayload(await readBody(req), { existing: normalizeEnvironmentalAspect(existing), user });
      insertEnvironmentalAspect(item);
      send(res, 200, { item });
      return;
    }

    if (pathname === "/api/planning" && req.method === "GET") {
      if (isClientPortalUser(user)) {
        const context = portalContextFor(user, url.searchParams.get("clientId") || "");
        send(res, 200, { items: context ? portalPlanningRows(context) : [] });
        return;
      }
      if (!canUseFieldOperations(user)) {
        send(res, 403, { error: "Acces planning interdit pour ce role" });
        return;
      }
      const items = isTechnician(user)
        ? sqliteAll(`
            SELECT * FROM planning_items
            WHERE status != 'annule'
              AND (
                responsible = ${sqlValue(user.id)}
                OR lower(responsible) = lower(${sqlValue(user.name)})
                OR lower(responsible) = lower(${sqlValue(user.email)})
              )
            ORDER BY plannedDate ASC, priority DESC;
          `).map(normalizePlanningItem)
        : sqliteAll("SELECT * FROM planning_items ORDER BY plannedDate ASC, priority DESC;").map(normalizePlanningItem);
      const paidQuotes = new Set(sqliteAll("SELECT DISTINCT quoteId FROM invoices WHERE status = 'Payee' AND COALESCE(quoteId, '') <> '';").map((row) => row.quoteId));
      send(res, 200, { items: items.map((item) => ({ ...item, quotePaid: paidQuotes.has(quoteIdFromPlanning(item)) })) });
      return;
    }

    if (pathname === "/api/planning" && req.method === "POST") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces planning interdit pour ce role" });
        return;
      }
      const item = buildPlanningItem(await readBody(req), null, user);
      insertPlanningItem(item);
      send(res, 201, { item });
      return;
    }

    if (pathname.startsWith("/api/planning/") && req.method === "PATCH") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces planning interdit pour ce role" });
        return;
      }
      const itemId = decodeURIComponent(pathname.slice("/api/planning/".length));
      const existing = sqliteGet(`SELECT * FROM planning_items WHERE id = ${sqlValue(itemId)};`);
      if (!existing) {
        send(res, 404, { error: "Echeance introuvable" });
        return;
      }
      const body = await readBody(req);
      const item = buildPlanningItem(body, normalizePlanningItem(existing), user);
      const withoutReportReason = String(body.completedWithoutReportReason || "").trim().slice(0, 300);
      if (item.status === "realise" && existing.status !== "realise" && !planningCanBeCompleted(item.id, existing)) {
        if (!withoutReportReason || !canManageDirectionScope(user)) {
          send(res, 400, { error: "Rapport terrain (ou facture payee du devis) obligatoire avant de marquer cette intervention comme realisee. La Direction peut cloturer sans rapport en indiquant un motif." });
          return;
        }
        item.notes = appendPlanningNote(item.notes, `Cloture sans rapport par ${user.name || "Direction"} : ${withoutReportReason}`);
        addDossierEvent("planning", item.id, user, "Intervention cloturee sans rapport", withoutReportReason);
      }
      insertPlanningItem(item);
      send(res, 200, { item });
      return;
    }

    if (pathname === "/api/clients" && req.method === "GET") {
      if (isClientPortalUser(user)) {
        const context = portalContextFor(user, url.searchParams.get("clientId") || "");
        send(res, 200, { clients: context ? context.clients.map((client) => ({ ...client, active: true, history: [] })) : [] });
        return;
      }
      if (paginationRequested(url.searchParams)) {
        const { page, limit, offset } = parsePagination(url.searchParams, 50, 200);
        const conditions = [];
        const status = String(url.searchParams.get("status") || "").trim();
        if (status === "active") conditions.push("active = 1");
        if (status === "archived") conditions.push("active = 0");
        const searchSql = likeSearchSql(["name", "clientCode", "email", "phone", "contactName"], url.searchParams.get("search"));
        if (searchSql) conditions.push(searchSql);
        const where = combineWhere(conditions);
        const total = sqliteGet(`SELECT COUNT(*) AS count FROM clients ${where};`)?.count || 0;
        const clients = sqliteAll(`
          SELECT * FROM clients
          ${where}
          ORDER BY active DESC, name ASC
          LIMIT ${limit} OFFSET ${offset};
        `).map(normalizeClient);
        send(res, 200, { clients, pagination: paginationMeta(total, page, limit) });
        return;
      }
      const clients = sqliteAll("SELECT * FROM clients ORDER BY active DESC, name ASC;").map(normalizeClient);
      send(res, 200, { clients });
      return;
    }

    if (pathname === "/api/sites" && req.method === "GET") {
      if (isClientPortalUser(user)) {
        const context = portalContextFor(user, url.searchParams.get("clientId") || "");
        send(res, 200, { sites: context ? portalSiteRows(context) : [] });
        return;
      }
      if (paginationRequested(url.searchParams)) {
        const { page, limit, offset } = parsePagination(url.searchParams, 50, 200);
        const conditions = [];
        const clientId = String(url.searchParams.get("clientId") || "").trim();
        if (clientId && clientId !== "all") conditions.push(`s.clientId = ${sqlValue(clientId)}`);
        const status = String(url.searchParams.get("status") || "").trim();
        if (status === "active") conditions.push("s.active = 1");
        if (status === "archived") conditions.push("s.active = 0");
        const searchSql = likeSearchSql(["s.name", "s.siteCode", "s.address", "s.city", "c.name"], url.searchParams.get("search"));
        if (searchSql) conditions.push(searchSql);
        const where = combineWhere(conditions);
        const total = sqliteGet(`
          SELECT COUNT(*) AS count
          FROM client_sites s
          LEFT JOIN clients c ON c.id = s.clientId
          ${where};
        `)?.count || 0;
        const sites = sqliteAll(`
          SELECT s.*, c.name AS clientName, c.email AS clientEmail
          FROM client_sites s
          LEFT JOIN clients c ON c.id = s.clientId
          ${where}
          ORDER BY s.active DESC, c.name ASC, s.name ASC
          LIMIT ${limit} OFFSET ${offset};
        `).map(normalizeClientSite);
        send(res, 200, { sites, pagination: paginationMeta(total, page, limit) });
        return;
      }
      const sites = sqliteAll(`
        SELECT s.*, c.name AS clientName, c.email AS clientEmail
        FROM client_sites s
        LEFT JOIN clients c ON c.id = s.clientId
        ORDER BY s.active DESC, c.name ASC, s.name ASC;
      `).map(normalizeClientSite);
      send(res, 200, { sites });
      return;
    }

    if (pathname === "/api/clients" && req.method === "POST") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces clients interdit pour ce role" });
        return;
      }
      const client = buildClient(await readBody(req), null, user);
      insertClient(client);
      send(res, 201, { client });
      return;
    }

    if (pathname.startsWith("/api/clients/") && req.method === "PATCH") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces clients interdit pour ce role" });
        return;
      }
      const clientId = decodeURIComponent(pathname.slice("/api/clients/".length));
      const existing = sqliteGet(`SELECT * FROM clients WHERE id = ${sqlValue(clientId)};`);
      if (!existing) {
        send(res, 404, { error: "Client introuvable" });
        return;
      }
      const client = buildClient(await readBody(req), normalizeClient(existing), user);
      insertClient(client);
      send(res, 200, { client });
      return;
    }

    if (pathname.startsWith("/api/clients/") && req.method === "DELETE") {
      if (!canManageDirectionScope(user)) {
        send(res, 403, { error: "Seule la Direction peut supprimer ou archiver un client" });
        return;
      }
      const clientId = decodeURIComponent(pathname.slice("/api/clients/".length));
      const existing = sqliteGet(`SELECT * FROM clients WHERE id = ${sqlValue(clientId)};`);
      if (!existing) {
        send(res, 404, { error: "Client introuvable" });
        return;
      }
      const client = normalizeClient(existing);
      const body = await readBody(req);
      const action = String(body.action || "archive").trim().toLowerCase();
      const confirmCode = String(body.confirmCode || "").trim().toUpperCase();
      const expectedCodes = [client.clientCode, client.name].map((value) => String(value || "").trim().toUpperCase()).filter(Boolean);
      if (!expectedCodes.includes(confirmCode)) {
        send(res, 400, { error: `Confirmation requise: saisissez ${client.clientCode} ou ${client.name}` });
        return;
      }
      const now = new Date().toISOString();
      if (action === "delete") {
        if (String(body.confirmDelete || "") !== "SUPPRIMER") {
          send(res, 400, { error: "Confirmation definitive requise." });
          return;
        }
        const dependencies = clientDependencyCounts(client);
        if (dependencyTotal(dependencies) > 0) {
          send(res, 409, {
            error: "Suppression definitive impossible: des donnees liees existent encore.",
            dependencies
          });
          return;
        }
        addDossierEvent("client", client.id, user, "Suppression definitive client", `${client.clientCode} - ${client.name}`);
        sqliteExec(`DELETE FROM clients WHERE id = ${sqlValue(client.id)};`);
        recordSecurityEvent(req, "client_deleted", { user, success: true, detail: `${client.clientCode} - ${client.name}` });
        send(res, 200, { ok: true, deleted: true });
        return;
      }
      sqliteExec(`UPDATE clients SET active = 0, updatedAt = ${sqlValue(now)} WHERE id = ${sqlValue(client.id)};`);
      addDossierEvent("client", client.id, user, "Archivage client", `${client.clientCode} - ${client.name}`);
      recordSecurityEvent(req, "client_archived", { user, success: true, detail: `${client.clientCode} - ${client.name}` });
      send(res, 200, { ok: true, client: { ...client, active: false, updatedAt: now } });
      return;
    }

    if (pathname === "/api/sites" && req.method === "POST") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces sites interdit pour ce role" });
        return;
      }
      const site = buildClientSite(await readBody(req));
      insertClientSite(site);
      send(res, 201, { site });
      return;
    }

    if (pathname.startsWith("/api/sites/") && req.method === "PATCH") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces sites interdit pour ce role" });
        return;
      }
      const siteId = decodeURIComponent(pathname.slice("/api/sites/".length));
      const existing = sqliteGet(`SELECT * FROM client_sites WHERE id = ${sqlValue(siteId)};`);
      if (!existing) {
        send(res, 404, { error: "Site introuvable" });
        return;
      }
      const site = buildClientSite(await readBody(req), normalizeClientSite(existing));
      insertClientSite(site);
      send(res, 200, { site });
      return;
    }

    if (pathname.startsWith("/api/sites/") && req.method === "DELETE") {
      if (!canManageDirectionScope(user)) {
        send(res, 403, { error: "Seule la Direction peut supprimer ou archiver un site" });
        return;
      }
      const siteId = decodeURIComponent(pathname.slice("/api/sites/".length));
      const existing = sqliteGet(`SELECT s.*, c.name AS clientName, c.email AS clientEmail FROM client_sites s LEFT JOIN clients c ON c.id = s.clientId WHERE s.id = ${sqlValue(siteId)};`);
      if (!existing) {
        send(res, 404, { error: "Site introuvable" });
        return;
      }
      const site = normalizeClientSite(existing);
      const body = await readBody(req);
      const action = String(body.action || "archive").trim().toLowerCase();
      const confirmCode = String(body.confirmCode || "").trim().toUpperCase();
      const expectedCodes = [site.siteCode, site.name].map((value) => String(value || "").trim().toUpperCase()).filter(Boolean);
      if (!expectedCodes.includes(confirmCode)) {
        send(res, 400, { error: `Confirmation requise: saisissez ${site.siteCode} ou ${site.name}` });
        return;
      }
      const now = new Date().toISOString();
      if (action === "delete") {
        if (String(body.confirmDelete || "") !== "SUPPRIMER") {
          send(res, 400, { error: "Confirmation definitive requise." });
          return;
        }
        const dependencies = siteDependencyCounts(site);
        if (dependencyTotal(dependencies) > 0) {
          send(res, 409, {
            error: "Suppression definitive impossible: des donnees liees existent encore.",
            dependencies
          });
          return;
        }
        addDossierEvent("site", site.id, user, "Suppression definitive site", `${site.siteCode} - ${site.name}`);
        sqliteExec(`DELETE FROM client_sites WHERE id = ${sqlValue(site.id)};`);
        recordSecurityEvent(req, "site_deleted", { user, success: true, detail: `${site.siteCode} - ${site.name}` });
        send(res, 200, { ok: true, deleted: true });
        return;
      }
      sqliteExec(`UPDATE client_sites SET active = 0, updatedAt = ${sqlValue(now)} WHERE id = ${sqlValue(site.id)};`);
      addDossierEvent("site", site.id, user, "Archivage site", `${site.siteCode} - ${site.name}`);
      recordSecurityEvent(req, "site_archived", { user, success: true, detail: `${site.siteCode} - ${site.name}` });
      send(res, 200, { ok: true, site: { ...site, active: false, updatedAt: now } });
      return;
    }

    if (pathname === "/api/equipment-assets" && req.method === "GET") {
      if (isClientPortalUser(user)) {
        const context = portalContextFor(user, url.searchParams.get("clientId") || "");
        send(res, 200, { assets: context ? portalAssetRows(context) : [] });
        return;
      }
      const includeArchived = canManageDirectionScope(user) && url.searchParams.get("includeArchived") === "1";
      if (paginationRequested(url.searchParams)) {
        const { page, limit, offset } = parsePagination(url.searchParams, 50, 250);
        const conditions = [];
        if (!includeArchived) conditions.push("a.active = 1");
        const clientId = String(url.searchParams.get("clientId") || "").trim();
        if (clientId && clientId !== "all") conditions.push(`(a.clientId = ${sqlValue(clientId)} OR c.id = ${sqlValue(clientId)})`);
        const siteId = String(url.searchParams.get("siteId") || "").trim();
        if (siteId && siteId !== "all") conditions.push(`(a.siteId = ${sqlValue(siteId)} OR s.id = ${sqlValue(siteId)})`);
        const status = String(url.searchParams.get("status") || "").trim();
        if (status && status !== "all") conditions.push(`(a.state = ${sqlValue(status)} OR a.deploymentStatus = ${sqlValue(status)})`);
        const searchSql = likeSearchSql(["a.assetCode", "a.clientName", "a.siteAddress", "a.equipmentType", "a.equipmentFamily", "a.capacity", "a.brand", "a.serialNumber", "c.name", "s.name"], url.searchParams.get("search"));
        if (searchSql) conditions.push(searchSql);
        const where = combineWhere(conditions);
        const total = sqliteGet(`
          SELECT COUNT(*) AS count
          FROM equipment_assets a
          LEFT JOIN clients c ON c.id = a.clientId
          LEFT JOIN client_sites s ON s.id = a.siteId
          ${where};
        `)?.count || 0;
        const assets = sqliteAll(`
          SELECT ${equipmentListSqlColumns("a")}, c.name AS linkedClientName, s.name AS linkedSiteName, s.siteCode AS linkedSiteCode
          FROM equipment_assets a
          LEFT JOIN clients c ON c.id = a.clientId
          LEFT JOIN client_sites s ON s.id = a.siteId
          ${where}
          ORDER BY a.active DESC, a.clientName ASC, a.siteAddress ASC, a.assetCode ASC
          LIMIT ${limit} OFFSET ${offset};
        `).map(stripEquipmentAssetForList);
        send(res, 200, { assets, pagination: paginationMeta(total, page, limit) });
        return;
      }
      const where = includeArchived ? "" : "WHERE a.active = 1";
      const assets = sqliteAll(`
        SELECT ${equipmentListSqlColumns("a")}, c.name AS linkedClientName, s.name AS linkedSiteName, s.siteCode AS linkedSiteCode
        FROM equipment_assets a
        LEFT JOIN clients c ON c.id = a.clientId
        LEFT JOIN client_sites s ON s.id = a.siteId
        ${where}
        ORDER BY a.active DESC, a.clientName ASC, a.siteAddress ASC, a.assetCode ASC;
      `).map(stripEquipmentAssetForList);
      send(res, 200, { assets });
      return;
    }

    if (pathname === "/api/equipment-assets/qr-labels.pdf" && req.method === "GET") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Impression QR reservee au commercial et a la direction" });
        return;
      }
      const assets = selectAssetsForQrLabels(url);
      const pdf = renderQrLabelsPdf(assets, req);
      sendPdf(res, pdf, "SCR-QR-OL125-test.pdf");
      return;
    }

    if (pathname === "/api/equipment-assets/bulk" && req.method === "POST") {
      if (!canUseFieldOperations(user)) {
        send(res, 403, { error: "Acces equipements interdit pour ce role" });
        return;
      }
      const result = createBulkEquipmentAssets(await readBody(req), user, req);
      send(res, 201, result);
      return;
    }

    if (pathname === "/api/equipment-assets/import-roadbook" && req.method === "POST") {
      if (!canUseFieldOperations(user)) {
        send(res, 403, { error: "Acces import equipements interdit pour ce role" });
        return;
      }
      const result = importRoadBookEquipmentAssets(await readBody(req), user, req);
      send(res, 201, result);
      return;
    }

    if (pathname === "/api/equipment-assets" && req.method === "POST") {
      if (!canUseFieldOperations(user)) {
        send(res, 403, { error: "Acces equipements interdit pour ce role" });
        return;
      }
      const asset = buildEquipmentAsset(await readBody(req), user);
      const duplicate = sqliteGet(`SELECT id FROM equipment_assets WHERE assetCode = ${sqlValue(asset.assetCode)};`);
      if (duplicate) {
        send(res, 409, { error: "Code equipement deja existant" });
        return;
      }
      insertEquipmentAsset(asset);
      addDossierEvent("equipment", asset.id, user, "Creation equipement", `${asset.assetCode} - ${asset.clientName}`);
      send(res, 201, { asset });
      return;
    }

    if (pathname === "/api/equipment-identification" && req.method === "POST") {
      if (!canManageDirectionScope(user)) {
        send(res, 403, { error: "Correction de l'identification réservée à la Direction et aux administrateurs." });
        return;
      }
      try {
        const body = await readBody(req);
        const existing = sqliteGet(`SELECT * FROM equipment_assets WHERE id = ${sqlValue(body.assetId)};`);
        if (!existing) throw new Error("Équipement introuvable");
        const asset = correctEquipmentIdentification(normalizeEquipmentAsset(existing), body, user);
        insertEquipmentAsset(asset);
        addDossierEvent("equipment", asset.id, user, "Correction identification", `${existing.assetCode} -> ${asset.assetCode}`);
        send(res, 200, { asset });
      } catch (error) { send(res, 400, { error: error.message }); }
      return;
    }

    if (pathname.startsWith("/api/equipment-assets/") && pathname !== "/api/equipment-assets/lookup" && req.method === "PATCH") {
      if (!canUseFieldOperations(user)) {
        send(res, 403, { error: "Acces equipements interdit pour ce role" });
        return;
      }
      const code = normalizeAssetCode(decodeURIComponent(pathname.slice("/api/equipment-assets/".length)));
      const existingRow = code ? sqliteGet(`SELECT * FROM equipment_assets WHERE assetCode = ${sqlValue(code)} OR id = ${sqlValue(code)};`) : null;
      if (!existingRow) {
        send(res, 404, { error: "Equipement introuvable" });
        return;
      }
      const existing = normalizeEquipmentAsset(existingRow);
      const body = await readBody(req);
      const asset = buildEquipmentAsset({
        ...existing,
        ...body,
        technicalData: { ...existing.technicalData, ...(body.technicalData || {}) },
        id: existing.id,
        assetCode: existing.assetCode,
        createdAt: existing.createdAt,
        active: existing.active
      }, user);
      asset.technicalData = { ...asset.technicalData, previousCodes: existing.technicalData.previousCodes || [], sectorCode: existing.technicalData.sectorCode || "", clientNumber: existing.technicalData.clientNumber || "", identificationPrefix: existing.technicalData.identificationPrefix || "" };
      asset.qrCode = existing.qrCode;
      asset.qrUrl = existing.qrUrl;
      if (existing.technicalData.sectorCode && (asset.siteId !== existing.siteId || asset.clientId !== existing.clientId)) throw new Error("Utilisez Corriger l'identification pour changer le site d'un équipement affecté à un secteur.");
      insertEquipmentAsset(asset);
      addDossierEvent("equipment", asset.id, user, "Mise a jour equipement", `${asset.assetCode} - ${asset.clientName}`);
      send(res, 200, { asset });
      return;
    }

    if (pathname.startsWith("/api/equipment-assets/") && pathname !== "/api/equipment-assets/lookup" && req.method === "DELETE") {
      if (!canManageDirectionScope(user)) {
        send(res, 403, { error: "Seule la Direction peut supprimer ou archiver un equipement" });
        return;
      }
      const code = normalizeAssetCode(decodeURIComponent(pathname.slice("/api/equipment-assets/".length)));
      const assetRow = code ? sqliteGet(`SELECT * FROM equipment_assets WHERE assetCode = ${sqlValue(code)} OR id = ${sqlValue(code)};`) : null;
      if (!assetRow) {
        send(res, 404, { error: "Equipement introuvable" });
        return;
      }
      const asset = normalizeEquipmentAsset(assetRow);
      const body = await readBody(req);
      const confirmCode = normalizeAssetCode(body.confirmCode || "");
      if (confirmCode !== asset.assetCode) {
        send(res, 400, { error: `Confirmation requise: saisissez ${asset.assetCode}` });
        return;
      }
      const now = new Date().toISOString();
      sqliteExec(`
        UPDATE equipment_assets
        SET active = 0, updatedAt = ${sqlValue(now)}
        WHERE id = ${sqlValue(asset.id)};
      `);
      addDossierEvent("equipment", asset.id, user, "Archivage equipement", `${asset.assetCode} - ${asset.clientName}`);
      recordSecurityEvent(req, "equipment_archived", { user, success: true, detail: `${asset.assetCode} - ${asset.clientName}` });
      send(res, 200, { ok: true, asset: { ...asset, active: false, updatedAt: now } });
      return;
    }

    if (pathname.startsWith("/api/equipment-assets/") && pathname.endsWith("/reports") && req.method === "GET") {
      if (!["manager", "admin", "super_admin", "technician"].includes(userBaseRole(user))) { send(res, 403, { error: "Accès interdit" }); return; }
      const id = decodeURIComponent(pathname.slice("/api/equipment-assets/".length, -"/reports".length));
      const row = sqliteGet(`SELECT * FROM equipment_assets WHERE id = ${sqlValue(id)};`);
      if (!row) { send(res, 404, { error: "Équipement introuvable" }); return; }
      const asset = normalizeEquipmentAsset(row);
      const codes = [asset.assetCode, ...(asset.technicalData.previousCodes || [])];
      const rows = sqliteAll(`SELECT DISTINCT r.id, r.reportNumber, r.visitDate, r.status FROM reports r, json_each(r.equipmentItems) item WHERE (json_extract(item.value, '$.assetId') = ${sqlValue(id)} OR (COALESCE(json_extract(item.value, '$.assetId'), '') = '' AND COALESCE(json_extract(item.value, '$.assetCode'), json_extract(item.value, '$.reference')) IN (${sqlIn(codes)}))) ${isTechnician(user) ? `AND r.technicianId = ${sqlValue(user.id)}` : ""} ORDER BY r.visitDate DESC;`);
      send(res, 200, { reports: rows }); return;
    }

    if (pathname.startsWith("/api/equipment-assets/") && pathname !== "/api/equipment-assets/lookup" && req.method === "GET") {
      const code = normalizeAssetCode(decodeURIComponent(pathname.slice("/api/equipment-assets/".length)));
      const asset = code ? sqliteGet(`SELECT * FROM equipment_assets WHERE assetCode = ${sqlValue(code)} OR upper(id) = ${sqlValue(code)} OR EXISTS (SELECT 1 FROM json_each(equipment_assets.technicalData, '$.previousCodes') WHERE value = ${sqlValue(code)});`) : null;
      if (!asset) {
        send(res, 404, { error: "Equipement introuvable" });
        return;
      }
      send(res, 200, { asset: normalizeEquipmentAsset(asset) });
      return;
    }

    if (pathname === "/api/scr-qr/bootstrap" && req.method === "GET") {
      const clients = sqliteAll("SELECT * FROM clients WHERE active = 1 ORDER BY name ASC;").map(normalizeClient);
      const sites = sqliteAll(`
        SELECT s.*, c.name AS clientName
        FROM client_sites s
        LEFT JOIN clients c ON c.id = s.clientId
        WHERE s.active = 1
        ORDER BY c.name ASC, s.name ASC;
      `).map(normalizeClientSite);
      const assets = sqliteAll(`
        SELECT ${equipmentListSqlColumns("a")}, c.name AS linkedClientName, s.name AS linkedSiteName, s.siteCode AS linkedSiteCode
        FROM equipment_assets a
        LEFT JOIN clients c ON c.id = a.clientId
        LEFT JOIN client_sites s ON s.id = a.siteId
        WHERE a.active = 1
        ORDER BY a.clientName ASC, a.siteAddress ASC, a.assetCode ASC;
      `).map(stripEquipmentAssetForList);
      send(res, 200, { user, clients, sites, assets, generatedAt: new Date().toISOString() });
      return;
    }

    if (pathname === "/api/scr-qr/interventions" && req.method === "POST") {
      if (!["technician", "manager", "admin", "super_admin"].includes(userBaseRole(user))) {
        send(res, 403, { error: "Acces intervention terrain interdit pour ce role" });
        return;
      }
      const body = await readBody(req);
      const assetCode = normalizeAssetCode(body.assetCode || "");
      const assetId = String(body.assetId || "").trim();
      const assetRow = sqliteGet(`
        SELECT * FROM equipment_assets
        WHERE active = 1
          AND (
            id = ${sqlValue(assetId)}
            OR assetCode = ${sqlValue(assetCode)}
          )
        LIMIT 1;
      `);
      if (!assetRow) {
        send(res, 404, { error: "Equipement central introuvable" });
        return;
      }
      const clientSyncId = String(body.clientSyncId || "").trim();
      if (clientSyncId && /^[a-zA-Z0-9_-]{12,80}$/.test(clientSyncId)) {
        const existingReport = sqliteGet(`SELECT * FROM reports WHERE id = ${sqlValue(clientSyncId)};`);
        if (existingReport) {
          send(res, 200, { report: stripReportFor(user, normalizeReport(existingReport)), duplicate: true });
          return;
        }
      }
      const asset = normalizeEquipmentAsset(assetRow);
      const visitDate = String(body.visitDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const interventionType = String(body.interventionType || "Controle terrain").trim().slice(0, 120);
      const finalState = String(body.finalState || asset.state || "Conforme").trim();
      const recommendation = String(body.recommendation || "").trim();
      const notes = String(body.notes || "").trim();
      const parts = Array.isArray(body.parts) ? body.parts.map((part) => String(part || "").trim()).filter(Boolean).slice(0, 20) : [];
      const terrainTypeDetails = cleanTypeDetails(body.typeDetails);
      const reportPhotos = cleanReportPhotoList(body.photos || [], 8);
      const legacyPhoto = cleanEquipmentPhoto(body.photo || "");
      const allReportPhotos = reportPhotos.length ? reportPhotos : (legacyPhoto ? [{ src: legacyPhoto, category: "control", caption: "Photo terrain", createdAt: "" }] : []);
      const photo = allReportPhotos[0]?.src || "";
      const significantPhoto = allReportPhotos.find((item) => ["anomaly", "before", "after", "proof"].includes(item.category))?.src || photo;
      const signature = String(body.signature || "").startsWith("data:image/") ? String(body.signature).slice(0, 900_000) : "";
      const technicianSignature = String(body.technicianSignature || "").startsWith("data:image/") ? String(body.technicianSignature).slice(0, 900_000) : "";
      const statusMap = {
        "Conforme": "conforme",
        "À corriger": "surveillance",
        "Maintenance requise": "anomalie",
        "Recharge requise": "anomalie",
        "Hors service": "critique",
        "À remplacer": "critique"
      };
      const actionMap = {
        "Aucune": "aucune",
        "Recharge": "recharge",
        "Remplacement": "remplacement",
        "Contrôle atelier": "correctif",
        "Réforme": "remplacement",
        "Épreuve hydraulique": "correctif",
        "Révision quinquennale": "correctif"
      };
      const reportTypeMap = {
        "Maintenance système FM-200": "maintenance",
        "Contrôle périodique": "maintenance",
        "Maintenance préventive": "maintenance",
        "Maintenance corrective": "correctif",
        "Déploiement": "deploiement",
        "Recharge": "maintenance",
        "Mise en service": "installation",
        "Livraison / remise client": "livraison",
        "Visite chantier": "visite_chantier",
        "Réforme": "correctif"
      };
      const checklist = body.checks && typeof body.checks === "object" && !Array.isArray(body.checks)
        ? Object.fromEntries(Object.entries(body.checks).map(([key, value]) => [
          key,
          String(value || "Conforme") === "Conforme" ? "OK" : "NOK"
        ]))
        : {};
      const hasNokChecklist = Object.values(checklist).some((value) => value === "NOK");
      const hasCorrectiveRecommendation = Boolean(recommendation && recommendation !== "Aucune");
      const nonConform = finalState !== "Conforme" || hasCorrectiveRecommendation || hasNokChecklist;
      const report = {
        id: clientSyncId && /^[a-zA-Z0-9_-]{12,80}$/.test(clientSyncId) ? clientSyncId : crypto.randomUUID(),
        technicianId: user.id,
        clientName: asset.clientName || String(body.clientName || "").trim(),
        clientEmail: "",
        siteAddress: asset.siteAddress || String(body.siteAddress || "").trim(),
        visitDate,
        reportNumber: nextReportNumber(),
        arrivalTime: cleanTime(body.arrivalTime),
        departureTime: cleanTime(body.departureTime),
        interventionStatus: "terminee",
        gpsLatitude: asset.latitude || "",
        gpsLongitude: asset.longitude || "",
        sourcePlanningId: "",
        reportType: reportTypeMap[interventionType] || "maintenance",
        status: "Soumis validation",
        summary: [
          `${interventionType} réalisé depuis SCR Code.`,
          `${asset.assetCode} - ${asset.equipmentFamily || asset.equipmentType || "Équipement"}.`,
          notes
        ].filter(Boolean).join(" "),
        anomalies: nonConform ? [
          `État final : ${finalState}.`,
          recommendation && recommendation !== "Aucune" ? `Recommandation: ${recommendation}.` : "",
          parts.length ? `Pièces remplacées/utilisées : ${parts.join(", ")}.` : ""
        ].filter(Boolean).join(" ") : "",
        recommendations: recommendation && recommendation !== "Aucune" ? recommendation : "",
        typeDetails: {
          ...terrainTypeDetails,
          source: "SCR Code",
          clientSyncId,
          interventionType,
          technician: String(body.technician || user.name || "").trim(),
          technicianSignature,
          clientRepresentative: String(body.clientRep || "").trim(),
          clientRole: String(body.clientRole || "").trim()
        },
        sectionFiles: {
          summary: photo && !nonConform ? [{ name: `Photo intervention ${asset.assetCode}`, type: "image/jpeg", dataUrl: photo }] : [],
          anomalies: significantPhoto && nonConform ? [{ name: `Photo anomalie ${asset.assetCode}`, type: "image/jpeg", dataUrl: significantPhoto }] : [],
          recommendations: []
        },
        anomalyItems: nonConform ? [{
          id: crypto.randomUUID(),
          equipmentRef: asset.assetCode,
          location: [asset.zone, asset.location].filter(Boolean).join(" - "),
          description: [`État final : ${finalState}`, notes].filter(Boolean).join(" - "),
          severity: ["Hors service", "À remplacer"].includes(finalState) ? "critique" : "moyenne",
          recommendation: recommendation && recommendation !== "Aucune" ? recommendation : "",
          priority: ["Hors service", "À remplacer"].includes(finalState) ? "critique" : "moyenne",
          dueDate: visitDate,
          responsible: "SCR",
          status: "ouverte",
          quoteRequired: ["Remplacement", "Recharge", "Contrôle atelier", "Réforme", "Épreuve hydraulique", "Révision quinquennale"].includes(recommendation),
          photo: significantPhoto || ""
        }] : [],
        equipmentItems: [{
          id: crypto.randomUUID(),
          assetId: asset.id,
          assetCode: asset.assetCode,
          reference: asset.assetCode,
          location: [asset.zone, asset.location].filter(Boolean).join(" - "),
          category: asset.category || asset.equipmentFamily || asset.equipmentType || "",
          model: [asset.brand, asset.capacity].filter(Boolean).join(" "),
          status: statusMap[finalState] || "conforme",
          action: actionMap[recommendation] || "aucune",
          notes,
          photo: significantPhoto || "",
          checklist
        }],
        photos: allReportPhotos.map(photo => ({ ...photo, equipmentRef: asset.assetCode })),
        signature,
        createdAt: new Date().toISOString()
      };
      insertReport(report);
      updateEquipmentAssetsFromReport(report, user);
      runReportWorkflowRules(report);
      upsertWorkflowTask({
        sourceType: "report",
        sourceId: report.id,
        createdByRule: "scr_code_report_validation",
        title: "Valider intervention SCR Code",
        detail: `${report.clientName} - ${report.reportNumber} - ${asset.assetCode}.`,
        assignedRole: "manager",
        priority: nonConform ? "haute" : "moyenne",
        dueDate: visitDate,
        actionView: "reports"
      });
      addDossierEvent("report", report.id, user, "Intervention SCR Code centralisee", `${report.reportNumber} - ${asset.assetCode}`);
      send(res, 201, { report: stripReportFor(user, report) });
      return;
    }

    if (pathname === "/api/equipment-assets/lookup" && req.method === "GET") {
      const code = url.searchParams.get("code") || "";
      const candidates = assetLookupCandidates(code);
      if (!candidates.length) {
        send(res, 400, { error: "Identifiant equipement obligatoire" });
        return;
      }
      const candidateSql = candidates.map(sqlValue).join(", ");
      let assetRow = sqliteGet(`
        SELECT *
        FROM equipment_assets
        WHERE active = 1
          AND (assetCode IN (${candidateSql}) OR id IN (${candidateSql}) OR qrCode IN (${candidateSql}) OR qrUrl IN (${candidateSql}))
        LIMIT 1;
      `);
      if (!assetRow) {
        const lookupRows = sqliteAll(`SELECT id, assetCode, qrCode, qrUrl,
          json_object('previousCodes', json(CASE WHEN json_valid(technicalData)
            THEN COALESCE(json_extract(technicalData, '$.previousCodes'), '[]') ELSE '[]' END)) AS technicalData
          FROM equipment_assets WHERE active = 1;`);
        const matched = lookupRows.find((asset) => equipmentAssetMatchesLookup(asset, code));
        if (matched) assetRow = sqliteGet(`SELECT * FROM equipment_assets WHERE id = ${sqlValue(matched.id)} LIMIT 1;`);
      }
      if (!assetRow) {
        send(res, 200, { asset: null, lastWorkshop: null });
        return;
      }
      const asset = normalizeEquipmentAsset(assetRow);
      const lastWorkshop = sqliteGet(`
        SELECT w.*, u.name AS assignedName
        FROM workshop_items w
        LEFT JOIN users u ON u.id = w.assignedUserId
        WHERE w.equipmentAssetId = ${sqlValue(asset.id)}
        ORDER BY w.createdAt DESC
        LIMIT 1;
      `);
      const normalizedLastWorkshop = lastWorkshop ? normalizeWorkshopItem(lastWorkshop) : null;
      send(res, 200, { asset, lastWorkshop: normalizedLastWorkshop ? stripWorkshopFor(user, normalizedLastWorkshop) : null });
      return;
    }

    if (pathname === "/api/workshop-orders" && req.method === "POST") {
      if (!canManageDirectionScope(user)) {
        send(res, 403, { error: "La réception et l’ajout d’équipements en atelier sont réservés à la Direction et aux administrateurs." });
        return;
      }
      const body = await readBody(req);
      const { order, items } = workshopWriteTransaction(() => {
        const batch = buildWorkshopOrderBatch(body, user);
        insertWorkshopOrder(batch.order);
        batch.items.forEach((item, index) => {
          insertWorkshopOrderItem(item);
          updateEquipmentAssetHistory(batch.assets[index], { workOrderNumber: batch.order.orderNumber, status: item.status }, user, batch.order.createdAt);
        });
        addDossierEvent("workshop", batch.order.id, user, "Reception atelier par lot", `${batch.order.orderNumber} - ${batch.order.clientName} - ${batch.items.length} equipement(s)`);
        return batch;
      });
      send(res, 201, { order: getWorkshopOrdersFor(user).find((entry) => entry.id === order.id) || { ...order, items } });
      return;
    }

    if (pathname === "/api/workshop-pickups" && req.method === "GET") {
      if (!canUseWorkshop(user)) {
        send(res, 403, { error: "Acces atelier interdit pour ce role" });
        return;
      }
      const rows = url.searchParams.get("summary") === "1"
        ? sqliteAll("SELECT id, pickupNumber, clientName, siteAddress, pickupDate FROM workshop_pickups WHERE clientSignature <> '' AND technicianSignature <> '' ORDER BY createdAt DESC;")
        : sqliteAll("SELECT * FROM workshop_pickups ORDER BY createdAt DESC LIMIT 100;").map(normalizeWorkshopPickup);
      send(res, 200, { pickups: rows });
      return;
    }

    if (pathname === "/api/workshop-pickups" && req.method === "POST") {
      if (!canUseWorkshop(user)) {
        send(res, 403, { error: "Acces atelier interdit pour ce role" });
        return;
      }
      const pickup = buildWorkshopPickup(await readBody(req), user);
      insertWorkshopPickup(pickup);
      addDossierEvent("workshop_pickup", pickup.id, user, "Decharge atelier signee", `${pickup.pickupNumber} - ${pickup.clientName} - ${pickup.items.length} equipement(s)`);
      upsertWorkflowTask({
        sourceType: "workshop_pickup",
        sourceId: pickup.id,
        createdByRule: "workshop_pickup_to_reception",
        title: "Réceptionner les équipements retirés",
        detail: `${pickup.pickupNumber} - ${pickup.clientName} - ${pickup.items.length} équipement(s) à réceptionner en atelier.`,
        assignedRole: "technician",
        priority: "haute",
        dueDate: pickup.pickupDate,
        actionView: "workshop"
      });
      send(res, 201, { pickup: normalizeWorkshopPickup(pickup), printUrl: `/api/workshop-pickups/${encodeURIComponent(pickup.id)}/print?print=1` });
      return;
    }

    if (pathname.startsWith("/api/workshop-pickups/") && pathname.endsWith("/print") && req.method === "GET") {
      if (!canUseWorkshop(user)) {
        send(res, 403, { error: "Acces atelier interdit pour ce role" });
        return;
      }
      const pickupId = decodeURIComponent(pathname.slice("/api/workshop-pickups/".length, -"/print".length));
      const pickup = sqliteGet(`SELECT * FROM workshop_pickups WHERE id = ${sqlValue(pickupId)};`);
      if (!pickup) {
        send(res, 404, { error: "Bon de prise en charge introuvable" });
        return;
      }
      sendHtml(res, 200, renderWorkshopPickupPrintHtml(normalizeWorkshopPickup(pickup), url.searchParams.get("print") === "1"));
      return;
    }

    const workshopBulkMatch = pathname.match(/^\/api\/workshop-orders\/([^/]+)\/bulk-status$/);
    if (workshopBulkMatch && req.method === "POST") {
      if (!canUseWorkshop(user)) {
        send(res, 403, { error: "Acces atelier interdit pour ce role" });
        return;
      }
      const orderId = decodeURIComponent(workshopBulkMatch[1]);
      const order = sqliteGet(`SELECT * FROM workshop_orders WHERE id = ${sqlValue(orderId)} AND archived = 0;`);
      if (!order) {
        send(res, 404, { error: "Ordre atelier introuvable" });
        return;
      }
      const body = await readBody(req);
      const status = String(body.status || "").trim();
      if (!workshopStatuses.includes(status)) {
        send(res, 400, { error: "Statut atelier invalide" });
        return;
      }
      const itemIds = Array.isArray(body.itemIds) ? body.itemIds.map((id) => String(id || "").trim()).filter(Boolean) : [];
      if (!itemIds.length) {
        send(res, 400, { error: "Selectionnez au moins un equipement" });
        return;
      }
      const now = new Date().toISOString();
      const observations = String(body.observations || "").trim().slice(0, 500);
      const assignedUserId = String(body.assignedUserId || "").trim();
      const placeholders = itemIds.map(sqlValue).join(",");
      const rows = sqliteAll(`SELECT * FROM workshop_order_items WHERE orderId = ${sqlValue(orderId)} AND id IN (${placeholders});`).map(normalizeWorkshopOrderItem);
      if (!rows.length) {
        send(res, 404, { error: "Aucun equipement selectionne dans cet ordre" });
        return;
      }
      if (rows.length !== new Set(itemIds).size) throw new Error("Certains equipements selectionnes ne sont plus disponibles dans ce lot.");
      rows.forEach(item => {
        if (isTechnician(user) && item.assignedUserId && item.assignedUserId !== user.id) throw new Error(`Equipement ${item.equipmentCode} non affecte a ce technicien`);
        if (assignedUserId && !canSeeCommercial(user)) throw new Error("Affectation reservee au responsable atelier.");
        assertWorkshopCompletion(item, { ...item, status }, user);
      });
      rows.forEach((item) => {
        if (isTechnician(user) && item.assignedUserId && item.assignedUserId !== user.id) {
          throw new Error(`Equipement ${item.equipmentCode} non affecte a ce technicien`);
        }
        const nextItem = {
          ...item,
          status,
          assignedUserId: assignedUserId || item.assignedUserId,
          history: [...(item.history || []), {
            at: now,
            by: user.email,
            action: `Action groupee: ${workshopStatusLabel(status)}`,
            workOrderNumber: order.orderNumber,
            observations
          }].slice(-80),
          updatedAt: now
        };
        insertWorkshopOrderItem(nextItem);
        if (nextItem.legacyWorkshopItemId) {
          const legacy = sqliteGet(`SELECT * FROM workshop_items WHERE id = ${sqlValue(nextItem.legacyWorkshopItemId)};`);
          if (legacy) {
            const normalizedLegacy = normalizeWorkshopItem(legacy);
            insertWorkshopItem({
              ...normalizedLegacy,
              status,
              assignedUserId: nextItem.assignedUserId || normalizedLegacy.assignedUserId,
              history: [...(normalizedLegacy.history || []), {
                at: now,
                by: user.email,
                status,
                action: `Action groupee lot ${order.orderNumber}`
              }].slice(-80),
              updatedAt: now
            });
          }
        }
        updateEquipmentAssetHistoryById(nextItem.equipmentAssetId, { workOrderNumber: order.orderNumber, status }, user);
      });
      const refreshedItems = sqliteAll(`SELECT * FROM workshop_order_items WHERE orderId = ${sqlValue(orderId)};`).map(normalizeWorkshopOrderItem);
      const statusCounts = refreshedItems.reduce((acc, item) => {
        acc[item.status] = (acc[item.status] || 0) + 1;
        return acc;
      }, {});
      insertWorkshopOrder({
        ...normalizeWorkshopOrder(order),
        status: workshopOrderStatusFromCounts(statusCounts),
        history: [...parseJsonField(order.history, []), {
          at: now,
          by: user.email,
          action: `Action groupee: ${workshopStatusLabel(status)}`,
          count: rows.length,
          observations
        }].slice(-80),
        updatedAt: now
      });
      send(res, 200, { ok: true, order: getWorkshopOrdersFor(user).find((entry) => entry.id === orderId) });
      return;
    }

    const workshopAssignMatch = pathname.match(/^\/api\/workshop-orders\/([^/]+)\/bulk-assign$/);
    if (workshopAssignMatch && req.method === "POST") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Seule la Direction ou un responsable autorise peut affecter un technicien" });
        return;
      }
      const orderId = decodeURIComponent(workshopAssignMatch[1]);
      const order = sqliteGet(`SELECT * FROM workshop_orders WHERE id = ${sqlValue(orderId)} AND archived = 0;`);
      if (!order) {
        send(res, 404, { error: "Ordre atelier introuvable" });
        return;
      }
      const body = await readBody(req);
      const assignedUserId = String(body.assignedUserId || "").trim();
      const technician = sqliteGet(`SELECT * FROM users WHERE id = ${sqlValue(assignedUserId)} AND active = 1;`);
      if (!technician || !isTechnician(technician)) {
        send(res, 400, { error: "Technicien introuvable ou inactif" });
        return;
      }
      const itemIds = Array.isArray(body.itemIds) ? body.itemIds.map((id) => String(id || "").trim()).filter(Boolean) : [];
      if (!itemIds.length) {
        send(res, 400, { error: "Selectionnez au moins un equipement" });
        return;
      }
      const now = new Date().toISOString();
      const placeholders = itemIds.map(sqlValue).join(",");
      const rows = sqliteAll(`SELECT * FROM workshop_order_items WHERE orderId = ${sqlValue(orderId)} AND id IN (${placeholders});`).map(normalizeWorkshopOrderItem);
      if (!rows.length) {
        send(res, 404, { error: "Aucun equipement selectionne dans cet ordre" });
        return;
      }
      rows.forEach((item) => {
        const nextItem = {
          ...item,
          assignedUserId,
          history: [...(item.history || []), {
            at: now,
            by: user.email,
            action: `Affectation technicien: ${technician.name}`,
            workOrderNumber: order.orderNumber
          }].slice(-80),
          updatedAt: now
        };
        insertWorkshopOrderItem(nextItem);
        if (nextItem.legacyWorkshopItemId) {
          const legacy = sqliteGet(`SELECT * FROM workshop_items WHERE id = ${sqlValue(nextItem.legacyWorkshopItemId)};`);
          if (legacy) {
            const normalizedLegacy = normalizeWorkshopItem(legacy);
            insertWorkshopItem({
              ...normalizedLegacy,
              assignedUserId,
              history: [...(normalizedLegacy.history || []), {
                at: now,
                by: user.email,
                action: `Affectation technicien lot ${order.orderNumber}`,
                assignedUserId
              }].slice(-80),
              updatedAt: now
            });
          }
        }
        updateEquipmentAssetHistoryById(nextItem.equipmentAssetId, { workOrderNumber: order.orderNumber, status: nextItem.status, assignedUserId }, user);
      });
      insertWorkshopOrder({
        ...normalizeWorkshopOrder(order),
        history: [...parseJsonField(order.history, []), {
          at: now,
          by: user.email,
          action: `Affectation technicien: ${technician.name}`,
          count: rows.length
        }].slice(-80),
        updatedAt: now
      });
      send(res, 200, { ok: true, order: getWorkshopOrdersFor(user).find((entry) => entry.id === orderId) });
      return;
    }

    const workshopOrderItemMatch = pathname.match(/^\/api\/workshop-order-items\/([^/]+)$/);
    if (workshopOrderItemMatch && req.method === "PATCH") {
      if (!canUseWorkshop(user)) {
        send(res, 403, { error: "Acces atelier interdit pour ce role" });
        return;
      }
      const itemId = decodeURIComponent(workshopOrderItemMatch[1]);
      const row = sqliteGet(`SELECT * FROM workshop_order_items WHERE id = ${sqlValue(itemId)};`);
      if (!row) {
        send(res, 404, { error: "Equipement atelier introuvable" });
        return;
      }
      const existingItem = normalizeWorkshopOrderItem(row);
      if (isTechnician(user) && existingItem.assignedUserId && existingItem.assignedUserId !== user.id) {
        send(res, 403, { error: "Equipement atelier non affecte a ce technicien" });
        return;
      }
      const orderRow = sqliteGet(`SELECT * FROM workshop_orders WHERE id = ${sqlValue(existingItem.orderId)} AND archived = 0;`);
      if (!orderRow) {
        send(res, 404, { error: "Ordre atelier introuvable" });
        return;
      }
      const body = await readBody(req);
      const now = new Date().toISOString();
      const status = workshopStatuses.includes(String(body.status || existingItem.status))
        ? String(body.status || existingItem.status)
        : existingItem.status;
      const nextItem = {
        ...existingItem,
        status,
        diagnostic: String(body.diagnostic ?? existingItem.diagnostic ?? "").trim().slice(0, 4000),
        operations: String(body.operations ?? existingItem.operations ?? "").trim().slice(0, 4000),
        partsUsed: String(body.partsUsed ?? existingItem.partsUsed ?? "").trim().slice(0, 3000),
        testsDone: String(body.testsDone ?? existingItem.testsDone ?? "").trim().slice(0, 3000),
        finalControl: String(body.finalControl ?? existingItem.finalControl ?? "").trim().slice(0, 3000),
        history: [...(existingItem.history || []), {
          at: now,
          by: user.email,
          status,
          action: "Traitement atelier equipement",
          workOrderNumber: orderRow.orderNumber
        }].slice(-80),
        updatedAt: now
      };
      assertWorkshopCompletion(existingItem, nextItem, user);
      insertWorkshopOrderItem(nextItem);
      if (nextItem.legacyWorkshopItemId) {
        const legacy = sqliteGet(`SELECT * FROM workshop_items WHERE id = ${sqlValue(nextItem.legacyWorkshopItemId)};`);
        if (legacy) {
          const normalizedLegacy = normalizeWorkshopItem(legacy);
          insertWorkshopItem({
            ...normalizedLegacy,
            status,
            diagnostic: nextItem.diagnostic,
            operations: nextItem.operations,
            partsUsed: nextItem.partsUsed,
            testsDone: nextItem.testsDone,
            finalControl: nextItem.finalControl,
            history: [...(normalizedLegacy.history || []), {
              at: now,
              by: user.email,
              status,
              action: `Traitement depuis lot ${orderRow.orderNumber}`
            }].slice(-80),
            updatedAt: now
          });
        }
      }
      const refreshedItems = sqliteAll(`SELECT * FROM workshop_order_items WHERE orderId = ${sqlValue(nextItem.orderId)};`).map(normalizeWorkshopOrderItem);
      const statusCounts = refreshedItems.reduce((acc, item) => {
        acc[item.status] = (acc[item.status] || 0) + 1;
        return acc;
      }, {});
      insertWorkshopOrder({
        ...normalizeWorkshopOrder(orderRow),
        status: workshopOrderStatusFromCounts(statusCounts),
        history: [...parseJsonField(orderRow.history, []), {
          at: now,
          by: user.email,
          action: `Traitement equipement ${nextItem.equipmentCode}: ${workshopStatusLabel(status)}`
        }].slice(-80),
        updatedAt: now
      });
      updateEquipmentAssetHistoryById(nextItem.equipmentAssetId, {
        workOrderNumber: orderRow.orderNumber,
        status,
        diagnostic: nextItem.diagnostic,
        operations: nextItem.operations
      }, user);
      send(res, 200, {
        ok: true,
        item: stripWorkshopOrderFor(user, { items: [nextItem] }).items[0],
        order: getWorkshopOrdersFor(user).find((entry) => entry.id === nextItem.orderId)
      });
      return;
    }

    if (pathname === "/api/workshop" && req.method === "GET") {
      const rows = isTechnician(user)
        ? sqliteAll(`SELECT w.*, u.name AS assignedName FROM workshop_items w LEFT JOIN users u ON u.id = w.assignedUserId WHERE w.assignedUserId = ${sqlValue(user.id)} ORDER BY w.updatedAt DESC;`)
        : sqliteAll("SELECT w.*, u.name AS assignedName FROM workshop_items w LEFT JOIN users u ON u.id = w.assignedUserId ORDER BY w.updatedAt DESC;");
      const items = rows.map(normalizeWorkshopItem).map((item) => stripWorkshopFor(user, item));
      const orders = getWorkshopOrdersFor(user);
      const technicians = canSeeCommercial(user)
        ? sqliteAll("SELECT id, name, role FROM users WHERE active = 1 ORDER BY name;").filter(isTechnician).map(({ id, name }) => ({ id, name }))
        : [];
      send(res, 200, { items, orders, technicians, orderItems: orders.flatMap((order) => order.items || []) });
      return;
    }

    if (pathname === "/api/workshop" && req.method === "POST") {
      if (!canManageDirectionScope(user)) {
        send(res, 403, { error: "La réception et l’ajout d’équipements en atelier sont réservés à la Direction et aux administrateurs." });
        return;
      }
      const item = buildWorkshopItem(await readBody(req), null, user);
      const openOrder = findOpenWorkshopOrder(item.equipmentAssetId);
      if (openOrder) {
        send(res, 409, { error: `Cet equipement est deja en atelier sur l'ordre ${openOrder.workOrderNumber}` });
        return;
      }
      insertWorkshopItem(item);
      adjustStockForWorkshopParts(null, item, user);
      addDossierEvent("workshop", item.id, user, "Reception atelier", `${item.workOrderNumber} - ${item.equipmentType} ${item.equipmentId || ""}`);
      updateEquipmentAssetHistoryById(item.equipmentAssetId, item, user);
      runWorkshopWorkflowRules(item);
      send(res, 201, { item: stripWorkshopFor(user, item) });
      return;
    }

    if (pathname.startsWith("/api/workshop/") && pathname.endsWith("/print") && req.method === "GET") {
      const itemId = decodeURIComponent(pathname.slice("/api/workshop/".length, -"/print".length));
      const item = getVisibleWorkshopItem(itemId, user);
      if (!item) {
        send(res, 404, { error: "Ordre atelier introuvable" });
        return;
      }
      sendHtml(res, 200, renderWorkshopPrintHtml(item, url.searchParams.get("print") === "1"));
      return;
    }

    const workshopPhotoMatch = pathname.match(/^\/api\/workshop\/([^/]+)\/photo\/(before|after)\/(\d+)$/);
    if (workshopPhotoMatch && req.method === "GET") {
      const [, rawItemId, section, rawIndex] = workshopPhotoMatch;
      const item = getVisibleWorkshopItem(decodeURIComponent(rawItemId), user);
      if (!item) {
        send(res, 404, { error: "Ordre atelier introuvable" });
        return;
      }
      const photos = section === "before" ? item.beforePhotos : item.afterPhotos;
      const dataUrl = Array.isArray(photos) ? photos[Number(rawIndex)] : "";
      const image = dataUrlToImage(dataUrl);
      if (!image) {
        send(res, 404, { error: "Photo atelier introuvable ou illisible" });
        return;
      }
      sendBinary(res, image.buffer, image.type);
      return;
    }

    if (pathname.startsWith("/api/workshop/") && req.method === "PATCH") {
      const itemId = decodeURIComponent(pathname.slice("/api/workshop/".length));
      const existing = sqliteGet(`SELECT * FROM workshop_items WHERE id = ${sqlValue(itemId)};`);
      if (!existing) {
        send(res, 404, { error: "Ordre atelier introuvable" });
        return;
      }
      const normalized = normalizeWorkshopItem(existing);
      if (isTechnician(user) && normalized.assignedUserId !== user.id) {
        send(res, 403, { error: "Equipement atelier non affecte a ce technicien" });
        return;
      }
      const item = buildWorkshopItem(await readBody(req), normalized, user);
      insertWorkshopItem(item);
      adjustStockForWorkshopParts(normalized, item, user);
      addDossierEvent("workshop", item.id, user, "Mise a jour atelier", `${item.workOrderNumber}: ${workshopStatusLabel(normalized.status)} -> ${workshopStatusLabel(item.status)}`);
      updateEquipmentAssetHistoryById(item.equipmentAssetId, item, user);
      runWorkshopWorkflowRules(item);
      send(res, 200, { item: stripWorkshopFor(user, item) });
      return;
    }

    if (pathname.startsWith("/api/workshop/") && pathname.endsWith("/opportunity") && req.method === "POST") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const itemId = decodeURIComponent(pathname.slice("/api/workshop/".length, -"/opportunity".length));
      const existing = sqliteGet(`SELECT * FROM workshop_items WHERE id = ${sqlValue(itemId)};`);
      if (!existing) {
        send(res, 404, { error: "Ordre atelier introuvable" });
        return;
      }
      const item = normalizeWorkshopItem(existing);
      const now = new Date().toISOString();
      const opportunity = {
        id: crypto.randomUUID(),
        client: item.clientName,
        contactEmail: "",
        sourceReportId: "",
        status: "A chiffrer",
        amount: 0,
        margin: 0,
        invoiceStatus: "Non facture",
        payment: "En attente",
        nextFollowUp: "",
        notes: buildWorkshopOpportunityNotes(item),
        createdAt: now,
        updatedAt: now
      };
      insertOpportunity(opportunity);
      insertWorkshopItem({ ...item, opportunityCreated: true, updatedAt: now, history: [...item.history, { at: now, by: user.email, action: "Opportunite commerciale creee depuis atelier", status: item.status }] });
      send(res, 201, { opportunity });
      return;
    }

    if (pathname === '/api/crm/team' || pathname === '/api/crm/tasks' || pathname.startsWith('/api/crm/opportunities/')) {
      await handleCrmApi(req, res, user, pathname); return;
    }
    if (pathname === "/api/commercial" && req.method === "GET") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      send(res, 200, { opportunities: sqliteAll("SELECT * FROM opportunities ORDER BY updatedAt DESC, client ASC;") });
      return;
    }

    if (pathname === "/api/commercial" && req.method === "POST") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const payload = validateOpportunityPayload(await readBody(req));
      validateCrmOwner(payload.crm);
      const now = new Date().toISOString();
      const opportunity = { id: crypto.randomUUID(), ...payload, createdAt: now, updatedAt: now };
      insertOpportunity(opportunity);
      send(res, 201, { opportunity });
      return;
    }

    if (pathname.startsWith("/api/commercial/") && req.method === "PATCH") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const opportunityId = decodeURIComponent(pathname.slice("/api/commercial/".length));
      const existing = sqliteGet(`SELECT * FROM opportunities WHERE id = ${sqlValue(opportunityId)};`);
      if (!existing) {
        send(res, 404, { error: "Opportunite introuvable" });
        return;
      }
      const payload = validateOpportunityPayload({ ...existing, ...await readBody(req) });
      validateCrmOwner(payload.crm);
      const updated = { ...existing, ...payload, updatedAt: new Date().toISOString() };
      insertOpportunity(updated);
      send(res, 200, { opportunity: updated });
      return;
    }

    if (pathname === "/api/commercial/from-report" && req.method === "POST") {
      if (!canSeeCommercial(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const { reportId } = await readBody(req);
      const report = getVisibleReport(String(reportId || ""), user);
      if (!report) {
        send(res, 404, { error: "Rapport introuvable" });
        return;
      }
      const now = new Date().toISOString();
      const opportunity = {
        id: crypto.randomUUID(),
        client: report.clientName,
        contactEmail: report.clientEmail || "",
        sourceReportId: report.id,
        status: "A chiffrer",
        amount: 0,
        margin: 0,
        invoiceStatus: "Non facture",
        payment: "En attente",
        nextFollowUp: "",
        notes: buildOpportunityNotes(report),
        createdAt: now,
        updatedAt: now
      };
      insertOpportunity(opportunity);
      send(res, 201, { opportunity });
      return;
    }

    if (pathname === "/api/catalog" && req.method === "GET") {
      if (!canAccessFinancialData(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const clientKey = url.searchParams.get("clientId") || url.searchParams.get("client") || "";
      send(res, 200, { items: clientKey ? applicableCatalogForClient(clientKey) : sqliteAll("SELECT * FROM catalog_items WHERE active = 1 ORDER BY category, name;").map(normalizeCatalogItem) });
      return;
    }

    if (pathname === "/api/catalog" && req.method === "POST") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Seule la comptabilite ou la Direction peut creer un article" });
        return;
      }
      const item = buildCatalogItem(await readBody(req));
      insertCatalogItem(item);
      recordSecurityEvent(req, "catalog_item_created", { user, success: true, detail: item.name });
      send(res, 201, { item: normalizeCatalogItem(item), items: sqliteAll("SELECT * FROM catalog_items WHERE active = 1 ORDER BY category, name;").map(normalizeCatalogItem) });
      return;
    }

    if (pathname.startsWith("/api/catalog/") && req.method === "PATCH") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Seule la comptabilite ou la Direction peut modifier un article" });
        return;
      }
      const itemId = decodeURIComponent(pathname.slice("/api/catalog/".length));
      const existing = sqliteGet(`SELECT * FROM catalog_items WHERE id = ${sqlValue(itemId)};`);
      if (!existing) {
        send(res, 404, { error: "Article introuvable" });
        return;
      }
      const item = buildCatalogItem(await readBody(req), normalizeCatalogItem(existing));
      insertCatalogItem(item);
      recordSecurityEvent(req, "catalog_item_updated", { user, success: true, detail: item.name });
      send(res, 200, { item: normalizeCatalogItem(item), items: sqliteAll("SELECT * FROM catalog_items WHERE active = 1 ORDER BY category, name;").map(normalizeCatalogItem) });
      return;
    }

    if (pathname === "/api/client-pricing" && req.method === "GET") {
      if (!canAccessFinancialData(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const clientId = String(url.searchParams.get("clientId") || "").trim();
      if (!clientId) {
        send(res, 400, { error: "Client obligatoire" });
        return;
      }
      const client = clientCommercialProfile(clientId);
      if (!client) {
        send(res, 404, { error: "Client introuvable" });
        return;
      }
      const prices = sqliteAll(`
        SELECT p.*, c.name AS catalogName, c.description AS catalogDescription, c.unit AS catalogUnit, c.price AS standardPrice
        FROM client_pricing p
        JOIN catalog_items c ON c.id = p.catalogItemId
        WHERE p.clientId = ${sqlValue(client.id)}
        ORDER BY c.name;
      `).map(normalizeClientPricing);
      send(res, 200, { client, prices, catalog: applicableCatalogForClient(client.id) });
      return;
    }

    if (pathname === "/api/client-pricing" && req.method === "POST") {
      if (!canAccessFinancialData(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const body = await readBody(req);
      const existing = sqliteGet(`
        SELECT * FROM client_pricing
        WHERE clientId = ${sqlValue(String(body.clientId || "").trim())}
          AND catalogItemId = ${sqlValue(String(body.catalogItemId || "").trim())}
        LIMIT 1;
      `);
      const price = buildClientPricing(body, existing ? normalizeClientPricing(existing) : null);
      insertClientPricing(price);
      addDossierEvent("client", price.clientId, user, "Tarif client mis a jour", `${price.catalogItemId} - ${price.price}`);
      send(res, existing ? 200 : 201, { price: normalizeClientPricing(price), catalog: applicableCatalogForClient(price.clientId) });
      return;
    }

    if (pathname === "/api/client-pricing" && req.method === "DELETE") {
      if (!canAccessFinancialData(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const body = await readBody(req);
      const clientId = String(body.clientId || "").trim();
      const catalogItemId = String(body.catalogItemId || "").trim();
      if (!clientId || !catalogItemId) {
        send(res, 400, { error: "Client et article obligatoires" });
        return;
      }
      const existing = sqliteGet(`
        SELECT * FROM client_pricing
        WHERE clientId = ${sqlValue(clientId)}
          AND catalogItemId = ${sqlValue(catalogItemId)}
        LIMIT 1;
      `);
      if (!existing) {
        send(res, 404, { error: "Aucun tarif client specifique a supprimer" });
        return;
      }
      sqliteExec(`
        DELETE FROM client_pricing
        WHERE clientId = ${sqlValue(clientId)}
          AND catalogItemId = ${sqlValue(catalogItemId)};
      `);
      addDossierEvent("client", clientId, user, "Tarif client supprime", catalogItemId);
      recordSecurityEvent(req, "client_pricing_deleted", { user, success: true, detail: `${clientId} - ${catalogItemId}` });
      send(res, 200, { ok: true, catalog: applicableCatalogForClient(clientId) });
      return;
    }

    if (pathname === "/api/spare-parts" && req.method === "GET") {
      if (!canUseStock(user)) {
        send(res, 403, { error: "Acces pieces detachees interdit pour ce role" });
        return;
      }
      const includePrices = canAccessAccounting(user) || canManageDirectionScope(user);
      send(res, 200, { parts: sqliteAll("SELECT * FROM spare_parts WHERE active = 1 ORDER BY designation;").map((part) => normalizeSparePart(part, includePrices)) });
      return;
    }

    if (pathname === '/api/stock-catalog-link' && req.method === 'POST') {
      if (!canAccessAccounting(user)) { send(res, 403, { error: 'Acces stock reserve a la comptabilite et direction' }); return; }
      const part = linkCatalogStock(await readBody(req));
      send(res, 200, { part: normalizeSparePart(part) });
      return;
    }

    if (pathname === "/api/spare-parts" && req.method === "POST") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces stock reserve a la comptabilite et direction" });
        return;
      }
      const part = buildSparePart(await readBody(req), null, user);
      insertSparePart(part);
      addDossierEvent("spare_part", part.id, user, "Creation piece detachee", `${part.reference} - ${part.designation}`);
      send(res, 201, { part: normalizeSparePart(part) });
      return;
    }

    if (pathname === "/api/dossier-events" && req.method === "GET") {
      if (!canAccessFinancialData(user)) {
        send(res, 403, { error: "Acces suivi dossiers interdit pour ce role" });
        return;
      }
      const dossierType = String(url.searchParams.get("dossierType") || "").trim();
      const dossierId = String(url.searchParams.get("dossierId") || "").trim();
      const where = dossierType && dossierId
        ? `WHERE dossierType = ${sqlValue(dossierType)} AND dossierId = ${sqlValue(dossierId)}`
        : "";
      send(res, 200, { events: sqliteAll(`SELECT * FROM dossier_events ${where} ORDER BY eventAt DESC LIMIT 80;`) });
      return;
    }

    if (pathname.startsWith("/api/spare-parts/") && req.method === "PATCH") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces stock reserve a la comptabilite et direction" });
        return;
      }
      const partId = decodeURIComponent(pathname.slice("/api/spare-parts/".length));
      const existing = sqliteGet(`SELECT * FROM spare_parts WHERE id = ${sqlValue(partId)};`);
      if (!existing) {
        send(res, 404, { error: "Piece detachee introuvable" });
        return;
      }
      const part = buildSparePart(await readBody(req), normalizeSparePart(existing), user);
      insertSparePart(part);
      addDossierEvent("spare_part", part.id, user, "Modification piece detachee", `${part.reference} - stock ${part.stockQty}`);
      send(res, 200, { part: normalizeSparePart(part) });
      return;
    }

    if (pathname === "/api/quotes" && req.method === "GET") {
      if (!canAccessFinancialData(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      if (paginationRequested(url.searchParams)) {
        const { page, limit, offset } = parsePagination(url.searchParams, 50, 200);
        const options = financialListOptions(url.searchParams, "quotes");
        const conditions = options.conditions;
        const status = String(url.searchParams.get("status") || "").trim();
        if (status && status !== "all") conditions.push(`status = ${sqlValue(status)}`);
        const searchSql = likeSearchSql(["quoteNumber", "client", "siteAddress", "subject", "clientReference", "contactEmail", "status"], url.searchParams.get("search"));
        if (searchSql) conditions.push(searchSql);
        const where = combineWhere(conditions);
        const total = sqliteGet(`SELECT COUNT(*) AS count FROM quotes ${where};`)?.count || 0;
        const quotes = sqliteAll(`
          SELECT * FROM quotes
          ${where}
          ORDER BY ${options.order}
          LIMIT ${limit} OFFSET ${offset};
        `).map(normalizeQuote);
        send(res, 200, { quotes: withQuotePayments(canManageDirectionScope(user) ? quotes : quotes.map(hideQuoteCosts)), clients: sqliteAll("SELECT DISTINCT client FROM quotes ORDER BY client COLLATE NOCASE;").map(row => row.client), pagination: paginationMeta(total, page, limit) });
        return;
      }
      const quotes = sqliteAll("SELECT * FROM quotes ORDER BY updatedAt DESC;").map(normalizeQuote);
      send(res, 200, { quotes: withQuotePayments(canManageDirectionScope(user) ? quotes : quotes.map(hideQuoteCosts)) });
      return;
    }

    if (pathname === "/api/quotes" && req.method === "POST") {
      if (!canAccessFinancialData(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const quote = buildQuote(await readBody(req), null, user);
      insertQuote(quote);
      addDossierEvent("quote", quote.id, user, "Devis cree", `${quote.quoteNumber} - ${quote.client}`);
      runQuoteWorkflowRules(quote);
      send(res, 201, { quote: canManageDirectionScope(user) ? quote : hideQuoteCosts(quote) });
      return;
    }

    if (pathname.startsWith("/api/quotes/") && pathname.endsWith("/revision") && req.method === "POST") {
      if (!canAccessFinancialData(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const quoteId = decodeURIComponent(pathname.slice("/api/quotes/".length, -"/revision".length));
      const source = sqliteGet(`SELECT * FROM quotes WHERE id = ${sqlValue(quoteId)};`);
      if (!source) { send(res, 404, { error: "Devis introuvable" }); return; }
      const quote = createQuoteRevision(normalizeQuote(source), user);
      send(res, 201, { quote: canManageDirectionScope(user) ? quote : hideQuoteCosts(quote) });
      return;
    }

    if (pathname.startsWith("/api/quotes/") && req.method === "PATCH" && !pathname.endsWith("/print")) {
      if (!canAccessFinancialData(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const quoteId = decodeURIComponent(pathname.slice("/api/quotes/".length));
      const existing = sqliteGet(`SELECT * FROM quotes WHERE id = ${sqlValue(quoteId)};`);
      if (!existing) {
        send(res, 404, { error: "Devis introuvable" });
        return;
      }
      const previous = normalizeQuote(existing);
      const quote = buildQuote({ ...previous, ...await readBody(req) }, previous, user);
      saveQuoteRevision(quote, previous, user);
      addDossierEvent("quote", quote.id, user, "Devis mis a jour", `${quote.quoteNumber}: ${normalizeQuote(existing).status} -> ${quote.status}`);
      runQuoteWorkflowRules(quote);
      send(res, 200, { quote: canManageDirectionScope(user) ? quote : hideQuoteCosts(quote) });
      return;
    }

    if (pathname.startsWith("/api/quotes/") && req.method === "DELETE") {
      if (!canManageDirectionScope(user)) {
        send(res, 403, { error: "Seule la Direction peut supprimer un devis" });
        return;
      }
      const quoteId = decodeURIComponent(pathname.slice("/api/quotes/".length));
      const existing = sqliteGet(`SELECT * FROM quotes WHERE id = ${sqlValue(quoteId)};`);
      if (!existing) {
        send(res, 404, { error: "Devis introuvable" });
        return;
      }
      if (sqliteGet(`SELECT quoteId FROM quote_revisions WHERE quoteId=${sqlValue(quoteId)} OR rootId=${sqlValue(quoteId)} OR sourceId=${sqlValue(quoteId)} LIMIT 1;`)) {
        send(res, 409, { error: "Un devis lie a une revision doit etre conserve. Archivez-le au lieu de le supprimer." });
        return;
      }
      sqliteExec(`DELETE FROM quotes WHERE id = ${sqlValue(quoteId)};`);
      recordSecurityEvent(req, "quote_deleted", { user, success: true, detail: quoteId });
      send(res, 200, { ok: true });
      return;
    }

    if (pathname.startsWith("/api/quotes/") && pathname.endsWith("/pdf") && req.method === "GET") {
      if (!canAccessFinancialData(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const quoteId = decodeURIComponent(pathname.slice("/api/quotes/".length, -"/pdf".length));
      const quote = sqliteGet(`SELECT * FROM quotes WHERE id = ${sqlValue(quoteId)};`);
      if (!quote) {
        send(res, 404, { error: "Devis introuvable" });
        return;
      }
      const normalizedQuote = normalizeQuote(quote);
      const updated = {
        ...normalizedQuote,
        history: [...(normalizedQuote.history || []), { at: new Date().toISOString(), by: user.email, oldStatus: normalizedQuote.status, newStatus: normalizedQuote.status, action: "PDF devis genere" }].slice(-80),
        updatedAt: new Date().toISOString()
      };
      insertQuote(updated);
      addDossierEvent("quote", updated.id, user, "PDF devis genere", updated.quoteNumber);
      sendPdf(res, renderQuotePdf(normalizedQuote), `${normalizedQuote.quoteNumber}.pdf`);
      return;
    }

    if (pathname.startsWith("/api/quotes/") && pathname.endsWith("/print") && req.method === "GET") {
      if (!canAccessFinancialData(user)) {
        send(res, 403, { error: "Acces commercial interdit pour ce role" });
        return;
      }
      const quoteId = decodeURIComponent(pathname.slice("/api/quotes/".length, -"/print".length));
      const quote = sqliteGet(`SELECT * FROM quotes WHERE id = ${sqlValue(quoteId)};`);
      if (!quote) {
        send(res, 404, { error: "Devis introuvable" });
        return;
      }
      sendHtml(res, 200, renderQuotePrintHtml(normalizeQuote(quote), url.searchParams.get("print") === "1"));
      return;
    }

    if (pathname === "/api/purchase-orders" && req.method === "GET") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces bons de commande interdit pour ce role" });
        return;
      }
      send(res, 200, { purchaseOrders: sqliteAll("SELECT * FROM purchase_orders ORDER BY updatedAt DESC;").map(normalizePurchaseOrder) });
      return;
    }

    if (pathname === "/api/purchase-orders" && req.method === "POST") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces bons de commande interdit pour ce role" });
        return;
      }
      const order = buildPurchaseOrder(await readBody(req), null, user);
      insertPurchaseOrder(order);
      addDossierEvent("purchase_order", order.id, user, "Bon de commande recu", `${order.poNumber} - ${order.clientOrderNumber} - ${order.client}`);
      send(res, 201, { purchaseOrder: order });
      return;
    }

    if (pathname.startsWith("/api/purchase-orders/") && pathname.endsWith("/invoice") && req.method === "POST") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces bons de commande interdit pour ce role" });
        return;
      }
      const orderId = decodeURIComponent(pathname.slice("/api/purchase-orders/".length, -"/invoice".length));
      const existingOrder = sqliteGet(`SELECT * FROM purchase_orders WHERE id = ${sqlValue(orderId)};`);
      if (!existingOrder) {
        send(res, 404, { error: "Bon de commande introuvable" });
        return;
      }
      const order = normalizePurchaseOrder(existingOrder);
      if (order.invoiceId) {
        const linkedInvoice = sqliteGet(`SELECT * FROM invoices WHERE id = ${sqlValue(order.invoiceId)};`);
        send(res, 409, { error: "Une facture existe deja pour ce bon de commande", invoice: linkedInvoice ? normalizeInvoice(linkedInvoice) : null });
        return;
      }
      if (order.quoteId) {
        const invoiceFromQuote = sqliteGet(`SELECT * FROM invoices WHERE quoteId = ${sqlValue(order.quoteId)} LIMIT 1;`);
        if (invoiceFromQuote) {
          const normalizedInvoice = normalizeInvoice(invoiceFromQuote);
          const now = new Date().toISOString();
          const updatedOrder = {
            ...order,
            invoiceId: normalizedInvoice.id,
            status: "Facture",
            updatedAt: now,
            history: [
              ...(order.history || []),
              {
                at: now,
                by: user?.email || "",
                oldStatus: order.status,
                newStatus: "Facture",
                action: `Facture existante ${normalizedInvoice.invoiceNumber} rattachee`
              }
            ].slice(-80)
          };
          insertPurchaseOrder(updatedOrder);
          const updatedInvoice = { ...normalizedInvoice, purchaseOrderId: order.id, updatedAt: now };
          insertInvoice(updatedInvoice);
          addDossierEvent("purchase_order", order.id, user, "Facture existante rattachee", `${order.poNumber} -> ${normalizedInvoice.invoiceNumber}`);
          send(res, 200, { invoice: updatedInvoice, purchaseOrder: updatedOrder });
          return;
        }
      }
      const sourceQuoteRow = order.quoteId ? sqliteGet(`SELECT * FROM quotes WHERE id = ${sqlValue(order.quoteId)};`) : null;
      const quote = sourceQuoteRow ? normalizeQuote(sourceQuoteRow) : null;
      const invoice = buildInvoice({
        quoteId: quote?.id || "",
        purchaseOrderId: order.id,
        opportunityId: quote?.opportunityId || "",
        client: order.client,
        contactEmail: order.contactEmail || quote?.contactEmail || "",
        siteAddress: order.siteAddress || quote?.siteAddress || "",
        subject: order.subject || quote?.subject || `Facturation bon de commande ${order.clientOrderNumber}`,
        clientReference: order.clientOrderNumber,
        issueDate: new Date().toISOString().slice(0, 10),
        dueDate: nextBusinessDate(30),
        taxRate: quote?.taxRate ?? DEFAULT_TAX_RATE,
        pdfTemplate: quote?.pdfTemplate || "standard",
        notes: quote?.notes || "",
        terms: quote?.terms || STANDARD_PAYMENT_TERMS,
        status: "Brouillon",
        paidAmount: 0,
        globalDiscount: quote?.globalDiscount || {},
        lines: quote?.lines?.length ? quote.lines : [{
          catalogItemId: "",
          description: order.subject || `Bon de commande ${order.clientOrderNumber}`,
          unit: "forfait",
          quantity: 1,
          unitPrice: Math.max(0, Number(order.amount || 0) / (1 + DEFAULT_TAX_RATE)),
          discount: 0,
          cost: 0
        }]
      }, null, user);
      insertInvoice(invoice);
      const updatedOrder = {
        ...order,
        invoiceId: invoice.id,
        status: "Facture",
        updatedAt: new Date().toISOString(),
        history: [
          ...(order.history || []),
          {
            at: new Date().toISOString(),
            by: user?.email || "",
            oldStatus: order.status,
            newStatus: "Facture",
            action: `Facture ${invoice.invoiceNumber} creee`
          }
        ].slice(-80)
      };
      insertPurchaseOrder(updatedOrder);
      addDossierEvent("invoice", invoice.id, user, "Facture creee depuis bon de commande", `${invoice.invoiceNumber} depuis ${order.poNumber}`);
      addDossierEvent("purchase_order", order.id, user, "Facture creee", `${order.poNumber} -> ${invoice.invoiceNumber}`);
      runInvoiceWorkflowRules(invoice);
      updateOpportunityFromInvoice(invoice);
      send(res, 201, { invoice, purchaseOrder: updatedOrder });
      return;
    }

    if (pathname.startsWith("/api/purchase-orders/") && req.method === "PATCH") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces bons de commande interdit pour ce role" });
        return;
      }
      const orderId = decodeURIComponent(pathname.slice("/api/purchase-orders/".length));
      const existing = sqliteGet(`SELECT * FROM purchase_orders WHERE id = ${sqlValue(orderId)};`);
      if (!existing) {
        send(res, 404, { error: "Bon de commande introuvable" });
        return;
      }
      const order = buildPurchaseOrder(await readBody(req), normalizePurchaseOrder(existing), user);
      insertPurchaseOrder(order);
      addDossierEvent("purchase_order", order.id, user, "Bon de commande mis a jour", `${order.poNumber} - ${order.clientOrderNumber}`);
      send(res, 200, { purchaseOrder: order });
      return;
    }

    if (pathname === "/api/invoices" && req.method === "GET") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces facturation interdit pour ce role" });
        return;
      }
      refreshOverdueInvoices();
      if (paginationRequested(url.searchParams)) {
        const { page, limit, offset } = parsePagination(url.searchParams, 50, 200);
        const options = financialListOptions(url.searchParams, "invoices");
        const conditions = options.conditions;
        const status = String(url.searchParams.get("status") || "").trim();
        if (status && status !== "all") conditions.push(`status = ${sqlValue(status)}`);
        const searchSql = likeSearchSql(["invoiceNumber", "client", "siteAddress", "subject", "clientReference", "contactEmail", "status"], url.searchParams.get("search"));
        if (searchSql) conditions.push(searchSql);
        const where = combineWhere(conditions);
        const total = sqliteGet(`SELECT COUNT(*) AS count FROM invoices ${where};`)?.count || 0;
        const invoices = sqliteAll(`
          SELECT * FROM invoices
          ${where}
          ORDER BY ${options.order}
          LIMIT ${limit} OFFSET ${offset};
        `).map(normalizeInvoice);
        send(res, 200, { invoices, clients: sqliteAll("SELECT DISTINCT client FROM invoices ORDER BY client COLLATE NOCASE;").map(row => row.client), pagination: paginationMeta(total, page, limit) });
        return;
      }
      send(res, 200, { invoices: sqliteAll("SELECT * FROM invoices ORDER BY updatedAt DESC;").map(normalizeInvoice) });
      return;
    }

    if (pathname === "/api/invoices" && req.method === "POST") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces facturation interdit pour ce role" });
        return;
      }
      const body = await readBody(req);
      const quoteId = String(body.quoteId || "").trim();
      if (!quoteId) {
        const invoice = buildInvoice({ ...body, quoteId: "" }, null, user);
        insertInvoice(invoice);
        linkPurchaseOrderToInvoice(invoice, user);
        addDossierEvent("invoice", invoice.id, user, "Facture creee", `${invoice.invoiceNumber} - ${invoice.client}`);
        runInvoiceWorkflowRules(invoice);
        updateOpportunityFromInvoice(invoice);
        send(res, 201, { invoice });
        return;
      }
      const existingInvoice = sqliteGet(`SELECT id FROM invoices WHERE quoteId = ${sqlValue(quoteId)};`);
      if (existingInvoice) {
        send(res, 409, { error: "Une facture existe deja pour ce devis" });
        return;
      }
      const quoteRow = sqliteGet(`SELECT * FROM quotes WHERE id = ${sqlValue(quoteId)};`);
      if (!quoteRow) {
        send(res, 404, { error: "Devis source introuvable" });
        return;
      }
      const quote = normalizeQuote(quoteRow);
      const rootId = quote.revision?.rootId || quote.id;
      if (sqliteGet(`SELECT id FROM invoices WHERE quoteId=${sqlValue(rootId)} OR quoteId IN (SELECT quoteId FROM quote_revisions WHERE rootId=${sqlValue(rootId)}) LIMIT 1;`)) {
        send(res, 409, { error: "Une facture existe deja pour une version de ce devis. Elle doit etre traitee separement." });
        return;
      }
      if (quote.archived || quote.status !== "Accepte") {
        send(res, 400, { error: "Seul un devis accepte peut etre transforme en facture" });
        return;
      }
      const invoice = buildInvoice({
        ...body,
        quoteId: quote.id,
        opportunityId: quote.opportunityId || "",
        client: quote.client,
        contactEmail: quote.contactEmail || "",
        siteAddress: quote.siteAddress || "",
        subject: quote.subject,
        clientReference: body.clientReference ?? quote.clientReference ?? "",
        preparedByName: body.preparedByName ?? quote.preparedByName ?? "",
        preparedByFunction: body.preparedByFunction ?? quote.preparedByFunction ?? "",
        approvedByName: body.approvedByName ?? quote.approvedByName ?? "",
        approvedByFunction: body.approvedByFunction ?? quote.approvedByFunction ?? "",
        taxRate: quote.taxRate,
        pdfTemplate: body.pdfTemplate || quote.pdfTemplate,
        notes: quote.notes || "",
        terms: body.terms || quote.terms || STANDARD_PAYMENT_TERMS,
        globalDiscount: quote.globalDiscount,
        lines: quote.lines
      }, null, user);
      insertInvoice(invoice);
      linkPurchaseOrderToInvoice(invoice, user);
      addDossierEvent("invoice", invoice.id, user, "Facture creee depuis devis", `${invoice.invoiceNumber} depuis ${quote.quoteNumber}`);
      runInvoiceWorkflowRules(invoice);
      updateOpportunityFromInvoice(invoice);
      send(res, 201, { invoice });
      return;
    }

    if (pathname.startsWith("/api/invoices/") && req.method === "PATCH" && !pathname.endsWith("/print")) {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces facturation interdit pour ce role" });
        return;
      }
      const invoiceId = decodeURIComponent(pathname.slice("/api/invoices/".length));
      const existing = sqliteGet(`SELECT * FROM invoices WHERE id = ${sqlValue(invoiceId)};`);
      if (!existing) {
        send(res, 404, { error: "Facture introuvable" });
        return;
      }
      const invoice = buildInvoice(await readBody(req), normalizeInvoice(existing), user);
      insertInvoice(invoice);
      linkPurchaseOrderToInvoice(invoice, user);
      addDossierEvent("invoice", invoice.id, user, "Facture mise a jour", `${invoice.invoiceNumber}: ${normalizeInvoice(existing).status} -> ${invoice.status}`);
      runInvoiceWorkflowRules(invoice);
      updateOpportunityFromInvoice(invoice);
      send(res, 200, { invoice });
      return;
    }

    if (pathname.startsWith("/api/invoices/") && pathname.endsWith("/pdf") && req.method === "GET") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces facturation interdit pour ce role" });
        return;
      }
      const invoiceId = decodeURIComponent(pathname.slice("/api/invoices/".length, -"/pdf".length));
      const invoice = sqliteGet(`SELECT * FROM invoices WHERE id = ${sqlValue(invoiceId)};`);
      if (!invoice) {
        send(res, 404, { error: "Facture introuvable" });
        return;
      }
      const normalizedInvoice = normalizeInvoice(invoice);
      if (["Validee", "Deposee chez le client", "Dechargee / Receptionnee", "En attente de paiement"].includes(normalizedInvoice.status)) {
        const updated = {
          ...normalizedInvoice,
          status: "PDF genere",
          history: [...(normalizedInvoice.history || []), { at: new Date().toISOString(), by: user.email, oldStatus: normalizedInvoice.status, newStatus: "PDF genere", action: "PDF facture genere" }].slice(-80),
          updatedAt: new Date().toISOString()
        };
        insertInvoice(updated);
        addDossierEvent("invoice", updated.id, user, "PDF facture genere", updated.invoiceNumber);
      }
      sendPdf(res, renderInvoicePdf(normalizedInvoice), `${normalizedInvoice.invoiceNumber}.pdf`);
      return;
    }

    if (pathname.startsWith("/api/invoices/") && pathname.endsWith("/print") && req.method === "GET") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces facturation interdit pour ce role" });
        return;
      }
      const invoiceId = decodeURIComponent(pathname.slice("/api/invoices/".length, -"/print".length));
      const invoice = sqliteGet(`SELECT * FROM invoices WHERE id = ${sqlValue(invoiceId)};`);
      if (!invoice) {
        send(res, 404, { error: "Facture introuvable" });
        return;
      }
      sendHtml(res, 200, renderInvoicePrintHtml(normalizeInvoice(invoice), url.searchParams.get("print") === "1"));
      return;
    }

    if (pathname === "/api/suppliers" && req.method === "GET") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces comptabilite interdit pour ce role" });
        return;
      }
      send(res, 200, { suppliers: sqliteAll("SELECT * FROM suppliers ORDER BY active DESC, name ASC;").map(normalizeSupplier) });
      return;
    }

    if (pathname === "/api/suppliers" && req.method === "POST") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces comptabilite interdit pour ce role" });
        return;
      }
      const supplier = buildSupplier(await readBody(req));
      insertSupplier(supplier);
      send(res, 201, { supplier });
      return;
    }

    if (pathname.startsWith("/api/suppliers/") && req.method === "PATCH") {
      if (!canAccessAccounting(user)) { send(res, 403, { error: "Accès comptabilité interdit" }); return; }
      const id = decodeURIComponent(pathname.slice("/api/suppliers/".length));
      const body = await readBody(req);
      const existing = sqliteGet(`SELECT * FROM suppliers WHERE id=${sqlValue(id)};`);
      if (!existing) { send(res, 404, { error: "Fournisseur introuvable" }); return; }
      if (body.updatedAt !== existing.updatedAt) { send(res, 409, { error: "La fiche a changé. Rechargez-la avant modification." }); return; }
      const supplier = buildSupplier(body, existing);
      insertSupplier(supplier);
      addDossierEvent("supplier", id, user, "Modification fournisseur", `${existing.name} → ${supplier.name}`);
      send(res, 200, { supplier }); return;
    }

    if (pathname === "/api/stock-receipts" || /^\/api\/stock-receipts\/[^/]+(?:\/(validate|cancel|return))?$/.test(pathname)) {
      if (!canAccessAccounting(user)) { send(res, 403, { error: "Accès comptabilité interdit" }); return; }
      if (pathname === "/api/stock-receipts" && req.method === "GET") {
        const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
        const receipts = sqliteAll(`SELECT id,supplierName,deliveryReference,receiptDate,status,lines,createdAt FROM stock_receipts ORDER BY createdAt DESC LIMIT 25 OFFSET ${Math.floor(page - 1) * 25};`)
          .map(row => ({ ...row, lines: parseJsonField(row.lines, []) }));
        send(res, 200, { receipts, total: sqliteGet("SELECT count(*) AS n FROM stock_receipts;").n }); return;
      }
      if (pathname === "/api/stock-receipts" && req.method === "POST") {
        const body = await readBody(req);
        const receipt = buildStockReceipt(body, user);
        if (sqliteGet(`SELECT id FROM stock_receipts WHERE supplierId=${sqlValue(receipt.supplierId)} AND deliveryReference=${sqlValue(receipt.deliveryReference)} AND status <> 'Annulée';`)) {
          send(res, 409, { error: "Ce bon de livraison existe déjà pour ce fournisseur." }); return;
        }
        const now = new Date().toISOString();
        sqliteExec(`INSERT INTO stock_receipts (id,supplierId,supplierName,deliveryReference,receiptDate,location,notes,lines,attachments,createdBy,createdAt,updatedAt)
          VALUES (${[receipt.id, receipt.supplierId, receipt.supplierName, receipt.deliveryReference, receipt.receiptDate, receipt.location, receipt.notes, JSON.stringify(receipt.lines), JSON.stringify(receipt.attachments), user.id, now, now].map(sqlValue).join(",")});`);
        send(res, 201, { receipt }); return;
      }
      if (['GET','PATCH','POST'].includes(req.method)) {
        const body = req.method === 'GET' ? null : await readBody(req);
        const id = decodeURIComponent(pathname.split("/")[3]);
        const receipt = sqliteGet(`SELECT * FROM stock_receipts WHERE id=${sqlValue(id)};`);
        if (!receipt) { send(res, 404, { error: "Réception introuvable" }); return; }
        if (req.method === 'GET') {
          send(res,200,{receipt:{...receipt,lines:parseJsonField(receipt.lines,[]),attachments:parseJsonField(receipt.attachments,[]),returns:sqliteAll(`SELECT * FROM stock_receipt_returns WHERE receiptId=${sqlValue(id)} ORDER BY createdAt;`)}}); return;
        }
        if (req.method === 'POST' && pathname.endsWith('/return')) {
          returnStockReceipt(receipt,body,user); send(res,200,{ok:true}); return;
        }
        if (receipt.status !== "Brouillon") { send(res, 409, { error: "Cette réception n'est plus en brouillon." }); return; }
        if (req.method === 'PATCH') {
          if (body.updatedAt !== receipt.updatedAt) { send(res,409,{error:'Cette réception a été modifiée. Rouvrez-la.'}); return; }
          const next = buildStockReceipt(body,user);
          sqliteExec(`UPDATE stock_receipts SET ${['supplierId','supplierName','deliveryReference','receiptDate','location','notes'].map(key => `${key}=${sqlValue(next[key])}`).join(',')},lines=${sqlValue(JSON.stringify(next.lines))},attachments=${sqlValue(JSON.stringify(next.attachments))},updatedAt=${sqlValue(new Date().toISOString())} WHERE id=${sqlValue(id)} AND status='Brouillon';`);
          send(res,200,{ok:true}); return;
        }
        if (pathname.endsWith("/cancel")) {
          sqliteExec(`UPDATE stock_receipts SET status='Annulée',validatedBy=${sqlValue(user.id)},validatedAt=${sqlValue(new Date().toISOString())} WHERE id=${sqlValue(id)} AND status='Brouillon';`);
        } else {
          validateStockReceipt(receipt, user);
        }
        send(res, 200, { ok: true }); return;
      }
      send(res, 405, { error: "Méthode non autorisée" }); return;
    }

    if (pathname === "/api/expenses" && req.method === "GET") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces comptabilite interdit pour ce role" });
        return;
      }
      send(res, 200, { expenses: sqliteAll("SELECT id,expenseNumber,supplierId,supplierName,expenseDate,category,description,status,paymentStatus,taxRate,subtotal,tax,total,paidAmount,balance,notes,createdAt,updatedAt,paymentMethod,dueDate,reference,clientId,siteId FROM expenses ORDER BY expenseDate DESC, updatedAt DESC;").map(normalizeExpense) });
      return;
    }

    if (pathname === "/api/expenses" && req.method === "POST") {
      if (!canAccessAccounting(user)) {
        send(res, 403, { error: "Acces comptabilite interdit pour ce role" });
        return;
      }
      const expense = buildExpense(await readBody(req), null, user);
      insertExpense(expense);
      send(res, 201, { expense });
      return;
    }

    if (pathname.startsWith('/api/expenses/')) {
      if (!canAccessAccounting(user)) { send(res, 403, {error:'Acces comptabilite interdit pour ce role'}); return; }
      const id = decodeURIComponent(pathname.slice('/api/expenses/'.length));
      const body = req.method === 'PATCH' ? await readBody(req) : null;
      const row = sqliteGet(`SELECT * FROM expenses WHERE id=${sqlValue(id)};`);
      if (!row) { send(res,404,{error:'Depense introuvable'}); return; }
      const existing = normalizeExpense(row);
      if (req.method === 'GET') { send(res,200,{expense:existing}); return; }
      if (req.method === 'PATCH') {
        if (body.updatedAt !== existing.updatedAt) { send(res,409,{error:'Cette depense a ete modifiee. Rouvrez-la avant de continuer.'}); return; }
        const expense = buildExpense(body, existing, user);
        insertExpense(expense); send(res,200,{expense}); return;
      }
      send(res,405,{error:'Methode non autorisee'}); return;
    }

    if (pathname === "/api/personnel-badges" && req.method === "GET") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const badges = sqliteAll(`
        SELECT b.*, u.name AS linkedUserName, u.email AS linkedUserEmail
        FROM personnel_badges b
        LEFT JOIN users u ON u.id = b.userId
        ORDER BY b.updatedAt DESC;
      `).map(normalizeBadgeRow);
      send(res, 200, { badges });
      return;
    }

    if (pathname === "/api/personnel-badges" && req.method === "POST") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const badge = buildPersonnelBadge(await readBody(req), null, user, req);
      const existing = sqliteGet(`SELECT id FROM personnel_badges WHERE matricule = ${sqlValue(badge.matricule)} OR badgeNumber = ${sqlValue(badge.badgeNumber)};`);
      if (existing) {
        send(res, 409, { error: "Matricule ou numero de badge deja utilise" });
        return;
      }
      insertPersonnelBadge(badge);
      addDossierEvent("personnel_badge", badge.id, user, "Creation badge professionnel", `${badge.matricule} - ${badge.employeeName}`);
      send(res, 201, { badge });
      return;
    }

    if (pathname.startsWith("/api/personnel-badges/") && pathname.endsWith("/print") && req.method === "GET") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const badgeId = decodeURIComponent(pathname.slice("/api/personnel-badges/".length, -"/print".length));
      const badge = normalizeBadgeRow(sqliteGet(`SELECT * FROM personnel_badges WHERE id = ${sqlValue(badgeId)};`));
      if (!badge) {
        send(res, 404, { error: "Badge introuvable" });
        return;
      }
      // Preview the actual print document, not a second HTML badge layout.
      sendPdf(res, renderPersonnelBadgePdf(badge), `${safeFileName(badge.matricule || badge.badgeNumber || "badge-scr")}.pdf`);
      return;
    }

    if (pathname.startsWith("/api/personnel-badges/") && pathname.endsWith("/pdf") && req.method === "GET") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const badgeId = decodeURIComponent(pathname.slice("/api/personnel-badges/".length, -"/pdf".length));
      const badge = normalizeBadgeRow(sqliteGet(`SELECT * FROM personnel_badges WHERE id = ${sqlValue(badgeId)};`));
      if (!badge) {
        send(res, 404, { error: "Badge introuvable" });
        return;
      }
      sendPdf(res, renderPersonnelBadgePdf(badge), `${safeFileName(badge.matricule || badge.badgeNumber || "badge-scr")}.pdf`);
      return;
    }

    if (pathname.startsWith("/api/personnel-badges/") && pathname.endsWith("/renew") && req.method === "POST") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const badgeId = decodeURIComponent(pathname.slice("/api/personnel-badges/".length, -"/renew".length));
      const existing = normalizeBadgeRow(sqliteGet(`SELECT * FROM personnel_badges WHERE id = ${sqlValue(badgeId)};`));
      if (!existing) {
        send(res, 404, { error: "Badge introuvable" });
        return;
      }
      const body = await readBody(req);
      const badge = buildPersonnelBadge({ ...existing, ...body, status: "actif", replacementReason: body.replacementReason || "Renouvellement" }, existing, user, req);
      badge.history = [...(existing.history || []), { at: new Date().toISOString(), by: user.email, action: "Renouvellement badge professionnel", expiresDate: badge.expiresDate }].slice(-80);
      insertPersonnelBadge(badge);
      addDossierEvent("personnel_badge", badge.id, user, "Renouvellement badge professionnel", `${badge.matricule} - ${badge.employeeName}`);
      send(res, 200, { badge });
      return;
    }

    if (pathname.startsWith("/api/personnel-badges/") && req.method === "PATCH") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const badgeId = decodeURIComponent(pathname.slice("/api/personnel-badges/".length));
      const existing = normalizeBadgeRow(sqliteGet(`SELECT * FROM personnel_badges WHERE id = ${sqlValue(badgeId)};`));
      if (!existing) {
        send(res, 404, { error: "Badge introuvable" });
        return;
      }
      const badge = buildPersonnelBadge(await readBody(req), existing, user, req);
      const duplicate = sqliteGet(`SELECT id FROM personnel_badges WHERE (matricule = ${sqlValue(badge.matricule)} OR badgeNumber = ${sqlValue(badge.badgeNumber)}) AND id != ${sqlValue(badge.id)};`);
      if (duplicate) {
        send(res, 409, { error: "Matricule ou numero de badge deja utilise" });
        return;
      }
      insertPersonnelBadge(badge);
      addDossierEvent("personnel_badge", badge.id, user, "Mise a jour badge professionnel", `${badge.matricule} - ${badge.employeeName}`);
      send(res, 200, { badge });
      return;
    }

    if (pathname === "/api/training-progress" && req.method === "GET") {
      const where = canAdminUsers(user) ? "" : `WHERE tp.userId = ${sqlValue(user.id)}`;
      const rows = sqliteAll(`
        SELECT tp.*, u.name AS userName, u.email AS userEmail, u.role AS userRole
        FROM training_progress tp
        LEFT JOIN users u ON u.id = tp.userId
        ${where}
        ORDER BY u.name ASC, tp.updatedAt DESC;
      `);
      send(res, 200, { progress: rows.map(normalizeTrainingProgress).filter(Boolean) });
      return;
    }

    if (pathname === "/api/training-progress" && req.method === "POST") {
      if (isClientPortalUser(user)) {
        send(res, 403, { error: "Acces reserve aux utilisateurs SCR" });
        return;
      }
      const body = await readBody(req);
      const current = normalizeTrainingProgress(sqliteGet(`
        SELECT * FROM training_progress
        WHERE userId = ${sqlValue(user.id)}
          AND pathSlug = ${sqlValue(normalizePathSlug(body.pathSlug || "scr-gestion-scr-code"))};
      `));
      const payload = validateTrainingProgressPayload(body, current);
      const record = {
        id: current?.id || crypto.randomUUID(),
        userId: user.id,
        ...payload,
        createdAt: current?.createdAt || payload.now,
        updatedAt: payload.now
      };
      insertTrainingProgress(record);
      recordSecurityEvent(req, "training_progress_updated", { user, success: true, detail: `Formation ${record.pathSlug} - ${record.status} (${record.percent}%)` });
      const saved = sqliteGet(`
        SELECT tp.*, u.name AS userName, u.email AS userEmail, u.role AS userRole
        FROM training_progress tp
        LEFT JOIN users u ON u.id = tp.userId
        WHERE tp.id = ${sqlValue(record.id)};
      `);
      send(res, 200, { progress: normalizeTrainingProgress(saved) });
      return;
    }

    if (pathname === "/api/user-roles" && req.method === "GET") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      send(res, 200, { roles: allUserRoles(true), baseRoles: baseRolesForUser(user) });
      return;
    }

    if (pathname === "/api/user-roles" && req.method === "POST") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const payload = validateUserRolePayload(await readBody(req));
      if (!canAssignRole(user, payload.baseRole)) {
        send(res, 403, { error: "Vous ne pouvez pas creer un role avec ce niveau d'acces" });
        return;
      }
      if (roleDefinition(payload.id)) {
        send(res, 409, { error: "Ce role existe deja" });
        return;
      }
      const now = new Date().toISOString();
      const role = { ...payload, system: false, createdAt: now, updatedAt: now };
      insertUserRole(role);
      send(res, 201, { role: normalizeUserRole(role) });
      return;
    }

    if (pathname.startsWith("/api/user-roles/") && req.method === "PATCH") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const roleId = decodeURIComponent(pathname.slice("/api/user-roles/".length));
      const current = roleDefinition(roleId);
      if (!current) {
        send(res, 404, { error: "Role introuvable" });
        return;
      }
      const payload = validateUserRolePayload(await readBody(req), current);
      if (current.system && !canManageSystem(user)) {
        send(res, 403, { error: "Seul le Super Admin peut modifier un role systeme" });
        return;
      }
      if (!current.system && !canAssignRole(user, payload.baseRole)) {
        send(res, 403, { error: "Vous ne pouvez pas donner ce niveau d'acces a un role" });
        return;
      }
      if (current.system && payload.active === false) {
        send(res, 400, { error: "Un role systeme ne peut pas etre desactive" });
        return;
      }
      const updated = {
        id: current.id,
        label: payload.label,
        baseRole: current.system ? current.baseRole : payload.baseRole,
        description: payload.description,
        active: current.system ? true : payload.active,
        system: current.system,
        createdAt: current.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      insertUserRole(updated);
      send(res, 200, { role: normalizeUserRole(updated) });
      return;
    }

    if (req.method === "GET" && USER_PHOTO_URL.test(pathname)) {
      const photoUserId = decodeURIComponent(pathname.match(USER_PHOTO_URL)[1]);
      if (isClientPortalUser(user)) {
        send(res, 403, { error: "Accès réservé à SCR." });
        return;
      }
      const row = sqliteGet(`SELECT employeePhoto FROM users WHERE id = ${sqlValue(photoUserId)};`);
      sendUserPhoto(res, row?.employeePhoto);
      return;
    }

    if (pathname === "/api/users" && req.method === "GET") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const users = sqliteAll("SELECT id, name, email, role, employeePhoto, matricule, functionTitle, active, createdAt, updatedAt FROM users ORDER BY active DESC, name ASC;");
      send(res, 200, { users: users.map((item) => ({ ...withUserPhotoUrl(item), active: Boolean(item.active), roleLabel: roleDefinition(item.role)?.label || roles[item.role] || item.role })) });
      return;
    }

    if (pathname === "/api/users" && req.method === "POST") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const body = await readBody(req);
      const payload = validateUserPayload(body, true);
      if (!canAssignRole(user, payload.role)) {
        send(res, 403, { error: "Vous ne pouvez pas attribuer ce role" });
        return;
      }
      const existing = sqliteGet(`SELECT id FROM users WHERE email = ${sqlValue(payload.email)};`);
      if (existing) {
        send(res, 409, { error: "Ce courriel existe deja" });
        return;
      }
      const now = new Date().toISOString();
      const newUser = {
        id: crypto.randomUUID(),
        name: payload.name,
        email: payload.email,
        role: payload.role,
        employeePhoto: payload.employeePhoto,
        matricule: payload.matricule,
        functionTitle: payload.functionTitle,
        passwordHash: hashPassword(payload.password),
        active: 1,
        createdAt: now,
        updatedAt: now
      };
      insertUser(newUser);
      const { passwordHash, ...safeUser } = newUser;
      send(res, 201, { user: { ...safeUser, active: true, roleLabel: roleDefinition(newUser.role)?.label || newUser.role } });
      return;
    }

    if (pathname.startsWith("/api/users/") && req.method === "PATCH") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const targetId = decodeURIComponent(pathname.slice("/api/users/".length));
      const target = sqliteGet(`SELECT * FROM users WHERE id = ${sqlValue(targetId)};`);
      if (!target) {
        send(res, 404, { error: "Utilisateur introuvable" });
        return;
      }
      const body = await readBody(req);
      const payload = validateUserPayload(body, false);
      if (!canModifyTargetUser(user, target)) {
        send(res, 403, { error: "Vous ne pouvez pas modifier ce compte" });
        return;
      }
      if (payload.role !== target.role && !canAssignRole(user, payload.role)) {
        send(res, 403, { error: "Vous ne pouvez pas attribuer ce role" });
        return;
      }
      if (targetId === user.id && payload.active === false) {
        send(res, 400, { error: "Vous ne pouvez pas desactiver votre propre compte" });
        return;
      }
      const existing = sqliteGet(`SELECT id FROM users WHERE email = ${sqlValue(payload.email)} AND id != ${sqlValue(targetId)};`);
      if (existing) {
        send(res, 409, { error: "Ce courriel existe deja" });
        return;
      }
      const passwordSql = payload.password ? `, passwordHash = ${sqlValue(hashPassword(payload.password))}` : "";
      sqliteExec(`
        UPDATE users
        SET name = ${sqlValue(payload.name)},
            email = ${sqlValue(payload.email)},
            role = ${sqlValue(payload.role)},
            employeePhoto = ${sqlValue(payload.employeePhoto)},
            matricule = ${sqlValue(payload.matricule)},
            functionTitle = ${sqlValue(payload.functionTitle)},
            active = ${Number(payload.active !== false)},
            updatedAt = ${sqlValue(new Date().toISOString())}
            ${passwordSql}
        WHERE id = ${sqlValue(targetId)};
      `);
      const updated = sqliteGet(`SELECT id, name, email, role, employeePhoto, matricule, functionTitle, active, createdAt, updatedAt FROM users WHERE id = ${sqlValue(targetId)};`);
      send(res, 200, { user: { ...withUserPhotoUrl(updated), active: Boolean(updated.active), roleLabel: roleDefinition(updated.role)?.label || updated.role } });
      return;
    }

    if (pathname.startsWith("/api/users/") && req.method === "DELETE") {
      if (!canAdminUsers(user)) {
        send(res, 403, { error: "Acces reserve a la direction" });
        return;
      }
      const targetId = decodeURIComponent(pathname.slice("/api/users/".length));
      const target = sqliteGet(`SELECT * FROM users WHERE id = ${sqlValue(targetId)};`);
      if (!target) {
        send(res, 404, { error: "Utilisateur introuvable" });
        return;
      }
      if (targetId === user.id) {
        send(res, 400, { error: "Vous ne pouvez pas supprimer votre propre compte" });
        return;
      }
      if (!canModifyTargetUser(user, target)) {
        send(res, 403, { error: "Vous ne pouvez pas supprimer ce compte" });
        return;
      }
      const activeAdmins = sqliteAll("SELECT * FROM users WHERE active = 1;")
        .filter((item) => canManageDirectionScope(item));
      if (Number(target.active) === 1 && canManageDirectionScope(target) && activeAdmins.length <= 1) {
        send(res, 400, { error: "Impossible de supprimer le dernier compte Direction/Admin actif" });
        return;
      }
      const now = new Date().toISOString();
      sqliteExec(`
        UPDATE users
        SET active = 0,
            updatedAt = ${sqlValue(now)}
        WHERE id = ${sqlValue(targetId)};
      `);
      addDossierEvent("user", targetId, user, "Desactivation compte utilisateur", `${target.name} - ${target.email}`);
      recordSecurityEvent(req, "user_deactivated", { user, success: true, detail: `${target.name} - ${target.email}` });
      const updated = sqliteGet(`SELECT id, name, email, role, employeePhoto, matricule, functionTitle, active, createdAt, updatedAt FROM users WHERE id = ${sqlValue(targetId)};`);
      send(res, 200, { user: { ...withUserPhotoUrl(updated), active: Boolean(updated.active), roleLabel: roleDefinition(updated.role)?.label || updated.role } });
      return;
    }

    send(res, 404, { error: "Route inconnue" });
  } catch (error) {
    console.error("API error:", req.method, req.url, error.stack || error.message || error);
    let errorUser = null;
    try {
      errorUser = sessionUser(req);
    } catch (_) {
      errorUser = null;
    }
    recordSecurityEvent(req, "api_error", { user: errorUser, success: false, detail: `${req.method} ${req.url}: ${error.message || "Erreur serveur"}` });
    send(res, 500, { error: error.message || "Erreur serveur" });
  }
}

function cleanTypeDetails(details) {
  if (!details || typeof details !== "object" || Array.isArray(details)) return {};
  return Object.fromEntries(Object.entries(details).map(([key, value]) => [
    String(key).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48),
    String(value || "").trim().slice(0, 500)
  ]).filter(([key, value]) => key && value && !key.startsWith("_") && !["consolidated", "sourceReportCount", "sourceReportNumbers"].includes(key)));
}

function getVisibleReport(reportId, user) {
  if (isClientPortalUser(user)) {
    const context = portalContextFor(user);
    if (!context) return null;
    const published = context.clients.some((client) => {
      const scope = portalContextFor(user, client.id);
      return scope && portalPublishedReports(scope).some((report) => report.id === reportId);
    });
    if (!published) return null;
    // Listing rows omit photos and equipment; load the complete document only after access is established.
    const row = sqliteGet(`SELECT r.*, u.name AS technicianName, u.email AS technicianEmail
      FROM reports r LEFT JOIN users u ON u.id = r.technicianId
      WHERE r.id = ${sqlValue(reportId)} AND r.status = 'Valide';`);
    return row ? normalizeReport(row) : null;
  }
  const where = isTechnician(user)
    ? `r.id = ${sqlValue(reportId)} AND r.technicianId = ${sqlValue(user.id)}`
    : `r.id = ${sqlValue(reportId)}`;
  const report = sqliteGet(`
    SELECT r.*, u.name AS technicianName, u.email AS technicianEmail
    FROM reports r
    LEFT JOIN users u ON u.id = r.technicianId
    WHERE ${where};
  `);
  return report ? normalizeReport(report) : null;
}

// Délégation décidée par la Direction le 10/12/2026 : le bureau valide dans son
// domaine jusqu'à 1 000 000 FCFA TTC ; au-delà, et pour les annulations, la
// gestion des utilisateurs et les suppressions, la Direction reste seule.
const DELEGATED_VALIDATION_LIMIT_FCFA = 1000000;

function canValidateQuotesAsOffice(user) {
  return ["sales", "assistant"].includes(userBaseRole(user));
}

function canValidateInvoicesAsOffice(user) {
  return ["accountant", "assistant"].includes(userBaseRole(user));
}

function withinDelegatedLimit(total) {
  return Number(total || 0) <= DELEGATED_VALIDATION_LIMIT_FCFA;
}

function canCorrectReportsAsOffice(user) {
  return ["sales", "assistant"].includes(userBaseRole(user));
}

function allowedReportStatusTransition(report, user, requestedStatus) {
  if (!reportStatuses.includes(requestedStatus)) return "";
  if (report.typeDetails?._mainReportId) return "";
  if (isTechnician(user) && report.technicianId === user.id) {
    const canSubmit = ["Brouillon", "Correction demandee"].includes(report.status) && requestedStatus === "Soumis validation";
    return canSubmit ? requestedStatus : "";
  }
  if (canManageDirectionScope(user) || canCorrectReportsAsOffice(user)) {
    if (report.status === "Valide" && requestedStatus === "Correction demandee" && !portalPublicationState("report", report.id)) return requestedStatus;
    if (Array.isArray(report.typeDetails?._sourceReportIds) && ["Brouillon", "Correction demandee"].includes(report.status) && requestedStatus === "Valide") return requestedStatus;
    if (["Valide", "Correction demandee"].includes(requestedStatus) && report.status === "Soumis validation") return requestedStatus;
    if (requestedStatus === "Soumis validation" && ["Brouillon", "Correction demandee"].includes(report.status)) return requestedStatus;
  }
  return "";
}

function getVisibleWorkshopItem(itemId, user) {
  const where = isTechnician(user)
    ? `w.id = ${sqlValue(itemId)} AND w.assignedUserId = ${sqlValue(user.id)}`
    : `w.id = ${sqlValue(itemId)}`;
  const item = sqliteGet(`
    SELECT w.*, u.name AS assignedName, u.email AS assignedEmail
    FROM workshop_items w
    LEFT JOIN users u ON u.id = w.assignedUserId
    WHERE ${where};
  `);
  return item ? stripWorkshopFor(user, normalizeWorkshopItem(item)) : null;
}

function canUsePlanningItem(user, item) {
  if (!item) return false;
  if (canSeeCommercial(user)) return true;
  if (!isTechnician(user)) return false;
  const responsible = String(item.responsible || "").trim().toLowerCase();
  return Boolean(responsible)
    && [user.id, user.name, user.email].some((value) => responsible === String(value || "").trim().toLowerCase());
}

function htmlEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[char]));
}

function companyHeaderCss() {
  return `
    .company-header { display: grid; grid-template-columns: minmax(0, 1.28fr) minmax(0, 1fr); gap: 20px; align-items: center; padding-bottom: 12px; border-bottom: 0; }
    .company-left { display: grid; gap: 6px; }
    .company-brand { display: block; }
    .company-logo { width: 64mm; max-width: 100%; height: auto; object-fit: contain; display: block; }
    .scr-wordmark { color: #d00000; font-family: Impact, "Arial Black", "Segoe UI Black", sans-serif; font-size: 44px; font-style: italic; font-weight: 950; letter-spacing: 0; line-height: .78; text-transform: uppercase; transform: skewX(-8deg); transform-origin: left center; }
    .company-sarl { margin-top: 2px; color: #111418; font-family: "Arial Black", Arial, sans-serif; font-size: 16px; font-weight: 950; letter-spacing: .035em; text-transform: uppercase; }
    .company-service { color: #c00000; font-weight: 900; font-size: .9rem; text-transform: uppercase; white-space: nowrap; }
    .company-motto { color: #151a1d; font-weight: 900; font-size: .8rem; letter-spacing: .02em; white-space: nowrap; }
    .company-right { border-left: 2px solid #d8b6b6; padding-left: 18px; display: grid; gap: 6px; font-size: .8rem; color: #151a1d; }
    .company-contact { display: grid; grid-template-columns: 18px 1fr; gap: 8px; align-items: start; line-height: 1.32; }
    .company-contact span:last-child { min-width: 0; }
    .company-contact.phone span:last-child, .company-contact.mail span:last-child, .company-contact.web span:last-child { white-space: nowrap; }
    .company-icon { width: 17px; height: 17px; border-radius: 999px; background: #c00000; color: white; display: inline-grid; place-items: center; margin-top: 1px; }
    .company-icon svg { width: 11px; height: 11px; display: block; stroke: currentColor; stroke-width: 2.4; fill: none; stroke-linecap: round; stroke-linejoin: round; }
    .company-legal { border-top: 1px solid #cfd4d7; margin-top: 4px; padding-top: 8px; display: grid; gap: 4px; }
    .company-legal b { color: #c00000; }
    .company-rule { display: flex; align-items: center; height: 12px; margin: 10px 0 22px; }
    .company-rule span { display: block; height: 8px; }
    .company-rule-red { width: 45%; background: #c00000; clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%); }
    .company-rule-black { flex: 1; margin-left: -1px; background: #202326; clip-path: polygon(10px 0, 100% 0, 100% 100%, 10px 100%, 0 50%); }
    .doc-strip { display: flex; justify-content: space-between; gap: 18px; align-items: flex-start; margin-bottom: 22px; border-bottom: 1px solid #d8dedb; padding-bottom: 14px; }
    .doc-strip h1, .doc-strip h2 { margin: 0 0 5px; color: #10243f; letter-spacing: 0; }
    .doc-strip .doc-kicker { display: inline-block; color: #c00000; font-size: .78rem; font-weight: 900; text-transform: uppercase; border-bottom: 3px solid #c00000; padding-bottom: 4px; margin-bottom: 8px; }
    @media (max-width: 760px) {
      .company-header, .doc-strip { grid-template-columns: 1fr; display: grid; }
      .company-right { border-left: 0; border-top: 1px solid #d8b6b6; padding-left: 0; padding-top: 12px; }
      .company-logo { width: 56mm; height: auto; }
      .scr-wordmark { font-size: 34px; }
      .company-service, .company-motto, .company-contact.phone span:last-child { white-space: normal; }
    }
  `;
}

function companyHeaderHtml() {
  return `
    <header class="company-header">
      <div class="company-left">
        <div class="company-brand">
          <img class="company-logo" src="/assets/1.scr-logo-officiel.webp" alt="SCR Sécurité Incendie">
        </div>
      </div>
      <div class="company-right">
        <div class="company-contact location"><span class="company-icon">${companyHeaderIcon("location")}</span><span>${htmlEscape(COMPANY.address)}</span></div>
        <div class="company-contact phone"><span class="company-icon">${companyHeaderIcon("phone")}</span><span>${htmlEscape(COMPANY.phone)}</span></div>
        <div class="company-contact mail"><span class="company-icon">${companyHeaderIcon("mail")}</span><span>${htmlEscape(COMPANY.email)}</span></div>
        <div class="company-contact web"><span class="company-icon">${companyHeaderIcon("web")}</span><span>${htmlEscape(COMPANY.website)}</span></div>
        <div class="company-legal">
          <div><b>NIF :</b> ${htmlEscape(COMPANY.nif)}</div>
          <div><b>RCCM :</b> ${htmlEscape(COMPANY.rccm)}</div>
        </div>
      </div>
    </header>
    <div class="company-rule" aria-hidden="true"><span class="company-rule-red"></span><span class="company-rule-black"></span></div>
  `;
}

function companyHeaderIcon(type) {
  const icons = {
    location: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s6-5.2 6-11a6 6 0 0 0-12 0c0 5.8 6 11 6 11z"></path><circle cx="12" cy="10" r="2"></circle></svg>`,
    phone: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2z"></path></svg>`,
    mail: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m3 7 9 6 9-6"></path></svg>`,
    web: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M2 12h20"></path><path d="M12 2a15.3 15.3 0 0 1 0 20"></path><path d="M12 2a15.3 15.3 0 0 0 0 20"></path></svg>`
  };
  return icons[type] || "";
}

function renderWorkshopPickupPrintHtml(pickup, autoPrint = false) {
  const items = Array.isArray(pickup.items) ? pickup.items : [];
  const photos = Array.isArray(pickup.photos) ? pickup.photos : [];
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${htmlEscape(pickup.pickupNumber)} - Décharge client</title>
  <style>
    * { box-sizing: border-box; }
    :root { --scr-red: #C8102E; --scr-dark: #1F2937; --scr-muted: #6B7280; --scr-line: #E5E7EB; --scr-soft: #F8F9FA; }
    body { margin: 0; background: #f2f4f7; color: #111827; font-family: Inter, Arial, sans-serif; line-height: 1.42; }
    .toolbar { position: sticky; top: 0; z-index: 5; display: flex; justify-content: flex-end; gap: 10px; padding: 12px; background: rgba(248,249,250,.96); border-bottom: 1px solid #d7dce0; }
    button { min-height: 40px; border: 0; border-radius: 7px; padding: 0 14px; background: var(--scr-red); color: white; font-weight: 850; cursor: pointer; }
    .page { width: 210mm; min-height: 297mm; margin: 18px auto; background: white; padding: 10mm; box-shadow: 0 20px 60px rgba(15, 23, 42, .14); }
    ${companyHeaderCss()}
    .doc-strip { display: grid; grid-template-columns: 1fr 58mm; gap: 10mm; margin-bottom: 8mm; border-bottom: 1px solid var(--scr-line); padding-bottom: 6mm; }
    .doc-kicker { color: var(--scr-red); font-size: 10px; font-weight: 950; text-transform: uppercase; }
    h1 { margin: 3px 0; color: var(--scr-dark); font-size: 25px; text-transform: uppercase; }
    .doc-number { color: var(--scr-red); font-size: 14px; font-weight: 950; }
    .meta { display: grid; gap: 4px; font-size: 10px; }
    .meta div { display: flex; justify-content: space-between; gap: 12px; border-bottom: 1px solid var(--scr-line); padding-bottom: 4px; }
    .meta span { color: var(--scr-muted); font-weight: 850; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-bottom: 7mm; }
    .box { border: 1px solid var(--scr-line); background: #fbfcfd; padding: 9px 10px; }
    .box span { display: block; color: var(--scr-muted); font-size: 8.5px; font-weight: 900; text-transform: uppercase; margin-bottom: 3px; }
    .box strong { overflow-wrap: anywhere; }
    .notice { border-left: 4px solid var(--scr-red); background: #fff7f7; padding: 10px 12px; margin: 0 0 7mm; font-size: 10.5px; }
    table { width: 100%; border-collapse: collapse; margin: 0 0 7mm; font-size: 9.5px; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th { background: var(--scr-dark); color: white; padding: 7px 6px; text-align: left; font-size: 8.5px; text-transform: uppercase; }
    td { border-bottom: 1px solid var(--scr-line); padding: 7px 6px; vertical-align: top; }
    .photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 0 7mm; }
    .photos img { width: 100%; height: 35mm; object-fit: cover; border: 1px solid var(--scr-line); }
    .signatures { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10mm; margin-top: 8mm; break-inside: avoid; }
    .signature-box { min-height: 36mm; border: 1px solid var(--scr-line); padding: 10px; }
    .signature-box strong { display: block; color: var(--scr-dark); font-size: 10px; text-transform: uppercase; }
    .signature-box img { max-width: 100%; max-height: 22mm; margin-top: 5px; object-fit: contain; }
    .muted { color: var(--scr-muted); font-size: 9px; }
    footer { margin-top: 10mm; border-top: 3px solid var(--scr-dark); padding-top: 5mm; font-size: 8.5px; color: var(--scr-muted); }
    .footer-red { margin: 5mm -10mm -10mm; padding: 8px 10mm; background: var(--scr-red); color: white; text-align: center; font-weight: 900; }
    @media print { body { background: white; } .toolbar { display: none; } .page { width: auto; min-height: auto; margin: 0; box-shadow: none; } }
    @page { size: A4 portrait; margin: 0; }
  </style>
</head>
<body>
  <div class="toolbar"><button type="button" onclick="window.print()">Imprimer / enregistrer PDF</button></div>
  <main class="page">
    ${companyHeaderHtml()}
    <section class="doc-strip">
      <div>
        <span class="doc-kicker">Atelier SCR</span>
        <h1>Bon de prise en charge atelier</h1>
        <div class="doc-number">${htmlEscape(pickup.pickupNumber)}</div>
      </div>
      <div class="meta">
        <div><span>Date</span><strong>${htmlEscape(formatDate(pickup.pickupDate))}</strong></div>
        <div><span>Heure</span><strong>${htmlEscape(pickup.pickupTime || "-")}</strong></div>
        <div><span>Statut</span><strong>Retiré du site</strong></div>
      </div>
    </section>
    <section class="grid">
      <div class="box"><span>Client</span><strong>${htmlEscape(pickup.clientName)}</strong></div>
      <div class="box"><span>Site</span><strong>${htmlEscape(pickup.siteAddress || "-")}</strong></div>
      <div class="box"><span>Technicien SCR</span><strong>${htmlEscape(pickup.technicianName || "-")}</strong></div>
      <div class="box"><span>Représentant client</span><strong>${htmlEscape(pickup.clientRepresentative || "-")} ${pickup.clientRole ? `- ${htmlEscape(pickup.clientRole)}` : ""}</strong></div>
      <div class="box"><span>Motif du retrait</span><strong>${htmlEscape(pickup.reason)}</strong></div>
      <div class="box"><span>État apparent général</span><strong>${htmlEscape(pickup.apparentState || "-")}</strong></div>
    </section>
    <p class="notice">Le client confirme avoir remis à SCR SARL les équipements listés ci-dessous pour diagnostic, maintenance, recharge, réparation ou mise en conformité en atelier.</p>
    <table>
      <thead><tr><th>N°</th><th>Code / repère</th><th>Équipement</th><th>Capacité</th><th>Marque</th><th>État apparent</th><th>Observation</th></tr></thead>
      <tbody>${items.map((item, index) => `<tr><td>${index + 1}</td><td>${htmlEscape(item.code || "-")}</td><td>${htmlEscape(item.equipmentType || "-")}</td><td>${htmlEscape(item.capacity || "-")}</td><td>${htmlEscape(item.brand || "-")}</td><td>${htmlEscape(item.apparentState || "-")}</td><td>${htmlEscape(item.observation || "-")}</td></tr>`).join("")}</tbody>
    </table>
    ${pickup.observations ? `<div class="box" style="margin-bottom:7mm;"><span>Observations</span>${htmlEscape(pickup.observations)}</div>` : ""}
    ${photos.length ? `<section class="photos">${photos.map((photo, index) => `<img src="${htmlEscape(photo)}" alt="Photo avant retrait ${index + 1}">`).join("")}</section>` : ""}
    <section class="signatures">
      <div class="signature-box"><strong>Signature client</strong><div class="muted">${htmlEscape(pickup.clientRepresentative || "Représentant client")}</div>${pickup.clientSignature ? `<img src="${htmlEscape(pickup.clientSignature)}" alt="Signature client">` : `<p class="muted">Signature non renseignée.</p>`}</div>
      <div class="signature-box"><strong>Signature technicien SCR</strong><div class="muted">${htmlEscape(pickup.technicianName || "Technicien SCR")}</div>${pickup.technicianSignature ? `<img src="${htmlEscape(pickup.technicianSignature)}" alt="Signature technicien">` : `<p class="muted">Signature non renseignée.</p>`}</div>
    </section>
    <footer>
      SCR SARL - Service Commercial et Représentation | ${htmlEscape(COMPANY.address)} | ${htmlEscape(COMPANY.phone)} | ${htmlEscape(COMPANY.email)}
      <div class="footer-red">Document de traçabilité Atelier SCR</div>
    </footer>
  </main>
  ${printWhenImagesReadyScript(autoPrint)}
</body>
</html>`;
}

function renderWorkshopPrintHtml(item, autoPrint = false) {
  const history = Array.isArray(item.history) ? item.history : [];
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${htmlEscape(item.workOrderNumber)} - Atelier SCR</title>
  <style>
    :root { --ink:#14213d; --muted:#667085; --line:#d8e0dc; --green:#178c55; --soft:#f5f8f7; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #eef3f1; color: #1f2937; font-family: Inter, "Source Sans Pro", Arial, sans-serif; }
    .page { width: 210mm; min-height: 297mm; margin: 16px auto; padding: 18mm; background: white; box-shadow: 0 12px 40px rgba(15, 23, 42, .12); }
    header { display: flex; justify-content: space-between; gap: 24px; border-bottom: 3px solid var(--green); padding-bottom: 14px; }
    .brand { display: flex; gap: 12px; align-items: center; }
    .logo { width: 142px; height: 78px; object-fit: contain; border: 1px solid var(--line); border-radius: 8px; background: white; padding: 5px; }
    h1 { margin: 18px 0 6px; color: var(--ink); font-size: 25px; letter-spacing: 0; }
    h2 { margin: 0 0 10px; color: var(--ink); font-size: 15px; }
    p { margin: 0; }
    .muted { color: var(--muted); font-size: 12px; }
    .badge { display: inline-flex; border-radius: 999px; padding: 5px 10px; background: #e8f5ee; color: #10633c; font-weight: 700; font-size: 12px; }
    .grid { display: grid; grid-template-columns: repeat(12, 1fr); gap: 12px; margin-top: 14px; }
    .card { border: 1px solid var(--line); border-radius: 8px; padding: 12px; background: #fff; break-inside: avoid; }
    .span-4 { grid-column: span 4; } .span-6 { grid-column: span 6; } .span-12 { grid-column: span 12; }
    dl { display: grid; grid-template-columns: 36% 1fr; gap: 7px 10px; margin: 0; }
    dt { color: var(--muted); font-size: 11px; text-transform: uppercase; }
    dd { margin: 0; font-size: 13px; }
    .flow { display: flex; flex-wrap: wrap; gap: 6px; }
    .flow span { border: 1px solid var(--line); border-radius: 999px; padding: 5px 8px; font-size: 11px; color: var(--muted); }
    .flow .active { border-color: var(--green); color: var(--green); background: #edf8f2; font-weight: 700; }
    .photo-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    figure { margin: 0; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; background: var(--soft); break-inside: avoid; }
    figure img { width: 100%; height: 165px; object-fit: cover; display: block; }
    figcaption { padding: 7px 9px; font-size: 11px; color: var(--muted); }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border-bottom: 1px solid var(--line); padding: 8px; text-align: left; vertical-align: top; }
    th { color: var(--muted); text-transform: uppercase; font-size: 11px; }
    .actions { position: sticky; top: 0; display: flex; justify-content: center; gap: 8px; padding: 10px; background: rgba(238, 243, 241, .92); backdrop-filter: blur(8px); }
    button { border: 0; border-radius: 7px; padding: 10px 14px; background: var(--green); color: white; font-weight: 700; cursor: pointer; }
    @media print {
      body { background: white; }
      .actions { display: none; }
      .page { margin: 0; width: auto; min-height: auto; box-shadow: none; break-after: page; }
      .card, figure, tr { break-inside: avoid; page-break-inside: avoid; }
    }
    @media (max-width: 820px) {
      .page { width: auto; min-height: auto; margin: 0; padding: 18px; }
      header, .brand { align-items: flex-start; }
      .span-4, .span-6, .span-12 { grid-column: span 12; }
      .photo-grid { grid-template-columns: 1fr; }
    }
    ${companyHeaderCss()}
  </style>
</head>
<body>
  <div class="actions">
    <button onclick="printWhenImagesReady()">Exporter PDF</button>
  </div>
  <main class="page">
    ${companyHeaderHtml()}
    <section class="doc-strip">
      <div><span class="doc-kicker">Atelier securite incendie</span><h1>DOSSIER ATELIER SCR</h1><p class="muted">Fiche de suivi atelier, photos et historique de l'equipement.</p></div>
      <div style="text-align:right;"><span class="badge">${htmlEscape(workshopStatusLabel(item.status))}</span><p class="muted" style="margin-top:8px;">Ordre ${htmlEscape(item.workOrderNumber)} - ${htmlEscape(item.receivedDate)}</p></div>
    </section>
    <section class="grid">
      <article class="card span-6">
        <h2>Equipement</h2>
        <dl>
          <dt>Identifiant QR</dt><dd>${htmlEscape(item.equipmentId || item.qrCode || "-")}</dd>
          <dt>Type</dt><dd>${htmlEscape(item.equipmentType || "-")}</dd>
          <dt>Marque</dt><dd>${htmlEscape(item.brand || "-")}</dd>
          <dt>Capacite</dt><dd>${htmlEscape(item.capacity || "-")}</dd>
        </dl>
      </article>
      <article class="card span-6">
        <h2>Client</h2>
        <dl>
          <dt>Client</dt><dd>${htmlEscape(item.clientName || "-")}</dd>
          <dt>Site</dt><dd>${htmlEscape(item.siteAddress || "-")}</dd>
          <dt>Technicien</dt><dd>${htmlEscape(item.assignedName || item.assignedUserId || "-")}</dd>
          <dt>Date reception</dt><dd>${htmlEscape(item.receivedDate || "-")}</dd>
        </dl>
      </article>
      <article class="card span-12">
        <h2>Parcours atelier</h2>
        <div class="flow">${["reception", "diagnostic", "attente_pieces", "recharge", "reparation", "essai", "controle_qualite", "pret_livraison", "restitue"].map((status) => `<span class="${status === item.status ? "active" : ""}">${htmlEscape(workshopStatusLabel(status))}</span>`).join("")}</div>
      </article>
      ${workshopTextCard("Reception", [["Motif", item.reason], ["Etat apparent", item.apparentState]])}
      ${workshopTextCard("Diagnostic", [["Diagnostic", item.diagnostic]])}
      ${workshopTextCard("Travaux", [["Operations", item.operations], ["Pieces utilisees", item.partsUsed], ["Essais", item.testsDone], ["Controle final", item.finalControl]])}
      ${workshopPartsSection(item.partsUsedItems || [])}
      ${workshopPhotoSection(item, "Photos avant", "before", item.beforePhotos || [])}
      ${workshopPhotoSection(item, "Photos apres", "after", item.afterPhotos || [])}
      ${workshopAttachmentSection("Fichiers atelier", item.attachments || [])}
      <article class="card span-12">
        <h2>Historique</h2>
        <table>
          <thead><tr><th>Date</th><th>Utilisateur</th><th>Statut</th><th>Action</th></tr></thead>
          <tbody>${history.length ? history.map((entry) => `<tr><td>${htmlEscape(entry.at || "-")}</td><td>${htmlEscape(entry.by || "-")}</td><td>${htmlEscape(workshopStatusLabel(entry.status) || "-")}</td><td>${htmlEscape(entry.action || "-")}</td></tr>`).join("") : `<tr><td colspan="4">Aucun historique.</td></tr>`}</tbody>
        </table>
      </article>
    </section>
  </main>
  ${printWhenImagesReadyScript(autoPrint)}
</body>
</html>`;
}

function workshopTextCard(title, rows) {
  const visible = rows.filter(([, value]) => String(value || "").trim());
  if (!visible.length) return "";
  return `<article class="card span-12"><h2>${htmlEscape(title)}</h2><dl>${visible.map(([label, value]) => `<dt>${htmlEscape(label)}</dt><dd>${htmlEscape(value)}</dd>`).join("")}</dl></article>`;
}

function workshopPartsSection(parts) {
  if (!Array.isArray(parts) || !parts.length) return "";
  return `<article class="card span-12"><h2>Pieces detachees utilisees</h2><table><thead><tr><th>Reference</th><th>Designation</th><th>Quantite</th></tr></thead><tbody>${parts.map((part) => `<tr><td>${htmlEscape(part.reference || "-")}</td><td>${htmlEscape(part.designation || "-")}</td><td>${htmlEscape(String(part.quantity || 0))}</td></tr>`).join("")}</tbody></table></article>`;
}

function workshopPhotoSection(item, title, section, photos) {
  if (!Array.isArray(photos) || !photos.length) return "";
  return `<article class="card span-12"><h2>${htmlEscape(title)}</h2><div class="photo-grid">${photos.map((photo, index) => {
    const url = workshopPhotoUrl(item.id, section, index);
    return `<figure><a href="${htmlEscape(url)}" target="_blank" rel="noopener"><img src="${htmlEscape(url)}" alt="${htmlEscape(title)} ${index + 1}"></a><figcaption>${htmlEscape(title)} ${index + 1} - cliquer pour ouvrir</figcaption></figure>`;
  }).join("")}</div></article>`;
}

function workshopPhotoUrl(itemId, section, index) {
  return `/api/workshop/${encodeURIComponent(itemId)}/photo/${section}/${index}`;
}

function workshopAttachmentSection(title, files) {
  if (!Array.isArray(files) || !files.length) return "";
  return `<article class="card span-12"><h2>${htmlEscape(title)}</h2><table><thead><tr><th>Nom</th><th>Type</th><th>Ouverture</th></tr></thead><tbody>${files.map((file) => `<tr><td>${htmlEscape(file.name || "piece-jointe")}</td><td>${htmlEscape(file.type || "-")}</td><td><a href="${htmlEscape(file.dataUrl)}" target="_blank" rel="noopener">Ouvrir le fichier</a></td></tr>`).join("")}</tbody></table></article>`;
}

function printWhenImagesReadyScript(autoPrint = false) {
  return `<script>
    function waitForImage(img) {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise((resolve) => {
        const done = () => resolve();
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", done, { once: true });
      });
    }
    function printWhenImagesReady() {
      const images = Array.from(document.images || []);
      const timeout = new Promise((resolve) => setTimeout(resolve, 5000));
      Promise.race([
        Promise.all(images.map(waitForImage)),
        timeout
      ]).then(() => setTimeout(() => window.print(), 600));
    }
    ${autoPrint ? `window.addEventListener("load", printWhenImagesReady);` : ""}
  </script>`;
}

function renderReportPrintHtml(report, autoPrint = false, audience = "internal") {
  const details = Object.entries(report.typeDetails || {}).filter(([key, value]) => !key.startsWith("_") && !["consolidated", "sourceReportCount", "sourceReportNumbers"].includes(key) && value);
  const files = report.sectionFiles || {};
  const mailto = reportMailto(report);
  const insights = buildReportInsights(report);
  const quality = reportQualityChecks(report);
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Rapport SCR - ${htmlEscape(report.clientName)}</title>
  <style>
    :root { --navy:#10243f; --green:#0f766e; --ink:#17211f; --muted:#64716d; --line:#dbe3e0; --soft:#f4f7f6; --white:#fff; --red:#b42318; --orange:#c05621; --yellow:#a16207; --ok:#15803d; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #e9efed; color: var(--ink); font-family: Inter, "Source Sans Pro", "Source Sans 3", Arial, sans-serif; line-height: 1.45; }
    .toolbar { position: sticky; top: 0; z-index: 5; display: flex; justify-content: flex-end; gap: 10px; padding: 12px; background: #e9efed; border-bottom: 1px solid var(--line); }
    button, .email-btn { min-height: 40px; border: 0; border-radius: 7px; padding: 0 14px; background: var(--green); color: white; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; text-decoration: none; }
    .page { width: min(100%, 210mm); margin: 0 auto 18px; background: var(--white); min-height: 297mm; padding: 16mm; box-shadow: 0 16px 50px rgba(16,36,63,.12); position: relative; }
    .cover { display: grid; gap: 18px; }
    .topline { display: flex; justify-content: space-between; gap: 18px; align-items: flex-start; border-bottom: 3px solid var(--navy); padding-bottom: 16px; }
    .brand { display: flex; gap: 13px; align-items: center; }
    .logo { width: 145px; height: 80px; object-fit: contain; border-radius: 10px; border: 1px solid var(--line); background: white; padding: 5px; }
    .brand h1 { margin: 0; font-size: 1.08rem; color: var(--navy); letter-spacing: 0; }
    .brand p, .doc-meta p { margin: 2px 0 0; color: var(--muted); font-size: .8rem; }
    .doc-meta { text-align: right; color: var(--navy); }
    .doc-meta strong { display: block; font-size: .95rem; }
    .hero { display: grid; grid-template-columns: 1.5fr .9fr; gap: 16px; align-items: stretch; }
    .title-card { border-radius: 8px; background: var(--navy); color: white; padding: 22px; min-height: 145px; display: flex; flex-direction: column; justify-content: space-between; }
    .title-card .eyebrow { color: #9fd5ca; font-size: .78rem; font-weight: 900; text-transform: uppercase; letter-spacing: .08em; }
    .title-card h2 { margin: 8px 0 0; font-size: 2rem; line-height: 1.08; letter-spacing: 0; }
    .status-card { border: 1px solid var(--line); border-radius: 8px; padding: 18px; background: var(--soft); display: flex; flex-direction: column; justify-content: space-between; }
    .badge { display: inline-flex; align-items: center; width: fit-content; border-radius: 999px; padding: 5px 10px; font-size: .78rem; font-weight: 900; color: var(--navy); background: #e7eef6; }
    .badge.status { color: white; background: var(--green); }
    .badge.critique { color: white; background: var(--red); }
    .badge.haute { color: white; background: var(--orange); }
    .badge.moyenne { color: #3f2d02; background: #fde68a; }
    .badge.faible { color: white; background: var(--ok); }
    .quality-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
    .quality-item { border: 1px solid var(--line); border-radius: 8px; background: white; padding: 10px; break-inside: avoid; }
    .quality-item strong { display: block; color: var(--navy); font-size: .85rem; margin-bottom: 4px; }
    .quality-item span { display: inline-flex; border-radius: 999px; padding: 4px 8px; font-size: .72rem; font-weight: 900; }
    .quality-item.ok span { background: #dcfce7; color: var(--ok); }
    .quality-item.warn span { background: #ffedd5; color: var(--orange); }
    .meta-grid, .kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
    .info-card, .kpi, .section-card, .recommendation, .equipment-card, .signature-card { border: 1px solid var(--line); border-radius: 8px; background: white; padding: 12px; break-inside: avoid; }
    .info-card span, .kpi span, .section-title span { display: block; color: var(--muted); font-size: .72rem; font-weight: 900; text-transform: uppercase; letter-spacing: .04em; }
    .info-card strong { display: block; margin-top: 4px; font-size: .95rem; color: var(--navy); overflow-wrap: anywhere; }
    .kpi strong { display: block; color: var(--navy); font-size: 1.8rem; margin-top: 3px; }
    .kpi.ok strong { color: var(--ok); }
    .kpi.warn strong { color: var(--orange); }
    .kpi.bad strong { color: var(--red); }
    .section-title { display: flex; justify-content: space-between; gap: 12px; align-items: end; margin: 22px 0 10px; break-after: avoid; }
    .section-title h3 { margin: 0; color: var(--navy); font-size: 1.03rem; text-transform: uppercase; letter-spacing: .02em; }
    .section-card p { margin: 0; white-space: pre-wrap; color: #273633; }
    .anomaly-table { width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; break-inside: avoid; }
    .anomaly-table th { background: var(--navy); color: white; font-size: .73rem; text-transform: uppercase; letter-spacing: .04em; text-align: left; padding: 9px; }
    .anomaly-table td { border-top: 1px solid var(--line); padding: 9px; vertical-align: top; font-size: .86rem; }
    .thumb { width: 54px; height: 42px; object-fit: cover; border-radius: 6px; border: 1px solid var(--line); background: var(--soft); }
    .recommendation-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .recommendation strong { color: var(--navy); display: block; margin-bottom: 6px; }
    .recommendation dl, .equipment-card dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 10px 0 0; }
    dt { color: var(--muted); font-size: .72rem; font-weight: 900; text-transform: uppercase; }
    dd { margin: 2px 0 0; color: var(--navy); overflow-wrap: anywhere; }
    .photo-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; align-items: start; }
    figure { margin: 0; border: 1px solid var(--line); border-radius: 8px; padding: 8px; background: white; break-inside: avoid; page-break-inside: avoid; }
    figure img { width: 100%; height: 118px; object-fit: contain; border-radius: 6px; display: block; background: var(--soft); }
    figcaption { margin-top: 6px; color: var(--muted); font-size: .78rem; }
    .signature-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    .signature-img { width: 100%; height: 105px; object-fit: contain; border: 1px dashed var(--line); border-radius: 7px; background: var(--soft); }
    .stamp { display: grid; place-items: center; min-height: 105px; border: 2px solid var(--green); border-radius: 8px; color: var(--green); font-weight: 900; text-align: center; }
    .stamp img { width: 86px; height: 48px; object-fit: contain; margin-bottom: 6px; }
    .page-break { break-before: page; page-break-before: always; }
    .equipment-card { margin-bottom: 10px; }
    .checklist { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 10px; }
    .check { border-radius: 6px; background: var(--soft); padding: 6px 8px; font-size: .78rem; }
    .check b { color: var(--navy); }
    .report-footer { margin-top: 22px; padding-top: 10px; border-top: 1px solid var(--line); color: var(--muted); font-size: .72rem; display: flex; justify-content: space-between; }
    @media print {
      body { background: white; }
      .toolbar { display: none; }
      .page { width: auto; min-height: auto; margin: 0; padding: 0; box-shadow: none; }
      table, thead, tbody, .anomaly-table, tr, .info-card, .kpi, .recommendation, .equipment-card, figure, .signature-card { break-inside: avoid; page-break-inside: avoid; }
      figure img { max-height: 115px; object-fit: contain; }
      .section-title { break-after: avoid; page-break-after: avoid; }
      a { color: var(--ink); }
    }
    @media (max-width: 760px) {
      .page { padding: 18px; min-height: auto; }
      .topline, .hero { grid-template-columns: 1fr; display: grid; }
      .doc-meta { text-align: left; }
      .meta-grid, .kpi-grid, .quality-grid, .recommendation-grid, .photo-grid, .signature-grid { grid-template-columns: 1fr; }
      .anomaly-table { display: block; overflow-x: auto; }
    }
    @page { size: A4 portrait; margin: 12mm; }
    ${companyHeaderCss()}
  </style>
</head>
<body>
  <div class="toolbar">
    <a class="email-btn" href="${htmlEscape(mailto)}">Envoyer email</a>
    <button onclick="printWhenImagesReady()">Imprimer / enregistrer PDF</button>
  </div>
  <main class="page cover">
    ${companyHeaderHtml()}
    <section class="doc-strip">
      <div>
        <span class="doc-kicker">Rapport client</span>
        <h2>RAPPORT D'INTERVENTION TERRAIN</h2>
        <p class="muted">${htmlEscape(reportTypes[report.reportType] || reportTypes.audit)}</p>
      </div>
      <div class="doc-meta">
        <strong>${htmlEscape(report.reportNumber || report.id)}</strong>
        <p>Date: ${htmlEscape(report.visitDate)}</p>
        <p>Généré le ${htmlEscape(new Date().toLocaleString("fr-CA"))}</p>
      </div>
    </section>
    <section class="hero">
      <div class="title-card">
        <div>
          <span class="eyebrow">Rapport client</span>
          <h2>RAPPORT D'INTERVENTION TERRAIN</h2>
        </div>
        <span>${htmlEscape(reportTypes[report.reportType] || reportTypes.audit)}</span>
      </div>
      <aside class="status-card">
        <span class="badge status">${htmlEscape(interventionStatusLabel(report.interventionStatus))}</span>
        <div>
          <span class="section-title"><span>Statut général</span></span>
          <strong style="font-size:1.35rem;color:var(--navy);">${htmlEscape(insights.generalStatus)}</strong>
          <p class="muted" style="margin:8px 0 0;">Validation interne: ${htmlEscape(reportStatusLabel(report.status))}</p>
        </div>
      </aside>
    </section>

    <section class="meta-grid">
      ${printInfoCard("Client", report.clientName)}
      ${printInfoCard("Site", report.siteAddress)}
      ${printInfoCard("Technicien", report.technicianName || report.technicianId)}
      ${printInfoCard("Type intervention", reportTypes[report.reportType] || reportTypes.audit)}
      ${printInfoCard("Heure d'arrivée", report.arrivalTime || "-")}
      ${printInfoCard("Heure de départ", report.departureTime || "-")}
      ${printInfoCard("Durée", interventionDurationLabel(report.arrivalTime, report.departureTime))}
      ${printInfoCard("GPS", gpsLabel(report))}
    </section>

    ${printSectionTitle("Contrôle qualité", "Points contrôlés avant validation et diffusion")}
    <section class="quality-grid">
      ${quality.map((item) => `<article class="quality-item ${item.ok ? "ok" : "warn"}"><strong>${htmlEscape(item.label)}</strong><span>${htmlEscape(item.ok ? "OK" : "À vérifier")}</span><p class="muted" style="margin:6px 0 0;">${htmlEscape(item.detail)}</p></article>`).join("")}
    </section>

    ${printSectionTitle("Résumé de l'intervention", "Travaux réalisés et contexte terrain")}
    <section class="section-card"><p>${htmlEscape(report.summary || "-")}</p>${printAttachments(files.summary)}</section>

    ${printSectionTitle("Synthèse générale", "Lecture client en moins de 30 secondes")}
    <section class="kpi-grid">
      ${printKpi("Équipements contrôlés", insights.totalEquipment, "")}
      ${printKpi("Conformes", insights.conformCount, "ok")}
      ${printKpi("Non conformes", insights.nonConformCount, insights.nonConformCount ? "warn" : "ok")}
      ${printKpi("Hors service", insights.outOfServiceCount, insights.outOfServiceCount ? "bad" : "ok")}
      ${printKpi("Conformité", `${insights.complianceRate}%`, insights.complianceRate >= 85 ? "ok" : "warn")}
    </section>

    ${details.length ? `${printSectionTitle("Détails du contrôle", "Informations spécifiques au type de rapport")}<section class="meta-grid">${details.map(([key, value]) => printInfoCard(key, value)).join("")}</section>` : ""}

    ${printSectionTitle("Liste des anomalies", `${insights.anomalies.length} point(s) identifié(s)`)}
    ${printAnomalyTable(insights.anomalies)}

    ${printSectionTitle("Recommandations", "Actions proposées par SCR")}
    <section class="recommendation-grid">${insights.recommendations.map(printRecommendationCard).join("")}</section>

    ${insights.gallery.length ? `${printSectionTitle("Galerie photos", "Photos terrain et pièces jointes")}<section class="photo-grid">${insights.gallery.map((photo) => `<figure><img src="${htmlEscape(photo.src)}" alt="${htmlEscape(photo.caption)}"><figcaption>${htmlEscape(photo.caption)}</figcaption></figure>`).join("")}</section>` : ""}

    ${printSectionTitle("Signatures", "Validation de l'intervention")}
    <section class="signature-grid">
      <div class="signature-card"><span class="label">Technicien</span><strong>${htmlEscape(report.technicianName || report.technicianId)}</strong>${report.typeDetails?.technicianSignature ? `<img class="signature-img" src="${htmlEscape(report.typeDetails.technicianSignature)}" alt="Signature technicien">` : `<p class="muted">Signature technicien non ajoutée</p>`}</div>
      <div class="signature-card"><span class="label">Client</span>${report.signature ? `<img class="signature-img" src="${htmlEscape(report.signature)}" alt="Signature client">` : `<p class="muted">Signature client non recueillie sur site. Rapport clôturé par SCR sur la base des constats terrain.</p>`}</div>
      <div class="signature-card"><span class="label">Tampon SCR</span><div class="stamp"><div><img src="/assets/1.scr-logo-officiel.webp" alt="SCR"><br>${htmlEscape(COMPANY.legalName)}<br><small>NIF ${htmlEscape(COMPANY.nif)}</small></div></div></div>
    </section>

    <footer class="report-footer"><span>${htmlEscape(COMPANY.legalName)} · NIF ${htmlEscape(COMPANY.nif)} · RCCM ${htmlEscape(COMPANY.rccm)}</span><span>${htmlEscape(report.reportNumber || report.id)}</span></footer>
  </main>
  ${insights.equipmentCards.length ? `<section class="page page-break">${printSectionTitle("Détail des équipements", "Carte individuelle par équipement contrôlé")} ${insights.equipmentCards.map(printEquipmentCard).join("")}<footer class="report-footer"><span>Détail des équipements</span><span>${htmlEscape(report.reportNumber || report.id)}</span></footer></section>` : ""}
  ${insights.majorAnomalies.length ? `<section class="page page-break">${printSectionTitle("Anomalies détaillées", "Points importants à traiter")} ${insights.majorAnomalies.map(printDetailedAnomaly).join("")}<footer class="report-footer"><span>Anomalies détaillées</span><span>${htmlEscape(report.reportNumber || report.id)}</span></footer></section>` : ""}
  <section class="page page-break">
    ${printSectionTitle("Recommandations finales", "Synthèse des priorités SCR")}
    <section class="section-card">
      <p>${htmlEscape(finalRecommendationSummary(report, insights))}</p>
    </section>
    <section class="recommendation-grid" style="margin-top:10px;">${insights.recommendations.map(printRecommendationCard).join("")}</section>
    <footer class="report-footer"><span>Fin du rapport</span><span>${htmlEscape(report.reportNumber || report.id)}</span></footer>
  </section>
  ${printWhenImagesReadyScript(autoPrint)}
</body>
</html>`;
}

function printBox(label, value) {
  return `<div class="box"><span class="label">${htmlEscape(label)}</span>${htmlEscape(value || "-")}</div>`;
}

function printInfoCard(label, value) {
  return `<div class="info-card"><span>${htmlEscape(label)}</span><strong>${htmlEscape(value || "-")}</strong></div>`;
}

function printKpi(label, value, tone = "") {
  return `<div class="kpi ${htmlEscape(tone)}"><span>${htmlEscape(label)}</span><strong>${htmlEscape(value)}</strong></div>`;
}

function printSectionTitle(title, subtitle = "") {
  return `<div class="section-title"><div><span>${htmlEscape(subtitle)}</span><h3>${htmlEscape(title)}</h3></div></div>`;
}

function reportStatusLabel(status) {
  return ({
    Brouillon: "Brouillon",
    "Soumis validation": "Soumis pour validation",
    Valide: "Valide",
    "Correction demandee": "Correction demandee"
  })[status] || status || "-";
}

function reportQualityChecks(report) {
  const hasStructuredContent = Boolean((report.equipmentItems || []).length || String(report.anomalies || "").trim() || (report.anomalyItems || []).length);
  return [
    {
      label: "Validation client",
      ok: true,
      detail: report.signature ? "Signature client présente." : "Signature client non recueillie sur site, non bloquante."
    },
    {
      label: "Temps intervention",
      ok: Boolean(report.arrivalTime && report.departureTime),
      detail: report.arrivalTime && report.departureTime ? interventionDurationLabel(report.arrivalTime, report.departureTime) : "Heures d'arrivée ou de départ incomplètes."
    },
    {
      label: "Localisation GPS",
      ok: Boolean(report.gpsLatitude && report.gpsLongitude),
      detail: gpsLabel(report)
    },
    {
      label: "Donnees techniques",
      ok: hasStructuredContent,
      detail: hasStructuredContent ? "Équipements ou anomalies structurés." : "Aucun équipement ou anomalie structuré."
    },
    {
      label: "Statut intervention",
      ok: report.interventionStatus === "terminee",
      detail: interventionStatusLabel(report.interventionStatus)
    }
  ];
}

function printAnomalyTable(anomalies) {
  const rows = anomalies.length ? anomalies : [{
    number: 1,
    equipment: "Aucune anomalie relevée",
    location: "-",
    description: "Aucune anomalie signalée sur le rapport.",
    severity: "Faible",
    photo: ""
  }];
  return `<table class="anomaly-table">
    <thead><tr><th>N°</th><th>Équipement</th><th>Emplacement</th><th>Anomalie</th><th>Gravité</th><th>Photo</th></tr></thead>
    <tbody>${rows.map((item) => `<tr>
      <td>${htmlEscape(item.number)}</td>
      <td>${htmlEscape(item.equipment)}</td>
      <td>${htmlEscape(item.location)}</td>
      <td>${htmlEscape(item.description)}</td>
      <td><span class="badge ${severityClass(item.severity)}">${htmlEscape(item.severity)}</span></td>
      <td>${item.photo ? `<img class="thumb" src="${htmlEscape(item.photo)}" alt="Photo anomalie">` : `<span class="muted">-</span>`}</td>
    </tr>`).join("")}</tbody>
  </table>`;
}

function printRecommendationCard(item) {
  return `<article class="recommendation">
    <strong>${htmlEscape(item.action)}</strong>
    <dl>
      <div><dt>Priorité</dt><dd><span class="badge ${severityClass(item.priority)}">${htmlEscape(item.priority)}</span></dd></div>
      <div><dt>Délai conseillé</dt><dd>${htmlEscape(item.delay)}</dd></div>
      <div><dt>Équipement</dt><dd>${htmlEscape(item.equipment)}</dd></div>
      <div><dt>Origine</dt><dd>${htmlEscape(item.source)}</dd></div>
    </dl>
  </article>`;
}

function printEquipmentCard(item) {
  const checks = Object.entries(item.checklist || {});
  return `<article class="equipment-card">
    <div style="display:flex;justify-content:space-between;gap:12px;align-items:start;">
      <div><strong>${htmlEscape(item.reference || item.category || "Équipement sans référence")}</strong><div class="muted">${htmlEscape(item.location || "Emplacement non précisé")}</div></div>
      <span class="badge">${htmlEscape(equipmentStatusLabel(item.status))}</span>
    </div>
    <dl>
      <div><dt>QR / Numero</dt><dd>${htmlEscape(item.reference || "-")}</dd></div>
      <div><dt>Type</dt><dd>${htmlEscape(item.category || "-")}</dd></div>
      <div><dt>Marque / modèle</dt><dd>${htmlEscape(item.model || "-")}</dd></div>
      <div><dt>Action réalisée</dt><dd>${htmlEscape(equipmentActionLabel(item.action))}</dd></div>
    </dl>
    ${item.photo ? `<figure style="margin-top:10px;"><img src="${htmlEscape(item.photo)}" alt="Photo équipement"><figcaption>${htmlEscape(item.reference || item.category || "Équipement")}</figcaption></figure>` : ""}
    ${checks.length ? `<div class="checklist">${checks.map(([key, value]) => `<div class="check"><b>${htmlEscape(key)}</b><br>${htmlEscape(value === "NOK" ? "Non conforme" : value)}</div>`).join("")}</div>` : ""}
    ${item.notes ? `<p style="margin:10px 0 0;"><strong>Observations :</strong> ${htmlEscape(item.notes)}</p>` : ""}
  </article>`;
}

function printDetailedAnomaly(item) {
  return `<article class="equipment-card">
    <div style="display:flex;justify-content:space-between;gap:12px;">
      <strong>Anomalie ${htmlEscape(item.number)} - ${htmlEscape(item.equipment)}</strong>
      <span class="badge ${severityClass(item.severity)}">${htmlEscape(item.severity)}</span>
    </div>
    <dl>
      <div><dt>Emplacement</dt><dd>${htmlEscape(item.location)}</dd></div>
      <div><dt>Équipement</dt><dd>${htmlEscape(item.equipment)}</dd></div>
      <div><dt>Statut action</dt><dd>${htmlEscape(item.status || "-")}</dd></div>
      <div><dt>Responsable</dt><dd>${htmlEscape(item.responsible || "-")}</dd></div>
      <div><dt>Échéance / délai</dt><dd>${htmlEscape(item.delay || "-")}</dd></div>
      <div><dt>Devis requis</dt><dd>${item.quoteRequired ? "Oui" : "Non"}</dd></div>
    </dl>
    <p style="margin-top:10px;">${htmlEscape(item.description)}</p>
    ${item.photo ? `<figure style="margin-top:10px;"><img src="${htmlEscape(item.photo)}" alt="Photo anomalie"><figcaption>Photo associée à l'anomalie</figcaption></figure>` : ""}
  </article>`;
}

function buildReportInsights(report) {
  const equipment = Array.isArray(report.equipmentItems) ? report.equipmentItems : [];
  const conformCount = equipment.filter((item) => item.status === "conforme" && !hasNokChecklist(item)).length;
  const nonConformCount = equipment.filter((item) => ["surveillance", "anomalie"].includes(item.status) || hasNokChecklist(item)).length;
  const outOfServiceCount = equipment.filter((item) => item.status === "critique").length;
  const totalEquipment = equipment.length;
  const complianceRate = totalEquipment ? Math.round((conformCount / totalEquipment) * 100) : 100;
  const anomalies = buildReportAnomalies(report, equipment);
  const recommendations = buildReportRecommendations(report, equipment, anomalies);
  const gallery = buildReportGallery(report, equipment);
  return {
    totalEquipment,
    conformCount,
    nonConformCount,
    outOfServiceCount,
    complianceRate,
    generalStatus: generalReportStatus(report, anomalies, outOfServiceCount),
    anomalies,
    majorAnomalies: anomalies.filter((item) => ["Critique", "Haute"].includes(item.severity)),
    recommendations,
    gallery,
    equipmentCards: equipment
  };
}

function buildReportAnomalies(report, equipment) {
  const anomalies = [];
  const explicitRefs = new Set((report.anomalyItems || []).filter(item => !isConformOnlyAnomaly(item)).map(item => String(item.equipmentRef || '').trim().toLowerCase()).filter(Boolean));
  (report.anomalyItems || []).forEach((item) => {
    if (isConformOnlyAnomaly(item)) return;
    anomalies.push({
      number: anomalies.length + 1,
      id: item.id,
      equipment: item.equipmentRef || "Observation générale",
      location: item.location || "-",
      description: item.description || "-",
      severity: severityLabel(item.severity),
      recommendation: item.recommendation || "",
      priority: severityLabel(item.priority || item.severity),
      delay: item.recommendedDelay || item.dueDate || delayForSeverity(severityLabel(item.priority || item.severity)),
      status: correctiveStatusLabel(item.status),
      responsible: item.responsible || "À désigner",
      quoteRequired: Boolean(item.quoteRequired),
      photo: item.photo || ""
    });
  });
  equipment.forEach((item) => {
    if (explicitRefs.has(String(item.assetCode || item.reference || item.code || '').trim().toLowerCase())) return;
    const nok = Object.entries(item.checklist || {}).filter(([, value]) => value === "NOK").map(([key]) => key);
    const needsAction = ["remplacement", "recharge", "devis", "correctif"].includes(item.action);
    if (["surveillance", "anomalie", "critique"].includes(item.status) || nok.length || needsAction) {
      anomalies.push({
        number: anomalies.length + 1,
        equipment: item.reference || item.category || "Équipement",
        location: item.location || "-",
        description: item.notes || [equipmentStatusLabel(item.status), nok.length ? `Points non conformes : ${nok.map(key => ({hose:'flexible',pin:'goupille',pressure:'pression',weight:'poids',body:'corps / étiquetage',qr:'identification',powder:'poudre'}[key] || key)).join(", ")}` : "", needsAction ? `Action: ${equipmentActionLabel(item.action)}` : ""].filter(Boolean).join(" - "),
        severity: severityForEquipment(item),
        photo: item.photo || ""
      });
    }
  });
  if (!anomalies.length && report.anomalies && !isConformOnlyText(report.anomalies)) {
    const photo = firstImageFromFiles(report.sectionFiles?.anomalies || []);
    anomalies.push({
      number: 1,
      equipment: "Observation generale",
      location: report.siteAddress || "-",
      description: report.anomalies,
      severity: "Moyenne",
      photo
    });
  }
  return anomalies;
}

function isConformOnlyAnomaly(item) {
  const description = `${item?.description || ""} ${item?.recommendation || ""}`.trim();
  if (!isConformOnlyText(description)) return false;
  return !item?.quoteRequired && !String(item?.recommendation || "").trim();
}

function isConformOnlyText(value) {
  const text = String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!text.includes("etat final") || !text.includes("conforme")) return false;
  return !/(hors service|remplacer|recharge|maintenance requise|a corriger|non conforme|critique|haute|devis|reparation|fuite|corrosion|absent|manquant)/.test(text);
}

function buildReportRecommendations(report, equipment, anomalies) {
  const structured = (report.anomalyItems || []).filter((item) => item.recommendation || item.quoteRequired).map((item) => ({
    action: item.recommendation || "Préparer un devis correctif.",
    priority: severityLabel(item.priority || item.severity),
    delay: item.recommendedDelay || item.dueDate || delayForSeverity(severityLabel(item.priority || item.severity)),
    equipment: item.equipmentRef || "Zone contrôlée",
    source: item.quoteRequired ? "Anomalie avec devis requis" : "Anomalie structurée"
  }));
  const cards = equipment
    .filter((item) => item.action && item.action !== "aucune")
    .map((item) => ({
      action: equipmentActionLabel(item.action),
      priority: severityForEquipment(item),
      delay: delayForSeverity(severityForEquipment(item)),
      equipment: item.reference || item.category || "Équipement",
      source: item.location || "Controle terrain"
    }));
  if (structured.length) cards.unshift(...structured);
  if (report.recommendations) {
    cards.push({
      action: report.recommendations,
      priority: anomalies.some((item) => item.severity === "Critique") ? "Critique" : "Moyenne",
      delay: anomalies.some((item) => item.severity === "Critique") ? "Immédiat" : "30 jours",
      equipment: "Site / zone contrôlée",
      source: "Recommandation technicien"
    });
  }
  if (!cards.length) {
    cards.push({
      action: "Maintenir le programme de maintenance préventive selon la périodicité prévue.",
      priority: "Faible",
      delay: "Prochaine visite planifiée",
      equipment: "Ensemble du site",
      source: "Synthèse SCR"
    });
  }
  return cards.slice(0, 8);
}

function buildReportGallery(report, equipment) {
  const photos = [];
  reportPdfPhotoItems(report.photos || [], report).forEach((photo, index) => photos.push({
    src: photo.src,
    caption: photo.caption || `Photo terrain ${index + 1}`
  }));
  ["summary", "anomalies", "recommendations"].forEach((section) => {
    (report.sectionFiles?.[section] || []).filter((file) => String(file.type || "").startsWith("image/")).forEach((file) => {
      photos.push({ src: file.dataUrl, caption: file.name || `Photo ${section}` });
    });
  });
  equipment.filter((item) => item.photo).forEach((item) => {
    photos.push({ src: item.photo, caption: item.reference || item.category || "Photo équipement" });
  });
  (report.anomalyItems || []).filter((item) => item.photo).forEach((item, index) => {
    photos.push({ src: item.photo, caption: item.equipmentRef || item.location || `Photo anomalie ${index + 1}` });
  });
  return photos.slice(0, 36);
}

function finalRecommendationSummary(report, insights) {
  const urgent = insights.recommendations.filter((item) => ["Critique", "Haute"].includes(item.priority));
  return [
    `Synthèse : ${insights.totalEquipment} équipement(s) contrôlé(s), ${insights.nonConformCount + insights.outOfServiceCount} point(s) à traiter, conformité estimée à ${insights.complianceRate} %.`,
    urgent.length ? `Travaux urgents : ${urgent.map((item) => item.action).join("; ")}.` : "Aucun travail urgent identifié dans ce rapport.",
    report.interventionStatus === "partielle" ? "Une visite complémentaire est recommandée pour finaliser le contrôle." : "",
    "Date proposée pour la prochaine visite : à confirmer avec le client selon les priorités ci-dessous."
  ].filter(Boolean).join("\n\n");
}

function generalReportStatus(report, anomalies, outOfServiceCount) {
  if (report.interventionStatus === "impossible" || report.interventionStatus === "acces_refuse") return "Intervention non réalisée";
  if (outOfServiceCount || anomalies.some((item) => item.severity === "Critique")) return "Action urgente requise";
  if (report.interventionStatus === "partielle") return "Intervention partielle";
  if (anomalies.length) return "Conforme avec reserves";
  return "Situation maitrisee";
}

function severityForEquipment(item) {
  if (item.status === "critique") return "Critique";
  if (["remplacement", "correctif"].includes(item.action)) return "Haute";
  if (item.status === "anomalie" || hasNokChecklist(item) || item.action === "devis") return "Haute";
  if (item.status === "surveillance" || item.action === "recharge") return "Moyenne";
  return "Faible";
}

function severityLabel(value) {
  return ({
    basse: "Faible",
    Basse: "Faible",
    mineure: "Faible",
    Mineure: "Faible",
    critique: "Critique",
    haute: "Haute",
    moyenne: "Moyenne",
    faible: "Faible",
    Critique: "Critique",
    Haute: "Haute",
    Moyenne: "Moyenne",
    Faible: "Faible"
  })[value] || "Moyenne";
}

function correctiveStatusLabel(value) {
  return ({
    ouverte: "Ouverte",
    en_cours: "En cours",
    cloturee: "Cloturee"
  })[value] || "Ouverte";
}

function hasNokChecklist(item) {
  return Object.values(item.checklist || {}).some((value) => value === "NOK");
}

function severityClass(value) {
  return ({
    Critique: "critique",
    Haute: "haute",
    Moyenne: "moyenne",
    Faible: "faible"
  })[value] || "faible";
}

function delayForSeverity(value) {
  return ({
    Critique: "Immédiat",
    Haute: "7 jours",
    Moyenne: "30 jours",
    Faible: "Prochaine visite"
  })[value] || "À définir";
}

function firstImageFromFiles(files = []) {
  const image = files.find((file) => String(file.type || "").startsWith("image/"));
  return image?.dataUrl || "";
}

function printTextSection(title, text, files = []) {
  return `<h2>${htmlEscape(title)}</h2><section class="box"><p>${htmlEscape(text || "-")}</p>${printAttachments(files)}</section>`;
}

function printAttachments(files = []) {
  const list = Array.isArray(files) ? files : [];
  if (!list.length) return "";
  return `<div class="attachments">${list.map((file) => {
    const isImage = String(file.type || "").startsWith("image/");
    return `<a class="attachment" href="${htmlEscape(file.dataUrl)}" download="${htmlEscape(file.name)}">
      ${isImage ? `<img src="${htmlEscape(file.dataUrl)}" alt="${htmlEscape(file.name)}">` : ""}
      <strong>${htmlEscape(file.name)}</strong><br><span class="muted">${htmlEscape(file.type || "fichier")}</span>
    </a>`;
  }).join("")}</div>`;
}

function printEquipmentItems(items = []) {
  if (!Array.isArray(items) || !items.length) return "";
  return `<h2>Equipements controles</h2><section>${items.map((item, index) => {
    const checklist = Object.entries(item.checklist || {});
    return `<div class="box" style="margin-bottom:10px;">
      <strong>Equipement ${index + 1} - ${htmlEscape(item.reference || item.category || "Sans reference")}</strong>
      <div class="meta" style="margin:10px 0;">
        ${printBox("Emplacement", item.location || "-")}
        ${printBox("Type", item.category || "-")}
        ${printBox("Modele", item.model || "-")}
        ${printBox("Etat / action", `${equipmentStatusLabel(item.status)} / ${equipmentActionLabel(item.action)}`)}
      </div>
      ${item.photo ? `<img src="${htmlEscape(item.photo)}" alt="Photo equipement" style="max-width:260px;max-height:180px;border:1px solid #d8dedb;border-radius:7px;">` : ""}
      ${checklist.length ? `<div class="detail-grid" style="margin-top:10px;">${checklist.map(([key, value]) => printBox(key, value === "NOK" ? "Non conforme" : value)).join("")}</div>` : ""}
      ${item.notes ? `<p style="margin-top:10px;"><strong>Notes :</strong> ${htmlEscape(item.notes)}</p>` : ""}
    </div>`;
  }).join("")}</section>`;
}

function equipmentStatusLabel(value) {
  return ({ conforme: "Conforme", surveillance: "A surveiller", anomalie: "Anomalie", critique: "Critique" })[value] || value || "-";
}

function equipmentActionLabel(value) {
  return ({ aucune: "Aucune", a_surveillance: "A surveiller", remplacement: "Remplacement", recharge: "Recharge", devis: "Devis a prevoir", correctif: "Correctif" })[value] || value || "-";
}

function interventionStatusLabel(value) {
  return ({
    terminee: "Intervention terminee",
    partielle: "Intervention partielle",
    impossible: "Intervention impossible",
    client_absent: "Client absent",
    acces_refuse: "Acces refuse"
  })[value] || value || "-";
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

function gpsLabel(report) {
  return report.gpsLatitude && report.gpsLongitude ? `${report.gpsLatitude}, ${report.gpsLongitude}` : "-";
}

function reportMailto(report) {
  const subject = `Rapport SCR - ${report.clientName} - ${report.visitDate}`;
  const body = [
    `Bonjour,`,
    ``,
    `Veuillez trouver le rapport SCR concernant ${report.clientName}.`,
    ``,
    `Type de rapport : ${reportTypes[report.reportType] || reportTypes.audit}`,
    `Numero de rapport : ${report.reportNumber || "-"}`,
    `Statut intervention : ${interventionStatusLabel(report.interventionStatus)}`,
    `Site : ${report.siteAddress}`,
    `Date : ${report.visitDate}`,
    `Heure arrivee/depart : ${report.arrivalTime || "-"} / ${report.departureTime || "-"}`,
    `Duree sur site : ${interventionDurationLabel(report.arrivalTime, report.departureTime)}`,
    `GPS : ${gpsLabel(report)}`,
    `Equipements controles : ${Array.isArray(report.equipmentItems) ? report.equipmentItems.length : 0}`,
    ``,
    `Resume :`,
    report.summary || "-",
    ``,
    `Anomalies :`,
    report.anomalies || "Aucune anomalie signalee.",
    ``,
    `Recommandations :`,
    report.recommendations || "Aucune recommandation ajoutee.",
    ``,
    `Cordialement,`,
    `SCR`
  ].join("\n");
  return `mailto:${encodeURIComponent(report.clientEmail || "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function renderTechnicalOfferPhase1Pdf() {
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 46;
  const bottom = 58;
  const pages = [];
  let ops = [];
  let y = 790;
  let pageNo = 1;

  const clean = (value) => String(value ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, "\"")
    .replace(/[\u00A0]/g, " ")
    .replace(/[^\x20-\xFF]/g, "")
    .trim();
  const esc = (value) => clean(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const text = (value, x, yy, size = 10, font = "F1") => {
    ops.push(`BT /${font} ${size} Tf ${x} ${yy} Td (${esc(value)}) Tj ET`);
  };
  const line = (x1, y1, x2, y2, width = 0.8) => {
    ops.push(`${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };
  const fillRect = (x, yy, w, h, color = "0.75 0 0") => {
    ops.push(`${color} rg ${x} ${yy} ${w} ${h} re f 0 0 0 rg`);
  };
  const wrappedLines = (value, maxChars) => {
    const words = clean(value).split(/\s+/).filter(Boolean);
    const rows = [];
    let current = "";
    words.forEach((word) => {
      if (!current) current = word;
      else if (`${current} ${word}`.length <= maxChars) current = `${current} ${word}`;
      else {
        rows.push(current);
        current = word;
      }
    });
    if (current) rows.push(current);
    return rows.length ? rows : ["-"];
  };
  const wrappedText = (value, x, size, maxChars, gap = 13) => {
    wrappedLines(value, maxChars).forEach((row) => {
      if (y - gap < bottom) newPage();
      text(row, x, y, size);
      y -= gap;
    });
  };
  const sectionTitle = (value) => {
    if (y < 130) newPage();
    fillRect(margin, y - 6, 7, 18, "0.75 0 0");
    text(value, margin + 14, y, 13);
    y -= 24;
  };
  const bullet = (value) => {
    if (y < bottom + 18) newPage();
    const rows = wrappedLines(value, 86);
    text("•", margin + 8, y, 10);
    rows.forEach((row, index) => text(row, margin + 24, y - index * 12, 9));
    y -= Math.max(14, rows.length * 12);
  };
  const footer = () => {
    line(margin, 42, pageWidth - margin, 42, 0.5);
    text("SCR SARL - Offre technique Phase 1", margin, 28, 8);
    text(`Page ${pageNo} sur 3`, pageWidth - margin - 60, 28, 8);
  };
  const continuationHeader = (label) => {
    text("SCR SARL", margin, y, 15);
    text("Offre technique - Phase 1", 360, y, 12);
    y -= 16;
    fillRect(margin, y, 220, 4, "0.75 0 0");
    fillRect(margin + 220, y, pageWidth - margin * 2 - 220, 4, "0.13 0.14 0.15");
    y -= 24;
    text(label, margin, y, 16);
    y -= 28;
  };
  const newPage = () => {
    footer();
    pages.push(ops.join("\n"));
    ops = [];
    pageNo += 1;
    y = 790;
    continuationHeader(pageNo === 2 ? "Suite des prestations et livrables" : "Limites et validation");
  };
  const step = (title, items) => {
    if (y < 170) newPage();
    text(title, margin, y, 11);
    y -= 16;
    items.forEach(bullet);
    y -= 7;
  };

  text(COMPANY.legalName, margin, y, 18);
  text("Offre technique", 386, y, 18);
  y -= 16;
  text("Service Commercial et Représentation", margin, y, 9);
  y -= 11;
  text("SÉCURITÉ - CONFORMITÉ - RÉACTIVITÉ", margin, y, 8);
  y -= 12;
  text(COMPANY.address.replace("Agbalepedogan", "Agbalépédogan").replace("Lome", "Lomé"), margin, y, 8);
  y -= 10;
  text(`${COMPANY.phone} - ${COMPANY.email} - ${COMPANY.website}`, margin, y, 8);
  y -= 10;
  text(`NIF: ${COMPANY.nif} - RCCM: ${COMPANY.rccm}`, margin, y, 8);
  y -= 14;
  fillRect(margin, y, 230, 5, "0.75 0 0");
  fillRect(margin + 230, y, pageWidth - margin * 2 - 230, 5, "0.13 0.14 0.15");
  y -= 38;

  text("PHASE 1", margin, y, 11);
  y -= 24;
  wrappedText("Diagnostic hydraulique, recherche de fuites et évaluation du réseau incendie", margin, 22, 42, 26);
  y -= 4;
  wrappedText("Évaluation de l'état réel du réseau incendie intérieur de l'usine avant toute réhabilitation.", margin, 11, 78, 14);
  y -= 18;

  sectionTitle("Objectif de la Phase 1");
  wrappedText("Évaluer l'état réel du réseau incendie intérieur de l'usine, localiser les éventuelles fuites, mesurer ses performances hydrauliques et établir un rapport technique détaillé permettant de définir les travaux nécessaires à sa remise en état.", margin, 10, 88, 14);
  y -= 12;
  fillRect(margin, y - 28, pageWidth - margin * 2, 38, "0.75 0 0");
  text("Diagnostiquer avant de réhabiliter", margin + 110, y - 6, 15);
  y -= 52;

  sectionTitle("Prestations à inclure");
  step("1. Inspection générale du réseau", [
    "Inspection visuelle des canalisations accessibles.",
    "Contrôle des vannes, brides, raccords, supports et accessoires.",
    "Vérification de l'état apparent des RIA, bouches d'incendie, poteau et systèmes d'émulseur.",
    "Repérage des signes de corrosion, déformation, fuite ou détérioration."
  ]);
  step("2. Diagnostic hydraulique", [
    "Mesure des pressions statiques et résiduelles.",
    "Contrôle des débits aux points stratégiques.",
    "Essais du groupe de pompage existant.",
    "Vérification de la stabilité de la pression du réseau.",
    "Identification des zones insuffisamment alimentées."
  ]);

  newPage();
  sectionTitle("Prestations à inclure");
  step("3. Recherche et localisation des fuites", [
    "Mise en pression du réseau par zones.",
    "Détection des pertes de pression anormales.",
    "Recherche acoustique ou instrumentée des fuites.",
    "Localisation et marquage des points suspects.",
    "Classement des anomalies par niveau de criticité."
  ]);
  step("4. Relevés et cartographie", [
    "Repérage des équipements existants.",
    "Mise à jour du plan du réseau selon les informations accessibles.",
    "Identification des tronçons, vannes et équipements à traiter.",
    "Photographies et relevés techniques."
  ]);
  step("5. Rapport technique final", [
    "État général du réseau, fuites identifiées ou suspectées et défauts observés.",
    "Résultats des mesures de pression et de débit.",
    "État du groupe de pompage.",
    "Équipements à conserver, réparer ou remplacer.",
    "Travaux prioritaires et recommandations de remise en état.",
    "Estimation budgétaire par niveau de priorité et proposition de phasage des travaux."
  ]);

  sectionTitle("Livrables");
  [
    "Rapport de diagnostic complet.",
    "Rapport de recherche de fuites.",
    "Tableau des anomalies et non-conformités.",
    "Relevé photographique.",
    "Plan du réseau mis à jour, selon les informations disponibles.",
    "Programme de réhabilitation recommandé.",
    "Estimation financière des futures interventions."
  ].forEach(bullet);

  newPage();
  sectionTitle("Ce que la Phase 1 ne comprend pas");
  [
    "Aucune réhabilitation lourde.",
    "Aucun remplacement systématique d'équipement.",
    "Aucun remplacement des RIA DN19 par DN33.",
    "Aucune réparation importante de canalisation enterrée.",
    "Aucun travail de génie civil.",
    "Aucun système de supervision."
  ].forEach(bullet);
  y -= 10;
  wrappedText("Les réparations urgentes éventuellement nécessaires pendant les essais devront faire l'objet d'un accord préalable du client et d'un devis complémentaire.", margin, 10, 88, 14);

  y -= 20;
  sectionTitle("Avantage de la démarche");
  wrappedText("Cette approche protège le client et SCR : elle évite d'engager une réhabilitation d'un réseau ancien sans connaître son état réel. À l'issue de cette phase, SCR pourra présenter une Phase 2 chiffrée sur la base de données techniques fiables, mesurées et documentées.", margin, 10, 88, 14);

  y -= 28;
  sectionTitle("Validation");
  line(margin, y - 55, margin + 210, y - 55, 0.7);
  text("Pour SCR SARL", margin, y - 72, 10);
  line(margin + 285, y - 55, pageWidth - margin, y - 55, 0.7);
  text("Pour le client", margin + 285, y - 72, 10);

  footer();
  pages.push(ops.join("\n"));
  return buildPdf(pages, pageWidth, pageHeight);
}

function renderQuotePdf(quote) {
  return renderFinancialPdf("quote", quoteRevisionDocument(quote));
}

function quoteRevisionDocument(quote) {
  if (!quote.revision) return quote;
  const source = sqliteGet(`SELECT quoteNumber FROM quotes WHERE id=${sqlValue(quote.revision.sourceId)};`);
  const label = ["Valide", "Envoye au client", "Accepte"].includes(quote.status)
    ? `Annule et remplace le devis ${source?.quoteNumber || "precedent"}.`
    : `Revision en brouillon du devis ${source?.quoteNumber || "precedent"} - non validee.`;
  return { ...quote, notes: [label, quote.notes].filter(Boolean).join("\n") };
}

function renderInvoicePdf(invoice) {
  return renderFinancialPdf("invoice", invoice);
}

function renderFinancialPdf(kind, document) {
  try {
    return renderFinancialPdfWithReportlab(kind, document);
  } catch (error) {
    console.error("ReportLab financial PDF fallback:", error.message);
    if (kind === 'quote' && quoteVariants.names(document.lines).length) throw new Error('Le PDF à variantes ne peut pas être généré pour le moment. Aucun total cumulé ne sera produit.');
    return renderFinancialPdfFallback(kind, document);
  }
}

function renderFinancialPdfWithReportlab(kind, document) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "scr-financial-pdf-"));
  const inputFile = path.join(tempDir, "document.json");
  const outputFile = path.join(tempDir, "document.pdf");
  const payload = {
    kind,
    template: normalizeFinancialPdfTemplate(document.pdfTemplate),
    company: COMPANY,
    document: {
      ...document,
      variantTotals: kind === 'quote' ? quoteVariants.summarize(document).map(v => ({...v, ...quoteVariants.conditions(document, v.name)})) : [],
      pdfTemplate: normalizeFinancialPdfTemplate(document.pdfTemplate),
      lines: Array.isArray(document.lines) ? document.lines : []
    }
  };
  fs.writeFileSync(inputFile, JSON.stringify(payload), "utf8");
  const result = spawnSync(PYTHON_BIN, [
    path.join(ROOT, "scripts", "generate_financial_pdf.py"),
    "--input", inputFile,
    "--output", outputFile,
    "--kind", kind,
    "--logo", path.join(PUBLIC_DIR, "assets", "1.scr-logo-officiel.webp"),
    "--wordmark", path.join(PUBLIC_DIR, "assets", "scr-wordmark.png")
  ], { encoding: "utf8", maxBuffer: 1024 * 1024 });
  if (result.status !== 0 || !fs.existsSync(outputFile)) {
    throw new Error(result.stderr || result.stdout || "Generation PDF financier impossible");
  }
  return fs.readFileSync(outputFile);
}

function renderFinancialPdfFallback(kind, document) {
  const isInvoice = kind === "invoice";
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 36;
  const contentRight = pageWidth - margin;
  const bottom = 52;
  const pages = [];
  const colors = {
    red: [0.784, 0.063, 0.18],
    dark: [0.122, 0.161, 0.216],
    muted: [0.42, 0.45, 0.5],
    line: [0.88, 0.89, 0.91],
    pale: [0.98, 0.98, 0.985],
    softRed: [0.995, 0.93, 0.94],
    white: [1, 1, 1],
    black: [0.03, 0.05, 0.08]
  };
  let ops = [];
  let y = 0;

  const number = isInvoice ? document.invoiceNumber : document.quoteNumber;
  const templateId = normalizeFinancialPdfTemplate(document.pdfTemplate);
  const template = FINANCIAL_PDF_TEMPLATES[templateId];
  const title = isInvoice ? "FACTURE" : "DEVIS";
  const subtitle = isInvoice ? "Document de facturation" : template.label;
  const dateLabel = isInvoice ? "Date facture" : "Date devis";
  const displayDate = isInvoice
    ? document.issueDate || (document.createdAt || "").slice(0, 10)
    : document.quoteDate || (document.createdAt || "").slice(0, 10);
  const status = isInvoice ? document.status || "-" : quoteStatusLabel(document.status);

  const setFill = (name) => ops.push(`${colors[name].join(" ")} rg`);
  const setStroke = (name) => ops.push(`${colors[name].join(" ")} RG`);
  const rectFill = (x, yy, w, h, fill = "white") => {
    setFill(fill);
    ops.push(`${x} ${yy} ${w} ${h} re f`);
  };
  const rectStroke = (x, yy, w, h, stroke = "line", width = 0.8) => {
    setStroke(stroke);
    ops.push(`${width} w ${x} ${yy} ${w} ${h} re S`);
  };
  const text = (value, x, yy, size = 10, font = "F1", fill = "black") => {
    setFill(fill);
    ops.push(`BT /${font} ${size} Tf ${x} ${yy} Td (${pdfEscape(value)}) Tj ET`);
  };
  const rightText = (value, x, yy, size = 10, font = "F1", fill = "black") => {
    const safe = pdfClean(value);
    text(safe, x - safe.length * size * 0.48, yy, size, font, fill);
  };
  const line = (x1, y1, x2, y2, width = 0.8, stroke = "line") => {
    setStroke(stroke);
    ops.push(`${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };
  const wrappedTextAt = (value, x, yy, size, maxChars, gap = 12, font = "F1", fill = "black", maxRows = 0) => {
    let rows = wrapPdfText(value, maxChars);
    if (maxRows && rows.length > maxRows) {
      const last = rows[maxRows - 1] || "";
      rows = [...rows.slice(0, maxRows - 1), `${last.slice(0, Math.max(1, maxChars - 3))}...`];
    }
    rows.forEach((row, index) => text(row, x, yy - index * gap, size, font, fill));
    return yy - rows.length * gap;
  };

  const finalizePage = () => {
    drawFooter(pages.length + 1);
    pages.push(ops.join("\n"));
  };
  const newPage = () => {
    if (ops.length) finalizePage();
    ops = [];
    drawPageHeader();
    y = templateId === "standard" ? 648 : 642;
  };
  const ensureSpace = (height, repeatTableHeader = false) => {
    if (y - height < bottom) {
      newPage();
      if (repeatTableHeader) drawTableHeader();
    }
  };

  function drawPageHeader() {
    rectFill(0, 0, pageWidth, pageHeight, "white");
    if (templateId === "standard") {
      text("SCR", margin, 788, 34, "F2", "red");
      text("SECURITE INCENDIE", margin + 2, 771, 9, "F2", "dark");
      text(COMPANY.motto, margin + 2, 758, 7, "F1", "muted");

      text(title, 406, 790, 24, "F2", "dark");
      text(subtitle, 407, 773, 9, "F1", "muted");
      rectFill(407, 744, 152, 25, "softRed");
      text(number || "-", 416, 752, 11, "F2", "red");
      line(margin, 731, contentRight, 731, 1.8, "red");

      text(COMPANY.service, margin, 713, 8, "F2", "dark");
      text(COMPANY.address, margin, 701, 7.4, "F1", "muted");
      text(`${COMPANY.phone} | ${COMPANY.email} | ${COMPANY.website}`, margin, 689, 7.4, "F1", "muted");
      text(`NIF ${COMPANY.nif} | RCCM ${COMPANY.rccm}`, margin, 677, 7.4, "F1", "muted");
      return;
    }

    text("SCR", margin, 790, 31, "F2", "red");
    text("SARL", margin + 72, 792, 16, "F2", "dark");
    text(COMPANY.service, margin, 772, 7.5, "F2", "dark");
    text(COMPANY.motto, margin, 760, 7.2, "F2", "red");

    text(COMPANY.address, 190, 794, 7.1, "F1", "dark");
    text(COMPANY.phone, 190, 781, 7.1, "F1", "dark");
    text(`${COMPANY.email} | ${COMPANY.website}`, 190, 768, 7.1, "F1", "dark");

    rectFill(434, 758, 125, 54, "red");
    text(title, 462, 778, 26, "F2", "white");
    rectFill(0, 734, pageWidth, 20, "red");
    rectFill(margin, 734, 98, 20, "dark");
    text(`${title} N`, margin + 12, 741, 8.5, "F2", "white");
    text(number || "-", margin + 112, 741, 8.5, "F2", "white");
    text(`${dateLabel}: ${formatDate(displayDate) || "-"}`, 408, 741, 8.5, "F2", "white");
  }

  function drawFooter(pageNumber) {
    if (templateId === "standard") {
      line(margin, 48, contentRight, 48, 0.5, "line");
      text(`${COMPANY.legalName} - ${COMPANY.service}`, margin, 33, 7.3, "F1", "muted");
      text(`Reference ${number || "-"} - ${COMPANY.website}`, margin, 22, 7.3, "F1", "muted");
      rightText(`Page ${pageNumber}`, contentRight, 27, 7.3, "F1", "muted");
      return;
    }
    if (templateId === "services") {
      rectFill(0, 40, pageWidth, 39, "dark");
      text("SECURITE INCENDIE", 48, 62, 6.8, "F2", "white");
      text("Maintenance - audit - formation", 48, 52, 6.3, "F1", "white");
      text("MAINTENANCE", 188, 62, 6.8, "F2", "white");
      text("Extincteurs - systemes incendie", 188, 52, 6.3, "F1", "white");
      text("AUDIT & CONSEIL", 328, 62, 6.8, "F2", "white");
      text("Conformite - prevention HSE", 328, 52, 6.3, "F1", "white");
      text("SECURITE & HSE", 468, 62, 6.8, "F2", "white");
      text("Accompagnement terrain", 468, 52, 6.3, "F1", "white");
      rectFill(0, 21, pageWidth, 14, "red");
      text("SCR - Votre partenaire en securite incendie et formation HSE", 174, 26, 6.8, "F2", "white");
    } else {
      line(margin, 55, contentRight, 55, 0.5, "line");
      text(COMPANY.address, margin, 39, 7.1, "F1", "dark");
      text(COMPANY.phone, 220, 39, 7.1, "F1", "dark");
      text(COMPANY.email, 360, 39, 7.1, "F1", "dark");
      rectFill(0, 14, pageWidth, 14, "red");
      text("SCR - Securite - Conformite - Reactivite", 206, 19, 6.8, "F2", "white");
    }
    rightText(`Page ${pageNumber}`, contentRight, 10, 6.7, "F1", "muted");
  }

  function infoBox(x, yy, w, h, heading, rows) {
    rectFill(x, yy - h, w, h, "pale");
    rectStroke(x, yy - h, w, h, "line", 0.7);
    text(heading, x + 12, yy - 18, 8, "F2", "red");
    let rowY = yy - 36;
    rows.filter(Boolean).forEach(([label, value]) => {
      text(label, x + 12, rowY, 7.2, "F2", "muted");
      wrappedTextAt(value || "-", x + 104, rowY, 8.3, Math.max(20, Math.floor((w - 116) / 4.3)), 10, "F1", "dark", 2);
      rowY -= 22;
    });
  }

  function drawTableHeader() {
    if (y - 28 < bottom) newPage();
    rectFill(margin, y - 24, contentRight - margin, 24, "pale");
    line(margin, y - 24, contentRight, y - 24, 0.75, "red");
    text("DESIGNATION", margin + 9, y - 15, 7.8, "F2", "dark");
    text("UNITE", 270, y - 15, 7.8, "F2", "dark");
    rightText("QTE", 346, y - 15, 7.8, "F2", "dark");
    rightText("PU HT", 424, y - 15, 7.8, "F2", "dark");
    rightText("REMISE", 492, y - 15, 7.8, "F2", "dark");
    rightText("TOTAL HT", 548, y - 15, 7.8, "F2", "dark");
    y -= 34;
  }

  function drawTotalsBox() {
    const discountRows = financialDiscountSummary(document).map(([label,value])=>[label,money(value)]);
    const rows = [...discountRows,
      ["Total HT", money(document.subtotal)],
      [isInvoice ? taxLabel(document.taxRate) : "TVA", money(document.tax)],
      ["Total TTC", money(document.total)]
    ];
    if (isInvoice) {
      rows.push(["Montant paye", money(document.paidAmount)]);
      rows.push(["Solde restant", money(document.balance)]);
    }
    const boxH = (isInvoice ? 126 : 82) + discountRows.length * 18;
    ensureSpace(boxH + 12);
    const x = 343;
    const yy = y;
    rectFill(x, yy - boxH, 216, boxH, "pale");
    rectStroke(x, yy - boxH, 216, boxH, "line", 0.7);
    let rowY = yy - 20;
    rows.forEach(([label, value], index) => {
      const isTotal = label === "Total TTC" || label === "Solde restant";
      if (isTotal) line(x + 12, rowY + 8, x + 204, rowY + 8, 0.5, "line");
      text(label, x + 14, rowY, isTotal ? 9.5 : 8.5, isTotal ? "F2" : "F1", isTotal ? "dark" : "muted");
      rightText(value, x + 202, rowY, isTotal ? 10.2 : 8.7, isTotal ? "F2" : "F1", isTotal ? "red" : "dark");
      rowY -= index === 1 ? 22 : 18;
    });
    y -= boxH + 18;
  }

  newPage();

  infoBox(margin, y, 252, 105, "CLIENT", [
    ["Nom", document.client || "-"],
    ["Email", document.contactEmail || "-"],
    ["Site", document.siteAddress || "-"]
  ]);
  infoBox(307, y, 252, 105, "DOCUMENT", [
    ["Statut", status],
    [dateLabel, formatDate(displayDate) || "-"],
    isInvoice ? ["Echeance", formatDate(document.dueDate) || "-"] : ["Validite", formatDate(document.validUntil) || "-"],
    isInvoice && document.quoteId ? ["Source devis", document.quoteId] : ["Delai", document.executionDelay || "-"]
  ]);
  y -= 127;

  const subjectRows = wrapPdfText(document.subject || (isInvoice ? "Facture securite incendie" : "Devis securite incendie"), 70).slice(0, 3);
  const subjectBoxH = Math.max(44, subjectRows.length * 13 + 22);
  rectStroke(margin, y - subjectBoxH, contentRight - margin, subjectBoxH, "line", 0.7);
  let subjectY = y - 20;
  subjectRows.forEach((row) => {
    const rowX = margin + ((contentRight - margin) - row.length * 10.5 * 0.48) / 2;
    text(row, Math.max(margin + 12, rowX), subjectY, 10.5, "F2", "dark");
    subjectY -= 13;
  });
  y -= subjectBoxH + 20;

  drawTableHeader();
  (document.lines || []).forEach((item, index) => {
    const descriptionRows = wrapPdfText(item.description || "-", 48);
    const rowHeight = Math.max(20, descriptionRows.length * 12 + 9);
    ensureSpace(rowHeight, true);
    if (index % 2 === 1) rectFill(margin, y - rowHeight + 8, contentRight - margin, rowHeight, "pale");
    descriptionRows.forEach((row, rowIndex) => text(row, margin + 9, y - rowIndex * 12, 8.6, rowIndex ? "F1" : "F2", "dark"));
    text(item.unit || "-", 270, y, 8.4, "F1", "muted");
    rightText(String(item.quantity || 0), 346, y, 8.4, "F1", "dark");
    rightText(money(item.unitPrice), 424, y, 8.4, "F1", "dark");
    rightText(money(item.discount), 492, y, 8.4, "F1", "muted");
    rightText(money(item.total), 548, y, 8.6, "F2", "dark");
    y -= rowHeight;
    line(margin, y + 6, contentRight, y + 6, 0.3, "line");
  });

  y -= 12;
  drawTotalsBox();

  const notes = String(document.notes || "").trim();
  const terms = document.terms || STANDARD_PAYMENT_TERMS;
  const hasNotes = Boolean(notes);
  const blockH = 58;
  ensureSpace(blockH + 18);
  if (hasNotes) {
    const gap = 12;
    const blockW = (contentRight - margin - gap) / 2;
    rectStroke(margin, y - blockH, blockW, blockH, "line", 0.7);
    text("NOTES", margin + 12, y - 18, 8, "F2", "red");
    wrappedTextAt(notes, margin + 12, y - 35, 8.1, 42, 9.5, "F1", "dark", 2);
    rectStroke(margin + blockW + gap, y - blockH, blockW, blockH, "line", 0.7);
    text(isInvoice ? "CONDITIONS DE PAIEMENT" : "CONDITIONS DE VALIDITE", margin + blockW + gap + 12, y - 18, 8, "F2", "red");
    wrappedTextAt(terms, margin + blockW + gap + 12, y - 35, 8.1, 42, 9.5, "F1", "dark", 2);
  } else {
    rectStroke(margin, y - blockH, contentRight - margin, blockH, "line", 0.7);
    text(isInvoice ? "CONDITIONS DE PAIEMENT" : "CONDITIONS DE VALIDITE", margin + 12, y - 18, 8, "F2", "red");
    wrappedTextAt(terms, margin + 12, y - 35, 8.3, 98, 10, "F1", "dark", 2);
  }
  y -= blockH + 20;

  const preparedName = String(document.preparedByName || "").trim();
  const preparedFunction = String(document.preparedByFunction || "").trim();
  if (preparedName) {
    ensureSpace(46);
    rectStroke(margin, y - 40, 252, 40, "line", 0.7);
    text("VOTRE INTERLOCUTEUR SCR", margin + 12, y - 16, 7.5, "F2", "red");
    text(`Prepare par : ${preparedName}`, margin + 12, y - 29, 8, "F2", "dark");
    if (preparedFunction) text(preparedFunction, margin + 12, y - 39, 6.8, "F1", "muted");
    y -= 52;
  }

  if (isInvoice) {
    if (y > bottom + 18) text("Merci pour votre confiance.", margin, y, 9, "F2", "dark");
  } else {
    ensureSpace(54);
    line(335, y, contentRight, y, 0.6, "line");
    text("Bon pour accord client", 335, y - 16, 8, "F1", "muted");
  }

  if (ops.length) finalizePage();
  return buildPdf(pages, pageWidth, pageHeight);
}

function buildPdf(pageStreams, pageWidth, pageHeight) {
  const objects = [];
  const add = (body) => {
    objects.push(body);
    return objects.length;
  };
  const catalogId = add("");
  const pagesId = add("");
  const fontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const fontBoldId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  const pageIds = [];
  pageStreams.forEach((stream) => {
    const content = `${stream}\n`;
    const contentId = add(`<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}endstream`);
    pageIds.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`));
  });
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  const parts = ["%PDF-1.4\n"];
  const offsets = [0];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(parts.join(""), "latin1"));
    parts.push(`${index + 1} 0 obj\n${body}\nendobj\n`);
  });
  const xrefOffset = Buffer.byteLength(parts.join(""), "latin1");
  parts.push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  offsets.slice(1).forEach((offset) => parts.push(`${String(offset).padStart(10, "0")} 00000 n \n`));
  parts.push(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
  return Buffer.from(parts.join(""), "latin1");
}

function wrapPdfText(value, maxChars) {
  const words = pdfClean(value).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  words.forEach((word) => {
    if (!current) current = word;
    else if (`${current} ${word}`.length <= maxChars) current = `${current} ${word}`;
    else {
      lines.push(current);
      current = word;
    }
  });
  if (current) lines.push(current);
  return lines.length ? lines : ["-"];
}

function pdfEscape(value) {
  return pdfClean(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function pdfClean(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, "\"")
    .replace(/[\u00A0]/g, " ")
    .replace(/[^\x20-\x7E]/g, "")
    .trim();
}

function renderQuotePrintHtml(quote, autoPrint = false) {
  if (quoteVariants.names(quote.lines).length) {
    const url = `/api/quotes/${encodeURIComponent(quote.id)}/pdf`;
    return `<!doctype html><html lang="fr"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${url}"><title>Devis à variantes</title><body><a href="${url}">Ouvrir le PDF des variantes</a></body></html>`;
  }
  return renderFinancialPrintHtml("quote", quoteRevisionDocument(quote), autoPrint);
}

function renderInvoicePrintHtml(invoice, autoPrint = false) {
  return renderFinancialPrintHtml("invoice", invoice, autoPrint);
}

function renderFinancialPrintHtml(kind, document, autoPrint = false) {
  const isInvoice = kind === "invoice";
  const number = isInvoice ? document.invoiceNumber : document.quoteNumber;
  const title = isInvoice ? "Facture" : "Devis";
  const kicker = isInvoice ? "Document comptable" : "Document commercial";
  const editUrl = isInvoice ? `/?editInvoice=${encodeURIComponent(document.id)}` : `/?editQuote=${encodeURIComponent(document.id)}`;
  const editLabel = isInvoice ? "Modifier la facture" : document.status === "Brouillon" ? "Modifier le brouillon" : "Modifier le devis";
  const mailto = isInvoice ? invoiceMailto(document) : quoteMailto(document);
  const displayDate = isInvoice ? document.issueDate || (document.createdAt || "").slice(0, 10) : document.quoteDate || (document.createdAt || "").slice(0, 10);
  const status = isInvoice ? document.status || "-" : quoteStatusLabel(document.status);
  const discountTotal = (document.lines || []).reduce((sum, line) => sum + Number(line.discount || 0), 0);
  const grossTotal = (document.lines || []).reduce((sum, line) => sum + (Number(line.quantity || 0) * Number(line.unitPrice || 0)), 0);
  const infoCards = isInvoice ? [
    ["Client", document.client || "-"],
    ["Email", document.contactEmail || "-"],
    ["Site / adresse", document.siteAddress || "-"],
    ["Date facture", formatDate(displayDate) || "-"],
    ["Échéance paiement", formatDate(document.dueDate) || "-"],
    ["Référence client / BC", document.clientReference || "-"]
  ] : [
    ["Client", document.client || "-"],
    ["Email", document.contactEmail || "-"],
    ["Site / adresse", document.siteAddress || "-"],
    ["Date du devis", formatDate(displayDate) || "-"],
    ["Validité de l'offre", formatDate(document.validUntil) || "-"],
    ["Délai d'exécution", document.executionDelay || "-"],
    ["Référence client", document.clientReference || "-"]
  ];
  const commercialBlocks = [
    !isInvoice && document.executionDelay ? ["Délai d'exécution", document.executionDelay] : null,
    document.terms ? ["Conditions", document.terms] : null,
    document.notes ? ["Observations", document.notes] : null
  ].filter(Boolean);
  const totals = [
    ...financialDiscountSummary(document).map(([label,value])=>[label,money(value)]),
    ["Total HT", money(document.subtotal)],
    [taxLabel(document.taxRate), money(document.tax)],
    ["Total TTC", money(document.total), "grand"],
    isInvoice ? ["Montant payé", money(document.paidAmount || 0)] : null,
    isInvoice ? ["Solde restant", money(document.balance || 0), "balance"] : null
  ].filter(Boolean);

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${htmlEscape(number)} - ${htmlEscape(document.client)}</title>
  <style>
    * { box-sizing: border-box; }
    :root { --scr-red: #C8102E; --scr-dark: #1F2937; --scr-ink: #111827; --scr-muted: #6B7280; --scr-line: #E5E7EB; --scr-soft: #F8F9FA; }
    body { margin: 0; background: #f2f4f7; color: var(--scr-ink); font-family: Inter, "Source Sans Pro", Arial, sans-serif; line-height: 1.42; }
    .toolbar { position: sticky; top: 0; z-index: 5; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 16px; background: rgba(248,249,250,.97); border-bottom: 1px solid #d7dce0; }
    .toolbar-title strong { display: block; font-size: .95rem; }
    .toolbar-title span { color: var(--scr-muted); font-size: .84rem; }
    .toolbar-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: flex-end; }
    button, .toolbar a { min-height: 40px; border: 1px solid var(--scr-line); border-radius: 7px; padding: 0 14px; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; font-weight: 850; cursor: pointer; color: var(--scr-ink); background: white; }
    .toolbar .primary { border-color: var(--scr-red); background: var(--scr-red); color: white; }
    .page { width: 210mm; min-height: 297mm; margin: 18px auto; background: white; display: flex; flex-direction: column; box-shadow: 0 20px 60px rgba(15, 23, 42, .14); }
    .sheet { padding: 10mm 10mm 8mm; flex: 1; display: flex; flex-direction: column; }
    ${companyHeaderCss()}
    .doc-strip { display: grid; grid-template-columns: minmax(0, 1fr) 68mm; gap: 12mm; align-items: end; margin: 0 0 9mm; border-bottom: 1px solid var(--scr-line); padding-bottom: 7mm; }
    .doc-kicker { display: inline-block; color: var(--scr-red); font-size: 10px; font-weight: 950; text-transform: uppercase; border-bottom: 3px solid var(--scr-red); padding-bottom: 4px; margin-bottom: 7px; }
    .doc-strip h1 { margin: 0; color: var(--scr-dark); font-size: 29px; letter-spacing: .02em; text-transform: uppercase; }
    .doc-number { color: var(--scr-red); font-size: 15px; font-weight: 950; margin-top: 3px; }
    .doc-meta { display: grid; gap: 5px; font-size: 10px; }
    .doc-meta div { display: flex; justify-content: space-between; gap: 12px; border-bottom: 1px solid var(--scr-line); padding-bottom: 4px; }
    .doc-meta span { color: var(--scr-muted); font-weight: 850; text-transform: uppercase; }
    .doc-meta strong { text-align: right; }
    .section-title { margin: 0 0 7px; color: var(--scr-red); font-size: 11px; text-transform: uppercase; letter-spacing: .04em; font-weight: 950; }
    .client-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; border: 1px solid var(--scr-line); padding: 10px; background: #fbfcfd; }
    .field { display: grid; gap: 2px; min-width: 0; }
    .field span { color: var(--scr-muted); font-size: 8.5px; text-transform: uppercase; font-weight: 850; }
    .field strong { font-size: 10.5px; overflow-wrap: anywhere; }
    .object-box { margin-top: 7mm; border-left: 4px solid var(--scr-red); background: #fbfcfd; padding: 10px 12px; }
    .object-box strong { display: block; margin-top: 3px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8mm; font-size: 9.7px; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th { background: #F5F6F8; color: var(--scr-dark); border-bottom: 1px solid var(--scr-red); padding: 8px 6px; text-align: left; font-size: 8.5px; text-transform: uppercase; }
    td { border-bottom: 1px solid var(--scr-line); padding: 8px 6px; vertical-align: top; }
    .num { text-align: right; white-space: nowrap; }
    .line-desc { color: #344054; font-size: 8.5px; margin-top: 2px; }
    .bottom-grid { display: grid; grid-template-columns: minmax(0, 1fr) 70mm; gap: 9mm; align-items: start; margin-top: 8mm; }
    .conditions { display: grid; gap: 7px; }
    .condition-card { border: 1px solid var(--scr-line); padding: 8px 10px; break-inside: avoid; }
    .condition-card span { display: block; color: var(--scr-red); font-size: 8.5px; text-transform: uppercase; font-weight: 900; margin-bottom: 3px; }
    .totals { border: 1px solid var(--scr-line); }
    .totals div { display: flex; justify-content: space-between; gap: 14px; padding: 8px 10px; border-bottom: 1px solid var(--scr-line); font-size: 10px; }
    .totals div:last-child { border-bottom: 0; }
    .totals .grand { background: var(--scr-red); color: white; font-size: 13px; font-weight: 950; }
    .totals .balance { color: var(--scr-red); font-weight: 950; }
    .signatures { display: flex; justify-content: flex-end; margin-top: 11mm; break-inside: avoid; }
    .signature-box { min-height: 31mm; border: 1px solid var(--scr-line); padding: 10px; }
    .signature-box.client-only { width: 70mm; }
    .signature-box strong { display: block; color: var(--scr-dark); text-transform: uppercase; font-size: 10px; }
    .signature-box span { color: var(--scr-muted); font-size: 9px; }
    .footer { margin-top: auto; border-top: 3px solid var(--scr-dark); padding-top: 5mm; font-size: 8.3px; }
    .footer-grid { display: grid; grid-template-columns: 1.25fr max-content max-content max-content; gap: 5mm; align-items: start; }
    .footer-grid > div { min-width: 0; }
    .footer-grid .nowrap { white-space: nowrap; }
    .footer strong { color: var(--scr-red); }
    .footer-red { margin: 5mm -10mm -8mm; padding: 8px 10mm; background: var(--scr-red); color: white; text-align: center; font-weight: 900; }
    @media print {
      body { background: white; }
      .toolbar { display: none; }
      .page { width: auto; min-height: auto; margin: 0; box-shadow: none; }
      .sheet { min-height: 297mm; }
    }
    @media (max-width: 760px) {
      .page { width: 100%; margin: 0; }
      .sheet { padding: 18px; }
      .doc-strip, .client-grid, .bottom-grid, .footer-grid { grid-template-columns: 1fr; }
      .signatures { display: block; }
      .signature-box.client-only { width: auto; }
      .doc-meta strong { text-align: left; }
    }
    @page { size: A4 portrait; margin: 0; }
  </style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-title"><strong>Aperçu ${htmlEscape(title.toLowerCase())}</strong><span>Le bouton PDF utilise le rendu officiel ci-dessous.</span></div>
    <div class="toolbar-actions">
      <a href="${htmlEscape(editUrl)}">${htmlEscape(editLabel)}</a>
      <a href="${htmlEscape(mailto)}">Envoyer email</a>
      <button class="primary" type="button" onclick="window.print()">Imprimer / enregistrer PDF</button>
    </div>
  </div>
  <main class="page">
    <section class="sheet">
      ${companyHeaderHtml()}
      <section class="doc-strip">
        <div>
          <span class="doc-kicker">${htmlEscape(kicker)}</span>
          <h1>${htmlEscape(title)}</h1>
          <div class="doc-number">${htmlEscape(number || "-")}</div>
        </div>
        <div class="doc-meta">
          <div><span>Date</span><strong>${htmlEscape(formatDate(displayDate) || "-")}</strong></div>
          <div><span>Statut</span><strong>${htmlEscape(status)}</strong></div>
          <div><span>Total TTC</span><strong>${money(document.total)}</strong></div>
        </div>
      </section>

      <section class="content">
        <h2 class="section-title">Informations client</h2>
        <section class="client-grid">
          ${infoCards.map(([label, value]) => `<div class="field"><span>${htmlEscape(label)}</span><strong>${htmlEscape(value)}</strong></div>`).join("")}
        </section>

        <section class="object-box"><strong>${htmlEscape(document.subject || `${title} sécurité incendie`)}</strong></section>

        <table>
          <thead><tr><th>N°</th><th>Désignation</th><th class="num">Qté</th><th>Unité</th><th class="num">PU HT</th><th class="num">Remise</th><th class="num">Total HT</th></tr></thead>
          <tbody>${(document.lines || []).map((line, index) => `<tr><td>${index + 1}</td><td><strong>${htmlEscape(line.description || "-")}</strong>${line.contractRef ? `<div class="line-desc">Réf. contrat : ${htmlEscape(line.contractRef)}</div>` : ""}</td><td class="num">${htmlEscape(line.quantity || 0)}</td><td>${htmlEscape(line.unit || "-")}</td><td class="num">${money(line.unitPrice)}</td><td class="num">${money(line.discount)}</td><td class="num"><strong>${money(line.total)}</strong></td></tr>`).join("")}</tbody>
        </table>

        <section class="bottom-grid">
          <div class="conditions">
            ${commercialBlocks.map(([label, value]) => `<div class="condition-card"><span>${htmlEscape(label)}</span>${htmlEscape(value)}</div>`).join("") || `<div class="condition-card"><span>Conditions</span>Selon accord commercial SCR.</div>`}
          </div>
          <div class="totals">
            ${totals.map(([label, value, cls]) => `<div${cls ? ` class="${htmlEscape(cls)}"` : ""}><span>${htmlEscape(label)}</span><strong>${htmlEscape(value)}</strong></div>`).join("")}
          </div>
        </section>

        ${isInvoice ? "" : `<section class="signatures"><div class="signature-box client-only"><strong>Bon pour accord client</strong><span>Nom, date, signature et cachet</span></div></section>`}
      </section>

      <footer class="footer">
        <div class="footer-grid">
          <div>${htmlEscape(COMPANY.address)}</div>
          <div class="nowrap">${htmlEscape(COMPANY.phone)}</div>
          <div class="nowrap">${htmlEscape(COMPANY.email)}<br>${htmlEscape(COMPANY.website)}</div>
          <div class="nowrap"><strong>NIF :</strong> ${htmlEscape(COMPANY.nif)}<br><strong>RCCM :</strong> ${htmlEscape(COMPANY.rccm)}</div>
        </div>
        <div class="footer-red">SCR SARL - Sécurité incendie, conformité et réactivité</div>
      </footer>
    </section>
  </main>
  ${printWhenImagesReadyScript(autoPrint)}
</body>
</html>`;
}

function invoiceMailto(invoice) {
  const subject = `${invoice.invoiceNumber} - ${invoice.subject}`;
  const body = `Bonjour,\n\nVeuillez trouver la facture ${invoice.invoiceNumber} pour ${invoice.client}.\n\nMontant total: ${money(invoice.total)}\nSolde: ${money(invoice.balance)}\nEcheance: ${invoice.dueDate || "-"}\n\nCordialement,\nSCR`;
  return `mailto:${encodeURIComponent(invoice.contactEmail || "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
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

function quoteMailto(quote) {
  const subject = `${quote.quoteNumber} - ${quote.subject}`;
  const amounts = quoteVariants.names(quote.lines).length
    ? 'Variantes alternatives, non cumulatives :\n' + quoteVariants.summarize(quote).map(v => `${v.name} : ${money(v.total)} TTC`).join('\n')
    : `Montant total: ${money(quote.total)}`;
  const body = `Bonjour,\n\nVeuillez trouver le devis ${quote.quoteNumber} pour ${quote.client}.\n\n${amounts}\nValidite: ${quote.validUntil || "-"}\n\nCordialement,\nSCR`;
  return `mailto:${encodeURIComponent(quote.contactEmail || "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function money(value) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "XOF", maximumFractionDigits: 2 }).format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

function taxLabel(taxRate) {
  const rate = Number(taxRate || 0);
  return rate > 0 ? `TVA ${Math.round(rate * 100)}%` : "Exonere / sans TVA";
}

function cleanSectionFiles(files) {
  const allowedSections = ["summary", "anomalies", "recommendations"];
  const cleaned = {};
  allowedSections.forEach((section) => {
    const list = Array.isArray(files?.[section]) ? files[section].slice(0, 4) : [];
    cleaned[section] = uniqueBy(list.map((file) => ({
      name: String(file.name || "piece-jointe").trim().slice(0, 120),
      type: String(file.type || "application/octet-stream").trim().slice(0, 80),
      dataUrl: String(file.dataUrl || "").trim()
    })).filter((file) => file.dataUrl.startsWith("data:")), (file) => file.dataUrl).slice(0, 4);
  });
  return cleaned;
}

function cleanAnomalyItems(items) {
  const list = Array.isArray(items) ? items.slice(0, 250) : [];
  const severities = ["critique", "haute", "moyenne", "faible"];
  const statuses = ["ouverte", "en_cours", "cloturee"];
  return list.map((item) => ({
    id: String(item?.id || crypto.randomUUID()).slice(0, 80),
    equipmentRef: String(item?.equipmentRef || "").trim().slice(0, 120),
    location: String(item?.location || "").trim().slice(0, 180),
    description: String(item?.description || "").trim().slice(0, 1000),
    severity: severities.includes(item?.severity) ? item.severity : "moyenne",
    recommendation: String(item?.recommendation || "").trim().slice(0, 1000),
    priority: severities.includes(item?.priority) ? item.priority : (severities.includes(item?.severity) ? item.severity : "moyenne"),
    dueDate: String(item?.dueDate || "").slice(0, 10),
    responsible: String(item?.responsible || "").trim().slice(0, 120),
    status: statuses.includes(item?.status) ? item.status : "ouverte",
    quoteRequired: Boolean(item?.quoteRequired),
    photo: String(item?.photo || "").startsWith("data:image/") ? String(item.photo) : ""
  })).filter((item) => item.description || item.equipmentRef || item.location);
}

function cleanReportEnvironmentalItems(items, context = {}) {
  const list = Array.isArray(items) && items.length ? items : eaieSuggestionsFor(context.reportType || "audit");
  return list.filter((item) => item.selected !== false).map((item) => buildEnvironmentalAspectPayload(item, context));
}

function eaieSuggestionsFor(reportType) {
  const aliases = {
    maintenance: "extincteurs",
    depannage: "correctif",
    installation: "desenfumage",
    deploiement: "desenfumage",
    audit_incendie: "audit",
    visite_chantier: "audit",
    visite_technique: "audit",
    livraison: "audit",
    fuite_eau: "ria",
    essais: "ria",
    incident_hse: "audit",
    journalier: "audit"
  };
  return eaieActivityTemplates[reportType] || eaieActivityTemplates[aliases[reportType]] || eaieActivityTemplates.audit || [];
}

function buildEnvironmentalAspectPayload(body, context = {}) {
  const now = new Date().toISOString();
  const existing = context.existing || null;
  const source = Array.isArray(body) ? {
    activity: body[0],
    aspect: body[1],
    impact: body[2],
    source: body[3],
    situation: body[4],
    severity: body[5],
    frequency: body[6],
    controlLevel: body[7],
    existingControls: body[8],
    additionalActions: body[9]
  } : body;
  const severity = clampScale(source.severity);
  const frequency = clampScale(source.frequency);
  const controlLevel = clampScale(source.controlLevel);
  const score = severity * frequency * controlLevel;
  const riskLevel = eaieRiskLevel(score);
  const history = existing ? [
    ...(existing.history || []),
    { at: now, by: context.user?.email || "systeme", action: "Mise a jour", version: Number(existing.version || 1) + 1 }
  ].slice(-30) : [
    { at: now, by: context.user?.email || "systeme", action: "Creation", version: 1 }
  ];
  return {
    id: existing?.id || source.id || crypto.randomUUID(),
    sourceReportId: source.sourceReportId || context.reportId || existing?.sourceReportId || "",
    clientName: String(source.clientName || context.clientName || existing?.clientName || "").trim(),
    siteAddress: String(source.siteAddress || context.siteAddress || existing?.siteAddress || "").trim(),
    activity: String(source.activity || "Activite environnementale").trim().slice(0, 180),
    aspect: String(source.aspect || "").trim().slice(0, 300),
    impact: String(source.impact || "").trim().slice(0, 500),
    source: String(source.source || "").trim().slice(0, 300),
    situation: ["normale", "anormale", "urgence"].includes(source.situation) ? source.situation : "normale",
    severity,
    frequency,
    controlLevel,
    score,
    riskLevel,
    existingControls: String(source.existingControls || "").trim().slice(0, 1200),
    additionalActions: String(source.additionalActions || "").trim().slice(0, 1200),
    responsible: String(source.responsible || context.user?.name || existing?.responsible || "").trim().slice(0, 120),
    dueDate: String(source.dueDate || existing?.dueDate || "").slice(0, 10),
    status: ["Ouverte", "En cours", "Cloturee"].includes(source.status) ? source.status : (existing?.status || "Ouverte"),
    revisionDate: String(source.revisionDate || existing?.revisionDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
    version: existing ? Number(existing.version || 1) + 1 : 1,
    hseValidated: source.hseValidated ?? existing?.hseValidated ?? false,
    directorValidated: source.directorValidated ?? existing?.directorValidated ?? false,
    history,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function buildPlanningItem(body, existing = null, user = null) {
  const now = new Date().toISOString();
  const type = cleanChoice(body.type, ["inspection", "audit", "formation", "maintenance", "visite", "chantier", "livraison", "hse", "autre"], existing?.type || "inspection");
  const status = cleanChoice(body.status, ["planifie", "en_cours", "realise", "reporte", "annule"], existing?.status || "planifie");
  const priority = cleanChoice(body.priority, ["faible", "moyenne", "haute", "critique"], existing?.priority || "moyenne");
  const recurrence = cleanChoice(body.recurrence, ["none", "monthly", "quarterly", "semester", "annual"], existing?.recurrence || "none");
  const title = String(body.title || existing?.title || "").trim();
  const plannedDate = String(body.plannedDate || existing?.plannedDate || "").slice(0, 10);
  const clientId = String(body.clientId || existing?.clientId || "").trim();
  const siteId = String(body.siteId || existing?.siteId || "").trim();
  if (!title || !plannedDate) throw new Error("Titre et date planifiee obligatoires");
  return {
    id: existing?.id || crypto.randomUUID(),
    type,
    title,
    clientId: clientId === "__other" ? "" : clientId.slice(0, 120),
    siteId: siteId === "__other" ? "" : siteId.slice(0, 120),
    clientName: String(body.clientName || existing?.clientName || "").trim().slice(0, 180),
    siteAddress: String(body.siteAddress || existing?.siteAddress || "").trim().slice(0, 240),
    responsible: String(body.responsible || existing?.responsible || user?.name || "").trim().slice(0, 120),
    plannedDate,
    recurrence,
    priority,
    status,
    notes: String(body.notes || existing?.notes || "").trim().slice(0, 1500),
    sourceReportId: String(body.sourceReportId || existing?.sourceReportId || "").trim(),
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function cleanChoice(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function clampScale(value) {
  const number = Number(value || 1);
  return Math.min(5, Math.max(1, Number.isFinite(number) ? Math.round(number) : 1));
}

function getEaieThresholds() {
  return cleanEaieThresholds(getSetting("eaieThresholds", { low: 20, medium: 50, high: 80 }));
}

function cleanEaieThresholds(body) {
  const low = Math.min(125, Math.max(1, Number(body.low || 20)));
  const medium = Math.min(125, Math.max(low, Number(body.medium || 50)));
  const high = Math.min(125, Math.max(medium, Number(body.high || 80)));
  return { low, medium, high };
}

function eaieRiskLevel(score) {
  const thresholds = getEaieThresholds();
  if (score <= thresholds.low) return "Faible";
  if (score <= thresholds.medium) return "Moyen";
  if (score <= thresholds.high) return "Eleve";
  return "Critique";
}

function cleanEquipmentItems(items) {
  const list = Array.isArray(items) ? items.slice(0, 750) : [];
  return list.map((item) => {
    const checklist = item?.checklist && typeof item.checklist === "object" && !Array.isArray(item.checklist)
      ? Object.fromEntries(Object.entries(item.checklist).map(([key, value]) => [
        String(key).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48),
        ["OK", "NOK", "NA"].includes(value) ? value : "NA"
      ]))
      : {};
    return {
      id: String(item?.id || crypto.randomUUID()).slice(0, 80),
      assetId: String(item?.assetId || "").trim().slice(0, 80),
      assetCode: normalizeAssetCode(item?.assetCode || ""),
      reference: String(item?.reference || "").trim().slice(0, 80),
      location: String(item?.location || "").trim().slice(0, 160),
      category: String(item?.category || "").trim().slice(0, 120),
      model: String(item?.model || "").trim().slice(0, 120),
      status: ["conforme", "surveillance", "anomalie", "critique"].includes(item?.status) ? item.status : "conforme",
      action: ["aucune", "a_surveillance", "remplacement", "recharge", "devis", "correctif"].includes(item?.action) ? item.action : "aucune",
      notes: String(item?.notes || "").trim().slice(0, 800),
      photo: String(item?.photo || "").startsWith("data:image/") ? String(item.photo) : "",
      checklist
    };
  }).filter((item) => item.reference || item.location || item.notes || Object.keys(item.checklist).length);
}

function validateUserPayload(body, requirePassword) {
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const role = String(body.role || "").trim();
  const password = String(body.password || "");
  const roleRow = roleDefinition(role);
  if (!name || !email || !roleRow || !roleRow.active) throw new Error("Nom, courriel et role actif sont obligatoires");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Courriel invalide");
  if (requirePassword && password.length < MIN_PASSWORD_LENGTH) throw new Error(`Mot de passe requis, minimum ${MIN_PASSWORD_LENGTH} caracteres`);
  if (password && password.length < MIN_PASSWORD_LENGTH) throw new Error(`Mot de passe trop court (minimum ${MIN_PASSWORD_LENGTH} caracteres)`);
  return {
    name,
    email,
    role,
    password,
    employeePhoto: resolveUserPhotoInput(body.employeePhoto),
    matricule: normalizeMatricule(body.matricule || ""),
    functionTitle: String(body.functionTitle || "").trim(),
    active: body.active !== false
  };
}

function validateUserRolePayload(body, existing = null) {
  const label = String(body.label || existing?.label || "").trim();
  const id = existing?.id || normalizeRoleId(body.id || label);
  const baseRole = String(body.baseRole || existing?.baseRole || "technician").trim();
  if (!label || !id) throw new Error("Nom du role obligatoire");
  if (!roles[baseRole]) throw new Error("Profil de permissions invalide");
  if (!/^[a-z0-9_]{2,40}$/.test(id)) throw new Error("Identifiant role invalide");
  return {
    id,
    label,
    baseRole,
    description: String(body.description || "").trim(),
    active: body.active !== false
  };
}

function cleanBooleanMap(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).slice(0, 100).map(([key, item]) => [
    String(key).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80),
    Boolean(item)
  ]).filter(([key]) => key));
}

function validateTrainingProgressPayload(body, existing = null) {
  const now = new Date().toISOString();
  const pathSlug = normalizePathSlug(body.pathSlug || existing?.pathSlug || "scr-gestion-scr-code");
  const totalModules = Math.max(0, Math.min(100, Number(body.totalModules || existing?.totalModules || 0)));
  const completedModules = cleanBooleanMap(body.completedModules || existing?.completedModules || {});
  const validationChecks = cleanBooleanMap(body.validationChecks || existing?.validationChecks || {});
  const completedCount = Object.values(completedModules).filter(Boolean).length;
  const percent = totalModules ? Math.min(100, Math.round((completedCount / totalModules) * 100)) : 0;
  const hasActivity = completedCount > 0 || Object.values(validationChecks).some(Boolean);
  const status = percent >= 100 ? "Terminé" : hasActivity ? "En cours" : "Non commencé";
  return {
    pathSlug: pathSlug || "scr-gestion-scr-code",
    pathTitle: String(body.pathTitle || existing?.pathTitle || "Formation SCR").trim().slice(0, 160),
    totalModules,
    completedModules,
    validationChecks,
    completedCount,
    percent,
    status,
    startedAt: existing?.startedAt || (hasActivity ? now : ""),
    completedAt: percent >= 100 ? existing?.completedAt || now : "",
    now
  };
}

function crmTeam() {
  return sqliteAll('SELECT id, name, role FROM users WHERE active = 1;').filter(canSeeCommercial).map(({id,name}) => ({id,name}));
}

function validateCrmOwner(crm) {
  const data = typeof crm === 'string' ? JSON.parse(crm) : crm;
  if (data?.ownerId && !crmTeam().some(u => u.id === data.ownerId)) throw new Error('Responsable commercial introuvable');
}

async function handleCrmApi(req, res, user, pathname) {
  if (!canSeeCommercial(user)) { send(res,403,{error:'Suivi CRM réservé au commercial et à la Direction.'}); return; }
  if (pathname === '/api/crm/team' && req.method === 'GET') { send(res,200,{users:crmTeam()}); return; }
  if (pathname === '/api/crm/tasks' && req.method === 'GET') {
    send(res,200,{tasks:sqliteAll(`SELECT a.*,o.client FROM crm_activities a JOIN opportunities o ON o.id=a.opportunityId WHERE a.kind='task' AND a.completedAt='' ORDER BY a.dueDate,a.createdAt;`)}); return;
  }
  const match = pathname.match(/^\/api\/crm\/opportunities\/([^/]+)\/activities(?:\/([^/]+))?$/);
  if (!match) { send(res,404,{error:'Route CRM introuvable'}); return; }
  const opportunityId = decodeURIComponent(match[1]);
  if (!sqliteGet(`SELECT id FROM opportunities WHERE id=${sqlValue(opportunityId)};`)) { send(res,404,{error:'Opportunité introuvable'}); return; }
  if (req.method === 'GET' && !match[2]) {
    send(res,200,{activities:sqliteAll(`SELECT * FROM crm_activities WHERE opportunityId=${sqlValue(opportunityId)} ORDER BY createdAt DESC,id DESC;`)}); return;
  }
  const now = new Date().toISOString();
  if (req.method === 'POST' && !match[2]) {
    const body = await readBody(req);
    const kind = String(body.kind || 'note'), content = String(body.body || '').trim();
    if (!['note','call','meeting','email','task'].includes(kind) || !content || content.length > 4000) { send(res,400,{error:'Type ou contenu invalide (4 000 caractères maximum).'}); return; }
    const dueDate = kind === 'task' ? String(body.dueDate || '') : '';
    const assignedUserId = kind === 'task' ? String(body.assignedUserId || '') : '';
    if (kind === 'task' && (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || !Number.isFinite(Date.parse(dueDate)) || new Date(dueDate).toISOString().slice(0,10) !== dueDate || !crmTeam().some(u=>u.id === assignedUserId))) {
      send(res,400,{error:'Une relance exige une date valide et un responsable.'}); return;
    }
    const id = String(body.id || crypto.randomUUID());
    if (!/^[a-zA-Z0-9-]{8,80}$/.test(id)) { send(res,400,{error:'Identifiant de saisie invalide'}); return; }
    const previous = sqliteGet(`SELECT * FROM crm_activities WHERE id=${sqlValue(id)};`);
    if (previous) {
      if (previous.opportunityId !== opportunityId || previous.authorId !== user.id || previous.body !== content || previous.kind !== kind || previous.dueDate !== dueDate || previous.assignedUserId !== assignedUserId) { send(res,409,{error:'Cette saisie a déjà été enregistrée avec un contenu différent.'}); return; }
      send(res,200,{activity:previous}); return;
    }
    sqliteExec(`INSERT INTO crm_activities (id,opportunityId,kind,body,authorId,authorName,dueDate,assignedUserId,createdAt)
      VALUES (${sqlValue(id)},${sqlValue(opportunityId)},${sqlValue(kind)},${sqlValue(content)},${sqlValue(user.id)},${sqlValue(user.name || user.email)},${sqlValue(dueDate)},${sqlValue(assignedUserId)},${sqlValue(now)});`);
    send(res,201,{activity:sqliteGet(`SELECT * FROM crm_activities WHERE id=${sqlValue(id)};`)}); return;
  }
  if (req.method === 'PATCH' && match[2]) {
    const id=decodeURIComponent(match[2]), body=await readBody(req);
    const activity=sqliteGet(`SELECT * FROM crm_activities WHERE id=${sqlValue(id)} AND opportunityId=${sqlValue(opportunityId)};`);
    if (!activity || activity.kind !== 'task') { send(res,404,{error:'Relance introuvable'}); return; }
    if (body.completed !== true) { send(res,400,{error:'Seule la clôture de la relance est autorisée.'}); return; }
    sqliteExec(`UPDATE crm_activities SET completedAt=${sqlValue(now)},completedBy=${sqlValue(user.name || user.email)} WHERE id=${sqlValue(id)} AND completedAt='';`);
    send(res,200,{ok:true}); return;
  }
  send(res,405,{error:'Méthode non autorisée'});
}

function validateOpportunityPayload(body) {
  const client = String(body.client || "").trim();
  if (!client) throw new Error("Client obligatoire");
  if (!Number.isFinite(Number(body.amount || 0)) || Number(body.amount || 0) < 0) throw new Error('Montant estimé invalide');
  if (body.nextFollowUp && (!/^\d{4}-\d{2}-\d{2}$/.test(body.nextFollowUp) || !Number.isFinite(Date.parse(body.nextFollowUp)) || new Date(body.nextFollowUp).toISOString().slice(0,10) !== body.nextFollowUp)) throw new Error('Date de relance invalide');
  let crm;
  if (body.crm !== undefined) {
    const raw = typeof body.crm === 'string' ? JSON.parse(body.crm) : body.crm;
    crm = {};
    for (const key of ['contactName','phone','ownerId','nextAction','need','lossReason','stage']) crm[key] = String(raw?.[key] || '').trim().slice(0,key === 'need' ? 2000 : 300);
    if (crm.stage && !['new','qualified','preparing','sent','negotiation','won','lost'].includes(crm.stage)) throw new Error('Étape CRM invalide');
    if (crm.stage === 'lost' && !crm.lossReason) throw new Error('Indiquez le motif de perte');
  }
  return {
    ...(crm === undefined ? {} : {crm}),
    client,
    contactEmail: String(body.contactEmail || "").trim().toLowerCase(),
    sourceReportId: String(body.sourceReportId || "").trim(),
    status: String(body.status || "A chiffrer").trim(),
    amount: Number(body.amount || 0),
    margin: Number(body.margin || 0),
    invoiceStatus: String(body.invoiceStatus || "Non facture").trim(),
    payment: String(body.payment || "En attente").trim(),
    nextFollowUp: String(body.nextFollowUp || "").slice(0, 10),
    notes: String(body.notes || "").trim().slice(0, 1500)
  };
}

function linkCatalogStock(body) {
  const item = sqliteGet(`SELECT * FROM catalog_items WHERE id = ${sqlValue(body.catalogItemId)} AND active = 1;`);
  if (!item) throw new Error('Article catalogue introuvable');
  if (item.itemKind !== 'product') throw new Error('Classez cet article comme Produit stockable dans le catalogue SCR.');
  const linked = sqliteGet(`SELECT p.* FROM spare_parts p JOIN catalog_stock_links l ON l.partId = p.id WHERE l.catalogItemId = ${sqlValue(item.id)};`);
  if (linked) {
    if (!linked.active) throw new Error('Article stock archive : contactez la Direction.');
    return linked;
  }
  const reference = normalizeAssetCode(item.reference || 'CAT-' + item.id);
  const matches = sqliteAll(`SELECT * FROM spare_parts WHERE lower(reference) = lower(${sqlValue(reference)}) OR lower(trim(designation)) = lower(trim(${sqlValue(item.name)}));`);
  let part = body.partId ? matches.find(p => p.id === body.partId) : null;
  if (matches.length && !part) throw new Error('Un article similaire existe en stock. Selectionnez-le pour confirmer le rattachement.');
  if (part && !part.active) throw new Error('Article stock archive : contactez la Direction.');
  if (part && sqliteGet(`SELECT 1 FROM catalog_stock_links WHERE partId = ${sqlValue(part.id)};`)) throw new Error('Cet article stock est deja rattache a un autre article SCR.');
  const created = !part;
  if (!part) part = buildSparePart({ reference, designation: item.name, description: item.description, purchasePrice: item.cost, salePrice: item.price, stockQty: 0 });
  // One SQLite transaction prevents an orphan stock article if linking fails.
  sqliteExec(`BEGIN IMMEDIATE;
    ${created ? `INSERT INTO spare_parts (id, reference, designation, description, purchasePrice, salePrice, stockQty, createdAt, updatedAt) VALUES (${sqlValue(part.id)}, ${sqlValue(part.reference)}, ${sqlValue(part.designation)}, ${sqlValue(part.description)}, ${Number(part.purchasePrice)}, ${Number(part.salePrice)}, 0, ${sqlValue(part.createdAt)}, ${sqlValue(part.updatedAt)});` : ''}
    INSERT INTO catalog_stock_links (catalogItemId, partId) VALUES (${sqlValue(item.id)}, ${sqlValue(part.id)});
    COMMIT;`);
  return part;
}

function buildSparePart(body, existing = null) {
  const now = new Date().toISOString();
  const reference = normalizeAssetCode(body.reference || existing?.reference || "");
  const designation = String(body.designation || existing?.designation || "").trim();
  if (!reference) throw new Error("Reference piece obligatoire");
  if (!designation) throw new Error("Designation piece obligatoire");
  return {
    id: existing?.id || crypto.randomUUID(),
    reference,
    designation,
    description: String(body.description ?? existing?.description ?? "").trim().slice(0, 4000),
    compatibility: String(body.compatibility || existing?.compatibility || "").trim().slice(0, 160),
    supplier: String(body.supplier || existing?.supplier || "").trim().slice(0, 160),
    purchasePrice: Math.max(0, Number(body.purchasePrice ?? existing?.purchasePrice ?? 0)),
    salePrice: Math.max(0, Number(body.salePrice ?? existing?.salePrice ?? 0)),
    stockQty: Math.max(0, Number(body.stockQty ?? existing?.stockQty ?? 0)),
    alertThreshold: Math.max(0, Number(body.alertThreshold ?? existing?.alertThreshold ?? 0)),
    active: body.active === false || body.active === "false" ? false : true,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function addDossierEvent(dossierType, dossierId, user, action, detail = "") {
  if (!dossierType || !dossierId || !action) return;
  insertDossierEvent({
    dossierType,
    dossierId,
    userId: user?.id || "",
    userEmail: user?.email || "",
    action,
    detail
  });
}

function buildClient(body, existing = null, user = null) {
  const now = new Date().toISOString();
  const name = String(body.name || "").trim();
  if (!name) throw new Error("Nom client obligatoire");
  const history = Array.isArray(existing?.history) ? existing.history : [];
  history.push({ at: now, by: user?.email || "", action: existing ? "Modification fiche client" : "Creation fiche client" });
  return {
    id: existing?.id || crypto.randomUUID(),
    clientCode: existing?.clientCode || nextClientCode(),
    name,
    contactName: String(body.contactName || "").trim().slice(0, 160),
    phone: String(body.phone || "").trim().slice(0, 80),
    email: String(body.email || "").trim().toLowerCase().slice(0, 160),
    address: String(body.address || "").trim().slice(0, 500),
    clientType: String(body.clientType || "Client").trim().slice(0, 80),
    nif: String(body.nif || "").trim().slice(0, 80),
    rccm: String(body.rccm || "").trim().slice(0, 120),
    billingContact: String(body.billingContact || "").trim().slice(0, 160),
    billingEmail: String(body.billingEmail || "").trim().toLowerCase().slice(0, 160),
    paymentTerms: String(body.paymentTerms || "").trim().slice(0, 1000),
    paymentDelayDays: Math.max(0, Number(body.paymentDelayDays || 30)),
    quoteValidityDays: Math.max(1, Number(body.quoteValidityDays || 30)),
    executionDelay: String(body.executionDelay || "").trim().slice(0, 180),
    taxExempt: body.taxExempt === true || body.taxExempt === "true" || body.taxExempt === "on" || body.taxExempt === 1 || body.taxExempt === "1",
    defaultDiscountRate: Math.min(100, Math.max(0, Number(body.defaultDiscountRate || 0))),
    currency: String(body.currency || "FCFA").trim().slice(0, 12) || "FCFA",
    sendMethod: String(body.sendMethod || "email").trim().slice(0, 40) || "email",
    observations: String(body.observations || "").trim().slice(0, 2000),
    history: history.slice(-30),
    active: body.active === false || body.active === "false" ? false : true,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function correctEquipmentIdentification(existing, body, user) {
  if (!canManageDirectionScope(user)) throw new Error("Correction non autorisée");
  const site = sqliteGet(`SELECT * FROM client_sites WHERE id = ${sqlValue(body.siteId)} AND active = 1;`);
  if (!site || !existing.clientId || site.clientId !== existing.clientId) throw new Error("Choisissez un site du client de cet équipement. Complétez d'abord son client si nécessaire.");
  const sector = { code: String(body.sectorCode || "").trim().toUpperCase(), name: String(body.zone || "").trim() };
  if (!sector.name || sector.name.length > 160) throw new Error("Renseignez la zone / secteur de l'équipement.");
  if (!/^[A-Z0-9]{1,12}$/.test(sector.code)) throw new Error("Renseignez un code court de zone valide, par exemple S1.");
  const prefix = String(body.prefix || "").trim().toUpperCase();
  const number = String(body.clientNumber || "").trim();
  if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)+$/.test(prefix) || prefix.length > 40) throw new Error("Préfixe invalide. Exemple : EXT-BBLOME");
  if (!/^\d{1,12}$/.test(number)) throw new Error("Saisissez le numéro interne du client (chiffres uniquement).");
  const clientNumber = number.padStart(3, "0");
  const assetCode = `${prefix}-${sector.code}-${clientNumber}`;
  const occupied = sqliteGet(`SELECT id, assetCode FROM equipment_assets WHERE id != ${sqlValue(existing.id)} AND (assetCode = ${sqlValue(assetCode)} OR EXISTS (SELECT 1 FROM json_each(equipment_assets.technicalData, '$.previousCodes') WHERE value = ${sqlValue(assetCode)}));`);
  if (occupied) throw new Error(`Ce code est déjà utilisé ou réservé à l'équipement ${occupied.assetCode}.`);
  const peers = sqliteAll(`SELECT id, technicalData FROM equipment_assets WHERE siteId = ${sqlValue(site.id)} AND id != ${sqlValue(existing.id)};`);
  if (peers.some((peer) => { const data = parseJsonField(peer.technicalData, {}); return data.sectorCode === sector.code && String(data.clientNumber || "").replace(/^0+/, "") === clientNumber.replace(/^0+/, ""); })) throw new Error("Ce numéro client est déjà utilisé dans ce secteur.");
  const now = new Date().toISOString();
  return { ...existing, assetCode, siteId: site.id, siteAddress: site.name, zone: sector.name, updatedAt: now,
    technicalData: { ...existing.technicalData, sectorCode: sector.code, clientNumber, identificationPrefix: prefix,
      previousCodes: [...new Set([...(existing.technicalData.previousCodes || []), existing.assetCode])].filter((code) => code !== assetCode) },
    history: [...(existing.history || []), { at: now, by: user.email || user.id, action: "Correction identification", notes: `${existing.assetCode} -> ${assetCode} ; ${sector.name}` }]
  };
}

function cleanSiteZones(value) {
  const list = typeof value === "string" ? value.split(/\r?\n/) : value;
  if (!Array.isArray(list) || list.length > 300) throw new Error("Liste de zones invalide (300 maximum).");
  const seen = new Set();
  return list.map((item) => {
    if (typeof item !== "string" || item.length > 160) throw new Error("Chaque zone doit contenir au maximum 160 caractères.");
    return item.trim();
  }).filter((name) => {
    const key = name.toLocaleLowerCase("fr");
    if (!name || seen.has(key)) return false;
    seen.add(key); return true;
  });
}

function buildClientSite(body, existing = null) {
  const now = new Date().toISOString();
  const clientId = String(body.clientId || existing?.clientId || "").trim();
  if (!sqliteGet(`SELECT id FROM clients WHERE id = ${sqlValue(clientId)};`)) throw new Error("Client lie introuvable");
  const name = String(body.name || "").trim();
  if (!name) throw new Error("Nom du site obligatoire");
  return {
    id: existing?.id || crypto.randomUUID(),
    siteCode: existing?.siteCode || nextSiteCode(),
    zones: cleanSiteZones(body.zones ?? existing?.zones ?? []),
    clientId,
    name,
    address: String(body.address || "").trim().slice(0, 500),
    managerName: String(body.managerName || "").trim().slice(0, 160),
    phone: String(body.phone || "").trim().slice(0, 80),
    observations: String(body.observations || "").trim().slice(0, 2000),
    sourceSiteNumber: String(body.sourceSiteNumber || existing?.sourceSiteNumber || "").trim().slice(0, 80),
    latitude: String(body.latitude || existing?.latitude || "").trim().slice(0, 80),
    longitude: String(body.longitude || existing?.longitude || "").trim().slice(0, 80),
    sourceLatitude: String(body.sourceLatitude || existing?.sourceLatitude || "").trim().slice(0, 80),
    sourceLongitude: String(body.sourceLongitude || existing?.sourceLongitude || "").trim().slice(0, 80),
    tour: String(body.tour || existing?.tour || "").trim().slice(0, 40),
    passageOrder: body.passageOrder === null || body.passageOrder === undefined || body.passageOrder === "" ? existing?.passageOrder ?? null : Number(body.passageOrder),
    gpsStatus: String(body.gpsStatus || existing?.gpsStatus || "").trim().slice(0, 120),
    importId: String(body.importId || existing?.importId || "").trim().slice(0, 120),
    active: body.active === false || body.active === "false" ? false : true,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function buildClientPricing(body, existing = null) {
  const now = new Date().toISOString();
  const clientId = String(body.clientId || existing?.clientId || "").trim();
  const catalogItemId = String(body.catalogItemId || existing?.catalogItemId || "").trim();
  if (!sqliteGet(`SELECT id FROM clients WHERE id = ${sqlValue(clientId)};`)) throw new Error("Client introuvable");
  const catalogItem = sqliteGet(`SELECT * FROM catalog_items WHERE id = ${sqlValue(catalogItemId)};`);
  if (!catalogItem) throw new Error("Prestation catalogue introuvable");
  const rawPrice = body.price === "" || body.price === null || body.price === undefined
    ? existing?.price ?? catalogItem.price ?? 0
    : body.price;
  return {
    id: existing?.id || crypto.randomUUID(),
    clientId,
    catalogItemId,
    customName: String(body.customName ?? existing?.customName ?? "").trim().slice(0, 180),
    customDescription: String(body.customDescription ?? existing?.customDescription ?? "").trim().slice(0, 1000),
    customUnit: String(body.customUnit ?? existing?.customUnit ?? "").trim().slice(0, 40),
    price: Math.max(0, Number(rawPrice || 0)),
    discountRate: Math.min(100, Math.max(0, Number(body.discountRate ?? existing?.discountRate ?? 0))),
    validFrom: String(body.validFrom ?? existing?.validFrom ?? "").slice(0, 10),
    validUntil: String(body.validUntil ?? existing?.validUntil ?? "").slice(0, 10),
    contractRef: String(body.contractRef ?? existing?.contractRef ?? "").trim().slice(0, 160),
    paymentTerms: String(body.paymentTerms ?? existing?.paymentTerms ?? "").trim().slice(0, 500),
    notes: String(body.notes ?? existing?.notes ?? "").trim().slice(0, 500),
    active: body.active === false || body.active === "false" ? false : true,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

const workshopStatuses = ["reception", "diagnostic", "attente_pieces", "recharge", "reparation", "essai", "controle_qualite", "pret_livraison", "restitue", "hors_service"];

function assertWorkshopCompletion(previous, next, user) {
  const finalStates = ["pret_livraison", "restitue"];
  if (!finalStates.includes(next.status) && !finalStates.includes(previous?.status)) return;
  if (!canManageDirectionScope(user)) throw new Error("La validation finale et la restitution sont reservees a la Direction et aux administrateurs.");
  if (!finalStates.includes(next.status)) return;
  if (!String(next.testsDone || "").trim() || !String(next.finalControl || "").trim()) throw new Error("Renseignez les essais realises et le controle final avant la livraison ou la restitution.");
  if (next.status === "pret_livraison" && !["controle_qualite", "pret_livraison"].includes(previous?.status)) throw new Error("Passez d'abord par le controle qualite avant de declarer l'equipement pret a livrer.");
  if (next.status === "restitue" && !["pret_livraison", "restitue"].includes(previous?.status)) throw new Error("L'equipement doit etre pret a livrer avant sa restitution.");
}

function resolveWorkshopClientSite(body) {
  const clientId = body.clientId === "__other" ? "" : String(body.clientId || "").trim();
  const siteId = body.siteId === "__other" ? "" : String(body.siteId || "").trim();
  const client = clientId ? sqliteGet(`SELECT * FROM clients WHERE id = ${sqlValue(clientId)} AND active = 1;`) : null;
  if (clientId && !client) throw new Error("Client introuvable ou inactif");
  const site = siteId ? sqliteGet(`SELECT * FROM client_sites WHERE id = ${sqlValue(siteId)} AND active = 1;`) : null;
  if (siteId && (!site || !client || site.clientId !== client.id)) throw new Error("Ce site ne correspond pas au client sélectionné");
  return { ...body, clientId, siteId, clientName: client?.name || String(body.clientName || "").trim(), siteAddress: site?.name || site?.address || String(body.siteAddress || "").trim() };
}

function assertWorkshopAssetOwner(asset, body) {
  if (asset.active === 0 || asset.active === false) throw new Error(`${asset.assetCode} est archivé. Sélectionnez la fiche active de l’équipement.`);
  const normalize = (value) => String(value || "").trim().toLocaleLowerCase("fr");
  const sameClient = asset.clientId && body.clientId ? asset.clientId === body.clientId : normalize(asset.clientName) === normalize(body.clientName);
  if (!sameClient) throw new Error(`${asset.assetCode} appartient à ${asset.clientName}, pas au client sélectionné`);
  if (body.siteId && asset.siteId && body.siteId !== asset.siteId) throw new Error(`${asset.assetCode} appartient à un autre site`);
}

function buildWorkshopItem(body, existing = null, user = null) {
  if (!existing) {
    body = resolveWorkshopClientSite(body);
    if (!body.clientName) throw new Error("Client obligatoire");
    if (!String(body.reason || "").trim()) throw new Error("Motif de reception obligatoire");
  }
  const now = new Date().toISOString();
  const managerMode = canSeeCommercial(user);
  if (!managerMode && existing?.assignedUserId && existing.assignedUserId !== user?.id) {
    throw new Error("Cet equipement atelier ne vous est pas affecte");
  }
  const status = existing
    ? (workshopStatuses.includes(String(body.status || existing.status)) ? String(body.status || existing.status) : existing.status)
    : "reception";
  const asset = existing
    ? getWorkshopAsset(existing, body)
    : getOrCreateEquipmentAssetFromWorkshop(body, user, now);
  if (!existing) {
    const openOrder = findOpenWorkshopOrder(asset.id);
    if (openOrder) throw new Error(`${asset.assetCode} est deja en atelier sur l'ordre ${openOrder.workOrderNumber}`);
  }
  const history = Array.isArray(existing?.history) ? existing.history : [];
  history.push({ at: now, by: user?.email || "", status, action: existing ? "Mise a jour atelier" : "Reception atelier" });
  const base = {
    id: existing?.id || crypto.randomUUID(),
    workOrderNumber: existing?.workOrderNumber || nextWorkshopNumber(),
    equipmentAssetId: asset.id,
    receivedDate: String(body.receivedDate || existing?.receivedDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
    clientName: asset.clientName,
    siteAddress: asset.siteAddress || "",
    equipmentType: asset.equipmentType,
    brand: asset.brand || "",
    capacity: asset.capacity || "",
    equipmentId: asset.assetCode,
    qrCode: asset.assetCode,
    reason: String(body.reason || existing?.reason || "").trim(),
    apparentState: String(body.apparentState || existing?.apparentState || "").trim(),
    assignedUserId: managerMode ? String(body.assignedUserId || existing?.assignedUserId || "").trim() : existing?.assignedUserId || user?.id || "",
    status,
    diagnostic: existing ? String(body.diagnostic ?? existing.diagnostic ?? "").trim() : "",
    operations: existing ? String(body.operations ?? existing.operations ?? "").trim() : "",
    partsUsed: existing ? String(body.partsUsed ?? existing.partsUsed ?? "").trim() : "",
    partsUsedItems: existing ? cleanWorkshopParts(body.partsUsedItems || existing.partsUsedItems || []) : [],
    testsDone: existing ? String(body.testsDone ?? existing.testsDone ?? "").trim() : "",
    finalControl: existing ? String(body.finalControl ?? existing.finalControl ?? "").trim() : "",
    beforePhotos: cleanDataUrlList(body.beforePhotos || existing?.beforePhotos || [], 4),
    afterPhotos: existing ? cleanDataUrlList(body.afterPhotos || existing.afterPhotos || [], 4) : [],
    attachments: cleanAttachmentList([...(existing?.attachments || []), ...(Array.isArray(body.attachments) ? body.attachments : [])], 10),
    quoteRequired: managerMode ? Boolean(body.quoteRequired === true || body.quoteRequired === "true" || body.quoteRequired === "on" || existing?.quoteRequired) : Boolean(existing?.quoteRequired),
    invoiceRequired: managerMode ? Boolean(body.invoiceRequired === true || body.invoiceRequired === "true" || body.invoiceRequired === "on" || existing?.invoiceRequired) : Boolean(existing?.invoiceRequired),
    opportunityCreated: Boolean(existing?.opportunityCreated),
    validatedBy: existing?.validatedBy || "",
    validatedAt: existing?.validatedAt || "",
    history: history.slice(-50),
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
  if (!base.clientName) throw new Error("Client obligatoire");
  if (!base.equipmentType) throw new Error("Type d'equipement obligatoire");
  if (!base.reason) throw new Error("Motif de reception obligatoire");
  if (existing) assertWorkshopCompletion(existing, base, user);
  if (managerMode && status === "controle_qualite") {
    base.validatedBy = user.id;
    base.validatedAt = now;
  }
  return base;
}

function parseWorkshopEquipmentCodes(body) {
  const values = Array.isArray(body.equipmentCodes)
    ? body.equipmentCodes
    : String(body.equipmentCodesText || body.equipmentCodes || body.equipmentId || "")
      .split(/[\n,;]+/);
  const codes = values.map((value) => {
    const raw = String(value || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) {
      const url = new URL(raw);
      const code = url.searchParams.get("code") || url.searchParams.get("equipment")
        || url.hash.match(/^#equipment\/(.+)$/i)?.[1];
      if (!code) throw new Error("Lien QR non reconnu. Saisissez le code inscrit sur l’équipement.");
      return normalizeAssetCode(decodeURIComponent(code));
    }
    return normalizeAssetCode(raw);
  });
  const unique = [...new Set(codes.filter(Boolean))];
  if (unique.length > 150) throw new Error("Un lot peut contenir au maximum 150 équipements. Créez un second lot.");
  return unique;
}

function buildWorkshopOrderBatch(body, user) {
  body = resolveWorkshopClientSite(body);
  const pickupId = String(body.pickupId || "").trim();
  if (pickupId) {
    const pickup = sqliteGet(`SELECT * FROM workshop_pickups WHERE id = ${sqlValue(pickupId)};`);
    if (!pickup || pickup.clientName.trim().toLocaleLowerCase("fr") !== body.clientName.toLocaleLowerCase("fr")) throw new Error("Le bon de retrait ne correspond pas au client sélectionné");
    if (!pickup.clientSignature || !pickup.technicianSignature) throw new Error("Le bon de retrait doit être signé par le client et le technicien");
  }
  const now = new Date().toISOString();
  const clientName = String(body.clientName || "").trim();
  const equipmentType = String(body.equipmentType || "Extincteur").trim();
  const reason = String(body.reason || "").trim();
  if (!clientName) throw new Error("Client obligatoire");
  if (!reason) throw new Error("Motif de reception obligatoire");
  const codes = parseWorkshopEquipmentCodes(body);
  if (!codes.length) throw new Error("Ajoutez au moins un QR ou code equipement au lot");
  // Validate the whole lot before creating any permanent equipment records.
  for (const code of codes) {
    const asset = sqliteGet(`SELECT * FROM equipment_assets WHERE assetCode = ${sqlValue(code)} OR id = ${sqlValue(code)};`);
    if (!asset) continue;
    assertWorkshopAssetOwner(asset, body);
    const openOrder = findOpenWorkshopOrder(asset.id);
    if (openOrder) throw new Error(`${asset.assetCode} est deja en atelier sur l'ordre ${openOrder.workOrderNumber}`);
  }
  const order = {
    id: crypto.randomUUID(),
    orderNumber: nextWorkshopNumber(),
    clientId: body.clientId,
    siteId: body.siteId,
    pickupId,
    clientName,
    siteAddress: String(body.siteAddress || "").trim(),
    receivedDate: String(body.receivedDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
    receivedAt: now,
    reason,
    interventionType: String(body.interventionType || "Maintenance").trim(),
    observations: String(body.observations || body.apparentState || "").trim(),
    assignedUserId: canSeeCommercial(user) ? String(body.assignedUserId || user?.id || "").trim() : user?.id || "",
    status: "reception",
    history: [{ at: now, by: user?.email || "", action: "Creation reception atelier par lot", count: codes.length }],
    createdAt: now,
    updatedAt: now
  };
  const assets = [];
  const items = codes.map((code) => {
    const existingAssetRow = sqliteGet(`SELECT * FROM equipment_assets WHERE assetCode = ${sqlValue(code)} OR id = ${sqlValue(code)};`);
    const asset = existingAssetRow
      ? normalizeEquipmentAsset(existingAssetRow)
      : getOrCreateEquipmentAssetFromWorkshop({
        ...body,
        assetCode: code,
        equipmentId: code,
        qrCode: code,
        equipmentType
      }, user, now);
    const openOrder = findOpenWorkshopOrder(asset.id);
    if (openOrder) {
      throw new Error(`${asset.assetCode} est deja en atelier sur l'ordre ${openOrder.workOrderNumber}`);
    }
    if (assets.some(item => item.id === asset.id)) throw new Error(`${asset.assetCode} figure plusieurs fois dans ce lot.`);
    assets.push(asset);
    return {
      id: crypto.randomUUID(),
      orderId: order.id,
      legacyWorkshopItemId: "",
      equipmentAssetId: asset.id,
      equipmentCode: asset.assetCode,
      equipmentType: asset.equipmentType || equipmentType,
      brand: asset.brand || String(body.brand || "").trim(),
      capacity: asset.capacity || String(body.capacity || "").trim(),
      serialNumber: asset.serialNumber || "",
      assignedUserId: order.assignedUserId,
      status: "reception",
      diagnostic: "",
      operations: "",
      partsUsed: "",
      testsDone: "",
      finalControl: "",
      history: [{ at: now, by: user?.email || "", action: "Reception atelier", workOrderNumber: order.orderNumber }],
      createdAt: now,
      updatedAt: now
    };
  });
  return { order, items, assets };
}

function parsePickupItems(body) {
  const rawItems = Array.isArray(body.items) ? body.items : [];
  const fromRows = rawItems.map((item) => ({
    code: normalizeAssetCode(item.code || item.equipmentCode || item.assetCode || ""),
    equipmentType: String(item.equipmentType || item.type || "").trim(),
    capacity: String(item.capacity || "").trim(),
    brand: String(item.brand || "").trim(),
    serialNumber: String(item.serialNumber || "").trim(),
    apparentState: String(item.apparentState || item.state || "").trim(),
    observation: String(item.observation || item.notes || "").trim()
  }));
  const fromText = String(body.itemsText || body.equipmentList || "").split(/\n+/).map((line) => {
    const parts = line.split(/[|;]/).map((part) => part.trim());
    if (!parts.some(Boolean)) return null;
    return {
      code: normalizeAssetCode(parts[0] || ""),
      equipmentType: parts[1] || "",
      capacity: parts[2] || "",
      brand: parts[3] || "",
      serialNumber: parts[4] || "",
      apparentState: parts[5] || "",
      observation: parts.slice(6).join(" - ")
    };
  }).filter(Boolean);
  const items = [...fromRows, ...fromText]
    .filter((item) => item.code || item.equipmentType || item.capacity || item.brand || item.serialNumber || item.observation)
    .slice(0, 80);
  return items.map((item, index) => ({
    id: crypto.randomUUID(),
    code: item.code || `TEMP-${String(index + 1).padStart(3, "0")}`,
    equipmentType: item.equipmentType || "Équipement sécurité incendie",
    capacity: item.capacity || "",
    brand: item.brand || "",
    serialNumber: item.serialNumber || "",
    apparentState: item.apparentState || "",
    observation: item.observation || ""
  }));
}

function buildWorkshopPickup(body, user) {
  const now = new Date().toISOString();
  const clientName = String(body.clientName || "").trim();
  const reason = String(body.reason || "").trim();
  const items = parsePickupItems(body);
  const clientSignature = String(body.clientSignature || "").startsWith("data:image/") ? String(body.clientSignature) : "";
  const technicianSignature = String(body.technicianSignature || "").startsWith("data:image/") ? String(body.technicianSignature) : "";
  if (!clientName) throw new Error("Client obligatoire");
  if (!reason) throw new Error("Motif du retrait obligatoire");
  if (!items.length) throw new Error("Ajoutez au moins un equipement retire");
  if (!clientSignature) throw new Error("Signature client obligatoire pour la decharge");
  if (!technicianSignature) throw new Error("Signature technicien obligatoire pour la prise en charge");
  return {
    id: crypto.randomUUID(),
    pickupNumber: nextWorkshopPickupNumber(),
    clientName,
    siteAddress: String(body.siteAddress || "").trim(),
    pickupDate: String(body.pickupDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
    pickupTime: String(body.pickupTime || "").slice(0, 5),
    technicianId: user?.id || "",
    technicianName: String(body.technicianName || user?.name || user?.email || "").trim(),
    clientRepresentative: String(body.clientRepresentative || "").trim(),
    clientRole: String(body.clientRole || "").trim(),
    reason,
    apparentState: String(body.apparentState || "").trim(),
    observations: String(body.observations || "").trim(),
    items,
    photos: cleanDataUrlList(body.photos || [], 6),
    clientSignature,
    technicianSignature,
    status: "retire_site",
    createdAt: now,
    updatedAt: now
  };
}

function cleanWorkshopParts(items) {
  const grouped = new Map();
  (Array.isArray(items) ? items : []).forEach((item) => {
    const partId = String(item.partId || item.id || "").trim();
    const quantity = Math.max(0, Number(item.quantity || 0));
    if (!partId || quantity <= 0) return;
    const part = sqliteGet(`SELECT * FROM spare_parts WHERE id = ${sqlValue(partId)} AND active = 1;`);
    if (!part) return;
    const previous = grouped.get(partId) || { partId, reference: part.reference, designation: part.designation, quantity: 0, salePrice: Number(part.salePrice || 0) };
    previous.quantity += quantity;
    grouped.set(partId, previous);
  });
  return [...grouped.values()].slice(0, 30);
}

function adjustStockForWorkshopParts(existingItem, nextItem, user) {
  const previous = Array.isArray(existingItem?.partsUsedItems) ? existingItem.partsUsedItems : [];
  const next = Array.isArray(nextItem?.partsUsedItems) ? nextItem.partsUsedItems : [];
  const quantities = new Map();
  previous.forEach((item) => quantities.set(item.partId, (quantities.get(item.partId) || 0) - Number(item.quantity || 0)));
  next.forEach((item) => quantities.set(item.partId, (quantities.get(item.partId) || 0) + Number(item.quantity || 0)));
  quantities.forEach((delta, partId) => {
    if (!delta) return;
    const part = sqliteGet(`SELECT * FROM spare_parts WHERE id = ${sqlValue(partId)};`);
    if (!part) return;
    const stockQty = Math.max(0, Number(part.stockQty || 0) - delta);
    insertSparePart({ ...normalizeSparePart(part), stockQty, updatedAt: new Date().toISOString() });
    if (stockQty <= Number(part.alertThreshold || 0)) {
      upsertWorkflowTask({
        sourceType: "spare_part",
        sourceId: part.id,
        createdByRule: "spare_part_low_stock",
        title: "Stock piece a reapprovisionner",
        detail: `${part.reference} - ${part.designation}. Stock actuel: ${stockQty}, seuil: ${part.alertThreshold}.`,
        assignedRole: "accountant",
        priority: "haute",
        dueDate: new Date().toISOString().slice(0, 10),
        actionView: "accounting"
      });
    }
    addDossierEvent("spare_part", part.id, user, "Mouvement de stock", `${nextItem.workOrderNumber}: ${delta > 0 ? "-" : "+"}${Math.abs(delta)} piece(s). Stock: ${stockQty}.`);
  });
}

function normalizeAssetCode(value) {
  return String(value || "").trim().replace(/\s+/g, "-").toUpperCase().slice(0, 80);
}

function assetLookupCandidates(value) {
  const raw = String(value || "").trim();
  const decoded = (() => {
    try {
      return decodeURIComponent(raw);
    } catch (_) {
      return raw;
    }
  })();
  const fromHash = decoded.includes("#equipment/") ? decoded.split("#equipment/").pop() : decoded;
  const fromQuery = fromHash.includes("code=") ? fromHash.split("code=").pop().split("&")[0] : fromHash;
  const fromUrl = fromQuery.split("/").filter(Boolean).pop() || fromQuery;
  return [...new Set([decoded, fromHash, fromQuery, fromUrl].map(normalizeAssetCode).filter(Boolean))];
}

function compactAssetCode(value) {
  return normalizeAssetCode(value).replace(/[^A-Z0-9]/g, "");
}

function equipmentAssetMatchesLookup(asset, code) {
  const candidates = assetLookupCandidates(code);
  const compactCandidates = candidates.map(compactAssetCode);
  const technicalData = typeof asset.technicalData === "string" ? parseJsonField(asset.technicalData, {}) : asset.technicalData || {};
  return [asset.assetCode, asset.id, asset.qrCode, asset.qrUrl, ...(technicalData.previousCodes || [])]
    .filter(Boolean)
    .flatMap((value) => [value, String(value).split("/").filter(Boolean).pop()])
    .some((value) => candidates.includes(normalizeAssetCode(value)) || compactCandidates.includes(compactAssetCode(value)));
}

function nextAssetCode() {
  const year = new Date().getFullYear();
  const row = sqliteGet(`SELECT assetCode FROM equipment_assets WHERE assetCode LIKE ${sqlValue(`EQ-${year}-%`)} ORDER BY assetCode DESC LIMIT 1;`);
  const next = row?.assetCode ? Number(row.assetCode.split("-").pop()) + 1 : 1;
  return `EQ-${year}-${String(next).padStart(4, "0")}`;
}

function getWorkshopAsset(existing, body) {
  if (existing?.equipmentAssetId) {
    const asset = sqliteGet(`SELECT * FROM equipment_assets WHERE id = ${sqlValue(existing.equipmentAssetId)};`);
    if (asset) return normalizeEquipmentAsset(asset);
  }
  const code = normalizeAssetCode(existing?.equipmentId || existing?.qrCode || body.equipmentId || body.qrCode);
  const asset = code ? sqliteGet(`SELECT * FROM equipment_assets WHERE assetCode = ${sqlValue(code)};`) : null;
  if (asset) return normalizeEquipmentAsset(asset);
  const now = new Date().toISOString();
  return buildEquipmentAsset({ ...existing, assetCode: code || nextAssetCode() }, null, now);
}

function getOrCreateEquipmentAssetFromWorkshop(body, user, now) {
  const code = normalizeAssetCode(body.assetCode || body.equipmentId || body.qrCode);
  if (!code) throw new Error("Identifiant ou QR Code equipement obligatoire");
  const existing = sqliteGet(`SELECT * FROM equipment_assets WHERE assetCode = ${sqlValue(code)};`);
  if (existing) {
    assertWorkshopAssetOwner(existing, body);
    return normalizeEquipmentAsset(existing);
  }
  const asset = buildEquipmentAsset({ ...body, assetCode: code }, user, now);
  insertEquipmentAsset(asset);
  return asset;
}

function findOpenWorkshopOrder(equipmentAssetId) {
  if (!equipmentAssetId) return null;
  const batchOrder = sqliteGet(`
    SELECT o.orderNumber AS workOrderNumber, i.status
    FROM workshop_order_items i
    JOIN workshop_orders o ON o.id = i.orderId
    WHERE i.equipmentAssetId = ${sqlValue(equipmentAssetId)}
      AND o.archived = 0
      AND i.status NOT IN ('restitue', 'hors_service')
    ORDER BY i.createdAt DESC
    LIMIT 1;
  `);
  if (batchOrder) return batchOrder;
  return sqliteGet(`
    SELECT workOrderNumber, status
    FROM workshop_items
    WHERE equipmentAssetId = ${sqlValue(equipmentAssetId)}
      AND status NOT IN ('restitue', 'hors_service')
    ORDER BY createdAt DESC
    LIMIT 1;
  `);
}

function buildEquipmentAsset(body, user = null, now = new Date().toISOString()) {
  const assetCode = normalizeAssetCode(body.assetCode || body.equipmentId || body.qrCode);
  const equipmentType = String(body.equipmentType || body.equipmentFamily || "Équipement à compléter").trim();
  const lastMaintenance = String(body.lastMaintenance || "").slice(0, 10);
  const frequencyMonths = Math.max(1, Number(body.frequencyMonths || 12));
  const asset = {
    id: body.id || crypto.randomUUID(),
    assetCode,
    clientId: String(body.clientId || "").trim(),
    siteId: String(body.siteId || "").trim(),
    clientName: String(body.clientName || "Client à compléter").trim(),
    siteAddress: String(body.siteAddress || "").trim(),
    equipmentType,
    brand: String(body.brand || "").trim(),
    capacity: String(body.capacity || "").trim(),
    serialNumber: String(body.serialNumber || "").trim(),
    qrCode: String(body.qrCode || `QR-${assetCode}`).trim(),
    qrUrl: String(body.qrUrl || `/scr-code/#equipment/${assetCode}`).trim(),
    equipmentFamily: normalizeEquipmentFamily(body.equipmentFamily || equipmentType || "Équipement à compléter"),
    zone: String(body.zone || "").trim(),
    location: String(body.location || "").trim(),
    category: String(body.category || "").trim(),
    owner: String(body.owner || "Client").trim(),
    frequencyMonths,
    lastMaintenance,
    nextMaintenance: String(body.nextMaintenance || (lastMaintenance ? addMonths(lastMaintenance, frequencyMonths) : "")).slice(0, 10),
    state: String(body.state || body.deploymentStatus || "").trim(),
    deploymentStatus: String(body.deploymentStatus || body.state || "").trim(),
    contract: String(body.contract || "").trim(),
    lot: String(body.lot || "").trim(),
    latitude: String(body.latitude || "").trim(),
    longitude: String(body.longitude || "").trim(),
    tour: String(body.tour || "").trim(),
    passageOrder: body.passageOrder === null || body.passageOrder === undefined || body.passageOrder === "" ? null : Number(body.passageOrder),
    gpsStatus: String(body.gpsStatus || "").trim(),
    observations: String(body.observations || "").trim(),
    sourceSiteNumber: String(body.sourceSiteNumber || "").trim(),
    importId: String(body.importId || "").trim(),
    photos: cleanDataUrlList(body.photos || [], 6),
    photoBefore: cleanEquipmentPhoto(body.photoBefore),
    photoAfter: cleanEquipmentPhoto(body.photoAfter),
    technicalData: body.technicalData && typeof body.technicalData === "object" && !Array.isArray(body.technicalData) ? body.technicalData : {},
    history: Array.isArray(body.history) ? body.history : [{ at: now, by: user?.email || "", action: "Creation fiche equipement" }],
    active: body.active === false || body.active === "false" ? false : true,
    createdAt: body.createdAt || now,
    updatedAt: now
  };
  if (!asset.assetCode) throw new Error("Identifiant equipement obligatoire");
  return asset;
}

function normalizeBulkCodePrefix(value) {
  return normalizeAssetCode(value).replace(/-+$/g, "").slice(0, 80);
}

function nextBulkAssetCode(prefix, usedCodes) {
  const cleanPrefix = normalizeBulkCodePrefix(prefix);
  if (!cleanPrefix) throw new Error("Prefixe de code obligatoire pour la creation en masse");
  for (let number = 1; number <= 9999; number += 1) {
    const code = `${cleanPrefix}-${String(number).padStart(3, "0")}`;
    if (!usedCodes.has(code)) {
      usedCodes.add(code);
      return code;
    }
  }
  throw new Error(`La serie ${cleanPrefix}-001 a ${cleanPrefix}-9999 est complete.`);
}

function extinguisherControlTemplate(agent) {
  const base = [
    "Accessibilite",
    "Signalisation",
    "Fixation / support",
    "Etat du corps",
    "Corrosion",
    "Flexible",
    "Diffuseur / tromblon",
    "Goupille et scelle",
    "Date de maintenance",
    "Marquage",
    "Conformite emplacement"
  ];
  if (String(agent || "").toLowerCase().includes("co")) base.splice(8, 0, "Poids CO2");
  if (String(agent || "").toLowerCase().includes("poudre")) base.splice(8, 0, "Etat de la poudre", "Manometre");
  return base;
}

function findClientByName(name) {
  const clean = String(name || "").trim().toLowerCase();
  if (!clean) return null;
  return sqliteGet(`SELECT * FROM clients WHERE lower(name) = ${sqlValue(clean)} AND active = 1 LIMIT 1;`);
}

function findSiteForClient(clientId, siteName) {
  const clean = String(siteName || "").trim().toLowerCase();
  if (!clientId || !clean) return null;
  return sqliteGet(`
    SELECT * FROM client_sites
    WHERE clientId = ${sqlValue(clientId)}
      AND active = 1
      AND (lower(name) = ${sqlValue(clean)} OR lower(address) = ${sqlValue(clean)})
    LIMIT 1;
  `);
}

function ensureBulkClientSite(body, user) {
  const clientName = String(body.clientName || "").trim() || "Client a completer";
  const siteAddress = String(body.siteAddress || "").trim() || "Site a completer";
  let client = body.clientId ? sqliteGet(`SELECT * FROM clients WHERE id = ${sqlValue(body.clientId)} AND active = 1;`) : null;
  if (!client) client = findClientByName(clientName);
  if (!client) {
    client = buildClient({
      name: clientName,
      contactName: "",
      observations: `Client cree automatiquement depuis la creation en masse d'equipements.`
    }, null, user);
    insertClient(client);
  }
  let site = body.siteId ? sqliteGet(`SELECT * FROM client_sites WHERE id = ${sqlValue(body.siteId)} AND active = 1;`) : null;
  if (!site) site = findSiteForClient(client.id, siteAddress);
  if (!site) {
    site = buildClientSite({
      clientId: client.id,
      name: siteAddress,
      address: siteAddress,
      observations: `Site cree automatiquement depuis la creation en masse d'equipements.`
    });
    insertClientSite(site);
  }
  return { client: normalizeClient(client), site: normalizeClientSite(site) };
}

function createBulkEquipmentAssets(body, user, req = { headers: {}, socket: {} }) {
  const now = new Date().toISOString();
  const { client, site } = ensureBulkClientSite(body, user);
  const clientName = client.name;
  const siteAddress = site.name || site.address || "Site a completer";
  const clientId = client.id;
  const siteId = site.id;
  const zone = String(body.zone || "").trim();
  const brand = String(body.brand || "").trim();
  const status = String(body.status || "Conforme").trim();
  const frequencyMonths = Math.max(1, Number(body.frequencyMonths || 6));
  const groups = Array.isArray(body.groups) ? body.groups.slice(0, 25) : [];
  if (!groups.length) throw new Error("Aucun lot d'equipements a creer");
  const existingRows = sqliteAll("SELECT assetCode FROM equipment_assets;");
  const usedCodes = new Set(existingRows.map((row) => normalizeAssetCode(row.assetCode)).filter(Boolean));
  const created = [];
  const skipped = [];
  groups.forEach((group) => {
    const quantity = Math.max(0, Math.min(500, Number(group.quantity || 0)));
    if (!quantity) return;
    const codePrefix = normalizeBulkCodePrefix(group.codePrefix || "");
    const equipmentType = String(group.equipmentType || "Extincteur").trim();
    const equipmentFamily = normalizeEquipmentFamily(group.equipmentFamily || "Extincteurs");
    const category = String(group.category || equipmentType).trim();
    const capacity = String(group.capacity || "").trim();
    const agent = String(group.agent || equipmentType).trim();
    const createOne = (assetCode) => {
      const asset = buildEquipmentAsset({
        assetCode,
        clientId,
        siteId,
        clientName,
        siteAddress,
        equipmentFamily,
        equipmentType,
        category,
        capacity,
        brand,
        zone,
        owner: body.owner || "Client",
        frequencyMonths,
        state: status,
        deploymentStatus: status,
        importId: String(body.importId || "BULK-CREATION").trim(),
        technicalData: {
          agent,
          controlTemplate: "extincteur",
          controlPoints: extinguisherControlTemplate(agent),
          source: body.source || "Creation en masse SCR Code",
          lotLabel: group.label || ""
        },
        history: [{
          at: now,
          by: user?.email || "",
          action: "Creation en masse equipement",
          detail: `${clientName} - ${siteAddress} - ${equipmentType} ${capacity}`.trim()
        }]
      }, user, now);
      insertEquipmentAsset(asset);
      addDossierEvent("equipment", asset.id, user, "Creation en masse equipement", `${asset.assetCode} - ${asset.clientName}`);
      created.push(normalizeEquipmentAsset(asset));
    };
    if (group.exactSeries) {
      for (let number = 1; number <= quantity; number += 1) {
        const assetCode = `${codePrefix}-${String(number).padStart(3, "0")}`;
        if (usedCodes.has(assetCode)) {
          skipped.push(assetCode);
          continue;
        }
        usedCodes.add(assetCode);
        createOne(assetCode);
      }
      return;
    }
    for (let index = 0; index < quantity; index += 1) {
      createOne(nextBulkAssetCode(codePrefix, usedCodes));
    }
  });
  if (!created.length && !skipped.length) throw new Error("Aucun equipement cree. Verifiez les quantites.");
  recordSecurityEvent(req, "equipment_bulk_created", {
    user,
    success: true,
    detail: `${created.length} equipement(s) crees pour ${clientName}. ${skipped.length} deja existant(s).`
  });
  return { ok: true, count: created.length, skipped: skipped.length, assets: created };
}

function findRoadBookSite(clientId, row) {
  const sourceSiteNumber = String(row.siteNumber || row.sourceSiteNumber || "").trim();
  if (clientId && sourceSiteNumber) {
    const byNumber = sqliteGet(`
      SELECT * FROM client_sites
      WHERE clientId = ${sqlValue(clientId)}
        AND active = 1
        AND sourceSiteNumber = ${sqlValue(sourceSiteNumber)}
      LIMIT 1;
    `);
    if (byNumber) return byNumber;
  }
  return findSiteForClient(clientId, row.site);
}

function ensureRoadBookClient(body, user) {
  const clientName = String(body.clientName || body.client || "Moov Africa Togo").trim();
  const requestedCode = normalizeAssetCode(body.clientCode || "MOOV").replace(/[^A-Z0-9]/g, "").slice(0, 12);
  let client = findClientByName(clientName);
  let created = false;
  if (!client) {
    client = buildClient({
      name: clientName,
      observations: "Client cree automatiquement depuis l'import Excel Road Book."
    }, null, user);
    if (requestedCode && !sqliteGet(`SELECT id FROM clients WHERE clientCode = ${sqlValue(requestedCode)};`)) {
      client.clientCode = requestedCode;
    }
    insertClient(client);
    addDossierEvent("client", client.id, user, "Creation client import Excel", client.name);
    created = true;
  }
  return { client: normalizeClient(client), created };
}

function importRoadBookEquipmentAssets(body, user, req = { headers: {}, socket: {} }) {
  const now = new Date().toISOString();
  const rows = Array.isArray(body.rows) ? body.rows.slice(0, 1000) : [];
  if (!rows.length) throw new Error("Aucune ligne a importer");

  const equipmentFamily = normalizeEquipmentFamily(body.equipmentFamily || "Extincteurs");
  const equipmentType = String(body.equipmentType || body.category || "Poudre ABC").trim();
  const category = String(body.category || equipmentType).trim();
  const capacity = String(body.capacity || "9 kg").trim();
  const status = String(body.status || "À déployer").trim();
  const frequencyMonths = Math.max(1, Number(body.frequencyMonths || 6));
  const importId = normalizeAssetCode(body.importId || "MOOV-ROADBOOK").slice(0, 120);
  const contract = String(body.contract || "").trim();
  const lot = String(body.lot || "").trim();
  const fileName = String(body.fileName || "").trim();
  const sheetName = String(body.sheetName || "").trim();

  const createdAssets = [];
  const skippedAssets = [];
  let createdClients = 0;
  let createdSites = 0;

  try {
    const clientResult = ensureRoadBookClient(body, user);
    const client = clientResult.client;
    if (clientResult.created) createdClients += 1;

    rows.forEach((row) => {
      const assetCode = normalizeAssetCode(row.assetCode || "");
      if (!assetCode || assetCode === "EXISTANT") {
        skippedAssets.push(assetCode || `ligne-${row.sourceRow || "inconnue"}`);
        return;
      }

      const existingByCode = sqliteGet(`SELECT id FROM equipment_assets WHERE assetCode = ${sqlValue(assetCode)} LIMIT 1;`);
      if (existingByCode) {
        skippedAssets.push(assetCode);
        return;
      }

      const sourceSiteNumber = String(row.siteNumber || row.sourceSiteNumber || "").trim();
      const existingBySource = sourceSiteNumber ? sqliteGet(`
        SELECT id FROM equipment_assets
        WHERE clientId = ${sqlValue(client.id)}
          AND active = 1
          AND sourceSiteNumber = ${sqlValue(sourceSiteNumber)}
          AND lower(trim(equipmentFamily)) IN (${equipmentFamily === "Extincteurs" ? "'extincteur', 'extincteurs'" : sqlValue(equipmentFamily.toLowerCase())})
        LIMIT 1;
      `) : null;
      if (existingBySource) {
        skippedAssets.push(assetCode);
        return;
      }

      let site = findRoadBookSite(client.id, row);
      if (!site) {
        site = buildClientSite({
          clientId: client.id,
          name: String(row.site || `Site ${sourceSiteNumber || ""}`).trim(),
          address: String(row.site || "").trim(),
          sourceSiteNumber,
          latitude: row.latitude ?? "",
          longitude: row.longitude ?? "",
          sourceLatitude: row.sourceLatitude ?? "",
          sourceLongitude: row.sourceLongitude ?? "",
          tour: row.tour || "",
          passageOrder: row.passageOrder ?? null,
          gpsStatus: row.gpsStatus || "",
          importId,
          observations: row.observations || "Site cree automatiquement depuis l'import Excel Road Book."
        });
        insertClientSite(site);
        addDossierEvent("site", site.id, user, "Creation site import Excel", `${client.name} - ${site.name}`);
        createdSites += 1;
      } else {
        site = normalizeClientSite(site);
      }

      const asset = buildEquipmentAsset({
        assetCode,
        qrCode: assetCode,
        qrUrl: `/scr-code/#equipment/${assetCode}`,
        clientId: client.id,
        siteId: site.id,
        clientName: client.name,
        siteAddress: site.name || row.site || "",
        equipmentFamily,
        equipmentType,
        category,
        capacity,
        owner: "Client",
        frequencyMonths,
        state: status,
        deploymentStatus: status,
        contract,
        lot,
        latitude: row.latitude ?? "",
        longitude: row.longitude ?? "",
        tour: row.tour || "",
        passageOrder: row.passageOrder ?? null,
        gpsStatus: row.gpsStatus || "",
        observations: row.observations || "",
        sourceSiteNumber,
        importId,
        technicalData: {
          source: "Import Excel Road Book",
          fileName,
          sheetName,
          sourceRow: row.sourceRow || "",
          sourceLatitude: row.sourceLatitude ?? "",
          sourceLongitude: row.sourceLongitude ?? "",
          controlTemplate: "extincteur",
          controlPoints: extinguisherControlTemplate(equipmentType)
        },
        history: [{
          at: now,
          by: user?.email || "",
          action: "Import Excel Road Book",
          detail: `${client.name} - ${site.name || row.site || ""}`
        }]
      }, user, now);
      insertEquipmentAsset(asset);
      addDossierEvent("equipment", asset.id, user, "Import Excel equipement", `${asset.assetCode} - ${asset.clientName}`);
      createdAssets.push(normalizeEquipmentAsset(asset));
    });

    recordSecurityEvent(req, "equipment_excel_import", {
      user,
      success: true,
      detail: `${createdAssets.length} equipement(s) crees, ${createdSites} site(s) crees, ${skippedAssets.length} doublon(s) ignores.`
    });
  } catch (error) {
    throw error;
  }

  return {
    ok: true,
    createdClients,
    createdSites,
    createdAssets: createdAssets.length,
    skippedAssets: skippedAssets.length,
    assets: createdAssets.slice(0, 20)
  };
}

function addMonths(dateValue, months) {
  const date = new Date(`${dateValue}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  const originalDay = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + Number(months || 0), 1);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(originalDay, lastDay));
  return date.toISOString().slice(0, 10);
}

function updateEquipmentAssetHistoryById(assetId, order, user) {
  if (!assetId) return;
  const row = sqliteGet(`SELECT * FROM equipment_assets WHERE id = ${sqlValue(assetId)};`);
  if (!row) return;
  updateEquipmentAssetHistory(normalizeEquipmentAsset(row), order, user, new Date().toISOString());
}

function updateEquipmentAssetHistory(asset, order, user, now) {
  const history = Array.isArray(asset.history) ? asset.history : [];
  const previous = history[history.length - 1];
  if (previous?.workOrderNumber === order.workOrderNumber && previous?.action === (order.status === "reception" ? "Reception atelier" : `Atelier: ${workshopStatusLabel(order.status)}`)) {
    return;
  }
  history.push({
    at: now,
    by: user?.email || "",
    action: order.status === "reception" ? "Reception atelier" : `Atelier: ${workshopStatusLabel(order.status)}`,
    workOrderNumber: order.workOrderNumber
  });
  insertEquipmentAsset({ ...asset, history: history.slice(-80), updatedAt: now });
}

function updateEquipmentAssetsFromReport(report, user) {
  const now = new Date().toISOString();
  (report.equipmentItems || []).forEach((item) => {
    const asset = findEquipmentAssetFromReportItem(item);
    if (!asset) return;
    const history = Array.isArray(asset.history) ? asset.history : [];
    const action = `Rapport terrain: ${report.reportNumber || report.id}`;
    if (!history.some((entry) => entry.reportId === report.id && entry.assetCode === asset.assetCode)) {
      history.push({
        at: now,
        by: user?.email || "",
        action,
        reportId: report.id,
        reportNumber: report.reportNumber || "",
        status: item.status || "",
        result: item.action || "",
        notes: item.notes || ""
      });
    }
    const completed = report.interventionStatus === "terminee" && report.visitDate;
    const frequencyMonths = Number(asset.frequencyMonths || 12);
    insertEquipmentAsset({
      ...asset,
      history: history.slice(-80),
      lastMaintenance: completed ? report.visitDate : asset.lastMaintenance,
      nextMaintenance: completed ? addMonths(report.visitDate, frequencyMonths) : asset.nextMaintenance,
      state: item.status || asset.state,
      deploymentStatus: item.status || asset.deploymentStatus,
      updatedAt: now
    });
    addDossierEvent("equipment", asset.id, user, "Rapport terrain ajoute", `${asset.assetCode} - ${report.reportNumber || report.id}`);
  });
}

function findEquipmentAssetFromReportItem(item) {
  const assetId = String(item.assetId || "").trim();
  if (assetId) {
    const row = sqliteGet(`SELECT * FROM equipment_assets WHERE id = ${sqlValue(assetId)};`);
    if (row) return normalizeEquipmentAsset(row);
  }
  const code = normalizeAssetCode(item.assetCode || item.reference || "");
  if (!code) return null;
  const row = sqliteGet(`SELECT * FROM equipment_assets WHERE assetCode = ${sqlValue(code)};`);
  return row ? normalizeEquipmentAsset(row) : null;
}

function cleanDataUrlList(items, limit) {
  return uniqueBy((Array.isArray(items) ? items : [])
    .map((value) => String(value || "").trim())
    .map((value) => cleanEquipmentPhoto(value))
    .filter((value) => value.startsWith("data:image/")), (value) => value).slice(0, limit);
}

function reportContentRevision(report) {
  return crypto.createHash("sha256").update(JSON.stringify([report.status, report.summary, report.anomalies, report.recommendations, report.photos, report.typeDetails, report.anomalyItems, report.equipmentItems])).digest("hex");
}

function prepareReportContentEdit(report, body, user) {
  const role = userBaseRole(user);
  // Le bureau (commercial, secrétariat) saisit et corrige les rapports des techniciens ; seule la Direction valide.
  if (!["manager", "admin", "super_admin", "sales", "assistant"].includes(role) && !(role === "technician" && report.technicianId === user.id)) throw new Error("Modification non autorisée.");
  if (!["Brouillon", "Correction demandee"].includes(report.status) || report.typeDetails?._mainReportId || portalPublicationState("report", report.id)) throw new Error("Ce rapport est verrouillé. Modifiez le rapport principal en brouillon ou demandez une correction à la Direction.");
  if (body.editRevision !== reportContentRevision(report)) throw new Error("Le rapport a changé. Rouvrez-le avant de modifier.");
  const changes = {};
  changes.anomalyItems = (report.anomalyItems || []).map(item => ({ ...item }));
  changes.editedAnomalies = [];
  if (body.anomalyEdits !== undefined) {
    if (!Array.isArray(body.anomalyEdits) || body.anomalyEdits.length > changes.anomalyItems.length) throw new Error("Liste des anomalies invalide.");
    const seen = new Set();
    for (const edit of body.anomalyEdits) {
      if (!edit || !Number.isInteger(edit.index) || edit.index < 0 || edit.index >= changes.anomalyItems.length || seen.has(edit.index)) throw new Error("Anomalie inconnue ou répétée.");
      seen.add(edit.index);
      const item = changes.anomalyItems[edit.index];
      if (edit.equipmentRef !== (item.equipmentRef || "")) throw new Error("L'équipement de l'anomalie a changé. Rouvrez le rapport.");
      for (const key of ["description", "recommendation"]) {
        if (typeof edit[key] !== "string" || edit[key].length > 5000) throw new Error("Constat ou recommandation invalide (5 000 caractères maximum).");
      }
      const description = edit.description.trim(), recommendation = edit.recommendation.trim();
      if (!description) throw new Error("Le constat de chaque anomalie est obligatoire.");
      if (description !== (item.description || "") || recommendation !== (item.recommendation || "")) changes.editedAnomalies.push(item.equipmentRef || `ligne ${edit.index + 1}`);
      // Only editorial fields change; equipment links, source controls and statuses stay intact.
      Object.assign(item, { description, recommendation });
    }
  }
  changes.typeDetails = { ...report.typeDetails };
  changes.equipmentItems = (report.equipmentItems || []).map(item => ({ ...item, checklist: { ...item.checklist } }));
  changes.technicalCorrections = [];
  if (body.controlEdits !== undefined) {
    if (!Array.isArray(body.controlEdits) || body.controlEdits.length > changes.equipmentItems.length) throw new Error("Contrôles invalides.");
    if (body.controlEdits.length && report.typeDetails?._sourceReportIds?.length) throw new Error("Corrigez les contrôles sources avant de refaire la consolidation.");
    const seen = new Set();
    for (const edit of body.controlEdits) {
      if (!edit || !Number.isInteger(edit.index) || seen.has(edit.index) || !changes.equipmentItems[edit.index]) throw new Error("Contrôle inconnu ou répété.");
      seen.add(edit.index);
      const item = changes.equipmentItems[edit.index];
      if (edit.reference !== (item.assetCode || item.reference || item.code || "")) throw new Error("L'équipement a changé. Rouvrez le rapport.");
      if (!edit.checklist || typeof edit.checklist !== "object" || Array.isArray(edit.checklist) || Object.keys(edit.checklist).length !== Object.keys(item.checklist).length) throw new Error("Checklist invalide.");
      for (const key of Object.keys(item.checklist)) {
        if (!Object.hasOwn(edit.checklist, key) || !["OK", "NOK", "N/A", "Non vérifié", item.checklist[key]].includes(edit.checklist[key])) throw new Error("Valeur de contrôle invalide.");
      }
      if (!["conforme", "surveillance", "anomalie", "critique", item.status].includes(edit.status) || typeof edit.status !== "string") throw new Error("Résultat invalide.");
      if (typeof edit.notes !== "string" || edit.notes.length > 5000) throw new Error("Observations invalides.");
      const before = { checklist: item.checklist, status: item.status, notes: item.notes || "" };
      const after = { checklist: Object.fromEntries(Object.keys(item.checklist).map(key => [key, edit.checklist[key]])), status: edit.status, notes: edit.notes.trim() };
      if (JSON.stringify(before) === JSON.stringify(after)) continue;
      if (edit.status === "conforme" && Object.values(after.checklist).some(value => !["OK", "N/A"].includes(value))) throw new Error("Un contrôle NOK ou non vérifié ne peut pas être déclaré conforme.");
      changes.technicalCorrections.push({ reference: edit.reference, before, after });
      Object.assign(item, after);
    }
  }
  const removed = body.removeAnomalyIndexes || [];
  if (!Array.isArray(removed) || new Set(removed).size !== removed.length || removed.some(index => !Number.isInteger(index) || index < 0 || index >= changes.anomalyItems.length)) throw new Error("Anomalies à retirer invalides.");
  if (removed.length && report.typeDetails?._sourceReportIds?.length) throw new Error("Corrigez les anomalies dans les contrôles sources.");
  if (changes.technicalCorrections.length || removed.length) {
    if (typeof body.correctionReason !== "string" || !body.correctionReason.trim() || body.correctionReason.length > 2000) throw new Error("Indiquez le motif de la correction technique.");
    const removedAnomalies = (report.anomalyItems || []).filter((item, index) => removed.includes(index));
    changes.anomalyItems = changes.anomalyItems.filter((item, index) => !removed.includes(index));
    for (const correction of changes.technicalCorrections) {
      if (correction.after.status === "conforme" && changes.anomalyItems.some(item => item.equipmentRef === correction.reference)) throw new Error("Une anomalie subsiste pour cet équipement. Vérifiez le résultat et les anomalies avant d'enregistrer.");
    }
    changes.typeDetails._technicalCorrections = [...(report.typeDetails?._technicalCorrections || []), {
      at: new Date().toISOString(), userId: user.id, by: user.name || user.email || user.id,
      reason: body.correctionReason.trim(), controls: changes.technicalCorrections, removedAnomalies,
      previousTexts: { summary: report.summary, anomalies: report.anomalies, recommendations: report.recommendations }
    }];
  }
  for (const key of ["observations", "conclusion"]) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== "string" || body[key].length > 20000) throw new Error("Texte invalide ou trop long.");
    changes.typeDetails[key] = body[key].trim();
  }
  for (const key of ["summary", "anomalies", "recommendations"]) {
    if (typeof body[key] !== "string" || body[key].length > 20000) throw new Error("Texte invalide ou trop long.");
    changes[key] = body[key].trim();
  }
  if (!changes.summary) throw new Error("Le résumé est obligatoire.");
  if (!Array.isArray(body.addedPhotos) || body.addedPhotos.length > 6) throw new Error("Ajoutez au maximum 6 photos à la fois.");
  const added = body.addedPhotos.map((photo) => {
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/.test(String(photo?.src || "")) || photo.src.length > 1800000) throw new Error("Photo invalide ou trop volumineuse (JPEG, PNG ou WebP).");
    return cleanReportPhotoList([photo], 1)[0];
  });
  changes.photos = [...report.photos];
  changes.editedPhotoCount = 0;
  const equipmentRefs = new Set((report.equipmentItems || []).map(item => item.assetCode || item.reference || item.code).filter(Boolean));
  const validatePhotoFields = photo => {
    if (typeof photo.caption !== "string" || photo.caption.length > 1000) throw new Error("Légende invalide (1 000 caractères maximum).");
    if (typeof photo.equipmentRef !== "string" || (photo.equipmentRef && !equipmentRefs.has(photo.equipmentRef))) throw new Error("Choisissez un équipement présent dans ce rapport.");
    if (!["control", "anomaly", "before", "after", "proof"].includes(photo.category)) throw new Error("Type de photo invalide.");
    return { caption: photo.caption.trim(), equipmentRef: photo.equipmentRef, category: photo.category };
  };
  if (body.photoEdits !== undefined) {
    if (!Array.isArray(body.photoEdits) || body.photoEdits.length > report.photos.length) throw new Error("Liste de photos invalide.");
    const seen = new Set();
    for (const edit of body.photoEdits) {
      if (!edit || !Number.isInteger(edit.index) || edit.index < 0 || edit.index >= report.photos.length || seen.has(edit.index)) throw new Error("Photo inconnue ou répétée.");
      seen.add(edit.index);
      const existing = report.photos[edit.index];
      const previous = typeof existing === "string" ? {src: existing} : existing;
      const fields = validatePhotoFields(edit);
      if (Object.entries(fields).some(([key, value]) => value !== (previous[key] || (key === 'category' ? 'control' : '')))) changes.editedPhotoCount++;
      changes.photos[edit.index] = { ...previous, ...fields };
    }
  }
  for (const photo of added) {
    if (photo.equipmentRef && !equipmentRefs.has(photo.equipmentRef)) throw new Error("Choisissez un équipement présent dans ce rapport.");
  }
  for (const photo of added) if (!changes.photos.some((existing) => (typeof existing === "string" ? existing : existing.src || existing.dataUrl) === photo.src)) changes.photos.push(photo);
  return changes;
}

function cleanReportPhotoList(items, limit) {
  const allowedCategories = new Set(["control", "anomaly", "before", "after", "proof"]);
  return uniqueBy((Array.isArray(items) ? items : []).map((item, index) => {
    if (typeof item === "string") {
      const src = cleanEquipmentPhoto(item);
      return src ? { src, category: "control", caption: `Photo terrain ${index + 1}` } : null;
    }
    const src = cleanEquipmentPhoto(item?.src || item?.dataUrl || "");
    if (!src) return null;
    const rawCategory = String(item?.category || "control").trim();
    const category = allowedCategories.has(rawCategory) ? rawCategory : "control";
    return {
      src,
      category,
      caption: String(item?.caption || photoCategoryReportLabel(category) || `Photo terrain ${index + 1}`).trim().slice(0, 1000),
      equipmentRef: String(item?.equipmentRef || "").trim().slice(0, 200),
      createdAt: String(item?.createdAt || "").trim().slice(0, 40)
    };
  }).filter(Boolean), (photo) => photo.src).slice(0, limit);
}

function cleanEquipmentPhoto(value) {
  const photo = String(value || "").trim();
  if (!photo.startsWith("data:image/")) return "";
  return photo.length <= 1800000 ? photo : "";
}

function cleanAttachmentList(items, limit) {
  return uniqueBy((Array.isArray(items) ? items : []).map((file) => ({
    name: String(file?.name || "piece-jointe").trim().slice(0, 120),
    type: String(file?.type || "application/octet-stream").trim().slice(0, 80),
    dataUrl: String(file?.dataUrl || "").trim()
  })).filter((file) => file.dataUrl.startsWith("data:")), (file) => file.dataUrl).slice(0, limit);
}

function uniqueBy(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const quoteStatuses = ["Brouillon", "En attente validation DG", "Valide", "Envoye au client", "Accepte", "Refuse", "Annule"];

function normalizeQuoteStatus(value) {
  const legacy = {
    "Pret a envoyer": "En attente validation DG",
    Envoye: "Envoye au client",
    Expire: "Annule",
    Validé: "Valide",
    "Envoyé au client": "Envoye au client",
    Accepté: "Accepte",
    Refusé: "Refuse",
    Annulé: "Annule"
  };
  const cleaned = legacy[String(value || "").trim()] || String(value || "").trim();
  return quoteStatuses.includes(cleaned) ? cleaned : "Brouillon";
}

// Résumé de facturation par devis (lecture seule) : permet à la commerciale de
// savoir si son client a payé sans accéder au module comptable.
function withQuotePayments(quotes) {
  const ids = quotes.map((quote) => quote.id).filter(Boolean);
  if (!ids.length) return quotes;
  const rows = sqliteAll(`
    SELECT quoteId, invoiceNumber, status, total, balance, dueDate
    FROM invoices
    WHERE quoteId IN (${ids.map(sqlValue).join(", ")}) AND status <> 'Annulee'
    ORDER BY issueDate DESC;
  `);
  const byQuote = new Map();
  rows.forEach((row) => {
    if (!byQuote.has(row.quoteId)) byQuote.set(row.quoteId, []);
    byQuote.get(row.quoteId).push({ invoiceNumber: row.invoiceNumber, status: row.status, total: Number(row.total || 0), balance: Number(row.balance || 0), dueDate: row.dueDate || "" });
  });
  return quotes.map((quote) => ({ ...quote, invoiceSummary: byQuote.get(quote.id) || [] }));
}

function allowedQuoteStatusForRole(requestedStatus, existing, user, total = existing?.total) {
  const status = normalizeQuoteStatus(requestedStatus || existing?.status || "Brouillon");
  if (canManageDirectionScope(user)) return status;
  const previous = normalizeQuoteStatus(existing?.status || "Brouillon");
  if (status === previous) return status;
  if (status === "Valide" && ["Brouillon", "En attente validation DG"].includes(previous) && canValidateQuotesAsOffice(user)) {
    if (withinDelegatedLimit(total)) return status;
    throw new Error("Devis au-dessus de 1 000 000 FCFA TTC : validation par la Direction. Soumettez-le au DG.");
  }
  // Avant validation : brouillon ou soumission au DG uniquement.
  if (["Brouillon", "En attente validation DG"].includes(status) && ["Brouillon", "En attente validation DG", "Correction demandee"].includes(previous)) return status;
  // Apres validation par la Direction (prix figes) : envoi et reponse du client.
  const followUp = { "Valide": ["Envoye au client", "Accepte", "Refuse"], "Envoye au client": ["Accepte", "Refuse"] };
  if ((followUp[previous] || []).includes(status)) return status;
  throw new Error("Seule la Direction valide, annule ou rouvre un devis. Apres validation, vous pouvez l'envoyer puis enregistrer la reponse du client.");
}

function normalizeQuoteNumber(value) {
  const raw = String(value || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!raw) return "";
  if (/^\d+$/.test(raw)) return `S-${String(Number(raw)).padStart(5, "0")}`;
  if (/^S-\d+$/.test(raw)) return `S-${String(Number(raw.slice(2))).padStart(5, "0")}`;
  if (/^[A-Z]{1,8}[-/][A-Z0-9/-]{1,30}$/.test(raw)) return raw;
  throw new Error("Le numero de devis doit respecter le format S-00001");
}

function assertUniqueQuoteNumber(quoteNumber, currentId = "") {
  const duplicate = sqliteGet(`
    SELECT id FROM quotes
    WHERE quoteNumber = ${sqlValue(quoteNumber)}
      AND id <> ${sqlValue(currentId || "")}
    LIMIT 1;
  `);
  if (duplicate) throw new Error(`Le numero de devis ${quoteNumber} existe deja`);
}

function normalizeInvoiceNumber(value) {
  const raw = String(value || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!raw) return "";
  const yearPrefix = `${String(new Date().getFullYear()).slice(-2)}FA`;
  if (/^\d+$/.test(raw)) return `${yearPrefix}${String(Number(raw)).padStart(5, "0")}`;
  const match = raw.match(/^(\d{2}FA)(\d+)$/);
  if (match) return `${match[1]}${String(Number(match[2])).padStart(5, "0")}`;
  throw new Error(`Le numero de facture doit respecter le format ${yearPrefix}00001`);
}

function assertUniqueInvoiceNumber(invoiceNumber, currentId = "") {
  const duplicate = sqliteGet(`
    SELECT id FROM invoices
    WHERE invoiceNumber = ${sqlValue(invoiceNumber)}
      AND id <> ${sqlValue(currentId || "")}
    LIMIT 1;
  `);
  if (duplicate) throw new Error(`Le numero de facture ${invoiceNumber} existe deja`);
}

function financialUserName(user) {
  return String(user?.name || "").trim();
}

function financialUserFunction(user) {
  return String(user?.functionTitle || user?.roleLabel || user?.role || "").trim();
}

function shouldSetFinancialApprover(status) {
  return ["Valide", "Envoye au client", "Accepte", "Validee", "PDF genere", "Deposee chez le client", "Dechargee / Receptionnee", "En attente de paiement", "Paiement partiel", "Payee"].includes(status);
}

function createQuoteRevision(source, user) {
  if (!["Valide", "Envoye au client", "Accepte"].includes(source.status) || source.archived) throw new Error("Seul un devis valide actif peut etre corrige.");
  const rootId = source.revision?.rootId || source.id;
  const versions = sqliteAll(`SELECT q.* FROM quotes q JOIN quote_revisions r ON r.quoteId=q.id WHERE r.rootId=${sqlValue(rootId)} ORDER BY r.revision DESC;`).map(normalizeQuote);
  const draft = versions.find(q => !financialDocumentFrozen(q) && !q.archived);
  if (draft) return draft;
  if (versions.some(q => q.id !== source.id && !q.archived && ["Valide", "Envoye au client", "Accepte"].includes(q.status))) throw new Error("Une version plus recente existe deja. Ouvrez-la pour la corriger.");
  const root = sqliteGet(`SELECT quoteNumber FROM quotes WHERE id=${sqlValue(rootId)};`);
  const revision = (versions[0]?.revision?.revision || 0) + 1;
  const now = new Date().toISOString();
  const quote = {
    ...source, id: crypto.randomUUID(), quoteNumber: `${root.quoteNumber}-R${revision}`,
    revision: { rootId, sourceId: source.id, revision }, status: "Brouillon", archived: false,
    approvedByName: "", approvedByFunction: "", preparedByName: financialUserName(user), preparedByFunction: financialUserFunction(user),
    history: [{ at: now, by: user.email, action: `Revision ${revision} du devis ${source.quoteNumber}`, oldStatus: "", newStatus: "Brouillon" }],
    createdAt: now, updatedAt: now
  };
  assertUniqueQuoteNumber(quote.quoteNumber);
  sqliteExec(`BEGIN IMMEDIATE; ${insertQuote(quote, false)} INSERT INTO quote_revisions (quoteId,rootId,sourceId,revision) VALUES (${sqlValue(quote.id)},${sqlValue(rootId)},${sqlValue(source.id)},${revision}); COMMIT;`);
  return quote;
}

function saveQuoteRevision(quote, previous, user) {
  if (previous.revision && !financialDocumentFrozen(previous) && ["Valide", "Envoye au client", "Accepte"].includes(quote.status)) {
    quote.approvedByName = financialUserName(user);
    quote.approvedByFunction = financialUserFunction(user);
  }
  let sql = insertQuote(quote, false);
  if (previous.revision && !financialDocumentFrozen(previous) && ["Valide", "Envoye au client", "Accepte"].includes(quote.status)) {
    const rootId = previous.revision.rootId;
    const older = sqliteAll(`SELECT q.* FROM quotes q WHERE q.id=${sqlValue(rootId)} OR q.id IN (SELECT quoteId FROM quote_revisions WHERE rootId=${sqlValue(rootId)} AND revision < ${Number(previous.revision.revision)});`);
    for (const row of older) {
      const history = [...parseJsonField(row.history, []), { at: quote.updatedAt, by: user.email, action: `Remplace par ${quote.quoteNumber}`, oldStatus: row.status, newStatus: row.status }].slice(-80);
      sql += `UPDATE quotes SET archived=1, history=${sqlValue(JSON.stringify(history))}, updatedAt=${sqlValue(quote.updatedAt)} WHERE id=${sqlValue(row.id)};`;
    }
  }
  sqliteExec(`BEGIN IMMEDIATE; ${sql} COMMIT;`);
}

function buildQuote(body, existing = null, user = null) {
  const now = new Date().toISOString();
  const frozen = financialDocumentFrozen(existing);
  const lines = cleanQuoteLines(body.lines, existing?.lines || [], !frozen);
  const clientName = String(body.client || existing?.client || "").trim();
  if (!clientName) throw new Error("Client obligatoire");
  if (!lines.length) throw new Error("Ajoutez au moins une ligne de devis");
  const clientProfile = clientCommercialProfile(clientName);
  const globalDiscount = financialGlobalDiscount(body, existing, lines, !frozen);
  let subtotal = frozen ? existing.subtotal : lines.reduce((sum, line) => sum + line.total, 0) - globalDiscount.amount;
  assertFinancialPricesEditable(existing, lines, globalDiscount, body.taxRate);
  let internalCost = lines.reduce((sum, line) => sum + (line.cost * line.quantity), 0);
  const taxRate = Number(body.taxRate ?? existing?.taxRate ?? (clientProfile?.taxExempt ? 0 : DEFAULT_TAX_RATE));
  let tax = frozen ? existing.tax : Math.round(subtotal * taxRate);
  let total = frozen ? existing.total : subtotal + tax;
  let marginAmount = subtotal - internalCost;
  const defaultTerms = clientProfile?.paymentTerms || STANDARD_PAYMENT_TERMS;
  const requestedQuoteNumber = String(body.quoteNumber || "").trim();
  const quoteNumber = requestedQuoteNumber && canManageDirectionScope(user)
    ? normalizeQuoteNumber(requestedQuoteNumber)
    : existing?.quoteNumber || nextQuoteNumber();
  assertUniqueQuoteNumber(quoteNumber, existing?.id || "");
  const status = allowedQuoteStatusForRole(body.status, existing, user, total);
  const variantNames = quoteVariants.names(lines);
  const variantConditions = quoteVariants.cleanConditions(body.variantConditions ?? existing?.variantConditions ?? [], lines);
  if (frozen && JSON.stringify(variantConditions) !== JSON.stringify(quoteVariants.cleanConditions(existing?.variantConditions || [], existing.lines))) throw new Error('Les conditions des variantes sont figées. Créez une version corrigée.');
  const selectedVariant = String(body.selectedVariant ?? existing?.selectedVariant ?? '').trim();
  if (selectedVariant && !variantNames.includes(selectedVariant)) throw new Error('Variante choisie introuvable.');
  if (variantNames.length === 1 && !['Brouillon', 'Correction demandee'].includes(status)) throw new Error('Ajoutez une deuxième variante ou retirez le nom de variante des lignes.');
  if (variantNames.length && status === 'Accepte' && !selectedVariant) throw new Error('Choisissez la variante acceptée par le client.');
  if (existing?.status === 'Accepte' && selectedVariant !== (existing.selectedVariant || '')) throw new Error('La variante acceptée est figée. Créez une version corrigée.');
  if (frozen && JSON.stringify(lines.map(line => line.variant || '')) !== JSON.stringify(existing.lines.map(line => line.variant || ''))) throw new Error('Les variantes du devis validé sont figées.');
  if (variantNames.length) {
    const variants = quoteVariants.summarize({lines, taxRate, globalDiscount});
    const chosen = variants.find(item => item.name === selectedVariant);
    subtotal = chosen?.subtotal || 0;
    tax = chosen?.tax || 0;
    total = chosen?.total || 0;
    internalCost = chosen?.internalCost || 0;
    marginAmount = subtotal - internalCost;
  }
  if (existing?.archived && status !== existing.status) throw new Error("Ce devis archive reste conserve dans son etat initial.");
  if (frozen && !financialDocumentFrozen({ status })) throw new Error("Utilisez Creer une version corrigee pour modifier un devis valide.");
  if (existing?.revision && quoteNumber !== existing.quoteNumber) throw new Error("Le numero d'une revision est conserve pour la tracabilite.");
  if (frozen) {
    for (const key of ["client", "contactEmail", "siteAddress", "subject", "clientReference", "quoteDate", "validUntil", "executionDelay", "notes", "terms", "quoteNumber"]) {
      if (body[key] !== undefined && String(body[key]) !== String(existing[key] ?? "")) throw new Error("Ce devis est fige. Creez une version corrigee.");
    }
  }
  const preparedByName = String(body.preparedByName ?? existing?.preparedByName ?? financialUserName(user)).trim().slice(0, 120);
  const preparedByFunction = String(body.preparedByFunction ?? existing?.preparedByFunction ?? financialUserFunction(user)).trim().slice(0, 120);
  const approvedByName = String(body.approvedByName ?? existing?.approvedByName ?? (shouldSetFinancialApprover(status) ? financialUserName(user) : "")).trim().slice(0, 120);
  const approvedByFunction = String(body.approvedByFunction ?? existing?.approvedByFunction ?? (shouldSetFinancialApprover(status) ? financialUserFunction(user) : "")).trim().slice(0, 120);
  const history = Array.isArray(existing?.history) ? existing.history : [];
  const action = !existing
    ? "Creation devis"
    : existing.status !== status
      ? "Changement statut devis"
      : "Modification devis";
  history.push({
    at: now,
    by: user?.email || "",
    oldStatus: existing?.status || "",
    newStatus: status,
    action,
    selectedVariant,
    discount: { global: globalDiscount, lines: lines.map(line=>({description:line.description,mode:line.discountMode,value:line.discountValue,amount:line.discount})) }
  });
  return {
    id: existing?.id || crypto.randomUUID(),
    quoteNumber,
    selectedVariant,
    variantConditions,
    opportunityId: String(body.opportunityId || ""),
    client: clientName,
    contactEmail: String(body.contactEmail || clientProfile?.billingEmail || clientProfile?.email || "").trim().toLowerCase(),
    siteAddress: String(body.siteAddress || "").trim(),
    subject: String(body.subject || "Devis securite incendie").trim(),
    clientReference: String(body.clientReference ?? existing?.clientReference ?? "").trim().slice(0, 180),
    preparedByName,
    preparedByFunction,
    approvedByName,
    approvedByFunction,
    status,
    quoteDate: String(body.quoteDate || existing?.quoteDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
    validUntil: String(body.validUntil || existing?.validUntil || nextBusinessDate(clientProfile?.quoteValidityDays || 30)).slice(0, 10),
    executionDelay: String(body.executionDelay ?? existing?.executionDelay ?? clientProfile?.executionDelay ?? "").trim().slice(0, 180),
    pdfTemplate: normalizeFinancialPdfTemplate(body.pdfTemplate || existing?.pdfTemplate),
    taxRate,
    notes: String(body.notes || "").trim(),
    terms: String(body.terms || existing?.terms || defaultTerms).trim(),
    globalDiscount,
    lines,
    subtotal,
    tax,
    total,
    internalCost,
    marginAmount,
    marginRate: subtotal ? (marginAmount / subtotal) * 100 : 0,
    archived: canManageDirectionScope(user) ? Boolean(body.archived === true || body.archived === "true" || body.archived === 1 || body.archived === "1" || existing?.archived) : Boolean(existing?.archived),
    history: history.slice(-80),
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

const invoiceStatuses = ["Brouillon", "En attente validation", "Correction demandee", "Validee", "PDF genere", "Deposee chez le client", "Dechargee / Receptionnee", "En attente de paiement", "Paiement partiel", "Payee", "En retard", "Litige", "Annulee"];
const purchaseOrderStatuses = ["Recu", "Verifie", "Partiellement facture", "Facture", "Annule"];

function buildInvoice(body, existing = null, user = null) {
  if (!existing && body.quoteId) {
    const source = sqliteGet(`SELECT * FROM quotes WHERE id = ${sqlValue(body.quoteId)};`);
    if (source) {
      const quote = normalizeQuote(source);
      if (quoteVariants.names(quote.lines).length) {
        if (quote.status !== 'Accepte' || quote.archived) throw new Error('Le devis à variantes doit être accepté avant facturation.');
        body = {...body, lines: quoteVariants.selectedLines(quote), taxRate: quote.taxRate, globalDiscount: quote.globalDiscount,
          globalDiscountMode: quote.globalDiscount.mode, globalDiscountValue: quote.globalDiscount.value,
          terms: quoteVariants.conditions(quote).terms,
          notes: [quoteVariants.conditions(quote).notes, quoteVariants.conditions(quote).executionDelay ? `Délai d'exécution : ${quoteVariants.conditions(quote).executionDelay}` : ''].filter(Boolean).join('\n'),
          subject: `${quote.subject} — ${quote.selectedVariant}`};
      }
    }
  }
  const now = new Date().toISOString();
  const frozen = financialDocumentFrozen(existing);
  const lines = cleanQuoteLines(body.lines, existing?.lines || [], !frozen);
  const clientName = String(body.client || existing?.client || "").trim();
  if (!clientName) throw new Error("Client obligatoire");
  if (!lines.length) throw new Error("Ajoutez au moins une ligne de facture");
  const clientProfile = clientCommercialProfile(clientName);
  const globalDiscount = financialGlobalDiscount(body, existing, lines, !frozen);
  const subtotal = frozen ? existing.subtotal : lines.reduce((sum, line) => sum + line.total, 0) - globalDiscount.amount;
  assertFinancialPricesEditable(existing, lines, globalDiscount, body.taxRate);
  const taxRate = Number(body.taxRate ?? existing?.taxRate ?? (clientProfile?.taxExempt ? 0 : DEFAULT_TAX_RATE));
  const tax = frozen ? existing.tax : Math.round(subtotal * taxRate);
  const total = frozen ? existing.total : subtotal + tax;
  const paidAmount = Math.max(0, Number(body.paidAmount ?? existing?.paidAmount ?? 0));
  const balance = Math.max(0, total - paidAmount);
  const paymentPercent = total ? Math.min(100, (paidAmount / total) * 100) : 0;
  const depositDate = String(body.depositDate || existing?.depositDate || "").slice(0, 10);
  const receivedDate = String(body.receivedDate || existing?.receivedDate || "").slice(0, 10);
  const requestedStatus = allowedInvoiceStatusForRole(body.status || existing?.status || "Brouillon", existing, user, total);
  const status = invoiceStatusFrom(requestedStatus, balance, String(body.dueDate || existing?.dueDate || ""), paidAmount, depositDate);
  const preparedByName = String(body.preparedByName ?? existing?.preparedByName ?? financialUserName(user)).trim().slice(0, 120);
  const preparedByFunction = String(body.preparedByFunction ?? existing?.preparedByFunction ?? financialUserFunction(user)).trim().slice(0, 120);
  const approvedByName = String(body.approvedByName ?? existing?.approvedByName ?? (shouldSetFinancialApprover(status) ? financialUserName(user) : "")).trim().slice(0, 120);
  const approvedByFunction = String(body.approvedByFunction ?? existing?.approvedByFunction ?? (shouldSetFinancialApprover(status) ? financialUserFunction(user) : "")).trim().slice(0, 120);
  const history = Array.isArray(existing?.history) ? existing.history : [];
  if (!existing || existing.status !== status || JSON.stringify(existing.lines) !== JSON.stringify(lines) || JSON.stringify(existing.globalDiscount) !== JSON.stringify(globalDiscount)) {
    history.push({
      at: now,
      by: user?.email || "",
      oldStatus: existing?.status || "",
      newStatus: status,
      action: existing ? existing.status !== status ? "Changement statut facture" : "Modification facture" : "Creation facture",
      discount: { global: globalDiscount, lines: lines.map(line=>({description:line.description,mode:line.discountMode,value:line.discountValue,amount:line.discount})) }
    });
  }
  const requestedInvoiceNumber = String(body.invoiceNumber || "").trim();
  const invoiceNumber = requestedInvoiceNumber && canManageDirectionScope(user)
    ? normalizeInvoiceNumber(requestedInvoiceNumber)
    : existing?.invoiceNumber || nextInvoiceNumber();
  assertUniqueInvoiceNumber(invoiceNumber, existing?.id || "");
  return {
    id: existing?.id || crypto.randomUUID(),
    invoiceNumber,
    quoteId: String(body.quoteId || existing?.quoteId || ""),
    purchaseOrderId: String(body.purchaseOrderId || existing?.purchaseOrderId || ""),
    opportunityId: String(body.opportunityId || existing?.opportunityId || ""),
    client: clientName,
    contactEmail: String(body.contactEmail || clientProfile?.billingEmail || clientProfile?.email || "").trim().toLowerCase(),
    siteAddress: String(body.siteAddress || "").trim(),
    subject: String(body.subject || "Facture securite incendie").trim(),
    clientReference: String(body.clientReference ?? existing?.clientReference ?? "").trim().slice(0, 180),
    preparedByName,
    preparedByFunction,
    approvedByName,
    approvedByFunction,
    pdfTemplate: normalizeFinancialPdfTemplate(body.pdfTemplate || existing?.pdfTemplate),
    status,
    issueDate: String(body.issueDate || existing?.issueDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
    dueDate: String(body.dueDate || existing?.dueDate || nextBusinessDate(clientProfile?.paymentDelayDays || 30)).slice(0, 10),
    taxRate,
    notes: String(body.notes || "").trim(),
    terms: String(body.terms || existing?.terms || clientProfile?.paymentTerms || STANDARD_PAYMENT_TERMS).trim(),
    globalDiscount,
    lines,
    subtotal,
    tax,
    total,
    paidAmount,
    balance,
    paymentPercent,
    depositDate,
    receivedDate,
    history: history.slice(-80),
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function buildPurchaseOrder(body, existing = null, user = null) {
  const now = new Date().toISOString();
  const quoteId = String(body.quoteId || existing?.quoteId || "").trim();
  const quoteRow = quoteId ? sqliteGet(`SELECT * FROM quotes WHERE id = ${sqlValue(quoteId)};`) : null;
  if (quoteId && !quoteRow) throw new Error("Devis source introuvable");
  const quote = quoteRow ? normalizeQuote(quoteRow) : null;
  const clientName = String(body.client || quote?.client || existing?.client || "").trim();
  const clientOrderNumber = String(body.clientOrderNumber || existing?.clientOrderNumber || "").trim();
  if (!clientName) throw new Error("Client obligatoire");
  if (!clientOrderNumber) throw new Error("Numero de bon de commande client obligatoire");
  const status = normalizePurchaseOrderStatus(body.status || existing?.status || "Recu");
  const history = Array.isArray(existing?.history) ? existing.history : [];
  if (!existing || existing.status !== status) {
    history.push({
      at: now,
      by: user?.email || "",
      oldStatus: existing?.status || "",
      newStatus: status,
      action: existing ? "Changement statut bon de commande" : "Reception bon de commande"
    });
  }
  return {
    id: existing?.id || crypto.randomUUID(),
    poNumber: existing?.poNumber || nextPurchaseOrderNumber(),
    quoteId,
    invoiceId: String(existing?.invoiceId || body.invoiceId || ""),
    client: clientName,
    contactEmail: String(body.contactEmail || quote?.contactEmail || existing?.contactEmail || "").trim().toLowerCase(),
    siteAddress: String(body.siteAddress || quote?.siteAddress || existing?.siteAddress || "").trim(),
    subject: String(body.subject || quote?.subject || existing?.subject || "Bon de commande client").trim(),
    clientOrderNumber,
    orderDate: String(body.orderDate || existing?.orderDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
    dueDate: String(body.dueDate || existing?.dueDate || "").slice(0, 10),
    amount: Math.max(0, Number(body.amount ?? quote?.total ?? existing?.amount ?? 0)),
    status,
    attachmentName: String(body.attachmentName || existing?.attachmentName || "").trim(),
    attachmentUrl: String(body.attachmentUrl || existing?.attachmentUrl || "").trim(),
    comments: String(body.comments ?? existing?.comments ?? "").trim(),
    notes: String(body.notes || "").trim(),
    history: history.slice(-80),
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function ensureStockReceiptColumns() {
  sqliteExec(`CREATE TABLE IF NOT EXISTS catalog_stock_links (catalogItemId TEXT PRIMARY KEY, partId TEXT NOT NULL UNIQUE);`);
  for (const [table, column, definition] of [
    ['spare_parts', 'quarantineQty', 'REAL NOT NULL DEFAULT 0'],
    ['spare_parts', 'description', "TEXT NOT NULL DEFAULT ''"],
    ['stock_receipts', 'attachments', "TEXT NOT NULL DEFAULT '[]'"],
    ['stock_receipts', 'updatedAt', "TEXT NOT NULL DEFAULT ''"]
  ]) {
    if (!sqliteAll(`PRAGMA table_info(${table});`).some(field => field.name === column)) sqliteExec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
  sqliteExec(`CREATE TABLE IF NOT EXISTS stock_receipt_returns (
    id TEXT PRIMARY KEY, receiptId TEXT NOT NULL, lineIndex INTEGER NOT NULL,
    bucket TEXT NOT NULL, quantity REAL NOT NULL, reason TEXT NOT NULL,
    createdBy TEXT NOT NULL, createdAt TEXT NOT NULL
  ); CREATE INDEX IF NOT EXISTS idx_receipt_returns ON stock_receipt_returns(receiptId,lineIndex,bucket);`);
}

function cleanReceiptAttachments(files) {
  if (!Array.isArray(files) || files.length > 3) throw new Error('Trois pièces jointes maximum');
  let total = 0;
  return files.map(file => {
    const match = /^data:(application\/pdf|image\/png|image\/jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(String(file.data || ''));
    if (!match) throw new Error('Pièces jointes : PDF, PNG ou JPEG uniquement');
    const bytes = Buffer.from(match[2], 'base64'); total += bytes.length;
    const valid = match[1] === 'application/pdf' ? bytes.subarray(0,5).toString() === '%PDF-' : match[1] === 'image/png' ? bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a' : bytes.subarray(0,3).toString('hex') === 'ffd8ff';
    if (!valid || total > 5*1024*1024) throw new Error('Fichier invalide ou total supérieur à 5 Mo');
    return { name: String(file.name || 'Document').replace(/[\\/]/g, '_').slice(0,160), data: file.data };
  });
}

function buildStockReceipt(body, user) {
  const supplier = sqliteGet(`SELECT * FROM suppliers WHERE id=${sqlValue(String(body.supplierId || ""))} AND active=1;`);
  if (!supplier) throw new Error("Choisissez un fournisseur actif");
  const deliveryReference = String(body.deliveryReference || "").trim();
  const receiptDate = String(body.receiptDate || "");
  if (!deliveryReference || deliveryReference.length > 160) throw new Error("Référence du bon de livraison obligatoire (160 caractères maximum)");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(receiptDate) || !Number.isFinite(Date.parse(receiptDate)) || new Date(receiptDate).toISOString().slice(0, 10) !== receiptDate) throw new Error("Date de réception invalide");
  if (!Array.isArray(body.lines) || !body.lines.length || body.lines.length > 100) throw new Error("Ajoutez entre 1 et 100 lignes");
  const lines = body.lines.map(line => {
    const part = sqliteGet(`SELECT * FROM spare_parts WHERE id=${sqlValue(String(line.partId || ""))} AND active=1;`);
    const quantity = Number(line.quantity), unitPrice = Number(line.unitPrice);
    if (!part || !Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000 || !Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 1000000000) throw new Error("Article, quantité ou prix invalide");
    const accepted = Number(line.accepted ?? quantity), quarantine = Number(line.quarantine ?? 0), rejected = Number(line.rejected ?? 0);
    if (![accepted, quarantine, rejected].every(n => Number.isFinite(n) && n >= 0) || Math.abs(accepted + quarantine + rejected - quantity) > 0.000001) throw new Error('Reçu doit être égal à accepté + quarantaine + refusé');
    return { partId: part.id, reference: part.reference, designation: part.designation, quantity, accepted, quarantine, rejected, unitPrice,
      description: String(line.description ?? part.description ?? "").trim().slice(0, 4000),
      lot: String(line.lot || "").trim().slice(0, 160), serialNumbers: String(line.serialNumbers || "").trim().slice(0, 4000),
      observations: String(line.observations || "").trim().slice(0, 2000) };
  });
  return { id: crypto.randomUUID(), supplierId: supplier.id, supplierName: supplier.name, deliveryReference, receiptDate,
    location: String(body.location || "").trim().slice(0, 300), notes: String(body.notes || "").trim().slice(0, 4000), attachments: cleanReceiptAttachments(body.attachments || []), lines, status: "Brouillon" };
}

function validateStockReceipt(receipt, user) {
  const lines = parseJsonField(receipt.lines, []);
  if (!lines.length) throw new Error("Réception vide");
  const quantities = new Map();
  for (const line of lines) {
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) throw new Error("Quantité invalide");
    const accepted = Number(line.accepted ?? line.quantity), quarantine = Number(line.quarantine || 0);
    if (![accepted, quarantine, Number(line.rejected || 0)].every(n => Number.isFinite(n) && n >= 0) || Math.abs(accepted + quarantine + Number(line.rejected || 0) - line.quantity) > 0.000001) throw new Error('Répartition invalide');
    const current = quantities.get(line.partId) || { accepted: 0, quarantine: 0 };
    quantities.set(line.partId, { accepted: current.accepted + accepted, quarantine: current.quarantine + quarantine });
  }
  const now = new Date().toISOString();
  // The lock and guard make validation atomic: a repeat cannot increment stock again.
  sqliteExec(`.bail on
    BEGIN IMMEDIATE;
    CREATE TEMP TABLE receipt_guard (ok INTEGER CHECK(ok=1));
    INSERT INTO receipt_guard VALUES ((SELECT COUNT(*) FROM stock_receipts WHERE id=${sqlValue(receipt.id)} AND status='Brouillon'));
    ${[...quantities].map(([id, quantity]) => `
      INSERT INTO receipt_guard VALUES ((SELECT COUNT(*) FROM spare_parts WHERE id=${sqlValue(id)} AND active=1));
      UPDATE spare_parts SET stockQty=stockQty+${quantity.accepted},quarantineQty=quarantineQty+${quantity.quarantine},updatedAt=${sqlValue(now)} WHERE id=${sqlValue(id)};
      INSERT INTO dossier_events (id,dossierType,dossierId,eventAt,userId,userEmail,action,detail,createdAt)
      VALUES (${[crypto.randomUUID(), "spare_part", id, now, user.id, user.email || "", "Réception fournisseur", `${receipt.deliveryReference} (${receipt.id}) : disponible +${quantity.accepted}, quarantaine +${quantity.quarantine}`, now].map(sqlValue).join(",")});`).join("\n")}
    UPDATE stock_receipts SET status='Validée',validatedBy=${sqlValue(user.id)},validatedAt=${sqlValue(now)} WHERE id=${sqlValue(receipt.id)};
    COMMIT;`);
}

function returnStockReceipt(receipt, body, user) {
  const lines = parseJsonField(receipt.lines, []), index = Number(body.lineIndex), quantity = Number(body.quantity);
  const bucket = String(body.bucket), reason = String(body.reason || '').trim();
  if (!Number.isInteger(index) || !lines[index] || !['accepted','quarantine'].includes(bucket) || !Number.isFinite(quantity) || quantity <= 0 || !reason) throw new Error('Ligne, quantité, origine et motif du retour obligatoires');
  const line = lines[index], limit = Number(line[bucket] ?? (bucket === 'accepted' ? line.quantity : 0));
  const column = bucket === 'accepted' ? 'stockQty' : 'quarantineQty';
  const now = new Date().toISOString(), id = crypto.randomUUID();
  sqliteExec(`.bail on
    BEGIN IMMEDIATE;
    CREATE TEMP TABLE return_guard (ok INTEGER CHECK(ok=1));
    INSERT INTO return_guard VALUES ((SELECT COUNT(*) FROM stock_receipts WHERE id=${sqlValue(receipt.id)} AND status='Validée'));
    INSERT INTO return_guard VALUES (${quantity} <= ${limit} - (SELECT COALESCE(SUM(quantity),0) FROM stock_receipt_returns WHERE receiptId=${sqlValue(receipt.id)} AND lineIndex=${index} AND bucket=${sqlValue(bucket)}));
    INSERT INTO return_guard VALUES ((SELECT COUNT(*) FROM spare_parts WHERE id=${sqlValue(line.partId)} AND ${column}>=${quantity}));
    INSERT INTO stock_receipt_returns VALUES (${[id, receipt.id].map(sqlValue).join(',')},${index},${sqlValue(bucket)},${quantity},${[reason.slice(0,2000),user.id,now].map(sqlValue).join(',')});
    UPDATE spare_parts SET ${column}=${column}-${quantity},updatedAt=${sqlValue(now)} WHERE id=${sqlValue(line.partId)};
    INSERT INTO dossier_events(id,dossierType,dossierId,eventAt,userId,userEmail,action,detail,createdAt)
    VALUES (${[crypto.randomUUID(),'spare_part',line.partId,now,user.id,user.email || '', 'Retour fournisseur', `${receipt.deliveryReference} : -${quantity} (${bucket}), ${reason}`,now].map(sqlValue).join(',')});
    COMMIT;`);
}

function buildSupplier(body, existing = null) {
  const now = new Date().toISOString();
  const name = String(body.name ?? existing?.name ?? "").trim();
  if (!name) throw new Error("Nom fournisseur obligatoire");
  return {
    id: existing?.id || crypto.randomUUID(),
    supplierCode: existing?.supplierCode || nextSupplierCode(),
    name,
    contactName: String(body.contactName ?? existing?.contactName ?? "").trim(),
    phone: String(body.phone ?? existing?.phone ?? "").trim(),
    email: String(body.email ?? existing?.email ?? "").trim().toLowerCase(),
    address: String(body.address ?? existing?.address ?? "").trim(),
    category: String(body.category ?? existing?.category ?? "").trim(),
    active: body.active === undefined ? Boolean(existing ? existing.active : true) : ![false, "false"].includes(body.active),
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function ensureExpenseColumns() {
  const fields = new Set(sqliteAll('PRAGMA table_info(expenses);').map(row => row.name));
  for (const key of ['paymentMethod','dueDate','reference','clientId','siteId','attachments','history']) {
    if (!fields.has(key)) sqliteExec(`ALTER TABLE expenses ADD COLUMN ${key} TEXT NOT NULL DEFAULT '${['attachments','history'].includes(key) ? '[]' : ''}';`);
  }
  sqliteExec('CREATE INDEX IF NOT EXISTS idx_expenses_reference ON expenses(supplierId,reference);');
}

function buildExpense(body, existing = null, user = null) {
  const now = new Date().toISOString();
  const supplierId = String(body.supplierId ?? existing?.supplierId ?? "").trim();
  const supplier = supplierId ? sqliteGet(`SELECT * FROM suppliers WHERE id = ${sqlValue(supplierId)};`) : null;
  if (supplierId && !supplier) throw new Error('Fournisseur introuvable');
  const supplierName = String(supplier?.name || (body.supplierName ?? existing?.supplierName ?? "")).trim();
  if (!supplierName) throw new Error('Fournisseur ou beneficiaire obligatoire');
  const description = String(body.description || existing?.description || "").trim();
  if (!description) throw new Error("Description depense obligatoire");
  const subtotal = Number(body.subtotal ?? existing?.subtotal ?? 0);
  const taxRate = Number(body.taxRate ?? existing?.taxRate ?? DEFAULT_TAX_RATE);
  if (!Number.isFinite(subtotal) || subtotal <= 0 || !Number.isFinite(taxRate) || taxRate < 0 || taxRate > 1) throw new Error('Montant ou TVA invalide');
  const tax = Math.round(subtotal * taxRate);
  const total = subtotal + tax;
  const paidAmount = Number(body.paidAmount ?? existing?.paidAmount ?? 0);
  if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > total) throw new Error('Le montant regle doit etre compris entre zero et le total');
  const paymentMethod = String(body.paymentMethod ?? existing?.paymentMethod ?? '').trim();
  if (!['','Caisse','Virement bancaire','Cheque','Mobile money','Carte'].includes(paymentMethod)) throw new Error('Mode de reglement invalide');
  if (paidAmount > 0 && !paymentMethod) throw new Error('Mode de reglement obligatoire pour une depense reglee');
  const expenseDate = String(body.expenseDate ?? existing?.expenseDate ?? now.slice(0,10));
  const dueDate = String(body.dueDate ?? existing?.dueDate ?? '');
  for (const value of [expenseDate, ...(dueDate ? [dueDate] : [])]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value) throw new Error('Date invalide');
  }
  if (dueDate && dueDate < expenseDate) throw new Error('Echeance anterieure a la depense');
  const reference = String(body.reference ?? existing?.reference ?? '').trim().slice(0,160);
  const clientId = String(body.clientId ?? existing?.clientId ?? '');
  const siteId = String(body.siteId ?? existing?.siteId ?? '');
  if (clientId && !sqliteGet(`SELECT id FROM clients WHERE id=${sqlValue(clientId)};`)) throw new Error('Client introuvable');
  if (siteId && !sqliteGet(`SELECT id FROM client_sites WHERE id=${sqlValue(siteId)} AND clientId=${sqlValue(clientId)};`)) throw new Error('Le site doit appartenir au client choisi');
  if (reference && sqliteGet(`SELECT id FROM expenses WHERE id<>${sqlValue(existing?.id || '')} AND lower(trim(reference))=lower(${sqlValue(reference)}) AND ((${sqlValue(supplierId)}<>'' AND supplierId=${sqlValue(supplierId)}) OR lower(trim(supplierName))=lower(${sqlValue(supplierName)})) LIMIT 1;`)) throw new Error('Cette reference existe deja pour ce fournisseur. Ouvrez la depense existante.');
  const attachments = cleanReceiptAttachments(body.attachments ?? existing?.attachments ?? []);
  const history = [...(existing?.history || []), {at:now,by:user?.email || 'Import',action:existing ? 'Modification depense' : 'Creation depense',before:existing ? {total:existing.total,paidAmount:existing.paidAmount,reference:existing.reference,description:existing.description,paymentMethod:existing.paymentMethod} : null,after:{total,paidAmount,reference,description,paymentMethod}}];
  const balance = Math.max(0, total - paidAmount);
  const paymentStatus = balance <= 0 ? "Paye" : paidAmount > 0 ? "Partiel" : "Non paye";
  return {
    id: existing?.id || crypto.randomUUID(),
    expenseNumber: existing?.expenseNumber || nextExpenseNumber(),
    supplierId,
    supplierName,
    expenseDate, dueDate, reference, paymentMethod, clientId, siteId, attachments, history,
    category: String(body.category || existing?.category || "").trim(),
    description,
    status: String(body.status || existing?.status || "Brouillon").trim(),
    paymentStatus,
    taxRate,
    subtotal,
    tax,
    total,
    paidAmount,
    balance,
    notes: String(body.notes ?? existing?.notes ?? "").trim(),
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function normalizeInvoiceStatus(status) {
  const legacy = {
    Envoyee: "Deposee chez le client",
    "Partiellement payee": "Paiement partiel",
    Payee: "Payee",
    Annulee: "Annulee",
    "En attente validation DG": "En attente validation",
    "Soumise validation": "En attente validation",
    "Soumis validation": "En attente validation",
    "Soumise pour validation": "En attente validation",
    "Soumis pour validation": "En attente validation",
    "Correction demandée": "Correction demandee",
    Validée: "Validee",
    "PDF généré": "PDF genere",
    "Déposée chez le client": "Deposee chez le client",
    "Déchargée / Réceptionnée": "Dechargee / Receptionnee",
    "En attente paiement": "En attente de paiement"
  };
  const cleaned = legacy[String(status || "").trim()] || String(status || "").trim();
  return invoiceStatuses.includes(cleaned) ? cleaned : "Brouillon";
}

function allowedInvoiceStatusForRole(requestedStatus, existing, user, total = existing?.total) {
  const status = normalizeInvoiceStatus(requestedStatus || existing?.status || "Brouillon");
  if (canManageDirectionScope(user)) return status;
  const delegatedFrom = ["Brouillon", "En attente validation", "Correction demandee"];
  if (canValidateInvoicesAsOffice(user) && ["Validee", "Correction demandee"].includes(status) && (!existing || delegatedFrom.includes(existing.status))) {
    if (status === "Correction demandee" && !existing) throw new Error("Une nouvelle facture commence en brouillon.");
    if (status === "Correction demandee" || withinDelegatedLimit(total)) return status;
    throw new Error("Facture au-dessus de 1 000 000 FCFA TTC : validation par la Direction. Soumettez-la.");
  }
  if (!existing) {
    if (["Brouillon", "En attente validation"].includes(status)) return status;
    throw new Error("La comptabilite peut creer un brouillon ou soumettre la facture, mais la validation reste reservee a la Direction");
  }
  if (status === existing.status) return status;
  if (["Brouillon", "Correction demandee"].includes(existing.status) && ["Brouillon", "En attente validation"].includes(status)) return status;
  const followUpStatuses = ["PDF genere", "Deposee chez le client", "Dechargee / Receptionnee", "En attente de paiement", "Paiement partiel", "Payee", "En retard", "Litige"];
  if (["Validee", ...followUpStatuses].includes(existing.status) && followUpStatuses.includes(status)) return status;
  throw new Error("Validation, correction ou annulation de facture reservee a la Direction");
}

function normalizePurchaseOrderStatus(status) {
  const legacy = {
    "Reçu": "Recu",
    "Vérifié": "Verifie",
    "Partiellement facturé": "Partiellement facture",
    "Facturé": "Facture",
    "Annulé": "Annule"
  };
  const cleaned = legacy[String(status || "").trim()] || String(status || "").trim();
  return purchaseOrderStatuses.includes(cleaned) ? cleaned : "Recu";
}

function invoiceStatusFrom(status, balance, dueDate, paidAmount = 0, depositDate = "") {
  if (["Annulee", "Litige", "Brouillon"].includes(status)) return status;
  if (balance <= 0) return "Payee";
  if (paidAmount > 0) return "Paiement partiel";
  if (depositDate && dueDate && dueDate < new Date().toISOString().slice(0, 10)) return "En retard";
  if (status === "Payee" && balance > 0) return "Paiement partiel";
  return status;
}

function financialDiscountSummary(document) {
  const lines = document.lines || [];
  const lineDiscount = lines.reduce((sum,line)=>sum+Number(line.discount || 0),0);
  const global = Number(document.globalDiscount?.amount || 0);
  if (!lineDiscount && !global) return [];
  const rows = [['Avant remises HT',lines.reduce((sum,line)=>sum+Number(line.total)+Number(line.discount || 0),0)]];
  if (lineDiscount) rows.push(['Remises lignes',-lineDiscount]);
  if (global) rows.push(['Remise globale',-global]);
  return rows;
}

function financialDocumentFrozen(existing) {
  return Boolean(existing && !['Brouillon','Correction demandee','En attente validation','En attente validation DG'].includes(existing.status));
}

function financialDiscountAmount(base, mode, value, roundToFranc = true) {
  if (!['amount','percent'].includes(mode) || !Number.isFinite(value) || value < 0 || !Number.isFinite(base) || base < 0) throw new Error('Remise invalide');
  if (value > (mode === 'percent' ? 100 : base)) throw new Error('La remise dépasse le montant HT ou 100 %.');
  const scale = roundToFranc ? 1 : 100;
  return Math.round((mode === 'percent' ? base * value / 100 : value) * scale) / scale;
}

function financialGlobalDiscount(body, existing, lines, roundToFranc = true) {
  const previous = body.globalDiscount ?? existing?.globalDiscount ?? {};
  const mode = String(body.globalDiscountMode ?? previous.mode ?? 'amount');
  const value = Number(body.globalDiscountValue ?? previous.value ?? 0);
  const base = lines.reduce((sum,line) => sum + line.total,0);
  const calculated = financialDiscountAmount(base,mode,value,roundToFranc);
  const amount = !roundToFranc && mode === (existing?.globalDiscount?.mode || 'amount') && value === Number(existing?.globalDiscount?.value || 0)
    ? Number(existing?.globalDiscount?.amount || 0) : calculated;
  const combined = lines.some(line => line.discount > 0 || (line.standardPrice > line.unitPrice && line.pricingSource));
  const confirmed = body.confirmDiscountStack === undefined ? previous.confirmed === true : body.confirmDiscountStack === 'on' || body.confirmDiscountStack === true;
  if (amount > 0 && combined && !confirmed) throw new Error('Confirmez le cumul de la remise globale avec les remises ou tarifs réduits des lignes.');
  return {mode,value,amount,confirmed};
}

function assertFinancialPricesEditable(existing, lines, discount, taxRate) {
  if (!existing || ['Brouillon','Correction demandee','En attente validation','En attente validation DG'].includes(existing.status)) return;
  const snapshot = values => JSON.stringify(values.map(line => [line.description,line.unit,Number(line.quantity),Number(line.unitPrice),Number(line.discount || 0)]));
  if (snapshot(lines) !== snapshot(existing.lines || []) || discount.amount !== Number(existing.globalDiscount?.amount || 0) || Number(taxRate ?? existing.taxRate) !== Number(existing.taxRate)) {
    throw new Error('Les prix et remises de ce document validé sont figés. Utilisez le circuit de correction ou un nouveau document.');
  }
}

function cleanDescriptionRuns(line) {
  const description = String(line.description || "").trim();
  if (description.length > 5000) throw new Error("Désignation trop longue : 5 000 caractères maximum par ligne.");
  const runs = Array.isArray(line.descriptionRuns) ? line.descriptionRuns.slice(0, 1000).map(run => ({ text: String(run?.text || ""), bold: run?.bold === true, color: ["#20242B", "#59636E", "#C8102E"].includes(String(run?.color || "").toUpperCase()) ? String(run.color).toUpperCase() : "#20242B" })) : [];
  return { description, descriptionRuns: runs.map(run => run.text).join("") === description ? runs : [] };
}

function cleanQuoteLines(lines, existingLines = [], roundToFranc = true) {
  const list = Array.isArray(lines) ? lines.slice(0, 250) : [];
  return list.map((line) => {
    const quantity = Number(line.quantity || 0);
    const unitPrice = Number(line.unitPrice || 0);
    if (![quantity,unitPrice].every(value => Number.isFinite(value) && value >= 0)) throw new Error('Quantité ou prix invalide');
    const discountMode = String(line.discountMode || 'amount');
    const discountValue = Number(line.discountValue ?? line.discount ?? 0);
    let discount = financialDiscountAmount(roundToFranc ? Math.round(quantity * unitPrice) : quantity * unitPrice, discountMode, discountValue, roundToFranc);
    const existingLine = existingLines.find((item) => item.catalogItemId && item.catalogItemId === line.catalogItemId)
      || existingLines.find((item) => item.description && item.description === line.description);
    const catalogItem = line.catalogItemId ? sqliteGet(`SELECT * FROM catalog_items WHERE id = ${sqlValue(line.catalogItemId)};`) : null;
    const cost = line.cost === undefined || line.cost === null ? Number(existingLine?.cost ?? catalogItem?.cost ?? 0) : Number(line.cost || 0);
    const preserved = !roundToFranc && existingLines.find(item => item.description === line.description && Number(item.quantity) === quantity && Number(item.unitPrice) === unitPrice && (item.discountMode || 'amount') === discountMode && Number(item.discountValue ?? item.discount ?? 0) === discountValue);
    if (preserved) discount = Number(preserved.discount || 0);
    const total = preserved ? Number(preserved.total) : Math.max(0, (roundToFranc ? Math.round(quantity * unitPrice) : quantity * unitPrice) - discount);
    return {
      variant: String(line.variant || '').trim().slice(0, 100),
      catalogItemId: String(line.catalogItemId || ""),
      catalogReference: String(line.catalogReference || existingLine?.catalogReference || catalogItem?.reference || "").trim().slice(0, 80),
      pricingSource: String(line.pricingSource || existingLine?.pricingSource || "").trim().slice(0, 80),
      standardPrice: Number(line.standardPrice ?? existingLine?.standardPrice ?? catalogItem?.price ?? unitPrice),
      clientPrice: line.clientPrice === "" || line.clientPrice === null || line.clientPrice === undefined ? null : Number(line.clientPrice),
      contractRef: String(line.contractRef || existingLine?.contractRef || "").trim().slice(0, 160),
      validFrom: String(line.validFrom || existingLine?.validFrom || "").slice(0, 10),
      validUntil: String(line.validUntil || existingLine?.validUntil || "").slice(0, 10),
      paymentTerms: String(line.paymentTerms || existingLine?.paymentTerms || "").trim().slice(0, 500),
      ...cleanDescriptionRuns(line),
      unit: String(line.unit || "unite").trim().slice(0, 40),
      quantity,
      unitPrice,
      discount,
      discountMode,
      discountValue,
      cost,
      total
    };
  }).filter((line) => line.description && line.quantity > 0);
}

function nextReportNumber() {
  const year = new Date().getFullYear();
  const row = sqliteGet(`SELECT COUNT(*) AS count FROM reports WHERE reportNumber LIKE ${sqlValue(`RAP-${year}-%`)};`);
  return `RAP-${year}-${String((row?.count || 0) + 1).padStart(4, "0")}`;
}

function cleanTime(value) {
  const text = String(value || "").trim();
  return /^\d{2}:\d{2}$/.test(text) ? text : "";
}

function cleanInterventionStatus(value) {
  const allowed = ["terminee", "partielle", "impossible", "client_absent", "acces_refuse"];
  return allowed.includes(value) ? value : "terminee";
}

function cleanCoordinate(value, min, max) {
  const text = String(value || "").trim().replace(",", ".");
  if (!text) return "";
  const number = Number(text);
  return Number.isFinite(number) && number >= min && number <= max ? String(number) : "";
}

function nextQuoteNumber() {
  const setting = getSetting("quoteNumberSequence", { prefix: "S-", lastNumber: 229, padding: 5 });
  const prefix = String(setting?.prefix || "S-");
  const padding = Math.max(1, Number(setting?.padding || 5));
  const configuredLast = Number(setting?.lastNumber || 229);
  const rows = sqliteAll(`SELECT quoteNumber FROM quotes WHERE quoteNumber LIKE ${sqlValue(`${prefix}%`)};`);
  const lastUsed = rows.reduce((max, row) => {
    const text = String(row.quoteNumber || "").trim().toUpperCase();
    const match = text.match(/^S-(\d+)$/);
    return match ? Math.max(max, Number(match[1]) || 0) : max;
  }, Number.isFinite(configuredLast) ? configuredLast : 229);
  return `${prefix}${String(lastUsed + 1).padStart(padding, "0")}`;
}

function nextClientCode() {
  const year = new Date().getFullYear();
  const prefix = `CLI-${year}-`;
  const row = sqliteGet(`SELECT MAX(CAST(substr(clientCode, ${prefix.length + 1}) AS INTEGER)) AS lastNumber FROM clients WHERE clientCode LIKE ${sqlValue(`${prefix}%`)};`);
  return `${prefix}${String(Number(row?.lastNumber || 0) + 1).padStart(3, "0")}`;
}

function nextSiteCode() {
  const year = new Date().getFullYear();
  const row = sqliteGet(`SELECT COUNT(*) AS count FROM client_sites WHERE siteCode LIKE ${sqlValue(`SITE-${year}-%`)};`);
  return `SITE-${year}-${String((row?.count || 0) + 1).padStart(3, "0")}`;
}

function nextWorkshopNumber() {
  const year = new Date().getFullYear();
  const prefix = `AT-${year}-`;
  const rows = sqliteAll(`
    SELECT workOrderNumber AS value FROM workshop_items WHERE workOrderNumber LIKE ${sqlValue(`${prefix}%`)}
    UNION ALL
    SELECT orderNumber AS value FROM workshop_orders WHERE orderNumber LIKE ${sqlValue(`${prefix}%`)};
  `);
  const lastNumber = rows.reduce((max, row) => Math.max(max, Number(String(row.value || "").slice(prefix.length)) || 0), 0);
  return `${prefix}${String((Number.isFinite(lastNumber) ? lastNumber : 0) + 1).padStart(3, "0")}`;
}

function nextWorkshopPickupNumber() {
  const year = new Date().getFullYear();
  const prefix = `DECH-${year}-`;
  const row = sqliteGet(`SELECT COUNT(*) AS count FROM workshop_pickups WHERE pickupNumber LIKE ${sqlValue(`${prefix}%`)};`);
  return `${prefix}${String((row?.count || 0) + 1).padStart(4, "0")}`;
}

function nextInvoiceNumber() {
  const year = new Date().getFullYear();
  const yy = String(year).slice(-2);
  const setting = getSetting("invoiceNumberSequence", { prefix: "{YY}FA", lastNumber: 58, padding: 5, seedYear: 2026 });
  const configuredPrefix = String(setting?.prefix || `${yy}FA`).replace("{YY}", yy);
  const prefix = configuredPrefix || `${yy}FA`;
  const padding = Math.max(1, Number(setting?.padding || 5));
  const seedYear = Number(setting?.seedYear || year);
  const configuredLast = seedYear === year ? Number(setting?.lastNumber || 58) : 0;
  const rows = sqliteAll(`SELECT invoiceNumber FROM invoices WHERE invoiceNumber LIKE ${sqlValue(`${prefix}%`)};`);
  const pattern = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\d+)$`, "i");
  const lastUsed = rows.reduce((max, row) => {
    const match = String(row.invoiceNumber || "").trim().match(pattern);
    return match ? Math.max(max, Number(match[1]) || 0) : max;
  }, Number.isFinite(configuredLast) ? configuredLast : 58);
  return `${prefix}${String(lastUsed + 1).padStart(padding, "0")}`;
}

function nextPurchaseOrderNumber() {
  const year = new Date().getFullYear();
  const row = sqliteGet(`SELECT COUNT(*) AS count FROM purchase_orders WHERE poNumber LIKE ${sqlValue(`BC-${year}-%`)};`);
  return `BC-${year}-${String((row?.count || 0) + 1).padStart(4, "0")}`;
}

function nextSupplierCode() {
  const year = new Date().getFullYear();
  const row = sqliteGet(`SELECT COALESCE(MAX(CAST(substr(supplierCode, 10) AS INTEGER)),0) AS count FROM suppliers WHERE supplierCode LIKE ${sqlValue(`FOU-${year}-%`)};`);
  return `FOU-${year}-${String((row?.count || 0) + 1).padStart(3, "0")}`;
}

function nextExpenseNumber() {
  const year = new Date().getFullYear();
  const row = sqliteGet(`SELECT COALESCE(MAX(CAST(substr(expenseNumber,10) AS INTEGER)),0) AS count FROM expenses WHERE expenseNumber LIKE ${sqlValue(`DEP-${year}-%`)};`);
  return `DEP-${year}-${String((row?.count || 0) + 1).padStart(4, "0")}`;
}

function nextTaskNumber() {
  const year = new Date().getFullYear();
  const row = sqliteGet(`SELECT COUNT(*) AS count FROM workflow_tasks WHERE taskNumber LIKE ${sqlValue(`TASK-${year}-%`)};`);
  return `TASK-${year}-${String((row?.count || 0) + 1).padStart(4, "0")}`;
}

function upsertWorkflowTask(input) {
  const sourceType = input.sourceType || "";
  const sourceId = input.sourceId || "";
  const createdByRule = input.createdByRule || "";
  if (sourceType && sourceId && createdByRule) {
    const existing = sqliteGet(`
      SELECT * FROM workflow_tasks
      WHERE sourceType = ${sqlValue(sourceType)}
        AND sourceId = ${sqlValue(sourceId)}
        AND createdByRule = ${sqlValue(createdByRule)}
        AND status != 'cloturee';
    `);
    if (existing) return normalizeWorkflowTask(existing);
  }
  const now = new Date().toISOString();
  const task = {
    id: crypto.randomUUID(),
    taskNumber: nextTaskNumber(),
    sourceType,
    sourceId,
    title: String(input.title || "Action SCR").trim(),
    detail: String(input.detail || "").trim(),
    assignedRole: String(input.assignedRole || "").trim(),
    assignedUserId: String(input.assignedUserId || "").trim(),
    status: input.status || "ouverte",
    priority: input.priority || "moyenne",
    dueDate: input.dueDate || "",
    actionView: input.actionView || "actions",
    createdByRule,
    createdAt: now,
    updatedAt: now
  };
  insertWorkflowTask(task);
  return task;
}

function closeWorkflowTasksForSource(sourceType, sourceId, createdByRule = "") {
  const ruleClause = createdByRule ? ` AND createdByRule = ${sqlValue(createdByRule)}` : "";
  sqliteExec(`
    UPDATE workflow_tasks
    SET status = 'cloturee', updatedAt = ${sqlValue(new Date().toISOString())}
    WHERE sourceType = ${sqlValue(sourceType)}
      AND sourceId = ${sqlValue(sourceId)}
      ${ruleClause}
      AND status != 'cloturee';
  `);
}

function workflowTasksForUser(user) {
  const where = canManageDirectionScope(user)
    ? "1 = 1"
    : `(assignedRole = ${sqlValue(userBaseRole(user))} OR assignedRole = ${sqlValue(user.role)} OR assignedUserId = ${sqlValue(user.id)} OR assignedRole = '')`;
  return sqliteAll(`SELECT * FROM workflow_tasks WHERE ${where} ORDER BY status ASC, dueDate ASC, updatedAt DESC;`).map(normalizeWorkflowTask);
}

function reportNeedsCommercialAction(report) {
  const anomalyItems = report.anomalyItems || [];
  const equipmentItems = report.equipmentItems || [];
  return Boolean(String(report.anomalies || "").trim())
    || anomalyItems.some((item) => item.quoteRequired || item.status !== "cloturee" || item.description)
    || equipmentItems.some((item) => ["remplacement", "recharge", "devis", "correctif"].includes(item.action) || ["anomalie", "critique"].includes(item.status))
    || report.interventionStatus !== "terminee";
}

function runReportWorkflowRules(report) {
  if (!reportNeedsCommercialAction(report)) return;
  upsertWorkflowTask({
    sourceType: "report",
    sourceId: report.id,
    createdByRule: "report_anomaly_to_quote",
    title: "Analyser rapport terrain",
    detail: `${report.clientName} - ${report.reportNumber || reportTypes[report.reportType] || "Rapport"}. Anomalies ou action corrective a traiter.`,
    assignedRole: "sales",
    priority: "haute",
    dueDate: new Date().toISOString().slice(0, 10),
    actionView: "commercial"
  });
  createCorrectiveTasksFromReport(report);
}

function createCorrectiveTasksFromReport(report) {
  (report.anomalyItems || []).forEach((item, index) => {
    if (item.status === "cloturee" || (!item.description && !item.equipmentRef && !item.location)) return;
    const reference = item.equipmentRef || item.location || `Anomalie ${index + 1}`;
    upsertWorkflowTask({
      sourceType: "report",
      sourceId: report.id,
      createdByRule: `report_corrective_anomaly_${item.id || index}`,
      title: `Action corrective - ${reference}`,
      detail: [
        `${report.clientName} - ${report.siteAddress || "-"}`,
        `Rapport: ${report.reportNumber || report.id}`,
        item.description ? `Anomalie: ${item.description}` : "",
        item.recommendation ? `Recommandation: ${item.recommendation}` : "",
        item.quoteRequired ? "Devis correctif requis" : ""
      ].filter(Boolean).join(" | "),
      assignedRole: item.quoteRequired ? "sales" : "manager",
      priority: workflowPriorityFromSeverity(item.priority || item.severity),
      dueDate: item.dueDate || new Date().toISOString().slice(0, 10),
      actionView: item.quoteRequired ? "commercial" : "actions"
    });
  });
  (report.equipmentItems || []).forEach((item, index) => {
    const needsAction = ["remplacement", "recharge", "devis", "correctif"].includes(item.action) || ["anomalie", "critique"].includes(item.status);
    if (!needsAction) return;
    const reference = item.reference || item.assetCode || item.location || `Equipement ${index + 1}`;
    upsertWorkflowTask({
      sourceType: "report",
      sourceId: report.id,
      createdByRule: `report_corrective_equipment_${item.id || item.assetCode || index}`,
      title: `Suivi equipement - ${reference}`,
      detail: [
        `${report.clientName} - ${report.siteAddress || "-"}`,
        `Rapport: ${report.reportNumber || report.id}`,
        item.location ? `Emplacement: ${item.location}` : "",
        `Etat: ${equipmentStatusLabel(item.status)}`,
        `Action: ${equipmentActionLabel(item.action)}`,
        item.notes || ""
      ].filter(Boolean).join(" | "),
      assignedRole: item.action === "devis" ? "sales" : "manager",
      priority: item.status === "critique" || item.action === "remplacement" ? "haute" : "moyenne",
      dueDate: new Date().toISOString().slice(0, 10),
      actionView: item.action === "devis" ? "commercial" : "actions"
    });
  });
}

function workflowPriorityFromSeverity(value) {
  return ({ critique: "haute", haute: "haute", moyenne: "moyenne", faible: "basse" })[value] || "moyenne";
}

function runQuoteWorkflowRules(quote) {
  if (quote.status !== "Accepte") return;
  upsertWorkflowTask({
    sourceType: "quote",
    sourceId: quote.id,
    createdByRule: "quote_accepted_to_execution",
    title: "Creer bon d'execution",
    detail: `${quote.quoteNumber} accepte par ${quote.client}. Planifier l'intervention et lancer l'execution.`,
    assignedRole: "manager",
    priority: "haute",
    dueDate: nextBusinessDate(1),
    actionView: "planning"
  });
  const existingPlanning = sqliteGet(`SELECT id FROM planning_items WHERE sourceReportId = ${sqlValue(`quote:${quote.id}`)};`);
  if (existingPlanning) return;
  const now = new Date().toISOString();
  // Rattacher explicitement le client et le site du devis : sans identifiants,
  // l'écran planning devinait le client à partir d'une adresse de site partagée.
  const quoteClient = findClientByName(quote.client);
  const quoteSite = quoteClient ? findSiteForClient(quoteClient.id, quote.siteAddress) : null;
  insertPlanningItem({
    id: crypto.randomUUID(),
    type: "maintenance",
    title: `Bon d'execution - ${quote.subject || quote.quoteNumber}`,
    clientId: quoteClient?.id || "",
    siteId: quoteSite?.id || "",
    clientName: quote.client,
    siteAddress: quote.siteAddress || "",
    responsible: "A affecter",
    plannedDate: nextBusinessDate(2),
    recurrence: "none",
    priority: "haute",
    status: "planifie",
    notes: `Cree automatiquement depuis le devis accepte ${quote.quoteNumber}.`,
    sourceReportId: `quote:${quote.id}`,
    createdAt: now,
    updatedAt: now
  });
}

function closePlanningFromValidatedReport(report, user) {
  const sourcePlanningId = String(report.sourcePlanningId || "").trim();
  if (!sourcePlanningId) return;
  const planning = sqliteGet(`SELECT * FROM planning_items WHERE id = ${sqlValue(sourcePlanningId)};`);
  if (!planning) return;
  const normalized = normalizePlanningItem(planning);
  const now = new Date().toISOString();
  const nextStatus = normalized.status === "annule" ? normalized.status : "realise";
  insertPlanningItem({
    ...normalized,
    status: nextStatus,
    sourceReportId: report.id,
    notes: appendPlanningReportNote(normalized.notes, report),
    updatedAt: now
  });
  addDossierEvent("planning", normalized.id, user, "Intervention realisee", `${normalized.title} liee au rapport ${report.reportNumber || report.id}`);
  addDossierEvent("report", report.id, user, "Planning cloture", `${normalized.title} -> ${planningStatusLabel(nextStatus)}`);
  closeWorkflowTasksForSource("planning", normalized.id, "planning_intervention_due");
}

function appendPlanningReportNote(notes, report) {
  const marker = `Rapport valide: ${report.reportNumber || report.id}`;
  const current = String(notes || "").trim();
  if (current.includes(marker)) return current;
  return [current, marker].filter(Boolean).join("\n");
}

function planningStatusLabel(value) {
  return ({ planifie: "Planifie", en_cours: "En cours", realise: "Realise", reporte: "Reporte", annule: "Annule" })[value] || value || "-";
}

function runWorkshopWorkflowRules(item) {
  const actionableStatus = ["controle_qualite", "pret_livraison", "restitue", "hors_service"].includes(item.status);
  if (!actionableStatus || (!item.quoteRequired && !item.invoiceRequired)) return;
  upsertWorkflowTask({
    sourceType: "workshop",
    sourceId: item.id,
    createdByRule: "workshop_validated_to_commercial",
    title: item.quoteRequired ? "Atelier: preparer devis" : "Atelier: preparer facture",
    detail: `${item.workOrderNumber} - ${item.clientName}. ${item.equipmentType} ${item.equipmentId || ""} pret pour traitement administratif.`,
    assignedRole: "sales",
    priority: item.quoteRequired ? "haute" : "moyenne",
    dueDate: new Date().toISOString().slice(0, 10),
    actionView: "workshop"
  });
}

function runInvoiceWorkflowRules(invoice) {
  if (invoice.status === "Payee" && invoice.quoteId) {
    try { closePlanningForPaidQuotes([invoice.quoteId]); } catch (error) { console.error("planning_close_failed", error.message); }
  }
  if (invoice.status === "En retard") {
    upsertWorkflowTask({
      sourceType: "invoice",
      sourceId: invoice.id,
      createdByRule: "invoice_overdue_collection",
      title: "Relancer facture en retard",
      detail: `${invoice.invoiceNumber} - ${invoice.client}. Solde restant: ${money(invoice.balance)}. Echeance: ${invoice.dueDate || "-"}.`,
      assignedRole: "accountant",
      priority: "haute",
      dueDate: new Date().toISOString().slice(0, 10),
      actionView: "accounting"
    });
  }
  if (invoice.balance > 0 && ["Deposee chez le client", "Dechargee / Receptionnee", "En attente de paiement"].includes(invoice.status)) {
    upsertWorkflowTask({
      sourceType: "invoice",
      sourceId: invoice.id,
      createdByRule: "invoice_payment_followup",
      title: "Suivre paiement facture",
      detail: `${invoice.invoiceNumber} - ${invoice.client}. Solde: ${money(invoice.balance)}.`,
      assignedRole: "accountant",
      priority: "moyenne",
      dueDate: invoice.dueDate || nextBusinessDate(7),
      actionView: "accounting"
    });
  }
}

function refreshOverdueInvoices() {
  const today = new Date().toISOString().slice(0, 10);
  sqliteAll(`
    SELECT * FROM invoices
    WHERE balance > 0
      AND dueDate != ''
      AND dueDate < ${sqlValue(today)}
      AND depositDate != ''
      AND status NOT IN ('Brouillon', 'Payee', 'En retard', 'Litige', 'Annulee');
  `).map(normalizeInvoice).forEach((invoice) => {
    const now = new Date().toISOString();
    const updated = {
      ...invoice,
      status: "En retard",
      history: [...(invoice.history || []), { at: now, by: "system", oldStatus: invoice.status, newStatus: "En retard", action: "Retard detecte automatiquement" }].slice(-80),
      updatedAt: now
    };
    insertInvoice(updated);
    addDossierEvent("invoice", updated.id, { id: "system", email: "system@scr.local" }, "Facture en retard", `${updated.invoiceNumber} depassee depuis le ${updated.dueDate}`);
    runInvoiceWorkflowRules(updated);
  });
}

function nextBusinessDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + Number(days || 0));
  return date.toISOString().slice(0, 10);
}

function updateOpportunityFromInvoice(invoice) {
  if (!invoice.opportunityId) return;
  const existing = sqliteGet(`SELECT * FROM opportunities WHERE id = ${sqlValue(invoice.opportunityId)};`);
  if (!existing) return;
  insertOpportunity({
    ...existing,
    // The opportunity estimate is independent of invoiced revenue.
    amount: existing.amount,
    invoiceStatus: invoice.status === "Brouillon" ? "A facturer" : "Envoyee",
    payment: invoice.balance <= 0 ? "Paye" : invoice.paidAmount > 0 ? "Partiel" : "En attente",
    updatedAt: new Date().toISOString()
  });
}

function hideQuoteCosts(quote) {
  const { internalCost, marginAmount, marginRate, ...safe } = quote;
  return {
    ...safe,
    lines: (quote.lines || []).map(({ cost, ...line }) => line)
  };
}

function buildOpportunityNotes(report) {
  const missionDetails = Object.entries(report.typeDetails || {})
    .filter(([, value]) => value)
    .map(([key, value]) => `- ${humanizeKey(key)}: ${value}`);
  const anomalyActions = (report.anomalyItems || [])
    .filter((item) => item.quoteRequired || item.status !== "cloturee")
    .map((item) => `- ${item.equipmentRef || item.location || "Anomalie"}: ${severityLabel(item.severity)} / ${item.recommendation || item.description}${item.quoteRequired ? " (devis requis)" : ""}`);
  const equipmentActions = (report.equipmentItems || [])
    .filter((item) => ["remplacement", "recharge", "devis", "correctif"].includes(item.action) || ["anomalie", "critique"].includes(item.status))
    .map((item) => `- ${item.reference || item.category || "Equipement"} (${item.location || "emplacement non precise"}): ${equipmentStatusLabel(item.status)} / ${equipmentActionLabel(item.action)}${item.notes ? ` - ${item.notes}` : ""}`);
  return [
    `Source rapport ${report.reportNumber || report.id} - ${reportTypes[report.reportType] || reportTypes.audit} du ${report.visitDate}.`,
    `Statut intervention: ${interventionStatusLabel(report.interventionStatus)}. Duree sur site: ${interventionDurationLabel(report.arrivalTime, report.departureTime)}. GPS: ${gpsLabel(report)}.`,
    missionDetails.length ? `Informations mission:\n${missionDetails.join("\n")}` : "",
    report.summary ? `Resume terrain: ${report.summary}` : "",
    report.anomalies ? `Synthese anomalies: ${report.anomalies}` : "",
    report.recommendations ? `Recommandations: ${report.recommendations}` : "",
    anomalyActions.length ? `Actions correctives issues des anomalies:\n${anomalyActions.join("\n")}` : "",
    equipmentActions.length ? `Equipements a chiffrer:\n${equipmentActions.join("\n")}` : ""
  ].filter(Boolean).join("\n\n");
}

function buildWorkshopOpportunityNotes(item) {
  const structuredParts = (item.partsUsedItems || [])
    .map((part) => `- ${part.reference} - ${part.designation}: ${part.quantity}`)
    .join("\n");
  return [
    `Source atelier ${item.workOrderNumber} - ${item.equipmentType} ${item.equipmentId || ""}.`,
    `Client: ${item.clientName}. Site: ${item.siteAddress || "-"}. Statut atelier: ${workshopStatusLabel(item.status)}.`,
    item.reason ? `Motif reception: ${item.reason}` : "",
    item.diagnostic ? `Diagnostic: ${item.diagnostic}` : "",
    item.operations ? `Travaux realises: ${item.operations}` : "",
    item.partsUsed ? `Pieces utilisees/remplacees: ${item.partsUsed}` : "",
    structuredParts ? `Pieces detachees structurees:\n${structuredParts}` : "",
    item.testsDone ? `Essais realises: ${item.testsDone}` : "",
    item.finalControl ? `Controle final: ${item.finalControl}` : "",
    item.quoteRequired ? "Action commerciale: devis a preparer." : "",
    item.invoiceRequired ? "Action administrative: facture a preparer." : ""
  ].filter(Boolean).join("\n\n");
}

function workshopStatusLabel(value) {
  return ({
    reception: "Reception",
    diagnostic: "Diagnostic",
    attente_pieces: "Attente pieces",
    recharge: "Recharge",
    reparation: "Reparation",
    essai: "Essai",
    controle_qualite: "Controle qualite",
    pret_livraison: "Pret pour livraison",
    restitue: "Restitue au client",
    hors_service: "Mise hors service"
  })[value] || value || "-";
}

function humanizeKey(key) {
  return String(key || "")
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .trim()
    .replace(/^./, (letter) => letter.toUpperCase());
}

function badgeDisplayDate(value) {
  if (!value) return "-";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

function badgeQrImageUrl(qrUrl, size = 220) {
  const result = spawnSync(PYTHON_BIN, [path.join(ROOT, 'scripts', 'generate_badge_qr.py')], {
    input: JSON.stringify({ url: qrUrl, size }), encoding: 'utf8', timeout: 10000, maxBuffer: 1024 * 1024
  });
  if (result.status !== 0 || !result.stdout?.includes('<svg')) throw new Error('Generation du QR du badge impossible. Veuillez reessayer.');
  return `data:image/svg+xml;base64,${Buffer.from(result.stdout).toString('base64')}`;
}

function badgeStatusClass(status) {
  if (status === "actif") return "ok";
  if (["expire", "perdu", "desactive"].includes(status)) return "bad";
  return "warn";
}

function badgePhotoMarkup(photo, label) {
  if (photo) return `<img src="${htmlEscape(photo)}" alt="${htmlEscape(label)}">`;
  const initials = String(label || "SCR").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return `<div class="badge-photo-placeholder">${htmlEscape(initials || "SCR")}</div>`;
}

function badgeIconSvg(name) {
  const icons = {
    extinguisher: `<svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 8h6M12 8V5m-2 0h4m1 3 4-2m-6 5h3v9H8v-9h3m-1 3h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    ria: `<svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14M11 5v14M15 5v14M19 8v8m-1-4h3M5 18h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="19" cy="12" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/></svg>`,
    flame: `<svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c-4 0-7-3-7-7 0-3 2-5 4-8 .5 3 2 4 3 5 1-3 3-5 2-10 4 3 6 7 6 12 0 5-3 8-8 8Z" fill="currentColor"/><path d="M12 20c-1.8 0-3.2-1.4-3.2-3.2 0-1.3.8-2.4 2-3.8.2 1.5 1 2.1 1.8 2.8.7-1.4 1.2-2.4.9-4.1 1.8 1.7 2.7 3.2 2.7 5 0 1.9-1.5 3.3-4.2 3.3Z" fill="rgba(255,255,255,.35)"/></svg>`,
    group: `<svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3" fill="currentColor"/><circle cx="5.8" cy="10" r="2.3" fill="currentColor"/><circle cx="18.2" cy="10" r="2.3" fill="currentColor"/><path d="M6 20v-2c0-2.2 2.2-4 6-4s6 1.8 6 4v2H6Zm-5 0v-1.5c0-1.7 1.7-3.1 4.2-3.4M23 20v-1.5c0-1.7-1.7-3.1-4.2-3.4" fill="currentColor"/></svg>`,
    shield: `<svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.4 2.8 8.2 7 10 4.2-1.8 7-5.6 7-10V6l-7-3Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="m8.3 12.2 2.4 2.4 5-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    phone: `<svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.5 10 7.7l-1.7 2c1 2.1 2.8 3.9 5 5l2-1.7 3.2 2.5c.4.3.5.8.3 1.2l-1.1 2.6c-.2.5-.7.8-1.2.7C9.3 18.8 5.2 14.7 4 7.5c-.1-.5.2-1 .7-1.2l2.6-1.1c.4-.2.9-.1 1.2.3Z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    warning: `<svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2.8 20h18.4L12 3Z" fill="currentColor"/><path d="M12 8v6m0 3h.01" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  };
  return icons[name] || "";
}

function renderPublicBadgeHtml(row) {
  const badge = publicBadgeProfile(row);
  if (!badge) {
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Badge introuvable - SCR</title></head><body><main style="font-family:Arial,sans-serif;max-width:680px;margin:60px auto;padding:24px;"><h1>Badge introuvable</h1><p>Ce badge n'existe pas ou n'est plus disponible.</p></main></body></html>`;
  }
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${htmlEscape(badge.matricule)} - Vérification badge SCR</title>
  <style>
    :root { --red:#B71C1C; --dark:#111827; --muted:#667085; --line:#e5e7eb; --bg:#f8f9fa; --ok:#15803d; --warn:#b45309; --bad:#b91c1c; }
    * { box-sizing:border-box; }
    body { margin:0; font-family: Inter, Arial, sans-serif; background:var(--bg); color:var(--dark); }
    .verify-wrap { min-height:100vh; display:grid; place-items:center; padding:24px; }
    .verify-card { width:min(100%, 560px); background:#fff; border:1px solid var(--line); border-radius:18px; box-shadow:0 22px 70px rgba(17,24,39,.12); overflow:hidden; }
    .verify-head { padding:24px; border-bottom:4px solid var(--red); display:flex; gap:16px; align-items:center; }
    .verify-head img { width:132px; height:58px; object-fit:contain; }
    .verify-head span { display:block; color:var(--muted); font-size:.9rem; margin-top:4px; }
    .verify-body { padding:24px; display:grid; gap:18px; }
    .identity { display:grid; grid-template-columns:120px 1fr; gap:18px; align-items:center; }
    .identity img, .badge-photo-placeholder { width:120px; height:140px; border-radius:14px; border:1px solid var(--line); object-fit:cover; background:#f3f4f6; display:grid; place-items:center; font-size:2rem; font-weight:900; color:var(--red); }
    h1 { margin:0; font-size:1.7rem; text-transform:uppercase; }
    dl { display:grid; gap:10px; margin:0; }
    dt { color:var(--muted); font-size:.78rem; text-transform:uppercase; font-weight:800; }
    dd { margin:2px 0 0; font-weight:800; }
    .status { display:inline-flex; width:max-content; border-radius:999px; padding:8px 12px; color:white; font-weight:900; background:var(--warn); }
    .status.ok { background:var(--ok); } .status.bad { background:var(--bad); }
    .notice { color:var(--muted); font-size:.92rem; border-top:1px solid var(--line); padding-top:16px; }
    @media (max-width:520px) { .identity { grid-template-columns:1fr; } .verify-head { display:block; } }
  </style>
</head>
<body>
  <main class="verify-wrap">
    <section class="verify-card">
      <header class="verify-head">
        <img src="/assets/1.scr-logo-officiel.webp" alt="SCR">
        <div><strong>Vérification badge professionnel</strong><span>Sécurité - Conformité - Réactivité</span></div>
      </header>
      <section class="verify-body">
        <div class="identity">
          ${badgePhotoMarkup(badge.employeePhoto, badge.employeeName)}
          <div><h1>${htmlEscape(badge.employeeName)}</h1><p class="status ${badgeStatusClass(badge.status)}">${htmlEscape(badge.statusLabel)}</p></div>
        </div>
        <dl>
          <div><dt>Matricule</dt><dd>${htmlEscape(badge.matricule)}</dd></div>
          <div><dt>Fonction</dt><dd>${htmlEscape(badge.functionTitle)}</dd></div>
          <div><dt>Employeur</dt><dd>${htmlEscape(badge.employer)}</dd></div>
          <div><dt>Client / site d'affectation</dt><dd>${htmlEscape([badge.clientName, badge.siteName].filter(Boolean).join(" - ") || "-")}</dd></div>
          <div><dt>Validité</dt><dd>Jusqu'au ${htmlEscape(badgeDisplayDate(badge.expiresDate))}</dd></div>
        </dl>
        <p class="notice">Cette page confirme uniquement l'identité professionnelle et la validité du badge. Les informations RH confidentielles ne sont pas affichées.</p>
      </section>
    </section>
  </main>
</body>
</html>`;
}

function renderPersonnelBadgePrintHtmlLegacy(badge, autoPrint = false) {
  const qrUrl = badge.qrUrl || `/badge/${encodeURIComponent(badge.matricule)}`;
  const qrImage = badgeQrImageUrl(qrUrl, 240);
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${htmlEscape(badge.matricule)} - Badge professionnel SCR</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    :root { --red:#B71C1C; --black:#111; --muted:#525866; --line:#d7dce2; }
    * { box-sizing:border-box; }
    body { margin:0; background:#f5f5f5; font-family: Inter, Arial, sans-serif; color:var(--black); }
    .print-toolbar { max-width:920px; margin:18px auto; display:flex; justify-content:space-between; gap:12px; align-items:center; }
    .print-toolbar button { border:0; border-radius:8px; padding:11px 16px; font-weight:900; background:var(--red); color:white; cursor:pointer; }
    .sheet { width:210mm; min-height:297mm; margin:0 auto 18px; background:white; padding:18mm; box-shadow:0 16px 60px rgba(0,0,0,.12); }
    .badge-pair { display:flex; gap:14mm; align-items:flex-start; justify-content:center; }
    .id-card { width:54mm; height:86mm; border:1px solid #9ca3af; border-radius:4mm; overflow:hidden; background:white; position:relative; box-shadow:0 4px 14px rgba(0,0,0,.12); }
    .card-logo { width:36mm; height:16mm; object-fit:contain; display:block; margin:2mm auto 1.5mm; }
    .band { text-align:center; font-weight:900; text-transform:uppercase; color:white; background:linear-gradient(90deg,#111,#2b2b2b); padding:2.2mm 2mm; font-size:3.2mm; line-height:1.05; }
    .band.red { background:var(--red); font-size:2.55mm; letter-spacing:.02em; }
    .front-main { display:grid; grid-template-columns:24mm 1fr; gap:4mm; padding:3.5mm; }
    .photo-frame { width:24mm; height:30mm; border:1px solid var(--red); border-radius:3mm; overflow:hidden; display:grid; place-items:center; background:#f3f4f6; }
    .photo-frame img, .photo-frame .badge-photo-placeholder { width:100%; height:100%; object-fit:cover; border:0; border-radius:0; }
    .name { font-size:5mm; line-height:1; font-weight:900; text-transform:uppercase; margin:1mm 0 3mm; }
    .label { color:var(--red); font-size:2.5mm; font-weight:900; text-transform:uppercase; margin-top:2mm; }
    .value { font-size:2.8mm; font-weight:850; text-transform:uppercase; line-height:1.2; }
    .mini-qr { width:15mm; height:15mm; border:1px solid var(--red); border-radius:1.8mm; padding:1mm; position:absolute; right:3.5mm; bottom:25mm; background:white; }
    .curve { position:absolute; left:0; right:0; bottom:14mm; height:17mm; background:linear-gradient(165deg, transparent 30%, #111 31%); border-top:1.5mm solid var(--red); }
    .icons-row { position:absolute; left:0; right:0; bottom:8.5mm; display:grid; grid-template-columns:repeat(4,1fr); color:white; text-align:center; font-size:1.55mm; font-weight:850; text-transform:uppercase; }
    .icon-dot { width:8mm; height:8mm; margin:0 auto 1mm; border-radius:50%; background:var(--red); display:grid; place-items:center; color:white; font-size:3.6mm; }
    .bottom-red { position:absolute; left:0; right:0; bottom:0; height:8mm; display:flex; align-items:center; justify-content:center; background:var(--red); color:white; font-size:2.45mm; font-weight:900; text-transform:uppercase; letter-spacing:.02em; }
    .back-text { padding:3mm 5mm; font-size:3mm; line-height:1.22; text-align:center; font-weight:650; }
    .mission { margin:1.5mm 4mm; border:1px solid var(--red); border-radius:2.5mm; padding:2.5mm; display:grid; grid-template-columns:11mm 1fr; gap:2mm; align-items:center; font-size:2.45mm; }
    .mission strong { color:var(--red); text-transform:uppercase; font-size:2.65mm; display:block; margin-bottom:1mm; }
    .mission ul { margin:0; padding-left:4mm; }
    .emergency { margin:2mm 5mm; display:flex; align-items:center; gap:3mm; justify-content:center; color:var(--red); font-size:4.1mm; font-weight:900; border-bottom:1px solid var(--red); padding-bottom:2mm; }
    .warning { padding:1mm 5mm; font-size:2.35mm; line-height:1.2; }
    .back-bottom { position:absolute; left:0; right:0; bottom:6.5mm; height:18mm; background:#171717; color:white; display:grid; grid-template-columns:1fr 15mm 1fr; gap:2mm; align-items:center; padding:2mm 4mm; font-size:2.35mm; }
    .back-bottom img { width:15mm; height:15mm; background:white; padding:1mm; border-radius:1.2mm; }
    .footer-red { position:absolute; left:0; right:0; bottom:0; height:6.5mm; background:var(--red); color:white; display:grid; place-items:center; text-align:center; font-size:2.2mm; font-weight:900; text-transform:uppercase; }
    .valid { font-size:2.65mm; font-weight:900; text-transform:uppercase; }
    @media print { body { background:white; } .print-toolbar { display:none; } .sheet { margin:0; box-shadow:none; padding:12mm; } }
  </style>
</head>
<body>
  <div class="print-toolbar"><strong>Badge professionnel SCR - aperçu avant impression</strong><button onclick="window.print()">Imprimer / enregistrer PDF</button></div>
  <main class="sheet">
    <section class="badge-pair">
      <article class="id-card">
        <img class="card-logo" src="/assets/1.scr-logo-officiel.webp" alt="SCR">
        <div class="band">Intervenant en sécurité incendie</div><div class="band red">En service sur le site de ${htmlEscape(badge.siteName || badge.clientName || "-")}</div>
        <div class="front-main"><div class="photo-frame">${badgePhotoMarkup(badge.employeePhoto, badge.employeeName)}</div><div><div class="name">${htmlEscape(badge.employeeName)}</div><div class="label">Fonction</div><div class="value">${htmlEscape(badge.functionTitle)}</div><div class="label">Matricule</div><div class="value">${htmlEscape(badge.matricule)}</div></div></div>
        <img class="mini-qr" src="${htmlEscape(qrImage)}" alt="QR"><div class="curve"></div>
        <div class="icons-row"><div><div class="icon-dot">□</div>Surveillance</div><div><div class="icon-dot">≋</div>RIA</div><div><div class="icon-dot">▲</div>Urgence</div><div><div class="icon-dot">☷</div>Rapport</div></div>
        <div class="bottom-red">Sécurité • Conformité • Réactivité</div>
      </article>
      <article class="id-card">
        <img class="card-logo" src="/assets/1.scr-logo-officiel.webp" alt="SCR">
        <div class="band red">Intervenant en sécurité incendie</div><div class="band">En service sur le site de ${htmlEscape(badge.siteName || badge.clientName || "-")}</div>
        <p class="back-text">Ce badge identifie un intervenant en sécurité incendie mandaté par <strong>SCR</strong> pour assurer la prévention, la surveillance et la protection incendie.</p>
        <div class="mission"><div style="font-size:9mm;color:var(--red);text-align:center;">✓</div><div><strong>Missions principales</strong><ul><li>Prévenir les risques d’incendie</li><li>Surveiller les installations</li><li>Intervenir en cas d’urgence</li><li>Appliquer les consignes</li></ul></div></div>
        <div class="emergency">☎ +228 96 62 08 08</div><p class="warning">Ce badge est strictement personnel. En cas de perte, veuillez contacter SCR Sécurité Incendie.</p>
        <div class="back-bottom"><div><div class="valid">Valable jusqu'au</div>${htmlEscape(badgeDisplayDate(badge.expiresDate))}</div><img src="${htmlEscape(qrImage)}" alt="QR"><div>Rue face TOTAL,<br>Gare du Nord<br>Agbalépédogan,<br>Lomé - TOGO</div></div>
        <div class="footer-red">Merci de respecter les règles de sécurité incendie</div>
      </article>
    </section>
  </main>
  ${autoPrint ? "<script>window.addEventListener('load',()=>setTimeout(()=>window.print(),300));</script>" : ""}
</body>
</html>`;
}

function badgeSiteLabel(badge) {
  return badge.siteName || badge.clientName || "-";
}

function badgeAssignmentLabel(badge) {
  const site = String(badgeSiteLabel(badge)).trim();
  const normalized = site.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/^(?:(?:intervenant|affectation|technicien)\s+)?multi[\s-]*sites?$/.test(normalized)) return "AFFECTATION MULTI-SITES";
  return site === "-" ? "AFFECTATION À CONFIRMER" : `SITE : ${site.toUpperCase()}`;
}

function renderPersonnelBadgePrintHtml(badge, autoPrint = false) {
  const qrUrl = badge.qrUrl || `/badge/${encodeURIComponent(badge.matricule)}`;
  const qrImage = badgeQrImageUrl(qrUrl, 220);
  const pdfUrl = `/api/personnel-badges/${encodeURIComponent(badge.id)}/pdf`;
  const site = badgeSiteLabel(badge);
  const assignment = badgeAssignmentLabel(badge);
  const assignmentDescription = assignment === "AFFECTATION MULTI-SITES"
    ? "Intervenant SCR affecté aux sites clients selon les missions confiées."
    : assignment === "AFFECTATION À CONFIRMER"
      ? "Badge d’identification d’un intervenant SCR. Affectation à confirmer."
      : `Badge d’identification d’un intervenant SCR affecté au site de ${site}.`;
  const functionTitle = badge.functionTitle || "Intervenant en sécurité incendie";
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${htmlEscape(badge.matricule)} - Badge professionnel SCR</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    :root { --red:#E30613; --black:#111111; --text:#111827; --muted:#4b5563; --line:#d1d5db; }
    * { box-sizing:border-box; }
    body { margin:0; background:#f3f4f6; font-family: Inter, Arial, sans-serif; color:var(--text); }
    .toolbar { max-width:190mm; margin:14px auto; display:flex; justify-content:space-between; align-items:center; gap:12px; }
    .toolbar a, .toolbar button { border:0; border-radius:8px; padding:10px 14px; font-weight:900; text-decoration:none; cursor:pointer; }
    .toolbar a { background:var(--red); color:#fff; }
    .toolbar button { background:#fff; border:1px solid var(--line); color:var(--text); }
    .preview { width:190mm; min-height:120mm; margin:0 auto 18px; background:#fff; padding:12mm; box-shadow:0 18px 55px rgba(17,24,39,.12); }
    .pair { display:flex; gap:14mm; align-items:flex-start; justify-content:center; }
    .id-card { width:54mm; height:86mm; border:0.28mm solid #202020; border-radius:3.4mm; overflow:hidden; background:white; position:relative; flex:0 0 auto; box-shadow:0 2mm 5mm rgba(17,24,39,.16); }
    .brand { position:absolute; left:3mm; right:3mm; top:5mm; height:15.7mm; display:flex; align-items:center; justify-content:center; }
    .brand-official { width:100%; height:100%; object-fit:contain; display:block; }
    .brand-shield { width:10.6mm; height:10.6mm; object-fit:contain; align-self:center; }
    .brand-wordmark { width:25.4mm; height:7.3mm; object-fit:contain; display:block; align-self:center; }
    .brand-title { position:absolute; left:0; right:0; bottom:.4mm; color:#111; font-size:1.7mm; line-height:1; font-weight:950; text-transform:uppercase; text-align:center; white-space:nowrap; }
    .brand-motto { position:absolute; top:18.6mm; left:3mm; right:3mm; text-align:center; font-size:1.52mm; font-weight:900; letter-spacing:.02em; text-transform:uppercase; }
    .band { position:absolute; left:0; right:0; height:5.2mm; display:flex; align-items:center; justify-content:center; text-align:center; padding:0 2.2mm; text-transform:uppercase; font-weight:950; line-height:1.04; color:#fff; background:#111; font-size:2.18mm; }
    .band.red { background:var(--red); }
    .front .band-black { top:21.3mm; }
    .front .band-red { top:26.5mm; font-size:2.05mm; }
    .photo { position:absolute; left:3.2mm; top:33.6mm; width:20mm; height:26.5mm; border:.35mm solid var(--red); border-radius:2.2mm; overflow:hidden; background:#f3f4f6; display:grid; place-items:center; }
    .photo img, .photo .badge-photo-placeholder { width:100%; height:100%; object-fit:cover; border:0; border-radius:0; font-size:6mm; color:var(--red); display:grid; place-items:center; font-weight:950; }
    .front-info { position:absolute; left:25.5mm; right:3mm; top:34.2mm; }
    .name { font-size:2.8mm; line-height:1.12; font-weight:800; text-transform:uppercase; margin:0 0 1mm; overflow-wrap:anywhere; }
    .name-line { height:.35mm; background:var(--red); width:100%; margin-bottom:1.25mm; }
    .label { color:var(--red); font-size:2.05mm; font-weight:950; text-transform:uppercase; margin-top:1.05mm; }
    .value { font-size:1.85mm; line-height:1.15; font-weight:700; text-transform:uppercase; overflow-wrap:anywhere; }
    .front-id { position:absolute; left:3.2mm; width:29mm; top:61.5mm; }
    .front-id .label { margin-top:0; font-size:1.95mm; }
    .front-id .value { font-size:2.25mm; line-height:1.05; white-space:nowrap; }
    .front-qr { position:absolute; right:3.1mm; top:53.5mm; width:12mm; height:12mm; padding:.4mm; background:white; }
    .front-qr-caption { position:absolute; right:3.1mm; top:65.5mm; width:12mm; text-align:center; font-size:1.18mm; color:#111; font-weight:700; }
    .curve { position:absolute; left:0; right:0; top:68mm; height:.5mm; background:var(--red); }
    .icons-band { position:absolute; left:0; right:0; bottom:7.5mm; height:10mm; background:#111; display:grid; grid-template-columns:repeat(4, 1fr); align-items:center; padding:.5mm 1mm; color:#fff; }
    .icon-item { text-align:center; font-size:1.38mm; line-height:1.08; font-weight:950; text-transform:uppercase; border-right:.25mm solid rgba(255,255,255,.5); min-height:11mm; display:flex; flex-direction:column; justify-content:center; align-items:center; gap:.55mm; }
    .icon-item:last-child { border-right:0; }
    .icon-dot { width:4.8mm; height:4.8mm; border-radius:50%; background:var(--red); color:#fff; display:grid; place-items:center; }
    .icon-svg { width:4.35mm; height:4.35mm; display:block; }
    .mission-icon .icon-svg { width:6.2mm; height:6.2mm; color:var(--red); margin:auto; }
    .phone-icon .icon-svg { width:3.7mm; height:3.7mm; color:var(--red); }
    .warning-icon .icon-svg { width:4.1mm; height:4.1mm; color:var(--red); }
    .footer-shield .icon-svg { width:3.15mm; height:3.15mm; color:#fff; }
    .front-footer { position:absolute; left:0; right:0; bottom:0; height:7.5mm; background:var(--red); color:#fff; display:flex; align-items:center; justify-content:center; gap:1.15mm; font-size:1.83mm; font-weight:950; text-transform:uppercase; white-space:nowrap; }
    .footer-shield { width:4.4mm; height:4.4mm; border:.4mm solid #fff; border-radius:0 0 1.8mm 1.8mm; display:grid; place-items:center; font-size:2.35mm; }
    .back .brand { left:3mm; right:3mm; top:5mm; }
    .back .brand-motto { top:18.6mm; left:4mm; right:4mm; font-size:1.32mm; }
    .back .band-red { top:21.8mm; font-size:2.05mm; }
    .back .band-black { top:27mm; font-size:1.9mm; }
    .back-copy { position:absolute; left:13mm; right:4mm; top:33.5mm; text-align:left; font-size:1.65mm; line-height:1.25; font-weight:500; }
    .mission { position:absolute; left:5mm; right:4mm; top:42mm; height:12.5mm; display:grid; grid-template-columns:6mm 1fr; gap:2mm; align-items:start; }
    .mission-icon { color:var(--red); font-size:5.3mm; line-height:1; text-align:center; }
    .mission strong { display:block; color:var(--red); text-transform:uppercase; font-size:1.65mm; margin-bottom:.8mm; }
    .mission ul { margin:0; padding:0; list-style:none; font-size:1.45mm; line-height:1.45; font-weight:500; }
    .emergency { position:absolute; left:5mm; right:4mm; top:56mm; height:6mm; display:grid; grid-template-columns:6mm 1fr; align-items:start; gap:2mm; }
    .phone-icon { width:6.4mm; height:6.4mm; border:.4mm solid var(--red); border-radius:50%; color:var(--red); display:grid; place-items:center; font-size:2.8mm; font-weight:950; }
    .phone-text { text-align:left; color:var(--red); font-size:2.25mm; line-height:1.2; font-weight:800; }
    .phone-text small { display:block; font-size:1.4mm; line-height:1.2; margin-bottom:.6mm; }
    .warning { position:absolute; left:5mm; right:4mm; top:63mm; display:grid; grid-template-columns:6mm 1fr; align-items:start; gap:2mm; height:5mm; }
    .warning-icon { display:flex; justify-content:center; }
    .warning-icon { color:var(--red); font-size:4mm; line-height:1; }
    .warning-text { font-size:1.34mm; line-height:1.15; font-weight:700; }
    .back-bottom { position:absolute; left:0; right:0; bottom:5.9mm; height:10.8mm; background:#111; color:#fff; display:grid; grid-template-columns:16mm 10mm 1fr; align-items:center; gap:2mm; padding:.4mm 3mm; }
    .back-bottom .valid { font-size:1.65mm; text-transform:uppercase; font-weight:850; }
    .back-bottom .date { font-size:2.2mm; font-weight:950; white-space:nowrap; }
    .back-qr { width:10mm; height:10mm; background:#fff; padding:.6mm; }
    .address { font-size:1.75mm; line-height:1.14; font-weight:850; }
    .bottom-red { position:absolute; left:0; right:0; bottom:0; height:5.9mm; background:var(--red); color:#fff; display:flex; align-items:center; justify-content:center; text-align:center; font-size:1.48mm; font-weight:950; text-transform:uppercase; white-space:nowrap; }
    .icon-item { min-height:0; gap:.4mm; }
    @media screen and (max-width:760px) { .toolbar { margin:12px; flex-wrap:wrap; } .toolbar div { display:flex; flex-wrap:wrap; gap:8px; } .preview { width:100%; padding:8mm 3mm; } .pair { flex-wrap:wrap; gap:8mm; } }
    @media print { body { background:#fff; } .toolbar { display:none; } .preview { box-shadow:none; width:auto; min-height:auto; margin:0; padding:0; } .pair { gap:8mm; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <strong>Aperçu badge PVC - 54 x 86 mm</strong>
    <div>
      <button onclick="window.print()">Imprimer l'aperçu</button>
      <a href="${htmlEscape(pdfUrl)}" target="_blank" rel="noopener">PDF impression PVC</a>
    </div>
  </div>
  <main class="preview">
    <section class="pair">
      <article class="id-card front">
        <div class="brand">
          <img class="brand-official" src="/assets/1.scr-logo-officiel.webp" alt="SCR Sécurité Incendie">
        </div>
        <div class="band band-black">INTERVENANT EN SÉCURITÉ INCENDIE</div>
        <div class="band red band-red">${htmlEscape(assignment)}</div>
        <div class="photo">${badgePhotoMarkup(badge.employeePhoto, badge.employeeName)}</div>
        <div class="front-info">
          <div class="name">${htmlEscape(badge.employeeName)}</div>
          <div class="name-line"></div>
          <div class="label">Fonction</div>
          <div class="value">${htmlEscape(functionTitle)}</div>
        </div>
        <div class="front-id"><div class="label">Matricule</div><div class="value">${htmlEscape(badge.matricule)}</div></div>
        <img class="front-qr" src="${htmlEscape(qrImage)}" alt="QR">
        <div class="front-qr-caption">VÉRIFICATION</div>
        <div class="curve"></div>
        <div class="icons-band">
          <div class="icon-item"><div class="icon-dot">${badgeIconSvg("extinguisher")}</div><span>SURVEILLANCE<br>INCENDIE</span></div>
          <div class="icon-item"><div class="icon-dot">${badgeIconSvg("ria")}</div><span>RIA /<br>HYDRANTS</span></div>
          <div class="icon-item"><div class="icon-dot">${badgeIconSvg("flame")}</div><span>INTERVENTION<br>D'URGENCE</span></div>
          <div class="icon-item"><div class="icon-dot">${badgeIconSvg("group")}</div><span>RAPPORT &<br>COMMUNICATION</span></div>
        </div>
        <footer class="front-footer"><span class="footer-shield">${badgeIconSvg("shield")}</span><span>SÉCURITÉ</span><span>•</span><span>CONFORMITÉ</span><span>•</span><span>RÉACTIVITÉ</span></footer>
      </article>
      <article class="id-card back">
        <div class="brand">
          <img class="brand-official" src="/assets/1.scr-logo-officiel.webp" alt="SCR Sécurité Incendie">
        </div>
        <div class="band red band-red">INTERVENANT EN SÉCURITÉ INCENDIE</div>
        <div class="band band-black">${htmlEscape(assignment)}</div>
        <div class="back-copy">${htmlEscape(assignmentDescription)}</div>
        <div class="mission">
          <div class="mission-icon">${badgeIconSvg("shield")}</div>
          <div><strong>Missions principales</strong><ul><li>Prévenir les risques d'incendie</li><li>Surveiller les installations</li><li>Intervenir en cas d'urgence</li><li>Appliquer les consignes de sécurité</li></ul></div>
        </div>
        <div class="emergency"><div class="phone-icon">${badgeIconSvg("phone")}</div><div class="phone-text"><small>URGENCE SUR LE SITE</small>+228 96 62 08 08</div></div>
        <div class="warning"><div class="warning-icon">${badgeIconSvg("warning")}</div><div class="warning-text">Badge strictement personnel.<br>Port obligatoire pendant le service.<br>En cas de perte, contactez SCR.</div></div>
        <div class="back-bottom">
          <div><div class="valid">Valable jusqu'au</div><div class="date">${htmlEscape(badgeDisplayDate(badge.expiresDate))}</div></div>
          <img class="back-qr" src="${htmlEscape(qrImage)}" alt="QR">
          <div class="address">Rue Face TOTAL,<br>Gare du Nord<br>Agbalépédogan,<br>Lomé - TOGO</div>
        </div>
        <div class="bottom-red">MERCI DE RESPECTER LES RÈGLES DE SÉCURITÉ INCENDIE</div>
      </article>
    </section>
  </main>
  ${autoPrint ? "<script>window.addEventListener('load',()=>setTimeout(()=>window.print(),300));</script>" : ""}
</body>
</html>`;
}

function renderPersonnelBadgePdf(badge) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "scr-badge-"));
  const inputFile = path.join(tempDir, "badge.json");
  const outputFile = path.join(tempDir, "badge.pdf");
  const payload = {
    ...badge,
    qrUrl: badge.qrUrl || `/badge/${encodeURIComponent(badge.matricule)}`
  };
  fs.writeFileSync(inputFile, JSON.stringify(payload), "utf8");
  const result = spawnSync(PYTHON_BIN, [
    path.join(ROOT, "scripts", "generate_personnel_badge_pdf.py"),
    "--input", inputFile,
    "--output", outputFile,
    "--logo", path.join(PUBLIC_DIR, "assets", "1.scr-logo-officiel.webp")
  ], { encoding: "utf8" });
  if (result.status !== 0 || !fs.existsSync(outputFile)) {
    throw new Error(result.stderr || result.stdout || "Generation PDF badge impossible");
  }
  return fs.readFileSync(outputFile);
}

function serveStatic(req, res) {
  const pathname = req.url.split("?")[0];
  if (pathname.startsWith("/badge/")) {
    const matricule = normalizeMatricule(decodeURIComponent(pathname.slice("/badge/".length)));
    const badge = sqliteGet(`SELECT * FROM personnel_badges WHERE matricule = ${sqlValue(matricule)};`);
    sendHtml(res, badge ? 200 : 404, renderPublicBadgeHtml(badge));
    return;
  }
  const cleanUrl = pathname === "/" ? "/index.html" : (pathname.endsWith("/") ? `${pathname}index.html` : pathname);
  const filePath = path.normalize(path.join(PUBLIC_DIR, cleanUrl));
  if (!safeChildPath(PUBLIC_DIR, filePath)) {
    send(res, 403, "Acces interdit");
    return;
  }
  fs.readFile(filePath, (error, content) => {
    if (error) {
      fs.readFile(path.join(PUBLIC_DIR, "index.html"), (fallbackError, fallback) => {
        if (fallbackError) send(res, 404, "Fichier introuvable");
        else sendFile(res, fallback, "text/html; charset=utf-8");
      });
      return;
    }
    const ext = path.extname(filePath);
    const types = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".webmanifest": "application/manifest+json; charset=utf-8",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".pdf": "application/pdf",
      ".webp": "image/webp",
      ".avif": "image/avif",
      ".svg": "image/svg+xml"
    };
    sendFile(res, content, types[ext] || "application/octet-stream");
  });
}

function sendFile(res, content, contentType) {
  const cacheControl = contentType.includes("text/html")
    ? "no-store"
    : contentType.includes("text/javascript") || contentType.includes("text/css")
      ? "no-cache, must-revalidate"
    : "public, max-age=604800, stale-while-revalidate=86400";
  res.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin"
  });
  res.end(content);
}

ensureDb();
try {
  const closed = closePlanningForPaidQuotes();
  if (closed) console.log(`Bons d'execution clotures (factures payees) : ${closed}`);
} catch (error) {
  console.error("planning_close_startup_failed", error.message);
}

http.createServer((req, res) => {
  applySecurityHeaders(req, res);
  if (req.url.startsWith("/api/")) handleApi(req, res);
  else serveStatic(req, res);
}).listen(PORT, HOST, () => {
  console.log(`SCR Gestion disponible sur http://${HOST}:${PORT}`);
});
