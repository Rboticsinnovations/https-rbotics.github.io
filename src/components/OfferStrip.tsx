import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useShop } from '../context/useShop';
import { discountPercent } from '../data/productsData';
import type { ProductItem } from '../data/productsData';
import { rupees } from '../types';
import { ProductPhoto } from './ui';

const MIN_CARDS = 8; // enough to fill a wide screen

const Card: React.FC<{ product: ProductItem; copy?: boolean }> = ({ product: p, copy }) => {
    const off = discountPercent(p);
    return (
        <Link to={`/products/${encodeURIComponent(p.sku)}`} className="offer-card" aria-hidden={copy || undefined} tabIndex={copy ? -1 : undefined}>
            <ProductPhoto product={p} small />
            <span className="offer-info">
                <span className="d-flex flex-wrap gap-1">
                    {off > 0 && <span className="pill good">{off}% off</span>}
                    {p.bestSeller ? <span className="pill"><i className="fas fa-trophy" aria-hidden="true"></i>Best seller</span>
                        : p.topSeller && <span className="pill"><i className="fas fa-chart-line" aria-hidden="true"></i>Top this month</span>}
                </span>
                <span className="offer-name">{p.name}</span>
                <span><span className="price fs-6">{rupees(p.price)}</span> {off > 0 && <span className="price-old">{rupees(p.originalPrice!)}</span>}</span>
            </span>
        </Link>
    );
};

/** Moving cards at the top of the home page: running offers, best sellers and this month's top sellers. */
const OfferStrip: React.FC = () => {
    const { products } = useShop();
    const [paused, setPaused] = useState(false);
    const items = products
        .filter(p => p.stock !== 0 && (discountPercent(p) > 0 || p.bestSeller || p.topSeller))
        .sort((a, b) => Number(!!b.bestSeller) - Number(!!a.bestSeller) || discountPercent(b) - discountPercent(a))
        .slice(0, 16);
    if (items.length === 0) return null;

    const moves = items.length > 2;
    // The track holds two equal halves and slides by one half, so the loop has no visible jump
    const half = moves ? Array.from({ length: Math.ceil(MIN_CARDS / items.length) }, () => items).flat() : items;
    return (
        <section className="offer-strip" aria-label="Offers and best sellers">
            <div className="container-xl d-flex align-items-center gap-3 mb-2">
                <h2 className="h6 mb-0"><i className="fas fa-bolt me-2" aria-hidden="true"></i>Offers and best sellers</h2>
                {moves && (
                    <button type="button" className="strip-button strip-pause" aria-label={paused ? 'Move the cards' : 'Stop the cards'} onClick={() => setPaused(v => !v)}>
                        <i className={`fas ${paused ? 'fa-play' : 'fa-pause'}`} aria-hidden="true"></i>
                    </button>
                )}
                <Link to="/products?offer=1" className="ms-auto small fw-bold text-nowrap">See all offers</Link>
            </div>
            <div className="offer-window">
                <div className={`offer-track ${moves ? 'moves' : ''} ${paused ? 'paused' : ''}`} style={{ animationDuration: `${half.length * 5}s` }}>
                    {half.map((p, i) => <Card key={`a${i}`} product={p} copy={i >= items.length} />)}
                    {moves && half.map((p, i) => <Card key={`b${i}`} product={p} copy />)}
                </div>
            </div>
        </section>
    );
};

export default OfferStrip;
