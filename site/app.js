/* Tienda Optimus — catálogo + carrito + pedidos por WhatsApp */
'use strict';

const WA_NUMBER = '56945398710';
const STORE = 'Tienda Optimus Cars';
const SITE = 'https://tienda.optimuscars.cl';
// Catálogo: respaldo estático (data.js) y luego el catálogo en vivo de /api/productos (panel admin)
let DATA = window.__PRODUCTS__ || { products: [], categories: [] };
let products = DATA.products || [];
let categories = DATA.categories || [];

const $ = s => document.querySelector(s);
const grid = $('#grid'), chips = $('#cats'), qInput = $('#q'), sortSel = $('#sort');
const state = { q: '', cat: 'todos', sort: 'featured' };
let cart = {};
try { cart = JSON.parse(localStorage.getItem('to_cart') || '{}'); } catch (_) { cart = {}; }
const saveCart = () => {
  try { localStorage.setItem('to_cart', JSON.stringify(cart)); } catch (_) {}
  // avisa al asesor (asesor.js) para actualizar su contador
  try { window.dispatchEvent(new CustomEvent('tienda:carrito')); } catch (_) {}
};

/* ---------- utilidades ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const titleCase = s => String(s ?? '')
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .replace(/(^|[\s(\/-])([a-záéíóúñü])/g, (m, a, b) => a + b.toUpperCase());
const fmt = n => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(n);
const priceLabel = p => p && p.price != null ? fmt(p.price) : 'Precio a consultar';
const byId = id => products.find(p => p.id === id);
const codigo = p => String(p.id || '').toUpperCase();
const fichaUrl = p => `${SITE}/producto/${encodeURIComponent(p.id)}/`;
const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#EAF4DE"/><path d="M120 190 L150 130 L180 190" fill="none" stroke="#7CB342" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><circle cx="150" cy="205" r="9" fill="#9DBF80"/></svg>`);

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 1800);
}

/* ---------- categorías ---------- */
function renderChips() {
  const total = products.length;
  const mk = (id, name, count) =>
    `<button class="chip${state.cat === id ? ' active' : ''}" data-cat="${esc(id)}">${esc(name)}<span class="n">${count}</span></button>`;
  chips.innerHTML =
    mk('todos', 'Todos', total) +
    categories.map(c => mk(c.id, nombreCat(c.id), c.count)).join('');
  chips.querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => {
    state.cat = b.dataset.cat; renderChips(); renderGrid();
  }));
}

