// Блокируем зум щипком и двойным тапом (iOS игнорирует user-scalable=no)
(function () {
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) {
    document.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  var last = 0;
  document.addEventListener('touchend', function (e) {
    var now = Date.now();
    if (now - last < 320 && !e.target.closest('input,textarea,select')) e.preventDefault();
    last = now;
  }, { passive: false });
})();
