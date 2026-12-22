// Cotações para converter preços estrangeiros em reais (AwesomeAPI, gratuita, sem chave).
// Se a consulta falhar, usa valores aproximados para a busca não parar.

const FALLBACK = { BRL: 1, USD: 5.5, EUR: 6.0, GBP: 7.0, JPY: 0.037, CAD: 4.0, AUD: 3.6 };
let cache = { at: 0, rates: null };

export async function getRates() {
  if (cache.rates && Date.now() - cache.at < 3600e3) return cache.rates;
  try {
    const pairs = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD'].map((c) => `${c}-BRL`).join(',');
    const r = await fetch(`https://economia.awesomeapi.com.br/json/last/${pairs}`, { signal: AbortSignal.timeout(4000) });
    const j = await r.json();
    const rates = { BRL: 1 };
    for (const c of Object.keys(FALLBACK)) {
      if (c === 'BRL') continue;
      const bid = Number(j[`${c}BRL`]?.bid);
      rates[c] = bid > 0 ? bid : FALLBACK[c];
    }
    rates.live = true;
    cache = { at: Date.now(), rates };
    return rates;
  } catch {
    return { ...FALLBACK, live: false };
  }
}

export function toBRL(value, currency, rates) {
  const r = rates[currency] ?? FALLBACK[currency];
  return Number.isFinite(value) && r ? value * r : null;
}
