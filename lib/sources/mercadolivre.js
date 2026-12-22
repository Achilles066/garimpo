// Mercado Livre: anúncios no Brasil e a reputação dos vendedores.
// Usa ML_CLIENT_ID e ML_CLIENT_SECRET (app criado em developers.mercadolivre.com.br)
// para obter um token de aplicação. Sem eles, tenta a busca pública; se o
// Mercado Livre recusar, a fonte aparece como bloqueada e o resto continua.

import { getJSON, detectGrade } from '../util.js';

let cached = { token: null, exp: 0 };

async function appToken() {
  const id = process.env.ML_CLIENT_ID, secret = process.env.ML_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (cached.token && Date.now() < cached.exp) return cached.token;
  const j = await getJSON('https://api.mercadolibre.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }).toString(),
  });
  cached = { token: j.access_token, exp: Date.now() + ((j.expires_in || 21600) - 300) * 1000 };
  return cached.token;
}

export async function mercadolivre(q, fmt) {
  let token = null;
  try { token = await appToken(); } catch (e) { return { status: 'erro', msg: 'Chave do Mercado Livre recusada', items: [] }; }
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const query = fmt === 'Vinil' ? `${q} vinil` : fmt === 'CD' ? `${q} cd` : q;

  let j;
  try {
    j = await getJSON(`https://api.mercadolibre.com/sites/MLB/search?${new URLSearchParams({ q: query, limit: '50' })}`, { headers });
  } catch (e) {
    if (e.status === 401 || e.status === 403) return { status: token ? 'bloqueado' : 'sem-chave', items: [] };
    throw e;
  }

  const results = j.results || [];
  // Reputação dos vendedores (uma consulta por vendedor, no máximo 20).
  const sellerIds = [...new Set(results.map((r) => r.seller?.id).filter(Boolean))].slice(0, 20);
  const reps = Object.fromEntries(
    await Promise.all(
      sellerIds.map(async (id) => [id, await getJSON(`https://api.mercadolibre.com/users/${id}`, { headers }, 4000).catch(() => null)])
    )
  );

  const items = results.map((r) => {
    const u = reps[r.seller?.id];
    const tr = u?.seller_reputation?.transactions;
    const level = u?.seller_reputation?.power_seller_status;
    return {
      src: 'Mercado Livre',
      title: r.title,
      price: Number(r.price),
      currency: r.currency_id || 'BRL',
      ship: r.shipping?.free_shipping ? 0 : null,
      shipCurrency: 'BRL',
      image: r.thumbnail ? r.thumbnail.replace(/^http:/, 'https:').replace(/-I\.(jpg|webp)$/, '-O.$1') : null,
      url: r.permalink,
      country: 'BR',
      seller: u?.nickname || r.seller?.nickname || 'vendedor',
      sellerLevel: level ? `MercadoLíder ${level === 'platinum' ? 'Platinum' : level === 'gold' ? 'Gold' : ''}`.trim() : null,
      sellerPct: tr?.ratings?.positive != null ? Math.round(tr.ratings.positive * 1000) / 10 : null,
      sellerCount: tr?.total ?? null,
      grade: detectGrade(r.title) || (r.condition === 'new' ? 'NOVO' : r.condition === 'used' ? 'USADO' : null),
      official: Boolean(r.official_store_id),
    };
  });
  return { status: 'ok', items };
}
