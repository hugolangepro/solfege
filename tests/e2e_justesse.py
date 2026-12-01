"""Justesse au chant : une tierce majeure (do → mi) chantée 45 cents trop bas — « plutôt une tierce mineure ». Avec la bande de
±50 d'avant, elle passait ; avec ±35 (réglage de départ) elle n'est pas validée, et la voix qui remonte ensuite à la note l'est."""
import asyncio
from playwright.async_api import async_playwright
from serveur import serveur
from e2e_chant import wav, page, ETAT

async def essai(p, base, extra, notes, attente):
    w = wav('chant_justesse.wav', notes, 12)
    b, pg, errs = await page(p, base, w, '&iv=48:52' + extra)
    await pg.click('#liste button[data-exo="intervalles"]'); await pg.wait_for_timeout(attente)
    e = await pg.evaluate(ETAT)
    r = await pg.evaluate("() => ({ tol: window.__solfege.session.hold.tol, bande: Math.round(document.getElementById('bande') ? +document.getElementById('bande').getAttribute('height') : 0) })")
    await b.close()
    return e, r, errs

async def main():
    with serveur() as (base, _):
        async with async_playwright() as p:
            bas = [(2.0, 1.4, 48), (3.6, 2.2, 51.55)]                      # do, puis mi 45 cents trop bas, tenu 2,2 s
            e, r, errs = await essai(p, base, '&tol=50', bas, 7000)
            print('bande ±50 (avant) : mi 45 cents trop bas →', 'validé' if e['n'] else 'refusé', '| écarts', [q['cents'] for q in e['res']], '|', r, '| erreurs', errs)
            e, r, errs = await essai(p, base, '', bas, 7000)
            print('bande ±35 (réglage de départ) : mi 45 cents trop bas →', 'validé' if e['n'] else 'refusé', '| reprises', e['reprises'], '(après 2,7 s sans note juste, comme toujours) |', r, '| erreurs', errs)
            e, r, errs = await essai(p, base, '', [(2.0, 1.4, 48), (3.6, 1.2, 51.55), (4.8, 1.6, 51.9)], 8000)
            print('bande ±35 : 45 cents trop bas, puis la voix remonte à 10 cents →', 'validé' if e['n'] else 'refusé', '| écarts', [q['cents'] for q in e['res']], '| erreurs', errs)
            e, r, errs = await essai(p, base, '', [(2.0, 1.4, 48), (3.6, 2.2, 51.86)], 7000)
            print('bande ±35 : tierce pure (14 cents sous le tempérament) →', 'validé' if e['n'] else 'refusé', '| écarts', [q['cents'] for q in e['res']], '| erreurs', errs)
            e, r, errs = await essai(p, base, '', [(2.0, 1.4, 48), (3.6, 2.2, 51.0)], 7000)
            print('bande ±35 : une vraie tierce mineure →', 'validé' if e['n'] else 'refusé', '| reprises', e['reprises'], '| erreurs', errs)
if __name__ == "__main__":
    asyncio.run(main())
