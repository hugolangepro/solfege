"""Progrès : des séances fabriquées (format des séances gardées), puis l'écran — semaine, une ligne par exercice, détail.
Les chiffres affichés sont comparés à ceux calculés ici."""
import asyncio, json, os, random
from datetime import datetime, timedelta
from playwright.async_api import async_playwright
from serveur import serveur
ICI = os.path.dirname(os.path.abspath(__file__))

def fabriquer():
    rnd = random.Random(7); now = datetime.now().replace(hour=18, minute=0, second=0, microsecond=0); S = []; attendu = {}
    def at(j, h=0): return (now - timedelta(days=j, hours=h)).astimezone().isoformat()
    # lecture de notes : 6 jours, justesse qui monte ; le la au-dessus de la portée (p = 12) est souvent faux
    jours = [12, 9, 6, 3, 1, 0]
    for k, j in enumerate(jours):
        notes = []; ok = faux = 0
        for i in range(64):
            p = rnd.choice([-2, 0, 2, 4, 5, 7, 9, 12]); juste = rnd.random() < (0.45 if p == 12 else 0.80 + 0.03 * k)
            notes.append([0, p, 1 if juste else 0, 0, i * 800]); ok += juste; faux += (not juste)
        S.append({'id': f'n{j}', 'fmt': 2, 'app': 'test', 'at': at(j), 'mode': 'sol', 'input': 'voix', 'n': 64, 'ok': ok, 'faux': faux, 'manque': 0, 'dur': 51.2, 'rate': round(60 * ok / 51.2), 'acc': round(100 * ok / 64), 'notes': notes})
        attendu.setdefault('notes', []).append((j, ok, 64))
    # reconnaissance d'accords : 4 jours ; m7 pris pour 7 une fois sur deux
    for j in [8, 4, 2, 0]:
        items = []
        for i in range(24):
            idc = rnd.choice(['maj', 'min', 'm7', '7', 'maj7'])
            juste = rnd.random() < (0.5 if idc == 'm7' else 0.9)
            items.append([[idc, rnd.randrange(12), 'harm'], 1 if juste else 0, idc if juste else ('7' if idc == 'm7' else 'maj'), i * 4000, 0])
        S.append({'id': f'a{j}', 'fmt': 2, 'app': 'test', 'at': at(j, 1), 'mode': 'rAccords', 'input': 'toucher', 'n': 24, 'ok': sum(q[1] for q in items), 'faux': 24 - sum(q[1] for q in items), 'items': items})
        attendu.setdefault('rAccords', []).append((j, sum(q[1] for q in items), 24))
    # chant d'intervalles : 3 jours ; lecture d'intervalles : une petite séance aujourd'hui (5 réponses)
    for j in [5, 2, 0]:
        items = [[[60, 60 + rnd.choice([3, 4, 6, 7])], 2500, [4, -6], 0, 1 if rnd.random() < 0.3 else 0, 0] for i in range(12)]
        S.append({'id': f'c{j}', 'fmt': 2, 'app': 'test', 'at': at(j, 2), 'mode': 'intervalles', 'input': 'chant', 'n': 12, 'ok': 12, 'items': items})
        attendu.setdefault('intervalles', []).append((j, sum(1 for q in items if not q[4] and not q[5]), 12))
    S.append({'id': 'i0', 'fmt': 2, 'app': 'test', 'at': at(0, 3), 'mode': 'noms', 'input': 'voix', 'n': 5, 'ok': 4, 'faux': 1, 'items': [[3, 1, 3, 1000], [4, 1, 4, 2000], [7, 0, 6, 3000], [7, 1, 7, 4000], [3, 1, 3, 5000]]})
    S.sort(key=lambda r: r['at'])
    return S, attendu

