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
function mostrarLogin() { $('#login').hidden = false; $('#lista').hidden = true; $('#salir').hidden = true; $('#pass').focus(); }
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
async function cargar() {
  const d = await api('/api/admin/productos');
  productos = d.productos; categorias = d.categorias;
  $('#login').hidden = true; $('#lista').hidden = false; $('#salir').hidden = false;
  pintar();
}
function pintar() {
  const q = slug($('#buscar').value);
  const lista = productos.filter(p => !q || slug(p.name + ' ' + p.id).includes(q));
  $('#resumen').textContent = `${lista.length} de ${productos.length} productos · ${productos.filter(p => !p.activo).length} ocultos`;
  $('#items').innerHTML = lista.map(p => `
    <li class="ad-item" data-id="${p.dbId}">
      <img src="${esc(p.images[0] || '/icon-192.png')}" alt="" loading="lazy">
      <div class="info">
        <div class="n">${esc(p.name)}</div>
        <div class="s">${esc(p.id.toUpperCase())} · ${esc(p.categoria || '')}${p.activo ? '' : '<span class="tag off">oculto</span>'}${p.destacado ? '<span class="tag star">★ destacado</span>' : ''}</div>
      </div>
      <div class="p">${fmt(p.price)}</div>
    </li>`).join('');
}
$('#buscar').addEventListener('input', pintar);
$('#items').addEventListener('click', e => { const li = e.target.closest('.ad-item'); if (li) abrir(productos.find(p => String(p.dbId) === li.dataset.id)); });
$('#nuevo').addEventListener('click', () => abrir(null));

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

cargar().catch(() => mostrarLogin());
