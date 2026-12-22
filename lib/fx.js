// Cotações para converter preços estrangeiros em reais.
// Tenta a AwesomeAPI e, se ela falhar, o Frankfurter (taxas do Banco Central
// Europeu). Ambas são gratuitas e sem chave. Se as duas falharem, usa valores
// aproximados e marca live: false, para a busca não parar.

const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD'];
const FALLBACK = { BRL: 1, USD: 5.5, EUR: 6.0, GBP: 7.0, JPY: 0.037, CAD: 4.0, AUD: 3.6 };
let cache = { at: 0, rates: null };

async function awesome() {
  const pairs = CURRENCIES.map((c) => `${c}-BRL`).join(',');
  const r = await fetch(`https://economia.awesomeapi.com.br/json/last/${pairs}`, { signal: AbortSignal.timeout(4000) });
  const j = await r.json();
  const usd = Number(j?.USDBRL?.bid);
  if (!(usd > 0)) throw new Error('AwesomeAPI sem cotação');
  const rates = { BRL: 1 };
  for (const c of CURRENCIES) {
    const bid = Number(j[`${c}BRL`]?.bid);
    rates[c] = bid > 0 ? bid : FALLBACK[c];
  }
  return { ...rates, source: 'AwesomeAPI' };
}

async function frankfurter() {
  const r = await fetch(`https://api.frankfurter.app/latest?from=BRL&to=${CURRENCIES.join(',')}`, { signal: AbortSignal.timeout(4000) });
  const j = await r.json();
  if (!(j?.rates?.USD > 0)) throw new Error('Frankfurter sem cotação');
  const rates = { BRL: 1 };
  // A resposta diz quanto 1 real vale em cada moeda; invertemos para reais por moeda.
  for (const c of CURRENCIES) rates[c] = j.rates[c] > 0 ? 1 / j.rates[c] : FALLBACK[c];
  return { ...rates, source: 'Frankfurter' };
}

export async function getRates() {
  if (cache.rates && Date.now() - cache.at < 3600e3) return cache.rates;
  for (const get of [awesome, frankfurter]) {
    try {
      const rates = { ...(await get()), live: true };
      cache = { at: Date.now(), rates };
      return rates;
    } catch {}
  }
  return { ...FALLBACK, live: false, source: 'aproximada' };
}

export function toBRL(value, currency, rates) {
  const r = rates[currency] ?? FALLBACK[currency];
  return Number.isFinite(value) && r ? value * r : null;
}
