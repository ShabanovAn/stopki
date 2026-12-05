/**
 * Рисует аватар бота «Стопки» (концепт A — стопка плит) и сохраняет PNG 1024×1024.
 * Запуск: node scripts/brand-avatar.mjs
 */
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const outDir = resolve('docs/assets/brand');
await mkdir(outDir, { recursive: true });

function slab(cx, cy, w, h, depth) {
  const top = `M ${cx} ${cy - h / 2} L ${cx + w / 2} ${cy} L ${cx} ${cy + h / 2} L ${cx - w / 2} ${cy} Z`;
  const left = `M ${cx - w / 2} ${cy} L ${cx} ${cy + h / 2} L ${cx} ${cy + h / 2 + depth} L ${cx - w / 2} ${cy + depth} Z`;
  const right = `M ${cx + w / 2} ${cy} L ${cx} ${cy + h / 2} L ${cx} ${cy + h / 2 + depth} L ${cx + w / 2} ${cy + depth} Z`;
  return { top, left, right };
}

const W = 512;
const layers = [
  { cy: 340, fillTop: 'url(#topDim)', fillLeft: '#083f2c', fillRight: '#062f21' },
  { cy: 285, fillTop: 'url(#topMid)', fillLeft: '#0a5a3d', fillRight: '#073f2b' },
  { cy: 230, fillTop: 'url(#topBright)', fillLeft: '#0f7a52', fillRight: '#0a5a3d' },
];

const slabs = layers
  .map((layer) => {
    const s = slab(256, layer.cy, 250, 104, 34);
    return `
      <g stroke-linejoin="round" stroke-width="18">
        <path d="${s.left}" fill="${layer.fillLeft}" stroke="${layer.fillLeft}" />
        <path d="${s.right}" fill="${layer.fillRight}" stroke="${layer.fillRight}" />
        <path d="${s.top}" fill="${layer.fillTop}" stroke="${layer.fillTop}" />
      </g>`;
  })
  .join('\n');

const html = `<!doctype html>
<html><head><meta charset="utf-8" /><style>
  html, body { margin: 0; width: 512px; height: 512px; background: #050907; }
  svg { display: block; }
</style></head>
<body>
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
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
    <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="26" result="blur" />
      <feColorMatrix in="blur" type="matrix"
        values="0 0 0 0 0.12  0 0 0 0 0.85  0 0 0 0 0.58  0 0 0 0.55 0" />
    </filter>
  </defs>
  <rect width="512" height="512" fill="url(#bg)" />
  <ellipse cx="256" cy="300" rx="150" ry="86" fill="#10B981" opacity="0.35" filter="url(#glow)" />
  ${slabs}
</svg>
</body></html>`;

const htmlPath = resolve(outDir, 'avatar.html');
await writeFile(htmlPath, html, 'utf8');

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 2 });
await page.goto(`file://${htmlPath.replace(/\\/g, '/')}`);
await page.waitForTimeout(300);
await page.screenshot({ path: resolve(outDir, 'stopki-avatar.png') });
await browser.close();

console.log(resolve(outDir, 'stopki-avatar.png'));
