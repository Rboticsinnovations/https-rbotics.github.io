import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/useShop';
import { PAYMENT_LABEL, rupees } from '../types';
import type { Order, Shipping } from '../types';
import { EmptyState, ProductPhoto, Quantity } from './ui';

// Shown to the customer only; the server works out the real amount (backend orderController.ts).
const FREE_SHIPPING_FROM = 999;
const SHIPPING_FEE = 60;
const ADDRESS_KEY = 'rbotics_last_address';

const FIELDS: { name: keyof Shipping; label: string; col: string; props?: React.InputHTMLAttributes<HTMLInputElement> }[] = [
    { name: 'name', label: 'Full name', col: 'col-sm-6', props: { autoComplete: 'name' } },
    { name: 'mobile', label: 'Mobile number', col: 'col-sm-6', props: { type: 'tel', autoComplete: 'tel', pattern: '\\+?[\\d \\-]{10,16}', title: '10-digit mobile number' } },
    { name: 'address', label: 'House no., street, area', col: 'col-12', props: { autoComplete: 'street-address' } },
    { name: 'city', label: 'City', col: 'col-sm-4', props: { autoComplete: 'address-level2' } },
    { name: 'state', label: 'State', col: 'col-sm-4', props: { autoComplete: 'address-level1' } },
    { name: 'pincode', label: 'PIN code', col: 'col-sm-4', props: { inputMode: 'numeric', pattern: '[1-9][0-9]{5}', maxLength: 6, title: '6-digit PIN code', autoComplete: 'postal-code' } },
];

