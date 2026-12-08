// Datenprüfung (Qualitäts-Check Punkt 8, JS 8.12.2026): findet wahrscheinliche Datenfehler, ändert aber nichts.
// Aufruf: node scripts/check-daten.mjs   → reports/datenpruefung.md und reports/datenpruefung.json
// Die Treffer werden in den täglichen Datenrunden geprüft und nur mit Beleg von der Website des Betriebs korrigiert
// (data/overrides.json bzw. data/phones.json). Fremde Verzeichnisse nicht abschreiben (§ 87b UrhG).
//
// Geprüft wird:
// 1. Vorwahl passt nicht zum Ort: Im selben Ort haben mindestens 5 andere Einträge eine Festnetznummer und
//    mindestens 70 % davon dieselbe Vorwahl, dieser Eintrag aber eine andere (oft Zentrale oder Nachbarfiliale).
// 2. Dieselbe Telefonnummer in mehreren Orten (Zentralnummer statt Nummer des Standorts).
// 3. Fast gleiche Namen im selben Ort und in derselben Kategorie (Dublette oder Tippfehler, z. B. „Santätshaus“).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const shops = JSON.parse(readFileSync('src/data/shops.json', 'utf8'));
const providers = JSON.parse(readFileSync('src/data/providers.json', 'utf8'));
const all = [...shops, ...providers];

const CAT = { sanitaetshaus: 'Sanitätshaus', physio: 'Physiotherapie', fuss: 'Fußpflege', reha: 'Rehasport', arzt: 'Hausarzt', pflege: 'Pflegedienst', heim: 'Pflegeheim', apotheke: 'Apotheke', fahrt: 'Krankenfahrt' };
const url = (e) => e.cat === 'sanitaetshaus' ? `/sanitaetshaus/${e.slug}/` : `/${{ physio: 'physiotherapie', fuss: 'fusspflege', reha: 'rehasport', arzt: 'hausarzt', pflege: 'pflegedienst', heim: 'pflegeheim', apotheke: 'apotheke', fahrt: 'krankenfahrten' }[e.cat]}/${e.citySlug}/`;

const firstPhone = (p) => (p || '').split(';')[0].trim();
const digits = (p) => firstPhone(p).replace(/[^\d+]/g, '').replace(/^\+49/, '0').replace(/^0049/, '0');
// Vorwahl: zweites Glied der formatierten Nummer „+49 6451 5 00 40“
const areaCode = (p) => {
  const m = firstPhone(p).match(/^\+49\s+(\d{2,5})\s/);
  if (!m) return null;
  const a = '0' + m[1];
  if (/^01[5-7]/.test(a) || /^0(800|180|900|32)/.test(a)) return null; // Handy, Service- und Ortsunabhängige Nummern
  return a;
};

// 1. Vorwahl
const byCity = new Map();
for (const e of all) {
  const a = areaCode(e.phone);
  if (!a || !e.citySlug) continue;
  if (!byCity.has(e.citySlug)) byCity.set(e.citySlug, []);
  byCity.get(e.citySlug).push({ e, a });
}
// Vorwahlen, die im Umkreis von 12 km mindestens zweimal vorkommen, gelten als ortsüblich (Orte mit mehreren Vorwahlen, Stadtränder)
const withCode = all.filter((e) => areaCode(e.phone) && e.lat);
const cell = (lat, lon) => `${Math.floor(lat * 5)}_${Math.floor(lon * 3)}`;
const grid = new Map();
for (const e of withCode) { const k = cell(e.lat, e.lon); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(e); }
const kmBetween = (a, b) => { const dx = (a.lon - b.lon) * 111 * Math.cos(a.lat * Math.PI / 180), dy = (a.lat - b.lat) * 111; return Math.hypot(dx, dy); };
const nearCodes = (e) => {
  const c = {}; const la = Math.floor(e.lat * 5), lo = Math.floor(e.lon * 3);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of grid.get(`${la + i}_${lo + j}`) || []) {
    if (o === e || kmBetween(e, o) > 12) continue; const a = areaCode(o.phone); c[a] = (c[a] || 0) + 1;
  }
  return Object.entries(c).filter(([, n]) => n >= 2).map(([a]) => a);
};
const vorwahl = [];
for (const [, list] of byCity) {
  if (list.length < 6) continue;
  const count = {};
  for (const x of list) count[x.a] = (count[x.a] || 0) + 1;
  const [top, n] = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  if (n / list.length < 0.6) continue;
  for (const x of list) {
    // Ziffern vergleichen, nicht die Gliederung: „+49 3416 810243“ ist korrekt 0341 6810243
    const d = digits(x.e.phone);
    if (d.startsWith(top)) continue;
    if (x.e.lat && nearCodes(x.e).some((a) => d.startsWith(a))) continue;
    vorwahl.push({ name: x.e.name, cat: x.e.cat, city: x.e.city, phone: firstPhone(x.e.phone), erwartet: top, url: url(x.e), website: x.e.website || '' });
  }
}

