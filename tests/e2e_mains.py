"""Mains libres : écran, reconnaissance et chant à la voix (mots reconnus simulés par le crochet de test), menu vocal,
enregistrement d'un nouveau vocabulaire. ?muet coupe la voix de l'app (pas de voix de synthèse dans Chrome sans écran)."""
import asyncio, base64, json, os, struct, urllib.request
from playwright.async_api import async_playwright
from serveur import serveur
from e2e_chant import wav, ICI

ETAT = "() => { const s = window.__solfege.session; return s && { kind: s.kind, exo: s.exo, input: s.input, mains: !!s.mains, it: s.it && (s.it.st || s.it.id), etat: s.etat, n: s.n, v: (s.v || []).map(q => q.v + ':' + q.rep), ecoutes: s.ecoutes, niveau: s.niveau, famille: s.famille, micro: window.__solfege.son && window.__solfege.son.micro, phase: s.phase, j: s.j, res: s.results && s.results.length }; }"

async def ouvrir(p, base, extra, micro):
    b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
        f'--use-file-for-fake-audio-capture={micro}%noloop', '--autoplay-policy=no-user-gesture-required'])
    ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    await pg.goto(base + '?muet&sans-serie' + extra); await pg.wait_for_timeout(700)
    await pg.evaluate("() => { window.__osc = 0; const o = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { window.__osc++; return o.apply(this, a); }; }")
    return b, pg, errs

ACCUEIL = """() => ({ ml: document.getElementById('mainslibres').getAttribute('aria-pressed'), grises: Array.from(document.querySelectorAll('#liste button:disabled')).map(b => b.dataset.exo),
  accueil: !document.getElementById('home').hidden, page: !document.getElementById('page').hidden, msg: document.getElementById('msg').textContent, famille: document.getElementById('liste').dataset.famille,
  seance: window.__solfege.session && window.__solfege.session.kind, micro: !!(window.__solfege.son && window.__solfege.son.mic.ouvert), gum: window.__gum })"""

