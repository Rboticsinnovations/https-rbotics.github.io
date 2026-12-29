import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
    {
        sku: { type: String, required: true, unique: true, trim: true },
        name: { type: String, required: true, trim: true },
        category: { type: String, required: true },
        subSubCategory: { type: String, default: '' },
        price: { type: Number, required: true, min: 0 }, // rupees, GST included
        originalPrice: { type: Number, min: 0 },
        stock: { type: Number, required: true, min: 0, default: 0 },
        // Calculated from real customer reviews (see reviewController) - never set by hand.
        rating: { type: Number, default: 0 },
        reviewsCount: { type: Number, default: 0 },
        voltage: String,
        capacity: String,
        dischargeRate: String,
        connector: String,
        brand: { type: String, default: '' },
        hasBms: Boolean,
        weight: String,
        description: { type: String, default: '' },
        features: { type: [String], default: [] },
        packageIncludes: { type: [String], default: [] },
        warranty: String,
        datasheetUrl: String,
        images: { type: [String], default: [] },
        isVisible: { type: Boolean, default: true },
    },
    { timestamps: true }
);

export const Product = mongoose.model('Product', productSchema);

/** Shape sent to the frontend (matches ProductItem in src/data/productsData.ts). */
export const toPublicProduct = (p: any) => ({
    id: String(p._id),
    sku: p.sku,
    name: p.name,
    category: p.category,
    subSubCategory: p.subSubCategory,
    price: p.price,
    originalPrice: p.originalPrice,
    stock: p.stock,
    rating: p.rating,
    reviewsCount: p.reviewsCount,
    voltage: p.voltage,
    capacity: p.capacity,
    dischargeRate: p.dischargeRate,
    connector: p.connector,
    brand: p.brand,
    hasBms: p.hasBms,
    weight: p.weight,
    description: p.description,
    features: p.features,
    packageIncludes: p.packageIncludes,
    warranty: p.warranty,
    datasheetUrl: p.datasheetUrl,
    images: p.images,
    isVisible: p.isVisible,
});
