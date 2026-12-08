/*
  Modales de Instagram y Perfil de Google de Optimus Cars SPA.
  Se usa en optimuscars.cl (public/perfiles-modal.js) y en tienda.optimuscars.cl (site/perfiles-modal.js):
  si cambias uno, copia el archivo al otro repositorio.

  - Cualquier enlace o botón con data-abrir-perfil="instagram" | "google" abre su modal en la misma página
    (sin JavaScript, el enlace sigue llevando directo a Instagram o a Google).
  - Dentro del modal, los botones "Ir a Instagram" / "Ir a perfil de Google" llevan al perfil real.
  - <script src="/perfiles-modal.js" data-flotantes="1" defer> crea además los botones flotantes
    (los usa la tienda; optimuscars.cl tiene sus propios botones en Astro).
*/
(function () {
  'use strict';
  if (window.__perfilesModal) return;
  window.__perfilesModal = true;

  var SCRIPT = document.currentScript;
  var SITIO = 'https://optimuscars.cl';
  var INSTAGRAM = 'https://www.instagram.com/optimuscars.cl/';
  var GOOGLE = 'https://maps.app.goo.gl/GPy9juBAGtU9B5haA?g_st=ac';
  var TELEFONO = '+56945398710';
  var FOTOS = [
    ['bmw-550i-polarizado-nanoceramico-terminado-taller-optimus-santiago', 'BMW 550i con polarizado nanocerámico'],
    ['jeep-wrangler-rubicon-4x4-laminas-polarizadas-frontal-santiago', 'Jeep Wrangler Rubicon con láminas polarizadas'],
    ['jeep-patriot-llantas-pintadas-negro-satinado-santiago', 'Jeep Patriot con llantas en negro satinado'],
    ['hyundai-i20-2027-laminas-seguridad-certificadas-vista-trasera-lateral-maipu', 'Hyundai i20 con láminas de seguridad'],
    ['detalle-vinilo-montanas-terraventura-puertas-suzuki-jimny-santiago', 'Suzuki Jimny con vinilo decorativo'],
    ['kia-rio-5-vista-lateral-laminas-polarizadas-servicio-domicilio-conchali', 'Kia Rio 5 con láminas polarizadas a domicilio'],
  ];
  // Horario (hora de Chile): [día 0=domingo..6=sábado] -> [abre, cierra] en minutos
  var HORARIO = { 0: [600, 960], 1: [570, 1140], 2: [570, 1140], 3: [570, 1140], 4: [570, 1140], 5: [570, 1140], 6: [570, 960] };

  var SVG_IG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.72 3.72 0 0 1-1.38-.9 3.72 3.72 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16M12 0C8.74 0 8.33.01 7.05.07 5.78.13 4.9.33 4.14.63a5.88 5.88 0 0 0-2.13 1.38A5.88 5.88 0 0 0 .63 4.14C.33 4.9.13 5.78.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.27.26 2.15.56 2.91.3.79.72 1.46 1.38 2.13a5.88 5.88 0 0 0 2.13 1.38c.76.3 1.64.5 2.91.56C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c1.27-.06 2.15-.26 2.91-.56a5.88 5.88 0 0 0 2.13-1.38 5.88 5.88 0 0 0 1.38-2.13c.3-.76.5-1.64.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.27-.26-2.15-.56-2.91a5.88 5.88 0 0 0-1.38-2.13A5.88 5.88 0 0 0 19.86.63C19.1.33 18.22.13 16.95.07 15.67.01 15.26 0 12 0zm0 5.84a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88z"/></svg>';
  var SVG_G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  var SVG_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  var SVG_RELOJ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var SVG_TEL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>';

  var CSS = [
    '.pm-dialog{border:0;padding:0;margin:auto;width:min(440px,calc(100vw - 24px));max-height:calc(100dvh - 24px);border-radius:20px;background:#0c0e0b;color:#e8ece4;box-shadow:0 24px 70px rgba(0,0,0,.6);overflow:auto;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;line-height:1.45}',
    '.pm-dialog::backdrop{background:rgba(0,0,0,.72);backdrop-filter:blur(3px)}',
    '.pm-dialog[open]{animation:pm-entra .22s ease-out}',
    '@keyframes pm-entra{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}',
    '@media (prefers-reduced-motion:reduce){.pm-dialog[open]{animation:none}}',
    '.pm-top{position:relative;padding:22px 20px 16px;border-bottom:1px solid rgba(255,255,255,.08)}',
    '.pm-ig .pm-top{background:linear-gradient(135deg,rgba(253,89,73,.22),rgba(214,36,159,.22) 50%,rgba(40,90,235,.22))}',
    '.pm-go .pm-top{background:linear-gradient(135deg,rgba(66,133,244,.16),rgba(251,188,4,.12))}',
    '.pm-x{position:absolute;top:10px;right:10px;width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.1);color:#fff;font-size:18px;cursor:pointer}',
    '.pm-x:hover{background:rgba(255,255,255,.2)}',
    '.pm-id{display:flex;align-items:center;gap:14px}',
    '.pm-avatar{flex:none;width:64px;height:64px;border-radius:50%;padding:3px;background:radial-gradient(circle at 30% 107%,#fdf497 0%,#fdf497 5%,#fd5949 45%,#d6249f 60%,#285aeb 90%)}',
    '.pm-avatar img{width:100%;height:100%;border-radius:50%;object-fit:contain;background:#000;display:block}',
    '.pm-glogo{flex:none;width:58px;height:58px;border-radius:50%;background:#fff;display:grid;place-items:center}',
    '.pm-glogo svg{width:32px;height:32px}',
    '.pm-id b{display:block;font-size:1.12rem;color:#fff}',
    '.pm-id small{display:block;font-size:.84rem;color:#b9c2b1}',
    '.pm-cuerpo{padding:16px 20px 20px;display:flex;flex-direction:column;gap:14px}',
    '.pm-bio{margin:0;font-size:.92rem;color:#d3d9cc}',
    '.pm-fotos{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;border-radius:12px;overflow:hidden}',
    '.pm-fotos img{width:100%;height:auto;aspect-ratio:1/1;object-fit:cover;display:block;background:#1a1d18}',
    '.pm-nota{margin:0;font-size:.78rem;color:#8f998a;text-align:center}',
    '.pm-estrellas{display:flex;align-items:center;gap:8px;font-size:.95rem;color:#fff}',
    '.pm-estrellas span{color:#fbbc04;letter-spacing:2px;font-size:1.05rem}',
    '.pm-estrellas small{color:#b9c2b1}',
    '.pm-datos{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;font-size:.9rem}',
    '.pm-datos li{display:flex;gap:10px;align-items:flex-start}',
    '.pm-datos svg{flex:none;width:18px;height:18px;margin-top:2px;color:#ccff00}',
    '.pm-datos a{color:#e8ece4}',
    '.pm-h{white-space:nowrap}',
    '.pm-abierto{font-weight:700;color:#7ee081}.pm-cerrado{font-weight:700;color:#ff8a80}',
    '.pm-acciones{display:flex;flex-direction:column;gap:8px;margin-top:2px}',
    '.pm-ir{display:flex;align-items:center;justify-content:center;gap:10px;padding:14px 16px;border-radius:14px;font-weight:800;font-size:.95rem;text-decoration:none;transition:transform .15s ease,filter .15s ease}',
    '.pm-ir:hover{transform:translateY(-1px);filter:brightness(1.06)}',
    '.pm-ir svg{width:22px;height:22px}',
    '.pm-ig .pm-ir{color:#fff;background:linear-gradient(90deg,#fd5949,#d6249f 55%,#285aeb)}',
    '.pm-go .pm-ir{color:#1a1a1a;background:#fff}',
    '.pm-cerrar{padding:11px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:transparent;color:#d3d9cc;font-weight:600;font-size:.88rem;cursor:pointer}',
    '.pm-cerrar:hover{border-color:#ccff00;color:#ccff00}',
    '.pm-x:focus-visible,.pm-ir:focus-visible,.pm-cerrar:focus-visible{outline:3px solid #ccff00;outline-offset:2px}',
    /* Botones flotantes (solo con data-flotantes="1", en la tienda) */
    /* Van apilados justo debajo del botón del carrito (posición calculada en ubicarFlotantes) */
    '.pm-flot{position:fixed;right:16px;top:70px;z-index:55;width:42px;height:42px;border-radius:50%;border:2px solid #000;display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.35);transition:transform .2s ease}',
    '.pm-flot:hover{transform:scale(1.08)}',
    '.pm-flot:focus-visible{outline:3px solid #ccff00;outline-offset:3px}',
    '.pm-flot svg{width:21px;height:21px}',
    '.pm-flot-go{background:#fff}',
    '.pm-flot-go i{position:absolute;bottom:-6px;left:50%;transform:translateX(-50%);padding:0 5px;border-radius:999px;background:#fbbc04;color:#111;font:800 9px/14px system-ui,sans-serif;font-style:normal;white-space:nowrap}',
    '.pm-flot-ig{color:#fff;background:radial-gradient(circle at 30% 107%,#fdf497 0%,#fdf497 5%,#fd5949 45%,#d6249f 60%,#285aeb 90%)}',
  ].join('\n');

  function evento(nombre, params) {
    params = params || {};
    try {
      if (typeof window.gtag === 'function') window.gtag('event', nombre, params);
      else (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: nombre }, params));
    } catch (e) {}
  }

  function estadoHorario() {
    try {
      var partes = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Santiago', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
      var v = {}; partes.forEach(function (p) { v[p.type] = p.value; });
      var dia = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(v.weekday);
      var min = parseInt(v.hour, 10) * 60 + parseInt(v.minute, 10);
      var h = HORARIO[dia];
      if (!h) return '';
      var hhmm = function (m) { return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); };
      if (min >= h[0] && min < h[1]) return '<span class="pm-abierto">Abierto ahora</span> · cierra a las ' + hhmm(h[1]);
      if (min < h[0]) return '<span class="pm-cerrado">Cerrado</span> · abre hoy a las ' + hhmm(h[0]);
      var m = HORARIO[(dia + 1) % 7];
      return '<span class="pm-cerrado">Cerrado</span> · abre mañana a las ' + hhmm(m[0]);
    } catch (e) { return ''; }
  }

  var dialogs = {};
  function crear(tipo) {
    if (dialogs[tipo]) return dialogs[tipo];
    if (!document.getElementById('pm-estilos')) {
      var st = document.createElement('style'); st.id = 'pm-estilos'; st.textContent = CSS; document.head.appendChild(st);
    }
    var d = document.createElement('dialog');
    d.className = 'pm-dialog ' + (tipo === 'instagram' ? 'pm-ig' : 'pm-go');
    d.setAttribute('aria-labelledby', 'pm-t-' + tipo);
    if (tipo === 'instagram') {
      d.innerHTML =
        '<div class="pm-top"><button type="button" class="pm-x" data-pm-cerrar aria-label="Cerrar">✕</button>' +
        '<div class="pm-id"><span class="pm-avatar"><img src="' + SITIO + '/imagen/banner/logo.webp" alt="" width="58" height="58"></span>' +
        '<div><b id="pm-t-instagram">@optimuscars.cl</b><small>Optimus Cars SPA · Instagram</small></div></div></div>' +
        '<div class="pm-cuerpo">' +
        '<p class="pm-bio">Trabajos reales de nuestro taller en Santiago y a domicilio: láminas de seguridad, polarizado certificado, recarga de aire acondicionado, parabrisas, vinilos y accesorios 4x4.</p>' +
        '<div class="pm-fotos">' + FOTOS.map(function (f) {
          return '<img src="' + SITIO + '/imagen/instagram/' + f[0] + '-instagram.webp" alt="' + f[1] + '" loading="lazy" width="300" height="300">';
        }).join('') + '</div>' +
        '<p class="pm-nota">Algunos de nuestros trabajos. Síguenos para ver los nuevos cada semana.</p>' +
        '<div class="pm-acciones">' +
        '<a class="pm-ir" href="' + INSTAGRAM + '" target="_blank" rel="noopener noreferrer" data-pm-ir="instagram">' + SVG_IG + 'Ir a Instagram</a>' +
        '<button type="button" class="pm-cerrar" data-pm-cerrar>Seguir en la página</button></div></div>';
    } else {
      d.innerHTML =
        '<div class="pm-top"><button type="button" class="pm-x" data-pm-cerrar aria-label="Cerrar">✕</button>' +
        '<div class="pm-id"><span class="pm-glogo">' + SVG_G + '</span>' +
        '<div><b id="pm-t-google">Optimus Cars SPA</b><small>Perfil de empresa en Google</small></div></div></div>' +
        '<div class="pm-cuerpo">' +
        '<div class="pm-estrellas"><b>4,9</b><span aria-hidden="true">★★★★★</span><small>102 reseñas en Google</small></div>' +
        '<p class="pm-bio">Taller automotriz en Santiago: láminas de seguridad, polarizado certificado, recarga de aire acondicionado, parabrisas, pintura y accesorios. También a domicilio.</p>' +
        '<ul class="pm-datos">' +
        '<li>' + SVG_PIN + '<span>Eduardo Matte 1998, Santiago, Región Metropolitana</span></li>' +
        '<li>' + SVG_RELOJ + '<span><span data-pm-estado></span><br><span class="pm-h">Lun a Vie 9:30–19:00</span> · <span class="pm-h">Sáb 9:30–16:00</span> · <span class="pm-h">Dom 10:00–16:00</span></span></li>' +
        '<li>' + SVG_TEL + '<a href="tel:' + TELEFONO + '">+56 9 4539 8710</a></li>' +
        '</ul>' +
        '<div class="pm-acciones">' +
        '<a class="pm-ir" href="' + GOOGLE + '" target="_blank" rel="noopener noreferrer" data-evento="perfil_google" data-pm-ir="google">' + SVG_G + 'Ir a perfil de Google</a>' +
        '<button type="button" class="pm-cerrar" data-pm-cerrar>Seguir en la página</button></div></div>';
    }
    d.addEventListener('click', function (e) {
      if (e.target === d || (e.target.closest && e.target.closest('[data-pm-cerrar]'))) d.close();
      var ir = e.target.closest && e.target.closest('[data-pm-ir]');
      // En optimuscars.cl el rastreador del sitio ya registra estos clics (click_instagram / click_perfil_google)
      if (ir && typeof window.gtag !== 'function') evento(tipo === 'instagram' ? 'click_instagram' : 'click_perfil_google', { origen: 'modal' });
    });
    document.body.appendChild(d);
    dialogs[tipo] = d;
    return d;
  }

  function abrir(tipo, boton) {
    var d = crear(tipo);
    if (tipo === 'google') { var est = d.querySelector('[data-pm-estado]'); if (est) est.innerHTML = estadoHorario(); }
    if (typeof d.showModal !== 'function') { window.open(tipo === 'instagram' ? INSTAGRAM : GOOGLE, '_blank', 'noopener'); return; }
    d.showModal();
    var ir = d.querySelector('.pm-ir'); if (ir) ir.focus();
    // En optimuscars.cl el rastreador del sitio registra la apertura (abrir_modal_instagram / abrir_modal_google)
    if (typeof window.gtag !== 'function') evento('abrir_modal_' + tipo, { origen: boton && boton.getAttribute('data-origen') || 'boton_flotante' });
  }

  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-abrir-perfil]') : null;
    if (!b) return;
    var tipo = b.getAttribute('data-abrir-perfil');
    if (tipo !== 'instagram' && tipo !== 'google') return;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return; // abrir en pestaña nueva sigue funcionando
    e.preventDefault();
    abrir(tipo, b);
  });

  function flotantes() {
    if (!SCRIPT || SCRIPT.getAttribute('data-flotantes') !== '1' || document.querySelector('[data-abrir-perfil]')) return;
    if (!document.getElementById('pm-estilos')) {
      var st = document.createElement('style'); st.id = 'pm-estilos'; st.textContent = CSS; document.head.appendChild(st);
    }
    var ig = document.createElement('a');
    ig.className = 'pm-flot pm-flot-ig'; ig.href = INSTAGRAM; ig.target = '_blank'; ig.rel = 'noopener noreferrer';
    ig.setAttribute('data-abrir-perfil', 'instagram'); ig.setAttribute('aria-label', 'Instagram de Optimus Cars: @optimuscars.cl');
    ig.innerHTML = SVG_IG;
    var go = document.createElement('a');
    go.className = 'pm-flot pm-flot-go'; go.href = GOOGLE; go.target = '_blank'; go.rel = 'noopener noreferrer';
    go.setAttribute('data-abrir-perfil', 'google'); go.setAttribute('aria-label', 'Optimus Cars en Google: reseñas, ubicación y horarios');
    go.innerHTML = SVG_G + '<i aria-hidden="true">★ 4.9</i>';
    document.body.appendChild(ig); document.body.appendChild(go);
    // Debajo del botón del carrito (o, en páginas sin carrito, bajo la esquina derecha de la barra)
    function ubicarFlotantes() {
      var barra = document.querySelector('.topbar');
      var ancla = document.getElementById('cartBtn') || (barra && barra.querySelector('.topbar-actions > :last-child'));
      var ancho = document.documentElement.clientWidth, tam = 42;
      var top = barra ? Math.max(0, barra.getBoundingClientRect().bottom) + 8 : 70;
      var right = 16;
      if (ancla && ancla.offsetParent) {
        var r = ancla.getBoundingClientRect();
        right = Math.max(0, Math.round(ancho - r.right + (r.width - tam) / 2));
      }
      ig.style.right = go.style.right = right + 'px';
      ig.style.top = top + 'px';
      go.style.top = (top + tam + 10) + 'px';
    }
    ubicarFlotantes();
    window.addEventListener('resize', ubicarFlotantes);
    window.addEventListener('load', ubicarFlotantes);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', flotantes); else flotantes();
})();
