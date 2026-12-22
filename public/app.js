// Garimpo: interface. Pensada para ser simples: um disco por cartão, ofertas com
// o preço final e um selo de confiança, e aviso antes de levar a pessoa à loja.
{
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const brl = (v) => (v == null ? '' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }));
  const safeUrl = (u) => (/^https:\/\//.test(u || '') ? u : '#');
  const num = (n) => Number(n).toLocaleString('pt-BR');
  const store = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

  // ---------- Textos simples ----------
  const GRADE = { M: 'Novo, nunca tocado', NM: 'Quase novo', 'VG+': 'Muito bom, pouco uso', VG: 'Bom, com sinais de uso', 'G+': 'Gasto', G: 'Gasto', NOVO: 'Novo', USADO: 'Usado' };
  const gradeText = (g) => GRADE[g] || 'Estado não informado';
  const seal = (t) => (t >= 88 ? ['Confiável', 'hi'] : t >= 75 ? ['Bom', 'mid'] : ['Atenção', 'lo']);
  const COUNTRY = { US: 'EUA', JP: 'Japão', GB: 'Inglaterra', DE: 'Alemanha', FR: 'França', IT: 'Itália', ES: 'Espanha', NL: 'Holanda', CA: 'Canadá', AU: 'Austrália' };
  function reason(l) {
    const p = [];
    if (l.official) p.push('Loja oficial');
    if (l.sellerLevel) p.push(l.sellerLevel);
    if (l.sellerCount) p.push(`${num(l.sellerCount)} vendas`);
    if (l.sellerPct != null) p.push(`${String(l.sellerPct).replace('.', ',')}% de avaliações boas`);
    return p.join(' · ') || 'Vendedor sem dados de reputação';
  }

  // ---------- Capas ----------
  const PAL = [['#f6c89f', '#e7795b', '#3b1d10'], ['#bfe3f5', '#5b9fd6', '#0f2a44'], ['#e8e1f7', '#9b8bd1', '#221a44'], ['#cde9d6', '#5aa27a', '#0f2f1d'], ['#ffe7a3', '#e3a93a', '#3a2806'], ['#ffd6e0', '#d9668a', '#3a0f1e']];
  const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const coverUrl = (u) => (/^https:\/\/(i\.discogs\.com|img\.discogs\.com|i\.ebayimg\.com|http2\.mlstatic\.com)\//.test(u) ? `/api/cover?u=${encodeURIComponent(u)}` : safeUrl(u));
  function art(src, title, badge) {
    const [a, b, ink] = PAL[hash(title) % PAL.length];
    const ph = `<div class="ph" style="background:radial-gradient(circle at 70% 28%, rgba(255,255,255,.85) 0 18%, transparent 19%),linear-gradient(150deg,${a},${b});color:${ink}">${esc(title)}</div>`;
    const img = src ? `<img src="${esc(coverUrl(src))}" alt="" loading="lazy" onerror="this.remove()">` : '';
    return `<div class="art">${ph}${img}${badge ? `<span class="badge">${esc(badge)}</span>` : ''}</div>`;
  }

  // ---------- Meus discos (lista de desejos, neste navegador) ----------
  let wish = load('garimpo:discos', []);
  const inWish = (k) => wish.some((w) => w.key === k);
  const saveWish = () => { store('garimpo:discos', wish); $('#wish-count').textContent = wish.length || ''; };
  const heartSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

  // ---------- Estado e endereço (o botão Voltar do navegador funciona) ----------
  let data = null, dataFor = '', fmt = 'all', navigated = false;
  const cacheAlbums = new Map();
  const params = () => new URLSearchParams(location.search);
  function go(p, push = true) {
    const u = new URLSearchParams(p);
    for (const [k, v] of [...u]) if (!v) u.delete(k);
    const url = u.toString() ? `?${u}` : location.pathname;
    push ? history.pushState(null, '', url) : history.replaceState(null, '', url);
    if (push) navigated = true;
    route();
    window.scrollTo(0, 0);
  }

  async function route() {
    const p = params();
    const ver = p.get('ver'), q = p.get('q') || '', disco = p.get('disco');
    fmt = ['Vinil', 'CD'].includes(p.get('fmt')) ? p.get('fmt') : 'all';
    setFmtButtons();
    $('#help').hidden = ver !== 'ajuda';
    $('#main').hidden = ver === 'ajuda';
    document.querySelectorAll('[data-nav]').forEach((b) => b.classList.toggle('on', (b.dataset.nav === 'wish' && ver === 'meus') || (b.dataset.nav === 'help' && ver === 'ajuda')));
    $('#hero').classList.toggle('compact', Boolean(q || ver));
    $('#hero').hidden = ver === 'ajuda';
    if (ver === 'ajuda') { document.title = 'Como funciona · Garimpo'; return; }
    if (ver === 'meus') { renderWish(); return; }
    if (!q) { $('#main').innerHTML = ''; document.title = 'Garimpo · discos de vinil e CDs'; return; }
    $('#q').value = q;
    const id = `${q}|${fmt}`;
    if (dataFor !== id) {
      renderLoading();
      dataFor = id;
      try {
        const r = await fetch(`/api/search?${new URLSearchParams({ q, ...(fmt !== 'all' ? { fmt } : {}) })}`);
        const d = await r.json();
        if (dataFor !== id) return;
        data = d;
        (d.albums || []).forEach((a) => cacheAlbums.set(a.key, a));
      } catch {
        data = { error: 'Não foi possível procurar agora. Confira a internet e tente de novo.' };
      }
    }
    const album = disco && data.albums?.find((a) => a.key === disco);
    album ? renderAlbum(album) : renderResults(q);
  }

  // ---------- Telas ----------
  function renderLoading() {
    $('#main').innerHTML = `<p class="muted" style="margin-top:28px">Procurando nas lojas… isso leva alguns segundos.</p><div class="grid">${'<div class="sk" style="aspect-ratio:3/4"></div>'.repeat(4)}</div>`;
  }

  function albumCard(a) {
    const price = a.fromBRL ? `<span>A partir de</span><b>${esc(brl(a.fromBRL))}</b>` : '<span>Sem ofertas agora</span>';
    return `<article class="album">
      <button type="button" class="open" data-album="${esc(a.key)}" aria-label="Ver onde comprar ${esc(a.title)}">
        ${art(a.cover, a.title)}
        <span class="t">${esc(a.title)}</span>
        <span class="a">${esc([a.artist, a.year].filter(Boolean).join(' · '))}</span>
        <span class="p">${price}</span>
      </button>
      ${a.key !== 'outros' ? `<button type="button" class="heart" data-wish="${esc(a.key)}" aria-pressed="${inWish(a.key)}" aria-label="Salvar em Meus discos">${heartSvg}</button>` : ''}
    </article>`;
  }

  function sourcesLine(d) {
    const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}` : xs[0] || '');
    const ok = d.sources.filter((s) => s.status === 'ok').map((s) => s.name);
    const off = d.sources.filter((s) => s.status !== 'ok').map((s) => s.name);
    return `<p class="muted" style="margin-top:28px">Lojas consultadas: ${esc(list(ok) || 'nenhuma')}.${off.length ? ` Em breve: ${esc(list(off))}.` : ''}</p>`;
  }

  function hiddenNote(d) {
    const all = {};
    for (const o of ['br', 'int']) for (const [k, n] of Object.entries(d.hidden?.[o] || {})) all[k] = (all[k] || 0) + n;
    const n = Object.values(all).reduce((a, b) => a + b, 0);
    if (!n) return '';
    return `<details class="hidden-note"><summary>Escondemos ${n} ofertas que pareciam arriscadas</summary><ul>${Object.entries(all).map(([k, v]) => `<li>${esc(k)}: ${v}</li>`).join('')}</ul></details>`;
  }

  async function renderResults(q) {
    document.title = `${q} · Garimpo`;
    const d = data;
    if (d.error) { $('#main').innerHTML = `<p class="empty">${esc(d.error)}</p>`; return; }
    if (!d.albums.length) {
      $('#main').innerHTML = `<p class="empty">Não achamos nada para “${esc(q)}”.<br>Confira se o nome está escrito certo, ou tente só o nome do artista.</p><div id="dym"></div>`;
      const s = await fetch(`/api/suggest?${new URLSearchParams({ q })}`).then((r) => r.json()).catch(() => []);
      if (s.length) $('#dym').innerHTML = `<p class="suggest">Você quis dizer: ${s.slice(0, 3).map((x) => `<button type="button" class="link" data-q="${esc(`${x.artist} ${x.title}`)}">${esc(x.title)}${x.artist ? ` (${esc(x.artist)})` : ''}</button>`).join('')}</p>`;
      return;
    }
    $('#main').innerHTML = `
      ${d.demo ? '<p class="notice">Modo de exemplo: as lojas ainda não foram conectadas, então estas ofertas são fictícias.</p>' : ''}
      <h2 class="title">Resultados para “${esc(q)}”</h2>
      <p class="muted">Toque num disco para ver onde comprar e quanto você paga no total.</p>
      <div class="grid">${d.albums.map(albumCard).join('')}</div>
      ${hiddenNote(d)}
      ${sourcesLine(d)}`;
  }

  function offer(l) {
    const [w, c] = seal(l.trust);
    const where = l.o === 'int' && l.country ? ` · vem de ${COUNTRY[l.country] || l.country}` : '';
    let parts;
    if (l.o === 'br') parts = l.shipBRL === 0 ? 'Frete grátis' : 'Mais o frete, que a loja calcula com o seu CEP';
    else parts = `${brl(l.priceBRL)} do disco + ${brl(l.shipBRL)} de frete${l.shipEstimated ? ' (estimado)' : ''} + ${brl((l.tax?.ii || 0) + (l.tax?.icms || 0))} de impostos. Chega em 3 a 6 semanas.`;
    return `<article class="offer">
      ${art(l.image, l.title)}
      <div>
        <div class="who"><span class="store">${esc(l.src)}</span><span class="seal ${c}">${w}</span></div>
        <p class="ad">${esc(l.title)}</p>
        <div class="why">${esc(gradeText(l.grade))}${esc(where)} · ${esc(reason(l))}</div>
      </div>
      <div class="buy">
        <span class="pay">Você paga${l.o === 'int' ? ' cerca de' : ''}</span>
        <span class="price">${esc(brl(l.totalBRL))}</span>
        <span class="parts">${esc(parts)}</span>
        <a class="btn blue" href="${esc(safeUrl(l.url))}" data-store="${esc(l.src)}">Ver no ${esc(l.src)} →</a>
      </div>
    </article>`;
  }

  function version(v) {
    const sale = v.forSale ? `${v.forSale} à venda, a partir de ${brl(v.lowestBRL)}` : 'Nenhuma à venda agora';
    return `<article class="version">
      ${art(v.cover, v.title)}
      <div>
        <div class="k">${esc(v.kind)}</div>
        <p class="e">${esc(v.explain)}</p>
        <div class="s">${esc([v.label, v.fmt].filter(Boolean).join(' · '))} · <b>${esc(sale)}</b></div>
      </div>
      ${v.forSale ? `<div class="links"><a class="btn" href="${esc(safeUrl(v.sellBR))}" data-store="Discogs">Vendedores no Brasil →</a><a class="link" href="${esc(safeUrl(v.sellAll))}" data-store="Discogs">Ver todos os vendedores</a></div>` : ''}
    </article>`;
  }

  function section(title, list, sourceName) {
    const src = data.sources.find((s) => s.name === sourceName);
    let body;
    if (list.length) body = `<div class="offers">${list.map(offer).join('')}</div>`;
    else if (src && src.status !== 'ok') body = `<p class="soft">Em breve as ofertas do ${esc(sourceName)} aparecem aqui.</p>`;
    else body = '<p class="soft">Nenhuma oferta confiável agora.</p>';
    return `<h3>${title}</h3>${body}`;
  }

  function renderAlbum(a) {
    document.title = `${a.title} · Garimpo`;
    const br = a.listings.filter((l) => l.o === 'br');
    const int = a.listings.filter((l) => l.o === 'int');
    const best = br[0] || int[0];
    const bestLine = best
      ? `<div class="bestbox"><span>Melhor oferta confiável${best.o === 'br' ? ' no Brasil' : ''}</span><b>${esc(brl(best.totalBRL))}</b><span>${esc(best.src)} · ${esc(gradeText(best.grade))}</span></div>`
      : a.fromBRL ? `<div class="bestbox"><span>Menor preço no Discogs (sem frete)</span><b>${esc(brl(a.fromBRL))}</b></div>` : '';
    $('#main').innerHTML = `
      <button type="button" class="back" data-back>← Voltar aos resultados</button>
      <section class="head">
        <div class="art-wrap"><div class="disc" aria-hidden="true"></div>${art(a.cover, a.title)}</div>
        <div class="info">
          <h2>${esc(a.title)}</h2>
          <p class="who">${esc([a.artist, a.year].filter(Boolean).join(' · '))}</p>
          ${bestLine}
          ${a.key !== 'outros' ? `<button type="button" class="btn" data-wish="${esc(a.key)}" aria-pressed="${inWish(a.key)}">${inWish(a.key) ? '♥ Salvo em Meus discos' : '♡ Salvar em Meus discos'}</button>` : ''}
        </div>
      </section>
      ${section('Comprar no Brasil', br, 'Mercado Livre')}
      ${section('Comprar de fora do Brasil', int, 'eBay')}
      ${a.versions.length ? `<h3>Versões deste disco no Discogs</h3><p class="muted">O Discogs é um site de colecionadores do mundo todo. O preço é o menor de cada versão, ainda sem frete.</p><div class="offers">${a.versions.map(version).join('')}</div>` : ''}`;
  }

  function renderWish() {
    document.title = 'Meus discos · Garimpo';
    $('#main').innerHTML = `<h2 class="title">Meus discos</h2><p class="muted">Os discos que você salvou ficam aqui, neste aparelho. Toque num deles para procurar de novo.</p>
      ${wish.length ? `<div class="grid">${wish.map((w) => albumCard({ ...w, fromBRL: null })).join('')}</div>` : '<p class="empty">Nada salvo ainda. Toque no coração de um disco para guardar aqui.</p>'}`;
  }

  // ---------- Sugestões enquanto digita ----------
  const input = $('#q'), sug = $('#sug');
  let sugItems = [], sugIdx = -1, sugTimer, sugCtl;
  function closeSug() { sug.hidden = true; input.setAttribute('aria-expanded', 'false'); sugIdx = -1; }
  function drawSug() {
    sug.innerHTML = sugItems.map((s, i) => `<li role="option" id="sug-${i}" aria-selected="${i === sugIdx}" data-i="${i}"><span class="thumb">${art(s.cover, s.title)}</span><span><b>${esc(s.title)}</b><span>${esc([s.artist, s.year].filter(Boolean).join(' · '))}</span></span></li>`).join('');
    sug.hidden = !sugItems.length;
    input.setAttribute('aria-expanded', String(!sug.hidden));
    input.setAttribute('aria-activedescendant', sugIdx >= 0 ? `sug-${sugIdx}` : '');
  }
  input.addEventListener('input', () => {
    clearTimeout(sugTimer);
    const v = input.value.trim();
    if (v.length < 3) { sugItems = []; closeSug(); return; }
    sugTimer = setTimeout(async () => {
      sugCtl?.abort();
      sugCtl = new AbortController();
      try {
        sugItems = await fetch(`/api/suggest?${new URLSearchParams({ q: v })}`, { signal: sugCtl.signal }).then((r) => r.json());
        sugIdx = -1;
        if (input.value.trim() === v) drawSug();
      } catch {}
    }, 300);
  });
  input.addEventListener('keydown', (e) => {
    if (sug.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      sugIdx = (sugIdx + (e.key === 'ArrowDown' ? 1 : -1) + sugItems.length) % sugItems.length;
      drawSug();
    } else if (e.key === 'Enter' && sugIdx >= 0) {
      e.preventDefault();
      pick(sugItems[sugIdx]);
    } else if (e.key === 'Escape') closeSug();
  });
  sug.addEventListener('mousedown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); pick(sugItems[li.dataset.i]); } });
  input.addEventListener('blur', () => setTimeout(closeSug, 150));
  function pick(s) { closeSug(); search(`${s.artist} ${s.title}`.trim()); }

  // ---------- Aviso antes de sair para a loja ----------
  const dlg = $('#leave');
  let pending = null;
  function leave(url, name) {
    if (url === '#') return;
    if (load('garimpo:semAviso', false) || !dlg.showModal) { location.assign(url); return; }
    pending = url;
    $('#leave-store').textContent = `do ${name}`;
    $('#leave-store2').textContent = `do ${name}`;
    $('#leave-go').textContent = `Continuar para o ${name}`;
    dlg.showModal();
  }
  dlg.addEventListener('close', () => {
    if (dlg.returnValue === 'go' && pending) {
      if ($('#leave-skip').checked) store('garimpo:semAviso', true);
      location.assign(pending);
    }
    pending = null;
  });

  // ---------- Ações ----------
  function search(q) { input.value = q; closeSug(); go({ q, fmt: fmt !== 'all' ? fmt : '' }); }
  function setFmtButtons() {
    document.querySelectorAll('#fmts .chip').forEach((b) => { const on = b.dataset.fmt === fmt; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }

  $('#form').addEventListener('submit', (e) => { e.preventDefault(); if (input.value.trim()) search(input.value.trim()); });
  $('#fmts').addEventListener('click', (e) => {
    const b = e.target.closest('[data-fmt]');
    if (!b) return;
    fmt = b.dataset.fmt;
    setFmtButtons();
    const q = params().get('q');
    if (q) go({ q, fmt: fmt !== 'all' ? fmt : '' });
  });
  $('#examples').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) search(b.textContent); });

  document.addEventListener('click', (e) => {
    const t = e.target;
    const nav = t.closest('[data-nav]');
    if (nav) { const v = nav.dataset.nav; return go(v === 'home' ? {} : { ver: v === 'wish' ? 'meus' : 'ajuda' }); }
    const w = t.closest('[data-wish]');
    if (w) {
      const k = w.dataset.wish;
      if (inWish(k)) wish = wish.filter((x) => x.key !== k);
      else {
        const a = cacheAlbums.get(k);
        if (a) wish.unshift({ key: a.key, title: a.title, artist: a.artist, year: a.year, cover: a.cover, q: `${a.artist} ${a.title}`.trim() });
      }
      saveWish();
      return route();
    }
    const open = t.closest('[data-album]');
    if (open) {
      const k = open.dataset.album;
      if (params().get('ver') === 'meus') { const s = wish.find((x) => x.key === k); return go({ q: s.q, disco: k }); }
      return go({ q: params().get('q'), fmt: fmt !== 'all' ? fmt : '', disco: k });
    }
    if (t.closest('[data-back]')) { return navigated ? history.back() : go({ q: params().get('q') }); }
    const dq = t.closest('[data-q]');
    if (dq) return search(dq.dataset.q);
    const out = t.closest('a[data-store]');
    if (out) { e.preventDefault(); leave(out.getAttribute('href'), out.dataset.store); }
  });
  window.addEventListener('popstate', route);

  saveWish();
  route();
}
