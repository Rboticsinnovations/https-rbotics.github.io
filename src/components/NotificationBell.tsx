import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/useShop';
import { formatDate } from '../types';

interface Item { id: string; icon: string; title: string; text: string; at: string; count: number; open: () => void }

/** Bell with a count. Customers see replies and order updates; sales and admin see new orders and unread chats. */
const NotificationBell: React.FC = () => {
    const { isStaff } = useAuth();
    const { alerts, messages, unread, markMessagesRead, setChatOpen } = useShop();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
    }, [open]);

    const items: Item[] = isStaff
        ? alerts.map(a => ({
            ...a, icon: a.kind === 'order' ? 'fa-box' : 'fa-comment-dots',
            open: () => navigate(a.kind === 'order' ? '/admin?tab=orders' : `/admin?tab=chats&chat=${a.userId}`),
        }))
        : messages.filter(m => m.sender !== 'customer').slice(-12).reverse().map(m => ({
            id: m.id, icon: m.sender === 'system' ? 'fa-box' : 'fa-comment-dots', title: m.sender === 'system' ? 'Order update' : 'Reply from RBOTICS',
            text: m.text, at: m.createdAt, count: m.read ? 0 : 1,
            open: () => {
                if (!m.orderId) return setChatOpen(true);
                if (!m.read) markMessagesRead(m.id).catch(() => { /* stays unread */ });
                navigate(`/orders/${m.orderId}`);
            },
        }));
    const count = isStaff ? alerts.reduce((n, a) => n + a.count, 0) : unread;

    return (
        <div className="bell" ref={box}>
            <button type="button" className="header-action" aria-expanded={open} aria-label={`Notifications, ${count} new`} onClick={() => setOpen(v => !v)}>
                <i className="fas fa-bell" aria-hidden="true"></i><span className="d-none d-sm-inline">Alerts</span>
                {count > 0 && <b className="count">{count > 99 ? '99+' : count}</b>}
            </button>
            {open && (
                <div className="bell-panel" role="region" aria-label="Notifications">
                    <div className="d-flex align-items-center gap-2 px-3 py-2 border-bottom">
                        <strong style={{ color: 'var(--ink)' }}>Notifications</strong>
                        {!isStaff && unread > 0 && <button type="button" className="btn btn-link btn-sm p-0 ms-auto" onClick={() => markMessagesRead().catch(() => { /* stays unread */ })}>Mark all as read</button>}
                    </div>
                    <div className="bell-list">
                        {items.length === 0 && <p className="muted small text-center p-4 mb-0">{isStaff ? 'No new orders or messages.' : 'Order updates and replies appear here.'}</p>}
                        {items.map(i => (
                            <button key={i.id} type="button" className={`bell-item ${i.count ? 'new' : ''}`} onClick={() => { setOpen(false); i.open(); }}>
                                <span className="icon-box"><i className={`fas ${i.icon}`} aria-hidden="true"></i></span>
                                <span style={{ minWidth: 0 }}>
                                    <strong>{i.title}{i.count > 1 ? ` (${i.count})` : ''}</strong>
                                    <span className="bell-text">{i.text}</span>
                                    <span className="muted tiny">{formatDate(i.at, true)}</span>
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default NotificationBell;
