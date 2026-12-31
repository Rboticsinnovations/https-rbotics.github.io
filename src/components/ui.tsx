import React, { useEffect, useRef, useState } from 'react';
import { photoUrl } from '../api';
import { CATEGORY_ICONS } from '../data/productsData';
import type { ProductItem } from '../data/productsData';
import { STATUS_LABEL } from '../types';
import type { OrderStatus } from '../types';
import { BatteryVisual } from './BatteryVisual';

const batteryType = (type: string) => {
    if (type.startsWith('2 Cell')) return '2cell';
    if (type.startsWith('3 Cell')) return '3cell';
    if (type.startsWith('4 Cell')) return '4cell';
    if (type.startsWith('5 ~ 7')) return '6cell';
    return null;
};

/** Product photo, or a drawing/icon when the admin has not added one. */
export const ProductPhoto: React.FC<{ product?: ProductItem; src?: string; small?: boolean }> = ({ product, src, small }) => {
    const [broken, setBroken] = useState('');
    const link = src ?? product?.images?.[0];
    const url = link && link !== broken ? link : undefined;
    const battery = !small && product ? batteryType(product.subSubCategory) : null;
    return (
        <div className={`product-photo ${small ? 'small' : ''}`}>
            {url ? <img src={photoUrl(url)} alt={product?.name ?? ''} loading="lazy" onError={() => setBroken(url)} />
                : battery ? <BatteryVisual type={battery} />
                : <i className={`fas ${CATEGORY_ICONS[product?.category ?? ''] ?? 'fa-box'}`} aria-hidden="true"></i>}
        </div>
    );
};

export const Stars: React.FC<{ rating: number }> = ({ rating }) => (
    <span className="stars" role="img" aria-label={`${rating} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map(n => (
            <i key={n} aria-hidden="true" className={`fas ${rating >= n - 0.25 ? 'fa-star' : rating >= n - 0.75 ? 'fa-star-half-alt' : 'fa-star empty'}`}></i>
        ))}
    </span>
);

export const StockPill: React.FC<{ stock?: number }> = ({ stock }) => {
    if (stock === undefined) return <span className="pill off">Checking stock…</span>;
    if (stock <= 0) return <span className="pill bad"><i className="fas fa-times-circle"></i>Out of stock</span>;
    if (stock <= 5) return <span className="pill warn"><i className="fas fa-bolt"></i>Only {stock} left</span>;
    return <span className="pill good"><i className="fas fa-check-circle"></i>{stock} in stock</span>;
};

export const StatusPill: React.FC<{ status: OrderStatus }> = ({ status }) => (
    <span className={`pill ${status === 'delivered' ? 'good' : status === 'pending' ? 'warn' : status === 'rejected' ? 'bad' : status === 'cancelled' ? 'off' : ''}`}>
        {STATUS_LABEL[status]}
    </span>
);

export const Quantity: React.FC<{ value: number; max?: number; min?: number; onChange: (n: number) => void }> = ({ value, max = Infinity, min = 1, onChange }) => (
    <div className="qty">
        <button type="button" aria-label="Decrease quantity" disabled={value <= min} onClick={() => onChange(Math.min(value - 1, Math.max(max, min)))}><i className="fas fa-minus"></i></button>
        <span aria-live="polite">{value}</span>
        <button type="button" aria-label="Increase quantity" disabled={value >= max} onClick={() => onChange(value + 1)}><i className="fas fa-plus"></i></button>
    </div>
);

export const EmptyState: React.FC<{ icon: string; title: string; children?: React.ReactNode }> = ({ icon, title, children }) => (
    <div className="empty-state">
        <i className={`fas ${icon}`} aria-hidden="true"></i>
        <h2>{title}</h2>
        <div className="muted">{children}</div>
    </div>
);

export const Dialog: React.FC<{ title: string; onClose: () => void; width?: number; children: React.ReactNode }> = ({ title, onClose, width = 480, children }) => {
    const ref = useRef<HTMLDivElement>(null);
    const close = useRef(onClose);
    useEffect(() => { close.current = onClose; });
    useEffect(() => {
        const before = document.activeElement as HTMLElement | null;
        ref.current?.querySelector<HTMLElement>('input, select, textarea')?.focus();
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
        document.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
            before?.focus();
        };
    }, []);
    return (
        <div className="overlay">
            <div ref={ref} className="dialog" role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: width }}>
                <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
                    <h2 className="h4 mb-0">{title}</h2>
                    <button type="button" className="btn-close" aria-label="Close" onClick={onClose}></button>
                </div>
                {children}
            </div>
        </div>
    );
};
