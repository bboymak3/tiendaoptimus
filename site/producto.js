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
