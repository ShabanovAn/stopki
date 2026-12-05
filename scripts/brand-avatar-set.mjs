/**
 * Аватары для сети ботов «Стопки»: портфель (вакансии) и стопка со значком портфеля.
 * Запуск: node scripts/brand-avatar-set.mjs
 */
import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const outDir = resolve('docs/assets/brand');
await mkdir(outDir, { recursive: true });

const defs = `
<defs>
  <radialGradient id="bg" cx="50%" cy="42%" r="68%">
    <stop offset="0%" stop-color="#0a2a1e" />
    <stop offset="55%" stop-color="#071510" />
    <stop offset="100%" stop-color="#050907" />
  </radialGradient>
  <linearGradient id="topBright" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#5CF2B4" />
    <stop offset="55%" stop-color="#2ED596" />
    <stop offset="100%" stop-color="#17B979" />
  </linearGradient>
  <linearGradient id="topMid" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#43DDA0" />
    <stop offset="100%" stop-color="#14A76C" />
  </linearGradient>
  <linearGradient id="topDim" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#2CBE87" />
    <stop offset="100%" stop-color="#0E8659" />
  </linearGradient>
  <linearGradient id="front" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#2ED596" />
    <stop offset="100%" stop-color="#0F7A52" />
  </linearGradient>
  <linearGradient id="handle" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0%" stop-color="#5CF2B4" />
    <stop offset="100%" stop-color="#17B979" />
  </linearGradient>
  <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
    <feGaussianBlur stdDeviation="26" result="blur" />
    <feColorMatrix in="blur" type="matrix"
      values="0 0 0 0 0.12  0 0 0 0 0.85  0 0 0 0 0.58  0 0 0 0.55 0" />
  </filter>
</defs>`;

function slab(cx, cy, w, h, depth) {
  const top = `M ${cx} ${cy - h / 2} L ${cx + w / 2} ${cy} L ${cx} ${cy + h / 2} L ${cx - w / 2} ${cy} Z`;
  const left = `M ${cx - w / 2} ${cy} L ${cx} ${cy + h / 2} L ${cx} ${cy + h / 2 + depth} L ${cx - w / 2} ${cy + depth} Z`;
  const right = `M ${cx + w / 2} ${cy} L ${cx} ${cy + h / 2} L ${cx} ${cy + h / 2 + depth} L ${cx + w / 2} ${cy + depth} Z`;
  return { top, left, right };
}

function stackSvg() {
  const layers = [
    { cy: 340, fillTop: 'url(#topDim)', fillLeft: '#083f2c', fillRight: '#062f21' },
    { cy: 285, fillTop: 'url(#topMid)', fillLeft: '#0a5a3d', fillRight: '#073f2b' },
    { cy: 230, fillTop: 'url(#topBright)', fillLeft: '#0f7a52', fillRight: '#0a5a3d' },
  ];
  return layers
    .map((layer) => {
      const s = slab(256, layer.cy, 250, 104, 34);
      return `<g stroke-linejoin="round" stroke-width="18">
        <path d="${s.left}" fill="${layer.fillLeft}" stroke="${layer.fillLeft}" />
        <path d="${s.right}" fill="${layer.fillRight}" stroke="${layer.fillRight}" />
        <path d="${s.top}" fill="${layer.fillTop}" stroke="${layer.fillTop}" />
      </g>`;
    })
    .join('\n');
}

function briefcase(scale = 1, tx = 0, ty = 0) {
  return `<g transform="translate(${tx} ${ty}) scale(${scale})">
    <path d="M 224 210 V 176 Q 224 146 254 146 H 266 Q 296 146 296 176 V 210"
      fill="none" stroke="url(#handle)" stroke-width="26" stroke-linecap="round" />
    <path d="M 150 250 L 190 210 L 412 210 L 372 250 Z"
      fill="url(#topBright)" stroke="url(#topBright)" stroke-width="16" stroke-linejoin="round" />
    <path d="M 372 250 L 412 210 L 412 340 L 372 380 Z"
      fill="#0A5A3D" stroke="#0A5A3D" stroke-width="16" stroke-linejoin="round" />
    <rect x="150" y="250" width="222" height="130" rx="22" fill="url(#front)" />
    <path d="M 150 268 H 372" stroke="#0B4A34" stroke-width="4" opacity="0.45" />
    <rect x="250" y="262" width="64" height="26" rx="9" fill="#0A3B2A" stroke="#6CF2B8" stroke-width="3" />
    <rect x="274" y="270" width="16" height="10" rx="4" fill="#6CF2B8" opacity="0.85" />
  </g>`;
}

