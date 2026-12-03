"""Score calibration: perfect / sloppy / wrong-character flights across many characters."""
import json, time, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
import os
cases = [(0, 2), (1, 2), (2, 0), (2, 2), (4, 0), (5, 0), (6, 1)] if os.environ.get('QUICK') else [(0, 0), (0, 2), (1, 0), (1, 2), (1, 3), (2, 0), (2, 2), (3, 2), (4, 0), (4, 3), (5, 0), (6, 1)]
noises = [0, 8, 16, 28]
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.route('**/fonts.g*/**', lambda r: r.abort())
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL)
    pg.wait_for_function('window.__TS && __TS.G.state==="title"', timeout=20000)
    def fly(ci, ii, noise, other=None):
        pg.evaluate(f'__TS.startFly(__TS.lessonCtx({ci},{ii}),"guide")')
        pg.evaluate(f'__TS.aiPlay({noise}, {json.dumps(other)})')
        for _ in range(200):
            pg.evaluate('__TS.simFast(3)'); time.sleep(0.02)
            if pg.evaluate('__TS.G.results[0]!=null'): break
        r = pg.evaluate('(()=>{const r=__TS.G.results[0]; return r?[r.score,r.grade,+r.cov.toFixed(2),+r.prec.toFixed(2),Math.round(r.secs)]:null})()')
        if r is None:
            st = pg.evaluate('({state:__TS.G.state,phase:__TS.G.phase,active:__TS.G.fl.active,steps:__TS.G.fl.steps,puffs:__TS.G.fl.puffs.length})')
            print('   !! no result', ci, ii, noise, other, st); r = [0, '?', 0, 0, 0]
        return r
    for ci, ii in cases:
        ch = pg.evaluate(f'__TS.lessonCtx({ci},{ii}).chars[0]')
        row = [fly(ci, ii, n) for n in noises]
        wrong = fly(ci, ii, 0, '口' if ch != '口' else '人')
        print(ch, ' | '.join(f'n{n}:{r[0]:>3}{r[1]} c{r[2]} p{r[3]} {r[4]}s' for n, r in zip(noises, row)), '| wrong:', wrong[0], wrong[1], 'c', wrong[2], 'p', wrong[3])
    print('errors', errs[:5])
    b.close()
