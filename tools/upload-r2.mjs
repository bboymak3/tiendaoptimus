/**
 * upload-r2.mjs — Sube todas las fotos del catálogo al bucket R2 "optimus".
 * Requiere env: CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID (no hardcodear tokens).
 * Uso:  node tools/upload-r2.mjs
 * Deja escrito tools/r2-base.json con la URL pública base (r2.dev) para que
 * el catálogo y el bot apunten a R2.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SHOP = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(SHOP, 'site');
const BUCKET = 'optimus';

const cat = JSON.parse(readFileSync(join(SITE, 'products.json'), 'utf8'));
const products = cat.products || cat;

/* rutas locales únicas -> clave plana (basename, ya es SEO único) */
const jobs = new Map();
for (const p of products) {
  for (const src of p.images || []) {
    const key = src.replace(/^\/+/, '').split('/').pop();
    if (!key || jobs.has(key)) continue;
    const local = join(SITE, src.replace(/^\/+/, ''));
    if (!existsSync(local)) { console.warn(`FALTA: ${src}`); continue; }
    jobs.set(key, local);
  }
}
// banner hero también
const bannerLocal = join(SITE, 'img', 'banner', 'bannerprincipal.webp');
if (existsSync(bannerLocal)) jobs.set('banner/bannerprincipal.webp', bannerLocal);

console.log(`a subir: ${jobs.size} archivos`);

const ACC = process.env.CLOUDFLARE_ACCOUNT_ID;
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const H = { Authorization: 'Bearer ' + TOKEN };

/* Subida directa vía REST API de R2 (PUT /objects/{key} con cuerpo binario) */
let ok = 0, fail = 0;
const failures = [];
for (const [key, local] of jobs) {
  try {
    const body = readFileSync(local);
    const r = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${ACC}/r2/buckets/${BUCKET}/objects/${encodeURIComponent(key)}`,
      { method: 'PUT', headers: { ...H, 'Content-Type': 'image/webp' }, body }
    );
    const j = await r.json().catch(() => null);
    if (r.ok && (!j || j.success !== false)) {
      ok++;
      if (ok % 25 === 0) console.log(`  ${ok}/${jobs.size}...`);
    } else {
      fail++;
      failures.push(key);
      console.error(`ERROR ${key} [${r.status}]: ${JSON.stringify((j && j.errors) || j).slice(0, 150)}`);
    }
  } catch (e) {
    fail++;
    failures.push(key);
    console.error(`ERROR ${key}: ${String(e.message || e).slice(0, 200)}`);
  }
}
console.log(`subidos: ${ok}, fallidos: ${fail}`);
if (failures.length) console.log('fallidos:', failures.join(', '));

/* descubrir/activar dominio público r2.dev */
let pub = null;
try {
  const g = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/r2/buckets/${BUCKET}/domains/managed`, { headers: H });
  const gb = await g.json();
  pub = gb.result && (gb.result.domain || (gb.result.enabled && gb.result.domain));
  if (!pub) {
    const p = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/r2/buckets/${BUCKET}/domains/managed`, {
      method: 'PUT', headers: H, body: JSON.stringify({ enabled: true })
    });
    const pb = await p.json();
    pub = pb.result && pb.result.domain;
  }
} catch (e) { console.error('r2.dev:', String(e).slice(0, 200)); }

if (pub) {
  const base = `https://${pub.replace(/^https?:\/\//, '')}`;
  writeFileSync(join(SHOP, 'tools', 'r2-base.json'), JSON.stringify({ bucket: BUCKET, base }, null, 2));
  console.log(`URL pública base: ${base}`);
} else {
  console.log('no se obtuvo dominio r2.dev — revisar manualmente en dashboard');
}
