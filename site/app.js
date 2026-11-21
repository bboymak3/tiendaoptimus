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
  // Orden de asignación: cada producto aparece una vez, en la primera sección (la más específica) que le corresponde.
  // Cada descripción tiene 300 caracteres o más (se muestra centrada bajo el H2 de la categoría).
  ['pisos-calce-perfecto-5d', 'Pisos Calce Perfecto 5D', 'Los Pisos Calce Perfecto 5D son bandejas termoformadas hechas a la medida de cada modelo, para autos y camionetas de 5 y 7 asientos. Cubren todo el piso con bordes altos que retienen el barro, el agua, la nieve y la arena, protegen la alfombra original y se lavan en minutos. Tenemos modelos para Toyota, Hyundai, Nissan, Mitsubishi, Ford, Kia, Chevrolet, Peugeot, Chery y Jetour, con instalación en nuestro taller de Santiago.'],
  ['protectores-de-cabina', 'Protectores de cabina', 'Los protectores de cabina se fabrican a la medida de cada camioneta para proteger la tolva de golpes, rayas y humedad cuando transportas herramientas, materiales o equipaje. Son resistentes al agua, fáciles de limpiar y ayudan a mantener el valor de reventa de tu pick-up. Hoy tenemos modelos para Toyota Hilux 2026 y Mitsubishi L200 2026; si tu camioneta es otra, consúltanos por WhatsApp.'],
  ['pisaderas', 'Pisaderas', 'Las pisaderas o estribos laterales facilitan subir y bajar de la camioneta, sobre todo para niños, adultos mayores y trabajos con carga, y además protegen los costados de piedras y golpes. Tenemos pisaderas de tubo, planas de aluminio, bicolor, cromadas, TRD, Raptor, Safari y eléctricas retráctiles, para modelos como Hilux, L200, D-Max, Navara, F-150, RAM 1500 y Silverado. Las instalamos en nuestro taller.'],
  ['defensas', 'Defensas', 'Las defensas delanteras refuerzan el frontal de tu camioneta y la preparan para el trabajo pesado, los caminos rurales y el uso 4x4. Tenemos defensas de acero altas y bajas, cromadas, negras, de poliuretano y modelos con focos o luces LED integradas, disponibles para camionetas como Toyota Hilux Revo, Ford Ranger, Nissan NP-300 y Navara, Mazda BT-50 y Mitsubishi L200. Te asesoramos para elegir la más adecuada.'],
  ['cubre-pick-up', 'Cubre pick-up y tapas', 'Protege la carga de la tolva con cubre pick-up, lonas marítimas y tapas plegables o retráctiles. Además de resguardar lo que transportas de la lluvia, el polvo y los robos, mejoran la aerodinámica de la camioneta. La tapa retráctil soporta hasta 150 kilos, es 99% impermeable e incluye luces LED. También tenemos cubre bordes y accesorios de lona para dejar tu pick-up completa y protegida.'],
  ['tapas-plegables', 'Tapas plegables', 'Las tapas plegables cubren la tolva de tu camioneta con paneles rígidos que se abren por secciones, para cargar y descargar sin retirar la tapa completa. Protegen lo que transportas de la lluvia, el polvo y los robos, y mejoran la aerodinámica en carretera. Te ayudamos a elegir el modelo correcto para tu pick-up y coordinamos la instalación en nuestro taller de Santiago Centro.'],
  ['tapa-retractil', 'Tapa retráctil', 'La tapa retráctil se enrolla dentro de un cajón en la cabecera de la tolva, así puedes abrirla por completo o solo una parte según lo que transportes. Protege la carga contra robos, soporta hasta 150 kilos, es 99% impermeable, mejora la aerodinámica e incluye luces LED. Es una de las mejoras más prácticas para camionetas de trabajo y de uso familiar; consúltanos por tu modelo.'],
  ['iluminacion', 'Iluminación', 'Mejora la visibilidad de tu vehículo con barras LED, luces LED auxiliares, luces tipo Raptor y focos para caminos de noche, faenas y rutas sin iluminación. La iluminación adicional te permite ver mejor y ser visto, algo clave en caminos rurales, ripio y zonas de neblina. Contamos con barras universales y modelos para camionetas, y realizamos la instalación eléctrica en nuestro taller de Santiago.'],
  ['sistemas-de-audio', 'Audio', 'Renueva el sonido de tu auto con radios de un DIN y radios con pantalla, parlantes, amplificadores y subwoofers de marcas como Pioneer, JBL, Kenwood, Blaupunkt, Boss, Focal, Sansui y Hawk. Las radios con pantalla suman conectividad para tu teléfono y entretenimiento en la ruta. Te asesoramos para elegir un equipo compatible con tu vehículo y hacemos la instalación completa en nuestro taller.'],
  ['sistemas-video', 'Cámaras y video', 'Las cámaras de retroceso ayudan a estacionar y maniobrar con más seguridad, especialmente en camionetas y vehículos grandes con puntos ciegos. Se conectan a la radio con pantalla o a un monitor propio y muestran lo que hay detrás del vehículo al poner reversa. Las radios con pantalla y las cabeceras con pantalla para los pasajeros las encuentras en la sección Audio. Realizamos la instalación en el taller.'],
  ['sistemas-de-seguridad', 'Seguridad', 'Protege tu vehículo contra robos con alarmas, inmovilizadores, cierres centralizados, chapas y cilindros de seguridad, traba ruedas, GPS tracker con seguimiento en tiempo real y grabado de patente en los vidrios. También instalamos sensores de retroceso y cámaras, y reparamos alzavidrios. Combina varias soluciones para una protección completa y coordina la instalación en nuestro taller de Santiago Centro.'],
  ['minero', 'Equipamiento minero', 'El equipamiento minero prepara camionetas para operar en faenas mineras, donde se exigen estándares estrictos de seguridad y cumplimiento normativo. Nuestro kit minero certificado reúne los elementos que piden las empresas para el ingreso y la operación de vehículos en faena. Si necesitas habilitar una o varias camionetas de tu flota, cotiza el kit por WhatsApp y te asesoramos según el yacimiento.'],
  ['accesorios-automotrices', 'Accesorios y servicios', 'Accesorios y servicios para el día a día de tu auto: baterías, bocinas de alto volumen, plumillas, carga de aire acondicionado, compresores de aire acondicionado y venta e instalación de parabrisas, vidrios de puertas, lunetas y aletas. Son soluciones prácticas para mantener tu vehículo funcionando bien y seguro en la ciudad y en carretera. La mayoría se realiza en nuestro taller de Eduardo Matte 1998, Santiago Centro.'],
  ['equipamiento', 'Equipamiento 4x4', 'Equipa tu camioneta para el trabajo y la aventura: barras antivuelco y safari, barras y parrillas de techo, racks de carga, portaequipajes, porta bicicletas, tiros de arrastre, fangueras, deflectores, llantas de aluminio, neumáticos, cadenas para nieve, cajas de herramientas y más. Cada accesorio suma utilidad, seguridad y presencia a tu 4x4. Te asesoramos para elegir lo correcto según tu modelo y uso.'],
  ['otros', 'Otros productos', 'Más productos de la Tienda Optimus Cars que complementan el equipamiento de tu auto o camioneta, como ganchos de amarre, parachoques originales, pisaderas especiales y equipos de audio. Si buscas un accesorio que no aparece en el catálogo, escríbenos por WhatsApp: trabajamos con varios proveedores y podemos conseguirlo e instalarlo en nuestro taller de Santiago Centro.'],
];
const nombreCat = id => (SECCIONES.find(s => s[0] === id) || [])[1] || ((categories.find(c => c.id === id) || {}).name) || id;
function seccionesOrdenadas() {
  const ids = SECCIONES.map(s => s[0]);
  const extra = categories.map(c => c.id).filter(id => !ids.includes(id));
  const orden = [...ids.slice(0, -1), ...extra, ids[ids.length - 1]];
  const usados = new Set();
  return orden.map(id => {
    const items = products.filter(p => !usados.has(p.id) && p.categories.includes(id));
    items.forEach(p => usados.add(p.id));
    return { id, nombre: nombreCat(id), texto: (SECCIONES.find(s => s[0] === id) || [])[2] || '', items };
  }).filter(s => s.items.length);
}
// Con foto y precio primero, para que cada sección se vea completa
const vistosos = list => [...list].sort((a, b) => (!!b.images[0] - !!a.images[0]) || ((b.price != null) - (a.price != null)));
// Cada categoría muestra hasta POR_PAGINA productos; "Ver más" abre los siguientes en la misma página.
const POR_PAGINA = 10;
const botonVerMas = (id, quedan) => quedan > 0
  ? `<button type="button" class="sec-vermas" data-vermas="${esc(id)}">Ver más productos <span>(${quedan} más)</span></button>`
  : '';
