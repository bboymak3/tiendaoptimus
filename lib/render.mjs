// ============================================================
// lib/render.mjs — plantillas y SEO de la tienda, compartidas por:
//   - tools/build-seo.mjs (genera las páginas estáticas de respaldo)
//   - functions/_middleware.js (genera las páginas en vivo desde D1)
// Sin dependencias de Node: funciona en Cloudflare Workers y en Node.
// ============================================================
import { PAGINAS_LEGALES, ACTUALIZADO } from './legales.mjs';
import { GUIAS, GLOSARIO, repartir, terminoDe, guiaDe } from './guias.mjs';
export { GUIAS };

export const SITE_URL = 'https://tienda.optimuscars.cl';
export const MAIN_URL = 'https://optimuscars.cl';
export const STORE = 'Tienda Optimus Cars';
export const WA = '56945398710';
export const PHONE = '+56945398710';

/** Nombres de las categorías conocidas (id = slug). */
export const CATEGORIAS = [
  ['pisos-calce-perfecto-5d', 'Pisos Calce Perfecto 5D'],
  ['protectores-de-cabina', 'Protectores de Cabina'],
  ['sistemas-de-seguridad', 'Sistemas De Seguridad'],
  ['equipamiento', 'Equipamiento'],
  ['sistemas-de-audio', 'Sistemas De Audio'],
  ['iluminacion', 'Iluminacion'],
  ['accesorios-automotrices', 'Accesorios Automotrices'],
  ['sistemas-video', 'Sistemas Video'],
  ['cubre-pick-up', 'Cubre Pick-up'],
  ['defensas', 'Defensas'],
  ['minero', 'Minero'],
  ['otros', 'Otros'],
  ['pisaderas', 'Pisaderas'],
  ['tapas-plegables', 'Tapas Plegables'],
  ['tapa-retractil', 'Tapa Retractil'],
];

// ---------- utilidades ----------
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
export const slugify = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const titleCase = s => clean(s).toLowerCase()
  .replace(/(^|[\s(\/-])([a-záéíóúñü])/g, (m, a, b) => a + b.toUpperCase())
  .replace(/\b(\d+)d\b/gi, '$1D').replace(/\bLed\b/g, 'LED').replace(/\bGps\b/g, 'GPS')
  .replace(/\bTrd\b/g, 'TRD').replace(/\bL-200\b/gi, 'L-200').replace(/\bJbl\b/g, 'JBL').replace(/\bJvc\b/g, 'JVC')
  .replace(/\bLte\b/g, 'LTE').replace(/\bIp67\b/g, 'IP67').replace(/\b4x4\b/gi, '4x4').replace(/\bRav4\b/g, 'RAV4');
export const clp = n => '$' + Number(n).toLocaleString('es-CL');
export const cut = (s, n) => { s = clean(s); if (s.length <= n) return s; const t = s.slice(0, n - 1); return t.slice(0, t.lastIndexOf(' ')).replace(/[,.;:]$/, '') + '…'; };
export const urlOf = p => `${SITE_URL}/producto/${p.id}/`;
/** Código visible del producto (SKU), ej. "CP-03" o "ALARMA-ELTEL". */
export const codigoOf = p => String(p.id || '').toUpperCase();
/** Versión JPG 1200×630 de una foto de R2 (la crean tools/og-images.mjs y el panel), para vistas previas de WhatsApp. */
export const ogImageOf = u => /^https:\/\/fotos\.optimuscars\.cl\/[^/]+\.(webp|jpg|png)$/.test(u || '') && !/\.og\.jpg$/.test(u) ? u.replace(/\.(webp|jpg|png)$/, '.og.jpg') : u;
const jsonLd = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

/**
 * Prepara el catálogo: nombres para mostrar (con "modelo N" si el nombre se repite)
 * y el mapa id → nombre de categoría.
 */
export function prepare(data) {
  const products = data.products;
  const catName = Object.fromEntries(CATEGORIAS);
  for (const c of data.categories || []) catName[c.id] = c.name;
  const count = {};
  for (const p of products) { const k = clean(p.name).toUpperCase(); count[k] = (count[k] || 0) + 1; }
  const seen = {};
  const displayName = {};
  for (const p of products) {
    const k = clean(p.name).toUpperCase();
    const base = titleCase(p.name);
    if (count[k] > 1) { seen[k] = (seen[k] || 0) + 1; displayName[p.id] = `${base} (modelo ${seen[k]})`; }
    else displayName[p.id] = base;
  }
  return { products, categories: data.categories, catName, displayName };
}

export function metaDescription(ctx, p) {
  const name = ctx.displayName[p.id];
  const price = p.price != null ? ` Precio ${clp(p.price)}.` : ' Precio a consultar.';
  const desc = clean(p.shortDesc || p.longDesc || '');
  const tail = ' Instalación en Santiago y despacho a todo Chile.';
  const head = `${name} en ${STORE}.${price}`;
  const room = 158 - head.length - tail.length;
  const body = desc && room > 30 ? ' ' + cut(desc, room) : '';
  return cut(head + body + tail, 160);
}

function productSchema(ctx, p, resenas = []) {
  const o = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': urlOf(p) + '#producto',
    name: ctx.displayName[p.id],
    sku: codigoOf(p),
    productID: p.id,
    url: urlOf(p),
    image: p.images,
    description: clean(p.longDesc || p.shortDesc || ctx.displayName[p.id]).slice(0, 4900),
    category: (p.categories || []).map(c => ctx.catName[c] || c).join(' > '),
    brand: { '@type': 'Brand', name: /calce perfecto|protector de cabina/i.test(p.name) ? 'Trexon' : 'Optimus Cars' },
  };
  if (resenas.length) {
    const prom = resenas.reduce((a, r) => a + r.rating, 0) / resenas.length;
    o.aggregateRating = { '@type': 'AggregateRating', ratingValue: prom.toFixed(1), reviewCount: resenas.length, bestRating: 5, worstRating: 1 };
    o.review = resenas.slice(0, 10).map(r => ({
      '@type': 'Review', author: { '@type': 'Person', name: r.nombre }, datePublished: String(r.created_at).slice(0, 10),
      reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 }, reviewBody: r.texto,
    }));
  }
  if (p.price != null) {
    o.offers = {
      '@type': 'Offer', url: urlOf(p), priceCurrency: 'CLP', price: p.price,
      availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': SITE_URL + '/#tienda' },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy', applicableCountry: 'CL', returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 10, returnMethod: ['https://schema.org/ReturnByMail', 'https://schema.org/ReturnInStore'], merchantReturnLink: SITE_URL + '/cambios-y-devoluciones/',
      },
    };
  }
  return o;
}