async def main():
    with serveur() as (base, _):
        print('deuxième icône :', urllib.request.urlopen(base + 'mains-libres/').status, json.loads(urllib.request.urlopen(base + 'mains-libres/manifest.webmanifest').read())['start_url'])
        async with async_playwright() as p:
            silence = os.path.join(ICI, 'silence.wav')
            if not os.path.exists(silence): wav('silence.wav', [], 30)
            b, pg, errs = await ouvrir(p, base, '', silence)
            await pg.evaluate("() => { window.__gum = 0; const md = navigator.mediaDevices, g = md.getUserMedia.bind(md); md.getUserMedia = (c) => { window.__gum++; return g(c); }; }")
            a0 = await pg.evaluate(ACCUEIL)
            await pg.click('#mainslibres'); await pg.wait_for_timeout(700)
            a1 = await pg.evaluate(ACCUEIL)
            await pg.screenshot(path=os.path.join(ICI, 'ml_accueil.png'))
            print('accueil :', a0, '\n   mains libres activé (même fenêtre) :', a1)
            # reconnaissance d'intervalles à la voix : toucher l'exercice sur l'accueil
            await pg.click('#liste [data-exo="rIntervalles"]'); await pg.wait_for_timeout(900)
            e0 = await pg.evaluate(ETAT)
            await pg.evaluate("(st) => window.__solfege.entendu('noms', st - 1)", e0['it']); await pg.wait_for_timeout(120)
            e1 = await pg.evaluate(ETAT); o1 = await pg.evaluate('() => window.__osc')
            await pg.wait_for_timeout(800); e2 = await pg.evaluate(ETAT)
            faux = 1 if e2['it'] != 1 else 2
            await pg.evaluate("(c) => window.__solfege.entendu('noms', c - 1)", faux); await pg.wait_for_timeout(700)
            e3 = await pg.evaluate(ETAT)
            await pg.evaluate("(c) => window.__solfege.entendu('noms', c - 1)", faux); await pg.wait_for_timeout(200)
            e4 = await pg.evaluate(ETAT)
            await pg.wait_for_timeout(4200); e5 = await pg.evaluate(ETAT)
            print('reconnaissance à la voix :', e0['kind'], e0['input'], 'micro', e0['micro'], '| juste →', e1['etat'], 'sons', o1, '| question suivante', e2['it'] != e0['it'] or e2['etat'] == 'attend', '| faux →', e3['etat'], '| deuxième faux → réponse donnée', e4['etat'], '| puis question suivante seule', e5['etat'], '| comptées', e5['v'])
            await pg.evaluate("() => window.__solfege.entendu('commandes', 'encore')"); await pg.wait_for_timeout(100)
            e6 = await pg.evaluate(ETAT)
            await pg.evaluate("() => window.__solfege.entendu('commandes', 'suivant')"); await pg.wait_for_timeout(200)
            e7 = await pg.evaluate(ETAT)
            print('commandes : « encore » → réécoutes', e6['ecoutes'], '| « suivant » →', e7['v'][-1], '| erreurs', errs)
            # réponse dite vite : la fenêtre s'arrête 0,25 s après l'attaque de la deuxième note (écart 0,6 s → 0,85 s) ; un énoncé
            # commencé 0,3 s après cette note est gardé presque entier ; un énoncé tout entier pendant le son n'est pas une réponse
            await pg.evaluate("() => window.__solfege.entendu('commandes', 'suivant')")
            vite = await pg.evaluate("""async () => {
              const attendre = (t) => new Promise(r => setTimeout(r, Math.max(0, t - performance.now())));
              await new Promise(r => setTimeout(r, 60));
              const mesure = { ...window.__solfege.FUITE };            // micro silencieux pendant les questions : l'app sait qu'il ne l'entend pas
              Object.assign(window.__solfege.FUITE, { etat: 'oui', calmes: -10 });   // comme si le micro captait le piano : les fenêtres comptent
              const f = window.__solfege.fenetres().slice(-1)[0], T0 = f[0], u = (ms) => ({ t0: 0, t1: ms / 1000, c: new Array(Math.round(ms / 10) + 10) });
              await attendre(T0 + 1000); const pendant = window.__solfege.partDite(u(400));          // dit de 0,28 à 0,68 s : pendant le son
              await attendre(T0 + 1620); const apres = window.__solfege.partDite(u(400));            // dit de 0,90 à 1,30 s
              await attendre(T0 + 2600); const tard = window.__solfege.partDite(u(400));             // dit de 1,88 à 2,28 s
              window.__solfege.FUITE.etat = 'non';
              const continu = window.__solfege.partDite(u(400));       // écoute continue : tout énoncé compte, même pendant le son
              Object.assign(window.__solfege.FUITE, mesure);
              return { mesure, fenetre: Math.round(f[1] - f[0]), pendant: pendant && pendant.length, vite: apres && apres.length, tard: tard && tard.length, sur: 50, ecouteContinue: continu && continu.length }; }""")
            print('réponse dite vite [fenêtre ms, trames gardées] :', vite, '| erreurs', errs)
            # réglages en mains libres : le micro n'est pas rendu ; « Ma voix » propose une série de plus
            await pg.click('#regler'); await pg.wait_for_timeout(200)
            r = await pg.evaluate("() => ({ voix: Array.from(document.querySelectorAll('#reglages [data-a=\"voc\"]')).map(b => b.textContent), micro: window.__solfege.son.mic.ouvert })")
            await pg.click('#fermer'); await pg.wait_for_timeout(300)
            print('réglages en mains libres :', r, '| micro demandé', await pg.evaluate('() => window.__gum'), 'fois')
            # « stop » : retour à l'accueil, choix à la voix ; « chant », « accords »
            await pg.evaluate("() => window.__solfege.entendu('commandes', 'stop')"); await pg.wait_for_timeout(900)
            m1 = await pg.evaluate(ACCUEIL)
            await pg.evaluate("() => window.__solfege.entendu('commandes', 'chant')"); await pg.wait_for_timeout(150); m2 = await pg.evaluate(ACCUEIL)
            await pg.screenshot(path=os.path.join(ICI, 'ml_menu.png'))
            await pg.evaluate("() => window.__solfege.entendu('commandes', 'accords')"); await pg.wait_for_timeout(1500); m3 = await pg.evaluate(ETAT)
            await pg.evaluate("() => window.__solfege.entendu('commandes', 'réponse')"); await pg.wait_for_timeout(100); m4 = await pg.evaluate(ETAT)
            print('« stop » → accueil :', m1, '\n   « chant » →', m2['msg'], '| famille', m2['famille'], '| « accords » →', m3['kind'], m3['exo'], 'mains', m3['mains'], 'accord', m3['it'], 'phase', m3['phase'], '| « réponse » → phase', m4['phase'], '| erreurs', errs)
            # × dans l'exercice : accueil, micro gardé ; « reconnaissance », « intervalles »
            await pg.click('#quit'); await pg.wait_for_timeout(700)
            m5 = await pg.evaluate(ACCUEIL)
            await pg.evaluate("() => window.__solfege.entendu('commandes', 'reconnaissance')"); await pg.wait_for_timeout(100); m6 = await pg.evaluate(ACCUEIL)
            await pg.evaluate("() => window.__solfege.entendu('commandes', 'intervalles')"); await pg.wait_for_timeout(1500); m7 = await pg.evaluate(ETAT)
            print('× → accueil :', m5['seance'], 'micro', m5['micro'], '| « reconnaissance » → famille', m6['famille'], '| « intervalles » →', m7['kind'], m7['exo'], 'mains', m7['mains'], '| micro demandé', await pg.evaluate('() => window.__gum'), 'fois en tout | erreurs', errs)
            # « stop » puis « stop » : fin du mode, micro rendu, accueil normal
            await pg.evaluate("() => window.__solfege.entendu('commandes', 'stop')"); await pg.wait_for_timeout(800)
            await pg.evaluate("() => window.__solfege.entendu('commandes', 'stop')"); await pg.wait_for_timeout(600)
            f = await pg.evaluate(ACCUEIL)
            print('« stop » au choix : fin du mode :', f, '| son', await pg.evaluate('() => window.__solfege.son'))
            # le bouton coupe aussi le mode
            await pg.click('#mainslibres'); await pg.wait_for_timeout(600); await pg.click('#mainslibres'); await pg.wait_for_timeout(300)
            f = await pg.evaluate(ACCUEIL)
            print('bouton, deux fois :', f['ml'], f['grises'], f['seance'], '| son', await pg.evaluate('() => window.__solfege.son'), '| erreurs', errs)
            await b.close()

            # deuxième icône (?mains-libres) : l'accueil s'ouvre en mains libres ; un toucher sur l'écran lance le choix à la voix
            b, pg, errs = await ouvrir(p, base, '&mains-libres', silence)
            d0 = await pg.evaluate(ACCUEIL)
            await pg.mouse.click(196, 60); await pg.wait_for_timeout(700)
            d1 = await pg.evaluate(ACCUEIL)
            print('?mains-libres :', d0['ml'], d0['grises'], repr(d0['msg']), d0['seance'], '| toucher l\'écran →', d1['seance'], repr(d1['msg']), '| erreurs', errs)
            await b.close()

            # une série de plus depuis les réglages d'un exercice mains libres
            b, pg, errs = await ouvrir(p, base, '&periode=60', silence)
            await pg.click('#mainslibres'); await pg.wait_for_timeout(500)
            await pg.click('#liste [data-exo="rAccords"]'); await pg.wait_for_timeout(700)
            await pg.click('#regler'); await pg.wait_for_timeout(200)
            await pg.click('#reglages [data-a="voc"][data-v="accords"]'); await pg.wait_for_timeout(600)
            intro = (await pg.inner_text('#systems')).replace('\n', ' / ')
            await pg.click('#systems button[data-e="go"]'); await pg.wait_for_timeout(4800)
            j = await pg.evaluate("() => { const s = window.__solfege.session; return { vocab: s.vocab, retour: s.retour, n: s.journal.length, mots: [...new Set(s.journal.map(q => q[1]))], fichier: s.fichier && s.fichier.name }; }")
            await pg.click('#quit'); await pg.wait_for_timeout(900)
            k = await pg.evaluate(ETAT)
            print('série de plus (Accords) :', intro[:90], '… |', j['vocab'], j['n'], 'mots affichés,', len(j['mots']), 'différents | fichier', j['fichier'], '| × → retour à', k['kind'], k['exo'], 'mains', k['mains'], '| erreurs', errs)
            await b.close()

            # chant d'accords en mains libres : sons à chaque note tenue et à la fin
            w = wav('chant_ml.wav', [(2.6, 1.4, 48), (4.1, 1.4, 52), (5.6, 1.4, 55)], 10)
            b, pg, errs = await ouvrir(p, base, '&ac=maj@0', w)
            await pg.click('#mainslibres'); await pg.wait_for_timeout(300)
            await pg.click('#liste [data-exo="accords"]'); await pg.wait_for_timeout(7600)
            c = await pg.evaluate(ETAT); o = await pg.evaluate('() => window.__osc')
            print("chant d'accords mains libres :", c['kind'], 'mains', c['mains'], '| trouvés', c['n'], '| sons émis (déclics et juste)', o, '| erreurs', errs)
            await b.close()
if __name__ == "__main__":
    asyncio.run(main())
