// Catálogo de la tienda en la base D1 (misma tabla que usa el bot OptimusBot):
// sgc_tie_Productos, tenant TENANT_ID (37 = Tienda Optimus Cars).
// Un solo catálogo para la tienda y el bot: lo que se edita en /admin se ve en ambos.
import { CATEGORIAS, slugify, clean, cut } from '../../lib/render.mjs';

export const tenantOf = env => parseInt(env.TENANT_ID || '37', 10);
const CAT_NAME = Object.fromEntries(CATEGORIAS);
export const catNameOf = id => CAT_NAME[id] || id.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/** Fila de D1 → producto con el formato de la tienda (products.json). */
export function rowToProduct(r) {
  const desc = String(r.descripcion || '');
  const parrafos = desc.split(/\n{2,}/).map(clean).filter(Boolean);
  const extra = String(r.etiquetas || '').split(',').map(s => slugify(s)).filter(Boolean);
  const principal = slugify(r.categoria || 'otros') || 'otros';
  const precio = Number(r.precio) > 0 ? Number(r.precio) : null;
  return {
    id: r.sku,
    name: r.nombre,
    price: precio,
    priceText: precio != null ? precio.toLocaleString('es-CL') : '',
    shortDesc: cut(parrafos.slice(0, 2).join(' '), 400),
    longDesc: desc,
    categories: [...new Set([principal, ...extra])],
    images: [r.imagen_url, r.imagen_url_2, r.imagen_url_3].filter(u => /^https:\/\//.test(u || '')),
    featured: Number(r.destacado) === 1,
  };
}

let cache = null;
let cacheAt = 0;
export const invalidate = () => { cache = null; };

/** Catálogo público (solo activos), con caché de 30 s por instancia. */
export async function loadCatalog(env) {
  if (cache && Date.now() - cacheAt < 30000) return cache;
  const { results } = await env.DB.prepare(
    `SELECT * FROM sgc_tie_Productos WHERE tenant_id = ? AND activo = 1 AND sku IS NOT NULL AND sku != '' ORDER BY orden, id`
  ).bind(tenantOf(env)).all();
  const products = (results || []).map(rowToProduct);
  const counts = {};
  for (const p of products) for (const c of p.categories) counts[c] = (counts[c] || 0) + 1;
  const orden = CATEGORIAS.map(c => c[0]);
  const categories = Object.keys(counts)
    .sort((a, b) => (orden.indexOf(a) + 1 || 999) - (orden.indexOf(b) + 1 || 999))
    .map(id => ({ id, name: catNameOf(id), count: counts[id] }));
  cache = { categories, products };
  cacheAt = Date.now();
  return cache;
}

// ---------- sesión del panel ----------
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}
const COOKIE = 'ta_s';
const HORAS = 12;

