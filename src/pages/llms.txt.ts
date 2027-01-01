// /llms.txt: Kurzbeschreibung der Seite für KI-Dienste (ChatGPT, Perplexity, Claude, Gemini), Format nach https://llmstxt.org
// Wird beim Bau erzeugt, damit nur Seiten drinstehen, die auch indexiert werden (keine NOINDEX_CATS, keine dünnen Ortsseiten).
// Regeln aus CLAUDE.md gelten auch hier: keine Anzahl von Einträgen, keine Kosten- oder Rechtsaussage ohne Norm (deshalb nur Titel ohne Beträge).
import type { APIRoute } from 'astro';
import { SITE, NOINDEX_CATS } from '../config';
import { otherCategories, features, meta } from '../lib/data';
import { GUIDES } from '../lib/ratgeber';
import { CATEGORY_TEXT } from '../lib/categoryText';
import { u } from '../lib/url';

export const GET: APIRoute = ({ site }) => {
  const abs = (p: string) => new URL(u(p), site).href;
  const stand = new Date(meta.builtAt || Date.now()).toISOString().slice(0, 10);
  const cats = otherCategories.filter((c) => !NOINDEX_CATS.includes(c.key));
  const lines = [
    `# ${SITE.name} (sanitaetshaus-suche.de)`,
    '',
    `> ${SITE.claim}. Kostenloses Verzeichnis für Deutschland: Sanitätshäuser, Physiotherapie, Fußpflege und Podologie, Rehasport, ambulante Pflegedienste, Pflegeheime und Krankenfahrten, jeweils mit Adresse, Telefon, Route und, wo bekannt, Öffnungszeiten, Hausbesuch und Online-Termin.`,
    '',
    'Hinweise zur Nutzung:',
    '- Daten: OpenStreetMap (© OpenStreetMap-Mitwirkende, ODbL), ergänzt um Angaben von den Websites der Betriebe. Leistungen wie Hausbesuch oder Kompressionsversorgung werden nur gezeigt, wenn der Betrieb sie selbst nennt.',
    '- Einträge mit dem Siegel „Vom Betrieb bestätigt“ hat der Betrieb selbst geprüft.',
    '- Einträge mit „Anzeige · TOP-Eintrag“ sind Werbeplätze, keine Empfehlung der Redaktion.',
    '- Die Ratgeber nennen zu jeder Kosten- oder Rechtsaussage die Norm mit Link (SGB V, SGB XI, Hilfsmittel- und Heilmittel-Richtlinie) und werden von einem Rechtsanwalt geprüft.',
    '- Die Suche ist kostenlos und ohne Anmeldung.',
    `- Stand der Daten: ${stand}`,
    '',
    '## Suche nach Art der Hilfe',
    `- [Sanitätshaus in der Nähe](${abs('/')}): Suche nach Ort oder PLZ und Bedarf, mit Karte`,
    ...cats.map((c) => `- [${c.label}](${abs(`/${c.slug}/`)}): ${firstSentence(CATEGORY_TEXT[c.key]?.intro)}`),
    '',
    '## Sanitätshaus-Leistungen',
    ...features.filter((f) => f.count > 0).map((f) => `- [${f.label}](${abs(`/leistung/${f.slug}/`)})`),
    '',
    '## Ratgeber (Krankenkasse, Pflegekasse, Antrag)',
    ...GUIDES.map((g) => `- [${g.h1}](${abs(`/ratgeber/${g.slug}/`)})`),
    '',
    '## Über die Seite',
    `- [Warum es diese Seite gibt](${abs('/warum/')})`,
    `- [Eintrag ergänzen oder korrigieren](${abs('/eintrag/')})`,
    `- [Für Sanitätshäuser und Betriebe](${abs('/fuer-sanitaetshaeuser/')})`,
    `- [Impressum (wer die Seite betreibt)](${abs('/impressum/')})`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};

function firstSentence(s?: string) {
  if (!s) return '';
  const m = s.match(/^.*?[.!?](\s|$)/);
  return (m ? m[0] : s).trim();
}
