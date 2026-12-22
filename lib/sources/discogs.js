// Discogs: identifica as versões (prensagens) do disco, as capas, quantas cópias
// estão à venda e o menor preço. A API não lista anúncios individuais, então cada
// versão leva o link para os vendedores no Brasil e no mundo.
// Precisa de DISCOGS_TOKEN (Configurações > Desenvolvedores > Gerar token).

import { getJSON } from '../util.js';

const UA = 'GarimpoDiscos/1.0';

export async function discogs(q, fmt) {
  const token = process.env.DISCOGS_TOKEN;
  if (!token) return { status: 'sem-chave', items: [] };
  const headers = { 'User-Agent': UA, Authorization: `Discogs token=${token}` };

  const params = new URLSearchParams({ q, type: 'release', per_page: '15' });
  if (fmt === 'Vinil') params.set('format', 'Vinyl');
  if (fmt === 'CD') params.set('format', 'CD');
  const search = await getJSON(`https://api.discogs.com/database/search?${params}`, { headers });

  const releases = (search.results || [])
    .filter((r) => !(r.format || []).some((f) => /unofficial/i.test(f)))
    .slice(0, 10);

  // Estatísticas do marketplace (preço em reais). Limite da API: 60 consultas/minuto.
  const stats = await Promise.all(
    releases.map((r) =>
      getJSON(`https://api.discogs.com/marketplace/stats/${r.id}?curr_abbr=BRL`, { headers }, 5000).catch(() => null)
    )
  );

  const items = releases.map((r, i) => {
    // O Discogs marca variações de nome com "*" e homônimos com "(2)": tiramos isso.
    const clean = (x) => String(x || '').replace(/\*(?=\s|$|,|&)/g, '').replace(/\s\(\d+\)(?=\s|$|,|&)/g, '').trim();
    const [artist, ...rest] = String(r.title || '').split(' - ').map(clean);
    const st = stats[i];
    const formats = r.format || [];
    return {
      id: r.id,
      artist: rest.length ? artist : '',
      title: rest.length ? rest.join(' - ') : r.title,
      year: r.year || null,
      country: r.country || null,
      fmt: formats.some((f) => /vinyl/i.test(f)) ? 'Vinil' : formats.some((f) => /^cd/i.test(f)) ? 'CD' : formats[0] || '',
      details: formats.filter((f) => !/^(vinyl|cd)$/i.test(f)).slice(0, 4).join(', '),
      label: clean((r.label || [])[0]) || null,
      catno: r.catno || null,
      cover: r.cover_image && !/spacer\.gif/.test(r.cover_image) ? r.cover_image : null,
      forSale: st?.num_for_sale ?? null,
      lowestBRL: st?.lowest_price?.currency === 'BRL' ? st.lowest_price.value : null,
      have: r.community?.have ?? null,
      want: r.community?.want ?? null,
      url: `https://www.discogs.com/release/${r.id}`,
      sellBR: `https://www.discogs.com/sell/release/${r.id}?ships_from=Brazil`,
      sellAll: `https://www.discogs.com/sell/release/${r.id}`,
    };
  });

  return { status: 'ok', items };
}
