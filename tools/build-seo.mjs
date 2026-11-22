#!/usr/bin/env node
// ============================================================
// build-seo.mjs — páginas estáticas de RESPALDO de la tienda.
//
// En producción las fichas, el sitemap y el catálogo salen en vivo de la
// base de datos D1 (functions/_middleware.js + panel /admin). Este script
// genera la misma salida desde site/products.json para que la tienda siga
// funcionando aunque la base de datos no responda. Las plantillas están en
// lib/render.mjs (compartidas con las Functions).
//
// Uso: node tools/build-seo.mjs
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepare, productPage, homeJsonLd, sitemapXml, catalogoLite, SITE_URL, GUIAS, blogIndexPage, blogGuidePage, merchantFeed, localInventoryFeed } from '../lib/render.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SITE = path.join(ROOT, 'site');

const r2cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'r2-base.json'), 'utf8'));
const OLD_BASES = [r2cfg.r2Base, r2cfg.base].filter(Boolean).map(s => s.replace(/\/$/, ''));
const IMG_BASE = String(r2cfg.publicBase || r2cfg.r2Base).replace(/\/$/, '');

// ---------- datos (fotos con el dominio propio) ----------
const data = JSON.parse(fs.readFileSync(path.join(SITE, 'products.json'), 'utf8'));
const fixImg = u => {
  let s = String(u || '');
  for (const b of OLD_BASES) if (s.startsWith(b + '/')) s = IMG_BASE + s.slice(b.length);
  return s;
};
for (const p of data.products) p.images = (p.images || []).map(fixImg);
fs.writeFileSync(path.join(SITE, 'products.json'), JSON.stringify(data));
fs.writeFileSync(path.join(SITE, 'data.js'), 'window.__PRODUCTS__ = ' + JSON.stringify(data) + ';\n');

const ctx = prepare(data);
const today = new Date().toISOString().slice(0, 10);

// ---------- fichas ----------
const outDir = path.join(SITE, 'producto');
fs.rmSync(outDir, { recursive: true, force: true });
for (const p of ctx.products) {
  const dir = path.join(outDir, p.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), productPage(ctx, p));
}

// ---------- blog de guías ----------
const blogDir = path.join(SITE, 'blog');
fs.rmSync(blogDir, { recursive: true, force: true });
fs.mkdirSync(blogDir, { recursive: true });
fs.writeFileSync(path.join(blogDir, 'index.html'), blogIndexPage(ctx));
for (const g of GUIAS) {
  const html = blogGuidePage(ctx, g.slug);
  if (!html) continue;
  fs.mkdirSync(path.join(blogDir, g.slug), { recursive: true });
  fs.writeFileSync(path.join(blogDir, g.slug, 'index.html'), html);
}

// ---------- JSON-LD del inicio ----------
const idxPath = path.join(SITE, 'index.html');
let idx = fs.readFileSync(idxPath, 'utf8');
const re = /<!-- SEO:JSONLD -->[\s\S]*?<!-- \/SEO:JSONLD -->/;
if (!re.test(idx)) throw new Error('index.html no tiene los marcadores <!-- SEO:JSONLD -->');
idx = idx.replace(re, () => `<!-- SEO:JSONLD -->\n${homeJsonLd(ctx)}\n<!-- /SEO:JSONLD -->`);
fs.writeFileSync(idxPath, idx);

// ---------- sitemap, robots y catálogo para optimuscars.cl ----------
fs.writeFileSync(path.join(SITE, 'sitemap.xml'), sitemapXml(ctx, today));
fs.writeFileSync(path.join(SITE, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n# Autoriza al sitemap de optimuscars.cl (misma empresa) a listar URLs de esta tienda (sitemaps.org: envío entre hosts)\nSitemap: https://optimuscars.cl/sitemap.xml\n`);
fs.writeFileSync(path.join(SITE, 'merchant-feed.xml'), merchantFeed(ctx));
fs.writeFileSync(path.join(SITE, 'local-inventory.xml'), localInventoryFeed(ctx));
await import('./paginas-legales.mjs'); // quiénes somos, contacto y políticas // respaldo estático del feed de Merchant Center
fs.writeFileSync(path.join(SITE, 'catalogo-optimuscars.json'), JSON.stringify(catalogoLite(ctx, today), null, 1));

console.log(`[ok] ${ctx.products.length} fichas de respaldo en site/producto/, fotos en ${IMG_BASE}`);
