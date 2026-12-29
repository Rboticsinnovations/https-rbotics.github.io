import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
    {
        sku: { type: String, required: true, index: true },
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        userName: { type: String, required: true },
        rating: { type: Number, required: true, min: 1, max: 5 },
        text: { type: String, required: true, maxlength: 2000 },
        // Kept in MongoDB because the server's own disk is wiped on every deploy.
        photos: { type: [{ _id: false, type: { type: String }, data: Buffer }], default: [] },
        photoCount: { type: Number, default: 0 },
    },
    { timestamps: true }
);
reviewSchema.index({ sku: 1, user: 1 }, { unique: true }); // one review per customer per product

export const Review = mongoose.model('Review', reviewSchema);
