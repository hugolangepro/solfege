// Chant : intervalles, notes sur la portée, accords. Tirage des exercices et jugement de la note tenue.
// Sans accès à la page ni au son : tout se teste sous Node.
import { centsToClass } from './pitch.js';

// Notes naturelles en clé de sol : position 0 sur la ligne du bas (mi), +1 par degré ; do sous la portée = −2.
const SEMIS = [0, 2, 4, 5, 7, 9, 11];
export const midiOf = (p) => { const d = p + 2; return 60 + 12 * Math.floor(d / 7) + SEMIS[((d % 7) + 7) % 7]; };

// Les onze intervalles, par nombre de demi-tons. À l'écran, toujours `court` (notation standard) ; `nom` sert aux lecteurs d'écran
// et à l'écran d'enregistrement, où l'on lit le mot à prononcer. deg = nombre de degrés franchis sur la portée (le triton s'écrit des deux façons).
export const INTERVALLES = [null,
  { nom: 'seconde mineure', court: '2m', deg: [1] }, { nom: 'seconde majeure', court: '2M', deg: [1] },
  { nom: 'tierce mineure', court: '3m', deg: [2] }, { nom: 'tierce majeure', court: '3M', deg: [2] },
  { nom: 'quarte', court: '4', deg: [3] }, { nom: 'triton', court: 'TT', deg: [3, 4], masc: true },
  { nom: 'quinte', court: '5', deg: [4] }, { nom: 'sixte mineure', court: '6m', deg: [5] }, { nom: 'sixte majeure', court: '6M', deg: [5] },
  { nom: 'septième mineure', court: '7m', deg: [6] }, { nom: 'septième majeure', court: '7M', deg: [6] }];
export const sensDe = (st, sens) => (sens > 0 ? 'montant' : 'descendant') + (INTERVALLES[st].masc ? '' : 'e');

