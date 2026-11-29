// L'app peut-elle apprendre seule de ses propres réponses ? Simulation sur des séries enregistrées (fichiers hors dépôt) :
//   node outils/voix_continu_eval.mjs serie1.wav serie2.wav serie3.wav        (PART=0.75 : part de la série « jouée »)
// Pour chaque série b : la voix de départ = les autres séries ; le début de b est « joué » comme des réponses d'exercice (un
// énoncé reconnu comme le nom attendu devient un exemple) ; la fin de b (même micro, même jour) mesure avant et après.
// Résultat du 29 novembre 2026, trois séries d'intervalles d'Hugo : apprendre au fil de l'eau dégrade (56 → 55 justes sur 61,
// 0 → 3 faux : les noms qui reçoivent des exemples du jour attirent les autres) ; apprendre par jeux complets (un exemple de
// chaque nom à la fois) ne dégrade pas et corrige 2 énoncés écartés sur 30. Gain trop faible et trop peu mesuré pour être
// livré : l'app garde le son des séances, et la reconnaissance est réentraînée hors ligne, vérifiée avant d'être publiée.
import fs from 'node:fs';
import { Voix, traits, apprendre, emballer, deballer } from '../noms.js';
const lire = (f) => {
  const raw = fs.readFileSync(f), bl = {};
  for (let pos = 12; pos + 8 <= raw.length;) { const n = raw.readUInt32LE(pos + 4); bl[raw.toString('latin1', pos, pos + 4)] = raw.subarray(pos + 8, pos + 8 + n); pos += 8 + n + (n & 1); }
  const meta = JSON.parse(bl.sLFG.toString('utf8')), x = Float32Array.from(new Int16Array(bl.data.buffer, bl.data.byteOffset, bl.data.length / 2), (v) => v / 32768);
  const mots = [...new Set(meta.phrases.map((q) => q[1]))];
  return { nom: (meta.micro && meta.micro.nom) || '?', ex: apprendre([x], meta.phrases.map(([ms, m]) => [ms, mots.indexOf(m)]), meta.periode || 2500).map((q) => ({ mot: mots[q.cls], f: traits(deballer(emballer(q.c))) })) };
};
const S = process.argv.slice(2).map(lire);
const tous = [...new Set(S.flatMap((s) => s.ex.map((e) => e.mot)))];
for (const s of S) for (const e of s.ex) e.cls = tous.indexOf(e.mot);
const mesurer = (voix, seuil, test) => { let ok = 0, faux = 0, rejet = 0; for (const e of test) { const r = voix.classer(e.f); if (!(r.dist <= seuil && r.autre >= 1.03 * r.dist)) rejet++; else if (r.cls === e.cls) ok++; else faux++; } return [ok, faux, rejet, test.length]; };
const REGLES = {
  'marge 1,12, 5 par nom': { marge: 1.12, max: 5 },
  'marge 1,12, 2 par nom': { marge: 1.12, max: 2 },
  'marge 1,25, 3 par nom': { marge: 1.25, max: 3 },
  'jeux complets (un exemple de chaque nom à la fois), marge 1,03': { marge: 1.03, max: 5, jeu: true },
  'jeux complets, marge 1,12': { marge: 1.12, max: 5, jeu: true },
};
for (const [nom, R] of Object.entries(REGLES)) {
  const T0 = [0, 0, 0, 0], T1 = [0, 0, 0, 0]; let appris = 0;
  for (let b = 0; b < S.length; b++) {
    const base = S.filter((_, i) => i !== b).flatMap((s) => s.ex.map((e) => ({ cls: e.cls, f: e.f })));
    const v0 = new Voix(base.slice()), seuil = 1.08 * v0.verifier().loin;
    const moitie = Math.round(S[b].ex.length * (+process.env.PART || 0.5)), flux = S[b].ex.slice(0, moitie), test = S[b].ex.slice(moitie);
    const m0 = mesurer(v0, seuil, test);
    const voix = new Voix(base.slice()), auto = [], attente = new Map();
    for (const e of flux) {
      const r = voix.classer(e.f);
      if (!(r.dist <= seuil && r.autre >= 1.03 * r.dist) || r.cls !== e.cls || r.autre < R.marge * r.dist) continue;
      if (R.dur && r.dist < R.dur * seuil) continue;
      const ex = { cls: e.cls, f: e.f };
      if (R.jeu) {
        attente.set(e.cls, ex);
        if (attente.size === tous.length) { for (const q of attente.values()) { voix.ex.push(q); appris++; } attente.clear(); }
        continue;
      }
      voix.ex.push(ex); auto.push(ex); appris++;
      const memes = auto.filter((q) => q.cls === e.cls);
      if (memes.length > R.max) { voix.ex.splice(voix.ex.indexOf(memes[0]), 1); auto.splice(auto.indexOf(memes[0]), 1); }
    }
    const m1 = mesurer(voix, seuil, test);
    m0.forEach((v, i) => { T0[i] += v; }); m1.forEach((v, i) => { T1[i] += v; });
  }
  console.log(`${nom} : avant ${T0[0]}/${T0[3]} justes, ${T0[1]} faux, ${T0[2]} écartés → après ${T1[0]}/${T1[3]} justes, ${T1[1]} faux, ${T1[2]} écartés (${appris} appris)`);
}
