/**
 * Круглые аватары ботов: прозрачный фон, тёмный круг с ободком, стопка и значок.
 * Запуск: node scripts/brand-avatar-round.mjs
 */
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const outDir = resolve('docs/assets/brand');
await mkdir(outDir, { recursive: true });

const defs = `
<defs>
  <radialGradient id="disc" cx="50%" cy="40%" r="65%">
    <stop offset="0%" stop-color="#0B2A1E" />
    <stop offset="60%" stop-color="#08160F" />
    <stop offset="100%" stop-color="#050B08" />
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
  <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
    <feGaussianBlur stdDeviation="20" result="blur" />
    <feColorMatrix in="blur" type="matrix"
      values="0 0 0 0 0.12  0 0 0 0 0.85  0 0 0 0 0.58  0 0 0 0.5 0" />
  </filter>
  <clipPath id="discClip"><circle cx="256" cy="256" r="248" /></clipPath>
</defs>`;

function slab(cx, cy, w, h, depth) {
  const top = `M ${cx} ${cy - h / 2} L ${cx + w / 2} ${cy} L ${cx} ${cy + h / 2} L ${cx - w / 2} ${cy} Z`;
  const left = `M ${cx - w / 2} ${cy} L ${cx} ${cy + h / 2} L ${cx} ${cy + h / 2 + depth} L ${cx - w / 2} ${cy + depth} Z`;
  const right = `M ${cx + w / 2} ${cy} L ${cx} ${cy + h / 2} L ${cx} ${cy + h / 2 + depth} L ${cx + w / 2} ${cy + depth} Z`;
  return { top, left, right };
}

const layers = [
  { cy: 332, fillTop: 'url(#topDim)', fillLeft: '#083f2c', fillRight: '#062f21' },
  { cy: 284, fillTop: 'url(#topMid)', fillLeft: '#0a5a3d', fillRight: '#073f2b' },
  { cy: 236, fillTop: 'url(#topBright)', fillLeft: '#0f7a52', fillRight: '#0a5a3d' },
];

const stack = layers
  .map((layer) => {
    const s = slab(256, layer.cy, 232, 96, 30);
    return `<g stroke-linejoin="round" stroke-width="16">
      <path d="${s.left}" fill="${layer.fillLeft}" stroke="${layer.fillLeft}" />
      <path d="${s.right}" fill="${layer.fillRight}" stroke="${layer.fillRight}" />
      <path d="${s.top}" fill="${layer.fillTop}" stroke="${layer.fillTop}" />
    </g>`;
  })
  .join('\n');

function briefcaseGlyph() {
  return `<g>
    <path d="M 40 22 V 16 Q 40 8 48 8 H 56 Q 64 8 64 16 V 22"
      fill="none" stroke="#0B1F17" stroke-width="7" stroke-linecap="round" />
    <rect x="16" y="22" width="72" height="48" rx="10" fill="#0B1F17" />
    <rect x="46" y="30" width="12" height="8" rx="3" fill="#F4FBF7" />
  </g>`;
}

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

function inscription() {
  return `<g transform="translate(256 242) scale(1 0.58)">
    <text x="0" y="2" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif"
      font-weight="700" font-size="40" letter-spacing="1" fill="#8AF7CE" opacity="0.5">Стопки</text>
    <text x="0" y="0" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif"
      font-weight="700" font-size="40" letter-spacing="1" fill="#0A3B2A">Стопки</text>
  </g>`;
}

function avatar({ badge, glyph, text = false }) {
  return `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
    ${defs}
    <g clip-path="url(#discClip)">
      <circle cx="256" cy="256" r="248" fill="url(#disc)" />
      <ellipse cx="256" cy="290" rx="150" ry="80" fill="#10B981" opacity="0.28" filter="url(#glow)" />
      <g transform="translate(256 286) scale(0.98) translate(-256 -282)">${stack}</g>
      ${text ? inscription() : ''}
      ${
        badge
          ? `<circle cx="370" cy="374" r="66" fill="#F4FBF7" />
             <g transform="translate(${glyph.tx} ${glyph.ty})">${glyph.markup}</g>`
          : ''
      }
    </g>
    <circle cx="256" cy="256" r="248" fill="none" stroke="#123B2B" stroke-width="4" />
  </svg>`;
}

async function render(svg, file) {
  const html = `<!doctype html><html><head><meta charset="utf-8" /><style>
    html, body { margin: 0; width: 512px; height: 512px; background: transparent; }
    svg { display: block; }
  </style></head><body>${svg}</body></html>`;

  const htmlPath = resolve(outDir, `${file}.html`);
  await writeFile(htmlPath, html, 'utf8');

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 2 });
  await page.goto(`file://${htmlPath.replace(/\\/g, '/')}`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: resolve(outDir, `${file}.png`), omitBackground: true });
  await browser.close();
  console.log(resolve(outDir, `${file}.png`));
}

await render(avatar({ badge: false }), 'bot-round-candidates');
await render(
  avatar({ badge: true, glyph: { markup: briefcaseGlyph(), tx: 318, ty: 335 } }),
  'bot-round-vacancies',
);
await render(
  avatar({ badge: true, glyph: { markup: chatGlyph(), tx: 324, ty: 331 } }),
  'bot-round-support',
);
await render(
  avatar({ badge: true, glyph: { markup: documentGlyph(), tx: 322, ty: 328 } }),
  'bot-round-resume',
);

await render(avatar({ badge: false, text: true }), 'bot-round-candidates-embossed');
await render(
  avatar({ badge: true, glyph: { markup: briefcaseGlyph(), tx: 318, ty: 335 }, text: true }),
  'bot-round-vacancies-embossed',
);
await render(
  avatar({ badge: true, glyph: { markup: chatGlyph(), tx: 324, ty: 331 }, text: true }),
  'bot-round-support-embossed',
);
await render(
  avatar({ badge: true, glyph: { markup: documentGlyph(), tx: 322, ty: 328 }, text: true }),
  'bot-round-resume-embossed',
);