function breadcrumb(ctx, p) {
  const cat = (p.categories || [])[0];
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Optimus Cars', item: MAIN_URL + '/' },
      { '@type': 'ListItem', position: 2, name: STORE, item: SITE_URL + '/' },
      ...(cat ? [{ '@type': 'ListItem', position: 3, name: ctx.catName[cat] || cat, item: `${SITE_URL}/?cat=${cat}` }] : []),
      { '@type': 'ListItem', position: cat ? 4 : 3, name: ctx.displayName[p.id], item: urlOf(p) },
    ],
  };
}

export const storeSchema = {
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
  address: { '@type': 'PostalAddress', streetAddress: 'Eduardo Matte 1998', addressLocality: 'Santiago', addressRegion: 'Región Metropolitana', addressCountry: 'CL' },
  contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', telephone: PHONE, url: SITE_URL + '/contacto/', availableLanguage: 'es' },
  legalName: 'Optimus Cars SPA',
  areaServed: { '@type': 'Country', name: 'Chile' },
  parentOrganization: { '@type': 'AutomotiveBusiness', '@id': MAIN_URL + '/#business', name: 'Optimus Cars SPA', url: MAIN_URL + '/' },
  sameAs: [MAIN_URL + '/', 'https://maps.app.goo.gl/GPy9juBAGtU9B5haA', 'https://www.instagram.com/optimuscars.cl/'],
};

const LOGO = `<a class="brand" href="/" aria-label="${STORE} — inicio">
    <img class="brand-logo" src="/img/logo-optimus-cars.webp" alt="Optimus Cars" width="53" height="64">
    <span class="brand-name">Tienda Optimus <b>Cars</b></span>
  </a>`;

function head({ title, desc, url, image, extra = '', type = 'product' }) {
  return `<!doctype html>
<html lang="es-CL">
<head>
<!-- Google Tag Manager -->
<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-TBMD5CW6"></script>
<script src="/gtm-init.js"></script>
<meta charset="utf-8">
<meta name="google-site-verification" content="HevZR5ZW2hlGERoTUjzoUhP3176Q3k7vyDl9P4-ceE8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#0b0f08">
<meta property="og:site_name" content="${STORE}">
<meta property="og:locale" content="es_CL">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(ogImageOf(image))}">
${ogImageOf(image) !== image ? '<meta property="og:image:type" content="image/jpeg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">' : ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(ogImageOf(image))}">
<meta name="geo.region" content="CL-RM">
<meta name="geo.placename" content="Santiago">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/style.css?v=202611231200">
<link rel="stylesheet" href="/producto.css?v=202611231200">
<link rel="stylesheet" href="/asesor.css?v=202611231200">
${extra}
</head>`;
}

/** Texto del pedido por WhatsApp de un producto (incluye código y link: WhatsApp muestra la foto). */
export function waTextProducto(ctx, p, qty = 1) {
  return `¡Hola! Quiero comprar en ${STORE}:\n\n` +
    `🛒 *${ctx.displayName[p.id]}*\n` +
    `Código: ${codigoOf(p)}\n` +
    `Precio: ${p.price != null ? clp(p.price) : 'por confirmar'}\n` +
    `Cantidad: ${qty}\n` +
    `Foto y ficha: ${urlOf(p)}\n\n` +
    `¿Me confirmas disponibilidad y despacho? ¡Gracias!`;
}

