"""Lecture de notes au tempo : une note par temps, réponse comptée pour le temps le plus proche, note manquée quand le temps
passe, arrêt après huit notes manquées, reprise au toucher. Au clavier (MIDI simulé) puis à la voix (syllabes injectées)."""
import asyncio, json, os
from playwright.async_api import async_playwright
from serveur import serveur
from e2e_chant import wav, ICI

# réponses programmées sur l'horloge de la page : [temps, décalage en fraction de temps, 'ok' | 'faux'] ; les autres temps restent sans réponse
JOUER = """([plan, voix]) => new Promise((fin) => { const S = window.__solfege, s = S.session, p = s.pulse; let reste = plan.length;
  for (const [i, dec, quoi] of plan) setTimeout(() => { const n = s.notes[i] || (S.noteAt && S.noteAt(i));
    if (voix) S.candidat((n.cls + (quoi === 'ok' ? 0 : 1)) % 7, 0.15); else S.onMidiNote(n.midi + (quoi === 'ok' ? 0 : 1));
    if (--reste === 0) fin(true); }, p.t0 + (i + dec) * p.T - performance.now() + (voix ? 150 : 0)); })"""
ETAT = "() => { const s = window.__solfege.session, p = s.pulse; return { v: s.v.map(q => q ? q.v : null), k: s.k, fait: p.fait, arret: p.arret, ligne: document.getElementById('result').textContent, pouls: !document.getElementById('pouls').hidden, rouges: Array.from(document.querySelectorAll('#systems path[data-n]')).filter(x => x.getAttribute('fill') === '#B3261E').map(x => +x.dataset.n).filter((x, i, a) => a.indexOf(x) === i) }; }"

async def main():
    with serveur() as (base, _):
        async with async_playwright() as p:
            silence = os.path.join(ICI, 'silence.wav')
            if not os.path.exists(silence): wav('silence.wav', [], 30)
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', f'--use-file-for-fake-audio-capture={silence}', '--autoplay-policy=no-user-gesture-required'])
            for voix in (False, True):
                ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
                await ctx.add_init_script("if (!localStorage.getItem('solfege.prefs')) localStorage.setItem('solfege.prefs', %s)" % json.dumps(json.dumps({'notes': {'pulse': True, 'bpm': 120, 'clic': True}})))
                pg = await ctx.new_page(); errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(base + ('?sans-serie' if voix else '?input=midi&sans-serie')); await pg.wait_for_timeout(500)
                await pg.evaluate("() => { window.__clics = 0; const st = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { if (this.frequency.value === 1600) window.__clics++; return st.apply(this, a); }; }")
                await pg.click('#liste button[data-exo="notes"]'); await pg.wait_for_timeout(600 if not voix else 1500)
                await pg.evaluate("() => { const s = window.__solfege.session; for (let i = 0; i < 40; i++) if (!s.notes[i]) break; }")
                e0 = await pg.evaluate(ETAT)
                # six justes sur le temps, une fausse, un temps sans réponse, une juste en avance (0,2 temps), une juste en retard (0,5 temps), puis plus rien
                plan = [[i, 0, 'ok'] for i in range(6)] + [[6, 0, 'faux'], [8, -0.2, 'ok'], [9, 0.5, 'ok']]
                await pg.evaluate("() => { const S = window.__solfege, s = S.session; S.noteAt = (i) => { while (s.notes.length <= i) return null; return s.notes[i]; }; }")
                await pg.evaluate(JOUER, [plan, voix])
                await pg.wait_for_timeout(1600)
                e1 = await pg.evaluate(ETAT)
                await pg.screenshot(path=os.path.join(ICI, f'tempo_{"voix" if voix else "midi"}.png'))
                await pg.wait_for_timeout(5200)                      # huit temps sans réponse : arrêt
                e2 = await pg.evaluate(ETAT)
                await pg.click('#systems'); await pg.wait_for_timeout(300)
                k = e2['k']
                await pg.evaluate(JOUER, [[[k, 0, 'ok'], [k + 1, 0, 'ok']], voix])
                await pg.wait_for_timeout(1500)
                e3 = await pg.evaluate(ETAT); clics = await pg.evaluate("() => window.__clics")
                await pg.click('#quit'); await pg.wait_for_timeout(400)
                se = await pg.evaluate("() => { const a = JSON.parse(localStorage.getItem('solfege.sessions') || '[]'); const q = a[a.length - 1]; return q && { n: q.n, ok: q.ok, faux: q.faux, manque: q.manque, input: q.input, notes: q.notes.map(x => x[2]) }; }")
                print('à la voix' if voix else 'au clavier', ': départ', {x: e0[x] for x in ('k', 'pouls', 'arret')})
                print('   après le plan :', e1['v'], '| repère', e1['k'], '| rouges', e1['rouges'])
                print('   huit temps sans réponse :', e2['v'], '| repère', e2['k'], '| arrêt', e2['arret'], '|', e2['ligne'])
                print('   reprise au toucher :', e3['v'][k:], '| arrêt', e3['arret'], '| clics', clics, '| séance gardée', se, '| erreurs', errs)
                await ctx.close()
            await b.close()

if __name__ == '__main__': asyncio.run(main())
