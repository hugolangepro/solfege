#!/bin/bash
# Fabrique les phrases de la voix de Solfège avec une voix française du Mac (say). Résultat : ~/Desktop/solfege-voix.zip
# Lancer : bash voix_mac.sh   (une à deux minutes)
set -e
V="${VOIX:-}"
if [ -z "$V" ]; then
  V=$(say -v '?' | grep -E 'fr_FR' | grep -iE 'premium|enhanced|amélior' | head -1 | sed -E 's/ +fr_FR.*//')
  [ -z "$V" ] && V=$(say -v '?' | grep -E 'fr_FR' | head -1 | sed -E 's/ +fr_FR.*//')
fi
[ -z "$V" ] && { echo "Aucune voix française installée (Réglages Système › Accessibilité › Contenu énoncé › Voix du système)"; exit 1; }
D=$(mktemp -d)/solfege-voix; mkdir -p "$D"
echo "$V" > "$D/voix.txt"
n=0
while IFS=$'\t' read -r cle texte; do
  [ -z "$cle" ] && continue
  say -v "$V" -r 185 --file-format=WAVE --data-format=LEI16@24000 -o "$D/$cle.wav" "$texte"
  n=$((n+1))
done <<'PHRASES'
chant-d-intervalles	Chant d'intervalles.
reconnaissance-d-intervalles	Reconnaissance d'intervalles.
chant-d-accords	Chant d'accords.
reconnaissance-d-accords	Reconnaissance d'accords.
chant-de-gammes	Chant de gammes.
reconnaissance-de-gammes	Reconnaissance de gammes.
chant-ou-reconnaissance	Chant ou reconnaissance ?
intervalles-accords-ou-gammes	Intervalles, accords ou gammes ?
fin-du-mode-mains-libres	Fin du mode mains libres.
il-faut-d-abord-enregistrer-ta-voix-pour-les-intervalles	Il faut d'abord enregistrer ta voix pour les intervalles.
il-faut-d-abord-enregistrer-ta-voix-pour-les-accords	Il faut d'abord enregistrer ta voix pour les accords.
il-faut-d-abord-enregistrer-ta-voix-pour-les-gammes	Il faut d'abord enregistrer ta voix pour les gammes.
seconde-mineure	seconde mineure
seconde-mineure-montante	seconde mineure montante
seconde-mineure-descendante	seconde mineure descendante
seconde-majeure	seconde majeure
seconde-majeure-montante	seconde majeure montante
seconde-majeure-descendante	seconde majeure descendante
tierce-mineure	tierce mineure
tierce-mineure-montante	tierce mineure montante
tierce-mineure-descendante	tierce mineure descendante
tierce-majeure	tierce majeure
tierce-majeure-montante	tierce majeure montante
tierce-majeure-descendante	tierce majeure descendante
quarte	quarte
quarte-montante	quarte montante
quarte-descendante	quarte descendante
triton	triton
triton-montant	triton montant
triton-descendant	triton descendant
quinte	quinte
quinte-montante	quinte montante
quinte-descendante	quinte descendante
sixte-mineure	sixte mineure
sixte-mineure-montante	sixte mineure montante
sixte-mineure-descendante	sixte mineure descendante
sixte-majeure	sixte majeure
sixte-majeure-montante	sixte majeure montante
sixte-majeure-descendante	sixte majeure descendante
septieme-mineure	septième mineure
septieme-mineure-montante	septième mineure montante
septieme-mineure-descendante	septième mineure descendante
septieme-majeure	septième majeure
septieme-majeure-montante	septième majeure montante
septieme-majeure-descendante	septième majeure descendante
majeure	majeure
gamme-majeure-en-montant	Gamme majeure, en montant
gamme-majeure-en-descendant	Gamme majeure, en descendant
mineure	mineure
gamme-mineure-en-montant	Gamme mineure, en montant
gamme-mineure-en-descendant	Gamme mineure, en descendant
mineure-harmonique	mineure harmonique
gamme-mineure-harmonique-en-montant	Gamme mineure harmonique, en montant
gamme-mineure-harmonique-en-descendant	Gamme mineure harmonique, en descendant
pentatonique-majeure	pentatonique majeure
gamme-pentatonique-majeure-en-montant	Gamme pentatonique majeure, en montant
gamme-pentatonique-majeure-en-descendant	Gamme pentatonique majeure, en descendant
pentatonique-mineure	pentatonique mineure
gamme-pentatonique-mineure-en-montant	Gamme pentatonique mineure, en montant
gamme-pentatonique-mineure-en-descendant	Gamme pentatonique mineure, en descendant
ionien	ionien
gamme-ionien-en-montant	Gamme ionien, en montant
gamme-ionien-en-descendant	Gamme ionien, en descendant
dorien	dorien
gamme-dorien-en-montant	Gamme dorien, en montant
gamme-dorien-en-descendant	Gamme dorien, en descendant
phrygien	phrygien
gamme-phrygien-en-montant	Gamme phrygien, en montant
gamme-phrygien-en-descendant	Gamme phrygien, en descendant
lydien	lydien
gamme-lydien-en-montant	Gamme lydien, en montant
gamme-lydien-en-descendant	Gamme lydien, en descendant
mixolydien	mixolydien
gamme-mixolydien-en-montant	Gamme mixolydien, en montant
gamme-mixolydien-en-descendant	Gamme mixolydien, en descendant
eolien	éolien
gamme-eolien-en-montant	Gamme éolien, en montant
gamme-eolien-en-descendant	Gamme éolien, en descendant
locrien	locrien
gamme-locrien-en-montant	Gamme locrien, en montant
gamme-locrien-en-descendant	Gamme locrien, en descendant
majeur	majeur
do-majeur	do majeur
do-bemol-majeur	do bémol majeur
do-diese-majeur	do dièse majeur
re-majeur	ré majeur
re-bemol-majeur	ré bémol majeur
re-diese-majeur	ré dièse majeur
mi-majeur	mi majeur
mi-bemol-majeur	mi bémol majeur
mi-diese-majeur	mi dièse majeur
fa-majeur	fa majeur
fa-bemol-majeur	fa bémol majeur
fa-diese-majeur	fa dièse majeur
sol-majeur	sol majeur
sol-bemol-majeur	sol bémol majeur
sol-diese-majeur	sol dièse majeur
la-majeur	la majeur
la-bemol-majeur	la bémol majeur
la-diese-majeur	la dièse majeur
si-majeur	si majeur
si-bemol-majeur	si bémol majeur
si-diese-majeur	si dièse majeur
mineur	mineur
do-mineur	do mineur
do-bemol-mineur	do bémol mineur
do-diese-mineur	do dièse mineur
re-mineur	ré mineur
re-bemol-mineur	ré bémol mineur
re-diese-mineur	ré dièse mineur
mi-mineur	mi mineur
mi-bemol-mineur	mi bémol mineur
mi-diese-mineur	mi dièse mineur
fa-mineur	fa mineur
fa-bemol-mineur	fa bémol mineur
fa-diese-mineur	fa dièse mineur
sol-mineur	sol mineur
sol-bemol-mineur	sol bémol mineur
sol-diese-mineur	sol dièse mineur
la-mineur	la mineur
la-bemol-mineur	la bémol mineur
la-diese-mineur	la dièse mineur
si-mineur	si mineur
si-bemol-mineur	si bémol mineur
si-diese-mineur	si dièse mineur
augmente	augmenté
do-augmente	do augmenté
do-bemol-augmente	do bémol augmenté
do-diese-augmente	do dièse augmenté
re-augmente	ré augmenté
re-bemol-augmente	ré bémol augmenté
re-diese-augmente	ré dièse augmenté
mi-augmente	mi augmenté
mi-bemol-augmente	mi bémol augmenté
mi-diese-augmente	mi dièse augmenté
fa-augmente	fa augmenté
fa-bemol-augmente	fa bémol augmenté
fa-diese-augmente	fa dièse augmenté
sol-augmente	sol augmenté
sol-bemol-augmente	sol bémol augmenté
sol-diese-augmente	sol dièse augmenté
la-augmente	la augmenté
la-bemol-augmente	la bémol augmenté
la-diese-augmente	la dièse augmenté
si-augmente	si augmenté
si-bemol-augmente	si bémol augmenté
si-diese-augmente	si dièse augmenté
triade-diminuee	triade diminuée
do-triade-diminuee	do triade diminuée
do-bemol-triade-diminuee	do bémol triade diminuée
do-diese-triade-diminuee	do dièse triade diminuée
re-triade-diminuee	ré triade diminuée
re-bemol-triade-diminuee	ré bémol triade diminuée
re-diese-triade-diminuee	ré dièse triade diminuée
mi-triade-diminuee	mi triade diminuée
mi-bemol-triade-diminuee	mi bémol triade diminuée
mi-diese-triade-diminuee	mi dièse triade diminuée
fa-triade-diminuee	fa triade diminuée
fa-bemol-triade-diminuee	fa bémol triade diminuée
fa-diese-triade-diminuee	fa dièse triade diminuée
sol-triade-diminuee	sol triade diminuée
sol-bemol-triade-diminuee	sol bémol triade diminuée
sol-diese-triade-diminuee	sol dièse triade diminuée
la-triade-diminuee	la triade diminuée
la-bemol-triade-diminuee	la bémol triade diminuée
la-diese-triade-diminuee	la dièse triade diminuée
si-triade-diminuee	si triade diminuée
si-bemol-triade-diminuee	si bémol triade diminuée
si-diese-triade-diminuee	si dièse triade diminuée
sus-quatre	sus quatre
do-sus-quatre	do sus quatre
do-bemol-sus-quatre	do bémol sus quatre
do-diese-sus-quatre	do dièse sus quatre
re-sus-quatre	ré sus quatre
re-bemol-sus-quatre	ré bémol sus quatre
re-diese-sus-quatre	ré dièse sus quatre
mi-sus-quatre	mi sus quatre
mi-bemol-sus-quatre	mi bémol sus quatre
mi-diese-sus-quatre	mi dièse sus quatre
fa-sus-quatre	fa sus quatre
fa-bemol-sus-quatre	fa bémol sus quatre
fa-diese-sus-quatre	fa dièse sus quatre
sol-sus-quatre	sol sus quatre
sol-bemol-sus-quatre	sol bémol sus quatre
sol-diese-sus-quatre	sol dièse sus quatre
la-sus-quatre	la sus quatre
la-bemol-sus-quatre	la bémol sus quatre
la-diese-sus-quatre	la dièse sus quatre
si-sus-quatre	si sus quatre
si-bemol-sus-quatre	si bémol sus quatre
si-diese-sus-quatre	si dièse sus quatre
mineur-sept	mineur sept
do-mineur-sept	do mineur sept
do-bemol-mineur-sept	do bémol mineur sept
do-diese-mineur-sept	do dièse mineur sept
re-mineur-sept	ré mineur sept
re-bemol-mineur-sept	ré bémol mineur sept
re-diese-mineur-sept	ré dièse mineur sept
mi-mineur-sept	mi mineur sept
mi-bemol-mineur-sept	mi bémol mineur sept
mi-diese-mineur-sept	mi dièse mineur sept
fa-mineur-sept	fa mineur sept
fa-bemol-mineur-sept	fa bémol mineur sept
fa-diese-mineur-sept	fa dièse mineur sept
sol-mineur-sept	sol mineur sept
sol-bemol-mineur-sept	sol bémol mineur sept
sol-diese-mineur-sept	sol dièse mineur sept
la-mineur-sept	la mineur sept
la-bemol-mineur-sept	la bémol mineur sept
la-diese-mineur-sept	la dièse mineur sept
si-mineur-sept	si mineur sept
si-bemol-mineur-sept	si bémol mineur sept
si-diese-mineur-sept	si dièse mineur sept
majeur-sept	majeur sept
do-majeur-sept	do majeur sept
do-bemol-majeur-sept	do bémol majeur sept
do-diese-majeur-sept	do dièse majeur sept
re-majeur-sept	ré majeur sept
re-bemol-majeur-sept	ré bémol majeur sept
re-diese-majeur-sept	ré dièse majeur sept
mi-majeur-sept	mi majeur sept
mi-bemol-majeur-sept	mi bémol majeur sept
mi-diese-majeur-sept	mi dièse majeur sept
fa-majeur-sept	fa majeur sept
fa-bemol-majeur-sept	fa bémol majeur sept
fa-diese-majeur-sept	fa dièse majeur sept
sol-majeur-sept	sol majeur sept
sol-bemol-majeur-sept	sol bémol majeur sept
sol-diese-majeur-sept	sol dièse majeur sept
la-majeur-sept	la majeur sept
la-bemol-majeur-sept	la bémol majeur sept
la-diese-majeur-sept	la dièse majeur sept
si-majeur-sept	si majeur sept
si-bemol-majeur-sept	si bémol majeur sept
si-diese-majeur-sept	si dièse majeur sept
sept	sept
do-sept	do sept
do-bemol-sept	do bémol sept
do-diese-sept	do dièse sept
re-sept	ré sept
re-bemol-sept	ré bémol sept
re-diese-sept	ré dièse sept
mi-sept	mi sept
mi-bemol-sept	mi bémol sept
mi-diese-sept	mi dièse sept
fa-sept	fa sept
fa-bemol-sept	fa bémol sept
fa-diese-sept	fa dièse sept
sol-sept	sol sept
sol-bemol-sept	sol bémol sept
sol-diese-sept	sol dièse sept
la-sept	la sept
la-bemol-sept	la bémol sept
la-diese-sept	la dièse sept
si-sept	si sept
si-bemol-sept	si bémol sept
si-diese-sept	si dièse sept
mineur-majeur-sept	mineur majeur sept
do-mineur-majeur-sept	do mineur majeur sept
do-bemol-mineur-majeur-sept	do bémol mineur majeur sept
do-diese-mineur-majeur-sept	do dièse mineur majeur sept
re-mineur-majeur-sept	ré mineur majeur sept
re-bemol-mineur-majeur-sept	ré bémol mineur majeur sept
re-diese-mineur-majeur-sept	ré dièse mineur majeur sept
mi-mineur-majeur-sept	mi mineur majeur sept
mi-bemol-mineur-majeur-sept	mi bémol mineur majeur sept
mi-diese-mineur-majeur-sept	mi dièse mineur majeur sept
fa-mineur-majeur-sept	fa mineur majeur sept
fa-bemol-mineur-majeur-sept	fa bémol mineur majeur sept
fa-diese-mineur-majeur-sept	fa dièse mineur majeur sept
sol-mineur-majeur-sept	sol mineur majeur sept
sol-bemol-mineur-majeur-sept	sol bémol mineur majeur sept
sol-diese-mineur-majeur-sept	sol dièse mineur majeur sept
la-mineur-majeur-sept	la mineur majeur sept
la-bemol-mineur-majeur-sept	la bémol mineur majeur sept
la-diese-mineur-majeur-sept	la dièse mineur majeur sept
si-mineur-majeur-sept	si mineur majeur sept
si-bemol-mineur-majeur-sept	si bémol mineur majeur sept
si-diese-mineur-majeur-sept	si dièse mineur majeur sept
six	six
do-six	do six
do-bemol-six	do bémol six
do-diese-six	do dièse six
re-six	ré six
re-bemol-six	ré bémol six
re-diese-six	ré dièse six
mi-six	mi six
mi-bemol-six	mi bémol six
mi-diese-six	mi dièse six
fa-six	fa six
fa-bemol-six	fa bémol six
fa-diese-six	fa dièse six
sol-six	sol six
sol-bemol-six	sol bémol six
sol-diese-six	sol dièse six
la-six	la six
la-bemol-six	la bémol six
la-diese-six	la dièse six
si-six	si six
si-bemol-six	si bémol six
si-diese-six	si dièse six
semi-diminue	semi-diminué
do-semi-diminue	do semi-diminué
do-bemol-semi-diminue	do bémol semi-diminué
do-diese-semi-diminue	do dièse semi-diminué
re-semi-diminue	ré semi-diminué
re-bemol-semi-diminue	ré bémol semi-diminué
re-diese-semi-diminue	ré dièse semi-diminué
mi-semi-diminue	mi semi-diminué
mi-bemol-semi-diminue	mi bémol semi-diminué
mi-diese-semi-diminue	mi dièse semi-diminué
fa-semi-diminue	fa semi-diminué
fa-bemol-semi-diminue	fa bémol semi-diminué
fa-diese-semi-diminue	fa dièse semi-diminué
sol-semi-diminue	sol semi-diminué
sol-bemol-semi-diminue	sol bémol semi-diminué
sol-diese-semi-diminue	sol dièse semi-diminué
la-semi-diminue	la semi-diminué
la-bemol-semi-diminue	la bémol semi-diminué
la-diese-semi-diminue	la dièse semi-diminué
si-semi-diminue	si semi-diminué
si-bemol-semi-diminue	si bémol semi-diminué
si-diese-semi-diminue	si dièse semi-diminué
diminue	diminué
do-diminue	do diminué
do-bemol-diminue	do bémol diminué
do-diese-diminue	do dièse diminué
re-diminue	ré diminué
re-bemol-diminue	ré bémol diminué
re-diese-diminue	ré dièse diminué
mi-diminue	mi diminué
mi-bemol-diminue	mi bémol diminué
mi-diese-diminue	mi dièse diminué
fa-diminue	fa diminué
fa-bemol-diminue	fa bémol diminué
fa-diese-diminue	fa dièse diminué
sol-diminue	sol diminué
sol-bemol-diminue	sol bémol diminué
sol-diese-diminue	sol dièse diminué
la-diminue	la diminué
la-bemol-diminue	la bémol diminué
la-diese-diminue	la dièse diminué
si-diminue	si diminué
si-bemol-diminue	si bémol diminué
si-diese-diminue	si dièse diminué
PHRASES
(cd "$(dirname "$D")" && ditto -c -k --keepParent solfege-voix ~/Desktop/solfege-voix.zip)
echo "$n phrases avec la voix « $V » : ~/Desktop/solfege-voix.zip"
