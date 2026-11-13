/**
 * brand-images.mjs — Genera imágenes SEO para Tienda Optimus.
 *
 * 1. Productos makeweb (id != cp-*): toma cada /img/<slug>/N.webp, le agrega
 *    una banda negra de marca al estilo ref-optimuscars (línea lima + banda
 *    negra con nombre del producto en blanco y "OPTIMUS CARS" en lima) y
 *    guarda en /img/seo/<kebab-nombre>-<n>.webp (máx 1000px ancho, WebP q80).
 * 2. Productos cp-*: copia las imágenes de /img/tienda/*.webp a /img/seo/
 *    manteniendo sus nombres (ya son kebab-case SEO).
 * 3. Reescribe products.json y data.js apuntando TODAS las images a /img/seo/.
 *
 * Idempotente: sobrescribe los archivos destino sin error.
 */
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // shop/
const SITE = path.join(ROOT, 'site');
const OUT_DIR = path.join(SITE, 'img', 'seo');
const SEO_PREFIX = '/img/seo/';

// Colores tomados de la referencia ref-optimuscars (banda de la foto del catálogo)
const COLOR_BAND = '#101010'; // fondo banda (ref: #0e0e0e)
const COLOR_LIME = '#C8E638'; // verde lima de marca (ref: ~#c8e838)
const COLOR_WHITE = '#FFFFFF';

fs.mkdirSync(OUT_DIR, { recursive: true });

/** kebab-case: minúsculas, sin acentos/ñ (NFD), solo [a-z0-9-] */
function kebab(str) {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ñ/gi, 'n')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Banda de marca como SVG. Estilo replicado de ref-optimuscars:
 * línea lima superior, banda negra, barra lima vertical a la izquierda
 * (hace las veces del logo), nombre del producto en blanco negrita arriba
 * y "OPTIMUS CARS" en lima abajo.
 */
function bandSvg(width, height, productName) {
  const lineH = Math.max(3, Math.round(height * 0.045));
  const padX = Math.round(width * 0.035);
  const barW = Math.round(width * 0.008);
  const textX = padX + barW + Math.round(width * 0.028);
  const available = width - textX - padX;

  // Nombre: encajar en una línea, reduciendo fuente; truncar con ellipsis si igual desborda
  let raw = (productName || '').toUpperCase().trim();
  let fs1 = Math.round(height * 0.40);
  const fsMin = Math.round(height * 0.22);
  const widthAt = (text, size) => text.length * 0.66 * size; // estimación Arial Bold mayúsculas
  while (fs1 > fsMin && widthAt(raw, fs1) > available) fs1--;
  let shown = raw;
  if (widthAt(shown, fs1) > available) {
    const maxChars = Math.floor(available / (0.66 * fs1)) - 1;
    shown = maxChars > 3 ? shown.slice(0, maxChars - 1).trimEnd() + '…' : shown.slice(0, 3) + '…';
  }

  const fs2 = Math.round(height * 0.20);
  const baseline1 = Math.round(height * 0.48) + lineH;
  const baseline2 = Math.round(height * 0.84) + lineH;
  const barY = lineH + Math.round(height * 0.18);
  const barH = height - Math.round(height * 0.36) - lineH;
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <rect x="0" y="0" width="${width}" height="${lineH}" fill="${COLOR_LIME}"/>
  <rect x="0" y="${lineH}" width="${width}" height="${height - lineH}" fill="${COLOR_BAND}"/>
  <rect x="${padX}" y="${barY}" width="${barW}" height="${barH}" rx="${Math.round(barW / 2)}" fill="${COLOR_LIME}"/>
  <text x="${textX}" y="${baseline1}" font-family="Arial" font-weight="bold" font-size="${fs1}" fill="${COLOR_WHITE}">${esc(shown)}</text>
  <text x="${textX}" y="${baseline2}" font-family="Arial" font-weight="bold" font-size="${fs2}" letter-spacing="${Math.round(fs2 * 0.18)}" fill="${COLOR_LIME}">OPTIMUS CARS</text>
</svg>`
  );
}

async function processMakeweb(srcAbs, outAbs, productName) {
  // Ajustar dentro de 1000x1000 sin ampliar; banda a lo ancho real de la foto
  const { data: photo, info } = await sharp(srcAbs)
    .resize({ width: 1000, height: 1000, fit: 'inside', withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });
  const B = Math.max(72, Math.round(info.width * 0.115));
  return sharp(photo)
    .extend({ top: 0, bottom: B, left: 0, right: 0, background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .composite([{ input: bandSvg(info.width, B, productName), top: info.height, left: 0 }])
    .webp({ quality: 80 })
    .toFile(outAbs);
}

const data = JSON.parse(fs.readFileSync(path.join(SITE, 'products.json'), 'utf8'));

// Resolver colisiones de nombre: base kebab(name); si otro producto lo usa, kebab(id)
const usedBase = new Set();
for (const p of data.products) {
  if (p.id.startsWith('cp-')) continue;
  const base = kebab(p.name);
  p.__base = usedBase.has(base) ? kebab(p.id) : base;
  usedBase.add(p.__base);
}

let makewebCount = 0;
let cpCount = 0;
const failures = [];

for (const p of data.products) {
  const newImages = [];
  for (let i = 0; i < p.images.length; i++) {
    const rel = p.images[i]; // "/img/<...>/<file>.webp"
    const srcAbs = path.join(SITE, rel.replace(/^\//, ''));
    const baseName = path.basename(rel);
    const outName = p.id.startsWith('cp-') ? baseName : `${p.__base}-${i + 1}.webp`;
    const outAbs = path.join(OUT_DIR, outName);
    try {
      if (p.id.startsWith('cp-')) {
        fs.copyFileSync(srcAbs, outAbs); // ya traen franja de marca
        cpCount++;
      } else {
        if (!fs.existsSync(srcAbs)) throw new Error(`fuente inexistente: ${rel}`);
        await processMakeweb(srcAbs, outAbs, p.name);
        makewebCount++;
      }
      newImages.push(SEO_PREFIX + outName);
    } catch (err) {
      failures.push(`${p.id} [${rel}] -> ${err.message}`);
      newImages.push(rel); // conservar original si falla
    }
  }
  p.images = newImages;
  delete p.__base;
}

// products.json (UTF-8 sin BOM)
fs.writeFileSync(path.join(SITE, 'products.json'), JSON.stringify(data, null, 2) + '\n', 'utf8');
// data.js tal como lo consume app.js
fs.writeFileSync(path.join(SITE, 'data.js'), 'window.__PRODUCTS__ = ' + JSON.stringify(data) + ';\n', 'utf8');

console.log(`makeweb procesadas: ${makewebCount}`);
console.log(`cp-* copiadas: ${cpCount}`);
console.log(`fallos: ${failures.length}`);
for (const f of failures) console.log('  FAIL ' + f);
