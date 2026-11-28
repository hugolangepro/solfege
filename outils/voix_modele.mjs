// Fabrique la voix livrée d'un vocabulaire (voix-<vocab>.json) à partir de séries enregistrées par l'écran d'enregistrement
// (fichiers hors dépôt) : node outils/voix_modele.mjs commandes|accords|gammes sortie.json serie1.wav …
// sources : instants des séries, pour ne pas compter deux fois une série déjà apprise sur l'appareil.
// Affiche ce que vaut la reconnaissance : chaque exemple contre tous les autres, et chaque série contre les autres.
import fs from 'node:fs';
import { Voix, traits, apprendre, emballer, deballer } from '../noms.js';
import { ACCORDS, GAMMES } from '../chant.js';
const COMMANDES = ['encore', 'suivant', 'réponse', 'stop', 'chant', 'reconnaissance', 'intervalles', 'accords', 'gammes'];
const CLASSE = {
  commandes: (m) => (COMMANDES.includes(m) ? m : m === 'écoute' ? 'reconnaissance' : -1),
  accords: (m) => (ACCORDS.find((a) => a.dit === m) || { id: -1 }).id,
  gammes: (m) => (GAMMES.find((g) => (g.dit || g.nom) === m) || { id: -1 }).id,
};
const [vocab, sortie, ...fichiers] = process.argv.slice(2);
const classe = CLASSE[vocab];
if (!classe) { console.error('vocabulaire : commandes, accords ou gammes'); process.exit(1); }
const sources = [];
const series = fichiers.map((f) => {
  const raw = fs.readFileSync(f), bl = {};
  for (let pos = 12; pos + 8 <= raw.length;) { const n = raw.readUInt32LE(pos + 4); bl[raw.toString('latin1', pos, pos + 4)] = raw.subarray(pos + 8, pos + 8 + n); pos += 8 + n + (n & 1); }
  const meta = JSON.parse(bl.sLFG.toString('utf8')), x = Float32Array.from(new Int16Array(bl.data.buffer, bl.data.byteOffset, bl.data.length / 2), (v) => v / 32768);
  let cr = 0; for (const v of x) cr = Math.max(cr, Math.abs(v));
  sources.push(meta.at);
  const mots = [...new Set(meta.phrases.map((q) => q[1]))], inconnus = mots.filter((m) => classe(m) === -1);
  const ex = apprendre([x], meta.phrases.map(([ms, mot]) => [ms, classe(mot)]), meta.periode || 2500);
  console.log(`${f.split('/').pop()} · ${meta.micro && meta.micro.nom} · ${meta.rate} Hz · app ${meta.app} · installée ${meta.installee} · crête ${cr.toFixed(2)} · ${(x.length / 16000).toFixed(0)} s · ${ex.length} mots sur ${meta.phrases.length}, ${mots.length} différents${inconnus.length ? ' · inconnus : ' + inconnus.join(', ') : ''}`);
  return ex.map((q) => ({ cls: q.cls, t: emballer(q.c) }));
});
const F = series.map((s) => s.map((q) => ({ cls: q.cls, f: traits(deballer(q.t)) })));
const tous = F.flat(), v = new Voix(tous).verifier();
console.log(`chaque exemple contre tous les autres : ${v.ok} / ${v.n} · plus grand score d'un mot retrouvé ${v.loin.toFixed(2)}`);
// erreurs détaillées, exemple par exemple
const err = {};
tous.forEach((e, i) => { const r = new Voix(tous).classer(e.f, i); if (r.cls !== e.cls) err[`${e.cls} → ${r.cls}`] = (err[`${e.cls} → ${r.cls}`] || 0) + 1; });
if (Object.keys(err).length) console.log('confusions :', JSON.stringify(err));
if (sortie !== '-') {
  fs.writeFileSync(sortie, JSON.stringify({ v: 1, fait: new Date().toISOString().slice(0, 10), vocab, sources, loin: Math.round(v.loin * 100) / 100, g: series.flat().map((q) => [q.cls, q.t]) }));
  console.log(`${sortie} : ${series.flat().length} exemples, ${fs.statSync(sortie).size} octets`);
}
