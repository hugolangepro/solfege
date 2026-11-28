// Toutes les phrases que dit l'app en mains libres, avec leur clé (même calcul que cleVoix dans app.js).
// node outils/voix_phrases.mjs → outils/voix_phrases.tsv (clé, tabulation, texte) et outils/voix_mac.sh (à lancer sur un Mac).
import { writeFileSync } from 'node:fs';
import { INTERVALLES, ACCORDS, GAMMES, sensDe, racineParlee } from '../chant.js';

const cleVoix = (texte) => texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DE = { intervalles: "d'intervalles", accords: "d'accords", gammes: 'de gammes' };
const phrases = [];
for (const e of ['intervalles', 'accords', 'gammes']) phrases.push(`Chant ${DE[e]}.`, `Reconnaissance ${DE[e]}.`);
phrases.push('Chant ou reconnaissance ?', 'Intervalles, accords ou gammes ?', 'Fin du mode mains libres.');
for (const v of ['intervalles', 'accords', 'gammes']) phrases.push(`Il faut d'abord enregistrer ta voix pour les ${v}.`);
INTERVALLES.forEach((iv, st) => { if (!iv) return; phrases.push(iv.nom, `${iv.nom} ${sensDe(st, 1)}`, `${iv.nom} ${sensDe(st, -1)}`); });
for (const g of GAMMES) phrases.push(g.nom, `Gamme ${g.nom}, en montant`, `Gamme ${g.nom}, en descendant`);
const racines = [];
for (const l of 'CDEFGAB') for (const a of ['', '♭', '♯']) racines.push(racineParlee(l + a));
for (const a of ACCORDS) { phrases.push(a.parle); for (const r of racines) phrases.push(`${r} ${a.parle}`); }

const vues = new Map();
for (const p of phrases) { const c = cleVoix(p); if (!vues.has(c)) vues.set(c, p); }
const tsv = [...vues].map(([c, p]) => `${c}\t${p}`).join('\n') + '\n';
writeFileSync(new URL('./voix_phrases.tsv', import.meta.url), tsv);

const sh = `#!/bin/bash
# Fabrique les phrases de la voix de Solfège avec une voix française du Mac (say). Résultat : ~/Desktop/solfege-voix.zip
# Lancer : bash voix_mac.sh   (une à deux minutes)
set -e
V="\${VOIX:-}"
if [ -z "$V" ]; then
  V=$(say -v '?' | grep -E 'fr_FR' | grep -iE 'premium|enhanced|amélior' | head -1 | sed -E 's/ +fr_FR.*//')
  [ -z "$V" ] && V=$(say -v '?' | grep -E 'fr_FR' | head -1 | sed -E 's/ +fr_FR.*//')
fi
[ -z "$V" ] && { echo "Aucune voix française installée (Réglages Système › Accessibilité › Contenu énoncé › Voix du système)"; exit 1; }
D=$(mktemp -d)/solfege-voix; mkdir -p "$D"
echo "$V" > "$D/voix.txt"
n=0
while IFS=$'\\t' read -r cle texte; do
  [ -z "$cle" ] && continue
  say -v "$V" -r 185 --file-format=WAVE --data-format=LEI16@24000 -o "$D/$cle.wav" "$texte"
  n=$((n+1))
done <<'PHRASES'
${tsv}PHRASES
(cd "$(dirname "$D")" && ditto -c -k --keepParent solfege-voix ~/Desktop/solfege-voix.zip)
echo "$n phrases avec la voix « $V » : ~/Desktop/solfege-voix.zip"
`;
writeFileSync(new URL('./voix_mac.sh', import.meta.url), sh);
console.log(vues.size, 'phrases');
