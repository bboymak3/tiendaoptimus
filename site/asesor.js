/* ============================================================
   Asesor virtual · Optimus AI — chat propio de Tienda Optimus Cars.
   Conversa con la IA de OptimusBot (botproducto.makeseo.app, tenant 37) y
   muestra los productos que recomienda como tarjetas con foto, precio,
   "Ver fotos y ficha" y "Añadir" (carrito real de la tienda).
   Se incluye con: <link rel="stylesheet" href="/asesor.css"> + <script src="/asesor.js" defer>
   ============================================================ */
(function () {
  'use strict';
  var API = 'https://botproducto.makeseo.app/api/chat?t=37';
  var WA = '56945398710';
  var KEY = 'asesor_optimus_v2';

  var CHIPS = [
    ['🚙', 'Pisos 5D para mi auto', 'Quiero pisos Calce Perfecto 5D para mi auto'],
    ['🛻', 'Protector de cabina', '¿Qué protectores de cabina tienen?'],
    ['🔩', 'Barras y pisaderas', 'Busco barras antivuelco o pisaderas para mi camioneta'],
    ['🛡️', 'Defensas', '¿Qué defensas tienen?'],
    ['🔊', 'Radios y audio', 'Busco radio con pantalla o parlantes'],
    ['🔒', 'Alarmas y GPS', 'Busco alarma o GPS para mi vehículo'],
  ];

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); };
  var fmt = function (n) { return '$' + Number(n).toLocaleString('es-CL'); };
  var title = function (s) {
    return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()
      .replace(/(^|[\s(\/-])([a-záéíóúñü])/g, function (m, a, b) { return a + b.toUpperCase(); })
      .replace(/\b(\d+)d\b/gi, '$1D').replace(/\bLed\b/g, 'LED').replace(/\bGps\b/g, 'GPS').replace(/\bRav4\b/g, 'RAV4');
  };

  // ---------- estado (se conserva al cambiar de página) ----------
  var st = { history: [], session: null, open: false };
  try { var g = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (g && Array.isArray(g.history)) st = g; } catch (_) {}
  var save = function () { try { sessionStorage.setItem(KEY, JSON.stringify({ history: st.history.slice(-30), session: st.session, open: st.open })); } catch (_) {} };

  // ---------- catálogo (para las tarjetas) ----------
  var catalog = null;
  var recientes = []; // productos mostrados en la conversación (para el mensaje de WhatsApp)
  function loadCatalog() {
    if (catalog) return Promise.resolve(catalog);
    if (window.__PRODUCTS__ && window.__PRODUCTS__.products) catalog = window.__PRODUCTS__;
    return fetch('/api/productos').then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .catch(function () { return fetch('/products.json').then(function (r) { return r.json(); }); })
      .then(function (d) { if (d && d.products && d.products.length) { catalog = d; nombresNorm = null; } return catalog; })
      .catch(function () { return catalog; });
  }
  function catName(id) {
    var c = catalog && (catalog.categories || []).find(function (x) { return x.id === id; });
    return c ? c.name : '';
  }
  function findProduct(name) {
    var q = norm(name); if (!q || !catalog) return null;
    var ps = catalog.products, i;
    for (i = 0; i < ps.length; i++) if (norm(ps[i].name) === q) return ps[i];
    var c = ps.filter(function (p) { var n = norm(p.name); return n.indexOf(q) >= 0 || q.indexOf(n) >= 0; });
    c.sort(function (a, b) { return Math.abs(norm(a.name).length - q.length) - Math.abs(norm(b.name).length - q.length); });
    return c[0] || null;
  }

  // ---------- interfaz ----------
  var LOGO = '/img/logo-optimus-cars.webp';
  var root = document.createElement('div');
  root.className = 'as-root';
  root.innerHTML =
    '<button type="button" class="as-fab" aria-label="Abrir asesor virtual" aria-expanded="false">' +
      '<span class="as-onda" aria-hidden="true"></span>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.4-5.3A8.5 8.5 0 1 1 21 12Z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/></svg>' +
      '<span class="as-fab-tag">Asesor</span>' +
    '</button>' +
    '<section class="as-panel" role="dialog" aria-modal="false" aria-labelledby="asTitulo" hidden>' +
      '<header class="as-head">' +
        '<span class="as-logo"><img src="' + LOGO + '" alt="" width="30" height="36"><i></i></span>' +
        '<div class="as-tit"><b id="asTitulo">Asesor virtual • Optimus AI</b><small><i></i> En línea · <span class="as-count">Catálogo de la tienda</span></small></div>' +
        '<button type="button" class="as-cart" aria-label="Ver carrito"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3 3h2l.4 2H21a1 1 0 0 1 1 1.2l-1.6 7A1 1 0 0 1 19.4 14H8.1l.3 2H19a1 1 0 1 1 0 2H7.6a1 1 0 0 1-1-.8L4.2 5H3a1 1 0 1 1 0-2Z"/></svg><span class="as-cart-n" hidden>0</span></button>' +
        '<button type="button" class="as-x" aria-label="Cerrar asesor">✕</button>' +
      '</header>' +
      '<div class="as-msgs" aria-live="polite"></div>' +
      '<form class="as-form">' +
        '<input class="as-in" type="text" placeholder="Escribe qué buscas o el modelo de tu auto…" aria-label="Escribe tu consulta" maxlength="1500" autocomplete="off">' +
        '<button class="as-send" type="submit" aria-label="Enviar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7Z"/></svg></button>' +
      '</form>' +
      '<p class="as-note">Asistencia automatizada respaldada por el equipo de Optimus Cars.</p>' +
    '</section>';
  document.body.appendChild(root);

  var fab = root.querySelector('.as-fab'), panel = root.querySelector('.as-panel'),
      msgs = root.querySelector('.as-msgs'), form = root.querySelector('.as-form'),
      input = root.querySelector('.as-in'), send = root.querySelector('.as-send');

  function scroll() { msgs.scrollTop = msgs.scrollHeight; }

  // ---------- carrito (mismo carrito de la tienda: localStorage "to_cart") ----------
  function leerCarrito() { try { return JSON.parse(localStorage.getItem('to_cart') || '{}') || {}; } catch (_) { return {}; } }
  function contarCarrito() { var c = leerCarrito(), n = 0; for (var k in c) n += Number(c[k]) || 0; return n; }
  function pintarContador() {
    var n = contarCarrito(), b = root.querySelector('.as-cart-n');
    b.textContent = n; b.hidden = n === 0;
  }
  function agregarAlCarrito(id) {
    // En el inicio usa el carrito de la página; en las fichas lo guarda directo (se ve al volver a la tienda)
    if (typeof window.tiendaAddToCart === 'function') { if (!window.tiendaAddToCart(id)) return false; }
    else {
      var c = leerCarrito(); c[id] = Math.min(99, (Number(c[id]) || 0) + 1);
      try { localStorage.setItem('to_cart', JSON.stringify(c)); } catch (_) { return false; }
    }
    pintarContador();
    return true;
  }
  /** Un solo aviso de carrito al final del chat: se reemplaza en cada "Añadir" (no se apilan). */
  function avisoCarrito(nombre) {
    var viejo = msgs.querySelector('.as-ok-row'); if (viejo) viejo.remove();
    var c = leerCarrito(), n = 0, items = 0, total = 0, precios = {};
    if (catalog) catalog.products.forEach(function (x) { precios[x.id] = x.price; });
    for (var k in c) { var q = Number(c[k]) || 0; n += q; items++; if (precios[k] != null) total += precios[k] * q; }
    msgs.insertAdjacentHTML('beforeend', '<div class="as-row as-ok-row">' + avatar() + '<div class="as-bot as-ok">' +
      '<p>✓ Añadiste <b>' + esc(nombre) + '</b>.</p>' +
      '<p class="as-ok-res">🛒 Tu carrito: <b>' + n + ' producto' + (n === 1 ? '' : 's') + '</b>' + (total ? ' · ' + fmt(total) : '') + '</p>' +
      '<button type="button" class="as-vercarrito" data-ver-carrito>Ver carrito y enviar pedido</button></div></div>');
    scroll();
  }
  function verCarrito() {
    if (typeof window.tiendaOpenCart === 'function') { close(); window.tiendaOpenCart(); }
    else location.href = '/?carrito=1';
  }
  window.addEventListener('tienda:carrito', pintarContador);
  window.addEventListener('storage', function (e) { if (e.key === 'to_cart') pintarContador(); });
  function avatar() { return '<span class="as-ai" aria-hidden="true">AI</span>'; }

  // Texto del bot: escapa todo, luego **negrita** y links a sitios propios / WhatsApp
  function rich(t) {
    return esc(t)
      .replace(/\*\*([^*]{1,120})\*\*/g, '<b>$1</b>')
      .replace(/(https:\/\/(?:tienda\.optimuscars\.cl|optimuscars\.cl|wa\.me)[^\s<)]*)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  }

  function card(p) {
    var cat = catName((p.categories || [])[0]);
    var precio = p.price != null ? fmt(p.price) : 'Consultar';
    var sub = String(p.shortDesc || '').replace(/\s+/g, ' ').slice(0, 90);
    return '<article class="as-card">' +
      '<a class="as-card-img" href="/producto/' + encodeURIComponent(p.id) + '/"><img src="' + esc(p.images[0] || '/icon-192.png') + '" alt="' + esc(title(p.name)) + '" loading="lazy"></a>' +
      '<div class="as-card-info">' +
        '<span class="as-card-tag">' + esc((cat ? cat + ' • ' : '') + precio) + '</span>' +
        '<b class="as-card-name">' + esc(title(p.name)) + '</b>' +
        (sub ? '<span class="as-card-sub">' + esc(sub) + '</span>' : '') +
        '<span class="as-card-acts"><a href="/producto/' + encodeURIComponent(p.id) + '/">Ver fotos y ficha →</a>' +
        '<button type="button" data-add="' + esc(p.id) + '">+ Añadir</button>' +
        '<a class="as-card-wa" href="' + waHref([p]) + '" target="_blank" rel="noopener" aria-label="Pedir ' + esc(title(p.name)) + ' por WhatsApp" title="Pedir por WhatsApp (con foto)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.4-5.3A8.5 8.5 0 1 1 21 12Z"/></svg></a></span>' +
      '</div></article>';
  }

  var SITE = 'https://tienda.optimuscars.cl';
  var ficha = function (p) { return SITE + '/producto/' + encodeURIComponent(p.id) + '/'; };
  /** Mensaje de WhatsApp con cada producto: nombre, código, precio y link de la ficha
      (WhatsApp muestra la foto del producto como vista previa del link). */
  function waTexto(prods) {
    if (!prods || !prods.length) return 'Hola! Vengo del asesor virtual de Tienda Optimus Cars.';
    var l = ['¡Hola! Vengo del asesor virtual de Tienda Optimus Cars. Me interesa' + (prods.length > 1 ? 'n estos productos:' : ' este producto:'), ''];
    prods.slice(0, 5).forEach(function (p, i) {
      l.push((prods.length > 1 ? (i + 1) + ') ' : '') + '*' + title(p.name) + '*');
      l.push('Código: ' + String(p.id).toUpperCase() + ' · ' + (p.price != null ? fmt(p.price) : 'precio a consultar'));
      l.push('📷 ' + ficha(p));
      l.push('');
    });
    l.push('¿Me confirmas disponibilidad, instalación y despacho? ¡Gracias!');
    return l.join('\n');
  }
  function waHref(prods) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(waTexto(prods)); }
  function waBtn(prods) {
    return '<a class="as-wa" href="' + waHref(prods) + '" target="_blank" rel="noopener">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.4-5.3A8.5 8.5 0 1 1 21 12Z"/></svg> Contactar por WhatsApp</a>';
  }

  // Búsqueda local en el catálogo según lo que escribió el cliente (respaldo cuando la IA
  // responde con [LISTA] o con nombres que no calzan): nunca muestra productos al azar.
  var VACIAS = ' quiero busco buscar necesito tienen tienes tiene hay que cual cuales para por mi mis tu un una unos unas el la los las lo de del y o con sin al a en me muestra muestrame ver tipo tipos algo auto autos vehiculo vehiculos camioneta camionetas carro precio precios cuanto cuesta valen favor hola ';
  var raiz = function (w) { return w.length > 4 ? w.replace(/(es|s)$/, '') : w; };
  function buscar(consulta, n) {
    if (!catalog || !consulta) return [];
    var palabras = norm(consulta).split(' ').filter(function (w) { return w.length > 1 && VACIAS.indexOf(' ' + w + ' ') < 0; }).map(raiz);
    if (!palabras.length) return [];
    var res = [];
    catalog.products.forEach(function (p) {
      var nombre = ' ' + norm(p.name).split(' ').map(raiz).join(' ') + ' ';
      var cat = ' ' + norm((p.categories || []).join(' ').replace(/-/g, ' ')).split(' ').map(raiz).join(' ') + ' ';
      var pts = 0;
      palabras.forEach(function (w) { if (nombre.indexOf(' ' + w) >= 0) pts += 3; else if (cat.indexOf(' ' + w) >= 0) pts += 1; });
      if (pts >= 3) res.push([pts, p]);
    });
    res.sort(function (a, b) { return b[0] - a[0]; });
    return res.slice(0, n || 3).map(function (x) { return x[1]; });
  }

  /** Respuesta del bot: texto + tarjetas de [FOTO:...] / [LISTA]. consulta = mensaje del cliente que la originó. */
  // Producto mencionado en una línea de lista ("* Pisos Calce Perfecto 5D Toyota Yaris 2026: $151.000"):
  // gana el nombre del catálogo más largo que aparezca completo en la línea.
  var nombresNorm = null;
  function productoEnLinea(linea) {
    if (!catalog) return null;
    if (!nombresNorm) nombresNorm = catalog.products.map(function (p) { return [' ' + norm(p.name) + ' ', p]; });
    var l = ' ' + norm(linea) + ' ', mejor = null, largo = 0;
    nombresNorm.forEach(function (x) { if (x[0].length > largo && l.indexOf(x[0]) >= 0) { mejor = x[1]; largo = x[0].length; } });
    return mejor;
  }
  var ES_ITEM = /^\s*([*•\-–]|\d+[.)])\s+/;

  /** Respuesta del bot: intro arriba, tarjetas juntas y cierre abajo.
      Las tarjetas salen de [FOTO:...], de productos nombrados en listas de texto o, con [LISTA],
      de una búsqueda según lo que escribió el cliente. consulta = mensaje que originó la respuesta. */
  function botBubble(raw, intro, consulta) {
    var t = String(raw || '').replace(/\[PEDIDO\][\s\S]*?\[\/PEDIDO\]/g, '');
    var lista = /\[LISTA\]/.test(t);
    t = t.replace(/\[LISTA\]/g, '');
    var fotos = [], pedidas = 0, visto = false, antes = [], despues = [];
    var sumar = function (p) { if (p && fotos.indexOf(p) < 0) fotos.push(p); };
    t.split('\n').forEach(function (linea) {
      var conFoto = /\[FOTO:/.test(linea);
      var texto = linea.replace(/\[FOTO:\s*([^\]]{1,160})\]/g, function (m, n) { pedidas++; sumar(findProduct(n)); return ''; }).replace(/[ \t]+$/, '');
      var enLista = !conFoto && (ES_ITEM.test(texto) || /\$\s?\d/.test(texto)) ? productoEnLinea(texto) : null;
      if (enLista) sumar(enLista);
      if (conFoto || enLista) {
        visto = true;
        // Ítem corto (nombre / precio): lo muestra la tarjeta, se quita del texto
        if (texto.replace(ES_ITEM, '').replace(/[\s:,.;-]+$/, '').length <= 90) return;
      }
      (visto ? despues : antes).push(texto.replace(ES_ITEM, conFoto || enLista ? '' : '$&'));
    });
    var limpio = function (x) { return x.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^[\s,.;:]+/, '').trim(); };
    antes = limpio(antes); despues = limpio(despues);
    if ((lista || pedidas) && !fotos.length) fotos = buscar(consulta, 3);
    var mostrados = fotos.slice(0, 4);
    if (mostrados.length) recientes = mostrados.concat(recientes.filter(function (p) { return mostrados.indexOf(p) < 0; })).slice(0, 5);
    var cards = mostrados.map(card).join('');
    var mentionsWA = /whatsapp|persona real|asesor humano/i.test(antes + ' ' + despues);
    var html = '<div class="as-row">' + avatar() + '<div class="as-bot">' +
      (intro ? '<b class="as-hola">' + esc(intro) + '</b>' : '') +
      (antes ? '<p>' + rich(antes) + '</p>' : '') +
      (cards ? '<div class="as-cards">' + cards + '</div>' : '') +
      (despues ? '<p>' + rich(despues) + '</p>' : '') +
      (lista ? '<p><a class="as-more" href="/#catalogo">Ver el catálogo completo →</a></p>' : '') +
      (mentionsWA || mostrados.length ? waBtn(mostrados.length ? mostrados : recientes) : '') +
      '</div></div>';
    msgs.insertAdjacentHTML('beforeend', html);
    scroll();
  }
  function userBubble(t) {
    msgs.insertAdjacentHTML('beforeend', '<div class="as-row me"><div class="as-me">' + esc(t) + '</div></div>');
    scroll();
  }
  function welcome() {
    var n = catalog ? catalog.products.length : 166;
    botBubble('Conozco el precio, las fotos y la ficha de los ' + n + ' productos de la tienda: pisos Calce Perfecto 5D a la medida, protectores de cabina y accesorios 4x4. ¿Qué buscas para tu vehículo?', '¡Hola! Soy tu asesor virtual');
    msgs.insertAdjacentHTML('beforeend', '<div class="as-chips">' + CHIPS.map(function (c) {
      return '<button type="button" data-q="' + esc(c[2]) + '"><span aria-hidden="true">' + c[0] + '</span> ' + esc(c[1]) + '</button>';
    }).join('') + '<a data-wa-persona href="https://wa.me/' + WA + '" target="_blank" rel="noopener"><span aria-hidden="true">💬</span> Hablar con una persona</a></div>');
  }
  function typing(on) {
    var el = msgs.querySelector('.as-typing');
    if (on && !el) { msgs.insertAdjacentHTML('beforeend', '<div class="as-row as-typing">' + avatar() + '<div class="as-bot"><span class="as-dots"><i></i><i></i><i></i></span></div></div>'); scroll(); }
    if (!on && el) el.remove();
  }

  function render() {
    msgs.innerHTML = '';
    welcome();
    var ultima = '';
    st.history.forEach(function (m) { if (m.role === 'user') { ultima = m.content; userBubble(m.content); } else botBubble(m.content, null, ultima); });
    var c = root.querySelector('.as-count');
    if (catalog) c.textContent = catalog.products.length + ' productos';
  }

  var busy = false;
  function ask(text) {
    text = String(text || '').trim().slice(0, 1500);
    if (!text || busy) return false;
    busy = true; send.disabled = true; input.placeholder = 'Esperando respuesta…';
    var chips = msgs.querySelector('.as-chips'); if (chips && st.history.length === 0) chips.classList.add('used');
    userBubble(text);
    st.history.push({ role: 'user', content: text }); save();
    typing(true);
    // Si la IA no responde en 30 s, se corta y el chat queda libre para seguir escribiendo
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var corte = setTimeout(function () { if (ctrl) ctrl.abort(); }, 30000);
    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: st.history.slice(-12), session_id: st.session }),
      signal: ctrl ? ctrl.signal : undefined,
    }).then(function (r) { return r.json(); }).then(function (d) {
      typing(false);
      if (d.error) { botBubble('Ups, no pude responder ahora. Escríbenos por WhatsApp y te atendemos al tiro.\nhttps://wa.me/' + WA); return; }
      st.session = d.session_id || st.session;
      st.history.push({ role: 'assistant', content: d.response || '' }); save();
      botBubble(d.response, null, text);
    }).catch(function () {
      typing(false);
      botBubble('No alcancé a responder. Intenta de nuevo o escríbenos por WhatsApp: https://wa.me/' + WA);
    }).then(function () {
      clearTimeout(corte);
      busy = false; send.disabled = false;
      input.placeholder = 'Escribe qué buscas o el modelo de tu auto…';
    });
    return true;
  }

  function open() {
    panel.hidden = false; fab.hidden = true; fab.setAttribute('aria-expanded', 'true');
    st.open = true; save();
    loadCatalog().then(render);
    setTimeout(function () { input.focus(); }, 50);
  }
  function close() { panel.hidden = true; fab.hidden = false; fab.setAttribute('aria-expanded', 'false'); st.open = false; save(); fab.focus(); }

  fab.addEventListener('click', open);
  root.querySelector('.as-x').addEventListener('click', close);
  root.querySelector('.as-cart').addEventListener('click', verCarrito);
  pintarContador();
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
  // El texto solo se borra si de verdad se envió (si el bot aún responde, queda escrito)
  form.addEventListener('submit', function (e) { e.preventDefault(); if (ask(input.value)) input.value = ''; });
  msgs.addEventListener('click', function (e) {
    var per = e.target.closest('[data-wa-persona]');
    if (per) { per.href = recientes.length ? waHref(recientes) : 'https://wa.me/' + WA + '?text=' + encodeURIComponent('Hola! Quiero hablar con una persona de Tienda Optimus Cars.'); return; }
    var q = e.target.closest('[data-q]'); if (q) { ask(q.getAttribute('data-q')); return; }
    if (e.target.closest('[data-ver-carrito]')) { verCarrito(); return; }
    var a = e.target.closest('[data-add]');
    if (a) {
      var id = a.getAttribute('data-add');
      var p = catalog && catalog.products.find(function (x) { return x.id === id; });
      if (!agregarAlCarrito(id)) { a.textContent = 'No se pudo'; return; }
      a.textContent = '✓ Añadido';
      avisoCarrito(p ? title(p.name) : 'Producto');
    }
  });
  window.abrirAsesor = open;
  if (st.open && window.innerWidth >= 640) open();
})();
