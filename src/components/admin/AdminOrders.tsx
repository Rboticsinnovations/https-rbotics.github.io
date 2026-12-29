import React, { useState } from 'react';
import api, { errorMessage } from '../../api';
import { useShop } from '../../context/useShop';
import { formatDate, PAYMENT_LABEL, rupees, STATUS_LABEL } from '../../types';
import type { Order, OrderStatus } from '../../types';
import { Dialog, EmptyState, StatusPill } from '../ui';

const ACTION: Partial<Record<OrderStatus, string>> = {
    accepted: 'Accept order',
    rejected: 'Reject',
    packed: 'Mark as packed',
    shipped: 'Mark as shipped',
    out_for_delivery: 'Out for delivery',
    delivered: 'Mark as delivered',
    cancelled: 'Cancel order',
};
const isStop = (s: OrderStatus) => s === 'rejected' || s === 'cancelled';

const FILTERS: { label: string; match: (o: Order) => boolean }[] = [
    { label: 'Needs approval', match: o => o.status === 'pending' },
    { label: 'In progress', match: o => ['accepted', 'packed', 'shipped', 'out_for_delivery'].includes(o.status) },
    { label: 'Delivered', match: o => o.status === 'delivered' },
    { label: 'Rejected or cancelled', match: o => isStop(o.status) },
    { label: 'All', match: () => true },
];

const StatusDialog: React.FC<{ order: Order; to: OrderStatus; onClose: () => void; onDone: () => void }> = ({ order, to, onClose, onDone }) => {
    const { toast } = useShop();
    const [note, setNote] = useState('');
    const [courier, setCourier] = useState('');
    const [trackingId, setTrackingId] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            await api.patch(`/orders/${order.id}/status`, { status: to, note, courier, trackingId });
            toast(`${order.orderNumber}: ${STATUS_LABEL[to].toLowerCase()}. The customer has been messaged.`);
            onDone();
        } catch (err) {
            setError(errorMessage(err));
            setBusy(false);
        }
    };

    return (
        <Dialog title={`${ACTION[to]}: ${order.orderNumber}`} onClose={onClose}>
            <form className="d-grid gap-3" onSubmit={save}>
                <p className="mb-0">
                    {isStop(to) ? 'The customer gets a message with your reason, and the items go back into stock.' : 'The customer gets a message about this update.'}
                </p>
                {to === 'shipped' && (
                    <>
                        <div><label className="form-label" htmlFor="courier">Courier</label><input id="courier" className="form-control" value={courier} onChange={e => setCourier(e.target.value)} placeholder="e.g. DTDC" /></div>
                        <div><label className="form-label" htmlFor="tracking">Tracking ID</label><input id="tracking" className="form-control" value={trackingId} onChange={e => setTrackingId(e.target.value)} /></div>
                    </>
                )}
                <div>
                    <label className="form-label" htmlFor="note">{isStop(to) ? 'Reason for the customer' : 'Extra note (optional)'}</label>
                    <textarea id="note" className="form-control" rows={3} maxLength={500} required={isStop(to)} value={note} onChange={e => setNote(e.target.value)}
                        placeholder={isStop(to) ? 'e.g. We do not deliver to this PIN code yet' : ''}></textarea>
                </div>
                {error && <div className="notice bad" role="alert">{error}</div>}
                <div className="d-flex justify-content-end gap-2">
                    <button type="button" className="btn btn-light" onClick={onClose}>Go back</button>
                    <button className={`btn ${isStop(to) ? 'btn-danger' : 'btn-primary'}`} disabled={busy}>{busy ? 'Saving…' : ACTION[to]}</button>
                </div>
            </form>
        </Dialog>
    );
};

const AdminOrders: React.FC<{ orders: Order[] | null; onChanged: () => void; onChat: (userId: string) => void }> = ({ orders, onChanged, onChat }) => {
    const [filter, setFilter] = useState(0);
    const [action, setAction] = useState<{ order: Order; to: OrderStatus } | null>(null);
    if (!orders) return <p className="muted">Loading orders…</p>;
    const list = orders.filter(FILTERS[filter].match);

    return (
        <>
            <div className="d-flex flex-wrap gap-2 mb-3">
                {FILTERS.map((f, i) => (
                    <button key={f.label} type="button" className={`chip ${i === filter ? 'active' : ''}`} aria-pressed={i === filter} onClick={() => setFilter(i)}>{f.label} ({orders.filter(f.match).length})</button>
                ))}
            </div>
            {list.length === 0 && <div className="panel"><EmptyState icon="fa-box-open" title={filter === 0 ? 'No orders are waiting' : 'No orders here'}>New orders appear by themselves.</EmptyState></div>}
            <div className="d-grid gap-3">
                {list.map(o => (
                    <article key={o.id} className="panel">
                        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                            <h2 className="h6 mb-0">{o.orderNumber}</h2><StatusPill status={o.status} />
                            <span className="muted small ms-sm-auto">{formatDate(o.createdAt, true)}</span>
                        </div>
                        <div className="row g-3 small">
                            <div className="col-md-6">
                                {o.items.map(i => <div key={i.sku} className="d-flex justify-content-between gap-3 mb-1"><span><strong>{i.quantity} ×</strong> {i.name}</span><span className="text-nowrap">{rupees(i.price * i.quantity)}</span></div>)}
                                <div className="sum-row total" style={{ fontSize: '1rem' }}><span>Total</span><span>{rupees(o.total)}</span></div>
                                <span className="muted">{PAYMENT_LABEL[o.paymentMethod]}</span>
                            </div>
                            <address className="col-md-6 mb-0">
                                <strong>{o.shipping.name}</strong><br />{o.shipping.address}<br />{o.shipping.city}, {o.shipping.state} {o.shipping.pincode}<br />
                                <a href={`tel:${o.shipping.mobile}`}>{o.shipping.mobile}</a>{o.shipping.email && <><br />{o.shipping.email}</>}
                                {o.trackingId && <><br />Tracking: {o.courier} {o.trackingId}</>}
                                {isStop(o.status) && o.history.at(-1)?.note && <><br />Reason: {o.history.at(-1)!.note}</>}
                            </address>
                        </div>
                        <div className="d-flex flex-wrap gap-2 mt-3">
                            {o.nextStatuses.map((to, i) => (
                                <button key={to} type="button" className={`btn btn-sm ${isStop(to) ? 'btn-outline-danger' : i === 0 ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setAction({ order: o, to })}>{ACTION[to]}</button>
                            ))}
                            <button type="button" className="btn btn-sm btn-light" onClick={() => onChat(o.userId)}>Chat with customer</button>
                        </div>
                    </article>
                ))}
            </div>
            {action && <StatusDialog {...action} onClose={() => setAction(null)} onDone={() => { setAction(null); onChanged(); }} />}
        </>
    );
};

export default AdminOrders;
