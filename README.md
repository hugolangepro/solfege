# Solfège

App web personnelle de solfège. Lecture de notes : la page affiche deux portées en clé de sol ou en clé de fa, ou un système de piano (les deux clés ensemble) ; on répond à la voix (do, ré, mi, fa, sol, la, si), au toucher (un clavier d'une octave, do à si, sous les portées) ou au clavier MIDI. Chant d'intervalles : une note sonne, on chante la seconde, la hauteur de la voix se lit en direct.

## Utiliser

Adresse : https://hugolangepro.github.io/solfege/

- iPhone : ouvrir l'adresse dans Safari, puis Partager › Sur l'écran d'accueil. Lancer ensuite l'app depuis l'écran d'accueil : ses données sont séparées de celles de Safari.
- Mac : ouvrir l'adresse dans Chrome (le MIDI n'existe pas dans Safari), puis Installer.
- L'accueil liste les exercices : Lecture (Notes, Intervalles), Chant (Intervalles, Portée, Accords, Gammes) et Reconnaissance (Intervalles, Accords, Gammes). Un exercice ne s'arrête pas :
  il tourne jusqu'à ce qu'on le quitte (×). « Réglages », en haut de l'exercice, le met en attente et ne montre que les
  réglages de cet exercice ; à la fermeture il reprend, ou repart avec les nouveaux réglages. On change d'exercice depuis l'accueil.
  Réglages et Progrès (6 décembre) : la croix qui ferme est en haut à droite, là où la roue a ouvert ; le titre est au milieu.
  Commandes d'un exercice (3 décembre) : une seule rangée centrée, en bas, sous le pouce : les écoutes (notes ensemble, notes
  l'une après l'autre : icônes nues, des actions), puis le micro, dans un cercle (un état : ouvert ou coupé). La ligne d'état
  est juste au-dessus. En haut, × à gauche, réglages à droite et, au milieu, les écouteurs de Mains libres dans les exercices
  qui s'y prêtent (Chant sauf Portée, Reconnaissance) : on le touche une fois, le même exercice repart à la voix ; le toucher
  de nouveau le fait repartir au toucher. Le mode vaut ensuite pour l'accueil (× ramène à l'accueil à l'écoute).
- Cinq touches rapides sur le titre activent le mode diagnostic : syllabes entendues à l'écran, et partage du son de la séance depuis les réglages.

## Mains libres

Pour s'exercer sans regarder l'écran (en voiture, écouteurs). Mêmes noms qu'à l'accueil : Chant (Intervalles, Accords, Gammes)
et Reconnaissance (Intervalles, Accords, Gammes) ; Lecture et Chant › Portée demandent l'écran.

Mains libres est un état de l'accueil, pas un autre écran : l'icône d'écouteurs l'active (elle se souligne), les exercices qui
demandent l'écran se grisent, la ligne du bas dit la question en cours. L'activer ouvre le micro et lance le choix à la voix
(« Chant ou reconnaissance ? », puis « Intervalles, accords ou gammes ? » : la famille choisie reste en encre, l'autre
s'efface) ; toucher un exercice le lance en mains libres. La toucher à nouveau coupe le mode et rend le micro. Autres
entrées : l'adresse `?mains-libres` ; la page `mains-libres/`, à ajouter à l'écran d'accueil pour une deuxième icône
(sur iPhone, chaque icône a ses propres données : réglages et séries enregistrées ne sont pas partagés) ; l'accueil s'ouvre
alors en mains libres et attend un toucher (iOS n'autorise le son qu'après un geste). La question est dite, redite une fois
après quinze secondes, puis l'app écoute en silence. Progrès est grisé pendant le mode (l'accueil écoute).

- L'app dit l'exercice avec des phrases enregistrées (voir « Voix » plus bas) ; on répond à voix haute ; un son dit juste (deux notes qui montent) ou faux
  (deux notes graves). En reconnaissance, au deuxième faux l'app dit la réponse ; sans réponse au bout de 8 s, l'exercice est rejoué.
  En chant, un déclic à chaque note tenue, le son juste à la fin ; une reprise est annoncée par le son faux.
- Commandes : « encore », « suivant », « réponse », « stop ». « Stop » ramène au choix de l'exercice à la voix
  (« chant » ou « reconnaissance », puis « intervalles », « accords » ou « gammes ») ; « stop » au choix finit le mode.
  Le mot « écoute » des séries de commandes enregistrées avant le 28 novembre (.4) vaut encore « reconnaissance ».
