import sys; sys.argv = ['share.py']
import pathlib
exec(open(str(pathlib.Path(__file__).resolve().parent / 'share.py')).read().split('def main():')[0])
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); wait(pg, "window.__TS && __TS.G.state === 'title'")
    for name, ci, ii, mode, noise in [('long', 6, 1, 'mirror', 6), ('yong', 5, 0, 'guide', 0), ('yu', 6, 2, 'guide', 3)]:
        pg.evaluate(f"__TS.forceScore = 30; __TS.setTheme('day'); __TS.startFly(__TS.lessonCtx({ci}, {ii}), '{mode}')")
        fly_all(pg, 1, None, noise); wait(pg, "__TS.G.state === 'result'"); time.sleep(0.4)
        pg.click('#rShare'); save_item(pg, 'sky', f'fit_{name}.jpg'); pg.click('#sClose')
    print('errors', errs); b.close()
