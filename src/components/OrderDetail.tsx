import React, { useCallback, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import api, { errorMessage } from '../api';
import { useShop } from '../context/useShop';
import { usePolling } from '../hooks/usePolling';
import { formatDate, PAYMENT_LABEL, rupees } from '../types';
import type { Order, OrderStatus } from '../types';
import { Dialog, EmptyState, ProductPhoto, StatusPill } from './ui';

const STEPS: { status: OrderStatus; label: string; icon: string }[] = [
    { status: 'pending', label: 'Order placed', icon: 'fa-receipt' },
    { status: 'accepted', label: 'Accepted', icon: 'fa-check' },
    { status: 'packed', label: 'Packed', icon: 'fa-box' },
    { status: 'shipped', label: 'Shipped', icon: 'fa-truck' },
    { status: 'out_for_delivery', label: 'Out for delivery', icon: 'fa-map-marker-alt' },
    { status: 'delivered', label: 'Delivered', icon: 'fa-home' },
];

const Tracker: React.FC<{ order: Order }> = ({ order }) => {
    const current = STEPS.findIndex(s => s.status === order.status);
    return (
        <ol className="track">
            {STEPS.map((s, i) => {
                const at = order.history.find(h => h.status === s.status)?.at;
                return (
                    <li key={s.status} className={`${i <= current ? 'done' : ''} ${i === current ? 'now' : ''}`} aria-current={i === current ? 'step' : undefined}>
                        <span className="dot"><i className={`fas ${s.icon}`} aria-hidden="true"></i></span>
                        <strong>{s.label}</strong>
                        {at && <div className="tiny">{formatDate(at, true)}</div>}
                    </li>
                );
            })}
        </ol>
    );
};

const OrderDetail: React.FC = () => {
    const { id } = useParams();
    const placed = (useLocation().state as { placed?: boolean } | null)?.placed;
    const { products, setChatOpen, toast, refreshMessages, refreshProducts } = useShop();
    const [order, setOrder] = useState<Order | null>(null);
    const [problem, setProblem] = useState<'missing' | 'offline' | null>(null);
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);

    const load = useCallback(() => api.get<{ order: Order }>(`/orders/${id}`).then(
        r => { setOrder(r.data.order); setProblem(null); },
        err => setProblem(isAxiosError(err) && err.response?.status === 404 ? 'missing' : 'offline'),
    ), [id]);
    usePolling(load, 15_000);

    const cancel = async () => {
        setBusy(true);
        try {
            setOrder((await api.post<{ order: Order }>(`/orders/${id}/cancel`)).data.order);
            refreshMessages().catch(() => {});
            refreshProducts().catch(() => {});
        } catch (err) {
            toast(errorMessage(err), 'error');
            load();
        }
        setBusy(false);
        setConfirming(false);
    };

    if (!order || order.id !== id) {
        return (
            <div className="page"><div className="container-xl">
                {problem === 'missing' ? <div className="panel"><EmptyState icon="fa-box-open" title="Order not found"><Link to="/orders" className="btn btn-primary mt-3">My orders</Link></EmptyState></div>
                    : <p className="muted">{problem ? 'We could not reach the shop. Trying again…' : 'Loading your order…'}</p>}
            </div></div>
        );
    }

    const stopped = order.status === 'rejected' || order.status === 'cancelled';
    const reason = order.history.at(-1)?.note;
    return (
        <div className="page">
            <div className="container-xl" style={{ maxWidth: 1000 }}>
                <Link to="/orders" className="small text-decoration-none"><i className="fas fa-arrow-left me-1"></i>My orders</Link>
                <div className="d-flex flex-wrap align-items-center gap-3 mt-2 mb-3">
                    <h1 className="page-title">Order {order.orderNumber}</h1><StatusPill status={order.status} />
                    <span className="muted small ms-sm-auto">Placed {formatDate(order.createdAt, true)}</span>
                </div>

                {placed && order.status === 'pending' && (
                    <div className="notice good mb-3" role="status"><i className="fas fa-check-circle"></i><div><strong>Thank you, we have your order.</strong><br />We will check it and send you a message here when it is accepted.</div></div>
                )}

                <div className="panel mb-4">
                    {stopped ? (
                        <div className="notice bad"><i className="fas fa-times-circle"></i><div>
                            <strong>{order.status === 'rejected' ? 'We could not accept this order' : 'This order was cancelled'}</strong>
                            {reason && <div>{order.status === 'rejected' ? 'Reason: ' : ''}{reason}</div>}
                        </div></div>
                    ) : <Tracker order={order} />}
                    {(order.courier || order.trackingId) && (
                        <div className="notice mt-4"><i className="fas fa-truck"></i><div>
                            {order.courier && <div>Courier: <strong>{order.courier}</strong></div>}
                            {order.trackingId && <div>Tracking ID: <strong>{order.trackingId}</strong></div>}
                        </div></div>
                    )}
                    <div className="d-flex flex-wrap gap-2 mt-4">
                        <button type="button" className="btn btn-outline-primary" onClick={() => setChatOpen(true)}><i className="fas fa-comment-dots me-2"></i>Chat about this order</button>
                        {order.status === 'pending' && <button type="button" className="btn btn-light" onClick={() => setConfirming(true)}>Cancel order</button>}
                    </div>
                </div>

                <div className="row g-4">
                    <div className="col-lg-7">
                        <div className="panel py-1">
                            {order.items.map(i => (
                                <div key={i.sku} className="cart-line">
                                    <ProductPhoto product={products.find(p => p.sku === i.sku)} src={i.image} small />
                                    <div>
                                        <Link to={`/products/${encodeURIComponent(i.sku)}`} className="fw-bold text-decoration-none" style={{ color: 'var(--ink)' }}>{i.name}</Link>
                                        <div className="small muted">{i.quantity} × {rupees(i.price)}</div>
                                        {order.status === 'delivered' && <Link to={`/products/${encodeURIComponent(i.sku)}#reviews`} className="small fw-bold">Write a review</Link>}
                                    </div>
                                    <strong className="price" style={{ fontSize: '1rem' }}>{rupees(i.price * i.quantity)}</strong>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="col-lg-5">
                        <div className="panel">
                            <h2 className="h6">Payment</h2>
                            <div className="sum-row"><span>Items</span><span>{rupees(order.subtotal)}</span></div>
                            <div className="sum-row"><span>Delivery</span><span>{order.shippingFee ? rupees(order.shippingFee) : 'Free'}</span></div>
                            <div className="sum-row total"><span>Total</span><span>{rupees(order.total)}</span></div>
                            <div className="small muted">{PAYMENT_LABEL[order.paymentMethod]}</div>
                            <h2 className="h6 mt-4">Delivery address</h2>
                            <address className="mb-0 small">{order.shipping.name}<br />{order.shipping.address}<br />{order.shipping.city}, {order.shipping.state} {order.shipping.pincode}<br />{order.shipping.mobile}</address>
                        </div>
                    </div>
                </div>
            </div>
            {confirming && (
                <Dialog title="Cancel this order?" onClose={() => setConfirming(false)}>
                    <p>Order {order.orderNumber} will be cancelled. You can place a new order any time.</p>
                    <div className="d-flex gap-2 justify-content-end">
                        <button type="button" className="btn btn-light" onClick={() => setConfirming(false)}>Keep order</button>
                        <button type="button" className="btn btn-danger" disabled={busy} onClick={cancel}>Cancel order</button>
                    </div>
                </Dialog>
            )}
        </div>
    );
};

export default OrderDetail;
