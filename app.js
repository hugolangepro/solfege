// Solfège : lecture de notes et chant, sans fin. Interface minimale.
import { loadModel, Recognizer, Resampler, Suivi, SYLLABES } from './engine.js';
import { Pitch } from './pitch.js';
import { INTERVALLES, ACCORDS, GAMMES, gammeCourt, gammeDit, memesNotes, sensDe, chiffrage, racineNom, racineParlee, tirerIntervalle, tirerPortee, tirerAccord, tirerGamme, couleurGamme, natureAccord, gammesPour, tirerAccordGammes, sansDoublon, midiOf, Hold } from './chant.js';
import { chargerPiano, jouer, couper } from './piano.js';
import { Ecoute, Voix, RIEN, traits, apprendre, emballer, deballer } from './noms.js';
import { PER, P_MIN, P_MAX, CLEFS, INK, DONE, RED, GREEN, BLUE, SOFT, LINE, r2, noteInfo, metrics, systemSVG, miniPortee, porteeChant } from './portee.js';

const VERSION = '2026-12-09.1';
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
// Version Android (la web app emballée, voir appli-android/) : sans Mains libres ni reconnaissance de mots. Le micro ne sert
// qu'au chant (hauteur de la voix, mesurée sur l'appareil) ; la lecture se fait au toucher ; le son des séances n'est ni gardé
// ni envoyé. La page de l'app porte <html data-plateforme="android"> ; ?android simule cette version dans un navigateur.
const ANDROID = params.has('android') || document.documentElement.dataset.plateforme === 'android';
let DEBUG = params.has('debug');
try { if (localStorage.getItem('solfege.debug') === '1') DEBUG = true; } catch (e) { /* stockage indisponible */ }
const TEST_MIDI = params.get('input') === 'midi';      // tests sans clavier branché
const N_SYS = 2, N_SYS_PIANO = 1;                      // portées à l'écran : deux lignes ; avec les deux clés, une seule, renouvelée par moitié
const RED_CONF = 0.9;                                  // une syllabe au moins aussi nette colore la note en rouge sans attendre la suivante
const COMMIT_MS = 2500;                                // silence après lequel une syllabe nette restée sans note compte comme réponse
const TOURNE = 2;                                      // notes lues sur une portée avant que la portée précédente soit renouvelée
// chant : durée de la note de référence, silence gardé après elle, pause avant l'exercice suivant, courbe affichée
const REF_MS = 1200, REF_TAIL_MS = 200, TRACE_S = 3;
// Réponse juste : elle passe au vert et la question suivante vient vite ; après une erreur, on laisse le temps de voir la correction.
const ENCHAINE_MS = 280, APRES_ERREUR_MS = 900;
const TOLS = [50, 35, 25], AUTRE_NOTE = 75;             // justesse au choix (± cents) ; à 75 cents et plus, c'est une autre note
// pas à tâtons : après une note tenue, la suivante doit l'être dans la tenue + CHERCHE_MS, sinon on reprend à la première
const CHERCHE_MS = 2000;
const SERIE = 2, ATTENTE_MS = 6000;                    // enregistrement : chaque nom deux fois par série ; le mot suivant vient dès que le précédent est dit
const PROMPT_MS = 2500;                                // (tests, ?periode= : un nom à intervalle fixe ; séries d'avant le 29 novembre)
const MAX_SESSIONS = 2000;                             // séances gardées sur l'appareil
const DIAG_MAX = 16000 * (+params.get('morceau') || 300);   // son gardé : par morceaux de cinq minutes

// ---------- préférences ----------
const TOUS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const prefs = {
  exo: 'notes', tenue: 700, tol: 35, courbe: true, garderSon: true, accordsVus: ACCORDS.map((a) => a.id),
  notes: { clef: 'sol', input: 'voix', sol: [-2, 10], fa: [-2, 10], pulse: false, bpm: 60, clic: false },      // pulse : lecture au tempo
  intervalles: { iv: TOUS.slice(), montant: true, descendant: true, depart: true },
  portee: { iv: TOUS.slice(), montant: true, descendant: true, n: 2, sol: [-4, 12] },      // n : notes à chanter à la suite, de 2 à 6
  accords: { types: ACCORDS.filter((a) => !a.jazz).map((a) => a.id) },
  noms: { clef: 'sol', iv: TOUS.slice(), reponse: 'voix', alterations: false, sol: [-4, 12], fa: [-4, 12] },
  gammes: { types: ['majeure', 'mineure', 'harmonique', 'pentaMaj', 'pentaMin'], montant: true, descendant: false },
  rIntervalles: { iv: TOUS.slice(), melodique: true, harmonique: false, montant: true, descendant: true, ecart: 600 },
  rAccords: { types: ACCORDS.filter((a) => !a.jazz).map((a) => a.id), plaque: true, arpege: false },
  rGammes: { types: ['majeure', 'mineure', 'harmonique', 'pentaMaj', 'pentaMin'], montant: true, descendant: false, jeu: 'gamme' },
  // Gammes d'un accord : les accords à lire (surtout à quatre sons et plus : une triade admet trop de gammes) et les gammes proposées
  rHarmonie: { types: ['m7', 'maj7', '7', 'mMaj7', 'm7b5', 'dim7', 'm6', 'm9', '9', '7b9', '7s9', '7s11', '7b13', '7s5', '7alt', 'maj7s11', 'maj7s5'],
    gammes: ['majeure', 'mineure', 'harmonique', 'dorien', 'phrygien', 'lydien', 'mixolydien', 'locrien', 'melodique', 'lydienS5', 'lydienB7', 'mixoB13', 'locrien2', 'alteree', 'mixoB9B13', 'parTons', 'dimDT', 'dimTD'] },
};
try {
  const lu = JSON.parse(localStorage.getItem('solfege.prefs') || '{}') || {};
  if (typeof lu.clef === 'string') { prefs.notes.clef = lu.clef; if (lu.input) prefs.notes.input = lu.input; }   // préférences d'avant les réglages par exercice
  for (const k of ['notes', 'intervalles', 'portee', 'accords', 'noms', 'gammes', 'rIntervalles', 'rAccords', 'rGammes', 'rHarmonie']) if (lu[k] && typeof lu[k] === 'object') Object.assign(prefs[k], lu[k]);
  if (typeof lu.tenue === 'number') prefs.tenue = lu.tenue;
  if (TOLS.includes(lu.tol)) prefs.tol = lu.tol;         // avant le 1er décembre : ±50 pour tous ; ±35 depuis, au choix
  if (typeof lu.courbe === 'boolean') prefs.courbe = lu.courbe;
  if (lu.series && typeof lu.series === 'object') prefs.series = lu.series;
  // le son des séances : un seul choix pour tous les exercices à la voix (avant le 29 novembre, réglé dans la lecture de notes)
  if (typeof lu.garderSon === 'boolean') prefs.garderSon = lu.garderSon; else if (lu.notes && lu.notes.garderSon === false) prefs.garderSon = false;
  delete prefs.notes.garderSon;
  // un accord ajouté à la liste depuis la dernière visite est coché une fois dans les exercices d'accords ; ensuite, le choix est libre
  const vus = Array.isArray(lu.accordsVus) ? lu.accordsVus : ['maj', 'min', 'aug', 'dim', 'sus4', 'm7', 'maj7', '7', 'mMaj7', '6'];
  for (const a of ACCORDS) if (!vus.includes(a.id) && !a.jazz) for (const k of ['accords', 'rAccords']) if (!prefs[k].types.includes(a.id)) prefs[k].types.push(a.id);
  delete prefs.accords.notation;
  if (['notes', 'noms', 'intervalles', 'portee', 'accords', 'gammes', 'rIntervalles', 'rAccords', 'rGammes', 'rHarmonie'].includes(lu.exo)) prefs.exo = lu.exo;
  if (prefs.rGammes.jeu === 'couleur2') prefs.rGammes.jeu = 'couleur';      // une seule couleur depuis le 7 décembre (l'ancienne « Couleur 2 »)
} catch (e) { /* préférences absentes */ }
if (ANDROID) {                                           // pas de réponse à la voix, rien du son des séances n'est gardé
  if (prefs.notes.input === 'voix') prefs.notes.input = 'touches';
  prefs.noms.reponse = 'toucher'; prefs.garderSon = false;
}
const savePrefs = () => { try { localStorage.setItem('solfege.prefs', JSON.stringify(prefs)); } catch (e) { /* stockage indisponible */ } };
const tenue = () => +params.get('tenue') || prefs.tenue;
const tolerance = () => +params.get('tol') || prefs.tol;

// ---------- icônes ----------
// Trait de 1,5 dans un carré de 24, couleur du texte : même dessin que le micro et la roue des réglages.
const svg = (corps, t = 24) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corps}</svg>`;
const tete = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="1.9" transform="rotate(-20 ${x} ${y})" fill="currentColor" stroke="none"/>`;
const ICONE = {
  ecouter: (t) => svg('<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/>', t),
  ensemble: (t) => svg(tete(10.5, 18) + tete(10.5, 13.5) + tete(10.5, 9) + '<path d="M13 18V3.5"/>', t),
  suite: (t) => svg(tete(5, 18) + tete(12, 13) + tete(19, 8), t),
  suivant: (t) => svg('<path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5"/>', t),
  progres: (t) => svg('<path d="M4 4.5v15h16"/><path d="M7.5 15.5l3.5-4 3 2.5 4.5-6.5"/>', t),
  ecouteurs: (t) => svg('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4" height="6.5" rx="1.6"/><rect x="16.5" y="14" width="4" height="6.5" rx="1.6"/>', t),
};

// ---------- état ----------
let S = null;                       // séance en cours
let AU = null;                      // son : contexte audio et micro, gardés ouverts tant qu'on reste dans les exercices
let occupe = false;                 // un démarrage est en cours
let modelP = null;                  // promesse du modèle vocal
// Le filtre « syllabe dite ou autre son » peut se tromper sur un micro qu'il ne connaît pas et écarter la voix. L'app le
// surveille (voir watchGate) ; s'il est pris en défaut sur cet appareil, il reste coupé jusqu'au prochain modèle.
let gateOff = null;                 // clé du modèle pour lequel le filtre a été coupé, ou null
try { gateOff = (JSON.parse(localStorage.getItem('solfege.gate') || 'null') || {}).model || null; } catch (e) { /* stockage indisponible */ }
const gateKey = (m) => (m.gate ? `${m.version}:${m.gate.trained}:${m.gate.tau}` : '');
const say = (t) => { $('msg').textContent = t; };
const nouvelId = (at) => at + '-' + Math.random().toString(36).slice(2, 8);
const maj = (t) => t.charAt(0).toUpperCase() + t.slice(1);

function show(view) {
  $('home').hidden = view !== 'home';
  $('page').hidden = view !== 'page';
  if (view !== 'page') $('sheet').hidden = true;
}

// ---------- son ----------
// Le micro peut être rendu (coupe) puis repris (rouvre) sans fermer le son : l'iPhone éteint son témoin orange dès que le micro
// est rendu, et le piano continue de jouer.
async function openMic(ctx, onSamples) {
  const demander = () => navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
  });
  const rendre = (st) => { try { st.getTracks().forEach((t) => t.stop()); } catch (e) { /* déjà arrêté */ } };
  let stream = await demander(), src = null;
  try {
    // la reprise peut rester en attente d'un geste : on ne l'attend pas plus d'une seconde
    if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1000))]);
    const mute = ctx.createGain();
    mute.gain.value = 0; mute.connect(ctx.destination);
    let node;
    if (ctx.audioWorklet && window.AudioWorkletNode) {
      await ctx.audioWorklet.addModule('worklet-2.js');      // nouveau nom à chaque changement de format : une page déjà ouverte garde l'ancien
      node = new AudioWorkletNode(ctx, 'tap', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
      node.port.onmessage = (e) => (e.data.x ? onSamples(e.data.x, e.data.t) : onSamples(e.data));
    } else {
      node = ctx.createScriptProcessor(1024, 1, 1);
      node.onaudioprocess = (e) => onSamples(new Float32Array(e.inputBuffer.getChannelData(0)));
    }
    node.connect(mute);
    const brancher = () => {
      src = ctx.createMediaStreamSource(stream); src.connect(node);
      const tr = stream.getAudioTracks()[0];
      if (tr) { tr.onmute = () => noter('piste du micro muette'); tr.onunmute = () => noter('piste du micro rendue'); tr.onended = () => noter('piste du micro finie'); }
    };
    brancher();
    const track = stream.getAudioTracks()[0];
    const st = track && track.getSettings ? track.getSettings() : {};
    const info = { nom: track ? track.label : '' };
    for (const k of ['sampleRate', 'channelCount', 'echoCancellation', 'noiseSuppression', 'autoGainControl']) info[k] = st[k] ?? null;
    return {
      info,
      get ouvert() { return !!stream; },
      get piste() { return stream ? stream.getAudioTracks()[0] || null : null; },
      coupe() { if (!stream) return; try { src.disconnect(); } catch (e) { /* déjà débranché */ } rendre(stream); stream = null; },
      async rouvre() { if (stream) return; stream = await demander(); brancher(); },
      stop() { if (stream) rendre(stream); stream = null; try { ctx.close(); } catch (e) { /* déjà fermé */ } },
    };
  } catch (e) { rendre(stream); throw e; }
}

// Le micro reste ouvert d'un exercice à l'autre : changer d'exercice ne redemande rien. `sink` reçoit le son à 16 kHz.
async function ouvrirSon(micro = true) {
  if (AU && AU.micro !== micro) fermerSon();              // un exercice au toucher n'ouvre pas le micro
  if (AU && AU.ctx.state !== 'closed') {
    if (AU.ctx.state !== 'running') AU.ctx.resume().catch(() => {});
    if (micro && !AU.mic.ouvert) await AU.mic.rouvre();     // rendu pendant une coupure ou les réglages
    return AU;
  }
  if (AU) AU = null;
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC({ latencyHint: 'interactive' });
  ctx.resume().catch(() => {});                           // dans le geste de l'utilisateur
  // iPhone : micro et haut-parleur ensemble, sans traitement de la voix ; sans micro, le son seul (il passe même en mode silencieux)
  try { if (navigator.audioSession) navigator.audioSession.type = micro ? 'play-and-record' : 'playback'; } catch (e) { /* réglage absent */ }
  nommer();
  if (!micro) { AU = { ctx, micro, got: true, sink: null, lag: null, mic: { info: null, ouvert: true, coupe() {}, async rouvre() {}, stop() { try { ctx.close(); } catch (e) { /* déjà fermé */ } } } }; return AU; }
  const au = { ctx, micro, rs: new Resampler(ctx.sampleRate), sink: null, got: false, lag: null, recu: 0, vu: 0 };
  ctx.onstatechange = () => noter(`contexte audio ${ctx.state}`);
  try {
    au.mic = await openMic(ctx, (x, t) => {
      au.got = true;
      const now = performance.now();
      au.recu = now;
      for (let i = 0; i < x.length; i += 8) if (x[i] > 1e-6 || x[i] < -1e-6) { au.vu = now; break; }
      // diagnostic : temps mis par un bloc de son pour aller du micro (horloge audio) jusqu'ici
      if (au.lag && t !== undefined && au.lag.length < 60000) au.lag.push(Math.max(0, ctx.currentTime - t));
      const y = au.rs.process(x);
      if (au.sink) au.sink(y);
    });
  } catch (e) { try { ctx.close(); } catch (err) { /* déjà fermé */ } throw e; }
  AU = au;
  return au;
}
// Quand le son de l'app paraît dans le lecteur de l'écran verrouillé et du centre de contrôle, il y porte le nom et l'icône de l'app.
function nommer() {
  try {
    if (!('mediaSession' in navigator) || !window.MediaMetadata) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: 'Solfège', artwork: [192, 512].map((t) => ({ src: `icons/icon-${t}.png`, sizes: `${t}x${t}`, type: 'image/png' })) });
  } catch (e) { /* lecteur absent */ }
}
function fermerSon() {
  if (!AU) return;
  AU.sink = null; AU.mic.stop(); AU = null;
  Object.assign(FUITE, { etat: '?', calmes: 0, montees: 0 });   // autre micro, autres écouteurs peut-être : à mesurer de nouveau
}
// En diagnostic, le son reçu est gardé (16 bits) ; le moteur écoute exactement ces échantillons : le rejeu hors de l'app donne le même résultat.
function garder(s, y) {
  if (s.pcmN + y.length > DIAG_MAX) { if (s.garde) ranger(s); else return y; }
  const q = Int16Array.from(y, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768))));
  s.pcm.push(q); s.pcmN += q.length;
  return Float32Array.from(q, (v) => v / 32768);
}

// ---------- démarrage et arrêt d'un exercice ----------
async function lancer(exo, opts = {}) {
  if (occupe) return;
  occupe = true; say('');
  try {
    arreter();
    if (!['enreg', 'menuML'].includes(exo)) { prefs.exo = exo; savePrefs(); }
    if (exo === 'notes') await startNotes();
    else if (exo === 'noms') await startNoms();
    else if (exo === 'enreg') await startEnreg(opts.vocab || 'noms', opts.retour, !!opts.propose);
    else if (exo === 'menuML') await startMenuML();
    else if (exo[0] === 'r') await startReco(exo, !!opts.mains);
    else await startChant(exo, !!opts.mains);
    $('result').textContent = ''; delete $('result').dataset.alerte;
    if (navigator.wakeLock && !verrou) navigator.wakeLock.request('screen').then((l) => { verrou = l; }).catch(() => {});
    if (S.kind === 'menuML') { show('home'); questionMenu(S); return; }   // le choix à la voix se fait sur l'accueil
    $('debug').hidden = !DEBUG; $('debug').textContent = '';
    $('regler').hidden = S.kind === 'enreg'; $('aides').hidden = S.kind !== 'chant';
    const pl = $('aides').querySelector('[data-h="plaque"]'), ar = $('aides').querySelector('[data-h="arpege"]');
    pl.hidden = S.exo === 'gammes'; pl.innerHTML = ICONE.ensemble();
    ar.innerHTML = S.exo === 'gammes' ? ICONE.ecouter() : ICONE.suite(); ar.setAttribute('aria-label', S.exo === 'gammes' ? 'Écouter la gamme' : 'Les notes l\'une après l\'autre');
    $('mic').hidden = direct(S) || S.input === 'toucher'; $('clavier').hidden = !(S.kind === 'notes' && S.input === 'touches'); $('mic').disabled = S.kind === 'enreg'; $('mic').setAttribute('aria-pressed', 'false'); $('mic').setAttribute('aria-label', 'Couper le micro');
    // Mains libres se prend ou se quitte dans l'exercice, quand il s'y prête ; la rangée du bas disparaît quand elle est vide.
    $('ml').hidden = ANDROID || !(ML_OK.includes(S.exo) && (S.kind === 'chant' || S.kind === 'reco')); $('ml').setAttribute('aria-pressed', String(!!S.mains));
    $('commandes').hidden = $('aides').hidden && $('mic').hidden;
    if (!S.pulse) $('pouls').hidden = true;
    show('page'); render(); ligne(); levelLoop();
    if (S && !direct(S) && S.input !== 'toucher') {
      // aucun son reçu après trois secondes : le contexte audio attend un geste, une touche sur la page le relance
      const mine = S;
      setTimeout(() => {
        if (S !== mine || !AU || AU.got) return;
        $('result').textContent = 'Le micro ne répond pas. Touche la page.'; $('result').dataset.alerte = '1';
      }, 3000);
    }
  } catch (e) {
    S = null; fermerSon(); show('home');
    if (ML && exo === 'menuML') ML = false;                 // sans micro, pas de mains libres
    majAccueil();
    say(e && e.name === 'NotAllowedError'
      ? (ANDROID ? 'Micro refusé. Autorise le micro pour Solfège dans les réglages d\'Android (Applications, Solfège, Autorisations), puis recommence.'
        : 'Micro refusé. Autorise le micro pour ce site dans les réglages du navigateur, puis recommence.')
      : 'Démarrage impossible : ' + (e && e.message ? e.message : e));
  } finally { occupe = false; }
}
let verrou = null;
// Fin de la séance en cours : elle est enregistrée, le micro reste ouvert.
function arreter() {
  if (!S) return;
  const s = S;
  s.over = true; clearTimeout(s.commitT); clearTimeout(s.nextT); clearTimeout(s.promptT); clearTimeout(s.relance);
  if (s.mains) taire();
  if (AU) { AU.sink = null; couper(AU.ctx); }
  if (s.garde && s.pcmN) ranger(s);
  sauver(s);
  S = null;
}
function quitter() {
  arreter(); fermerSon();
  if (verrou) { try { verrou.release(); } catch (e) { /* déjà libéré */ } verrou = null; }
  $('systems').className = ''; $('systems').innerHTML = '';
  show('home'); majAccueil();
}

// ---------- lecture de notes, sans fin ----------
// Les notes sont tirées au fur et à mesure, dans l'étendue choisie pour chaque clé ; jamais deux fois de suite la même.
function noteAt(s, i) {
  while (s.notes.length <= i) {
    const j = s.notes.length, prev = s.notes[j - 1];
    if (s.forced && j < s.forced.length) { s.notes.push(s.forced[j]); continue; }
    let clef, p;
    do {
      clef = s.clefs.length > 1 ? (Math.random() < 0.5 ? 'sol' : 'fa') : s.clefs[0];
      const [lo, hi] = s.et[clef];
      p = lo + Math.floor(Math.random() * (hi - lo + 1));
    } while (prev && prev.clef === clef && prev.p === p);
    s.notes.push(noteInfo(clef, p));
  }
  return s.notes[i];
}

