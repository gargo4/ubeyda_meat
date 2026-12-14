// Нижнее меню: подсветка текущего раздела и ссылка WhatsApp
(function () {
  var bar = document.getElementById('tabbar'); if (!bar) return;
  var links = [].slice.call(bar.querySelectorAll('a[data-t]'));
  function set(t) { links.forEach(function (a) { a.classList.toggle('on', a.dataset.t === t); }); }
  var wa = document.getElementById('tabWa'), top = document.getElementById('topWa');
  function syncWa() { if (top && top.href && top.getAttribute('href') !== '#') wa.href = top.href; }
  syncWa(); setTimeout(syncWa, 800);
  links.forEach(function (a) { a.addEventListener('click', function () { set(a.dataset.t); }); });
  var ids = ['top', 'catalog', 'order', 'contacts'];
  function onScroll() {
    var y = window.scrollY + window.innerHeight * 0.35, cur = 'top';
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) cur = 'contacts';
    else ids.forEach(function (id) { var el = document.getElementById(id); if (el && el.offsetParent !== null && el.getBoundingClientRect().top + window.scrollY <= y) cur = id; });
    set(cur);
  }
  var t; window.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(onScroll, 60); }, { passive: true });
  onScroll();
})();