/* ---------- catálogo ---------- */
function filtered() {
  const q = state.q.trim().toLowerCase();
  let list = products.filter(p => {
    if (state.cat !== 'todos' && !p.categories.includes(state.cat)) return false;
    if (!q) return true;
    const hay = (p.name + ' ' + (p.shortDesc || '') + ' ' + (p.longDesc || '') + ' ' + p.categories.join(' ')).toLowerCase();
    return q.split(/\s+/).every(w => hay.includes(w));
  });
  if (state.sort === 'price-asc') list = [...list].sort((a, b) => (a.price ?? 1e12) - (b.price ?? 1e12));
  if (state.sort === 'price-desc') list = [...list].sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
  if (state.sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return list;
}

// Tarjeta de producto (catálogo, secciones por categoría y relacionados)
const cardHTML = p => `
    <article class="card" data-id="${esc(p.id)}">
      <img src="${esc(p.images[0] || PLACEHOLDER)}" alt="${esc(titleCase(p.name))}" loading="lazy">
      <div class="c-body">
        <h3><a href="/producto/${esc(p.id)}/">${esc(titleCase(p.name))}</a></h3>
        <div class="c-price${p.price == null ? ' na' : ''}">${esc(priceLabel(p))}</div>
        <div class="c-actions">
          <button class="add" data-add="${esc(p.id)}">Añadir</button>
          <button class="wa" data-wa="${esc(p.id)}" aria-label="Pedir por WhatsApp">
            <svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2Zm5 13.6c-.2.6-1.2 1.2-1.7 1.2-.4.1-1 .1-1.6-.1a13 13 0 0 1-2.4-1c-1.7-1-3.4-2.9-4.3-4.8-.4-.9-.6-1.7-.4-2.3.1-.5.5-.9.8-1.2.2-.2.4-.3.6-.3h.5c.2 0 .4 0 .5.4l.8 1.9c0 .2.1.3 0 .5l-.4.6c-.1.2-.3.4-.1.7.3.6.8 1.2 1.3 1.7.6.5 1.1.9 1.8 1.2.3.1.5.1.6-.1l.7-.9c.2-.2.3-.2.6-.1l1.8.9c.3.1.4.3.4.4 0 .3 0 .8-.2 1.3Z"/></svg>
          </button>
        </div>
      </div>
    </article>`;

/* ---------- secciones por categoría (vista inicial) ---------- */
// Orden y textos de cada sección; una categoría nueva del panel aparece al final con su nombre.
const SECCIONES = [
  ['pisos-calce-perfecto-5d', 'Pisos Calce Perfecto 5D', 'Pisos a la medida de tu modelo, para 5 y 7 asientos: protegen la alfombra del barro, el agua y la arena.'],
  ['protectores-de-cabina', 'Protectores de cabina', 'Protección para el interior de la cabina de tu camioneta.'],
  ['pisaderas', 'Pisaderas', 'Estribos laterales para subir y bajar fácil y proteger los costados.'],
  ['defensas', 'Defensas', 'Defensas delanteras y traseras para trabajo pesado y 4x4.'],
  ['cubre-pick-up', 'Cubre pick-up y tapas', 'Cubre pick-up, tapas plegables y retráctiles para proteger la carga de la tolva.'],
  ['tapas-plegables', 'Tapas plegables', 'Tapas plegables para la tolva.'],
  ['tapa-retractil', 'Tapa retráctil', 'Tapas retráctiles para la tolva.'],
  ['equipamiento', 'Equipamiento 4x4', 'Barras, portaequipajes, ganchos, enganches y accesorios para equipar tu camioneta.'],
  ['minero', 'Equipamiento minero', 'Accesorios exigidos para faenas y minería.'],
  ['iluminacion', 'Iluminación', 'Focos, barras LED y luces auxiliares.'],
  ['sistemas-de-audio', 'Audio', 'Radios, parlantes, amplificadores y subwoofers.'],
  ['sistemas-video', 'Cámaras y video', 'Cámaras de retroceso, pantallas y sensores para estacionar.'],
  ['sistemas-de-seguridad', 'Seguridad', 'Alarmas, cierres centralizados, GPS y bloqueos para proteger tu vehículo.'],
  ['accesorios-automotrices', 'Accesorios', 'Accesorios útiles para el día a día de tu auto.'],
  ['otros', 'Otros productos', 'Más productos de la tienda.'],
];
const POR_SECCION = 10;
const nombreCat = id => (SECCIONES.find(s => s[0] === id) || [])[1] || ((categories.find(c => c.id === id) || {}).name) || id;
function seccionesOrdenadas() {
  const ids = SECCIONES.map(s => s[0]);
  const extra = categories.map(c => c.id).filter(id => !ids.includes(id));
  return [...ids, ...extra]
    .map(id => ({ id, nombre: nombreCat(id), texto: (SECCIONES.find(s => s[0] === id) || [])[2] || '',
      items: products.filter(p => p.categories.includes(id)) }))
    .filter(s => s.items.length);
}
// Con foto y precio primero, para que cada sección se vea completa
const vistosos = list => [...list].sort((a, b) => (!!b.images[0] - !!a.images[0]) || ((b.price != null) - (a.price != null)));
function renderSecciones() {
  const box = $('#secciones');
  box.innerHTML = seccionesOrdenadas().map(s => `
    <section class="seccion" id="sec-${esc(s.id)}" aria-labelledby="sec-t-${esc(s.id)}">
      <div class="sec-head">
        <div>
          <h2 id="sec-t-${esc(s.id)}">${esc(s.nombre)} <span class="sec-n">${s.items.length}</span></h2>
          ${s.texto ? `<p>${esc(s.texto)}</p>` : ''}
        </div>
        <button type="button" class="sec-ver" data-vercat="${esc(s.id)}">Ver ${s.items.length > 1 ? 'los ' + s.items.length : 'producto'} →</button>
      </div>
      <div class="sec-fila">${vistosos(s.items).slice(0, POR_SECCION).map(cardHTML).join('')}${s.items.length > POR_SECCION ? `
        <button type="button" class="sec-mas" data-vercat="${esc(s.id)}"><b>+${s.items.length - POR_SECCION}</b><span>Ver todos en ${esc(s.nombre)}</span></button>` : ''}</div>
    </section>`).join('');
}
function verCategoria(id) {
  state.cat = id; state.q = ''; if (qInput) qInput.value = '';
  renderChips(); renderGrid();
  const t = document.getElementById('catalogo'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderGrid() {
  // Sin filtro ni búsqueda: secciones por categoría. Con filtro, búsqueda u orden: parrilla.
  const porSecciones = state.cat === 'todos' && !state.q.trim() && state.sort === 'featured';
  $('#secciones').hidden = !porSecciones;
  grid.hidden = porSecciones;
  const volver = $('#volverSecciones'); if (volver) volver.hidden = porSecciones;
  if (porSecciones) {
    renderSecciones();
    $('#results').textContent = `${products.length} productos en ${seccionesOrdenadas().length} secciones`;
    $('#empty').hidden = true;
    return;
  }
  const list = filtered();
  $('#empty').hidden = list.length > 0;
  grid.innerHTML = list.map(cardHTML).join('');
  $('#results').textContent = `${list.length} producto${list.length === 1 ? '' : 's'}` + (state.cat !== 'todos' ? ` en ${nombreCat(state.cat)}` : '');
}

function clicCatalogo(e) {
  if (e.target.closest('a')) return; // el título abre la ficha propia del producto
  const add = e.target.closest('[data-add]');
  const wa = e.target.closest('[data-wa]');
  if (add) { addToCart(add.dataset.add, 1); return; }
  if (wa) { buyNow(wa.dataset.wa, 1); return; }
  const ver = e.target.closest('[data-vercat]');
  if (ver) { verCategoria(ver.dataset.vercat); return; }
  const card = e.target.closest('.card');
  if (card) openModal(card.dataset.id);
}
grid.addEventListener('click', clicCatalogo);
$('#secciones').addEventListener('click', clicCatalogo);
{ const v = $('#volverSecciones'); if (v) v.addEventListener('click', () => {
  state.cat = 'todos'; state.q = ''; state.sort = 'featured'; if (qInput) qInput.value = ''; sortSel.value = 'featured';
  renderChips(); renderGrid();
  const t = document.getElementById('catalogo'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
}); }

qInput.addEventListener('input', () => { state.q = qInput.value; renderGrid(); });
sortSel.addEventListener('change', () => { state.sort = sortSel.value; renderGrid(); });

/* ---------- modal producto ---------- */
let modalProduct = null, modalQty = 1;
function openModal(id) {
  const p = byId(id); if (!p) return;
  modalProduct = p; modalQty = 1;
  const img = $('#mImg');
  img.onerror = () => { img.onerror = null; img.src = PLACEHOLDER; };
  img.src = p.images[0] || PLACEHOLDER;
  $('#mImg').alt = titleCase(p.name);
  $('#mName').textContent = titleCase(p.name);
  const sku = $('#mSku'); if (sku) sku.textContent = 'Código: ' + codigo(p);
  const pe = $('#mPrice');
  pe.textContent = priceLabel(p);
  pe.className = 'm-price' + (p.price == null ? ' na' : '');
  $('#mDesc').textContent = p.shortDesc || '';
  $('#mLong').textContent = p.longDesc || '';
  $('#mLong').style.display = p.longDesc ? '' : 'none';
  $('#qtyVal').textContent = '1';
  const link = $('#mLink'); if (link) link.href = '/producto/' + encodeURIComponent(p.id) + '/';
  $('#mThumbs').innerHTML = (p.images.length > 1 ? p.images : p.images)
    .map((src, i) => `<img src="${esc(src)}" data-i="${i}" class="${i === 0 ? 'sel' : ''}" alt="imagen ${i + 1}">`).join('');
  renderRelacionados(p);
  $('#modal').hidden = false; document.body.style.overflow = 'hidden';
  $('#modal').scrollTop = 0; const mc = $('#modal .modal-card'); if (mc) mc.scrollTop = 0;
  $('#mThumbs').querySelectorAll('img').forEach(t => t.addEventListener('click', () => {
    $('#mImg').src = p.images[+t.dataset.i];
    $('#mThumbs').querySelectorAll('img').forEach(x => x.classList.remove('sel'));
    t.classList.add('sel');
  }));
}
// Productos relacionados: misma categoría (y luego las otras categorías del producto)
function renderRelacionados(p) {
  const box = $('#mRel'); if (!box) return;
  const vistos = new Set([p.id]); const rel = [];
  const cats = state.cat !== 'todos' && p.categories.includes(state.cat) ? [state.cat, ...p.categories.filter(c => c !== state.cat)] : p.categories;
  for (const c of cats) for (const x of vistosos(products.filter(x => x.categories.includes(c)))) {
    if (rel.length >= 8) break;
    if (!vistos.has(x.id)) { vistos.add(x.id); rel.push(x); }
  }
  box.hidden = !rel.length;
  if (!rel.length) { box.innerHTML = ''; return; }
  const cat = cats[0];
  box.innerHTML = `<div class="sec-head"><h3>Productos relacionados${cat ? ' · ' + esc(nombreCat(cat)) : ''}</h3>` +
    (cat ? `<button type="button" class="sec-ver" data-relcat="${esc(cat)}">Ver sección →</button>` : '') +
    `</div><div class="sec-fila">${rel.map(r => `
      <button type="button" class="rel" data-rel="${esc(r.id)}">
        <img src="${esc(r.images[0] || PLACEHOLDER)}" alt="" loading="lazy">
        <span class="rel-n">${esc(titleCase(r.name))}</span>
        <span class="rel-p${r.price == null ? ' na' : ''}">${esc(priceLabel(r))}</span>
      </button>`).join('')}</div>`;
}
document.getElementById('mRel')?.addEventListener('click', e => {
  const r = e.target.closest('[data-rel]'); if (r) { openModal(r.dataset.rel); return; }
  const c = e.target.closest('[data-relcat]'); if (c) { closeModal(); verCategoria(c.dataset.relcat); }
});
function closeModal() { $('#modal').hidden = true; document.body.style.overflow = ''; modalProduct = null; }
$('#modalClose').addEventListener('click', closeModal);
$('#qtyMinus').addEventListener('click', () => { modalQty = Math.max(1, modalQty - 1); $('#qtyVal').textContent = modalQty; });
$('#qtyPlus').addEventListener('click', () => { modalQty = Math.min(99, modalQty + 1); $('#qtyVal').textContent = modalQty; });
$('#mAdd').addEventListener('click', () => { if (modalProduct) { addToCart(modalProduct.id, modalQty); closeModal(); } });
$('#mBuy').addEventListener('click', () => { if (modalProduct) { buyNow(modalProduct.id, modalQty); } });

/* ---------- carrito ---------- */
function addToCart(id, qty) {
  cart[id] = (cart[id] || 0) + qty;
  saveCart(); renderCart(); toast('Añadido al carrito ✓');
}
function setQty(id, qty) {
  if (qty <= 0) delete cart[id]; else cart[id] = Math.min(99, qty);
  saveCart(); renderCart();
}
function cartEntries() { return Object.entries(cart).map(([id, q]) => ({ p: byId(id), q })).filter(x => x.p); }
function renderCart() {
  const items = cartEntries();
  const n = items.reduce((a, x) => a + x.q, 0);
  const badge = $('#cartCount');
  badge.hidden = n === 0; badge.textContent = n;
  const box = $('#cartItems');
  if (!items.length) {
    box.innerHTML = '<p class="cart-empty">Tu carrito está vacío.<br>Añade productos del catálogo.</p>';
  } else {
    box.innerHTML = items.map(({ p, q }) => `
      <div class="ci" data-id="${esc(p.id)}">
        <img src="${esc(p.images[0] || PLACEHOLDER)}" alt="">
        <div class="ci-info">
          <div class="ci-name">${esc(titleCase(p.name))}</div>
          <div class="ci-sku">Código: ${esc(codigo(p))}</div>
          <div class="ci-price">${esc(priceLabel(p))}</div>
        </div>
        <div class="stepper">
          <button data-less aria-label="Menos">−</button><span>${q}</span><button data-more aria-label="Más">+</button>
        </div>
        <button class="del" data-del aria-label="Quitar">✕</button>
      </div>`).join('');
    box.querySelectorAll('.ci').forEach(row => {
      const id = row.dataset.id;
      row.querySelector('[data-less]').onclick = () => setQty(id, (cart[id] || 0) - 1);
      row.querySelector('[data-more]').onclick = () => setQty(id, (cart[id] || 0) + 1);
      row.querySelector('[data-del]').onclick = () => setQty(id, 0);
    });
  }
  const total = items.filter(x => x.p.price != null).reduce((a, x) => a + x.p.price * x.q, 0);
  $('#cartTotal').textContent = fmt(total);
}
function openDrawer() { $('#drawer').hidden = false; $('#overlay').hidden = false; document.body.style.overflow = 'hidden'; renderCart(); }
function closeDrawer() { $('#drawer').hidden = true; $('#overlay').hidden = true; document.body.style.overflow = ''; }
$('#cartBtn').addEventListener('click', openDrawer);
$('#cartClose').addEventListener('click', closeDrawer);
$('#overlay').addEventListener('click', closeDrawer);
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeDrawer(); } });

/* ---------- WhatsApp ---------- */
function waLink(text) { return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`; }
function buyNow(id, qty) {
  const p = byId(id); if (!p) return;
  const name = titleCase(p.name);
  const price = p.price != null ? fmt(p.price) : 'precio por confirmar';
  const text =
    `¡Hola! Quiero comprar en ${STORE}:\n\n` +
    `🛒 *${name}*\n` +
    `Código: ${codigo(p)}\n` +
    `Precio: ${price}\n` +
    `Cantidad: ${qty}\n` +
    `Foto y ficha: ${fichaUrl(p)}\n\n` +
    `¿Me confirmas disponibilidad y despacho? ¡Gracias!`;
  window.open(waLink(text), '_blank', 'noopener');
}
$('#waCheckout').addEventListener('click', () => {
  const items = cartEntries();
  if (!items.length) { toast('El carrito está vacío'); return; }
  const lines = [`¡Hola! Quiero hacer un pedido en ${STORE}:`, ''];
  let total = 0;
  // Cada producto lleva su código y el link a su ficha: WhatsApp muestra la foto del primero
  // como vista previa y el resto se abre con un toque.
  items.forEach(({ p, q }, i) => {
    if (p.price != null) total += p.price * q;
    lines.push(`${i + 1}) *${titleCase(p.name)}*`);
    lines.push(`   Código: ${codigo(p)} · Cantidad: ${q} · ${p.price != null ? fmt(p.price) + ' c/u' : 'precio por confirmar'}`);
    lines.push(`   📷 ${fichaUrl(p)}`);
  });
  if (total > 0) { lines.push('', `*Total estimado: ${fmt(total)}*`); }
  lines.push('', '¿Me confirmas disponibilidad y despacho? ¡Gracias!');
  window.open(waLink(lines.join('\n')), '_blank', 'noopener');
});

/* ---------- accesos rápidos del hero ---------- */
document.querySelectorAll('[data-herocat]').forEach(b => {
  b.addEventListener('click', () => {
    verCategoria(b.dataset.herocat);
  });
});

/* ---------- inicio ---------- */
// Catálogo en vivo (lo que se edita en /admin). Si no responde, queda el respaldo de data.js.
async function cargarCatalogoEnVivo() {
  try {
    const r = await fetch('/api/productos', { headers: { Accept: 'application/json' } });
    if (!r.ok || !(r.headers.get('Content-Type') || '').includes('json')) return;
    const d = await r.json();
    if (!Array.isArray(d.products) || !d.products.length) return;
    DATA = d; products = d.products; categories = d.categories || [];
    // quita del carrito productos que ya no existen
    for (const id of Object.keys(cart)) if (!byId(id)) delete cart[id];
    saveCart();
    renderChips(); renderGrid(); renderCart();
    const id = new URLSearchParams(location.search).get('p');
    if (id && byId(id) && $('#modal').hidden) openModal(id);
  } catch (_) { /* respaldo estático */ }
}
// Enlaces directos: ?cat=<categoría> filtra el catálogo y ?p=<producto> abre su ficha
// (los usan las fichas /producto/<id>/ y optimuscars.cl).
(function () {
  const qs = new URLSearchParams(location.search);
  const cat = qs.get('cat');
  if (cat && categories.some(c => c.id === cat)) state.cat = cat;
})();
renderChips();
renderGrid();
renderCart();
(function () {
  const qs = new URLSearchParams(location.search);
  const id = qs.get('p');
  if (id && byId(id)) openModal(id);
  else if (qs.get('cat')) { const t = document.getElementById('catalogo'); if (t) t.scrollIntoView({ block: 'start' }); }
})();

/* ---------- asesor virtual (asesor.js) ---------- */
// Las tarjetas del asesor agregan al carrito real de la tienda
// Desde el asesor: sin el aviso flotante (el chat muestra su propio resumen del carrito)
window.tiendaAddToCart = id => { if (!byId(id)) return false; cart[id] = Math.min(99, (cart[id] || 0) + 1); saveCart(); renderCart(); return true; };
window.tiendaOpenCart = () => openDrawer();
// ?carrito=1 abre el carrito (lo usa el asesor desde las fichas de producto)
if (new URLSearchParams(location.search).get('carrito') === '1') openDrawer();
// Si el carrito cambió en otra página (asesor en una ficha), recargarlo al volver
window.addEventListener('pageshow', () => {
  try { cart = JSON.parse(localStorage.getItem('to_cart') || '{}') || {}; } catch (_) {}
  renderCart();
});


cargarCatalogoEnVivo();

/* ---------- descarga del catálogo PDF (evento para Google Tag Manager / GA4) ---------- */
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('[data-evento="descarga_catalogo_pdf"]');
  if (!a) return;
  try { (window.dataLayer = window.dataLayer || []).push({ event: 'descarga_catalogo_pdf', ubicacion: a.closest('footer') ? 'pie' : 'catalogo' }); } catch (_) {}
});
