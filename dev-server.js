// Servidor local para testar sem a Vercel: node dev-server.js e abra http://localhost:3000
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import handler from './api/search.js';
import cover from './api/cover.js';
import suggest from './api/suggest.js';

if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const PORT = Number(process.env.PORT) || 3000;

createServer(async (req, res) => {
  if (req.url.startsWith('/api/search')) return handler(req, res);
  if (req.url.startsWith('/api/cover')) return cover(req, res);
  if (req.url.startsWith('/api/suggest')) return suggest(req, res);
  const path = normalize(new URL(req.url, 'http://x').pathname).replace(/^(\.\.[/\\])+/, '');
  const file = join('public', path === '/' ? 'index.html' : path);
  try {
    const body = await readFile(file);
    res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end('Não encontrado');
  }
}).listen(PORT, () => console.log(`Garimpo em http://localhost:${PORT}`));
