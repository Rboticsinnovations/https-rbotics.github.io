import React, { useState } from 'react';
import api, { errorMessage, photoUrl } from '../../api';
import { useShop } from '../../context/useShop';
import { ALLOWED_CATEGORIES, percentOff } from '../../data/productsData';
import type { ProductItem } from '../../data/productsData';
import { rupees } from '../../types';
import { resizePhoto } from '../../utils/resizePhoto';
import { Dialog } from '../ui';

const MAX_PHOTOS = 8;
const url = (sku: string) => `/products/${encodeURIComponent(sku)}`;

/** Old price, % off and new price. Changing the % works out the new price, and the other way round. */
const PriceFields: React.FC<{ oldPrice: string; price: string; onChange: (prices: { originalPrice: string; price: string }) => void; offerRequired?: boolean }> = ({ oldPrice, price, onChange, offerRequired }) => {
    const [typedPercent, setTypedPercent] = useState<string | null>(null);
    const off = percentOff(Number(oldPrice), Number(price));
    const wrong = !!oldPrice && !!price && Number(oldPrice) <= Number(price);
    const fromPercent = (old: string, percent: string) => String(Math.max(1, Math.round(Number(old) * (1 - Number(percent) / 100))));
    return (
        <>
            <div className="col-sm-4">
                <label className="form-label" htmlFor="p-originalPrice">Old price (₹){offerRequired ? '' : ', only for an offer'}</label>
                <input id="p-originalPrice" type="number" min={1} step="any" className="form-control" required={offerRequired} value={oldPrice} onChange={e => onChange({ originalPrice: e.target.value, price })} />
            </div>
            <div className="col-sm-4">
                <label className="form-label" htmlFor="p-percent">Offer (% off)</label>
                <input id="p-percent" type="number" min={0} max={99} step="any" className="form-control" disabled={!oldPrice} value={typedPercent ?? (off || '')}
                    onChange={e => { setTypedPercent(e.target.value); if (e.target.value) onChange({ originalPrice: oldPrice, price: fromPercent(oldPrice, e.target.value) }); }}
                    onBlur={() => setTypedPercent(null)} />
            </div>
            <div className="col-sm-4">
                <label className="form-label" htmlFor="p-price">{offerRequired ? 'New price (₹)' : 'Selling price, GST included (₹)'}</label>
                <input id="p-price" type="number" min={1} step="any" className="form-control" required value={price} onChange={e => onChange({ originalPrice: oldPrice, price: e.target.value })} />
            </div>
            <div className="col-12 small" aria-live="polite">
                {off > 0 ? <span className="price-preview"><span className="price">{rupees(Number(price))}</span> <span className="price-old">{rupees(Number(oldPrice))}</span> <span className="price-off">{off}% off, customers save {rupees(Number(oldPrice) - Number(price))}</span></span>
                    : wrong ? <span style={{ color: 'var(--red)' }}>The old price must be higher than the new price.</span>
                    : <span className="muted">Enter the old price, then either the % off or the new price.</span>}
            </div>
        </>
    );
};

export const OfferDialog: React.FC<{ product: ProductItem; onClose: () => void; onSaved: () => void }> = ({ product: p, onClose, onSaved }) => {
    const { toast } = useShop();
    const hasOffer = percentOff(p.originalPrice, p.price) > 0;
    const [prices, setPrices] = useState({ originalPrice: String(hasOffer ? p.originalPrice : p.price), price: hasOffer ? String(p.price) : '' });
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const run = async (task: () => Promise<unknown>, done: string) => {
        setBusy(true);
        try {
            await task();
            toast(done);
            onSaved();
        } catch (err) {
            setError(errorMessage(err));
            setBusy(false);
        }
    };
    return (
        <Dialog title={hasOffer ? 'Change offer' : 'Add offer'} width={600} onClose={onClose}>
            <p className="muted">{p.name}</p>
            <form className="row g-3" onSubmit={e => { e.preventDefault(); run(() => api.put(`${url(p.sku)}/offer`, { oldPrice: prices.originalPrice, newPrice: prices.price }), 'Offer is running'); }}>
                <PriceFields oldPrice={prices.originalPrice} price={prices.price} onChange={setPrices} offerRequired />
                {error && <div className="col-12"><div className="notice bad" role="alert">{error}</div></div>}
                <div className="col-12 d-flex flex-wrap gap-2">
                    {hasOffer && <button type="button" className="btn btn-outline-danger" disabled={busy} onClick={() => run(() => api.delete(`${url(p.sku)}/offer`), `Offer ended. The price is ${rupees(p.originalPrice!)} again.`)}>End offer</button>}
                    <button type="button" className="btn btn-light ms-auto" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save offer'}</button>
                </div>
            </form>
        </Dialog>
    );
};

