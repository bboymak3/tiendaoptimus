// Tienda Optimus Cars — Cloudflare Pages Functions
//
// Público (en vivo desde D1; si la base no responde se sirven los archivos
// estáticos de respaldo generados por tools/build-seo.mjs):
//   GET /api/productos             catálogo para el carrito (app.js)
//   GET /producto/<id>/            ficha con SEO y schema
//   GET /sitemap.xml               sitemap con fotos
//   GET /catalogo-optimuscars.json catálogo liviano para optimuscars.cl
//   GET /                          inicio con JSON-LD actualizado
//
// Panel /admin (sesión con cookie firmada, secreto SESSION_SECRET):
//   POST /api/admin/login {password}    POST /api/admin/logout
//   GET  /api/admin/productos           POST /api/admin/productos
//   PUT  /api/admin/productos/<id>      DELETE /api/admin/productos/<id>
//   POST /api/admin/foto  (imagen jpg/png/webp, máx. 5 MB → R2 fotos.optimuscars.cl)
//
// Bindings (Cloudflare Pages → tienda-optimuscars → Settings): DB (D1 "citas"),
// FOTOS (R2 "optimus"), ADMIN_PASSWORD y SESSION_SECRET (secretos), TENANT_ID (37).
import { prepare, productPage, homeJsonLd, sitemapXml, catalogoLite, CATEGORIAS, blogIndexPage, blogGuidePage, merchantFeed, reviewsFeed, localInventoryFeed } from '../lib/render.mjs';
import {
  loadCatalog, invalidate, tenantOf, rowToProduct, limpiarProducto,
  crearSesion, cerrarSesion, sesionValida, igual,
  resenasDe, resenasAprobadas, limpiarResena,
} from './_lib/catalogo.js';

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
});
const html = (body, status = 200) => new Response(body, {
  status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' },
});
const hoy = () => new Date().toISOString().slice(0, 10);

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  if (path.startsWith('/api/admin/')) return admin(request, env, path);

  if (path === '/api/resenas' && request.method === 'POST') return nuevaResena(request, env);
  if (request.method !== 'GET' && request.method !== 'HEAD') return next();
  if (!env.DB) return next(); // sin base de datos (vistas previas): archivos estáticos

  try {
    if (path === '/api/productos') {
      return json(await loadCatalog(env), 200, { 'Cache-Control': 'public, max-age=60' });
    }
    const m = path.match(/^\/producto\/([a-z0-9-]+)\/?$/);
    if (m) {
      if (!path.endsWith('/')) return Response.redirect(`${url.origin}/producto/${m[1]}/`, 301);
      const ctx = prepare(await loadCatalog(env));
      const p = ctx.products.find(x => x.id === m[1]);
      if (!p) return noEncontrado();
      const resenas = await resenasDe(env, p.id).catch(() => []);
      return html(productPage(ctx, p, resenas));
    }
    if (path === '/blog' || path === '/blog/') {
      if (path === '/blog') return Response.redirect(`${url.origin}/blog/`, 301);
      return html(blogIndexPage(prepare(await loadCatalog(env))));
    }
    const b = path.match(/^\/blog\/([a-z0-9-]+)\/?$/);
    if (b) {
      if (!path.endsWith('/')) return Response.redirect(`${url.origin}/blog/${b[1]}/`, 301);
      const pagina = blogGuidePage(prepare(await loadCatalog(env)), b[1]);
      return pagina ? html(pagina) : noEncontrado();
    }
    if (path === '/sitemap.xml') {
      const ctx = prepare(await loadCatalog(env));
      return new Response(sitemapXml(ctx, hoy()), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
    }
    if (path === '/merchant-feed.xml') {
      // Feed para Google Merchant Center: en vivo desde el panel (D1); Google lo descarga a diario
      return new Response(merchantFeed(prepare(await loadCatalog(env))), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800' } });
    }
    if (path === '/local-inventory.xml') {
      // Inventario local para Merchant Center (disponible en el taller); código de tienda = Perfil de Empresa de Google
      return new Response(localInventoryFeed(prepare(await loadCatalog(env)), env.STORE_CODE || undefined), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800' } });
    }
    if (path === '/product-reviews.xml') {
      // Feed de reseñas de productos para Google Merchant Center (solo reseñas aprobadas)
      const ctx = prepare(await loadCatalog(env));
      return new Response(reviewsFeed(ctx, await resenasAprobadas(env)), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
    }
    if (path === '/catalogo-optimuscars.json') {
      const ctx = prepare(await loadCatalog(env));
      // optimuscars.cl lee este catálogo desde el navegador (CORS solo para sus dominios)
      const origen = request.headers.get('Origin') || '';
      const permitido = ['https://optimuscars.cl', 'https://www.optimuscars.cl'].includes(origen) ? origen : 'https://optimuscars.cl';
      return json(catalogoLite(ctx, hoy()), 200, { 'Cache-Control': 'public, max-age=120', 'Access-Control-Allow-Origin': permitido, Vary: 'Origin' });
    }
    if (path === '/' || path === '/index.html') {
      const res = await next();
      if (!res.ok || !(res.headers.get('Content-Type') || '').includes('text/html')) return res;
      const ctx = prepare(await loadCatalog(env));
      const body = (await res.text()).replace(/<!-- SEO:JSONLD -->[\s\S]*?<!-- \/SEO:JSONLD -->/, () => `<!-- SEO:JSONLD -->\n${homeJsonLd(ctx)}\n<!-- /SEO:JSONLD -->`);
      return new Response(body, res);
    }
  } catch (e) {
    console.error('D1 no disponible, se usan archivos estáticos:', e && e.message);
  }
  return next();
}

function noEncontrado() {
  return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><script async src="https://www.googletagmanager.com/gtm.js?id=GTM-TBMD5CW6"></script><script src="/gtm-init.js"></script><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Producto no encontrado | Tienda Optimus Cars</title><link rel="stylesheet" href="/style.css"></head><body><noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-TBMD5CW6" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript><main style="max-width:600px;margin:60px auto;padding:0 16px;text-align:center"><h1>Producto no encontrado</h1><p>Este producto ya no está disponible.</p><p><a class="btn btn-primary" href="/">Ver la tienda</a></p></main></body></html>`,
    { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

// ======================= PANEL ADMIN =======================
async function admin(request, env, path) {
  if (!env.DB || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
    return json({ error: 'El panel no está configurado en este entorno.' }, 503);
  }
  const method = request.method;
  // Protección CSRF: las escrituras deben venir del propio sitio con el header del panel.
  if (method !== 'GET') {
    const origin = request.headers.get('Origin');
    if ((origin && origin !== new URL(request.url).origin) || request.headers.get('X-Panel') !== 'tienda') {
      return json({ error: 'Solicitud no permitida.' }, 403);
    }
  }

  if (path === '/api/admin/login' && method === 'POST') {
    const body = await request.json().catch(() => ({}));
    await new Promise(r => setTimeout(r, 400)); // frena intentos repetidos
    if (!(await igual(String(body.password || ''), env.ADMIN_PASSWORD))) return json({ error: 'Contraseña incorrecta.' }, 401);
    return json({ ok: true }, 200, { 'Set-Cookie': await crearSesion(env) });
  }
  if (path === '/api/admin/logout' && method === 'POST') {
    return json({ ok: true }, 200, { 'Set-Cookie': cerrarSesion() });
  }
  if (!(await sesionValida(request, env))) return json({ error: 'Sesión expirada. Vuelve a ingresar.' }, 401);

  const T = tenantOf(env);
  try {
    if (path === '/api/admin/productos' && method === 'GET') {
      const { results } = await env.DB.prepare('SELECT * FROM sgc_tie_Productos WHERE tenant_id = ? ORDER BY orden, id').bind(T).all();
      return json({
        categorias: CATEGORIAS.map(([id, nombre]) => ({ id, nombre })),
        productos: (results || []).map(r => ({ ...rowToProduct(r), dbId: r.id, activo: r.activo, destacado: r.destacado, orden: r.orden, categoria: r.categoria, etiquetas: r.etiquetas || '' })),
      });
    }
    if (path === '/api/admin/productos' && method === 'POST') {
      const r = limpiarProducto(await request.json().catch(() => ({})));
      if (r.error) return json({ error: r.error }, 400);
      const d = r.data;
      const existe = await env.DB.prepare('SELECT id FROM sgc_tie_Productos WHERE tenant_id = ? AND sku = ?').bind(T, d.sku).first();
      if (existe) return json({ error: `Ya existe un producto con el código ${d.sku.toUpperCase()}.` }, 409);
      if (!d.orden) {
        const mx = await env.DB.prepare('SELECT COALESCE(MAX(orden), 0) AS m FROM sgc_tie_Productos WHERE tenant_id = ?').bind(T).first();
        d.orden = (mx?.m || 0) + 1;
      }
      const res = await env.DB.prepare(
        `INSERT INTO sgc_tie_Productos (tenant_id, sku, nombre, descripcion, precio, categoria, etiquetas, imagen_url, imagen_url_2, imagen_url_3, activo, destacado, orden, stock)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, -1)`
      ).bind(T, d.sku, d.nombre, d.descripcion, d.precio, d.categoria, d.etiquetas, d.imagen_url, d.imagen_url_2, d.imagen_url_3, d.activo, d.destacado, d.orden).run();
      invalidate();
      return json({ ok: true, id: res.meta.last_row_id, sku: d.sku }, 201);
    }
    const m = path.match(/^\/api\/admin\/productos\/(\d+)$/);
    if (m && method === 'PUT') {
      const r = limpiarProducto(await request.json().catch(() => ({})));
      if (r.error) return json({ error: r.error }, 400);
      const d = r.data;
      const otro = await env.DB.prepare('SELECT id FROM sgc_tie_Productos WHERE tenant_id = ? AND sku = ? AND id != ?').bind(T, d.sku, m[1]).first();
      if (otro) return json({ error: `Ya existe otro producto con el código ${d.sku.toUpperCase()}.` }, 409);
      const res = await env.DB.prepare(
        `UPDATE sgc_tie_Productos SET sku=?, nombre=?, descripcion=?, precio=?, categoria=?, etiquetas=?, imagen_url=?, imagen_url_2=?, imagen_url_3=?,
         activo=?, destacado=?, orden=?, updated_at=datetime('now') WHERE id=? AND tenant_id=?`
      ).bind(d.sku, d.nombre, d.descripcion, d.precio, d.categoria, d.etiquetas, d.imagen_url, d.imagen_url_2, d.imagen_url_3, d.activo, d.destacado, d.orden, m[1], T).run();
      if (!res.meta.changes) return json({ error: 'Producto no encontrado.' }, 404);
      invalidate();
      return json({ ok: true, sku: d.sku });
    }
    if (m && method === 'DELETE') {
      const res = await env.DB.prepare('DELETE FROM sgc_tie_Productos WHERE id = ? AND tenant_id = ?').bind(m[1], T).run();
      if (!res.meta.changes) return json({ error: 'Producto no encontrado.' }, 404);
      invalidate();
      return json({ ok: true });
    }
    // Reseñas: listar, moderar (aprobar/rechazar, compra verificada, respuesta) y eliminar
    if (path === '/api/admin/resenas' && method === 'GET') {
      const { results } = await env.DB.prepare('SELECT * FROM sgc_tie_Resenas WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 1000').bind(T).all();
      return json({ resenas: results || [] });
    }
    const mres = path.match(/^\/api\/admin\/resenas\/(\d+)$/);
    if (mres && method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const sets = [], vals = [];
      if (b.estado !== undefined) {
        if (!['pendiente', 'aprobada', 'rechazada'].includes(b.estado)) return json({ error: 'Estado no válido.' }, 400);
        sets.push('estado = ?'); vals.push(b.estado);
      }
      if (b.verificada !== undefined) { sets.push('verificada = ?'); vals.push(b.verificada ? 1 : 0); }
      if (b.respuesta !== undefined) { sets.push('respuesta = ?'); vals.push(String(b.respuesta || '').trim().slice(0, 1000) || null); }
      if (!sets.length) return json({ error: 'Nada que cambiar.' }, 400);
      const res = await env.DB.prepare(`UPDATE sgc_tie_Resenas SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ? AND tenant_id = ?`).bind(...vals, mres[1], T).run();
      if (!res.meta.changes) return json({ error: 'Reseña no encontrada.' }, 404);
      return json({ ok: true });
    }
    if (mres && method === 'DELETE') {
      const res = await env.DB.prepare('DELETE FROM sgc_tie_Resenas WHERE id = ? AND tenant_id = ?').bind(mres[1], T).run();
      if (!res.meta.changes) return json({ error: 'Reseña no encontrada.' }, 404);
      return json({ ok: true });
    }
    // Ajuste masivo de precios: { porcentaje, redondeo, alcance, aplicar }. Sin "aplicar" devuelve la vista previa.
    if (path === '/api/admin/precios' && method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const pct = Number(b.porcentaje);
      if (!Number.isFinite(pct) || pct === 0 || pct < -50 || pct > 100) return json({ error: 'El porcentaje debe estar entre -50 y 100 (distinto de 0).' }, 400);
      const redondeo = ['mil', 'cien', '990', 'ninguno'].includes(b.redondeo) ? b.redondeo : 'mil';
      const alcance = String(b.alcance || 'todos');
      const { results } = await env.DB.prepare('SELECT * FROM sgc_tie_Productos WHERE tenant_id = ? AND precio > 0 ORDER BY orden, id').bind(T).all();
      const cambios = (results || [])
        .map(r => ({ r, p: rowToProduct(r) }))
        .filter(({ p }) => alcance === 'todos' || p.categories.includes(alcance))
        .map(({ r, p }) => ({ dbId: r.id, sku: r.sku, nombre: p.name, antes: Number(r.precio), despues: nuevoPrecio(Number(r.precio), pct, redondeo) }))
        .filter(c => c.despues !== c.antes);
      if (!b.aplicar) return json({ ok: true, vistaPrevia: true, cambios });
      if (!cambios.length) return json({ error: 'No hay precios que cambiar con esos filtros.' }, 400);
      const st = env.DB.prepare("UPDATE sgc_tie_Productos SET precio = ?, updated_at = datetime('now') WHERE id = ? AND tenant_id = ?");
      await env.DB.batch(cambios.map(c => st.bind(c.despues, c.dbId, T)));
      invalidate();
      return json({ ok: true, aplicado: cambios.length, cambios });
    }
    // Restaurar precios (deshacer un ajuste): { precios: [{ dbId, precio }] }
    if (path === '/api/admin/precios/restaurar' && method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const lista = (Array.isArray(b.precios) ? b.precios : []).filter(x => Number.isInteger(x.dbId) && Number.isInteger(x.precio) && x.precio >= 0 && x.precio < 100000000);
      if (!lista.length || lista.length > 2000) return json({ error: 'Lista de precios no válida.' }, 400);
      const st = env.DB.prepare("UPDATE sgc_tie_Productos SET precio = ?, updated_at = datetime('now') WHERE id = ? AND tenant_id = ?");
      await env.DB.batch(lista.map(x => st.bind(x.precio, x.dbId, T)));
      invalidate();
      return json({ ok: true, restaurados: lista.length });
    }
    // Cambio rápido desde la lista: { precio } y/o { activo }
    const mr = path.match(/^\/api\/admin\/productos\/(\d+)\/rapido$/);
    if (mr && method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const sets = [], vals = [];
      if (b.precio !== undefined) {
        const precio = Math.round(Number(String(b.precio).replace(/[^0-9]/g, '')) || 0);
        if (precio < 0 || precio >= 100000000) return json({ error: 'Precio no válido.' }, 400);
        sets.push('precio = ?'); vals.push(precio);
      }
      if (b.activo !== undefined) { sets.push('activo = ?'); vals.push(b.activo ? 1 : 0); }
      if (!sets.length) return json({ error: 'Nada que cambiar.' }, 400);
      const res = await env.DB.prepare(`UPDATE sgc_tie_Productos SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ? AND tenant_id = ?`).bind(...vals, mr[1], T).run();
      if (!res.meta.changes) return json({ error: 'Producto no encontrado.' }, 404);
      invalidate();
      return json({ ok: true });
    }
    if (path === '/api/admin/foto' && method === 'POST') {
      if (!env.FOTOS) return json({ error: 'Almacenamiento de fotos no configurado.' }, 503);
      const tipos = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };
      const tipo = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
      if (!tipos[tipo]) return json({ error: 'Formato no permitido (usa JPG, PNG o WebP).' }, 415);
      const datos = await request.arrayBuffer();
      if (!datos.byteLength) return json({ error: 'No llegó ninguna foto.' }, 400);
      // Vista previa JPG de una foto ya subida: ?og=<nombre de la foto>
      const ogDe = new URL(request.url).searchParams.get('og');
      if (ogDe) {
        if (tipo !== 'image/jpeg' || !/^[a-z0-9-]+\.(webp|jpg|png)$/.test(ogDe) || datos.byteLength > 1024 * 1024) return json({ error: 'Vista previa no válida.' }, 400);
        if (!(await env.FOTOS.head(ogDe))) return json({ error: 'La foto original no existe.' }, 404);
        const ogKey = ogDe.replace(/\.(webp|jpg|png)$/, '.og.jpg');
        await env.FOTOS.put(ogKey, datos, { httpMetadata: { contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000, immutable' } });
        return json({ ok: true, url: `https://fotos.optimuscars.cl/${ogKey}` }, 201);
      }
      if (datos.byteLength > 5 * 1024 * 1024) return json({ error: 'La foto pesa más de 5 MB.' }, 413);
      const base = (new URL(request.url).searchParams.get('nombre') || 'producto').toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'producto';
      const key = `${base}-${Date.now().toString(36)}${crypto.randomUUID().slice(0, 4)}.${tipos[tipo]}`;
      await env.FOTOS.put(key, datos, { httpMetadata: { contentType: tipo, cacheControl: 'public, max-age=31536000, immutable' } });
      return json({ ok: true, url: `https://fotos.optimuscars.cl/${key}` }, 201);
    }
  } catch (e) {
    console.error('Error en el panel:', e && e.message);
    return json({ error: 'Error al guardar. Intenta de nuevo.' }, 500);
  }
  return json({ error: 'Ruta no encontrada.' }, 404);
}

/** Precio nuevo tras un ajuste porcentual, con el redondeo elegido en el panel. */
function nuevoPrecio(precio, pct, redondeo) {
  const v = precio * (1 + pct / 100);
  if (redondeo === 'cien') return Math.max(0, Math.round(v / 100) * 100);
  if (redondeo === '990') return Math.max(990, Math.ceil((v + 10) / 1000) * 1000 - 10);
  if (redondeo === 'ninguno') return Math.max(0, Math.round(v));
  // 'mil': al $1.000 superior al subir; al $1.000 inferior al bajar (nunca más que el porcentaje pedido)
  return Math.max(1000, (pct > 0 ? Math.ceil(v / 1000 - 1e-9) : Math.floor(v / 1000 + 1e-9)) * 1000);
}

/** Reseña nueva desde la ficha de producto: queda "pendiente" hasta que se apruebe en el panel. */
async function nuevaResena(request, env) {
  if (!env.DB) return json({ error: 'Las reseñas no están disponibles en este momento.' }, 503);
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return json({ error: 'Solicitud no permitida.' }, 403);
  const r = limpiarResena(await request.json().catch(() => ({})));
  if (r.error === 'spam') return json({ ok: true }); // no se le avisa al robot
  if (r.error) return json({ error: r.error }, 400);
  const d = r.data, T = tenantOf(env);
  try {
    const prod = await env.DB.prepare('SELECT id FROM sgc_tie_Productos WHERE tenant_id = ? AND sku = ? AND activo = 1').bind(T, d.sku).first();
    if (!prod) return json({ error: 'Producto no encontrado.' }, 404);
    const recientes = await env.DB.prepare("SELECT COUNT(*) AS n FROM sgc_tie_Resenas WHERE tenant_id = ? AND created_at > datetime('now', '-1 day')").bind(T).first();
    if ((recientes?.n || 0) >= 60) return json({ error: 'Recibimos muchas reseñas hoy. Intenta mañana, por favor.' }, 429);
    const repetida = await env.DB.prepare('SELECT id FROM sgc_tie_Resenas WHERE tenant_id = ? AND sku = ? AND texto = ?').bind(T, d.sku, d.texto).first();
    if (repetida) return json({ ok: true });
    await env.DB.prepare('INSERT INTO sgc_tie_Resenas (tenant_id, sku, nombre, comuna, rating, texto) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(T, d.sku, d.nombre, d.comuna || null, d.rating, d.texto).run();
    return json({ ok: true }, 201);
  } catch (e) {
    console.error('Error al guardar reseña:', e && e.message);
    return json({ error: 'No pudimos guardar la reseña. Intenta de nuevo.' }, 500);
  }
}
