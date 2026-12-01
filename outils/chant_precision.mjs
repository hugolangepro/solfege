// Quelle tolérance pour le chant ? Des voix de synthèse (harmoniques, vibrato, tremblement, attaque par en dessous, souffle)
// passent par la vraie chaîne (hauteur, puis tenue) pour chaque bande : la note est-elle validée, en combien de temps, et
// une note fausse l'est-elle aussi ? node outils/chant_precision.mjs
import { Pitch } from '../pitch.js';
import { Hold } from '../chant.js';
let g = 11; const rnd = () => { g = (g * 16807) % 2147483647; return g / 2147483647; }, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
// une note chantée 4 s : biais (cents), vibrato (± cents, 5,5 Hz), dérive lente (± cents), attaque 150 cents sous la note sur 0,25 s
function voix(midi, { biais = 0, vib = 20, derive = 8, snr = 25 }) {
  const sr = 16000, N = 4 * sr, x = new Float32Array(N), ph0 = rnd() * 6.28, d1 = rnd() * 6.28;
  let ph = 0;
  for (let i = 0; i < N; i++) {
    const t = i / sr, c = biais + vib * Math.sin(2 * Math.PI * 5.5 * t + ph0) * Math.min(1, t / 0.6) + derive * Math.sin(2 * Math.PI * 0.4 * t + d1) - 150 * Math.max(0, 1 - t / 0.25);
    ph += 2 * Math.PI * 440 * 2 ** ((midi - 69 + c / 100) / 12) / sr;
    let v = 0; for (let h = 1; h <= 6; h++) v += Math.sin(h * ph) / h ** 1.2;
    x[i] = 0.12 * v * Math.min(1, t / 0.05) + gauss() * 0.12 * 10 ** (-snr / 20);
  }
  return x;
}
function essai(x, midi, tol) {
  const P = new Pitch({ win: 1024 }), H = new Hold({ tol, holdMs: 700, fauxCents: tol + 25 });
  let fait = null, faux = null, med = null;
  P.onPitch = (q) => { if (fait !== null) return; const r = H.push(q, midi); if (r.done) { fait = P.time(q.frame ?? P.frame); med = r.median; } else if (r.faux !== null && faux === null) faux = P.time(q.frame ?? P.frame); };
  for (let i = 0; i < x.length; i += 160) P.push(x.subarray(i, i + 160));
  return { fait, faux, med };
}
const CAS = [
  ['juste, vibrato ±20', { biais: 0, vib: 20 }], ['tierce pure (−14), vibrato ±20', { biais: -14, vib: 20 }], ['juste, grand vibrato ±40', { biais: 0, vib: 40 }],
  ['juste, voix instable (dérive ±20, vibrato ±25)', { biais: 0, vib: 25, derive: 20 }], ['juste, bruit fort (rapport 10 dB)', { biais: 0, vib: 20, snr: 10 }],
  ['20 cents trop bas', { biais: -20 }], ['30 cents trop bas', { biais: -30 }], ['40 cents trop bas', { biais: -40 }], ['45 cents trop bas (« plutôt tierce mineure »)', { biais: -45 }],
  ['60 cents trop bas', { biais: -60 }], ['un demi-ton trop bas (tierce mineure)', { biais: -100 }],
];
const TOLS = [50, 35, 25, 20];
console.log('validée sur 40 notes (délai médian) par bande :'.padEnd(52) + TOLS.map((t) => `±${t}`.padStart(16)).join(''));
for (const [nom, o] of CAS) {
  let l = nom.padEnd(52);
  for (const tol of TOLS) {
    let n = 0; const d = []; let fx = 0;
    for (let k = 0; k < 40; k++) { const midi = 48 + (k % 20), r = essai(voix(midi, o), midi, tol); if (r.fait !== null) { n++; d.push(r.fait); } else if (r.faux !== null) fx++; }
    d.sort((a, b) => a - b);
    l += `${n}/40${n ? ` (${d[d.length >> 1].toFixed(1)} s)` : fx ? ' faux:' + fx : ''}`.padStart(16);
  }
  console.log(l);
}
// mesure seule : erreur de la hauteur mesurée sur une note droite, sans vibrato
{ const e = []; for (let k = 0; k < 40; k++) { const midi = 48 + (k % 20), r = essai(voix(midi, { biais: 0, vib: 0, derive: 0 }), midi, 50); if (r.med !== null) e.push(Math.abs(r.med)); } e.sort((a, b) => a - b);
  console.log(`erreur de mesure sur une note droite : médiane ${e[e.length >> 1].toFixed(1)} cent, maximum ${e[e.length - 1].toFixed(1)} cents (${e.length} notes)`); }
