"""Lecture d'intervalles de bout en bout, avec la série enregistrée par Hugo (hors dépôt) : la voix est apprise par import
d'un fichier dont la quatrième diction de chaque nom a été retirée du journal, puis l'enregistrement entier sert de micro."""
import asyncio, json, os
from playwright.async_api import async_playwright
from serveur import serveur

ICI = os.path.dirname(os.path.abspath(__file__))
SEQ = json.load(open(os.path.join(ICI, 'noms_seq.json')))

LIRE_SONS = """async () => { let l = []; for (let k = 0; k < 20; k++) { l = await window.__solfege.sonListe(); if (l.length) break; await new Promise(r => setTimeout(r, 100)); }
  const m = []; for (const q of l) { const t = new Uint8Array(await q.blob.arrayBuffer()); let i = 12, meta = null; const dv = new DataView(t.buffer);
    while (i + 8 <= t.length) { const tag = String.fromCharCode(...t.subarray(i, i + 4)), n = dv.getUint32(i + 4, true); if (tag === 'sLFG') meta = JSON.parse(new TextDecoder().decode(t.subarray(i + 8, i + 8 + n))); i += 8 + n + (n & 1); }
    m.push([q.nom.slice(-14), Math.round(q.duree), meta && meta.debut, meta && meta.questions.length, meta && meta.entendu.length, meta && meta.questions[0]]); } return m; }"""

async def main():
    with serveur() as (base, _):
        async with async_playwright() as p:
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
                '--use-file-for-fake-audio-capture=' + os.path.join(ICI, 'noms_48k.wav') + '%noloop', '--autoplay-policy=no-user-gesture-required'])
            ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, permissions=['microphone'])
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
            # la voix livrée avec l'app suffit : l'exercice démarre sans rien enregistrer
            await pg.goto(base + '?sans-serie&morceau=15&nm=' + ','.join(map(str, SEQ['st']))); await pg.wait_for_timeout(700)
            await pg.click('#liste button[data-exo="noms"]'); await pg.wait_for_timeout(46000)
            st = await pg.evaluate("() => { const s = window.__solfege.session; return { kind: s.kind, ex: s.voix.ex.length, v: s.v.map(q => [q.st, q.v, q.cls + 1]), entendu: s.entendu, seuil: s.seuil }; }")
            v = st['v']
            print('lecture d\'intervalles sans rien enregistrer :', st['kind'], '|', st['ex'], 'exemples livrés | en 46 s :', len(v), 'intervalles, première réponse juste :', sum(q[1] == 'ok' for q in v), '| fausses :', [(q[0], q[2]) for q in v if q[1] != 'ok'], '| énoncés écartés :', [e[1:3] for e in st['entendu'] if not e[3]], '| seuil', round(st['seuil'], 2), '| erreurs :', errs)
            # le son de la séance est gardé par morceaux (ici 15 s), avec les questions et les énoncés datés dans le son
            await pg.click('#regler'); await pg.wait_for_timeout(600)
            sons = await pg.evaluate(LIRE_SONS)
            rang = await pg.evaluate("() => ({ rangs: Array.from(document.querySelectorAll('#reglages .rang > span')).map(s => s.textContent), sons: document.getElementById('sons') && document.getElementById('sons').textContent })")
            print('son gardé [fin du nom, durée s, début s, questions, énoncés, première question (ms, demi-tons)] :', sons, '| réglages :', rang['rangs'], '|', rang['sons'], '| erreurs :', errs)
            # une série de plus, par import : elle s'ajoute à la voix livrée
            await pg.click('#reglages button[data-a="serie"]'); await pg.wait_for_timeout(700)
            await pg.set_input_files('#import', os.path.join(ICI, 'noms_3sur4.wav')); await pg.wait_for_timeout(6000)
            print('série importée en plus :', (await pg.inner_text('#systems')).replace('\n', ' / '), '| erreurs :', errs)
            await b.close()
asyncio.run(main())
