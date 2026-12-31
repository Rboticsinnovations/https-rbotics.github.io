import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useShop } from '../context/useShop';
import { photoUrl } from '../api';
import { discountPercent } from '../data/productsData';
import type { ProductItem } from '../data/productsData';
import { usePageMeta } from '../hooks/usePageMeta';
import { rupees } from '../types';
import ProductCard from './ProductCard';
import Reviews from './Reviews';
import { EmptyState, ProductPhoto, Quantity, Stars, StockPill } from './ui';

const Detail: React.FC<{ product: ProductItem }> = ({ product: p }) => {
    const { products, addToCart } = useShop();
    const navigate = useNavigate();
    const [quantity, setQuantity] = useState(1);
    const [photo, setPhoto] = useState(0);
    usePageMeta(`${p.name} | RBOTICS`, p.description.slice(0, 155), `/products/${p.sku}`);

    const images = p.images ?? [];
    const soldOut = p.stock === 0;
    const off = discountPercent(p);
    const specs = ([
        ['Voltage', p.voltage], ['Capacity', p.capacity], ['Discharge rate', p.dischargeRate], ['Connector', p.connector],
        ['Built-in BMS', p.hasBms === undefined ? undefined : p.hasBms ? 'Yes' : 'No'], ['Weight', p.weight], ['Brand', p.brand], ['SKU', p.sku],
    ] as const).filter(([, value]) => value);
    const related = products.filter(x => x.category === p.category && x.sku !== p.sku).slice(0, 4);

    return (
        <>
            <nav aria-label="Breadcrumb">
                <ol className="breadcrumb small">
                    <li className="breadcrumb-item"><Link to="/products">Products</Link></li>
                    <li className="breadcrumb-item"><Link to={`/products?category=${encodeURIComponent(p.category)}`}>{p.category}</Link></li>
                </ol>
            </nav>
            <div className="panel">
                <div className="row g-4 g-lg-5">
                    <div className="col-md-6">
                        <div className="rounded-3 overflow-hidden"><ProductPhoto product={p} src={images[photo]} /></div>
                        {images.length > 1 && (
                            <div className="d-flex flex-wrap gap-2 mt-3">
                                {images.map((src, i) => (
                                    <button key={src} type="button" className={`thumb ${i === photo ? 'active' : ''}`} aria-label={`Show photo ${i + 1}`} onClick={() => setPhoto(i)}><img src={photoUrl(src)} alt="" /></button>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className="col-md-6">
                        <h1 className="h3">{p.name}</h1>
                        {p.reviewsCount > 0 && <a href="#reviews" className="text-decoration-none small"><Stars rating={p.rating} /> {p.rating.toFixed(1)} ({p.reviewsCount} {p.reviewsCount === 1 ? 'review' : 'reviews'})</a>}
                        <div className="my-3">
                            <span className="price" style={{ fontSize: '2rem' }}>{rupees(p.price)}</span>{' '}
                            {off > 0 && <><span className="price-old">{rupees(p.originalPrice!)}</span> <span className="price-off">{off}% off, you save {rupees(p.originalPrice! - p.price)}</span></>}
                            <div className="muted small">Price includes GST. Free delivery on orders above ₹999.</div>
                        </div>
                        <div className="mb-3"><StockPill stock={p.stock} /></div>
                        {!soldOut && (
                            <div className="d-flex align-items-center gap-3 mb-3">
                                <span className="form-label mb-0">Quantity</span>
                                <Quantity value={quantity} max={p.stock} onChange={setQuantity} />
                            </div>
                        )}
                        <div className="d-flex flex-wrap gap-2 mb-4">
                            <button type="button" className="btn btn-outline-primary btn-lg flex-grow-1" disabled={soldOut} onClick={() => addToCart(p, quantity)}>Add to cart</button>
                            <button type="button" className="btn btn-buy btn-lg flex-grow-1" disabled={soldOut} onClick={() => { if (addToCart(p, quantity)) navigate('/cart'); }}>{soldOut ? 'Out of stock' : 'Buy now'}</button>
                        </div>
                        <ul className="list-unstyled d-grid gap-2 small mb-0">
                            {p.warranty && <li><i className="fas fa-shield-alt me-2" style={{ color: 'var(--teal)' }}></i>{p.warranty}</li>}
                            <li><i className="fas fa-money-bill-wave me-2" style={{ color: 'var(--teal)' }}></i>Pay cash on delivery, or by UPI after we accept your order</li>
                            <li><i className="fas fa-boxes me-2" style={{ color: 'var(--teal)' }}></i>Bulk order? <a href={`mailto:sales@rbotics.in?subject=${encodeURIComponent(`Bulk order: ${p.name}`)}`}>Email us for a quote</a></li>
                            {p.datasheetUrl && <li><i className="fas fa-file-pdf me-2" style={{ color: 'var(--teal)' }}></i><a href={p.datasheetUrl} target="_blank" rel="noreferrer">Open the datasheet</a></li>}
                        </ul>
                    </div>
                </div>
            </div>

            <div className="row g-4 mt-0">
                <div className="col-lg-7">
                    <div className="panel h-100">
                        <h2 className="h5">About this product</h2>
                        <p style={{ whiteSpace: 'pre-wrap' }}>{p.description}</p>
                        {p.features.length > 0 && <ul>{p.features.map(f => <li key={f}>{f}</li>)}</ul>}
                        {p.packageIncludes.length > 0 && <><h3 className="h6 mt-3">In the box</h3><ul className="mb-0">{p.packageIncludes.map(i => <li key={i}>{i}</li>)}</ul></>}
                    </div>
                </div>
                <div className="col-lg-5">
                    <div className="panel h-100">
                        <h2 className="h5">Specifications</h2>
                        <table className="table spec-table mb-0"><tbody>{specs.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>
                    </div>
                </div>
            </div>
            <Reviews product={p} />
            {related.length > 0 && (
                <div className="mt-5">
                    <h2 className="h4 mb-3">More in {p.category}</h2>
                    <div className="product-grid">{related.map(r => <ProductCard key={r.sku} product={r} />)}</div>
                </div>
            )}
        </>
    );
};

const ProductDetail: React.FC = () => {
    const { sku } = useParams();
    const { products, live } = useShop();
    const product = products.find(p => p.sku === sku);
    return (
        <div className="page"><div className="container-xl">
            {product ? <Detail key={product.sku} product={product} />
                : live ? <div className="panel"><EmptyState icon="fa-box-open" title="This product is not available"><Link to="/products" className="btn btn-primary mt-3">See all products</Link></EmptyState></div>
                : <p className="muted">Loading product…</p>}
        </div></div>
    );
};

export default ProductDetail;
