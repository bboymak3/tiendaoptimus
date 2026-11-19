#!/usr/bin/env node
// ============================================================
// build-seo.mjs — SEO de la tienda (tienda.optimuscars.cl)
//
// Lee site/products.json y genera:
//   - site/producto/<id>/index.html  → una ficha por producto, con su
//     propia URL, meta description, canonical, Open Graph y Schema.org
//     (Product + Offer + BreadcrumbList).
//   - site/sitemap.xml y site/robots.txt
//   - el bloque JSON-LD del inicio (OnlineStore + WebSite + ItemList)
//     entre los marcadores <!-- SEO:JSONLD --> de site/index.html.
//   - site/catalogo-optimuscars.json → catálogo liviano que usa
//     optimuscars.cl para mostrar las fotos con enlace a cada ficha.
//
// Las fotos se publican con el dominio propio de R2 (fotos.optimuscars.cl):
// cualquier URL antigua pub-…r2.dev se reescribe a tools/r2-base.json
// → "publicBase". Uso: node tools/build-seo.mjs
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SITE = path.join(ROOT, 'site');

const SITE_URL = 'https://tienda.optimuscars.cl';
const MAIN_URL = 'https://optimuscars.cl';
const STORE = 'Tienda Optimus Cars';
const WA = '56945398710';
const PHONE = '+56945398710';

const r2cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'r2-base.json'), 'utf8'));
const OLD_BASES = [r2cfg.r2Base, r2cfg.base].filter(Boolean).map(s => s.replace(/\/$/, ''));
const IMG_BASE = String(r2cfg.publicBase || r2cfg.r2Base).replace(/\/$/, '');

// ---------- datos ----------
const data = JSON.parse(fs.readFileSync(path.join(SITE, 'products.json'), 'utf8'));
const fixImg = u => {
  let s = String(u || '');
  for (const b of OLD_BASES) if (s.startsWith(b + '/')) s = IMG_BASE + s.slice(b.length);
  return s;
};
for (const p of data.products) p.images = (p.images || []).map(fixImg);
fs.writeFileSync(path.join(SITE, 'products.json'), JSON.stringify(data));
fs.writeFileSync(path.join(SITE, 'data.js'), 'window.__PRODUCTS__ = ' + JSON.stringify(data) + ';\n');

const products = data.products;
const catName = Object.fromEntries(data.categories.map(c => [c.id, c.name]));

// ---------- utilidades ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const titleCase = s => clean(s).toLowerCase()
  .replace(/(^|[\s(\/-])([a-záéíóúñü])/g, (m, a, b) => a + b.toUpperCase())
  .replace(/\b(\d+)d\b/gi, '$1D').replace(/\bLed\b/g, 'LED').replace(/\bGps\b/g, 'GPS')
  .replace(/\bTrd\b/g, 'TRD').replace(/\bL-200\b/gi, 'L-200').replace(/\bJbl\b/g, 'JBL').replace(/\bJvc\b/g, 'JVC')
  .replace(/\bLte\b/g, 'LTE').replace(/\bIp67\b/g, 'IP67').replace(/\b4x4\b/gi, '4x4').replace(/\bRav4\b/g, 'RAV4');
const clp = n => '$' + Number(n).toLocaleString('es-CL');
const cut = (s, n) => { s = clean(s); if (s.length <= n) return s; const t = s.slice(0, n - 1); return t.slice(0, t.lastIndexOf(' ')).replace(/[,.;:]$/, '') + '…'; };
const urlOf = p => `${SITE_URL}/producto/${p.id}/`;
const jsonLd = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

// Nombres repetidos en el catálogo (p. ej. 3 "FANGUERAS"): se les agrega
// "modelo N" para que cada ficha tenga título propio.
const nameCount = {};
for (const p of products) { const k = clean(p.name).toUpperCase(); nameCount[k] = (nameCount[k] || 0) + 1; }
const seen = {};
const displayName = {};
for (const p of products) {
  const k = clean(p.name).toUpperCase();
  const base = titleCase(p.name);
  if (nameCount[k] > 1) { seen[k] = (seen[k] || 0) + 1; displayName[p.id] = `${base} (modelo ${seen[k]})`; }
  else displayName[p.id] = base;
}

function metaDescription(p) {
  const name = displayName[p.id];
  const price = p.price != null ? ` Precio ${clp(p.price)}.` : ' Precio a consultar.';
  const desc = clean(p.shortDesc || p.longDesc || '');
  const tail = ' Instalación en Santiago y despacho a todo Chile.';
  const head = `${name} en ${STORE}.${price}`;
  const room = 158 - head.length - tail.length;
  const body = desc && room > 30 ? ' ' + cut(desc, room) : '';
  return cut(head + body + tail, 160);
}

function productSchema(p) {
  const o = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': urlOf(p) + '#producto',
    name: displayName[p.id],
    sku: p.id,
    url: urlOf(p),
    image: p.images,
    description: clean(p.longDesc || p.shortDesc || displayName[p.id]).slice(0, 4900),
    category: (p.categories || []).map(c => catName[c] || c).join(' > '),
    brand: { '@type': 'Brand', name: /calce perfecto|protector de cabina/i.test(p.name) ? 'Trexon' : 'Optimus Cars' },
  };
  if (p.price != null) {
    o.offers = {
      '@type': 'Offer',
      url: urlOf(p),
      priceCurrency: 'CLP',
      price: p.price,
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': SITE_URL + '/#tienda' },
    };
  }
  return o;
}

