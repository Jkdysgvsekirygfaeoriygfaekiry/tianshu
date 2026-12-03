#!/usr/bin/env python3
"""Inline src/*.js into src/head.html.
dist/index.html      – the self-contained page (artifact preview)
dist/site/           – the public site: same page plus link-preview / app-icon tags, assets, manifest
"""
import json, pathlib, shutil
root = pathlib.Path(__file__).parent
src = root / 'src'
SITE = 'https://tianshu-sky.vercel.app/'
DESC = '開飛機，在天空噴煙寫中文字。書法老師用紅筆批改、8 級評價；還能寫一句話送給朋友，讓他抬頭看你一筆一筆飛出來。'
js = '\n'.join(p.read_text(encoding='utf-8') for p in sorted(src.glob('*.js')))
head = (src / 'head.html').read_text(encoding='utf-8')
bundle = "(()=>{'use strict';\n" + js + "\n})();"
page = head.replace('/*__JS__*/', bundle)
meta = f'''<meta name="description" content="{DESC}">
<meta name="theme-color" content="#2a77c8">
<link rel="canonical" href="{SITE}">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.json">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="天書">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta property="og:type" content="website">
<meta property="og:site_name" content="天書">
<meta property="og:locale" content="zh_TW">
<meta property="og:title" content="天書：在天空寫字">
<meta property="og:description" content="{DESC}">
<meta property="og:url" content="{SITE}">
<meta property="og:image" content="{SITE}og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="天空中用飛機噴煙寫出的「天書」兩個字，地上的路人在歡呼">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="天書：在天空寫字">
<meta name="twitter:description" content="{DESC}">
<meta name="twitter:image" content="{SITE}og.jpg">'''
dist = root / 'dist'; dist.mkdir(exist_ok=True)
(dist / 'index.html').write_text(page.replace('<!--__META__-->\n', ''), encoding='utf-8')
(dist / 'bundle.js').write_text(bundle, encoding='utf-8')
site = dist / 'site'
shutil.rmtree(site, ignore_errors=True); site.mkdir()
(site / 'index.html').write_text(page.replace('<!--__META__-->', meta), encoding='utf-8')
manifest = {
    'name': '天書：在天空寫字', 'short_name': '天書', 'description': DESC, 'lang': 'zh-Hant', 'start_url': '/', 'scope': '/',
    'display': 'standalone', 'orientation': 'any', 'background_color': '#0b1230', 'theme_color': '#2a77c8',
    'icons': [{'src': '/icon-192.png', 'sizes': '192x192', 'type': 'image/png', 'purpose': 'any'},
              {'src': '/icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any'},
              {'src': '/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]}
(site / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding='utf-8')
(site / 'robots.txt').write_text(f'User-agent: *\nAllow: /\n', encoding='utf-8')
assets = root / 'assets'
if assets.exists():
    for f in [*assets.glob('*.png'), *assets.glob('*.jpg')]: shutil.copy(f, site / f.name)
print(f"built dist/index.html {len(page.encode('utf-8'))/1024:.1f} KB · site/ {sorted(p.name for p in site.iterdir())}")
