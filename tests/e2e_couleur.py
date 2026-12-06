"""Reconnaissance › Gammes, jeu « Couleur » (une préférence « couleur2 » d'avant le 7 décembre y est ramenée) : réglage, question jouée, réponse barrée réécoutée,
niveau du son rendu hors ligne (pas de saturation), relance en mains libres après la fin du son seulement."""
import asyncio, json, os
from playwright.async_api import async_playwright
from serveur import serveur
from e2e_chant import wav, ICI

COMPTE = "() => { window.__n = 0; window.__t = []; const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.__n++; window.__t.push(a[0] - this.context.currentTime); return st.apply(this, a); }; }"
RENDU = """async (jeu) => { const { couleurGamme } = await import('./chant.js'), { chargerPiano, jouer } = await import('./piano.js');
  let pire = 0, duree = 0;
  for (const [id, racine] of [['majeure', 0], ['locrien', 11], ['dorien', 5], ['pentaMin', 8]]) {
    const c = couleurGamme(id, racine), ctx = new OfflineAudioContext(1, Math.ceil(44100 * (c.fin + 1)), 44100), banc = await chargerPiano(ctx);
    for (const q of c.sons) jouer(ctx, banc, q.m, q.d, q.g, q.t);
    const x = (await ctx.startRendering()).getChannelData(0); let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
    pire = Math.max(pire, m); duree = Math.max(duree, c.fin);
  }
  return [Math.round(pire * 100) / 100, Math.round(duree * 10) / 10]; }"""

async def main():
    with serveur() as (base, _):
        async with async_playwright() as p:
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
            for jeu in ('couleur', 'couleur2'):          # « couleur2 » : ancienne préférence, doit devenir « couleur »
                ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
                await ctx.add_init_script("if (!localStorage.getItem('solfege.prefs')) localStorage.setItem('solfege.prefs', %s)" % json.dumps(json.dumps({'rGammes': {'types': ['dorien', 'lydien', 'mixolydien'], 'jeu': jeu}})))
                pg = await ctx.new_page(); errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(base + '?muet&sans-serie'); await pg.wait_for_timeout(500)
                await pg.evaluate(COMPTE)
                await pg.click('#liste [data-exo="rGammes"]'); await pg.wait_for_timeout(1500)
                a = await pg.evaluate("() => ({ sons: window.__n, dernier: Math.round(Math.max(...window.__t) * 10) / 10, jeu: window.__solfege.session.it.jeu, id: window.__solfege.session.it.id })")
                faux = next(c for c in ['dorien', 'lydien', 'mixolydien'] if c != a['id'])
                await pg.click(f'#choix button[data-r="{faux}"]'); await pg.wait_for_timeout(300)
                n1 = await pg.evaluate("() => window.__n")
                await pg.click(f'#choix button[data-r="{faux}"]'); await pg.wait_for_timeout(600)
                n2 = await pg.evaluate("() => window.__n")
                await pg.click('#regler'); await pg.wait_for_timeout(250)
                r = await pg.evaluate("() => ({ rangs: Array.from(document.querySelectorAll('#reglages .rang > span')).map(s => s.textContent), jeux: Array.from(document.querySelectorAll('#reglages [data-k=\"rGammes.jeu\"]')).map(b => [b.textContent, b.getAttribute('aria-pressed') || b.getAttribute('aria-checked') || b.className]), large: document.documentElement.scrollWidth > window.innerWidth })")
                if jeu == 'couleur': await pg.screenshot(path=os.path.join(ICI, 'couleur_reglages.png'))
                await pg.click('#fermer'); await pg.wait_for_timeout(300)
                rendu = await pg.evaluate(RENDU, jeu)
                # mains libres pris dans l'exercice : pas de relance avant la fin du son + 8 s
                await pg.evaluate("() => { window.__n = 0; }")
                await pg.click('#ml'); await pg.wait_for_timeout(1500)
                q0 = await pg.evaluate("() => [window.__n, window.__solfege.session.mains, window.__solfege.session.it.jeu]")
                await pg.wait_for_timeout(11000)
                q1 = await pg.evaluate("() => window.__n")
                await pg.wait_for_timeout(7500)
                q2 = await pg.evaluate("() => window.__n")
                print(f'{jeu} :', a, '| réponse fausse', n1, '→ réécoutée', n2, '| réglages', r, '| rendu [crête, durée max s]', rendu,
                      '| mains libres [sons, mains, jeu]', q0, '→ 12,5 s :', q1, '→ 20 s :', q2, '| erreurs', errs)
                await ctx.close()
            await b.close()

if __name__ == '__main__': asyncio.run(main())
