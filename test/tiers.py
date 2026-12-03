"""Screens for several grades: report card + ground reveal with the crowd."""
import json, time, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri(); OUT = ROOT / 'test' / 'out'
import os
cases = [(97, 'night', 'god'), (30, 'dusk', 'tianshu'), (70, 'day', 'yishang')] if os.environ.get('QUICK') else [(97, 'night', 'god'), (85, 'day', 'jia'), (50, 'dusk', 'bing'), (30, 'night', 'tianshu')]
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.route('**/fonts.g*/**', lambda r: r.abort())
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load' not in m.text else None)
    pg.goto(URL); pg.wait_for_function('window.__TS && __TS.G.state==="title"', timeout=20000)
    for score, theme, tag in cases:
        pg.evaluate(f'(()=>{{__TS.forceScore={score}; __TS.setTheme("{theme}"); const c=__TS.lessonCtx(4,3); c.theme="{theme}"; __TS.startFly(c,"guide");}})()')
        time.sleep(0.3); pg.evaluate('__TS.aiPlay(4)')
        for _ in range(300):
            pg.evaluate('__TS.simFast(3)'); time.sleep(0.02)
            if pg.evaluate('__TS.G.results[0]!=null'): break
        pg.wait_for_function('__TS.G.state==="result"', timeout=8000); time.sleep(1.0)
        pg.screenshot(path=str(OUT / f't_{tag}_sheet.png'))
        print(tag, pg.evaluate('[__TS.G.results[0].score, __TS.G.results[0].grade, document.querySelector("#rHint").textContent]'))
        pg.click('#rReveal'); time.sleep(5.6); pg.screenshot(path=str(OUT / f't_{tag}_reveal.png'))
        time.sleep(3.2); pg.screenshot(path=str(OUT / f't_{tag}_reveal2.png'))
        print('  bubbles so far', pg.evaluate('__TS.R3.stream ? __TS.R3.stream.n : -1'), 'fx', pg.evaluate('__TS.R3.fx.length'), 'mood', pg.evaluate('__TS.R3.mood'))
    pg.evaluate('__TS.forceScore=null')
    print('errors', errs[:6])
    b.close()
