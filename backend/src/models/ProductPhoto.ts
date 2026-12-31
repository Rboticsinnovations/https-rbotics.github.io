import mongoose from 'mongoose';

/** Product photos uploaded in the dashboard. Kept in MongoDB because the server's own disk is wiped on every deploy. */
const productPhotoSchema = new mongoose.Schema({ type: { type: String, required: true }, data: { type: Buffer, required: true } }, { timestamps: true });

export const ProductPhoto = mongoose.model('ProductPhoto', productPhotoSchema);
