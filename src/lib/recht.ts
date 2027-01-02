// Normzitate mit Link auf gesetze-im-internet.de bzw. g-ba.de. Texte geprüft am 5. Oktober 2026.
const gii = (g: string, p: string) => `https://www.gesetze-im-internet.de/${g}/__${p}.html`;
const a = (href: string, label: string) => `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;
// § (Paragraph, Gesetz, Zusatz wie „Abs. 8“): sgb5('33', 'Abs. 8') → „§ 33 Abs. 8 SGB V“
export const sgb5 = (p: string, zusatz = '') => a(gii('sgb_5', p), `§ ${p}${zusatz ? ' ' + zusatz : ''} SGB V`);
export const sgb11 = (p: string, zusatz = '') => a(gii('sgb_11', p), `§ ${p}${zusatz ? ' ' + zusatz : ''} SGB XI`);
export const estg = (p: string, zusatz = '') => a(gii('estg', p), `§ ${p}${zusatz ? ' ' + zusatz : ''} EStG`);
export const bgb = (p: string, zusatz = '') => a(gii('bgb', p), `§ ${p}${zusatz ? ' ' + zusatz : ''} BGB`);
export const sgg = (p: string, zusatz = '') => a(gii('sgg', p), `§ ${p}${zusatz ? ' ' + zusatz : ''} SGG`);
export const sgb9 = (p: string, zusatz = '') => a(gii('sgb_9_2018', p), `§ ${p}${zusatz ? ' ' + zusatz : ''} SGB IX`);
export const stvg = (p: string, zusatz = '') => a(gii('stvg', p), `§ ${p}${zusatz ? ' ' + zusatz : ''} StVG`);
export const stvzo = (p: string, zusatz = '') => a(gii('stvzo_2012', p), `§ ${p}${zusatz ? ' ' + zusatz : ''} StVZO`);
export const stvo = (p: string, zusatz = '') => a(gii('stvo_2013', p), `§ ${p}${zusatz ? ' ' + zusatz : ''} StVO`);
// Urteile des Bundessozialgerichts: bsg('2024_04_18_B_03_KR_07_23_R', 'BSG, Urteil vom 18.04.2024, B 3 KR 7/23 R')
export const bsg = (id: string, label: string) => a(`https://www.bsg.bund.de/SharedDocs/Entscheidungen/DE/${id.slice(0, 4)}/${id}.html`, label);
export const podg = (p: string, zusatz = '') => a(gii('podg', p), `§ ${p}${zusatz ? ' ' + zusatz : ''} PodG`);
export const barRV = a('https://www.bar-frankfurt.de/themen/rehasport-und-funktionstraining.html', 'Rahmenvereinbarung über den Rehabilitationssport und das Funktionstraining der BAR');
export const heilmRL = a('https://www.g-ba.de/richtlinien/12/', 'Heilmittel-Richtlinie des G-BA');
// Mit Paragraph: heilmRLp('§ 27 Abs. 1') → „§ 27 Abs. 1 Heilmittel-Richtlinie des G-BA“ (zuletzt geändert am 20.08.2026, in Kraft seit 01.01.2027, geprüft am 2.1.2027: §§ 11, 15, 27, 28 unverändert)
export const heilmRLp = (p: string) => a('https://www.g-ba.de/richtlinien/12/', `${p} Heilmittel-Richtlinie des G-BA`);
export const chronRL = a('https://www.g-ba.de/richtlinien/8/', 'Chroniker-Richtlinie des G-BA');
export const ktRL = a('https://www.g-ba.de/richtlinien/25/', 'Krankentransport-Richtlinie des G-BA');
export const hilfsmRL = (p: string) => a('https://www.g-ba.de/richtlinien/13/', `${p} Hilfsmittel-Richtlinie des G-BA`);
export const hmv = a('https://hilfsmittel.gkv-spitzenverband.de/', 'Hilfsmittelverzeichnis');
// Hinweis unter allen Kassen-Tipps
export const GKV_HINWEIS = `Alle Angaben gelten für die gesetzliche Kranken- und Pflegeversicherung. Privat Krankenversicherte bekommen, was ihr Tarif vorsieht. Die private Pflegepflichtversicherung muss gleichwertige Leistungen wie die gesetzliche bieten, meist als Kostenerstattung (${sgb11('23', 'Abs. 1')}). Wer beihilfeberechtigt ist, richtet sich zusätzlich nach der Beihilfeverordnung seines Dienstherrn.`;
export const stripTags = (s: string) => s.replace(/<[^>]+>/g, '');
