// Окна «О нас» и «Контакты»: открываются по #o-nas и #kontakty
(function () {
  var S = window.SHOP || {}, $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // О нас
  $('storyIntro').textContent = S.storyIntro || S.about || '';
  var st = S.story || [];
  $('storyList').innerHTML = st.map(function (x) { return '<li><div><b>' + esc(x.year) + '</b><p>' + esc(x.text) + '</p></div>' + (x.img ? '<img src="' + esc(x.img) + '" alt="" loading="lazy">' : '') + '</li>'; }).join('');
  $('storyList').hidden = !st.length;
  // Контакты
  var cs = (S.contacts && S.contacts.length) ? S.contacts : [{ label: S.name, whatsapp: S.whatsapp, phone: '+' + S.whatsapp }];
  $('cCards').innerHTML = cs.map(function (c) {
    var tel = String(c.phone || '').replace(/[^\d+]/g, '');
    return '<div class="ccard"><div class="cc-top"><span class="cc-av">' + esc(String(c.label || '?').charAt(0)) + '</span><div><b>' + esc(c.label) + '</b><span>' + esc(c.phone) + '</span></div></div>' +
      '<div class="cc-acts"><a class="cc-call" href="tel:' + esc(tel) + '">Позвонить</a><a class="cc-wa" href="https://wa.me/' + esc(c.whatsapp) + '" target="_blank" rel="noopener">WhatsApp</a></div></div>';
  }).join('');
  var info = [];
  (S.shops || []).forEach(function (m) {
    info.push('<div class="shop"><div><span>' + esc(m.name) + '</span><b>' + esc(m.address) + '</b>' + (m.note ? '<i>' + esc(m.note) + '</i>' : '') + '</div>' +
      '<a class="shop-go" href="https://yandex.ru/maps/?text=' + encodeURIComponent(m.map || m.address) + '" target="_blank" rel="noopener">Маршрут</a></div>');
  });
  if (S.address && !(S.shops || []).length) info.push('<div><span>Адрес</span><b>' + esc(S.address) + '</b></div>');
  if (S.hours) info.push('<div><span>Часы работы</span><b>' + esc(S.hours) + '</b></div>');
  if (!info.length) info.push('<p class="muted">Адреса магазинов и часы работы скоро появятся здесь.</p>');
  $('cInfo').innerHTML = info.join('');

  var pages = { '#o-nas': $('pAbout'), '#kontakty': $('pContacts') }, open = null;
  function show(el) {
    if (open === el) return;
    if (open) { var o = open; o.classList.remove('in'); setTimeout(function () { o.hidden = true; }, 260); }
    open = el || null;
    document.body.classList.toggle('sheet-open', !!el);
    if (el) { el.hidden = false; void el.offsetWidth; el.classList.add('in'); var x = el.querySelector('.sheet-x'); if (x) x.focus({ preventScroll: true }); }
  }
  function route() { show(pages[location.hash] || null); }
  window.addEventListener('hashchange', route);
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-close]'); if (!c || !open) return;
    var href = c.getAttribute('href');
    if (href && href.charAt(0) === '#') { e.preventDefault(); history.replaceState(null, '', ' '); show(null); setTimeout(function () { var t = $(href.slice(1)); if (t) t.scrollIntoView({ behavior: 'smooth' }); }, 80); return; }
    e.preventDefault(); history.replaceState(null, '', location.pathname + location.search); show(null);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { history.replaceState(null, '', location.pathname + location.search); show(null); } });
  route();
})();
