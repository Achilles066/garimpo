// GET /api/search?q=...&fmt=all|Vinil|CD
// Função serverless (Vercel). Sem chaves configuradas, responde com dados de exemplo.

import { runSearch, anySourceConfigured } from '../lib/search.js';
import { demoResult } from '../lib/demo.js';

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const q = (url.searchParams.get('q') || '').trim().slice(0, 120);
  const fmtParam = url.searchParams.get('fmt');
  const fmt = ['Vinil', 'CD'].includes(fmtParam) ? fmtParam : 'all';

  if (!q) {
    res.statusCode = 400;
    return send(res, { error: 'Digite o nome de um artista ou disco.' });
  }

  try {
    const data = anySourceConfigured() ? await runSearch(q, fmt) : demoResult(q, fmt);
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
    return send(res, data);
  } catch (e) {
    res.statusCode = 500;
    return send(res, { error: 'A busca falhou. Tente de novo em instantes.' });
  }
}

function send(res, body) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}
