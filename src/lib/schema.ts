// Gemeinsame schema.org-Angaben (JSON-LD). Eine feste @id, damit Google und KI-Dienste alle Seiten derselben Organisation zuordnen.
import { SITE } from '../config';

export const orgId = (site: URL | undefined) => new URL('/#organisation', site).href;
export const websiteId = (site: URL | undefined) => new URL('/#website', site).href;

export const organisation = (site: URL | undefined) => ({
  '@context': 'https://schema.org', '@type': 'Organization', '@id': orgId(site),
  name: SITE.name, alternateName: 'sanitaetshaus-suche.de', url: new URL('/', site).href,
  email: 'info@sanitaetshaus-suche.de', description: `${SITE.claim}: kostenloses Verzeichnis für Sanitätshäuser, Physiotherapie, Fußpflege, Rehasport, Pflegedienste, Pflegeheime und Krankenfahrten in Deutschland.`,
  areaServed: { '@type': 'Country', name: 'Deutschland' },
});

// Kurzform für publisher/isPartOf auf Unterseiten (mit Name, damit sie auch ohne Startseite verständlich ist)
export const orgRef = (site: URL | undefined) => ({ '@type': 'Organization', '@id': orgId(site), name: SITE.name, url: new URL('/', site).href });