- Le micro ignore ce que l'app joue ou dit, par fenêtres. Depuis le 29 novembre (.4), un énoncé qui déborde d'une fenêtre
  n'est plus jeté : son début est coupé, le reste est classé s'il dure un quart de seconde. La fenêtre d'une question
  s'arrête 0,25 s après l'attaque de la dernière note (0,56 s au moins) : une réponse dite vite compte. Si le micro capte
  le piano (niveau monté de plus de 12 dB sur le fond pendant que l'app joue seule : haut-parleur, voiture), la fenêtre
  couvre tout le son plus 0,3 s, comme avant ; le journal le note. Simulation (`/tmp`, non gardée) sur une série d'Hugo,
  sans piano capté : l'ancienne règle perdait 30 à 37 réponses sur 44, même dites 1,2 s après la deuxième note.
- Écoute continue (.5) : deux questions jouées sans que le niveau du micro monte → le micro n'entend pas l'app (écouteurs),
  et tout énoncé compte, même dit pendant que l'app joue ou parle (répondre par-dessus un intervalle rejoué). La mesure
  continue ; trois questions de suite où le niveau monte dans le premier tiers de seconde → le micro capte l'app, les
  fenêtres reviennent. L'état est remis à zéro quand le son se ferme. Sur haut-parleur, écouter pendant le son demanderait
  l'annulation d'écho du téléphone (non essayée : elle change la qualité du son et demande de rouvrir le micro).
- Autres façons de dire un intervalle (.5) : « sixte » et « six » (6M), « six mineur » (6m), « sept mineur » (7m), « sept
  majeur » (7M). Elles font partie des séries de noms d'intervalles (32 mots) et ne sont reconnues qu'une fois dites dans
  une série ; la série est proposée à nouveau (`rev` du vocabulaire).
- Sons de réponse (juste, faux, déclic de note tenue) : dans tous les exercices, mains libres ou non, deux fois plus forts
  qu'avant. Lecture de notes : son d'erreur seulement, au toucher et au clavier MIDI ; aucun à la voix (le micro
  l'entendrait). Un exercice au toucher ouvre le son, sans micro, au premier son.
- Faux déclenchements (1er décembre) : mesuré, un son qui n'est pas un mot était pris pour un nom une fois sur trois (bruits
  40/115, piano capté 18/40) : le score d'alignement sépare mal un mot d'un bruit. Remède : une classe « rien »
  (`voix-rien.json`, 295 exemples : mots d'Hugo des autres vocabulaires, syllabes de notes, piano de l'app entier et sans
  son début, voix fredonnée de synthèse ; `node outils/voix_rien.mjs`). Un son dont le plus proche voisin est « rien »
  n'est pas une réponse. Chaque vocabulaire ne prend que les sources qui ne se confondent pas avec ses mots (`rien:` dans
  `VOCABS`). Mesure sur des sons jamais appris (`node outils/voix_rien_eval.mjs`, bruits ESC-50 pour l'évaluation
  seulement) : 0 faux déclenchement sur 195 pour chaque vocabulaire ; vrais mots, chaque exemple contre tous les autres :
  intervalles 117 → 116 justes (4 → 2 faux), commandes 32 → 30, accords 30 → 28 (11 → 3 faux), gammes 48 → 47.
  `?sans-rien` la coupe. Le calcul passe de 19 à 56 ms par son (alignements abandonnés tôt).
- Fenêtre d'une question (1er décembre) : toujours 0,25 s après l'attaque de la dernière note, même si le micro capte le
  piano (sa fin est classée « rien »). La mesure « le micro entend-il l'app ? » se fait avant la dernière attaque, quand
  personne ne peut encore répondre : répondre vite n'empêche plus de passer en écoute continue.
- Micro : un seul accès pour tout le mode, à son activation ; l'accueil, le choix à la voix et les exercices gardent le même
  micro (× ou « stop » dans un exercice ramène à l'accueil, qui écoute). Les réglages d'un exercice mains libres ne rendent
  pas le micro. L'app ne rouvre jamais le micro d'elle-même : sur iPhone, chaque réouverture redemande l'autorisation.
- Voix : la voix de synthèse de l'iPhone coupe le son de la page (le piano se tait, la capture du micro meurt). Les phrases
  sont donc des enregistrements (`voix/<clé>.mp3`, clé = texte sans accents ni ponctuation, `voix/index.json`), joués par le
  contexte audio du piano. Liste : `node outils/voix_phrases.mjs` (345 phrases → `outils/voix_phrases.tsv` et
  `outils/voix_mac.sh`) ; fabrication sur un Mac : `bash outils/voix_mac.sh` (voix française du système, Premium si
  installée) ; conversion : `python3 outils/voix_convertir.py dossier_des_wav version` (mp3 mono 24 kHz, silences coupés,
  volume égalisé). Une phrase absente passe par la synthèse, notée au journal. `?synthese` force la synthèse.
  Hors ligne : les phrases sont mises en cache à l'activation du mode (cache gardé d'une version à l'autre).
  Publiées le 29 novembre (.1) : 345 phrases, voix « Eddy » du Mac d'Hugo, 1,9 Mo.
- Son gardé vivant : après chaque phrase, puis toutes les secondes, l'app vérifie que le contexte audio tourne (sinon elle le
  relance) et que le micro rend du son (piste vivante, non muette, son non nul pendant 4 s). Un micro mort ne se rouvre que sur
  un toucher : « Le micro ne répond plus. Touche l'écran. », avec le son faux. Journal dans le fichier de diagnostic. Tests :
  `tests/e2e_voix.py` (phrases enregistrées, un seul accès au micro), `tests/e2e_remise.py` (synthèse qui casse le son).
