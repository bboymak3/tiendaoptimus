import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const shopRoot = path.resolve(here, '..');
const siteDir = path.join(shopRoot, 'site');
const imgDir = path.join(siteDir, 'img');
fs.mkdirSync(imgDir, { recursive: true });

const raw = JSON.parse(fs.readFileSync(path.join(here, 'products-raw.json'), 'utf8'));

const out = [];
const errors = [];
let done = 0;

for (const p of raw) {
  const dir = path.join(imgDir, p.id);
  fs.mkdirSync(dir, { recursive: true });
  const webImgs = [];
  const sources = p.images.slice(0, 4); // máximo 4 imágenes por producto
  for (let i = 0; i < sources.length; i++) {
    const dest = path.join(dir, `${i + 1}.webp`);
    try {
      await sharp(sources[i])
        .rotate()
        .resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(dest);
      webImgs.push(`/img/${p.id}/${i + 1}.webp`);
    } catch (e) {
      errors.push(`${p.id}#${i + 1}: ${e.message}`);
    }
  }
  out.push({
    id: p.id,
    name: p.name,
    price: p.price,
    priceText: p.priceText,
    shortDesc: p.shortDesc || (p.longDesc ? p.longDesc.split('\n').slice(0, 3).join(' ') : ''),
    longDesc: p.longDesc,
    categories: p.categories,
    images: webImgs
  });
  done++;
  if (done % 25 === 0) console.log(`progreso: ${done}/${raw.length}`);
}

// categorías globales con conteo
const cats = {};
for (const p of out) for (const c of p.categories) cats[c] = (cats[c] || 0) + 1;
const catList = Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([id, count]) => ({
  id,
  name: id.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).replace('Pick Up', 'Pick-up'),
  count
}));

fs.writeFileSync(path.join(siteDir, 'products.json'), JSON.stringify({ categories: catList, products: out }), 'utf8');

console.log(`OK: ${out.length} productos`);
console.log(`Imágenes webp: ${out.reduce((a, p) => a + p.images.length, 0)}`);
console.log(`Sin imágenes webp: ${out.filter(p => !p.images.length).map(p => p.id).join(', ') || 'ninguno'}`);
console.log(`Errores: ${errors.length}`, errors.slice(0, 5).join(' | '));
const sz = (dir => { let t = 0; const w = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const fp = path.join(d, f.name); f.isDirectory() ? w(fp) : (t += fs.statSync(fp).size); } }; w(dir); return t; })(imgDir);
console.log(`Peso total de imágenes: ${(sz / 1024 / 1024).toFixed(1)} MB`);