export function productPage(ctx, p, resenas = []) {
  const { products, catName, displayName } = ctx;
  const name = displayName[p.id];
  const desc = metaDescription(ctx, p);
  const cat = (p.categories || [])[0];
  const imgs = p.images.length ? p.images : [SITE_URL + '/icon-512.png'];
  const price = p.price != null ? clp(p.price) : 'Precio a consultar';
  const long = clean(p.longDesc) ? String(p.longDesc).split(/\n{2,}|\r?\n/).map(clean).filter(Boolean) : [];
  const related = products.filter(x => x.id !== p.id && cat && (x.categories || []).includes(cat)).slice(0, 8);

  return `${head({ title: `${name} | ${STORE}`, desc, url: urlOf(p), image: imgs[0],
    // Sin precio no se publica el schema Product: Google exige offers/review/rating y lo marcaría como error.
    extra: [p.price != null || resenas.length ? jsonLd(productSchema(ctx, p, resenas)) : '', jsonLd(breadcrumb(ctx, p))].filter(Boolean).join('\n') })}
<body class="pp">
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-TBMD5CW6" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
<header class="topbar">
  ${LOGO}
  <a class="top-flotas" href="https://optimuscars.cl/flotas-y-mineria/" data-evento="tienda_flotas" title="Empresas y Flotas: convenios para flotas corporativas, minería y leasing">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>
    Flotas
  </a>
  <div class="topbar-actions">
    <a class="top-link" href="/#catalogo">Catálogo</a>
    <a class="top-link" href="/blog/">Guías</a>
    <a class="top-link top-main" href="${MAIN_URL}/" aria-label="Ir al sitio principal optimuscars.cl">Optimuscars.cl</a>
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
    <p class="pp-sku">Código: <b>${esc(codigoOf(p))}</b></p>
    ${cat ? `<p class="pp-cat"><a href="/?cat=${esc(cat)}">${esc(catName[cat] || cat)}</a></p>` : ''}
    ${resenas.length ? `<a class="pp-rating" href="#resenas">${estrellas(resenas.reduce((a, r) => a + r.rating, 0) / resenas.length)} <b>${(resenas.reduce((a, r) => a + r.rating, 0) / resenas.length).toFixed(1).replace('.', ',')}</b> (${resenas.length} reseña${resenas.length === 1 ? '' : 's'})</a>` : ''}
    <p class="pp-price${p.price == null ? ' na' : ''}">${esc(price)}</p>
    ${clean(p.shortDesc) ? `<p class="pp-short">${esc(cut(p.shortDesc, 320))}</p>` : ''}
    <div class="pp-actions">
      <a class="btn btn-wa" href="https://wa.me/${WA}?text=${encodeURIComponent(waTextProducto(ctx, p))}" target="_blank" rel="noopener">Pedir por WhatsApp</a>
      <a class="btn btn-primary" href="/?p=${esc(p.id)}">Añadir al carrito</a>
    </div>
    ${(g => g ? `<p class="pp-guia">📘 Guía: <a href="/blog/${g.slug}/">${esc(g.corto)} — qué es cada producto</a></p>` : '')(guiaDe(products, p.id))}
    <ul class="pp-trust">
      <li>Instalación en Santiago (taller o a domicilio)</li>
      <li>Despacho a todo Chile</li>
      <li>Pago: transferencia, tarjeta o efectivo en el taller</li>
      <li>Precio final en pesos chilenos · <a href="/politica-de-envios/">envío</a> se cotiza antes de pagar</li>
      <li><a href="/cambios-y-devoluciones/">Retracto 10 días y garantía legal 6 meses</a></li>
    </ul>
  </section>
</main>

${long.length ? `<section class="pp-desc"><h2>Descripción</h2>${long.map(t => `<p>${esc(t)}</p>`).join('')}</section>` : ''}
${seccionResenas(p, name, resenas)}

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
  <p class="footer-id">Vende: <b>Optimus Cars SPA</b> · Eduardo Matte 1998, Santiago, Chile · WhatsApp +56 9 4539 8710 · Sitio protegido con HTTPS</p>
  <nav class="footer-legal" aria-label="Información de la tienda">
    <a href="/quienes-somos/">Quiénes somos</a>
    <a href="/contacto/">Contacto</a>
    <a href="/politica-de-envios/">Envíos</a>
    <a href="/cambios-y-devoluciones/">Cambios y devoluciones</a>
    <a href="/politica-de-privacidad/">Privacidad</a>
    <a href="/politica-de-cookies/">Cookies</a>
  </nav>
</footer>
<script src="/producto.js?v=202611231200" defer></script>
<script src="/asesor.js?v=202611231200" defer></script>
<script src="/perfiles-modal.js?v=202611231200" data-flotantes="1" defer></script>
</body>
</html>
`;
}

