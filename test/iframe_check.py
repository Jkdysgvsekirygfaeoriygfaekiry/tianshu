"""The artifact runs inside a sandboxed frame: no downloads, no popups. Check the share sheet degrades politely."""
import http.server, threading, functools, time, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8765), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_FAILED' not in m.text else None)
    pg.goto('http://127.0.0.1:8765/test/frame.html'); time.sleep(0.5)
    fr = pg.frame_locator('#f'); f = pg.frames[1]
    t0 = time.time()
    while not f.evaluate("window.__TS && __TS.G.state === 'title'"): time.sleep(0.2)
    f.evaluate("__TS.forceScore = 77; __TS.startFly(__TS.lessonCtx(0, 2), 'guide'); __TS.aiPlay(0)")
    while f.evaluate("__TS.G.phase === 'fly'"): f.evaluate("__TS.simFast(0.5)")
    while f.evaluate("__TS.G.state !== 'result'"): time.sleep(0.2)
    time.sleep(0.6); fr.locator('#rShare').click()
    while not f.evaluate("!!__TS.SH.items.sky && !!__TS.SH.items.sheet"): time.sleep(0.2)
    print('siteUrl in frame:', f.evaluate("__TS.siteUrl()"))
    print('quick links hidden:', f.evaluate("document.getElementById('sQuick').classList.contains('hide')"))
    print('note:', f.inner_text('#sNote').replace('\n', ' / '))
    print('share button:', f.inner_text('#sShare'))
    fr.locator('#sSave').click(); time.sleep(0.3); print('save toast:', f.inner_text('#toast'))
    fr.locator('#sShare').click(); time.sleep(0.5); print('share toast:', f.inner_text('#toast'), '| textarea shown:', not f.evaluate("document.getElementById('shareTxt').classList.contains('hide')"))
    pg.screenshot(path=str(ROOT / 'test/out/share/frame_share.png'))
    print('errors:', errs)
    b.close()
srv.shutdown()
