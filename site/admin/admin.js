/* Panel admin de Tienda Optimus Cars: agregar, editar y eliminar productos.
   Los cambios se guardan en la base de datos que comparten la tienda y el bot. */
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n ? '$' + Number(n).toLocaleString('es-CL') : 'A consultar';
const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

let productos = [], categorias = [], actual = null, fotos = [];

async function api(path, opts = {}) {
  const r = await fetch(path, {
    ...opts,
    credentials: 'same-origin',
    headers: { 'X-Panel': 'tienda', ...(opts.body && !(opts.body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) },
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && !path.endsWith('/login')) { mostrarLogin(); throw new Error(data.error || 'Sesión expirada'); }
  if (!r.ok) throw new Error(data.error || 'Error ' + r.status);
  return data;
}
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2200); }

/* ---------- ingreso ---------- */
function mostrarLogin() { $('#login').hidden = false; $('#lista').hidden = true; $('#resenas').hidden = true; $('#tabs').hidden = true; $('#salir').hidden = true; $('#pass').focus(); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('#loginErr').hidden = true;
  try {
    await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('#pass').value }) });
    $('#pass').value = '';
    await cargar();
  } catch (err) { $('#loginErr').textContent = err.message; $('#loginErr').hidden = false; }
});
$('#salir').addEventListener('click', async () => { await api('/api/admin/logout', { method: 'POST' }).catch(() => {}); mostrarLogin(); });

/* ---------- lista ---------- */
let ultimoAjuste = null; // para "Deshacer": [{ dbId, sku, nombre, antes, despues }]
async function cargar() {
  const d = await api('/api/admin/productos');
  productos = d.productos; categorias = d.categorias;
  $('#login').hidden = true; $('#salir').hidden = false; $('#tabs').hidden = false;
  if ($('#resenas').hidden) $('#lista').hidden = false;
  cargarResenas().catch(() => {});
  const opts = categorias.map(c => `<option value="${esc(c.id)}">${esc(c.nombre)}</option>`).join('');
  const sel = $('#fCat').value; $('#fCat').innerHTML = '<option value="">Todas las categorías</option>' + opts; $('#fCat').value = sel;
  $('#pAlc').innerHTML = '<option value="todos">Toda la tienda</option>' + opts;
  pintar();
}
function filtrados() {
  const q = slug($('#buscar').value), cat = $('#fCat').value, est = $('#fEstado').value, ord = $('#fOrden').value;
  let l = productos.filter(p => (!q || slug(p.name + ' ' + p.id).includes(q))
    && (!cat || (p.categories || []).includes(cat))
    && (!est || (est === 'visibles' && p.activo) || (est === 'ocultos' && !p.activo) || (est === 'sinprecio' && !p.price) || (est === 'destacados' && p.destacado)));
  if (ord === 'nombre') l = [...l].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  if (ord === 'precio-asc') l = [...l].sort((a, b) => (a.price || 1e12) - (b.price || 1e12));
  if (ord === 'precio-desc') l = [...l].sort((a, b) => (b.price || 0) - (a.price || 0));
  return l;
}
function pintar() {
  const lista = filtrados();
  const visibles = productos.filter(p => p.activo).length;
  $('#stats').innerHTML = [
    [productos.length, 'productos'], [visibles, 'visibles'], [productos.length - visibles, 'ocultos'], [productos.filter(p => !p.price).length, 'sin precio'],
  ].map(([n, t]) => `<div class="ad-stat"><b>${n}</b><span>${t}</span></div>`).join('');
  $('#resumen').textContent = `Mostrando ${lista.length} de ${productos.length} productos`;
  $('#items').innerHTML = lista.map(p => `
    <li class="ad-item" data-id="${p.dbId}">
      <img src="${esc(p.images[0] || '/icon-192.png')}" alt="" loading="lazy">
      <div class="info" data-abrir>
        <div class="n">${esc(p.name)}</div>
        <div class="s">${esc(p.id.toUpperCase())} · ${esc(p.categoria || '')}${p.activo ? '' : '<span class="tag off">oculto</span>'}${p.destacado ? '<span class="tag star">★ destacado</span>' : ''}</div>
      </div>
      <input class="ad-precio" data-precio inputmode="numeric" value="${p.price ? Number(p.price).toLocaleString('es-CL') : ''}" placeholder="A consultar" aria-label="Precio de ${esc(p.name)}">
      <label class="ad-sw" title="Visible en la tienda"><input type="checkbox" data-activo${p.activo ? ' checked' : ''} aria-label="Visible en la tienda: ${esc(p.name)}"><span></span></label>
      <button type="button" class="ad-editar" data-abrir aria-label="Editar ${esc(p.name)}">✎</button>
    </li>`).join('');
}
['#buscar', '#fCat', '#fEstado', '#fOrden'].forEach(s => $(s).addEventListener(s === '#buscar' ? 'input' : 'change', pintar));
$('#items').addEventListener('click', e => {
  if (!e.target.closest('[data-abrir]')) return;
  const li = e.target.closest('.ad-item'); abrir(productos.find(p => String(p.dbId) === li.dataset.id));
});
// Edición rápida: precio (Enter o al salir del campo) y visibilidad
async function guardarRapido(li, cambios) {
  const p = productos.find(x => String(x.dbId) === li.dataset.id); if (!p) return;
  await api(`/api/admin/productos/${p.dbId}/rapido`, { method: 'POST', body: JSON.stringify(cambios) });
  if (cambios.precio !== undefined) p.price = Number(cambios.precio) || null;
  if (cambios.activo !== undefined) p.activo = cambios.activo ? 1 : 0;
}
$('#items').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-precio]')) e.target.blur(); });
$('#items').addEventListener('change', async e => {
  const li = e.target.closest('.ad-item'); if (!li) return;
  try {
    if (e.target.matches('[data-precio]')) {
      const n = Number(e.target.value.replace(/[^0-9]/g, '')) || 0;
      await guardarRapido(li, { precio: n });
      e.target.value = n ? n.toLocaleString('es-CL') : '';
      e.target.classList.add('guardado'); setTimeout(() => e.target.classList.remove('guardado'), 900);
      toast(n ? 'Precio guardado ✓' : 'Ahora es "a consultar"');
    }
    if (e.target.matches('[data-activo]')) { await guardarRapido(li, { activo: e.target.checked }); toast(e.target.checked ? 'Visible en la tienda' : 'Oculto de la tienda'); pintar(); }
  } catch (err) { toast(err.message); }
});
$('#nuevo').addEventListener('click', () => abrir(null));

