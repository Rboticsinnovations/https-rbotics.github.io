import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { Product, toPublicProduct } from '../models/Product';
import { HttpError, num, str } from '../utils/input';

const list = (value: unknown, maxItems: number, maxLength = 500): string[] =>
    (Array.isArray(value) ? value : []).slice(0, maxItems).map((v) => str(v, maxLength)).filter(Boolean);

const isHttpUrl = (url: string) => /^https?:\/\//i.test(url);

/** Validated product fields from an admin's request (stock is handled separately). */
const readProduct = (body: any) => {
    const name = str(body.name, 300);
    const category = str(body.category, 100);
    const price = num(body.price);
    const originalPrice = num(body.originalPrice);
    const datasheetUrl = str(body.datasheetUrl, 1000);
    if (!name || !category) throw new HttpError(400, 'Product name and category are required');
    if (!Number.isFinite(price) || price <= 0) throw new HttpError(400, 'Enter a valid price');
    if (datasheetUrl && !isHttpUrl(datasheetUrl)) throw new HttpError(400, 'The datasheet link must start with http:// or https://');
    const images = list(body.images, 8, 1000);
    if (!images.every(isHttpUrl)) throw new HttpError(400, 'Image links must start with http:// or https://');
    return {
        name,
        category,
        subSubCategory: str(body.subSubCategory, 150) || category,
        price,
        originalPrice: Number.isFinite(originalPrice) && originalPrice > price ? originalPrice : null,
        voltage: str(body.voltage),
        capacity: str(body.capacity),
        dischargeRate: str(body.dischargeRate),
        connector: str(body.connector),
        brand: str(body.brand),
        weight: str(body.weight),
        description: str(body.description, 5000),
        features: list(body.features, 30),
        packageIncludes: list(body.packageIncludes, 30),
        warranty: str(body.warranty),
        datasheetUrl,
        images,
        isVisible: body.isVisible !== false,
    };
};

const readStock = (value: unknown) => {
    const stock = num(value);
    if (!Number.isInteger(stock) || stock < 0) throw new HttpError(400, 'Stock must be a whole number, 0 or more');
    return stock;
};

/** GET /api/products - the public shop. */
export const listProducts = async (_req: Request, res: Response) => {
    const products = await Product.find({ isVisible: { $ne: false } }).sort({ createdAt: -1, _id: 1 }).lean();
    res.json({ products: products.map(toPublicProduct) });
};

/** GET /api/products/all - including hidden ones (sales, admin). */
export const listAllProducts = async (_req: Request, res: Response) => {
    const products = await Product.find().sort({ createdAt: -1, _id: 1 }).lean();
    res.json({ products: products.map(toPublicProduct) });
};

/** POST /api/products - a new product stays hidden from the shop until an admin shows it. */
export const createProduct = async (req: Request, res: Response) => {
    const sku = str(req.body.sku, 60);
    if (!/^[\w.-]+$/.test(sku)) throw new HttpError(400, 'SKU can contain letters, numbers, dots, dashes and underscores only');
    if (await Product.exists({ sku })) throw new HttpError(409, `SKU ${sku} is already used by another product`);
    const product = await Product.create({ ...readProduct(req.body), isVisible: req.body.isVisible === true, sku, stock: readStock(req.body.stock) });
    res.status(201).json({ product: toPublicProduct(product) });
};

/** PUT /api/products/:sku - stock changes only if it is sent, so an edit can't undo sales made meanwhile. */
export const updateProduct = async (req: Request, res: Response) => {
    const update: Record<string, unknown> = readProduct(req.body);
    if (req.body.stock !== undefined) update.stock = readStock(req.body.stock);
    const product = await Product.findOneAndUpdate({ sku: str(req.params.sku) }, { $set: update }, { returnDocument: 'after' });
    if (!product) throw new HttpError(404, 'Product not found');
    res.json({ product: toPublicProduct(product) });
};

/** PATCH /api/products/:sku  { stock?, isVisible? } - quick changes from the product table. Sales users can change stock only. */
export const patchProduct = async (req: AuthRequest, res: Response) => {
    if (req.user.role !== 'admin' && Object.keys(req.body).some((key) => key !== 'stock')) throw new HttpError(403, 'Sales users can change stock only');
    const update: Record<string, unknown> = {};
    if (req.body.stock !== undefined) update.stock = readStock(req.body.stock);
    if (typeof req.body.isVisible === 'boolean') update.isVisible = req.body.isVisible;
    const product = await Product.findOneAndUpdate({ sku: str(req.params.sku) }, { $set: update }, { returnDocument: 'after' });
    if (!product) throw new HttpError(404, 'Product not found');
    res.json({ product: toPublicProduct(product) });
};

export const deleteProduct = async (req: Request, res: Response) => {
    const { deletedCount } = await Product.deleteOne({ sku: str(req.params.sku) });
    if (!deletedCount) throw new HttpError(404, 'Product not found');
    res.json({ success: true });
};
