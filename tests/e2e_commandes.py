"""Commandes d'un exercice : mains libres en haut au milieu (pris et quitté dans l'exercice), micro dans la rangée des écoutes,
en bas, centré. ?muet coupe la voix de l'app."""
import asyncio, os
from playwright.async_api import async_playwright
from serveur import serveur
from e2e_chant import wav, ICI
from e2e_mains import ouvrir

VUE = """() => { const r = (id) => { const e = document.getElementById(id); if (!e || e.hidden || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2)]; };
  const s = window.__solfege.session, a = Array.from(document.querySelectorAll('#aides button')).filter(b => b.getClientRects().length).map(b => { const q = b.getBoundingClientRect(); return [Math.round(q.left + q.width / 2), Math.round(q.top + q.height / 2)]; });
  const c = document.getElementById('commandes'), cb = c.hidden ? null : c.getBoundingClientRect(), enfants = [...a.map(x => x[0]), ...(r('mic') ? [r('mic')[0]] : [])];
  return { exo: s && s.exo, kind: s && s.kind, mains: !!(s && s.mains), ml: r('ml'), pressee: document.getElementById('ml').getAttribute('aria-pressed'), mic: r('mic'), aides: a, quit: r('quit'), regler: r('regler'),
    milieu: enfants.length ? Math.round((Math.min(...enfants) + Math.max(...enfants)) / 2) : null, largeur: window.innerWidth, hauteur: window.innerHeight, bas: cb && Math.round(cb.bottom), result: r('result'),
    micro: !!(window.__solfege.son && window.__solfege.son.micro && window.__solfege.son.mic.ouvert), deborde: document.documentElement.scrollHeight > window.innerHeight + 1 }; }"""

async def main():
    with serveur() as (base, _):
        async with async_playwright() as p:
            silence = os.path.join(ICI, 'silence.wav')
            if not os.path.exists(silence): wav('silence.wav', [], 30)
            b, pg, errs = await ouvrir(p, base, '', silence)
            shot = lambda n: pg.screenshot(path=os.path.join(ICI, n))
            # 1. Chant › Accords : écoutes et micro sur la même rangée, centrée ; mains libres en haut au milieu.
            await pg.click('#liste [data-exo="accords"]'); await pg.wait_for_timeout(900)
            v1 = await pg.evaluate(VUE); await shot('cmd_chant.png')
            print('1. chant accords :', v1)
            # 2. Mains libres pris dans l'exercice : même exercice, à la voix ; puis quitté.
            await pg.click('#ml'); await pg.wait_for_timeout(1200)
            v2 = await pg.evaluate(VUE); await shot('cmd_chant_ml.png')
            await pg.click('#ml'); await pg.wait_for_timeout(1200)
            v3 = await pg.evaluate(VUE)
            print('2. mains libres pris :', {k: v2[k] for k in ('exo', 'mains', 'pressee', 'micro')}, '| quitté :', {k: v3[k] for k in ('exo', 'mains', 'pressee', 'micro')})
            await pg.click('#quit'); await pg.wait_for_timeout(400)
            h = await pg.evaluate("() => [!document.getElementById('home').hidden, document.getElementById('mainslibres').getAttribute('aria-pressed')]")
            print('   × après avoir quitté le mode : accueil', h)
            # 3. Reconnaissance › Accords au toucher : pas de micro ; mains libres pris dans l'exercice ouvre le micro, × ramène à l'accueil à l'écoute.
            await pg.click('#liste [data-exo="rAccords"]'); await pg.wait_for_timeout(900)
            v4 = await pg.evaluate(VUE); await shot('cmd_reco.png')
            await pg.click('#ml'); await pg.wait_for_timeout(1500)
            v5 = await pg.evaluate(VUE); await shot('cmd_reco_ml.png')
            print('3. reco au toucher :', {k: v4[k] for k in ('exo', 'mains', 'ml', 'mic', 'micro', 'bas')}, '\n   mains libres pris :', {k: v5[k] for k in ('exo', 'mains', 'pressee', 'mic', 'milieu', 'micro', 'deborde')})
            await pg.click('#quit'); await pg.wait_for_timeout(700)
            h2 = await pg.evaluate("() => [!document.getElementById('home').hidden, document.getElementById('mainslibres').getAttribute('aria-pressed'), window.__solfege.session && window.__solfege.session.kind]")
            print('   × en mains libres : accueil', h2)
            await pg.click('#mainslibres'); await pg.wait_for_timeout(500)
            # 4. Lecture de notes à la voix : micro seul, centré ; pas de mains libres. Portée : pas de mains libres.
            await pg.click('#liste [data-exo="notes"]'); await pg.wait_for_timeout(1200)
            v6 = await pg.evaluate(VUE); await shot('cmd_notes.png')
            await pg.click('#quit'); await pg.wait_for_timeout(400)
            await pg.click('#liste [data-exo="portee"]'); await pg.wait_for_timeout(900)
            v7 = await pg.evaluate(VUE)
            print('4. lecture de notes :', {k: v6[k] for k in ('exo', 'ml', 'mic', 'milieu', 'largeur', 'deborde', 'result', 'bas', 'hauteur')}, '| portée : ml', v7['ml'], 'mic', v7['mic'], 'aides', v7['aides'])
            print('erreurs :', errs)
            await b.close()

if __name__ == '__main__': asyncio.run(main())