async function startNotes() {
  const r = prefs.notes;
  const input = TEST_MIDI ? 'midi' : r.input === 'touches' ? 'touches' : r.input === 'midi' && midi.inputs().length ? 'midi' : ANDROID ? 'touches' : 'voix';
  const clefs = r.clef === 'deux' ? ['sol', 'fa'] : [r.clef === 'fa' ? 'fa' : 'sol'];
  const at = new Date().toISOString();
  // ?seq= impose les premières notes (tests)
  const forced = params.get('seq') ? params.get('seq').split(',').map((t, i) => {
    const cls = SYLLABES.indexOf(t.trim()), clef = clefs.length > 1 ? (i % 3 === 1 ? 'fa' : 'sol') : clefs[0];
    return noteInfo(clef, ((cls - CLEFS[clef].off) % 7 + 7) % 7);
  }) : null;
  const base = { kind: 'notes', exo: 'notes', input, mode: r.clef, clefs, et: { sol: r.sol.slice(), fa: r.fa.slice() }, notes: [], forced,
    over: false, pause: false, at, id: nouvelId(at), rec0: 0, saved: 0 };
  if (input !== 'voix') {                                  // clavier MIDI ou clavier à l'écran : pas de micro
    fermerSon();
    S = { ...base, v: [], k: 0, t0: performance.now() };
    pulseInit(S, r);
    return;
  }
  const au = await ouvrirSon(), model = await modelP;
  const rec = new Recognizer(model, params.has('tau') ? { tau: +params.get('tau') } : {});
  const bypass = !model.gate || gateOff === gateKey(model);
  const s = { ...base, rec, model, heard: [], raw: [], bypass, pcm: [], pcmN: 0, level: 0, rate: au.ctx.sampleRate, tStart: 0, draw: DEBUG ? [] : null,
    garde: prefs.garderSon !== false, debut: 0, partie: 0 };
  s.suivi = new Suivi((i) => noteAt(s, i).cls);
  // sans filtre : les détections du modèle des syllabes seul et leur propre suivi, pour surveiller le filtre
  s.shadow = bypass ? null : new Suivi((i) => noteAt(s, i).cls);
  rec.onLevel = (rms) => { s.level = rms; };
  rec.onCandidate = (c) => { if (!s.bypass) onCandidate(s, c); };
  rec.onRaw = (c) => onRaw(s, c);
  au.lag = DEBUG ? [] : null;
  S = s;
  pulseInit(s, r);
  au.sink = (y) => { if (!s.over) rec.push(DEBUG || s.garde ? garder(s, y) : y); };
}

const direct = (s) => s.input === 'midi' || s.input === 'touches';
const lus = (s) => (s.pulse ? s.pulse.fait : direct(s) ? s.k : s.suivi.best());
const verdictsDe = (s, a, b) => (direct(s) || s.pulse ? Array.from({ length: b - a }, (_, i) => s.v[a + i] ?? null) : s.suivi.verdicts(a, b));
function verdicts() { return S && S.kind === 'notes' ? verdictsDe(S, 0, lus(S)) : []; }

// Taille des portées : la plus grande qui laisse tenir tous les systèmes dans la hauteur de l'écran.
function layout() {
  const nSys = S.clefs.length > 1 ? N_SYS_PIANO : N_SYS;
  const cs = getComputedStyle($('page'));
  const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const W = Math.floor(Math.min(window.innerWidth - padX, 760));
  const avail = window.innerHeight - padY - 44 - (direct(S) ? 60 : 92) - (DEBUG ? 60 : 0) - (S.input === 'touches' ? 124 : 0);
  const H = (s) => metrics(s, S.clefs, S.et).H;
  let s = Math.min(Math.floor(W / 32 * 2) / 2, 20);
  while (s > 7 && nSys * H(s) + (nSys - 1) * 8 > avail) s -= 0.5;
  const gap = Math.max(8, Math.min((avail - nSys * H(s)) / Math.max(1, nSys - 1), 3.5 * s));
  return { W, s, gap: Math.floor(gap), nSys };
}

// La page ne s'arrête jamais : les portées gardent leur place, et dès que deux notes sont lues sur une portée,
// la portée précédente est remplacée par la suite. Après la dernière portée, la lecture reprend en haut. Deux lignes à
// l'écran ; avec les deux clés, une seule, dont la moitié déjà lue est remplacée dès que deux notes de l'autre moitié sont lues.
function render() {
  if (!S) return;
  if (S.kind === 'chant') { renderChant(); return; }
  if (S.kind === 'enreg') { renderEnreg(); return; }
  if (S.kind === 'noms') { renderNoms(); return; }
  if (S.kind === 'menuML') { majAccueil(); return; }
  if (S.kind === 'reco') { renderReco(); return; }
  const t0 = performance.now();
  const { W, s, gap, nSys } = layout(), voix = S.input === 'voix';
  // Note en cours, et syllabe nette qui ne lui correspond pas : la note passe au rouge tout de suite. La syllabe suivante
  // tranche : une correction la valide, la note d'après la confirme fausse.
  // au tempo : le repère suit la pulsation (S.k), les notes sont jugées un peu après (lus)
  const k = S.pulse ? S.k : lus(S), pend = voix && !S.pulse ? S.suivi.pending(RED_CONF) : null, cur = pend ? k + 1 : k;
  // Un bloc = ce qui se renouvelle d'un coup : une ligne, ou une demi-ligne quand il n'y en a qu'une (les deux clés). Les
  // blocs gardent leur place ; dès que TOURNE notes sont lues dans un bloc, le précédent est remplacé par la suite.
  const U = nSys === 1 ? PER / 2 : PER, nB = nSys === 1 ? 2 : nSys;
  const L = Math.floor(cur / U), first = cur % U < TOURNE && L > 0 ? L - 1 : L;
  const a = first * U, b = (first + nB) * U;
  noteAt(S, b - 1);
  const v = verdictsDe(S, a, b), blocs = new Array(nB);
  for (let l = first; l < first + nB; l++) {
    const notes = S.notes.slice(l * U, l * U + U);
    const states = notes.map((n, i) => {
      const j = l * U + i, q = v[j - a];
      // au tempo, une note passée sans réponse est rouge comme une note fausse
      return { j, kind: q ? (S.pulse && q.v === 'manque' ? 'faux' : q.v) : pend && j === k ? 'faux' : 'next', cur: j === cur };
    });
    blocs[l % nB] = { notes, states };
  }
  const html = nSys === 1 ? [systemSVG(blocs.flatMap((q) => q.notes), blocs.flatMap((q) => q.states), W, s, S.clefs, S.et)] : blocs.map((q) => systemSVG(q.notes, q.states, W, s, S.clefs, S.et));
  $('systems').style.gap = gap + 'px';
  $('systems').innerHTML = html.join('');
  if (S.draw && S.draw.length < 60000) S.draw.push(performance.now() - t0);
}

// Cadence et justesse sur les 32 dernières notes lues.
function mesure(v) {
  const rep = v.filter((q) => q && q.time !== undefined), n = rep.length;
  const ok = rep.filter((q) => q.v === 'ok').length, faux = n - ok, manque = v.filter((q) => q && q.v === 'manque').length;
  // Durée de lecture : l'intervalle moyen entre la première et la dernière réponse, compté une fois par note lue.
  const dur = n > 1 ? Math.max(0.5, (rep[n - 1].time - rep[0].time) * n / (n - 1)) : 0.5;
  return { n, ok, faux, manque, dur, rate: Math.round(60 * ok / dur), acc: n ? Math.round(100 * ok / n) : 0 };
}
function ligne() {
  if (!S) return;
  if ($('result').dataset.alerte) { if (!AU || !AU.got) return; delete $('result').dataset.alerte; }
  let t = '';
  if (S.kind === 'notes' && S.pulse && S.pulse.arret) {
    t = 'En pause. Touche l\'écran pour reprendre.';
  } else if (S.kind === 'notes') {
    const k = lus(S), m = mesure(verdictsDe(S, Math.max(0, k - 32), k));
    if (m.n >= 8) t = `${m.rate} notes justes par minute · ${m.acc} %`;
  } else if (S.kind === 'chant' && S.n) {
    t = `${S.n} ${S.exo === 'accords' ? 'accord' : S.exo === 'gammes' ? 'gamme' : 'intervalle'}${S.n > 1 ? 's' : ''}`;
  } else if (S.kind === 'reco') {
    const m = mesure(S.v.slice(-32));
    if (m.n >= 4) t = `${m.rate} justes par minute · ${m.acc} %`;
  } else if (S.kind === 'noms') {
    const m = mesure(S.v.slice(-32));
    if (m.n >= 4) t = `${m.rate} intervalles justes par minute · ${m.acc} %`;
  }
  $('result').textContent = t;
}

function onCandidate(sess, c) {
  if (sess !== S || S.over || S.pause || S.muet || c.time < S.tStart) return;
  c.delay = S.rec.clock - c.time;                        // son écoulé depuis l'ancre de la syllabe au moment où elle est reconnue
  if (S.pulse) {                                         // au tempo : la syllabe répond à la note de son temps, sans alignement
    S.heard.push(c);
    const i = pulseIndex(S, performance.now() - c.delay * 1000);
    if (i !== null) { S.v[i] = { v: c.cls === noteAt(S, i).cls ? 'ok' : 'faux', cls: c.cls, time: c.time, conf: c.conf }; render(); ligne(); }
    return;
  }
  S.heard.push(c); S.suivi.push(c);
  afterPush();
}

function afterPush() {
  render(); ligne(); debugLine(); jalon(S);
  clearTimeout(S.commitT);
  // une syllabe nette restée sans note compte comme réponse après un silence
  const mine = S;
  S.commitT = setTimeout(() => {
    if (S !== mine || S.over || S.pause || S.muet) return;
    if (S.suivi.commitPending(RED_CONF)) { render(); ligne(); }
  }, COMMIT_MS);
}

// Détection du modèle des syllabes seul, avant le filtre.
function onRaw(sess, c) {
  if (sess !== S || S.over || S.pause || S.muet || c.time < S.tStart) return;
  if (S.bypass) { onCandidate(sess, c); return; }        // filtre coupé : tout passe
  c.delay = S.rec.clock - c.time;
  S.raw.push(c); S.shadow.push(c);
  if (watchGate()) {
    // Le filtre écartait la voix : le suivi sans filtre devient celui de la page, et le filtre reste coupé sur cet appareil.
    S.bypass = true; S.suivi = S.shadow; S.heard = S.raw; S.shadow = null;
    gateOff = gateKey(S.model);
    try { localStorage.setItem('solfege.gate', JSON.stringify({ model: gateOff, at: new Date().toISOString() })); } catch (e) { /* stockage indisponible */ }
    afterPush();
  }
}

// Le filtre est pris en défaut quand cinq détections de suite du modèle seul valident cinq notes de suite de la page
// alors qu'il en a écarté au moins deux : un bruit ne lit pas la page dans l'ordre (une chance sur 7 par note), une voix si.
// La toute dernière détection est laissée de côté, le temps que le filtre rende son avis sur elle.
function watchGate() {
  const t = S.shadow.tail(6);
  if (t.length < 6) return false;
  const w = t.slice(0, 5);
  if (!w.every((q, i) => q.op === 'ok' && q.note === w[0].note + i)) return false;
  const passed = (d) => S.heard.some((g) => g.cls === d.cls && Math.abs(g.frame - d.frame) <= 8);
  return w.filter((q) => !passed(q.det)).length >= 2;
}

// Clavier à l'écran : une octave, la note est jugée par son nom (comme à la voix), quelle que soit l'octave écrite.
function onTouche(cls) {
  if (!S || S.over || S.pause || S.kind !== 'notes' || S.input !== 'touches') return;
  const i = S.pulse ? pulseIndex(S, performance.now()) : S.k;
  if (i === null) return;
  const n = noteAt(S, i);
  S.v[i] = { v: cls === n.cls ? 'ok' : 'faux', cls, time: (performance.now() - S.t0) / 1000 };
  if (cls !== n.cls) bip('faux');
  if (!S.pulse) S.k += 1;
  render(); ligne(); jalon(S);
}
function onMidiNote(note) {
  if (!S || S.over || S.pause || S.kind !== 'notes' || S.input !== 'midi') return;
  const i = S.pulse ? pulseIndex(S, performance.now()) : S.k;
  if (i === null) return;
  const n = noteAt(S, i);
  S.v[i] = { v: note === n.midi ? 'ok' : 'faux', midi: note, time: (performance.now() - S.t0) / 1000 };
  if (note !== n.midi) bip('faux');
  if (!S.pulse) S.k += 1;
  render(); ligne(); jalon(S);
}

// ---------- lecture au tempo ----------
// Une pulsation régulière (Réglages › Pulsation) : la note i se dit sur le temps i, le repère avance d'une note par temps, qu'on
// ait répondu ou non. Une réponse compte pour le temps le plus proche, de 0,3 temps avant à 0,7 temps après ; la première
// seule compte. Un temps passé sans réponse est une note manquée (à la voix, on attend 0,7 s de plus : la syllabe est
// reconnue après avoir été dite). Deux temps pour rien au départ et à chaque reprise. Huit notes manquées de suite : la
// pulsation s'arrête et ces huit notes sont oubliées ; un toucher la relance. La pastille du haut bat sur chaque temps ; le
// clic (réglage) est programmé sur l'horloge du son, un peu avant le temps.
const PULSE_TOT = 0.3, PULSE_TARD = 0.7, PULSE_ARRET = 8, PULSE_LAT_VOIX = 700;
const bpmDe = (r) => Math.max(30, Math.min(140, Math.round(+params.get('bpm') || r.bpm || 60)));
function pulseInit(s, r) {
  $('pouls').hidden = !r.pulse;
  if (!r.pulse) return;
  const T = 60000 / bpmDe(r);
  s.v = s.v || []; s.k = s.k || 0;
  s.pulse = { T, t0: performance.now() + 2 * T + 200, min: 0, fait: 0, batt: -99, prog: -99, clic: !!r.clic, lat: s.input === 'voix' ? PULSE_LAT_VOIX : 0, manques: 0, arret: false, gel: false };
  if (s.pulse.clic && (!AU || AU.ctx.state === 'closed')) ouvrirSon(false).catch(() => {});      // au toucher, le son n'est pas encore ouvert
  const t = setInterval(() => { if (S !== s || s.over) { clearInterval(t); return; } pulseTick(s); }, 25);
}
function pulseIndex(s, tMs) {
  const p = s.pulse;
  if (p.arret || p.gel) return null;
  const i = Math.floor((tMs - p.t0) / p.T + PULSE_TOT);
  return i < p.min || i < p.fait || s.v[i] ? null : i;
}
function pulseTick(s) {
  const p = s.pulse, now = performance.now();
  if (s.pause || s.muet || p.arret) { p.gel = true; return; }
  if (p.gel) { p.gel = false; p.min = p.fait = s.k; s.v.length = s.k; p.t0 = now + 2 * p.T - s.k * p.T; p.batt = p.prog = s.k - 3; p.manques = 0; }
  const x = (now - p.t0) / p.T, b = Math.floor(x);
  if (p.clic && AU && AU.ctx.state === 'running' && b + 1 > p.prog && (b + 1 - x) * p.T < 120) { p.prog = b + 1; clic(Math.max(0, (b + 1 - x) * p.T / 1000)); }
  if (b > p.batt) { p.batt = b; const e = $('pouls'); e.classList.add('bat'); setTimeout(() => e.classList.remove('bat'), Math.min(140, p.T / 3)); }
  let change = false;
  for (; now > p.t0 + (p.fait + PULSE_TARD) * p.T + p.lat; p.fait++) {
    if (s.v[p.fait]) p.manques = 0; else { s.v[p.fait] = { v: 'manque' }; p.manques += 1; change = true; }
  }
  if (p.manques >= PULSE_ARRET) {                        // plus personne ne lit : on s'arrête là où la lecture s'est arrêtée
    const i0 = p.fait - p.manques;
    s.v.length = i0; s.k = p.fait = p.min = i0; p.manques = 0; p.arret = true;
    render(); ligne(); return;
  }
  const k = Math.max(p.min, b, 0);
  if (k !== s.k) { s.k = k; change = true; }
  if (change) { render(); ligne(); jalon(s); }
}
// Le clic du tempo : 20 ms à 1,6 kHz, bien plus court qu'une syllabe.
function clic(dans) {
  const ctx = AU.ctx, t = ctx.currentTime + dans, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.value = 1600;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.3, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.022);
  o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.03);
}

// Le micro de la barre se remplit avec le niveau du son reçu. Le toucher coupe l'écoute : l'app n'entend plus rien, le temps
// de chercher ses notes à part ; le retoucher la rétablit, et un exercice de chant reprend à sa première note.
function levelLoop() {
  const mine = S;
  const tick = () => {
    if (S !== mine || !mine || mine.over) return;
    const l = mine.muet ? 0 : Math.min(1, (mine.level || 0) * 14);
    $('niveau').setAttribute('fill-opacity', String(Math.round(l * 100) / 100));
    requestAnimationFrame(tick);
  };
  if (mine && !direct(mine)) tick();
}
async function micro() {
  if (!S || S.over || S.pause || direct(S) || S.kind === 'enreg') return;
  S.muet = !S.muet;
  const marque = () => { $('mic').setAttribute('aria-pressed', String(S.muet)); $('mic').setAttribute('aria-label', S.muet ? 'Rétablir le micro' : 'Couper le micro'); };
  marque();
  // le micro est vraiment rendu : le témoin de l'iPhone s'éteint
  if (AU && AU.mic) {
    if (S.muet) AU.mic.coupe();
    else {
      const mine = S;
      try { await AU.mic.rouvre(); } catch (e) { if (S === mine) { S.muet = true; marque(); } return; }
      if (S !== mine) return;
    }
  }
  if (S.kind !== 'chant') { if (S.kind === 'notes' && !S.muet && S.rec) S.tStart = S.rec.time; return; }   // ce qui a été dit micro coupé ne compte pas
  if (S.phase === 'vise') { S.j = 0; S.cents = []; S.fauxJ = -1; S.tNote = performance.now(); }
  S.hold.reset(); S.track = []; S.part = 0;
  renderChant();
}

function debugLine() {
  if (!DEBUG || !S || S.kind !== 'notes' || S.input !== 'voix') return;
  const recent = S.heard.slice(-10), last = recent.map((c) => `${SYLLABES[c.cls]} ${c.conf.toFixed(2)}`).join(', ');
  const q = stats(AU && AU.lag), d = stats(S.draw);
  const filtre = !S.model.gate ? 'absent' : S.bypass ? 'coupé' : `actif, ${S.raw.length - S.heard.length} écartées`;
  $('debug').textContent = `v${VERSION} · ${S.rate} Hz · niveau ${S.level.toFixed(3)} · filtre ${filtre} · précoces ${recent.filter((c) => c.early).length}/${recent.length}`
    + ` · livraison ${q ? Math.round(q.med * 1000) : '?'} ms · dessin ${d ? d.med.toFixed(1) : '?'} ms · entendu : ${last}`;
}

// Médiane, 95e centile et maximum d'une série de mesures.
function stats(a) {
  if (!a || !a.length) return null;
  const b = Float64Array.from(a).sort();
  return { n: b.length, med: b[b.length >> 1], p95: b[Math.floor(b.length * 0.95)], max: b[b.length - 1] };
}

// ---------- séances gardées ----------
// La séance en cours est réécrite toutes les 32 notes : rien n'est perdu si la page est fermée. Au-delà de 1024 notes,
// une nouvelle séance commence.
function jalon(s) {
  const k = lus(s);
  if (k - s.saved < 32) return;
  s.saved = k; sauver(s);
  if (k - s.rec0 >= 1024) { s.rec0 = k; s.at = new Date().toISOString(); s.id = nouvelId(s.at); }
}
function sauver(s) {
  if (s.kind === 'notes') {
    let k = lus(s);
    if (s.pulse) while (k > s.rec0 && s.v[k - 1] && s.v[k - 1].v === 'manque') k -= 1;      // au tempo : les temps passés sans réponse juste avant de quitter ne sont pas de la lecture
    const v = verdictsDe(s, s.rec0, k), m = mesure(v);
    if (!m.n) return;
    const t0 = v.find((q) => q && q.time !== undefined).time;
    // Une note = [clé (0 sol, 1 fa), position sur la portée, verdict (1 juste, 0 faux, -1 non entendue),
    //             réponse (syllabe 0 à 6 à la voix, numéro MIDI au clavier), instant en ms depuis la première réponse]
    const CODE = { ok: 1, faux: 0, manque: -1 };
    // mode : 'sol', 'fa', ou 'piano' pour le système à deux portées
    saveSession({ id: s.id, fmt: 2, app: VERSION, at: s.at, mode: s.mode === 'deux' ? 'piano' : s.mode, input: s.input,
      n: v.length, ok: m.ok, faux: m.faux, manque: m.manque, dur: Math.round(m.dur * 10) / 10, rate: m.rate, acc: m.acc,
      etendue: s.clefs.map((c) => s.et[c]),
      notes: v.map((q, i) => {
        const n = s.notes[s.rec0 + i];
        return [n.clef === 'fa' ? 1 : 0, n.p, q ? CODE[q.v] : null, q ? (q.cls ?? q.midi ?? null) : null, q && q.time !== undefined ? Math.round((q.time - t0) * 1000) : null];
      }) });
  } else if (s.kind === 'reco' && s.v.length) {
    // Une écoute = [ce qui a sonné, 1 si la première réponse est juste, réponse, instant (ms), réécoutes]
    const m = mesure(s.v);
    saveSession({ id: s.id, fmt: 2, app: VERSION, at: s.at, mode: s.exo, input: s.input, n: s.v.length, ok: m.ok, faux: m.faux, rate: m.rate, acc: m.acc,
      items: s.v.slice(-500).map((q) => [q.quoi, q.v === 'ok' ? 1 : 0, q.rep, Math.round(q.time * 1000), q.ecoutes]) });
  } else if (s.kind === 'noms' && s.v.length) {
    // Un intervalle lu = [demi-tons, 1 si la première réponse est juste, réponse en demi-tons, instant (ms)]
    const m = mesure(s.v);
    saveSession({ id: s.id, fmt: 2, app: VERSION, at: s.at, mode: 'noms', input: s.input, n: s.v.length, ok: m.ok, faux: m.faux, rate: m.rate, acc: m.acc,
      items: s.v.slice(-500).map((q) => [q.st, q.v === 'ok' ? 1 : 0, q.cls + 1, Math.round(q.time * 1000)]) });
  } else if (s.kind === 'chant' && s.results.length) {
    // Un exercice chanté = [ce qui était demandé, temps pour le chanter (ms), écart médian de chaque note (cents), réécoutes, reprises, aides]
    saveSession({ id: s.id, fmt: 2, app: VERSION, at: s.at, mode: s.exo, input: 'chant', n: s.results.length, ok: s.results.length,
      tol: s.hold.tol, tenue: s.hold.holdMs, items: s.results.slice(-500).map((r) => [r.quoi, r.ms, r.cents, r.replays, r.reprises, r.aides]) });
  }
}
function saveSession(rec) {
  try {
    let all = JSON.parse(localStorage.getItem('solfege.sessions') || '[]');
    if (all.length && all[all.length - 1].id === rec.id) all.pop();
    all.push(rec);
    all = all.slice(-MAX_SESSIONS);
    try { localStorage.setItem('solfege.sessions', JSON.stringify(all)); }
    catch (e) { localStorage.setItem('solfege.sessions', JSON.stringify(all.slice(Math.ceil(all.length / 5)))); }   // place manquante : on cède le cinquième le plus ancien
  } catch (e) { /* stockage indisponible : la séance n'est pas conservée */ }
}

