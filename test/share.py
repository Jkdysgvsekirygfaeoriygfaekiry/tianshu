"""Share feature end to end: report card + story picture for each kind of flight, downloads, QR codes, links."""
import base64, json, time, pathlib, sys
import numpy as np, cv2
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
OUT = ROOT / 'test' / 'out' / 'share'; OUT.mkdir(parents=True, exist_ok=True)
QUICK = '--quick' in sys.argv
def wait(pg, cond, timeout=60):
    t0 = time.time()
    while time.time() - t0 < timeout:
        if pg.evaluate(cond): return True
        time.sleep(0.15)
    raise SystemExit('timeout: ' + cond)
def fly_all(pg, n, other=None, noise=0):
    for i in range(n):
        wait(pg, f"__TS.G.ci === {i} && __TS.G.phase === 'fly'")
        pg.evaluate(f"__TS.aiPlay({noise}, {json.dumps(other)})")
        for _ in range(500):
            if pg.evaluate(f"__TS.G.ci !== {i} || __TS.G.phase !== 'fly'"): break
            pg.evaluate("__TS.simFast(0.5)")
def save_item(pg, k, name):
    wait(pg, f"!!__TS.SH.items['{k}']", 30)
    info = pg.evaluate(f"(() => {{ const it = __TS.SH.items['{k}']; return {{ url: it.url, name: it.name, w: it.w, h: it.h, size: it.blob.size, type: it.blob.type }}; }})()")
    path = OUT / name; path.write_bytes(base64.b64decode(info['url'].split(',', 1)[1]))
    print(f"  {k}: {info['name']} {info['w']}x{info['h']} {info['type']} {info['size']/1024:.0f} KB -> {name}")
    return path
def qr_check(path, expect):
    img = cv2.imread(str(path)); det = cv2.QRCodeDetector(); res = []
    for sc in (1.0, 0.5, 0.33):
        im = cv2.resize(img, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA) if sc != 1 else img
        data, _, _ = det.detectAndDecode(im); res.append((sc, data == expect))
    print('  QR', ' '.join(f"{s:.2f}:{'ok' if ok else 'FAIL'}" for s, ok in res))
    return all(ok for _, ok in res[:2])
