import React from 'react';
import { Link } from 'react-router-dom';
import { useShop } from '../context/useShop';
import type { ProductItem } from '../data/productsData';
import { rupees } from '../types';
import { ProductPhoto, Stars, StockPill } from './ui';

const ProductCard: React.FC<{ product: ProductItem }> = ({ product: p }) => {
    const { addToCart } = useShop();
    const off = p.originalPrice && p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0;
    return (
        <article className="product-card">
            {off > 0 && <span className="save-tag">{off}% off</span>}
            <ProductPhoto product={p} />
            <div className="body">
                <Link className="name" to={`/products/${encodeURIComponent(p.sku)}`}>{p.name}</Link>
                {p.reviewsCount > 0 && <div className="tiny"><Stars rating={p.rating} /> <span className="muted">({p.reviewsCount})</span></div>}
                <div><StockPill stock={p.stock} /></div>
                <div className="mt-auto">
                    <span className="price">{rupees(p.price)}</span>{' '}
                    {off > 0 && <span className="price-old">{rupees(p.originalPrice!)}</span>}
                </div>
                <button type="button" className="btn btn-outline-primary btn-sm" disabled={p.stock === 0} onClick={() => addToCart(p)}>
                    {p.stock === 0 ? 'Out of stock' : 'Add to cart'}
                </button>
            </div>
        </article>
    );
};

export default ProductCard;