// Accords : demi-tons au-dessus de la fondamentale, et suffixe du chiffrage dans l'écriture du jazz : – pour mineur,
// ∆ pour la septième majeure. mineur = la fondamentale s'écrit comme dans une tonalité mineure. Une seule liste pour tous
// les exercices. dit = ce qu'on prononce pour répondre (et que l'écran d'enregistrement affiche) ; parle = ce que dit la voix de l'app.
export const ACCORDS = [
  { id: 'maj', tons: [0, 4, 7], signe: '', nom: 'majeur', dit: 'majeur', parle: 'majeur' },
  { id: 'min', tons: [0, 3, 7], signe: '–', nom: 'mineur', dit: 'mineur', parle: 'mineur', mineur: true },
  { id: 'aug', tons: [0, 4, 8], signe: '+', nom: 'augmenté', dit: 'augmenté', parle: 'augmenté' },
  { id: 'dim', tons: [0, 3, 6], signe: '°', nom: 'diminué (triade)', dit: 'triade diminuée', parle: 'triade diminuée', mineur: true },
  { id: 'sus4', tons: [0, 5, 7], signe: 'sus4', dit: 'sus 4', parle: 'sus quatre' },
  { id: 'm7', tons: [0, 3, 7, 10], signe: '–7', dit: 'mineur 7', parle: 'mineur sept', mineur: true },
  { id: 'maj7', tons: [0, 4, 7, 11], signe: '∆7', dit: 'maj 7', parle: 'majeur sept' },
  { id: '7', tons: [0, 4, 7, 10], signe: '7', dit: '7', parle: 'sept' },
  { id: 'mMaj7', tons: [0, 3, 7, 11], signe: '–∆7', dit: 'mineur maj 7', parle: 'mineur majeur sept', mineur: true },
  { id: '6', tons: [0, 4, 7, 9], signe: '6', dit: '6', parle: 'six' },
  // semi-diminué = mineur 7 bémol 5 ; diminué = septième diminuée, la ♭♭7 sonnant comme une 6 (d'où « mineur 6 bémol 5 »)
  { id: 'm7b5', tons: [0, 3, 6, 10], signe: 'ø7', nom: 'semi-diminué', dit: 'semi-diminué', parle: 'semi-diminué', mineur: true },
  { id: 'dim7', tons: [0, 3, 6, 9], signe: '°7', nom: 'diminué', dit: 'diminué', parle: 'diminué', mineur: true },
  // Accords du jazz (6 décembre) : extensions et altérations, écrites au-dessus de l'octave (♭9 = 13, 9 = 14, ♯9 = 15,
  // ♯11 = 18, ♭13 = 20). jazz = proposé dans les réglages, pas coché d'office, sans voix enregistrée (pas en mains libres).
  // 7alt : sans quinte juste, avec ♯9 et ♭13 — les altérations que seule la gamme altérée contient toutes.
  { id: 'm6', tons: [0, 3, 7, 9], signe: '–6', dit: 'mineur 6', parle: 'mineur six', mineur: true, jazz: true },
  { id: 'm9', tons: [0, 3, 7, 10, 14], signe: '–9', dit: 'mineur 9', parle: 'mineur neuf', mineur: true, jazz: true },
  { id: '9', tons: [0, 4, 7, 10, 14], signe: '9', dit: '9', parle: 'neuf', jazz: true },
  { id: '7sus4', tons: [0, 5, 7, 10], signe: '7sus4', dit: '7 sus 4', parle: 'sept sus quatre', jazz: true },
  { id: '7b9', tons: [0, 4, 7, 10, 13], signe: '7♭9', dit: '7 bémol 9', parle: 'sept bémol neuf', jazz: true },
  { id: '7s9', tons: [0, 4, 7, 10, 15], signe: '7♯9', dit: '7 dièse 9', parle: 'sept dièse neuf', jazz: true },
  { id: '7s11', tons: [0, 4, 7, 10, 18], signe: '7♯11', dit: '7 dièse 11', parle: 'sept dièse onze', jazz: true },
  { id: '7b13', tons: [0, 4, 7, 10, 20], signe: '7♭13', dit: '7 bémol 13', parle: 'sept bémol treize', jazz: true },
  { id: '7s5', tons: [0, 4, 8, 10], signe: '7♯5', dit: '7 dièse 5', parle: 'sept dièse cinq', jazz: true },
  { id: '7alt', tons: [0, 4, 10, 15, 20], signe: '7alt', dit: '7 altéré', parle: 'sept altéré', jazz: true },
  { id: 'maj7s11', tons: [0, 4, 7, 11, 18], signe: '∆7♯11', dit: 'maj 7 dièse 11', parle: 'majeur sept dièse onze', jazz: true },
  { id: 'maj7s5', tons: [0, 4, 8, 11], signe: '∆7♯5', dit: 'maj 7 dièse 5', parle: 'majeur sept dièse cinq', jazz: true }];
const RACINES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const RACINES_MIN = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
// Fondamentale prononcée : do, ré bémol, fa dièse…
const SOLFEGE = { C: 'do', D: 'ré', E: 'mi', F: 'fa', G: 'sol', A: 'la', B: 'si' };
export const racineParlee = (nom) => SOLFEGE[nom[0]] + (nom[1] === '♭' ? ' bémol' : nom[1] === '♯' ? ' dièse' : '');
export const racineNom = (racine, id) => (ACCORDS.find((q) => q.id === id).mineur || id === '7' && racine === 6 ? RACINES_MIN : RACINES)[racine];
// Nature de l'accord seule, sans fondamentale (reconnaissance d'accords) : le chiffrage sans la lettre ; l'accord majeur,
// qui n'a pas de signe, s'écrit « maj ».
export const natureAccord = (id) => ACCORDS.find((q) => q.id === id).signe || 'maj';
export function chiffrage(racine, id, nom = racineNom(racine, id)) {
  return nom + ACCORDS.find((q) => q.id === id).signe;
}

