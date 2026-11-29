"""Mains libres avec la voix enregistrée (voix/) : la synthèse du navigateur n'est jamais appelée, les phrases passent par le
contexte audio du piano, et le micro n'est demandé qu'une fois pour tout le mode (écran, exercices, retour, autre exercice)."""
import asyncio, os
from playwright.async_api import async_playwright
from serveur import serveur
from e2e_chant import wav, ICI
from e2e_mains import ETAT

ESPIONS = """() => {
  window.__gum = 0; window.__synth = 0; window.__sources = 0;
  const md = navigator.mediaDevices, g = md.getUserMedia.bind(md);
  md.getUserMedia = (c) => { window.__gum++; return g(c); };
  const st = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { window.__sources++; return st.apply(this, a); };
  const voix = { speaking: false, pending: false, paused: false, getVoices: () => [], cancel() {}, pause() {}, resume() {}, speak() { window.__synth++; } };
  Object.defineProperty(window, 'speechSynthesis', { value: voix, configurable: true });
}"""
ETAT_SON = "() => ({ gum: window.__gum, synth: window.__synth, sources: window.__sources, journal: window.__solfege.journal.map(q => q[1]).filter(m => !m.startsWith('contexte audio')) })"

async def main():
    if not os.path.exists(os.path.join(ICI, '..', 'voix', 'index.json')):
        print('voix/index.json absent : fabriquer les phrases (outils/voix_mac.sh puis outils/voix_convertir.py)'); return
    with serveur() as (base, _):
        async with async_playwright() as p:
            w = wav('chant_voix.wav', [(5.2, 1.4, 48), (6.7, 1.4, 52), (8.2, 1.4, 55)], 40)
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
                f'--use-file-for-fake-audio-capture={w}%noloop', '--autoplay-policy=no-user-gesture-required'])
            ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
            await pg.goto(base + '?sans-serie&ac=maj@0'); await pg.wait_for_timeout(700)
            await pg.evaluate(ESPIONS)
            await pg.click('#mainslibres'); await pg.wait_for_timeout(1500)
            await pg.click('#liste [data-exo="accords"]'); await pg.wait_for_timeout(9500)
            c = await pg.evaluate(ETAT); s1 = await pg.evaluate(ETAT_SON)
            print('chant d\'accords, voix enregistrée :', c['kind'], 'mains', c['mains'], '| accord trouvé', c['n'], '| synthèse appelée', s1['synth'], 'fois | sources jouées', s1['sources'], '| micro demandé', s1['gum'], 'fois | journal', s1['journal'], '| erreurs', errs)
            # × : retour à l'écran Mains libres, micro gardé ; puis reconnaissance d'intervalles
            await pg.click('#quit'); await pg.wait_for_timeout(500)
            e = await pg.evaluate("() => ({ kind: window.__solfege.session.kind, micro: !!(window.__solfege.son && window.__solfege.son.mic.ouvert) })")
            await pg.click('#liste [data-exo="rIntervalles"]'); await pg.wait_for_timeout(3500)
            r = await pg.evaluate(ETAT); s2 = await pg.evaluate(ETAT_SON)
            print('× (retour à l\'accueil) puis Reconnaissance › Intervalles :', e, '→', r['kind'], r['exo'], 'état', r['etat'], '| synthèse', s2['synth'], '| sources', s2['sources'], '| micro demandé', s2['gum'], 'fois en tout | erreurs', errs)
            # la phrase est-elle ignorée par le micro pendant qu'elle passe ?
            await pg.evaluate("() => window.__solfege.entendu('noms', window.__solfege.session.it.st - 1)"); await pg.wait_for_timeout(2500)
            r = await pg.evaluate(ETAT)
            print('   réponse juste (simulée) :', r['v'], '| question suivante', r['etat'], '| erreurs', errs)
            await pg.click('#quit'); await pg.wait_for_timeout(400); await pg.click('#mainslibres'); await pg.wait_for_timeout(300)
            f = await pg.evaluate("() => ({ accueil: !document.getElementById('home').hidden, ml: document.getElementById('mainslibres').getAttribute('aria-pressed'), son: window.__solfege.son })")
            print('× puis le bouton Mains libres : mode coupé', f, '| micro demandé', await pg.evaluate('() => window.__gum'), 'fois | erreurs', errs)
            await b.close()
if __name__ == "__main__":
    asyncio.run(main())