export function homeJsonLd(ctx) {
  return [
    storeSchema,
    { '@context': 'https://schema.org', '@type': 'WebSite', '@id': SITE_URL + '/#web', url: SITE_URL + '/', name: STORE, inLanguage: 'es-CL', publisher: { '@id': SITE_URL + '/#tienda' } },
    {
      '@context': 'https://schema.org', '@type': 'ItemList', name: `Catálogo ${STORE}`, numberOfItems: ctx.products.length,
      itemListElement: ctx.products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: urlOf(p), name: ctx.displayName[p.id] })),
    },
  ].map(jsonLd).join('\n');
}

export function sitemapXml(ctx, today) {
  const urls = [
    `<url><loc>${SITE_URL}/</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>`,
    `<url><loc>${SITE_URL}/blog/</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`,
    ...GUIAS.map(g => `<url><loc>${SITE_URL}/blog/${g.slug}/</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`),
    ...PAGINAS_LEGALES.map(pg => `<url><loc>${SITE_URL}/${pg.slug}/</loc><lastmod>${today}</lastmod><priority>0.4</priority></url>`),
    ...ctx.products.map(p => `<url><loc>${urlOf(p)}</loc><lastmod>${today}</lastmod><priority>0.8</priority>${p.images.slice(0, 3).map(i => `<image:image><image:loc>${esc(i)}</image:loc><image:title>${esc(ctx.displayName[p.id])}</image:title></image:image>`).join('')}</url>`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;
}

/** Catálogo liviano que usa optimuscars.cl (foto, precio y URL de cada ficha). */
export function catalogoLite(ctx, today) {
  return {
    generado: today,
    tienda: SITE_URL + '/',
    categorias: (ctx.categories || []).map(c => ({ id: c.id, nombre: c.name, url: `${SITE_URL}/?cat=${c.id}` })),
    productos: ctx.products.map(p => ({
      id: p.id, codigo: codigoOf(p), nombre: ctx.displayName[p.id], precio: p.price ?? null, categoria: (p.categories || [])[0] || null,
      url: urlOf(p), fotos: p.images.slice(0, 3), destacado: !!p.featured,
    })),
    // Guías del blog (/blog/<guia>/) con productos, para enlazarlas desde optimuscars.cl
    guias: (g => GUIAS.filter(x => g.get(x.slug).length).map(x => ({
      slug: x.slug, titulo: x.titulo, corto: x.corto, url: `${SITE_URL}/blog/${x.slug}/`, productos: g.get(x.slug).length,
      foto: (g.get(x.slug).find(p => p.images[0]) || {}).images?.[0] || null,
    })))(repartir(ctx.products)),
  };
}

// ======================= BLOG DE GUÍAS =======================
const FOOTER = `<footer class="footer">
  <div>
    <span class="brand-name">Tienda Optimus <b>Cars</b></span>
    <p>La tienda en línea de <a class="wa-link" href="${MAIN_URL}/">Optimus Cars SPA</a> · Santiago de Chile.</p>
  </div>
  <div>
    <p><b>Atención y pedidos por WhatsApp</b></p>
    <a class="wa-link" href="https://wa.me/${WA}" target="_blank" rel="noopener">+56 9 4539 8710</a>
  </div>
  <p class="footer-id">Vende: <b>Optimus Cars SPA</b> · Eduardo Matte 1998, Santiago, Chile · WhatsApp +56 9 4539 8710 · Sitio protegido con HTTPS</p>
  <nav class="footer-legal" aria-label="Información de la tienda">
    <a href="/quienes-somos/">Quiénes somos</a>
    <a href="/contacto/">Contacto</a>
    <a href="/politica-de-envios/">Envíos</a>
    <a href="/cambios-y-devoluciones/">Cambios y devoluciones</a>
    <a href="/politica-de-privacidad/">Privacidad</a>
    <a href="/politica-de-cookies/">Cookies</a>
  </nav>
</footer>`;
const TOPBAR = `<header class="topbar">
  ${LOGO}
  <a class="top-flotas" href="https://optimuscars.cl/flotas-y-mineria/" data-evento="tienda_flotas" title="Empresas y Flotas: convenios para flotas corporativas, minería y leasing">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>
    Flotas
  </a>
  <div class="topbar-actions">
    <a class="top-link" href="/#catalogo">Catálogo</a>
    <a class="top-link" href="/blog/">Guías</a>
    <a class="top-link top-main" href="${MAIN_URL}/" aria-label="Ir al sitio principal optimuscars.cl">Optimuscars.cl</a>
  </div>
</header>`;
const ASSETS = '<link rel="stylesheet" href="/blog.css?v=202611231200">';

/** Definición de un producto: su propia descripción o, si no tiene, la del glosario. */
export function definicionDe(p) {
  const primero = String(p.longDesc || p.shortDesc || '').split(/\n{2,}/).map(clean).find(t => t.length >= 60);
  if (primero) return cut(primero, 300);
  const t = terminoDe(p);
  return t ? t[2] : 'Accesorio para tu vehículo disponible en Tienda Optimus Cars, con instalación en Santiago y despacho a todo Chile.';
}

export function blogIndexPage(ctx) {
  const grupos = repartir(ctx.products);
  const url = `${SITE_URL}/blog/`;
  const title = `Guías de productos para tu auto y camioneta | ${STORE}`;
  const desc = 'Guías de Tienda Optimus Cars: qué es cada accesorio, para qué sirve y cuánto cuesta. Pisos 5D, protección de tolva, pisaderas, defensas, audio, seguridad y más.';
  const ld = {
    '@context': 'https://schema.org', '@type': 'Blog', '@id': url + '#blog', url, name: `Guías de ${STORE}`, inLanguage: 'es-CL',
    publisher: { '@id': SITE_URL + '/#tienda' },
    blogPost: GUIAS.filter(g => grupos.get(g.slug).length).map(g => ({ '@type': 'BlogPosting', headline: g.titulo, url: `${SITE_URL}/blog/${g.slug}/` })),
  };
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Optimus Cars', item: MAIN_URL + '/' },
    { '@type': 'ListItem', position: 2, name: STORE, item: SITE_URL + '/' },
    { '@type': 'ListItem', position: 3, name: 'Guías', item: url } ] };
  return `${head({ title, desc, url, image: SITE_URL + '/img/banner/bannerprincipal.webp', type: 'website', extra: ASSETS + '\n' + jsonLd(ld) + '\n' + jsonLd(bc) })}
<body class="pp bl">
${TOPBAR}
<nav class="pp-crumbs" aria-label="Ruta"><a href="${MAIN_URL}/">Optimus Cars</a> › <a href="/">Tienda</a> › <span>Guías</span></nav>
<main class="bl-main">
  <header class="bl-hero">
    <h1>Guías de productos</h1>
    <p>Qué es cada accesorio, para qué sirve y cuánto cuesta. Elige un grupo y encuentra la definición de cada producto, con su foto y el link a su ficha. ¿Buscas un servicio del taller? Visita <a href="${MAIN_URL}/">optimuscars.cl</a>.</p>
  </header>
  <div class="bl-grid">
  ${GUIAS.filter(g => grupos.get(g.slug).length).map(g => { const ps = grupos.get(g.slug); const img = (ps.find(p => p.images[0]) || {}).images?.[0]; return `
    <a class="bl-card" href="/blog/${g.slug}/">
      ${img ? `<img src="${esc(img)}" alt="${esc(g.corto)}" loading="lazy" width="400" height="400">` : ''}
      <span class="bl-card-body"><b>${esc(g.titulo)}</b><span>${esc(cut(g.intro[0], 150))}</span><em>${ps.length} producto${ps.length === 1 ? '' : 's'} definidos →</em></span>
    </a>`; }).join('')}
  </div>
</main>
${FOOTER}
<script src="/asesor.js?v=202611231200" defer></script>
<script src="/perfiles-modal.js?v=202611231200" data-flotantes="1" defer></script>
</body>
</html>
`;
}