/* ---------- ajuste masivo de precios ---------- */
let vista = null;
const clp = n => '$' + Number(n).toLocaleString('es-CL');
function cuerpoPrecios(aplicar) { return JSON.stringify({ porcentaje: Number($('#pPct').value), redondeo: $('#pRed').value, alcance: $('#pAlc').value, aplicar }); }
$('#btnPrecios').addEventListener('click', () => { vista = null; $('#pVista').hidden = true; $('#pErr').hidden = true; $('#pAplicar').disabled = true; $('#dlgPrecios').showModal(); });
$('#pCancelar').addEventListener('click', () => $('#dlgPrecios').close());
['#pPct', '#pRed', '#pAlc'].forEach(s => $(s).addEventListener('change', () => { vista = null; $('#pAplicar').disabled = true; $('#pVista').hidden = true; }));
$('#pPrevia').addEventListener('click', async () => {
  $('#pErr').hidden = true;
  try {
    const d = await api('/api/admin/precios', { method: 'POST', body: cuerpoPrecios(false) });
    vista = d.cambios;
    const antes = vista.reduce((a, c) => a + c.antes, 0), despues = vista.reduce((a, c) => a + c.despues, 0);
    $('#pVista').innerHTML = vista.length ? `<table><thead><tr><th>Producto</th><th>Antes</th><th>Después</th></tr></thead><tbody>${
      vista.map(c => `<tr><td>${esc(c.nombre)}</td><td class="n">${clp(c.antes)}</td><td class="n">${clp(c.despues)}</td></tr>`).join('')
    }</tbody></table><div class="res">${vista.length} productos cambian · suma de precios ${clp(antes)} → ${clp(despues)}</div>` : '<div class="res">Ningún precio cambia con esos filtros.</div>';
    $('#pVista').hidden = false;
    $('#pAplicar').disabled = !vista.length;
    $('#pAplicar').textContent = vista.length ? `Aplicar a ${vista.length} productos` : 'Aplicar';
  } catch (err) { $('#pErr').textContent = err.message; $('#pErr').hidden = false; }
});
$('#pAplicar').addEventListener('click', async () => {
  if (!vista || !vista.length) return;
  const pct = Number($('#pPct').value);
  if (!confirm(`¿${pct > 0 ? 'Subir' : 'Bajar'} ${Math.abs(pct)}% el precio de ${vista.length} productos? Se ve de inmediato en la tienda, el bot y el feed de Google.`)) return;
  $('#pAplicar').disabled = true;
  try {
    const d = await api('/api/admin/precios', { method: 'POST', body: cuerpoPrecios(true) });
    ultimoAjuste = d.cambios;
    $('#deshacerTxt').textContent = `Se ajustaron ${d.aplicado} precios (${pct > 0 ? '+' : ''}${pct}%). Descarga el respaldo para tener los precios anteriores, o deshaz el cambio.`;
    $('#deshacer').hidden = false;
    $('#dlgPrecios').close(); toast(`${d.aplicado} precios actualizados ✓`); await cargar();
  } catch (err) { $('#pErr').textContent = err.message; $('#pErr').hidden = false; $('#pAplicar').disabled = false; }
});
$('#btnDeshacer').addEventListener('click', async () => {
  if (!ultimoAjuste || !confirm(`¿Volver ${ultimoAjuste.length} precios a su valor anterior?`)) return;
  try {
    await api('/api/admin/precios/restaurar', { method: 'POST', body: JSON.stringify({ precios: ultimoAjuste.map(c => ({ dbId: c.dbId, precio: c.antes })) }) });
    ultimoAjuste = null; $('#deshacer').hidden = true; toast('Precios restaurados ✓'); await cargar();
  } catch (err) { toast(err.message); }
});
$('#btnCsv').addEventListener('click', () => {
  if (!ultimoAjuste) return;
  const csv = 'codigo;producto;precio_anterior;precio_nuevo\n' + ultimoAjuste.map(c => [c.sku.toUpperCase(), '"' + c.nombre.replace(/"/g, '""') + '"', c.antes, c.despues].join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `respaldo-precios-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(a.href);
});

/* ---------- formulario ---------- */
const F = () => $('#form').elements;
function abrir(p) {
  actual = p;
  const f = F();
  $('#edTitulo').textContent = p ? 'Editar producto' : 'Nuevo producto';
  f.nombre.value = p ? p.name : '';
  f.sku.value = p ? p.id : '';
  f.precio.value = p && p.price ? p.price : '';
  f.orden.value = p ? p.orden : '';
  f.descripcion.value = p ? p.longDesc : '';
  f.activo.checked = p ? !!p.activo : true;
  f.destacado.checked = p ? !!p.destacado : false;
  const principal = p ? slug(p.categoria) : 'equipamiento';
  f.categoria.innerHTML = categorias.map(c => `<option value="${esc(c.id)}"${c.id === principal ? ' selected' : ''}>${esc(c.nombre)}</option>`).join('');
  const extras = p ? String(p.etiquetas || '').split(',').map(slug) : [];
  $('#extras').innerHTML = categorias.map(c => `<label class="ad-chip"><input type="checkbox" value="${esc(c.id)}"${extras.includes(c.id) ? ' checked' : ''}> ${esc(c.nombre)}</label>`).join('');
  fotos = p ? [...p.images] : [];
  pintarFotos();
  $('#borrar').hidden = !p;
  $('#duplicar').hidden = !p;
  $('#pedirResena').hidden = !p;
  $('#formErr').hidden = true;
  $('#editor').showModal();
}
function pintarFotos() {
  $('#fotos').innerHTML = [0, 1, 2].map(i => fotos[i]
    ? `<div class="ad-foto"><img src="${esc(fotos[i])}" alt="Foto ${i + 1}"><button type="button" class="x" data-quitar="${i}" aria-label="Quitar foto">✕</button></div>`
    : `<div class="ad-foto"><label>+ Subir foto<input type="file" accept="image/*" data-subir="${i}"></label></div>`).join('');
}
$('#fotos').addEventListener('click', e => { const b = e.target.closest('[data-quitar]'); if (b) { fotos.splice(+b.dataset.quitar, 1); pintarFotos(); } });
$('#fotos').addEventListener('change', async e => {
  const inp = e.target.closest('[data-subir]'); if (!inp || !inp.files[0]) return;
  const box = inp.closest('.ad-foto'); box.innerHTML = '<span class="ad-muted">Subiendo…</span>';
  try {
    const blob = await reducir(inp.files[0]);
    const nombre = encodeURIComponent(F().sku.value || F().nombre.value || 'producto');
    const d = await api('/api/admin/foto?nombre=' + nombre, { method: 'POST', body: blob, headers: { 'Content-Type': blob.type } });
    fotos.push(d.url);
    // Vista previa JPG 1200×630 para WhatsApp (si falla, la foto igual queda guardada)
    try {
      const og = await vistaPrevia(inp.files[0]);
      await api('/api/admin/foto?og=' + encodeURIComponent(d.url.split('/').pop()), { method: 'POST', body: og, headers: { 'Content-Type': 'image/jpeg' } });
    } catch (_) {}
  } catch (err) { toast(err.message); }
  pintarFotos();
});
/** Reduce la foto a 1200 px y la convierte a WebP en el celular antes de subirla. */
function reducir(file) {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      c.toBlob(b => b ? ok(b) : fail(new Error('No se pudo procesar la foto')), 'image/webp', 0.85);
    };
    img.onerror = () => fail(new Error('Archivo de imagen no válido'));
    img.src = URL.createObjectURL(file);
  });
}
/** JPG 1200×630, fondo blanco y foto centrada: la imagen que WhatsApp muestra al compartir la ficha. */
function vistaPrevia(file) {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1200, 630);
      const k = Math.min(1200 / img.width, 630 / img.height);
      const w = img.width * k, h = img.height * k;
      x.drawImage(img, (1200 - w) / 2, (630 - h) / 2, w, h);
      URL.revokeObjectURL(img.src);
      c.toBlob(b => b ? ok(b) : fail(new Error('sin vista previa')), 'image/jpeg', 0.82);
    };
    img.onerror = () => fail(new Error('imagen no válida'));
    img.src = URL.createObjectURL(file);
  });
}
$('#cancelar').addEventListener('click', () => $('#editor').close());
$('#duplicar').addEventListener('click', () => {
  if (!actual) return;
  const f = F();
  actual = null;
  $('#edTitulo').textContent = 'Nuevo producto (copia)';
  f.nombre.value = f.nombre.value + ' (copia)';
  f.sku.value = '';
  f.orden.value = '';
  $('#borrar').hidden = true; $('#duplicar').hidden = true;
  f.nombre.focus(); f.nombre.select();
  toast('Copia lista: cambia el nombre y guarda');
});
$('#guardar').addEventListener('click', async () => {
  const f = F();
  if (!f.nombre.value.trim()) { f.nombre.focus(); return; }
  const body = {
    nombre: f.nombre.value, sku: f.sku.value, precio: f.precio.value, orden: f.orden.value,
    categoria: f.categoria.value, descripcion: f.descripcion.value,
    etiquetas: [...$('#extras').querySelectorAll('input:checked')].map(i => i.value),
    fotos, activo: f.activo.checked, destacado: f.destacado.checked,
  };
  $('#guardar').disabled = true;
  try {
    if (actual) await api('/api/admin/productos/' + actual.dbId, { method: 'PUT', body: JSON.stringify(body) });
    else await api('/api/admin/productos', { method: 'POST', body: JSON.stringify(body) });
    $('#editor').close(); toast('Guardado ✓'); await cargar();
  } catch (err) { $('#formErr').textContent = err.message; $('#formErr').hidden = false; }
  $('#guardar').disabled = false;
});
$('#borrar').addEventListener('click', async () => {
  if (!actual || !confirm(`¿Eliminar "${actual.name}"? Se quita de la tienda y del bot.`)) return;
  try { await api('/api/admin/productos/' + actual.dbId, { method: 'DELETE' }); $('#editor').close(); toast('Eliminado'); await cargar(); }
  catch (err) { $('#formErr').textContent = err.message; $('#formErr').hidden = false; }
});

