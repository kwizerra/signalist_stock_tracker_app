'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

type WatchlistButtonProps = {
    symbol: string;
    company: string;
    isInWatchlist?: boolean;
};

const WatchlistButton = ({ symbol, isInWatchlist = false }: WatchlistButtonProps) => {
    const [added, setAdded] = useState(isInWatchlist);

    return (
        <Button
            onClick={() => setAdded((prev) => !prev)}
            aria-label={`${added ? 'Remove' : 'Add'} ${symbol} ${added ? 'from' : 'to'} watchlist`}
            className={`watchlist-btn ${added ? 'watchlist-remove' : ''}`}
        >
            {added ? 'Remove from Watchlist' : 'Add to Watchlist'}
        </Button>
    );
};

export default WatchlistButton;