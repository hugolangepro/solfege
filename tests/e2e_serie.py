"""Série à dire : proposée en début de séance (une fois par jour et par vocabulaire), à son rythme — le mot suivant s'affiche
dès que le précédent a été dit. Le micro est l'enregistrement d'une série d'Hugo (hors dépôt, un nom toutes les 2,5 s) : chaque
nom dit doit faire avancer d'un mot, peu après sa fin."""
import asyncio, os
from playwright.async_api import async_playwright
from serveur import serveur
ICI = os.path.dirname(os.path.abspath(__file__))

async def main():
    with serveur() as (base, _):
        async with async_playwright() as p:
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
                '--use-file-for-fake-audio-capture=' + os.path.join(ICI, 'noms_48k.wav') + '%noloop', '--autoplay-policy=no-user-gesture-required'])
            ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
            await pg.goto(base); await pg.wait_for_timeout(600)
            # lecture d'intervalles à la voix : la série est proposée avant l'exercice
            await pg.click('#liste [data-exo="noms"]'); await pg.wait_for_timeout(700)
            prop = await pg.evaluate("() => ({ kind: window.__solfege.session.kind, vocab: window.__solfege.session.vocab, texte: document.getElementById('systems').innerText.replace(/\\n+/g, ' / ') })")
            await pg.screenshot(path=os.path.join(ICI, 'serie_proposee.png'))
            print('proposition :', prop)
            # « Passer » : l'exercice démarre ; revenir à l'accueil et relancer : plus de proposition aujourd'hui
            await pg.click('#systems button[data-e="exo"]'); await pg.wait_for_timeout(700)
            k1 = await pg.evaluate("() => window.__solfege.session.kind")
            await pg.click('#quit'); await pg.wait_for_timeout(300)
            await pg.click('#liste [data-exo="noms"]'); await pg.wait_for_timeout(700)
            k2 = await pg.evaluate("() => window.__solfege.session.kind")
            print('« Passer » →', k1, '| relancé le même jour →', k2, '(pas de proposition) | erreurs', errs)
            await b.close()

            # la série elle-même, à son rythme (nouveau navigateur : le faux micro reprend son fichier au début)
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
                '--use-file-for-fake-audio-capture=' + os.path.join(ICI, 'noms_48k.wav') + '%noloop', '--autoplay-policy=no-user-gesture-required'])
            ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(base); await pg.wait_for_timeout(600)
            await pg.click('#liste [data-exo="noms"]'); await pg.wait_for_timeout(600)
            await pg.click('#systems button[data-e="go"]')
            for _ in range(80):
                await pg.wait_for_timeout(1000)
                if await pg.evaluate("() => window.__solfege.session.phase") == 'fin': break
            await pg.wait_for_timeout(2500)
            r = await pg.evaluate("""async () => { const s = window.__solfege.session, j = s.journal.map(q => q[0]);
              const ecarts = j.slice(1).map((v, i) => v - j[i]).sort((a, b) => a - b);
              const sons = await window.__solfege.sonListe();
              return { mots: s.liste.length, affiches: j.length, duree: Math.round(s.pcmN / 1600) / 10, mediane: ecarts[ecarts.length >> 1], min: ecarts[0], max: ecarts[ecarts.length - 1], periode: s.periode,
                bilan: s.bilan && { ok: s.bilan.ok, n: s.bilan.n, total: s.bilan.total }, gardes: sons.map(q => q.nom.slice(0, 13)), ecran: document.getElementById('systems').innerText.replace(/\\n+/g, ' / ') }; }""")
            print('série à son rythme (micro = noms dits toutes les 2,5 s) :', r, '| erreurs', errs)
            await b.close()
if __name__ == "__main__":
    asyncio.run(main())
