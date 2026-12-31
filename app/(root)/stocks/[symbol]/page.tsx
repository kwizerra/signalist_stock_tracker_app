import TradingViewWidget from "@/components/TradingViewWidget";
import WatchlistButton from "@/components/WatchlistButton";
import {
    SYMBOL_INFO_WIDGET_CONFIG,
    CANDLE_CHART_WIDGET_CONFIG,
    BASELINE_WIDGET_CONFIG,
    TECHNICAL_ANALYSIS_WIDGET_CONFIG,
    COMPANY_PROFILE_WIDGET_CONFIG,
    COMPANY_FINANCIALS_WIDGET_CONFIG,
} from "@/lib/constants";
import { getTradingViewSymbol } from "@/lib/actions/finnhub.actions";
import { isInWatchlist } from "@/lib/actions/watchlist.mutations";

const SCRIPT_BASE = "https://s3.tradingview.com/external-embedding/embed-widget-";

export default async function StockDetails({ params }: { params: Promise<{ symbol: string }> }) {
    const { symbol } = await params;
    const upper = decodeURIComponent(symbol).toUpperCase();
    const tv = await getTradingViewSymbol(upper);
    const inWatchlist = await isInWatchlist(upper);
    return (
        <div className="flex min-h-screen p-4 md:p-6 lg:p-8">
            <div className="grid w-full grid-cols-1 gap-8 xl:grid-cols-2">
                <section className="flex flex-col gap-6">
                    <TradingViewWidget
                        className="custom-chart"
                        scriptUrl={`${SCRIPT_BASE}symbol-info.js`}
                        config={SYMBOL_INFO_WIDGET_CONFIG(tv)}
                        height={170}
                    />
                    <TradingViewWidget
                        className="custom-chart"
                        scriptUrl={`${SCRIPT_BASE}advanced-chart.js`}
                        config={CANDLE_CHART_WIDGET_CONFIG(tv)}
                        height={600}
                    />
                    <TradingViewWidget
                        className="custom-chart"
                        scriptUrl={`${SCRIPT_BASE}advanced-chart.js`}
                        config={BASELINE_WIDGET_CONFIG(tv)}
                        height={600}
                    />
                </section>

                <section className="flex flex-col gap-6">
                    <WatchlistButton key={upper} symbol={upper} company={upper} isInWatchlist={inWatchlist} />
                    <a
                        href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tv)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-gray-500 hover:text-yellow-500"
                    >
                        Chart missing? Open {tv} on TradingView ↗
                    </a>
                    <TradingViewWidget
                        className="custom-chart"
                        scriptUrl={`${SCRIPT_BASE}technical-analysis.js`}
                        config={TECHNICAL_ANALYSIS_WIDGET_CONFIG(tv)}
                        height={400}
                    />
                    <TradingViewWidget
                        className="custom-chart"
                        scriptUrl={`${SCRIPT_BASE}symbol-profile.js`}
                        config={COMPANY_PROFILE_WIDGET_CONFIG(tv)}
                        height={440}
                    />
                    <TradingViewWidget
                        className="custom-chart"
                        scriptUrl={`${SCRIPT_BASE}financials.js`}
                        config={COMPANY_FINANCIALS_WIDGET_CONFIG(tv)}
                        height={464}
                    />
                </section>
            </div>
        </div>
    );
}