def main():
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for dev in (['phone', 'desktop'] if not QUICK else ['phone']):
            mobile = dev == 'phone'
            ctx = b.new_context(viewport={'width': 390, 'height': 844} if mobile else {'width': 1280, 'height': 800}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, accept_downloads=True)
            ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
            ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
            pg = ctx.new_page()
            pg.on('pageerror', lambda e: errs.append(f'{dev} PAGEERROR {e}')); pg.on('console', lambda m: errs.append(f'{dev} {m.text}') if m.type == 'error' and 'ERR_FAILED' not in m.text else None)
            pg.goto(URL); wait(pg, "window.__TS && __TS.G.state === 'title'")
            print(f'== {dev}: lesson 永 forced to 甲上 92')
            pg.evaluate("__TS.forceScore = 92; __TS.setTheme('day'); __TS.startFly(__TS.lessonCtx(5, 0), 'guide')")
            fly_all(pg, 1); wait(pg, "__TS.G.state === 'result'"); time.sleep(0.6)
            pg.click('#rShare'); wait(pg, "!!__TS.SH.items.sheet && !!__TS.SH.items.sky", 30); time.sleep(0.3)
            pg.screenshot(path=str(OUT / f'{dev}_sheet_share.png'))
            model = pg.evaluate("__TS.SH.m"); print('  text:', model['text'].replace('\n', ' / ')); print('  url:', model['url'])
            sky = save_item(pg, 'sky', f'{dev}_lesson_sky.jpg'); save_item(pg, 'sheet', f'{dev}_lesson_sheet.png')
            qr_check(sky, model['qr'])
            pg.click('#sPick button[data-k="sky"]'); time.sleep(0.2); pg.screenshot(path=str(OUT / f'{dev}_sky_share.png'))
            if not mobile:
                with pg.expect_download() as dl: pg.click('#sSave')
                d = dl.value; print('  download:', d.suggested_filename, pathlib.Path(d.path()).stat().st_size // 1024, 'KB')
                pg.click('#sShare'); time.sleep(0.3); print('  clipboard:', pg.evaluate("navigator.clipboard.readText()").replace('\n', ' / ')[:90])
            hrefs = pg.evaluate("['qLine','qTh','qFb','qX'].map(id => document.getElementById(id).href)"); print('  links:', [h[:60] for h in hrefs])
            pg.click('#sClose'); time.sleep(0.2)
            if QUICK: break
            print(f'== {dev}: reveal + share 天書 tier')
            pg.evaluate("__TS.forceScore = 21; __TS.startFly(__TS.lessonCtx(6, 1), 'mirror')")
            fly_all(pg, 1, None, 6); wait(pg, "__TS.G.state === 'result'"); time.sleep(0.4)
            pg.click('#rReveal'); wait(pg, "!!document.querySelector('#vShare')", 20); time.sleep(0.3)
            pg.click('#vShare'); wait(pg, "!!__TS.SH.items.sky", 30); time.sleep(0.3); pg.screenshot(path=str(OUT / f'{dev}_reveal_share.png'))
            save_item(pg, 'sky', f'{dev}_tianshu_sky.jpg'); pg.click('#sClose')
            print(f'== {dev}: letter 生日快樂 (dusk)')
            pg.evaluate("__TS.forceScore = null; __TS.setTheme('dusk'); __TS.startFly({ kind: 'letter', chars: [...'生日快樂'], title: '生日快樂', sub: '寫給你', theme: 'dusk' }, 'guide')")
            fly_all(pg, 4); wait(pg, "!!document.querySelector('#vShare')", 30); time.sleep(0.3)
            pg.click('#vShare'); wait(pg, "!!__TS.SH.items.sky", 30); time.sleep(0.3); pg.screenshot(path=str(OUT / f'{dev}_letter_share.png'))
            m = pg.evaluate("__TS.SH.m"); print('  url length', len(m['url'])); letter = save_item(pg, 'sky', f'{dev}_letter_sky.jpg')
            code = m['code']; pg.click('#sClose')
            print(f'== {dev}: free flight (night)')
            pg.evaluate("__TS.setTheme('night'); __TS.startFly({ kind: 'free', chars: [''], title: '自由飛行', sub: '自由飛行', theme: 'night' }, 'guide')")
            fly_all(pg, 1, '心'); wait(pg, "!!document.querySelector('#vShare')", 30); time.sleep(0.3)
            pg.click('#vShare'); wait(pg, "!!__TS.SH.items.sky", 30); save_item(pg, 'sky', f'{dev}_free_sky.jpg'); pg.click('#sClose')
            print(f'== {dev}: receiving the letter')
            pg.goto(URL + '#' + code); wait(pg, "__TS.G.state === 'gift'"); pg.click('#gGo')
            pg.evaluate("__TS.setSpeed && 0"); 
            for _ in range(400):
                if pg.evaluate("__TS.G.state === 'reveal'"): break
                pg.evaluate("__TS.G.fl && __TS.G.fl.active && __TS.simFast(0.5)"); time.sleep(0.02)
            wait(pg, "!!document.querySelector('#vShare')", 30); time.sleep(0.3)
            pg.click('#vShare'); wait(pg, "!!__TS.SH.items.sky", 30); save_item(pg, 'sky', f'{dev}_replay_sky.jpg')
            print('  replay link same code:', pg.evaluate("__TS.SH.m.code") == code); pg.click('#sClose')
            print(f'== {dev}: challenge link')
            pg.goto(URL.replace('index.html', 'index.html?c=%E6%B0%B8&s=88')); wait(pg, "__TS.G.state === 'brief'", 20); time.sleep(0.4)
            print('  brief:', pg.inner_text('#bTitle'), '|', pg.inner_text('#bBest').replace('\n', ' / '))
            pg.screenshot(path=str(OUT / f'{dev}_challenge_brief.png'))
            pg.goto(URL.replace('index.html', 'index.html?c=%E5%A4%A2&s=40')); wait(pg, "__TS.G.state === 'brief'", 20)
            print('  brief (not a lesson char):', pg.inner_text('#bTitle'), '|', pg.inner_text('#bBest').replace('\n', ' / '))
            ctx.close()
        b.close()
    print('errors:', errs[:8] if errs else 'none')
main()
