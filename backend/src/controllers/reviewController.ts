import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/auth';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { Review } from '../models/Review';
import { User } from '../models/User';
import { HttpError, num, str } from '../utils/input';

const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 700 * 1024;

const toPublicReview = (r: any) => ({
    id: String(r._id),
    sku: r.sku,
    userId: String(r.user),
    userName: r.userName,
    rating: r.rating,
    text: r.text,
    photos: Array.from({ length: r.photoCount }, (_, i) => `/reviews/${r._id}/photos/${i}`),
    createdAt: r.createdAt,
});

/** Accept only real JPEG / PNG / WebP data, judged by the file's own bytes. */
const readPhoto = (value: unknown) => {
    const match = typeof value === 'string' ? /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(value) : null;
    if (!match) throw new HttpError(400, 'Photos must be JPG, PNG or WebP images');
    const data = Buffer.from(match[1], 'base64');
    if (data.length > MAX_PHOTO_BYTES) throw new HttpError(400, 'A photo is too large');
    if (data.subarray(0, 3).toString('hex') === 'ffd8ff') return { type: 'image/jpeg', data };
    if (data.subarray(0, 4).toString('hex') === '89504e47') return { type: 'image/png', data };
    if (data.subarray(0, 4).toString('latin1') === 'RIFF' && data.subarray(8, 12).toString('latin1') === 'WEBP') return { type: 'image/webp', data };
    throw new HttpError(400, 'Photos must be JPG, PNG or WebP images');
};

const updateProductRating = async (sku: string) => {
    const [stats] = await Review.aggregate([{ $match: { sku } }, { $group: { _id: null, rating: { $avg: '$rating' }, count: { $sum: 1 } } }]);
    await Product.updateOne({ sku }, { $set: { rating: Math.round((stats?.rating || 0) * 10) / 10, reviewsCount: stats?.count || 0 } });
};

const hasReceived = (userId: string, sku: string) => Order.exists({ user: userId, status: 'delivered', 'items.sku': sku });

/** GET /api/reviews?sku=... */
export const listReviews = async (req: AuthRequest, res: Response) => {
    const reviews = await Review.find({ sku: str(req.query.sku) }).select('-photos').sort({ createdAt: -1 }).limit(200).lean();
    res.json({ reviews: reviews.map(toPublicReview) });
};

/** GET /api/reviews/all (admin) */
export const listAllReviews = async (_req: AuthRequest, res: Response) => {
    const reviews = await Review.find().select('-photos').sort({ createdAt: -1 }).limit(500).lean();
    res.json({ reviews: reviews.map(toPublicReview) });
};

/** GET /api/reviews/can-review?sku=... */
export const canReview = async (req: AuthRequest, res: Response) => {
    const sku = str(req.query.sku);
    const [received, reviewed] = await Promise.all([hasReceived(req.user.userId, sku), Review.exists({ sku, user: req.user.userId })]);
    res.json({ canReview: !!received && !reviewed, reviewed: !!reviewed });
};

/** GET /api/reviews/:id/photos/:index */
export const getPhoto = async (req: AuthRequest, res: Response) => {
    const id = str(req.params.id);
    const review = mongoose.isValidObjectId(id) ? await Review.findById(id).select('photos') : null;
    const photo = review?.photos[Number(req.params.index)];
    if (!photo?.data) throw new HttpError(404, 'Photo not found');
    res.set({ 'Content-Type': photo.type!, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=86400' });
    res.send(photo.data);
};

/** POST /api/reviews  { sku, rating, text, photos: [data URLs] } - only for products the customer has received. */
export const createReview = async (req: AuthRequest, res: Response) => {
    const sku = str(req.body.sku, 60);
    const rating = num(req.body.rating);
    const text = str(req.body.text, 2000);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, 'Choose a rating from 1 to 5 stars');
    if (text.length < 5) throw new HttpError(400, 'Please write a few words about the product');
    const rawPhotos = Array.isArray(req.body.photos) ? req.body.photos : [];
    if (rawPhotos.length > MAX_PHOTOS) throw new HttpError(400, `You can add up to ${MAX_PHOTOS} photos`);
    const photos = rawPhotos.map(readPhoto);
    if (!(await hasReceived(req.user.userId, sku))) throw new HttpError(403, 'You can review a product after your order is delivered');
    if (await Review.exists({ sku, user: req.user.userId })) throw new HttpError(409, 'You already reviewed this product');

    const user = await User.findById(req.user.userId);
    if (!user) throw new HttpError(401, 'Please sign in again');
    const review = await Review.create({ sku, user: user._id, userName: user.name || 'Customer', rating, text, photos, photoCount: photos.length });
    await updateProductRating(sku);
    res.status(201).json({ review: toPublicReview(review) });
};

/** DELETE /api/reviews/:id - the author or an admin. */
export const deleteReview = async (req: AuthRequest, res: Response) => {
    const id = str(req.params.id);
    const review = mongoose.isValidObjectId(id) ? await Review.findById(id).select('-photos') : null;
    if (!review || (req.user.role !== 'admin' && String(review.user) !== req.user.userId)) throw new HttpError(404, 'Review not found');
    await Review.deleteOne({ _id: review._id });
    await updateProductRating(review.sku);
    res.json({ success: true });
};
