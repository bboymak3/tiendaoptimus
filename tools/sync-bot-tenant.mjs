#!/usr/bin/env node
// ============================================================
// sync-bot-tenant.mjs
// Sincroniza shop/site/products.json (166 productos) hacia la
// base D1 "citas" del proyecto Cloudflare Pages "sgc-tienda"
// (bot de pedidos con IA), en un tenant propio para
// "Tienda Optimus Cars".
//
// MODO DE USO:
//   1) Exporta el token SIN escribirlo en archivos:
//        PowerShell:  $env:CLOUDFLARE_API_TOKEN = "<token>"
//   2) Dry-run (no escribe nada, muestra lo que haría):
//        node shop\tools\sync-bot-tenant.mjs
//   3) Ejecución real (INSERT/UPDATE en D1):
//        node shop\tools\sync-bot-tenant.mjs --execute
//      Opcional: --enable-bot  -> deja bot_enabled='true' para el tenant
//
// Variables de entorno opcionales:
//   CLOUDFLARE_API_TOKEN   (requerido al ejecutar con --execute)
//   CLOUDFLARE_ACCOUNT_ID  (default: cuenta del dueño)
//   CLOUDFLARE_D1_ID       (default: base "citas")
//   TENANT_SLUG            (default: optimus-cars)
//   TENANT_NAME            (default: Tienda Optimus Cars)
//   R2_BASE                (default: shop/tools/r2-base.json o R2_BASE_PLACEHOLDER/)
//   WHATSAPP_NUMBER        (default: 56945398710)
//
// NOTAS IMPORTANTES (descubrimiento previo):
//   - El tenant id=2 YA ESTÁ OCUPADO ("Barbería Don Juan Test"),
//     por lo que este script NO asume id=2: busca el tenant por slug
//     y si no existe lo INSERTA, tomando el id real que devuelve D1.
//   - idempotente: los productos se casan por (tenant_id, sku);
//     sku = product.id del products.json. Re-ejecutar no duplica.
//   - imagen_url = R2_BASE + clave de archivo, donde la clave es la
//     ruta relativa de la imagen SIN el prefijo /img/
//     (ej: "alarma-eltel/1.webp"). Esto evita colisiones porque los
//     productos comparten nombres de archivo genéricos ("1.webp").
//     Si tu bucket R2 es plano, sube preservando esas carpetas o
//     ajusta la función r2Key() abajo.
// ============================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOP_ROOT = path.resolve(__dirname, '..');           // ...\shop
const PROJECT_ROOT = path.resolve(SHOP_ROOT, '..');        // carpeta de trabajo

// ---------- Configuración ----------
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || '6fc12c9a89723c0039cf189380c0b02f';
const DB_ID = process.env.CLOUDFLARE_D1_ID || '678b4adc-232d-43db-86ec-230828268161';
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const TENANT_SLUG = (process.env.TENANT_SLUG || 'optimus-cars').trim().toLowerCase();
const TENANT_NAME = (process.env.TENANT_NAME || 'Tienda Optimus Cars').trim();
const WHATSAPP_NUMBER = process.env.WHATSAPP_NUMBER || '56945398710';

const EXECUTE = process.argv.includes('--execute');
const ENABLE_BOT = process.argv.includes('--enable-bot');

// R2_BASE: env > shop/tools/r2-base.json > placeholder
function resolveR2Base() {
  if (process.env.R2_BASE) return ensureSlash(process.env.R2_BASE);
  const cfgPath = path.join(SHOP_ROOT, 'tools', 'r2-base.json');
  if (fs.existsSync(cfgPath)) {
    try {
      const j = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (j.publicBase || j.r2Base) return ensureSlash(String(j.publicBase || j.r2Base));
    } catch (e) {
      console.warn(`[warn] No se pudo leer ${cfgPath}: ${e.message}`);
    }
  }
  return 'R2_BASE_PLACEHOLDER/';
}
function ensureSlash(s) { return s.endsWith('/') ? s : s + '/'; }

const R2_BASE = resolveR2Base();

