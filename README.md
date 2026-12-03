# 天書：在天空寫字

開飛機，在天空噴煙寫中文字。書法老師用紅筆批改、8 級評價；還能寫一句話送給朋友，讓他抬頭看你一筆一筆飛出來。

**玩：** https://tianshu-sky.vercel.app/

## 結構
- `src/` 原始碼（`head.html` 是頁面骨架，`*.js` 依檔名順序合併）
- `build.py` 產生 `dist/site/`（正式網站，Vercel 部署這個資料夾）與 `dist/index.html`（單檔預覽版）
- `assets/` 連結預覽圖與 App 圖示（由 `test/promo.py` 用遊戲本身的畫面產生）
- `test/` Playwright 測試：分享、重播一致性、操作、評分校正

## 改版
```
python3 build.py      # 重新產生 dist/
git add -A && git commit -m "…" && git push   # Vercel 自動部署
```