// Gammes et modes : demi-tons au-dessus de la tonique. Une seule liste pour tous les exercices : une gamme ajoutée ici
// apparaît dans les réglages de chacun. Deux noms peuvent désigner les mêmes notes (majeure et ionien). À l'écran : `court`,
// ou le nom du mode, déjà court.
export const gammeDit = (id) => { const g = GAMMES.find((q) => q.id === id); return g.dit || g.nom; };
export const gammeCourt = (id) => { const g = GAMMES.find((q) => q.id === id); return g.court || g.nom; };
export const GAMMES = [
  { id: 'majeure', nom: 'majeure', court: 'maj', dit: 'majeure', tons: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'mineure', nom: 'mineure', court: 'min', dit: 'mineure', tons: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'harmonique', nom: 'mineure harmonique', court: 'min harm', dit: 'mineure harmonique', tons: [0, 2, 3, 5, 7, 8, 11] },
  { id: 'pentaMaj', nom: 'pentatonique majeure', court: 'penta maj', dit: 'penta majeure', tons: [0, 2, 4, 7, 9] },
  { id: 'pentaMin', nom: 'pentatonique mineure', court: 'penta min', dit: 'penta mineure', tons: [0, 3, 5, 7, 10] },
  { id: 'ionien', nom: 'ionien', tons: [0, 2, 4, 5, 7, 9, 11], mode: true },
  { id: 'dorien', nom: 'dorien', tons: [0, 2, 3, 5, 7, 9, 10], mode: true },
  { id: 'phrygien', nom: 'phrygien', tons: [0, 1, 3, 5, 7, 8, 10], mode: true },
  { id: 'lydien', nom: 'lydien', tons: [0, 2, 4, 6, 7, 9, 11], mode: true },
  { id: 'mixolydien', nom: 'mixolydien', tons: [0, 2, 4, 5, 7, 9, 10], mode: true },
  { id: 'eolien', nom: 'éolien', tons: [0, 2, 3, 5, 7, 8, 10], mode: true },
  { id: 'locrien', nom: 'locrien', tons: [0, 1, 3, 5, 6, 8, 10], mode: true },
  // Gammes du jazz (6 décembre). Les sept modes de la mineure mélodique (ascendante), nommés comme le mode majeur dont ils
  // diffèrent d'une note : c'est l'« extension » ajoutée à un mode connu pour qu'il contienne l'accord (lydien ♭7 pour 7♯11,
  // locrien ♮2 pour un ø7 avec neuvième, mixolydien ♭13 pour 7♭13, altérée pour 7alt). Puis le cinquième mode de la mineure
  // harmonique (mixolydien ♭9 ♭13, dit phrygien dominant), les gammes symétriques (par tons, diminuées) et la gamme blues.
  { id: 'melodique', nom: 'mineure mélodique', court: 'min mél', tons: [0, 2, 3, 5, 7, 9, 11], jazz: true },
  { id: 'dorienB2', nom: 'dorien ♭2', tons: [0, 1, 3, 5, 7, 9, 10], jazz: true },
  { id: 'lydienS5', nom: 'lydien augmenté', court: 'lydien ♯5', tons: [0, 2, 4, 6, 8, 9, 11], jazz: true },
  { id: 'lydienB7', nom: 'lydien dominant', court: 'lydien ♭7', tons: [0, 2, 4, 6, 7, 9, 10], jazz: true },
  { id: 'mixoB13', nom: 'mixolydien ♭13', court: 'mixo ♭13', tons: [0, 2, 4, 5, 7, 8, 10], jazz: true },
  { id: 'locrien2', nom: 'locrien ♮2', tons: [0, 2, 3, 5, 6, 8, 10], jazz: true },
  { id: 'alteree', nom: 'altérée', tons: [0, 1, 3, 4, 6, 8, 10], jazz: true },
  { id: 'mixoB9B13', nom: 'mixolydien ♭9 ♭13 (phrygien dominant)', court: 'mixo ♭9 ♭13', tons: [0, 1, 4, 5, 7, 8, 10], jazz: true },
  { id: 'parTons', nom: 'par tons', tons: [0, 2, 4, 6, 8, 10], jazz: true },
  { id: 'dimDT', nom: 'diminuée demi-ton – ton', court: 'dim ½–1', tons: [0, 1, 3, 4, 6, 7, 9, 10], jazz: true },
  { id: 'dimTD', nom: 'diminuée ton – demi-ton', court: 'dim 1–½', tons: [0, 2, 3, 5, 6, 8, 9, 11], jazz: true },
  { id: 'blues', nom: 'blues', tons: [0, 3, 5, 6, 7, 10], jazz: true }];