export function blogGuidePage(ctx, slug) {
  const g = GUIAS.find(x => x.slug === slug);
  if (!g) return null;
  const ps = repartir(ctx.products).get(slug);
  if (!ps.length) return null;
  const url = `${SITE_URL}/blog/${slug}/`;
  const img = (ps.find(p => p.images[0]) || {}).images?.[0] || SITE_URL + '/icon-512.png';
  const terminos = GLOSARIO.filter(([re]) => ps.some(p => terminoDe(p) && terminoDe(p)[0] === re));
  const hoy = new Date().toISOString().slice(0, 10);
  const article = {
    '@context': 'https://schema.org', '@type': 'Article', headline: g.titulo, description: g.descripcion, url,
    image: ogImageOf(img), inLanguage: 'es-CL', dateModified: hoy, datePublished: '2026-11-20',
    author: { '@type': 'Organization', name: 'Optimus Cars SPA', url: MAIN_URL + '/' },
    publisher: { '@id': SITE_URL + '/#tienda' }, mainEntityOfPage: url,
  };
  const set = {
    '@context': 'https://schema.org', '@type': 'DefinedTermSet', '@id': url + '#definiciones', name: `Definiciones: ${g.corto}`, url,
    hasDefinedTerm: [
      ...terminos.map(([, nombre, def]) => ({ '@type': 'DefinedTerm', name: nombre, description: def, inDefinedTermSet: url + '#definiciones' })),
      ...ps.map(p => ({ '@type': 'DefinedTerm', name: ctx.displayName[p.id], termCode: codigoOf(p), description: definicionDe(p), url: urlOf(p), inDefinedTermSet: url + '#definiciones' })),
    ],
  };
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Optimus Cars', item: MAIN_URL + '/' },
    { '@type': 'ListItem', position: 2, name: STORE, item: SITE_URL + '/' },
    { '@type': 'ListItem', position: 3, name: 'Guías', item: SITE_URL + '/blog/' },
    { '@type': 'ListItem', position: 4, name: g.corto, item: url } ] };
  const otras = GUIAS.filter(x => x.slug !== slug);
  return `${head({ title: `${g.titulo} | ${STORE}`, desc: g.descripcion, url, image: img, type: 'article', extra: ASSETS + '\n' + [article, set, bc].map(jsonLd).join('\n') })}
<body class="pp bl">
${TOPBAR}
<nav class="pp-crumbs" aria-label="Ruta"><a href="${MAIN_URL}/">Optimus Cars</a> › <a href="/">Tienda</a> › <a href="/blog/">Guías</a> › <span>${esc(g.corto)}</span></nav>
<main class="bl-main">
  <article>
    <header class="bl-hero">
      <h1>${esc(g.titulo)}</h1>
      ${g.intro.map(t => `<p>${esc(t)}</p>`).join('')}
    </header>

    <aside class="bl-servicios" aria-label="Servicios relacionados">
      <b>Servicios relacionados en optimuscars.cl</b>
      <ul>${g.links.map(([u, t]) => `<li><a href="${esc(u)}">${esc(t)} ↗</a></li>`).join('')}
        <li><a href="${MAIN_URL}/">Optimus Cars SPA — estética automotriz en Santiago ↗</a></li></ul>
    </aside>

    ${terminos.length ? `<section class="bl-glosario"><h2>Glosario: qué es cada cosa</h2><dl>${terminos.map(([, n, d]) => `<dt>${esc(n)}</dt><dd>${esc(d)}</dd>`).join('')}</dl></section>` : ''}

    <section class="bl-productos">
      <h2>${ps.length} producto${ps.length === 1 ? '' : 's'}: definición y precio</h2>
      ${ps.map(p => `
      <div class="bl-prod" id="${esc(p.id)}">
        <a class="bl-prod-img" href="/producto/${esc(p.id)}/"><img src="${esc(p.images[0] || '/icon-192.png')}" alt="${esc(ctx.displayName[p.id])}" loading="lazy" width="160" height="160"></a>
        <div>
          <h3><a href="/producto/${esc(p.id)}/">${esc(ctx.displayName[p.id])}</a></h3>
          <p class="bl-meta">Código ${esc(codigoOf(p))} · <b>${esc(p.price != null ? clp(p.price) : 'Precio a consultar')}</b></p>
          <p>${esc(definicionDe(p))}</p>
          <a class="bl-ver" href="/producto/${esc(p.id)}/">Ver fotos, ficha y comprar →</a>
        </div>
      </div>`).join('')}
    </section>

    <section class="bl-cta">
      <h2>¿Necesitas instalación o asesoría?</h2>
      <p>En <a href="${MAIN_URL}/">Optimus Cars</a> instalamos en nuestro taller de Santiago o <a href="${MAIN_URL}/servicio-a-domicilio">a domicilio</a>. Escríbenos y te ayudamos a elegir.</p>
      <a class="btn btn-wa" href="https://wa.me/${WA}?text=${encodeURIComponent('Hola! Leí la guía "' + g.corto + '" en Tienda Optimus Cars y quiero asesoría.')}" target="_blank" rel="noopener">Consultar por WhatsApp</a>
    </section>
  </article>

  <nav class="bl-otras" aria-label="Otras guías"><h2>Otras guías</h2><ul>${otras.map(x => `<li><a href="/blog/${x.slug}/">${esc(x.corto)}</a></li>`).join('')}</ul></nav>
</main>
${FOOTER}
<script src="/asesor.js?v=202611231200" defer></script>
<script src="/perfiles-modal.js?v=202611231200" data-flotantes="1" defer></script>
</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// Feed de productos para Google Merchant Center (fichas gratuitas de Google Shopping).
// RSS 2.0 con el espacio de nombres g:. Solo productos físicos con precio: Google exige precio y
// no admite servicios (carga de aire, grabado de patente, reparaciones, programación de llaves...).
// Precio, título y enlace son los mismos de la ficha /producto/<id>/ (Google exige que coincidan).
// ---------------------------------------------------------------------------
const NO_ES_PRODUCTO = /\b(carga de aire|reparaci[oó]n|programaci[oó]n|grabado|copia de llave|ventas e instalaciones|instalaci[oó]n|l[aá]mina de seguridad)\b/i;
export const enFeed = p => p.price != null && p.price > 0 && (p.images || []).length > 0 && !NO_ES_PRODUCTO.test(p.name || '');
const xml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
export function merchantFeed(ctx) {
  const items = ctx.products.filter(enFeed).map(p => {
    const nombre = ctx.displayName[p.id];
    const desc = clean(p.longDesc || p.shortDesc || '') || `${nombre}. ${STORE}: instalación en Santiago y despacho a todo Chile.`;
    const cat = (p.categories || [])[0];
    const marca = /calce perfecto|protector de cabina/i.test(p.name) ? 'Trexon' : 'Optimus Cars';
    const extras = (p.images || []).slice(1, 10).map(u => `      <g:additional_image_link>${xml(u)}</g:additional_image_link>`).join('\n');
    return `    <item>
      <g:id>${xml(codigoOf(p))}</g:id>
      <g:title>${xml(nombre.slice(0, 150))}</g:title>
      <g:description>${xml(desc.slice(0, 4990))}</g:description>
      <g:link>${xml(urlOf(p))}</g:link>
      <g:image_link>${xml(p.images[0])}</g:image_link>
