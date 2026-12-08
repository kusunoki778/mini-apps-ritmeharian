// Render semua ikon PWA dan Android mipmap dari public/icons/icon.svg
// Jalankan: node scripts/generate-icons.mjs
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const svgSource = await readFile('public/icons/icon.svg', 'utf8');

// Foreground-only SVG (transparan) untuk mipmap-*/ic_launcher_foreground.png
const foregroundSvg = svgSource
  .replace(/<rect width="1024" height="1024" fill="url\(#nadi-bg\)" \/>/g, '')
  .replace(/<rect width="1024" height="1024" fill="url\(#nadi-glow\)" \/>/g, '')
  .replace(/<circle cx="512" cy="512" r="356"[^>]+\/>/g, '')
  .replace(/<circle cx="512" cy="512" r="276"[^>]+\/>/g, '');

// Round masked SVG untuk legacy ic_launcher_round.png
const roundSvg = svgSource.replace(
  '<defs>',
  `<defs><clipPath id="round-clip"><circle cx="512" cy="512" r="480" /></clipPath>`,
).replace(
  '<!-- Full-bleed background',
  '<g clip-path="url(#round-clip)"><!-- Full-bleed background',
).replace('</svg>', '</g></svg>');

// Rounded-square SVG untuk legacy ic_launcher.png
const legacySquareSvg = svgSource.replace(
  '<defs>',
  `<defs><clipPath id="squircle-clip"><rect x="44" y="44" width="936" height="936" rx="210" /></clipPath>`,
).replace(
  '<!-- Full-bleed background',
  '<g clip-path="url(#squircle-clip)"><!-- Full-bleed background',
).replace('</svg>', '</g></svg>');

const targets = [
  // PWA & Web icons
  { file: 'public/icons/icon-192.png', size: 192, svg: svgSource, transparent: false },
  { file: 'public/icons/icon-512.png', size: 512, svg: svgSource, transparent: false },
  { file: 'public/icons/maskable-512.png', size: 512, svg: svgSource, transparent: false },
  { file: 'public/icons/apple-touch-icon.png', size: 180, svg: svgSource, transparent: false },

  // Android mipmap densities (legacy launcher, round launcher, adaptive foreground)
  ...[
    { dir: 'mipmap-mdpi', launcher: 48, fg: 108 },
    { dir: 'mipmap-hdpi', launcher: 72, fg: 162 },
    { dir: 'mipmap-xhdpi', launcher: 96, fg: 216 },
    { dir: 'mipmap-xxhdpi', launcher: 144, fg: 324 },
    { dir: 'mipmap-xxxhdpi', launcher: 192, fg: 432 },
  ].flatMap(({ dir, launcher, fg }) => [
    {
      file: `android/app/src/main/res/${dir}/ic_launcher.png`,
      size: launcher,
      svg: legacySquareSvg,
      transparent: true,
    },
    {
      file: `android/app/src/main/res/${dir}/ic_launcher_round.png`,
      size: launcher,
      svg: roundSvg,
      transparent: true,
    },
    {
      file: `android/app/src/main/res/${dir}/ic_launcher_foreground.png`,
      size: fg,
      svg: foregroundSvg,
      transparent: true,
    },
  ]),
];

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

try {
  const page = await browser.newPage();

  for (const target of targets) {
    await mkdir(path.dirname(target.file), { recursive: true });
    await page.setViewportSize({ width: target.size, height: target.size });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;padding:0;background:transparent;overflow:hidden;width:${target.size}px;height:${target.size}px;display:flex;align-items:center;justify-content:center;">${target.svg.replace(
        'width="1024" height="1024"',
        `width="${target.size}" height="${target.size}"`,
      )}</body></html>`,
    );
    await page.screenshot({
      path: target.file,
      omitBackground: target.transparent,
    });
  }

  console.log(`Berhasil membuat ${targets.length} berkas ikon Nadi.`);
} finally {
  await browser.close();
}