// Gammes d'un accord : celles qui contiennent toutes ses notes, sur la même fondamentale. Plus l'accord est riche, moins il
// en reste : C7 en admet plusieurs, C7♯11 presque une seule. Deux gammes de mêmes notes (majeure et ionien) n'en font qu'une.
export const sansDoublon = (ids) => { const vues = new Set(); return GAMMES.filter((g) => ids.includes(g.id)).filter((g) => { const k = g.tons.join(); if (vues.has(k)) return false; vues.add(k); return true; }).map((g) => g.id); };
export function gammesPour(accord, parmi = GAMMES.map((g) => g.id)) {
  const notes = ACCORDS.find((a) => a.id === accord).tons.map((t) => t % 12);
  // La gamme ne contredit pas l'accord : pas de tierce majeure sur un accord mineur, pas de quinte juste quand l'accord
  // l'altère (♭5 ou ♯5 sans quinte juste). Sans cela les gammes de huit notes passeraient presque partout (la diminuée
  // demi-ton – ton contient les notes de C–7, avec un mi bécarre).
  const a = (x) => notes.includes(x), interdites = [...(a(3) && !a(4) ? [4] : []), ...((a(6) || a(8)) && !a(7) ? [7] : [])];
  return sansDoublon(parmi).filter((id) => { const t = GAMMES.find((g) => g.id === id).tons; return notes.every((x) => t.includes(x)) && !interdites.some((x) => t.includes(x)); });
}
// Un accord à lire, et les gammes à trouver parmi celles cochées. Un accord qu'aucune gamme cochée ne contient n'est pas tiré.
export function tirerAccordGammes(r, rnd = Math.random, prev = null) {
  const gammes = sansDoublon(r.gammes || []), types = (r.types || []).filter((id) => ACCORDS.some((a) => a.id === id) && gammesPour(id, gammes).length);
  const q = tirerAccord({ types: types.length ? types : ACCORDS.filter((a) => gammesPour(a.id).length).map((a) => a.id) }, rnd, prev);
  return { ...q, bons: gammesPour(q.id, types.length ? gammes : undefined) };
}
export const memesNotes = (a, b) => { const g = (id) => (GAMMES.find((q) => q.id === id) || { tons: [id] }).tons.join(); return g(a) === g(b); };

const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
const ivOk = (iv) => { const a = (iv || []).filter((s) => INTERVALLES[s]); return a.length ? a : [4, 7]; };
const sensOk = (r) => { const a = []; if (r.montant !== false) a.push(1); if (r.descendant) a.push(-1); return a.length ? a : [1]; };

// Un intervalle à chanter : la note de départ sonne (ref), la note à trouver est cible. Les deux tiennent entre do2 et do4 (48 à 72).
export function tirerIntervalle(r, rnd = Math.random, prev = null) {
  for (let essai = 0; ; essai++) {
    const st = pick(ivOk(r.iv), rnd), sens = pick(sensOk(r), rnd), bas = 48 + Math.floor(rnd() * (25 - st));
    const it = { st, sens, ref: sens > 0 ? bas : bas + st, cible: sens > 0 ? bas + st : bas };
    if (essai > 20 || !prev || prev.st !== it.st || prev.ref !== it.ref || prev.sens !== it.sens) return it;
  }
}

