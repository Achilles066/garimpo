// GET /api/cover?u=<endereço da imagem>
// Busca a capa no servidor e repassa ao navegador. Algumas lojas (como o
// Discogs) não deixam o navegador carregar as imagens direto de outro site.
// Só aceita imagens das lojas conhecidas, para não virar um proxy aberto.

const ALLOWED = new Set(['i.discogs.com', 'img.discogs.com', 'i.ebayimg.com', 'http2.mlstatic.com', 'coverartarchive.org', 'archive.org']);
const MAX_BYTES = 5 * 1024 * 1024;

export default async function handler(req, res) {
  let target;
  try {
    target = new URL(new URL(req.url, 'http://localhost').searchParams.get('u') || '');
  } catch {
    return fail(res, 400);
  }
  if (target.protocol !== 'https:' || !(ALLOWED.has(target.hostname) || target.hostname.endsWith('.archive.org'))) return fail(res, 400);

  try {
    let r = await get(target, {});
    if (!r.ok && target.hostname.endsWith('discogs.com') && process.env.DISCOGS_TOKEN) {
      r = await get(target, { Authorization: `Discogs token=${process.env.DISCOGS_TOKEN}` });
    }
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.startsWith('image/')) return fail(res, 502);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > MAX_BYTES) return fail(res, 502);
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, immutable');
    res.end(buf);
  } catch {
    fail(res, 504);
  }
}

function get(url, headers) {
  return fetch(url, {
    headers: { 'User-Agent': 'GarimpoDiscos/1.0', Accept: 'image/*', ...headers },
    redirect: 'follow',
    signal: AbortSignal.timeout(8000),
  });
}

function fail(res, code) {
  res.statusCode = code;
  res.setHeader('Cache-Control', 'no-store');
  res.end();
}
