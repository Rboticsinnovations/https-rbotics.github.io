import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { usePolling } from '../hooks/usePolling';
import { formatDate, rupees } from '../types';
import type { Order } from '../types';
import { EmptyState, StatusPill } from './ui';

const OrdersPage: React.FC = () => {
    const [orders, setOrders] = useState<Order[] | null>(null);
    const [failed, setFailed] = useState(false);
    const load = useCallback(() => api.get<{ orders: Order[] }>('/orders/mine').then(
        r => { setOrders(r.data.orders); setFailed(false); },
        () => setFailed(true),
    ), []);
    usePolling(load, 20_000);

    return (
        <div className="page">
            <div className="container-xl" style={{ maxWidth: 900 }}>
                <h1 className="page-title mb-3">My orders</h1>
                {failed && <div className="notice warn mb-3">We could not reach the shop. Trying again…</div>}
                {orders === null ? !failed && <p className="muted">Loading your orders…</p>
                    : orders.length === 0 ? <div className="panel"><EmptyState icon="fa-box-open" title="You have no orders yet"><Link to="/products" className="btn btn-primary mt-3">Start shopping</Link></EmptyState></div>
                    : <div className="d-grid gap-3">
                        {orders.map(o => (
                            <Link key={o.id} to={`/orders/${o.id}`} className="panel order-card">
                                <div className="d-flex flex-wrap justify-content-between gap-2 mb-2">
                                    <span><strong style={{ color: 'var(--ink)' }}>{o.orderNumber}</strong> <span className="muted small">{formatDate(o.createdAt)}</span></span>
                                    <StatusPill status={o.status} />
                                </div>
                                <div className="d-flex justify-content-between gap-3">
                                    <span className="small">{o.items[0].name}{o.items.length > 1 && ` and ${o.items.length - 1} more`}</span>
                                    <strong className="price" style={{ fontSize: '1rem' }}>{rupees(o.total)}</strong>
                                </div>
                            </Link>
                        ))}
                    </div>}
            </div>
        </div>
    );
};

export default OrdersPage;
