"""Harmonie › Gammes d'un accord : un accord à lire, toutes les gammes qui le contiennent à trouver. Réponses multiples,
points à trouver, réécoute, séance gardée, réglages, Progrès. Et les accords/gammes du jazz dans les autres exercices."""
import asyncio, json, os
from playwright.async_api import async_playwright
from serveur import serveur
from e2e_chant import ICI

ETAT = """() => { const s = window.__solfege.session; return { id: s.it.id, bons: s.it.bons, titre: document.getElementById('accord').textContent,
  boutons: Array.from(document.querySelectorAll('#choix button')).map(b => [b.dataset.r, b.textContent, b.className]),
  points: Array.from(document.querySelectorAll('#reste i')).map(i => i.className === 'plein' ? 1 : 0), etat: s.etat, attend: s.attend, n: s.n,
  suivant: !!document.querySelector('#apres [data-e="suivant"]'), deborde: document.documentElement.scrollHeight > window.innerHeight + 1,
  bas: Math.round(Math.max(...Array.from(document.querySelectorAll('#choix button, #apres')).map(b => b.getBoundingClientRect().bottom))), haut: window.innerHeight }; }"""

async def main():
    with serveur() as (base, _):
        async with async_playwright() as p:
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
            ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(base + '?muet&sans-serie'); await pg.wait_for_timeout(500)
            await pg.screenshot(path=os.path.join(ICI, 'harmonie_accueil.png'))
            home = await pg.evaluate("() => ({ deborde: document.documentElement.scrollHeight > window.innerHeight + 1, bas: Math.round(document.getElementById('outils').getBoundingClientRect().bottom), haut: window.innerHeight })")
            await pg.evaluate("() => { window.__n = 0; const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.__n++; return st.apply(this, a); }; }")
            await pg.click('#liste [data-exo="rHarmonie"]'); await pg.wait_for_timeout(1200)
            a = await pg.evaluate(ETAT); sons0 = await pg.evaluate("() => window.__n")
            await pg.screenshot(path=os.path.join(ICI, 'harmonie_question.png'))
            print('1. accueil', home, '| question :', a['titre'], a['id'], '→', a['bons'], '| boutons', len(a['boutons']), [t for _, t, _ in a['boutons']], '| points', a['points'], '| sons', sons0, '| bas', a['bas'], '/', a['haut'], 'déborde', a['deborde'])
            # une gamme fausse, puis toutes les justes : la question attend (une erreur), les boutons font entendre
            faux = next(v for v, _, _ in a['boutons'] if v not in a['bons'])
            await pg.click(f'#choix button[data-r="{faux}"]'); await pg.wait_for_timeout(200)
            e1 = await pg.evaluate(ETAT)
            for v in a['bons']:
                await pg.click(f'#choix button[data-r="{v}"]'); await pg.wait_for_timeout(200)
            e2 = await pg.evaluate(ETAT); n1 = await pg.evaluate("() => window.__n")
            await pg.screenshot(path=os.path.join(ICI, 'harmonie_fini.png'))
            await pg.click(f'#choix button[data-r="{a["bons"][0]}"]'); await pg.wait_for_timeout(500)
            n2 = await pg.evaluate("() => window.__n")
            print('2. après une fausse :', e1['etat'], e1['points'], [c for v, _, c in e1['boutons'] if v == faux], '| toutes trouvées :', e2['etat'], e2['points'], 'attend', e2['attend'], 'suivant', e2['suivant'], '| réécoute d\'une gamme :', n2 - n1, 'sons')
            await pg.click('#apres [data-e="suivant"]'); await pg.wait_for_timeout(600)
            # dix questions sans erreur : elles s'enchaînent seules
            vus = []
            for _ in range(10):
                q = await pg.evaluate(ETAT); vus.append((q['id'], len(q['bons'])))
                for v in q['bons']:
                    await pg.click(f'#choix button[data-r="{v}"]'); await pg.wait_for_timeout(120)
                await pg.wait_for_timeout(900)
            fin = await pg.evaluate(ETAT)
            print('3. dix questions justes :', vus, '| compte', fin['n'])
            # réglages : accords, accords jazz, gammes, modes, gammes jazz
            await pg.click('#regler'); await pg.wait_for_timeout(250)
            reg = await pg.evaluate("() => Array.from(document.querySelectorAll('#reglages .rang')).map(r => [r.querySelector('span') ? r.querySelector('span').textContent : '', Array.from(r.querySelectorAll('[role=checkbox]')).map(b => b.textContent + (b.getAttribute('aria-checked') === 'true' ? '✓' : ''))])")
            await pg.screenshot(path=os.path.join(ICI, 'harmonie_reglages.png'), full_page=True)
            await pg.click('#fermer'); await pg.wait_for_timeout(300)
            for nom, l in reg: print('   ', nom, ':', ' '.join(l))
            await pg.click('#quit'); await pg.wait_for_timeout(500)
            se = await pg.evaluate("() => { const a = JSON.parse(localStorage.getItem('solfege.sessions') || '[]'); const q = a[a.length - 1]; return q && { mode: q.mode, n: q.n, ok: q.ok, items: q.items.slice(0, 3) }; }")
            await pg.click('#progres'); await pg.wait_for_timeout(500)
            pr = await pg.evaluate("() => document.getElementById('progres-page') ? document.getElementById('progres-page').innerText.slice(0, 400) : document.body.innerText.slice(0, 500)")
            await pg.screenshot(path=os.path.join(ICI, 'harmonie_progres.png'))
            print('4. séance gardée :', se, '| Progrès :', ' / '.join(x for x in pr.split('\n') if x.strip())[:300])
            # les autres exercices : accords du jazz proposés, pas cochés
            await pg.goto(base + '?muet&sans-serie'); await pg.wait_for_timeout(400)
            for exo in ('rAccords', 'accords', 'rGammes'):
                await pg.click(f'#liste [data-exo="{exo}"]'); await pg.wait_for_timeout(900)
                await pg.click('#regler'); await pg.wait_for_timeout(250)
                rg = await pg.evaluate("() => Array.from(document.querySelectorAll('#reglages .rang')).map(r => [r.querySelector('span') ? r.querySelector('span').textContent : '', Array.from(r.querySelectorAll('[role=checkbox]')).map(b => b.textContent + (b.getAttribute('aria-checked') === 'true' ? '✓' : ''))]).filter(x => /jazz/.test(x[0]))")
                await pg.click('#fermer'); await pg.wait_for_timeout(200); await pg.click('#quit'); await pg.wait_for_timeout(400)
                print('5.', exo, ':', [(n, ' '.join(l)) for n, l in rg])
            print('erreurs :', errs)
            await b.close()

if __name__ == '__main__': asyncio.run(main())
