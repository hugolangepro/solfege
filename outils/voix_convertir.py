"""Phrases de la voix : WAV fabriqués par voix_mac.sh → voix/<clé>.mp3 (mono 24 kHz, silences coupés, volume égalisé)
et voix/index.json. python3 outils/voix_convertir.py dossier_des_wav [version]"""
import json, os, subprocess, sys

src = sys.argv[1]
version = sys.argv[2] if len(sys.argv) > 2 else '1'
ici = os.path.dirname(os.path.abspath(__file__))
dest = os.path.join(ici, '..', 'voix')
os.makedirs(dest, exist_ok=True)
attendues = [l.split('\t')[0] for l in open(os.path.join(ici, 'voix_phrases.tsv'), encoding='utf-8').read().splitlines() if l]
coupe = 'silenceremove=start_periods=1:start_threshold=-50dB'
filtre = f'{coupe},areverse,{coupe},areverse,loudnorm=I=-17:TP=-1.5:LRA=7,aresample=24000'
faites, manquent = [], []
for cle in attendues:
    w = os.path.join(src, cle + '.wav')
    if not os.path.exists(w): manquent.append(cle); continue
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-af', filtre, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '40k', os.path.join(dest, cle + '.mp3')], check=True)
    faites.append(cle)
voix = open(os.path.join(src, 'voix.txt'), encoding='utf-8').read().strip() if os.path.exists(os.path.join(src, 'voix.txt')) else ''
json.dump({'version': version, 'voix': voix, 'ext': 'mp3', 'cles': faites}, open(os.path.join(dest, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
taille = sum(os.path.getsize(os.path.join(dest, c + '.mp3')) for c in faites)
print(f'{len(faites)} phrases ({taille // 1024} Ko), voix « {voix} »', '| manquent :', manquent[:10], len(manquent))
