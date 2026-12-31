'use server';
import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { connectToDatabase } from '@/DATABASE/mongoose';
import { Watchlist } from '@/DATABASE/models/watchlist.model';

type WatchlistResult = { success: boolean; error?: string };

const getUserId = async (): Promise<string | null> => {
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.user?.id ?? null;
};

const clean = (symbol: string) => symbol.trim().toUpperCase();

export const isInWatchlist = async (symbol: string): Promise<boolean> => {
    try {
        const userId = await getUserId();
        if (!userId) return false;
        await connectToDatabase();
        return Boolean(await Watchlist.exists({ userId, symbol: clean(symbol) }));
    } catch (e) {
        console.error('isInWatchlist error:', e);
        return false;
    }
};

export const addToWatchlist = async (symbol: string, company: string): Promise<WatchlistResult> => {
    try {
        const userId = await getUserId();
        if (!userId) return { success: false, error: 'Please sign in first.' };
        const sym = clean(symbol);
        if (!sym || sym.length > 20) return { success: false, error: 'Invalid symbol.' };

        await connectToDatabase();
        await Watchlist.updateOne(
            { userId, symbol: sym },
            { $setOnInsert: { company: company.trim() || sym, addedAt: new Date() } },
            { upsert: true }
        );
        return { success: true };
    } catch (e) {
        console.error('addToWatchlist error:', e);
        return { success: false, error: 'Could not add to watchlist.' };
    }
};

export const removeFromWatchlist = async (symbol: string): Promise<WatchlistResult> => {
    try {
        const userId = await getUserId();
        if (!userId) return { success: false, error: 'Please sign in first.' };

        await connectToDatabase();
        await Watchlist.deleteOne({ userId, symbol: clean(symbol) });
        return { success: true };
    } catch (e) {
        console.error('removeFromWatchlist error:', e);
        return { success: false, error: 'Could not remove from watchlist.' };
    }
};