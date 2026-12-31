import { HttpError } from './input';

const MAX_PHOTO_BYTES = 700 * 1024;

/** Accept only real JPEG / PNG / WebP data (as a data URL), judged by the file's own bytes. */
export const readPhoto = (value: unknown) => {
    const match = typeof value === 'string' ? /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(value) : null;
    if (!match) throw new HttpError(400, 'Photos must be JPG, PNG or WebP images');
    const data = Buffer.from(match[1], 'base64');
    if (data.length > MAX_PHOTO_BYTES) throw new HttpError(400, 'A photo is too large');
    if (data.subarray(0, 3).toString('hex') === 'ffd8ff') return { type: 'image/jpeg', data };
    if (data.subarray(0, 4).toString('hex') === '89504e47') return { type: 'image/png', data };
    if (data.subarray(0, 4).toString('latin1') === 'RIFF' && data.subarray(8, 12).toString('latin1') === 'WEBP') return { type: 'image/webp', data };
    throw new HttpError(400, 'Photos must be JPG, PNG or WebP images');
};
