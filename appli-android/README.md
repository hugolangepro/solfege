# Solfège pour Android

La web app (racine du dépôt) emballée avec [Capacitor](https://capacitorjs.com) 9. La web app reste la référence : l'app
Android en est une copie, faite à chaque build par `outils/copier-web.mjs`. Rien n'est à recopier à la main.

## Ce qui change par rapport à la web app

La page de l'app porte `<html data-plateforme="android">`. `app.js` le lit (`ANDROID`) et :

- masque **Mains libres** (accueil et écouteurs dans les exercices) ;
- fait répondre **au toucher** en Lecture › Notes et Lecture › Intervalles (plus de réponse à la voix, plus de série de mots
  à enregistrer) ; un clavier MIDI resterait proposé si le navigateur de l'app le permettait (ce n'est pas le cas de la
  WebView Android aujourd'hui) ;
- ne garde **pas** le son des séances et n'**envoie rien** (l'envoi vers `solfege-donnees` est coupé) ;
- ne charge ni le modèle des syllabes, ni les exemples de voix, ni les phrases de `voix/` (voix « Eddy », réservée à un usage
  personnel : elles ne sont pas dans l'app), ni le service worker.

Le **chant** garde le micro : la hauteur de la voix (`pitch.js`) est mesurée sur le téléphone. Android demande l'accès au
micro une seule fois, au premier exercice de chant.

Pour voir cette version dans un navigateur : ajouter `?android` à l'adresse de la web app.

## Construire

Tout se fait dans GitHub Actions (`.github/workflows/android.yml`), à chaque push sur `main` et sur chaque pull request :

- sans clé d'envoi : un APK de test (clé de debug) ;
- avec la clé (4 secrets du dépôt, voir plus bas) : un APK et l'AAB pour Google Play, signés.

Les fichiers sont dans « Artifacts » en bas de la page du passage (onglet Actions du dépôt). Le numéro de version Android est
`100 + numéro du passage` ; le nom de version est `VERSION` de `app.js`.

En local (Node 24, JDK 21, SDK Android) : `npm ci && npm run sync`, puis `cd android && ./gradlew assembleDebug`.

## Secrets du dépôt (clé d'envoi)

`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, dans
Settings › Secrets and variables › Actions. La clé n'est jamais dans le dépôt.

## Fichiers

| Fichier | Rôle |
|---|---|
| `capacitor.config.json` | Identifiant `fr.hugolange.solfege`, nom, couleur du papier, barres du système claires |
| `outils/copier-web.mjs` | Copie la web app dans `www/` (ignoré par git) et marque la page android |
| `assets/` | Icône source (1024 px) ; `npx @capacitor/assets generate --android` refait icônes et écran de démarrage |
| `android/` | Projet Android natif. Modifié à la main : `AndroidManifest.xml` (micro, portrait), `res/values/styles.xml` et `colors.xml` (papier), `app/build.gradle` (signature, numéro de version) |

Politique de confidentialité : `confidentialite.html` à la racine, servie par GitHub Pages.