${extras ? extras + '\n' : ''}      <g:availability>in_stock</g:availability>
      <g:price>${Math.round(p.price)} CLP</g:price>
      <g:condition>new</g:condition>
      <g:brand>${xml(marca)}</g:brand>
      <g:identifier_exists>no</g:identifier_exists>
      <g:product_type>${xml(['Accesorios para autos y camionetas', ctx.catName[cat] || cat].filter(Boolean).join(' > '))}</g:product_type>
      <g:google_product_category>Vehicles &amp; Parts &gt; Vehicle Parts &amp; Accessories</g:google_product_category>
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${xml(STORE)}</title>
    <link>${SITE_URL}/</link>
    <description>Catálogo de ${xml(STORE)} (Optimus Cars SPA, Santiago de Chile) para Google Merchant Center.</description>
${items.join('\n')}
  </channel>
</rss>
`;
}

/** Código de tienda del Perfil de Empresa de Google (taller Eduardo Matte 1998). Debe coincidir exactamente. */
export const STORE_CODE = 'OPTIMUS-STGO';
/** Feed de inventario local (Merchant Center → inventario local): mismos productos e IDs del feed principal,
 *  disponibles en el taller de Santiago. */
export function localInventoryFeed(ctx, storeCode = STORE_CODE) {
  const items = ctx.products.filter(enFeed).map(p => `    <item>
      <g:store_code>${xml(storeCode)}</g:store_code>
      <g:id>${xml(codigoOf(p))}</g:id>
      <g:availability>in_stock</g:availability>
      <g:price>${Math.round(p.price)} CLP</g:price>
    </item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${xml(STORE)} · inventario local</title>
    <link>${SITE_URL}/</link>
    <description>Inventario disponible en el taller de Optimus Cars SPA, Eduardo Matte 1998, Santiago.</description>