- Vocabulaires (une série de plus : réglages d'un exercice mains libres › Ma voix) : commandes (9 mots : encore, suivant, réponse, stop, chant, reconnaissance, intervalles, accords, gammes), noms d'accords (12, tels que
  dits : majeur, mineur, augmenté, triade diminuée, sus 4, mineur 7, maj 7, 7, mineur maj 7, 6, semi-diminué, diminué), noms de
  gammes (12). Livrées depuis le 28 novembre (.6), faites des séries d'Hugo : `noms.json` (intervalles), `voix-commandes.json`,
  `voix-accords.json`, `voix-gammes.json` (`node outils/voix_modele.mjs <vocabulaire> sortie.json séries.wav`). Une série
  livrée qui vient de l'appareil (même instant `at`, liste `sources`) n'y est pas comptée deux fois. Les séries partagées par l'app pourront être livrées de la
  même façon (`livre` dans `VOCABS`).
- Non vérifié sur iPhone : les phrases enregistrées avec le micro ouvert (le remède à la panne des versions .4 et .5), le son
  par Bluetooth (le micro des écouteurs ou de la voiture peut faire passer le son en qualité téléphone), la reconnaissance
  dans le bruit d'une voiture. Tests : `tests/e2e_mains.py`.

## Justesse au chant

Réglage « Justesse (cents) » des exercices de chant : ±50, ±35 (départ, depuis le 1er décembre) ou ±25. À ±50, une note à
mi-chemin entre deux demi-tons passait : une tierce majeure chantée 45 cents trop bas, « plutôt une tierce mineure », était
validée. La note compte quand la médiane de la tenue est dans la bande ; à 75 cents et plus, c'est une autre note (reprise).
Simulation (`node outils/chant_precision.mjs`, voix de synthèse avec vibrato, dérive, bruit, par la vraie chaîne) : la
mesure de hauteur est juste au cent près ; à ±25 comme à ±20, une voix juste est validée en 0,9 s, vibrato de ±40 compris ;
la tierce pure (−14 cents) passe partout ; la bande utile vaut la bande réglée plus la dérive de la voix. Progrès › Chant
affiche l'écart moyen des notes tenues et leur tendance (trop bas, trop haut). Tests : `tests/e2e_justesse.py`.

## Progrès

L'icône à côté des écouteurs, sur l'accueil. Tout vient des séances gardées sur l'appareil ; rien n'est envoyé.

- En haut, les sept derniers jours : un point plein par jour travaillé, le nombre de jours et le temps.
- Une ligne par exercice travaillé : nom, tendance (au plus douze jours travaillés, trait gris, le dernier jour en point
  bleu), justesse du dernier jour. Un jour de moins de dix réponses (six au chant) est réuni au précédent.
- Toucher une ligne : le chiffre du dernier jour, la tendance datée, le total sur trente jours (justesse, réponses, temps,
  cadence pour la lecture de notes), puis « le moins sûr » : au plus six éléments à moins de 90 % (trois essais au moins),
  en notation courte, avec une jauge et, s'il y en a une, la confusion revenue au moins deux fois (« pris pour C7 »). Pour
  la lecture de notes : une barre par note, de la plus grave à la plus aiguë (clé de fa, puis clé de sol), sur trente
  jours. Une barre haute est une note qui pose problème : part d'erreurs, ou temps de lecture (écart moyen avec la réponse
  précédente, réponses justes, pauses de plus de 5 s écartées). Toucher ou glisser choisit une note, dessinée sur sa portée
  avec ses chiffres ; la plus fautive est choisie d'abord. Moins de trois lectures : pas de barre.
- Justesse : la première réponse compte (lecture, reconnaissance) ; au chant, un exercice réussi sans reprise ni aide.
- Tests : `tests/e2e_progres.py` (séances fabriquées, chiffres comparés).

## Règles d'affichage (pour toute modification future)

- Intervalles et accords toujours en notation standard abrégée, jamais en toutes lettres : 2m 2M 3m 3M 4 TT 5 6m 6M 7m 7M ;
  accords en chiffrage jazz (C, C–, C+, C°, Csus4, C–7, C∆7, C7, C–∆7, C6, Cø7, C°7). La voix de l'app, elle, dit les noms. Seule exception : l'écran d'enregistrement des noms,
  qui affiche le mot à prononcer. Gammes : maj, min, min harm, penta maj, penta min ; modes par leur nom.
- Pas de texte quand une icône suffit (réglages, micro, écoute, notes ensemble, notes l'une après l'autre, suite).
- Le moins d'éléments possible à l'écran ; une note fausse est rouge, sans autre marque.
- Réponse juste (exercices à questions) : elle passe au vert et la question suivante vient en 0,28 s ; après une erreur, 0,9 s
  (en reconnaissance, on reste sur la question). En lecture de notes, une note lue s'efface en gris.

## Lecture sans fin