/** A list typed one row at a time, such as product features. */
const ListEditor: React.FC<{ id: string; label: string; add: string; placeholder: string; items: string[]; onChange: (items: string[]) => void }> = ({ id, label, add, placeholder, items, onChange }) => (
    <fieldset className="col-md-6">
        <legend className="form-label">{label}</legend>
        <div className="d-grid gap-2">
            {items.map((item, i) => (
                <div key={i} className="input-group">
                    <input id={`${id}-${i}`} className="form-control" aria-label={`${label} ${i + 1}`} placeholder={placeholder} maxLength={500} value={item} autoFocus={item === '' && i > 0}
                        onChange={e => onChange(items.map((x, n) => (n === i ? e.target.value : x)))}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (item.trim()) onChange([...items.slice(0, i + 1), '', ...items.slice(i + 1)]); } }} />
                    <button type="button" className="btn btn-light border" aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} onClick={() => onChange(items.filter((_, n) => n !== i))}><i className="fas fa-times" aria-hidden="true"></i></button>
                </div>
            ))}
            <button type="button" className="btn btn-outline-primary btn-sm justify-self-start" disabled={items.length >= 30} onClick={() => onChange([...items, ''])}><i className="fas fa-plus me-2" aria-hidden="true"></i>{add}</button>
        </div>
    </fieldset>
);

const PhotoEditor: React.FC<{ photos: string[]; onChange: (photos: string[]) => void; onError: (text: string) => void }> = ({ photos, onChange, onError }) => {
    const [link, setLink] = useState('');
    const [busy, setBusy] = useState(false);
    const room = MAX_PHOTOS - photos.length;

    const addFiles = async (files: File[]) => {
        if (!files.length) return;
        onError('');
        setBusy(true);
        try {
            const added: string[] = [];
            for (const file of files.slice(0, room)) added.push(await resizePhoto(file));
            onChange([...photos, ...added]);
            if (files.length > room) onError(`A product can have up to ${MAX_PHOTOS} photos, so some were left out.`);
        } catch {
            onError('A file could not be opened as a photo. Use JPG, PNG or WebP.');
        }
        setBusy(false);
    };
    const addLink = () => {
        const value = link.trim();
        if (!/^https?:\/\//i.test(value)) return onError('A photo link must start with http:// or https://');
        onError('');
        if (!photos.includes(value)) onChange([...photos, value]);
        setLink('');
    };
    return (
        <div className="col-12">
            <div className="d-flex flex-wrap gap-3">
                {photos.map((src, i) => (
                    <div key={src} className="photo-tile">
                        <img src={photoUrl(src)} alt={`Product photo ${i + 1}`} />
                        <button type="button" className="remove" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(photos.filter(x => x !== src))}><i className="fas fa-times" aria-hidden="true"></i></button>
                        {i === 0 ? <span className="tiny fw-bold">Main photo</span>
                            : <button type="button" className="btn btn-link btn-sm p-0 tiny" onClick={() => onChange([src, ...photos.filter(x => x !== src)])}>Make main</button>}
                    </div>
                ))}
                {room > 0 && (
                    <label className="photo-add product">
                        <span><i className={`fas ${busy ? 'fa-spinner fa-spin' : 'fa-camera'} d-block fs-4 mb-1`} aria-hidden="true"></i>{busy ? 'Adding…' : 'Add photos'}</span>
                        <input id="p-photos" type="file" className="visually-hidden" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={e => { const files = [...(e.target.files ?? [])]; e.target.value = ''; addFiles(files); }} />
                    </label>
                )}
            </div>
            {room > 0 && (
                <div className="input-group mt-3" style={{ maxWidth: 520 }}>
                    <input className="form-control" aria-label="Photo link" placeholder="Or paste a photo link" value={link} onChange={e => setLink(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }} />
                    <button type="button" className="btn btn-light border" disabled={!link.trim()} onClick={addLink}>Add link</button>
                </div>
            )}
        </div>
    );
};

const toForm = (p?: ProductItem) => ({
    sku: p?.sku ?? '', name: p?.name ?? '', category: p?.category ?? ALLOWED_CATEGORIES[0] as string, subSubCategory: p?.subSubCategory ?? '',
    price: String(p?.price ?? ''), originalPrice: String(p?.originalPrice ?? ''), stock: String(p?.stock ?? ''), brand: p?.brand ?? '',
    voltage: p?.voltage ?? '', capacity: p?.capacity ?? '', dischargeRate: p?.dischargeRate ?? '', connector: p?.connector ?? '', weight: p?.weight ?? '',
    warranty: p?.warranty ?? '', datasheetUrl: p?.datasheetUrl ?? '', description: p?.description ?? '',
    images: p?.images ?? [], features: p?.features.length ? p.features : [''], packageIncludes: p?.packageIncludes.length ? p.packageIncludes : [''],
    isVisible: !!p && p.isVisible !== false, // new products start hidden
});
type Form = ReturnType<typeof toForm>;
type TextField = { [K in keyof Form]: Form[K] extends string ? K : never }[keyof Form];