async def main():
    S, attendu = fabriquer()
    with serveur() as (base, _):
        async with async_playwright() as p:
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox'])
            ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
            await pg.goto(base); await pg.wait_for_timeout(300)
            # sans séance : l'écran le dit
            await pg.click('#progres'); await pg.wait_for_timeout(200)
            vide = (await pg.inner_text('#reglages')).replace('\n', ' / ')
            await pg.click('#fermer')
            await pg.evaluate("(s) => localStorage.setItem('solfege.sessions', JSON.stringify(s))", S)
            await pg.click('#progres'); await pg.wait_for_timeout(300)
            await pg.screenshot(path=os.path.join(ICI, 'progres.png'))
            liste = await pg.evaluate("() => ({ titre: document.getElementById('sheet-titre').textContent, jours: Array.from(document.querySelectorAll('.jours i')).map(i => i.className ? 1 : 0).join(''), semaine: document.querySelector('#reglages .compte').textContent, tuiles: Array.from(document.querySelectorAll('.tuile')).map(t => t.getAttribute('aria-label')), large: document.documentElement.scrollWidth })")
            print('sans séance :', repr(vide), '| erreurs', errs)
            print('liste :', liste)
            ok = True
            for exo, l in attendu.items():
                d = l[-1]; b_ = await pg.evaluate("(e) => window.__solfege.bilanDe(e, window.__solfege.seancesLues())", exo)
                att = round(100 * d[1] / d[2]); tot = round(100 * sum(q[1] for q in l) / sum(q[2] for q in l))
                juste = b_['acc'] == att and b_['acc30'] == tot and len(b_['points']) == len(l)
                ok = ok and juste
                print(f"   {exo} : dernier jour {b_['acc']} % (attendu {att}), 30 jours {b_['acc30']} % (attendu {tot}), {len(b_['points'])} points (attendu {len(l)}), le moins sûr {[(q['cle'], q['acc'], q.get('pris')) for q in b_['faibles'][:2]]} → {'juste' if juste else 'FAUX'}")
            n = await pg.evaluate("() => window.__solfege.bilanDe('noms', window.__solfege.seancesLues())")
            print('   lecture d\'intervalles (une séance de 5) :', n['acc'], '% sur', n['points'], '| tout juste :', ok)
            # détails
            await pg.click('.tuile[data-p="rAccords"]'); await pg.wait_for_timeout(200)
            await pg.screenshot(path=os.path.join(ICI, 'progres_accords.png'))
            det = await pg.evaluate("() => ({ titre: document.getElementById('sheet-titre').textContent, chiffre: document.querySelector('.chiffre').textContent, jauges: Array.from(document.querySelectorAll('.jauges > span:not(.pris)')).map(s => s.textContent), pris: Array.from(document.querySelectorAll('.jauges .pris')).map(s => s.textContent), large: document.documentElement.scrollWidth })")
            print('détail accords :', det)
            await pg.click('#fermer'); await pg.wait_for_timeout(150)
            retour = await pg.evaluate("() => document.getElementById('sheet-titre').textContent + ' / ' + document.querySelectorAll('.tuile').length + ' lignes'")
            await pg.click('.tuile[data-p="notes"]'); await pg.wait_for_timeout(200)
            await pg.screenshot(path=os.path.join(ICI, 'progres_notes.png'))
            notes = await pg.evaluate("() => ({ chiffre: document.querySelector('.chiffre').textContent, compte: document.querySelectorAll('#reglages .compte')[2] && document.querySelectorAll('#reglages .compte')[2].textContent, portees: Array.from(document.querySelectorAll('.faibles svg')).map(s => s.getAttribute('aria-label')) })")
            print('× dans le détail →', retour, '| détail notes :', notes)
            await pg.click('#fermer'); await pg.click('#fermer'); await pg.wait_for_timeout(150)
            fin = await pg.evaluate("() => ({ feuille: document.getElementById('sheet').hidden, titre: document.getElementById('sheet-titre').textContent })")
            # les réglages d'un exercice s'ouvrent encore normalement après
            await pg.evaluate("() => { window.__solfege.prefs.noms.reponse = 'toucher'; }")
            await pg.click('#liste [data-exo="noms"]'); await pg.wait_for_timeout(400); await pg.click('#regler'); await pg.wait_for_timeout(200)
            reg = await pg.evaluate("() => document.getElementById('sheet-titre').textContent + ' : ' + document.querySelectorAll('#reglages .rang').length + ' rangs'")
            print('fermé :', fin, '| réglages ensuite :', reg, '| erreurs', errs)
            await b.close()
if __name__ == "__main__":
    asyncio.run(main())