// Un seul fichier à partager : le son tel que l'app l'a reçu (WAV, 16 kHz, mono), suivi d'un bloc « sLFG » qui porte le compte rendu en JSON.
function diagFile(s = S) {
  if (!s || !s.pcm) return null;
  const commun = { app: VERSION, exercice: s.exo, at: s.at, ua: navigator.userAgent,
    installee: (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true,
    rate: s.rate, micro: AU ? AU.mic.info : null, tronque: s.pcmN >= DIAG_MAX, livraison: stats(AU && AU.lag),
    mains: !!s.mains, journal: JOURNAL.slice(-200),
    // ce morceau commence à `debut` secondes du début de la séance (une longue séance est gardée en morceaux de cinq minutes) ;
    // les instants de `questions` et `entendu` comptent depuis le début de la séance, dans le temps du son
    debut: s.debut || 0 };
  let meta;
  if (s.kind === 'enreg') {
    // par mot affiché : instant d'affichage (ms depuis le début du son), mot
    meta = { ...commun, vocabulaire: s.vocab, periode: s.periode || PROMPT_MS, phrases: s.journal };
  } else if (s.kind === 'noms') {
    // par énoncé entendu : instant (ms), nom le plus proche, distance, 1 s'il a été retenu
    // par énoncé entendu : début (ms), nom le plus proche, score, 1 s'il a été retenu, score du deuxième nom, fin (ms) ; par question : instant (ms), demi-tons
    meta = { ...commun, seuil: s.seuil, exemples: s.voix.ex.length, reglages: s.r, entendu: s.entendu, questions: s.questions || [], reponses: s.v.map((q) => [q.v, q.cls + 1, q.st, Math.round(q.time * 1000)]) };
  } else if (s.kind === 'reco' || s.kind === 'menuML') {
    meta = { ...commun, reglages: s.r || null, reponses: (s.v || []).map((q) => [q.v, q.rep, Math.round((q.time || 0) * 1000)]), questions: s.questions || [], entendu: s.entendu || [],
      seuils: Object.fromEntries(Object.entries(s.vocs || {}).map(([id, v]) => [id, Math.round(v.seuil * 100) / 100])) };
  } else if (s.kind === 'chant') {
    meta = { ...commun, tol: s.hold.tol, tenue: s.hold.holdMs, reglages: s.r,
      // par exercice chanté : ce qui était demandé, temps (ms), écart médian de chaque note (cents), réécoutes
      resultats: s.results.map((r) => [r.quoi, r.ms, r.cents, r.replays, r.reprises, r.aides]) };
  } else {
    const n = Math.min(s.notes.length, lus(s) + 48);
    meta = { ...commun, modele: { version: s.model.version, trained: s.model.trained },
      ecran: [window.innerWidth, window.innerHeight, window.devicePixelRatio], tStart: s.tStart, mode: s.mode,
      attendu: s.notes.slice(0, n).map((q) => SYLLABES[q.cls]), clefs: s.notes.slice(0, n).map((q) => (q.clef === 'fa' ? 1 : 0)),
      // par syllabe entendue : instant (ms), syllabe, confiance, son écoulé avant la reconnaissance (ms), 1 si reconnue sans attendre le sommet
      entendu: s.heard.map((c) => [Math.round(c.time * 1000), SYLLABES[c.cls], Math.round(c.conf * 100) / 100, Math.round(c.delay * 1000), c.early ? 1 : 0]),
      dessin: stats(s.draw),
      // filtre « syllabe dite ou autre son » : son seuil, s'il a été coupé, et les détections du modèle seul (pour voir ce qu'il a écarté)
      filtre: s.model.gate ? { tau: s.rec.tau, coupe: s.bypass, cle: gateKey(s.model) } : null,
      brut: (s.bypass ? [] : s.raw).map((c) => [Math.round(c.time * 1000), SYLLABES[c.cls], Math.round(c.conf * 100) / 100]),
      verdicts: verdictsDe(s, 0, lus(s)).map((q) => (q ? q.v : null)),
      debut: s.debut || 0 };
  }
  const json = new TextEncoder().encode(JSON.stringify(meta));
  const n = s.pcm.reduce((a, c) => a + c.length, 0), pad = json.length % 2;
  const buf = new ArrayBuffer(44 + 2 * n + 8 + json.length + pad), b = new DataView(buf);
  const w = (o, t) => { for (let i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); };
  w(0, 'RIFF'); b.setUint32(4, buf.byteLength - 8, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, 2 * n, true);
  let o = 44;
  for (const c of s.pcm) for (let i = 0; i < c.length; i++) { b.setInt16(o, c[i], true); o += 2; }
  w(o, 'sLFG'); b.setUint32(o + 4, json.length, true); new Uint8Array(buf, o + 8, json.length).set(json);
  return new File([buf], `solfege-${s.exo}-${s.at.replace(/[:.]/g, '-')}${s.partie ? `-${s.partie + 1}` : ''}.wav`, { type: 'audio/wav' });
}
// ---------- son des séances gardé sur l'appareil ----------
// Pour réentraîner la reconnaissance : le son des séances à la voix (lecture de notes, lecture d'intervalles, reconnaissance
// en mains libres), avec ce qui était écrit ou joué et ce que
// l'app a entendu, est gardé sur l'appareil (12 morceaux de cinq minutes au plus, les plus anciens partent). Rien ne quitte
// l'appareil sans passer par le partage, dans les réglages.
const SONS_MAX = 12;
function baseSons() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open('solfege-son', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('morceaux', { keyPath: 'nom' });
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  });
}
const resultat = (req) => new Promise((ok, ko) => { req.onsuccess = () => ok(req.result); req.onerror = () => ko(req.error); });
async function sonListe() {
  const db = await baseSons(), l = await resultat(db.transaction('morceaux').objectStore('morceaux').getAll());
  return l.sort((a, b) => a.at - b.at);
}
async function sonGarder(f, duree) {
  const db = await baseSons();
  const mettre = () => resultat(db.transaction('morceaux', 'readwrite').objectStore('morceaux').put({ nom: f.name, at: Date.now(), duree, blob: f }));
  try { await mettre(); } catch (e) { const l = await sonListe(); if (l.length) await resultat(db.transaction('morceaux', 'readwrite').objectStore('morceaux').delete(l[0].nom)); await mettre(); }
  const l = await sonListe();
  for (const q of l.slice(0, Math.max(0, l.length - SONS_MAX))) await resultat(db.transaction('morceaux', 'readwrite').objectStore('morceaux').delete(q.nom));
  envoyerSons();
}
async function sonOter(nom) { const db = await baseSons(); await resultat(db.transaction('morceaux', 'readwrite').objectStore('morceaux').delete(nom)); }

