import { Order } from '../models/Order';

const TOP = 8;
const CACHE_MS = 60_000;
let cache: { at: number; best: Set<string>; recent: Set<string> } | null = null;

const topSkus = async (since?: Date) => {
    const rows = await Order.aggregate([
        // Only orders the shop accepted count as sales
        { $match: { status: { $nin: ['pending', 'rejected', 'cancelled'] }, ...(since && { createdAt: { $gte: since } }) } },
        { $unwind: '$items' },
        { $group: { _id: '$items.sku', units: { $sum: '$items.quantity' } } },
        { $sort: { units: -1, _id: 1 } },
        { $limit: TOP },
    ]);
    return new Set<string>(rows.map((r) => r._id));
};

/** SKUs that sell the most: of all time (`best`) and in the last 30 days (`recent`). */
export const bestSellers = async () => {
    if (!cache || Date.now() - cache.at > CACHE_MS) {
        const [best, recent] = await Promise.all([topSkus(), topSkus(new Date(Date.now() - 30 * 86_400_000))]);
        cache = { at: Date.now(), best, recent };
    }
    return cache;
};