// Des notes écrites sur une portée, à chanter ou à nommer : deux au départ, jusqu'à six (r.n). Toutes restent dans l'étendue
// réglée pour la clé (r.et = [plus grave, plus aiguë] en places sur la portée ; par défaut du la grave −4 au do aigu 12). La
// première est naturelle ; chaque suivante est à un intervalle tiré parmi ceux cochés et prend le bémol ou le dièse qu'il
// demande (alt = −1, 0, 1). Une étendue trop étroite pour les intervalles cochés est ignorée pour cette question. Une même place sur
// la portée ne porte pas deux altérations différentes dans la suite (il faudrait un bécarre). Si les intervalles cochés ne
// laissent pas la place d'une suite aussi longue (que des septièmes montantes), la plus longue trouvée est rendue.
export function tirerPortee(r, rnd = Math.random, prev = null, clef = 'sol', n = Math.max(2, Math.min(6, Math.round(r.n) || 2))) {
  const haut = clef === 'fa' ? (p) => midiOf(p + 2) - 24 : midiOf;      // en clé de fa, la ligne du bas est un sol
  const [lo, hi] = Array.isArray(r.et) && r.et[1] - r.et[0] >= 2 ? r.et : [-4, 12];
  let mieux = null;
  for (let essai = 0; essai < 600; essai++) {
    const p1 = lo + Math.floor(rnd() * (hi - lo + 1)), notes = [{ p: p1, alt: 0, midi: haut(p1) }], pas = [];
    for (let k = 1; k < n; k++) {
      let suite = null;
      for (let t = 0; t < 40 && !suite; t++) {
        const st = pick(ivOk(r.iv), rnd), sens = pick(sensOk(r), rnd), deg = pick(INTERVALLES[st].deg, rnd), d = notes[k - 1];
        // d'une note altérée, le degré écrit suit l'intervalle : la place sur la portée avance de `deg`, le son de `st`
        const p = d.p + sens * deg, midi = d.midi + sens * st, alt = midi - haut(p);
        if (p < lo || p > hi || Math.abs(alt) > 1) continue;
        if (r.alterations === false && alt !== 0 && essai < 400) continue;      // sans dièse ni bémol : des notes naturelles
        if (notes.some((q) => q.p === p && q.alt !== alt)) continue;
        if (k > 1 && notes[k - 2].midi === midi && t < 30) continue;            // pas d'aller-retour sur la même note, si possible
        // au-delà de deux notes, la suite tient dans une neuvième tant que c'est possible : elle reste chantable d'un trait
        if (n > 2 && essai < 300) { const ms = [...notes.map((q) => q.midi), midi]; if (Math.max(...ms) - Math.min(...ms) > 14) continue; }
        suite = { note: { p, alt, midi }, st, sens };
      }
      if (!suite) break;
      notes.push(suite.note); pas.push(suite);
    }
    if (notes.length < 2) continue;
    const it = { st: pas[0].st, sens: pas[0].sens, notes };
    if (!mieux || notes.length > mieux.notes.length) mieux = it;
    if (notes.length < n && essai < 450) continue;
    if (essai > 40 || !prev || prev.st !== it.st || prev.notes[0].p !== p1 || prev.sens !== it.sens) return mieux.notes.length > notes.length ? mieux : it;
  }
  return mieux || tirerPortee({ ...r, et: null }, rnd, prev, clef, n);
}

// Un accord : la fondamentale sonne (entre do2 et si2), les notes se chantent de bas en haut.
export function tirerAccord(r, rnd = Math.random, prev = null) {
  const types = (r.types || []).filter((id) => ACCORDS.some((a) => a.id === id));
  for (let essai = 0; ; essai++) {
    const id = pick(types.length ? types : ['maj', 'min'], rnd), racine = Math.floor(rnd() * 12);
    if (essai <= 20 && prev && prev.id === id && prev.racine === racine) continue;
    const a = ACCORDS.find((q) => q.id === id);
    return { id, racine, ref: 48 + racine, tons: a.tons.map((t) => 48 + racine + t) };
  }
}

// Une gamme : la tonique sonne (entre do2 et si2), les notes vont jusqu'à l'octave, en montant ou en descendant.
export function tirerGamme(r, rnd = Math.random, prev = null) {
  const types = (r.types || []).filter((id) => GAMMES.some((g) => g.id === id));
  for (let essai = 0; ; essai++) {
    const id = pick(types.length ? types : ['majeure'], rnd), racine = Math.floor(rnd() * 12), sens = pick(sensOk(r), rnd);
    if (essai <= 20 && prev && prev.id === id && prev.racine === racine) continue;
    const haut = [...GAMMES.find((g) => g.id === id).tons, 12].map((t) => 48 + racine + t);
    return { id, racine, sens, ref: 48 + racine, notes: sens > 0 ? haut : haut.reverse() };
  }
}

