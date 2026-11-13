/**
 * migrate-optimuscars.mjs
 * Fusiona el catálogo de Optimus Cars (29 productos CP-01..CP-29, fuente:
 * ref-optimuscars/optimus-cars/src/data/productosTienda.ts) con el catálogo
 * actual de la tienda (137 productos makeweb) y copia las fotos WebP.
 *
 * Salida:  site/products.json + site/data.js + site/img/tienda/*.webp
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const REF = join(ROOT, '..', 'ref-optimuscars', 'optimus-cars');
const SITE = join(ROOT, 'site');

/* ---------- 1. copiar fotos ---------- */
const srcFotos = join(REF, 'public', 'imagen', 'tienda', 'fotos');
const dstFotos = join(SITE, 'img', 'tienda');
mkdirSync(dstFotos, { recursive: true });
const fotos = readdirSync(srcFotos).filter(f => f.endsWith('.webp'));
for (const f of fotos) copyFileSync(join(srcFotos, f), join(dstFotos, f));
// foto genérica (para CP-20, que no tiene fotos propias)
copyFileSync(
  join(REF, 'public', 'imagen', 'productos', 'pisos-calce-perfecto-5d-ultra-optimuscars.webp'),
  join(dstFotos, 'pisos-calce-perfecto-5d-ultra-optimuscars.webp')
);
console.log(`fotos copiadas: ${fotos.length} + 1 genérica`);

/* ---------- 2. leer catálogo TS ---------- */
const ts = readFileSync(join(REF, 'src', 'data', 'productosTienda.ts'), 'utf8');
const m = ts.match(/productosIniciales:\s*ProductoTienda\[\]\s*=\s*(\[[\s\S]*\n\]);/);
if (!m) throw new Error('no se encontró productosIniciales en el .ts');
const items = vm.runInNewContext(`(${m[1]})`);
console.log(`productos leídos del TS: ${items.length}`);

/* ---------- 3. mapear al formato de la tienda ---------- */
const slugCat = c =>
  ({ 'Pisos 5 asientos': 'pisos-calce-perfecto-5d', 'Pisos 7 asientos': 'pisos-calce-perfecto-5d', 'Protector de cabina': 'protectores-de-cabina' })[c] || 'otros';
const fmt = n => n.toLocaleString('es-CL').replace(/\./g, '.');

const nuevos = items.map(p => {
  const toName = u => basename(String(u));
  const imgs = [
    p.imagen_url ? toName(p.imagen_url) : null,
    ...(p.imagenes || []).map(toName),
  ].filter(Boolean).map(f => `/img/tienda/${f}`);
  const sinFotos = imgs.length === 0;
  if (sinFotos) imgs.push('/img/tienda/pisos-calce-perfecto-5d-ultra-optimuscars.webp');
  return {
    id: p.codigo.toLowerCase(),
    name: p.nombre,
    price: p.precio,
    priceText: fmt(p.precio),
    shortDesc: `${p.presentacion} · Hecho a la medida · Material Trexon${p.disponible ? '' : ' · Molde disponible próximamente: consulta por WhatsApp'}`,
    longDesc: p.descripcion + (p.disponible ? '' : '\n\nMolde disponible próximamente. Escríbenos por WhatsApp para coordinar tu pedido.'),
    categories: [slugCat(p.categoria)],
    images: imgs,
  };
});

/* ---------- 4. fusionar con catálogo existente ---------- */
const actual = JSON.parse(readFileSync(join(SITE, 'products.json'), 'utf8'));
const previos = actual.products || actual; // tolera raíz-array o {products}
const idsPrevios = new Set(previos.map(p => p.id));
const fusion = [...previos, ...nuevos.filter(p => !idsPrevios.has(p.id))];

/* categorías: las de Optimus Cars primero */
const CATS = [
  { id: 'pisos-calce-perfecto-5d', name: 'Pisos Calce Perfecto 5D' },
  { id: 'protectores-de-cabina', name: 'Protectores de Cabina' },
];
const mapaPrevio = new Map((actual.categories || []).map(c => [c.id, c.name]));
const orden = [...CATS.map(c => c.id)];
for (const p of fusion) for (const c of p.categories) if (!orden.includes(c)) orden.push(c);
const categories = orden.map(id => ({
  id,
  name: CATS.find(c => c.id === id)?.name || mapaPrevio.get(id) || id,
  count: fusion.filter(p => p.categories.includes(id)).length,
}));

const out = { categories, products: fusion };
writeFileSync(join(SITE, 'products.json'), JSON.stringify(out), 'utf8');
writeFileSync(
  join(SITE, 'data.js'),
  'window.__PRODUCTS__ = ' + JSON.stringify(out) + ';\n',
  'utf8'
);
console.log(`catálogo final: ${fusion.length} productos (${nuevos.length} de Optimus Cars)`);
console.log('categorías:', categories.map(c => `${c.name}(${c.count})`).join(' · '));
