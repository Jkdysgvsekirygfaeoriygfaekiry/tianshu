"""Real-input QA: touch joystick + smoke, mouse, keyboard, plus every flow and a perf probe."""
import json, time, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri(); OUT = ROOT / 'test' / 'out'
res = {}
def page(b, w, h, mobile):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
    ctx.route('**/fonts.g*/**', lambda r: r.abort())
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE ' + str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.goto(URL); pg.wait_for_function('window.__TS && __TS.G.state==="title"', timeout=20000)
    return pg, errs
PTR = '''([type,id,x,y])=>{const e=new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true,cancelable:true,isPrimary:id===1});document.querySelector('#cv').dispatchEvent(e);}'''
with sync_playwright() as p:
    b = p.chromium.launch()
    # ---------- touch ----------
    pg, errs = page(b, 390, 844, True)
    pg.click('#mLearn'); pg.click('.tile[data-c="0"][data-i="0"]'); pg.click('#bGo'); time.sleep(0.5)
    h0 = pg.evaluate('__TS.G.fl.H')
    pg.evaluate(PTR, ['pointerdown', 1, 80, 760]); pg.evaluate(PTR, ['pointermove', 1, 80, 700])  # drag up → head north
    time.sleep(0.8)
    h1 = pg.evaluate('__TS.G.fl.H')
    pg.evaluate(PTR, ['pointerdown', 2, 320, 760]); time.sleep(1.0)
    n1 = pg.evaluate('__TS.G.fl.puffs.length')
    smk_vis = pg.evaluate('document.querySelector("#smk").classList.contains("on")')
    pg.screenshot(path=str(OUT / 'qa_touch.png'))
    pg.evaluate(PTR, ['pointerup', 2, 320, 760]); time.sleep(0.4)
    n2 = pg.evaluate('__TS.G.fl.puffs.length'); time.sleep(0.5); n3 = pg.evaluate('__TS.G.fl.puffs.length')
    pg.evaluate(PTR, ['pointerup', 1, 80, 700])
    res['touch'] = {'heading_before': h0, 'heading_after(expect ~192=north)': h1, 'puffs_while_smoking': n1, 'smoke_button_lit': smk_vis, 'puffs_stop_after_release': n2 == n3}
    pg.click('#hDone'); time.sleep(0.3)
    res['too_few_toast'] = pg.evaluate('document.querySelector("#toast").textContent')
    pg.click('#hBack'); time.sleep(0.3); res['back_to'] = pg.evaluate('__TS.G.state')
    # memory mode guide fades
    pg.click('.tile[data-c="1"][data-i="0"]'); pg.click('#bSeg button[data-m="memory"]'); pg.click('#bGo'); time.sleep(4.2)
    pg.screenshot(path=str(OUT / 'qa_memory.png')); res['memory_mode'] = pg.evaluate('__TS.G.ctx.mode')
    # demo
    pg.click('#hBack'); pg.click('.tile[data-c="0"][data-i="2"]'); pg.click('#bSeg button[data-m="guide"]'); pg.click('#bDemo'); time.sleep(2)
    res['demo_state'] = pg.evaluate('__TS.G.state')
    for _ in range(100):
        pg.evaluate('__TS.simFast(2)'); time.sleep(0.05)
        if pg.evaluate('__TS.G.state==="brief"'): break
    time.sleep(1.2); res['demo_returns_to'] = pg.evaluate('__TS.G.state')
    # daily
    pg.click('#bCancel'); pg.evaluate('__TS.goTitle()'); time.sleep(0.3); pg.click('#mDaily'); time.sleep(0.3)
    res['daily_title'] = pg.evaluate('document.querySelector("#bTitle").textContent'); pg.click('#bGo'); time.sleep(0.4)
    pg.evaluate('__TS.aiPlay(10)')
    for _ in range(200):
        pg.evaluate('__TS.simFast(2)'); time.sleep(0.03)
        if pg.evaluate('__TS.G.results[0]!=null'): break
    pg.wait_for_function('__TS.G.state==="result"', timeout=8000); time.sleep(0.6)
    pg.click('#rShare'); time.sleep(0.4); res['daily_share_text'] = pg.evaluate('document.querySelector("#shareTxt").value')
    pg.click('#sClose')
    # free flight
    pg.evaluate('__TS.goTitle()'); time.sleep(0.3); pg.click('#mFree'); time.sleep(0.4)
    pg.evaluate(PTR, ['pointerdown', 2, 320, 760]); pg.evaluate(PTR, ['pointerdown', 1, 80, 760]); pg.evaluate(PTR, ['pointermove', 1, 130, 720])
    time.sleep(3); pg.evaluate(PTR, ['pointerup', 1, 130, 720]); pg.evaluate(PTR, ['pointerup', 2, 320, 760])
    pg.click('#hDone'); pg.wait_for_function('__TS.G.state==="reveal"', timeout=8000); time.sleep(4.5)
    pg.screenshot(path=str(OUT / 'qa_free_reveal.png'))
    pg.click('#vShare'); time.sleep(0.4); res['free_code_len'] = len(pg.evaluate('__TS.G.lastHash'))
    res['perf_ms_mobile'] = round(pg.evaluate('__TS.PERF.ms'), 2)
    res['errors_touch'] = errs[:5]
    # ---------- mouse + keyboard ----------
    pg2, errs2 = page(b, 1280, 800, False)
    pg2.click('#mLearn'); pg2.click('.tile[data-c="0"][data-i="0"]'); pg2.click('#bGo'); time.sleep(0.4)
    fx, fy = pg2.evaluate('(()=>{const f=__TS.G.fl,V=__TS.VIEW;return [V.sx0+(f.x-V.cx)*V.k, V.sy0+(f.y-V.cy)*V.k]})()')
    pg2.mouse.move(fx, fy + 300); pg2.mouse.down(); time.sleep(1.0)
    m = pg2.evaluate('[__TS.G.fl.H, __TS.G.fl.puffs.length, __TS.IN.kind]'); pg2.mouse.up()
    res['mouse'] = {'heading(expect ~64=south)': m[0], 'puffs': m[1], 'input_kind': m[2]}
    pg2.mouse.move(5, 5)
    pg2.evaluate('__TS.IN.mouseIn=false')
    pg2.keyboard.down('ArrowUp'); pg2.keyboard.down('Space'); time.sleep(1.0)
    k = pg2.evaluate('[__TS.G.fl.H, __TS.G.fl.puffs.length]'); pg2.keyboard.up('Space'); pg2.keyboard.up('ArrowUp')
    res['keyboard'] = {'heading(expect ~192=north)': k[0], 'puffs': k[1]}
    pg2.keyboard.press('Enter'); time.sleep(1.2); res['enter_finishes'] = pg2.evaluate('__TS.G.state')
    res['perf_ms_desktop'] = round(pg2.evaluate('__TS.PERF.ms'), 2)
    res['errors_desktop'] = errs2[:5]
    b.close()
print(json.dumps(res, ensure_ascii=False, indent=1))
