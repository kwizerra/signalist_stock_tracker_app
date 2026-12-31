'use server';

import { cache } from 'react';
import { getDateRange, validateArticle, formatArticle } from '@/lib/utils';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';
const NEXT_PUBLIC_FINNHUB_API_KEY = process.env.NEXT_PUBLIC_FINNHUB_API_KEY ?? '';

const POPULAR_STOCK_SYMBOLS: string[] = [
    'AAPL',
    'MSFT',
    'GOOGL',
    'AMZN',
    'NVDA',
    'META',
    'TSLA',
    'BRK.B',
    'JPM',
    'V',
];

interface FinnhubProfile2 {
    name?: string;
    exchange?: string;
}

export interface FinnhubSearchResult {
    symbol: string;
    description: string;
    displaySymbol: string;
    type: string;
    exchange?: string;
}

export interface FinnhubSearchResponse {
    count: number;
    result: FinnhubSearchResult[];
}

export interface StockWithWatchlistStatus {
    symbol: string;
    name: string;
    exchange: string;
    type: string;
    isInWatchlist: boolean;
}

async function fetchJSON<T>(url: string, revalidateSeconds?: number): Promise<T> {
    const options: RequestInit & { next?: { revalidate?: number } } = revalidateSeconds
        ? { cache: 'force-cache', next: { revalidate: revalidateSeconds } }
        : { cache: 'no-store' };

    const res = await fetch(url, options);
    if (!res.ok) throw new Error(`Fetch failed ${res.status}: ${res.statusText}`);
    return (await res.json()) as T;
}

export const searchStocks = cache(async (query?: string): Promise<StockWithWatchlistStatus[]> => {
    try {
        if (!NEXT_PUBLIC_FINNHUB_API_KEY) {
            throw new Error('Finnhub API key is missing');
        }

        const trimmed = typeof query === 'string' ? query.trim() : '';
        let results: FinnhubSearchResult[] = [];

        if (!trimmed) {
            const topSymbols = POPULAR_STOCK_SYMBOLS.slice(0, 10);
            const profiles = await Promise.all(
                topSymbols.map(async (sym): Promise<FinnhubSearchResult | null> => {
                    try {
                        const url = `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(sym)}&token=${encodeURIComponent(NEXT_PUBLIC_FINNHUB_API_KEY)}`;
                        const profile = await fetchJSON<FinnhubProfile2>(url, 3600);
                        const name = profile?.name?.trim() || sym;
                        const exchange = profile?.exchange?.trim() || 'US';

                        return {
                            symbol: sym,
                            description: name,
                            displaySymbol: sym,
                            type: 'Common Stock',
                            exchange,
                        };
                    } catch (e) {
                        console.error('Profile fetch failed for', sym, e);
                        return null;
                    }
                })
            );

            results = profiles.filter((item): item is FinnhubSearchResult => item !== null);
        } else {
            const url = `${FINNHUB_BASE_URL}/search?q=${encodeURIComponent(trimmed)}&token=${encodeURIComponent(NEXT_PUBLIC_FINNHUB_API_KEY)}`;
            const response = await fetchJSON<FinnhubSearchResponse>(url, 1800);
            results = Array.isArray(response?.result) ? response.result : [];
        }

        return results.map((item) => ({
            symbol: item.symbol.toUpperCase(),
            name: item.description,
            exchange: item.exchange || 'US',
            type: item.type || 'Common Stock',
            isInWatchlist: false,
        }));
    } catch (e) {
        console.error('searchStocks error:', e);
        throw new Error('Failed to search stocks');
    }
});