${items.join('\n')}
  </channel>
</rss>
`;
}

// ======================= PÁGINAS INSTITUCIONALES Y LEGALES =======================
export { PAGINAS_LEGALES };
export function legalPage(pg) {
  const url = `${SITE_URL}/${pg.slug}/`;
  const ld = { '@context': 'https://schema.org', '@type': pg.tipo, '@id': url + '#pagina', url, name: pg.nombre, inLanguage: 'es-CL',
    dateModified: ACTUALIZADO, isPartOf: { '@id': SITE_URL + '/#tienda' }, publisher: { '@id': MAIN_URL + '/#negocio' } };
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Optimus Cars', item: MAIN_URL + '/' },
    { '@type': 'ListItem', position: 2, name: STORE, item: SITE_URL + '/' },
    { '@type': 'ListItem', position: 3, name: pg.nombre, item: url } ] };
  const fecha = new Date(ACTUALIZADO + 'T12:00:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
  return `${head({ title: pg.title, desc: pg.desc, url, image: SITE_URL + '/img/banner/bannerprincipal.webp', type: 'website', extra: ASSETS + '\n' + jsonLd(ld) + '\n' + jsonLd(bc) })}
<body class="pp bl">
${TOPBAR}
<nav class="pp-crumbs" aria-label="Ruta"><a href="${MAIN_URL}/">Optimus Cars</a> › <a href="/">Tienda</a> › <span>${esc(pg.nombre)}</span></nav>
<main class="bl-main lg-main">
  <header class="bl-hero"><h1>${esc(pg.nombre)}</h1><p class="lg-fecha">Última actualización: ${fecha}</p></header>
  <article class="lg-texto">${pg.html}
  </article>
  <nav class="bl-otras" aria-label="Información de la tienda"><h2>Más información</h2><ul>
    ${PAGINAS_LEGALES.filter(o => o.slug !== pg.slug).map(o => `<li><a href="/${o.slug}/">${esc(o.nombre)}</a></li>`).join('\n    ')}
  </ul></nav>
