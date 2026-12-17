(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var token = '', products = [], editing = null, photoUrl = '', busy = false;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return (Math.round(n * 100) / 100).toLocaleString('ru-RU') + ' ₽'; }
  function toast(t, bad) { var el = $('toast'); el.textContent = t; el.className = 'toast' + (bad ? ' bad' : ''); el.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(function () { el.hidden = true; }, 2600); }
  function show(el, txt) { el.textContent = txt; el.hidden = !txt; }

  function api(path, opts) {
    opts = opts || {}; opts.headers = opts.headers || {};
    if (token) opts.headers.Authorization = 'Bearer ' + token;
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.status === 401 && token) { logout(true); }
        if (!r.ok) { var e = new Error(d.error || ('http_' + r.status)); e.status = r.status; throw e; }
        return d;
      });
    });
  }

  // ---- вход ----
  function setToken(t) { token = t; try { if (t) sessionStorage.setItem('adm_tok', t); else sessionStorage.removeItem('adm_tok'); } catch (e) {} }
  function logout(expired) {
    setToken(''); $('app').hidden = true; $('gate').hidden = false; $('pw').value = '';
    show($('gateErr'), expired === true ? 'Сессия закончилась. Войдите снова.' : '');
  }
  function login() {
    var pw = $('pw').value; if (!pw) return;
    $('pwGo').disabled = true; show($('gateErr'), '');
    api('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) })
      .then(function (d) { setToken(d.token); open(); })
      .catch(function (e) {
        show($('gateErr'), e.message === 'wrong_password' ? 'Неверный пароль.' : e.message === 'no_password_set' ? 'Пароль владельца ещё не задан на сервере.' : 'Нет связи. Попробуйте ещё раз.');
        $('pw').value = '';
      })
      .then(function () { $('pwGo').disabled = false; });
  }
  $('pwGo').addEventListener('click', login);
  $('pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') login(); });
  $('logout').addEventListener('click', function () { logout(); });

  function open() {
    $('gate').hidden = true; $('app').hidden = false;
    $('list').innerHTML = '<p class="empty">Загружаем…</p>';
    api('/api/products', { cache: 'no-store' }).then(function (d) { products = d.products || []; draw(); })
      .catch(function () { $('list').innerHTML = '<p class="empty">Не получилось загрузить товары. Обновите страницу.</p>'; });
  }

  // ---- список ----
  function draw() {
    if (!products.length) { $('list').innerHTML = '<p class="empty">Пока нет товаров. Нажмите «Добавить товар».</p>'; return; }
    $('list').innerHTML = products.map(function (p) {
      return '<div class="arow' + (p.inStock === false ? ' out' : '') + '" data-id="' + esc(p.id) + '">' +
        '<div class="th">' + (p.img ? '<img src="' + esc(p.img) + '" alt="">' : 'Нет фото') + '</div>' +
        '<div class="info"><b>' + esc(p.name) + '</b><span>' + esc(p.category) + (p.sub ? ' · ' + esc(p.sub) : '') + ' · ' + (p.price > 0 ? fmt(p.price) + ' / ' + esc(p.unit) : 'цена по запросу') + '</span>' +
        (p.inStock === false ? '<span>Нет в наличии</span>' : '') + '</div>' +
        '<div class="acts"><button type="button" data-a="edit">Изменить</button><button type="button" class="del" data-a="del">Убрать</button></div></div>';
    }).join('');
  }

  $('list').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-a]'); if (!b) return;
    var id = b.closest('.arow').dataset.id;
    var p = products.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    if (b.dataset.a === 'edit') openForm(p);
    else if (confirm('Убрать «' + p.name + '» с сайта? Вернуть будет нельзя.')) {
      persist(products.filter(function (x) { return x.id !== id; }), 'Товар убран');
    }
  });

  // ---- форма ----
  var SECS = (window.SHOP && window.SHOP.sections) || [];
  function opts(arr, cur) {
    if (cur && arr.indexOf(cur) < 0) arr = arr.concat([cur]);
    return arr.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('');
  }
  function fillSubs(sec, cur) {
    var s = SECS.filter(function (x) { return x.name === sec; })[0];
    $('fSub').innerHTML = opts(s ? s.subs : ['Другое'], cur || '');
  }
  function cats(curCat, curSub) {
    $('fCat').innerHTML = opts(SECS.map(function (s) { return s.name; }), curCat || '');
    fillSubs($('fCat').value, curSub);
  }
  $('fCat').addEventListener('change', function () { fillSubs(this.value, ''); });
  function setPrev(url) { $('prev').innerHTML = url ? '<img src="' + esc(url) + '" alt="">' : 'Нет фото'; $('recrop').hidden = !url; }

  function openForm(p) {
    editing = p || null; photoUrl = p ? p.img || '' : ''; cats(p ? p.category : '', p ? p.sub : '');
    $('sheetTitle').textContent = p ? 'Изменить товар' : 'Новый товар';
    $('fName').value = p ? p.name : '';
    $('fPrice').value = p ? p.price : ''; $('fUnit').value = p ? p.unit : 'кг';
    if (p && $('fUnit').value !== p.unit) { var o = document.createElement('option'); o.textContent = p.unit; $('fUnit').appendChild(o); $('fUnit').value = p.unit; }
    $('fDesc').value = p ? p.desc : ''; $('fStock').checked = p ? p.inStock !== false : true;
    setPrev(photoUrl); show($('formErr'), ''); $('file').value = '';
    $('sheet').hidden = false;
    setTimeout(function () { $('fName').focus(); }, 50);
  }
  function closeForm() { $('sheet').hidden = true; editing = null; }
  $('addBtn').addEventListener('click', function () { openForm(null); });
  $('cancel').addEventListener('click', closeForm);
  $('sheet').addEventListener('click', function (e) { if (e.target === $('sheet')) closeForm(); });

  // фото: уменьшаем на телефоне и грузим на сервер
  function compress(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1000 / Math.max(img.width, img.height));
        var w = Math.round(img.width * k), h = Math.round(img.height * k);
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h); URL.revokeObjectURL(u);
        c.toBlob(function (b) { b ? res(b) : rej(new Error('compress')); }, 'image/jpeg', 0.75);
      };
      img.onerror = function () { URL.revokeObjectURL(u); rej(new Error('bad_image')); };
      img.src = u;
    });
  }
  function upload(src, revoke) {
    return window.cropImage(src).then(function (blob) {
      if (revoke) URL.revokeObjectURL(src);
      if (!blob) return;
      show($('formErr'), ''); $('prev').textContent = 'Загрузка…'; $('save').disabled = true;
      return api('/api/upload', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob })
        .then(function (d) { photoUrl = d.url; setPrev(photoUrl); })
        .catch(function () { setPrev(photoUrl); show($('formErr'), 'Фото не загрузилось. Попробуйте другое или повторите.'); })
        .then(function () { $('save').disabled = false; });
    }, function () {
      if (revoke) URL.revokeObjectURL(src);
      show($('formErr'), 'Не получилось открыть фото. Попробуйте другое.');
    });
  }
  $('file').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = ''; if (!f) return;
    upload(URL.createObjectURL(f), true);
  });
  $('recrop').addEventListener('click', function () { if (photoUrl) upload(photoUrl, false); });

  $('save').addEventListener('click', function () {
    var name = $('fName').value.trim(), price = parseFloat($('fPrice').value);
    if (!name) return show($('formErr'), 'Напишите название товара.');
    if (!isFinite(price) || price < 0) return show($('formErr'), 'Укажите цену числом.');
    var item = {
      id: editing ? editing.id : 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      name: name, category: $('fCat').value || 'Другое', sub: $('fSub').value || '', price: price, unit: $('fUnit').value,
      desc: $('fDesc').value.trim(), img: photoUrl, inStock: $('fStock').checked
    };
    var next = editing ? products.map(function (p) { return p.id === editing.id ? item : p; }) : [item].concat(products);
    persist(next, editing ? 'Сохранено' : 'Товар добавлен');
  });

  function persist(next, okText) {
    if (busy) return; busy = true; $('save').disabled = true;
    api('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ products: next }) })
      .then(function (d) { products = d.products || next; draw(); closeForm(); toast(okText); })
      .catch(function (e) { if (e.status !== 401) { show($('formErr'), 'Не сохранилось. Проверьте интернет и повторите.'); toast('Не сохранилось', true); } })
      .then(function () { busy = false; $('save').disabled = false; });
  }

  try { var t = sessionStorage.getItem('adm_tok'); if (t) { token = t; open(); } } catch (e) {}
})();