// 2. Gleiche Nummer in mehreren Orten
const byPhone = new Map();
for (const e of all) {
  const d = digits(e.phone);
  if (d.length < 7) continue;
  if (!byPhone.has(d)) byPhone.set(d, []);
  byPhone.get(d).push(e);
}
const zentrale = [];
for (const [, list] of byPhone) {
  const orte = [...new Set(list.map((e) => e.citySlug))];
  if (orte.length < 2) continue;
  zentrale.push({ phone: firstPhone(list[0].phone), orte: orte.length, eintraege: list.map((e) => ({ name: e.name, cat: e.cat, city: e.city, url: url(e) })) });
}
zentrale.sort((a, b) => b.orte - a.orte);

// 3. Fast gleiche Namen im selben Ort und in derselben Kategorie
const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/\b(gmbh|ug|kg|ohg|e\.?\s?v\.?|co|und|&|der|die|das)\b/g, '').replace(/[^a-z0-9]/g, '');
const GENERISCH = /(sanitatshaus|sanitaetshaus|orthopadietechnik|orthopadie|physiotherapie|krankengymnastik|praxis|apotheke|fusspflege|podologie|pflegedienst|seniorenzentrum|seniorenheim|pflegeheim|hausarzt|allgemeinmedizin|fur|gemeinschaftspraxis)/g;
const core = (n) => n.replace(GENERISCH, '');
const lev = (a, b) => {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};
const groups = new Map();
for (const e of all) {
  const k = `${e.cat}|${e.citySlug}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(e);
}
const dubletten = [];
for (const [, list] of groups) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    const na = norm(a.name), nb = norm(b.name);
    if (na.length < 5 || nb.length < 5) continue;
    const gleich = na === nb;
    const tippfehler = !gleich && Math.min(na.length, nb.length) >= 10 && lev(na, nb) === 1 && core(na).length >= 4 && core(nb).length >= 4;
    if (!gleich && !tippfehler) continue;
    const dA = digits(a.phone), dB = digits(b.phone);
    const gleicheNr = dA.length >= 7 && dA === dB;
    const gleicheStr = !!a.street && a.street === b.street;
    // Gleicher Name an anderer Adresse mit anderer Nummer ist meist eine echte Filiale: nicht melden
    if (gleich && !gleicheNr && !gleicheStr) continue;
    const art = gleich ? 'wahrscheinlich doppelt' : (gleicheNr || gleicheStr ? 'Tippfehler, doppelt' : 'Tippfehler?');
    dubletten.push({ art, cat: a.cat, city: a.city, a: { name: a.name, street: a.street || '', phone: firstPhone(a.phone), url: url(a) }, b: { name: b.name, street: b.street || '', phone: firstPhone(b.phone), url: url(b) } });
  }
}

const heute = new Date().toISOString().slice(0, 10);
mkdirSync('reports', { recursive: true });
writeFileSync('reports/datenpruefung.json', JSON.stringify({ stand: heute, vorwahl, zentrale, dubletten }, null, 1) + '\n');

const md = [];
md.push(`# Datenprüfung (${heute})`, '', 'Automatisch erzeugt mit `node scripts/check-daten.mjs`. Nichts wurde geändert. Jeden Treffer vor einer Korrektur auf der Website des Betriebs prüfen.', '');
md.push('| Prüfung | Treffer |', '|---|---|', `| Vorwahl passt nicht zum Ort | ${vorwahl.length} |`, `| Gleiche Nummer in mehreren Orten | ${zentrale.length} |`, `| Fast gleiche Namen im selben Ort | ${dubletten.length} |`, '');
md.push('## 1. Vorwahl passt nicht zum Ort', '', '| Kategorie | Name | Ort | Telefon | übliche Vorwahl im Ort | Seite |', '|---|---|---|---|---|---|');
for (const v of vorwahl.sort((a, b) => a.cat.localeCompare(b.cat) || a.city.localeCompare(b.city))) md.push(`| ${CAT[v.cat]} | ${v.name} | ${v.city} | ${v.phone} | ${v.erwartet} | ${v.url} |`);
md.push('', '## 2. Gleiche Nummer in mehreren Orten', '', '| Telefon | Orte | Einträge |', '|---|---|---|');
for (const z of zentrale) md.push(`| ${z.phone} | ${z.orte} | ${z.eintraege.slice(0, 6).map((e) => `${e.name} (${e.city})`).join('; ')}${z.eintraege.length > 6 ? ' …' : ''} |`);
md.push('', '## 3. Fast gleiche Namen im selben Ort', '', '| Art | Kategorie | Ort | Eintrag A | Eintrag B |', '|---|---|---|---|---|');
for (const d of dubletten) md.push(`| ${d.art} | ${CAT[d.cat]} | ${d.city} | ${d.a.name}, ${d.a.street || 'ohne Straße'}, ${d.a.phone || 'ohne Telefon'} | ${d.b.name}, ${d.b.street || 'ohne Straße'}, ${d.b.phone || 'ohne Telefon'} |`);
writeFileSync('reports/datenpruefung.md', md.join('\n') + '\n');
console.log(`Vorwahl: ${vorwahl.length}, gleiche Nummer in mehreren Orten: ${zentrale.length}, fast gleiche Namen: ${dubletten.length}`);
