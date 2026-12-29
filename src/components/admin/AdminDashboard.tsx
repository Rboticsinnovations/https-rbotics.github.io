import React, { useCallback, useState } from 'react';
import api from '../../api';
import { useAuth } from '../../context/AuthContext';
import { usePolling } from '../../hooks/usePolling';
import type { Order } from '../../types';
import AdminChats from './AdminChats';
import type { Thread } from './AdminChats';
import { AdminEnquiries, AdminReviews, AdminUsers } from './AdminLists';
import AdminOrders from './AdminOrders';
import AdminProducts from './AdminProducts';

const TABS = [
    { id: 'orders', label: 'Orders', icon: 'fa-box', adminOnly: false },
    { id: 'products', label: 'Products and stock', icon: 'fa-warehouse', adminOnly: false },
    { id: 'chats', label: 'Customer chats', icon: 'fa-comments', adminOnly: false },
    { id: 'reviews', label: 'Reviews', icon: 'fa-star', adminOnly: true },
    { id: 'users', label: 'Customers', icon: 'fa-users', adminOnly: true },
    { id: 'enquiries', label: 'Contact enquiries', icon: 'fa-envelope', adminOnly: false },
] as const;

const AdminDashboard: React.FC<{ onExit: () => void }> = ({ onExit }) => {
    const { logout, isAdmin, currentUser } = useAuth();
    const tabs = TABS.filter(t => isAdmin || !t.adminOnly);
    const [tab, setTab] = useState<(typeof TABS)[number]['id']>('orders');
    const [orders, setOrders] = useState<Order[] | null>(null);
    const [threads, setThreads] = useState<Thread[] | null>(null);
    const [chatWith, setChatWith] = useState<string | null>(null);
    const [offline, setOffline] = useState(false);

    const refresh = useCallback(async () => {
        try {
            const [o, t] = await Promise.all([api.get<{ orders: Order[] }>('/orders'), api.get<{ threads: Thread[] }>('/messages/threads')]);
            setOrders(o.data.orders);
            setThreads(t.data.threads);
            setOffline(false);
        } catch {
            setOffline(true);
        }
    }, []);
    usePolling(refresh, 15_000);

    const counts: Partial<Record<string, number>> = {
        orders: orders?.filter(o => o.status === 'pending').length,
        chats: threads?.reduce((n, t) => n + t.unread, 0),
    };

    return (
        <div className="admin">
            <nav className="admin-side" aria-label="Dashboard">
                <div className="title">RBOTICS {isAdmin ? 'admin' : 'sales'}<div className="tiny fw-normal text-truncate">{currentUser?.email}</div></div>
                {tabs.map(t => (
                    <button key={t.id} type="button" className={tab === t.id ? 'active' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
                        <i className={`fas ${t.icon}`} aria-hidden="true"></i>{t.label}
                        {!!counts[t.id] && <span className="count">{counts[t.id]}</span>}
                    </button>
                ))}
                <button type="button" className="mt-lg-auto" onClick={onExit}><i className="fas fa-store" aria-hidden="true"></i>View shop</button>
                <button type="button" onClick={() => { onExit(); logout(); }}><i className="fas fa-sign-out-alt" aria-hidden="true"></i>Sign out</button>
            </nav>
            <main className="admin-main">
                <h1 className="page-title mb-3">{TABS.find(t => t.id === tab)!.label}</h1>
                {offline && <div className="notice warn mb-3" role="alert"><i className="fas fa-plug"></i>The server is not responding, so this page may be out of date. Trying again…</div>}
                {tab === 'orders' && <AdminOrders orders={orders} onChanged={refresh} onChat={id => { setChatWith(id); setTab('chats'); }} />}
                {tab === 'products' && <AdminProducts />}
                {tab === 'chats' && <AdminChats threads={threads} selected={chatWith} onSelect={setChatWith} onChanged={refresh} />}
                {tab === 'reviews' && <AdminReviews />}
                {tab === 'users' && <AdminUsers />}
                {tab === 'enquiries' && <AdminEnquiries />}
            </main>
        </div>
    );
};

export default AdminDashboard;