const CartPage: React.FC<{ onRequestLogin: () => void }> = ({ onRequestLogin }) => {
    const { currentUser } = useAuth();
    const { cart, setQuantity, clearCart, live, refreshProducts, refreshMessages } = useShop();
    const navigate = useNavigate();
    const [edits, setEdits] = useState<Partial<Shipping>>({});
    const [payment, setPayment] = useState<'cod' | 'upi'>('cod');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const [saved] = useState<{ userId?: string } & Partial<Shipping>>(() => {
        try { return JSON.parse(localStorage.getItem(ADDRESS_KEY) || '{}'); } catch { return {}; }
    });
    const base = { name: '', mobile: '', email: '', address: '', city: '', state: '', pincode: '' };
    const shipping: Shipping = {
        ...base,
        ...(currentUser && { name: currentUser.name, mobile: currentUser.mobile, email: currentUser.email }),
        ...(currentUser && saved.userId === currentUser.id && Object.fromEntries(FIELDS.map(f => [f.name, saved[f.name] ?? '']))),
        ...edits,
    };

    const subtotal = cart.reduce((sum, l) => sum + l.product.price * l.quantity, 0);
    const fee = subtotal > FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
    const shortage = cart.some(l => l.product.stock !== undefined && l.quantity > l.product.stock);

    const placeOrder = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
            const res = await api.post<{ order: Order }>('/orders', {
                items: cart.map(l => ({ sku: l.product.sku, quantity: l.quantity })),
                shipping,
                paymentMethod: payment,
            });
            localStorage.setItem(ADDRESS_KEY, JSON.stringify({ ...shipping, userId: currentUser?.id }));
            clearCart();
            refreshMessages().catch(() => {});
            navigate(`/orders/${res.data.order.id}`, { replace: true, state: { placed: true } });
        } catch (err) {
            setError(errorMessage(err, 'Your order was not confirmed. Check "My orders" before trying again.'));
            setBusy(false);
        }
        refreshProducts().catch(() => {});
    };

    if (cart.length === 0) {
        return (
            <div className="page"><div className="container-xl"><div className="panel">
                <EmptyState icon="fa-shopping-cart" title="Your cart is empty"><Link to="/products" className="btn btn-primary mt-3">Start shopping</Link></EmptyState>
            </div></div></div>
        );
    }

    return (
        <div className="page">
            <div className="container-xl">
                <h1 className="page-title mb-3">Your cart</h1>
                <form className="row g-4" onSubmit={placeOrder}>
                    <div className="col-lg-8">
                        <div className="panel py-1">
                            {cart.map(({ product: p, quantity }) => (
                                <div key={p.sku} className="cart-line">
                                    <ProductPhoto product={p} small />
                                    <div>
                                        <Link to={`/products/${encodeURIComponent(p.sku)}`} className="fw-bold text-decoration-none" style={{ color: 'var(--ink)' }}>{p.name}</Link>
                                        <div className="small muted">{rupees(p.price)} each</div>
                                        {p.stock !== undefined && quantity > p.stock && (
                                            <span className="pill bad mt-1">{p.stock === 0 ? 'Out of stock, please remove' : `Only ${p.stock} left, please reduce`}</span>
                                        )}
                                    </div>
                                    <div className="d-flex align-items-center gap-3">
                                        <Quantity value={quantity} max={p.stock} onChange={n => setQuantity(p.sku, n)} />
                                        <strong className="price text-end" style={{ minWidth: 76, fontSize: '1rem' }}>{rupees(p.price * quantity)}</strong>
                                        <button type="button" className="btn btn-link p-1" style={{ color: 'var(--red)' }} aria-label={`Remove ${p.name}`} onClick={() => setQuantity(p.sku, 0)}><i className="fas fa-trash-alt"></i></button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {currentUser && (
                            <>
                                <div className="panel mt-4">
                                    <h2 className="h5 mb-3">Delivery address</h2>
                                    <div className="row g-3">
                                        {FIELDS.map(f => (
                                            <div key={f.name} className={f.col}>
                                                <label className="form-label" htmlFor={`ship-${f.name}`}>{f.label}</label>
                                                <input id={`ship-${f.name}`} className="form-control" required value={shipping[f.name]} onChange={e => setEdits(s => ({ ...s, [f.name]: e.target.value }))} {...f.props} />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <fieldset className="panel mt-4">
                                    <legend className="h5 mb-3">Payment</legend>
                                    <div className="row g-2">
                                        {(['cod', 'upi'] as const).map(m => (
                                            <div key={m} className="col-sm-6">
                                                <label className="pay-option h-100">
                                                    <input type="radio" className="form-check-input" name="payment" checked={payment === m} onChange={() => setPayment(m)} />
                                                    <span><strong style={{ color: 'var(--ink)' }}>{PAYMENT_LABEL[m]}</strong><br />
                                                        <span className="small muted">{m === 'cod' ? 'Pay when your order arrives.' : 'We send the payment details in chat.'}</span></span>
                                                </label>
                                            </div>
                                        ))}
                                    </div>
                                </fieldset>
                            </>
                        )}
                    </div>

                    <div className="col-lg-4">
                        <div className="panel filters">
                            <h2 className="h5">Order summary</h2>
                            <div className="sum-row"><span>Items</span><span>{rupees(subtotal)}</span></div>
                            <div className="sum-row"><span>Delivery</span><span>{fee ? rupees(fee) : 'Free'}</span></div>
                            {fee > 0 && <div className="small muted">Free delivery on orders above ₹{FREE_SHIPPING_FROM}.</div>}
                            <div className="sum-row total"><span>Total</span><span>{rupees(subtotal + fee)}</span></div>
                            <div className="small muted mb-3">Prices include GST.</div>
                            {error && <div className="notice bad mb-3" role="alert">{error}</div>}
                            {currentUser ? (
                                <>
                                    <button className="btn btn-buy btn-lg w-100" disabled={busy || shortage || !live}>{busy ? 'Placing order…' : live ? 'Place order' : 'Connecting to shop…'}</button>
                                    <p className="small muted mt-3 mb-0">We check every order. You will get a message here when yours is accepted. Nothing is charged now.</p>
                                </>
                            ) : (
                                <button type="button" className="btn btn-buy btn-lg w-100" onClick={onRequestLogin}>Sign in to order</button>
                            )}
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CartPage;
