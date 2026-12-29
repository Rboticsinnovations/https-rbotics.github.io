import React, { useCallback, useEffect, useState } from 'react';
import api, { API_BASE_URL, errorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/useShop';
import type { ProductItem } from '../data/productsData';
import { formatDate } from '../types';
import type { Review } from '../types';
import { resizePhoto } from '../utils/resizePhoto';
import { Dialog, Stars } from './ui';

const MAX_PHOTOS = 3;

const ReviewForm: React.FC<{ sku: string; onSaved: () => void }> = ({ sku, onSaved }) => {
    const { toast } = useShop();
    const [rating, setRating] = useState(0);
    const [text, setText] = useState('');
    const [photos, setPhotos] = useState<string[]>([]);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const addPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = [...(e.target.files ?? [])].slice(0, MAX_PHOTOS - photos.length);
        e.target.value = '';
        setError('');
        try {
            const added = await Promise.all(files.map(f => resizePhoto(f)));
            setPhotos(p => [...p, ...added].slice(0, MAX_PHOTOS));
        } catch {
            setError('That photo could not be opened. Please choose a JPG or PNG.');
        }
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!rating) return setError('Please choose a star rating.');
        setBusy(true);
        setError('');
        try {
            await api.post('/reviews', { sku, rating, text, photos });
            toast('Thank you, your review is posted');
            onSaved();
        } catch (err) {
            setError(errorMessage(err));
            setBusy(false);
        }
    };

    return (
        <form className="p-3 mb-4 rounded-3" style={{ background: 'var(--bg)' }} onSubmit={submit}>
            <h3 className="h6">Write a review</h3>
            <div className="star-input mb-2" role="group" aria-label="Your rating">
                {[1, 2, 3, 4, 5].map(n => (
                    <button key={n} type="button" className={n <= rating ? 'on' : ''} aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={n === rating} onClick={() => setRating(n)}>
                        <i className="fas fa-star"></i>
                    </button>
                ))}
            </div>
            <textarea className="form-control mb-3" rows={3} maxLength={2000} required minLength={5} aria-label="Your review"
                placeholder="How is the quality? What did you use it for?" value={text} onChange={e => setText(e.target.value)}></textarea>
            <div className="d-flex flex-wrap gap-2 mb-3">
                {photos.map((src, i) => (
                    <div key={i} className="position-relative">
                        <img src={src} alt={`Your photo ${i + 1}`} className="review-photo" />
                        <button type="button" className="btn btn-dark btn-sm position-absolute top-0 end-0 px-1 py-0" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos(p => p.filter((_, x) => x !== i))}>×</button>
                    </div>
                ))}
                {photos.length < MAX_PHOTOS && (
                    <label className="photo-add">
                        <span><i className="fas fa-camera d-block fs-5 mb-1"></i>Add photo</span>
                        <input type="file" accept="image/*" multiple className="visually-hidden" onChange={addPhotos} />
                    </label>
                )}
            </div>
            {error && <div className="notice bad mb-3" role="alert">{error}</div>}
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Posting…' : 'Post review'}</button>
        </form>
    );
};

const Reviews: React.FC<{ product: ProductItem }> = ({ product }) => {
    const { currentUser, isAdmin } = useAuth();
    const { refreshProducts } = useShop();
    const [reviews, setReviews] = useState<Review[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [can, setCan] = useState({ canReview: false, reviewed: false });
    const [zoom, setZoom] = useState<string | null>(null);
    const sku = product.sku;
    const userId = isAdmin ? undefined : currentUser?.id;

    const load = useCallback(() => Promise.all([
        api.get<{ reviews: Review[] }>('/reviews', { params: { sku } }).then(r => { setReviews(r.data.reviews); setFailed(false); }, () => setFailed(true)),
        userId ? api.get<{ canReview: boolean; reviewed: boolean }>('/reviews/can-review', { params: { sku } }).then(r => setCan(r.data), () => {}) : undefined,
    ]), [sku, userId]);
    useEffect(() => { load(); }, [load]);

    const saved = async () => {
        refreshProducts().catch(() => {});
        await load();
        document.getElementById('reviews')?.scrollIntoView();
    };

    return (
        <section id="reviews" className="panel mt-4">
            <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
                <h2 className="h5 mb-0">Customer reviews</h2>
                {product.reviewsCount > 0 && <span><Stars rating={product.rating} /> <strong>{product.rating.toFixed(1)}</strong> <span className="muted">from {product.reviewsCount}</span></span>}
            </div>
            {userId && can.canReview
                ? <ReviewForm key={sku} sku={sku} onSaved={saved} />
                : !isAdmin && !(userId && can.reviewed) && <p className="muted small">Bought this product? You can post a review with photos once your order is delivered.</p>}
            {failed ? <p className="muted mb-0">Reviews could not be loaded right now.</p>
                : reviews === null ? <p className="muted mb-0">Loading reviews…</p>
                : reviews.length === 0 ? <p className="mb-0">No reviews yet.</p>
                : reviews.map(r => (
                    <article key={r.id} className="review">
                        <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                            <strong style={{ color: 'var(--ink)' }}>{r.userName}</strong>
                            <span className="pill good"><i className="fas fa-check"></i>Verified buyer</span>
                            <span className="muted tiny ms-auto">{formatDate(r.createdAt)}</span>
                        </div>
                        <Stars rating={r.rating} />
                        <p className="my-2" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.text}</p>
                        <div className="d-flex gap-2">
                            {r.photos.map((p, i) => (
                                <button key={p} type="button" className="border-0 bg-transparent p-0" onClick={() => setZoom(API_BASE_URL + p)}>
                                    <img src={API_BASE_URL + p} alt={`Photo ${i + 1} by ${r.userName}`} className="review-photo" loading="lazy" />
                                </button>
                            ))}
                        </div>
                    </article>
                ))}
            {zoom && <Dialog title="Customer photo" width={760} onClose={() => setZoom(null)}><img src={zoom} alt="Customer photo, enlarged" className="w-100 rounded-3" /></Dialog>}
        </section>
    );
};

export default Reviews;
