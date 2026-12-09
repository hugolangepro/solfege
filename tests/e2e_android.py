"""Version Android (appli-android/) : Mains libres et réponses à la voix absentes, rien du son des séances gardé ou envoyé,
aucun modèle ni phrase de voix chargé, et le chant détecte la voix comme dans la web app.
1. La web app avec ?android (même code que l'app). 2. La page telle que l'app l'emballe (appli-android/www, marquée android)."""
import asyncio, contextlib, json, os, socket, subprocess, sys, time
from playwright.async_api import async_playwright
from serveur import serveur
from e2e_chant import wav, ETAT

ICI = os.path.dirname(os.path.abspath(__file__))
WWW = os.path.join(os.path.dirname(ICI), 'appli-android', 'www')

@contextlib.contextmanager
def servir(dossier):
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]
    p = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1', '--directory', dossier], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            with socket.socket() as s:
                if s.connect_ex(('127.0.0.1', port)) == 0: break
            time.sleep(0.1)
        yield f'http://localhost:{port}/'
    finally:
        p.terminate()

async def essai(p, url, chemin, nom):
    b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
        f'--use-file-for-fake-audio-capture={chemin}%noloop', '--autoplay-policy=no-user-gesture-required'])
    ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
    # préférences d'un ancien usage à la voix : la version Android doit les ramener au toucher
    await ctx.add_init_script("localStorage.setItem('solfege.prefs', %s); localStorage.setItem('solfege.cle', 'cle-de-test')" % json.dumps(json.dumps({'notes': {'input': 'voix'}, 'noms': {'reponse': 'voix'}, 'garderSon': True})))
    pg = await ctx.new_page(); errs = []; demandes = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.on('request', lambda r: demandes.append(r.url))
    await pg.goto(url); await pg.wait_for_timeout(800)
    accueil = await pg.evaluate("() => ({ mainsLibres: !document.getElementById('mainslibres').hidden, progres: !document.getElementById('progres').hidden })")
    # Lecture › Notes : au toucher d'office, pas de choix « À la voix »
    await pg.click('#liste button[data-exo="notes"]'); await pg.wait_for_timeout(400)
    notes = await pg.evaluate("() => ({ input: window.__solfege.session.input, clavier: !document.getElementById('clavier').hidden, micro: !document.getElementById('mic').hidden })")
    await pg.click('#regler'); await pg.wait_for_timeout(150)
    reglNotes = await pg.evaluate("() => ({ voix: document.getElementById('reglages').textContent.includes('À la voix'), son: !!document.getElementById('sons') })")
    await pg.click('#fermer'); await pg.click('#quit'); await pg.wait_for_timeout(200)
    # Lecture › Intervalles : au toucher, sans série de mots à enregistrer
    await pg.click('#liste button[data-exo="noms"]'); await pg.wait_for_timeout(400)
    noms = await pg.evaluate("() => ({ kind: window.__solfege.session.kind, input: window.__solfege.session.input, choix: document.querySelectorAll('#choix button').length })")
    await pg.click('#regler'); await pg.wait_for_timeout(150)
    reglNoms = await pg.evaluate("() => ({ voix: document.getElementById('reglages').textContent.includes('À la voix'), serie: document.getElementById('reglages').textContent.includes('série') })")
    await pg.click('#fermer'); await pg.click('#quit'); await pg.wait_for_timeout(200)
    # Reconnaissance › Accords : pas d'écouteurs Mains libres dans la barre
    await pg.click('#liste button[data-exo="rAccords"]'); await pg.wait_for_timeout(600)
    reco = await pg.evaluate("() => ({ input: window.__solfege.session.input, ml: !document.getElementById('ml').hidden })")
    await pg.click('#quit'); await pg.wait_for_timeout(200)
    # Chant › Intervalles : la voix (synthèse servie comme micro) chante do puis sol, l'intervalle compte
    await pg.click('#liste button[data-exo="intervalles"]'); await pg.wait_for_timeout(900)
    e0 = await pg.evaluate(ETAT)
    await pg.wait_for_timeout(5200); e1 = await pg.evaluate(ETAT)
    ml = await pg.evaluate("() => !document.getElementById('ml').hidden")
    await pg.click('#regler'); await pg.wait_for_timeout(150)
    reglChant = await pg.evaluate("() => ({ son: !!document.getElementById('sons'), voix: document.getElementById('reglages').textContent.includes('Ma voix') })")
    await pg.click('#fermer'); await pg.wait_for_timeout(100)
    await pg.screenshot(path=os.path.join(ICI, f'android_{nom}.png'))
    await pg.click('#quit'); await pg.wait_for_timeout(3500)          # l'envoi automatique partirait 3 s après le lancement
    prefs = await pg.evaluate("() => JSON.parse(localStorage.getItem('solfege.prefs'))")
    interdits = [u for u in demandes if any(k in u for k in ('model.json', 'noms.json', 'voix-', '/voix/', 'sw.js', 'api.github.com'))]
    sons = await pg.evaluate("() => window.__solfege.sonListe().then(l => l.length).catch(() => 0)")
    print(f'{nom} : accueil {accueil} | notes {notes} réglages {reglNotes} | intervalles lus {noms} réglages {reglNoms} | reconnaissance {reco}')
    print(f'   chant : {e0["titre"]} {e0["cibles"]} → trouvés {e1["n"]}, écarts {[r["cents"] for r in e1["res"]]}, écouteurs {ml}, réglages {reglChant}')
    print(f'   préférences gardées : notes {prefs["notes"]["input"]}, noms {prefs["noms"]["reponse"]}, son {prefs["garderSon"]} | morceaux de son {sons} | demandes interdites {interdits} | erreurs {errs}')
    ok = (not accueil['mainsLibres'] and notes['input'] == 'touches' and notes['clavier'] and not reglNotes['voix'] and not reglNotes['son']
          and noms['kind'] == 'noms' and noms['input'] == 'toucher' and noms['choix'] > 0 and not reglNoms['voix'] and not reglNoms['serie']
          and reco['input'] == 'toucher' and not reco['ml'] and e1['n'] >= 1 and not ml and not reglChant['son'] and not reglChant['voix']
          and not interdits and sons == 0 and not errs)
    print('   ' + ('OK' if ok else 'ÉCHEC'))
    await b.close()
    return ok

async def main():
    w = wav('android_chant.wav', [(2.0, 1.4, 48), (3.6, 1.4, 55)], 8)
    subprocess.run(['node', os.path.join(os.path.dirname(WWW), 'outils', 'copier-web.mjs')], check=True)
    async with async_playwright() as p:
        with serveur() as (base, _):
            a = await essai(p, base + '?android&iv=48:55', w, 'web')
        with servir(WWW) as url:
            b = await essai(p, url + '?iv=48:55', w, 'www')
    sys.exit(0 if a and b else 1)

if __name__ == "__main__": asyncio.run(main())
