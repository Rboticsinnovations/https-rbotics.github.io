import { Product } from '../models/Product';
import { SEED_PRODUCTS } from '../data/seedProducts';

/** First run only: fill an empty products collection with the starter catalogue. */
export const seedProducts = async () => {
    if (await Product.exists({})) return;
    await Product.insertMany(SEED_PRODUCTS, { ordered: false });
    console.log(`Added ${SEED_PRODUCTS.length} starter products to the empty catalogue`);
};
