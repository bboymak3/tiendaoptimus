import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = 'C:\\Mis lugares Web\\makeweb\\camont.cl';
const PROD = path.join(BASE, 'producto');

const decode = (s = '') => s
  .replace(/&#8211;|&ndash;/g, '-')
  .replace(/&#8220;|&#8221;/g, '"')
  .replace(/&#8216;|&#8217;/g, "'")
  .replace(/&#8230;/g, '...')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&#038;|&#38;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/&hellip;/g, '...').replace(/&ldquo;/g, '"').replace(/&rdquo;/g, '"')
  .trim();

const strip = (s = '') => s
  .replace(/<li[^>]*>/gi, '\n• ')
  .replace(/<\/(p|div|h\d|li|ul|ol|br|tr)>/gi, '\n')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/<[^>]*$/g, '')
  .replace(/[ \t]+/g, ' ')
  .replace(/\n\s*\n\s*\n+/g, '\n\n')
  .trim();

const out = [];
const skipped = [];

const dirs = fs.readdirSync(PROD, { withFileTypes: true })
  .filter(d => d.isDirectory() && d.name !== '__trashed')
  .map(d => d.name);

for (const slug of dirs) {
  const dir = path.join(PROD, slug);
  const file = path.join(dir, 'index.html');
  if (!fs.existsSync(file)) { skipped.push(slug); continue; }
  const h = fs.readFileSync(file, 'utf8');

  // ---- título
  let name = '';
  const tm = h.match(/<h1 class="product_title entry-title">([\s\S]*?)<\/h1>/);
  if (tm) name = decode(tm[1]);
  if (!name) { const om = h.match(/<title>(.*?)<\/title>/s); name = om ? decode(om[1].split('–')[0]) : slug; }

  // ---- precio
  let price = null, priceText = null;
  const pm = h.match(/<p class="price">([\s\S]*?)<\/p>/);
  if (pm) {
    const amounts = [...pm[1].matchAll(/&#36;<\/span>([\d.,]+)/g)].map(m => m[1]);
    if (amounts.length) {
      priceText = amounts[amounts.length - 1];
      price = parseFloat(priceText.replace(/\./g, '').replace(/,/g, '.'));
      if (!isFinite(price)) { price = null; priceText = null; }
    }
  }

  // ---- descripciones
  let shortDesc = '';
  const sm = h.match(/woocommerce-product-details__short-description">([\s\S]*?)<\/div>/);
  if (sm) shortDesc = decode(strip(sm[1]));

  let longDesc = '';
  const li = h.indexOf('id="tab-description"');
  if (li >= 0) {
    const tagEnd = h.indexOf('>', li) + 1;
    let end = h.indexOf('id="reviews"', li);
    const vend = h.indexOf('Valoraciones', li);
    if (end < 0 || (vend >= 0 && vend < end)) end = vend;
    const end2 = h.indexOf('related products', li);
    if (end2 >= 0 && (end < 0 || end2 < end)) end = end2;
    if (end < 0) end = Math.min(tagEnd + 15000, h.length);
    longDesc = decode(strip(h.slice(tagEnd, Math.max(end, tagEnd))));
    // quitar rastro del encabezado y valoraciones
    longDesc = longDesc.replace(/^Descripci[oó]n\s*/i, '').replace(/\s*Valoraciones[\s\S]*$/i, '').trim();
  }

  // ---- categorías (solo desde posted_in)
  const cats = [];
  const ci = h.indexOf('posted_in');
  if (ci >= 0) {
    const block = h.slice(ci, ci + 1500);
    const cm = block.match(/<span class="posted_in">([\s\S]*?)<\/span>/) || [null, block];
    for (const m of cm[1].matchAll(/categoria-producto\/([a-z0-9-]+)\//g)) {
      if (!cats.includes(m[1])) cats.push(m[1]);
    }
  }
  cats.splice(0, cats.length, ...cats.filter(c => !['uncategorized', 'sin-categorizar'].includes(c)));
  if (!cats.length) cats.push('otros');

  // ---- imágenes de la galería del producto
  const images = [];
  const gi = h.indexOf('woocommerce-product-gallery__wrapper');
  if (gi >= 0) {
    const gEnd = h.indexOf('woocommerce-product-details__short-description', gi);
    const block = h.slice(gi, gEnd > 0 ? gEnd : gi + 20000);
    const seen = new Set();
    for (const m of block.matchAll(/data-large_image="([^"]+)"/g)) {
      const rel = m[1];
      if (seen.has(rel)) continue; seen.add(rel);
      const abs = path.resolve(dir, rel);
      if (fs.existsSync(abs)) images.push(abs);
    }
    if (!images.length) {
      for (const m of block.matchAll(/class="wp-post-image"[^>]*?src="([^"]+)"/g)) {
        const abs = path.resolve(dir, m[1]);
        if (!seen.has(m[1]) && fs.existsSync(abs)) { seen.add(m[1]); images.push(abs); }
      }
    }
  }

  out.push({ id: slug, name, price, priceText, shortDesc, longDesc, categories: cats, images });
}

fs.writeFileSync(path.join(__dirname, 'products-raw.json'), JSON.stringify(out, null, 2), 'utf8');

const noImg = out.filter(p => !p.images.length);
const noPrice = out.filter(p => p.price === null);
const withLong = out.filter(p => p.longDesc && p.longDesc.length > 20);

console.log('Productos extraídos:', out.length);
console.log('Skipped (sin index.html):', skipped.join(', ') || 'ninguno');
console.log('Sin imagen:', noImg.length, '->', noImg.map(p => p.id).join(', '));
console.log('Sin precio:', noPrice.length, '->', noPrice.slice(0, 15).map(p => p.id).join(', '), noPrice.length > 15 ? '...' : '');
console.log('Con descripción larga:', withLong.length);
console.log('Ejemplo:', JSON.stringify(out.find(p => p.id === 'barra-antivuelco-modelo-k-cromado')?.price) , out.find(p => p.id === 'barra-antivuelco-modelo-k-cromado')?.name);
