// Локальный запуск для проверки: node dev.js  (пароль админки по умолчанию test123)
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'test123';
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 4173;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
  if (p.startsWith('/api/')) {
    const f = path.join(__dirname, p + '.js');
    if (!fs.existsSync(f) || path.basename(f).startsWith('_')) { res.statusCode = 404; return res.end('{}'); }
    return require(f)(req, res);
  }
  let file = p.startsWith('/_blob/') ? path.join(__dirname, '.devblob', p.slice(7)) : path.join(__dirname, p);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!file.startsWith(__dirname) || !fs.existsSync(file)) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log('http://localhost:' + PORT));