// ---------- envoi automatique ----------
// Avec une clé d'accès (collée une fois dans les réglages, gardée sur l'appareil), chaque morceau gardé part dans le dépôt
// privé de l'utilisateur (son/<appareil>/<fichier>), puis quitte l'appareil. Sans clé, rien ne part : le partage reste manuel.
// La clé est un jeton GitHub limité à ce dépôt (Contents : lecture et écriture) ; elle n'entre dans aucun fichier partagé.
const DEPOT = params.get('depot') || 'hugolangepro/solfege-donnees', API = params.get('api') || 'https://api.github.com';
const cleEnvoi = () => { try { return localStorage.getItem('solfege.cle') || ''; } catch (e) { return ''; } };
function appareil() {
  try {
    let a = localStorage.getItem('solfege.appareil');
    if (!a) { a = (/iPhone/.test(navigator.userAgent) ? 'iphone' : /iPad/.test(navigator.userAgent) ? 'ipad' : /Mac/.test(navigator.userAgent) ? 'mac' : 'autre') + '-' + Math.random().toString(36).slice(2, 6); localStorage.setItem('solfege.appareil', a); }
    return a;
  } catch (e) { return 'autre'; }
}
const enTetes = (cle) => ({ Authorization: `Bearer ${cle}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });
const base64De = (blob) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => ko(r.error); r.readAsDataURL(blob); });
const ENVOI = { etat: '', envoyes: 0 };                    // etat : '' (rien à dire), 'refuse' (clé refusée), 'erreur' (réseau : on réessaiera)
let envoi = null;
function envoyerSons() {
  if (ANDROID) return null;                               // la version Android n'envoie rien
  const cle = cleEnvoi();
  if (envoi || !cle || navigator.onLine === false) return envoi;
  envoi = (async () => {
    ENVOI.etat = '';
    for (const q of await sonListe()) {
      const r = await fetch(`${API}/repos/${DEPOT}/contents/son/${appareil()}/${encodeURIComponent(q.nom)}`, { method: 'PUT', headers: { ...enTetes(cle), 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: `son : ${q.nom}`, content: await base64De(q.blob) }) });
      if (r.status === 201 || r.status === 200 || r.status === 422) { await sonOter(q.nom); ENVOI.envoyes += 1; continue; }   // 422 : ce fichier y est déjà
      ENVOI.etat = [401, 403, 404].includes(r.status) ? 'refuse' : 'erreur';
      noter(`envoi refusé : ${r.status}`);
      break;
    }
  })().catch(() => { ENVOI.etat = 'erreur'; }).finally(() => { envoi = null; majSons(); });
  return envoi;
}
// Une clé collée est essayée tout de suite sur le dépôt : elle n'est gardée que si elle y donne accès.
async function activerEnvoi(cle) {
  cle = (cle || '').trim();
  if (!cle) return 'Colle la clé.';
  let r;
  try { r = await fetch(`${API}/repos/${DEPOT}`, { headers: enTetes(cle) }); } catch (e) { return 'Pas de réseau : réessaie.'; }
  if (!r.ok) return r.status === 401 ? 'Clé refusée par GitHub.' : 'Cette clé ne donne pas accès au dépôt solfege-donnees.';
  const d = await r.json().catch(() => ({}));
  if (d.private === false) return 'Le dépôt solfege-donnees est public : rends-le privé d\'abord.';
  if (d.permissions && d.permissions.push === false) return 'Cette clé ne peut pas écrire dans le dépôt (droit « Contents : Read and write »).';
  try { localStorage.setItem('solfege.cle', cle); } catch (e) { return 'Stockage indisponible sur cet appareil.'; }
  envoyerSons();
  return '';
}
async function sonEffacer() { const db = await baseSons(); await resultat(db.transaction('morceaux', 'readwrite').objectStore('morceaux').clear()); }
// Le morceau en cours part sur l'appareil (s'il dure 20 s au moins) et un nouveau commence.
function ranger(s) {
  const duree = s.pcmN / 16000;
  if (duree >= Math.min(20, DIAG_MAX / 32000)) { const f = diagFile(s); s.rangement = sonGarder(f, duree).catch((e) => console.warn('son non gardé', e)); }
  s.debut = (s.debut || 0) + duree; s.pcm = []; s.pcmN = 0; s.partie = (s.partie || 0) + 1;
}
// Réglages : nombre de morceaux gardés, partage et effacement. Le partage doit partir du toucher même : la liste est lue avant.
let sonsPrets = [];
async function majSons() {
  const el = $('sons');
  if (!el) return;
  try { sonsPrets = await sonListe(); } catch (e) { sonsPrets = []; }
  if (!$('sons')) return;
  const min = Math.round(sonsPrets.reduce((a, q) => a + q.duree, 0) / 60), n = sonsPrets.length, auto = !!cleEnvoi();
  const champ = $('cle'), saisie = champ ? champ.value : null;             // une clé en cours de saisie n'est pas perdue
  let h = n ? `<span>${n} enregistrement${n > 1 ? 's' : ''} ${auto ? 'en attente' : ''} · ${min} min</span><button type="button" data-a="sonsPart">Partager</button><button type="button" data-a="sonsEff">Effacer</button>`
    : `<span>${auto ? 'Tout est envoyé' : 'Aucun enregistrement'}</span>`;
  if (auto) h += `<span class="large">Envoi automatique ${ENVOI.etat === 'refuse' ? ': clé refusée ou expirée' : ENVOI.etat === 'erreur' ? ': en attente du réseau' : envoi ? 'en cours' : 'actif'}</span><button type="button" data-a="cleOter">Arrêter</button>`;
  else if (saisie !== null) h += `<span class="large"><input id="cle" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Colle la clé ici" aria-label="Clé d'envoi"></span><button type="button" data-a="cleMettre">Activer</button><span class="large" id="cle-msg" role="status"></span>`;
  else h += '<button type="button" data-a="cleSaisir">Envoi automatique…</button>';
  $('sons').innerHTML = h;
  if (saisie !== null && $('cle')) $('cle').value = saisie;
}
async function partagerSons() {
  const files = sonsPrets.map((q) => new File([q.blob], q.nom, { type: 'audio/wav' }));
  if (!files.length) return;
  try { if (navigator.canShare && navigator.canShare({ files })) { await navigator.share({ files }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }
}

async function shareAudio() {
  const f = (S && S.kind === 'enreg' && S.fichier) || diagFile();
  if (!f) return;
  try {
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
}

// ---------- chant : intervalles, portée, accords ----------
// Trois temps, sans chronomètre. Écoute : la note de départ sonne au piano (toucher l'exercice la rejoue). Vise : tu cherches
// la note, la courbe bleue montre ta voix autour d'elle, rien n'est jugé faux. Tiens : la note compte après la tenue réglée
// dans la bande de justesse réglée (±35 cents au départ), à l'octave près. Puis la note suivante, puis l'exercice suivant, sans fin.
// Les réglages d'une séance. En mains libres, sans les accords et gammes du jazz : l'app n'a pas de phrase enregistrée pour
// les annoncer (la voix de synthèse coupe le son de la page sur iPhone) ni d'exemple pour les reconnaître.
function reglagesDe(exo, mains) {
  const r = JSON.parse(JSON.stringify(prefs[exo]));
  if (mains && Array.isArray(r.types)) r.types = r.types.filter((id) => !([...ACCORDS, ...GAMMES].find((q) => q.id === id) || {}).jazz);
  return r;
}
async function startChant(exo, mains = false) {
  const au = await ouvrirSon(), banc = await chargerPiano(au.ctx);
  const at = new Date().toISOString(), pitch = new Pitch({ win: 1024 });
  const s = { kind: 'chant', exo, input: 'chant', r: reglagesDe(exo, mains), banc, pitch, hold: new Hold({ tol: tolerance(), holdMs: tenue(), fauxCents: AUTRE_NOTE }),
    forced: params.get(IMPOSE[exo]) ? params.get(IMPOSE[exo]).split(',') : null, it: null, j: 0, n: 0, track: [], results: [], replays: 0, reprises: 0, aides: 0, fauxJ: -1, courbe: prefs.courbe, phase: 'ecoute', part: 0,
    level: 0, rate: au.ctx.sampleRate, pcm: [], pcmN: 0, over: false, pause: false, at, id: nouvelId(at), listenFrom: Infinity };
  pitch.onPitch = (q) => onPitch(s, q);
  au.lag = DEBUG ? [] : null;
  if (mains) { s.mains = true; s.input = 'mains'; await preparerVoix(s, ['commandes']); s.ecoute = new Ecoute(); s.ecoute.onEnonce = (u) => entendre(s, u); }
  S = s;
  au.sink = (y) => { if (s.over) return; const z = DEBUG ? garder(s, y) : y; pitch.push(z); if (s.ecoute) s.ecoute.push(z); };
  $('systems').className = 'chant';
  chantLoop();
  if (mains) { direPuis(s, `Chant ${DE[exo]}.`).then((ok) => { if (ok) suivant(); }); return; }
  suivant();
}

// Tire l'exercice suivant. Pour les tests, l'adresse impose les premiers : ?iv=départ:cible (numéros MIDI) pour un intervalle,
// ?pt=position:position:altération pour la portée, ?ac=type@fondamentale pour un accord.
const IMPOSE = { intervalles: 'iv', portee: 'pt', accords: 'ac', gammes: 'gm' };
function suivant() {
  const s = S, f = s.forced && s.forced.length ? s.forced.shift() : null;
  let it;
  if (s.exo === 'intervalles') {
    let q = tirerIntervalle(s.r, Math.random, s.it);
    if (f) { const [a, b] = f.split(':').map(Number); q = { st: Math.abs(b - a), sens: Math.sign(b - a), ref: a, cible: b }; }
    it = { ...q, cibles: s.r.depart ? [q.ref, q.cible] : [q.cible], titre: `${INTERVALLES[q.st].court} ${q.sens > 0 ? '↑' : '↓'}`, dit: `${INTERVALLES[q.st].nom} ${sensDe(q.st, q.sens)}`, quoi: [q.ref, q.cible] };
  } else if (s.exo === 'portee') {
    let q = tirerPortee({ ...s.r, et: s.r.sol }, Math.random, s.it);
    if (f) { const [a, b, alt] = f.split(':').map(Number), m1 = midiOf(a), m2 = midiOf(b) + (alt || 0); q = { st: Math.abs(m2 - m1), sens: Math.sign(m2 - m1), notes: [{ p: a, alt: 0, midi: m1 }, { p: b, alt: alt || 0, midi: m2 }] }; }
    it = { ...q, ref: q.notes[0].midi, cibles: q.notes.map((n) => n.midi), quoi: q.notes.map((n) => [n.p, n.alt]) };
  } else if (s.exo === 'gammes') {
    let q = tirerGamme(s.r, Math.random, s.it);
    if (f) { const [id, rac] = f.split('@'); q = { id, racine: +rac, sens: 1, ref: 48 + +rac, notes: [...GAMMES.find((x) => x.id === id).tons, 12].map((t) => 48 + +rac + t) }; }
    it = { ...q, cibles: q.notes, titre: `${gammeCourt(q.id)} ${q.sens > 0 ? '↑' : '↓'}`, dit: `Gamme ${GAMMES.find((x) => x.id === q.id).nom} ${q.sens > 0 ? 'en montant' : 'en descendant'}`, quoi: [q.id, q.racine, q.sens] };
  } else {
    let q = tirerAccord(s.r, Math.random, s.it);
    if (f) { const [id, rac] = f.split('@'), a = ACCORDS.find((x) => x.id === id); q = { id, racine: +rac, ref: 48 + +rac, tons: a.tons.map((t) => 48 + +rac + t) }; }
    it = { ...q, cibles: q.tons, titre: chiffrage(q.racine, q.id), quoi: [q.id, q.racine] };
  }
  s.it = it; s.j = 0; s.replays = 0; s.reprises = 0; s.aides = 0; s.fauxJ = -1; s.tVise = undefined; s.cents = [];
  if (!s.mains) { playRef(); return; }
  // mains libres : l'app dit l'exercice, puis la note de départ sonne
  s.phase = 'ecoute'; s.listenFrom = Infinity; renderChant();
  direPuis(s, texteChant(s.exo, it)).then((ok) => { if (ok && s.it === it) playRef(); });
}
function playRef() {
  const s = S;
  if (AU.ctx.state !== 'running') AU.ctx.resume().catch(() => {});
  couper(AU.ctx);
  jouer(AU.ctx, s.banc, s.it.ref, REF_MS / 1000);
  if (s.mains) bloquer(REF_MS);
  s.phase = 'ecoute'; s.listenFrom = performance.now() + 30 + REF_MS + REF_TAIL_MS;
  s.hold.reset(); s.track = []; s.part = 0;
  renderChant();
}

// Pas à tâtons : une autre note tenue, ou trop de temps pour trouver la suivante, et l'exercice reprend à sa première note,
// après avoir fait réentendre la note de départ. La note où l'on a buté reste rouge pendant ce temps.
function reprise() {
  const s = S;
  s.reprises += 1; s.fauxJ = s.j; s.j = 0; s.cents = [];
  bip('faux'); s.phase = 'ecoute'; s.listenFrom = Infinity; renderChant();
  setTimeout(() => { if (S === s && !s.over) playRef(); }, 450);
}
// Aide : toutes les notes ensemble (plaqué) ou l'une après l'autre (arpégé), puis on reprend à la première.
function aide(mode) {
  const s = S;
  if (!s || s.kind !== 'chant' || s.over || s.pause || !s.it || s.phase === 'tenu') return;
  const notes = s.exo === 'accords' ? s.it.tons : s.exo === 'gammes' ? s.it.cibles : s.exo === 'portee' ? s.it.notes.map((n) => n.midi) : [s.it.ref, s.it.cible];
  const pas = mode !== 'arpege' ? 0 : s.exo === 'gammes' ? 0.38 : 0.55, dur = mode === 'arpege' ? (s.exo === 'gammes' ? 0.7 : 1.0) : 1.8;
  couper(AU.ctx);                                        // un second appui remplace le premier, sans superposition
  notes.forEach((m, i) => jouer(AU.ctx, s.banc, m, dur, pas ? 0.9 : 0.9 / Math.sqrt(notes.length), i * pas));
  s.aides += 1; s.j = 0; s.cents = []; s.fauxJ = -1;
  if (s.mains) bloquer(((notes.length - 1) * pas + dur) * 1000);
  s.phase = 'ecoute'; s.listenFrom = performance.now() + 30 + ((notes.length - 1) * pas + dur) * 1000 + REF_TAIL_MS;
  s.hold.reset(); s.track = []; s.part = 0;
  renderChant();
}

// Une mesure de hauteur toutes les 10 ms.
function onPitch(sess, q) {
  if (sess !== S || S.over) return;
  S.level = q.rms;
  if (S.pause || S.muet || !S.it) return;                  // mains libres : l'app annonce encore l'exercice
  const now = performance.now();
  if (S.phase === 'ecoute') {
    if (now < S.listenFrom) return;                      // le piano sonne : on n'écoute pas la voix
    S.phase = 'vise'; S.hold.reset(); S.fauxJ = -1; S.tNote = now;
    if (S.tVise === undefined) S.tVise = now;
    renderChant();
  }
  if (S.phase !== 'vise') return;
  const cible = S.it.cibles[S.j], r = S.hold.push(q, cible);
  S.part = r.part;
  S.track.push({ t: q.time, c: r.voiced ? r.cents : null });
  if (S.track.length > 100 * (TRACE_S + 1)) S.track.splice(0, 100);
  if (DEBUG) $('debug').textContent = `v${VERSION} · ${S.rate} Hz · ${q.f0 ? q.f0.toFixed(1) + ' Hz' : 'pas de note'} · netteté ${q.clarity.toFixed(2)} · écart ${r.cents === null ? '?' : Math.round(r.cents) + ' cents'} · bande ±${S.hold.tol}, tenue ${S.hold.holdMs} ms · reprises ${S.reprises}`;
  if (!r.done) {
    if (S.j > 0 && now - S.tNote > S.hold.holdMs + CHERCHE_MS) { reprise(); return; }
    if (r.faux !== null) {
      // la note précédente, encore tenue, n'est pas une fausse note
      const d = S.j > 0 ? r.faux + 100 * (cible - S.it.cibles[S.j - 1]) : null;
      if (d === null || Math.abs(d - 1200 * Math.round(d / 1200)) > AUTRE_NOTE) reprise();
    }
    return;
  }
  S.cents.push(Math.round(r.median) || 0);
  S.j += 1; S.hold.reset(); S.track = []; S.part = 0; S.tNote = now;
  if (S.j < S.it.cibles.length) { bip('note'); renderChant(); return; }
  bip('juste');
  S.n += 1;
  S.results.push({ quoi: S.it.quoi, ms: Math.round(now - S.tVise), cents: S.cents, replays: S.replays, reprises: S.reprises, aides: S.aides });
  S.phase = 'tenu'; renderChant(); ligne();
  if (S.n % 8 === 0) sauver(S);
  S.nextT = setTimeout(() => { if (S === sess && !S.over && !S.pause) suivant(); }, S.reprises ? APRES_ERREUR_MS : S.mains ? 600 : ENCHAINE_MS);
}

// En haut : le nom de l'intervalle, le chiffrage de l'accord, ou la portée avec ses notes. Dessous, la courbe de la voix :
// la ligne du milieu est la note à chanter, la bande bleue ce qu'il faut tenir (la justesse réglée), les traits fins marquent les demi-tons.
const SPAN = 350;                                          // la courbe montre ±350 cents autour de la cible
function chantLayout() {
  const cs = getComputedStyle($('page'));
  const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
  const W = Math.floor(Math.min(window.innerWidth - padX, 760)), s = Math.min(Math.floor(W / 22 * 2) / 2, 20);
  const yb = Math.round(7.4 * s), y0 = Math.round(11.8 * s), hc = Math.round(9 * s);
  return { W, s, yb, y0, hc, H: S && S.courbe === false ? y0 : y0 + hc + 4, xa: 0.4 * s, xb: W - 0.8 * s };
}
function renderChant() {
  if (!S || S.kind !== 'chant' || !S.it) return;
  const { W, s, yb, y0, hc, H, xa, xb } = chantLayout(), it = S.it, n = it.cibles.length;
  const yc = (c) => y0 + hc / 2 - c * (hc / 2) / SPAN, serif = getComputedStyle(document.body).fontFamily.replace(/"/g, "'");
  const vise = S.phase === 'vise';
  let o = '', label;
  if (S.exo === 'portee') {
    // la première note est bleue pendant qu'elle sonne ; une note tenue s'efface en gris ; le repère montre la note à chanter
    const etats = it.notes.map((q, i) => (S.phase === 'tenu' ? GREEN : S.phase === 'ecoute' && i === S.fauxJ ? RED : i < S.j ? DONE : S.phase === 'ecoute' && i === 0 ? BLUE : INK));
    o += porteeChant(it.notes, etats, vise ? S.j : -1, W, s, yb);
    label = n > 2 ? `${n} notes à chanter à la suite.` : `Deux notes à chanter : ${INTERVALLES[it.st].nom} ${sensDe(it.st, it.sens)}.`;
  } else {
    const accord = S.exo === 'accords';
    o += `<text id="titre" x="${r2(W / 2)}" y="${r2(6.6 * s)}" text-anchor="middle" font-family="${serif}" font-size="${r2(Math.min(4.2, W / s / (0.62 * it.titre.length + 1)) * s)}" fill="${INK}">${it.titre}</text>`;
    // une pastille par note à chanter : grise une fois tenue, bleue pour la note en cours, rouge là où l'on a buté
    for (let i = 0; i < n; i++) {
      const x = W / 2 + (i - (n - 1) / 2) * 1.7 * s, fait = i < S.j, cur = vise && i === S.j, bute = S.phase === 'ecoute' && i === S.fauxJ;
      o += `<circle data-c="${i}" cx="${r2(x)}" cy="${r2(9.7 * s)}" r="${r2(0.3 * s)}" fill="${bute ? RED : S.phase === 'tenu' ? GREEN : fait ? DONE : cur ? BLUE : 'none'}" stroke="${bute || fait || S.phase === 'tenu' ? 'none' : cur ? BLUE : LINE}" stroke-width="1.2"/>`;
    }
    label = accord ? `Accord ${it.titre} : ${n} notes à chanter de bas en haut.` : `${it.dit}${S.exo === 'gammes' ? ` : ${n} notes à chanter` : ''}.`;
  }
  if (S.courbe) {
    o += `<rect id="bande" x="${r2(xa)}" y="${r2(yc(S.hold.tol))}" width="${r2(xb - xa)}" height="${r2(yc(-S.hold.tol) - yc(S.hold.tol))}" fill="${BLUE}" opacity="0.16"/>`;
    for (const c of [-300, -200, -100, 100, 200, 300]) o += `<line x1="${r2(xa)}" y1="${r2(yc(c))}" x2="${r2(xb)}" y2="${r2(yc(c))}" stroke="${LINE}" stroke-width="0.6" opacity="0.35"/>`;
    o += `<line x1="${r2(xa)}" y1="${r2(yc(0))}" x2="${r2(xb)}" y2="${r2(yc(0))}" stroke="${BLUE}" stroke-width="1" opacity="0.6"/>`;
    o += `<path id="trace" d="" fill="none" stroke="${BLUE}" stroke-width="${r2(Math.max(2.2, s / 6))}" stroke-linecap="round" stroke-linejoin="round"/>`;
    o += `<circle id="voix" cx="${r2(xb)}" cy="-9999" r="${r2(s * 0.36)}" fill="${BLUE}"/>`;
  }
  $('systems').style.gap = '0px';
  $('systems').innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label} Toucher pour réentendre la note de départ.">${o}</svg>`;
}
// Les TRACE_S dernières secondes de la voix, la plus récente à droite ; hors de l'échelle, la courbe longe le bord.
// La bande fonce à mesure que la note est tenue.
function chantLoop() {
  if (!S || S.over || S.kind !== 'chant') return;
  const tr = $('trace'), dot = $('voix'), bande = $('bande');
  if (bande) bande.setAttribute('opacity', String(r2(0.16 + 0.3 * S.part)));
  if (tr && S.track.length) {
    const { y0, hc, xa, xb } = chantLayout(), tN = S.track[S.track.length - 1].t, px = (xb - xa) / TRACE_S;
    let d = '', pen = false, last = null;
    for (const q of S.track) {
      const x = xb - (tN - q.t) * px;
      if (q.c === null || x < xa) { pen = false; continue; }
      const yy = y0 + hc / 2 - Math.max(-SPAN, Math.min(SPAN, q.c)) * (hc / 2) / SPAN;
      d += `${pen ? 'L' : 'M'}${r2(x)} ${r2(yy)}`; pen = true; last = yy;
    }
    tr.setAttribute('d', d);
    dot.setAttribute('cy', S.track[S.track.length - 1].c === null || last === null ? -9999 : r2(last));
  } else if (tr) { tr.setAttribute('d', ''); dot.setAttribute('cy', -9999); }
  const mine = S;
  requestAnimationFrame(() => { if (S === mine) chantLoop(); });
}

// ---------- lecture d'intervalles ----------
// Dire le nom de l'intervalle écrit. La reconnaissance des noms s'apprend sur l'appareil : une série de 44 noms enregistrée
// ici (ou importée d'un fichier déjà enregistré) donne les exemples auxquels chaque nom dit est comparé. Les exemples
// restent sur l'appareil (solfege.noms), quatre séries au plus.
const NOMS = INTERVALLES.slice(1).map((q) => q.nom);
// Vocabulaires dits à voix haute. mots = ce que l'écran d'enregistrement affiche, qu'on prononce ; classe(mot) = ce qui est appris.
// Chaque vocabulaire peut avoir une voix livrée avec l'app (fichier `livre`, quand il existe) et ses séries enregistrées sur l'appareil.
const COMMANDES = ['encore', 'suivant', 'réponse', 'stop', 'chant', 'reconnaissance', 'intervalles', 'accords', 'gammes'];
// Autres façons de dire un intervalle, comptées comme le nom entier (demi-tons). Elles ne sont reconnues qu'une fois dites
// dans une série : la voix livrée ne les contient pas encore.
const AUTRES_NOMS = { sixte: 9, six: 9, 'six mineur': 8, 'sept mineur': 10, 'sept majeur': 11 };
const VOCABS = {
  noms: { titre: 'les noms d\'intervalles', mots: [...NOMS, ...Object.keys(AUTRES_NOMS)], classe: (m) => (m in AUTRES_NOMS ? AUTRES_NOMS[m] - 1 : NOMS.indexOf(m)), cle: 'solfege.noms', livre: 'noms.json', rev: 2, rien: ['commandes', 'gammes', 'syllabes', 'piano', 'fin', 'chant'] },
  commandes: { titre: 'les commandes', mots: COMMANDES, classe: (m) => (COMMANDES.includes(m) ? m : -1), cle: 'solfege.voix.commandes', livre: 'voix-commandes.json', rien: ['piano', 'fin', 'chant'] },
  accords: { titre: 'les noms d\'accords', mots: ACCORDS.filter((a) => !a.jazz).map((a) => a.dit), classe: (m) => (ACCORDS.find((a) => a.dit === m) || { id: -1 }).id, cle: 'solfege.voix.accords', livre: 'voix-accords.json', rien: ['commandes', 'noms', 'syllabes', 'piano', 'fin', 'chant'] },
  gammes: { titre: 'les noms de gammes', mots: GAMMES.filter((g) => !g.jazz).map((g) => g.dit || g.nom), classe: (m) => (GAMMES.find((g) => (g.dit || g.nom) === m) || { id: -1 }).id, cle: 'solfege.voix.gammes', livre: 'voix-gammes.json', rien: ['commandes', 'noms', 'syllabes', 'piano', 'fin', 'chant'] },
};
function lireVoix(id = 'noms') {
  try { const v = JSON.parse(localStorage.getItem(VOCABS[id].cle) || 'null'); return v && v.v === 1 && v.series.length ? v : null; } catch (e) { return null; }
}
// La voix de départ est livrée avec l'app (noms.json, fait par outils/noms_modele.mjs ; voix-commandes/accords/gammes.json,
// faits par outils/voix_modele.mjs) ; les séries enregistrées sur
// l'appareil s'y ajoutent. Un énoncé est retenu si son score ne dépasse pas 1,08 fois le plus grand score d'un nom retrouvé
// à la vérification, et si le deuxième nom est au moins 3 % plus loin (sinon c'est trop incertain : on le redit).
const livres = {};
const livreDe = (id) => (livres[id] = livres[id] || (!VOCABS[id].livre ? Promise.resolve(null) : fetch(VOCABS[id].livre)).then((r) => (r.ok ? r.json() : null)).catch(() => null));
const exemples = (g) => g.map(([cls, t]) => ({ cls, f: traits(deballer(t)) }));
const voixCaches = {};
let rienPret = null;
function rienLivre() {
  if (params.has('sans-rien')) return Promise.resolve(null);
  if (!rienPret) rienPret = fetch('voix-rien.json').then((r) => (r.ok ? r.json() : null)).then((j) => (j && j.v === 1 ? j : null)).catch(() => null);
  return rienPret;
}
async function voixApprise(id = 'noms') {
  const livre = await livreDe(id), v = lireVoix(id);
  // une série livrée qui vient de cet appareil n'est pas comptée deux fois
  const locales = v ? v.series.filter((q) => !(livre && livre.sources && livre.sources.includes(q.at))) : [];
  const g = [...(livre ? livre.g : []), ...locales.flatMap((q) => q.g)];
  if (!g.length) return null;
  // ce qui n'est pas un mot de ce vocabulaire (voix-rien.json) : bruits, piano, voix chantée, mots des autres vocabulaires
  const rien = await rienLivre(), sources = VOCABS[id].rien || [];
  const refus = rien ? rien.g.filter(([src]) => sources.includes(src)).map(([, t]) => [RIEN, t]) : [];
  const cle = (livre ? livre.fait : '') + locales.map((q) => q.at).join() + (rien ? rien.fait : '');
  if (!voixCaches[id] || voixCaches[id].cle !== cle) voixCaches[id] = { cle, voix: new Voix(exemples([...g, ...refus])), seuil: 1.08 * Math.max(livre ? livre.loin : 0, v ? v.loin : 0) };
  return voixCaches[id];
}
// Apprend une série (son à 16 kHz en blocs, journal [[ms, mot]]) et la vérifie : chaque exemple connu contre tous les autres.
async function enroler(blocs, journal, periode, at, id = 'noms') {
  const V = VOCABS[id], ex = apprendre(blocs, journal.map(([ms, mot]) => [ms, V.classe(mot)]), periode);
  if (ex.length < 0.75 * journal.length) return { ok: false, n: ex.length, total: journal.length };
  const v = lireVoix(id) || { v: 1, series: [] };
  v.series.push({ at, g: ex.map((e) => [e.cls, emballer(e.c)]) });
  v.series = v.series.slice(-4);
  // la nouvelle série est vérifiée contre tout le reste : voix livrée et séries déjà apprises
  const livre = await livreDe(id), avant = [...(livre ? livre.g : []), ...v.series.slice(0, -1).flatMap((q) => q.g)];
  const r = new Voix(exemples([...avant, ...v.series[v.series.length - 1].g])).verifier(avant.length);
  // moins d'un mot sur deux retrouvé : les mots dits ne sont pas ceux affichés (décalage, bruit) ; la série n'est pas gardée
  if (avant.length && r.ok < 0.5 * r.n) return { ok: false, n: ex.length, total: journal.length, msg: `Série écartée : ${r.ok} mots reconnus sur ${r.n}. Recommence au calme, un mot à la fois.` };
  v.loin = Math.max(v.loin || 0, r.loin);
  localStorage.setItem(V.cle, JSON.stringify(v));
  return { ok: true, n: ex.length, total: journal.length, juste: r.ok, sur: r.n, series: v.series.length };
}
// Un enregistrement déjà partagé par l'app : WAV 16 kHz mono et son bloc « sLFG ».
function importer(buf) {
  const b = new DataView(buf), bl = {};
  const tag = (o) => String.fromCharCode(b.getUint8(o), b.getUint8(o + 1), b.getUint8(o + 2), b.getUint8(o + 3));
  if (buf.byteLength < 44 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('ce n\'est pas un fichier WAV');
  for (let pos = 12; pos + 8 <= buf.byteLength;) { const n = b.getUint32(pos + 4, true); bl[tag(pos)] = [pos + 8, n]; pos += 8 + n + (n & 1); }
  if (!bl.sLFG || !bl.data) throw new Error('ce fichier ne vient pas de l\'écran d\'enregistrement');
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, bl.sLFG[0], bl.sLFG[1])));
  if (!Array.isArray(meta.phrases) || b.getUint32(bl['fmt '][0] + 4, true) !== 16000) throw new Error('ce fichier ne vient pas de l\'écran d\'enregistrement');
  const n = bl.data[1] >> 1, x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = b.getInt16(bl.data[0] + 2 * i, true) / 32768;
  return enroler([x], meta.phrases, meta.periode || PROMPT_MS, meta.at || new Date().toISOString(), VOCABS[meta.vocabulaire] ? meta.vocabulaire : 'noms');   // une promesse
}

async function startNoms() {
  const toucher = ANDROID || prefs.noms.reponse === 'toucher', at = new Date().toISOString();
  const base = { kind: 'noms', exo: 'noms', r: JSON.parse(JSON.stringify(prefs.noms)), forced: params.get('nm') ? params.get('nm').split(',').map(Number) : null,
    it: null, etat: 'attend', premier: null, faux: new Set(), v: [], n: 0, entendu: [], level: 0, over: false, pause: false, at, id: nouvelId(at), t0: performance.now() };
  $('systems').className = 'chant';
  if (toucher) {                                           // sans micro : on touche le nom de l'intervalle
    fermerSon();
    S = { ...base, input: 'toucher' };
    suivantNom();
    return;
  }
  const au = await ouvrirSon(), appris = await voixApprise('noms');
  if (!appris) { await startEnreg('noms'); return; }             // ni voix livrée ni série apprise : on commence par enregistrer
  const s = { ...base, input: 'voix', voix: appris.voix, seuil: appris.seuil, ecoute: new Ecoute(), rate: au.ctx.sampleRate, pcm: [], pcmN: 0, garde: prefs.garderSon !== false, debut: 0, partie: 0, questions: [] };
  s.ecoute.onEnonce = (u) => onNom(s, u);
  au.lag = DEBUG ? [] : null;
  S = s;
  au.sink = (y) => { if (s.over) return; s.ecoute.push(DEBUG || s.garde ? garder(s, y) : y); s.level = s.ecoute.niveau; };
  suivantNom();
}
// Deux notes à la suite, dans la clé choisie ; ?nm= impose les premiers intervalles, en demi-tons (tests).
function suivantNom() {
  const s = S, f = s.forced && s.forced.length ? s.forced.shift() : null;
  const clef = s.r.clef === 'deux' ? (Math.random() < 0.5 ? 'sol' : 'fa') : s.r.clef === 'fa' ? 'fa' : 'sol';
  const q = tirerPortee(f ? { iv: [f], montant: true, descendant: true } : { iv: s.r.iv, montant: true, descendant: true, alterations: !!s.r.alterations, et: s.r[clef] }, Math.random, s.it, clef);
  s.it = { ...q, clef }; s.etat = 'attend'; s.premier = null; s.faux = new Set(); s.bon = null;
  if (s.questions && s.questions.length < 5000) s.questions.push([s.ecoute.trame * 10, q.st]);   // instant dans le son (ms), demi-tons attendus
  renderNoms();
}
// Un énoncé vient d'être entendu. Trop loin de tout exemple : ce n'est pas un nom, rien ne se passe. Le bon nom grise les
// notes et amène l'intervalle suivant ; un autre nom les met en rouge jusqu'à la bonne réponse. Seule la première réponse compte.
function onNom(sess, u) {
  if (sess !== S || S.over || S.pause || S.muet || S.etat === 'ok' || u.t1 - u.t0 > 2.5) return;
  const c = partDite(u);                                  // sans ce que le micro a capté des sons de l'app
  if (!c) return;
  const r = S.voix.classer(traits(c)), retenu = r.cls !== RIEN && r.dist <= S.seuil && r.autre >= 1.03 * r.dist;
  if (S.entendu.length < 5000) S.entendu.push([Math.round(u.t0 * 1000), NOMS[r.cls] || r.cls, Math.round(r.dist * 100) / 100, retenu ? 1 : 0, Math.round(r.autre * 100) / 100, Math.round(u.t1 * 1000)]);
  if (DEBUG) $('debug').textContent = `v${VERSION} · ${S.rate} Hz · ${S.voix.ex.length} exemples · entendu : ${NOMS[r.cls] || r.cls} à ${r.dist.toFixed(2)} (seuil ${S.seuil.toFixed(2)}, autre nom à ${r.autre.toFixed(2)})${retenu ? '' : ' · écarté'}`;
  if (!retenu) return;
  const juste = r.cls + 1 === S.it.st;
  if (S.premier === null) { S.premier = juste; S.v.push({ v: juste ? 'ok' : 'faux', cls: r.cls, st: S.it.st, time: (performance.now() - S.t0) / 1000 }); }
  if (!juste) { S.etat = 'faux'; renderNoms(); ligne(); bip('faux'); return; }
  S.etat = 'ok'; S.n += 1;
  renderNoms(); ligne(); bip('juste');
  if (S.v.length % 16 === 0) sauver(S);
  S.nextT = setTimeout(() => { if (S === sess && !S.over) suivantNom(); }, S.premier ? ENCHAINE_MS : APRES_ERREUR_MS);
}
function renderNoms() {
  if (!S || S.kind !== 'noms' || !S.it) return;
  const { W, s, yb } = chantLayout(), H = Math.round(11.8 * s), col = S.etat === 'ok' ? GREEN : S.etat === 'faux' ? RED : INK;
  $('systems').style.gap = '0px';
  $('systems').innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Deux notes en ${CLEFS[S.it.clef].nom} : ${S.input === 'toucher' ? 'toucher' : 'dire'} le nom de l'intervalle.">${porteeChant(S.it.notes, [col, col], -1, W, s, yb, S.it.clef)}</svg>`
    + (S.input === 'toucher' ? choixHTML(S.r.iv.map((st) => [st, INTERVALLES[st].court])) : '');
}

// ---------- réponses au toucher ----------
// Les réponses proposées sont celles cochées dans les réglages, en notation. Une mauvaise réponse est barrée ; en reconnaissance,
// la toucher à nouveau la fait entendre (même fondamentale), pour comparer. Seule la première réponse compte. Trouvée du
// premier coup, la question suivante vient seule ; trouvée après une erreur, on reste : réécouter, écouter note après note
// si c'était joué ensemble, comparer avec les réponses barrées, puis passer à la suite.
function choixHTML(liste) {
  const ecoute = S.kind === 'reco';
  return `<div id="choix">${liste.map(([v, t]) => { const f = S.faux.has(String(v)); return `<button type="button" data-r="${v}" class="${f ? 'faux' : S.bon === String(v) || (S.trouves && S.trouves.has(String(v))) ? 'bon' : ''}"${f && !ecoute ? ' disabled' : ''}${f && ecoute ? ` aria-label="Écouter ${t}"` : ''}>${t}</button>`; }).join('')}</div>`;
}
function repondre(val) {
  const s = S;
  if (!s || s.over || s.pause || (s.kind !== 'reco' && !(s.kind === 'noms' && s.input === 'toucher'))) return;
  if (s.exo === 'rHarmonie') { repondreGammes(s, String(val)); return; }
  if (s.kind === 'reco' && !s.mains && s.faux.has(String(val))) { ecouterReponse(val); return; }
  if (s.etat === 'ok') return;
  const juste = s.exo === 'rAccords' ? val === s.it.id : s.exo === 'rGammes' ? memesNotes(val, s.it.id) : +val === s.it.st;
  if (s.mains) { repondreMains(s, val, juste); return; }
  if (s.premier === null) {
    s.premier = juste;
    s.v.push({ v: juste ? 'ok' : 'faux', rep: val, cls: +val - 1, st: s.it.st, quoi: s.it.quoi, ecoutes: s.ecoutes || 0, time: (performance.now() - s.t0) / 1000 });
  }
  if (!juste) { s.faux.add(String(val)); s.etat = 'faux'; render(); ligne(); bip('faux'); return; }
  s.etat = 'ok'; s.bon = String(val); s.n += 1;
  if (s.kind === 'reco' && s.premier === false) s.attend = true;
  render(); ligne(); bip('juste');
  if (s.v.length % 16 === 0) sauver(s);
  if (s.attend) return;
  s.nextT = setTimeout(() => { if (S === s && !s.over) (s.kind === 'noms' ? suivantNom : suivantReco)(); }, s.premier ? ENCHAINE_MS : APRES_ERREUR_MS);
}

// Gammes d'un accord : plusieurs réponses justes. La question est finie quand toutes sont trouvées ; elle compte juste si
// aucune gamme fausse n'a été touchée avant. Une réponse déjà marquée (trouvée ou barrée), ou n'importe laquelle une fois la
// question finie, fait entendre sa gamme sur l'accord.
function repondreGammes(s, val) {
  if (s.etat === 'ok' || s.faux.has(val) || s.trouves.has(val)) { ecouterReponse(val); return; }
  const trace = (v) => s.v.push({ v, rep: val, quoi: s.it.quoi, ecoutes: s.ecoutes || 0, time: (performance.now() - s.t0) / 1000 });
  if (!s.it.bons.includes(val)) {
    if (s.premier === null) { s.premier = false; trace('faux'); }
    s.faux.add(val); s.etat = 'faux'; render(); ligne(); bip('faux'); return;
  }
  s.trouves.add(val);
  if (s.trouves.size < s.it.bons.length) { render(); bip('juste'); return; }
  if (s.premier === null) { s.premier = true; trace('ok'); }
  s.etat = 'ok'; s.n += 1; s.attend = !s.premier;
  render(); ligne(); bip('juste');
  if (s.v.length % 16 === 0) sauver(s);
  if (!s.attend) s.nextT = setTimeout(() => { if (S === s && !s.over) suivantReco(); }, 2 * APRES_ERREUR_MS / 3);
}
// L'accord plaqué, puis la gamme montée une octave au-dessus de sa fondamentale.
async function jouerAccordGamme(id) {
  if (!(await sonPret())) return;
  const it = S.it;
  couper(AU.ctx);
  for (const m of it.notes) jouer(AU.ctx, S.banc, m, 2.6, 0.9 / Math.sqrt(it.notes.length), 0);
  [...GAMMES.find((g) => g.id === id).tons, 12].forEach((t, i) => jouer(AU.ctx, S.banc, 60 + it.racine + t, 0.6, 0.7, 0.55 + i * 0.24));
}

// ---------- reconnaissance à l'oreille : intervalles, accords, gammes ----------
// Le piano joue, on touche ce qu'on a entendu. Sans micro. L'icône du haut-parleur rejoue.
async function startReco(exo, mains = false) {
  const au = await ouvrirSon(mains), banc = await chargerPiano(au.ctx), at = new Date().toISOString();
  const s = { kind: 'reco', exo, input: mains ? 'mains' : 'toucher', mains, r: reglagesDe(exo, mains), banc, it: null, etat: 'attend', premier: null, faux: new Set(), bon: null, ecoutes: 0, attend: false,
    v: [], n: 0, level: 0, over: false, pause: false, at, id: nouvelId(at), t0: performance.now() };
  $('systems').className = 'chant';
  if (mains) {
    await preparerVoix(s, ['commandes', VOC_RECO[exo]]);
    s.ecoute = new Ecoute(); s.ecoute.onEnonce = (u) => entendre(s, u);
    Object.assign(s, { pcm: [], pcmN: 0, rate: au.ctx.sampleRate, garde: prefs.garderSon !== false, debut: 0, partie: 0, questions: [], entendu: [] });
    au.sink = (y) => { if (s.over) return; s.ecoute.push(DEBUG || s.garde ? garder(s, y) : y); s.level = s.ecoute.niveau; mesurerFuite(s); };
    S = s;
    direPuis(s, `Reconnaissance ${DE[{ rIntervalles: 'intervalles', rAccords: 'accords', rGammes: 'gammes' }[exo]]}.`).then((ok) => { if (ok) suivantReco(); });
    return;
  }
  S = s;
  suivantReco();
}
function suivantReco() {
  const s = S, r = s.r, un = (a) => a[Math.floor(Math.random() * a.length)];
  let it;
  if (s.exo === 'rIntervalles') {
    const q = tirerIntervalle(r, Math.random, s.it);
    it = { ...q, notes: [q.ref, q.cible], jeu: un([r.melodique !== false && 'mel', r.harmonique && 'harm'].filter(Boolean)), quoi: [q.ref, q.cible] };
  } else if (s.exo === 'rHarmonie') {
    const q = tirerAccordGammes(r, Math.random, s.it);
    it = { ...q, notes: q.tons, jeu: 'harm', quoi: [q.id, q.racine] };
  } else if (s.exo === 'rAccords') {
    const q = tirerAccord(r, Math.random, s.it);
    it = { ...q, notes: q.tons, jeu: un([r.plaque !== false && 'harm', r.arpege && 'mel'].filter(Boolean)), quoi: [q.id, q.racine] };
  } else {
    const q = tirerGamme(r, Math.random, s.it);
    it = { ...q, jeu: r.jeu === 'couleur' ? 'couleur' : 'mel', quoi: [q.id, q.racine, q.sens] };
  }
  it.quoi.push(it.jeu);
  s.it = it; s.etat = 'attend'; s.premier = null; s.faux = new Set(); s.trouves = new Set(); s.bon = null; s.ecoutes = 0; s.attend = false; s.erreurs = 0;
  if (s.questions && s.questions.length < 5000) s.questions.push([s.ecoute.trame * 10, it.quoi]);   // instant dans le son (ms), ce qui sonne
  renderReco(); jouerReco();
  if (s.mains) relancer(s);
}
// Le son a pu être fermé pendant que la page était cachée : il se rouvre au premier son demandé.
async function sonPret() {
  const s = S;
  if (AU && AU.ctx.state !== 'closed') return true;
  try { await ouvrirSon(false); s.banc = await chargerPiano(AU.ctx); } catch (e) { return false; }
  return S === s;
}
// Couleur d'une gamme : l'accord de tonique, puis trois gestes phrasés tirés à chaque écoute (couleurGamme).
async function jouerCouleur(id, racine) {
  if (!(await sonPret())) return;
  const c = couleurGamme(id, racine);
  couper(AU.ctx);
  for (const q of c.sons) jouer(AU.ctx, S.banc, q.m, q.d, q.g, q.t);
  if (S.mains) bloquerQuestion(S, c.fin * 1000, c.dernier * 1000);
  return c.fin * 1000;
}
async function jouerNotes(notes, jeu) {
  if (!(await sonPret())) return;
  const n = notes.length, mel = jeu === 'mel', gamme = S.exo === 'rGammes';
  // écart entre deux départs de notes : réglable pour les intervalles ; chaque note sonne jusqu'à la suivante au moins
  const pas = gamme ? 0.38 : S.exo === 'rIntervalles' ? (S.r.ecart || 600) / 1000 : 0.6, dur = gamme ? 0.7 : Math.min(2.5, Math.max(1.1, pas + 0.5));
  couper(AU.ctx);
  notes.forEach((m, i) => jouer(AU.ctx, S.banc, m, mel ? dur : 1.8, mel ? 0.9 : 0.9 / Math.sqrt(n), mel ? i * pas : 0));
  const total = (mel ? (n - 1) * pas + dur : 1.8) * 1000;
  if (S.mains) bloquerQuestion(S, total, mel ? (n - 1) * pas * 1000 : 0);
  return total;
}
const jouerReco = (jeu) => ((jeu || S.it.jeu) === 'couleur' ? jouerCouleur(S.it.id, S.it.racine) : jouerNotes(S.it.notes, jeu || S.it.jeu));
// Une réponse barrée, jouée sur la même fondamentale, dans le même sens et de la même façon que la question.
function ecouterReponse(val) {
  const it = S.it;
  let notes;
  if (S.exo === 'rHarmonie') { jouerAccordGamme(val); return; }
  if (S.exo === 'rIntervalles') notes = [it.ref, it.ref + it.sens * +val];
  else if (S.exo === 'rAccords') notes = ACCORDS.find((a) => a.id === val).tons.map((t) => 48 + it.racine + t);
  else if (it.jeu === 'couleur') { jouerCouleur(val, it.racine); return; }
  else { const h = [...GAMMES.find((g) => g.id === val).tons, 12].map((t) => 48 + it.racine + t); notes = it.sens > 0 ? h : h.reverse(); }
  jouerNotes(notes, it.jeu);
}
function renderReco() {
  if (!S || S.kind !== 'reco' || !S.it) return;
  const r = S.r, it = S.it, liste = S.exo === 'rHarmonie' ? sansDoublon(r.gammes).map((id) => [id, gammeCourt(id)])
    : S.exo === 'rIntervalles' ? r.iv.map((st) => [st, INTERVALLES[st].court])
    : S.exo === 'rAccords' ? ACCORDS.filter((a) => r.types.includes(a.id)).map((a) => [a.id, natureAccord(a.id)])   // la nature seule : la fondamentale ne se reconnaît pas, elle s'écrirait pour rien   // une seule écriture de la fondamentale : celle de l'accord joué
      : GAMMES.filter((g) => r.types.includes(g.id)).map((g) => [g.id, gammeCourt(g.id)]);
  const b = (e, icone, label, cls = '') => `<button type="button" class="icone ${cls}" data-e="${e}" aria-label="${label}">${icone}</button>`;
  const apres = S.attend ? (it.jeu === 'harm' ? b('suite', ICONE.suite(28), 'Les notes l\'une après l\'autre') : '') + b('suivant', ICONE.suivant(28), 'Question suivante') : '';
  $('systems').style.gap = '0px';
  // Gammes d'un accord : le chiffrage se lit (le toucher le rejoue) ; un point par gamme à trouver, plein une fois trouvée
  const tete = S.exo !== 'rHarmonie' ? b('rejouer', ICONE.ecouter(48), 'Réécouter', 'grand')
    : `<button type="button" id="accord" data-e="rejouer" aria-label="Réécouter l'accord">${chiffrage(it.racine, it.id)}</button>`
      + `<div id="reste" role="img" aria-label="${S.trouves.size} sur ${it.bons.length} gamme${it.bons.length > 1 ? 's' : ''}">${it.bons.map((_, i) => `<i${i < S.trouves.size ? ' class="plein"' : ''}></i>`).join('')}</div>`;
  $('systems').innerHTML = tete + choixHTML(liste) + `<div id="apres">${apres}</div>`;
}

async function startEnreg(vocab = 'noms', retour = null, propose = false) {
  const au = await ouvrirSon(), at = new Date().toISOString();
  const s = { kind: 'enreg', exo: vocab === 'noms' ? 'noms' : vocab, vocab, retour, propose, input: 'voix', phase: 'intro', pcm: [], pcmN: 0, journal: [], liste: [], i: -1, level: 0, rate: au.ctx.sampleRate,
    over: false, pause: false, at, id: nouvelId(at) };
  S = s;
  au.sink = (y) => {
    if (s.over) return;
    let e = 0;
    for (let i = 0; i < y.length; i++) e += y[i] * y[i];
    s.level = Math.sqrt(e / Math.max(1, y.length));
    if (s.phase === 'dire') {
      const z = garder(s, y);
      if (s.ecoute) s.ecoute.push(z);                      // le son gardé, tel quel : l'apprentissage y retrouvera les mêmes énoncés
      if (s.pas && s.pcmN >= s.prochain) s.pas();
    }
  };
  $('systems').className = 'dire';
}
function serie() {
  const s = S;
  // chaque nom SERIE fois, dans le désordre, jamais deux fois de suite
  let liste;
  do {
    liste = [];
    for (let k = 0; k < SERIE; k++) liste.push(...VOCABS[s.vocab].mots);
    for (let i = liste.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [liste[i], liste[j]] = [liste[j], liste[i]]; }
  } while (liste.some((q, i) => i && q === liste[i - 1]));
  // À ton rythme : le mot suivant s'affiche dès que le précédent a été dit (un énoncé commencé après son affichage, fini
  // depuis un tiers de seconde). ?periode= garde l'ancien rythme fixe, pour les tests.
  const fixe = +params.get('periode') || 0;
  Object.assign(s, { phase: 'dire', liste, i: -1, pcm: [], pcmN: 0, journal: [], bilan: null, fichier: null, at: new Date().toISOString(), periode: fixe || ATTENTE_MS, ecoute: fixe ? null : new Ecoute() });
  if (s.ecoute) s.ecoute.onEnonce = (u) => { if (s.phase === 'dire' && s.i >= 0 && u.t0 * 1000 >= s.journal[s.journal.length - 1][0]) s.pas(); };
  renderEnreg();
  const pas = () => {
    if (S !== s || s.over || s.phase !== 'dire') return;
    s.i += 1;
    if (s.i >= s.liste.length) {
      // la série est apprise tout de suite ; le fichier reste partageable
      s.phase = 'fin'; s.fichier = diagFile();
      renderEnreg();
      const fichier = s.fichier, duree = s.pcmN / 16000;
      enroler(s.pcm.map((q) => Float32Array.from(q, (v) => v / 32768)), s.journal, s.periode, s.at, s.vocab)
        .then((r) => {
          s.bilan = r;
          // une série apprise part avec le son des séances (une série écartée, dont les mots ne sont pas sûrs, non)
          if (r.ok && prefs.garderSon !== false && fichier) sonGarder(fichier, duree).catch(() => {});
        }, (e) => { s.bilan = { ok: false, msg: 'Apprentissage impossible : ' + e.message }; })
        .then(() => { if (S === s) renderEnreg(); });
      return;
    }
    s.journal.push([Math.round(s.pcmN / 16), s.liste[s.i]]);
    renderEnreg();
    s.prochain = fixe ? s.pcmN + 16 * fixe : Infinity;
  };
  s.pas = pas; s.prochain = 16 * 600;
}
function renderEnreg() {
  const s = S, V = VOCABS[s.vocab], n = V.mots.length * SERIE, sec = Math.round(n * 1.5 / 5) * 5;
  let h;
  if (s.phase === 'intro') {
    h = `<p class="consigne">${s.propose ? `Une série pour affiner la reconnaissance : ${V.titre}.` : `Pour reconnaître ${V.titre}, l'app apprend ta voix.`} ${n} mots à dire, à ton rythme : le suivant vient dès que tu as dit le précédent (environ ${sec} s).</p>`
      + '<button type="button" class="primary" data-e="go">Enregistrer une série</button>'
      + (s.propose ? '<button type="button" class="lien" data-e="exo">Passer</button>' : '<button type="button" class="lien" data-e="imp">Importer un enregistrement</button>');
  } else if (s.phase === 'dire') {
    h = `<p class="mot">${s.i < 0 ? '' : maj(s.liste[s.i])}</p><p class="compte">${Math.max(0, s.i + 1)} / ${n}</p>`;
  } else {
    const q = s.bilan || { msg: 'Apprentissage en cours…' };
    h = q.ok ? `<p class="consigne">${q.n} mots appris. Vérification : ${q.juste} reconnus sur ${q.sur}.</p><button type="button" class="primary" data-e="exo">Commencer</button>`
      : `<p class="consigne">${q.msg || `Série inexploitable : ${q.n} mots trouvés sur ${q.total}. Recommence au calme.`}</p>`;
    h += '<button type="button" class="lien" data-e="go">Une autre série</button>';
    if (s.fichier) h += '<button type="button" class="lien" data-e="part">Partager l\'enregistrement</button>';
  }
  $('systems').style.gap = ''; $('systems').innerHTML = h;
}

// ---------- mains libres ----------
// Les exercices qui n'ont pas besoin de l'écran : reconnaissance (intervalles, accords, gammes) et chant (intervalles, accords,
// gammes). L'app dit l'exercice (voix du téléphone), on répond à voix haute, un son dit juste ou faux. Commandes : « encore »
// (réécouter), « suivant », « réponse », « stop » (changer d'exercice, puis finir). Le micro ignore ce que joue ou dit l'app.
const VOC_RECO = { rIntervalles: 'noms', rAccords: 'accords', rGammes: 'gammes' };
const ML_EXOS = [['Chant', [['intervalles', 'Intervalles'], ['accords', 'Accords'], ['gammes', 'Gammes']]], ['Reconnaissance', [['rIntervalles', 'Intervalles'], ['rAccords', 'Accords'], ['rGammes', 'Gammes']]]];
const DE = { intervalles: 'd\'intervalles', accords: 'd\'accords', gammes: 'de gammes' };
let bloques = [], parle = false;
// Fenêtre où le micro est ignoré : piano, voix de l'app, sons (plus 0,3 s d'écho).
function bloquer(ms, queue = 300) { const t = performance.now(), f = [t, t + ms + queue]; bloques = bloques.filter(([, b]) => b > t - 15000); bloques.push(f); return f; }
// Ce que le micro a pu capter de l'app n'est pas une réponse. Un énoncé qui déborde d'une fenêtre où l'app jouait n'est plus
// jeté : son début est coupé jusqu'à la fin de la fenêtre, et ce qui reste est classé s'il dure un quart de seconde au moins.
// Une réponse dite vite après la dernière note compte donc. Rend les trames à classer, ou null.
function partDite(u) {
  if (FUITE.etat === 'non') return u.c;                    // écouteurs : le micro n'entend pas l'app, tout ce qui est dit compte
  if (parle) return null;
  const fin = performance.now() - 320, debut = fin - (u.t1 - u.t0) * 1000;   // l'énoncé est rendu 0,32 s après sa fin
  let y = 0;
  for (const [a, b] of bloques) if (a < fin && b > debut - 150) y = Math.max(y, b);
  if (!y) return u.c;
  const c = u.c.slice(Math.max(0, Math.ceil((y - (debut - 80)) / 10)));      // une trame par centième ; l'énoncé garde 0,08 s d'avance
  return c.length >= 25 ? c : null;
}
// La fenêtre d'une question jouée s'arrête un quart de seconde après l'attaque de la dernière note (0,56 s au moins) : on
// peut répondre dès qu'on l'a entendue. Sauf si le micro capte le piano (haut-parleur du téléphone, voiture) : le niveau
// monte alors de plus de 12 dB sur le fond pendant que l'app joue seule, et la fenêtre couvre tout le son, comme avant.
// Fenêtre d'une question : jusqu'à un quart de seconde après l'attaque de la dernière note (0,56 s au moins) ; le début d'un
// énoncé qui la chevauche est coupé. Le reste du son du piano, s'il est capté, n'est pas une réponse : la reconnaissance le
// classe « rien ». Avec des écouteurs le micro n'entend pas l'app du tout : deux questions dont le début (avant qu'on puisse
// répondre) se joue sans que le niveau monte, et l'app écoute tout le temps, sans rien couper, même pendant qu'elle joue ou
// parle. Trois questions de suite où le niveau monte dès le début : le micro capte l'app, les fenêtres reviennent.
const FUITE = { etat: '?', calmes: 0, montees: 0 };       // '?' : pas encore su ; 'non' : le micro n'entend pas l'app ; 'oui'
function bloquerQuestion(s, total, dernier) {
  const court = Math.max(560, dernier + 250), f = bloquer(court, 0), fond = s.ecoute ? s.ecoute.fond : null;
  if (fond === null) return;
  // mesure pendant que l'app joue seule : avant la dernière attaque pour un intervalle ou une gamme, 0,4 s pour un accord
  const m = { fin: f[0] + Math.min(court - 60, Math.max(400, Math.min(dernier, 500))), max: -Infinity };
  s.fuite = m;
  setTimeout(() => {
    if (s.fuite === m) s.fuite = null;
    const monte = m.max > fond + 12, avant = FUITE.etat;
    if (!monte) { FUITE.calmes += 1; FUITE.montees = 0; if (FUITE.calmes >= 2) FUITE.etat = 'non'; }
    else { FUITE.montees += 1; if (FUITE.montees >= 3) { FUITE.etat = 'oui'; FUITE.calmes = 0; } }
    if (FUITE.etat !== avant) noter(FUITE.etat === 'non' ? 'le micro n\'entend pas l\'app : écoute continue' : `le micro capte l'app (+${Math.round(m.max - fond)} dB) : le début des réponses dites pendant le son est coupé`);
  }, m.fin - f[0] + 20);
}
const mesurerFuite = (s) => { const m = s.fuite; if (m && performance.now() < m.fin) { const db = 20 * Math.log10(s.ecoute.niveau + 1e-7); if (db > m.max) m.max = db; } };
// iOS n'autorise la voix de l'app qu'après un premier énoncé lancé par un toucher : on en lance un, vide, au toucher.
function debloquerVoix() { try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { /* voix absente */ } }
function taire() {
  try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* voix absente */ }
  if (voixEnCours) { try { voixEnCours.stop(); } catch (e) { /* déjà finie */ } voixEnCours = null; }
  parle = false;
}
// ---------- voix enregistrée ----------
// Sur iPhone, la voix de synthèse coupe le son de la page : le piano se tait et le micro ne rend plus rien. L'app dit donc
// ses phrases avec des enregistrements (voix/, un fichier par phrase, clé = texte sans accents ni ponctuation), joués par
// le contexte audio du piano, comme une note. La synthèse ne sert qu'aux phrases absentes de voix/index.json.
const VOIX = { index: null, cles: new Set(), tampons: new Map(), pret: null };
let voixEnCours = null;
const cleVoix = (texte) => texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function chargerVoix() {
  if (!VOIX.pret) {
    VOIX.pret = fetch('voix/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (j && j.cles) { VOIX.index = j; VOIX.cles = new Set(j.cles); }
      return VOIX.index;
    }).catch(() => null);
  }
  return VOIX.pret;
}
const urlVoix = (cle) => `voix/${cle}.${VOIX.index.ext || 'mp3'}?v=${VOIX.index.version || 1}`;   // nouveau jeu de phrases : nouvelle adresse
const voixPrete = () => VOIX.cles.size > 0 && !params.has('synthese');
function tamponVoix(ctx, cle) {
  if (!VOIX.tampons.has(cle)) {
    const p = fetch(urlVoix(cle)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((a) => new Promise((ok, ko) => ctx.decodeAudioData(a, ok, ko)));
    p.catch(() => VOIX.tampons.delete(cle));
    VOIX.tampons.set(cle, p);
    if (VOIX.tampons.size > 80) VOIX.tampons.delete(VOIX.tampons.keys().next().value);   // les plus anciennes repartent
  }
  return VOIX.tampons.get(cle);
}
// Hors ligne (voiture) : toutes les phrases passent en cache au début du mode, quelques-unes à la fois.
let voixChauffee = false;
async function chaufferVoix() {
  if (voixChauffee || !(await chargerVoix()) || !voixPrete()) return;
  voixChauffee = true;
  const l = [...VOIX.cles];
  const un = async () => { while (l.length) { const c = l.shift(); try { await fetch(urlVoix(c)); } catch (e) { /* hors ligne */ } } };
  await Promise.all([un(), un(), un(), un()]);
}
async function direEnregistre(cle) {
  const au = AU, ctx = au.ctx;
  if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), attendre(600)]);
  let b;
  try { b = await tamponVoix(ctx, cle); } catch (e) { noter(`phrase introuvable : ${cle}`); return; }
  if (AU !== au) return;
  const t0 = performance.now();
  parle = true;
  await new Promise((ok) => {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = b; g.gain.value = 0.9; src.connect(g); g.connect(ctx.destination);
    let fini = false;
    const fin = () => { if (fini) return; fini = true; if (voixEnCours === src) voixEnCours = null; parle = false; bloques.push([t0, performance.now() + 300]); ok(); };
    src.onended = fin;
    setTimeout(fin, b.duration * 1000 + 800);               // au cas où la fin ne serait pas signalée
    voixEnCours = src;
    src.start();
  });
}
async function dire(texte) {
  if (params.has('muet')) return;
  await chargerVoix();
  const cle = cleVoix(texte);
  if (voixPrete() && AU && VOIX.cles.has(cle)) return direEnregistre(cle);
  if (voixPrete()) noter(`phrase sans enregistrement : ${texte}`);
  return direSynthese(texte);
}
function direSynthese(texte) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return Promise.resolve();
  noter(`voix de synthèse : ${texte}`);
  return new Promise((ok) => {
    const t0 = performance.now(), u = new SpeechSynthesisUtterance(texte);
    u.lang = 'fr-FR'; u.rate = 1.05;
    const v = speechSynthesis.getVoices().find((q) => q.lang && q.lang.startsWith('fr'));
    if (v) u.voice = v;
    let fini = false;
    const fin = () => { if (fini) return; fini = true; parle = false; bloques.push([t0, performance.now() + 300]); ok(); };
    u.onend = fin; u.onerror = fin;
    setTimeout(fin, 1500 + 90 * texte.length);              // la fin d'énoncé n'arrive pas toujours
    parle = true; speechSynthesis.cancel(); speechSynthesis.speak(u);
  });
}
// ---------- son gardé vivant en mains libres ----------
// Sur iPhone, la voix de l'app peut interrompre le son de la page : le piano se tait et le micro ne rend plus rien. Après
// chaque énoncé, puis toutes les secondes, l'app vérifie que le son tourne et que le micro rend quelque chose ; sinon elle
// relance le son et reprend le micro. Un toucher sur l'écran fait de même. Le journal (fichier de diagnostic) garde tout.
const JOURNAL = [];
function noter(m) {
  JOURNAL.push([Math.round(performance.now()), m]);
  if (JOURNAL.length > 300) JOURNAL.shift();
  if (DEBUG && $('debug')) $('debug').textContent = `v${VERSION} · ${m}`;
}
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
// 'ok', ou ce qui empêche le micro de rendre du son. Un son exactement nul pendant `nulMs` compte aussi.
function etatMicro(nulMs = 4000) {
  if (!AU || !AU.micro || AU.ctx.state === 'closed') return 'ok';
  if (AU.ctx.state !== 'running') return `son de la page ${AU.ctx.state}`;
  if (!AU.mic.ouvert) return 'ok';                        // rendu exprès (micro coupé, réglages)
  const tr = AU.mic.piste, now = performance.now();
  if (!tr || tr.readyState === 'ended') return 'piste du micro finie';
  if (tr.muted) return 'piste du micro muette';
  if (now - AU.recu > 1200) return 'plus de son reçu';
  if (now - AU.vu > nulMs) return 'son nul';
  return 'ok';
}
let remise = null;
function remettreSon(pourquoi, geste = false) {
  if (remise) return remise;
  remise = (async () => {
    if (!AU || !AU.micro || AU.ctx.state === 'closed') return;
    const au = AU;
    noter(`remise : ${pourquoi}`);
    if (au.ctx.state !== 'running') { await Promise.race([au.ctx.resume().catch(() => {}), attendre(800)]); await attendre(300); }
    if (AU !== au || (S && S.muet) || !au.mic.ouvert) return;
    const e = etatMicro(4000);
    noter(e === 'ok' ? 'son repris' : `micro toujours muet (${e})`);
    // Le micro n'est rouvert que sur un toucher : sur iPhone, chaque réouverture redemande l'autorisation.
    if (e !== 'ok' && geste) {
      try { au.mic.coupe(); await au.mic.rouvre(); } catch (err) { noter(`micro refusé : ${err && err.name}`); return; }
      await attendre(500);
      noter(`micro rouvert au toucher : ${etatMicro(1e9)}`);
    }
  })().finally(() => { remise = null; });
  return remise;
}
// Après un énoncé : la sortie revient au son de la page (écouteurs Bluetooth), puis on vérifie que tout tourne.
async function apresVoix(s) {
  if (!AU || !AU.micro || S !== s || s.over) return;
  const t = performance.now();
  await attendre(200);
  const e = etatMicro(1e9);
  if (e !== 'ok' || !(AU.recu > t)) await remettreSon(`après la voix (${e !== 'ok' ? e : 'plus de son reçu'})`);
  if (S === s && !s.over && AU && AU.mic.ouvert) { const e2 = etatMicro(1e9); if (e2 !== 'ok') alerterMicro(s, e2); }
}
async function direPuis(s, texte) {
  await dire(texte);
  if (S !== s || s.over) return false;
  await apresVoix(s);
  return S === s && !s.over;
}
// Veille, toutes les secondes, pendant un exercice mains libres : le son de la page est relancé s'il s'arrête. Un micro
// qui ne rend plus rien ne se rouvre que sur un toucher : l'écran le demande, avec le son « faux ».
function alerterMicro(s, e) {
  if (s.alerte) return;
  s.alerte = true; noter(`micro sans réponse (${e})`);
  $('result').textContent = 'Le micro ne répond plus. Touche l\'écran.'; $('result').dataset.alerte = '1';
  if (s.kind === 'menuML') majAccueil();
  bip('faux');
}
setInterval(() => {
  const s = S;
  if (!s || !s.mains || s.over || s.pause || s.muet || parle || remise || document.hidden || !AU || !AU.micro) return;
  const e = etatMicro(4000);
  if (e === 'ok') {
    if (s.alerte) { s.alerte = false; $('result').textContent = ''; delete $('result').dataset.alerte; if (s.kind === 'menuML') majAccueil(); }
    return;
  }
  const now = performance.now();
  if (s.alerte || now - (s.remiseT || 0) < 3000) return;
  s.remiseT = now;
  remettreSon(`veille (${e})`).then(() => { if (S === s && !s.over) { const e2 = etatMicro(4000); if (e2 !== 'ok') alerterMicro(s, e2); } });
}, 1000);
// Sons : juste (deux notes qui montent), faux (deux notes graves qui descendent), note tenue (petit déclic). Dans tous les
// exercices, mains libres ou non ; la lecture de notes n'a que le son d'erreur, au toucher et au clavier MIDI (à la voix, le
// micro l'entendrait, et une note par demi-seconde ne laisse pas la place à un son par note).
function bip(type) {
  // un exercice au toucher n'a pas encore de son : il s'ouvre (sans micro) au premier besoin
  if (!AU || AU.ctx.state === 'closed') { const s = S; ouvrirSon(false).then(() => { if (S === s && AU) bip(type); }).catch(() => {}); return; }
  if (AU.ctx.state !== 'running') AU.ctx.resume().catch(() => {});
  const ctx = AU.ctx, t = ctx.currentTime + 0.01;
  const notes = type === 'juste' ? [[1318.5, 0, 0.09], [1760, 0.09, 0.16]] : type === 'faux' ? [[311.1, 0, 0.14], [233.1, 0.14, 0.24]] : [[1975.5, 0, 0.05]];
  for (const [f, d, l] of notes) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type === 'faux' ? 'triangle' : 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(type === 'note' ? 0.12 : 0.3, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + d + l);
    o.connect(g); g.connect(ctx.destination); o.start(t + d); o.stop(t + d + l + 0.02);
  }
  bloquer(450);
}
async function preparerVoix(s, ids) { s.vocs = {}; for (const id of ids) { const v = await voixApprise(id); if (v) s.vocs[id] = v; } }
// Un énoncé entendu : le nom le plus proche parmi ceux admis à cet instant (garder : vocabulaire → filtre), ou rien.
let classerML = function (s, u, garder) {
  const c = partDite(u);
  if (!c) return null;
  const f = traits(c);
  let best = null;
  for (const id of Object.keys(garder)) {
    const v = s.vocs && s.vocs[id];
    if (!v) continue;
    const r = v.voix.classer(f, -1, garder[id]), retenu = r.cls !== -1 && r.cls !== RIEN && r.dist <= v.seuil && r.autre >= 1.03 * r.dist;
    // par énoncé et par vocabulaire : début et fin dans le son (ms), vocabulaire, nom le plus proche, score, score du deuxième nom, 1 s'il est retenu
    if (s.entendu && s.entendu.length < 5000) s.entendu.push([Math.round(u.t0 * 1000), Math.round(u.t1 * 1000), id, r.cls, Math.round(r.dist * 100) / 100, Math.round(r.autre * 100) / 100, retenu ? 1 : 0]);
    if (retenu && (!best || r.dist < best.dist)) best = { id, cls: r.cls, dist: r.dist };
  }
  if (DEBUG && best) $('debug').textContent = `v${VERSION} · entendu : ${best.id} ${best.cls} à ${best.dist.toFixed(2)}`;
  return best;
};
const EN_EXO = ['encore', 'suivant', 'réponse', 'stop'];
function entendre(s, u) {
  if (s !== S || s.over || s.pause || s.muet) return;
  if (s.kind === 'chant') {
    if (u.t1 - u.t0 > 1.4) return;                         // une note chantée, pas une commande
    const r = classerML(s, u, { commandes: (c) => EN_EXO.includes(c) });
    if (r) commande(s, r.cls);
    return;
  }
  if (s.kind === 'reco') {
    if (u.t1 - u.t0 > 2.5) return;
    const voc = VOC_RECO[s.exo], admis = s.exo === 'rIntervalles' ? (c) => s.r.iv.includes(c + 1) : (c) => s.r.types.includes(c);
    const r = classerML(s, u, { commandes: (c) => EN_EXO.includes(c), [voc]: admis });
    if (!r) return;
    if (r.id === 'commandes') { commande(s, r.cls); return; }
    clearTimeout(s.relance);
    repondre(voc === 'noms' ? String(r.cls + 1) : r.cls);
    return;
  }
  if (s.kind === 'menuML') entendreMenu(s, u);
}
// Sans réponse au bout de 8 s, l'exercice est rejoué une fois. Une couleur de gamme dure jusqu'à 8,5 s : on lui laisse le
// temps de finir, puis le même délai pour répondre.
function relancer(s) {
  clearTimeout(s.relance);
  s.relance = setTimeout(() => { if (S === s && !s.over && !s.pause && s.etat !== 'ok') { s.ecoutes += 1; jouerReco(); } }, 8000 + (s.it && s.it.jeu === 'couleur' ? 8500 : 0));
}
const reponseDite = (s) => (s.exo === 'rIntervalles' ? INTERVALLES[s.it.st].nom : s.exo === 'rAccords' ? ACCORDS.find((a) => a.id === s.it.id).parle : GAMMES.find((g) => g.id === s.it.id).nom);
function texteChant(exo, it) {
  if (exo === 'intervalles') return `${INTERVALLES[it.st].nom} ${sensDe(it.st, it.sens)}`;
  if (exo === 'gammes') return `Gamme ${GAMMES.find((g) => g.id === it.id).nom}, ${it.sens > 0 ? 'en montant' : 'en descendant'}`;
  return `${racineParlee(racineNom(it.racine, it.id))} ${ACCORDS.find((a) => a.id === it.id).parle}`;
}
// Réponse dite en reconnaissance. Juste : son, puis la suite. Faux : son, puis l'exercice rejoué ; au deuxième faux, l'app
// dit la réponse. Trouvée après une erreur, joué ensemble : on l'entend encore note après note.
function repondreMains(s, val, juste) {
  if (s.premier === null) {
    s.premier = juste;
    s.v.push({ v: juste ? 'ok' : 'faux', rep: val, cls: +val - 1, st: s.it.st, quoi: s.it.quoi, ecoutes: s.ecoutes || 0, time: (performance.now() - s.t0) / 1000 });
  }
  if (!juste) {
    s.faux.add(String(val)); s.etat = 'faux'; s.erreurs = (s.erreurs || 0) + 1; render(); ligne(); bip('faux');
    if (s.erreurs >= 2) { setTimeout(() => { if (S === s && !s.over) donnerReponse(s); }, 400); return; }
    setTimeout(() => { if (S === s && !s.over && s.etat !== 'ok') { jouerReco(); relancer(s); } }, 450);
    return;
  }
  s.etat = 'ok'; s.bon = String(val); s.n += 1; render(); ligne(); bip('juste');
  if (s.v.length % 16 === 0) sauver(s);
  if (s.premier || s.it.jeu !== 'harm') { s.nextT = setTimeout(() => { if (S === s && !s.over) suivantReco(); }, s.premier ? 600 : 1000); return; }
  setTimeout(() => {
    if (S !== s || s.over) return;
    jouerReco('mel').then((ms) => { s.nextT = setTimeout(() => { if (S === s && !s.over) suivantReco(); }, (ms || 1500) + 500); });
  }, 450);
}
async function donnerReponse(s) {
  clearTimeout(s.relance);
  if (s.premier === null) { s.premier = false; s.v.push({ v: 'faux', rep: 'réponse', st: s.it.st, quoi: s.it.quoi, ecoutes: s.ecoutes || 0, time: (performance.now() - s.t0) / 1000 }); }
  s.etat = 'ok'; s.bon = s.exo === 'rIntervalles' ? String(s.it.st) : s.it.id; render(); ligne();
  if (!(await direPuis(s, reponseDite(s)))) return;
  const ms = await jouerReco(s.it.jeu === 'harm' ? 'mel' : undefined);
  s.nextT = setTimeout(() => { if (S === s && !s.over) suivantReco(); }, (ms || 1500) + 700);
}
function commande(s, c) {
  if (c === 'stop') { finExercice(s); return; }
  if (s.kind === 'reco') {
    if (c === 'encore') { s.ecoutes += 1; jouerReco(); relancer(s); }
    else if (c === 'réponse') donnerReponse(s);
    else if (c === 'suivant') {
      if (s.premier === null) s.v.push({ v: 'faux', rep: 'suivant', st: s.it.st, quoi: s.it.quoi, ecoutes: s.ecoutes || 0, time: (performance.now() - s.t0) / 1000 });
      suivantReco();
    }
  } else if (s.kind === 'chant') {
    if (c === 'encore') { s.replays += 1; s.j = 0; s.cents = []; s.fauxJ = -1; playRef(); }
    else if (c === 'réponse') aide('arpege');
    else if (c === 'suivant') suivant();
  }
}
// « stop » dans un exercice : on revient à l'accueil, au choix de l'exercice à la voix. Au choix, « stop » finit le mode.
function finExercice() { taire(); lancer('menuML'); }

