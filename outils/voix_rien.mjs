// Fabrique voix-rien.json : des exemples de ce qui n'est PAS un mot attendu, pour que l'app n'y entende pas une réponse.
// Un son dont le plus proche voisin est un de ces exemples est ignoré. Sources, chacune étiquetée (un vocabulaire ne prend que
// celles qui ne peuvent pas se confondre avec ses propres mots) :
//   commandes, accords, gammes, noms : les mots d'Hugo des autres vocabulaires (séries enregistrées, fichiers hors dépôt) ;
//   syllabes : des noms de notes dits par Hugo (son 16 kHz en flottants, hors dépôt) ;
//   piano, fin : deux notes du piano de l'app captées par le micro, entières et sans leur début ;
//   chant : une ou deux notes fredonnées (synthèse).
// node outils/voix_rien.mjs sortie.json dossier_piano_f32 syllabes.f32 commandes.wav accords.wav gammes.wav noms.wav
import fs from 'node:fs';
import { Ecoute, emballer } from '../noms.js';
const [sortie, dirPiano, fSyll, ...series] = process.argv.slice(2);
const lire = (f) => {
  const raw = fs.readFileSync(f), bl = {};
  for (let pos = 12; pos + 8 <= raw.length;) { const n = raw.readUInt32LE(pos + 4); bl[raw.toString('latin1', pos, pos + 4)] = raw.subarray(pos + 8, pos + 8 + n); pos += 8 + n + (n & 1); }
  return { meta: JSON.parse(bl.sLFG.toString('utf8')), x: Float32Array.from(new Int16Array(bl.data.buffer, bl.data.byteOffset, bl.data.length / 2), (v) => v / 32768) };
};
const f32 = (f) => { const b = fs.readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const enonces = (x) => { const e = new Ecoute(), l = []; e.onEnonce = (u) => l.push(u); for (let i = 0; i < x.length; i += 1024) e.push(x.subarray(i, i + 1024)); return l.filter((u) => u.t1 - u.t0 <= 2.5 && u.c.length >= 20); };
let g0 = 5; const rnd = () => { g0 = (g0 * 16807) % 2147483647; return g0 / 2147483647; };
const g = [], compte = {};
const ajoute = (source, us, max = 1e9) => { const pas = Math.max(1, us.length / max); for (let i = 0, k = 0; Math.round(i) < us.length && k < max; i += pas, k++) { g.push([source, emballer(us[Math.round(i)].c)]); compte[source] = (compte[source] || 0) + 1; } };
for (const f of series) { const s = lire(f); ajoute(s.meta.vocabulaire || 'noms', enonces(s.x), 48); }
ajoute('syllabes', enonces(f32(fSyll)), 40);
const P = fs.readdirSync(dirPiano).filter((n) => n.endsWith('.f32')).map((n) => f32(dirPiano + '/' + n)), piano = [], fin = [];
for (let k = 0; k < 28; k++) {
  const a = P[k % P.length], b = P[(k * 3 + 1) % P.length], x = new Float32Array(16000 * 4), niv = 0.05 + 0.25 * rnd(), pas = [0.4, 0.6, 0.9][k % 3];
  for (let i = 0; i < x.length; i++) x[i] = (rnd() - 0.5) * 0.001;
  for (const [p, t] of [[a, 1], [b, 1 + pas]]) for (let i = 0; i < 1.1 * 16000 && i < p.length; i++) x[Math.round(t * 16000) + i] += p[i] * niv * (i > 0.85 * 16000 ? (1.1 * 16000 - i) / (0.25 * 16000) : 1);
  const us = enonces(x), coupe = 1 + pas + 0.25;
  piano.push(...us);
  fin.push(...us.filter((u) => u.t1 > coupe + 0.25).map((u) => ({ ...u, c: u.c.slice(Math.max(0, Math.ceil((coupe - (u.t0 - 0.08)) * 100))) })).filter((u) => u.c.length >= 25));
}
ajoute('piano', piano, 24); ajoute('fin', fin, 24);
const chant = [];
for (let k = 0; k < 36; k++) {
  const x = new Float32Array(16000 * 4); let ph = 0;
  for (let i = 0; i < x.length; i++) x[i] = (rnd() - 0.5) * 0.001;
  const m1 = 45 + (k % 17), m2 = m1 + 1 + (k % 9), ph0 = rnd() * 6, une = k % 3 === 0, long = une ? 0.8 : 2;
  for (let i = 0; i < long * 16000; i++) { const t = i / 16000, m = une || t < 0.9 ? m1 : m2, c = 20 * Math.sin(2 * Math.PI * 5.5 * t + ph0); ph += 2 * Math.PI * 440 * 2 ** ((m - 69 + c / 100) / 12) / 16000;
    let v = 0; for (let h = 1; h <= 8; h++) v += Math.sin(h * ph) / h ** (1 + 0.5 * (k % 3)); x[16000 + i] += 0.1 * v * Math.min(1, t / 0.05) * (!une && t > 0.8 && t < 0.9 ? 0.15 : 1) * Math.min(1, (long - t) / 0.1); }
  chant.push(...enonces(x));
}
ajoute('chant', chant, 30);
fs.writeFileSync(sortie, JSON.stringify({ v: 1, fait: new Date().toISOString().slice(0, 10), g }));
console.log(`${sortie} : ${g.length} exemples (${Object.entries(compte).map(([k, n]) => `${k} ${n}`).join(', ')}), ${fs.statSync(sortie).size} octets`);
