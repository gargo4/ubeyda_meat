const { send, readJson, passwordOk, makeToken } = require('./_lib');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!process.env.ADMIN_PASSWORD) return send(res, 500, { error: 'no_password_set' });
  try {
    const body = await readJson(req, 4 * 1024);
    if (passwordOk(String(body.password || ''))) return send(res, 200, { token: makeToken() });
    await new Promise(function (r) { setTimeout(r, 700); });   // чтобы пароль нельзя было подбирать быстро
    send(res, 401, { error: 'wrong_password' });
  } catch (e) {
    send(res, e.http || 500, { error: e.message });
  }
};
