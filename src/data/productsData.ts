export interface ProductItem {
    id: string;
    sku: string;
    name: string;
    category: string;
    subSubCategory: string;
    price: number;
    originalPrice?: number | null;
    rating: number;
    reviewsCount: number;
    /** Live stock from the server. Undefined while the shop is still connecting. */
    stock?: number;
    voltage?: string;
    capacity?: string;
    dischargeRate?: string;
    connector?: string;
    brand: string;
    hasBms?: boolean;
    weight?: string;
    description: string;
    features: string[];
    packageIncludes: string[];
    warranty?: string;
    datasheetUrl?: string;
    images?: string[];
    isVisible?: boolean;
    /** Among the most ordered products of all time / of the last 30 days. Worked out from real orders. */
    bestSeller?: boolean;
    topSeller?: boolean;
}

export const ALLOWED_CATEGORIES = [
    'Electronic Components',
    '3D Printers and Parts',
    'Drone Parts',
    'Development Boards',
    'Batteries, Power Supply and Accessories',
    'Sensors',
    'Motors | Drivers | Pumps | Actuators',
    'IoT and Wireless Modules',
    'Prototyping Services'
] as const;

export type AllowedCategory = typeof ALLOWED_CATEGORIES[number];

/** Font Awesome icon for each category. */
export const CATEGORY_ICONS: Record<string, string> = {
    'Electronic Components': 'fa-microchip',
    '3D Printers and Parts': 'fa-cube',
    'Drone Parts': 'fa-fan',
    'Development Boards': 'fa-server',
    'Batteries, Power Supply and Accessories': 'fa-battery-full',
    'Sensors': 'fa-satellite-dish',
    'Motors | Drivers | Pumps | Actuators': 'fa-cogs',
    'IoT and Wireless Modules': 'fa-wifi',
    'Prototyping Services': 'fa-drafting-compass',
};

/** Whole % a price is below the old price, or 0 when there is no offer. */
export const percentOff = (oldPrice: number | null | undefined, price: number): number =>
    oldPrice && price > 0 && oldPrice > price ? Math.max(1, Math.round((1 - price / oldPrice) * 100)) : 0;

export const discountPercent = (p: ProductItem) => percentOff(p.originalPrice, p.price);

/**
 * Search visible products by name, brand, category, sub-category, SKU and description.
 * Every word in the query must match somewhere; results are ranked so name matches come first.
 */
export const searchProducts = (query: string, catalog: ProductItem[]): ProductItem[] => {
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];

    const scored: { product: ProductItem; score: number }[] = [];
    for (const p of catalog) {
        if (p.isVisible === false) continue;
        const name = p.name.toLowerCase();
        const haystack = [p.name, p.brand, p.category, p.subSubCategory, p.sku, p.description]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        if (!words.every(w => haystack.includes(w))) continue;

        let score = 0;
        for (const w of words) {
            if (name.startsWith(w)) score += 3;
            else if (name.includes(w)) score += 2;
            else score += 1;
        }
        scored.push({ product: p, score });
    }
    return scored.sort((a, b) => b.score - a.score).map(s => s.product);
};