// ---------- API D1 (REST) ----------
const API_BASE = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/d1/database/${DB_ID}/query`;

async function d1(sql, params = []) {
  if (!TOKEN) throw new Error('Falta CLOUDFLARE_API_TOKEN en el entorno.');
  const res = await fetch(API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql, params }),
  });
  const j = await res.json();
  if (!j.success) {
    throw new Error(`D1 error: ${JSON.stringify(j.errors)} (sql: ${sql.slice(0, 80)}...)`);
  }
  return j.result[0]?.results || [];
}

// ---------- Helpers ----------
// Clave R2 = nombre de archivo plano (basename).
// El bucket "optimus" se sube con claves planas (los 223 nombres SEO son
// únicos), y las imágenes del catálogo pueden ser rutas locales (/img/seo/…)
// o URLs absolutas de R2 — en ambos casos la clave es el último segmento.
function r2Key(imagePath) {
  const p = String(imagePath || '').split('?')[0];
  const last = p.substring(p.lastIndexOf('/') + 1);
  return decodeURIComponent(last);
}

function categoriaNombre(prod, catIndex) {
  const first = (prod.categories || [])[0];
  if (!first) return 'General';
  const cat = catIndex[first];
  return (cat && cat.name) ? cat.name : first;
}

async function runInBatches(items, size, fn) {
  for (let i = 0; i < items.length; i += size) {
    const batch = items.slice(i, i + size);
    await Promise.all(batch.map(fn));
    console.log(`   ... ${Math.min(i + size, items.length)}/${items.length}`);
  }
}

// ---------- Tenant ----------
// Mecanismo descubierto en _worker.js (handleCreateTenant):
//   INSERT INTO tenants (slug, business_name, rubro, status, ai_provider, pais, timezone)
//   + sgc_tie_Config (una fila por clave, UNIQUE(tenant_id, clave))
//   + sgc_tie_Categorias por defecto
async function ensureTenant() {
  const existing = await d1('SELECT id, slug, business_name FROM tenants WHERE slug = ?', [TENANT_SLUG]);
  if (existing.length > 0) {
    const t = existing[0];
    console.log(`[tenant] Ya existe: id=${t.id} slug=${t.slug} "${t.business_name}"`);
    return t.id;
  }

  if (!EXECUTE) {
    console.log(`[tenant] (dry-run) Se INSERTARÍA: slug="${TENANT_SLUG}" name="${TENANT_NAME}"`);
    return null;
  }

  const res = await fetch(API_BASE, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sql: 'INSERT INTO tenants (slug, business_name, rubro, status, ai_provider, pais, timezone) VALUES (?, ?, ?, ?, ?, ?, ?)',
      params: [TENANT_SLUG, TENANT_NAME, 'autolavado', 'approved', 'cloudflare', 'CL', 'America/Santiago'],
    }),
  });
  const j = await res.json();
  if (!j.success) throw new Error(`Error insertando tenant: ${JSON.stringify(j.errors)}`);
  const tenantId = j.result[0]?.meta?.last_row_id;
  console.log(`[tenant] CREADO: id=${tenantId} slug="${TENANT_SLUG}" name="${TENANT_NAME}"`);
  return Number(tenantId);
}

async function ensureTenantConfig(tenantId) {
  const businessName = TENANT_NAME;
  const config = [
    ['bot_enabled', ENABLE_BOT ? 'true' : 'false'],
    ['bot_name', 'OptimusBot'],
    ['welcome_message', `Hola! Bienvenido a ${businessName}. Tenemos pisos calce perfecto y accesorios 4x4 para tu vehiculo. Que estas buscando?`],
    ['custom_prompt', ''],
    ['metodos_pago', 'efectivo,transferencia,transbank'],
    ['moneda', 'CLP'],
    ['color_primario', '#7CB342'],
    ['ai_provider', 'cloudflare'],
    ['ai_model', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'],
    ['bot_paused', 'false'],
    ['whatsapp_enabled', 'true'],
    ['whatsapp_number', WHATSAPP_NUMBER],
    ['whatsapp_message', 'Hola, quiero hablar con una persona real'],
  ];
  if (!EXECUTE) {
    console.log(`[config] (dry-run) ${config.length} claves INSERT OR IGNORE para tenant ${tenantId ?? '(nuevo)'}`);
    return;
  }
  for (const [clave, valor] of config) {
    await d1(
      'INSERT INTO sgc_tie_Config (tenant_id, clave, valor) VALUES (?, ?, ?) ON CONFLICT(tenant_id, clave) DO NOTHING',
      [tenantId, clave, valor]
    );
  }
  console.log(`[config] ${config.length} claves aseguradas para tenant ${tenantId}`);
}

async function ensureTenantCategories(tenantId, catNames) {
  if (!EXECUTE) {
    console.log(`[categorias] (dry-run) ${catNames.length} categorías INSERT OR IGNORE para tenant ${tenantId ?? '(nuevo)'}`);
    return;
  }
  let orden = 0;
  for (const nombre of catNames) {
    await d1(
      'INSERT INTO sgc_tie_Categorias (tenant_id, nombre, icono, orden) VALUES (?, ?, ?, ?) ON CONFLICT(tenant_id, nombre) DO NOTHING',
      [tenantId, nombre, 'fas fa-tag', orden++]
    );
  }
  console.log(`[categorias] ${catNames.length} categorías aseguradas`);
}

// ---------- Productos (upsert idempotente por tenant_id + sku) ----------
async function upsertProducts(tenantId, products, catIndex) {
  // Mapa existente: sku -> { id }
  const existingRows = await d1(
    'SELECT id, sku FROM sgc_tie_Productos WHERE tenant_id = ?',
    [tenantId]
  );
  const existingBySku = new Map();
  for (const row of existingRows) {
    if (row.sku) existingBySku.set(String(row.sku), row.id);
  }
  console.log(`[productos] Existentes en tenant ${tenantId}: ${existingBySku.size}`);

  const rows = products.map((p, i) => {
    const img0 = (p.images || [])[0] || '';
    const img2 = (p.images || [])[1] || '';
    const img3 = (p.images || [])[2] || '';
    return {
      sku: String(p.id),
      nombre: String(p.name || p.id),
      descripcion: String(p.longDesc || p.shortDesc || ''),
      precio: Number.isFinite(Number(p.price)) && p.price !== null ? Number(p.price) : 0,
      categoria: categoriaNombre(p, catIndex),
      imagen_url: img0 ? R2_BASE + r2Key(img0) : '',
      imagen_url_2: img2 ? R2_BASE + r2Key(img2) : '',
      imagen_url_3: img3 ? R2_BASE + r2Key(img3) : '',
      orden: i + 1,
    };
  });

  const r2Placeholder = R2_BASE.includes('R2_BASE_PLACEHOLDER');
  if (r2Placeholder) {
    console.warn('[warn] R2_BASE no configurado: imagen_url quedará con el marcador "R2_BASE_PLACEHOLDER/...".');
    console.warn('       Configura R2_BASE (env) o crea shop/tools/r2-base.json con {"r2Base":"https://..."} antes de ejecutar en producción, o re-ejecuta luego para actualizar las URLs.');
  }

  let insertados = 0;
  let actualizados = 0;

  const processOne = async (row) => {
    const existingId = existingBySku.get(row.sku);
    if (!EXECUTE) {
      console.log(`[dry-run] ${existingId ? 'UPDATE' : 'INSERT'} sku=${row.sku} | ${row.nombre} | $${row.precio} | ${row.categoria} | ${row.imagen_url}`);
      if (existingId) actualizados++; else insertados++;
      return;
    }
    if (existingId) {
      await d1(
        `UPDATE sgc_tie_Productos
         SET nombre = ?, descripcion = ?, precio = ?, categoria = ?,
             imagen_url = ?, imagen_url_2 = ?, imagen_url_3 = ?,
             activo = 1, orden = ?, updated_at = datetime('now')
         WHERE id = ? AND tenant_id = ?`,
        [row.nombre, row.descripcion, row.precio, row.categoria,
         row.imagen_url, row.imagen_url_2, row.imagen_url_3,
         row.orden, existingId, tenantId]
      );
      actualizados++;
    } else {
      await d1(
        `INSERT INTO sgc_tie_Productos
         (tenant_id, nombre, descripcion, precio, categoria, sku, imagen_url, imagen_url_2, imagen_url_3, activo, destacado, orden)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)`,
        [tenantId, row.nombre, row.descripcion, row.precio, row.categoria, row.sku,
         row.imagen_url, row.imagen_url_2, row.imagen_url_3, row.orden]
      );
      insertados++;
    }
  };

  await runInBatches(rows, 5, processOne);

  console.log(`[productos] Listo. INSERT: ${insertados} | UPDATE: ${actualizados}`);
  return { insertados, actualizados };
}

// ---------- Marcar como destacados los pisos calce perfecto (para el welcome del chat) ----------
async function marcarDestacados(tenantId, products) {
  const pisos = products
    .map((p, i) => ({ p, orden: i + 1 }))
    .filter(x => (x.p.categories || []).includes('pisos-calce-perfecto-5d') && !String(x.p.id).startsWith('cp-29'))
    .slice(0, 5); // los primeros 5 modelos de pisos
  if (!EXECUTE) {
    console.log(`[destacados] (dry-run) se marcaría destacado=1 para skus: ${pisos.map(x => x.p.id).join(', ')}`);
    return;
  }
  for (const x of pisos) {
    await d1(
      "UPDATE sgc_tie_Productos SET destacado = 1 WHERE tenant_id = ? AND sku = ?",
      [tenantId, String(x.p.id)]
    );
  }
  console.log(`[destacados] ${pisos.length} pisos marcados como destacados`);
}

// ---------- Main ----------
async function main() {
  console.log('=== sync-bot-tenant.mjs ===');
  console.log(`Modo: ${EXECUTE ? 'EJECUCIÓN REAL (--execute)' : 'DRY-RUN (usa --execute para escribir en D1)'}`);
  console.log(`R2_BASE: ${R2_BASE}`);

  // 1. Leer products.json
  const productsPath = path.join(SHOP_ROOT, 'site', 'products.json');
  const raw = JSON.parse(fs.readFileSync(productsPath, 'utf8'));
  const products = raw.products || [];
  const catIndex = {};
  for (const c of raw.categories || []) catIndex[c.id] = c;
  console.log(`products.json: ${products.length} productos, ${(raw.categories || []).length} categorías`);
  if (products.length === 0) throw new Error('No hay productos en products.json');

  // 2. Asegurar tenant
  const tenantId = await ensureTenant();

  const catNames = [...new Set(products.map(p => categoriaNombre(p, catIndex)))];
  if (tenantId) {
    await ensureTenantConfig(tenantId);
    await ensureTenantCategories(tenantId, catNames);
    await upsertProducts(tenantId, products, catIndex);
    await marcarDestacados(tenantId, products);
    console.log('\nURL del chat una vez sincronizado:');
    console.log(`  https://botproducto.makeseo.app/chat?t=${tenantId}`);
  } else if (!EXECUTE) {
    // Dry-run sin tenant: mostrar muestra del mapeo para validación
    console.log('\n(dry-run) Tenant no existe aún; muestra del mapeo de productos que se insertaría:');
    const sample = products.slice(0, 3);
    for (const p of sample) {
      const img = (p.images || [])[0] || '';
      console.log(`  [dry-run] INSERT sku=${p.id} | ${p.name} | $${p.price ?? 0} | ${categoriaNombre(p, catIndex)} | ${R2_BASE + r2Key(img)}`);
    }
    console.log(`  ... y ${products.length - sample.length} productos más.`);
    console.log('\n(dry-run) También se crearían: sgc_tie_Config (13 claves), sgc_tie_Categorias y destacados.');
  }

  console.log('\nSin errores.');
}

main().catch(e => {
  console.error('[ERROR]', e.message);
  process.exitCode = 1;
});