- Deux portées à l'écran, et une seule avec les deux clés (7 décembre ; avant : quatre et trois). Les portées gardent leur
  place. Dès que deux notes sont lues sur une portée, la portée précédente est remplacée par la suite ; après la dernière, la
  lecture reprend en haut. Avec les deux clés, la ligne unique se renouvelle par moitié : dès que deux notes de la seconde
  moitié sont lues, la première moitié est remplacée par les quatre notes suivantes, et inversement. Le repère bleu montre la
  note en cours.
- Au tempo (Réglages › Au tempo, 7 décembre) : une note par temps, de 30 à 140 par minute, réglé à la glissière. Le repère
  avance d'une note à chaque temps, qu'on ait répondu ou non ; une pastille bat au milieu de la barre du haut, et un clic peut
  marquer le temps. Une réponse compte pour le temps le plus proche, de 0,3 temps avant à 0,7 temps après ; seule la première
  compte ; à la voix, la note est jugée sans l'alignement des syllabes (la syllabe tombe dans un temps ou non). Un temps passé
  sans réponse est une note manquée, en rouge. Deux temps pour rien au départ et après les réglages. Huit notes manquées de
  suite : la lecture s'arrête et ces huit notes sont oubliées ; un toucher la relance. Clic mesuré : un clic aussi fort que
  la voix, mêlé à l'enregistrement de référence, ne change aucun verdict (35 justes, 2 fausses, avec ou sans), et des clics
  seuls ne donnent aucune syllabe. Mesure faite sur un mélange numérique : un haut-parleur de téléphone dans une pièce reste à
  essayer.
- Étendue : pour chaque clé, la note la plus grave et la plus aiguë se règlent sur la portée des réglages, jusqu'à trois lignes
  supplémentaires de chaque côté. La place gardée autour des portées suit l'étendue.
- L'alignement des syllabes sur les notes travaille sur une fenêtre de 48 notes (`Suivi`, dans `engine.js`) : toutes les 16 notes
  lues, les verdicts des plus anciennes sont figés et la fenêtre repart 8 notes en arrière en rejouant les dernières syllabes.
  Sur 2000 notes simulées, les verdicts sont ceux d'un alignement unique sur toute la séquence.
- En bas : cadence et justesse sur les 32 dernières notes. La séance est gardée toutes les 32 notes et à la sortie.
- Réponse au toucher (Réglages › Réponse › Au toucher) : un clavier d'une octave, do à si, sous les portées, pour lire là où on
  ne peut pas parler. Seule la note compte, pas l'octave. Le micro reste fermé. Sur Mac, la rangée du milieu joue do à si : Q S D F G H J en AZERTY
  (A S D F G H J en QWERTY).

## Réglages : règles communes (7 décembre)

- Un réglage qui s'allume ou s'éteint s'écrit comme les autres : son nom en titre, « Oui » et « Non » dessous, le choix
  souligné (`ouiNon` dans `app.js`) : courbe de la voix, dièses et bémols, chanter d'abord la note de départ, au tempo, clic,
  garder le son des séances.
- Une valeur à choisir dans une plage se règle à la glissière (`glisse`) : notes à la suite, tempo.
- Tout exercice écrit sur une portée a son étendue, réglée comme en lecture de notes (`etendueHTML(clef, exo)`) : Lecture ›
  Notes, Lecture › Intervalles (par clé), Chant › Portée.

## Android (9 décembre)

L'app Android est cette web app emballée avec Capacitor : voir `appli-android/README.md`. Elle n'a ni Mains libres ni
réponse à la voix (lecture au toucher), ne garde ni n'envoie le son des séances ; le chant garde le micro. `?android`
montre cette version dans un navigateur. Build dans GitHub Actions (`.github/workflows/android.yml`), test :
`python3 tests/e2e_android.py`. Politique de confidentialité : `confidentialite.html`.

## Mise en ligne

Le site est servi par GitHub Pages depuis la branche `gh-pages`. Une mise à jour se pousse sur les deux branches :

    git push origin main main:gh-pages

L'app revalide ses fichiers à chaque ouverture : la nouvelle version arrive au lancement suivant, une à deux minutes après la poussée.

## Données

