import 'server-only';
import type { ObjectId } from 'mongodb';
import { connectToDatabase } from '@/DATABASE/mongoose';
import { Watchlist } from '@/DATABASE/models/watchlist.model';

type AuthUserDoc = { _id: ObjectId; id?: string; email: string };

export const getWatchlistSymbolsByEmail = async (email: string): Promise<string[]> => {
    try {
        const mongoose = await connectToDatabase();
        const db = mongoose.connection.db;
        if (!db) throw new Error('MongoDB connection not found');

        const user = await db.collection<AuthUserDoc>('user').findOne({ email });
        if (!user) return [];

        const userId = user.id || String(user._id);
        const items = await Watchlist.find({ userId }, { symbol: 1 }).lean();
        return items.map((item) => String(item.symbol));
    } catch (e) {
        console.error('getWatchlistSymbolsByEmail error:', e);
        return [];
    }
};