// Garimpo: interface da busca.
{
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const brl = (v) => (v == null ? '' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v >= 100 ? 0 : 2 }));
  const money = (v, cur) => { try { return v.toLocaleString('pt-BR', { style: 'currency', currency: cur, maximumFractionDigits: 2 }); } catch { return `${cur} ${v}`; } };
  const safeUrl = (u) => (/^https:\/\//.test(u || '') ? u : '#');
  const GRADE = { NOVO: 'Novo', USADO: 'Usado' };
  const COUNTRY = { US: 'EUA', JP: 'Japão', GB: 'Reino Unido', DE: 'Alemanha', FR: 'França', IT: 'Itália', ES: 'Espanha', NL: 'Holanda', CA: 'Canadá', AU: 'Austrália', BR: 'Brasil' };

  const state = { q: '', fmt: 'all', tab: 'br', data: null, loading: false, view: 'search' };

  // Lista de desejos (só neste navegador).
  let wish = [];
  try { wish = JSON.parse(localStorage.getItem('garimpo:wish') || '[]'); } catch {}
  const saveWish = () => { try { localStorage.setItem('garimpo:wish', JSON.stringify(wish)); } catch {} $('#wish-count').textContent = wish.length || ''; };
  const inWish = (url) => wish.some((w) => w.url === url);

  // Capa provisória quando a loja não manda imagem: cores tiradas do título.
  const PAL = [['#f6c89f', '#e7795b', '#3b1d10'], ['#bfe3f5', '#5b9fd6', '#0f2a44'], ['#e8e1f7', '#9b8bd1', '#221a44'], ['#cde9d6', '#5aa27a', '#0f2f1d'], ['#ffe7a3', '#e3a93a', '#3a2806'], ['#ffd6e0', '#d9668a', '#3a0f1e']];
  const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  // Capas das lojas passam pelo nosso servidor (/api/cover), que as repassa.
  const coverUrl = (u) => (/^https:\/\/(i\.discogs\.com|img\.discogs\.com|i\.ebayimg\.com|http2\.mlstatic\.com)\//.test(u) ? `/api/cover?u=${encodeURIComponent(u)}` : safeUrl(u));
  function art(src, title, fmt, big) {
    const [a, b, ink] = PAL[hash(title) % PAL.length];
    const ph = `<div class="ph" style="background:radial-gradient(circle at 70% 28%, rgba(255,255,255,.85) 0 18%, transparent 19%),linear-gradient(150deg,${a},${b});color:${ink}">${esc(title)}</div>`;
    const img = src ? `<img src="${esc(coverUrl(src))}" alt="" loading="lazy" onerror="this.remove()">` : '';
    return `<div class="art">${ph}${img}${fmt && !big ? `<span class="badge">${esc(fmt)}</span>` : ''}</div>`;
  }

  const scoreClass = (t) => (t >= 90 ? 'hi' : t >= 80 ? 'mid' : 'lo');
  const sellerLine = (l) => l.sellerLevel || (l.sellerPct != null ? `${String(l.sellerPct).replace('.', ',')}% positivas${l.sellerCount ? ` (${Number(l.sellerCount).toLocaleString('pt-BR')})` : ''}` : l.seller);
  function priceParts(l) {
    if (l.o === 'br') return { main: brl(l.totalBRL), note: l.shipBRL === 0 ? 'Frete grátis' : 'Frete calculado pelo CEP' };
    const orig = l.price != null ? money(l.price, l.currency) : brl(l.priceBRL);
    return { main: `≈ ${brl(l.totalBRL)}`, note: `${orig} + frete${l.shipEstimated ? ' estimado' : ''} + impostos` };
  }
  const heart = (l) => `<button type="button" class="heart" data-wish="${esc(l.url)}" aria-pressed="${inWish(l.url)}" aria-label="Salvar na lista de desejos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>`;

  function card(l) {
    const p = priceParts(l);
    const where = l.o === 'int' && l.country ? ` · ${COUNTRY[l.country] || l.country}` : '';
    return `<article class="card">
      <div style="position:relative">${art(l.image, l.title, l.fmt)}${heart(l)}</div>
      <div class="body">
        <div class="row"><span class="t"><a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.title)}</a></span><span class="score ${scoreClass(l.trust)}" title="Nota de confiança">${l.trust}</span></div>
        <span class="s">${esc(GRADE[l.grade] || l.grade || 'Estado não informado')} · ${esc(l.src)}${esc(where)}</span>
        <span class="p">${esc(p.main)}</span>
        <span class="n">${esc(p.note)}</span>
        <span class="s">${esc(sellerLine(l))}</span>
      </div>
    </article>`;
  }

  function best(l) {
    const p = priceParts(l);
    const vs = l.vsRef == null ? '—' : `${l.vsRef < 0 ? '−' : '+'}${Math.abs(Math.round(l.vsRef * 100))}%`;
    const taxLine = l.tax ? `<p class="meta">Produto ${esc(brl(l.priceBRL))} · frete ${esc(brl(l.shipBRL))}${l.shipEstimated ? ' (estimado)' : ''} · imposto de importação ${esc(brl(l.tax.ii))} · ICMS ${esc(brl(l.tax.icms))}</p>` : '';
    return `<article class="best">
      <div class="art-wrap"><div class="disc ${l.fmt === 'CD' ? 'cd' : ''}" aria-hidden="true"></div>${art(l.image, l.title, l.fmt, true)}</div>
      <div class="info">
        <span class="tag">Melhor escolha${l.o === 'br' ? ' no Brasil' : ' de fora'}</span>
        <h2>${esc(l.title)}</h2>
        <p class="meta">${esc(l.fmt)} · ${esc(GRADE[l.grade] || l.grade || 'estado não informado')} · ${esc(l.src)}${l.official ? ' · Loja oficial' : ''}</p>
        <div class="price-row"><span class="big">${esc(p.main)}</span><span class="meta">${esc(p.note)}</span></div>
        ${taxLine}
        <div class="stats">
          <div class="stat"><span>Confiança</span><b class="score-t" style="color:${l.trust >= 90 ? 'var(--green)' : 'var(--blue-ink)'}">${l.trust}</b></div>
          <div class="stat"><span>Estado</span><b>${esc(GRADE[l.grade] || l.grade || '—')}</b></div>
          <div class="stat"><span>Vs. Discogs</span><b style="color:${l.vsRef != null && l.vsRef <= 0 ? 'var(--green)' : 'var(--ink)'}">${esc(vs)}</b></div>
        </div>
        <p class="meta">${esc(l.seller)} · ${esc(sellerLine(l))}</p>
        <div class="actions">
          <a class="btn dark" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">Ver anúncio</a>
          <button type="button" class="btn" data-wish="${esc(l.url)}" aria-pressed="${inWish(l.url)}">${inWish(l.url) ? 'Salvo na lista' : 'Salvar na lista'}</button>
        </div>
      </div>
    </article>`;
  }

  function release(r) {
    const sale = r.forSale ? `${r.forSale} à venda${r.lowestBRL ? ` · a partir de ${brl(r.lowestBRL)}` : ''}` : 'Nenhuma cópia à venda agora';
    return `<article class="rel">
      ${art(r.cover, r.title, r.fmt)}
      <span class="t">${esc(r.title)}</span>
      <span class="s">${esc([r.artist, r.year, r.country].filter(Boolean).join(' · '))}</span>
      <span class="s">${esc([r.label, r.catno, r.details].filter(Boolean).join(' · '))}</span>
      <span class="s"><b style="color:var(--ink)">${esc(sale)}</b></span>
      <div class="links"><a href="${esc(safeUrl(r.sellBR))}" target="_blank" rel="noopener">Vendedores no Brasil</a><a href="${esc(safeUrl(r.sellAll))}" target="_blank" rel="noopener">Todos</a></div>
    </article>`;
  }

  const STATUS = { ok: 'conectado', 'sem-chave': 'aguardando chave', erro: 'falhou nesta busca', bloqueado: 'acesso recusado' };

  // Explica por que a aba está vazia: loja não conectada, ou nada passou no filtro.
  function emptyMsg(d, by) {
    const src = Object.fromEntries(d.sources.map((s) => [s.name, s.status]));
    const need = state.tab === 'br' ? ['Mercado Livre'] : ['eBay'];
    const off = need.filter((n) => src[n] !== 'ok');
    const versions = d.releases.length ? ' Por enquanto, veja as versões no Discogs logo abaixo, com links para os vendedores.' : '';
    if (off.length) return `Os anúncios ${state.tab === 'br' ? 'do Brasil' : 'de fora'} aparecem quando ${off.join(' e ')} estiver conectado.${versions}`;
    const other = by[state.tab === 'br' ? 'int' : 'br'].length;
    return `Nenhum anúncio ${state.tab === 'br' ? 'no Brasil' : 'de fora'} passou no filtro de confiança. ${other ? 'Veja a outra aba.' : 'Tente outra busca.'}`;
  }

  function render() {
    const out = $('#results');
    if (state.loading) {
      out.innerHTML = `<div class="bar"><div class="sk" style="width:260px;height:52px"></div></div><div class="sk" style="height:320px;margin-bottom:26px"></div><div class="grid">${'<div class="sk" style="height:340px"></div>'.repeat(5)}</div>`;
      return;
    }
    const d = state.data;
    if (!d) { out.innerHTML = ''; return; }
    if (d.error) { out.innerHTML = `<p class="empty">${esc(d.error)}</p>`; return; }

    const by = { br: d.listings.filter((l) => l.o === 'br'), int: d.listings.filter((l) => l.o === 'int') };
    const list = by[state.tab];
    const hid = d.hidden[state.tab] || {};
    const nHid = Object.values(hid).reduce((a, b) => a + b, 0);
    const tabs = [['br', 'Nacional'], ['int', 'Internacional']]
      .map(([k, label]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${state.tab === k}">${label}<span class="n">${by[k].length}</span></button>`).join('');
    const hidHtml = nHid
      ? `<details class="hid"><summary>${nHid} anúncios escondidos</summary><ul>${Object.entries(hid).map(([why, n]) => `<li>${esc(why)}: ${n}</li>`).join('')}</ul></details>`
      : '<span class="hid">Nenhum anúncio escondido</span>';

    out.innerHTML = `
      ${d.demo ? '<p class="notice">Modo de exemplo: nenhuma chave de API foi configurada ainda, então estes resultados são fictícios.</p>' : ''}
      <div class="bar"><div class="seg" role="tablist" aria-label="Origem">${tabs}</div>${hidHtml}</div>
      ${list.length ? best(list[0]) : `<p class="empty">${esc(emptyMsg(d, by))}</p>`}
      <div class="grid">${list.slice(1).map(card).join('')}</div>
      ${d.releases.length ? `<h2 class="sec">Versões no Discogs</h2><p class="muted">Prensagens encontradas, com o menor preço no mundo. Use para conferir a edição antes de comprar.</p><div class="rail">${d.releases.map(release).join('')}</div>` : ''}
      <div class="sources">${d.sources.map((s) => `<span class="src"><span class="dot ${esc(s.status)}"></span>${esc(s.name)}: ${esc(STATUS[s.status] || s.status)}</span>`).join('')}${d.fx && d.fx.live ? `<span class="src">Dólar ${esc(brl(d.fx.USD))}</span>` : ''}</div>`;
  }

  function renderWish() {
    $('#wish-grid').innerHTML = wish.length ? wish.map(card).join('') : '<p class="empty">Nada salvo ainda. Toque no coração de um disco para guardar aqui.</p>';
  }

  async function search() {
    const q = state.q.trim();
    if (!q) return;
    showView('search');
    state.loading = true;
    $('#hero').classList.add('compact');
    render();
    const params = new URLSearchParams({ q });
    if (state.fmt !== 'all') params.set('fmt', state.fmt);
    history.replaceState(null, '', `?${params}`);
    document.title = `${q} · Garimpo`;
    try {
      const r = await fetch(`/api/search?${params}`);
      state.data = await r.json();
    } catch {
      state.data = { error: 'Não foi possível conectar. Verifique a internet e tente de novo.' };
    }
    state.loading = false;
    const d = state.data;
    if (d && d.listings) {
      const br = d.listings.some((l) => l.o === 'br');
      if (!br && d.listings.length) state.tab = 'int';
    }
    render();
  }

  function showView(v) {
    state.view = v;
    $('#results').hidden = v !== 'search';
    $('#wish').hidden = v !== 'wish';
    $('#nav-search').classList.toggle('on', v === 'search');
    $('#nav-wish').classList.toggle('on', v === 'wish');
    if (v === 'wish') { $('#hero').classList.add('compact'); renderWish(); }
  }

  function setFmt(f) {
    state.fmt = f;
    document.querySelectorAll('#fmts .chip').forEach((b) => { const on = b.dataset.fmt === f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }

  // Eventos
  $('#form').addEventListener('submit', (e) => { e.preventDefault(); state.q = $('#q').value; state.tab = 'br'; search(); });
  $('#fmts').addEventListener('click', (e) => { const b = e.target.closest('[data-fmt]'); if (!b) return; setFmt(b.dataset.fmt); if (state.q) search(); });
  $('#suggest').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $('#q').value = b.textContent; state.q = b.textContent; search(); });
  $('#nav-search').addEventListener('click', () => { showView('search'); if (!state.data) $('#hero').classList.remove('compact'); $('#q').focus(); });
  $('#nav-wish').addEventListener('click', () => showView('wish'));
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]');
    if (t) { state.tab = t.dataset.tab; render(); return; }
    const w = e.target.closest('[data-wish]');
    if (w) {
      e.preventDefault();
      const url = w.dataset.wish;
      if (inWish(url)) wish = wish.filter((x) => x.url !== url);
      else { const l = (state.data?.listings || []).find((x) => x.url === url); if (l) wish.unshift(l); }
      saveWish();
      if (state.view === 'wish') renderWish(); else render();
    }
  });

  // Início: retoma a busca da URL (?q=...&fmt=...).
  saveWish();
  const p = new URLSearchParams(location.search);
  if (['Vinil', 'CD'].includes(p.get('fmt'))) setFmt(p.get('fmt'));
  if (p.get('q')) { state.q = p.get('q'); $('#q').value = state.q; search(); }
}