// Mains libres est un état de l'accueil : même fenêtre, les exercices qui demandent l'écran se grisent. L'activer ouvre le
// micro (un seul accès pour tout le mode) et lance le choix à la voix ; toucher un exercice le lance en mains libres.
let ML = !ANDROID && params.has('mains-libres');
const ML_OK = ML_EXOS.flatMap(([, l]) => l.map(([exo]) => exo));
const QUESTIONS = ['Chant ou reconnaissance ?', 'Intervalles, accords ou gammes ?'];
function majAccueil() {
  const menu = S && S.kind === 'menuML' ? S : null;
  $('home').classList.toggle('ml', ML);
  $('mainslibres').setAttribute('aria-pressed', String(ML));
  for (const b of $('liste').querySelectorAll('button[data-exo]')) b.disabled = ML && !ML_OK.includes(b.dataset.exo);
  $('progres').disabled = ML;                             // en mains libres l'accueil écoute : pas de lecture à l'écran
  $('liste').dataset.famille = menu && menu.niveau === 2 ? (menu.famille === 'chant' ? 'chant' : 'reconnaissance') : '';
  if (ML) say(menu ? (menu.alerte ? 'Le micro ne répond plus. Touche l\'écran.' : QUESTIONS[menu.niveau - 1]) : 'Touche un exercice, ou l\'écran pour choisir à la voix.');
}
function basculerML() {
  if (occupe || ANDROID) return;
  if (ML) { ML = false; taire(); quitter(); say(''); return; }
  ML = true; majAccueil();
  chargerVoix().then(() => chaufferVoix());
  if (!voixPrete()) debloquerVoix();
  lancer('menuML');
}
// Dans un exercice qui s'y prête : le même exercice repart en mains libres, ou au toucher. Le mode vaut ensuite pour
// l'accueil aussi (× y ramène, à l'écoute, comme si le mode avait été pris depuis l'accueil).
function basculerMLExo() {
  if (occupe || ANDROID || !S || S.over || !ML_OK.includes(S.exo) || (S.kind !== 'chant' && S.kind !== 'reco')) return;
  const exo = S.exo;
  if (S.mains) { ML = false; taire(); lancer(exo); return; }
  ML = true;
  chargerVoix().then(() => chaufferVoix());
  lancerDepuisAccueil(exo);
}
// Choix de l'exercice à la voix : « chant » ou « reconnaissance », puis « intervalles », « accords » ou « gammes ».
async function startMenuML() {
  const au = await ouvrirSon(true);
  const s = { kind: 'menuML', exo: 'menuML', input: 'voix', mains: true, niveau: 1, famille: null, level: 0, over: false, pause: false, ecoute: new Ecoute() };
  await preparerVoix(s, ['commandes', 'noms', 'accords', 'gammes']);   // noms : voix livrée avec l'app
  s.ecoute.onEnonce = (u) => entendre(s, u);
  au.sink = (y) => { if (s.over) return; s.ecoute.push(y); s.level = s.ecoute.niveau; };
  S = s;
}
// La question est dite, puis redite une fois après quinze secondes sans réponse ; ensuite l'app écoute en silence.
function questionMenu(s, redite = false) {
  majAccueil();
  direPuis(s, QUESTIONS[s.niveau - 1]);
  clearTimeout(s.relance);
  if (!redite) s.relance = setTimeout(() => { if (S === s && !s.over) questionMenu(s, true); }, 15000);
}
function entendreMenu(s, u) {
  if (u.t1 - u.t0 > 2) return;
  const admis = s.niveau === 1 ? ['chant', 'reconnaissance', 'écoute', 'stop'] : ['intervalles', 'accords', 'gammes', 'stop'];   // « écoute » : séries d'avant
  const r = classerML(s, u, { commandes: (c) => admis.includes(c) });
  if (!r) return;
  if (r.cls === 'stop') { clearTimeout(s.relance); dire('Fin du mode mains libres.').then(() => { if (S === s) { ML = false; quitter(); say(''); } }); return; }
  if (s.niveau === 1) { s.famille = r.cls; s.niveau = 2; questionMenu(s); return; }
  const exo = s.famille !== 'chant' ? { intervalles: 'rIntervalles', accords: 'rAccords', gammes: 'rGammes' }[r.cls] : r.cls;
  if (VOC_RECO[exo] && !s.vocs[VOC_RECO[exo]]) { dire(`Il faut d'abord enregistrer ta voix pour les ${r.cls}.`); return; }
  clearTimeout(s.relance);
  lancer(exo, { mains: true });
}
// Tests : un mot reconnu, sans passer par le micro.
function entendreMenuTest(s, cls) { const garde = classerML; classerML = () => ({ id: 'commandes', cls, dist: 0 }); try { entendreMenu(s, { t0: 0, t1: 0.5, c: [] }); } finally { classerML = garde; } }
// ---------- progrès ----------
// Tout vient des séances gardées sur l'appareil (solfege.sessions). Par exercice : la justesse par jour travaillé (un jour de
// moins de dix réponses est réuni au précédent), le dernier jour en chiffre, et sur trente jours ce qui est le moins sûr.
// Justesse : la première réponse compte (lecture, reconnaissance) ; au chant, un exercice réussi sans reprise ni aide.
const EXOS = [['Lecture', [['notes', 'Notes'], ['noms', 'Intervalles']]], ['Chant', [['intervalles', 'Intervalles'], ['portee', 'Portée'], ['accords', 'Accords'], ['gammes', 'Gammes']]],
  ['Reconnaissance', [['rIntervalles', 'Intervalles'], ['rAccords', 'Accords'], ['rGammes', 'Gammes']]], ['Harmonie', [['rHarmonie', 'Gammes d\'un accord']]]];
