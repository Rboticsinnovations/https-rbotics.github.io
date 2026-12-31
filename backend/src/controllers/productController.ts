import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import mongoose from 'mongoose';
import { Order } from '../models/Order';
import { Product, toPublicProduct } from '../models/Product';
import { ProductPhoto } from '../models/ProductPhoto';
import { bestSellers } from '../utils/bestSellers';
import { HttpError, num, str } from '../utils/input';
import { readPhoto } from '../utils/photo';

const list = (value: unknown, maxItems: number, maxLength = 500): string[] =>
    (Array.isArray(value) ? value : []).slice(0, maxItems).map((v) => str(v, maxLength)).filter(Boolean);

const isHttpUrl = (url: string) => /^https?:\/\//i.test(url);

/** Uploaded photos are saved on the product as this path; other photos are normal web links. */
const PHOTO_PATH = /^\/products\/photos\/([0-9a-f]{24})$/;

/** Delete uploaded photos that no product or past order shows any more. */
const removeUnusedPhotos = async (images: string[]) => {
    for (const image of images) {
        const id = PHOTO_PATH.exec(image)?.[1];
        if (id && !(await Product.exists({ images: image })) && !(await Order.exists({ 'items.image': image }))) await ProductPhoto.deleteOne({ _id: id });
    }
};

const withSales = async (products: any[]) => {
    const { best, recent } = await bestSellers();
    return products.map((p) => ({ ...toPublicProduct(p), bestSeller: best.has(p.sku), topSeller: recent.has(p.sku) }));
};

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
    if (!images.every((i) => isHttpUrl(i) || PHOTO_PATH.test(i))) throw new HttpError(400, 'Image links must start with http:// or https://');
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
    res.json({ products: await withSales(products) });
};

/** GET /api/products/all - including hidden ones (sales, admin). */
export const listAllProducts = async (_req: Request, res: Response) => {
    const products = await Product.find().sort({ createdAt: -1, _id: 1 }).lean();
    res.json({ products: await withSales(products) });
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
    const before = await Product.findOneAndUpdate({ sku: str(req.params.sku) }, { $set: update }, { returnDocument: 'before' });
    if (!before) throw new HttpError(404, 'Product not found');
    await removeUnusedPhotos(before.images);
    res.json({ product: toPublicProduct(await Product.findById(before._id)) });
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

/** PUT /api/products/:sku/offer  { oldPrice, newPrice } (admin) - the shop shows the old price crossed out and the % off. */
export const setOffer = async (req: Request, res: Response) => {
    const oldPrice = num(req.body.oldPrice);
    const newPrice = num(req.body.newPrice);
    if (!Number.isFinite(newPrice) || newPrice <= 0 || !Number.isFinite(oldPrice)) throw new HttpError(400, 'Enter a valid old and new price');
    if (newPrice >= oldPrice) throw new HttpError(400, 'The offer price must be lower than the old price');
    const product = await Product.findOneAndUpdate({ sku: str(req.params.sku) }, { $set: { price: newPrice, originalPrice: oldPrice } }, { returnDocument: 'after' });
    if (!product) throw new HttpError(404, 'Product not found');
    res.json({ product: toPublicProduct(product) });
};

/** DELETE /api/products/:sku/offer (admin) - back to the old price. */
export const removeOffer = async (req: Request, res: Response) => {
    const product = await Product.findOne({ sku: str(req.params.sku) });
    if (!product) throw new HttpError(404, 'Product not found');
    if (!product.originalPrice) throw new HttpError(409, 'This product has no offer');
    product.price = product.originalPrice;
    product.originalPrice = null;
    await product.save({ validateModifiedOnly: true });
    res.json({ product: toPublicProduct(product) });
};

/** POST /api/products/photos  { photo: data URL } (admin) - returns the path to save on a product. */
export const uploadPhoto = async (req: Request, res: Response) => {
    const photo = await ProductPhoto.create(readPhoto(req.body.photo));
    res.status(201).json({ url: `/products/photos/${photo._id}` });
};

/** GET /api/products/photos/:id */
export const getProductPhoto = async (req: Request, res: Response) => {
    const id = str(req.params.id);
    const photo = mongoose.isValidObjectId(id) ? await ProductPhoto.findById(id) : null;
    if (!photo) throw new HttpError(404, 'Photo not found');
    res.set({ 'Content-Type': photo.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable' });
    res.send(photo.data);
};

export const deleteProduct = async (req: Request, res: Response) => {
    const product = await Product.findOneAndDelete({ sku: str(req.params.sku) });
    if (!product) throw new HttpError(404, 'Product not found');
    await removeUnusedPhotos(product.images);
    res.json({ success: true });
};
