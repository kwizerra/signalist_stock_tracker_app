'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { addToWatchlist, removeFromWatchlist } from '@/lib/actions/watchlist.mutations';

type WatchlistButtonProps = {
    symbol: string;
    company: string;
    isInWatchlist?: boolean;
};

const WatchlistButton = ({ symbol, company, isInWatchlist = false }: WatchlistButtonProps) => {
    const [added, setAdded] = useState(isInWatchlist);
    const [pending, setPending] = useState(false);

    const handleClick = async () => {
        if (pending) return;
        setPending(true);
        try {
            const result = added ? await removeFromWatchlist(symbol) : await addToWatchlist(symbol, company);
            if (result.success) {
                setAdded(!added);
            } else {
                toast.error(result.error ?? 'Something went wrong.');
            }
        } catch {
            toast.error('Something went wrong. Please try again.');
        } finally {
            setPending(false);
        }
    };

    return (
        <Button
            onClick={handleClick}
            disabled={pending}
            aria-label={`${added ? 'Remove' : 'Add'} ${symbol} ${added ? 'from' : 'to'} watchlist`}
            className={`watchlist-btn ${added ? 'watchlist-remove' : ''}`}
        >
            {pending ? 'Saving...' : added ? 'Remove from Watchlist' : 'Add to Watchlist'}
        </Button>
    );
};

export default WatchlistButton;