function briefcaseGlyph() {
  return `<g>
    <path d="M 40 22 V 16 Q 40 8 48 8 H 56 Q 64 8 64 16 V 22"
      fill="none" stroke="#0B1F17" stroke-width="7" stroke-linecap="round" />
    <rect x="16" y="22" width="72" height="48" rx="10" fill="#0B1F17" />
    <rect x="46" y="30" width="12" height="8" rx="3" fill="#F4FBF7" />
  </g>`;
}

async function render(body, file) {
  const html = `<!doctype html><html><head><meta charset="utf-8" /><style>
    html, body { margin: 0; width: 512px; height: 512px; background: #050907; }
    svg { display: block; }
  </style></head><body>
  <svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
    ${defs}
    <rect width="512" height="512" fill="url(#bg)" />
    ${body}
  </svg></body></html>`;

  const htmlPath = resolve(outDir, `${file}.html`);
  await writeFile(htmlPath, html, 'utf8');

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 2 });
  await page.goto(`file://${htmlPath.replace(/\\/g, '/')}`);
  await page.waitForTimeout(250);
  await page.screenshot({ path: resolve(outDir, `${file}.png`) });
  await browser.close();
  console.log(resolve(outDir, `${file}.png`));
}

// 1. Отдельный портфель для бота вакансий
await render(
  `<ellipse cx="256" cy="300" rx="150" ry="86" fill="#10B981" opacity="0.35" filter="url(#glow)" />
   ${briefcase(1, 0, 12)}`,
  'stopki-briefcase',
);

// 2. Стопка со значком портфеля в углу — в стиле A1 (белый кружок, тёмная иконка)
await render(
  `<ellipse cx="256" cy="300" rx="140" ry="80" fill="#10B981" opacity="0.32" filter="url(#glow)" />
   ${stackSvg()}
   <circle cx="392" cy="392" r="66" fill="#F4FBF7" />
   <g transform="translate(340 353)">${briefcaseGlyph()}</g>`,
  'stopki-stack-briefcase',
);

// базовый аватар перерисовываем тем же рендером для единообразия
await render(
  `<ellipse cx="256" cy="300" rx="150" ry="86" fill="#10B981" opacity="0.35" filter="url(#glow)" />
   ${stackSvg()}`,
  'stopki-avatar',
);

function chatGlyph() {
  return `<g>
    <path d="M 12 22 Q 12 10 24 10 H 68 Q 80 10 80 22 V 50 Q 80 62 68 62 H 40 L 24 76 V 62 H 24 Q 12 62 12 50 Z"
      fill="#0B1F17" />
    <circle cx="30" cy="36" r="5" fill="#F4FBF7" />
    <circle cx="46" cy="36" r="5" fill="#F4FBF7" />
    <circle cx="62" cy="36" r="5" fill="#F4FBF7" />
  </g>`;
}

function documentGlyph() {
  return `<g>
    <path d="M 18 10 H 58 L 78 30 V 82 H 18 Z" fill="#0B1F17" />
    <path d="M 58 10 V 30 H 78" fill="#F4FBF7" />
    <rect x="30" y="42" width="34" height="6" rx="3" fill="#F4FBF7" />
    <rect x="30" y="56" width="24" height="6" rx="3" fill="#F4FBF7" />
  </g>`;
}

await render(
  `<ellipse cx="256" cy="300" rx="140" ry="80" fill="#10B981" opacity="0.32" filter="url(#glow)" />
   ${stackSvg()}
   <circle cx="392" cy="392" r="66" fill="#F4FBF7" />
   <g transform="translate(346 349)">${chatGlyph()}</g>`,
  'stopki-stack-chat',
);

await render(
  `<ellipse cx="256" cy="300" rx="140" ry="80" fill="#10B981" opacity="0.32" filter="url(#glow)" />
   ${stackSvg()}
   <circle cx="392" cy="392" r="66" fill="#F4FBF7" />
   <g transform="translate(344 346)">${documentGlyph()}</g>`,
  'stopki-stack-document',
);

