// Führt OSM-Daten, Website-Auswertung und manuelle Ergänzungen zu src/data/*.json zusammen.
import { normName, phoneDigits } from './namen.mjs';
import { BEDARF, bedarfMask } from './bedarf.mjs';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { FEATURES, KASSEN, FEATURES_BY_CAT } from './features.mjs';
import { CATEGORIES } from './categories.mjs';

// Telefonnummer ohne Leerzeichen (+4930123456, aus tel:-Links oder OSM) lesbar machen: +49 30123456
// Telefonnummer einheitlich als „+49 …“: Klammern und Schrägstrich weg, paarweise geschriebene Ziffern („0 68 94 …“) zusammenziehen, „49…“ ohne Plus ergänzen
const fmtPhone = (p) => { if (!p) return null; p = p.replace(/^\s*\+49\s*\+(?:49)?\s*/, '+49 '); let d = p.split(/;|,(?=\s*[+0(])/)[0].trim().replace(/[()]/g, ' ').replace(/\s*\/\s*/g, ' ').replace(/\s+/g, ' ').trim(); if (/^0( \d{1,2})+$/.test(d)) d = d.replace(/ /g, ''); else d = d.replace(/^0((?: \d{1,2})+)(?= \d{3})/, (m, g) => '0' + g.replace(/ /g, '')); if (/^49\d{8,}$/.test(d)) d = '+' + d; d = d.replace(/^0049\s*/, '+49'); if (/^1[5-7]\d{8,9}$/.test(d)) d = '+49' + d; if (/^00(41|43|31|32|33|45|48|420)/.test(d)) d = '+' + d.slice(2); if (!/^[+0]/.test(d) || /^00/.test(d)) return null; if (/^0[1-9]/.test(d)) d = '+49' + d.slice(1); const dig = d.replace(/\D/g, ''); if (dig.length < 7 || dig.length > 15 || /^(\d)\1+$/.test(dig) || /^(116117|112|110|0{3,})/.test(dig)) return null; const m = d.match(/^\+49\s*(?:\(0\)|0)?\s*(\d.*)$/); return m ? `+49 ${m[1]}` : d; };
// E-Mail: nur die erste gültige Adresse (OSM-Felder enthalten manchmal Zusatztext oder eine Website)
const cleanEmail = (m) => (m && String(m).match(/[^\s@;,<>()"']+@[^\s@;,<>()"']+\.[a-z]{2,}/i)?.[0]) || null;
// Website: Leerzeichen entfernen, Host muss einen Punkt haben
const cleanSite = (w) => { if (!w) return null; try { const u = new URL(w.replace(/%20|\s+/g, '')); return /\./.test(u.hostname) ? u.href : null; } catch { return null; } };
// Online-Termin nur, wenn es wirklich eine Buchungsseite ist (keine Startseite, kein Kontaktformular, keine Stellenanzeige)
const goodBooking = (b, site) => {
  if (!b) return null;
  try {
    const u = new URL(b.replace(/&#0?38;|&amp;/g, '&'));
    if (/karriere|job|fahrer-werden|bewerb|widerruf|preisrechner|kontakt|standort|impressum|datenschutz/i.test(u.pathname)) return null;
    if (site && u.hostname.replace(/^www\./, '') === new URL(site).hostname.replace(/^www\./, '') && /^\/?$/.test(u.pathname)) return null;
    if (/landkreis-|outlook\.office|typeform\.com/i.test(u.hostname)) return null;
    return u.href;
  } catch { return null; }
};
const readJson = async (p, fallback) => { try { return JSON.parse(await readFile(p, 'utf8')); } catch { return fallback; } };
// Manuelle Daten: Top-Einträge (bezahlt) und Korrekturen, Schlüssel = OSM-ID, z. B. "node/123"
const overrides = await readJson('data/overrides.json', {});
// Einträge, die in OpenStreetMap fehlen (nur Sanitätshaus-Detailseiten verlinken auf OSM, daher hier nicht für sanitaetshaus nutzen), im gleichen Format wie data/osm/*.json plus "cat" und "quelle" (Website des Anbieters)
const extra = await readJson('data/extra.json', []);
// Öffnungszeiten von Websites, nur wenn OSM keine hat (scripts/enrich-hours.mjs)
const webHoursRaw = await readJson('data/hours.json', {});
const phones = await readJson('data/phones.json', {});
const deadLinks = await readJson('data/deadlinks.json', {});
// Unplausible Website-Zeiten verwerfen: überlappende Zeiträume (oft mehrere Filialen auf einer Seite) oder Sonntags geöffnet
const plausible = (oh) => !/Su/.test(oh) && oh.split(';').every((rule) => {
  const slots = (rule.trim().split(' ')[1] || '').split(',').map((t) => t.split('-').map((x) => +x.slice(0, 2) * 60 + +x.slice(3)));
  return slots.every(([a, b], i) => a < b && (i === 0 || a >= slots[i - 1][1]));
});
const webHours = Object.fromEntries(Object.entries(webHoursRaw).filter(([, v]) => v.oh && plausible(v.oh)));
// Straßenfotos (scripts/fetch-images.mjs)
const images = await readJson('data/images.json', {});

export function slugify(s) {
  return s.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function websiteOf(tags) {
  let w = tags.website || tags['contact:website'] || tags.url;
  if (!w) return null;
  w = w.split(';')[0].trim();
  return /^https?:\/\//i.test(w) ? w : 'https://' + w;
}

const all = [];
let osmFetchedAt = null;
for (const cat of CATEGORIES) {
const osm = await readJson(`data/osm/${cat.key}.json`, null);
if (!osm) { console.warn(`Keine Daten für ${cat.key}`); continue; }
if (cat.key === 'sanitaetshaus') osmFetchedAt = osm.fetchedAt;
const enrichment = await readJson(`data/enrichment/${cat.key}.json`, {});
for (const s of [...osm.shops, ...extra.filter((x) => x.cat === cat.key)]) {
  const t = s.tags;
  if (!t.name || !s.admin?.['4']) continue;
  if (t['disused:shop'] || t['disused:amenity'] || t.opening_hours === 'closed') continue;
  const cityArea = s.admin['8'] || s.admin['6'] || s.admin['4'];
  const e = enrichment[s.id];
  // overrides: Korrekturen je OSM-ID, z. B. { "node/123": { "phone": "…", "street": "…", "postcode": "…", "featuresByCat": { "fahrt": ["begleitfahrt"] }, "featured": true, "featuredUntil": "2027-10-31" } }. Top-Einträge enden automatisch nach featuredUntil.
  const o = { ...(s.featuresByCat ? { featuresByCat: s.featuresByCat } : {}), ...(overrides[s.id] || {}) };
  if (o._ausblenden) continue; // Dublette oder veraltet, z. B. { "_ausblenden": "Dublette von node/…" }
  if (o.featuredUntil && o.featuredUntil < new Date().toISOString().slice(0, 10)) o.featured = false;
  // confirmedAt: Betrieb hat seine Daten bestätigt (Siegel „Vom Betrieb bestätigt“). Gilt 12 Monate, dann fällt das Siegel weg.
  if (o.confirmedAt && o.confirmedAt < new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10)) delete o.confirmedAt;
  // featuresByCat: Leistungen, die uns gemeldet wurden, aber nicht auf der Website stehen, z. B. { "fahrt": ["begleitfahrt"] }
  const features = [...new Set([...(e?.status === 'ok' ? e.features : []), ...(o.featuresByCat?.[cat.key] || [])])];
  delete o.featuresByCat; delete o._quelle;
  const ev = [].concat(cat.needsEvidence || []);
  if (ev.length && !ev.some((k) => features.includes(k)) && !cat.nameEvidence.test(t.name)) continue;
  if (ev.length && !ev.some((k) => features.includes(k))) features.unshift(ev[0]);
  all.push({
    cat: cat.key,
    id: s.id,
    name: t.name,
    brand: t.brand || t.operator || null,
    street: t['addr:street'] ? `${t['addr:street']} ${t['addr:housenumber'] || ''}`.trim() : null,
    postcode: t['addr:postcode'] || null,
    cityArea: { id: cityArea.id, name: cityArea.name },
    district: s.admin['6']?.name || null,
    state: s.admin['4'].name,
    lat: s.location?.lat, lon: s.location?.lon,
    phone: fmtPhone(t.phone || t['contact:phone'] || t['contact:mobile'] || t.mobile || t['phone:mobile'] || e?.phone || phones[s.id]?.phone || ''),
    email: cleanEmail(t.email || t['contact:email'] || e?.email),
    booking: deadLinks[e?.booking] ? null : goodBooking(e?.booking, e?.finalUrl || e?.website),
    website: deadLinks[websiteOf(t)] ? null : cleanSite(websiteOf(t)),
    openingHours: t.opening_hours || webHours[s.id]?.oh || null,
    hoursSource: t.opening_hours ? 'osm' : webHours[s.id]?.oh ? 'website' : null,
    wheelchair: t.wheelchair || null,
    features,
    kassen: e?.status === 'ok' ? e.kassen : [],
    evidence: e?.status === 'ok' ? e.evidence : {},
    websiteCheckedAt: e?.status === 'ok' ? e.checkedAt.slice(0, 10) : null,
    image: images[s.id] && !images[s.id].none ? (({ thumb, link, credit, license, source, date }) => ({ thumb, link, credit, license, source, date }))(images[s.id]) : null,
    featured: false,
    confirmedAt: null,
    ...o,
  });
}
}

// Einträge ohne Straßenadresse und ohne Telefon sind für Suchende nicht erreichbar: weglassen (Wunsch JS, 2026-10-04)
for (let i = all.length - 1; i >= 0; i--) if (!all[i].street && !all[i].phone && !all[i].featured) all.splice(i, 1);
// Sichere Dubletten ausblenden (JS 8.12.2026, Qualitäts-Check Punkt 8): gleiche Kategorie, gleicher Ort, gleicher Name
// (ohne GmbH, Umlaute usw.) und dazu gleiche Telefonnummer oder gleiche Straße. Meist steht der Betrieb in OpenStreetMap
// doppelt (Punkt und Gebäude). Der vollständigere Eintrag bleibt, fehlende Angaben werden aus dem anderen ergänzt.
// Top-Einträge und vom Betrieb bestätigte Einträge werden nie ausgeblendet. Unsichere Fälle meldet scripts/check-daten.mjs.
{
  const score = (s) => (s.featured ? 1000 : 0) + (s.confirmedAt ? 500 : 0) + s.features.length * 10 + ['phone', 'website', 'street', 'openingHours', 'email', 'postcode', 'booking'].filter((k) => s[k]).length;
  const groups = new Map();
  for (const s of all) {
    const n = normName(s.name);
    if (n.length < 5) continue;
    const k = `${s.cat}|${s.cityArea.id}|${n}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  }
  const drop = new Set();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => score(b) - score(a));
    for (let i = 0; i < list.length; i++) {
      const keep = list[i];
      if (drop.has(keep)) continue;
      for (let j = i + 1; j < list.length; j++) {
        const d = list[j];
        if (drop.has(d) || d.featured || d.confirmedAt) continue;
        const pk = phoneDigits(keep.phone), pd = phoneDigits(d.phone);
        const same = (pk.length >= 7 && pk === pd) || (keep.street && keep.street === d.street);
        if (!same) continue;
        for (const f of ['phone', 'website', 'email', 'street', 'postcode', 'openingHours', 'hoursSource', 'booking', 'wheelchair', 'image', 'websiteCheckedAt']) if (!keep[f] && d[f]) keep[f] = d[f];
        if (!keep.lat && d.lat) { keep.lat = d.lat; keep.lon = d.lon; }
        for (const f of d.features) if (!keep.features.includes(f)) { keep.features.push(f); if (d.evidence?.[f]) keep.evidence = { ...keep.evidence, [f]: d.evidence[f] }; }
        drop.add(d);
      }
    }
  }
  for (let i = all.length - 1; i >= 0; i--) if (drop.has(all[i])) all.splice(i, 1);
  console.log(`${drop.size} Dubletten ausgeblendet`);
}
// Städte: Name eindeutig machen (z. B. zwei "Brühl"), sonst Landkreis anhängen
const cityById = new Map();
for (const s of all) {
  if (!cityById.has(s.cityArea.id)) cityById.set(s.cityArea.id, { id: s.cityArea.id, name: s.cityArea.name, district: s.district, state: s.state, count: 0, counts: {} });
  const c = cityById.get(s.cityArea.id);
  c.counts[s.cat] = (c.counts[s.cat] || 0) + 1;
  if (s.cat === 'sanitaetshaus') c.count++;
}
const nameCount = {};
for (const c of cityById.values()) nameCount[c.name] = (nameCount[c.name] || 0) + 1;
for (const c of cityById.values()) {
  const label = nameCount[c.name] > 1 ? `${c.name} (${c.district && c.district !== c.name ? c.district : c.state})` : c.name;
  c.label = label;
  c.slug = slugify(label);
  c.stateSlug = slugify(c.state);
}

for (const s of all) {
  const c = cityById.get(s.cityArea.id);
  s.city = c.label; s.citySlug = c.slug; s.stateSlug = c.stateSlug;
  delete s.cityArea;
}
const shops = all.filter((s) => s.cat === 'sanitaetshaus');
// Andere Kategorien: schlanke Einträge ohne eigene Detailseite
const providers = all.filter((s) => s.cat !== 'sanitaetshaus').map(({ cat, id, name, street, postcode, city, citySlug, stateSlug, state, lat, lon, phone, email, booking, website, openingHours, hoursSource, wheelchair, features, evidence, confirmedAt }) =>
  ({ cat, id, name, street, postcode, city, citySlug, stateSlug, state, lat, lon, phone, email, booking, website, openingHours, hoursSource, wheelchair, features, evidence, ...(confirmedAt ? { confirmedAt } : {}) }))
  .sort((a, b) => b.features.length - a.features.length || a.name.localeCompare(b.name, 'de'));

// Shop-Slugs: name + stadt, bei Dopplung Straße bzw. Zähler
const used = new Set();
const cityBySlug = new Map([...cityById.values()].map((c) => [c.slug, c]));
for (const s of shops) {
  const c = cityBySlug.get(s.citySlug);
  const base = slugify(s.name.toLowerCase().includes(c.name.toLowerCase()) ? s.name : `${s.name} ${c.name}`);
  let slug = base;
  if (used.has(slug) && s.street) slug = slugify(`${base} ${s.street}`);
  for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
  used.add(slug);
  s.slug = slug;
}

shops.sort((a, b) => Number(b.featured) - Number(a.featured) || b.features.length - a.features.length || a.name.localeCompare(b.name, 'de'));
// Mittelpunkt jeder Stadt (Mittel der Häuser) für "in der Nähe"
const bySlug = new Map();
for (const s of all) { if (!bySlug.has(s.citySlug)) bySlug.set(s.citySlug, []); if (s.lat) bySlug.get(s.citySlug).push(s); }
for (const c of cityById.values()) {
  const pts = bySlug.get(c.slug) || [];
  c.lat = Number((pts.reduce((a, s) => a + s.lat, 0) / pts.length).toFixed(4));
  c.lon = Number((pts.reduce((a, s) => a + s.lon, 0) / pts.length).toFixed(4));
}
const cities = [...cityById.values()].sort((a, b) => a.label.localeCompare(b.label, 'de'));
const states = [...new Set(cities.map((c) => c.state))].sort((a, b) => a.localeCompare(b, 'de'))
  .map((name) => ({ name, slug: slugify(name), count: shops.filter((s) => s.state === name).length }));

await mkdir('src/data', { recursive: true });
await writeFile('src/data/shops.json', JSON.stringify(shops));
await writeFile('src/data/providers.json', JSON.stringify(providers));
// Sprungmarke des Eintrags auf seiner Ortsseite (gleiche Bildung in ProviderCard.astro)
const ankerId = (s) => `e-${s.cat}-${String(s.id).replace(/[^a-zA-Z0-9]+/g, '-')}`;
// Kartendaten für /karte/: [Kategorie-Index, lat, lon, Name, Stadt-Slug, Detail-Slug oder #Sprungmarke auf der Ortsseite]
await mkdir('public/data', { recursive: true });
const catIndex = Object.fromEntries(CATEGORIES.map((c, i) => [c.key, i]));
await writeFile('public/data/karte.json', JSON.stringify(all.filter((s) => s.lat).map((s) => [catIndex[s.cat], s.lat, s.lon, s.name, s.citySlug, s.slug || '#' + ankerId(s)])));
// Finder auf der Startseite: Einträge mit Bedarfs-Maske, Orte und PLZ-Mittelpunkte
const plzPts = {};
for (const s of all) if (s.lat && /^\d{5}$/.test(s.postcode || '')) (plzPts[s.postcode] ||= []).push([s.lat, s.lon]);
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const plz = Object.fromEntries(Object.entries(plzPts).sort().map(([k, v]) => [k, [r4(v.reduce((a, p) => a + p[0], 0) / v.length), r4(v.reduce((a, p) => a + p[1], 0) / v.length)]]));
// Eintrags-ID für die Klickzählung (GoatCounter), gleiche Bildung wie in src/components/Kontakt.astro
const eintragId = (s) => `${s.cat}/${String(s.id).replace(/[^a-zA-Z0-9]+/g, '-')}`;
const catSlug = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.slug]));
// Finder-Daten zweigeteilt: kleine Kerndatei für Karte und Suche, Details (Adresse, Kontakt) in 1°-Kacheln, die erst beim Suchen geladen werden
const finderAll = all.filter((s) => s.lat).map((s) => [catIndex[s.cat], r4(s.lat), r4(s.lon), s.name, [s.street, [s.postcode, cityBySlug.get(s.citySlug)?.label || s.city].filter(Boolean).join(' ')].filter(Boolean).join(', '),
    s.slug ? `sanitaetshaus/${s.slug}/` : `${catSlug[s.cat]}/${s.citySlug}/#${ankerId(s)}`, bedarfMask(s), (s.phone || '').split(';')[0].trim(), s.openingHours || '', s.website || '', (s.email || '').split(';')[0].trim(), s.booking || '', (FEATURES_BY_CAT[s.cat] || []).reduce((m, f, i) => (s.features.includes(f.key) ? m | (1 << i) : m), 0), s.confirmedAt || '', s.featured ? 1 : 0, eintragId(s)]);
// Pro Kategorie eine Kerndatei (nur was für Karte und Filter nötig ist), dazu Detail-Kacheln je Kategorie und 1°-Feld.
// So lädt die Startseite zuerst nur Orte und Sanitätshäuser, weitere Kategorien erst, wenn sie gebraucht werden.
await rm('public/data/f', { recursive: true, force: true });
await rm('public/data/finder.json', { force: true });
await mkdir('public/data/f', { recursive: true });
const byCat = CATEGORIES.map(() => []);
for (const e of finderAll) byCat[e[0]].push(e);
for (const [ci, rows] of byCat.entries()) {
  const cells = {};
  rows.forEach((e, j) => { const k = `${Math.floor(e[1])}_${Math.floor(e[2])}`; (cells[k] ||= {})[j] = [e[4], e[5], e[7], e[8], e[9], e[10], e[11], e[13], e[15]]; });
  for (const [k, v] of Object.entries(cells)) await writeFile(`public/data/f/${ci}_${k}.json`, JSON.stringify(v));
  // [lat, lon, Name, Bedarfs-Maske, Leistungs-Maske, hat Telefon, Top-Eintrag]
  await writeFile(`public/data/f/c${ci}.json`, JSON.stringify(rows.map((e) => [e[1], e[2], e[3], e[6], e[12], e[7] ? 1 : 0, ...(e[14] ? [1] : [])])));
}
await writeFile('public/data/f/orte.json', JSON.stringify({
  orte: cities.filter((c) => c.lat).map((c) => [c.label, c.lat, c.lon, c.slug, c.counts?.sanitaetshaus || 0]),
  plz,
}));
// Welche Kategorien eine Rubrik braucht (damit der Finder nur diese lädt)
const bedarfCats = BEDARF.map((b, i) => CATEGORIES.map((c, ci) => ci).filter((ci) => byCat[ci].some((e) => e[6] & (1 << i))));
await writeFile('src/data/cities.json', JSON.stringify(cities));
await writeFile('src/data/states.json', JSON.stringify(states));
await writeFile('src/data/meta.json', JSON.stringify({
  osmFetchedAt: osmFetchedAt.slice(0, 10),
  builtAt: new Date().toISOString().slice(0, 10),
  total: shops.length,
  withWebsiteData: shops.filter((s) => s.websiteCheckedAt).length,
  features: FEATURES.map(({ key, short, slug, label, title }) => ({ key, short, slug, label, title, count: shops.filter((s) => s.features.includes(key)).length })),
  bedarf: BEDARF.map((b, i) => ({ key: b.key, label: b.label, short: b.short, words: b.words || '', hint: b.hint || '', leistung: b.leistung || '', seite: b.seite || '', ohneKarte: !!b.ohneKarte, cats: bedarfCats[i], count: all.filter((s) => bedarfMask(s) & (1 << i)).length })),
  kassen: KASSEN.map(({ key, label }) => ({ key, label })),
  categories: CATEGORIES.map(({ key, slug, label, one, many, color }) => ({ key, slug, label, one, many, color,
    count: all.filter((s) => s.cat === key).length,
    features: FEATURES_BY_CAT[key].map(({ key: k, short, label: l }) => ({ key: k, short, label: l, count: all.filter((s) => s.cat === key && s.features.includes(k)).length })) })),
}));
console.log(`${shops.length} Sanitätshäuser, ${providers.length} weitere Anbieter, ${cities.length} Orte, ${states.length} Bundesländer`);
