/* Ficha de producto: cambiar la foto grande al tocar una miniatura */
(function () {
  var big = document.getElementById('ppImg');
  if (!big) return;
  document.querySelectorAll('.pp-thumbs button').forEach(function (b, i) {
    b.addEventListener('click', function () {
      big.src = b.getAttribute('data-src');
      big.alt = big.alt.replace(/foto \d+$/, 'foto ' + (i + 1));
      document.querySelectorAll('.pp-thumbs button').forEach(function (x) { x.classList.remove('sel'); });
      b.classList.add('sel');
    });
  });
})();

/* Reseñas: envío del formulario (queda pendiente de aprobación en el panel) */
(function () {
  var f = document.getElementById('resenaForm');
  if (!f) return;
  var t0 = Date.now();
  var msg = f.querySelector('.rs-msg');
  function aviso(txt, ok) { msg.textContent = txt; msg.className = 'rs-msg ' + (ok ? 'ok' : 'err'); msg.hidden = false; }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var r = f.querySelector('input[name="rating"]:checked');
    if (!r) return aviso('Elige de 1 a 5 estrellas.');
    if (f.nombre.value.trim().length < 2) return aviso('Escribe tu nombre.');
    if (f.texto.value.trim().length < 10) return aviso('Cuéntanos un poco más (mínimo 10 caracteres).');
    var btn = f.querySelector('button[type="submit"]'); btn.disabled = true;
    fetch('/api/resenas', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku: f.getAttribute('data-sku'), rating: Number(r.value), nombre: f.nombre.value, comuna: f.comuna.value, texto: f.texto.value, web: f.web.value, ms: Date.now() - t0 })
    }).then(function (res) { return res.json().then(function (d) { return { ok: res.ok, d: d }; }); })
      .then(function (x) {
        if (!x.ok) { aviso(x.d.error || 'No pudimos enviar la reseña.'); btn.disabled = false; return; }
        f.reset(); aviso('¡Gracias! Recibimos tu reseña y la publicaremos después de revisarla.', true);
        try { (window.dataLayer = window.dataLayer || []).push({ event: 'resena_enviada' }); } catch (_) {}
      })
      .catch(function () { aviso('Sin conexión. Intenta de nuevo.'); btn.disabled = false; });
  });
})();
