/* Обрезка фото в квадрат: двигать пальцем, увеличивать щипком или ползунком. */
(function () {
  var OUT = 1000;

  function build() {
    var el = document.createElement('div');
    el.className = 'crop';
    el.innerHTML =
      '<div class="crop-in" role="dialog" aria-modal="true" aria-label="Обрезка фото">' +
        '<p class="crop-t">Подвиньте и увеличьте фото так, как его увидят покупатели</p>' +
        '<div class="crop-box"><img alt=""><i class="crop-grid"></i></div>' +
        '<label class="crop-zoom"><span>−</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Увеличение"><span>+</span></label>' +
        '<div class="crop-btns"><button type="button" class="ghost" data-a="no">Отмена</button><button type="button" class="send" data-a="ok">Готово</button></div>' +
      '</div>';
    document.body.appendChild(el);
    return el;
  }

  window.cropImage = function (src) {
    return new Promise(function (resolve, reject) {
      var el = build(), box = el.querySelector('.crop-box'), img = el.querySelector('img'),
          range = el.querySelector('input'), pic = new Image();
      var S = 0, base = 1, zoom = 1, x = 0, y = 0, pts = {}, start = null;

      function close(v, err) { el.remove(); document.body.style.overflow = ''; err ? reject(err) : resolve(v); }
      function clamp() {
        var s = base * zoom, w = pic.width * s, h = pic.height * s;
        x = Math.min(0, Math.max(S - w, x)); y = Math.min(0, Math.max(S - h, y));
      }
      function draw() {
        clamp();
        img.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + (base * zoom) + ')';
      }
      function setZoom(z, cx, cy) {
        z = Math.max(1, Math.min(4, z));
        var s0 = base * zoom, s1 = base * z;
        if (cx == null) { cx = S / 2; cy = S / 2; }
        x = cx - (cx - x) * s1 / s0; y = cy - (cy - y) * s1 / s0;
        zoom = z; range.value = z; draw();
      }

      pic.crossOrigin = 'anonymous';
      pic.onload = function () {
        document.body.style.overflow = 'hidden';
        img.src = pic.src;
        S = box.clientWidth;
        base = S / Math.min(pic.width, pic.height);
        x = (S - pic.width * base) / 2; y = (S - pic.height * base) / 2;
        img.style.width = pic.width + 'px'; img.style.height = pic.height + 'px';
        draw(); el.classList.add('on');
      };
      pic.onerror = function () { close(null, new Error('bad_image')); };
      pic.src = /^https?:/.test(src) ? src + (src.indexOf('?') < 0 ? '?' : '&') + 'crop=1' : src;

      function rel(e) { var r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      function snap() {
        var k = Object.keys(pts);
        if (k.length >= 2) {
          var a = pts[k[0]], b = pts[k[1]];
          start = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, x: x, y: y };
        } else if (k.length === 1) {
          start = { px: pts[k[0]].x, py: pts[k[0]].y, x: x, y: y };
        } else start = null;
      }
      box.addEventListener('pointerdown', function (e) {
        box.setPointerCapture(e.pointerId); pts[e.pointerId] = rel(e); snap(); e.preventDefault();
      });
      box.addEventListener('pointermove', function (e) {
        if (!pts[e.pointerId] || !start) return;
        pts[e.pointerId] = rel(e);
        var k = Object.keys(pts);
        if (k.length >= 2 && start.d) {
          var a = pts[k[0]], b = pts[k[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
          x = start.x; y = start.y; zoom = start.z;
          setZoom(start.z * d / start.d, start.cx, start.cy);
        } else if (k.length === 1 && start.px != null) {
          x = start.x + pts[k[0]].x - start.px; y = start.y + pts[k[0]].y - start.py; draw();
        }
      });
      function up(e) { delete pts[e.pointerId]; snap(); }
      box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
      box.addEventListener('wheel', function (e) {
        e.preventDefault(); var p = rel(e); setZoom(zoom * (e.deltaY < 0 ? 1.08 : 0.926), p.x, p.y);
      }, { passive: false });
      range.addEventListener('input', function () { setZoom(+this.value); });

      el.addEventListener('click', function (e) {
        var a = e.target.getAttribute && e.target.getAttribute('data-a');
        if (a === 'no') close(null);
        if (a !== 'ok') return;
        var s = base * zoom, c = document.createElement('canvas'); c.width = OUT; c.height = OUT;
        var g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
        g.drawImage(pic, -x / s, -y / s, S / s, S / s, 0, 0, OUT, OUT);
        try {
          c.toBlob(function (b) { b ? close(b) : close(null, new Error('crop')); }, 'image/jpeg', 0.8);
        } catch (err) { close(null, err); }
      });
    });
  };
})();
