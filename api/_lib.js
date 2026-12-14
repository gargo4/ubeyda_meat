// Общие функции для API. Файлы с «_» в начале Vercel не публикует как адреса.
const crypto = require('crypto');
const { put, list, del } = require('@vercel/blob');

const KEY = 'data/products.json';

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

async function readBody(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) { const e = new Error('too_big'); e.http = 413; throw e; }
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

async function readJson(req, limit) {
  const buf = await readBody(req, limit || 400 * 1024);
  try { return JSON.parse(buf.toString('utf8') || '{}'); }
  catch (e) { const err = new Error('bad_json'); err.http = 400; throw err; }
}

// ---- вход по паролю владельца ----
function secret() { return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || ''; }
function sign(payload) { return crypto.createHmac('sha256', secret()).update(payload).digest('base64url'); }
function sha(s) { return crypto.createHash('sha256').update(String(s)).digest(); }

function passwordOk(pw) {
  const real = process.env.ADMIN_PASSWORD || '';
  if (!real) return false;
  return crypto.timingSafeEqual(sha(pw), sha(real));
}

function makeToken() {
  const exp = String(Date.now() + 12 * 3600 * 1000);
  return exp + '.' + sign(exp);
}

function isAdmin(req) {
  if (!secret()) return false;
  const h = req.headers['authorization'] || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  const parts = t.split('.');
  if (parts.length !== 2) return false;
  const a = Buffer.from(parts[1]), b = Buffer.from(sign(parts[0]));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  return Number(parts[0]) > Date.now();
}

// ---- товары ----
async function loadProducts() {
  const { blobs } = await list({ prefix: KEY, limit: 5 });
  const b = blobs.find(function (x) { return x.pathname === KEY; });
  if (!b) return [];
  const r = await fetch(b.url + (b.url.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('blob_read_' + r.status);
  const data = await r.json();
  return Array.isArray(data.products) ? data.products : [];
}

async function saveProducts(products) {
  await put(KEY, JSON.stringify({ products: products, updated: new Date().toISOString() }), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60
  });
}

function cleanProduct(p) {
  if (!p || typeof p !== 'object') return null;
  const s = function (v, n) { return String(v == null ? '' : v).trim().slice(0, n); };
  const name = s(p.name, 80);
  const price = Math.round(Number(p.price) * 100) / 100;
  if (!name || !isFinite(price) || price < 0 || price > 10000000) return null;
  const img = s(p.img, 600);
  const id = s(p.id, 40).replace(/[^a-zA-Z0-9_-]/g, '') || crypto.randomBytes(6).toString('hex');
  return {
    id: id,
    name: name,
    category: s(p.category, 40) || 'Другое',
    sub: s(p.sub, 40),
    price: price,
    unit: s(p.unit, 12) || 'шт',
    desc: s(p.desc, 400),
    img: /^https:\/\//.test(img) || /^http:\/\/localhost[:/]/.test(img) ? img : '',
    inStock: p.inStock !== false
  };
}

function isBlobUrl(u) { return /blob\.vercel-storage\.com|^http:\/\/localhost[:/]/.test(u || ''); }

// Разовая загрузка новых товаров из data/seed.json. Уже добавленные (и удалённые владельцем) не возвращаются.
let seedDone = false;
async function readBlobJson(key) {
  const { blobs } = await list({ prefix: key, limit: 5 });
  const b = blobs.find(function (x) { return x.pathname === key; });
  if (!b) return null;
  const r = await fetch(b.url + '?t=' + Date.now(), { cache: 'no-store' });
  return r.ok ? r.json() : null;
}
async function seedOnce() {
  if (seedDone) return;
  seedDone = true;
  try {
    const data = require('../data/seed.json');
    const seed = data.products || [], patches = data.patches || [];
    const rec = (await readBlobJson('data/seeded.json')) || { ids: [] };
    const fresh = seed.filter(function (p) { return rec.ids.indexOf(p.id) < 0; });
    const fp = patches.filter(function (x) { return rec.ids.indexOf(x.key) < 0; });
    if (!fresh.length && !fp.length) return;
    let cur = await loadProducts();
    const have = {};
    cur.forEach(function (p) { have[p.id] = 1; });
    const add = fresh.map(cleanProduct).filter(function (p) { return p && !have[p.id]; });
    cur = cur.concat(add);
    fp.forEach(function (x) { cur = cur.map(function (p) { return p.id === x.id ? (cleanProduct(Object.assign({}, p, x.set)) || p) : p; }); });
    await saveProducts(cur);
    const ids = rec.ids.concat(fresh.map(function (p) { return p.id; }), fp.map(function (x) { return x.key; }));
    await put('data/seeded.json', JSON.stringify({ ids: ids }), { access: 'public', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
  } catch (e) { seedDone = false; }
}

module.exports = { seedOnce, send, readBody, readJson, passwordOk, makeToken, isAdmin, loadProducts, saveProducts, cleanProduct, isBlobUrl, put, del };
