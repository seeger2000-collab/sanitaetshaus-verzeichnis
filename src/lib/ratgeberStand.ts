// Echtes Änderungsdatum je Ratgeber (Qualitäts-Check 8.12.2026, Wunsch JS).
// Vorher stand überall das Baudatum, also fast immer „heute“. Google wertet ein Datum,
// das sich ohne Textänderung ändert, als Warnsignal („changing the date of pages to make them seem fresh“).
// So geht es: Für jeden Ratgeber wird ein Fingerabdruck (Hash) seines Inhalts gebildet.
// Stimmt er mit data/ratgeber-stand.json überein, bleibt das gespeicherte Datum.
// Hat sich der Text geändert, gilt das heutige Datum und die Datei wird beim Bau aktualisiert
// (lokal mit committen; im GitHub-Bau sichert der Schritt „Ratgeber-Stand sichern“ sie).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Stand = Record<string, { hash: string; date: string }>;
const FILE = join(process.cwd(), 'data', 'ratgeber-stand.json');
let cache: Stand | null = null;

function load(): Stand {
  if (!cache) {
    try { cache = JSON.parse(readFileSync(FILE, 'utf8')); } catch { cache = {}; }
  }
  return cache!;
}

export function guideHash(g: object): string {
  return createHash('sha256').update(JSON.stringify(g)).digest('hex').slice(0, 12);
}

export function guideStand(g: { slug: string }): string {
  const stand = load();
  const hash = guideHash(g);
  const alt = stand[g.slug];
  if (alt && alt.hash === hash) return alt.date;
  const date = new Date().toISOString().slice(0, 10);
  stand[g.slug] = { hash, date };
  const sorted = Object.fromEntries(Object.keys(stand).sort().map((k) => [k, stand[k]]));
  writeFileSync(FILE, JSON.stringify(sorted, null, 1) + '\n');
  return date;
}