- Chaque page terminée est gardée sur l'appareil (`localStorage`, clé `solfege.sessions`, 2000 pages au plus). Rien ne quitte l'appareil.
- Une page : identifiant, date, mode (`sol`, `fa`, `piano`), façon de répondre, notes justes, fausses, non entendues, durée de lecture, cadence, précision. Une note : `[clé (0 sol, 1 fa), position sur la portée (0 = ligne du bas), verdict (1 juste, 0 faux, -1 non entendue, null non lue), réponse (syllabe 0 à 6 à la voix, numéro MIDI au clavier), instant en ms]`.
- La cadence se mesure entre la première et la dernière réponse : le temps de réaction avant la première note n'y entre pas.
- Fichier de diagnostic : un WAV (16 kHz, mono) du son tel que l'app l'a reçu, suivi d'un bloc `sLFG` qui porte en JSON les notes attendues, les syllabes entendues, les verdicts, le navigateur et les réglages du micro. `node tests/diag.mjs fichier.wav` le relit et repasse le son dans le moteur.
- Son des séances (réglages de chaque exercice à la voix › Son des séances, un seul choix pour tous, actif par défaut) : le son
  des séances à la voix — lecture de notes, lecture d'intervalles, reconnaissance en mains libres — est gardé sur l'appareil
  (IndexedDB `solfege-son`) par morceaux de cinq minutes, chacun au format du fichier de diagnostic ;
  12 morceaux au plus, les plus anciens partent. Les instants du JSON comptent depuis le début de la séance, dans le temps du
  son ; `debut` donne celui du morceau (en s). Lecture d'intervalles : `questions` [instant, demi-tons attendus], `entendu`
  [début, nom le plus proche, score, retenu, score du deuxième nom, fin]. Reconnaissance : `questions` [instant, ce qui
  sonne], `entendu` [début, fin, vocabulaire, nom, score, score du deuxième, retenu], `seuils`. Un reste de moins de 20 s n'est pas gardé. « Partager » envoie tous les morceaux (feuille de partage d'iOS),
  « Effacer » demande une confirmation. Rien ne quitte l'appareil sans ce partage. Ces fichiers servent à réentraîner la
  reconnaissance ; ils ne vont jamais dans le dépôt public.