// « Couleur » d'une gamme ou d'un mode : l'accord de tonique plaqué (majeur ou mineur selon la tierce de la gamme, diminué
// pour le locrien), puis une courte mélodie au-dessus, différente à chaque écoute. La mélodie marche surtout par degrés
// conjoints, part d'une note de l'accord, passe par toutes les notes de la gamme et finit sur la tonique, que l'accord
// rejoint. Les notes qui font la couleur — celles qui distinguent la gamme du majeur ou du mineur naturel de même tierce
// (sixte majeure du dorien, seconde mineure du phrygien, quarte augmentée du lydien…), et pour le majeur et le mineur
// eux-mêmes celles qui les séparent de leurs voisins — durent deux fois plus longtemps.
// Rend les sons à jouer : [{ m: note MIDI, t: départ (s), d: durée (s), g: force }], et `fin` (s).
const REPERE = { 4: [0, 2, 4, 5, 7, 9, 11], 3: [0, 2, 3, 5, 7, 8, 10] };
const PROPRES = { majeure: [5, 11], ionien: [5, 11], mineure: [2, 8], eolien: [2, 8] };
export function couleurGamme(id, racine, rnd = Math.random) {
  const tons = GAMMES.find((g) => g.id === id).tons, n = tons.length, tierce = tons.includes(4) ? 4 : 3, quinte = tons.includes(7) ? 7 : 6;
  const propres = PROPRES[id] || tons.filter((x) => !REPERE[tierce].includes(x));
  const ech = [...tons, 12], base = 48 + racine;                              // l'accord dans l'octave du do grave, la mélodie une octave plus haut
  const departs = [tierce, quinte, 12].map((x) => ech.indexOf(x)).filter((i) => i >= 0);
  let pas = null;
  for (let essai = 0; essai < 400 && !pas; essai++) {
    const L = Math.max(9, n + 3) + Math.floor(rnd() * 3), l = [pick(departs, rnd)];
    while (l.length < L) {
      const saut = (rnd() < 0.78 ? 1 : 2) * (rnd() < 0.5 ? 1 : -1), j = l[l.length - 1] + saut;
      if (j < 0 || j > n || (l.length > 1 && j === l[l.length - 2] && rnd() < 0.7)) continue;   // pas trop d'allers-retours sur deux notes
      l.push(j);
    }
    const fin = l[L - 1], vues = new Set(l.map((i) => ech[i] % 12));
    if ((fin === 0 || fin === n) && vues.size === n) pas = l;
  }
  if (!pas) pas = [...ech.keys(), ...[...ech.keys()].reverse().slice(1)];           // secours : la gamme montée puis descendue
  const sons = [], accord = [0, tierce, quinte];
  for (const x of accord) sons.push({ m: base + x, t: 0, d: 2.6, g: 0.5 });
  let t = 0.55;
  pas.forEach((i, k) => {
    const dernier = k === pas.length - 1, long = dernier ? 1.6 : propres.includes(ech[i] % 12) ? 0.72 : 0.36;
    sons.push({ m: base + 12 + ech[i], t, d: long + 0.5, g: 0.85 });
    if (dernier) for (const x of accord) sons.push({ m: base + x, t, d: 2.2, g: 0.42 });
    t += long;
  });
  return { sons, fin: t + 0.6, dernier: t - 1.6 };
}

