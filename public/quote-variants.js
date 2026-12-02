(function (root) {
  'use strict';
  function names(lines) {
    return [...new Set((lines || []).map(line => String(line.variant || '').trim()).filter(Boolean))];
  }
  function selectedLines(quote) {
    const variants = names(quote.lines);
    if (!variants.length) return quote.lines || [];
    if (!variants.includes(quote.selectedVariant)) throw new Error('Choisissez la variante acceptée avant de facturer.');
    return quote.lines.filter(line => !line.variant || line.variant === quote.selectedVariant).map(line => ({...line, variant: ''}));
  }
  function totals(lines, taxRate, discount = {}) {
    const base = lines.reduce((sum, line) => sum + Number(line.total || 0), 0);
    const value = Number(discount.value || 0);
    if (!Number.isFinite(value) || value < 0 || (discount.mode === 'percent' && value > 100)) throw new Error('Remise invalide');
    const amount = Math.round(discount.mode === 'percent' ? base * value / 100 : value);
    if (amount > base) throw new Error('La remise dépasse le montant d’une variante.');
    const subtotal = base - amount;
    const tax = Math.round(subtotal * Number(taxRate));
    return {subtotal, tax, total: subtotal + tax, internalCost: lines.reduce((sum, line) => sum + Number(line.cost || 0) * Number(line.quantity || 0), 0), globalDiscount: {...discount, amount}};
  }
  function summarize(quote) {
    return names(quote.lines).map(name => ({name, ...totals(quote.lines.filter(line => !line.variant || line.variant === name), quote.taxRate, quote.globalDiscount)}));
  }
  function conditions(quote, name = quote.selectedVariant) {
    const specific = (quote.variantConditions || []).find(item => item.name === name) || {};
    return Object.fromEntries(['terms', 'executionDelay', 'validUntil', 'notes'].map(key => [key, specific[key] ?? quote[key] ?? '']));
  }
  function cleanConditions(value, lines) {
    if (!Array.isArray(value)) throw new Error('Conditions des variantes invalides.');
    return names(lines).map(name => {
      const item = value.find(row => row && row.name === name);
      if (!item) return null;
      const result = {name};
      for (const key of ['terms', 'executionDelay', 'validUntil', 'notes']) {
        if (item[key] !== undefined) result[key] = String(item[key]).trim().slice(0, key === 'validUntil' ? 10 : key === 'executionDelay' ? 180 : 10000);
      }
      return result;
    }).filter(Boolean);
  }
  const api = {names, selectedLines, totals, summarize, conditions, cleanConditions};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SCRQuoteVariants = api;
})(typeof window !== 'undefined' ? window : globalThis);