- Envoi automatique (réglages › Son des séances › Envoi automatique…) : avec une clé d'accès collée une fois (jeton GitHub
  limité au dépôt privé `hugolangepro/solfege-donnees`, droit Contents en écriture ; gardée dans `solfege.cle`, jamais dans un
  fichier partagé), chaque morceau gardé et chaque série apprise part dans `son/<appareil>/<fichier>` (API GitHub, PUT
  contents), puis quitte l'appareil. Envoi au fil de la séance, au lancement, au retour du réseau ; une panne garde le morceau
  pour plus tard ; une clé refusée s'affiche dans les réglages. La clé est essayée sur le dépôt avant d'être gardée (dépôt
  public ou sans droit d'écriture : refusée). Sans clé, rien ne part. Tests : `tests/e2e_envoi.py` (GitHub simulé).
- L'app n'apprend pas seule de ses propres réponses : mesuré le 29 novembre sur trois séries d'intervalles
  (`node outils/voix_continu_eval.mjs`), cela dégrade (56 → 55 justes sur 61, 0 → 3 faux). La reconnaissance s'améliore par
  des séries dites (étiquetées) et par réentraînement hors ligne, vérifié avant publication. Pour tester le découpage : `?morceau=10` (morceaux de 10 s).

## Fichiers

- `index.html`, `app.js` : interface, déroulement des exercices, réglages.
- `engine.js` : écoute. Rééchantillonnage à 16 kHz, log-mel, modèle vocal, détection des syllabes, alignement sur les notes attendues.
  Une syllabe est reconnue dès que le modèle la donne à 95 % deux pas de suite (40 ms), sans attendre le sommet ; les syllabes moins nettes passent par le sommet confirmé 160 ms plus tard.
- `pitch.js` : hauteur de la voix en flux (méthode de McLeod après un passe-bas à 1 kHz), une mesure toutes les 10 ms.
- `chant.js` : chant. Tirage des intervalles, des notes sur la portée et des accords ; chiffrages ; jugement de la tenue.
- `portee.js` : dessin des portées, des notes, des altérations.
- `mains-libres/` : page d'entrée pour une deuxième icône d'écran d'accueil.
- `noms.js`, `noms.json` : noms d'intervalles dits à voix haute ; la voix de départ, et l'apprentissage sur l'appareil.
- `piano.js`, `piano/` : quatorze notes de piano enregistrées (voir NOTICE), transposées d'un demi-ton et demi au plus.
- `worklet-2.js` : relais du micro (`worklet.js` reste servi pour une page ouverte avant la mise à jour).
- `model.json` : modèle vocal entraîné sur la voix d'Hugo (séance de mesure du 25 novembre 2026). Sept syllabes et une classe de rejet.
  Depuis la version 3, il porte aussi un filtre « syllabe dite ou autre son » : un second petit réseau sur la même image de 300 ms, qui laisse intact le modèle des syllabes.
- `sw.js`, `manifest.webmanifest`, `icons/` : installation et usage hors ligne.
- `outils/` : scripts Python qui ont produit le modèle. Ils demandent l'enregistrement de la séance de mesure, qui n'est pas dans ce dépôt.
- `tests/` : contrôles du moteur sous Node (`node tests/pending.mjs`, `node tests/chant.mjs`) et de l'app dans Chrome (`python3 tests/e2e.py`, `python3 tests/e2e_midi.py`, `python3 tests/e2e_chant.py`), servie sous `/solfege/` comme en ligne. Ceux de la lecture à la voix demandent l'enregistrement ; celui du chant fabrique sa voix de synthèse.

## Affichage des réponses

- Note validée : elle passe en gris. Note fausse : elle passe en rouge. Aucun texte sous les notes.
- À la voix, une syllabe nette qui n'est pas la note attendue colore la note en rouge tout de suite. La syllabe suivante tranche : la bonne note la valide (correction), la note d'après la confirme fausse. Un silence de 2,5 s (1,2 s sur la dernière note) la confirme aussi.
- Une note que le micro n'a pas entendue reste noire ; elle ne compte ni juste ni fausse.

## Chant

Trois temps, sans chronomètre. Écoute : la note de départ sonne au piano ; toucher l'exercice la rejoue.
Vise : on cherche la note ; la courbe bleue montre la voix, la ligne du milieu est la note à chanter, les traits fins sont les demi-tons.
Tiens : la note compte après la tenue réglée (0,7 s au départ, de 0,3 à 2 s) dans la bande de ±50 cents, à l'octave près ; la bande
fonce pendant la tenue. Les 150 premières millisecondes d'une émission ne sont pas jugées, la médiane absorbe le vibrato,
un glissando qui traverse la bande ne compte pas. L'exercice suivant arrive seul.
Portée (7 décembre) : de 2 à 6 notes à chanter à la suite (Réglages › Notes à la suite, glissière). Chaque note est à un
intervalle coché de la précédente ; au-delà de deux notes, la suite tient dans une neuvième quand c'est possible (chantable
d'un trait), une même place ne porte pas deux altérations différentes, et toutes les notes restent dans l'étendue réglée.

Pas à tâtons : une autre note tenue une demi-seconde (à 75 cents au moins de la cible), ou plus de deux secondes au-delà de la
tenue pour trouver la note suivante, et l'exercice reprend à sa première note après avoir fait réentendre la note de départ ;
la note où l'on a buté reste rouge pendant ce temps. Rester sur la note précédente n'est pas une fausse note.
« Plaqué » et « Arpégé », en bas, font entendre toutes les notes ensemble ou l'une après l'autre ; on reprend ensuite à la première.
La courbe de la voix se masque dans les réglages.

Le micro de la barre, touché, rend le micro (dans la lecture de notes aussi) : l'app n'entend plus rien, le témoin orange de
l'iPhone s'éteint, le piano reste disponible. Retouché, il reprend le micro et l'exercice de chant repart de sa première note.
Le micro est aussi rendu pendant que les réglages sont ouverts. Le son est fermé dès que la page est cachée ; quand il joue,
le lecteur de l'écran verrouillé affiche « Solfège » et l'icône de l'app.

- Intervalles : le nom de l'intervalle et son sens sont écrits, sans portée. Les onze intervalles, de la seconde mineure à la
  septième majeure, se cochent un par un, ainsi que montant et descendant. Par défaut on chante d'abord la note de départ.
- Portée : deux notes écrites en clé de sol, à chanter l'une après l'autre ; la première sonne. Mêmes choix d'intervalles.
  La première note est naturelle, la seconde porte le bémol ou le dièse que demande l'intervalle.
- Accords : le chiffrage est écrit, la fondamentale sonne, les notes se chantent de bas en haut. Majeur, mineur, augmenté,
  diminué, sus4, mineur 7, majeur 7, 7, mineur majeur 7, 6, dans l'écriture du jazz : C–7, C∆7, C–∆7.
- Parce que la note est jugée à l'octave près, le sens d'un intervalle n'est pas vérifié.
- Une séance gardée : `mode` (`intervalles`, `portee`, `accords`), bande et tenue, et par exercice chanté
  `[ce qui était demandé, temps (ms), écart médian de chaque note (cents), réécoutes, reprises, aides]`.
- Réglages d'essai par l'adresse : `?tol=25` (bande en cents), `?tenue=500` (ms).
- Précision du suivi de hauteur sur sons de synthèse : moins de 0,2 cent de 73 à 880 Hz.

## Lecture d'intervalles

Deux notes à la suite sur la portée (clé de sol, clé de fa ou les deux, intervalles au choix) : dire le nom de l'intervalle.
Le bon nom grise les notes et amène l'intervalle suivant ; un autre nom les met en rouge jusqu'à la bonne réponse. Seule la
première réponse compte dans la cadence et la justesse.

Réponse à la voix ou au toucher (réglages) : au toucher, sans micro, les intervalles cochés sont proposés sous la portée.
Par défaut, deux notes naturelles ; « Dièses et bémols » ajoute les intervalles altérés.

À la voix, chaque nom dit est comparé à des exemples par alignement temporel (`noms.js`). L'app est livrée avec une voix de
départ, `noms.json` : 122 exemples tirés de trois séries d'Hugo (Mac, AirPods, iPhone), chacun réduit à 12 coefficients cepstraux
centrés par centième de seconde, sur un octet. Ce ne sont pas des sons, mais ils viennent de sa voix : le fichier est public
comme le reste du dépôt. `outils/noms_modele.mjs` le refabrique à partir des séries (hors dépôt) et affiche ce que vaut la
reconnaissance. Des séries enregistrées ou importées sur l'appareil (réglages › « Enregistrer une série de plus ») s'ajoutent
à cette voix et restent sur l'appareil (`solfege.noms`, quatre au plus).

Le score d'un nom est la moyenne de ses deux exemples les plus proches. Un énoncé est ignoré si son score dépasse 1,08 fois le
plus grand score d'un nom retrouvé à la vérification, ou si le deuxième nom est à moins de 3 %. Pendant l'enregistrement, les
noms avancent avec le son reçu, pas avec l'horloge : une coupure du micro ne décale plus le journal.

Séries à dire (29 novembre, .3). Une série = chaque mot deux fois, dans le désordre (22 à 24 mots, environ 35 s), à son
rythme : le mot suivant s'affiche dès que le précédent a été dit (un énoncé commencé après son affichage, fini depuis un tiers
de seconde) ; plus d'attente fixe de 2,5 s. Le son gardé est celui que l'écoute a reçu : l'apprentissage y retrouve les mêmes
énoncés. Une série dont moins d'un mot sur deux est retrouvé à la vérification est écartée (mots décalés, bruit) : ni apprise,
ni envoyée. Proposée en début de séance, une fois par jour et par vocabulaire, quand l'exercice est lancé au toucher : lecture
d'intervalles à la voix (noms d'intervalles) ; en mains libres, reconnaissance (noms de l'exercice) et chant (commandes).
« Passer » lance l'exercice. Lancé à la voix, un exercice ne propose rien. `?sans-serie` coupe la proposition (tests),
`?periode=` rend le rythme fixe (tests). Tests : `tests/e2e_serie.py`.

Mesures (26 novembre) : chaque exemple contre les 121 autres, 117 noms retrouvés sur 122 ; chaque série reconnue avec les deux
autres seulement, 43/44 (Mac), 44/44 (AirPods), 33/34 (iPhone).

## Gammes et accords : une seule liste

`ACCORDS` et `GAMMES` (dans `chant.js`) servent à tous les exercices : un accord ou une gamme ajouté à la liste apparaît dans les
réglages de chaque exercice qui en utilise. Gammes : majeure, mineure, mineure harmonique, pentatoniques majeure et mineure, et
les sept modes. Deux noms pour les mêmes notes (majeure et ionien, mineure et éolien) valent la même réponse.

- Chant › Gammes : le nom de la gamme est écrit, la tonique sonne, on chante jusqu'à l'octave, en montant ou en descendant.
  Mêmes règles que les autres exercices de chant ; « Écouter » joue la gamme.

## Reconnaissance

Le piano joue, on touche ce qu'on a entendu, parmi les réponses cochées dans les réglages (accords écrits sur la fondamentale
jouée). Sans micro. Le haut-parleur rejoue. Une mauvaise réponse est barrée ; la retoucher la fait entendre sur la même fondamentale,
pour comparer. Seule la première réponse compte. Trouvée du premier coup, la question suivante vient seule ; trouvée après une
erreur, on reste sur la question (écoute note après note si c'était joué ensemble, flèche pour passer à la suite).

- Intervalles : les deux notes l'une après l'autre ou ensemble, en montant ou en descendant ; temps entre les deux notes réglable (0,2 à 2 s, 0,6 s au départ).
- Accords : les notes ensemble ou l'une après l'autre. Les réponses ne portent que la nature de l'accord (–, ∆7, ø7…, « maj »
  pour l'accord majeur, qui n'a pas de signe), sans fondamentale, dans l'exercice, ses réglages et Progrès (5 décembre).
