import React from 'react';
import { Link } from 'react-router-dom';
import { useShop } from '../context/useShop';
import { ALLOWED_CATEGORIES, CATEGORY_ICONS } from '../data/productsData';
import ProductCard from './ProductCard';

/** Categories and a first look at the products on the home page. */
const HomeShop: React.FC = () => {
    const { products } = useShop();
    // One product from each category first, so the row shows the range of the shop
    const available = products.filter(p => p.stock !== 0);
    const firsts = ALLOWED_CATEGORIES.flatMap(c => available.find(p => p.category === c) ?? []);
    const featured = [...new Set([...firsts, ...available])].slice(0, 8);

    return (
        <>
            <section className="section">
                <div className="container-xl">
                    <div className="section-head"><h2>Shop by category</h2></div>
                    <div className="category-grid">
                        {ALLOWED_CATEGORIES.map(c => (
                            <Link key={c} className="category-tile" to={`/products?category=${encodeURIComponent(c)}`}>
                                <span className="icon-box"><i className={`fas ${CATEGORY_ICONS[c]}`} aria-hidden="true"></i></span>{c}
                            </Link>
                        ))}
                    </div>
                </div>
            </section>
            {featured.length > 0 && (
                <section className="section alt">
                    <div className="container-xl">
                        <div className="section-head"><h2>From our store</h2><Link to="/products" className="fw-bold text-nowrap">View all products</Link></div>
                        <div className="product-grid">{featured.map(p => <ProductCard key={p.sku} product={p} />)}</div>
                    </div>
                </section>
            )}
        </>
    );
};

export default HomeShop;
