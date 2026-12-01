// Que vaut la classe « rien » (voix-rien.json) ? Pour chaque vocabulaire livré : les vrais mots passent-ils encore (chaque
// exemple contre tous les autres), et des sons jamais appris sont-ils pris pour un mot ? Bruits : dossier de sons 16 kHz en
// flottants (ESC-50, évaluation seulement, jamais appris ni livré) ; piano et voix chantée : d'autres tirages que ceux livrés.
// node outils/voix_rien_eval.mjs dossier_bruits dossier_piano_f32
import fs from 'node:fs';
import { Voix, RIEN, Ecoute, traits, deballer, emballer } from '../noms.js';
const [dirBruits, dirPiano] = process.argv.slice(2), ici = new URL('..', import.meta.url).pathname;
const f32 = (f) => { const b = fs.readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const enonces = (x) => { const e = new Ecoute(), l = []; e.onEnonce = (u) => l.push(u); for (let i = 0; i < x.length; i += 1024) e.push(x.subarray(i, i + 1024)); return l.filter((u) => u.t1 - u.t0 <= 2.5 && u.c.length >= 20).map((u) => traits(deballer(emballer(u.c)))); };
let g0 = 99; const rnd = () => { g0 = (g0 * 16807) % 2147483647; return g0 / 2147483647; };
const bruits = fs.readdirSync(dirBruits).filter((n) => n.startsWith('esc_')).flatMap((n) => enonces(f32(dirBruits + '/' + n)));
const P = fs.readdirSync(dirPiano).filter((n) => n.endsWith('.f32')).map((n) => f32(dirPiano + '/' + n)), piano = [], chant = [];
for (let k = 0; k < 40; k++) {
  const a = P[(k * 5 + 2) % P.length], b = P[(k * 7 + 3) % P.length], x = new Float32Array(16000 * 4), niv = 0.04 + 0.3 * rnd(), pas = 0.5 + 0.3 * rnd();
  for (let i = 0; i < x.length; i++) x[i] = (rnd() - 0.5) * 0.001;
  for (const [p, t] of [[a, 1], [b, 1 + pas]]) for (let i = 0; i < 1.1 * 16000 && i < p.length; i++) x[Math.round(t * 16000) + i] += p[i] * niv * (i > 0.85 * 16000 ? (1.1 * 16000 - i) / (0.25 * 16000) : 1);
  piano.push(...enonces(x));
  const y = new Float32Array(16000 * 4); let ph = 0; const m1 = 50 + (k % 13), m2 = m1 + 2 + (k % 7), ph0 = rnd() * 6;
  for (let i = 0; i < y.length; i++) y[i] = (rnd() - 0.5) * 0.001;
  for (let i = 0; i < 1.6 * 16000; i++) { const t = i / 16000, m = t < 0.7 ? m1 : m2, c = 25 * Math.sin(2 * Math.PI * 6 * t + ph0); ph += 2 * Math.PI * 440 * 2 ** ((m - 69 + c / 100) / 12) / 16000;
    let v = 0; for (let h = 1; h <= 7; h++) v += Math.sin(h * ph) / h ** 1.4; y[16000 + i] += 0.1 * v * Math.min(1, t / 0.04) * Math.min(1, (1.6 - t) / 0.1); }
  chant.push(...enonces(y));
}
const rien = JSON.parse(fs.readFileSync(ici + 'voix-rien.json', 'utf8'));
const SOURCES = { noms: ['commandes', 'gammes', 'syllabes', 'piano', 'fin', 'chant'], commandes: ['piano', 'fin', 'chant'], accords: ['commandes', 'noms', 'syllabes', 'piano', 'fin', 'chant'], gammes: ['commandes', 'noms', 'syllabes', 'piano', 'fin', 'chant'] };
for (const [id, fichier] of [['noms', 'noms.json'], ['commandes', 'voix-commandes.json'], ['accords', 'voix-accords.json'], ['gammes', 'voix-gammes.json']]) {
  const livre = JSON.parse(fs.readFileSync(ici + fichier, 'utf8')), mots = livre.g.map(([cls, t]) => ({ cls, f: traits(deballer(t)) })), seuil = 1.08 * livre.loin;
  const refus = rien.g.filter(([s]) => SOURCES[id].includes(s)).map(([, t]) => ({ cls: RIEN, f: traits(deballer(t)) }));
  for (const [nom, ex] of [['sans', mots], ['avec « rien »', [...mots, ...refus]]]) {
    const v = new Voix(ex), ok = (r) => r.cls !== RIEN && r.dist <= seuil && r.autre >= 1.03 * r.dist;
    let j = 0, fx = 0; const t0 = Date.now();
    mots.forEach((e, i) => { const r = v.classer(e.f, i); if (ok(r)) { if (r.cls === e.cls) j++; else fx++; } });
    const ms = (Date.now() - t0) / mots.length;
    console.log(`${id} ${nom} : vrais mots ${j} justes, ${fx} faux, ${mots.length - j - fx} écartés sur ${mots.length} | pris pour un mot : bruits ${bruits.filter((f) => ok(v.classer(f))).length}/${bruits.length}, piano ${piano.filter((f) => ok(v.classer(f))).length}/${piano.length}, voix chantée ${chant.filter((f) => ok(v.classer(f))).length}/${chant.length} | ${ms.toFixed(0)} ms par son`);
  }
}
