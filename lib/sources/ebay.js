// eBay (Browse API): anúncios do mundo todo que entregam no Brasil, com a
// reputação de cada vendedor. Precisa de EBAY_CLIENT_ID e EBAY_CLIENT_SECRET
// (app de produção criado em developer.ebay.com).

import { getJSON, detectGrade } from '../util.js';

let cached = { token: null, exp: 0 };

async function appToken() {
  if (cached.token && Date.now() < cached.exp) return cached.token;
  const basic = Buffer.from(`${process.env.EBAY_CLIENT_ID}:${process.env.EBAY_CLIENT_SECRET}`).toString('base64');
  const j = await getJSON('https://api.ebay.com/identity/v1/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${basic}` },
    body: 'grant_type=client_credentials&scope=' + encodeURIComponent('https://api.ebay.com/oauth/api_scope'),
  });
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in - 120) * 1000 };
  return cached.token;
}

// Categorias do eBay: Discos de vinil 176985, CDs 176984, Música (tudo) 11233.
const CATEGORY = { Vinil: '176985', CD: '176984', all: '11233' };

export async function ebay(q, fmt) {
  if (!process.env.EBAY_CLIENT_ID || !process.env.EBAY_CLIENT_SECRET) return { status: 'sem-chave', items: [] };
  const token = await appToken();
  const params = new URLSearchParams({
    q,
    category_ids: CATEGORY[fmt] || CATEGORY.all,
    filter: 'deliveryCountry:BR,buyingOptions:{FIXED_PRICE}',
    limit: '50',
  });
  const j = await getJSON(`https://api.ebay.com/buy/browse/v1/item_summary/search?${params}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US',
      'X-EBAY-C-ENDUSERCTX': 'contextualLocation=country%3DBR',
    },
  });

  const items = (j.itemSummaries || []).map((it) => {
    const ship = it.shippingOptions?.[0]?.shippingCost;
    const cond = String(it.condition || '');
    return {
      src: 'eBay',
      title: it.title,
      price: Number(it.price?.value),
      currency: it.price?.currency || 'USD',
      ship: ship ? Number(ship.value) : null,
      shipCurrency: ship?.currency || it.price?.currency || 'USD',
      image: it.image?.imageUrl || it.thumbnailImages?.[0]?.imageUrl || null,
      url: it.itemWebUrl,
      country: it.itemLocation?.country || null,
      seller: it.seller?.username || 'vendedor',
      sellerPct: it.seller?.feedbackPercentage != null ? Number(it.seller.feedbackPercentage) : null,
      sellerCount: it.seller?.feedbackScore ?? null,
      grade: detectGrade(it.title) || (/^new|brand new/i.test(cond) ? 'NOVO' : /used|pre-owned/i.test(cond) ? 'USADO' : null),
      official: false,
    };
  });
  return { status: 'ok', items };
}
