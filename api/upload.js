const crypto = require('crypto');
const { send, readBody, isAdmin, put } = require('./_lib');

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

module.exports = async function (req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!isAdmin(req)) return send(res, 401, { error: 'unauthorized' });
  const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  const ext = TYPES[type];
  if (!ext) return send(res, 415, { error: 'bad_type' });
  try {
    const buf = await readBody(req, 4 * 1024 * 1024);
    if (buf.length < 100) return send(res, 400, { error: 'empty' });
    const name = 'img/' + Date.now().toString(36) + '-' + crypto.randomBytes(4).toString('hex') + '.' + ext;
    const out = await put(name, buf, {
      access: 'public',
      contentType: type,
      addRandomSuffix: false,
      cacheControlMaxAge: 31536000
    });
    send(res, 200, { url: out.url });
  } catch (e) {
    send(res, e.http || 500, { error: e.message || 'upload_failed' });
  }
};
