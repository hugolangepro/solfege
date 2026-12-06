"""Lecture de notes : deux lignes à l'écran ; avec les deux clés, une seule, renouvelée par moitié. Chant › Portée : 2 à 6
notes à la suite, réglées à la glissière."""
import asyncio, json, os
from playwright.async_api import async_playwright
from serveur import serveur
from e2e_chant import ICI

VUE = "() => Array.from(document.querySelectorAll('#systems svg')).map(g => Array.from(g.querySelectorAll('path[data-n]')).map(p => +p.dataset.n).filter((x, i, a) => a.indexOf(x) === i))"

async def main():
    with serveur() as (base, _):
        async with async_playwright() as p:
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
            for clef in ('sol', 'deux'):
                ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
                await ctx.add_init_script("if (!localStorage.getItem('solfege.prefs')) localStorage.setItem('solfege.prefs', %s)" % json.dumps(json.dumps({'notes': {'clef': clef}})))
                pg = await ctx.new_page(); errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(base + '?input=midi&sans-serie'); await pg.wait_for_timeout(500)
                await pg.click('#liste button[data-exo="notes"]'); await pg.wait_for_timeout(400)
                vues = {0: await pg.evaluate(VUE)}
                for i in range(22):
                    n = await pg.evaluate('(i) => window.__solfege.session.notes[i]', i)
                    await pg.evaluate('(m) => window.__solfege.onMidiNote(m)', n['midi'])
                    await pg.wait_for_timeout(60)
                    if i + 1 in (1, 2, 5, 6, 9, 10, 14, 18): vues[i + 1] = await pg.evaluate(VUE)
                    if i + 1 == 6: await pg.screenshot(path=os.path.join(ICI, f'lignes_{clef}.png'))
                g = await pg.evaluate("() => { const r = Array.from(document.querySelectorAll('#systems svg')).map(s => s.getBoundingClientRect()); return { n: r.length, h: r.map(x => Math.round(x.height)), haut: Math.round(r[0].top), bas: Math.round(r[r.length - 1].bottom), ecran: window.innerHeight, deborde: document.documentElement.scrollHeight > window.innerHeight + 1 }; }")
                print(f'clé {clef} :', g, '| erreurs', errs)
                for k, v in vues.items(): print(f'   {k:2d} notes lues →', ' | '.join(' '.join(map(str, l)) for l in v))
                await ctx.close()
            # Chant › Portée : la glissière, puis une suite de quatre notes
            ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(base + '?muet&sans-serie'); await pg.wait_for_timeout(500)
            await pg.click('#liste [data-exo="portee"]'); await pg.wait_for_timeout(900)
            n0 = await pg.evaluate("() => window.__solfege.session.it.notes.length")
            await pg.click('#regler'); await pg.wait_for_timeout(250)
            box = await pg.evaluate("() => { const b = document.querySelector('.glisse input').getBoundingClientRect(); return [b.left, b.top + b.height / 2, b.width]; }")
            await pg.mouse.click(box[0] + box[2] * 0.52, box[1]); await pg.wait_for_timeout(150)
            aff = await pg.evaluate("() => [document.querySelector('.glisse output').textContent, window.__solfege.prefs.portee.n]")
            await pg.screenshot(path=os.path.join(ICI, 'portee_reglages.png'))
            await pg.click('#fermer'); await pg.wait_for_timeout(1200)
            vus = []
            for _ in range(1):
                vus.append(await pg.evaluate("() => { const s = window.__solfege.session; return [s.it.notes.length, s.it.cibles.length, document.querySelectorAll('#systems [data-c]').length]; }"))
            await pg.screenshot(path=os.path.join(ICI, 'portee_suite.png'))
            garde = await pg.evaluate("() => JSON.parse(localStorage.getItem('solfege.prefs')).portee.n")
            print('Portée : notes au départ', n0, '| glissière', aff, '| après fermeture [notes, cibles, dessinées]', vus, '| gardé', garde, '| erreurs', errs)
            await b.close()

if __name__ == '__main__': asyncio.run(main())
