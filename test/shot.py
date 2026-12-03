"""Drive the game headlessly: screenshots of each stage + console errors."""
import sys, time, json, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
OUT = ROOT / 'test' / 'out'
OUT.mkdir(exist_ok=True)

def run(scenario, w=390, h=844, mobile=True, hash_=''):
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
        ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
        pg = ctx.new_page()
        pg.on('console', lambda m: errs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: errs.append(f'PAGEERROR: {e}'))
        pg.goto(URL + hash_)
        scenario(pg)
        b.close()
    return errs

def wait_state(pg, st, timeout=120):
    t0 = time.time()
    while time.time() - t0 < timeout:
        if pg.evaluate('window.__TS && __TS.G.state') == st: return True
        time.sleep(0.25)
    return False

if __name__ == '__main__':
    which = sys.argv[1] if len(sys.argv) > 1 else 'title'
    def title(pg):
        time.sleep(1.5); pg.screenshot(path=str(OUT / 'title_a.png'))
        time.sleep(6); pg.screenshot(path=str(OUT / 'title_b.png'))
    def lesson(pg):
        ci, ii = [int(x) for x in (sys.argv[2] if len(sys.argv) > 2 else '0,2').split(',')]
        mode = sys.argv[3] if len(sys.argv) > 3 else 'guide'
        wait_state(pg, 'title', 20)
        pg.evaluate(f'__TS.startFly(__TS.lessonCtx({ci},{ii}), "{mode}")')
        time.sleep(0.6); pg.screenshot(path=str(OUT / 'fly_start.png'))
        pg.evaluate('__TS.aiPlay(0)')
        time.sleep(5); pg.screenshot(path=str(OUT / 'fly_mid.png'))
        ok = wait_state(pg, 'result', 120)
        time.sleep(1.2); pg.screenshot(path=str(OUT / 'result.png'))
        r = pg.evaluate('(()=>{const r=__TS.G.results[0];return {score:r.score,grade:r.grade,cov:r.cov,prec:r.prec,n:r.n,secs:r.secs,good:r.good.length,strokes:__TS.G.glyphs[0].strokes.length}})()')
        print('RESULT', json.dumps(r, ensure_ascii=False))
        pg.click('#rReveal'); time.sleep(4.8); pg.screenshot(path=str(OUT / 'reveal.png'))
    fn = {'title': title, 'lesson': lesson}[which]
    errs = run(fn, *( [1280, 800, False] if 'desk' in sys.argv else [] ))
    print('ERRORS:', *errs[:20], sep='\n  ')
