"""Letter flow: compose → fly (autopilot) → share code → open link in a fresh page → replay must match."""
import json, time, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
OUT = ROOT / 'test' / 'out'
TEXT = sys.argv[1] if len(sys.argv) > 1 else '我愛你'
SIG = '(()=>{const P=__TS.G.fl.puffs;return {n:P.length,first:P.slice(0,3).map(p=>[p.x,p.y,p.t0,p.c]),last:P.slice(-3).map(p=>[p.x,p.y,p.t0,p.c]),sum:P.reduce((a,p)=>a+p.x*3+p.y*7+p.t0,0)}})()'
def newpage(b, hash_=''):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.route('**/fonts.g*/**', lambda r: r.abort())
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + hash_); return pg, errs
with sync_playwright() as p:
    b = p.chromium.launch()
    pg, errs = newpage(b)
    pg.wait_for_function('window.__TS && __TS.G.state==="title"', timeout=20000)
    pg.evaluate(f'(()=>{{__TS.openCompose(); document.querySelector("#msg").value={json.dumps(TEXT)}; return __TS.composeGo();}})()')
    pg.wait_for_function('__TS.G.state==="fly"', timeout=20000)
    n = pg.evaluate('__TS.G.ctx.chars.length')
    for i in range(n):
        pg.wait_for_function(f'__TS.G.ci==={i} && __TS.G.phase==="fly" && __TS.G.fl.active', timeout=20000)
        if i == 1: pg.screenshot(path=str(OUT / 'letter_fly.png'))
        pg.evaluate('__TS.aiPlay(6)')
        for _ in range(400):
            pg.evaluate('__TS.simFast(3)'); time.sleep(0.03)
            if pg.evaluate(f'__TS.G.ci!=={i} || __TS.G.phase!=="fly" || !__TS.G.fl.active'): break
    pg.wait_for_function('__TS.G.state==="reveal"', timeout=20000)
    time.sleep(7.5); pg.screenshot(path=str(OUT / "letter_reveal.png"))
    sig1 = pg.evaluate(SIG)
    pg.evaluate('__TS.openShare()'); time.sleep(0.5)
    pg.screenshot(path=str(OUT / 'letter_share.png'))
    code = pg.evaluate('__TS.G.lastHash')
    print('code length', len(code), 'scores', pg.evaluate('__TS.G.results.map(r=>r.score)'))
    print('errors A', errs[:5])
    pg2, errs2 = newpage(b, '#' + code)
    pg2.wait_for_function('window.__TS && __TS.G.state==="gift"', timeout=20000)
    pg2.screenshot(path=str(OUT / 'gift.png'))
    pg2.click('#gGo'); time.sleep(0.3)
    pg2.evaluate('document.querySelector(\'#speed button[data-s="4"]\').click()')
    time.sleep(2); pg2.screenshot(path=str(OUT / 'replay_mid.png'))
    pg2.wait_for_function('__TS.G.state==="reveal"', timeout=180000)
    time.sleep(4.6); pg2.screenshot(path=str(OUT / 'replay_reveal.png'))
    sig2 = pg2.evaluate(SIG)
    same = sig1['n'] == sig2['n'] and sig1['first'] == sig2['first'] and sig1['last'] == sig2['last'] and abs(sig1['sum'] - sig2['sum']) < 1e-6
    print('REPLAY IDENTICAL:', same, sig1['n'], sig2['n'], sig1['sum'], sig2['sum'])
    print('errors B', errs2[:5])
    b.close()