export async function crearSesion(env) {
  const exp = Math.floor(Date.now() / 1000) + HORAS * 3600;
  const data = `v1.${exp}`;
  const token = `${data}.${await hmac(env.SESSION_SECRET, data)}`;
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${HORAS * 3600}`;
}
export const cerrarSesion = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export async function sesionValida(request, env) {
  if (!env.SESSION_SECRET) return false;
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)ta_s=([^;]+)/);
  if (!m) return false;
  const [v, exp, sig] = m[1].split('.');
  if (v !== 'v1' || !exp || !sig) return false;
  if (Number(exp) < Date.now() / 1000) return false;
  const esperado = await hmac(env.SESSION_SECRET, `${v}.${exp}`);
  return igual(esperado, sig);
}

/** Comparación en tiempo constante (vía HMAC) para contraseñas y firmas. */
export async function igual(a, b) {
  const k = 'cmp';
  const [x, y] = await Promise.all([hmac(k, String(a)), hmac(k, String(b))]);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.min(x.length, y.length); i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0 && String(a).length === String(b).length;
}

// ---------- validación de productos ----------
const texto = (v, max) => String(v ?? '').trim().slice(0, max);
const urlOk = u => !u || /^https:\/\/[^\s"'<>]+$/.test(u);

export function limpiarProducto(b) {
  const nombre = texto(b.nombre, 160);
  if (!nombre) return { error: 'El nombre es obligatorio.' };
  const sku = slugify(texto(b.sku, 80) || nombre).slice(0, 80);
  if (!sku) return { error: 'El código (SKU) no es válido.' };
  const categoria = slugify(texto(b.categoria, 80)) || 'otros';
  const etiquetas = (Array.isArray(b.etiquetas) ? b.etiquetas : String(b.etiquetas || '').split(','))
    .map(s => slugify(s)).filter(s => s && s !== categoria).slice(0, 5);
  const fotos = (Array.isArray(b.fotos) ? b.fotos : []).map(u => texto(u, 500)).filter(Boolean).slice(0, 3);
  if (fotos.some(u => !urlOk(u))) return { error: 'Las fotos deben ser URLs https://' };
  const precio = Math.max(0, Math.round(Number(String(b.precio ?? '').replace(/[^\d]/g, '')) || 0));
  return {
    data: {
      sku, nombre,
      descripcion: texto(b.descripcion, 6000),
      precio,
      categoria: catNameOf(categoria),
      etiquetas: etiquetas.join(','),
      imagen_url: fotos[0] || '', imagen_url_2: fotos[1] || '', imagen_url_3: fotos[2] || '',
      activo: b.activo === false || b.activo === 0 ? 0 : 1,
      destacado: b.destacado ? 1 : 0,
      orden: Math.max(0, parseInt(b.orden, 10) || 0),
    },
  };
}

// ---------- reseñas de productos (tabla sgc_tie_Resenas, con moderación) ----------
/** Reseñas aprobadas de un producto, las más nuevas primero. */
export async function resenasDe(env, sku) {
  const { results } = await env.DB.prepare(
    `SELECT id, nombre, comuna, rating, texto, verificada, respuesta, created_at FROM sgc_tie_Resenas
     WHERE tenant_id = ? AND sku = ? AND estado = 'aprobada' ORDER BY created_at DESC LIMIT 100`
  ).bind(tenantOf(env), sku).all();
  return results || [];
}
/** Todas las reseñas aprobadas (feed de reseñas para Google Merchant Center). */
export async function resenasAprobadas(env) {
  const { results } = await env.DB.prepare(
    `SELECT id, sku, nombre, rating, texto, verificada, created_at FROM sgc_tie_Resenas
     WHERE tenant_id = ? AND estado = 'aprobada' ORDER BY created_at DESC LIMIT 5000`
  ).bind(tenantOf(env)).all();
  return results || [];
}
/** Valida una reseña enviada desde la ficha. Devuelve { error } o { data }. */
export function limpiarResena(b) {
  const txt = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  if (String(b.web || '').trim()) return { error: 'spam' }; // campo trampa: las personas no lo ven
  const ms = Number(b.ms); // tiempo en la página antes de enviar (los robots envían al instante)
  if (!Number.isFinite(ms) || ms < 4000) return { error: 'Espera unos segundos antes de enviar la reseña.' };
  const sku = String(b.sku || '').toLowerCase();
  if (!/^[a-z0-9-]{1,80}$/.test(sku)) return { error: 'Producto no válido.' };
  const rating = Number(b.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'Elige de 1 a 5 estrellas.' };
  const nombre = txt(b.nombre, 60);
  if (nombre.length < 2) return { error: 'Escribe tu nombre.' };
  const texto = txt(b.texto, 1000);
  if (texto.length < 10) return { error: 'Cuéntanos un poco más (mínimo 10 caracteres).' };
  if (/https?:\/\/|www\./i.test(texto)) return { error: 'La reseña no puede incluir enlaces.' };
  return { data: { sku, rating, nombre, comuna: txt(b.comuna, 60), texto } };
}
