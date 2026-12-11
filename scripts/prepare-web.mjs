// Turns `expo export --platform web` output into an installable web app for static hosting
// (GitHub Pages). Adds the manifest, iOS home-screen tags and icons, and a 404.html SPA
// fallback so deep links and refreshes load the app.
// Usage: EXPO_BASE_URL=/DO-DOP-DOA node scripts/prepare-web.mjs [distDir]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.resolve(process.argv[2] ?? path.join(root, 'dist'));
const brand = JSON.parse(fs.readFileSync(path.join(root, 'brand.json'), 'utf8'));
const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '');
const url = (p) => `${base}/${p}`;

const indexPath = path.join(dist, 'index.html');
if (!fs.existsSync(indexPath)) throw new Error(`No index.html in ${dist}; run expo export first`);

const iconsDir = path.join(root, 'assets', 'branding', 'web');
for (const f of ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) {
  fs.copyFileSync(path.join(iconsDir, f), path.join(dist, f));
}

const manifest = {
  name: brand.displayName,
  short_name: 'First In',
  id: url(''),
  start_url: url(''),
  scope: url(''),
  display: 'standalone',
  orientation: 'portrait',
  background_color: brand.colors.charcoal,
  theme_color: brand.colors.charcoal,
  icons: [
    { src: url('icon-192.png'), sizes: '192x192', type: 'image/png' },
    { src: url('icon-512.png'), sizes: '512x512', type: 'image/png' },
    { src: url('icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
fs.writeFileSync(path.join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2));

const head = [
  `<link rel="manifest" href="${url('manifest.json')}" />`,
  `<link rel="apple-touch-icon" href="${url('apple-touch-icon.png')}" />`,
  `<meta name="theme-color" content="${brand.colors.charcoal}" />`,
  '<meta name="mobile-web-app-capable" content="yes" />',
  '<meta name="apple-mobile-web-app-capable" content="yes" />',
  `<meta name="apple-mobile-web-app-title" content="First In" />`,
  '<meta name="apple-mobile-web-app-status-bar-style" content="black" />',
].join('\n    ');

let html = fs.readFileSync(indexPath, 'utf8');
if (!html.includes('rel="manifest"')) html = html.replace('</head>', `    ${head}\n  </head>`);
fs.writeFileSync(indexPath, html);
fs.writeFileSync(path.join(dist, '404.html'), html);
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log(`Prepared web build in ${dist} (base "${base || '/'}")`);
