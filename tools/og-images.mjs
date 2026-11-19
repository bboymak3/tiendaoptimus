#!/usr/bin/env node
// ============================================================
// og-images.mjs — versión JPG (1200×630) de cada foto de producto para las
// vistas previas de WhatsApp, Facebook, etc. (WhatsApp no muestra WebP de forma fiable).
//
// Por cada foto https://fotos.optimuscars.cl/<nombre>.webp crea en R2
// <nombre>.og.jpg (fondo blanco, foto centrada). Las fichas usan esa
// imagen en og:image. El panel /admin las crea solo al subir fotos nuevas;
// este script es para las fotos existentes.
//
// Uso: CLOUDFLARE_API_TOKEN=... node tools/og-images.mjs [--force]
// ============================================================
import sharp from 'sharp';

const ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID || '6fc12c9a89723c0039cf189380c0b02f';
const DB = process.env.CLOUDFLARE_D1_ID || '678b4adc-232d-43db-86ec-230828268161';
const BUCKET = 'optimus';
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const FORCE = process.argv.includes('--force');
if (!TOKEN) { console.error('Falta CLOUDFLARE_API_TOKEN'); process.exit(1); }
const H = { Authorization: `Bearer ${TOKEN}` };
const API = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}`;

async function d1(sql, params = []) {
  const r = await fetch(`${API}/d1/database/${DB}/query`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ sql, params }) });
  const j = await r.json(); if (!j.success) throw new Error(JSON.stringify(j.errors));
  return j.result[0].results;
}
async function existentes() {
  const keys = new Set(); let cursor = '';
  do {
    const r = await (await fetch(`${API}/r2/buckets/${BUCKET}/objects?per_page=1000${cursor ? '&cursor=' + cursor : ''}`, { headers: H })).json();
    for (const o of r.result || []) keys.add(o.key);
    cursor = r.result_info?.is_truncated ? r.result_info.cursor : '';
  } while (cursor);
  return keys;
}

const filas = await d1("SELECT imagen_url, imagen_url_2, imagen_url_3 FROM sgc_tie_Productos WHERE tenant_id = 37");
const fotos = [...new Set(filas.flatMap(f => [f.imagen_url, f.imagen_url_2, f.imagen_url_3]))]
  .filter(u => /^https:\/\/fotos\.optimuscars\.cl\/[^/]+\.(webp|jpg|png)$/.test(u || ''));
const hay = await existentes();
let hechas = 0, saltadas = 0;
for (const url of fotos) {
  const key = url.split('/').pop();
  const og = key.replace(/\.(webp|jpg|png)$/, '.og.jpg');
  if (!FORCE && hay.has(og)) { saltadas++; continue; }
  const src = await fetch(`${API}/r2/buckets/${BUCKET}/objects/${encodeURIComponent(key)}`, { headers: H });
  if (!src.ok) { console.warn('[falta]', key); continue; }
  const jpg = await sharp(Buffer.from(await src.arrayBuffer()))
    .resize(1200, 630, { fit: 'contain', background: '#ffffff' })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  const up = await fetch(`${API}/r2/buckets/${BUCKET}/objects/${encodeURIComponent(og)}`, {
    method: 'PUT', headers: { ...H, 'Content-Type': 'image/jpeg' }, body: jpg,
  });
  if (!up.ok) throw new Error(`No se pudo subir ${og}: ${up.status} ${await up.text()}`);
  hechas++;
  if (hechas % 25 === 0) console.log(`   ... ${hechas}`);
}
console.log(`[ok] ${hechas} vistas previas JPG creadas, ${saltadas} ya existían (${fotos.length} fotos)`);
