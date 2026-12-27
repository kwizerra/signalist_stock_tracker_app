'use server';
import { getDateRange, validateArticle, formatArticle } from '@/lib/utils';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';
const NEXT_PUBLIC_FINNHUB_API_KEY = process.env.NEXT_PUBLIC_FINNHUB_API_KEY ?? '';

async function fetchJSON<T>(url: string, revalidateSeconds?: number): Promise<T> {
    const options: RequestInit & { next?: { revalidate?: number } } = revalidateSeconds
        ? { cache: 'force-cache', next: { revalidate: revalidateSeconds } }
        : { cache: 'no-store' };

    const res = await fetch(url, options);
    if (!res.ok) throw new Error(`Fetch failed ${res.status}: ${res.statusText}`);
    return (await res.json()) as T;
}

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
                        const url = `${FINNHUB_BASE_URL}/company-news?symbol=${encodeURIComponent(sym)}&from=${range.from}&to=${range.to}&token=${NEXT_PUBLIC_FINNHUB_API_KEY}`;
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
            `${FINNHUB_BASE_URL}/news?category=general&token=${NEXT_PUBLIC_FINNHUB_API_KEY}`,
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