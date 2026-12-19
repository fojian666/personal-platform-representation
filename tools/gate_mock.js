const http = require('http');
const fs = require('fs');
const path = require('path');
const HTML = path.resolve(__dirname, '..', 'server', 'login.html');
const MOCK_KEY = process.env.GATE_KEY || 'mock-gate-key';
const srv = http.createServer((req, res) => {
  if (req.url === '/login' || req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(fs.readFileSync(HTML));
  }
  if (req.url === '/api/login' && req.method === 'POST') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { key } = JSON.parse(body);
        if (String(key).trim().toLowerCase() === MOCK_KEY.toLowerCase()) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'index_gate=mock; Path=/; HttpOnly' });
          return res.end('{"ok":true}');
        }
      } catch (e) {}
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end('{"ok":false,"error":"invalid"}');
    });
    return;
  }
  res.writeHead(404); res.end('nf');
});
srv.listen(8413, '127.0.0.1', () => console.log('mock on 8413'));
