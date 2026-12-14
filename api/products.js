const { send, loadProducts, seedOnce } = require('./_lib');

module.exports = async function (req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'method' });
  try {
    await seedOnce();
    const products = await loadProducts();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30');
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ products: products }));
  } catch (e) {
    send(res, 500, { error: 'load_failed' });
  }
};