function breadcrumb(p) {
  const cat = (p.categories || [])[0];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Optimus Cars', item: MAIN_URL + '/' },
      { '@type': 'ListItem', position: 2, name: STORE, item: SITE_URL + '/' },
      ...(cat ? [{ '@type': 'ListItem', position: 3, name: catName[cat] || cat, item: `${SITE_URL}/?cat=${cat}` }] : []),
      { '@type': 'ListItem', position: cat ? 4 : 3, name: displayName[p.id], item: urlOf(p) },
    ],
  };
}

const storeSchema = {
  '@context': 'https://schema.org',
  '@type': ['OnlineStore', 'AutoPartsStore'],
  '@id': SITE_URL + '/#tienda',
  name: STORE,
  url: SITE_URL + '/',
  logo: SITE_URL + '/icon-512.png',
  image: SITE_URL + '/img/banner/bannerprincipal.webp',
  description: 'Tienda en línea de Optimus Cars: pisos Calce Perfecto 5D a la medida, protectores de cabina, accesorios 4x4, audio, iluminación y seguridad para tu vehículo. Santiago de Chile.',
  telephone: PHONE,
  priceRange: '$$',
  currenciesAccepted: 'CLP',
  paymentAccepted: 'Efectivo, Transferencia, Tarjeta',
  address: { '@type': 'PostalAddress', addressLocality: 'Santiago', addressRegion: 'Región Metropolitana', addressCountry: 'CL' },
  areaServed: { '@type': 'Country', name: 'Chile' },
  parentOrganization: { '@type': 'AutomotiveBusiness', '@id': MAIN_URL + '/#business', name: 'Optimus Cars SPA', url: MAIN_URL + '/' },
  sameAs: [MAIN_URL + '/'],
};

// ---------- plantilla de ficha ----------
const LOGO = `<a class="brand" href="/" aria-label="${STORE} — inicio">
    <img class="brand-logo" src="/img/logo-optimus-cars.webp" alt="Optimus Cars" width="53" height="64">
    <span class="brand-name">Tienda Optimus <b>Cars</b></span>
  </a>`;

function head({ title, desc, url, image, extra = '' }) {
  return `<!doctype html>
<html lang="es-CL">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#0b0f08">
<meta property="og:site_name" content="${STORE}">
<meta property="og:locale" content="es_CL">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image)}">
<meta name="geo.region" content="CL-RM">
<meta name="geo.placename" content="Santiago">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="/producto.css">
${extra}
</head>`;
}

