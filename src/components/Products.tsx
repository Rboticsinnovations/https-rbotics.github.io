import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useShop } from '../context/useShop';
import { ALLOWED_CATEGORIES, discountPercent, searchProducts } from '../data/productsData';
import ProductCard from './ProductCard';
import { EmptyState } from './ui';

/** Product list. Filters live in the URL, so a filtered page can be shared or bookmarked. */
const Products: React.FC = () => {
    const { products, live } = useShop();
    const [params, setParams] = useSearchParams();
    const [showFilters, setShowFilters] = useState(false);
    const category = params.get('category') ?? '';
    const type = params.get('type') ?? '';
    const query = params.get('q') ?? '';
    const sort = params.get('sort') ?? '';
    const onOffer = params.get('offer') === '1';
    const inStock = params.get('stock') === '1';

    const update = (changes: Record<string, string>) => setParams(prev => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
        }
        return next;
    });

    const found = query ? searchProducts(query, products) : products;
    const inCategory = category ? found.filter(p => p.category === category) : found;
    const types = category ? [...new Set(inCategory.map(p => p.subSubCategory))].filter(Boolean).sort() : [];
    const list = inCategory
        .filter(p => (!type || p.subSubCategory === type) && (!inStock || p.stock !== 0) && (!onOffer || discountPercent(p) > 0))
        .sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : sort === 'rating' ? b.rating - a.rating : 0);

    return (
        <div className="page">
            <div className="container-xl">
                <div className="row g-4">
                    <aside className="col-lg-3">
                        <button type="button" className="btn btn-light w-100 d-lg-none" aria-expanded={showFilters} onClick={() => setShowFilters(s => !s)}>
                            <i className="fas fa-sliders-h me-2"></i>Categories and filters
                        </button>
                        <div className={`panel filters mt-2 mt-lg-0 ${showFilters ? '' : 'd-none'} d-lg-block`}>
                            <h2 className="h6">Categories</h2>
                            {['', ...ALLOWED_CATEGORIES].map(c => (
                                <button key={c} type="button" className={`filter-link ${category === c ? 'active' : ''}`} aria-pressed={category === c}
                                    onClick={() => { update({ category: c, type: '' }); setShowFilters(false); }}>
                                    {c || 'All products'}
                                </button>
                            ))}
                            <hr />
                            <label className="form-check mb-2">
                                <input type="checkbox" className="form-check-input" checked={onOffer} onChange={e => update({ offer: e.target.checked ? '1' : '' })} />
                                <span className="form-check-label small">Offers only</span>
                            </label>
                            <label className="form-check mb-0">
                                <input type="checkbox" className="form-check-input" checked={inStock} onChange={e => update({ stock: e.target.checked ? '1' : '' })} />
                                <span className="form-check-label small">In stock only</span>
                            </label>
                        </div>
                    </aside>

                    <div className="col-lg-9">
                        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-3">
                            <div>
                                <h1 className="page-title">{query ? `Results for “${query}”` : category || (onOffer ? 'Offers' : 'All products')}</h1>
                                <span className="muted small">{list.length} {list.length === 1 ? 'product' : 'products'}</span>
                                {query && <button type="button" className="btn btn-link btn-sm" onClick={() => update({ q: '' })}>Clear search</button>}
                            </div>
                            <select className="form-select w-auto" aria-label="Sort products" value={sort} onChange={e => update({ sort: e.target.value })}>
                                <option value="">Newest first</option>
                                <option value="low">Price: low to high</option>
                                <option value="high">Price: high to low</option>
                                <option value="rating">Best rated</option>
                            </select>
                        </div>
                        {types.length > 1 && (
                            <div className="d-flex flex-wrap gap-2 mb-3">
                                {['', ...types].map(t => (
                                    <button key={t} type="button" className={`chip ${type === t ? 'active' : ''}`} aria-pressed={type === t} onClick={() => update({ type: t })}>{t || 'All types'}</button>
                                ))}
                            </div>
                        )}
                        {products.length === 0 ? (
                            <div className="panel">
                                {live ? <EmptyState icon="fa-store" title="New products are coming soon"><p className="mb-0">Need something now? Email <a href="mailto:sales@rbotics.in">sales@rbotics.in</a>.</p></EmptyState>
                                    : <EmptyState icon="fa-spinner fa-spin" title="Loading products…">This can take up to a minute.</EmptyState>}
                            </div>
                        ) : list.length === 0 ? (
                            <div className="panel">
                                <EmptyState icon="fa-search" title="No products found">
                                    <p>Try another word, or remove a filter.</p>
                                    <button type="button" className="btn btn-primary" onClick={() => setParams({})}>Show all products</button>
                                </EmptyState>
                            </div>
                        ) : (
                            <div className="product-grid">{list.map(p => <ProductCard key={p.sku} product={p} />)}</div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Products;
