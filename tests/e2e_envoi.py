"""Envoi automatique : une clé collée dans les réglages est essayée sur le dépôt ; acceptée, les enregistrements gardés partent
(PUT contents) puis quittent l'appareil. GitHub est simulé (aucune requête ne sort)."""
import asyncio, base64, json, os
from playwright.async_api import async_playwright
from serveur import serveur
from e2e_chant import wav, ICI

async def main():
    recus = []; etat = {'panne': False}
    async def github(route):
        r = route.request; cle = r.headers.get('authorization', '')
        if cle != 'Bearer bonne-cle': await route.fulfill(status=401, content_type='application/json', body='{"message":"Bad credentials"}'); return
        if r.method == 'GET': await route.fulfill(status=200, content_type='application/json', body=json.dumps({'private': True, 'permissions': {'push': True}})); return
        if etat['panne']: await route.fulfill(status=502, content_type='application/json', body='{}'); return
        corps = json.loads(r.post_data); son = base64.b64decode(corps['content'])
        recus.append((r.url.split('/contents/')[1], len(son), son[:4].decode('latin1'), b'sLFG' in son))
        await route.fulfill(status=201, content_type='application/json', body='{"content":{}}')
    with serveur() as (base, _):
        async with async_playwright() as p:
            silence = os.path.join(ICI, 'silence.wav')
            if not os.path.exists(silence): wav('silence.wav', [], 30)
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', f'--use-file-for-fake-audio-capture={silence}', '--autoplay-policy=no-user-gesture-required'])
            ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
            await ctx.route('https://api.github.com/**', github)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(base + '?morceau=4'); await pg.wait_for_timeout(600)
            # une lecture à la voix de 10 s, morceaux de 4 s : deux morceaux gardés, rien n'est envoyé sans clé
            await pg.click('#liste [data-exo="notes"]'); await pg.wait_for_timeout(10000)
            await pg.click('#regler'); await pg.wait_for_timeout(700)
            sans = (await pg.inner_text('#sons')).replace('\n', ' / ')
            await pg.click('#sons [data-a="cleSaisir"]'); await pg.wait_for_timeout(200)
            await pg.fill('#cle', 'mauvaise'); await pg.click('#sons [data-a="cleMettre"]'); await pg.wait_for_timeout(500)
            refus = await pg.inner_text('#cle-msg')
            await pg.fill('#cle', '  bonne-cle '); await pg.click('#sons [data-a="cleMettre"]'); await pg.wait_for_timeout(1500)
            avec = (await pg.inner_text('#sons')).replace('\n', ' / ')
            reste = await pg.evaluate("async () => (await window.__solfege.sonListe()).length")
            print('sans clé :', sans, '| requêtes parties :', len(recus) if 'attente' in sans else 0)
            print('mauvaise clé :', repr(refus), '| bonne clé :', avec, '| reçus par le dépôt [chemin, octets, en-tête, compte rendu] :', recus, '| restés sur l\'appareil :', reste)
            # la suite de la séance part d'elle-même ; une panne du dépôt garde le morceau et le renvoie plus tard
            etat['panne'] = True
            await pg.click('#fermer'); await pg.wait_for_timeout(9000)
            await pg.click('#regler'); await pg.wait_for_timeout(900)
            panne = (await pg.inner_text('#sons')).replace('\n', ' / ')
            n0 = len(recus); etat['panne'] = False
            await pg.evaluate("() => window.dispatchEvent(new Event('online'))"); await pg.wait_for_timeout(1500)
            apres = await pg.evaluate("async () => (await window.__solfege.sonListe()).length")
            cle = await pg.evaluate("() => ({ cle: localStorage.getItem('solfege.cle'), dansPrefs: (localStorage.getItem('solfege.prefs') || '').includes('bonne-cle'), appareil: window.__solfege.appareil() })")
            print('dépôt en panne :', panne, '| au retour : envoyés', len(recus) - n0, 'restés', apres, '|', cle, '| erreurs', errs)
            await pg.click('#regler') if await pg.evaluate("() => document.getElementById('sheet').hidden") else None
            await pg.wait_for_timeout(300)
            await pg.screenshot(path=os.path.join(ICI, 'envoi.png'))
            await b.close()
if __name__ == "__main__":
    asyncio.run(main())
