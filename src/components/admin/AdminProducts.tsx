import React, { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useShop } from '../../context/useShop';
import { ALLOWED_CATEGORIES } from '../../data/productsData';
import type { ProductItem } from '../../data/productsData';
import { rupees } from '../../types';
import { Dialog, ProductPhoto, StockPill } from '../ui';

const toForm = (p?: ProductItem) => ({
    sku: p?.sku ?? '', name: p?.name ?? '', category: p?.category ?? ALLOWED_CATEGORIES[0] as string, subSubCategory: p?.subSubCategory ?? '',
    price: String(p?.price ?? ''), originalPrice: String(p?.originalPrice ?? ''), stock: String(p?.stock ?? ''), brand: p?.brand ?? '',
    voltage: p?.voltage ?? '', capacity: p?.capacity ?? '', dischargeRate: p?.dischargeRate ?? '', connector: p?.connector ?? '', weight: p?.weight ?? '',
    warranty: p?.warranty ?? '', datasheetUrl: p?.datasheetUrl ?? '', images: (p?.images ?? []).join('\n'),
    description: p?.description ?? '', features: (p?.features ?? []).join('\n'), packageIncludes: (p?.packageIncludes ?? []).join('\n'),
});
type Form = ReturnType<typeof toForm>;
const lines = (text: string) => text.split('\n').map(l => l.trim()).filter(Boolean);

const FIELDS: { name: keyof Form; label: string; col: string; area?: boolean; props?: React.InputHTMLAttributes<HTMLInputElement> }[] = [
    { name: 'name', label: 'Product name', col: 'col-12', props: { required: true } },
    { name: 'sku', label: 'SKU', col: 'col-sm-4', props: { required: true, pattern: '[A-Za-z0-9_.\\-]+', title: 'Letters, numbers, dots, dashes and underscores' } },
    { name: 'brand', label: 'Brand', col: 'col-sm-4' },
    { name: 'subSubCategory', label: 'Type', col: 'col-sm-4' },
    { name: 'price', label: 'Price, GST included (₹)', col: 'col-sm-4', props: { type: 'number', min: 1, step: 'any', required: true } },
    { name: 'originalPrice', label: 'Old price (₹, optional)', col: 'col-sm-4', props: { type: 'number', min: 0, step: 'any' } },
    { name: 'stock', label: 'Stock quantity', col: 'col-sm-4', props: { type: 'number', min: 0, step: 1, required: true } },
    { name: 'images', label: 'Photo links, one per line (the first is the main photo)', col: 'col-12', area: true },
    { name: 'description', label: 'Description', col: 'col-12', area: true },
    { name: 'features', label: 'Features, one per line', col: 'col-sm-6', area: true },
    { name: 'packageIncludes', label: 'In the box, one per line', col: 'col-sm-6', area: true },
    { name: 'voltage', label: 'Voltage', col: 'col-sm-4' }, { name: 'capacity', label: 'Capacity', col: 'col-sm-4' }, { name: 'dischargeRate', label: 'Discharge rate', col: 'col-sm-4' },
    { name: 'connector', label: 'Connector', col: 'col-sm-6' }, { name: 'weight', label: 'Weight', col: 'col-sm-6' },
    { name: 'warranty', label: 'Warranty', col: 'col-sm-6' }, { name: 'datasheetUrl', label: 'Datasheet link', col: 'col-sm-6', props: { type: 'url' } },
];

const ProductDialog: React.FC<{ product?: ProductItem; onClose: () => void; onSaved: () => void }> = ({ product, onClose, onSaved }) => {
    const { toast } = useShop();
    const [initial] = useState(() => toForm(product));
    const [form, setForm] = useState(initial);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        const body = {
            ...form, images: lines(form.images), features: lines(form.features), packageIncludes: lines(form.packageIncludes), isVisible: !!product && product.isVisible !== false, // new products start hidden
            // Left out when unchanged, so saving can't undo orders placed while this form was open
            stock: product && form.stock === initial.stock ? undefined : form.stock,
        };
        try {
            await (product ? api.put(`/products/${encodeURIComponent(product.sku)}`, body) : api.post('/products', body));
            toast(product ? 'Product saved' : 'Product added. It is hidden until you click Show.');
            onSaved();
        } catch (err) {
            setError(errorMessage(err));
            setBusy(false);
        }
    };

    return (
        <Dialog title={product ? 'Edit product' : 'Add product'} width={820} onClose={onClose}>
            <form className="row g-3" onSubmit={save}>
                <div className="col-12">
                    <label className="form-label" htmlFor="p-category">Category</label>
                    <select id="p-category" className="form-select" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{ALLOWED_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
                </div>
                {FIELDS.map(f => (
                    <div key={f.name} className={f.col}>
                        <label className="form-label" htmlFor={`p-${f.name}`}>{f.label}</label>
                        {f.area
                            ? <textarea id={`p-${f.name}`} className="form-control" rows={3} value={form[f.name]} onChange={e => setForm({ ...form, [f.name]: e.target.value })}></textarea>
                            : <input id={`p-${f.name}`} className="form-control" value={form[f.name]} disabled={f.name === 'sku' && !!product} onChange={e => setForm({ ...form, [f.name]: e.target.value })} {...f.props} />}
                    </div>
                ))}
                {!product && <div className="col-12 muted small">New products are hidden from customers. Click Show in the product list when it is ready to sell.</div>}
                {error && <div className="col-12"><div className="notice bad" role="alert">{error}</div></div>}
                <div className="col-12 d-flex justify-content-end gap-2">
                    <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button>
                </div>
            </form>
        </Dialog>
    );
};