export const ProductDialog: React.FC<{ product?: ProductItem; onClose: () => void; onSaved: () => void }> = ({ product, onClose, onSaved }) => {
    const { toast } = useShop();
    const [initial] = useState(() => toForm(product));
    const [form, setForm] = useState(initial);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState('');
    const set = (changes: Partial<Form>) => setForm(f => ({ ...f, ...changes }));

    const input = (name: TextField, label: string, col: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
        <div className={col}>
            <label className="form-label" htmlFor={`p-${name}`}>{label}</label>
            <input id={`p-${name}`} className="form-control" value={form[name]} onChange={e => set({ [name]: e.target.value })} {...props} />
        </div>
    );
    const heading = (text: string) => <div className="col-12"><h3 className="form-section">{text}</h3></div>;

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        const filled = (items: string[]) => items.map(i => i.trim()).filter(Boolean);
        const images = [...form.images];
        try {
            for (let i = 0; i < images.length; i++) {
                if (!images[i].startsWith('data:')) continue;
                setBusy('Uploading photos…');
                images[i] = (await api.post<{ url: string }>('/products/photos', { photo: images[i] })).data.url;
                set({ images: [...images] }); // if saving fails, uploaded photos are not sent again
            }
            setBusy('Saving…');
            const body = {
                ...form, images, features: filled(form.features), packageIncludes: filled(form.packageIncludes),
                // Left out when unchanged, so saving can't undo orders placed while this form was open
                stock: product && form.stock === initial.stock ? undefined : form.stock,
            };
            await (product ? api.put(url(product.sku), body) : api.post('/products', body));
            toast(product ? 'Product saved' : form.isVisible ? 'Product added to the shop' : 'Product added. It is hidden until you click Show.');
            onSaved();
        } catch (err) {
            setError(errorMessage(err));
            setBusy('');
        }
    };

    return (
        <Dialog title={product ? 'Edit product' : 'Add product'} width={860} onClose={onClose}>
            <form className="row g-3" onSubmit={save}>
                {input('name', 'Product name', 'col-12', { required: true, maxLength: 300 })}
                <div className="col-sm-6">
                    <label className="form-label" htmlFor="p-category">Category</label>
                    <select id="p-category" className="form-select" value={form.category} onChange={e => set({ category: e.target.value })}>{ALLOWED_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
                </div>
                {input('subSubCategory', 'Type (optional)', 'col-sm-6')}
                {input('sku', 'SKU (your product code)', 'col-sm-4', { required: true, maxLength: 60, disabled: !!product, pattern: '[A-Za-z0-9_.\\-]+', title: 'Letters, numbers, dots, dashes and underscores' })}
                {input('brand', 'Brand', 'col-sm-4')}
                {input('stock', 'Stock quantity', 'col-sm-4', { type: 'number', min: 0, step: 1, required: true })}

                {heading('Photos')}
                <PhotoEditor photos={form.images} onChange={images => set({ images })} onError={setError} />

                {heading('Price and offer')}
                <PriceFields oldPrice={form.originalPrice} price={form.price} onChange={set} />

                {heading('Description and features')}
                <div className="col-12">
                    <label className="form-label" htmlFor="p-description">Description</label>
                    <textarea id="p-description" className="form-control" rows={4} maxLength={5000} value={form.description} onChange={e => set({ description: e.target.value })}></textarea>
                </div>
                <ListEditor id="p-feature" label="Feature" add="Add feature" placeholder="Such as: 5A continuous current" items={form.features} onChange={features => set({ features })} />
                <ListEditor id="p-box" label="In the box" add="Add item" placeholder="Such as: 1 x battery pack" items={form.packageIncludes} onChange={packageIncludes => set({ packageIncludes })} />

                {heading('Specifications (optional)')}
                {input('voltage', 'Voltage', 'col-sm-4')}{input('capacity', 'Capacity', 'col-sm-4')}{input('dischargeRate', 'Discharge rate', 'col-sm-4')}
                {input('connector', 'Connector', 'col-sm-4')}{input('weight', 'Weight', 'col-sm-4')}{input('warranty', 'Warranty', 'col-sm-4')}
                {input('datasheetUrl', 'Datasheet link', 'col-12', { type: 'url' })}

                <div className="col-12">
                    <label className="form-check mb-0">
                        <input type="checkbox" className="form-check-input" checked={form.isVisible} onChange={e => set({ isVisible: e.target.checked })} />
                        <span className="form-check-label">Show in the shop{product ? '' : ' now (leave this off to check it first)'}</span>
                    </label>
                </div>
                {error && <div className="col-12"><div className="notice bad" role="alert">{error}</div></div>}
                <div className="col-12 d-flex justify-content-end gap-2">
                    <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" disabled={!!busy}>{busy || 'Save product'}</button>
                </div>
            </form>
        </Dialog>
    );
};
