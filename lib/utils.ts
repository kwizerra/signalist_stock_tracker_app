export { cn } from "cn"
export const getDateRange = (days: number) => {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - days);
    const fmt = (d: Date) => d.toISOString().split('T')[0];
    return { from: fmt(from), to: fmt(to) };
};

export const validateArticle = (article: RawNewsArticle): boolean =>
    Boolean(article.headline && article.summary && article.url && article.datetime);

export const formatArticle = (
    article: RawNewsArticle,
    isCompanyNews: boolean,
    symbol?: string,
    index = 0
): MarketNewsArticle => ({
    id: article.id ?? index,
    headline: (article.headline ?? '').trim(),
    summary: (article.summary ?? '').trim().slice(0, 200),
    source: article.source || (isCompanyNews ? 'Company news' : 'Market news'),
    url: article.url ?? '',
    datetime: article.datetime ?? 0,
    image: article.image,
    category: isCompanyNews ? 'company' : article.category || 'general',
    related: isCompanyNews ? symbol : article.related,
});

export const formatDateToday = () =>
    new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });