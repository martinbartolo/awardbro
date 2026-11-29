/**
 * Draws the site's icons from the show's shapes (a coral circle, a periwinkle triangle and a mint
 * squiggle on Night Stage): the browser tab's (src/app/icon.svg and favicon.ico), the Apple home
 * screen's (src/app/apple-icon.png) and the web manifest's (public/icons). Run it with
 * `pnpm icons` after changing the shapes or the colours.
 *
 * Tabs show the icon at 16px, where the squiggle would be a hairline, so the tab icon draws the
 * shapes a little larger and the squiggle thicker. Home screens get the drawing as designed.
 */
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";

const root = process.cwd();
const NIGHT = "#16153a";
const CORAL = "#ff7a5c";
const PERIWINKLE = "#7c8cff";
const MINT = "#2ec4a6";

/** The shapes on a 32 x 32 grid, as designed, and tuned for 16px */
const SHAPES = {
  large: `<circle cx="10" cy="11.5" r="5" fill="${CORAL}"/>
<path d="M22 6.5 27 16H17Z" fill="${PERIWINKLE}" stroke="${PERIWINKLE}" stroke-width="1.6" stroke-linejoin="round"/>
<path transform="translate(5.5 18.5) scale(.5)" d="M3 9q6-8 12 0t12 0t12 0" fill="none" stroke="${MINT}" stroke-width="5" stroke-linecap="round"/>`,
  small: `<circle cx="9.8" cy="10.8" r="5.6" fill="${CORAL}"/>
<path d="M22.2 5.4 28 16.2H16.4Z" fill="${PERIWINKLE}" stroke="${PERIWINKLE}" stroke-width="1.6" stroke-linejoin="round"/>
<path transform="translate(4.6 18.3) scale(.55)" d="M3 9q6-8 12 0t12 0t12 0" fill="none" stroke="${MINT}" stroke-width="7" stroke-linecap="round"/>`,
};

/**
 * A rounded tile for tabs and Android, a full square for Apple (which rounds it itself), or a
 * full square with the shapes inside the middle 80% for Android's masks (`maskable`).
 */
function svg(shapes: string, tile: "rounded" | "square" | "maskable") {
  const background = `<rect width="32" height="32"${tile === "rounded" ? ' rx="7"' : ""} fill="${NIGHT}"/>`;
  const drawing =
    tile === "maskable"
      ? `<g transform="translate(3.2 3.2) scale(.8)">${shapes}</g>`
      : shapes;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${background}${drawing}</svg>\n`;
}

const browser = await chromium.launch();
const page = await browser.newPage();

async function png(source: string, size: number) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${source}`,
  );
  return page.screenshot({ omitBackground: true });
}

/** An .ico holding PNGs, which every current browser and Windows read */
function ico(images: { size: number; data: Buffer }[]) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map(({ data }) => data)]);
}

const tab = svg(SHAPES.small, "rounded");
const home = svg(SHAPES.large, "rounded");
writeFileSync(`${root}/src/app/icon.svg`, tab);
// One page draws every image, so one at a time
const tabImages = [];
for (const [source, size] of [
  [tab, 16],
  [home, 32],
  [home, 48],
] as const) {
  tabImages.push({ size, data: await png(source, size) });
}
writeFileSync(`${root}/src/app/favicon.ico`, ico(tabImages));
writeFileSync(
  `${root}/src/app/apple-icon.png`,
  await png(svg(SHAPES.large, "square"), 180),
);
for (const size of [192, 512]) {
  writeFileSync(`${root}/public/icons/icon-${size}.png`, await png(home, size));
}
writeFileSync(
  `${root}/public/icons/maskable-512.png`,
  await png(svg(SHAPES.large, "maskable"), 512),
);

await browser.close();
