'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    CommandDialog,
    CommandEmpty,
    CommandInput,
    CommandList,
} from '@/components/ui/command';
import {Loader2, Star, TrendingUp, X} from 'lucide-react';
import Link from 'next/link';
import {searchStocks} from "@/lib/actions/finnhub.actions";
import {useDebounce} from "@/hooks/useDebounce";

export interface StockOption {
    symbol: string;
    name: string;
    exchange?: string;
    type?: string;
}

interface SearchCommandProps {
    renderAs?: 'button' | 'text';
    label?: string;
    initialStocks?: StockOption[];
    onSelectStock?: (stock: StockOption) => void;
}

const DEFAULT_STOCKS: StockOption[] = [
    { symbol: 'AAPL', name: 'Apple', exchange: 'NASDAQ', type: 'Stock' },
    { symbol: 'GOOGL', name: 'Alphabet (Google)', exchange: 'NASDAQ', type: 'Stock' },
    { symbol: 'NVDA', name: 'NVIDIA', exchange: 'NASDAQ', type: 'Stock' },
];

const SearchCommand = ({
                           renderAs = 'button',
                           label = 'Add stock',
                           initialStocks = [],
                           onSelectStock,
                       }: SearchCommandProps) => {
    const [open, setOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(false);

    const baseStocks = initialStocks.length > 0 ? initialStocks : DEFAULT_STOCKS;
    const [stocks, setStocks] = useState<StockOption[]>(baseStocks);

    const isSearchMode = !!searchTerm.trim();
    const filteredStocks = isSearchMode
        ? stocks.filter((s) =>
            `${s.name} ${s.symbol}`.toLowerCase().includes(searchTerm.trim().toLowerCase())
        )
        : stocks;
    const displayStocks = isSearchMode ? filteredStocks : filteredStocks.slice(0, 10);

    const handleSearch = async () => {
        if(!isSearchMode) return setStocks(initialStocks);
        setLoading(true)
        try {
            const results = await searchStocks(searchTerm.trim());
            setStocks(results);
        }catch{
            setStocks([]);
        }finally{
            setLoading(false);
        }
    }

    const debouncedSearch = useDebounce(handleSearch, 300);
    useEffect(()=>{
        debouncedSearch();
    },[searchTerm]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                setOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const handleSelectStock = (stock: StockOption) => {
        onSelectStock?.(stock);
        setOpen(false);
        setSearchTerm('');
        setStocks(initialStocks);
    };

    return (
        <>
            {renderAs === 'text' ? (
                <span
                    role="button"
                    tabIndex={0}
                    onClick={() => setOpen(true)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setOpen(true);
                        }
                    }}
                    className="search-text"
                >
                    {label}
                </span>
            ) : (
                <Button onClick={() => setOpen(true)} className="search-btn">
                    {label}
                </Button>
            )}

            <CommandDialog
                open={open}
                onOpenChange={setOpen}
                className="search-dialog !bg-gray-800 !border-gray-600 !text-gray-400 [&_[data-slot=command]]:!bg-gray-800"
            >
                <div className="search-field flex items-center [&_[data-slot=command-input-wrapper]]:flex-1 [&_[data-slot=command-input-wrapper]]:p-0 [&_[data-slot=input-group]]:!h-auto [&_[data-slot=input-group]]:!rounded-none [&_[data-slot=input-group]]:!border-0 [&_[data-slot=input-group]]:!bg-transparent [&_[data-slot=input-group]]:!shadow-none">
                    <CommandInput
                        value={searchTerm}
                        placeholder="Search stocks..."
                        onValueChange={setSearchTerm}
                        className="search-input w-full"
                    />
                    {loading && <Loader2 className="search-loader" />}
                    <button
                        type="button"
                        onClick={() => {
                            if (searchTerm) {
                                setSearchTerm('');
                            } else {
                                setOpen(false);
                            }
                        }}
                        aria-label={searchTerm ? 'Clear search' : 'Close search'}
                        className="search-clear"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <CommandList className="search-list">
                    {loading ? (
                        <CommandEmpty className="search-list-empty">Loading stocks ...</CommandEmpty>
                    ) : displayStocks.length === 0 ? (
                        <div className="search-list-indicator">
                            {isSearchMode ? 'No results found.' : 'No stocks found.'} ({displayStocks.length})
                        </div>
                    ) : (
                        <ul>
                            <div className="search-count">
                                {isSearchMode ? 'Search results' : 'Popular stocks'} ({displayStocks.length})
                            </div>
                            {displayStocks.map((stock) => (
                                <li key={stock.symbol} className="search-item">
                                    <Link
                                        href={`/stocks/${stock.symbol}`}
                                        onClick={() => handleSelectStock(stock)}
                                        className="search-item-link"
                                    >
                                        <TrendingUp className="h-4 w-4 text-gray-500" />
                                        <div className="flex-1">
                                            <div className="search-item-name">{stock.name}</div>
                                            <div className="text-sm text-gray-500">
                                                {stock.symbol} | {stock.exchange ?? '—'} | {stock.type ?? 'Stock'}
                                            </div>
                                        </div>
                                        <Star />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </CommandList>
            </CommandDialog>
        </>
    );
};

export default SearchCommand;
