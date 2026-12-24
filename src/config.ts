// Zentrale Einstellungen. Alles, was später Geld bringt, wird hier eingeschaltet.
export const SITE = {
  name: 'Sanitätshaus-Suche',
  // Untertitel unter dem Logo (JS 2026-11-18: Domain bleibt, Seite deckt Gesundheit und Pflege ab)
  claim: 'Hilfe rund um Gesundheit und Pflege in Ihrer Nähe',
  // Erst auf true stellen, wenn das Impressum ausgefüllt ist. Bis dahin: noindex für Suchmaschinen.
  indexing: true,
  // Formular für Korrekturen und neue Einträge (z. B. Tally). Leer = Link auf GitHub-Issue.
  correctionFormUrl: '/eintrag/',
  repoUrl: 'https://github.com/seeger2000-collab/sanitaetshaus-verzeichnis',
  // Straßenfotos aus Panoramax/Mapillary anzeigen. Aus, weil frei verfügbare Fotos meist nur die Straße zeigen, nicht die Fassade.
  streetPhotos: false,
};

// Top-Einträge für Sanitätshäuser (Stripe Payment Link). Leer = Hinweis "bald verfügbar".
export const FEATURED = {
  paymentUrl: '',
  priceText: '',
};

// Affiliate-Links. Alles leer = keine Werbelinks auf der Seite. Eintragen, sobald die Partnerprogramme bestätigt sind.
export const AFFILIATE = {
  // Amazon PartnerNet (kostenlos): Partner-Tag, z. B. "meinname-21". Dann erscheinen Kauf-Links in den Ratgebern.
  amazonTag: '',
  // Pflegebox (z. B. PflegeBox.de über Awin, pflegebox by pflegetipp, Pflegehase): Deeplink inkl. Tracking
  pflegeboxUrl: '',
  pflegeboxAnbieter: '',
  // Online-Sanitätshaus (z. B. WalzVital über Awin, Sani-Fuchs): Deeplink-Basis, an die ?q=… nicht angehängt wird
  sanishopUrl: '',
  sanishopName: '',
  // Hausnotruf (z. B. Libify, GEOCARE, Pflegehase): Deeplink
  hausnotrufUrl: '',
  hausnotrufAnbieter: '',
};

// Besucherstatistik. Cloudflare Web Analytics wird nur mit Einwilligung geladen; leer = aus.
// Das Token ist kein Geheimnis (es steht sichtbar im Seitenquelltext).
export const ANALYTICS = {
  cloudflareToken: '79b87a5df0f848faab4d292fd94b42be',
};

// Kategorien, deren Seiten (Kategorie-, Orts- und übersetzte Seiten) vorerst nicht in den Google-Index sollen.
// JS 8.12.2026 (Qualitäts-Check Punkt 6): Apotheken und Hausärzte liegen am weitesten vom Kern „Hilfsmittel und Pflege“
// und treffen auf sehr starke Konkurrenz. Für Besucher bleiben die Seiten erreichbar. Nach der Erholung einzeln wieder freigeben.
export const NOINDEX_CATS: string[] = ['apotheke', 'arzt'];

// Ab wie vielen Einträgen im Ort eine Orts-, Stadt- oder Leistungsseite in den Google-Index darf.
// 27.11.2026: 3 (JS). 24.12.2026: 5, weil Google die Seite seit 29.10.2026 kaum zeigt und von rund 3.000 Ortsseiten
// über die Hälfte nur 3 oder 4 Einträge hatte (Wunsch JS: „nicht wegen der vielen kleinen Seiten ausgeschlossen werden“).
// Für Besucher bleiben alle Seiten erreichbar. Nach der Erholung schrittweise wieder senken.
export const INDEX_MIN_EINTRAEGE = 5;
