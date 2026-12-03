"""Fly 天書 with the autopilot, then render the link-preview picture and the app icons into assets/."""
import base64, time, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
ASSETS = ROOT / 'assets'; ASSETS.mkdir(exist_ok=True)
OUT = ROOT / 'test' / 'out'
def save(pg, js, path):
    data = pg.evaluate(js)
    path.write_bytes(base64.b64decode(data.split(',', 1)[1])); print('saved', path.name)
def wait(pg, cond, timeout=60):
    t0 = time.time()
    while time.time() - t0 < timeout:
        if pg.evaluate(cond): return True
        time.sleep(0.2)
    raise SystemExit('timeout: ' + cond)
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1200, 'height': 800}, device_scale_factor=1)
    ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(URL); wait(pg, "window.__TS && __TS.G.state === 'title'")
    pg.evaluate("__TS.setTheme('day'); __TS.startFly({ kind: 'letter', chars: ['天', '書'], title: '天書', sub: '寫給你', theme: 'day', seed: 7 }, 'guide')")
    for i in range(2):
        wait(pg, f"__TS.G.ci === {i} && __TS.G.phase === 'fly'")
        pg.evaluate("__TS.aiPlay(0)")
        for _ in range(400):  # small steps, so the plane stops as soon as the autopilot presses 寫好了
            if pg.evaluate(f"__TS.G.ci !== {i} || __TS.G.phase !== 'fly'"): break
            pg.evaluate("__TS.simFast(0.5)")
    wait(pg, "__TS.G.state === 'reveal'")
    time.sleep(0.5)
    which = sys.argv[1:] or ['og', 'icons']
    if 'og' in which: save(pg, "__TS.promo('og')", ASSETS / 'og.png')
    if 'icons' in which:
        save(pg, "__TS.promo('icon', 512)", ASSETS / 'icon-512.png')
        save(pg, "__TS.promo('icon', 192)", ASSETS / 'icon-192.png')
        save(pg, "__TS.promo('icon', 180)", ASSETS / 'apple-touch-icon.png')
        save(pg, "__TS.promo('maskable', 512)", ASSETS / 'icon-maskable-512.png')
        save(pg, "__TS.promo('small', 32)", ASSETS / 'favicon-32.png')
    print('errors:', errs[:5])
    b.close()
