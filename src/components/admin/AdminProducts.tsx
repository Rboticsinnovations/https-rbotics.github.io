import React, { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useShop } from '../../context/useShop';
import { discountPercent } from '../../data/productsData';
import type { ProductItem } from '../../data/productsData';
import { rupees } from '../../types';
import { ProductPhoto, StockPill } from '../ui';
import { OfferDialog, ProductDialog } from './ProductForms';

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
    const [filter, setFilter] = useState<'all' | 'low' | 'out' | 'offer' | 'hidden'>('all');
    const [offerFor, setOfferFor] = useState<ProductItem | null>(null);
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
    const matches: Record<typeof filter, (p: ProductItem) => boolean> = {
        all: () => true, low, out: p => p.stock === 0, offer: p => discountPercent(p) > 0, hidden: p => p.isVisible === false,
    };
    const hidden = products.filter(matches.hidden);
    const showAll = () => { if (window.confirm(`Show all ${hidden.length} hidden products in the shop?`)) run(Promise.all(hidden.map(p => api.patch(url(p), { isVisible: true }))), 'All products are visible in the shop'); };
    const q = search.trim().toLowerCase();
    const list = products.filter(p => matches[filter](p) && (!q || `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q)));

    return (
        <>
            {products.length > 0 && hidden.length === products.length && (
                <div className="notice warn mb-3"><i className="fas fa-eye-slash" aria-hidden="true"></i><div><strong>Your shop is empty for customers.</strong> All {products.length} products are hidden.</div></div>
            )}
            <div className="d-flex flex-wrap gap-3 mb-3">
                <div className="panel stat"><strong>{products.length}</strong>Products</div>
                <div className="panel stat"><strong>{products.reduce((n, p) => n + (p.stock ?? 0), 0)}</strong>Units in stock</div>
                <div className="panel stat"><strong>{products.filter(low).length}</strong>Low stock (5 or fewer)</div>
                <div className="panel stat"><strong>{products.filter(p => p.stock === 0).length}</strong>Out of stock</div>
            </div>
            <div className="d-flex flex-wrap gap-2 mb-3">
                <input type="search" className="form-control" style={{ maxWidth: 300 }} placeholder="Search name or SKU" aria-label="Search products" value={search} onChange={e => setSearch(e.target.value)} />
                <select className="form-select w-auto" aria-label="Filter products" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}><option value="all">All products</option><option value="low">Low stock</option><option value="out">Out of stock</option><option value="offer">On offer</option><option value="hidden">Hidden</option></select>
                {isAdmin && hidden.length > 0 && <button type="button" className="btn btn-light" onClick={showAll}>Show all {hidden.length} hidden</button>}
                {isAdmin && <button type="button" className="btn btn-primary ms-sm-auto" onClick={() => setEditing({})}><i className="fas fa-plus me-2"></i>Add product</button>}
            </div>
            <div className="panel p-0 table-responsive">
                <table className="table data-table">
                    <thead><tr><th>Product</th><th>Price</th><th>Stock</th>{isAdmin && <th></th>}</tr></thead>
                    <tbody>
                        {list.map(p => (
                            <tr key={p.sku}>
                                <td style={{ minWidth: 280 }}><div className="d-flex gap-3 align-items-center"><ProductPhoto product={p} small /><div><strong style={{ color: 'var(--ink)' }}>{p.name}</strong><div className="muted tiny">{p.sku}, {p.category}</div>{p.isVisible === false && <span className="pill off">Hidden from shop</span>}</div></div></td>
                                <td className="text-nowrap"><strong style={{ color: 'var(--ink)' }}>{rupees(p.price)}</strong>{discountPercent(p) > 0 && <div><span className="price-old">{rupees(p.originalPrice!)}</span> <span className="price-off">{discountPercent(p)}% off</span></div>}</td>
                                <td><StockEditor product={p} onSave={stock => run(api.patch(url(p), { stock }), 'Stock updated')} /></td>
                                {isAdmin && <td className="text-end text-nowrap">
                                    <button type="button" className="btn btn-sm btn-outline-primary me-1" onClick={() => setOfferFor(p)}>Offer</button>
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
            {offerFor && <OfferDialog product={offerFor} onClose={() => setOfferFor(null)} onSaved={() => { setOfferFor(null); changed(); }} />}
            {editing && <ProductDialog product={editing.product} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); changed(); }} />}
        </>
    );
};

export default AdminProducts;
