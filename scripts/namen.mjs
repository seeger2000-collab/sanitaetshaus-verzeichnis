// Gemeinsame Namens-Normalisierung für Dubletten (build-data.mjs blendet aus, check-daten.mjs meldet).
export const normName = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss')
  .replace(/\b(gmbh|ug|kg|ohg|e\.?\s?v\.?|co|und|&|der|die|das)\b/g, '').replace(/[^a-z0-9]/g, '');
export const phoneDigits = (p) => (p || '').split(';')[0].replace(/[^\d+]/g, '').replace(/^\+49/, '0').replace(/^0049/, '0');