const StockEditor: React.FC<{ product: ProductItem; onSave: (stock: number) => Promise<void> }> = ({ product, onSave }) => {
    const [value, setValue] = useState<string | null>(null);
    return (
        <form className="d-flex align-items-center gap-2" onSubmit={async e => { e.preventDefault(); if (value) { await onSave(Number(value)); setValue(null); } }}>
            <input type="number" min={0} step={1} className="form-control form-control-sm" style={{ width: 78 }} aria-label={`Stock of ${product.name}`} value={value ?? product.stock ?? ''} onChange={e => setValue(e.target.value)} />
            {value !== null && value !== '' && value !== String(product.stock) ? <button className="btn btn-sm btn-primary">Save</button> : <StockPill stock={product.stock} />}
        </form>
    );
};

const AdminProducts: React.FC = () => {
    const { isAdmin } = useAuth(); // sales users can change stock only
    const { toast, refreshProducts } = useShop();
    const [products, setProducts] = useState<ProductItem[] | null>(null);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');
    const [editing, setEditing] = useState<{ product?: ProductItem } | null>(null);

    const load = useCallback(() => api.get<{ products: ProductItem[] }>('/products/all').then(r => { setProducts(r.data.products); setError(''); }, e => setError(errorMessage(e))), []);
    useEffect(() => { load(); }, [load]);
    const changed = () => { load(); refreshProducts().catch(() => {}); };

    const run = async (task: Promise<unknown>, done: string) => {
        try {
            await task;
            toast(done);
        } catch (e) {
            toast(errorMessage(e), 'error');
        }
        changed();
    };

    if (error) return <div className="notice bad">{error} <button type="button" className="btn btn-link btn-sm p-0" onClick={load}>Try again</button></div>;
    if (!products) return <p className="muted">Loading products…</p>;
    const url = (p: ProductItem) => `/products/${encodeURIComponent(p.sku)}`;
    const low = (p: ProductItem) => p.stock! > 0 && p.stock! <= 5;
    const q = search.trim().toLowerCase();
    const list = products.filter(p => (filter === 'all' || (filter === 'low' ? low(p) : p.stock === 0)) && (!q || `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q)));

    return (
        <>
            <div className="d-flex flex-wrap gap-3 mb-3">
                <div className="panel stat"><strong>{products.length}</strong>Products</div>
                <div className="panel stat"><strong>{products.reduce((n, p) => n + (p.stock ?? 0), 0)}</strong>Units in stock</div>
                <div className="panel stat"><strong>{products.filter(low).length}</strong>Low stock (5 or fewer)</div>
                <div className="panel stat"><strong>{products.filter(p => p.stock === 0).length}</strong>Out of stock</div>
            </div>
            <div className="d-flex flex-wrap gap-2 mb-3">
                <input type="search" className="form-control" style={{ maxWidth: 300 }} placeholder="Search name or SKU" aria-label="Search products" value={search} onChange={e => setSearch(e.target.value)} />
                <select className="form-select w-auto" aria-label="Filter by stock" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}><option value="all">All stock levels</option><option value="low">Low stock</option><option value="out">Out of stock</option></select>
                {isAdmin && <button type="button" className="btn btn-primary ms-sm-auto" onClick={() => setEditing({})}><i className="fas fa-plus me-2"></i>Add product</button>}
            </div>
            <div className="panel p-0 table-responsive">
                <table className="table data-table">
                    <thead><tr><th>Product</th><th>Price</th><th>Stock</th>{isAdmin && <th></th>}</tr></thead>
                    <tbody>
                        {list.map(p => (
                            <tr key={p.sku}>
                                <td style={{ minWidth: 280 }}><div className="d-flex gap-3 align-items-center"><ProductPhoto product={p} small /><div><strong style={{ color: 'var(--ink)' }}>{p.name}</strong><div className="muted tiny">{p.sku}, {p.category}</div>{p.isVisible === false && <span className="pill off">Hidden from shop</span>}</div></div></td>
                                <td className="text-nowrap">{rupees(p.price)}</td>
                                <td><StockEditor product={p} onSave={stock => run(api.patch(url(p), { stock }), 'Stock updated')} /></td>
                                {isAdmin && <td className="text-end text-nowrap">
                                    <button type="button" className="btn btn-sm btn-outline-primary me-1" onClick={() => setEditing({ product: p })}>Edit</button>
                                    <button type="button" className="btn btn-sm btn-light me-1" onClick={() => run(api.patch(url(p), { isVisible: p.isVisible === false }), p.isVisible === false ? 'Product is visible in the shop' : 'Product is hidden from the shop')}>{p.isVisible === false ? 'Show' : 'Hide'}</button>
                                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => { if (window.confirm(`Delete "${p.name}"? This cannot be undone.`)) run(api.delete(url(p)), 'Product deleted'); }}>Delete</button>
                                </td>}
                            </tr>
                        ))}
                        {list.length === 0 && <tr><td colSpan={4} className="text-center muted py-5">No products match.</td></tr>}
                    </tbody>
                </table>
            </div>
            {editing && <ProductDialog product={editing.product} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); changed(); }} />}
        </>
    );
};

export default AdminProducts;