</main>
${FOOTER}
<script src="/asesor.js?v=202611231200" defer></script>
<script src="/perfiles-modal.js?v=202611231200" data-flotantes="1" defer></script>
</body>
</html>
`;
}

// ======================= RESEÑAS DE PRODUCTOS =======================
const fechaCorta = f => { const d = new Date(String(f).replace(' ', 'T') + 'Z'); return isNaN(d) ? '' : d.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }); };
/** Estrellas (llenas, media y vacías) para un promedio de 1 a 5. */
export function estrellas(v) {
  const n = Math.round(v * 2) / 2;
  return `<span class="stars" aria-label="${v.toFixed(1).replace('.', ',')} de 5 estrellas">${[1, 2, 3, 4, 5].map(i => `<i class="${n >= i ? 'on' : n >= i - 0.5 ? 'half' : ''}">★</i>`).join('')}</span>`;
}
/** Sección de reseñas de la ficha: resumen, reseñas aprobadas y formulario (moderado). */
function seccionResenas(p, nombre, resenas) {
  const prom = resenas.length ? resenas.reduce((a, r) => a + r.rating, 0) / resenas.length : 0;
  const dist = [5, 4, 3, 2, 1].map(n => [n, resenas.filter(r => r.rating === n).length]);
  return `<section class="pp-resenas" id="resenas" aria-labelledby="resenas-titulo">
  <h2 id="resenas-titulo">Reseñas de clientes</h2>
  ${resenas.length ? `<div class="rs-resumen">
    <div class="rs-prom"><b>${prom.toFixed(1).replace('.', ',')}</b>${estrellas(prom)}<span>${resenas.length} reseña${resenas.length === 1 ? '' : 's'}</span></div>
    <ul class="rs-dist">${dist.map(([n, c]) => `<li><span>${n} ★</span><i style="--p:${resenas.length ? Math.round(c / resenas.length * 100) : 0}%"></i><span>${c}</span></li>`).join('')}</ul>
  </div>
  <ol class="rs-lista">${resenas.map(r => `
    <li class="rs-item">
      <div class="rs-cab">${estrellas(r.rating)} <b>${esc(r.nombre)}</b>${r.comuna ? ` · ${esc(r.comuna)}` : ''}${r.verificada ? ' <span class="rs-ver">✓ Compra verificada</span>' : ''}</div>
      <p>${esc(r.texto)}</p>
      <time datetime="${esc(String(r.created_at).slice(0, 10))}">${fechaCorta(r.created_at)}</time>
      ${r.respuesta ? `<div class="rs-resp"><b>Respuesta de Optimus Cars:</b> ${esc(r.respuesta)}</div>` : ''}
    </li>`).join('')}
  </ol>` : `<p class="rs-vacio">Este producto aún no tiene reseñas. ¿Lo compraste o lo instalaste con nosotros? Cuéntanos tu experiencia.</p>`}
  <details class="rs-form-box"${resenas.length ? '' : ' open'}>
    <summary>Escribir una reseña</summary>
    <form class="rs-form" id="resenaForm" data-sku="${esc(p.id)}" novalidate>
      <fieldset class="rs-estrellas"><legend>Tu calificación *</legend>
        ${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="rating" id="rs${n}" value="${n}"><label for="rs${n}" title="${n} estrella${n === 1 ? '' : 's'}">★</label>`).join('')}
      </fieldset>
      <label>Tu nombre *<input name="nombre" maxlength="60" autocomplete="given-name" required></label>
      <label>Comuna o ciudad<input name="comuna" maxlength="60" autocomplete="address-level2"></label>
      <label>Tu reseña sobre ${esc(nombre)} *<textarea name="texto" rows="4" maxlength="1000" required></textarea></label>
      <input class="rs-trampa" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="btn btn-primary" type="submit">Enviar reseña</button>
      <p class="rs-nota">Revisamos cada reseña antes de publicarla (sin enlaces ni datos personales). Al enviarla aceptas nuestra <a href="/politica-de-privacidad/">política de privacidad</a>.</p>
      <p class="rs-msg" role="status" hidden></p>
    </form>
  </details>
</section>`;
}
/** Feed de reseñas de productos para Google Merchant Center (esquema Product Reviews 2.3). */
export function reviewsFeed(ctx, resenas) {
  const xmlEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  const porId = Object.fromEntries(ctx.products.map(p => [p.id, p]));
  const items = resenas.filter(r => porId[r.sku]).map(r => {
    const p = porId[r.sku];
    return `    <review>
      <review_id>${r.id}</review_id>
      <reviewer><name>${xmlEsc(r.nombre)}</name></reviewer>
      <review_timestamp>${xmlEsc(String(r.created_at).replace(' ', 'T'))}Z</review_timestamp>
      <content>${xmlEsc(r.texto)}</content>
      <review_url type="singleton">${xmlEsc(urlOf(p))}#resenas</review_url>
      <ratings><overall min="1" max="5">${r.rating}</overall></ratings>
      <products><product>
        <product_ids><skus><sku>${xmlEsc(codigoOf(p))}</sku></skus><brands><brand>${xmlEsc(/calce perfecto|protector de cabina/i.test(p.name) ? 'Trexon' : 'Optimus Cars')}</brand></brands></product_ids>
        <product_name>${xmlEsc(ctx.displayName[p.id])}</product_name>
        <product_url>${xmlEsc(urlOf(p))}</product_url>
      </product></products>
      <is_spam>false</is_spam>
      <collection_method>unsolicited</collection_method>
    </review>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.google.com/shopping/reviews/schema/product/2.3/product_reviews.xsd">
  <version>2.3</version>
  <aggregator><name>${STORE}</name></aggregator>
  <publisher><name>${STORE}</name><favicon>${SITE_URL}/favicon-32.png</favicon></publisher>
  <reviews>
${items.join('\n')}
  </reviews>
</feed>
`;
}
