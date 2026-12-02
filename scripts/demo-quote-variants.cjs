const fs = require('node:fs');
const variants = require('../public/quote-variants.js');
const lines = [
  {description:'Visite technique et rapport',variant:'',quantity:1,unit:'Forfait',unitPrice:100000,total:100000},
  {description:'Maintenance du parc existant',variant:'A - Maintenance',quantity:1,unit:'Forfait',unitPrice:350000,total:350000},
  {description:'Remplacement du parc',variant:'B - Remplacement',quantity:1,unit:'Forfait',unitPrice:520000,total:520000}
];
const document = {quoteNumber:'DEMO-VARIANTES',client:'CLIENT DEMO - AUCUNE VALEUR CONTRACTUELLE',subject:'Solutions alternatives pour le parc incendie',quoteDate:'2026-10-13',validUntil:'2026-11-13',lines,taxRate:0.18,globalDiscount:{mode:'amount',value:0},terms:'Conditions de demonstration uniquement.',notes:'DONNEES DE DEMONSTRATION',siteAddress:'Site DEMO',selectedVariant:''};
document.variantTotals=variants.summarize(document);
fs.writeFileSync('/tmp/scr-quote-variants.json',JSON.stringify({kind:'quote',document}));