// Couleur 2 : la gamme entendue comme une phrase de piano, pas comme une suite de notes posées. L'accord de tonique est
// replaqué doucement sous chaque geste (les échantillons du piano durent 2,6 s : le replaquer est la seule façon de le
// faire durer). Au-dessus, trois gestes en croches régulières (0,22 s), séparés par une respiration : la gamme montée ou
// descendue, une arche, des tierces brisées, une marche par groupes de trois ou quatre, une broderie, un arpège rempli.
// Aucune note n'est allongée pour sa couleur : seule la dernière note d'un geste dure, comme une fin de phrase. La ligne
// passe par toutes les notes de la gamme, deux fois au moins par celles qui font sa couleur, déborde un peu de l'octave
// (deux notes dessous, deux dessus) et finit par degrés conjoints sur la tonique. Les notes sur le temps et les notes hautes
// sont un peu plus fortes, les attaques décalées de quelques millisecondes : assez pour ne pas sonner à la machine.
export function couleurGamme2(id, racine, rnd = Math.random) {
  const tons = GAMMES.find((g) => g.id === id).tons, n = tons.length, tierce = tons.includes(4) ? 4 : 3, quinte = tons.includes(7) ? 7 : 6;
  const propres = PROPRES[id] || tons.filter((x) => !REPERE[tierce].includes(x));
  const st = (k) => tons[((k % n) + n) % n] + 12 * Math.floor(k / n);        // degré (il peut sortir de l'octave) → demi-tons
  const bas = -2, haut = racine > 8 ? n + 1 : n + 2, base = 48 + racine;     // en haut du clavier, une note de moins : le piano enregistré s'arrête au do5
  const alea = (k) => Math.floor(rnd() * k), suite = (a, d, L) => Array.from({ length: L }, (_, i) => a + i * d);
  const i3 = tons.indexOf(tierce), i5 = tons.indexOf(quinte);
  const GESTES = [
    (a, d) => suite(a, d, 5 + alea(4)),                                                                      // la gamme
    (a, d) => { const h = 3 + alea(3); return [...suite(a, d, h + 1), ...suite(a + d * (h - 1), -d, h)]; },  // arche : aller et retour
    (a, d) => { const l = []; for (let i = 0, g = 3 + alea(2); i < g; i++) l.push(a + i * d, a + (i + 2) * d); return l; },   // tierces brisées
    (a, d) => { const l = [], t = 3 + alea(2); for (let i = 0, g = t === 3 ? 2 + alea(2) : 2; i < g; i++) l.push(...suite(a + i * d, d, t)); return l; },   // marche
    (a, d) => [a, a + d, a, a - d, a, ...suite(a + d, d, 3 + alea(3))],                                      // broderie, puis la gamme
  ];
  const dedans = (l) => l.every((k) => k >= bas && k <= haut);
  let gestes = null;
  for (let essai = 0; essai < 3000 && !gestes; essai++) {
    const l = [], types = [0, 1, 2, 3, 4];
    // premier geste : il part d'une note de l'accord (une fois sur quatre, l'arpège de l'accord puis la descente)
    const a0 = pick([0, i3, i5, n].filter((k) => k >= 0), rnd);
    if (rnd() < 0.25) l.push([0, i3, i5, n, ...suite(n - 1, -1, 3 + alea(3))].filter((k) => k >= 0));
    else l.push(GESTES[types.splice(alea(types.length), 1)[0]](a0, a0 > n / 2 ? -1 : 1));
    // deuxième geste : il repart tout près de la fin du premier, plutôt vers le milieu
    let p = l[0][l[0].length - 1];
    const a1 = p + pick([-2, -1, 1, 2], rnd), versBas = a1 > n / 2 + 1 ? 0.8 : a1 < n / 2 - 1 ? 0.2 : 0.5;
    l.push(GESTES[types.splice(alea(types.length), 1)[0]](a1, rnd() < versBas ? -1 : 1));
    // dernier geste : par degrés conjoints jusqu'à la tonique, en s'en éloignant d'abord s'il en part trop près
    p = l[1][l[1].length - 1];
    const T = rnd() < 0.5 ? 0 : n, a2 = p + pick([-1, 1], rnd);
    let fin;
    if (Math.abs(a2 - T) >= 3) fin = suite(a2, Math.sign(T - a2), Math.abs(a2 - T) + 1);
    else { const q = T === 0 ? 4 + alea(2) : n - 4 - alea(2), d = Math.sign(q - a2) || 1; fin = [...suite(a2, d, Math.abs(q - a2)), ...suite(q, Math.sign(T - q), Math.abs(q - T) + 1)]; }
    l.push(fin);
    const tout = l.flat(), vues = tout.map((k) => st(k) % 12);
    if (!l.every(dedans) || tout.length < 16 || tout.length > 23) continue;
    if (tout.some((k, i) => i && k === tout[i - 1])) continue;                 // pas de note répétée
    if (new Set(vues).size !== n || propres.some((x) => vues.filter((v) => v === x).length < 2)) continue;
    gestes = l;
  }
  if (!gestes) gestes = [suite(0, 1, n + 1), suite(n - 1, -1, n), suite(1, 1, n), suite(n - 1, -1, n)];   // secours : la gamme, deux fois
  const PAS = 0.22, accord = [0, tierce, quinte], sons = [];
  let t = 0.6, dernier = 0;
  for (const x of accord) sons.push({ m: base + x, t: 0, d: 2.6, g: 0.5 });
  gestes.forEach((g, gi) => {
    const ultime = gi === gestes.length - 1;
    if (gi) for (const x of accord) sons.push({ m: base + x, t, d: 2.6, g: 0.28 });
    g.forEach((k, i) => {
      const fin = i === g.length - 1, tenue = fin ? (ultime ? 1.6 : 2 * PAS) : PAS;
      const force = (0.6 + 0.2 * (k - bas) / (haut - bas) + (i % 2 ? 0 : 0.06)) * (fin && !ultime ? 0.9 : 1);
      if (fin && ultime) { dernier = t; for (const x of accord) sons.push({ m: base + x, t, d: 2.4, g: 0.4 }); }
      sons.push({ m: base + 12 + st(k), t: t + (i && !(fin && ultime) ? (rnd() - 0.5) * 0.014 : 0), d: tenue + 0.3, g: Math.round(force * 100) / 100 });
      t += tenue + (fin && !ultime ? PAS : 0);                               // respiration entre deux gestes
    });
  });
  return { sons, fin: t + 0.6, dernier, gestes };
}