- Gammes : de la tonique à l'octave, en montant ou en descendant.
  Réglage « Jeu » : « Gamme » comme ci-dessus, ou « Couleur » (`couleurGamme` dans `chant.js`). L'accord de tonique est
  plaqué (majeur ou mineur selon la tierce de la gamme), puis replaqué doucement sous chaque geste (les échantillons du piano
  durent 2,6 s : c'est la seule façon de le faire durer). Au-dessus, trois gestes en croches régulières (0,22 s par note),
  séparés par une respiration : gamme montée ou descendue, arche, tierces brisées, marche par groupes de trois ou quatre,
  broderie, arpège rempli. Aucune note n'est allongée pour sa couleur ; seule la dernière note d'un geste dure. La ligne
  déborde de l'octave (deux notes dessous, deux dessus), passe par toutes les notes de la gamme, deux fois au moins par ses
  notes propres (6 du dorien, 2m du phrygien, 4 augmentée du lydien, 7m du mixolydien…), et finit par degrés conjoints sur
  la tonique. Notes sur le temps et notes hautes un peu plus fortes, attaques décalées de quelques millisecondes. 16 à 23
  notes, 7 à 8,5 s. Une réponse barrée fait entendre sa couleur sur la même tonique. En mains libres, une couleur n'est
  rejouée que 8 s après sa fin.
  Historique : une première couleur (2 décembre : une ligne de 9 à 12 notes posées, notes propres tenues deux fois plus
  longtemps) a coexisté avec celle-ci sous les noms « Couleur 1 » et « Couleur 2 » du 3 au 7 décembre ; Hugo l'a trouvée
  robotique et a demandé de ne garder que la seconde.

## Harmonie : gammes d'un accord (6 décembre)

Un accord s'affiche (C7♯11) et sonne ; on touche toutes les gammes, parmi celles cochées, qu'on peut jouer dessus. Un point par
gamme à trouver, plein une fois trouvée. Une gamme fausse est barrée ; la question compte juste si aucune fausse n'a été touchée.
Une réponse déjà marquée, ou n'importe laquelle une fois la question finie, fait entendre l'accord puis sa gamme. Au toucher
seulement (pas de mains libres). Code : `gammesPour`, `tirerAccordGammes` dans `chant.js` ; `repondreGammes` dans `app.js`.

Règle (`gammesPour`) : la gamme, sur la même fondamentale, contient toutes les notes de l'accord, et ne le contredit pas : pas de
tierce majeure sur un accord mineur, pas de quinte juste quand l'accord altère sa quinte. La seconde condition écarte ce que la
première laisserait passer à tort (la diminuée demi-ton – ton sur C–7). Résultat, conforme aux tables des manuels :

| Accord | Gammes |
|---|---|
| ∆7 | majeure, lydien |
| ∆7♯11 | lydien |
| ∆7♯5 | lydien ♯5 |
| –7 | mineure, dorien, phrygien, penta mineure, dorien ♭2, blues |
| –9 | mineure, dorien |
| –6 | dorien, mineure mélodique, dorien ♭2 |
| –∆7 | mineure harmonique, mineure mélodique |
| ø7 | locrien, locrien ♮2 |
| °7 | diminuée ton – demi-ton |
| 7 | mixolydien, lydien ♭7, mixolydien ♭13, mixolydien ♭9 ♭13, diminuée demi-ton – ton |
| 9 | mixolydien, lydien ♭7, mixolydien ♭13 |
| 7♯11 | lydien ♭7, diminuée demi-ton – ton |
| 7♭9 | mixolydien ♭9 ♭13, diminuée demi-ton – ton |
| 7♯9 | diminuée demi-ton – ton |
| 7♭13 | mixolydien ♭13, mixolydien ♭9 ♭13 |
| 7♯5 | altérée, par tons |
| 7alt (♯9, ♭13, sans quinte) | altérée |

Ajoutés le même jour aux deux listes communes (`jazz: true` : proposés dans les réglages de tous les exercices sur une ligne à
part, pas cochés d'office, absents des séries de mots et des mains libres faute de voix enregistrée) : douze accords (–6, –9, 9,
7sus4, 7♭9, 7♯9, 7♯11, 7♭13, 7♯5, 7alt, ∆7♯11, ∆7♯5) et douze gammes (les sept modes de la mineure mélodique, le mixolydien
♭9 ♭13, par tons, les deux diminuées, blues). Non retenus : gammes bebop (une gamme connue plus une note de passage),
mineure harmonique majeure, 13, 6/9. Limite de la règle : elle ne dit pas quelle gamme est la plus usuelle, ni les notes à
éviter (la quarte de la gamme majeure sur ∆7) ; et la pratique s'en écarte (blues sur un accord 7, altérée sur un 7 simple).

## Bruits

Sans filtre, le modèle des syllabes se déclenche sur presque tout son bref : il n'a appris que la voix. Le filtre a appris à
séparer les syllabes de l'enregistrement, passées par des pièces et des micros simulés, de bruits de synthèse (clics, coups,
souffles, bips, notes qui s'éteignent : `outils/synth_noise.py`). Aucun enregistrement tiers n'entre dans son entraînement.

Mesure sur 90 minutes de sons réels qu'il n'a jamais vus (jeu ESC-50, 27 classes, non fourni : licence CC BY-NC, utilisé pour
l'évaluation seulement, `node tests/bruits.mjs`) : 1,2 syllabe nette entendue à tort par minute, contre 21 sans filtre ;
frappe au clavier d'ordinateur : 0,3 par minute contre 57. La voix passe à plus de 98 % dans les conditions simulées
(réverbération, bruit de fond, bande passante réduite) et la lecture de l'enregistrement de mesure est inchangée.

Garde-fou dans l'app : si cinq détections de suite du modèle seul valident cinq notes de suite alors que le filtre en a écarté
au moins deux, c'est la voix qu'il écarte. Il est alors coupé sur cet appareil (clé `solfege.gate`) jusqu'au prochain modèle.

## Chiffres de référence

Validation croisée sur la séance de mesure, chaque série étant reconnue par un modèle entraîné sur les autres :
100 notes validées sur 100 à 60 par minute, 198 sur 200 à 120, 50 sur 50 en lecture libre, 276 sur 300 à 180.
Une fausse note simulée est repérée dans 97 à 99 % des cas.

Délai entre la syllabe (ancre du modèle, 10 à 20 ms avant le début de la voyelle) et le verdict, hors micro et affichage :
médiane 155 ms pour une note juste comme pour une note fausse (version du 25 novembre au matin : 350 ms, et une fausse note attendait la note suivante).

Ces chiffres valent pour le micro de l'iPhone capté par le Dictaphone. `outils/latency.py` les recalcule ; `outils/robust.py` mesure la tenue quand le son change (réverbération, bruit, bande passante).
