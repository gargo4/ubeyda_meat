(function () {
  'use strict';
  var SHOP = window.SHOP || {};
  var $ = function (id) { return document.getElementById(id); };
  var products = [], byId = {}, qty = {}, cat = 'Все', subCat = 'Все', query = '', get = 'pickup';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return (Math.round(n * 100) / 100).toLocaleString('ru-RU') + ' ₽'; }
  function num(n) { return String(n).replace('.', ','); }
  function stepOf(p) { return p.unit === 'кг' || p.unit === 'л' ? 0.5 : 1; }

  // ---- шапка ----
  $('shopName').textContent = SHOP.name || 'Магазин';
  function contacts() { return (SHOP.contacts && SHOP.contacts.length) ? SHOP.contacts : [{ label: '', whatsapp: SHOP.whatsapp, phone: SHOP.phone || '' }]; }
  var to = 0;
  $('topWa').href = 'https://wa.me/' + contacts()[0].whatsapp;
  $('cList').insertAdjacentHTML('afterbegin', contacts().map(function (c) {
    return '<li><span>' + esc(c.label || 'Телефон') + '</span><span class="cc"><a href="tel:' + esc(String(c.phone).replace(/[^+\d]/g, '')) + '">' + esc(c.phone) + '</a><a class="wa" href="https://wa.me/' + esc(c.whatsapp) + '" target="_blank" rel="noopener">WhatsApp</a></span></li>';
  }).join(''));
  if (contacts().length > 1) {
    $('toField').hidden = false;
    $('to').innerHTML = contacts().map(function (c, i) {
      return '<button type="button" role="radio" class="' + (i === 0 ? 'on' : '') + '" aria-checked="' + (i === 0) + '" data-i="' + i + '">' + esc(c.phone) + '</button>';
    }).join('');
    $('to').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-i]'); if (!b) return;
      to = +b.dataset.i;
      $('to').querySelectorAll('button').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
      update();
    });
  }
  document.title = (SHOP.name || 'Магазин') + ' — заказ';
  $('burger').addEventListener('click', function () { var o = document.body.classList.toggle('menu-open'); this.setAttribute('aria-expanded', o); });
  $('menu').addEventListener('click', function (e) { if (e.target.closest('a')) { document.body.classList.remove('menu-open'); $('burger').setAttribute('aria-expanded', false); } });
  if (SHOP.address) { $('cAddr').textContent = SHOP.address; $('cAddrRow').hidden = false; }
  if (SHOP.hours) { $('cHours').textContent = SHOP.hours; $('cHoursRow').hidden = false; }
  if (SHOP.about) $('aboutText').textContent = SHOP.about; else $('about').hidden = true;
  if (SHOP.delivery === false) { $('getField').hidden = true; }

  // ---- сохранённая корзина (только в этом браузере) ----
  function saveCart() { try { localStorage.setItem('shop_cart', JSON.stringify(qty)); } catch (e) {} }
  function loadCart() { try { qty = JSON.parse(localStorage.getItem('shop_cart') || '{}') || {}; } catch (e) { qty = {}; } }

  // ---- загрузка товаров ----
  function plural(n) { var a = n % 10, b = n % 100; return (a === 1 && b !== 11) ? 'товар' : (a >= 2 && a <= 4 && (b < 12 || b > 14)) ? 'товара' : 'товаров'; }
  function fetchProducts(tries) {
    return fetch('/api/products', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function (e) {
        if (tries <= 1) throw e;
        return new Promise(function (ok) { setTimeout(ok, 1200); }).then(function () { return fetchProducts(tries - 1); });
      });
  }
  function apply(d) {
    products = (d.products || []).filter(function (p) { return p && p.id && p.name; });
    byId = {};
    products.forEach(function (p) { byId[p.id] = p; });
    Object.keys(qty).forEach(function (id) { if (!byId[id] || byId[id].inStock === false) delete qty[id]; });
    if (cat !== 'Все' && !products.some(function (p) { return p.category === cat; })) cat = 'Все';
    drawTabs(); drawTiles(); render(); update();
  }
  function load() {
    return fetchProducts(4)
      .then(function (d) { try { localStorage.setItem('shop_products', JSON.stringify(d)); } catch (e) {} apply(d); })
      .catch(function () {
        var cached = null;
        try { cached = JSON.parse(localStorage.getItem('shop_products') || 'null'); } catch (e) {}
        if (cached && !products.length) return apply(cached);
        if (!products.length) $('panel').innerHTML = '<p class="note">Не получилось загрузить товары. Проверьте интернет и обновите страницу.</p>';
      });
  }

  // Разделы в порядке из config.js (только те, где есть товары), затем неизвестные
  function categories() {
    var has = {}, out = [];
    products.forEach(function (p) { has[p.category] = 1; });
    (SHOP.sections || []).forEach(function (s) { if (has[s.name]) { out.push(s.name); delete has[s.name]; } });
    Object.keys(has).forEach(function (c) { out.push(c); });
    return out;
  }
  function drawTiles() {
    var secs = (SHOP.sections || []).map(function (s) { return s.name; });
    categories().forEach(function (c) { if (secs.indexOf(c) < 0) secs.push(c); });
    var count = {}; products.forEach(function (p) { count[p.category] = (count[p.category] || 0) + 1; });
    $('sections').hidden = !products.length;
    $('sections').innerHTML = secs.filter(function (n) { return count[n]; }).map(function (n) {
      var pic = ''; products.some(function (p) { if (p.category === n && p.img) { pic = p.img; return true; } });
      return '<button type="button" class="tile" data-c="' + esc(n) + '">' + (pic ? '<img src="' + esc(pic) + '" alt="" loading="lazy">' : '') + '<span class="tile-t">' + esc(n) + '</span><span class="tile-n">' + count[n] + ' ' + plural(count[n]) + '</span></button>';
    }).join('');
  }
  $('sections').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-c]'); if (!b) return;
    cat = b.dataset.c; subCat = 'Все'; drawTabs(); render();
    $('catalogTitle').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function subsOf(c) {
    var has = {}, out = [];
    products.forEach(function (p) { if (p.category === c && p.sub) has[p.sub] = 1; });
    var sec = (SHOP.sections || []).filter(function (s) { return s.name === c; })[0];
    if (sec) sec.subs.forEach(function (x) { if (has[x]) { out.push(x); delete has[x]; } });
    Object.keys(has).forEach(function (x) { out.push(x); });
    return out;
  }

  function drawTabs() {
    var cats = categories();
    var subs = cat === 'Все' ? [] : subsOf(cat);
    if (subCat !== 'Все' && subs.indexOf(subCat) < 0) subCat = 'Все';
    $('subtabs').hidden = subs.length < 2;
    $('subtabs').innerHTML = ['Все'].concat(subs).map(function (c) {
      return '<button type="button" class="tab sm' + (c === subCat ? ' on' : '') + '" data-s="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');
    $('tabs').hidden = cats.length < 2;
    $('tabs').innerHTML = ['Все'].concat(cats).map(function (c) {
      return '<button type="button" class="tab' + (c === cat ? ' on' : '') + '" data-c="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');
  }

  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-c]'); if (!b) return;
    cat = b.dataset.c; subCat = 'Все'; drawTabs(); render();
  });
  $('subtabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-s]'); if (!b) return;
    subCat = b.dataset.s; drawTabs(); render();
  });
  $('q').addEventListener('input', function () { query = this.value.trim().toLowerCase(); render(); });

  function ctl(p) {
    if (p.inStock === false) return '<span class="nostock">Нет в наличии</span>';
    var n = qty[p.id] || 0;
    if (!n) return '<button type="button" class="add" data-a="inc" data-id="' + esc(p.id) + '">В заказ</button>';
    return '<div class="step"><button type="button" data-a="dec" data-id="' + esc(p.id) + '" aria-label="Убрать">−</button><b>' + num(n) + ' ' + esc(p.unit) + '</b><button type="button" data-a="inc" data-id="' + esc(p.id) + '" aria-label="Добавить">+</button></div>';
  }

  function cardHtml(p, i) {
    var n = qty[p.id] || 0;
    return '<article class="card' + (n ? ' sel' : '') + (p.inStock === false ? ' out' : '') + '" style="--i:' + Math.min(i, 12) + '" data-card="' + esc(p.id) + '">' +
      '<div class="pic">' + (p.img ? '<img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy">' : 'Нет фото') + '</div>' +
      '<div class="cb"><span class="cat">' + esc(p.sub || p.category) + '</span><h3>' + esc(p.name) + '</h3>' +
      (p.desc ? '<p>' + esc(p.desc) + '</p>' : '<p></p>') +
      '<div class="row"><span class="price">' + (p.price > 0 ? fmt(p.price) + ' <small>/ ' + esc(p.unit) + '</small>' : '<small>Цена по запросу</small>') + '</span><span class="ctl">' + ctl(p) + '</span></div></div></article>';
  }

  function render() {
    var list = products.filter(function (p) {
      return (cat === 'Все' || p.category === cat) && (subCat === 'Все' || p.sub === subCat) && (!query || (p.name + ' ' + p.desc + ' ' + p.category + ' ' + (p.sub || '')).toLowerCase().indexOf(query) >= 0);
    });
    if (!products.length) { $('panel').innerHTML = '<p class="note">Товары скоро появятся.</p>'; return; }
    if (!list.length) { $('panel').innerHTML = '<p class="note">Ничего не нашлось. Попробуйте другое слово.</p>'; return; }
    $('panel').innerHTML = list.map(cardHtml).join('');
    var pn = $('panel');
    pn.classList.add('fadeimg');
    pn.querySelectorAll('.pic img').forEach(function (im) {
      var ok = function () { im.classList.add('ld'); };
      if (im.complete) ok(); else { im.addEventListener('load', ok); im.addEventListener('error', ok); }
    });
    pn.classList.remove('swap'); void pn.offsetWidth; pn.classList.add('swap');
  }

  function setQty(id, now) {
    var p = byId[id]; if (!p) return;
    now = Math.max(0, Math.round(now * 100) / 100);
    if (now) qty[p.id] = now; else delete qty[p.id];
    saveCart();
    var card = document.querySelector('[data-card="' + p.id.replace(/"/g, '') + '"]');
    if (card) {
      card.classList.toggle('sel', now > 0);
      card.style.animation = 'none';
      card.querySelector('.ctl').innerHTML = ctl(p);
    }
    update();
  }
  function bump(id, dir) { var p = byId[id]; if (p) setQty(id, (qty[id] || 0) + dir * stepOf(p)); }

  $('panel').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-a]'); if (!b) return;
    bump(b.dataset.id, b.dataset.a === 'inc' ? 1 : -1);
    var again = document.querySelector('[data-card="' + b.dataset.id + '"] .step button[data-a="' + b.dataset.a + '"]');
    if (again) again.focus();
  });
  function cartClick(e) {
    var b = e.target.closest('button[data-c]'); if (!b) return;
    var id = b.dataset.id, a = b.dataset.c;
    if (a === 'rm') { var el = b.closest('[data-row]'); if (el) { el.classList.add('out'); setTimeout(function () { setQty(id, 0); }, 180); } else setQty(id, 0); }
    else bump(id, a === 'inc' ? 1 : -1);
  }
  if ($('cartList')) $('cartList').addEventListener('click', cartClick);
  if ($('barThumbs')) $('barThumbs').addEventListener('click', cartClick);

  // ---- форма ----
  $('get').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b) return;
    get = b.dataset.v;
    $('get').querySelectorAll('button').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
    $('addrField').hidden = get !== 'delivery';
    update();
  });
  ['name', 'addr', 'note'].forEach(function (id) { $(id).addEventListener('input', update); });

  function items() { return Object.keys(qty).map(function (id) { return byId[id]; }).filter(Boolean); }
  function lineSum(p) { return Math.round(p.price * qty[p.id] * 100) / 100; }

  function message() {
    var its = items(), total = its.reduce(function (s, p) { return s + lineSum(p); }, 0);
    var name = $('name').value.trim(), note = $('note').value.trim(), addr = $('addr').value.trim();
    var ask = its.some(function (p) { return !(p.price > 0); });
    var L = ['Де дика хуьлда! Хочу сделать заказ.', ''];
    if (name) L.push('Меня зовут: ' + name);
    if (SHOP.delivery === false || get === 'pickup') L.push('Заберу сам(а)');
    else L.push('Нужна доставка' + (addr ? ': ' + addr : ''));
    L.push('', 'Мой заказ:');
    its.forEach(function (p, i) {
      L.push((i + 1) + '. ' + p.name + ' — ' + num(qty[p.id]) + ' ' + p.unit +
        (p.price > 0 ? ' (по ' + fmt(p.price) + ') = ' + fmt(lineSum(p)) : ', цену уточню у вас'));
    });
    L.push('');
    if (total > 0) L.push('Сумма: ' + fmt(total) + (ask ? ' + товары, цену которых уточню' : ''));
    else L.push('Подскажите, пожалуйста, сколько выйдет по цене.');
    if (note) L.push('', 'Пожелания: ' + note);
    L.push('', 'Баркалла!');
    return { text: L.join('\n'), items: its, total: total };
  }


  function update() {
    var m = message(), ok = m.items.length > 0;
    if (!$('cartList')) { $('order').hidden = !ok; } else {
    $('cartEmpty').hidden = ok;
      $('orderForm').hidden = !ok;
      var mc = $('menuCart'); mc.hidden = !ok; mc.textContent = m.items.length;
      var tc = $('tabCart'); if (tc) { tc.hidden = !ok; tc.textContent = m.items.length; tc.classList.remove('bump'); void tc.offsetWidth; tc.classList.add('bump'); }
      var pic = function (p) { return p.img ? '<img src="' + esc(p.img) + '" alt="" loading="lazy">' : '<span class="noimg"></span>'; };
      $('cartList').innerHTML = m.items.map(function (p) {
        return '<li data-row="' + esc(p.id) + '"><div class="ci">' + pic(p) + '</div>' +
          '<div class="cn"><b>' + esc(p.name) + '</b><small>' + (p.price > 0 ? fmt(p.price) + ' / ' + esc(p.unit) : 'Цена по запросу') + '</small>' +
          '<div class="cs"><button type="button" data-c="dec" data-id="' + esc(p.id) + '" aria-label="Меньше">−</button><span>' + num(qty[p.id]) + ' ' + esc(p.unit) + '</span><button type="button" data-c="inc" data-id="' + esc(p.id) + '" aria-label="Больше">+</button></div></div>' +
          '<div class="cr"><button type="button" class="x" data-c="rm" data-id="' + esc(p.id) + '" aria-label="Убрать ' + esc(p.name) + '">×</button><span>' + (p.price > 0 ? fmt(lineSum(p)) : '') + '</span></div></li>';
      }).join('');
      $('barThumbs').innerHTML = m.items.map(function (p) {
        return '<div class="bt" data-row="' + esc(p.id) + '" title="' + esc(p.name) + '">' + pic(p) +
          '<button type="button" class="x" data-c="rm" data-id="' + esc(p.id) + '" aria-label="Убрать ' + esc(p.name) + '">×</button></div>';
      }).join('');
    }
    $('lines').innerHTML = m.items.map(function (p) {
      return '<li><span>' + esc(p.name) + ' · ' + num(qty[p.id]) + ' ' + esc(p.unit) + '</span><span>' + (p.price > 0 ? fmt(lineSum(p)) : 'по запросу') + '</span></li>';
    }).join('');
    $('total').textContent = m.total > 0 ? fmt(m.total) : 'по запросу';
    $('msg').textContent = m.text;
    var send = $('send');
    var needAddr = SHOP.delivery !== false && get === 'delivery' && !$('addr').value.trim();
    var can = ok && !needAddr;
    send.classList.toggle('off', !can);
    send.setAttribute('aria-disabled', !can);
    if (can) send.href = 'https://wa.me/' + contacts()[to].whatsapp + '?text=' + encodeURIComponent(m.text); else send.removeAttribute('href');
    $('bar').hidden = !ok || inForm;
    $('barCount').textContent = m.items.length + ' поз.';
    $('barTotal').textContent = m.total > 0 ? fmt(m.total) : 'Цена по запросу';
  }

  var inForm = false;
  $('barGo').addEventListener('click', function () { $('order').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { inForm = en[0].isIntersecting; $('bar').hidden = inForm || !items().length; }, { threshold: 0.05 }).observe($('order'));
  }

  loadCart();
  load();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
})();