export const getNews = async (symbols?: string[]): Promise<MarketNewsArticle[]> => {
    try {
        if (!NEXT_PUBLIC_FINNHUB_API_KEY) throw new Error('Finnhub API key is missing');
        const range = getDateRange(5);
        const token = NEXT_PUBLIC_FINNHUB_API_KEY;
        const cleaned = (symbols ?? []).map((s) => s.trim().toUpperCase()).filter(Boolean);

        if (cleaned.length > 0) {
            const perSymbol = new Map<string, RawNewsArticle[]>();

            await Promise.all(
                cleaned.map(async (sym) => {
                    try {
                        const url = `${FINNHUB_BASE_URL}/company-news?symbol=${encodeURIComponent(sym)}&from=${range.from}&to=${range.to}&token=${token}`;
                        const articles = await fetchJSON<RawNewsArticle[]>(url, 300);
                        perSymbol.set(sym, articles.filter(validateArticle));
                    } catch (e) {
                        console.error('Company news failed for', sym, e);
                        perSymbol.set(sym, []);
                    }
                })
            );

            const collected: MarketNewsArticle[] = [];
            for (let round = 0; round < 6; round++) {
                const sym = cleaned[round % cleaned.length];
                const article = perSymbol.get(sym)?.shift();
                if (article) collected.push(formatArticle(article, true, sym, round));
            }

            if (collected.length > 0) {
                collected.sort((a, b) => (b.datetime || 0) - (a.datetime || 0));
                return collected.slice(0, 6);
            }
        }

        const general = await fetchJSON<RawNewsArticle[]>(
            `${FINNHUB_BASE_URL}/news?category=general&token=${token}`,
            300
        );

        const seen = new Set<string>();
        const unique: RawNewsArticle[] = [];
        for (const article of general) {
            if (!validateArticle(article)) continue;
            const key = `${article.id}-${article.url}-${article.headline}`;
            if (seen.has(key)) continue;
            seen.add(key);
            unique.push(article);
            if (unique.length >= 6) break;
        }

        return unique.map((article, index) => formatArticle(article, false, undefined, index));
    } catch (e) {
        console.error('getNews error:', e);
        throw new Error('Failed to fetch news');
    }
};

const SUFFIX_TO_TV: Record<string, string> = {
    L: 'LSE', DE: 'XETR', F: 'FWB', BE: 'BER', DU: 'DUS', HM: 'HAM', HA: 'HAN', MU: 'MUN',
    PA: 'EURONEXT', AS: 'EURONEXT', BR: 'EURONEXT', LS: 'EURONEXT', IR: 'EURONEXT',
    MC: 'BME', MI: 'MIL', SW: 'SIX', VI: 'VIE', WA: 'GPW', PR: 'PSECZ', AT: 'ATHEX', BD: 'BET',
    CO: 'OMXCOP', HE: 'OMXHEX', ST: 'OMXSTO', IC: 'OMXICE', RG: 'OMXRIGA', TL: 'OMXTSE',
    VS: 'OMXVSE', OL: 'OSL', IS: 'BIST',
    TO: 'TSX', V: 'TSXV', CN: 'CSE', NE: 'NEO', MX: 'BMV', SA: 'BMFBOVESPA', BA: 'BCBA', SN: 'BCS',
    SS: 'SSE', SZ: 'SZSE', HK: 'HKEX', T: 'TSE', KS: 'KRX', KQ: 'KRX', TW: 'TWSE', TWO: 'TPEX',
    SI: 'SGX', AX: 'ASX', NZ: 'NZX', NS: 'NSE', BO: 'BSE', JK: 'IDX', KL: 'MYX', BK: 'SET',
    VN: 'HOSE', PM: 'PSE', TA: 'TASE', SR: 'TADAWUL', QA: 'QSE', JO: 'JSE', CA: 'EGX',
};

type FinnhubProfile = { exchange?: string };

export const getTradingViewSymbol = async (symbol: string): Promise<string> => {
    const sym = symbol.trim().toUpperCase();
    try {
        const dot = sym.lastIndexOf('.');
        if (dot > 0) {
            const prefix = SUFFIX_TO_TV[sym.slice(dot + 1)];
            if (prefix) {
                let base = sym.slice(0, dot);
                if (prefix === 'HKEX' && !Number.isNaN(Number(base))) base = String(Number(base));
                return `${prefix}:${base}`;
            }
        }

        if (!NEXT_PUBLIC_FINNHUB_API_KEY) return sym;
        const profile = await fetchJSON<FinnhubProfile>(
            `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(sym)}&token=${NEXT_PUBLIC_FINNHUB_API_KEY}`,
            86400
        );
        const ex = (profile.exchange ?? '').toUpperCase();
        if (ex.includes('NASDAQ')) return `NASDAQ:${sym}`;
        if (ex.includes('ARCA') || ex.includes('MKT') || ex.includes('AMEX')) return `AMEX:${sym}`;
        if (ex.includes('NEW YORK') || ex.includes('NYSE')) return `NYSE:${sym}`;
        if (ex.includes('OTC')) return `OTC:${sym}`;
        return sym;
    } catch (e) {
        console.error('getTradingViewSymbol error:', e);
        return sym;
    }
};