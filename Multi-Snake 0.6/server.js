// Servidor Localhost / LAN opcional para Multi-Snake (2 vs 2)
// Uso: ejecuta "node server.js" en esta carpeta y abre http://localhost:8080
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = 8080;
const rooms = new Map();

function getLocalIPs() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/api/ping') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, mode: 'localhost' }));
    return;
  }

  if (url.pathname === '/api/sync' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const code = String(data.code || '').toUpperCase();
        const clientId = String(data.clientId || '');
        const isHost = Boolean(data.isHost);
        const outbox = Array.isArray(data.outbox) ? data.outbox : [];

        if (!rooms.has(code)) {
          if (!isHost) {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Sala no encontrada' }));
            return;
          }
          rooms.set(code, { hostId: clientId, queues: new Map(), updated: Date.now() });
        }

        const room = rooms.get(code);
        room.updated = Date.now();
        if (isHost) room.hostId = clientId;
        if (!room.queues.has(clientId)) room.queues.set(clientId, []);

        for (const msg of outbox) {
          if (msg.to === 'HOST') {
            if (!room.queues.has(room.hostId)) room.queues.set(room.hostId, []);
            room.queues.get(room.hostId).push({ from: clientId, payload: msg.payload });
          } else if (msg.to === '*') {
            for (const [peerId, q] of room.queues.entries()) {
              if (peerId !== clientId) q.push({ from: clientId, payload: msg.payload });
            }
          } else if (room.queues.has(msg.to)) {
            room.queues.get(msg.to).push({ from: clientId, payload: msg.payload });
          }
        }

        const inbox = room.queues.get(clientId) || [];
        room.queues.set(clientId, []);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ inbox }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'JSON inválido' }));
      }
    });
    return;
  }

  let filePath = path.join(__dirname, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(__dirname, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css' }[ext] || 'application/octet-stream';
  fs.readFile(filePath, (err, content) => {
    if (err) { res.writeHead(500); res.end('Error interno'); return; }
    res.writeHead(200, { 'Content-Type': mime });
    res.end(content);
  });
});

setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.updated > 60000) rooms.delete(code);
  }
}, 15000);

server.listen(PORT, '0.0.0.0', () => {
  console.log('====================================================');
  console.log('  MULTI-SNAKE (2 vs 2) - SERVIDOR LOCALHOST / WIFI  ');
  console.log('====================================================');
  console.log('  En este PC:       http://localhost:' + PORT);
  for (const ip of getLocalIPs()) {
    console.log('  En tu red WiFi:   http://' + ip + ':' + PORT);
  }
  console.log('====================================================');
});