const CHANTS = ['intervalles', 'portee', 'accords', 'gammes'];
const jourDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dureeDite = (s) => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
// Une séance gardée → { exo, t, jour, n, ok, dur (s), items: [{ cle, ok, rep }] }, ou null si elle n'est pas lisible.
function seanceLue(r) {
  try {
    const t = Date.parse(r.at);
    if (!r || isNaN(t)) return null;
    const exo = ['sol', 'fa', 'piano', 'deux'].includes(r.mode) ? 'notes' : r.mode, base = { exo, t, jour: jourDe(new Date(t)) };
    if (exo === 'notes') {
      const rep = (r.notes || []).filter((q) => q[2] === 1 || q[2] === 0);
      const items = rep.map((q, i) => { const dt = i && q[4] !== null && rep[i - 1][4] !== null ? q[4] - rep[i - 1][4] : null; return { cle: `${q[0]}:${q[1]}`, ok: q[2] === 1, dt: dt !== null && dt > 0 && dt <= 5000 ? dt : null }; });
      const n = (r.ok || 0) + (r.faux || 0);
      return { ...base, n, ok: r.ok || 0, dur: r.dur || 0, rate: r.rate || 0, items };
    }
    const it = r.items || [];
    if (exo === 'noms') return { ...base, n: it.length, ok: it.filter((q) => q[1]).length, dur: it.length ? it[it.length - 1][3] / 1000 : 0, items: it.map((q) => ({ cle: q[0], ok: !!q[1], rep: q[2] })) };
    if (exo[0] === 'r') {
      const cle = (q) => (exo === 'rIntervalles' ? Math.abs(q[0][1] - q[0][0]) : q[0][0]), rep = (v) => (exo === 'rIntervalles' && /^\d+$/.test(String(v)) ? +v : v);
      return { ...base, n: it.length, ok: it.filter((q) => q[1]).length, dur: it.length ? it[it.length - 1][3] / 1000 : 0, items: it.map((q) => ({ cle: cle(q), ok: !!q[1], rep: rep(q[2]) })) };
    }
    if (CHANTS.includes(exo)) {
      const cle = (q) => (exo === 'intervalles' ? Math.abs(q[0][1] - q[0][0]) : exo === 'portee' ? Math.abs((midiOf(q[0][1][0]) + q[0][1][1]) - (midiOf(q[0][0][0]) + q[0][0][1])) : q[0][0]);
      const items = it.map((q) => ({ cle: cle(q), ok: !q[4] && !q[5] }));
      // écarts des notes tenues, en cents (médiane de chaque tenue ; la première note d'un intervalle est donnée, pas chantée)
      return { ...base, n: items.length, ok: items.filter((q) => q.ok).length, dur: it.reduce((a, q) => a + (q[1] || 0), 0) / 1000, items, ecarts: it.flatMap((q) => (Array.isArray(q[2]) ? q[2] : [])) };
    }
  } catch (e) { /* séance d'un format inconnu */ }
  return null;
}
function seancesLues() {
  let a = [];
  try { a = JSON.parse(localStorage.getItem('solfege.sessions') || '[]'); } catch (e) { /* stockage indisponible */ }
  return (Array.isArray(a) ? a : []).map(seanceLue).filter((q) => q && q.n > 0);
}
const pct = (ok, n) => (n ? Math.round(100 * ok / n) : 0);
function bilanDe(exo, seances, now = Date.now()) {
  const mes = seances.filter((q) => q.exo === exo).sort((a, b) => a.t - b.t);
  if (!mes.length) return null;
  const jours = [], seuil = CHANTS.includes(exo) ? 6 : 10;
  for (const q of mes) {
    const d = jours[jours.length - 1];
    if (d && d.jour === q.jour) { d.n += q.n; d.ok += q.ok; continue; }
    if (d && (d.n < seuil || q.n < seuil && mes.filter((x) => x.jour === q.jour).reduce((a, x) => a + x.n, 0) < seuil)) { d.n += q.n; d.ok += q.ok; d.jour = q.jour; d.t = q.t; continue; }
    jours.push({ jour: q.jour, t: q.t, n: q.n, ok: q.ok });
  }
  const mois = mes.filter((q) => q.t >= now - 30 * 864e5), par = new Map();
  for (const q of mois) for (const it of q.items) {
    const a = par.get(it.cle) || { cle: it.cle, n: 0, ok: 0, pris: new Map() };
    a.n += 1; if (it.ok) a.ok += 1; else if (it.rep !== undefined && it.rep !== null && it.rep !== 'réponse' && it.rep !== 'suivant') a.pris.set(it.rep, (a.pris.get(it.rep) || 0) + 1);
    par.set(it.cle, a);
  }
  // le moins sûr d'abord : au moins trois essais et moins de 90 %, classés par justesse puis par nombre d'essais ;
  // « pris pour » : la mauvaise réponse la plus fréquente, si elle est revenue au moins deux fois
  const faibles = [...par.values()].filter((a) => a.n >= 3 && pct(a.ok, a.n) < 90).map((a) => {
    const [pris, fois] = [...a.pris].filter(([r]) => String(r) !== String(a.cle)).sort((x, y) => y[1] - x[1])[0] || [];
    return { cle: a.cle, n: a.n, acc: pct(a.ok, a.n), pris: fois >= 2 ? pris : undefined };
  }).sort((a, b) => a.acc - b.acc || b.n - a.n);
  const dernier = jours[jours.length - 1], n30 = mois.reduce((a, q) => a + q.n, 0), ok30 = mois.reduce((a, q) => a + q.ok, 0);
  const lus = mois.filter((q) => q.rate), cadence = exo === 'notes' && lus.length ? Math.round(lus.reduce((a, q) => a + q.rate * q.n, 0) / lus.reduce((a, q) => a + q.n, 0)) : null;
  const ec = mois.flatMap((q) => q.ecarts || []);
  const precision = ec.length >= 5 ? { abs: Math.round(ec.reduce((a, v) => a + Math.abs(v), 0) / ec.length), biais: Math.round(ec.reduce((a, v) => a + v, 0) / ec.length), n: ec.length } : null;
  return { exo, precision, points: jours.slice(-12).map((d) => ({ jour: d.jour, acc: pct(d.ok, d.n), n: d.n })), acc: pct(dernier.ok, dernier.n), acc30: n30 ? pct(ok30, n30) : null, n30,
    dur30: mois.reduce((a, q) => a + q.dur, 0), seances30: mois.length, cadence, faibles };
}
function semaine(seances, now = Date.now()) {
  const jours = [];
  for (let k = 6; k >= 0; k--) { const d = new Date(now - k * 864e5); jours.push({ jour: jourDe(d), lettre: 'dlmmjvs'[d.getDay()], fait: false, auj: k === 0 }); }
  let dur = 0;
  for (const q of seances) { const j = jours.find((x) => x.jour === q.jour); if (j) { j.fait = true; dur += q.dur; } }
  return { jours, n: jours.filter((j) => j.fait).length, dur };
}
// Tendance : au plus douze jours travaillés, trait gris ; le dernier jour porte un point bleu. Le chiffre à côté est ce point.
function tendanceSVG(points, W = 96, H = 26, dates = false) {
  const v = points.map((q) => q.acc), lo = Math.min(...v), hi = Math.max(...v), mil = (lo + hi) / 2, demi = Math.max(10, (hi - lo) / 2) * 1.15;
  const m = 5, x = (i) => (points.length > 1 ? m + i * (W - 2 * m) / (points.length - 1) : W - m), y = (a) => r2(H / 2 - (a - mil) / demi * (H / 2 - m));
  const dit = (j) => { const [, mo, d] = j.split('-'); return `${+d} ${['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][+mo - 1]}`; };
  const fin = points.length - 1;
  let o = points.length > 1 ? `<polyline points="${points.map((q, i) => `${r2(x(i))},${y(q.acc)}`).join(' ')}" fill="none" stroke="${SOFT}" stroke-opacity="0.6" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  o += `<circle cx="${r2(x(fin))}" cy="${y(v[fin])}" r="4" fill="${BLUE}" stroke="#F5F1E6" stroke-width="2"/>`;
  if (dates) o += points.map((q, i) => `<circle cx="${r2(x(i))}" cy="${y(q.acc)}" r="11" fill="transparent"><title>${dit(q.jour)} : ${q.acc} % (${q.n})</title></circle>`).join('');
  const label = `Justesse par jour travaillé : ${points.map((q) => `${q.acc} %`).join(', ')}`;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${o}</svg>`
    + (dates && points.length > 1 ? `<div class="compte" style="display:flex;justify-content:space-between;width:${W}px"><span>${dit(points[0].jour)}</span><span>${dit(points[fin].jour)}</span></div>` : '');
}
function etiquette(exo, cle) {
  if (['noms', 'rIntervalles', 'intervalles', 'portee'].includes(exo)) return INTERVALLES[cle] ? INTERVALLES[cle].court : String(cle);
  if (exo === 'accords' || exo === 'rAccords' || exo === 'rHarmonie') return ACCORDS.some((a) => a.id === cle) ? (exo === 'accords' ? chiffrage(0, cle) : natureAccord(cle)) : String(cle);
  return GAMMES.some((g) => g.id === cle) ? gammeCourt(cle) : String(cle);
}
// Lecture de notes : une barre par note, de la plus grave à la plus aiguë (clé de fa puis clé de sol). Une barre haute est
// une note qui pose problème : part d'erreurs, ou temps de lecture (écart moyen avec la réponse précédente, réponses justes).
// Toucher ou glisser sur les barres choisit une note : elle se dessine sur sa portée, avec ses chiffres.
function notesPar(seances, now = Date.now()) {
  const par = new Map();
  for (const q of seances) {
    if (q.exo !== 'notes' || q.t < now - 30 * 864e5) continue;
    for (const it of q.items) {
      const a = par.get(it.cle) || { cle: it.cle, clef: +it.cle.split(':')[0] ? 'fa' : 'sol', p: +it.cle.split(':')[1], n: 0, ok: 0, t: 0, nt: 0 };
      a.n += 1; if (it.ok) { a.ok += 1; if (it.dt) { a.t += it.dt; a.nt += 1; } }
      par.set(it.cle, a);
    }
  }
  const liste = [];
  for (const clef of ['fa', 'sol']) {
    const l = [...par.values()].filter((a) => a.clef === clef);
    if (!l.length) continue;
    const lo = Math.min(...l.map((a) => a.p)), hi = Math.max(...l.map((a) => a.p));
    for (let p = lo; p <= hi; p++) {
      const a = l.find((x) => x.p === p);
      liste.push(a && a.n >= 3 ? { clef, p, n: a.n, err: 100 - pct(a.ok, a.n), ms: a.nt ? Math.round(a.t / a.nt) : null } : { clef, p, n: a ? a.n : 0, err: null, ms: null });
    }
  }
  return liste;
}
function porteeNote(clef, p) {
  const s = 9, yb = r2((Math.max(8, p) / 2 + 1.2) * s), W = Math.round(9.2 * s), H = Math.round(yb + (-Math.min(0, p) / 2 + 1.2) * s);
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${porteeChant([{ p, alt: 0 }], [INK], -1, W, s, yb, clef)}</svg>`;
}
const HISTO = { liste: [], mesure: 'err', sel: -1 };
function histoHTML() {
  const { liste, mesure } = HISTO, W = 353, H = 96, n = liste.length, trou = liste.some((q) => q.clef === 'fa') && liste.some((q) => q.clef === 'sol') ? 10 : 0;
  const pas = (W - trou) / n, large = Math.max(2, Math.min(24, pas - 2)), v = liste.map((q) => q[mesure]), max = mesure === 'err' ? Math.max(10, ...v.filter((x) => x !== null)) : Math.max(500, ...v.filter((x) => x !== null));
  const x = (i) => i * pas + (trou && liste[i].clef === 'sol' ? trou : 0);
  let o = `<line x1="0" x2="${W}" y1="8" y2="8" stroke="${INK}" stroke-opacity="0.12"/><line x1="0" x2="${W}" y1="${H}" y2="${H}" stroke="${INK}" stroke-opacity="0.28"/>`;
  liste.forEach((q, i) => {
    const h = q[mesure] === null ? 0 : Math.max(1.5, (H - 8) * q[mesure] / max), rr = Math.min(4, large / 2, h);
    const xx = r2(x(i) + (pas - large) / 2), y = r2(H - h);
    // barre arrondie du côté de la valeur, droite sur la ligne de base
    if (h) o += `<path data-b="${i}" d="M${xx},${H}V${r2(y + rr)}Q${xx},${y} ${r2(xx + rr)},${y}H${r2(xx + large - rr)}Q${r2(xx + large)},${y} ${r2(xx + large)},${r2(y + rr)}V${H}Z" fill="${SOFT}" fill-opacity="0.55"/>`;
    o += `<rect data-n="${i}" x="${r2(x(i))}" y="0" width="${r2(pas)}" height="${H + 6}" fill="transparent"/>`;
  });
  const haut = mesure === 'err' ? `${Math.round(max)} %` : `${(max / 1000).toFixed(1).replace('.', ',')} s`;
  const cles = ['fa', 'sol'].filter((c) => liste.some((q) => q.clef === c)).map((c) => `<span style="flex:${liste.filter((q) => q.clef === c).length}">${CLEFS[c].nom}</span>`).join(trou ? `<span style="flex:0 0 ${trou}px"></span>` : '');
  return `<div class="choice" role="radiogroup">${[['err', 'Erreurs'], ['ms', 'Temps de lecture']].map(([m, nom]) => `<button type="button" role="radio" aria-checked="${m === mesure}" data-m="${m}">${nom}</button>`).join('')}</div>`
    + `<div class="histo"><span class="compte haut">${haut}</span><svg id="histo" width="${W}" height="${H + 6}" viewBox="0 0 ${W} ${H + 6}" role="img" aria-label="${mesure === 'err' ? 'Part d\'erreurs' : 'Temps de lecture'} par note, de la plus grave à la plus aiguë">${o}</svg><div class="compte cles">${cles}</div></div>`
    + '<div id="lue" class="lue"></div>';
}
function choisirNote(i) {
  const q = HISTO.liste[i];
  if (!q || !$('histo')) return;
  HISTO.sel = i;
  for (const b of $('histo').querySelectorAll('path[data-b]')) { const oui = +b.dataset.b === i; b.setAttribute('fill', oui ? BLUE : SOFT); b.setAttribute('fill-opacity', oui ? '1' : '0.55'); }
  const nom = `${SYLLABES[noteInfo(q.clef, q.p).cls]}, ${CLEFS[q.clef].nom}`;
  $('lue').innerHTML = porteeNote(q.clef, q.p) + `<p class="compte" aria-label="${nom}">${q.err === null ? `${q.n ? `${q.n} fois : trop peu pour un chiffre` : 'jamais lue'}` : `${100 - q.err} % justes${q.ms ? ` · ${(q.ms / 1000).toFixed(1).replace('.', ',')} s` : ''} · ${q.n} fois`}</p>`;
}
function majHisto(mesure) {
  HISTO.mesure = mesure;
  $('histo-bloc').innerHTML = histoHTML();
  // la note la plus en difficulté pour cette mesure est choisie d'abord
  let pire = -1;
  HISTO.liste.forEach((q, i) => { if (q[mesure] !== null && (pire < 0 || q[mesure] > HISTO.liste[pire][mesure])) pire = i; });
  choisirNote(pire < 0 ? 0 : pire);
}
let progresVue = null;                                    // null (fermé), 'liste' ou l'exercice détaillé
function ouvrirProgres(exo = null) {
  const seances = seancesLues(), sem = semaine(seances);
  progresVue = exo || 'liste';
  let h = '', titre = 'Progrès';
  if (!exo) {
    h += `<div class="jours" role="img" aria-label="${sem.n} jour${sem.n > 1 ? 's' : ''} travaillé${sem.n > 1 ? 's' : ''} sur les sept derniers">${sem.jours.map((j) => `<b${j.auj ? ' class="auj"' : ''}>${j.lettre}</b>`).join('')}${sem.jours.map((j) => `<i${j.fait ? ' class="fait"' : ''}></i>`).join('')}</div>`;
    h += `<p class="compte">${sem.n ? `${sem.n} jour${sem.n > 1 ? 's' : ''} sur 7 · ${dureeDite(sem.dur)}` : 'Rien cette semaine'}</p>`;
    let lignes = '';
    for (const [rubrique, liste] of EXOS) {
      const faits = liste.map(([e, nom]) => [e, nom, bilanDe(e, seances)]).filter((q) => q[2]);
      if (!faits.length) continue;
      lignes += `<p class="rubrique">${rubrique}</p>` + faits.map(([e, nom, b]) => `<button type="button" class="tuile" data-p="${e}" aria-label="${rubrique}, ${nom} : ${b.acc} %"><span>${nom}</span>${tendanceSVG(b.points)}<output>${b.acc} %</output></button>`).join('');
    }
    h += lignes ? `<div class="tuiles">${lignes}</div>` : '<p class="consigne">Les séances s\'inscriront ici.</p>';
  } else {
    const [rubrique, liste] = EXOS.find(([, l]) => l.some(([e]) => e === exo)), b = bilanDe(exo, seances), chant = CHANTS.includes(exo);
    titre = `${rubrique} · ${liste.find(([e]) => e === exo)[1]}`;
    h += `<p class="chiffre">${b.acc} %<small>${chant ? 'du premier coup' : 'justes'}, dernier jour</small></p>`;
    h += `<div class="tendance">${tendanceSVG(b.points, 280, 56, true)}</div>`;
    if (b.acc30 !== null) h += `<p class="compte">30 jours : ${b.acc30} % · ${b.n30} ${exo === 'notes' ? 'notes' : chant ? 'exercices' : 'réponses'} · ${dureeDite(b.dur30)}${b.cadence ? ` · ${b.cadence} justes par minute` : ''}</p>`;
    // chant : à combien de cents de la note les tenues validées tombent, et de quel côté
    if (b.precision) h += `<p class="compte">Notes tenues à ${b.precision.abs} cents près en moyenne${Math.abs(b.precision.biais) >= 5 ? `, plutôt trop ${b.precision.biais < 0 ? 'bas' : 'haut'} (${b.precision.biais > 0 ? '+' : '−'}${Math.abs(b.precision.biais)})` : ''}</p>`;
    const faibles = exo === 'notes' ? [] : b.faibles.slice(0, 6);
    if (exo === 'notes') { HISTO.liste = notesPar(seances); if (HISTO.liste.length) h += '<p class="rubrique">Note par note, sur 30 jours</p><div id="histo-bloc"></div>'; }
    if (faibles.length) {
      h += '<p class="rubrique">Le moins sûr, sur 30 jours</p>';
      if (exo === 'notes') {
        // rien ici : la lecture de notes a son propre dessin, plus bas
      } else {
        h += '<div class="jauges">' + faibles.map((q) => `<span>${etiquette(exo, q.cle)}</span><div class="piste" role="img" aria-label="${q.acc} % sur ${q.n}"><i style="width:${q.acc}%"></i></div><output>${q.acc} %</output>`
          + (q.pris !== undefined ? `<span class="pris">le plus souvent pris pour ${etiquette(exo, q.pris)}</span>` : '')).join('') + '</div>';
      }
    }
  }
  $('sheet-titre').textContent = titre; $('sheet').setAttribute('aria-label', titre);
  $('reglages').innerHTML = h;
  $('sheet').hidden = false; $('sheet').scrollTop = 0;
  if ($('histo-bloc')) majHisto(HISTO.mesure);
}
function fermerProgres() {
  if (progresVue && progresVue !== 'liste') { ouvrirProgres(); return; }   // du détail, on revient à la liste
  progresVue = null; $('sheet').hidden = true;
  $('sheet-titre').textContent = 'Réglages'; $('sheet').setAttribute('aria-label', 'Réglages');
}

// ---------- réglages ----------
// Ouverts depuis l'exercice, qui attend : seulement les réglages de cet exercice. À la fermeture, il reprend, ou repart
// avec les nouveaux réglages s'ils ont changé. On change d'exercice depuis l'accueil.
let avant = '';
const rang = (titre, corps) => `<div class="rang">${titre ? `<span>${titre}</span>` : ''}${corps}</div>`;
const radios = (k, opts, cur) => `<div class="choice" role="radiogroup">${opts.map(([v, t]) => `<button type="button" role="radio" aria-checked="${v === cur}" data-a="set" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div>`;
const coches = (k, opts, on) => `<div class="choice">${opts.map(([v, t, l]) => `<button type="button" role="checkbox" aria-checked="${on(v)}" data-a="tog" data-k="${k}" data-v="${v}"${l ? ` aria-label="${l}"` : ''}>${t}</button>`).join('')}</div>`;
// Un réglage qui s'allume ou s'éteint : son nom en titre, « Oui » et « Non » dessous, comme tout choix des réglages.
const ouiNon = (titre, k, on) => rang(titre, `<div class="choice" role="radiogroup" aria-label="${titre}">${[[1, 'Oui'], [0, 'Non']].map(([v, t]) => `<button type="button" role="radio" aria-checked="${!!on === !!v}" data-a="bool" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div>`);
const fleches = (k, bas, haut, quoi) => `<button type="button" data-a="pas" data-k="${k}" data-v="-1" aria-label="${quoi} : plus grave"${bas ? '' : ' disabled'}>↓</button>`
  + `<button type="button" data-a="pas" data-k="${k}" data-v="1" aria-label="${quoi} : plus aiguë"${haut ? '' : ' disabled'}>↑</button>`;
// Étendue d'une clé dans un exercice à portée : la note la plus grave et la plus aiguë, réglées sur une petite portée.
function etendueHTML(clef, exo = 'notes') {
  const [lo, hi] = prefs[exo][clef];
  return `<div class="etendue">${miniPortee(clef, lo, hi, 9)}<div class="pas">${fleches(`${exo}.${clef}.0`, lo > P_MIN, hi - lo > 2, 'Note la plus grave')}<i></i>${fleches(`${exo}.${clef}.1`, hi - lo > 2, hi < P_MAX, 'Note la plus aiguë')}</div></div>`;
}
// Accords et gammes : les usuels, puis ceux du jazz, chacun sur sa ligne.
function rangsAccords(cle, choisis, nom) {
  const l = (jazz) => coches(cle, ACCORDS.filter((a) => !!a.jazz === jazz).map((a) => [a.id, nom(a.id)]), (v) => choisis.includes(v));
  return rang('Accords', l(false)) + rang('Accords jazz', l(true));
}
function rangsGammes(cle, choisies, parmi = GAMMES.map((g) => g.id)) {
  const l = (f) => coches(cle, GAMMES.filter((g) => parmi.includes(g.id) && f(g)).map((g) => [g.id, gammeCourt(g.id), g.nom]), (v) => choisies.includes(v));
  return rang('Gammes', l((g) => !g.mode && !g.jazz)) + rang('Modes', l((g) => !!g.mode)) + rang('Gammes jazz', l((g) => !!g.jazz));
}
function reglagesHTML() {
  const e = S.exo, r = prefs[e];
  let h = '';
  if (e === 'notes') {
    h += rang('Clé', radios('notes.clef', [['sol', 'Clé de sol'], ['fa', 'Clé de fa'], ['deux', 'Les deux']], r.clef));
    h += rang('Étendue', (r.clef === 'deux' ? ['sol', 'fa'] : [r.clef]).map((c) => etendueHTML(c, 'notes')).join(''));
    const reponses = [...(ANDROID ? [] : [['voix', 'À la voix']]), ['touches', 'Au toucher'], ...(navigator.requestMIDIAccess ? [['midi', 'Clavier MIDI']] : [])];
    if (reponses.length > 1) h += rang('Réponse', radios('notes.input', reponses, r.input));
    // lecture au tempo : une note par temps ; le clic s'entend dans le micro sur haut-parleur (à réserver aux écouteurs à la voix)
    h += ouiNon('Au tempo', 'notes.pulse', r.pulse);
    if (r.pulse) h += rang('Tempo (par minute)', glisse('notes.bpm', 30, 140, 2, bpmDe(r), 'Battements par minute')) + ouiNon('Clic', 'notes.clic', r.clic);
    if (r.input === 'midi' && !midi.inputs().length) h += `<p class="consigne">${midi.refus ? 'Accès MIDI refusé par le navigateur.' : `Aucun clavier MIDI détecté. Branche-le : la lecture reste ${ANDROID ? 'au toucher' : 'à la voix'} en attendant.`}</p>`;
  } else if (e === 'noms') {
    if (!ANDROID) h += rang('Réponse', radios('noms.reponse', [['voix', 'À la voix'], ['toucher', 'Au toucher']], r.reponse));
    h += ouiNon('Dièses et bémols', 'noms.alterations', r.alterations);
    h += rang('Clé', radios('noms.clef', [['sol', 'Clé de sol'], ['fa', 'Clé de fa'], ['deux', 'Les deux']], r.clef));
    h += rang('Étendue', (r.clef === 'deux' ? ['sol', 'fa'] : [r.clef === 'fa' ? 'fa' : 'sol']).map((c) => etendueHTML(c, 'noms')).join(''));
    h += rang('Intervalles', coches('noms.iv', TOUS.map((st) => [st, INTERVALLES[st].court, INTERVALLES[st].nom]), (v) => r.iv.includes(v)));
    if (r.reponse !== 'toucher') h += '<button type="button" class="lien" data-a="serie">Enregistrer une série de plus</button>';
  } else if (e[0] === 'r') {
    const gammes = (k) => rangsGammes(`${k}.types`, r.types);
    if (e === 'rHarmonie') {
      // les gammes de mêmes notes qu'une autre (ionien, éolien) ne sont pas proposées : elles feraient deux fois la même réponse
      h += rangsAccords('rHarmonie.types', r.types, (id) => chiffrage(0, id)) + rangsGammes('rHarmonie.gammes', r.gammes, sansDoublon(GAMMES.map((g) => g.id)));
    } else if (e === 'rIntervalles') {
      h += rang('Intervalles', coches(`${e}.iv`, TOUS.map((st) => [st, INTERVALLES[st].court, INTERVALLES[st].nom]), (v) => r.iv.includes(v)));
      h += rang('Notes jouées', coches(e, [['melodique', 'L\'une après l\'autre'], ['harmonique', 'Ensemble']], (v) => !!r[v]));
      const ec = r.ecart || 600;
      h += rang('Temps entre les deux notes', `<div class="pas"><button type="button" data-a="pas" data-k="rIntervalles.ecart" data-v="-1" aria-label="Plus court"${ec > 200 ? '' : ' disabled'}>−</button><output>${(ec / 1000).toFixed(1).replace('.', ',')} s</output>`
        + `<button type="button" data-a="pas" data-k="rIntervalles.ecart" data-v="1" aria-label="Plus long"${ec < 2000 ? '' : ' disabled'}>+</button></div>`);
      h += rang('Sens', coches(e, [['montant', 'Montant'], ['descendant', 'Descendant']], (v) => !!r[v]));
    } else if (e === 'rAccords') {
      h += rangsAccords(`${e}.types`, r.types, natureAccord);
      h += rang('Notes jouées', coches(e, [['plaque', 'Ensemble'], ['arpege', 'L\'une après l\'autre']], (v) => !!r[v]));
    } else {
      // jeu : la gamme montée ou descendue, ou sa couleur (l'accord de tonique puis une mélodie tirée à chaque écoute)
      if (e === 'rGammes') h += gammes(e) + rang('Jeu', radios('rGammes.jeu', [['gamme', 'Gamme'], ['couleur', 'Couleur']], r.jeu === 'couleur' ? 'couleur' : 'gamme'))
        + (r.jeu === 'couleur' ? '' : rang('Sens', coches(e, [['montant', 'Montant'], ['descendant', 'Descendant']], (v) => !!r[v])));
      else h += gammes(e) + rang('Sens', coches(e, [['montant', 'Montant'], ['descendant', 'Descendant']], (v) => !!r[v]));
    }
  } else {
    if (e === 'accords') {
      h += rangsAccords('accords.types', r.types, (id) => chiffrage(0, id));
    } else if (e === 'gammes') {
      h += rangsGammes('gammes.types', r.types);
      h += rang('Sens', coches(e, [['montant', 'Montant'], ['descendant', 'Descendant']], (v) => !!r[v]));
    } else {
      h += rang('Intervalles', coches(`${e}.iv`, TOUS.map((st) => [st, INTERVALLES[st].court, INTERVALLES[st].nom]), (v) => r.iv.includes(v)));
      h += rang('Sens', coches(e, [['montant', 'Montant'], ['descendant', 'Descendant']], (v) => !!r[v]));
      if (e === 'intervalles') h += ouiNon('Chanter d\'abord la note de départ', 'intervalles.depart', r.depart);
      if (e === 'portee') h += rang('Étendue', etendueHTML('sol', 'portee'));
      // Portée : le nombre de notes à chanter à la suite, à la glissière
      if (e === 'portee') h += rang('Notes à la suite', glisse('portee.n', 2, 6, 1, Math.max(2, Math.min(6, Math.round(r.n) || 2)), 'Nombre de notes à chanter à la suite'));
    }
    const t = prefs.tenue;
    // justesse : l'écart toléré autour de la note, en cents (100 cents = un demi-ton)
    h += rang('Justesse (cents)', radios('tol', TOLS.map((v) => [v, `±${v}`]), prefs.tol));
    h += rang('Tenue de la note', `<div class="pas"><button type="button" data-a="pas" data-k="tenue" data-v="-1" aria-label="Tenue plus courte"${t > 300 ? '' : ' disabled'}>−</button><output>${(t / 1000).toFixed(1).replace('.', ',')} s</output>`
      + `<button type="button" data-a="pas" data-k="tenue" data-v="1" aria-label="Tenue plus longue"${t < 2000 ? '' : ' disabled'}>+</button></div>`);
    h += ouiNon('Courbe de la voix', 'courbe', prefs.courbe);
  }
  if (S.garde !== undefined && !ANDROID) h += ouiNon('Garder le son des séances', 'garderSon', prefs.garderSon) + rang('', '<div id="sons" class="sons"></div>');
  if (S.mains && !ANDROID) {
    // la voix de l'app est livrée ; une série de plus, dite dans les conditions du moment, l'affine
    const voc = VOC_RECO[e];
    h += rang('Ma voix : une série de plus', `<div class="choice"><button type="button" data-a="voc" data-v="commandes">Commandes</button>${voc ? `<button type="button" data-a="voc" data-v="${voc}">${{ noms: 'Intervalles', accords: 'Accords', gammes: 'Gammes' }[voc]}</button>` : ''}</div>`);
  }
  if (DEBUG && S && S.pcm && S.pcmN) h += '<button type="button" id="share" data-a="part">Partager l\'audio de la séance</button>';
  return h;
}
// Glissière : la valeur suit le doigt, sans redessiner les réglages (le geste serait coupé).
const glisse = (k, min, max, pas, v, nom) => `<div class="glisse"><input type="range" min="${min}" max="${max}" step="${pas}" value="${v}" data-k="${k}" aria-label="${nom}"><output>${v}</output></div>`;
$('reglages').addEventListener('input', (e) => {
  const t = e.target;
  if (!t.matches || !t.matches('.glisse input[data-k]')) return;
  const [exo, cle] = t.dataset.k.split('.'), v = Math.max(+t.min, Math.min(+t.max, Math.round(+t.value) || +t.min));
  prefs[exo][cle] = v;
  t.nextElementSibling.textContent = v;
});
function ouvrirReglages() {
  if (!S || occupe) return;
  S.pause = true; clearTimeout(S.promptT);
  if (AU) { couper(AU.ctx); if (S.kind !== 'enreg' && !S.mains) AU.mic.coupe(); }
  if (S.mains) taire();
  if (S.kind === 'enreg' && S.phase === 'dire') S.phase = 'intro';     // une série interrompue est à refaire
  if (S.garde && S.pcmN) ranger(S);                                    // ce qui a été dit jusqu'ici est partageable tout de suite
  avant = JSON.stringify(prefs);
  $('reglages').innerHTML = reglagesHTML();
  $('sheet').hidden = false;
  majSons();
}
async function fermerReglages() {
  $('sheet').hidden = true;
  if (!S) return;
  if (JSON.stringify(prefs) !== avant) { savePrefs(); lancer(S.exo, S.mains ? { mains: true } : {}); return; }
  if (AU && !S.muet && S.input !== 'toucher' && !direct(S) && !AU.mic.ouvert) { try { await AU.mic.rouvre(); } catch (e) { quitter(); say('Micro refusé.'); return; } }
  S.pause = false;
  if (S.kind === 'notes' && S.rec) S.tStart = S.rec.time;               // ce qui a été dit pendant les réglages ne compte pas
  if (S.kind === 'chant') { if (S.phase === 'tenu') suivant(); else { S.j = 0; S.cents = []; playRef(); } }
  render();
}
function reglage(b) {
  const a = b.dataset.a, k = b.dataset.k, v = b.dataset.v;
  if (a === 'part') { shareAudio(); return; }
  if (a === 'sonsPart') { partagerSons(); return; }
  if (a === 'cleSaisir') { $('sons').insertAdjacentHTML('beforeend', '<input id="cle" hidden>'); majSons().then(() => { if ($('cle')) $('cle').focus(); }); return; }
  if (a === 'cleMettre') {
    b.disabled = true;
    activerEnvoi($('cle').value).then((msg) => { if (msg) { b.disabled = false; if ($('cle-msg')) $('cle-msg').textContent = msg; } else { if ($('cle')) $('cle').remove(); majSons(); } });
    return;
  }
  if (a === 'cleOter') {
    if (!b.dataset.sur) { b.dataset.sur = '1'; b.textContent = 'Arrêter : sûr ?'; return; }
    try { localStorage.removeItem('solfege.cle'); } catch (e) { /* stockage indisponible */ }
    ENVOI.etat = ''; majSons(); return;
  }
  if (a === 'sonsEff') {
    if (!b.dataset.sur) { b.dataset.sur = '1'; b.textContent = 'Effacer : sûr ?'; return; }
    sonEffacer().catch(() => {}).then(majSons); return;
  }
  if (a === 'serie') { $('sheet').hidden = true; savePrefs(); lancer('enreg', { vocab: 'noms', retour: 'noms' }); return; }
  if (a === 'voc') { $('sheet').hidden = true; savePrefs(); lancer('enreg', { vocab: v, retour: S.exo }); return; }
  if (a === 'set' && k === 'tol') {
    prefs.tol = +v;
  } else if (a === 'set') {
    const [e, c] = k.split('.'); prefs[e][c] = v;
    if (k === 'notes.input' && v === 'midi') midi.open().catch(() => { midi.refus = true; }).then(() => { if (!$('sheet').hidden) $('reglages').innerHTML = reglagesHTML(); });
  } else if (a === 'bool') {
    const [e, c] = k.split('.');
    if (c) prefs[e][c] = v === '1'; else prefs[e] = v === '1';
  } else if (a === 'tog' && k === 'courbe') {
    prefs.courbe = !prefs.courbe;
  } else if (a === 'tog' && k === 'garderSon') {
    prefs.garderSon = !prefs.garderSon;
  } else if (a === 'tog') {
    const [e, c] = k.split('.'), r = prefs[e];
    if (c) {                                                            // liste : intervalles ou accords, il en reste toujours un
      const x = c === 'iv' ? +v : v, i = r[c].indexOf(x);
      if (i < 0) r[c].push(x); else if (r[c].length > 1) r[c].splice(i, 1);
      if (c === 'iv') r[c].sort((p, q) => p - q);
    } else {
      r[v] = !r[v];
      // de chaque paire il reste toujours un choix
      for (const [x, y] of [['montant', 'descendant'], ['melodique', 'harmonique'], ['plaque', 'arpege']]) if ((v === x || v === y) && !r[x] && !r[y]) r[v === x ? y : x] = true;
    }
  } else if (a === 'pas') {
    if (k === 'tenue') prefs.tenue = Math.max(300, Math.min(2000, prefs.tenue + 100 * +v));
    else if (k === 'rIntervalles.ecart') prefs.rIntervalles.ecart = Math.max(200, Math.min(2000, (prefs.rIntervalles.ecart || 600) + 100 * +v));
    else {
      const [exo, clef, i] = k.split('.'), e = prefs[exo][clef];
      e[+i] += +v;
      e[0] = Math.max(P_MIN, Math.min(e[0], P_MAX - 2)); e[1] = Math.min(P_MAX, Math.max(e[1], e[0] + 2));
    }
  }
  $('reglages').innerHTML = reglagesHTML();
  majSons();
}

// ---------- clavier MIDI ----------
const midi = {
  access: null, refus: false,
  inputs() { return this.access ? Array.from(this.access.inputs.values()).filter((i) => i.state !== 'disconnected') : []; },
  async open() {
    if (!navigator.requestMIDIAccess) return false;
    if (!this.access) {
      this.access = await navigator.requestMIDIAccess();
      this.access.onstatechange = () => this.bind();
    }
    this.bind();
    return this.inputs().length > 0;
  },
  bind() {
    for (const i of this.inputs()) i.onmidimessage = (e) => { const [st, note, vel] = e.data; if ((st & 0xf0) === 0x90 && vel > 0) onMidiNote(note); };
  },
};

// ---------- démarrage ----------
// la version Android n'écoute pas les syllabes : ni modèle ni voix de l'app à charger
if (!ANDROID) modelP = fetch('model.json').then((r) => { if (!r.ok) throw new Error('modèle vocal introuvable'); return r.json(); }).then(loadModel);
if (modelP) modelP.catch((e) => say('Chargement impossible : ' + e.message));
if (navigator.requestMIDIAccess) { if (prefs.notes.input === 'midi') midi.open().catch(() => {}); } else if (prefs.notes.input === 'midi') prefs.notes.input = ANDROID ? 'touches' : 'voix';
// Un exercice touché sur l'accueil. S'il se fait à la voix avec des mots (noms d'intervalles, d'accords, de gammes,
// commandes), l'app propose d'abord une courte série à dire, une fois par jour et par vocabulaire : ce sont ces séries,
// dites dans les conditions du jour, qui améliorent la reconnaissance. Lancé à la voix, un exercice ne propose rien.
function vocabulaireDe(exo, mains) {
  if (ANDROID) return null;
  if (mains) return VOC_RECO[exo] || 'commandes';
  return exo === 'noms' && prefs.noms.reponse !== 'toucher' ? 'noms' : null;
}
function lancerDepuisAccueil(exo) {
  const mains = ML, voc = vocabulaireDe(exo, mains), jour = jourDe(new Date());
  if (mains) { if (!voixPrete()) debloquerVoix(); taire(); }
  // un vocabulaire qui a gagné des mots (rev) est proposé à nouveau, même s'il l'a déjà été aujourd'hui
  const cle = voc && VOCABS[voc].rev ? `${voc}:${VOCABS[voc].rev}` : voc;
  if (voc && !params.has('sans-serie') && (prefs.series || {})[cle] !== jour) {
    prefs.series = { ...(prefs.series || {}), [cle]: jour }; savePrefs();
    lancer('enreg', { vocab: voc, retour: exo, propose: true });
    return;
  }
  lancer(exo, mains ? { mains: true } : {});
}
$('liste').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-exo]');
  if (b && !b.disabled) lancerDepuisAccueil(b.dataset.exo);
});
// Accueil en mains libres : un toucher hors des boutons lance le choix à la voix, ou répare le son s'il s'est arrêté.
$('home').addEventListener('click', (e) => {
  if (!ML || occupe || e.target.closest('button')) return;
  if (!S) { if (!voixPrete()) debloquerVoix(); lancer('menuML'); return; }
  if (AU && AU.ctx.state !== 'running') AU.ctx.resume().catch(() => {});
  if (S.kind === 'menuML' && etatMicro(4000) !== 'ok') remettreSon('toucher', true);
});
$('clavier').addEventListener('pointerdown', (e) => {
  const k = e.target.closest('[data-t]');
  if (!k) return;
  e.preventDefault();
  k.classList.add('appuyee'); setTimeout(() => k.classList.remove('appuyee'), 120);
  onTouche(+k.dataset.t);
});
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !S || S.input !== 'touches' || !$('sheet').hidden) return;
  const i = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ'].indexOf(e.code);   // rangée du milieu, quelle que soit la disposition
  if (i < 0) return;
  const k = $('clavier').querySelector(`[data-t="${i}"]`);
  k.classList.add('appuyee'); setTimeout(() => k.classList.remove('appuyee'), 120);
  onTouche(i);
});
$('mainslibres').innerHTML = ICONE.ecouteurs(36);
$('mainslibres').hidden = ANDROID;
$('ml').innerHTML = ICONE.ecouteurs(24);
$('progres').innerHTML = ICONE.progres(36);
$('progres').addEventListener('click', () => { if (!occupe && !S) ouvrirProgres(); });
// barres des notes : toucher ou glisser choisit la note (la colonne entière répond, pas seulement la barre)
const viserNote = (e) => { const c = document.elementFromPoint(e.clientX, e.clientY); if (c && c.dataset && c.dataset.n !== undefined && c.closest('#histo')) choisirNote(+c.dataset.n); };
$('reglages').addEventListener('pointerdown', viserNote);
$('reglages').addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') viserNote(e); });
$('mainslibres').addEventListener('click', basculerML);
// cinq touches rapides sur le titre : active ou coupe le mode diagnostic (son partageable, syllabes entendues)
let taps = [];
document.querySelector('h1').addEventListener('click', () => {
  const t = Date.now(); taps = taps.filter((q) => t - q < 3000); taps.push(t);
  if (taps.length >= 5) {
    taps = []; DEBUG = !DEBUG;
    try { localStorage.setItem('solfege.debug', DEBUG ? '1' : '0'); } catch (e) { /* stockage indisponible */ }
    say(DEBUG ? 'Mode diagnostic activé.' : 'Mode diagnostic coupé.');
  }
});
$('quit').addEventListener('click', () => {
  if (S && S.kind === 'enreg' && S.retour) { lancer(S.retour, ML ? { mains: true } : {}); return; }
  if (ML && S && (S.mains || S.kind === 'enreg')) { taire(); lancer('menuML'); return; }   // retour à l'accueil, le micro reste ouvert pour la suite
  quitter();
});
$('regler').addEventListener('click', ouvrirReglages);
$('mic').addEventListener('click', micro);
$('ml').addEventListener('click', basculerMLExo);
$('aides').addEventListener('click', (e) => { const b = e.target.closest('button[data-h]'); if (b) aide(b.dataset.h); });
$('fermer').addEventListener('click', () => (progresVue ? fermerProgres() : fermerReglages()));
$('reglages').addEventListener('click', (e) => {
  const p = e.target.closest('button[data-p]');
  if (p) { ouvrirProgres(p.dataset.p); return; }
  const m = e.target.closest('button[data-m]');
  if (m) { majHisto(m.dataset.m); return; }
  const b = e.target.closest('button[data-a]'); if (b && !b.disabled) reglage(b);
});
$('systems').addEventListener('click', (e) => {
  if (!S || S.over || S.pause) return;
  // chant : toucher l'exercice rejoue la note de départ, et l'on reprend à la première note
  if (S.kind === 'chant' && S.phase === 'vise') { S.replays += 1; S.j = 0; S.cents = []; S.fauxJ = -1; playRef(); return; }
  const c = e.target.closest('button[data-r]');
  if (c) { repondre(c.dataset.r); return; }
  const b = e.target.closest('button[data-e]');
  if (b && S.kind === 'reco') {
    if (b.dataset.e === 'rejouer') { S.ecoutes += 1; jouerReco(); }
    else if (b.dataset.e === 'suite') jouerReco('mel');
    else if (b.dataset.e === 'suivant') suivantReco();
    return;
  }
  if (b && S.kind === 'enreg') {
    if (b.dataset.e === 'go') serie(); else if (b.dataset.e === 'imp') $('import').click(); else if (b.dataset.e === 'exo') lancer(S.retour || (ML ? 'menuML' : 'noms'), ML && S.retour ? { mains: true } : {}); else shareAudio();
  }
});
$('page').addEventListener('click', () => {
  if (S && S.pulse && S.pulse.arret) S.pulse.arret = false;          // la pulsation arrêtée repart, deux temps pour rien
  if (AU && AU.ctx.state !== 'running') AU.ctx.resume().catch(() => {});
  if (S && S.mains && !S.muet && etatMicro(4000) !== 'ok') { S.pannes = 0; remettreSon('toucher', true); }
  ligne();
});
$('import').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f || !S || S.kind !== 'enreg') return;
  const mine = S;
  try { mine.bilan = await importer(await f.arrayBuffer()); } catch (err) { mine.bilan = { ok: false, msg: 'Import impossible : ' + (err && err.message ? err.message : err) }; }
  if (S !== mine) return;
  mine.phase = 'fin'; mine.fichier = null; renderEnreg();
});
window.addEventListener('resize', render);
// Page masquée : le micro est rendu. Une série enregistrée et pas encore partagée est gardée (le partage lui-même peut masquer la page).
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !S || direct(S)) return;
  if (S.kind === 'enreg' && S.phase === 'fin') return;
  if (S.input === 'toucher') { if (AU) { couper(AU.ctx); fermerSon(); } return; }   // l'exercice reste, le son se rouvrira au retour
  quitter();
});
if (!ANDROID && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
// envoi automatique : ce qui attend part au lancement, au retour du réseau et au retour dans l'app
setTimeout(envoyerSons, 3000);
window.addEventListener('online', envoyerSons);
document.addEventListener('visibilitychange', () => { if (!document.hidden) envoyerSons(); });
// ?mains-libres (deuxième icône, raccourci) : l'accueil s'ouvre en mains libres ; le premier toucher ouvre le micro
if (!ANDROID) chargerVoix();
majAccueil();
window.__solfege = { VERSION, prefs, candidat: (cls, avant = 0.15) => onCandidate(S, { cls, conf: 0.9, time: S.rec.clock - avant }), sonListe, sonGarder, ENVOI, appareil, journal: JOURNAL, partDite, FUITE, fenetres: () => bloques, bilanDe, seancesLues, semaine, notesPar, get session() { return S; }, entendu: (id, cls) => { const s = S; if (!s) return; if (id === 'commandes') { if (s.kind === 'menuML') entendreMenuTest(s, cls); else commande(s, cls); } else if (s.kind === 'reco') repondre(id === 'noms' ? String(cls + 1) : cls); }, get son() { return AU; }, verdicts, onMidiNote, diagFile, get gateOff() { return gateOff; } };
