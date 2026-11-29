/**
 * Draws the link previews (OpenGraph images, 1200 x 630) of the homepage, the vote page and the big
 * screen in the Podium style, from HTML, over the PNGs in src/app. Run it with `pnpm og:images`
 * after changing their words or the colours.
 */
import { chromium } from "@playwright/test";

const root = process.cwd();
const CARDS: [file: string, title: string, line: string][] = [
  [
    "src/app/opengraph-image.png",
    "Hand out the awards your group argues about anyway.",
    "Make the categories, everyone votes on their phone, and the winners rise on the big screen.",
  ],
  [
    "src/app/vote/[code]/opengraph-image.png",
    "Your vote is wanted.",
    "Pick your winner from your phone. No app, no account.",
  ],
  [
    "src/app/present/[code]/opengraph-image.png",
    "The big screen.",
    "Put it on the TV: the live count and the reveal play here.",
  ],
];
const html = (
  title: string,
  line: string,
) => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&display=block" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;background:#16153a;color:#fff;font-family:Fredoka,sans-serif;position:relative}
.brand{position:absolute;left:72px;top:56px;font-size:34px;font-weight:700}
.copy{position:absolute;left:72px;top:150px;width:600px}
h1{font-size:${title.length > 30 ? 66 : 84}px;line-height:1.02;font-weight:700;letter-spacing:-0.02em}
p{margin-top:26px;font-size:30px;line-height:1.25;color:#bab8e6}
.podium{position:absolute;right:64px;bottom:0;display:flex;align-items:flex-end;gap:14px}
.col{width:118px;border-radius:22px 22px 0 0;position:relative}
.crown{position:absolute;left:50%;top:-74px;transform:translateX(-50%)}
.mark{position:absolute}
</style></head><body>
<div class="brand">AwardBro</div>
<div class="copy"><h1>${title}</h1><p>${line}</p></div>
<svg class="mark" style="right:420px;top:110px" width="26" height="26" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#ff7a5c"/></svg>
<svg class="mark" style="right:120px;top:90px" width="30" height="28" viewBox="0 0 26 24"><path d="M13 1 25 23H1Z" fill="#7c8cff"/></svg>
<svg class="mark" style="right:300px;top:170px" width="56" height="23" viewBox="0 0 44 18"><path d="M3 9q6-8 12 0t12 0t12 0" fill="none" stroke="#2ec4a6" stroke-width="5" stroke-linecap="round"/></svg>
<div class="podium">
  <div class="col" style="height:210px;background:#2ec4a6"></div>
  <div class="col" style="height:290px;background:#ff8fc6"></div>
  <div class="col" style="height:380px;background:#ffc93c"><svg class="crown" width="84" height="58" viewBox="0 0 64 44"><path d="M6 38 L2 10 L18 22 L32 4 L46 22 L62 10 L58 38 Z" fill="#ffc93c"/></svg></div>
</div>
</body></html>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const [file, title, line] of CARDS) {
  await p.setContent(html(title, line), { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `${root}/${file}` });
}
await b.close();
