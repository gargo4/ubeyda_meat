const { send, readJson, isAdmin, loadProducts, saveProducts, cleanProduct, isBlobUrl, del } = require('./_lib');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!isAdmin(req)) return send(res, 401, { error: 'unauthorized' });
  try {
    const body = await readJson(req, 400 * 1024);
    if (!Array.isArray(body.products) || body.products.length > 500) return send(res, 400, { error: 'bad_products' });
    const clean = [];
    const seen = {};
    for (const p of body.products) {
      const c = cleanProduct(p);
      if (!c) return send(res, 400, { error: 'bad_product' });
      while (seen[c.id]) c.id += 'x';
      seen[c.id] = 1;
      clean.push(c);
    }
    let before = [];
    try { before = await loadProducts(); } catch (e) { before = []; }
    await saveProducts(clean);

    // Убираем из хранилища фото, которые больше не нужны
    const keep = {};
    clean.forEach(function (c) { if (c.img) keep[c.img] = 1; });
    const stale = before.map(function (p) { return p.img; }).filter(function (u) { return u && !keep[u] && isBlobUrl(u); });
    if (stale.length) { try { await del(stale); } catch (e) { /* не страшно */ } }

    send(res, 200, { ok: true, products: clean });
  } catch (e) {
    send(res, e.http || 500, { error: e.message || 'save_failed' });
  }
};
