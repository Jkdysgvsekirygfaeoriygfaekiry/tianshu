"""Visual QA across themes, screens and viewports."""
import json, time, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
OUT = ROOT / 'test' / 'out'
def page(b, w, h, mobile):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
    ctx.route('**/fonts.g*/**', lambda r: r.abort())
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.goto(URL); pg.wait_for_function('window.__TS && __TS.G.state==="title"', timeout=20000)
    return pg, errs
def fly_to_result(pg, ci, ii, mode, noise, theme):
    pg.evaluate(f'(()=>{{__TS.setTheme("{theme}"); const c=__TS.lessonCtx({ci},{ii}); c.theme="{theme}"; __TS.startFly(c,"{mode}");}})()')
    time.sleep(0.4)
    pg.evaluate(f'__TS.aiPlay({noise})')
    for _ in range(300):
        pg.evaluate('__TS.simFast(2)'); time.sleep(0.03)
        if pg.evaluate('__TS.G.results[0]!=null'): break
    pg.wait_for_function('__TS.G.state==="result"', timeout=10000); time.sleep(1.0)
which = sys.argv[1] if len(sys.argv) > 1 else 'mobile'
with sync_playwright() as p:
    b = p.chromium.launch()
    if which == 'mobile':
        pg, errs = page(b, 390, 844, True)
        pg.evaluate('__TS.setTheme("day")'); time.sleep(5); pg.screenshot(path=str(OUT / 'm_title_day.png'))
        pg.click('#mLearn'); time.sleep(0.5); pg.screenshot(path=str(OUT / 'm_lessons.png'))
        pg.click('.tile[data-c="5"]'); time.sleep(0.5); pg.screenshot(path=str(OUT / 'm_brief.png'))
        pg.click('#bSeg button[data-m="mirror"]'); time.sleep(0.2)
        pg.click('#bGo'); time.sleep(0.8)
        pg.evaluate('__TS.aiPlay(0)'); time.sleep(6); pg.screenshot(path=str(OUT / 'm_mirror_fly.png'))
        fly_to_result(pg, 1, 3, 'guide', 28, 'dusk'); pg.screenshot(path=str(OUT / 'm_result_dusk.png'))
        print('dusk result', pg.evaluate('[__TS.G.results[0].score, __TS.G.results[0].grade]'))
        pg.click('#rReveal'); time.sleep(5); pg.screenshot(path=str(OUT / 'm_reveal_dusk.png'))
        fly_to_result(pg, 5, 0, 'mirror', 0, 'day'); pg.screenshot(path=str(OUT / 'm_result_day.png'))
        pg.click('#rReveal'); time.sleep(5); pg.screenshot(path=str(OUT / 'm_reveal_day.png'))
        pg.click('#vShare'); time.sleep(0.6); pg.screenshot(path=str(OUT / 'm_share_lesson.png'))
        print('errors', errs[:6])
    else:
        pg, errs = page(b, 1280, 800, False)
        time.sleep(5); pg.screenshot(path=str(OUT / 'd_title.png'))
        pg.evaluate('(()=>{const c=__TS.lessonCtx(2,1); __TS.startFly(c,"guide");})()'); time.sleep(0.6)
        pg.mouse.move(900, 300); pg.evaluate('__TS.aiPlay(8)'); time.sleep(4); pg.screenshot(path=str(OUT / 'd_fly.png'))
        for _ in range(300):
            pg.evaluate('__TS.simFast(2)'); time.sleep(0.03)
            if pg.evaluate('__TS.G.results[0]!=null'): break
        pg.wait_for_function('__TS.G.state==="result"', timeout=10000); time.sleep(1); pg.screenshot(path=str(OUT / 'd_result.png'))
        pg.click('#rReveal'); time.sleep(5); pg.screenshot(path=str(OUT / 'd_reveal.png'))
        pg.evaluate('__TS.goTitle()'); time.sleep(0.5); pg.click('#bHelp'); time.sleep(0.4); pg.screenshot(path=str(OUT / 'd_help.png'))
        print('errors', errs[:6])
    b.close()
