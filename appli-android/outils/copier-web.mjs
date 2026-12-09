// Copie la web app (dossier parent) dans www/, ce que Capacitor emballe dans l'app Android.
// La web app reste la référence : on n'en change rien ici, on choisit seulement ce qui part dans l'app.
// - Marque la page « android » (<html data-plateforme="android">) : app.js masque alors Mains libres et la reconnaissance
//   de mots, et ne garde ni n'envoie le son des séances.
// - Laisse de côté ce que cette version n'utilise pas : les modèles et exemples de voix (model.json, noms.json, voix-*.json),
//   les phrases dites par l'app (voix/, réservées à un usage personnel), le service worker (l'app est déjà hors ligne),
//   la deuxième icône Mains libres, les outils et les tests.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(dirname(fileURLToPath(import.meta.url)));     // appli-android/
const web = dirname(ici);                                          // racine du dépôt : la web app
const www = join(ici, 'www');

const FICHIERS = ['app.js', 'engine.js', 'pitch.js', 'chant.js', 'portee.js', 'piano.js', 'noms.js', 'glyphs.js', 'worklet-2.js', 'NOTICE'];
const DOSSIERS = ['piano', 'icons'];

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
for (const f of FICHIERS) {
  if (!existsSync(join(web, f))) throw new Error(`fichier absent de la web app : ${f}`);
  cpSync(join(web, f), join(www, f));
}
for (const d of DOSSIERS) cpSync(join(web, d), join(www, d), { recursive: true });

let html = readFileSync(join(web, 'index.html'), 'utf8');
const avant = html;
html = html.replace('<html lang="fr">', '<html lang="fr" data-plateforme="android">')
  .replace(/\s*<link rel="manifest"[^>]*>/, '')
  .replace(/\s*<link rel="apple-touch-icon"[^>]*>/, '')
  .replace(/\s*<meta name="apple-mobile-web-app-[^>]*>/g, '');
if (html === avant || !html.includes('data-plateforme="android"')) throw new Error('index.html : balise <html lang="fr"> introuvable');
writeFileSync(join(www, 'index.html'), html);
console.log(`www/ prêt : ${FICHIERS.length} fichiers, ${DOSSIERS.join(', ')}, index.html marqué android`);