/* ---------- pestañas ---------- */
document.querySelectorAll('.ad-tab').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.ad-tab').forEach(x => x.classList.toggle('on', x === b));
  $('#lista').hidden = b.dataset.tab !== 'lista';
  $('#resenas').hidden = b.dataset.tab !== 'resenas';
  if (b.dataset.tab === 'resenas') cargarResenas().catch(err => toast(err.message));
}));

/* ---------- reseñas ---------- */
let resenas = [];
const estrellasTxt = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
async function cargarResenas() {
  const d = await api('/api/admin/resenas');
  resenas = d.resenas || [];
  const pend = resenas.filter(r => r.estado === 'pendiente').length;
  $('#pendientes').textContent = pend; $('#pendientes').hidden = !pend;
  pintarResenas();
}
function pintarResenas() {
  const est = $('#rEstado').value;
  const lista = resenas.filter(r => !est || r.estado === est);
  const nombreDe = sku => (productos.find(p => p.id === sku) || {}).name || sku.toUpperCase();
  $('#rLista').innerHTML = lista.length ? lista.map(r => `
    <li class="ad-resena" data-id="${r.id}">
      <div class="rh"><span class="rs">${estrellasTxt(r.rating)}</span> <b>${esc(r.nombre)}</b>${r.comuna ? ' · ' + esc(r.comuna) : ''} <span class="tag ${r.estado === 'aprobada' ? 'star' : r.estado === 'rechazada' ? 'off' : ''}">${esc(r.estado)}</span></div>
      <div class="ad-muted"><a class="ad-link" href="/producto/${esc(r.sku)}/#resenas" target="_blank" rel="noopener">${esc(nombreDe(r.sku))} ↗</a> · ${esc(String(r.created_at).slice(0, 16))}</div>
      <p>${esc(r.texto)}</p>
      <label class="ad-check"><input type="checkbox" data-ver${r.verificada ? ' checked' : ''}> Compra verificada (el cliente nos compró este producto)</label>
      <label>Respuesta pública (opcional)<textarea data-resp rows="2" maxlength="1000">${esc(r.respuesta || '')}</textarea></label>
      <div class="ad-racc">
        ${r.estado !== 'aprobada' ? '<button type="button" class="ad-btn" data-estado="aprobada">Publicar</button>' : ''}
        ${r.estado !== 'rechazada' ? '<button type="button" class="ad-btn ghost" data-estado="rechazada">Rechazar</button>' : ''}
        <button type="button" class="ad-btn ghost" data-guardar>Guardar respuesta</button>
        <button type="button" class="ad-btn danger" data-borrar>Eliminar</button>
      </div>
    </li>`).join('') : '<li class="ad-muted">No hay reseñas en esta vista.</li>';
}
$('#rEstado').addEventListener('change', pintarResenas);
$('#rLista').addEventListener('click', async e => {
  const li = e.target.closest('.ad-resena'); if (!li) return;
  const id = li.dataset.id;
  try {
    if (e.target.matches('[data-estado]')) {
      await api('/api/admin/resenas/' + id, { method: 'POST', body: JSON.stringify({ estado: e.target.dataset.estado, respuesta: li.querySelector('[data-resp]').value, verificada: li.querySelector('[data-ver]').checked }) });
      toast(e.target.dataset.estado === 'aprobada' ? 'Reseña publicada ✓' : 'Reseña rechazada'); await cargarResenas();
    } else if (e.target.matches('[data-guardar]')) {
      await api('/api/admin/resenas/' + id, { method: 'POST', body: JSON.stringify({ respuesta: li.querySelector('[data-resp]').value, verificada: li.querySelector('[data-ver]').checked }) });
      toast('Guardado ✓'); await cargarResenas();
    } else if (e.target.matches('[data-borrar]')) {
      if (!confirm('¿Eliminar esta reseña definitivamente?')) return;
      await api('/api/admin/resenas/' + id, { method: 'DELETE' }); toast('Reseña eliminada'); await cargarResenas();
    }
  } catch (err) { toast(err.message); }
});
$('#rLista').addEventListener('change', async e => {
  if (!e.target.matches('[data-ver]')) return;
  const li = e.target.closest('.ad-resena');
  try { await api('/api/admin/resenas/' + li.dataset.id, { method: 'POST', body: JSON.stringify({ verificada: e.target.checked }) }); toast('Guardado ✓'); }
  catch (err) { toast(err.message); }
});
// Mensaje para pedirle una reseña al cliente (se copia para pegarlo en WhatsApp)
$('#pedirResena').addEventListener('click', async () => {
  if (!actual) return;
  const txt = `¡Hola! Gracias por tu compra en Tienda Optimus Cars. ¿Nos ayudas con tu opinión sobre ${actual.name}? Te toma un minuto: https://tienda.optimuscars.cl/producto/${actual.id}/#resenas`;
  try { await navigator.clipboard.writeText(txt); toast('Mensaje copiado: pégalo en WhatsApp'); }
  catch (_) { prompt('Copia este mensaje y envíalo por WhatsApp:', txt); }
});

cargar().catch(() => mostrarLogin());