function renderSecciones() {
  const box = $('#secciones');
  const secs = seccionesOrdenadas();
  box.innerHTML = secs.map(s => `
    <section class="seccion" id="sec-${esc(s.id)}" aria-labelledby="sec-t-${esc(s.id)}">
      <div class="sec-cab">
        <h2 id="sec-t-${esc(s.id)}">${esc(s.nombre)} <span class="sec-n">${s.items.length}</span></h2>
        ${s.texto ? `<p>${esc(s.texto)}</p>` : ''}
      </div>
      <div class="grid sec-grid">${vistosos(s.items).map((p, i) => i < POR_PAGINA ? cardHTML(p) : cardHTML(p).replace('<article class="card"', '<article hidden data-extra class="card"')).join('')}</div>
      <div class="sec-pie">${botonVerMas(s.id, s.items.length - POR_PAGINA)}</div>
    </section>`).join('');
  return secs.length;
}
// Muestra los siguientes POR_PAGINA productos ocultos de una categoría
function verMas(id) {
  const sec = document.getElementById('sec-' + id); if (!sec) return;
  const ocultos = [...sec.querySelectorAll('.card[data-extra][hidden]')];
  ocultos.slice(0, POR_PAGINA).forEach(c => { c.hidden = false; });
  const quedan = ocultos.length - POR_PAGINA;
  sec.querySelector('.sec-pie').innerHTML = botonVerMas(id, quedan);
  const primero = ocultos[0]; if (primero) { const b = primero.querySelector('.add'); if (b) b.focus({ preventScroll: true }); }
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
    const n = renderSecciones();
    $('#results').textContent = `${products.length} productos · ${n} categorías`;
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
  const mas = e.target.closest('[data-vermas]');
  if (mas) { verMas(mas.dataset.vermas); return; }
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