function productPage(p) {
  const name = displayName[p.id];
  const desc = metaDescription(p);
  const cat = (p.categories || [])[0];
  const imgs = p.images.length ? p.images : ['/icon-512.png'];
  const price = p.price != null ? clp(p.price) : 'Precio a consultar';
  const waText = `¡Hola! Quiero comprar en ${STORE}:\n\n🛒 *${name}*\nPrecio: ${p.price != null ? clp(p.price) : 'por confirmar'}\n${urlOf(p)}\n\n¿Me confirmas disponibilidad y despacho? ¡Gracias!`;
  const long = clean(p.longDesc) ? String(p.longDesc).split(/\n{2,}|\r?\n/).map(clean).filter(Boolean) : [];
  const related = products.filter(x => x.id !== p.id && cat && (x.categories || []).includes(cat)).slice(0, 8);

  return `${head({ title: `${name} | ${STORE}`, desc, url: urlOf(p), image: imgs[0],
    extra: [jsonLd(productSchema(p)), jsonLd(breadcrumb(p))].join('\n') })}
<body class="pp">
<header class="topbar">
  ${LOGO}
  <div class="topbar-actions">
    <a class="top-link" href="/#catalogo">Catálogo</a>
    <a class="top-link" href="${MAIN_URL}/">optimuscars.cl</a>
  </div>
</header>

<nav class="pp-crumbs" aria-label="Ruta">
  <a href="${MAIN_URL}/">Optimus Cars</a> › <a href="/">Tienda</a>${cat ? ` › <a href="/?cat=${esc(cat)}">${esc(catName[cat] || cat)}</a>` : ''} › <span>${esc(name)}</span>
</nav>

<main class="pp-main">
  <section class="pp-gallery" aria-label="Fotos">
    <img id="ppImg" src="${esc(imgs[0])}" alt="${esc(name)} — foto 1" width="800" height="800" fetchpriority="high">
    ${imgs.length > 1 ? `<div class="pp-thumbs">${imgs.map((src, i) => `<button type="button" data-src="${esc(src)}"${i === 0 ? ' class="sel"' : ''} aria-label="Ver foto ${i + 1}"><img src="${esc(src)}" alt="${esc(name)} — foto ${i + 1}" width="72" height="72" loading="lazy"></button>`).join('')}</div>` : ''}
  </section>
  <section class="pp-info">
    <h1>${esc(name)}</h1>
    ${cat ? `<p class="pp-cat"><a href="/?cat=${esc(cat)}">${esc(catName[cat] || cat)}</a></p>` : ''}
    <p class="pp-price${p.price == null ? ' na' : ''}">${esc(price)}</p>
    ${clean(p.shortDesc) ? `<p class="pp-short">${esc(cut(p.shortDesc, 320))}</p>` : ''}
    <div class="pp-actions">
      <a class="btn btn-wa" href="https://wa.me/${WA}?text=${encodeURIComponent(waText)}" target="_blank" rel="noopener">Pedir por WhatsApp</a>
      <a class="btn btn-primary" href="/?p=${esc(p.id)}">Añadir al carrito</a>
    </div>
    <ul class="pp-trust">
      <li>Instalación en Santiago (taller o a domicilio)</li>
      <li>Despacho a todo Chile</li>
      <li>Pago: efectivo, transferencia o tarjeta</li>
    </ul>
  </section>
</main>

${long.length ? `<section class="pp-desc"><h2>Descripción</h2>${long.map(t => `<p>${esc(t)}</p>`).join('')}</section>` : ''}

${related.length ? `<section class="pp-related"><h2>Más en ${esc(catName[cat] || 'la tienda')}</h2><div class="grid">${related.map(r => `
  <a class="card" href="/producto/${esc(r.id)}/">
    <img src="${esc(r.images[0] || '/icon-192.png')}" alt="${esc(displayName[r.id])}" loading="lazy" width="300" height="300">
    <div class="c-body"><h3>${esc(displayName[r.id])}</h3><div class="c-price${r.price == null ? ' na' : ''}">${esc(r.price != null ? clp(r.price) : 'Precio a consultar')}</div></div>
  </a>`).join('')}</div></section>` : ''}

<footer class="footer">
  <div>
    <span class="brand-name">Tienda Optimus <b>Cars</b></span>
    <p>La tienda en línea de <a class="wa-link" href="${MAIN_URL}/">Optimus Cars SPA</a> · Santiago de Chile.</p>
  </div>
  <div>
    <p><b>Atención y pedidos por WhatsApp</b></p>
    <a class="wa-link" href="https://wa.me/${WA}" target="_blank" rel="noopener">+56 9 4539 8710</a>
  </div>
</footer>
<script src="/producto.js" defer></script>
</body>
</html>
`;
}

// ---------- escribir fichas ----------
const outDir = path.join(SITE, 'producto');
fs.rmSync(outDir, { recursive: true, force: true });
for (const p of products) {
  const dir = path.join(outDir, p.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), productPage(p));
}

// ---------- JSON-LD del inicio ----------
const homeLd = [
  storeSchema,
  {
    '@context': 'https://schema.org', '@type': 'WebSite', '@id': SITE_URL + '/#web', url: SITE_URL + '/', name: STORE,
    inLanguage: 'es-CL', publisher: { '@id': SITE_URL + '/#tienda' },
  },
  {
    '@context': 'https://schema.org', '@type': 'ItemList', name: `Catálogo ${STORE}`, numberOfItems: products.length,
    itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: urlOf(p), name: displayName[p.id] })),
  },
].map(jsonLd).join('\n');
const idxPath = path.join(SITE, 'index.html');
let idx = fs.readFileSync(idxPath, 'utf8');
const re = /<!-- SEO:JSONLD -->[\s\S]*?<!-- \/SEO:JSONLD -->/;
if (!re.test(idx)) throw new Error('index.html no tiene los marcadores <!-- SEO:JSONLD -->');
idx = idx.replace(re, `<!-- SEO:JSONLD -->\n${homeLd}\n<!-- /SEO:JSONLD -->`);
fs.writeFileSync(idxPath, idx);

// ---------- sitemap y robots ----------
const today = new Date().toISOString().slice(0, 10);
const urls = [
  `<url><loc>${SITE_URL}/</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>`,
  ...products.map(p => `<url><loc>${urlOf(p)}</loc><lastmod>${today}</lastmod><priority>0.8</priority>${p.images.slice(0, 3).map(i => `<image:image><image:loc>${esc(i)}</image:loc><image:title>${esc(displayName[p.id])}</image:title></image:image>`).join('')}</url>`),
];
fs.writeFileSync(path.join(SITE, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(SITE, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

// ---------- catálogo para optimuscars.cl ----------
const lite = {
  generado: today,
  tienda: SITE_URL + '/',
  categorias: data.categories.map(c => ({ id: c.id, nombre: c.name, url: `${SITE_URL}/?cat=${c.id}` })),
  productos: products.map(p => ({
    id: p.id, nombre: displayName[p.id], precio: p.price ?? null, categoria: (p.categories || [])[0] || null,
    url: urlOf(p), fotos: p.images.slice(0, 3),
  })),
};
fs.writeFileSync(path.join(SITE, 'catalogo-optimuscars.json'), JSON.stringify(lite, null, 1));

console.log(`[ok] ${products.length} fichas en site/producto/, sitemap con ${urls.length} URLs, fotos en ${IMG_BASE}`);