// Jugement d'une note chantée, sans chronomètre. Chaque appel reçoit une mesure de hauteur (toutes les 10 ms).
// La note compte quand la voix tient `holdMs` dans la bande de ±`tol` cents autour de la cible, à l'octave près :
// on écarte les `skipMs` premières millisecondes d'une émission (la voix cherche), on juge la médiane (le vibrato passe),
// et on demande une hauteur stable (un glissando qui traverse la bande ne compte pas).
// Une autre note, tenue `fauxMs` à `fauxCents` au moins de la cible, est signalée : l'app fait alors reprendre du début.
export class Hold {
  constructor({ tol = 50, holdMs = 700, skipMs = 150, clarity = 0.75, rmsMin = 0.002, hopMs = 10, spread = 80, fauxMs = 500, fauxCents = 75 } = {}) {
    Object.assign(this, { tol, holdMs, skipMs, clarity, rmsMin, hopMs, spread, fauxMs, fauxCents });
    this.reset();
  }
  reset() { this.run = []; this.gap = 0; this.last = null; }
  // Rend { cents, voiced, done, median, part, faux } : cents = écart à la cible replié à l'octave, null si la voix ne chante pas ;
  // part = part de la tenue déjà faite dans la bande (0 à 1), pour l'affichage ; faux = écart d'une autre note tenue, sinon null.
  push({ f0, clarity, rms }, midi) {
    const voiced = f0 > 0 && clarity >= this.clarity && rms >= this.rmsMin;
    if (!voiced) {
      if (++this.gap > 3) this.run = [];                        // plus de 30 ms sans voix : l'émission est finie
      return { cents: null, voiced: false, done: false, median: null, part: 0, faux: null };
    }
    const c = centsToClass(f0, midi);
    if (this.last !== null && this.gap <= 3 && Math.abs(c - this.last) > 150) this.run = [];   // saut de hauteur : nouvelle note
    this.gap = 0; this.last = c; this.run.push(c);
    const skip = Math.round(this.skipMs / this.hopMs), need = Math.round(this.holdMs / this.hopMs);
    let done = false, median = null, n = 0;
    for (let i = this.run.length - 1; i >= skip && Math.abs(this.run[i]) <= this.tol; i--) n++;
    if (this.run.length >= skip + need) {
      const w = this.run.slice(-need).sort((a, b) => a - b);
      median = w[w.length >> 1];
      const lo = w[Math.floor(0.1 * (w.length - 1))], hi = w[Math.ceil(0.9 * (w.length - 1))];
      done = Math.abs(median) <= this.tol && hi - lo <= this.spread;
    }
    // autre note tenue : hauteur stable loin de la cible (les écarts sont comparés autour du dernier, pour passer le repli à ±600)
    let faux = null;
    const nf = Math.round(this.fauxMs / this.hopMs);
    if (!done && this.run.length >= skip + nf) {
      const w = this.run.slice(-nf).map((v) => ((v - c + 1800) % 1200) - 600).sort((a, b) => a - b);
      const med = c + w[w.length >> 1], lo = w[Math.floor(0.1 * (w.length - 1))], hi = w[Math.ceil(0.9 * (w.length - 1))];
      if (Math.abs(med) >= this.fauxCents && hi - lo <= this.spread) faux = med;
    }
    return { cents: c, voiced: true, done, median, part: Math.min(1, n / need), faux };
  }
}
