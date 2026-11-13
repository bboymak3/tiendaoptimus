/**
 * rewrite-catalog-urls.mjs — Reescribe las imágenes de products.json + data.js
 * de rutas locales (/img/seo/...) a URLs absolutas del bucket R2 (r2-base.json).
 * Uso: node tools/rewrite-catalog-urls.mjs   (requiere tools/r2-base.json)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOP = path.resolve(__dirname, '..');
const SITE = path.join(SHOP, 'site');

const cfgPath = path.join(__dirname, 'r2-base.json');
if (!fs.existsSync(cfgPath)) { console.error('Falta tools/r2-base.json (lo genera upload-r2.mjs)'); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const base = (cfg.r2Base || cfg.base || '').replace(/\/?$/, '/');
if (!base.startsWith('https://')) { console.error('r2-base.json sin base https válida:', cfg); process.exit(1); }

const catPath = path.join(SITE, 'products.json');
const cat = JSON.parse(fs.readFileSync(catPath, 'utf8'));
let n = 0;
for (const p of cat.products || []) {
  p.images = (p.images || []).map(src => {
    if (/^https?:\/\//.test(src)) return src;
    const key = src.split('/').pop();
    n++;
    return base + key;
  });
}
fs.writeFileSync(catPath, JSON.stringify(cat), 'utf8');
fs.writeFileSync(path.join(SITE, 'data.js'), 'window.__PRODUCTS__ = ' + JSON.stringify(cat) + ';\n', 'utf8');
console.log(`[ok] ${n} imágenes reescritas a ${base} en products.json + data.js`);
